#!/usr/bin/env python3
"""Repair the psalmody staging sources with the same rule as the shipped content.

The psalmody content test compares every shipped line against the staging unit it
came from, verbatim. tools/content/fix_coptic_marks.py moved the Coptic marks in
the shipped content, so the staging files those units point at are repaired with
the same rule here, keeping the comparison meaningful.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__)))
from fix_coptic_marks import fix_string  # noqa: E402
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def collect_source_paths():
    index = json.load(open(os.path.join(ROOT, 'resources/content/psalmody/index.json'), encoding='utf-8'))
    refs = []

    def walk(node):
        if isinstance(node, dict):
            if isinstance(node.get('path'), str):
                refs.append(node['path'])
            else:
                for value in node.values():
                    walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    walk(index)
    paths = set()
    for ref in refs:
        unit_path = os.path.join(ROOT, 'resources/content/psalmody', ref)
        if not os.path.exists(unit_path):
            continue
        unit = json.load(open(unit_path, encoding='utf-8'))
        src = (unit.get('source') or {}).get('path')
        if src:
            paths.add(src if os.path.isabs(src) else os.path.join(ROOT, src))
    return sorted(paths)


def walk_fix(node, stats):
    if isinstance(node, dict):
        return {k: walk_fix(v, stats) for k, v in node.items()}
    if isinstance(node, list):
        return [walk_fix(v, stats) for v in node]
    if isinstance(node, str):
        new = fix_string(node, stats)
        if new != node:
            stats['strings_changed'] += 1
        return new
    return node


def main():
    stats = Counter()
    changed = 0
    paths = collect_source_paths()
    for path in paths:
        if not os.path.exists(path):
            continue
        data = json.load(open(path, encoding='utf-8'))
        before = json.dumps(data, ensure_ascii=False)
        fixed = walk_fix(data, stats)
        after = json.dumps(fixed, ensure_ascii=False)
        if after != before:
            with open(path, 'w', encoding='utf-8') as fh:
                json.dump(fixed, fh, ensure_ascii=False, indent=2)
                fh.write('\n')
            changed += 1
    print(json.dumps({'staging_files': len(paths), 'changed': changed,
                      'strings_changed': stats['strings_changed'],
                      'marks_moved': stats['marks_moved'],
                      'khi': stats['khi_words'], 'semicolons': stats['semicolons']},
                     ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
