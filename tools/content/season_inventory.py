#!/usr/bin/env python3
"""Inventory the season folders: the mass deck, its unit order, what else the folder has."""
import json, glob, re, collections

def main():
    recs = []
    for f in glob.glob('content-staging/provenance/*.json'):
        d = json.load(open(f))
        sf = d.get('source_file') or ''
        if '/' not in sf:
            continue
        season, deck = sf.split('/', 1)
        recs.append((season, deck, (d.get('slides_range') or [0, 0])[0], d['unit_id']))
    by_season = collections.defaultdict(list)
    for r in recs:
        by_season[r[0]].append(r)
    seasons = sorted(k for k in by_season if re.match(r'^\d\d ', k))
    rows = []
    for s in seasons:
        decks = collections.defaultdict(list)
        for _, deck, start, uid in by_season[s]:
            decks[deck].append(start)
        mass = {k: v for k, v in decks.items() if 'قداس' in k}
        other = len(decks) - len(mass)
        if not mass:
            rows.append((s, '—', 0, 0, other, 'مفيش ديك قداس'))
            continue
        main_deck, starts = max(mass.items(), key=lambda kv: len(kv[1]))
        rows.append((s, main_deck, len(starts), len(mass), other, ''))
    out = ['# جرد فصول المكتبة', '',
           'لكل فصل: ديك القداس، عدد الوحدات المستخرجة منه، عدد ديكات القداس في الفصل، وعدد الديكات التانية (عشية/باكر/توزيع/تسبحة).', '',
           '| الفصل | ديك القداس | وحدات | ديكات قداس | ديكات تانية | ملاحظة |', '|---|---|---|---|---|---|']
    for s, deck, n, nm, other, note in rows:
        out.append(f'| {s} | {deck} | {n} | {nm} | {other} | {note} |')
    out.append('')
    out.append(f'إجمالي الفصول: {len(seasons)}')
    open('docs/season-inventory.md', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    for s, deck, n, nm, other, note in rows:
        print(f'{s[:44]:46s} units={n:4d} mass={nm} other={other} {note}')

if __name__ == '__main__':
    main()
