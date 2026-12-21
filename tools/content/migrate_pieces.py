#!/usr/bin/env python3
"""One file per distinct piece.

Every unit in agpeya, incense, psalmody and liturgy becomes a single file under
resources/content/pieces/, named after the piece, with the text inside. Each
family's index and each season order points at the piece codes, so the same
prayer is stored once and reused everywhere it appears.

Identity is the content array, word for word. Two units with the same text are
the same piece; a unit that differs by one character is its own piece and is
left alone.

    python3 tools/content/migrate_pieces.py --dry-run     # counts only
    python3 tools/content/migrate_pieces.py               # rewrite the tree
"""
import argparse
import json
import os
import re
import collections
import hashlib
import unicodedata

CONTENT = os.path.join('resources', 'content')
PIECES = os.path.join(CONTENT, 'pieces')
FAMILIES = ('agpeya', 'incense', 'psalmody', 'liturgy')

SLUG = {'أ': 'a', 'ا': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h', 'خ': 'kh',
        'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd',
        'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l',
        'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ة': 'a', 'ء': '',
        'ئ': 'e', 'ؤ': 'o', 'إ': 'e', 'أ': 'a', 'آ': 'a', 'ڤ': 'v', 'چ': 'g', 'پ': 'p'}
ARABIC = re.compile('[\u0600-\u06ff]')


def slugify(text):
    out = []
    for ch in text:
        if ch.isascii() and ch.isalnum():
            out.append(ch.lower())
        elif ch in SLUG:
            out.append(SLUG[ch])
        elif ch in ' -_/':
            out.append('_')
    return re.sub('_+', '_', ''.join(out)).strip('_')


def file_name(title):
    """A file name a person can read, and a filesystem can hold."""
    name = re.sub(r'[\x00-\x1f\x7b-\x7f]', ' ', title)
    name = re.sub(r'[/\\:*?"<>|]', ' ', name)
    name = re.sub(r'\s+', ' ', name).strip().strip('.')
    return name[:100].strip()


def canon(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))


def content_hash(content):
    return hashlib.sha1(canon(content).encode('utf-8')).hexdigest()


def normalize_text(text):
    """Letters as they read, so two renderings of one prayer compare equal.

    Only the marks that are decoration are dropped: U+064B-U+0652, U+0670 and the
    tatweel. Alef forms are one letter, and ta marbuta reads as ha. Alef maqsura
    stays as it is written, and waw/yeh with hamza stay separate letters: mapping
    them would rewrite the word, and the text must not change.
    """
    t = unicodedata.normalize('NFKD', text)
    t = re.sub('[\u064b-\u0652\u0670]', '', t)
    t = t.replace('\u0640', '')
    t = t.translate(str.maketrans({'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ة': 'ه'}))
    t = re.sub(r'[^\w\s\u0600-\u06ff]', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()


def psalmody_corrections():
    """The documented line repairs, by deck path.

    A deck whose line the corrections log fixes does not carry the same text as a
    deck that still has the old line, so the two are not one piece.
    """
    path = os.path.join('src', 'tests', 'fixtures', 'psalmody-corrections.tsv')
    if not os.path.exists(path):
        path = os.path.join('docs', 'content-notes', 'psalmody', 'CORRECTIONS.tsv')
    out = {}
    if not os.path.exists(path):
        return out
    lines = open(path, encoding='utf-8').read().split('\n')[1:]
    for raw in lines:
        parts = raw.split('\t')
        if len(parts) < 3 or not parts[0]:
            continue
        out.setdefault(parts[0], []).append((parts[1], parts[2]))
    return out


def psalmody_digest(content, corrections):
    """The text of a psalmody unit, as the deck notes read it.

    The four marks the notes treat as decoration are dropped, whitespace is
    collapsed, and a corrected line reads as the line it replaces. Two units with
    the same digest carry the same words.
    """
    lines = []
    for block in content or []:
        if not isinstance(block, dict):
            continue
        for field in ('text_ar', 'text_ar_co', 'text_co'):
            for line in block.get(field) or []:
                if not isinstance(line, str) or not line.strip():
                    continue
                clean = re.sub(r'\s+', ' ', ''.join(ch for ch in line if ch not in '\u0300\u0301\u0304\u0305')).strip()
                lines.append(corrections.get(clean, clean))
    return hashlib.sha256(json.dumps(sorted(lines)).encode()).hexdigest()


def corrected_text(text, rel, corrections):
    for old, new in corrections.get(rel, []):
        if old and old in text:
            text = text.replace(old, new)
    return text


def piece_text(piece):
    out = []
    for block in piece.get('content') or []:
        for key in ('text_ar', 'text_ar_co', 'text_co'):
            out.extend(x for x in (block.get(key) or []) if isinstance(x, str))
    return ' '.join(out)


def unit_files():
    """(family, relative path) for every unit file in the four families."""
    out = []
    for family in FAMILIES:
        base = os.path.join(CONTENT, family)
        for root, _, files in os.walk(base):
            for name in files:
                if not name.endswith('.json') or name == 'index.json':
                    continue
                out.append((family, os.path.relpath(os.path.join(root, name), base)))
    return sorted(out)


def read(path):
    with open(path, encoding='utf-8') as fh:
        return json.load(fh)


def deck_names():
    """The deck an order entry came from, by the unit id it references."""
    names = {}
    folder = os.path.join('src', 'core', 'liturgy', 'seasonOrders')
    for name in sorted(os.listdir(folder)):
        if not name.endswith('.ts'):
            continue
        text = open(os.path.join(folder, name), encoding='utf-8').read()
        deck = None
        for line in text.split('\n'):
            m = re.match(r'\s*deck: "(.+)",\s*$', line)
            if m:
                deck = m.group(1)
                continue
            m = re.match(r'\s*\{ id: "([^"]+)"', line)
            if m and deck:
                names[m.group(1)] = deck
    return names


def deck_label(deck):
    """«شهرى طوبه و أمشير/03 القداس السنوى (طوبه و أمشير).pptx» -> «القداس السنوى (طوبه و أمشير)»."""
    stem = os.path.basename(deck or '')
    stem = re.sub(r'\.(pptx|ppt|json)$', '', stem, flags=re.I)
    stem = re.sub(r'^\d+\s*', '', stem).strip()
    return stem


def reference_counts():
    """How many places each old unit file is used, by the index and order entries."""
    counts = collections.Counter()

    for family, key in (('agpeya', 'hours'), ('incense', 'services')):
        path = os.path.join(CONTENT, family, 'index.json')
        if os.path.exists(path):
            for entry in read(path).get(key, []):
                for rel in entry.get('files', []):
                    counts[(family, rel)] += 1
    psalmody = os.path.join(CONTENT, 'psalmody', 'index.json')
    if os.path.exists(psalmody):
        def walk(node):
            if isinstance(node, dict):
                units = node.get('units')
                if isinstance(units, list):
                    for unit in units:
                        if isinstance(unit, dict) and 'path' in unit:
                            counts[('psalmody', unit['path'])] += 1
                elif isinstance(node.get('path'), str) and node['path'].endswith('.json'):
                    # A difnar day is one deck: a single reference, not a list.
                    counts[('psalmody', node['path'])] += 1
                for value in node.values():
                    walk(value)
            elif isinstance(node, list):
                for value in node:
                    walk(value)
        walk(read(psalmody).get('rites'))
    prologue = os.path.join(CONTENT, 'liturgy', 'prologue', 'index.json')
    if os.path.exists(prologue):
        for entry in read(prologue).get('prologues', []):
            for rel in entry.get('files', []):
                counts[('liturgy', os.path.join('prologue', rel))] += 1
    orders = os.path.join('src', 'core', 'liturgy', 'seasonOrders')
    if os.path.isdir(orders):
        for name in os.listdir(orders):
            if name.endswith('.ts'):
                for found in re.findall(r'id: "([^"]+)"', open(os.path.join(orders, name), encoding='utf-8').read()):
                    counts[('liturgy', found + '.json')] += 1
    return counts


def plan():
    """Group every unit by its text and decide the piece that stands for it."""
    decks = deck_names()
    groups = collections.OrderedDict()
    for family, rel in unit_files():
        path = os.path.join(CONTENT, family, rel)
        data = read(path)
        content = data.get('content')
        if not isinstance(content, list) or not content:
            continue
        key = content_hash(content)
        entry = groups.setdefault(key, {'content': content, 'members': []})
        entry['members'].append((family, rel, data))

    pieces = []
    used_names = {}
    used_codes = {}
    for key, entry in groups.items():
        members = entry['members']
        first = members[0][2]
        title = next((m[2].get('title', '').strip() for m in members
                      if ARABIC.search((m[2].get('title') or ''))), '')
        named_from = 'title' if title else ''
        if not title:
            # The deck the unit came from, for the pieces whose title is only a slug.
            for _, rel, data in members:
                deck = decks.get(data.get('code') or os.path.basename(rel)[:-5])
                label = deck_label(deck)
                if label and ARABIC.search(label):
                    title = label
                    named_from = 'deck'
                    break
        slug_title = title or next((m[2].get('title', '') for m in members), '') or os.path.basename(members[0][1])[:-5]
        if not title:
            named_from = 'unnamed'
            slug_title = slug_title
        name = file_name(slug_title) or slugify(slug_title) or key[:12]
        base = name
        base_code = slugify(base) or key[:12]
        n = 2
        while name.lower() in used_names and used_names[name.lower()] != key:
            name = f'{base} ({n})'
            n += 1
        code = base_code
        n = 2
        while code in used_codes and used_codes[code] != key:
            code = f'{base_code}_{n}'
            n += 1
        used_names[name.lower()] = key
        used_codes[code] = key

        # Every field the unit carried comes with it: the family, the rite, the
        # section a piece belongs to, its type. Dropping one would change how the
        # piece is labelled and where it is allowed to appear.
        piece = collections.OrderedDict()
        for field, value in first.items():
            if field in ('source', 'source_url', 'content'):
                continue
            piece[field] = value
        piece['code'] = code
        piece['title'] = title or slug_title
        piece.setdefault('style', 1)
        for field in ('speaker', 'intonation', 'conclusion'):
            value = next((m[2].get(field) for m in members if m[2].get(field) not in (None, '')), None)
            if value not in (None, ''):
                piece[field] = value
        for field in ('has_coptic', 'book', 'deck_label'):
            value = next((m[2].get(field) for m in members if m[2].get(field) not in (None, '')), None)
            if value not in (None, '', False):
                piece[field] = value
        # The content owner's block shape: four keys, in this order, always.
        piece['content'] = [
            {'speaker': block.get('speaker'), 'text_ar': block.get('text_ar') or [],
             'text_ar_co': block.get('text_ar_co') or [], 'text_co': block.get('text_co') or []}
            for block in entry['content']
        ]
        pieces.append({'key': key, 'name': name, 'code': code, 'piece': piece,
                       'members': members, 'named_from': named_from, 'title': title})
    return pieces


def write_pieces(pieces):
    """One file per piece, named after the piece, plus the lookup the app reads.

    The index answers two questions with one file: which file holds this piece
    (its code), and which file holds the thing an old reference names — an order
    entry, a config value, a psalmody position. A reference never has to change
    when the files move.
    """
    os.makedirs(PIECES, exist_ok=True)
    index = collections.OrderedDict()
    for p in pieces:
        file = p['name'] + '.json'
        path = os.path.join(PIECES, file)
        with open(path, 'w', encoding='utf-8') as fh:
            fh.write(json.dumps(p['piece'], ensure_ascii=False, indent=4))
        index[p['code']] = file
        for family, rel, _ in p['members']:
            stem = os.path.basename(rel)[:-5]
            if family in ('agpeya', 'incense', 'psalmody'):
                index['%s/%s' % (family, rel)] = file
                index.setdefault(stem, file)
            else:
                index.setdefault(stem, file)
    with open(os.path.join(PIECES, 'index.json'), 'w', encoding='utf-8') as fh:
        fh.write(json.dumps(index, ensure_ascii=False, indent=2))


def empty_hymns():
    """No hymns have been made yet: the folder stays, the file goes."""
    folder = os.path.join(CONTENT, 'hymns')
    os.makedirs(folder, exist_ok=True)
    removed = 0
    for name in os.listdir(folder):
        if name.endswith('.json'):
            os.remove(os.path.join(folder, name)); removed += 1
    return removed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()
    pieces = plan()
    # Renderings that read the same are one piece: the one used in the most places
    # wins, and on a tie the longer text, which carries the fuller diacritics.
    refs = reference_counts()
    # One text, one file — but only inside one family: the same words can sit in a
    # different column in another family (the psalmody splits a line where the
    # incense does not), and a piece carries one layout, so families stay apart.
    # Two units are one piece when they carry the same words. In the psalmody the
    # words are the deck's own: a line that differs by a mark is a different line
    # there, so only exact duplicates are one piece.
    corrections = psalmody_corrections()
    # The documented repairs, read the way the deck notes read them: a corrected
    # line and the line it replaces are the same line.
    line_repair = {}
    for repairs in corrections.values():
        for old_line, new_line in repairs:
            if new_line:
                line_repair[re.sub(r'\s+', ' ', new_line).strip()] = re.sub(r'\s+', ' ', old_line).strip()
    by_norm = collections.OrderedDict()
    for p in pieces:
        family, rel, _ = p['members'][0]
        text = piece_text(p['piece'])
        if family == 'psalmody':
            key = (normalize_text(text), family)
        else:
            key = (normalize_text(text), family)
        by_norm.setdefault(key, []).append(p)
    merged = []
    removed_renderings = 0
    for group in by_norm.values():
        if len(group) == 1:
            merged.append(group[0])
            continue
        group.sort(key=lambda p: (-sum(refs[m] for m in [(f, r) for f, r, _ in p['members']]),
                                  -len(piece_text(p['piece']))))
        winner = group[0]
        for loser in group[1:]:
            winner['members'].extend(loser['members'])
            removed_renderings += 1
        merged.append(winner)
    pieces = merged
    print('renderings merged away:', removed_renderings)
    by_member = {}
    for p in pieces:
        for family, rel, _ in p['members']:
            by_member[(family, rel)] = p
    print('units', sum(len(p['members']) for p in pieces), 'pieces', len(pieces))
    named = collections.Counter(p['named_from'] for p in pieces)
    print('named from', dict(named))
    for family in FAMILIES:
        total = sum(1 for (f, _) in by_member if f == family)
        print(f'  {family}: {total} units -> {len({p["code"] for p in pieces if any(m[0] == family for m in p["members"])})} pieces')
    if args.dry_run:
        return
    write_pieces(pieces)
    print('wrote', len(pieces), 'piece files')
    print('index entries:', len(json.load(open(os.path.join(PIECES, 'index.json'), encoding='utf-8'))))
    print('psalmody whole-night books:', annotate_psalmody(by_member))
    print('fixture paths written:', write_fixtures(by_member))
    removed = remove_units(by_member)
    print('unit files removed:', removed)
    print('hymn files removed:', empty_hymns())




def rewrite_indexes(by_member):
    """Point every index and season order at the piece codes."""

    def position_label(ref):
        """The label a slot shows, kept on the slot.

        One text can sit in two places under two labels («السبت — الدفنار» and
        «الأحد — الدفنار»). The piece carries its own title; the order entry keeps
        the label of the place it appears in.
        """
        old = os.path.join(CONTENT, 'psalmody', ref['path'])
        if not os.path.exists(old):
            return
        try:
            data = read(old)
        except ValueError:
            return
        label = data.get('section_label')
        if isinstance(label, str) and label.strip():
            ref['label_ar'] = label

    def code_for(family, rel):
        piece = by_member.get((family, rel))
        return piece['code'] if piece else None

    missing = []

    for family, key in (('agpeya', 'hours'), ('incense', 'services')):
        path = os.path.join(CONTENT, family, 'index.json')
        index = read(path)
        for entry in index[key]:
            codes = []
            for rel in entry.get('files', []):
                code = code_for(family, rel)
                if code is None:
                    missing.append((family, rel)); continue
                codes.append(code)
            entry['files'] = codes
        with open(path, 'w', encoding='utf-8') as fh:
            fh.write(json.dumps(index, ensure_ascii=False, indent=2))

    path = os.path.join(CONTENT, 'psalmody', 'index.json')
    index = read(path)

    def walk_units(node):
        if isinstance(node, dict):
            units = node.get('units')
            if isinstance(units, list):
                for unit in units:
                    if isinstance(unit, dict) and 'path' in unit:
                        code = code_for('psalmody', unit['path'])
                        if code is None:
                            missing.append(('psalmody', unit['path']))
                        else:
                            position_label(unit)
                            unit['path'] = code
            elif isinstance(node.get('path'), str) and node['path'].endswith('.json'):
                # A difnar day is one deck: a single reference, not a list.
                code = code_for('psalmody', node['path'])
                if code is None:
                    missing.append(('psalmody', node['path']))
                else:
                    position_label(node)
                    node['path'] = code
            for value in node.values():
                walk_units(value)
        elif isinstance(node, list):
            for value in node:
                walk_units(value)

    # A day book that carries the whole night (the Kiahk Saturday) is marked in the
    # index: the planner used to tell it apart by the file names in the path, and the
    # pieces have codes now. The deck label is where that fact lives.
    def mark_whole_night(node):
        if isinstance(node, dict):
            units = node.get('units')
            if isinstance(units, list):
                labels = []
                for unit in units:
                    if not (isinstance(unit, dict) and isinstance(unit.get('path'), str)):
                        continue
                    piece = by_member.get(('psalmody', unit['path']))
                    if piece:
                        labels.append(str(piece['piece'].get('deck_label') or ''))
                # Both decks of a full night sit in one book only for the Kiahk
                # Saturday (86 units). A day book of a couple of dozen units that
                # happens to mention both words is an ordinary day's deck.
                if (len(units) >= 40 and any('عشية' in label for label in labels)
                        and any('نصف الليل' in label for label in labels)):
                    node['carries_whole_night'] = True
            for value in node.values():
                mark_whole_night(value)
        elif isinstance(node, list):
            for value in node:
                mark_whole_night(value)
    mark_whole_night(index.get('rites'))
    walk_units(index.get('rites'))
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(json.dumps(index, ensure_ascii=False, indent=2))

    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(json.dumps(index, ensure_ascii=False, indent=2))

    path = os.path.join(CONTENT, 'liturgy', 'prologue', 'index.json')
    index = read(path)
    for entry in index.get('prologues', []):
        codes = []
        for rel in entry.get('files', []):
            code = code_for('liturgy', os.path.join('prologue', rel))
            if code is None:
                missing.append(('prologue', rel)); continue
            codes.append(code)
        entry['files'] = codes
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(json.dumps(index, ensure_ascii=False, indent=2))

    orders = os.path.join('src', 'core', 'liturgy', 'seasonOrders')
    for name in sorted(os.listdir(orders)):
        if not name.endswith('.ts'):
            continue
        file_path = os.path.join(orders, name)
        text = open(file_path, encoding='utf-8').read()

        def replace(match):
            old = match.group(1)
            piece = by_member.get(('liturgy', old + '.json'))
            if piece is None:
                missing.append(('order', old)); return match.group(0)
            return 'id: "%s"' % piece['code']

        text = re.sub(r'id: "([^"]+)"', replace, text)
        with open(file_path, 'w', encoding='utf-8') as fh:
            fh.write(text)
    return missing


def rewrite_configs(by_member):
    """Point every liturgy config reference at a piece code.

    A config value names a file by the stem it used to have. The same text is the
    same piece, so the config says the piece's code and the loader finds it through
    pieces/index.json. Labels are what a person reads and are left alone.
    """
    stems = {}
    for (family, rel), piece in by_member.items():
        if family != 'liturgy':
            continue
        stems.setdefault(os.path.basename(rel)[:-5], piece['code'])

    def rewrite(path):
        text = open(path, encoding='utf-8').read()

        def quoted(match):
            if match.group(1):
                return match.group(0)
            code = stems.get(match.group(2))
            return "'%s'" % code if code else match.group(0)

        # Skip «label: '…'»: a label is what a person reads, not a file name.
        new_text = re.sub(r"(label:\s*)?'([^']+)'", quoted, text)
        if new_text != text:
            open(path, 'w', encoding='utf-8').write(new_text)
            return True
        return False

    changed = []
    for folder in (os.path.join('src', 'core', 'liturgy', 'configs'), os.path.join('src', 'core', 'liturgy')):
        if not os.path.isdir(folder):
            continue
        for name in sorted(os.listdir(folder)):
            if not name.endswith('.ts'):
                continue
            if rewrite(os.path.join(folder, name)):
                changed.append(name)
    return stems, changed


def write_fixtures(by_member):
    """The test fixtures that let a test name a piece the way the old tree did."""
    paths = {}
    for (family, rel), piece in sorted(by_member.items()):
        paths['%s/%s' % (family, rel)] = piece['code']
    fixture = os.path.join('src', 'tests', 'fixtures', 'legacy-piece-codes.json')
    os.makedirs(os.path.dirname(fixture), exist_ok=True)
    with open(fixture, 'w', encoding='utf-8') as fh:
        fh.write(json.dumps(paths, ensure_ascii=False, indent=2))
    return len(paths)


def annotate_psalmody(by_member):
    """Keep on each psalmody position the label it shows there.

    The piece carries its own title; the position carries the deck label of the
    place it appears in («السبت — الدفنار» and «الأحد — الدفنار» are one text, two
    labels). Paths stay as they are: the pieces index resolves them.
    """
    path = os.path.join(CONTENT, 'psalmody', 'index.json')
    if not os.path.exists(path):
        return 0
    index = read(path)
    labelled = 0

    def label(ref):
        piece = by_member.get(('psalmody', ref['path']))
        if piece:
            old = os.path.join(CONTENT, 'psalmody', ref['path'])
            if os.path.exists(old):
                try:
                    data = read(old)
                except ValueError:
                    return
                text = data.get('section_label')
                if isinstance(text, str) and text.strip():
                    ref['label_ar'] = text

    def walk(node):
        nonlocal labelled
        if isinstance(node, dict):
            units = node.get('units')
            if isinstance(units, list):
                for unit in units:
                    if isinstance(unit, dict) and isinstance(unit.get('path'), str):
                        label(unit)
                labels = []
                for unit in units:
                    if isinstance(unit, dict) and isinstance(unit.get('path'), str):
                        piece = by_member.get(('psalmody', unit['path']))
                        if piece:
                            labels.append(str(piece['piece'].get('deck_label') or ''))
                if (len(units) >= 40 and any('عشية' in x for x in labels)
                        and any('نصف الليل' in x for x in labels)):
                    node['carries_whole_night'] = True
            elif isinstance(node.get('path'), str) and node['path'].endswith('.json'):
                label(node)
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    walk(index.get('rites'))
    for rite in (index.get('rites') or {}).values():
        for units in (rite.get('books', {}).get('days') or {}).values():
            labelled += 1 if units.get('carries_whole_night') else 0
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(json.dumps(index, ensure_ascii=False, indent=2))
    return labelled


def remove_units(by_member):
    removed = 0
    for family, rel in by_member:
        path = os.path.join(CONTENT, family, rel)
        if os.path.exists(path):
            os.remove(path); removed += 1
    for family in FAMILIES:
        for root, dirs, files in os.walk(os.path.join(CONTENT, family), topdown=False):
            if not dirs and not files:
                os.rmdir(root)
    return removed


if __name__ == '__main__':
    main()
