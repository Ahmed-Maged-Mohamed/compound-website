# Run: blender -b masar1_city.blend --python export_city.py -- <out_dir>
import bpy, sys, os
D = r"Z:\R&D\ahmed maged\MASAR1_3D_Package\blender"
OUT = sys.argv[sys.argv.index('--') + 1]
os.makedirs(OUT, exist_ok=True)

BUILDING = {'MASAR_Glass', 'MASAR_Metal', 'MASAR_Paving', 'MASAR_Plaster_White', 'MASAR_Pool_Water',
            'MASAR_Roof_Tile', 'MASAR_Stone', 'MASAR_Trim', 'MASAR_Wood'}
# material of each city building object -> reused on the batch objects
matmap = {}
for n in BUILDING:
    o = bpy.data.objects.get(n)
    if o and o.active_material:
        matmap[n] = o.active_material

# remove the giant plane and the merged buildings (the batches replace them)
for o in list(bpy.data.objects):
    if o.name == 'Plane' or o.name in BUILDING:
        bpy.data.objects.remove(o, do_unlink=True)

# trees: parent to an empty so the exporter writes EXT_mesh_gpu_instancing
trees = bpy.data.collections.get('Trees')
emp = bpy.data.objects.new('TREES', None)
bpy.context.scene.collection.objects.link(emp)
for o in trees.objects:
    if o.type == 'MESH' and not o.name.startswith('proto'):
        mw = o.matrix_world.copy(); o.parent = emp; o.matrix_world = mw
protos = [o for o in bpy.data.objects if o.name.startswith('proto')]
for p in protos:
    p.hide_render = True

def export(path, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.hide_set(False); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
        export_apply=True, export_cameras=True, export_lights=False,
        export_gpu_instances=True, export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7, export_draco_position_quantization=14,
        export_draco_normal_quantization=10, export_draco_texcoord_quantization=12,
        export_image_format='WEBP', export_extras=True)

site = [o for o in bpy.data.objects if o.type in ('MESH', 'CAMERA', 'EMPTY') and not o.name.startswith('proto')]
export(os.path.join(OUT, 'site.glb'), site)

# batches
before = set(bpy.data.objects)
bpy.ops.wm.obj_import(filepath=D + r"\city_batches.obj", forward_axis='Y', up_axis='Z')
new = [o for o in bpy.data.objects if o not in before]
for o in new:
    mat = o.name.split('__', 1)[1].split('.')[0]
    o.data.materials.clear()
    if mat in matmap:
        o.data.materials.append(matmap[mat])
    o['batch'] = o.name.split('__')[0]
export(os.path.join(OUT, 'batches.glb'), new)
print('EXPORT DONE', {f: os.path.getsize(os.path.join(OUT, f)) // 1024 for f in os.listdir(OUT)})
