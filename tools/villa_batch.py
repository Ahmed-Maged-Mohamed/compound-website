import bpy, json, sys, mathutils
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
bpy.ops.wm.obj_import(filepath=r"Z:\R&D\ahmed maged\MASAR1_3D_Package\blender\city_batches.obj", forward_axis='Y', up_axis='Z')
dg = bpy.context.evaluated_depsgraph_get()
trees = []
for o in bpy.data.objects:
    if o.type == 'MESH' and '__' in o.name:
        trees.append((o.name.split('__')[0], BVHTree.FromObject(o, dg)))
vs = json.load(open(src))
res = {}
for v in vs:
    if not v.get('outline'):
        continue
    xs = [p[0] for p in v['outline']]; ys = [p[1] for p in v['outline']]
    c = mathutils.Vector((sum(xs) / len(xs), sum(ys) / len(ys), 200))
    best = None
    for name, t in trees:
        hit = t.ray_cast(c, mathutils.Vector((0, 0, -1)))
        if hit[0] is not None and (best is None or hit[3] < best[1]):
            best = (name, hit[3], hit[0].z)
    if best is None:  # nearest surface instead
        for name, t in trees:
            n = t.find_nearest(mathutils.Vector((c.x, c.y, 5)))
            if n[0] is not None and (best is None or n[3] < best[1]):
                best = (name, n[3], n[0].z)
    res[v['id']] = {'batch': best[0], 'top': round(best[2], 2)}
json.dump(res, open(out, 'w'))
import collections
print('BATCHMAP', len(res), collections.Counter(r['batch'] for r in res.values()).most_common(50))
