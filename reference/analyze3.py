import json,hashlib,random
from collections import Counter,defaultdict
from tap02 import parse
from lib import dec_bytes
random.seed(5)

def sim_rows(gates,nIn,nOut,rows):
    K=len(rows); mask=(1<<K)-1
    w={0:0,1:mask}
    for j in range(nIn):
        pat=0
        for i,r in enumerate(rows):
            if (r>>j)&1: pat|=(1<<i)
        w[2+j]=pat
    idx=0
    for g in gates:
        if g[0]!=0: return None
        a,b=g[1],g[2]
        if a not in w or b not in w: return None
        w[2+nIn+idx]=(~(w[a]&w[b]))&mask
        idx+=1
    if idx<nOut: return None
    return [w[2+nIn+idx-nOut+i] for i in range(nOut)]

nls=json.load(open('census/netlists.json'))
info={f"{o['cpu']}:{o['id']}":o for o in json.load(open('census/info.json'))}
recs=[]
for k,h in nls.items():
    o=info.get(k)
    if not o: continue
    blob=dec_bytes(h); g=parse(blob)
    recs.append({'k':k,'cpu':o['cpu'],'id':o['id'],'nIn':o['nIn'],'nOut':o['nOut'],'nState':o['nState'],
                 'gates':o['gates'],'sha':hashlib.sha256(blob).hexdigest(),'blob':blob,'gatesp':g})

def classify(r, blob=None, g=None):
    nIn,nOut=r['nIn'],r['nOut']
    g=g or r['gatesp']
    if r['nState']>0: return 'sequential'
    ops=Counter(x[0] for x in g)
    if ops[1]: return 'sequential'
    if ops[2]: return 'has_ref'
    N=1<<nIn
    if nIn<=13: rows=list(range(N))
    else: rows=sorted(set([0,N-1]+[random.randrange(N) for _ in range(3000)]))
    outs=sim_rows(g,nIn,nOut,rows)
    if outs is None: return 'sim_fail'
    K=len(rows)
    val=lambda i,idx:(outs[i]>>idx)&1
    def outint(idx): return sum(val(i,idx)<<i for i in range(nOut))
    def inint(idx,width,off):
        r_=rows[idx]; v=0
        for j in range(width): v|=((r_>>(off+j))&1)<<j
        return v
    # global constants
    if all(outint(i)==outint(0) for i in range(K)): return 'const'
    # adder with optional carry-in
    for cin in (0,1):
        k=(nIn-cin)//2
        if k<1 or 2*k+cin!=nIn: continue
        if nOut not in (k,k+1): continue
        for order in ('halves','interleave'):
            ok=True
            for idx in range(min(K,600)):
                r_=rows[idx]
                if order=='halves':
                    A=sum(((r_>>j)&1)<<j for j in range(k)); B=sum(((r_>>(k+j))&1)<<j for j in range(k))
                else:
                    A=sum(((r_>>(2*j))&1)<<j for j in range(k)); B=sum(((r_>>(2*j+1))&1)<<j for j in range(k))
                ci=((r_>>(2*k))&1) if cin else 0
                if outint(idx)!=A+B+ci: ok=False;break
            if ok: return f'ADDER_{k}bit' + ('_cin' if cin else '')
    # comparator 2-output
    if nOut>=2 and nIn%2==0:
        k=nIn//2
        for nm,fn in [('LT_EQ',lambda A,B:(A<B,A==B)),('GT_EQ',lambda A,B:(A>B,A==B))]:
            if all(tuple(val(i,idx) for i in range(2))==tuple(int(x) for x in fn(inint(idx,k,0),inint(idx,k,k))) for idx in range(min(K,800))):
                return 'CMP2_'+nm
    # single output
    if nOut==1:
        f=lambda idx: val(0,idx)
        bits=[tuple((rows[idx]>>j)&1 for j in range(nIn)) for idx in range(K)]
        if nIn==0: return 'const'
        cands={}
        andall=lambda b:1 if all(b) else 0
        par=lambda b:sum(b)%2
        cands['AND_all']=andall; cands['OR_all']=lambda b:1 if any(b) else 0
        cands['NAND_all']=lambda b:1-andall(b); cands['NOR_all']=lambda b:1-(1 if any(b) else 0)
        cands['XOR_all']=par; cands['XNOR_all']=lambda b:1-par(b)
        if nIn%2==1: cands['MAJORITY']=lambda b:1 if sum(b)*2>len(b) else 0
        for nm,fn in cands.items():
            if all(f(i)==fn(bits[i]) for i in range(K)): return nm
        for j in range(nIn):
            if all(f(i)==bits[i][j] for i in range(K)): return f'INPUT{j}'
            if all(f(i)==1-bits[i][j] for i in range(K)): return f'NOT_INPUT{j}'
        c0=f(0); cols=[f(rows.index(1<<j) if (1<<j) in rows else 0)^c0 for j in range(nIn)]
        def aff(i):
            v=c0
            for j in range(nIn):
                if (rows[i]>>j)&1: v^=cols[j]
            return v
        if all(f(i)==aff(i) for i in range(K)): return 'XOR_linear'
        if nIn%2==0:
            k=nIn//2
            for nm,fn in [('LT',lambda A,B:A<B),('GT',lambda A,B:A>B),('EQ',lambda A,B:A==B)]:
                if all(f(i)==(1 if fn(inint(i,k,0),inint(i,k,k)) else 0) for i in range(min(K,800))): return 'CMP_'+nm
        pc=defaultdict(set)
        for i in range(K): pc[sum(bits[i])].add(f(i))
        if all(len(v)==1 for v in pc.values()): return 'THRESHOLD'
        return 'OPAQUE_1out'
    # structural / avalanche
    flips=[]
    for t in range(20):
        idx=random.randrange(K); j=random.randrange(nIn)
        r2=rows[idx]^(1<<j)
        idx2=rows.index(r2) if r2 in rows else None
        if idx2 is None: continue
        d=sum(1 for i in range(nOut) if val(i,idx)!=val(i,idx2))
        flips.append(d/nOut)
    av=sum(flips)/len(flips) if flips else 0
    return f'MULTI_avalanche{round(av,2)}'

for r in recs:
    r['label']=classify(r)

json.dump([{k:v for k,v in r.items() if k not in ('blob','gatesp')} for r in recs],open('census/analysis3.json','w'))
print('total',len(recs))
print('\n== labels (all sampled circuits)')
for l,c in Counter(r['label'] for r in recs).most_common(): print(f'  {c:5d}  {l}')
by=defaultdict(list)
for r in recs: by[r['sha']].append(r)
print('\n== distinct netlists:',len(by))
rows=[]
for sha,grp in sorted(by.items(),key=lambda kv:-len(kv[1])):
    labs=Counter(g['label'] for g in grp)
    rows.append((len(grp),grp[0]['gates'],grp[0]['nIn'],grp[0]['nOut'],max(labs,key=labs.get),sha[:10]))
print(' copies gates nIn nOut label            sha')
for r in rows: print(f' {r[0]:6d} {r[1]:5d} {r[2]:4d} {r[3]:4d}  {r[4]:18s} {r[5]}')
