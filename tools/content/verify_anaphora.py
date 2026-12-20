#!/usr/bin/env python3
"""Verify the anaphora units against St-Takla's Basil liturgy pages (read-only)."""
import json, re, os, difflib, sys

AR = re.compile(r'[\u0600-\u06FF]')
DIAC = re.compile(r'[\u064B-\u0652\u0670\u0640]')
RESPONSES = ['اؤمن', 'أؤمن', 'امين', 'آمين', 'تي ناهتي', 'ننصت', 'يا رب ارحم',
             'يا رب أرحم', 'إبروس خومين', 'اسجدوا لله', 'أُسجدوا لله', 'اسليل',
             'كيرياليسون', 'قدوس', 'هلليلويا']

def norm(s):
    s = DIAC.sub('', s or '').replace('أ','ا').replace('إ','ا').replace('آ','ا').replace('ى','ي').replace('ة','ه')
    return re.sub(r'\s+', ' ', re.sub(r'[^\w\u0600-\u06FF ]', ' ', s)).strip()

def page_text(text):
    out = []
    for ln in text.split('\n'):
        if ln.startswith('|'):
            cells = [c.strip() for c in ln.strip().strip('|').split('|')]
            cand = [c for c in cells if AR.search(c) and len(AR.findall(c)) > 20]
            if cand:
                out.append(cand[-1])
    return norm(' '.join(out))

def main():
    pages = {}
    for line in open('/tmp/basil_pages.jsonl'):
        r = json.loads(line)
        pages[r['slug'].split('/')[-1][:26]] = page_text(r['text'])
    mapping = json.load(open(sys.argv[1]))
    rows = []
    for slug, path in mapping.items():
        key = next((k for k in pages if slug in k), None)
        if not key or not os.path.exists(path):
            continue
        p = pages[key]
        pset = set(p.split())
        d = json.load(open(path, encoding='utf-8'))
        lines = [l for b in d.get('content') or [] for l in b.get('text_ar') or []]
        matched = resp = missing = 0
        miss = []
        for l in lines:
            n = norm(l)
            if not n:
                continue
            if n in p:
                matched += 1
                continue
            if any(norm(x) in n for x in RESPONSES):
                resp += 1
                continue
            toks = n.split()
            cover = sum(1 for t in toks if t in pset) / max(1, len(toks))
            if cover >= 0.85:
                matched += 1
            else:
                missing += 1
                miss.append((round(cover, 2), l[:90]))
        rows.append((slug, os.path.basename(path)[:-5], len(lines), matched, resp, missing, miss))
    out = ['# التحقق من نصوص الأنافورا على صفحات الأنبا تكلا (القداس الباسيلي)', '',
           'لكل وحدة: عدد سطورها، وكم سطر له مقابل حرفي في الصفحة، وكم سطر ردّ شعبي قصير',
           '(اؤمن/آمين/يا رب ارحم…) وهي سطور مش في صفحات الأنبا تكلا لأنها بتنشر نص الكاهن،',
           'وكم سطر مالوش مقابل.', '',
           '| الوحدة | السطور | مطابق | ردّ | بلا مقابل |', '|---|---|---|---|---|']
    for slug, name, n, m, r, mi, _ in rows:
        out.append(f'| {name} | {n} | {m} | {r} | {mi} |')
    out.append('')
    out.append('## السطور اللي مالقيتلهاش مقابل')
    for slug, name, n, m, r, mi, miss in rows:
        if not miss:
            continue
        out.append(f'### {name}')
        for cover, line in miss:
            out.append(f'- ({cover}) {line}')
    open('docs/anaphora-verification.md', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    print(f'units={len(rows)} lines={sum(r[2] for r in rows)} matched={sum(r[3] for r in rows)} responses={sum(r[4] for r in rows)} unmatched={sum(r[5] for r in rows)}')
    for slug, name, n, m, r, mi, miss in rows:
        print(f'  {name[:40]:42s} lines={n:3d} matched={m:3d} resp={r:3d} missing={mi}')

if __name__ == '__main__':
    main()
