"""The contractor's BOQ workbook on the site: MASAR1_150B_BOQ.xlsx (QS team, read from the Revit model) as JSON the
page draws like Excel (src/meet.js), plus a copy of the workbook to download. The tool name in the workbook's
source line is replaced by the company name, the same as the rest of the site.

    python tools/build_boq_book.py
"""
import json, os, shutil
import openpyxl
from openpyxl.utils import get_column_letter

SRC = 'F:/confidential/MASAR1-presentation/qs/MASAR1_150B_BOQ.xlsx'
SITE = 'F:/confidential/compound-website/public'
NAME = [('the FirstOption Revit MCP', 'WideVues AI'), ('FirstOption Revit MCP', 'WideVues AI'), ('FirstOption', 'WideVues')]


def clean(v):
    if isinstance(v, str):
        for a, b in NAME:
            v = v.replace(a, b)
    return v


# 1. a copy to download, with the name fixed
os.makedirs(f'{SITE}/work/qs', exist_ok=True)
dst = f'{SITE}/work/qs/MASAR1_150B_BOQ.xlsx'
shutil.copyfile(SRC, dst)
wb = openpyxl.load_workbook(dst)
for ws in wb.worksheets:
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value, str) and 'FirstOption' in c.value:
                c.value = clean(c.value)
wb.save(dst)

# 2. what the page draws: cell values (formulas evaluated), column widths, bold / filled header cells, number formats
wb = openpyxl.load_workbook(SRC, data_only=True)
book = {'file': 'MASAR1_150B_BOQ.xlsx', 'sheets': []}
for ws in wb.worksheets:
    cols = ws.max_column
    widths = [round((ws.column_dimensions[get_column_letter(i)].width or 9) * 7.2) for i in range(1, cols + 1)]
    rows = []
    for r in ws.iter_rows(min_row=1, max_row=ws.max_row):
        out = []
        for c in r[:cols]:
            v = clean(c.value)
            fill = c.fill.fgColor.rgb if c.fill and c.fill.fill_type == 'solid' and isinstance(c.fill.fgColor.rgb, str) else None
            st = ''.join(k for k, on in (('b', bool(c.font and c.font.b)), ('h', fill not in (None, '00000000'))) if on)
            fmt = c.number_format if isinstance(v, (int, float)) and c.number_format not in ('General',) else ''
            out.append([v, st, fmt] if (st or fmt) else v)
        rows.append(out)
    while rows and all((x[0] if isinstance(x, list) else x) in (None, '') for x in rows[-1]):
        rows.pop()
    book['sheets'].append({'name': ws.title, 'widths': widths, 'freeze': ws.freeze_panes, 'rows': rows})
    print(ws.title, len(rows), 'rows x', cols)
json.dump(book, open(f'{SITE}/data/boq_book.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('ok', os.path.getsize(f'{SITE}/data/boq_book.json') // 1024, 'KB')
