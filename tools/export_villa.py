# Run: blender -b hero_villa.blend --python export_villa.py -- <out_dir>
import bpy, sys, os
D = r"Z:\R&D\ahmed maged\MASAR1_3D_Package\blender"
OUT = sys.argv[sys.argv.index('--') + 1]
os.makedirs(OUT, exist_ok=True)

def export(path, objs, cams=False):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.hide_set(False); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
        export_apply=True, export_cameras=cams, export_lights=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
        export_image_format='WEBP', export_extras=True)

# material lookup by hero object name prefix
mats = {}
for o in bpy.data.objects:
    if o.type == 'MESH' and o.active_material:
        mats.setdefault(o.name.split('.')[0], o.active_material)
def find(key):
    for k, m in mats.items():
        if k.startswith(key):
            return m
    return None

hero = [o for o in bpy.data.objects if o.type in ('MESH', 'CAMERA')]
export(os.path.join(OUT, 'villa.glb'), hero, cams=True)

rebar = bpy.data.materials.new('Rebar'); rebar.diffuse_color = (0.25, 0.2, 0.18, 1)
rebar.use_nodes = True
bsdf = rebar.node_tree.nodes.get('Principled BSDF')
if bsdf:
    bsdf.inputs['Base Color'].default_value = (0.25, 0.2, 0.18, 1); bsdf.inputs['Metallic'].default_value = 0.8
conc = bpy.data.materials.new('Concrete'); conc.use_nodes = True
b2 = conc.node_tree.nodes.get('Principled BSDF')
if b2:
    b2.inputs['Base Color'].default_value = (0.55, 0.55, 0.53, 1); b2.inputs['Roughness'].default_value = 0.9

before = set(bpy.data.objects)
bpy.ops.wm.obj_import(filepath=D + r"\villa_steps.obj", forward_axis='Y', up_axis='Z')
new = [o for o in bpy.data.objects if o not in before]
for o in new:
    step, mat = o.name.split('__', 1)
    mat = mat.split('.')[0]
    o['step'] = step.split('_')[0]
    o.data.materials.clear()
    m = rebar if mat == 'none' else conc if mat == 'MASAR_Concrete' else find(mat) or find(mat.split('_')[0])
    if m: o.data.materials.append(m)
export(os.path.join(OUT, 'villa_steps.glb'), new)
print('EXPORT DONE', {f: os.path.getsize(os.path.join(OUT, f)) // 1024 for f in os.listdir(OUT)})
