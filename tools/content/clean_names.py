#!/usr/bin/env python3
"""أسماء ملفات نظيفة: بلا عدّاد، بلا مسافات زائدة، بلا أقواس مفتوحة، بلا علامات في الطرف."""
import json, os, re, sys, hashlib, collections

P = os.path.join('resources', 'content', 'pieces')
INDEX = os.path.join(P, 'index.json')

def lines_of(d):
    return [l.strip() for b in d.get('content') or [] for k in ('text_ar', 'text_ar_co', 'text_co')
            for l in (b.get(k) or []) if isinstance(l, str) and l.strip()]

def clean(name):
    n = name.replace('.json', '')
    n = re.sub(r'\s*—\s*\d+\s*$', '', n)          # عدّاد متنكّر في اسم
    n = re.sub(r'\s+', ' ', n).strip()
    n = n.strip(' -—.,،:;؛«»"\'')
    # أقواس غير متوازنة: تُزال بدل أن تُترك مفتوحة
    if n.count('(') != n.count(')'):
        n = n.replace('(', ' ').replace(')', ' ')
        n = re.sub(r'\s+', ' ', n).strip(' -—.,،')
    n = re.sub(r'[\\/:*?"<>|]', ' ', n)
    n = re.sub(r'\s+', ' ', n)
    n = re.sub(r'^[^\w\u0600-\u06ff]+', '', n)
    n = re.sub(r'[^\w\u0600-\u06ff]+$', '', n)
    return n.strip()

def main(apply=False):
    index = json.load(open(INDEX, encoding='utf-8'))
    files = sorted({v for v in index.values()})
    data = {}
    for f in files:
        data[f] = json.load(open(os.path.join(P, f), encoding='utf-8'))

    # 1. القطع المتطابقة نصًا: واحدة تبقى، والمواضع كلها تشير إليها
    by_hash = collections.defaultdict(list)
    for f, d in data.items():
        by_hash[hashlib.sha1(json.dumps(d.get('content'), ensure_ascii=False, sort_keys=True).encode()).hexdigest()].append(f)
    dropped = {}
    for h, group in by_hash.items():
        if len(group) < 2:
            continue
        keep = sorted(group)[0]
        for other in group:
            if other != keep:
                dropped[other] = keep

    # 2. اسم لكل قطعة باقية
    kept = [f for f in files if f not in dropped]
    names, used, unnamed = {}, set(), []
    for f in kept:
        d = data[f]
        base = clean(d.get('title') or '')
        if len(base) < 4 or re.fullmatch(r'[\d\s]*', base):
            ls = lines_of(d)
            base = clean(' '.join(ls[0].split()[:6])) if ls else base
        if len(base) < 4:
            base = 'قطعة'
        candidate = base
        if candidate in used:
            ls = lines_of(d)
            opening = clean(' '.join(ls[0].split()[:8])) if ls else ''
            if opening and opening != base:
                candidate = f'{base} — {opening[:40]}'
            else:
                unnamed.append(f)
                candidate = f'{base} — {opening[:40]}' if opening else base
        n = 2
        while candidate in used:
            n += 1
            ls = lines_of(d)
            more = clean(' '.join(ls[0].split()[:8 + n])) if ls else ''
            candidate = f'{base} — {more[:40]}'
            if candidate in used:
                unnamed.append(f)
                candidate = f'{base} — {more[:40]} {n}'
        candidate = clean(candidate)
        if len(candidate) < 4:
            candidate = clean(base) or 'قطعة'
        while candidate in used:
            candidate = clean(f'{candidate} {len(used)}')
        used.add(candidate)
        candidate = candidate[:60]
        while len((candidate + '.json').encode('utf-8')) > 200:
            candidate = candidate[:max(8, len(candidate) - 5)]
        names[f] = candidate + '.json'

    counts = {
        'counter': sum(1 for v in names.values() if re.search(r'—\s*\d+\.json$', v)),
        'trailing_space': sum(1 for v in names.values() if v != v.strip()),
        'unbalanced': sum(1 for v in names.values() if v.count('(') != v.count(')')),
        'leading_punct': sum(1 for v in names.values() if re.match(r'^[^\w\u0600-\u06ff]', v)),
        'short': sum(1 for v in names.values() if len(v) - 5 < 4),
        'duplicates': len(dropped),
    }
    print('pieces kept:', len(kept), '| collapsed duplicates:', len(dropped))
    print('counts:', counts)
    print('unnamed (opening not distinctive):', len(set(unnamed)))

    if apply:
        out = {}
        for f in kept:
            d = data[f]
            out[names[f]] = d
        for f in os.listdir(P):
            if f.endswith('.json') and f != 'index.json':
                os.remove(os.path.join(P, f))
        for name, d in out.items():
            with open(os.path.join(P, name), 'w', encoding='utf-8') as fh:
                fh.write(json.dumps(d, ensure_ascii=False, indent=4))
        new_index = {}
        for key, old in index.items():
            target = dropped.get(old, old)
            if target in names:
                new_index[key] = names[target]
        for f in kept:
            code = data[f].get('code')
            if code:
                new_index.setdefault(code, names[f])
        json.dump(new_index, open(INDEX, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        with open('/tmp/unnamed-final.json', 'w', encoding='utf-8') as fh:
            json.dump(sorted(set(unnamed)), fh, ensure_ascii=False, indent=1)
        print('written:', len(out), 'index entries:', len(new_index))

if __name__ == '__main__':
    main(apply='--apply' in sys.argv)
