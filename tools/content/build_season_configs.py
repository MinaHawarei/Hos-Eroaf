#!/usr/bin/env python3
"""Generate one liturgy order per season from that season's own mass deck.

Writes one config file per season into src/core/liturgy/seasonOrders/, the layout
the app loads by Coptic date, plus the index that maps a season to its file.
"""
import json, glob, re, collections, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from split_season_orders import OUT_DIR, TYPES_FILE, index_file, season_file  # noqa: E402

SLUG = {' ': '-', 'أ': 'a', 'ا': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h',
        'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's',
        'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'k', 'ك': 'k',
        'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ة': 'a',
        'ء': '', 'ئ': 'e', 'ؤ': 'o', 'إ': 'e', 'آ': 'a'}

def slugify(text):
    out = []
    for ch in text:
        if ch.isascii() and ch.isalnum():
            out.append(ch.lower())
        elif ch in SLUG:
            out.append(SLUG[ch])
        elif ch in ' -_':
            out.append('-')
    return re.sub('-+', '-', ''.join(out)).strip('-')

def season_key(folder):
    m = re.match(r'^(\d\d)\s+(.*)$', folder)
    return f's{m.group(1)}-{slugify(m.group(2))[:28]}', m.group(2).strip()

def main():
    recs = []
    for f in glob.glob('content-staging/provenance/*.json'):
        d = json.load(open(f))
        sf = d.get('source_file') or ''
        if '/' not in sf:
            continue
        season, deck = sf.split('/', 1)
        rng = d.get('slides_range') or [0, 0]
        recs.append((season, deck, rng[0], d['unit_id']))
    by_season = collections.defaultdict(list)
    for r in recs:
        by_season[r[0]].append(r)
    entries = []
    for folder in sorted(k for k in by_season if re.match(r'^\d\d ', k)):
        key, label = season_key(folder)
        decks = collections.defaultdict(list)
        for _, deck, start, uid in by_season[folder]:
            decks[deck].append((start, uid))
        mass = {k: v for k, v in decks.items() if 'قداس' in k}
        if not mass:
            entries.append((key, label, [], 0))
            continue
        per_deck = []
        for deck, units in sorted(mass.items(), key=lambda kv: -len(kv[1])):
            ordered = []
            for start, uid in sorted(units):
                p = f'content-staging/liturgy/{uid}.json'
                title = ''; kind = ''
                if os.path.exists(p):
                    d = json.load(open(p))
                    title = (d.get('titles') or {}).get('ar') or ''
                    kind = d.get('type') or ''
                ready = os.path.exists(f'resources/content/liturgy/{uid}.json')
                ordered.append((uid, title, kind, ready))
            per_deck.append((deck, ordered))
        entries.append((key, label, per_deck, len(mass)))
    seasons = [
        {
            'key': key,
            'label': label,
            'orders': [
                {
                    'deck': deck,
                    'units': [
                        {'id': uid, 'title': title, 'type': kind,
                         'ready': os.path.exists(f'resources/content/liturgy/{uid}.json')}
                        for uid, title, kind, _ready in units
                    ],
                }
                for deck, units in per_deck
            ],
        }
        for key, label, per_deck, nmass in entries
    ]
    os.makedirs(OUT_DIR, exist_ok=True)
    for season in seasons:
        with open(os.path.join(OUT_DIR, season['key'] + '.ts'), 'w', encoding='utf-8') as fh:
            fh.write(season_file(season))
    with open(os.path.join(OUT_DIR, 'types.ts'), 'w', encoding='utf-8') as fh:
        fh.write(TYPES_FILE)
    with open(os.path.join(OUT_DIR, 'index.ts'), 'w', encoding='utf-8') as fh:
        fh.write(index_file(seasons))
    total = sum(len(o['units']) for s in seasons for o in s['orders'])
    print('seasons', len(seasons), 'orders', sum(len(s['orders']) for s in seasons), 'units', total)
    for season in seasons:
        print(f"  {season['key']:34s} decks={len(season['orders'])} units={sum(len(o['units']) for o in season['orders']):4d}")

if __name__ == '__main__':
    main()
