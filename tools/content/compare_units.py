#!/usr/bin/env python3
"""Compare shipped liturgy units with the St-Takla page for the same part (read-only)."""
import json, re, sys, difflib

AR = re.compile(r'[\u0600-\u06FF]')
DIAC = re.compile(r'[\u064B-\u0652\u0670\u0640]')

def norm(s):
    s = DIAC.sub('', s or '')
    s = s.replace('أ','ا').replace('إ','ا').replace('آ','ا').replace('ى','ي').replace('ة','ه')
    s = re.sub(r'[^\w\u0600-\u06FF ]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

def page_lines(text):
    out = []
    for line in text.split('\n'):
        if not line.startswith('|'):
            continue
        cells = [c.strip() for c in line.strip().strip('|').split('|')]
        cand = [c for c in cells if AR.search(c) and len(AR.findall(c)) > 3]
        if cand:
            out.append(cand[-1])
    for line in text.split('\n'):
        s = line.strip()
        if s.startswith('|') or s.startswith('#') or not s or s.startswith('!['):
            continue
        if AR.search(s) and len(AR.findall(s)) > 15:
            out.append(s)
    return out

def unit_lines(path):
    d = json.load(open(path, encoding='utf-8'))
    out = []
    for b in d.get('content') or []:
        out.extend(b.get('text_ar') or [])
    return out

def main():
    mapping = json.load(open(sys.argv[1]))
    pages = {}
    for line in open('/tmp/basil_pages.jsonl'):
        r = json.loads(line)
        pages[r['slug']] = r
    for slug, path in mapping.items():
        key = next((k for k in pages if slug in k), None)
        if not key:
            print(f'{slug}: page not fetched'); continue
        pl = [norm(x) for x in page_lines(pages[key]['text'])]
        ul = unit_lines(path)
        weak = []
        for line in ul:
            n = norm(line)
            if not n:
                continue
            best = max(pl, key=lambda q: difflib.SequenceMatcher(None, n, q).ratio()) if pl else ''
            r = difflib.SequenceMatcher(None, n, best).ratio() if best else 0
            if r < 0.6:
                weak.append((round(r, 2), line[:70], best[:70]))
        print(f'{slug:22s} {path.split("/")[-1][:36]:38s} unit_lines={len(ul):3d} weak={len(weak)}')
        for r, line, best in weak[:6]:
            print(f'    {r}  unit: {line}')
            print(f'         page: {best}')

if __name__ == '__main__':
    main()
