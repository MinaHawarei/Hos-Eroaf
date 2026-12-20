#!/usr/bin/env python3
"""Fill Synaxarium days the katameros fetch left empty, from St-Takla's page for the day.

Reads the saved St-Takla page JSON (tools/web_fetch output) and writes
resources/content/lectionary/synaxarium/<month>/<day>.json in the same shape the
katameros-derived files use, with the page URL recorded on every entry.

Usage: fill_synaxarium.py <pages.json> <first-index> <month> <day> <url> [more triples...]
"""
import json, re, sys

MONTHS = {1: 'توت', 2: 'بابة', 3: 'هاتور', 4: 'كيهة', 5: 'طوبة', 6: 'أمشير',
          7: 'برمهات', 8: 'برمودة', 9: 'بشنس', 10: 'بؤونة', 11: 'أبيب', 12: 'مسرى', 13: 'نسئ'}

def parse(text, month, day):
    lines = text.split('\n')
    entries, cur = [], None
    for raw in lines:
        line = raw.strip()
        if not line:
            continue
        if line.startswith('## '):
            title = line[3:].strip()
            title = re.sub(r'\s*\(\s*\d+\s*[^)]*\)\s*$', '', title).strip()
            cur = {'title_ar': title, 'body': []}
            entries.append(cur)
            continue
        if line.startswith('#'):
            continue
        if line.startswith('![') or 'St-Takla.org Image' in line or 'St-Takla.org Divider' in line:
            continue
        if line.startswith('|') or line.startswith('---'):
            continue
        if cur is not None:
            cur['body'].append(line)
    out = []
    for e in entries:
        body = ' '.join(e['body']).strip()
        if not body:
            continue
        out.append({
            'title_ar': e['title_ar'],
            'storyId': None,
            'html': f'<p>{body}</p>',
            'text_ar': [body],
            'text_co': [],
            'text_ar_co': [],
            'intonation': '',
            'conclusion': '',
            'tune': '',
            'source': None,  # filled by caller
        })
    return out

def main():
    pages_path = sys.argv[1]
    pages = json.load(open(pages_path))
    specs = sys.argv[2:]
    # each spec: <index> <month> <day> <url>
    for i in range(0, len(specs), 4):
        idx, month, day, url = int(specs[i]), int(specs[i + 1]), int(specs[i + 2]), specs[i + 3]
        text = pages[idx]['text']
        entries = parse(text, month, day)
        for e in entries:
            e['source'] = f'st-takla.org synaxarium — {url}'
        path = f'resources/content/lectionary/synaxarium/{month}/{day}.json'
        json.dump({'coptic_month': month, 'coptic_day': day, 'entries': entries},
                  open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(f'{month}/{day}: {len(entries)} entries -> {path}')

if __name__ == '__main__':
    main()
