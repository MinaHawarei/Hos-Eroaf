#!/usr/bin/env python3
"""Replace the «بدء قداس الكلمة» rubric with the Agpeya hours it names.

The block that stood there was an instruction to the deacon (put on the tunic,
then the Agpeya hours start) and a list of hymn names. It is not text to be read,
so it goes, and the position points at the Agpeya hour set the day calls for:
الأحد ثالثة وسادسة, كل يوم آخر ثالثة وسادسة وتاسعة.
"""
import json, os, sys

P = os.path.join('resources', 'content', 'pieces')
PROLOGUE = os.path.join('resources', 'content', 'liturgy', 'prologue', 'index.json')
MARK = 'ثم تبدأ صلوات الأجبية'

def main(apply=False):
    index = json.load(open(os.path.join(P, 'index.json'), encoding='utf-8'))
    # every piece that carries the instruction
    doomed = []
    for name in sorted({v for v in index.values()}):
        data = json.load(open(os.path.join(P, name), encoding='utf-8'))
        text = json.dumps(data.get('content') or [], ensure_ascii=False)
        if MARK in text:
            doomed.append(name)
    print('pieces to remove:', len(doomed))
    for name in doomed:
        print('  ', name)

    prologue = json.load(open(PROLOGUE, encoding='utf-8'))
    touched = 0
    for entry in prologue['prologues']:
        keep = []
        for rel in entry['files']:
            name = index.get(rel) or index.get(rel[:-5]) or index.get(os.path.basename(rel)[:-5])
            if name in doomed:
                continue
            keep.append(rel)
        if keep != entry['files']:
            entry['files'] = keep
            entry['hours'] = 'auto'
            touched += 1
    print('prologue entries that pointed at it:', touched, 'of', len(prologue['prologues']))

    if apply:
        for name in doomed:
            os.remove(os.path.join(P, name))
        index = {k: v for k, v in index.items() if v not in doomed}
        json.dump(index, open(os.path.join(P, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        json.dump(prologue, open(PROLOGUE, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        print('applied')

if __name__ == '__main__':
    main(apply='--apply' in sys.argv)
