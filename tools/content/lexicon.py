#!/usr/bin/env python3
"""Word pairs that tell an arabized Coptic line from an Arabic one.

Some words exist in both shapes and mean the same thing, and which shape a line
uses settles its column even when the script cannot: «هلليلويا» is Arabic,
«الليلويا» is the arabized Coptic (Mina, 20 Dec 2026). The same goes for the
Coptic vocables that only ever appear in a transliteration.

`lexical_vote` returns +1 for a line that reads as arabized Coptic, -1 for a
line that reads as Arabic, and 0 when the words say nothing.
"""
import re

# Arabized Coptic only: these words never appear in an Arabic translation.
ARABIZED = set('''
الليلويا إفنوتي افنوتي إبشويس ابشويس إبتشويس شيريه شيرى مارين إثؤواب اثؤواب
إيسوس ايسوس إخرستوس اخرستوس بخرستوس ذوكسا ذوكصاصي أنون انون خين إيفول ايفول
تيرو إمموس امموس أووه اووه نيم نان نيه بيه بي إنتيه انتيه إنتي إنج إن إم
إيرون ايرون ناى ناي كيريي كيرياليسون إفميه إستشيسي إنكيه إڤهوس باندوكراطور
أوميثمي أوميت ثيؤطوكوس ثيوتوكوس بارثينوس إبنيڤما إبنيفما بيإبنيڤما
'''.split())

# Arabic only: the same sense written as a translation.
ARABIC = set('''
هلليلويا المجد للآب والإبن والروح القدس الرب الله المسيح يسوع الآب الابن الروح
القدس القدوس السلام آمين ارحمنا إرحمني أبانا السماء والأرض الدهور
'''.split())

# كلمات عربية لا تظهر في نقل قبطي؛ اتنين منهم معناه إن السطر جملة عربية.
ARABIC_STRONG = set('''
المجد الآب الابن الرب الله المسيح يسوع السلام آمين أبانا السماء والأرض
'''.split())

# «الليلويا» و«هلليلويا» هما الزوج اللي مينا حدده؛ الباقي كلمات قبطية لا تظهر
# في ترجمة عربية، أو كلمات عربية لا تظهر في نقل قبطي.
PAIRS = {
    'هلليلويا': 'الليلويا',
    'هللويا': 'الليلويا',
}


def _tokens(line):
    return [w.strip('.,،؛:()«»"\'!؟') for w in str(line).split() if w.strip()]


def lexical_vote(line):
    text = str(line)
    tokens = _tokens(text)
    if not tokens:
        return 0
    arabized = sum(1 for w in tokens if w in ARABIZED)
    arabic = sum(1 for w in tokens if w in ARABIC)
    # جملة عربية فيها كلمة معرّبة تفضل عربية: علامتين عربيتين واضحتين بيكفّوا.
    arabic += sum(1 for w in tokens if w in ARABIC_STRONG)
    # The pair Mina named overrides everything else in the line.
    if re.search(r'الليلويا', text):
        arabized += 2
    if re.search(r'هلليلويا|هللويا', text):
        arabic += 2
    if arabized > arabic:
        return 1
    if arabic > arabized:
        return -1
    return 0
