#!/usr/bin/env python3
"""Per-season completeness: how many of a season's units are shipped."""
import json, glob, os, re, collections

def season_blocks():
    """One (key, label, unit ids) per season file in src/core/liturgy/seasonOrders."""
    out = []
    for path in sorted(glob.glob('src/core/liturgy/seasonOrders/s*.ts')):
        src = open(path, encoding='utf-8').read()
        key = os.path.basename(path)[:-3]
        label = (re.search(r'label: "([^"]*)"', src) or [None, ''])[1]
        out.append((key, label, re.findall(r'id: "([^"]+)"', src)))
    return out

def main():
    shipped = set(os.path.basename(p)[:-5] for p in glob.glob('resources/content/liturgy/*.json'))
    rows = []
    tot = ready = 0
    for key, label, ids in season_blocks():
        n = len(ids)
        r = sum(1 for i in ids if i in shipped)
        rows.append((key, label, n, r))
        tot += n
        ready += r
    lines = ['# اكتمال الفصول: كم وحدة جاهزة في كل فصل', '',
             'الوحدات الجاهزة هي اللي ملفها موجود في resources/content/liturgy وبتتشحن مع التطبيق.',
             'كل وحدة مسجّلة بمصدرها: الديك ورقم الشريحة اللي اتاخدت منها، والنص عربي/قبطي زي ما هو في الديك.',
             'مفيش نص متولّد: اللي الديك مافيهوش عربي بيتسجّل ناقص في القايمة تحت.', '',
             '| الفصل | وحدات | جاهزة | ناقصة |', '|---|---|---|---|']
    for key, label, n, r in rows:
        lines.append(f'| {label} | {n} | {r} | {n - r} |')
    lines += ['', f'إجمالي: {tot} وحدة، جاهزة {ready}، ناقصة {tot - ready}.', '']
    open('docs/season-completeness.md', 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print(f'seasons={len(rows)} units={tot} ready={ready} missing={tot-ready}')
    for key, label, n, r in rows:
        if r < n:
            print(f'  {label}: {r}/{n}')

if __name__ == '__main__':
    main()
