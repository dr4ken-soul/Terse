import json,random
from collections import Counter,defaultdict
from tap02 import parse
from lib import dec_bytes
random.seed(9)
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
    return [w[2+nIn+idx-nOut+i] for i in range(nOut)]

nls=json.load(open('census/netlists.json'))
info={f"{o['cpu']}:{o['id']}":o for o in json.load(open('census/info.json'))}
seen={}
for k,h in nls.items():
    o=info.get(k)
    if not o: continue
    blob=dec_bytes(h)
    key=__import__('hashlib').sha256(blob).hexdigest()
    if key in seen: continue
    seen[key]={'k':k,'cpu':o['cpu'],'id':o['id'],'nIn':o['nIn'],'nOut':o['nOut'],'nState':o['nState'],'gates':o['gates'],'blob':blob}
print('distinct',len(seen))
print(f"{'gates':>6} {'nIn':>4} {'nOut':>4} {'ident':>5} {'ident/out':>9} {'essIn(med)':>10} {'avalanche':>9}  label")
for key,r in sorted(seen.items(),key=lambda kv:-kv[1]['gates']):
    if r['nState']>0: continue
    g=parse(r['blob'])
    if g is None or any(x[0]!=0 for x in g): continue
    nIn,nOut=r['nIn'],r['nOut']
    if nIn>13:
        base=[random.randrange(1<<nIn) for _ in range(120)]
        rows=list(base)
        for b in base[:60]:
            for j in random.sample(range(nIn),2): rows.append(b^(1<<j))
        outs=sim_rows(g,nIn,nOut,rows)
        if outs is None: print('  simfail'); continue
        K=len(rows)
        val=lambda i,idx:(outs[i]>>idx)&1
        # avalanche over base/flip pairs
        av=[];ess=defaultdict(int)
        for t in range(40):
            i0=t; i1=K- 1 - (t%len(rows[120:])) if len(rows)>120 else 0
            d=sum(1 for i in range(nOut) if val(i,i0)!=val(i,i1))
            av.append(d/nOut)
        ident=all(all(val(i,idx)==((rows[idx]>>i)&1) for i in range(min(nIn,nOut))) for idx in range(0,K,7))
        # essential inputs per output (sample)
        essc=[]
        for i in range(min(nOut,6)):
            cnt=0
            for j in range(nIn):
                ch=False
                for t in range(6):
                    b=random.randrange(1<<nIn); rows2=[b,b^(1<<j)]
                    o2=sim_rows(g,nIn,nOut,rows2)
                    if o2 and ((o2[i]>>0)&1)!=((o2[i]>>1)&1): ch=True;break
                cnt+=ch
            essc.append(cnt)
        print(f"{r['gates']:6d} {nIn:4d} {nOut:4d} {str(ident):>5} {'':>9} {sum(essc)/len(essc):10.1f} {sum(av)/len(av):9.2f}  opaque-hi-nIn")
