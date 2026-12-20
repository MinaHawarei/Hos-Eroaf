#!/usr/bin/env python3
"""Read and write a liturgy unit together with its pooled text.

A unit file carries the unit's own identity and a `text` id; the words live once
in `resources/content/liturgy/texts/<id>.json`. A repair script that wants to see
or change the words should go through here rather than through `json.load`, so
the pool stays the only copy and the id keeps matching the text it names.

    from liturgy_store import load, save
    unit = load(path)          # unit fields + content
    unit['content'] = fixed(unit['content'])
    save(path, unit)           # writes the text back to its pool file
"""
import hashlib
import json
import os

ROOT = os.path.join('resources', 'content', 'liturgy')
POOL = os.path.join(ROOT, 'texts')


def is_unit(path):
    return os.path.abspath(path).startswith(os.path.abspath(ROOT) + os.sep) \
        and os.path.dirname(os.path.abspath(path)) == os.path.abspath(ROOT)


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))


def text_id(payload):
    return 't-' + hashlib.sha1(canonical(payload).encode('utf-8')).hexdigest()[:12]


def _pool_path(tid):
    return os.path.join(POOL, tid + '.json')


def load(path):
    """The unit as callers expect it: identity fields plus `content`."""
    with open(path, encoding='utf-8') as fh:
        data = json.load(fh)
    if not is_unit(path) or not isinstance(data.get('text'), str):
        return data
    pool_file = _pool_path(data['text'])
    if not os.path.exists(pool_file):
        return data
    with open(pool_file, encoding='utf-8') as fh:
        text = json.load(fh)
    data.setdefault('speaker', text.get('speaker'))
    data.setdefault('intonation', text.get('intonation'))
    data.setdefault('conclusion', text.get('conclusion'))
    data['content'] = text.get('content') or []
    return data


def _referenced(tid, skip=None):
    for name in os.listdir(ROOT):
        if not name.endswith('.json'):
            continue
        path = os.path.join(ROOT, name)
        if skip and os.path.abspath(path) == os.path.abspath(skip):
            continue
        try:
            with open(path, encoding='utf-8') as fh:
                if json.load(fh).get('text') == tid:
                    return True
        except (OSError, ValueError):
            continue
    return False


def save(path, data, indent=2):
    """Write the unit back, keeping its text in the pool under the matching id."""
    if not is_unit(path):
        with open(path, 'w', encoding='utf-8') as fh:
            json.dump(data, fh, ensure_ascii=False, indent=indent)
            fh.write('\n')
        return
    previous = data.get('text') if isinstance(data.get('text'), str) else None
    payload = {
        'speaker': data.pop('speaker', None),
        'intonation': data.pop('intonation', None),
        'conclusion': data.pop('conclusion', None),
        'content': data.pop('content', []),
    }
    tid = text_id(payload)
    os.makedirs(POOL, exist_ok=True)
    with open(_pool_path(tid), 'w', encoding='utf-8') as fh:
        json.dump({'id': tid, **payload}, fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    if previous and previous != tid and not _referenced(previous, skip=path):
        try:
            os.remove(_pool_path(previous))
        except OSError:
            pass
    data['text'] = tid
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(data, fh, ensure_ascii=False, indent=indent)
        fh.write('\n')
