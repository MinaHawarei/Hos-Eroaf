#!/usr/bin/env python3
"""Build resources/content/psalmody from the project's own content-staging corpus.

Every unit is copied verbatim from the staging unit that was converted from the
source deck; the deck path and slide range are recorded in each file's source
block. Nothing is generated, paraphrased or reordered beyond deck order.
"""
import json
import glob
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from script_classifier import sort_part

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'resources/content/psalmody')

MONTHS = {
    1: 'توت', 2: 'بابه', 3: 'هاتور', 4: 'كيهك', 5: 'طوبة', 6: 'أمشير',
    7: 'برمهات', 8: 'برمودة', 9: 'بشنس', 10: 'بؤونة', 11: 'أبيب', 12: 'مسرى', 13: 'النسيء',
}
DAY_KEYS = {
    'الأحد': 0, 'الاحد': 0, 'الإثنين': 1, 'الأثنين': 1, 'الاثنين': 1,
    'الثلاثاء': 2, 'الاربعاء': 3, 'الأربعاء': 3, 'الخميس': 4,
    'الجمعة': 5, 'السبت': 6,
}
DAY_LABELS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

DECKS = [
    ('25 تسبحة/01 تسبحة عشية.pptx', 'annual', 'vespers', 'عشية'),
    ('25 تسبحة/02 تسبحة نصف الليل.pptx', 'annual', 'midnight', 'نصف الليل'),
    ('25 تسبحة/03 ذكصولوجية باكر.pptx', 'annual', 'morning', 'باكر'),
    ('25 تسبحة/الأيام/يوم الأحد.pptx', 'annual', 'day', 'الأحد'),
    ('25 تسبحة/الأيام/يوم الأثنين.pptx', 'annual', 'day', 'الإثنين'),
    ('25 تسبحة/الأيام/يوم الثلاثاء.pptx', 'annual', 'day', 'الثلاثاء'),
    ('25 تسبحة/الأيام/يوم الاربعاء.pptx', 'annual', 'day', 'الأربعاء'),
    ('25 تسبحة/الأيام/يوم الخميس.pptx', 'annual', 'day', 'الخميس'),
    ('25 تسبحة/الأيام/يوم الجمعة.pptx', 'annual', 'day', 'الجمعة'),
    ('25 تسبحة/الأيام/يوم السبت.pptx', 'annual', 'day', 'السبت'),
    ('25 تسبحة/المناسبات و الأعياد/ابصاليات الأعياد أدام.pptx', 'annual', 'occasions', 'أبصاليات الأعياد (آدام)'),
    ('25 تسبحة/المناسبات و الأعياد/ابصاليات الأعياد واطس.pptx', 'annual', 'occasions', 'أبصاليات الأعياد (واطس)'),
    ('25 تسبحة/المناسبات و الأعياد/ذكصولوجيات الاعياد.pptx', 'annual', 'occasions', 'ذكصولوجيات الأعياد'),
    ('26 تسبحة شهر كيهك/01 تسبحة عشية شهر كيهك.pptx', 'kiahk', 'vespers', 'عشية كيهك'),
    ('26 تسبحة شهر كيهك/02 تسبحة نصف الليل كيهك.pptx', 'kiahk', 'midnight', 'نصف الليل كيهك'),
    ('26 تسبحة شهر كيهك/الأيام/يوم الأحد.pptx', 'kiahk', 'day', 'الأحد'),
    ('26 تسبحة شهر كيهك/الأيام/يوم الأثنين.pptx', 'kiahk', 'day', 'الإثنين'),
    ('26 تسبحة شهر كيهك/الأيام/يوم الثلاثاء.pptx', 'kiahk', 'day', 'الثلاثاء'),
    ('26 تسبحة شهر كيهك/الأيام/يوم الاربعاء.pptx', 'kiahk', 'day', 'الأربعاء'),
    ('26 تسبحة شهر كيهك/الأيام/يوم الخميس.pptx', 'kiahk', 'day', 'الخميس'),
    ('26 تسبحة شهر كيهك/الأيام/يوم الجمعة.pptx', 'kiahk', 'day', 'الجمعة'),
    ('26 تسبحة شهر كيهك/الأيام/يوم السبت (عشية).pptx', 'kiahk', 'day', 'السبت (عشية)'),
    ('26 تسبحة شهر كيهك/الأيام/يوم السبت (نصف الليل).pptx', 'kiahk', 'day', 'السبت (نصف الليل)'),
]


def load_units():
    units = {}
    for f in glob.glob(os.path.join(ROOT, 'content-staging/*/*.json')):
        if '/provenance/' in f:
            continue
        try:
            d = json.load(open(f))
        except Exception:
            continue
        if isinstance(d, dict) and 'id' in d and 'content' in d:
            prev = units.get(d['id'])
            if prev is None or len(d.get('content', [])) > len(prev[1].get('content', [])):
                units[d['id']] = (os.path.relpath(f, ROOT), d)
    return units


def load_prov():
    prov = {}
    for f in glob.glob(os.path.join(ROOT, 'content-staging/provenance/*.json')):
        d = json.load(open(f))
        prov[d['unit_id']] = d
    return prov


def slug(unit_id):
    s = re.sub(r'^\d+-', '', unit_id)
    s = re.sub(r'-\d+$', '', s)
    return s


def clean(parts):
    # Copy every part verbatim, then put each line in the column its own script
    # justifies: the source decks mix the Arabic translation and the Coptic-in-Arabic
    # transliteration inside one array, and the app renders by column. No character
    # of text is altered; see script_classifier.py for the rule.
    out = []
    for c in parts:
        if not isinstance(c, dict):
            continue
        columns = sort_part({
            'text_ar': [str(x) for x in (c.get('text_ar') or [])],
            'text_co': [str(x) for x in (c.get('text_co') or [])],
            'text_ar_co': [str(x) for x in (c.get('text_ar_co') or [])],
        })
        out.append({
            'speaker': c.get('speaker'),
            'text_ar': columns['text_ar'],
            'text_co': columns['text_co'],
            'text_ar_co': columns['text_ar_co'],
        })
    return out


def norm(text):
    return text.replace('ة', 'ه').replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا')


def deck_month(deck):
    name = norm(deck.split('/')[-1])
    for num, name_ar in MONTHS.items():
        cand = norm(name_ar)
        if cand in name or cand.lstrip('ال') in name:
            return num
    if 'نسيء' in name or 'نسئ' in name:
        return 13
    return None


def main():
    units = load_units()
    prov = load_prov()

    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)

    index = {
        'schemaVersion': '1.0.0',
        'note': ('فهرس التسبحة. كل وحدة منقولة حرفيًا من وحدات content-staging المحوَّلة من عروض المصدر، '
                 'والترتيب هو ترتيب الشرائح في العرض المصدر. لا نص مولَّد.'),
        'days': DAY_LABELS,
        'months': {str(k): v for k, v in MONTHS.items()},
        'rites': {
            'annual': {'label_ar': 'التسبحة السنوية', 'books': {'days': {}, 'difnar': {}}},
            'kiahk': {'label_ar': 'تسبحة شهر كيهك', 'books': {'days': {}, 'difnar': {}}},
        },
    }

    report = []
    written = 0
    difnar_decks = []
    all_decks = sorted(set(p['source_file'] for p in prov.values()))
    for d in all_decks:
        if 'دفنار' in d and (d.startswith('25 تسبحة') or d.startswith('26 تسبحة شهر كيهك')):
            difnar_decks.append(d)

    def write_unit(rel_dir, fn, body):
        path = os.path.join(OUT, rel_dir, fn)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w', encoding='utf-8') as fh:
            json.dump(body, fh, ensure_ascii=False, indent=1)
            fh.write('\n')

    def chars_of(body):
        n = 0
        for c in body['content']:
            for k in ('text_ar', 'text_co', 'text_ar_co'):
                n += sum(len(t) for t in c[k])
        return n

    # ---- book decks ----
    for deck, rite, book, label in DECKS:
        rows = sorted((prov[uid]['slides_range'][0], uid) for uid, p in prov.items() if p['source_file'] == deck)
        if not rows:
            raise SystemExit('no units for deck: ' + deck)
        entries = []
        chars = 0
        for seq, (slide, uid) in enumerate(rows, start=1):
            rel, d = units[uid]
            p = prov[uid]
            title = ((d.get('titles') or {}).get('ar') or '').strip()
            if book == 'day':
                day_index = DAY_KEYS[label.split(' ')[0]]
                sub = 'day/%d' % day_index
                code = '%s-day%d-%03d-%s' % (rite, day_index, seq, slug(uid))
                section_label = label + ' — ' + title
            elif book == 'occasions':
                sub = 'occasions'
                code = '%s-occasions-%03d-%s' % (rite, seq, slug(uid))
                section_label = label + ' — ' + title
            else:
                sub = book
                code = '%s-%s-%03d-%s' % (rite, book, seq, slug(uid))
                section_label = label + ' — ' + title

            body = {
                'code': code,
                'title': title,
                'section_label': section_label,
                'book': book,
                'deck_label': label,
                'rite': rite,
                'type': d.get('type'),
                'style': d.get('style', 1),
                'speaker': d.get('speaker'),
                'intonation': d.get('intonation'),
                'conclusion': d.get('conclusion'),
                'has_coptic': bool(d.get('has_coptic')),
                'content': clean(d['content']),
                'source': {
                    'repo': 'MinaHawarei/Hos-Eroaf',
                    'path': rel,
                    'source_file': deck,
                    'slides': p['slides_range'],
                    'unit_id': uid,
                    'unit_title': title,
                    'note': 'منقول حرفيًا من وحدة المصدر (تحويل عرض ' + deck + ')، بلا تعديل في النص.',
                },
            }
            chars += chars_of(body)
            fn = '%03d-%s.json' % (seq, slug(uid))
            write_unit('%s/%s' % (rite, sub), fn, body)
            written += 1
            entry = {'path': '%s/%s/%s' % (rite, sub, fn)}
            if title == 'الدفنار':
                entry['slot'] = 'difnar'
            entries.append(entry)

        report.append((deck, len(rows), chars))
        books = index['rites'][rite]['books']
        if book == 'day':
            day_index = DAY_KEYS[label.split(' ')[0]]
            slot = books['days'].setdefault(str(day_index), {'label_ar': DAY_LABELS[day_index], 'units': []})
            slot['units'].extend(entries)
        elif book == 'occasions':
            slot = books.setdefault('occasions', {'label_ar': 'الأعياد والمناسبات', 'units': []})
            slot['units'].extend(entries)
        else:
            books[book] = {'label_ar': label, 'units': entries}

    # ---- difnar decks ----
    for deck in sorted(difnar_decks):
        rite = 'kiahk' if deck.startswith('26 ') else 'annual'
        month = deck_month(deck)
        if month is None:
            raise SystemExit('cannot read difnar month from: ' + deck)
        rows = sorted((int(prov[uid]['title_hint']), prov[uid]['slides_range'][0], uid)
                      for uid, p in prov.items()
                      if p['source_file'] == deck and str(p['title_hint']).isdigit())
        month_label = MONTHS[month]
        days = {}
        chars = 0
        for day, slide, uid in rows:
            rel, d = units[uid]
            p = prov[uid]
            title = 'الدفنار — %s %d' % (month_label, day)
            code = '%s-difnar-%d-%02d-%s' % (rite, month, day, slug(uid))
            body = {
                'code': code,
                'title': title,
                'section_label': title,
                'book': 'difnar',
                'deck_label': 'الدفنار — ' + month_label,
                'rite': rite,
                'type': d.get('type'),
                'style': d.get('style', 1),
                'speaker': d.get('speaker'),
                'intonation': d.get('intonation'),
                'conclusion': d.get('conclusion'),
                'has_coptic': bool(d.get('has_coptic')),
                'content': clean(d['content']),
                'source': {
                    'repo': 'MinaHawarei/Hos-Eroaf',
                    'path': rel,
                    'source_file': deck,
                    'slides': p['slides_range'],
                    'unit_id': uid,
                    'unit_title': (d.get('titles') or {}).get('ar', ''),
                    'note': 'منقول حرفيًا من وحدة المصدر (تحويل عرض ' + deck + ')، بلا تعديل في النص.',
                },
            }
            chars += chars_of(body)
            fn = '%02d-%s.json' % (day, slug(uid))
            write_unit('%s/difnar/%d' % (rite, month), fn, body)
            written += 1
            days[str(day)] = {'path': '%s/difnar/%d/%s' % (rite, month, fn)}
        index['rites'][rite]['books']['difnar'][str(month)] = {
            'label_ar': 'الدفنار — ' + month_label,
            'days': days,
        }
        report.append((deck, len(rows), chars))

    # A Kiahk night outside Kiahk month still needs a difnar and a morning
    # doxology: both fall back to the annual decks, which are not seasonal.
    annual_books = index['rites']['annual']['books']
    kiahk_books = index['rites']['kiahk']['books']
    for month, entry in annual_books['difnar'].items():
        kiahk_books['difnar'].setdefault(month, entry)
    if 'morning' not in kiahk_books and 'morning' in annual_books:
        kiahk_books['morning'] = annual_books['morning']

    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as fh:
        json.dump(index, fh, ensure_ascii=False, indent=1)
        fh.write('\n')

    print('written unit files:', written)
    for deck, n, chars in report:
        print('%4d units %7d chars | %s' % (n, chars, deck))

    gaps = []
    for rite in ('annual', 'kiahk'):
        for month, entry in index['rites'][rite]['books']['difnar'].items():
            m = int(month)
            total = 6 if m == 13 else 30
            for d in range(1, total + 1):
                if str(d) not in entry['days']:
                    gaps.append((rite, MONTHS[m], d))
    print('\nGAPS:')
    for g in gaps:
        print(' ', g)


if __name__ == '__main__':
    main()
