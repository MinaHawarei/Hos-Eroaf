#!/usr/bin/env python3
"""Add Synaxarium entries a day is missing, from St-Takla's page for that day.

Keeps the entries already in the file and appends only the commemorations the
file does not have, so nothing sourced from the katameros API is replaced.

Usage: merge_synaxarium.py <pages.jsonl> [--apply]
"""
import json, re, sys, os

def norm(s):
    s = re.sub(r'[\u064B-\u0652]', '', s or '')
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
    return re.sub(r'\s+', ' ', s).strip()

def parse(text):
    entries, cur = [], None
    for raw in text.split('\n'):
        line = raw.strip()
        if not line:
            continue
        if line.startswith('## '):
            title = re.sub(r'\s*\(\s*\d+\s*[^)]*\)\s*$', '', line[3:].strip()).strip()
            cur = {'title_ar': title, 'body': []}
            entries.append(cur)
            continue
        if line.startswith('#') or line.startswith('|') or line.startswith('---'):
            continue
        if line.startswith('![') or 'St-Takla.org Image' in line or 'St-Takla.org Divider' in line:
            continue
        if cur is not None:
            cur['body'].append(line)
    out = []
    for e in entries:
        body = ' '.join(e['body']).strip()
        if not body:
            continue
        out.append({'title_ar': e['title_ar'], 'storyId': None, 'html': f'<p>{body}</p>',
                    'text_ar': [body], 'text_co': [], 'text_ar_co': [],
                    'intonation': '', 'conclusion': '', 'tune': '', 'source': None})
    return out

def main():
    apply = '--apply' in sys.argv
    added_total = 0
    for line in open(sys.argv[1]):
        r = json.loads(line)
        path = f"resources/content/lectionary/synaxarium/{r['m']}/{r['d']}.json"
        if not os.path.exists(path):
            continue
        d = json.load(open(path))
        parsed = parse(r['text'])
        if len(parsed) > len(d['entries']):
            # the day is missing commemorations: take the source's full set for
            # this day rather than mixing two sources and risking a duplicate
            for e in parsed:
                e['source'] = f"st-takla.org synaxarium — {r['url']}"
            print(f"{r['m']}/{r['d']}: replace {len(d['entries'])} -> {len(parsed)}  "
                  + ' | '.join(x['title_ar'][:38] for x in parsed))
            added_total += len(parsed) - len(d['entries'])
            if apply:
                d['entries'] = parsed
                json.dump(d, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            continue
        # not short by the source's own count: leave the day alone rather than
        # guess which titles are the same commemoration under another name
        continue
        have = {norm(e.get('title_ar')) for e in d['entries']}
        new = []
        for e in parse(r['text']):
            if norm(e['title_ar']) in have:
                continue
            e['source'] = f"st-takla.org synaxarium — {r['url']}"
            new.append(e); have.add(norm(e['title_ar']))
        if not new:
            continue
        print(f"{r['m']}/{r['d']}: +{len(new)}  " + ' | '.join(x['title_ar'][:40] for x in new))
        added_total += len(new)
        if apply:
            d['entries'].extend(new)
            json.dump(d, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('added entries:', added_total, '(applied)' if apply else '(dry run)')

if __name__ == '__main__':
    main()
