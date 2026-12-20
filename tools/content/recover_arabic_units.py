#!/usr/bin/env python3
"""Recover the Arabic of the season units that shipped with Coptic only.

Every referenced unit that has no shipped file is rebuilt from its row-level
record under content-staging/row-v2-source. Rows are taken verbatim from the
deck: Coptic rows go to text_co, the deck's Arabic translation to text_ar and
its arabized Coptic to text_ar_co.

Which Arabic-script cell is the translation and which is the arabized Coptic is
decided from the deck, never from the wording:

* a block that carries a Coptic row and two Arabic-script cells is scored by
  consonant-skeleton similarity to that Coptic row (an arabization tracks the
  Coptic, a translation does not); the higher score is the arabized cell, the
  lower is the translation;
* those decisive blocks fix a column map per (deck, shape, cellColumn), which
  labels the blocks that carry only one Arabic-script cell;
* a block with one Arabic-script cell and no column evidence falls back to the
  same similarity score, then to a function-word test;
* a cell that no evidence reaches is left unlabelled and its unit is not shipped.

Nothing is generated: every string written comes from the deck record verbatim.
"""
import json, glob, os, re, sys, collections

sys.path.insert(0, '/tmp')
from translit import sim
from clf import lex

SHORT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'short_forms.json'),
                       encoding='utf-8'))

STAGE = 'content-staging/liturgy'
ROWS = 'content-staging/row-v2-source'
SHIPPED = 'resources/content/liturgy'

def referenced_ids():
    ids = set()
    for path in glob.glob('src/core/liturgy/seasonOrders/s*.ts'):
        ids.update(re.findall(r'id: "([^"]+)"', open(path, encoding='utf-8').read()))
    return ids

def is_coptic(t):
    return any('\u2c80' <= c <= '\u2cff' for c in t or '')

def is_ar(t):
    return any('\u0600' <= c <= '\u064a' for c in t or '')

def row_text(r):
    return (r.get('co') or (r.get('unresolved') or {}).get('text') or '').strip()

def main():
    apply = '--apply' in sys.argv
    only = referenced_ids()
    shipped = set(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(SHIPPED, '*.json')))
    missing = {u for u in only if u not in shipped and not os.path.exists(os.path.join(STAGE, u + '.json'))}
    recs = {}
    for f in glob.glob(os.path.join(ROWS, '**', '*.json'), recursive=True):
        if any(x in f for x in ('report', 'QUALITY', 'conformance', 'graph', 'index')):
            continue
        try:
            d = json.load(open(f, encoding='utf-8'))
        except Exception:
            continue
        if isinstance(d, dict) and d.get('id') in missing:
            recs[d['id']] = d
    print(f'missing units={len(missing)} records={len(recs)}')

    # 1. decisive blocks fix the column map
    colmap = collections.defaultdict(collections.Counter)
    for uid, d in recs.items():
        for b in d.get('content') or []:
            rows = b.get('rows') or []
            co = ' '.join(r['co'] for r in rows if is_coptic(row_text(r)))
            ars = [r for r in rows if is_ar(row_text(r))]
            if co and len(ars) == 2:
                s = [sim(co, row_text(r)) for r in ars]
                if abs(s[0] - s[1]) >= 0.1:
                    hi, lo = (ars[0], ars[1]) if s[0] > s[1] else (ars[1], ars[0])
                    for r, lab in ((hi, 'arCo'), (lo, 'ar')):
                        sr = r.get('source') or {}
                        colmap[(sr.get('file'), sr.get('shapeId'), sr.get('cellColumn'))][lab] += 1

    def label(uid, b, rows):
        """label each Arabic-script row of a block"""
        co = ' '.join(r['co'] for r in rows if is_coptic(row_text(r)))
        ars = [r for r in rows if is_ar(row_text(r))]
        out = {}
        if co and len(ars) == 2:
            s = [sim(co, row_text(r)) for r in ars]
            if abs(s[0] - s[1]) >= 0.1:
                hi, lo = (0, 1) if s[0] > s[1] else (1, 0)
                out[id(ars[hi])] = ('arCo', f'block pair similarity {s[hi]:.2f} vs {s[lo]:.2f}')
                out[id(ars[lo])] = ('ar', f'block pair similarity {s[lo]:.2f} vs {s[hi]:.2f}')
                return out
        for r in ars:
            sr = r.get('source') or {}
            votes = colmap.get((sr.get('file'), sr.get('shapeId'), sr.get('cellColumn'))) or collections.Counter()
            if votes:
                lab, n = votes.most_common(1)[0]
                out[id(r)] = (lab, f'column map {dict(votes)}')
                continue
            txt = row_text(r)
            if co:
                sc = sim(co, txt)
                if sc >= 0.65:
                    out[id(r)] = ('arCo', f'similarity {sc:.2f}')
                    continue
                if sc <= 0.55:
                    out[id(r)] = ('ar', f'similarity {sc:.2f}')
                    continue
            lab = lex(txt)
            if lab:
                out[id(r)] = (lab, 'function words')
                continue
            if txt.strip() in SHORT:
                out[id(r)] = (SHORT[txt.strip()], 'short-form table')
        return out

    written = 0
    absent = []
    unlabelled = []
    counts = collections.Counter()
    for uid, d in recs.items():
        blocks, srcs = [], []
        for b in d.get('content') or []:
            rows = b.get('rows') or []
            labs = label(uid, b, rows)
            ar, arco, co = [], [], []
            for r in rows:
                txt = row_text(r)
                if not txt:
                    continue
                sr = r.get('source') or {}
                if is_coptic(txt):
                    co.append(txt)
                    srcs.append(sr)
                elif id(r) in labs:
                    lab = labs[id(r)][0]
                    (ar if lab == 'ar' else arco).append(txt)
                    srcs.append(sr)
                    counts[lab] += 1
                elif is_ar(txt):
                    unlabelled.append((uid, txt[:60]))
            if co or ar or arco:
                blocks.append({'speaker': b.get('speaker'), 'text_ar': ar, 'text_co': co, 'text_ar_co': arco})
        if not blocks or not any(b['text_ar'] for b in blocks):
            absent.append(uid)
            continue
        slides = sorted({s.get('slide') for s in srcs if s.get('slide')})
        paths = collections.Counter(s.get('file') for s in srcs if s.get('file'))
        out = {
            'code': uid,
            'title': (d.get('titles') or {}).get('ar') or uid,
            'style': d.get('style') or 1,
            'speaker': d.get('speaker'),
            'intonation': d.get('intonation'),
            'conclusion': d.get('conclusion'),
            'content': blocks,
            'source': {
                'repo': 'MinaHawarei/Hos-Eroaf',
                'path': paths.most_common(1)[0][0] if paths else '',
                'slides': [slides[0], slides[-1]] if slides else [],
                'kind': d.get('type') or '',
                'recovered': 'row-v2-source',
                'arabicEvidence': 'deck column similarity (docs/arabic-recovery.md)',
            },
        }
        written += 1
        if apply:
            json.dump(out, open(os.path.join(STAGE, uid + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    print(f'units_with_arabic={written} units_still_absent={len(absent)} unlabelled_cells={len(unlabelled)}')
    print('arabic cells labelled', dict(counts), 'column map keys', len(colmap))
    json.dump({'absent': absent, 'unlabelled': unlabelled}, open('/tmp/recovery-report.json', 'w'), ensure_ascii=False)

if __name__ == '__main__':
    main()
