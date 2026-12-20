#!/usr/bin/env python3
"""
tools/content/fix_coptic_marks.py

Mechanical repair of the Coptic columns in the shipped content
(resources/content/{liturgy,incense,psalmody}). Three defects, no text change:

  1. The jenkim (U+0300) and the overline (U+0305) were emitted BEFORE the letter
     they belong to, so they render on the space in front instead of over the
     letter. They are moved after the letter they follow.
  2. «;» stands where ⲑ belongs (the legacy layout types theta on the semicolon).
  3. «ϧ» stands where ⲭ belongs in the words the decks spell with khi
     (Christ, the cherubim): the old converter mapped the legacy khi key to ϧ.

Nothing else is touched: words that a run boundary split with a space are left
as they are, because joining them cannot be done without the deck text.

    python3 tools/content/fix_coptic_marks.py --dry-run
    python3 tools/content/fix_coptic_marks.py --apply
"""

import argparse
import json
import os
import re
from collections import Counter

COPTIC_CLASS = r'\u2C80-\u2CFF\u03E2-\u03EF'
COPTIC = re.compile(f'[{COPTIC_CLASS}]')
MARKS = '\u0300\u0305'

# a mark (or several) with no Coptic letter directly before it, followed by the
# letter it belongs to
# the run of marks must start where no mark already sits, otherwise a second
# mark on the same letter would be moved away instead of left alone
STRANDED = re.compile(
    f'(?<![{COPTIC_CLASS}{MARKS}])([{MARKS}]+)[ \u00a0]*([{COPTIC_CLASS}])'
)

# khi written as khai in the two words the deck spells with khi
KHI_WORDS = [
    (re.compile('ϧ([\u0300\u0305]*)ⲣⲓⲥⲧ'), 'ⲭ\\1ⲣⲓⲥⲧ'),
    (re.compile('ϧ([\u0300\u0305]*)ⲉⲣⲟⲩⲃⲓⲙ'), 'ⲭ\\1ⲉⲣⲟⲩⲃⲓⲙ'),
    (re.compile('ϧ([\u0300\u0305]*)ⲉⲣⲟⲩⲃⲉⲓⲙ'), 'ⲭ\\1ⲉⲣⲟⲩⲃⲉⲓⲙ'),
]

TARGETS = [
    'resources/content/liturgy/*.json',
    'resources/content/incense/**/*.json',
    'resources/content/psalmody/**/*.json',
]


def fix_string(text, stats):
    if not COPTIC.search(text):
        return text
    out = STRANDED.sub(lambda m: m.group(2) + m.group(1), text)
    if out != text:
        stats['marks_moved'] += len(STRANDED.findall(text))
    text = out
    if ';' in text:
        stats['semicolons'] += text.count(';')
        text = text.replace(';', 'ⲑ')
    for pattern, right in KHI_WORDS:
        text, count = pattern.subn(right, text)
        stats['khi_words'] += count
    return text


def walk(node, stats, samples, path=''):
    if isinstance(node, dict):
        return {k: walk(v, stats, samples, f'{path}/{k}') for k, v in node.items()}
    if isinstance(node, list):
        return [walk(v, stats, samples, f'{path}[{i}]') for i, v in enumerate(node)]
    if isinstance(node, str):
        new = fix_string(node, stats)
        if new != node and len(samples) < 6:
            samples.append((path, node[:120], new[:120]))
        if new != node:
            stats['strings_changed'] += 1
        return new
    return node


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--apply', action='store_true')
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()
    if not (args.apply or args.dry_run):
        ap.error('pass --dry-run or --apply')

    import glob
    stats = Counter()
    samples = []
    per_file = Counter()
    files = []
    for pattern in TARGETS:
        files.extend(sorted(glob.glob(pattern, recursive=True)))

    for path in files:
        try:
            with open(path, encoding='utf-8') as fh:
                data = json.load(fh)
        except Exception as exc:
            print(f'skip {path}: {exc}')
            continue
        before = json.dumps(data, ensure_ascii=False)
        stats['files'] += 1
        fixed = walk(data, stats, samples, '')
        after = json.dumps(fixed, ensure_ascii=False)
        if after != before:
            per_file[path] = 1
            stats['files_changed'] += 1
            if args.apply:
                with open(path, 'w', encoding='utf-8') as fh:
                    json.dump(fixed, fh, ensure_ascii=False, indent=2)
                    fh.write('\n')

    print(json.dumps({
        'mode': 'apply' if args.apply else 'dry-run',
        'files_scanned': stats['files'],
        'files_changed': stats['files_changed'],
        'strings_changed': stats['strings_changed'],
        'marks_moved': stats['marks_moved'],
        'semicolons_to_theta': stats['semicolons'],
        'khi_words_fixed': stats['khi_words'],
    }, ensure_ascii=False, indent=2))
    for path, old, new in samples:
        print(f'\n{path}\n  before: {old}\n  after : {new}')


if __name__ == '__main__':
    main()
