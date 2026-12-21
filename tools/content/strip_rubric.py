#!/usr/bin/env python3
"""Remove rubric lines: what the book tells the reader to do, not what is said.

The owner's rule: a line like «يُقال لحن كذا» or «يرتدي الكهنة ملابس الخدمة» is
an instruction to the deacon, not text to be read. It goes; the prayer stays.
"""
import json, os, re, sys

P = os.path.join('resources', 'content', 'pieces')
RUBRIC = re.compile(
    r'يرتدي الكهنة|ملابس الخدمة|التونية|يمكن أن تُرتَّل|ثم تبدأ صلوات الأجبية'
    r'|يُقال لحن|يقال لحن|تُقال هنا|تقال هنا|ملاحظ[ةه]|ملحوظ[ةه]'
)

def main(dry_run=True):
    files = sorted(f for f in os.listdir(P) if f.endswith('.json') and f != 'index.json')
    touched, removed = [], 0
    for name in files:
        path = os.path.join(P, name)
        data = json.load(open(path, encoding='utf-8'))
        before = 0
        for block in data.get('content') or []:
            for field in ('text_ar', 'text_ar_co', 'text_co'):
                lines = block.get(field) or []
                keep = [l for l in lines if not (isinstance(l, str) and RUBRIC.search(l))]
                before += len(lines) - len(keep)
                block[field] = keep
        if before:
            touched.append((name, before))
            removed += before
            if not dry_run:
                with open(path, 'w', encoding='utf-8') as fh:
                    fh.write(json.dumps(data, ensure_ascii=False, indent=4))
    print('pieces touched:', len(touched), 'lines removed:', removed)
    for name, count in touched:
        print('  %-60s %d' % (name[:60], count))

if __name__ == '__main__':
    main(dry_run='--apply' not in sys.argv)
