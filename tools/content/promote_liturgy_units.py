#!/usr/bin/env python3
"""Promote the staged deck units into the shipped liturgy content.

Each promoted unit keeps its source: the deck path and the slide range it was
extracted from, the way the psalmody units carry theirs. Existing shipped files
are never overwritten.
"""
import json, glob, os, sys

STAGING = 'content-staging/liturgy'
PROV = 'content-staging/provenance'
DEST = 'resources/content/liturgy'

def referenced_ids():
    import glob, re
    ids = set()
    for path in glob.glob('src/core/liturgy/seasonOrders/s*.ts'):
        src = open(path, encoding='utf-8').read()
        ids.update(re.findall(r'id: "([^"]+)"', src))
    return ids

def main():
    apply = '--apply' in sys.argv
    only = referenced_ids() if '--only-referenced' in sys.argv else None
    os.makedirs(DEST, exist_ok=True)
    written = skipped = empty = 0
    for f in sorted(glob.glob(os.path.join(STAGING, '*.json'))):
        uid = os.path.basename(f)[:-5]
        if only is not None and uid not in only:
            continue
        dst = os.path.join(DEST, uid + '.json')
        d = json.load(open(f, encoding='utf-8'))
        blocks = [b for b in (d.get('content') or [])
                  if any((b.get(k) or []) for k in ('text_ar', 'text_ar_co', 'text_co'))]
        if not blocks:
            empty += 1
            continue
        if os.path.exists(dst):
            skipped += 1
            continue
        prov = {}
        pf = os.path.join(PROV, uid + '.json')
        if os.path.exists(pf):
            prov = json.load(open(pf, encoding='utf-8'))
        out = {
            'code': uid,
            'title': (d.get('titles') or {}).get('ar') or uid,
            'style': d.get('style') or 1,
            'speaker': d.get('speaker'),
            'intonation': d.get('intonation'),
            'conclusion': d.get('conclusion'),
            'content': blocks,
            'source': {
                'repo': 'MinaHawarei/Hos-Eroaf',
                'path': prov.get('source_file') or '',
                'slides': prov.get('slides_range') or [],
                'kind': (d.get('source') or {}).get('kind') or d.get('type') or '',
            },
        }
        written += 1
        if apply:
            json.dump(out, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'promoted={written} skipped_existing={skipped} empty_units={empty}',
          '(applied)' if apply else '(dry run)')

if __name__ == '__main__':
    main()
