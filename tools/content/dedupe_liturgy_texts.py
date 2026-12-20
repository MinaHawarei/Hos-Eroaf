#!/usr/bin/env python3
"""Keep every liturgy text once, in a shared pool.

Before this, the same hymn was copied into every mass deck that uses it: 3,356
unit files held 1,227 distinct texts, so 2,129 copies were redundant (one hymn
appeared 23 times). Each unit now keeps only its own identity — code, title,
style and the source it came from — and points at its text with `text`:

    resources/content/liturgy/<unit>.json      { code, title, style, text, source }
    resources/content/liturgy/texts/<id>.json  { id, speaker, intonation, conclusion, content }

The id is the hash of the text itself, so the same words always get the same id
and running this twice changes nothing. Nothing is dropped: the pool file keeps
the blocks and the unit's own cues, and the unit keeps its provenance.
"""
import hashlib
import json
import os
import sys

ROOT = 'resources/content/liturgy'
POOL = os.path.join(ROOT, 'texts')
UNIT_KEYS = ('code', 'title', 'style', 'text', 'source')


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))


def text_id(payload):
    return 't-' + hashlib.sha1(canonical(payload).encode('utf-8')).hexdigest()[:12]


def payload_of(unit):
    return {
        'speaker': unit.get('speaker'),
        'intonation': unit.get('intonation'),
        'conclusion': unit.get('conclusion'),
        'content': unit.get('content') or [],
    }


def main():
    apply = '--apply' in sys.argv
    units = sorted(f for f in os.listdir(ROOT)
                   if f.endswith('.json') and os.path.isfile(os.path.join(ROOT, f)))
    already = moved = 0
    pool = {}
    rewritten = {}
    for name in units:
        path = os.path.join(ROOT, name)
        with open(path, encoding='utf-8') as fh:
            unit = json.load(fh)
        if isinstance(unit.get('text'), str) and 'content' not in unit:
            already += 1
            pool.setdefault(unit['text'], None)
            continue
        payload = payload_of(unit)
        if not payload['content']:
            continue
        tid = text_id(payload)
        pool.setdefault(tid, payload)
        # Keep the key order readable in diffs: code, title, style, text, source.
        rewritten[path] = {key: unit[key] for key in UNIT_KEYS if key != 'text' and key in unit}
        rewritten[path]['text'] = tid
        moved += 1

    missing = [tid for tid, body in pool.items() if body is not None
               and not os.path.exists(os.path.join(POOL, tid + '.json'))]
    print(f'units {len(units)}  already pooled {already}  to rewrite {moved}')
    print(f'distinct texts {len(pool)}  pool files to write {len(missing)}')
    if not apply:
        print('dry run — pass --apply to write')
        return
    os.makedirs(POOL, exist_ok=True)
    written = 0
    for tid, body in pool.items():
        if body is None:
            continue
        target = os.path.join(POOL, tid + '.json')
        if os.path.exists(target):
            continue
        record = {'id': tid, **body}
        with open(target, 'w', encoding='utf-8') as fh:
            json.dump(record, fh, ensure_ascii=False, indent=1)
            fh.write('\n')
        written += 1
    for path, unit in rewritten.items():
        with open(path, 'w', encoding='utf-8') as fh:
            json.dump(unit, fh, ensure_ascii=False, indent=1)
            fh.write('\n')
    total_units = sum(os.path.getsize(os.path.join(ROOT, f)) for f in units)
    total_pool = sum(os.path.getsize(os.path.join(POOL, f)) for f in os.listdir(POOL))
    print(f'wrote {written} pool files and {len(rewritten)} units; '
          f'units {total_units / 1e6:.2f} MB + pool {total_pool / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
