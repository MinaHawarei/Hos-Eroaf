#!/usr/bin/env python3
"""Read and write a liturgy unit.

The text lives inside the unit file itself, in the shape the content owner works
in: code, title, style, and a content array of four-key blocks. A repair script
should go through here rather than through `json.load`/`json.dump`, so every
write keeps that shape and the same formatting: four-space indent, one array
item per line, no trailing newline.

    from liturgy_store import load, save
    unit = load(path)
    unit['content'] = fixed(unit['content'])
    save(path, unit)
"""
import json

BLOCK_KEYS = ('speaker', 'text_ar', 'text_ar_co', 'text_co')


def ordered_block(block):
    """The four keys of a content block, in the order the content owner uses."""
    return {key: block.get(key) for key in BLOCK_KEYS}


def load(path):
    with open(path, encoding='utf-8') as fh:
        return json.load(fh)


def save(path, data):
    if isinstance(data.get('content'), list):
        data['content'] = [ordered_block(block) for block in data['content']]
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(json.dumps(data, ensure_ascii=False, indent=4))
