#!/usr/bin/env python3
"""Inventory the conditional (bishop / patriarch) units in the shipped liturgy content.

Every unit is listed on its own evidence: a marker in the unit's title, or a
marker inside its text. Nothing is inferred from a neighbouring unit.
Writes docs/bishop-inventory.md.
"""
import json, glob, os, re, sys
from liturgy_store import load as load_unit, save as save_unit

# Two different things, kept apart on purpose.
PRESENCE = ['حضور الأسقف', 'حضور الاسقف', 'عدم حضور', 'في حضور', 'حضور الأب', 'حضور الاب',
            'اتشاسف', 'صافيف']
NAME = ['البطريرك', 'بطريرك', 'الأسقف', 'الاسقف', '(......)', '(...)']
MARKERS = PRESENCE + NAME
ROOT = 'resources/content/liturgy'

def texts(d):
    for blk in d.get('content') or []:
        for k in ('text_ar', 'text_co', 'text_ar_co'):
            for line in blk.get(k) or []:
                if isinstance(line, str):
                    yield k, line

def main():
    rows = []
    for f in sorted(glob.glob(os.path.join(ROOT, '*.json'))):
        d = load_unit(f)
        name = os.path.basename(f)[:-5]
        title = d.get('title') or name
        src = d.get('source') or {}
        title_hits = [m for m in MARKERS if m in title or m in name]
        text_hits = []
        for k, line in texts(d):
            for m in MARKERS:
                if m in line:
                    text_hits.append((k, m, line.strip()))
                    break
        if not title_hits and not text_hits:
            continue
        rows.append(dict(file=name, code=d.get('code'), title=title,
                         title_hits=title_hits, text_hits=text_hits,
                         status=src.get('status') or 'none',
                         url=src.get('url') or '', section=src.get('section') or ''))

    out = ['# جرد ألحان الأسقف والبطريرك', '',
           'قاعدة مينا: اللحن المعلَّم بأنه «في حضور الأسقف» شرطي، واسم الأسقف يُطبع `(......)` لما يكون غير محدد.',
           'مفيش قاعدة عامة: كل لحن متجرّد لوحده بدليله من نصه أو عنوانه، ومفيش استنتاج من لحن مجاور.', '']
    total = len(glob.glob(os.path.join(ROOT, '*.json')))
    presence_only = [r for r in rows if any(m in PRESENCE for m in r['title_hits'])]
    out.append(f'من أصل {total} ملف في `{ROOT}`: **{len(presence_only)}** وحدة معلَّمة بحضور/عدم حضور الأب، '
               f'و**{len(rows) - len(presence_only)}** وحدة بتذكر اسم الأسقف أو البطريرك في نصها.')
    out.append('')
    out.append('## أ. العلامة في العنوان أو اسم الملف')
    out.append('')
    out.append('| # | الوحدة | الملف | العلامة | المصدر |')
    out.append('|---|---|---|---|---|')
    i = 0
    for r in rows:
        if not r['title_hits']:
            continue
        i += 1
        src = f"[{r['section'] or 'رابط'}]({r['url']})" if r['url'] else ('—' if r['status'] == 'none' else f"`{r['status']}`")
        out.append(f"| {i} | {r['title']} | `{r['file']}.json` | {'، '.join(r['title_hits'])} | {src} |")
    out.append('')
    out.append('## ب. العلامة داخل النص فقط (العنوان سليم)')
    out.append('')
    out.append('| # | الوحدة | الملف | العلامة | السطر | المصدر |')
    out.append('|---|---|---|---|---|---|')
    j = 0
    for r in rows:
        if r['title_hits'] or not r['text_hits']:
            continue
        j += 1
        k, m, line = r['text_hits'][0]
        line = line.replace('|', '\\|')
        if len(line) > 120:
            line = line[:117] + '…'
        src = f"[{r['section'] or 'رابط'}]({r['url']})" if r['url'] else ('—' if r['status'] == 'none' else f"`{r['status']}`")
        more = '' if len(r['text_hits']) == 1 else f' (+{len(r["text_hits"]) - 1})'
        out.append(f"| {j} | {r['title']} | `{r['file']}.json` | {m}{more} | {line} | {src} |")
    out.append('')
    out.append('## ج. الحصر')
    out.append('')
    out.append(f"- في العنوان أو اسم الملف: {sum(1 for r in rows if r['title_hits'])}")
    out.append(f"- في النص فقط: {sum(1 for r in rows if not r['title_hits'] and r['text_hits'])}")
    none_src = [r for r in rows if r['status'] == 'none' and not r['url']]
    out.append(f"- بدون مصدر مسجَّل في الملف: {len(none_src)} — مكتوبة في الجدول بعلامة «—» ومحتاجة رابط من مينا أو من الديك.")
    out.append('')
    open('docs/bishop-inventory.md', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    print('units:', len(rows), 'title:', sum(1 for r in rows if r['title_hits']),
          'text-only:', sum(1 for r in rows if not r['title_hits'] and r['text_hits']),
          'no-source:', len(none_src))

if __name__ == '__main__':
    main()
