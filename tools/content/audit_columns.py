#!/usr/bin/env python3
"""Audit the column each line of every shipped liturgy unit sits in.

The source decks put the Arabic translation and the Coptic-in-Arabic
transliteration in the same array in many units, and the app renders by column,
so a line sitting in the wrong array shows up in the wrong language column. This
script classifies every line by its own script (see tools/psalmody/script_classifier.py)
and rewrites the arrays so each line lands in the column its script justifies.

No character of text is changed: the script asserts that the multiset of
non-empty lines of every unit is identical before and after.

Usage:
    python3 tools/content/audit_columns.py --report
    python3 tools/content/audit_columns.py --write
    python3 tools/content/audit_columns.py --write --dirs resources/content/incense
"""
import argparse
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools/content'))
from column_rules import sort_part  # noqa: E402
sys.path.insert(0, os.path.join(ROOT, 'tools/psalmody'))
from script_classifier import script_of  # noqa: E402
from liturgy_store import load as load_unit, save as save_unit

COLUMNS = ('text_ar', 'text_ar_co', 'text_co')


def lines_of(unit):
    out = []
    for block in unit.get('content') or []:
        for key in COLUMNS:
            for line in block.get(key) or []:
                text = str(line)
                if text.strip():
                    out.append(text)
    return sorted(out)


def audit_unit(unit):
    """Return (new_content, changed_blocks, moved_lines, samples)."""
    changed = 0
    moved = 0
    samples = []
    new_content = []
    for block in unit.get('content') or []:
        if not isinstance(block, dict):
            new_content.append(block)
            continue
        before = {k: [str(x) for x in (block.get(k) or []) if str(x).strip()] for k in COLUMNS}
        if any(script_of(line) == 'coptic' for line in before['text_co']):
            # A block that carries Coptic is paired structurally by
            # pair_columns.py; the script test has no say there.
            new_content.append(block)
            continue
        after = sort_part({
            'text_ar': before['text_ar'],
            'text_co': before['text_co'],
            'text_ar_co': before['text_ar_co'],
        })
        if before != after:
            changed += 1
            for column in COLUMNS:
                gone = [x for x in before[column] if x not in after[column]]
                came = [x for x in after[column] if x not in before[column]]
                moved += len(gone)
                if len(samples) < 6 and (gone or came):
                    samples.append((column, gone, came))
        new = dict(block)
        new['text_ar'] = after['text_ar']
        new['text_ar_co'] = after['text_ar_co']
        new['text_co'] = after['text_co']
        new_content.append(new)
    return new_content, changed, moved, samples


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--write', action='store_true')
    ap.add_argument('--report', action='store_true')
    ap.add_argument('--dirs', nargs='*', default=[
        'resources/content/liturgy',
        'resources/content/agpeya',
        'resources/content/incense',
    ])
    ap.add_argument('--samples', type=int, default=0)
    args = ap.parse_args()

    files = []
    for d in args.dirs:
        base = os.path.join(ROOT, d)
        files.extend(sorted(glob.glob(os.path.join(base, '*.json'))))
        files.extend(sorted(glob.glob(os.path.join(base, '*/*.json'))))
    # The shared text pool is not a set of units: the units point at it.
    files = [f for f in files
             if not f.endswith('index.json') and os.sep + 'texts' + os.sep not in f]

    units = 0
    blocks = 0
    affected = []
    moved_total = 0
    script_mismatch = 0
    for path in files:
        unit = load_unit(path)
        if not isinstance(unit, dict) or 'content' not in unit:
            continue
        units += 1
        before_lines = lines_of(unit)
        new_content, changed, moved, samples = audit_unit(unit)
        blocks += len(unit.get('content') or [])
        if changed:
            affected.append((os.path.relpath(path, ROOT), changed, moved, samples))
            moved_total += moved
        unit['content'] = new_content
        if lines_of(unit) != before_lines:
            raise SystemExit(f'text changed while auditing {path}')
        # A line whose script contradicts its column is the defect this audit removes.
        for block in unit['content']:
            for column in COLUMNS:
                for line in block.get(column) or []:
                    kind = script_of(str(line))
                    if column == 'text_co' and kind == 'arabic-script':
                        script_mismatch += 1
                    if column == 'text_ar' and kind == 'coptic':
                        script_mismatch += 1
        if args.write and changed:
            save_unit(path, unit)

    print(f'units={units} blocks={blocks} units_changed={len(affected)} lines_moved={moved_total} '
          f'remaining_script_mismatch={script_mismatch}')
    for rel, changed, moved, samples in affected[:40]:
        print(f'  {changed:2} blocks {moved:3} lines  {rel}')
        if args.samples:
            for column, gone, came in samples[:args.samples]:
                print(f'      {column}: -{[g[:40] for g in gone]} +{[c[:40] for c in came]}')
    print('written' if args.write else 'report only')


if __name__ == '__main__':
    main()
