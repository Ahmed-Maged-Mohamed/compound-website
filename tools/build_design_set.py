"""The consultant's design set on the site: the sheets exported from MASAR1_Villa150B_DESIGN.rvt
(MASAR1-presentation/sheets/design_set/<no>.png + .pdf) become public/work/design/<no>.webp (screen),
<no>_full.webp (zoom) and <no>.pdf, with index.json for src/meet.js.

    python tools/build_design_set.py
"""
import json, os, shutil
from PIL import Image

SRC = 'F:/confidential/MASAR1-presentation/sheets/design_set'
DST = 'F:/confidential/compound-website/public/work/design'
ORDER = ['A-101', 'A-102', 'A-103', 'A-201', 'A-202', 'A-203', 'A-204', 'A-301', 'A-302', 'S-101', 'S-102', 'P-101', 'E-101', 'E-102']
TITLES = {
    'A-101': ('Ground floor plan', 'مسقط الدور الأرضي'), 'A-102': ('First floor plan', 'مسقط الدور الأول'), 'A-103': ('Roof plan', 'مسقط السقف'),
    'A-201': ('South elevation', 'الواجهة الجنوبية'), 'A-202': ('North elevation', 'الواجهة الشمالية'), 'A-203': ('East elevation', 'الواجهة الشرقية'),
    'A-204': ('West elevation', 'الواجهة الغربية'), 'A-301': ('Section A-A', 'قطاع أ-أ'), 'A-302': ('Section B-B', 'قطاع ب-ب'),
    'S-101': ('Ground beams and columns', 'الكمرات الأرضية والأعمدة'), 'S-102': ('First floor slab and beams', 'بلاطة وكمرات الدور الأول'),
    'P-101': ('Ground floor plumbing', 'الأعمال الصحية · الدور الأرضي'), 'E-101': ('Ground floor power', 'القوى · الدور الأرضي'), 'E-102': ('Ground floor lighting', 'الإنارة · الدور الأرضي'),
}

os.makedirs(DST, exist_ok=True)
given = {}
if os.path.exists(f'{SRC}/index.json'):
    try:
        given = {d['no']: d for d in json.load(open(f'{SRC}/index.json', encoding='utf-8'))}
    except Exception as e:
        print('index.json not read:', e)
found = [n for n in ORDER if os.path.exists(f'{SRC}/{n}.png')]
extra = sorted(n[:-4] for n in os.listdir(SRC) if n.endswith('.png') and n[:-4] not in ORDER)
index = []
for no in found + extra:
    im = Image.open(f'{SRC}/{no}.png').convert('RGB')
    full = im if im.width <= 6000 else im.resize((6000, round(im.height * 6000 / im.width)), Image.LANCZOS)
    full.save(f'{DST}/{no}_full.webp', 'WEBP', quality=86, method=6)
    im.resize((2400, round(im.height * 2400 / im.width)), Image.LANCZOS).save(f'{DST}/{no}.webp', 'WEBP', quality=90, method=6)
    if os.path.exists(f'{SRC}/{no}.pdf'):
        shutil.copyfile(f'{SRC}/{no}.pdf', f'{DST}/{no}.pdf')
    g = given.get(no, {})
    en, ar = TITLES.get(no, (g.get('title', no), g.get('title_ar', '')))
    index.append({'no': no, 'title': en, 'title_ar': ar or g.get('title_ar', ''), 'scale': g.get('scale') or '1:50'})
    print(no, im.size, os.path.getsize(f'{DST}/{no}.webp') // 1024, 'KB /', os.path.getsize(f'{DST}/{no}_full.webp') // 1024, 'KB')
json.dump(index, open(f'{DST}/index.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(index), 'drawings')
