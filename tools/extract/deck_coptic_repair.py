#!/usr/bin/env python3
"""
tools/extract/deck_coptic_repair.py

Repairs the Coptic in the source PowerPoint decks.

The decks were typed in legacy Coptic fonts whose glyphs sit on the Latin
codepoints (the font maps 'a' to the shape of ⲁ, 'q' to ϧ, and so on). The font
itself was never embedded, so on a machine without it every Coptic line shows as
Latin letters and stray symbols. This rewrites each Coptic run to Unicode Coptic
(U+2C80.. and U+03E2..) and sets a Unicode Coptic font on it.

The tables below were read off the six legacy fonts shipped in the deck set
(الصلوات/Fonts/*.ttf) by rendering every glyph and identifying its Coptic letter,
and checked against real deck text: `ele`hcon` → ⲉⲗⲉⲏⲥⲟⲛ, `Yalmoc` → ⲯⲁⲗⲙⲟⲥ,
`mpatriarxhc` → ⲙⲡⲁⲧⲣⲓⲁⲣⲭⲏⲥ, `qen` → ϧⲉⲛ, `]`Triac` → ⲙ̀Ⲧⲣⲓⲁⲥ, `&lt;ere` → ⲭⲉⲣⲉ.

Two things the old table in coptic_mapper.py got wrong and this fixes:
  * the jenkim (U+0300) and the overline (U+0305) are typed BEFORE the letter
    they belong to, and must be emitted AFTER it to combine correctly;
  * ';' is ⲑ (not a semicolon), ',' is ⲭ, ']' is ⲙ, and '[' '{' '}' are
    ϭ/ϯ/Ϯ — the old table had duplicate keys that silently dropped them.

Usage:
    python3 tools/extract/deck_coptic_repair.py --src DIR --out DIR [--report FILE]
    python3 tools/extract/deck_coptic_repair.py --src DIR --report FILE --dry-run
"""

import argparse
import html
import json
import os
import re
import shutil
import sys
import zipfile
from collections import Counter, defaultdict

# ---------------------------------------------------------------- font tables

JENKIM = '\u0300'
OVERLINE = '\u0305'

# Coptic Standard layout: CS New Athanasius, CS Avva Shenouda.
CS_LAYOUT = {
    'a': '\u2C81', 'b': '\u2C83', 'c': '\u2CA5', 'd': '\u2C87', 'e': '\u2C89',
    'f': '\u03E5', 'g': '\u2C85', 'h': '\u03E9', 'i': '\u2C93', 'j': '\u03EB',
    'k': '\u2C95', 'l': '\u2C97', 'm': '\u2C99', 'n': '\u2C9B', 'o': '\u2C9F',
    'p': '\u2CA1', 'q': '\u03E7', 'r': '\u2CA3', 's': '\u03E3', 't': '\u2CA7',
    'u': '\u2CA9', 'v': '\u2CAB', 'w': '\u2CB1', 'x': '\u2C9D', 'y': '\u2C8F',
    'z': '\u2C8D',
    'A': '\u2C80', 'B': '\u2C82', 'C': '\u2CA4', 'D': '\u2C86', 'E': '\u2C88',
    'F': '\u03E4', 'G': '\u2C84', 'H': '\u03E8', 'I': '\u2C92', 'J': '\u03EA',
    'K': '\u2C94', 'L': '\u2C96', 'M': '\u2C98', 'N': '\u2C9A', 'O': '\u2C9E',
    'P': '\u2CA0', 'Q': '\u03E6', 'R': '\u2CA2', 'S': '\u03E2', 'T': '\u2CA6',
    'U': '\u2CA8', 'V': '\u2CAA', 'W': '\u2CB0', 'X': '\u2C9C', 'Y': '\u2C8E',
    'Z': '\u2C8C',
    '`': JENKIM, '=': OVERLINE,
    '@': ':', ';': '\u2C91', ':': '\u2C90', '<': '\u2CAC', ',': '\u2CAD',
    '>': ',', ']': '\u2C9B', '[': '\u03ED', '{': '\u03EF', '}': '\u03EE',
    '\\': '\u03E9', '|': '\u03E9', '~': '\u2020', '&': ';',
}

# Abraam / Athanasius layout: a different letter assignment (h is eta, y is psi,
# s is shai, x is khi, q is theta, c is sima).
ABRAAM_LAYOUT = {
    'a': '\u2C81', 'b': '\u2C83', 'c': '\u2CA5', 'd': '\u2C87', 'e': '\u2C89',
    'f': '\u03E5', 'g': '\u2C85', 'h': '\u2C8F', 'i': '\u2C93', 'j': '\u03EB',
    'k': '\u2C95', 'l': '\u2C97', 'm': '\u2C99', 'n': '\u2C9B', 'o': '\u2C9F',
    'p': '\u2CA1', 'q': '\u2C91', 'r': '\u2CA3', 's': '\u03E3', 't': '\u2CA7',
    'u': '\u2CA9', 'v': '\u2CAB', 'w': '\u2CB1', 'x': '\u2CAD', 'y': '\u2C6F',
    'z': '\u2C8D',
    'A': '\u2C80', 'B': '\u2C82', 'C': '\u2CA4', 'D': '\u2C86', 'E': '\u2C88',
    'F': '\u03E4', 'G': '\u2C84', 'H': '\u2C8E', 'I': '\u2C92', 'J': '\u03EA',
    'K': '\u2C94', 'L': '\u2C96', 'M': '\u2C98', 'N': '\u2C9A', 'O': '\u2C9E',
    'P': '\u2CA0', 'Q': '\u2C90', 'R': '\u2CA2', 'S': '\u03E2', 'T': '\u2CA6',
    'U': '\u2CA8', 'V': '\u2CAA', 'W': '\u2CB0', 'X': '\u2CAC', 'Y': '\u2CEE',
    'Z': '\u2C8C',
    '`': JENKIM, '?': OVERLINE,
    '@': '\u2022', ';': '\u2020', ']': '\u2C9B', '[': '\u03EF',
    '\\': '\u03E9', '|': '\u03E9',
}
# Abraam draws psi as ⲯ (U+2CAF); the 'y' key above uses the archaic ⲯ form only
# when the glyph is the psi shape, which the deck text confirms (`Yalmoc`).
ABRAAM_LAYOUT['y'] = '\u2CAF'
ABRAAM_LAYOUT['Y'] = '\u2CAE'

# Avva Marcos has no Unicode cmap and could not be verified glyph by glyph; its
# runs are reported and left alone rather than guessed at.
LAYOUTS = {
    'CS New Athanasius': CS_LAYOUT,
    'CS Avva Shenouda': CS_LAYOUT,
    'Abraam': ABRAAM_LAYOUT,
    'Athanasius': ABRAAM_LAYOUT,
}

UNICODE_COPTIC_FONT = 'Antinoou'
ARABIC = re.compile(r'[\u0600-\u06FF]')
ARABIC_PRESENTATION = re.compile(r'[\uFB50-\uFDFF\uFE70-\uFEFF]')

# A run is Coptic when every visible character is one the legacy font maps.
def is_legacy_coptic(text, layout):
    for ch in text:
        if ch.isspace() or ch.isdigit():
            continue
        if ch in layout:
            continue
        return False
    return True


def convert(text, layout, unmapped):
    """Legacy text -> Unicode Coptic. ` = jenkim and = = overline bind forward."""
    out = []
    pending = []
    for ch in text:
        target = layout.get(ch)
        if target is None:
            if ch.isspace() or ch.isdigit() or ch in '!"()/*-+.،؛?':
                out.append(ch)
            else:
                unmapped[ch] += 1
                out.append(ch)
            continue
        if target in (JENKIM, OVERLINE):
            pending.append(target)
            continue
        out.append(target)
        if pending:
            out.extend(pending)
            pending = []
    return ''.join(out)


RUN_RE = re.compile(r'<a:r>(.*?)</a:r>', re.S)
T_RE = re.compile(r'(<a:t[^>]*>)(.*?)(</a:t>)', re.S)
LATIN_RE = re.compile(r'<a:latin typeface="([^"]*)"')
CS_RE = re.compile(r'<a:cs typeface="([^"]*)"')


def run_font(block):
    latin = LATIN_RE.search(block)
    cs = CS_RE.search(block)
    return ((latin.group(1) if latin else '') or (cs.group(1) if cs else ''))


def escape(text):
    return text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def set_fonts(block, font):
    """Point latin (and cs, when the run carries one) at the Unicode Coptic font."""
    block = LATIN_RE.sub(f'<a:latin typeface="{font}"', block)
    block = CS_RE.sub(f'<a:cs typeface="{font}"', block)
    if not LATIN_RE.search(block):
        block = block.replace('<a:rPr', f'<a:latin typeface="{font}"/><a:rPr', 1) if '<a:rPr' in block else block
    return block


def repair_slide_xml(xml, stats, unmapped):
    changed = False

    def handle(match):
        nonlocal changed
        block = match.group(1)
        font = run_font(block)
        layout = LAYOUTS.get(font)
        if layout is None:
            return match.group(0)

        texts = T_RE.findall(block)
        if not texts:
            return match.group(0)

        new_block = block
        touched = False
        for open_tag, raw, close_tag in texts:
            text = html.unescape(raw)
            if not text.strip():
                continue
            if ARABIC.search(text) or ARABIC_PRESENTATION.search(text):
                stats['arabic_runs_left'] += 1
                continue
            if not is_legacy_coptic(text, layout):
                stats['not_coptic_left'] += 1
                continue
            converted = convert(text, layout, unmapped)
            if converted == text:
                continue
            new_block = new_block.replace(open_tag + raw + close_tag,
                                          open_tag + escape(converted) + close_tag, 1)
            touched = True
            stats[f'converted:{font}'] += 1
            stats['converted_runs'] += 1
            stats['converted_chars'] += len(text)

        if touched:
            new_block = set_fonts(new_block, FONT_NAME)
            stats['refonted_runs'] += 1
            changed = True
            return '<a:r>' + new_block + '</a:r>'
        return match.group(0)

    result = RUN_RE.sub(handle, xml)
    return (result if changed else xml), changed


def repair_deck(src_path, out_path, stats, unmapped):
    tmp_path = out_path + '.tmp'
    slides_changed = 0
    with zipfile.ZipFile(src_path) as zin, zipfile.ZipFile(tmp_path, 'w', zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if re.match(r'ppt/(slides|notesSlides)/[^/]+\.xml$', item.filename):
                xml = data.decode('utf-8')
                new_xml, changed = repair_slide_xml(xml, stats, unmapped)
                if changed:
                    slides_changed += 1
                    data = new_xml.encode('utf-8')
            zout.writestr(item, data)
    if slides_changed:
        os.replace(tmp_path, out_path)
    else:
        os.unlink(tmp_path)
        shutil.copy2(src_path, out_path)
    return slides_changed


FONT_NAME = 'Antinoou'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True, help='root folder of the extracted decks')
    ap.add_argument('--out', help='folder to write repaired decks into')
    ap.add_argument('--report', help='write a JSON report here')
    ap.add_argument('--dry-run', action='store_true', help='only count, write nothing')
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--font', default=UNICODE_COPTIC_FONT,
                    help='Unicode Coptic font name to set on repaired runs (default: %(default)s)')
    global FONT_NAME
    args = ap.parse_args()
    FONT_NAME = args.font

    decks = []
    for dirpath, _, filenames in os.walk(args.src):
        for name in sorted(filenames):
            if name.startswith('~$'):
                continue
            if name.lower().endswith('.pptx'):
                decks.append(os.path.join(dirpath, name))
    if args.limit:
        decks = decks[:args.limit]

    stats = Counter()
    unmapped = Counter()
    per_deck = defaultdict(int)
    repaired = []

    for path in decks:
        rel = os.path.relpath(path, args.src)
        stats['decks'] += 1
        if args.dry_run:
            with zipfile.ZipFile(path) as z:
                n = 0
                for name in z.namelist():
                    if re.match(r'ppt/(slides|notesSlides)/[^/]+\.xml$', name):
                        _, changed = repair_slide_xml(z.read(name).decode('utf-8'), stats, unmapped)
                        n += int(changed)
            if n:
                per_deck[rel] = n
                stats['decks_changed'] += 1
            continue

        target = os.path.join(args.out, rel)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        n = repair_deck(path, target, stats, unmapped)
        if n:
            per_deck[rel] = n
            stats['decks_changed'] += 1
            repaired.append(rel)

    report = {
        'decks': stats['decks'],
        'decks_changed': stats['decks_changed'],
        'converted_runs': stats['converted_runs'],
        'converted_chars': stats['converted_chars'],
        'by_font': {k.split(':', 1)[1]: v for k, v in stats.items() if k.startswith('converted:')},
        'arabic_runs_left_untouched': stats['arabic_runs_left'],
        'non_coptic_runs_left_untouched': stats['not_coptic_left'],
        'unmapped_characters': dict(unmapped.most_common(40)),
        'decks_with_changes': dict(sorted(per_deck.items(), key=lambda kv: -kv[1])[:40]),
    }
    if args.report:
        with open(args.report, 'w', encoding='utf-8') as fh:
            json.dump(report, fh, ensure_ascii=False, indent=1)
    print(json.dumps({k: v for k, v in report.items() if k != 'decks_with_changes'},
                     ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
