#!/usr/bin/env python3
"""Pair every Coptic line with its own arabized line and its own Arabic line.

A script test cannot tell arabized Coptic from an Arabic translation: both are
written in Arabic letters. The structure of the source deck can. Each slide of
these decks carries one Coptic line, its arabized line and its Arabic
translation, so inside a block the Arabic-script lines have to be dealt out
against the Coptic lines of that same block, and the one that tracks a Coptic
line phonetically is its arabization; the one that does not is the translation.

Rules, per block:

  no Coptic line in the block        -> nothing to pair against; the block keeps
                                        the columns the source gave it (counted as
                                        "no coptic")
  one Coptic line, two Arabic lines  -> the closer one is its arabization, the
                                        other is the translation, but only when
                                        the two are clearly apart; otherwise the
                                        block is reported unresolved
  equal counts                       -> each Coptic line takes the closest
                                        remaining Arabic line as its arabization
  one Coptic, one Arabic line        -> arabization if it tracks the Coptic,
                                        translation if it does not, unresolved in
                                        between

No character of text is changed: the script asserts the multiset of non-empty
lines of every unit is identical before and after.

Usage:
    python3 tools/content/pair_columns.py --report
    python3 tools/content/pair_columns.py --write
"""
import argparse
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools/psalmody'))

from script_classifier import phonetic_similarity, script_of  # noqa: E402
sys.path.insert(0, os.path.join(ROOT, 'tools/content'))
from lexicon import lexical_vote  # noqa: E402

COLUMNS = ('text_ar', 'text_ar_co', 'text_co')

# A pair counts as established only when the two candidates are this far apart
# and the winner actually sounds like its Coptic line.
MIN_MARGIN = 0.12
MIN_SIMILARITY = 0.40
TRANSLATION_MAX = 0.30


def lines_of(unit):
    out = []
    for block in unit.get('content') or []:
        for key in COLUMNS:
            for line in block.get(key) or []:
                if str(line).strip():
                    out.append(str(line))
    return sorted(out)


def similarity(line, coptic_lines):
    return max((phonetic_similarity(co, line) for co in coptic_lines), default=0.0)


def pair_block(block):
    """Return (new_block, status) where status is paired | no_coptic | unresolved."""
    co = [str(x) for x in (block.get('text_co') or []) if str(x).strip()]
    ar = [str(x) for x in (block.get('text_ar') or []) if str(x).strip()]
    ac = [str(x) for x in (block.get('text_ar_co') or []) if str(x).strip()]

    coptic_lines = [line for line in co if script_of(line) == 'coptic']
    arabic_pool = [line for line in (ar + ac) if script_of(line) == 'arabic-script']
    others_ar = [line for line in ar if script_of(line) != 'arabic-script']
    others_ac = [line for line in ac if script_of(line) != 'arabic-script']

    new_block = dict(block)
    if not coptic_lines or not arabic_pool:
        new_block['text_ar'] = ar
        new_block['text_ar_co'] = ac
        new_block['text_co'] = co
        return new_block, ('no_coptic' if not coptic_lines else 'no_arabic')

    scores = {line: similarity(line, coptic_lines) for line in arabic_pool}

    # الكلمات بتحكم الأول: سطر فيه «الليلويا» معرّب، وسطر فيه «هلليلويا» عربي.
    voted_arabized = [line for line in arabic_pool if lexical_vote(line) > 0]
    voted_arabic = [line for line in arabic_pool if lexical_vote(line) < 0]
    if len(voted_arabized) == 1:
        arabized = voted_arabized
        translated = [line for line in arabic_pool if line not in arabized]
        # الكلمات بتحكم في الآخر: أي سطر بيقول إنه عربي مايفضلش في عمود المعرّب.
        arabized = [line for line in arabized if lexical_vote(line) >= 0]
        translated = [line for line in arabic_pool if line not in arabized]
        new_block['text_ar'] = others_ar + translated
        new_block['text_ar_co'] = others_ac + arabized
        new_block['text_co'] = co
        return new_block, 'paired'

    if len(coptic_lines) == 1 and len(arabic_pool) == 2:
        ranked = sorted(arabic_pool, key=lambda line: -scores[line])
        best, other = ranked
        if scores[best] >= MIN_SIMILARITY and scores[best] - scores[other] >= MIN_MARGIN:
            arabized, translated = [best], [other]
        elif lexical_vote(best) > 0 and lexical_vote(other) <= 0:
            # الكلمات بتحكم لما الصوت مايفصلش: «الليلويا» معرّب و«هلليلويا» عربي.
            arabized, translated = [best], [other]
        else:
            new_block['text_ar'] = ar
            new_block['text_ar_co'] = ac
            new_block['text_co'] = co
            return new_block, 'unresolved'
    elif len(coptic_lines) == len(arabic_pool):
        remaining = list(arabic_pool)
        ordered = []
        ok = True
        for coptic in coptic_lines:
            best = max(remaining, key=lambda line: phonetic_similarity(coptic, line))
            if phonetic_similarity(coptic, best) < MIN_SIMILARITY:
                ok = False
                break
            ordered.append(best)
            remaining.remove(best)
        if not ok:
            new_block['text_ar'] = ar
            new_block['text_ar_co'] = ac
            new_block['text_co'] = co
            return new_block, 'unresolved'
        arabized, translated = ordered, remaining
    elif len(coptic_lines) == 1 and len(arabic_pool) == 1:
        line = arabic_pool[0]
        if scores[line] >= MIN_SIMILARITY:
            arabized, translated = [line], []
        elif scores[line] <= TRANSLATION_MAX:
            arabized, translated = [], [line]
        elif lexical_vote(line) > 0:
            arabized, translated = [line], []
        elif lexical_vote(line) < 0:
            arabized, translated = [], [line]
        else:
            new_block['text_ar'] = ar
            new_block['text_ar_co'] = ac
            new_block['text_co'] = co
            return new_block, 'unresolved'
    else:
        # Counts do not line up: pair what is clearly an arabization, leave the rest.
        arabized = [line for line in arabic_pool
                    if scores[line] >= MIN_SIMILARITY or line in voted_arabized]
        translated = [line for line in arabic_pool if line not in arabized]
        if not arabized:
            new_block['text_ar'] = ar
            new_block['text_ar_co'] = ac
            new_block['text_co'] = co
            return new_block, 'unresolved'

    # الكلمات بتحكم في الآخر: أي سطر بيقول إنه عربي مايفضلش في عمود المعرّب.
    arabized = [line for line in arabized if lexical_vote(line) >= 0]
    translated = [line for line in arabic_pool if line not in arabized]
    new_block['text_ar'] = others_ar + translated
    new_block['text_ar_co'] = others_ac + arabized
    new_block['text_co'] = co
    return new_block, 'paired'



def arabic_band_positions(block):
    """Where the arabized line sat in the source array, when the pairing is clear."""
    ar = [str(x) for x in (block.get('text_ar') or []) if str(x).strip()]
    co = [str(x) for x in (block.get('text_co') or []) if str(x).strip()]
    coptic_lines = [line for line in co if script_of(line) == 'coptic']
    if len(coptic_lines) != 1 or len(ar) != 2:
        return None
    if not all(script_of(line) == 'arabic-script' for line in ar):
        return None
    first, second = phonetic_similarity(coptic_lines[0], ar[0]), phonetic_similarity(coptic_lines[0], ar[1])
    if abs(first - second) < MIN_MARGIN or max(first, second) < MIN_SIMILARITY:
        return None
    return 0 if first > second else 1


def resolve_by_band(unit_blocks, positions):
    """Assign the unresolved two-Arabic-line blocks from the unit's own band order."""
    if not positions:
        return 0
    majority = max(set(positions), key=positions.count)
    if positions.count(majority) * 2 <= len(positions):
        return 0
    fixed = 0
    for block in unit_blocks:
        co = [str(x) for x in (block.get('text_co') or []) if str(x).strip()]
        ar = [str(x) for x in (block.get('text_ar') or []) if str(x).strip()]
        ac = [str(x) for x in (block.get('text_ar_co') or []) if str(x).strip()]
        coptic_lines = [line for line in co if script_of(line) == 'coptic']
        if len(coptic_lines) != 1 or len(ar) != 2 or ac:
            continue
        if not all(script_of(line) == 'arabic-script' for line in ar):
            continue
        arabized = ar[majority]
        translated = ar[1 - majority]
        block['text_ar'] = [translated]
        block['text_ar_co'] = [arabized]
        fixed += 1
    return fixed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--write', action='store_true')
    ap.add_argument('--dirs', nargs='*', default=[
        'resources/content/liturgy',
        'resources/content/agpeya',
        'resources/content/incense',
    ])
    ap.add_argument('--list-unresolved', type=int, default=0)
    args = ap.parse_args()

    files = []
    for d in args.dirs:
        base = os.path.join(ROOT, d)
        files.extend(sorted(glob.glob(os.path.join(base, '*.json'))))
        files.extend(sorted(glob.glob(os.path.join(base, '*/*.json'))))
    files = [f for f in files if not f.endswith('index.json')]

    units = 0
    blocks = 0
    paired = 0
    no_coptic = 0
    unresolved = 0
    units_changed = 0
    unresolved_list = []
    band_resolved = 0

    for path in files:
        with open(path, encoding='utf-8') as fh:
            unit = json.load(fh)
        if not isinstance(unit, dict) or 'content' not in unit:
            continue
        units += 1
        before = lines_of(unit)
        original_blocks = [dict(b) for b in (unit.get('content') or []) if isinstance(b, dict)]
        changed = False
        new_content = []
        for index, block in enumerate(unit.get('content') or []):
            if not isinstance(block, dict):
                new_content.append(block)
                continue
            blocks += 1
            new_block, status = pair_block(block)
            if status == 'paired':
                paired += 1
                if {k: block.get(k) for k in COLUMNS} != {k: new_block.get(k) for k in COLUMNS}:
                    changed = True
            elif status == 'no_coptic':
                no_coptic += 1
            else:
                unresolved += 1
                if len(unresolved_list) < 400:
                    unresolved_list.append(f'{os.path.relpath(path, ROOT)}#{index}')
            new_content.append(new_block)
        positions = [pos for pos in (arabic_band_positions(b) for b in original_blocks) if pos is not None]
        fixed_by_band = resolve_by_band(new_content, positions)
        if fixed_by_band:
            band_resolved += fixed_by_band
            changed = True
        unit['content'] = new_content
        if lines_of(unit) != before:
            raise SystemExit(f'text changed while pairing {path}')
        if changed:
            units_changed += 1
            if args.write:
                with open(path, 'w', encoding='utf-8') as fh:
                    json.dump(unit, fh, ensure_ascii=False, indent=2)
                    fh.write('\n')

    print(f'units={units} blocks={blocks} paired_blocks={paired} no_coptic_blocks={no_coptic} '
          f'unresolved_blocks={unresolved} resolved_by_band={band_resolved} units_changed={units_changed}')
    if args.list_unresolved:
        for item in unresolved_list[:args.list_unresolved]:
            print('  unresolved', item)
    print('written' if args.write else 'report only')


if __name__ == '__main__':
    main()
