"""Sort the lines of a psalmody part into the three columns the app renders.

The source decks put the Arabic translation and the Coptic-in-Arabic
transliteration in the same array in a large number of units, and in a few units
they are swapped outright. The app renders by column, so a line sitting in the
wrong array shows up in the wrong language column.

No character of text is changed here: each line keeps its exact string and only
its column can change. The column is decided by evidence, strongest first:

1. The line is written in Coptic letters        -> Coptic column.
2. It sounds like the Coptic line of its own part (a transliteration tracks the
   Coptic far more closely than a translation does)  -> Coptic-in-Arabic column.
3. It carries Arabic prose markers (tashkeel, ال words, Arabic function words)
   -> Arabic column.
4. No evidence either way -> the line keeps the column the source gave it.
"""
import re
from difflib import SequenceMatcher

COPTIC_TO_AR = {
    'ⲁ': 'ا', 'ⲃ': 'ب', 'ⲅ': 'ج', 'ⲇ': 'د', 'ⲉ': 'ا', 'ⲍ': 'ز', 'ⲏ': 'ي', 'ⲑ': 'ث',
    'ⲓ': 'ي', 'ⲕ': 'ك', 'ⲗ': 'ل', 'ⲙ': 'م', 'ⲛ': 'ن', 'ⲝ': 'كس', 'ⲟ': 'و', 'ⲡ': 'ب',
    'ⲣ': 'ر', 'ⲥ': 'س', 'ⲧ': 'ت', 'ⲩ': 'و', 'ⲫ': 'ف', 'ⲭ': 'خ', 'ⲯ': 'بس', 'ⲱ': 'و',
    'ϣ': 'ش', 'ϥ': 'ف', 'ϧ': 'خ', 'ϩ': 'ه', 'ϫ': 'ج', 'ϭ': 'ج', 'ϯ': 'تي',
}

AR_NORM = {'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و',
           'چ': 'ج', 'ڤ': 'ف', 'پ': 'ب', 'گ': 'ج', 'ژ': 'ز', 'ة': 'ه'}

VOWELS = set('اويىه')

TASHKEEL = set('\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652\u0670\u0653\u0654\u0655')

# Words that only appear in a Coptic transliteration, never in a translation.
ARABIZED_WORDS = set("""
إفنوتي إفنوتى افنوتي شيري نيم خين إيفول ايفول تيرو ثينو إمموس امموس أووه اثؤواب إثؤواب
مارين إبشيري ابشيري إبتشويس ابتشويس إنثوك انثوك چيه جيه پيه إنج إتاف إيتاف إيروس إيروف
إيهو إبشي نان نيه ميه تيه پي بى نى شويس إخرستوس بخرستوس اخرستوس إيسوس ايسوس پي إبسوتير
كيرياليسون إفميه إستشيسي إنكيه انكيه إڤهوس إف أووأوشت نيڤين إيتيه
""".split())

ARABIC_WORDS = set("""
من في على إلى الى الذي التي الذين ما لا كل هذا هذه هو هي كان كانت قد ثم لأن كما بين عن مع لم لن أو او و
الرب الله المجد المسيح يسوع ابن الآب الابن الروح القدس القدوس أبانا لأنك أنت نحن أنا له لها به بها
عليه عليها إليه فيه فيها ذلك تلك كذلك أيضا ايضا آمين قائلا قال وقال ولما فلما حين إذ إذا
""".split())


# The same word in its two forms decides a line on its own, because the two
# spellings never cross: «هلليلويا» is the Arabic word, «الليلويا» is the
# arabized Coptic one (it carries the Coptic article, not the Arabic «ال»).
# The lists live in tools/content/lexicon.py so the psalmody and the liturgy
# rules share one vocabulary. Both forms occur glued to punctuation
# («آمين.هلليلويا», «هلليلويا،هلليلويا»), so tokens are cut on non-Arabic letters.
try:
    from lexicon import (ARABIC_HALLELUYA, ARABIZED_HALLELUYA,
                         ARABIC_NAMES, ARABIZED_NAMES, NOT_ARABIC_AL)
except ImportError:  # imported from the psalmody side, where tools/content is not on the path
    import os as _os
    import sys as _sys
    _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'content'))
    from lexicon import (ARABIC_HALLELUYA, ARABIZED_HALLELUYA,
                         ARABIC_NAMES, ARABIZED_NAMES, NOT_ARABIC_AL)

ARABIC_NAME_FORMS = ARABIC_NAMES
ARABIZED_NAME_FORMS = ARABIZED_NAMES


def _tokens(line):
    """Arabic-letter tokens, with tashkeel and alef variants flattened."""
    out = []
    for raw in re.findall(r'[\u0600-\u06FF]+', re.sub(r'[،؛؟٪\u060c]', ' ', line or '')):
        t = ''.join(c for c in raw if c not in TASHKEEL and c != '\u0640')
        t = t.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ٱ', 'ا')
        if t:
            out.append(t)
    return out


def _norm_form(word):
    return (word or '').replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ٱ', 'ا')


def _coptic_chars(t):
    return sum(1 for c in t if '\u2c80' <= c <= '\u2cff' or '\u03e2' <= c <= '\u03ef')


def _arabic_chars(t):
    return sum(1 for c in t if '\u0600' <= c <= '\u06ff' and c not in '،؛؟٪')


def script_of(text):
    t = (text or '').strip()
    if not t:
        return 'empty'
    co, ar = _coptic_chars(t), _arabic_chars(t)
    if co and not ar:
        return 'coptic'
    if co and ar:
        return 'coptic' if co >= ar else 'arabic-script'
    if ar:
        return 'arabic-script'
    return 'other'


def _coptic_phon(text):
    return ''.join(COPTIC_TO_AR.get(ch, '') for ch in text)


def _arabic_phon(text):
    out = []
    for ch in text:
        c = AR_NORM.get(ch, ch)
        if '\u0600' <= c <= '\u06ff' and c not in '،؛؟':
            out.append(c)
    return ''.join(out)


def _skeleton(s):
    return ''.join(c for c in s if c not in VOWELS)


def phonetic_similarity(coptic_line, arabic_line):
    a = _skeleton(_coptic_phon(coptic_line))
    b = _skeleton(_arabic_phon(arabic_line))
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a, b, autojunk=False).ratio()


def _word_hits(coptic_line, arabic_line):
    cw = [w for w in (_skeleton(_coptic_phon(w)) for w in coptic_line.split()) if len(w) >= 2]
    aw = [w for w in (_skeleton(_arabic_phon(w)) for w in arabic_line.split()) if len(w) >= 2]
    if not cw or not aw:
        return 0.0
    hits = 0
    for w in aw:
        best = max((SequenceMatcher(None, w, c, autojunk=False).ratio() for c in cw), default=0.0)
        if best >= 0.75:
            hits += 1
    return hits / len(aw)


def transliteration_score(coptic_lines, line):
    """How much the Arabic-script line reads as the Coptic of its own part."""
    best_sim = 0.0
    best_words = 0.0
    for coptic in coptic_lines:
        best_sim = max(best_sim, phonetic_similarity(coptic, line))
        best_words = max(best_words, _word_hits(coptic, line))
    if best_sim >= 0.55 and (best_words >= 0.2 or best_sim >= 0.72):
        return 2  # strong
    if best_sim >= 0.45 or best_words >= 0.3:
        return 1  # weak
    return 0


def arabic_evidence(line):
    """How much the line reads as Arabic prose rather than a transliteration."""
    t = line.strip()
    words = [w.strip('.,،؛:()«»"\'') for w in t.split()]
    words = [w for w in words if w]
    if not words:
        return 0
    score = 0
    if any(c in TASHKEEL for c in t):
        score += 1
    toks = [_norm_form(x) for x in _tokens(t)]
    if any(x in {_norm_form(w) for w in ARABIC_HALLELUYA} for x in toks):
        score += 2
    if any(x in {_norm_form(w) for w in ARABIC_NAME_FORMS} for x in toks):
        score += 1
    if any(x.startswith('ال') and len(x) > 4 and x not in ARABIZED_HALLELUYA for x in toks):
        score += 1
    score += min(2, sum(1 for w in words if w in ARABIC_WORDS))
    return score


def arabized_evidence(line):
    words = [w.strip('.,،؛:()') for w in line.split()]
    words = [w for w in words if w]
    score = sum(1 for w in words if w in ARABIZED_WORDS)
    toks = [_norm_form(x) for x in _tokens(line)]
    if any(x in {_norm_form(w) for w in ARABIZED_HALLELUYA} for x in toks):
        score += 2
    if any(x in {_norm_form(w) for w in ARABIZED_NAME_FORMS} for x in toks):
        score += 1
    if any(c in 'چڤپگ' for c in line):
        score += 2
    return score


def choose_column(coptic_lines, line, source_column):
    kind = script_of(line)
    if kind == 'coptic':
        return 'text_co'
    if kind != 'arabic-script':
        return {'ar': 'text_ar', 'ar_co': 'text_ar_co', 'co': 'text_co'}[source_column]

    source = {'ar': 'text_ar', 'ar_co': 'text_ar_co', 'co': 'text_co'}[source_column]

    if coptic_lines and transliteration_score(coptic_lines, line) == 2:
        return 'text_ar_co'
    if arabic_evidence(line) >= 2:
        return 'text_ar'
    if arabized_evidence(line) >= 2:
        return 'text_ar_co'
    if source_column == 'co':
        # A line with no Coptic letter at all cannot belong to the Coptic column.
        return 'text_ar_co' if transliteration_score(coptic_lines, line) == 2 else 'text_ar'
    # Only strong evidence moves a line; otherwise the source column stands.
    return source


def align_arabized(arabized_lines, coptic_lines):
    """Line the transliterations up with the Coptic lines they transliterate."""
    if not coptic_lines or not arabized_lines:
        return arabized_lines
    if len(coptic_lines) == 1 and len(arabized_lines) > 1:
        # One Coptic line: its transliteration is the one that sounds closest to it.
        scored = sorted(
            enumerate(arabized_lines),
            key=lambda pair: (-phonetic_similarity(coptic_lines[0], pair[1]), pair[0]),
        )
        return [line for _, line in scored]
    if len(coptic_lines) == len(arabized_lines) and len(coptic_lines) > 1:
        remaining = list(arabized_lines)
        ordered = []
        for coptic in coptic_lines:
            best = max(remaining, key=lambda line: phonetic_similarity(coptic, line))
            ordered.append(best)
            remaining.remove(best)
        return ordered + remaining
    return arabized_lines


def sort_part(part):
    """Return the part with every line in the column its own script justifies."""
    ar = [str(x) for x in (part.get('text_ar') or [])]
    co = [str(x) for x in (part.get('text_co') or [])]
    ac = [str(x) for x in (part.get('text_ar_co') or [])]

    lines = []
    for i in range(max(len(ar), len(ac), len(co))):
        for column, arr in (('ar', ar), ('ar_co', ac), ('co', co)):
            if i < len(arr):
                lines.append((column, arr[i]))

    coptic_lines = [t for _, t in lines if script_of(t) == 'coptic']

    out = {'text_ar': [], 'text_ar_co': [], 'text_co': []}
    for column, text in lines:
        if not text.strip():
            continue
        out[choose_column(coptic_lines, text, column)].append(text)
    out['text_ar_co'] = align_arabized(out['text_ar_co'], out['text_co'])
    return out
