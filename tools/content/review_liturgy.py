#!/usr/bin/env python3
"""مراجعة ترتيب القداس وحدة وحدة، بالترتيب وبالطقس.

يقرأ إعداد القداس السنوي من الكود (src/core/liturgy/configs/annual.ts) بالترتيب،
ويحل كل مفتاح إلى ملف/ملفات المحتوى، ويطلع لكل وحدة: هل الملف موجود، هل فيه قبطي،
عدد السطور، مصدرها، وهل هي من ألحان حضور الأسقف/البطريرك.

Usage:
    python3 tools/content/review_liturgy.py > docs/liturgy-review-annual.md
"""
import json
import os
import re
from liturgy_store import load as load_unit, save as save_unit

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CONTENT = os.path.join(ROOT, 'resources/content/liturgy')
CONFIG = os.path.join(ROOT, 'src/core/liturgy/configs/annual.ts')

BISHOP_WORDS = ('حضور الأسقف', 'حضور الاسقف', 'البطريرك', 'حضور الأب', 'اتشاسف', 'صافيف')


def config_order():
    """(key, files) بترتيب الملف. files = ['<lectionary>'] أو أسماء ملفات."""
    text = open(CONFIG, encoding='utf-8').read()
    body = text[text.index('export const annualConfig'):text.index('export const greatLentConfig')]
    entries = []
    key = None
    for raw in body.split('\n'):
        line = raw.strip()
        if key and line.startswith('{'):
            f = re.search(r"file:\s*'([^']+)'", line)
            if f:
                for i, (k, v) in enumerate(entries):
                    if k == key:
                        entries[i] = (k, v + [f.group(1)])
                continue
        m = re.match(r"^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$", line)
        if not m:
            continue
        name, value = m.group(1), m.group(2)
        if value.startswith("'") or value.startswith('"'):
            entries.append((name, [value.strip('\'",')]))
            key = None
        elif value.startswith('{'):
            entries.append((name, ['<lectionary>']))
            key = None
        elif value.startswith('['):
            entries.append((name, []))
            key = name
        elif key:
            f = re.search(r"file:\s*'([^']+)'", line)
            if f:
                for i, (k, v) in enumerate(entries):
                    if k == key:
                        entries[i] = (k, v + [f.group(1)])
    return entries


def read_unit(name):
    path = os.path.join(CONTENT, name + '.json')
    if not os.path.exists(path):
        return None
    return load_unit(path)


def main():
    entries = config_order()
    print('# مراجعة ترتيب القداس — السنوي')
    print()
    print('مولّد آليًا من `src/core/liturgy/configs/annual.ts` ومحتوى `resources/content/liturgy`.')
    print('كل صف = وحدة واحدة بترتيب الإعداد، ومعاها الملف اللي بتتقرأ منه وحالته.')
    print()
    print('| # | المفتاح | العنوان | الملف | سطور | قبطي | الأسقف | المصدر |')
    print('|---|---|---|---|---|---|---|---|')
    missing = []
    bishop_units = []
    index = 0
    for key, files in entries:
        if files == ['<lectionary>']:
            index += 1
            print(f'| {index} | `{key}` | (قراءة من القطمارس) | — | — | — | — | lectionary |')
            continue
        for name in files:
            index += 1
            unit = read_unit(name)
            if unit is None:
                missing.append(name)
                print(f'| {index} | `{key}` | — | **{name}** | — | — | — | **الملف غير موجود** |')
                continue
            lines = sum(
                len(b.get('text_ar') or []) + len(b.get('text_co') or []) + len(b.get('text_ar_co') or [])
                for b in unit.get('content') or []
            )
            coptic = 'نعم' if any(b.get('text_co') for b in unit.get('content') or []) else 'لا'
            title = unit.get('title') or name
            haystack = f'{title} {name}'
            is_bishop = 'نعم' if any(w in haystack for w in BISHOP_WORDS) else ''
            if is_bishop:
                bishop_units.append((index, title, name))
            source = unit.get('source') or {}
            src = source.get('site') or source.get('repo') or ('غير موثّق' if not source else '')
            print(f'| {index} | `{key}` | {title} | {name} | {lines} | {coptic} | {is_bishop} | {src} |')
    print()
    print('## ملاحظات آلية')
    print()
    print(f'- عدد الوحدات في الإعداد: {index}')
    print(f'- ملفات مفقودة: {len(missing)}' + (': ' + '، '.join(missing) if missing else ''))
    print(f'- وحدات عنوانها أو ملفها يشير إلى حضور الأسقف/البطريرك: {len(bishop_units)}')
    for i, title, name in bishop_units:
        print(f'  - #{i} {title} — `{name}`')


if __name__ == '__main__':
    main()
