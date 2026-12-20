#!/usr/bin/env python3
"""Move Arabic prose that landed in text_ar_co back to text_ar.

A rubric printed on a slide without any Coptic on it has no partner to compare
with, so the column map sometimes filed it as arabized Coptic. The test here is
language, not position: a cell counts as Arabic prose when at least 30% of its
tokens are Arabic function words or definite-article words and it has five or
more tokens. Coptic arabizations do not use the Arabic article.
"""
import json, glob, os, re, sys

AR_FUNC = set('في من على ثم إلى عن أن الذي التي الذين هذا هذه ذلك تلك كل لا ما هو هي هم '
              'كان كانت يكون مع عند قبل بعد بين حتى يا و أو لكن إذا كما لأن لكي'.split())

def toks(t):
    t = re.sub(r'[\u064B-\u0652\u0670\u0640]', '', t)
    return [w.strip('.,:;!?()[]«»"\'ـ') for w in re.split(r'\s+', t) if w.strip()]

def is_prose(t):
    ts = toks(t)
    if len(ts) < 5:
        return False
    f = sum(1 for w in ts if w in AR_FUNC)
    art = sum(1 for w in ts if w.startswith('ال') and len(w) > 3)
    return (f + art) / len(ts) >= 0.30

def fix(paths):
    moved = 0
    for p in paths:
        d = json.load(open(p, encoding='utf-8'))
        changed = False
        for b in d.get('content') or []:
            keep = []
            for t in b.get('text_ar_co') or []:
                if is_prose(t):
                    b.setdefault('text_ar', []).append(t)
                    moved += 1
                    changed = True
                else:
                    keep.append(t)
            b['text_ar_co'] = keep
        if changed:
            json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return moved

if __name__ == '__main__':
    apply = '--apply' in sys.argv
    staged = [p for p in glob.glob('content-staging/liturgy/*.json')
              if (json.load(open(p, encoding='utf-8')).get('source') or {}).get('recovered')]
    shipped = [p for p in glob.glob('resources/content/liturgy/*.json')
               if (json.load(open(p, encoding='utf-8')).get('source') or {}).get('recovered')]
    if not apply:
        n = 0
        for p in shipped:
            d = json.load(open(p, encoding='utf-8'))
            for b in d['content']:
                n += sum(1 for t in b['text_ar_co'] if is_prose(t))
        print(f'cells to move={n} (dry run)')
        sys.exit(0)
    print('moved in staging', fix(staged))
    print('moved in shipped', fix(shipped))
