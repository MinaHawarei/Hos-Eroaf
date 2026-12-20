#!/usr/bin/env python3
"""Column rules for the liturgy, Agpeya and incense content.

The psalmody classifier (tools/psalmody/script_classifier.py) was tuned on the
psalmody decks. The liturgy units need a stricter table, because in the liturgy
decks the Arabic translation and the Coptic-in-Arabic transliteration are often
the only two things on a slide (no Coptic at all), and an Arabic translation
must never be moved into the transliteration column on weak evidence, nor a
transliteration into the Arabic column.

Decision table, applied to every line of a part:

  written in Coptic letters                          -> Coptic column
  sounds like the Coptic of the same part            -> Coptic-in-Arabic column
  carries transliteration words (إفنوتي، شيريه…)     -> Coptic-in-Arabic column
  reads as Arabic prose                              -> Arabic column
  a line in the Coptic column with no Coptic letter  -> Arabic column
  no evidence                                        -> the column the source gave

No character of text is changed; only the column a line sits in.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'psalmody'))

from script_classifier import (  # noqa: E402
    TASHKEEL,
    align_arabized,
    arabic_evidence,
    arabized_evidence,
    script_of,
    transliteration_score,
)

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lexicon import lexical_vote  # noqa: E402

COLUMNS = ('text_ar', 'text_ar_co', 'text_co')
KEYS = {'ar': 'text_ar', 'ar_co': 'text_ar_co', 'co': 'text_co'}

# Words that read as Arabic prose and never appear as a standalone token in a
# Coptic transliteration. Short ambiguous tokens (او، ان، في، ما، هي، آمين) are
# left out on purpose: they are ordinary fragments of a transliteration.
PROSE_WORDS = set('''
الذي التي الذين هذا هذه ذلك تلك هؤلاء نحن أنت انت أنا أيها ايها كما لأن لان
وقال قال قائلا قائلين وقالوا إذ اذ إذا اذا حين لكن حتى عند بعد قبل
الرب الله المسيح يسوع الآب الابن الروح القدس المجد السلام
'''.split())


def arabic_prose(line):
    """Evidence that the line is Arabic prose rather than a transliteration."""
    text = str(line)
    tokens = [w.strip('.,،؛:()«»"\'') for w in text.split()]
    score = sum(1 for w in tokens if w in PROSE_WORDS)
    if any(w.startswith('ال') and len(w) > 4 for w in tokens):
        score += 1
    if any(c in TASHKEEL for c in text):
        score += 1
    return score


def choose_column(coptic_lines, line, source_column):
    kind = script_of(line)
    if kind == 'coptic':
        return 'text_co'
    if kind != 'arabic-script':
        return KEYS[source_column]

    source = KEYS[source_column]
    # كلمات بعينها بتحكم العمود: «الليلويا» معرّب، «هلليلويا» عربي.
    vote = lexical_vote(line)
    if vote > 0 and source != 'text_co':
        return 'text_ar_co'
    if vote < 0 and source != 'text_co':
        return 'text_ar'
    if len(str(line).strip()) <= 2:
        # A lone letter is a deck marker, not a line of text: leave it where the
        # source put it.
        return source
    prose = arabic_prose(line)

    if coptic_lines and transliteration_score(coptic_lines, line) == 2 and prose < 3:
        return 'text_ar_co'
    if arabized_evidence(line) >= 2 and prose < 3:
        return 'text_ar_co'

    if source_column == 'ar_co':
        # A line already in the transliteration column keeps its place unless it
        # reads as Arabic prose.
        if prose >= 3 or arabic_evidence(line) >= 4:
            return 'text_ar'
        return 'text_ar_co'

    if source_column == 'co':
        # A line with no Coptic letter cannot belong to the Coptic column.
        return 'text_ar'

    if prose >= 3 or arabic_evidence(line) >= 2:
        return 'text_ar'
    return source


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
        if not str(text).strip():
            continue
        out[choose_column(coptic_lines, text, column)].append(text)
    out['text_ar_co'] = align_arabized(out['text_ar_co'], out['text_co'])
    return out
