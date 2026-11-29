"""Data for the role screens (developer decisions, consultant certification and inspections, contractor builder's work).

REAL: the 149 Navisworks clashes of villa 150 B (MASAR1-presentation/navis/clash_pairs.tsv), their classes and actions
(public/data/clash.json), the payment certificates (public/data/ipc.json, rates DEMO).
DEMO (labelled on screen): cost / time impact of the decisions, the variations, the contractor's claimed percentages,
the inspection records. Writes public/data/roles.json.

    python tools/build_roles_data.py
"""
import csv, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TSV = os.path.join(ROOT, '..', 'MASAR1-presentation', 'navis', 'clash_pairs.tsv')
clash = json.load(open(os.path.join(ROOT, 'public/data/clash.json'), encoding='utf-8'))
ipc = json.load(open(os.path.join(ROOT, 'public/data/ipc.json'), encoding='utf-8'))
CLASS = {g['pair']: (g['class'], g['action']) for g in clash['groups']}
ACTION_AR = {
    'Sleeve / opening at the penetration (no redesign)': 'جلبة أو فتحة عند الاختراق (دون إعادة تصميم)',
    'Re-route below the beam soffit, or sleeve through the beam web with structural approval; never through a column': 'تحويل المسار أسفل بطنية الكمرة، أو جلبة في جذع الكمرة باعتماد إنشائي؛ لا تمر أبداً في عمود',
    'Sleeve + trimming bars around the slab penetration': 'جلبة مع أسياخ تقوية حول فتحة البلاطة',
    'Fixture sits on the slab: approve': 'الجهاز مركّب على البلاطة: يُعتمد',
    'Drop the pipe under the duct or offset the duct': 'إنزال الماسورة أسفل مجرى الهواء أو إزاحة المجرى',
    'Move the fixture clear of the column face': 'إبعاد الجهاز عن وجه العمود',
}

items = []
for r in csv.DictReader(open(TSV, encoding='utf-8'), delimiter='\t'):
    pair = f"{r['catA']} x {r['catB']}"
    if pair not in CLASS:
        pair = f"{r['catB']} x {r['catA']}"
    cls, action = CLASS.get(pair, ('Design decision', ''))
    z = float(r['z_m'] or 0)
    items.append({'no': len(items) + 1, 'pair': pair, 'cls': cls, 'action': action,
                  'a': f"{r['catA']} {r['idA']}", 'b': f"{r['catB']} {r['idB']}",
                  'mm': round(float(r['penetration_mm']), 1), 'level': 'GF' if z < 2.0 else 'FF',
                  'x': round(float(r['x_m']), 2), 'y': round(float(r['y_m']), 2)})

bw = [i for i in items if i['cls'] == 'Builders work']
dd = [i for i in items if i['cls'] == 'Design decision']

# developer decisions: one line per clash group that needs a design decision; cost / days are DEMO
IMPACT = {'Structural Framing x Pipes': (420, 3), 'Structural Columns x Pipes': (260, 2), 'Structural Rebar x Pipe Fittings': (35, 0),
          'Structural Rebar x Pipes': (30, 0), 'Structural Framing x Pipe Fittings': (90, 1), 'Pipes x Ducts': (45, 1),
          'Structural Columns x Pipe Fittings': (60, 1), 'Structural Columns x Plumbing Fixtures': (25, 0)}
decisions = []
for g in clash['groups']:
    if g['class'] != 'Design decision':
        continue
    k, d = IMPACT.get(g['pair'], (50, 1))
    decisions.append({'pair': g['pair'], 'n': g['n'], 'worst_mm': g['worst_mm'], 'action': g['action'], 'action_ar': ACTION_AR.get(g['action'], g['action']), 'egp_k': k * g['n'] // 4, 'days': d})
variations = [
    {'id': 'VO-03', 'what': 'Premium finish upgrade, batch B05 (6 villas)', 'what_ar': 'ترقية التشطيب إلى ممتاز، الدفعة B05 (٦ فيلات)', 'egp_k': 2880, 'days': 0},
    {'id': 'VO-04', 'what': 'Solar water heaters on the roofs, phase 1', 'what_ar': 'سخانات شمسية على الأسطح، المرحلة ١', 'egp_k': 1950, 'days': 6},
    {'id': 'VO-05', 'what': 'Garden-side pergola, villa type 150 B', 'what_ar': 'برجولة جهة الحديقة، نموذج ١٥٠ ب', 'egp_k': 1240, 'days': 4},
]

# consultant certification of the last certificate: measured = the model's % per stage (real calculation),
# claimed = the contractor's figures (DEMO: two stages over-claimed)
last = ipc['certificates'][-1]
villas = ipc['project_value_150B'] / ipc['villa_value']
certify = []
for i, s in enumerate(ipc['stages']):
    measured = last['by_stage'][i] / (s['value'] * villas) * 100
    claimed = measured + (6.0 if i in (6, 9) else 0) if measured > 0 else 0  # DEMO over-claim on two slab stages
    certify.append({'stage': s['name'], 'claimed': round(min(100, claimed), 1), 'measured': round(measured, 1),
                    'value_m': round(s['value'] * villas / 1e6, 2)})
over_m = sum((c['claimed'] - c['measured']) / 100 * c['value_m'] for c in certify)

inspections = [  # DEMO records, linked to real model element categories and batches
    ('IR-118', 'Footing rebar F1 (16 nr)', 'تسليح القواعد F1 (١٦ قاعدة)', 'B06', 'ok'),
    ('IR-119', 'Column necks NC1-NC16', 'رقاب الأعمدة NC1-NC16', 'B06', 'ok'),
    ('IR-120', 'Tie beams, ground floor', 'الميد، الدور الأرضي', 'B05', 'noted'),
    ('IR-121', 'Ground slab rebar and 25 sleeves', 'تسليح البلاطة الأرضية و٢٥ جلبة', 'B05', 'ok'),
    ('IR-122', 'Ground-floor columns C1-C16', 'أعمدة الدور الأرضي C1-C16', 'B04', 'ok'),
    ('NCR-07', 'Rebar cover below 25 mm, column C9', 'غطاء خرساني أقل من ٢٥ مم، العمود C9', 'B04', 'open'),
    ('IR-123', 'First-floor slab formwork and levels', 'شدة ومناسيب سقف الدور الأرضي', 'B03', 'rej'),
    ('IR-124', 'First-floor slab rebar (re-inspection)', 'تسليح سقف الدور الأرضي (إعادة استلام)', 'B03', 'ok'),
    ('IR-125', 'Ground-floor block walls, 73 sleeves', 'حوائط الدور الأرضي، ٧٣ جلبة', 'B02', 'noted'),
    ('NCR-08', 'Pipe through a beam web without approval, villa 176 W', 'ماسورة تخترق جذع كمرة دون اعتماد، فيلا ١٧٦ غرب', 'B02', 'open'),
]

out = {
    'note': 'Clashes, classes and actions are REAL (villa 150 B, Navisworks). Cost/time impacts, variations, the claimed % and the inspection records are DEMO.',
    'builders_work': [{k: i[k] for k in ('no', 'pair', 'a', 'b', 'mm', 'level', 'action')} for i in bw],
    'builders_by_level': {lv: sum(1 for i in bw if i['level'] == lv) for lv in ('GF', 'FF')},
    'builders_in_walls': sum(1 for i in bw if i['pair'].startswith('Walls')),
    'design_items': len(dd),
    'decisions': decisions,
    'variations': variations,
    'certificate': {'no': last['no'], 'gross_m': round(last['gross_cum'] / 1e6, 2), 'due_m': round(last['due'] / 1e6, 2), 'over_m': round(over_m, 2)},
    'certify': certify,
    'inspections': [{'no': a, 'what': b, 'what_ar': b2, 'batch': c, 'result': d} for a, b, b2, c, d in inspections],
}
json.dump(out, open(os.path.join(ROOT, 'public/data/roles.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('builders work', len(bw), out['builders_by_level'], 'in walls', out['builders_in_walls'], '| design items', len(dd),
      '| decisions', len(decisions), '| over-claim M', round(over_m, 2))
