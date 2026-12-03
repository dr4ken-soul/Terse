import json
from collections import Counter,defaultdict
recs=json.load(open('census/analysis3.json'))
cp=json.load(open('census/cpus.json'))
print('== scale')
print('processors',len(cp['cpus']))
tot=sum((n-1) for n in cp['next'] if n)
print('total circuits (sum nextId-1)',tot)
top=sorted([(n-1,c) for n,c in zip(cp['next'],cp['cpus']) if n],reverse=True)[:6]
for n,c in top: print(f'   {n:6d} circuits  {c}')
print('== sample')
print('sampled circuits',len(recs))
print('distinct netlists',len({r['sha'] for r in recs}))
print('== labels')
for l,c in Counter(r['label'] for r in recs).most_common(12): print(f'  {c:5d} {l}')
triv=sum(1 for r in recs if r['label'] in ('NAND_all','AND_all','OR_all','const','INPUT0','NOT_INPUT0','XNOR_all','sequential') and r['gates']<=10)
print('trivial(<=10 gates, simple)',triv)
print('== inventory of distinct netlists')
by=defaultdict(list)
for r in recs: by[r['sha']].append(r)
inv=[]
for sha,g in by.items():
    labs=Counter(x['label'] for x in g)
    lab=max(labs,key=labs.get)
    nz=[x for x in g if x['label']!=lab] or g
    inv.append({'copies':len(g),'gates':g[0]['gates'],'nIn':g[0]['nIn'],'nOut':g[0]['nOut'],'label':lab,
                'cpu':g[0]['cpu'],'id':g[0]['id'],'alt':dict(labs) if len(labs)>1 else {}})
inv.sort(key=lambda x:-x['copies'])
import csv
with open('census/inventory.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=['copies','gates','nIn','nOut','label','cpu','id'])
    w.writeheader()
    for r in inv: w.writerow({k:r[k] for k in w.fieldnames})
print(f"{'copies':>6} {'gates':>6} {'in':>3} {'out':>4}  label")
for r in inv: print(f"{r['copies']:6d} {r['gates']:6d} {r['nIn']:3d} {r['nOut']:4d}  {r['label']}   e.g. {r['cpu']}:{r['id']}")
# non-trivial unique
mt=[r for r in inv if r['gates']>=15]
print('\nnon-trivial distinct netlists (>=15 gates):',len(mt),'covering',sum(r['copies'] for r in mt),'of',len(recs),'sampled circuits')
