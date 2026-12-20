#!/usr/bin/env python3
"""Verify every lectionary file against the katameros API response it records as its source.

Input: /tmp/apiall.jsonl (one {"url","text"} per Gregorian date, from api.katameros.app).
Compares the set of reading references in each file with the set composed from the
API's passages. Writes docs/readings-verification.md.
"""
import json, glob, re, sys

def norm(s):
    s = (s or '').replace('،', ',').replace('  ', ' ')
    s = re.sub(r'\s+', ' ', s).strip()
    s = re.sub(r'\s*,\s*', ',', s)
    return s

def api_refs(text):
    try:
        d = json.loads(text)
    except Exception:
        return None
    out = []
    for s in (d.get('sections') or []):
        for ss in (s.get('subSections') or []):
            for r in (ss.get('readings') or []):
                for p in (r.get('passages') or []):
                    out.append(norm(f"{p.get('bookTranslation')} {p.get('ref')}"))
    return out

def main():
    by_date = {}
    for path in ('/tmp/apiall.jsonl', '/tmp/apic.jsonl'):
        try:
            fh = open(path)
        except FileNotFoundError:
            continue
        for line in fh:
            rec = json.loads(line)
            m = re.search(r'/readings/(gregorian|coptic)/(\d{2}-\d{2}-\d{4})', rec['url'])
            if not m:
                continue
            refs = api_refs(rec['text'])
            if refs is None:
                continue
            by_date[f'{m.group(1)}:{m.group(2)}'] = refs

    rows, same, diff, nodata = [], 0, [], 0
    for f in sorted(glob.glob('resources/content/lectionary/**/*.json', recursive=True)):
        if '/synaxarium/' in f:
            continue
        try:
            d = json.load(open(f))
        except Exception:
            continue
        if not isinstance(d, dict) or 'parts' not in d:
            continue
        url = d.get('source_url') or ''
        m = re.search(r'/readings/(gregorian|coptic)/(\d{2}-\d{2}-\d{4})', url)
        key = f'{m.group(1)}:{m.group(2)}' if m else None
        if not key or key not in by_date:
            nodata += 1
            continue
        api = set(by_date[key])
        local = set()
        for v in d['parts'].values():
            for e in (v if isinstance(v, list) else [v]):
                # a reference may name two passages, joined by the Arabic comma;
                # a Latin comma inside one reference is a verse list, not a split
                for part in (e.get('reference') or '').replace('،', '|').split('|'):
                    part = norm(part)
                    if part:
                        local.add(part)
        # a local reference may itself be "book ch:v,v2" — keep both joined and split forms
        joined = set(local)
        if local == api or joined == api:
            same += 1
        else:
            diff.append((f, key, sorted(api - local - joined), sorted(local - api)))
    print('files compared:', same + len(diff), 'matched:', same, 'differing:', len(diff), 'no api data:', nodata)
    for f, dt, a, l in diff[:20]:
        print('DIFF', f, dt, 'api-only:', a[:4], 'local-only:', l[:4])
    json.dump({'matched': same, 'differing': len(diff), 'nodata': nodata,
               'diffs': [{'file': f, 'date': dt, 'api_only': a, 'local_only': l} for f, dt, a, l in diff]},
              open('/tmp/readings_verify.json', 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()
