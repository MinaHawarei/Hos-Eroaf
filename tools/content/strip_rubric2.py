#!/usr/bin/env python3
"""أسطر الترتيب التي تشرح ما يُفعل: تُحذف، وإن كانت القطعة كلها ترتيبًا حُذفت القطعة."""
import json, os, re, sys

P = os.path.join('resources', 'content', 'pieces')
RUB = re.compile(r'يفتح الكاهن|يفتح الذياكون|يصل(ي|ى) الشعب|ترتيب خدمة|يضرب ميطرانية|يكشف رأسه|يسجد أمام|ثم يصل|لا تصلى|اذا كان العيد')

def main(apply=False):
    index = json.load(open(os.path.join(P, 'index.json'), encoding='utf-8'))
    files = sorted({v for v in index.values()})
    removed_pieces, removed_lines = [], 0
    for name in files:
        path = os.path.join(P, name)
        data = json.load(open(path, encoding='utf-8'))
        total = 0
        for block in data.get('content') or []:
            for field in ('text_ar', 'text_ar_co', 'text_co'):
                lines = block.get(field) or []
                keep = [l for l in lines if not (isinstance(l, str) and RUB.search(l))]
                removed_lines += len(lines) - len(keep)
                total += len(lines) - len(keep)
                block[field] = keep
        if not total:
            continue
        left = sum(len(b.get(f) or []) for b in data.get('content') or [] for f in ('text_ar', 'text_ar_co', 'text_co'))
        if left == 0:
            removed_pieces.append(name)
        elif apply:
            with open(path, 'w', encoding='utf-8') as fh:
                fh.write(json.dumps(data, ensure_ascii=False, indent=4))
    print('rubric lines removed:', removed_lines, '| pieces that were only rubric:', len(removed_pieces))
    for name in removed_pieces[:6]:
        print('  -', name[:60])
    if apply and removed_pieces:
        for name in removed_pieces:
            os.remove(os.path.join(P, name))
        index = {k: v for k, v in index.items() if v not in removed_pieces}
        json.dump(index, open(os.path.join(P, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

if __name__ == '__main__':
    main(apply='--apply' in sys.argv)
