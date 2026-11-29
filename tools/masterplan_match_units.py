import json, numpy as np, collections
U=json.load(open('F:/confidential/compound-website/public/data/units.json',encoding='utf-8'))['units']
L=json.load(open('plots.json'))
T=json.load(open('C:/Users/OMAR_R~1/AppData/Local/Temp/claude/f0055fc59603d01f/787b9228-da6a-4538-b046-a22c029616b8/scratchpad/newdata/units.json'))
bua={f'{r[0]}{s}':r for s in 'EW' for r in T[s]}
keys=[k for k in L if k in bua and bua[k][4] in (400,414,510,620)]
print('villa labels',len(keys), collections.Counter(bua[k][4] for k in keys))
P=np.array([np.mean(L[k]['poly'],0) if L[k]['poly'] else L[k]['pt'] for k in keys])
Q=np.array([[u['x'],u['y']] for u in U])
def nn(A,B):
    D=((A[:,None]-B[None])**2).sum(-1); j=D.argmin(1); return np.sqrt(D[np.arange(len(A)),j]),j
# similarity init: centre + scale; try rotations and mirror
Pc=P-P.mean(0); Qc=Q-Q.mean(0); s=np.sqrt((Qc**2).sum()/ (Pc**2).sum())
best=None
for mir in (1,-1):
  for ang in np.radians(np.arange(0,360,5)):
    R=np.array([[np.cos(ang),-np.sin(ang)],[np.sin(ang),np.cos(ang)]])
    A0=(Pc*[1,mir])@R.T*s
    A=A0.copy()
    for it in range(25):
        dd,j=nn(A,Qc)
        # similarity Procrustes on (Pc*mir) -> Qc[j]
        X=Pc*[1,mir]; Y=Qc[j]; mx,my=X.mean(0),Y.mean(0)
        H=(X-mx).T@(Y-my); u,S,vt=np.linalg.svd(H); Rr=(u@vt).T
        if np.linalg.det(Rr)<0: break
        sc=S.sum()/((X-mx)**2).sum(); A=(X-mx)@Rr.T*sc+my
    dd,j=nn(A,Qc); m=np.median(dd)
    if best is None or m<best[0]: best=(m,dd,j,mir,ang,A.copy())
m,dd,j,mir,ang,A=best
print('median',m,'p90',np.percentile(dd,90),'max',dd.max(),'unique',len(set(j)),'mirror',mir)
# one-to-one: Hungarian-lite greedy by distance
A_D=None
import itertools
D=np.sqrt(((A[:,None]-Qc[None])**2).sum(-1)) if False else None
D=np.sqrt(((A[:,None]-Qc[None])**2).sum(-1))
pairs=sorted(((D[i,k],i,k) for i in range(len(A)) for k in range(len(Qc)) if D[i,k]<40))
ui,uk,asg=set(),set(),{}
for dist,i,k in pairs:
    if i in ui or k in uk: continue
    ui.add(i); uk.add(k); asg[i]=(k,dist)
print('assigned',len(asg),'max dist',max(v[1] for v in asg.values()))
b2t={400:'Villa 150 B',414:'Villa 150 A',510:'Villa 200',620:'Villa 250'}
ct=collections.Counter(); side=collections.Counter()
res={}
for i,(k,dist) in asg.items():
    key=keys[i]; u=U[k]; ct[(b2t[bua[key][4]],u['type'])]+=1; side[(key[-1],u['compound'])]+=1
    res[u['mark']]=dict(key=key,dist=round(float(dist),2))
print(side); [print('  ',a,b) for a,b in ct.most_common()]
print('unassigned site units',[U[k]['mark'] for k in range(len(U)) if k not in uk])
json.dump(res,open('assign.json','w'))
un=[keys[i] for i in range(len(keys)) if i not in asg]; print('unassigned official',un, [L[k]['pt'] for k in un])
v=[u for u in U if u['mark']=='V-396'][0]; dd=np.sqrt(((Qc-(np.array([v['x'],v['y']])-Q.mean(0)))**2).sum(1)); print('V-396 nearest site units', sorted(dd)[1:3])
# where would the unassigned official sit in site coords
X=P*[1,mir]; Xc=X-X.mean(0)
# ---------- write the official villa list ----------
import statistics
Qm=Q.mean(0)
b2t={400:'Villa 150 B',414:'Villa 150 A',510:'Villa 200',620:'Villa 250'}
siteOf={U[k]['mark']:(i,dist) for i,(k,dist) in asg.items()}
new=[]
rate=42250   # EGP per m2 BUA (demo, = old 150 B price / 400 m2)
med={b:statistics.median([bua[k][1] for k in keys if bua[k][4]==b]) for b in b2t}
def price(b,plot): return int(round((b*rate + (plot-med[b])*9000)/50000)*50000)
for u in U:
    if u['mark'] not in siteOf: continue
    i,dist=siteOf[u['mark']]; key=keys[i]; r=bua[key]
    v=dict(u); v['ref']=u['mark']; v['mark']=f"{r[0]} {key[-1]}"; v['no']=r[0]
    v['type']=b2t[r[4]]; v['gfa']=r[4]; v['footprint']=r[2]; v['plot']=r[1]; v['cover']=r[3]
    v['source']='Approved masterplan (Insight Land Designs): plot, type and areas; position from the model'
    v['price']=price(r[4],r[1]); new.append(v)
# the plot missing from the model: 143 E
i=keys.index('143E'); r=bua['143E']; p=A[i]+Qm
near=min(new,key=lambda x:(x['x']-p[0])**2+(x['y']-p[1])**2)
v=dict(near); v.update(id=0,ref='',mark='143 E',no=143,type=b2t[r[4]],gfa=r[4],footprint=r[2],plot=r[1],cover=r[3],x=round(float(p[0]),2),y=round(float(p[1]),2),
  source='Approved masterplan (Insight Land Designs); not in the 3D model yet',status='available',price=price(r[4],r[1]))
new.append(v)
new.sort(key=lambda x:(x['compound']!='West',x['no']))
print(len(new),collections.Counter(x['type'] for x in new),collections.Counter(x['compound'] for x in new), 'near of 143E',near['mark'],near['type'])
json.dump({'units':new},open('units_new.json','w'),ensure_ascii=False)
