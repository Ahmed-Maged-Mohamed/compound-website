import ezdxf, json, numpy as np, collections
d=ezdxf.readfile('west.dxf')
U=json.load(open('F:/confidential/compound-website/public/data/units.json',encoding='utf-8'))['units']
L={}
for bn,s in [('X-REF-PLOTS','E'),('X-REF-PLOTS West','W')]:
    b=d.blocks.get(bn)
    polys=[np.array([(p[0],p[1]) for p in e.get_points()]) for e in b if e.dxftype()=='LWPOLYLINE' and e.dxf.layer.endswith('00-land') and e.closed]
    for e in b:
        if e.dxftype()=='INSERT' and e.attribs:
            no=int(e.attribs[0].dxf.text); p=np.array([e.dxf.insert.x,e.dxf.insert.y])
            poly=None
            from matplotlib.path import Path
            for q in polys:
                if Path(q).contains_point(p): 
                    if poly is None or abs(np.cross(q[:-1],q[1:]).sum())<abs(np.cross(poly[:-1],poly[1:]).sum()): poly=q
            L[f'{no}{s}']=dict(no=no,side=s,lay=e.dxf.layer.split('$')[-1].replace('F.F.L.','').strip(),pt=p.tolist(),poly=None if poly is None else poly.tolist())
print(len(L), sum(v['poly'] is not None for v in L.values()))
json.dump(L,open('plots.json','w'))
