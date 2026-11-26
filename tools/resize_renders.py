# blender -b --python resize_renders.py -- <project_dir>
# Scales the Blender frames (renders-src) and AI renders (renders-ai) to 1920x1080 web JPEGs in public/renders.
import bpy, sys, os
root = sys.argv[sys.argv.index('--') + 1]
out = os.path.join(root, 'public', 'renders')
os.makedirs(out, exist_ok=True)
sc = bpy.context.scene
sc.view_settings.view_transform = 'Standard'  # keep the source colours unchanged
sc.view_settings.look = 'None'
s = sc.render.image_settings
s.file_format = 'JPEG'; s.quality = 80; s.color_mode = 'RGB'
for name in ('villa_a', 'villa_d', 'city_lagoon'):
    for folder, tag in (('renders-src', 'before'), ('renders-ai', 'after')):
        img = bpy.data.images.load(os.path.join(root, folder, name + '.jpg'))
        img.scale(1920, 1080)
        dst = os.path.join(out, f'{name}-{tag}.jpg')
        img.save_render(dst, scene=sc)
        print('SAVED', dst, os.path.getsize(dst) // 1024, 'KB')
