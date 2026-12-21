#!/usr/bin/env python3
"""Cap piece file names at 60 characters, keeping the full name in `title`."""
import json, os, sys, collections

P = os.path.join('resources', 'content', 'pieces')
INDEX = os.path.join(P, 'index.json')
LIMIT = 60
TRIM = ' —-.,،؛:'

def balance(stem):
    for _ in range(20):
        if stem.count('(') > stem.count(')'):
            cut = stem.rfind('(')
            if cut <= 0: break
            stem = stem[:cut].strip(TRIM)
        elif stem.count(')') > stem.count('('):
            cut = stem.rfind(')')
            if cut <= 0: break
            stem = stem[:cut].strip(TRIM)
        else:
            break
    return stem.strip()

def cap(stem):
    stem = balance(stem)
    if len(stem) <= LIMIT:
        return stem
    cut = stem[:LIMIT + 1]
    if ' ' in cut:
        cut = cut[:cut.rfind(' ')]
    return balance(cut.strip(TRIM)) or stem[:LIMIT]

def words_of(d):
    out = []
    for part in d.get('content') or []:
        if not isinstance(part, dict):
            continue
        for key in ('text_ar', 'text_co'):
            for line in part.get(key) or []:
                if isinstance(line, str):
                    out.extend(line.split())
    return out

def main(apply=False):
    files = [f for f in os.listdir(P) if f.endswith('.json') and f != 'index.json']
    data, full = {}, {}
    for f in files:
        data[f] = json.load(open(os.path.join(P, f), encoding='utf-8'))
        full[f] = balance(f[:-5])
    capped = {f: cap(full[f]) for f in files}
    alias = {}
    unnamed = []

    for _ in range(12):
        counts = collections.Counter(capped[f] for f in files if f not in alias)
        groups = [n for n, c in counts.items() if c > 1]
        if not groups:
            break
        for name in groups:
            members = sorted(f for f in files if f not in alias and capped[f] == name)
            texts = {m: ' '.join(words_of(data[m])) for m in members}
            if len(set(texts.values())) == 1:
                for m in members[1:]:
                    tail = full[m].split()
                    cand = cap(f'{name[:26]} — ' + ' '.join(tail[-5:]))
                    if cand in capped.values():
                        cand = cap(f'{name[:20]} — ' + ' '.join(tail[-7:]))
                    if cand in capped.values():
                        unnamed.append(full[m])
                        cand = cap(full[m][:LIMIT])
                    capped[m] = cand
                continue
            ref = words_of(data[members[0]])
            for m in members[1:]:
                w = words_of(data[m])
                limit = min(len(ref), len(w))
                diff = next((k for k in range(limit) if ref[k] != w[k]), limit)
                base = name[:26]
                done = False
                for width in (4, 6, 9, 13, 18, 25):
                    frag = ' '.join(w[diff:diff + width]).strip(TRIM)
                    if not frag:
                        continue
                    cand = cap(f'{base} — {frag}')
                    if cand not in capped.values():
                        capped[m] = cand
                        done = True
                        break
                if not done:
                    frag = ' '.join(w[:8]).strip(TRIM)
                    cand = cap(f'{base} — {frag}')
                    if cand not in capped.values():
                        capped[m] = cand
                    else:
                        unnamed.append(full[m])
                        capped[m] = cap(' '.join(w[:12])) or full[m][:LIMIT]

    final = {}
    for f in files:
        if f in alias:
            continue
        final[f] = capped[f] + '.json'

    dup = [n for n, c in collections.Counter(final.values()).items() if c > 1]
    print('pieces:', len(final), 'merged:', len(alias))
    print('max name length:', max(len(v) - 5 for v in final.values()))
    print('over 60:', sum(1 for v in final.values() if len(v) - 5 > 60))
    print('distinct names:', len(set(final.values())))
    print('duplicate names:', len(dup), dup[:2])
    print('unnamed:', len(set(unnamed)))
    if dup:
        raise SystemExit('duplicate names remain; nothing written')
    if not apply:
        return

    index = json.load(open(INDEX, encoding='utf-8'))
    for f in files:
        os.remove(os.path.join(P, f))
    for f, name in final.items():
        d = data[f]
        d['title'] = full[f]
        json.dump(d, open(os.path.join(P, name), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    new_index = {}
    for key, old in index.items():
        base = os.path.basename(str(old))
        target = alias.get(base, base)
        if target in final:
            new_index[key] = final[target]
        else:
            new_index[key] = old
    for f, name in final.items():
        new_index.setdefault(f, name)
        new_index.setdefault(f[:-5], name)
    json.dump(new_index, open(INDEX, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    with open('/tmp/unnamed-capped.json', 'w', encoding='utf-8') as fh:
        json.dump(sorted(set(unnamed)), fh, ensure_ascii=False, indent=1)
    print('written:', len(final), 'index keys:', len(new_index))

if __name__ == '__main__':
    main(apply='--apply' in sys.argv)
