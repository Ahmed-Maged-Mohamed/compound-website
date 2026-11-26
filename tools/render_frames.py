# Render base frames for the before/after slider.
# blender -b <file.blend> --python render_frames.py -- <out_dir> <cam1,cam2,...> <prefix>
import bpy, sys, os
a = sys.argv[sys.argv.index('--') + 1:]
out, cams, prefix = a[0], a[1].split(','), a[2]
os.makedirs(out, exist_ok=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 64
sc.cycles.use_denoising = True
try:
    sc.cycles.device = 'GPU'
except Exception:
    pass
sc.render.resolution_x, sc.render.resolution_y = 1600, 900
sc.render.image_settings.file_format = 'JPEG'
sc.render.image_settings.quality = 90
for c in cams:
    cam = bpy.data.objects.get(c)
    if not cam:
        print('MISSING', c); continue
    sc.camera = cam
    sc.render.filepath = os.path.join(out, f'{prefix}_{c}.jpg')
    bpy.ops.render.render(write_still=True)
    print('RENDERED', sc.render.filepath)
