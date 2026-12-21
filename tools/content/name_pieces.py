#!/usr/bin/env python3
"""أسماء ملفات لا تتكرر بالبناء: تُبنى كلها في الذاكرة أولًا، ثم تُكتب مرة واحدة.

لا عدّاد في أي مرحلة. إن تشابه اسمان، يُفصل بينهما بكلمات القطعة نفسها؛ وإن لم
تكفِ، تُنقل القطعة إلى قائمة الأسماء المطلوبة من المالك.
"""
import json, os, re, sys, hashlib, collections

P = os.path.join('resources', 'content', 'pieces')
INDEX = os.path.join(P, 'index.json')

def text_lines(d):
    return [l.strip() for b in d.get('content') or [] for k in ('text_ar', 'text_ar_co', 'text_co')
            for l in (b.get(k) or []) if isinstance(l, str) and l.strip()]

def clean(name):
    n = name
    n = re.sub(r'\s*—\s*\d+\s*$', '', n)
    n = re.sub(r'[\\/:*?"<>|]', ' ', n)
    n = re.sub(r'\s+', ' ', n).strip()
    n = re.sub(r'^[^\w\u0600-\u06ff]+', '', n)
    n = re.sub(r'[^\w\u0600-\u06ff]+$', '', n)
    if n.count('(') != n.count(')'):
        n = re.sub(r'[()]', ' ', n)
        n = re.sub(r'\s+', ' ', n).strip(' -—.,،')
    return n.strip()

POSITION = re.compile(r'^(يقول|ثم|هنا|ترتيب)\b')

def base_name(d):
    name = clean(d.get('title') or '')
    # «يقول الكاهن» اسم موضع لا قطعة: الاسم من كلماتها.
    if POSITION.match(name) or name.startswith('قداس') or name.startswith('القداس'):
        ls = text_lines(d)
        incipit = clean(' '.join(ls[0].split()[:7])) if ls else ''
        if len(incipit) >= 4:
            name = incipit
    if len(name) < 4 or re.fullmatch(r'[\d\s]*', name):
        ls = text_lines(d)
        name = clean(' '.join(ls[0].split()[:6])) if ls else ''
    return name if len(name) >= 4 else 'قطعة'

def qualifier(d, other, words):
    """كلمات من القطعة تفصلها عن القطعة الأخرى: أول موضع يختلف فيه النص."""
    mine, theirs = text_lines(d), text_lines(other)
    for i, line in enumerate(mine):
        if i >= len(theirs) or line != theirs[i]:
            return clean(' '.join(line.split()[:words]))
    return ''

def main(apply=False):
    index = json.load(open(INDEX, encoding='utf-8'))
    files = sorted({v for v in index.values()})
    data = {f: json.load(open(os.path.join(P, f), encoding='utf-8')) for f in files}

    by_hash = collections.defaultdict(list)
    for f, d in data.items():
        by_hash[hashlib.sha1(json.dumps(d.get('content'), ensure_ascii=False, sort_keys=True).encode()).hexdigest()].append(f)
    alias = {}
    for group in by_hash.values():
        if len(group) > 1:
            keep = sorted(group)[0]
            for other in group:
                if other != keep:
                    alias[other] = keep
    kept = [f for f in files if f not in alias]

    groups = collections.defaultdict(list)
    for f in kept:
        groups[base_name(data[f])].append(f)

    names, unnamed = {}, []
    for base, members in groups.items():
        if len(members) == 1:
            names[members[0]] = base
            continue
        resolved = False
        for words in (8, 16, 30, 60, 120, 240):
            candidates = {}
            for f in members:
                full = ' '.join(text_lines(data[f]))
                fragment = clean(' '.join(full.split()[:words]))
                candidates[f] = f'{base} — {fragment}' if fragment else base
            if len(set(candidates.values())) == len(members):
                names.update(candidates)
                resolved = True
                break
        if resolved:
            continue
        # النصّان يفترقان في آخره: يُفصل بينهما بآخر كلماته.
        for f in members:
            full = ' '.join(text_lines(data[f]))
            tail = clean(' '.join(full.split()[-8:]))
            names[f] = f'{base} — {tail}' if tail else base

    kept = [f for f in kept if f not in alias]
    for f in list(names):
        names[f] = clean(names[f])
    # تشابه الأسماء يُحلّ بأقصر بادئة من نصّ القطعة تفرّدها بين أخواتها — لا بعدّاد.
    counts = collections.Counter(names[f] for f in kept)
    for name, count in list(counts.items()):
        if count < 2:
            continue
        members = sorted(f for f in kept if names[f] == name)
        texts = {m: ' '.join(text_lines(data[m])).split() for m in members}
        for member in members:
            words = texts[member]
            chosen = None
            for length in range(6, min(len(words), 40) + 1):
                prefix = ' '.join(words[:length])
                if sum(1 for other in members if ' '.join(texts[other][:length]) == prefix) == 1:
                    chosen = clean(prefix)
                    break
            if chosen:
                names[member] = clean(f'{name} — {chosen}')
            else:
                # النصّ نفسه: القطعة واحدة، والمواضع كلها تشير إليها.
                if member != members[0]:
                    alias[member] = members[0]
    kept = [f for f in kept if f not in alias]
    counts = collections.Counter(names[f] for f in kept)
    left = [n for n, c in counts.items() if c > 1]
    if left:
        print('collisions left for the length pass:', len(left))

    files_out = {}
    for f in kept:
        name = names[f]
        # الطول: يُقصّ الوصف أولًا ثم الاسم، فلا يبقى ملف يتجاوز الحد.
        while len((name + '.json').encode('utf-8')) > 200:
            if ' — ' in name and len(name.split(' — ', 1)[1]) > 8:
                head, tail = name.split(' — ', 1)
                name = f'{head} — {tail[:-4]}'.strip()
            elif len(name) > 20:
                name = name[:-4]
            else:
                break
        files_out[f] = name + '.json'
    for name in files_out.values():
        if len(name.encode('utf-8')) > 200:
            raise SystemExit('name too long: ' + name)

    # موازنة الأقواس بعد القصّ: يُحذف القوس الذي لم يُغلق.
    def balance(stem):
        guard = 0
        while stem.count('(') > stem.count(')') and guard < 20:
            stem = stem[:stem.rfind('(')].strip(' —-.,،؛')
            guard += 1
        guard = 0
        while stem.count(')') > stem.count('(') and guard < 20:
            stem = stem[:stem.rfind(')')].strip(' —-.,،؛')
            guard += 1
        return stem.strip()

    files_out = {f: balance(v[:-5]) + '.json' for f, v in files_out.items()}

    # تشابه: يُفصل كل ملف بمقطع من نصّه يبدأ عند أول كلمة تفارق نصّ أول المجموعة.
    for _round in range(8):
        counts = collections.Counter(files_out.values())
        groups = [n for n, c in counts.items() if c > 1]
        if not groups:
            break
        for name in groups:
            members = sorted(f for f in kept if files_out[f] == name)
            words = {m: ' '.join(text_lines(data[m])).split() for m in members}
            if len({' '.join(v) for v in words.values()}) == 1:
                for m in members[1:]:
                    alias[m] = members[0]
                continue
            ref = words[members[0]]
            base = balance(name[:-5].split(' — ')[0])[:32]
            for m in members[1:]:
                w = words[m]
                limit = min(len(ref), len(w))
                diff = next((k for k in range(limit) if ref[k] != w[k]), limit)
                done = False
                frags = [clean(' '.join(w[diff:diff + wd])) for wd in (8, 14, 20, 30, 50)]
                frags += [clean(' '.join(w[-wd:])) for wd in (8, 14, 20, 30)]
                frags += [clean(' '.join(w))]
                for frag in frags:
                    if not frag:
                        continue
                    cand = balance(f'{base} — {frag}')
                    guard = 0
                    while len((cand + '.json').encode('utf-8')) > 200 and len(cand) > 12 and guard < 200:
                        cand = balance(cand[:-3])
                        guard += 1
                    cand = balance(cand) + '.json'
                    if cand not in files_out.values():
                        files_out[m] = cand
                        done = True
                        break
                if not done:
                    print('STILL COLLIDING:', name, m)
    leftovers = [n for n, c in collections.Counter(files_out.values()).items() if c > 1]
    if leftovers:
        raise SystemExit('names collide with different texts: ' + leftovers[0])
    kept = [f for f in kept if f not in alias]
    for f in list(names):
        names[f] = clean(names[f])
    # تشابه الأسماء يُحلّ بأقصر بادئة من نصّ القطعة تفرّدها بين أخواتها — لا بعدّاد.
    counts = collections.Counter(names[f] for f in kept)
    for name, count in list(counts.items()):
        if count < 2:
            continue
        members = sorted(f for f in kept if names[f] == name)
        texts = {m: ' '.join(text_lines(data[m])).split() for m in members}
        for member in members:
            words = texts[member]
            chosen = None
            for length in range(6, min(len(words), 40) + 1):
                prefix = ' '.join(words[:length])
                if sum(1 for other in members if ' '.join(texts[other][:length]) == prefix) == 1:
                    chosen = clean(prefix)
                    break
            if chosen:
                names[member] = clean(f'{name} — {chosen}')
            else:
                # النصّ نفسه: القطعة واحدة، والمواضع كلها تشير إليها.
                if member != members[0]:
                    alias[member] = members[0]
    kept = [f for f in kept if f not in alias]
    counts = collections.Counter(names[f] for f in kept)
    left = [n for n, c in counts.items() if c > 1]
    if left:
        print('collisions left for the length pass:', len(left))

    files_out = {}
    for f in kept:
        name = names[f]
        # الطول: يُقصّ الوصف أولًا ثم الاسم، فلا يبقى ملف يتجاوز الحد.
        while len((name + '.json').encode('utf-8')) > 200:
            if ' — ' in name and len(name.split(' — ', 1)[1]) > 8:
                head, tail = name.split(' — ', 1)
                name = f'{head} — {tail[:-4]}'.strip()
            elif len(name) > 20:
                name = name[:-4]
            else:
                break
        files_out[f] = name + '.json'
    for name in files_out.values():
        if len(name.encode('utf-8')) > 200:
            raise SystemExit('name too long: ' + name)

    # تشابه ناتج عن حدّ الطول: يُفصل بمقطع أطول من النصّ نفسه حتى ينفرد.
    for f in kept:
        attempt = files_out[f]
        words = ' '.join(text_lines(data[f])).split()
        extra = 5
        while list(files_out.values()).count(attempt) > 1 and extra <= 40:
            stem = attempt[:-5]
            fragment = clean(' '.join(words[len(words)//2: len(words)//2 + extra]))
            attempt = clean(f'{stem[:45]} — {fragment}')[:80] + '.json'
            extra += 5
        files_out[f] = attempt
    counts = collections.Counter(files_out.values())
    for name, count in list(counts.items()):
        if count < 2:
            continue
        members = sorted(f for f in kept if files_out[f] == name)
        base = name[:-5].split(' — ')[0][:40]
        for member in members[1:]:
            words = ' '.join(text_lines(data[member])).split()
            for width in (8, 12, 16):
                fragment = clean(' '.join(words[len(words)//2: len(words)//2 + width]))
                candidate = f'{base} — {fragment}' + '.json'
                guard = 0
                while len(candidate.encode('utf-8')) > 200 and guard < 200:
                    candidate = candidate[:-6] + '.json'
                    guard += 1
                if candidate not in files_out.values():
                    files_out[member] = candidate
                    break
        continue
        texts = {m: ' '.join(text_lines(data[m])) for m in members}
        if len(set(texts.values())) == 1:
            for m in members[1:]:
                alias[m] = members[0]
        else:
            raise SystemExit('names collide with different texts: ' + name)
    # شبكة أمان أخيرة: أي اسم ما زال مكرّرًا يُفصل بآخر كلماته ثم بأولها ثم بنصّه.
    for _round in range(4):
        dups = [n for n, c in collections.Counter(files_out.values()).items() if c > 1]
        if not dups:
            break
        for name in dups:
            members = sorted(f for f in files_out if files_out[f] == name)
            base = balance(name[:-5].split(' — ')[0])[:24]
            for m in members[1:]:
                w = ' '.join(text_lines(data[m])).split()
                for frag in [clean(' '.join(w[-10:])), clean(' '.join(w[:10])), clean(' '.join(w))]:
                    if not frag:
                        continue
                    cand = balance(f'{base} — {frag}')
                    g = 0
                    while len((cand + '.json').encode('utf-8')) > 200 and len(cand) > 12 and g < 200:
                        cand = balance(cand[:-3])
                        g += 1
                    cand = balance(cand) + '.json'
                    if cand not in files_out.values():
                        files_out[m] = cand
                        break

    kept = [f for f in kept if f not in alias]
    files_out = {f: v for f, v in files_out.items() if f in kept}
    # تطبيع نهائي: لا اسم يخرج بقوس غير مغلق ولا مسافة زائدة.
    for f in list(files_out):
        stem = files_out[f][:-5].strip()
        g = 0
        while stem.count('(') != stem.count(')') and g < 20:
            if stem.count('(') > stem.count(')'):
                stem = stem[:stem.rfind('(')].strip(' —-.,،؛')
            else:
                stem = stem[:stem.rfind(')')].strip(' —-.,،؛')
            g += 1
        if len(stem) < 4:
            stem = files_out[f][:-5].split(' — ')[0].strip() or 'قطعة'
        files_out[f] = stem + '.json'
    _d = [n for n, c in collections.Counter(files_out.values()).items() if c > 1]
    for name in _d:
        members = sorted(f for f in files_out if files_out[f] == name)
        base = name[:-5].split(' — ')[0][:24]
        for m in members[1:]:
            w = ' '.join(text_lines(data[m])).split()
            for frag in [clean(' '.join(w[-10:])), clean(' '.join(w)), clean(' '.join(w[:10]))]:
                cand = balance(f'{base} — {frag}')
                while len((cand + '.json').encode('utf-8')) > 200 and len(cand) > 12:
                    cand = balance(cand[:-3])
                cand = balance(cand) + '.json'
                if cand not in files_out.values():
                    files_out[m] = cand
                    break
    print('pieces:', len(kept), '| collapsed duplicates:', len(alias))
    print('names with a counter:', sum(1 for n in files_out.values() if re.search(r'—\s*\d+\.json$', n)))
    print('trailing space:', sum(1 for n in files_out.values() if n != n.strip()))
    print('unbalanced parens:', sum(1 for n in files_out.values() if n.count('(') != n.count(')')))
    print('leading punctuation:', sum(1 for n in files_out.values() if re.match(r'^[^\w\u0600-\u06ff]', n)))
    print('short names:', sum(1 for n in files_out.values() if len(n) - 5 < 4))
    print('unnamed for the owner:', len(set(unnamed)))
    print('distinct target names:', len(set(files_out.values())))
    import json as _j, os as _o
    _j.dump(files_out, open('/tmp/names-debug.json','w',encoding='utf-8'), ensure_ascii=False)
    _c = collections.Counter(files_out.values())
    for _n,_k in _c.items():
        if _k>1: print('DUPNAME:', _n, [f for f in files_out if files_out[f]==_n])
    for _f,_n in files_out.items():
        if _n.count('(')!=_n.count(')'): print('PAREN:', _f, '|', _n)

    if not apply:
        return
    targets = set(files_out.values())
    if len(targets) != len(files_out):
        raise SystemExit('two pieces share a target name; nothing written')
    for name in os.listdir(P):
        if name.endswith('.json') and name != 'index.json':
            os.remove(os.path.join(P, name))
    for f, name in files_out.items():
        with open(os.path.join(P, name), 'w', encoding='utf-8') as fh:
            fh.write(json.dumps(data[f], ensure_ascii=False, indent=4))
    new_index = {}
    for key, old in index.items():
        target = alias.get(old, old)
        if target in files_out:
            new_index[key] = files_out[target]
    json.dump(new_index, open(INDEX, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    with open('/tmp/unnamed-final.json', 'w', encoding='utf-8') as fh:
        json.dump(sorted(set(unnamed)), fh, ensure_ascii=False, indent=1)
    print('written:', len(files_out))

if __name__ == '__main__':
    main(apply='--apply' in sys.argv)
