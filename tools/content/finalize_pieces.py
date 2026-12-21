#!/usr/bin/env python3
"""Clean the piece pool: day psalms out, names from the text, file names a person can read.

Three rules, all the content owner's:
  - a day's psalm belongs to the lectionary, so the pool's copy goes;
  - a piece is named by its own words, then the mass it came from;
  - a file name is the piece's name, never a counter, a number or an extraction leftover.
"""
import json, os, re, sys

P = os.path.join('resources', 'content', 'pieces')
INDEX = os.path.join(P, 'index.json')

KNOWN = [
    (r'قدوس الله', 'التريساجيون (قدوس الله)'),
    (r'^أبانا الذي', 'الصلاة الربانية'),
    (r'^السلام لك يا مريم', 'السلام لك يا مريم'),
    (r'^نؤمن باله واحد|^أؤمن بك يا ملكي', 'قانون الإيمان'),
    (r'^بشفاعات،? والدة الإله', 'الطلب بشفاعات والدة الإله'),
    (r'^مبارك أنت أيها المسيح', 'مبارك أنت أيها المسيح'),
    (r'^أذكر يا رب', 'أوشية (أذكر يا رب)'),
    (r'^فلنصل', 'فلنصل'),
    (r'^من مزامير|^مزمور', 'مزمور'),
    (r'^الإنجيل من بشارة', 'إنجيل'),
    (r'^الإبركسيس|^الابركسيس', 'إبركسيس'),
    (r'^المجد للآب|^المجد لك', 'المجد للآب'),
    (r'^أجيّوس|^أجيوس', 'أجيّوس'),
    (r'^كيرياليسون|^كيرييه', 'كيرياليسون'),
]
PSALM = re.compile(r'^(من مزامير|مزمور|من تراتيل مزامير)')
BAD_NAME = re.compile(r'\s*\(\d+\)|\$|^\d+$')

def lines_of(data):
    return [l.strip() for b in data.get('content') or [] for k in ('text_ar', 'text_ar_co', 'text_co')
            for l in (b.get(k) or []) if isinstance(l, str) and l.strip()]

def clean_title(title, deck):
    t = BAD_NAME.sub('', title or '').strip(' -—')
    if not t or re.fullmatch(r'[\d\s]+', t):
        t = ''
    return t

def main(apply=False):
    index = json.load(open(INDEX, encoding='utf-8'))
    files = sorted({v for v in index.values()})
    kept, dropped = [], []
    for name in files:
        data = json.load(open(os.path.join(P, name), encoding='utf-8'))
        section = (data.get('section_label') or '').strip()
        ls = lines_of(data)
        first = ls[0] if ls else ''
        if section.startswith('رفع بخور') and PSALM.match(first):
            dropped.append((name, section, first[:50]))
            continue
        kept.append((name, data))

    print('day psalms removed from the pool:', len(dropped))
    for d in dropped[:8]:
        print('  -', d[1][:45], '|', d[2])

    renamed = 0
    for name, data in kept:
        title = clean_title(data.get('title'), data.get('deck_label'))
        ls = lines_of(data)
        first = ' '.join(ls[0].split()) if ls else ''
        own = None
        for pat, label in KNOWN:
            if re.search(pat, first):
                own = label
                break
        deck = (data.get('deck_label') or '').strip()
        mass = re.sub(r'\.(pptx|ppt)$', '', os.path.basename(deck)).strip() if deck else ''
        bad = (not title) or bool(re.fullmatch(r'[\d\s]+', title)) or '(2)' in title or '$' in title \
            or title.startswith('يقول') or title.startswith('قداس') or title.startswith('القداس')
        if not bad:
            own = None
            new = title
        if own and mass:
            new = f'{own} — {mass}'
        elif own:
            new = own
        elif title:
            new = title
        else:
            new = ''
        if new and new != (data.get('title') or ''):
            data['title'] = new
            renamed += 1
        data['_file'] = name
    print('titles set from the piece text:', renamed)

    # Two different pieces can carry the same real name. Each gets its own opening
    # words as the qualifier — never a counter — and a pair whose openings do not
    # tell them apart stays unnamed for the owner to name.
    from collections import defaultdict
    groups = defaultdict(list)
    for name, data in kept:
        groups[(data.get('title') or '').strip()].append((name, data))
    ambiguous = []
    for title, members in groups.items():
        if len(members) < 2 or not title:
            continue
        openings = []
        for name, data in members:
            ls = lines_of(data)
            opening = ' '.join(ls[0].split()[:5]) if ls else ''
            openings.append(opening)
        if len(set(openings)) < len(openings):
            ambiguous.append(title)
            continue
        for (name, data), opening in zip(members, openings):
            data['title'] = f'{title} — {opening[:45]}'
    print('shared titles qualified by their opening words:', sum(1 for t, m in groups.items() if len(m) > 1 and t not in ambiguous))
    print('shared titles left for the owner (openings not distinctive):', len(ambiguous), ambiguous[:5])
    with open('/tmp/ambiguous-titles.json', 'w', encoding='utf-8') as fh:
        json.dump(ambiguous, fh, ensure_ascii=False, indent=1)

    if not apply:
        return
    # Every file is written fresh, so a new name can never collide with an old one.
    used = {}
    out_index = {}
    new_files = {}
    for name, data in kept:
        base = data.get('title') or ''
        base = re.sub(r'\(\d+\)', ' ', base)          # no counters in a name
        base = base.replace('$', ' ')
        base = re.sub(r'^[\d\s\.\-]+', '', base)      # no bare numbers
        base = re.sub(r'[\\/:*?"<>|]', ' ', base)
        base = re.sub(r'\s+', ' ', base).strip()
        if not base or re.fullmatch(r'[\d\s]*', base) or re.search(r'[a-z]{6,}', base):
            ls = lines_of(data)
            base = ' '.join(ls[0].split()[:6]) if ls else ''
            base = re.sub(r'[\\/:*?"<>|]', ' ', base).strip()
        if not base:
            base = 'قطعة'
        base = base[:55]
        file = base + '.json'
        # Two pieces with one name are told apart by their own words, never by a counter.
        if file in used:
            ls = lines_of(data)
            words = ' '.join(ls[0].split()[:8]) if ls else ''
            qualifier = re.sub(r'[\\/:*?"<>|]', ' ', words).strip()
            if qualifier and qualifier != base:
                file = f'{base} — {qualifier[:28]}.json'
        n = 2
        while file in used:
            n += 1
            file = f'{base} — {n}.json'
        while len(file.encode('utf-8')) > 200:
            base = base[:max(10, len(base) - 5)]
            file = base + '.json'
        used[file] = True
        new_files[file] = data
        out_index[data.get('code') or base] = file
    for name in os.listdir(P):
        if name.endswith('.json') and name != 'index.json':
            os.remove(os.path.join(P, name))
    for file, data in new_files.items():
        with open(os.path.join(P, file), 'w', encoding='utf-8') as fh:
            fh.write(json.dumps(data, ensure_ascii=False, indent=4))
    # keep every old reference pointing at the file that carries its text
    by_old = {}
    for name, data in kept:
        by_old[name] = out_index.get(data.get('code'))
    for key, old in index.items():
        target = by_old.get(old)
        if target:
            out_index.setdefault(key, target)
    json.dump(out_index, open(INDEX, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print('pieces now:', len(kept), 'index entries:', len(out_index))

if __name__ == '__main__':
    main(apply='--apply' in sys.argv)
