#!/usr/bin/env python3
"""Build the service content (Agpeya hours, incense services, liturgy prologue)
from the project's own content-staging corpus.

Every line is copied verbatim from the staging unit that was converted from the
source deck; each file records the deck path and the slide range it came from.
Nothing is generated, paraphrased or reordered beyond deck order. Lines are only
moved into the column their own script justifies (see script_classifier.py), and
deck menu slides (a slide that only carries the deck's navigation labels) are
dropped because they are not part of the service text.

Usage:
    python3 tools/content/build_services.py --report
    python3 tools/content/build_services.py --write
"""
import argparse
import glob
import json
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools/content'))
from column_rules import sort_part  # noqa: E402

OUT = os.path.join(ROOT, 'resources/content')

# الخدمات السنوية مقسومة على أشهر قبطية، كما في مكتبة المصدر (توت–هاتور،
# طوبة–أمشير، أبيب–النسيء). الأشهر الأخرى تُعرض بأقرب خدمة مع بيان ذلك.
MONTHS_BY_ID = {
    'vespers-annual-a': [1, 2, 3], 'matins-annual-a': [1, 2, 3],
    'vespers-annual-b': [5, 6], 'matins-annual-b': [5, 6],
    'vespers-annual-c': [11, 12, 13], 'matins-annual-c': [11, 12, 13],
    'annual-a': [1, 2, 3], 'annual-b': [5, 6], 'annual-c': [11, 12, 13],
}

# ---------------------------------------------------------------- deck tables

# (deck, id, label, order, group)
AGPEYA_DECKS = [
    ('صلوات الأجبية/00 باكر.pptx', 'prime', 'باكر', 1, 'hour'),
    ('صلوات الأجبية/01 الساعة الثالثة.pptx', 'terce', 'الساعة الثالثة', 2, 'hour'),
    ('صلوات الأجبية/02 الساعة السادسة.pptx', 'sext', 'الساعة السادسة', 3, 'hour'),
    ('صلوات الأجبية/03 الساعة التاسعة.pptx', 'none', 'الساعة التاسعة', 4, 'hour'),
    ('صلوات الأجبية/04 الغروب.pptx', 'vespers', 'الغروب', 5, 'hour'),
    ('صلوات الأجبية/05 النوم.pptx', 'compline', 'النوم', 6, 'hour'),
    ('صلوات الأجبية/07 نصف الليل.pptx', 'midnight', 'نصف الليل', 7, 'hour'),
    ('صلوات الأجبية/06 غروب ونوم.pptx', 'vespers-compline', 'الغروب والنوم معًا', 8, 'hour'),
    ('صلوات متكررة/صلوات الأجبية للقداس/ثالثة و سادسة.pptx', 'liturgy-3-6',
     'الثالثة والسادسة (قبل القداس)', 9, 'liturgy'),
    ('صلوات متكررة/صلوات الأجبية للقداس/ثالثة و سادسةو تاسعة.pptx', 'liturgy-3-6-9',
     'الثالثة والسادسة والتاسعة (قبل القداس)', 10, 'liturgy'),
    ('صلوات متكررة/صلوات الأجبية للقداس/ثالثة للنوم.pptx', 'liturgy-3-compline',
     'الثالثة والنوم (قبل القداس)', 11, 'liturgy'),
]

# (deck, id, kind, label, season, [[month, day], ...])
INCENSE_DECKS = [
    ('00 القداس السنوى/توت،بابه،هاتور/01 رفع بخور عشية سنوى توت بابه هاتور.pptx',
     'vespers-annual-a', 'vespers', 'رفع بخور عشية — السنوي (توت – هاتور)', 'annual', []),
    ('00 القداس السنوى/توت،بابه،هاتور/02 رفع بخور باكر سنوى توت بابه هاتور.pptx',
     'matins-annual-a', 'matins', 'رفع بخور باكر — السنوي (توت – هاتور)', 'annual', []),
    ('00 القداس السنوى/شهرى طوبه و أمشير/01 رفع بخور عشية سنوى طوبه أمشير.pptx',
     'vespers-annual-b', 'vespers', 'رفع بخور عشية — السنوي (طوبة – أمشير)', 'annual', []),
    ('00 القداس السنوى/شهرى طوبه و أمشير/02 رفع بخور باكر سنوى طوبه أمشير.pptx',
     'matins-annual-b', 'matins', 'رفع بخور باكر — السنوي (طوبة – أمشير)', 'annual', []),
    ('00 القداس السنوى/أبيب مسرى و نسئ/01 رفع بخور عشية سنوى أبيب مسرى نسى.pptx',
     'vespers-annual-c', 'vespers', 'رفع بخور عشية — السنوي (أبيب – النسيء)', 'annual', []),
    ('00 القداس السنوى/أبيب مسرى و نسئ/02 رفع بخور باكر سنوى أبيب مسرى نسى.pptx',
     'matins-annual-c', 'matins', 'رفع بخور باكر — السنوي (أبيب – النسيء)', 'annual', []),
    ('01 عيد النيروز إلى 16 توت/01- عشية عيد النيروز.pptx',
     'vespers-nayrouz', 'vespers', 'رفع بخور عشية — عيد النيروز', 'annual', [[1, 1]]),
    ('01 عيد النيروز إلى 16 توت/02- باكر عيد النيروز.pptx',
     'matins-nayrouz', 'matins', 'رفع بخور باكر — عيد النيروز', 'annual', [[1, 1]]),
    ('02 عيد الصليب/01 عشية عيد الصليب.pptx',
     'vespers-cross', 'vespers', 'رفع بخور عشية — عيد الصليب', 'annual', [[1, 17], [9, 10]]),
    ('02 عيد الصليب/02 باكر عيد الصليب.pptx',
     'matins-cross', 'matins', 'رفع بخور باكر — عيد الصليب', 'annual', [[1, 17], [9, 10]]),
    ('03  شهر كيهك/01 عشية شهر كيهك.pptx',
     'vespers-kiahk', 'vespers', 'رفع بخور عشية — شهر كيهك', 'kiahk', []),
    ('03  شهر كيهك/02 باكر شهر كيهك.pptx',
     'matins-kiahk', 'matins', 'رفع بخور باكر — شهر كيهك', 'kiahk', []),
    ('04 برمون عيد الميلاد/01 رفع بخور عشية برمون عيد الميلاد.pptx',
     'vespers-nativity-eve', 'vespers', 'رفع بخور عشية — برمون عيد الميلاد', 'nativity_eve', [[4, 28]]),
    ('04 برمون عيد الميلاد/02 رفع بخور باكر برمون عيد الميلاد.pptx',
     'matins-nativity-eve', 'matins', 'رفع بخور باكر — برمون عيد الميلاد', 'nativity_eve', [[4, 28]]),
    ('05 عيد الميلاد/02 عشية عيد الميلاد.pptx',
     'vespers-nativity', 'vespers', 'رفع بخور عشية — عيد الميلاد', 'nativity', [[4, 29]]),
    ('05 عيد الميلاد/04 باكر عيد الميلاد.pptx',
     'matins-nativity', 'matins', 'رفع بخور باكر — عيد الميلاد', 'nativity', [[4, 29]]),
    ('06 من عيد الميلاد لعيد الختان/01 عشية من عيد الميلاد لعيد الختان.pptx',
     'vespers-christmas-octave', 'vespers', 'رفع بخور عشية — من عيد الميلاد إلى الختان', 'nativity',
     [[4, 30], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5]]),
    ('06 من عيد الميلاد لعيد الختان/02 باكر من عيد الميلاد لعيد الختان.pptx',
     'matins-christmas-octave', 'matins', 'رفع بخور باكر — من عيد الميلاد إلى الختان', 'nativity',
     [[4, 30], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5]]),
    ('07 عيد الختان 6 طوبه/01 عشية عيد الختان.pptx',
     'vespers-circumcision', 'vespers', 'رفع بخور عشية — عيد الختان', 'annual', [[5, 6]]),
    ('07 عيد الختان 6 طوبه/02 باكر عيد الختان.pptx',
     'matins-circumcision', 'matins', 'رفع بخور باكر — عيد الختان', 'annual', [[5, 6]]),
    ('08 برمون عيد الغطاس/01 عشية برمون عيد الغطاس.pptx',
     'vespers-epiphany-eve', 'vespers', 'رفع بخور عشية — برمون عيد الغطاس', 'epiphany_eve', [[5, 10]]),
    ('08 برمون عيد الغطاس/02 رفع بخور باكر برمون عيد الغطاس.pptx',
     'matins-epiphany-eve', 'matins', 'رفع بخور باكر — برمون عيد الغطاس', 'epiphany_eve', [[5, 10]]),
    ('09 عيد الغطاس/02 عشية عيد الغطاس.pptx',
     'vespers-epiphany', 'vespers', 'رفع بخور عشية — عيد الغطاس', 'epiphany', [[5, 11]]),
    ('09 عيد الغطاس/05 باكر عيد الغطاس المجيد.pptx',
     'matins-epiphany', 'matins', 'رفع بخور باكر — عيد الغطاس', 'epiphany', [[5, 11]]),
    ('10 عيد عرس قانا الجليل 13 طوبه/01 عشية عيد عرس قانا الجليل.pptx',
     'vespers-cana', 'vespers', 'رفع بخور عشية — عرس قانا الجليل', 'annual', [[5, 13]]),
    ('10 عيد عرس قانا الجليل 13 طوبه/02 باكر عيد عرس قانا الجليل.pptx',
     'matins-cana', 'matins', 'رفع بخور باكر — عرس قانا الجليل', 'annual', [[5, 13]]),
    ('11 الصوم الكبير و صوم نينوى/01 صوم نينوى/01 رفع بخور عشية يوم الاثنين من صوم نينوى.pptx',
     'vespers-jonah', 'vespers', 'رفع بخور عشية — صوم نينوى', 'jonah_fast', []),
    ('11 الصوم الكبير و صوم نينوى/01 صوم نينوى/02 رفع بخور باكر صوم نينوى.pptx',
     'matins-jonah', 'matins', 'رفع بخور باكر — صوم نينوى', 'jonah_fast', []),
    ('11 الصوم الكبير و صوم نينوى/03 أحد الرفاع/01 رفع بخور عشية احد الرفاع.pptx',
     'vespers-prep-week', 'vespers', 'رفع بخور عشية — أحد الرفاع', 'prep_week', []),
    ('11 الصوم الكبير و صوم نينوى/03 أحد الرفاع/02 رفع بخور باكر احد الرفاع.pptx',
     'matins-prep-week', 'matins', 'رفع بخور باكر — أحد الرفاع', 'prep_week', []),
    ('11 الصوم الكبير و صوم نينوى/04  الأحاد و السبوت و جمعة ختام الصوم/01 صلاة عشية و مساء أحاد الصوم .pptx',
     'vespers-lent-weekend', 'vespers', 'عشية ومساء — آحاد الصوم الكبير', 'great_lent', []),
    ('11 الصوم الكبير و صوم نينوى/04  الأحاد و السبوت و جمعة ختام الصوم/02 رفع بخور باكر الاحاد و جمعة ختام الصوم.pptx',
     'matins-lent-weekend', 'matins', 'رفع بخور باكر — آحاد وسبوت الصوم الكبير وجمعة ختامه', 'great_lent', []),
    ('11 الصوم الكبير و صوم نينوى/05 أيام الصوم الكبير/01 رفع بخور باكر أيام الصوم الكبير.pptx',
     'matins-lent-weekday', 'matins', 'رفع بخور باكر — أيام الصوم الكبير', 'great_lent', []),
    ('11 الصوم الكبير و صوم نينوى/06 سبت لعازر/02 رفع بخور باكر سبت لعازر .pptx',
     'matins-lazarus', 'matins', 'رفع بخور باكر — سبت لعازر', 'lazarus_saturday', []),
    ('12 عيد دخول المسيح الهيكل 8 أمشير/01 عشية عيد دخول المسيح الهيكل.pptx',
     'vespers-presentation', 'vespers', 'رفع بخور عشية — دخول المسيح الهيكل', 'annual', [[6, 8]]),
    ('12 عيد دخول المسيح الهيكل 8 أمشير/02 باكر عيد دخول المسيح الهيكل.pptx',
     'matins-presentation', 'matins', 'رفع بخور باكر — دخول المسيح الهيكل', 'annual', [[6, 8]]),
    ('13 عيد البشارة 29 برمهات/01 عشية عيد البشارة.pptx',
     'vespers-annunciation', 'vespers', 'رفع بخور عشية — عيد البشارة', 'annual', [[7, 29]]),
    ('13 عيد البشارة 29 برمهات/02 باكر عيد البشارة.pptx',
     'matins-annunciation', 'matins', 'رفع بخور باكر — عيد البشارة', 'annual', [[7, 29]]),
    ('14 البصخة/02 احد الشعانين/02 عشية احد الشعانين.pptx',
     'vespers-palm-sunday', 'vespers', 'رفع بخور عشية — أحد الشعانين', 'holy_week', []),
    ('14 البصخة/02 احد الشعانين/04 باكر احد الشعانين.pptx',
     'matins-palm-sunday', 'matins', 'رفع بخور باكر — أحد الشعانين', 'holy_week', []),
    ('14 البصخة/03 خميس العهد/01 باكر خميس العهد .pptx',
     'matins-covenant-thursday', 'matins', 'رفع بخور باكر — خميس العهد', 'holy_week', []),
    ('14 البصخة/04 الجمعة العظيمة/01 باكر من الجمعة العظيمة.pptx',
     'matins-good-friday', 'matins', 'رفع بخور باكر — الجمعة العظيمة', 'holy_week', []),
    ('15 عيد القيامة/02 باكر عيد القيامة.pptx',
     'matins-resurrection', 'matins', 'رفع بخور باكر — عيد القيامة', 'resurrection', []),
    ('16 الخماسين حتى عيد الصعود/01 رفع بخور عشية .pptx',
     'vespers-pentecost', 'vespers', 'رفع بخور عشية — الخماسين حتى عيد الصعود', 'pentecost', []),
    ('16 الخماسين حتى عيد الصعود/02 رفع بخور باكر .pptx',
     'matins-pentecost', 'matins', 'رفع بخور باكر — الخماسين حتى عيد الصعود', 'pentecost', []),
    ('17 عيد الصعود إلى العنصرة/01 عشية عيد الصعود.pptx',
     'vespers-ascension', 'vespers', 'رفع بخور عشية — عيد الصعود', 'pentecost', []),
    ('17 عيد الصعود إلى العنصرة/02 باكر عيد الصعود.pptx',
     'matins-ascension', 'matins', 'رفع بخور باكر — عيد الصعود', 'pentecost', []),
    ('18 عيد العنصرة و صلاة السجدة/01 عشية عيد العنصرة.pptx',
     'vespers-feast-pentecost', 'vespers', 'رفع بخور عشية — عيد العنصرة', 'pentecost', []),
    ('18 عيد العنصرة و صلاة السجدة/02 باكر عيد العنصرة.pptx',
     'matins-feast-pentecost', 'matins', 'رفع بخور باكر — عيد العنصرة', 'pentecost', []),
    ('19 عيد دخول المسيح أرض مصر 24 بشنس/01 عشية عيد دخول المسيح أرض مصر.pptx',
     'vespers-egypt-entry', 'vespers', 'رفع بخور عشية — دخول المسيح أرض مصر', 'annual', [[9, 24]]),
    ('19 عيد دخول المسيح أرض مصر 24 بشنس/02 باكر عيد دخول المسيح أرض مصر.pptx',
     'matins-egypt-entry', 'matins', 'رفع بخور باكر — دخول المسيح أرض مصر', 'annual', [[9, 24]]),
    ('20 صوم الرسل/01 رفع بخور عشية .pptx',
     'vespers-apostles', 'vespers', 'رفع بخور عشية — صوم الرسل', 'apostles_fast', []),
    ('20 صوم الرسل/02 رفع بخور باكر .pptx',
     'matins-apostles', 'matins', 'رفع بخور باكر — صوم الرسل', 'apostles_fast', []),
    ('21 عيد الرسل/01 عشية عيد الرسل.pptx',
     'vespers-apostles-feast', 'vespers', 'رفع بخور عشية — عيد الرسل', 'apostles_fast', [[11, 5]]),
    ('21 عيد الرسل/02 باكر عيد الرسل.pptx',
     'matins-apostles-feast', 'matins', 'رفع بخور باكر — عيد الرسل', 'apostles_fast', [[11, 5]]),
    ('22 عيد التجلى/01 رفع بخور عشية عيد التجلى.pptx',
     'vespers-transfiguration', 'vespers', 'رفع بخور عشية — عيد التجلي', 'transfiguration', [[12, 13]]),
    ('22 عيد التجلى/02 رفع بخور باكر عيد التجلى.pptx',
     'matins-transfiguration', 'matins', 'رفع بخور باكر — عيد التجلي', 'transfiguration', [[12, 13]]),
    ('23 تذكار البشارة و الميلاد و القيامة 29 من كل شهر قبطي عدا طوبة و أمشير/01 عشية 29 من كل شهر قبطي.pptx',
     'vespers-29th', 'vespers', 'رفع بخور عشية — تذكار 29 من كل شهر', 'annual',
     [[m, 29] for m in (1, 2, 3, 4, 7, 8, 9, 10, 11, 12, 13)]),
    ('23 تذكار البشارة و الميلاد و القيامة 29 من كل شهر قبطي عدا طوبة و أمشير/02 باكر 29 من كل شهر قبطي.pptx',
     'matins-29th', 'matins', 'رفع بخور باكر — تذكار 29 من كل شهر', 'annual',
     [[m, 29] for m in (1, 2, 3, 4, 7, 8, 9, 10, 11, 12, 13)]),
    ('24 عشية و تمجيد السيدة العذراء/01 العشية و تمجيد السيدة العذراء مريم.pptx',
     'vespers-virgin', 'vespers', 'عشية وتمجيد السيدة العذراء', 'annual', [[10, 21]]),
]

# The liturgy prologue: the deck's own slides before «مجدا و اكراما».
# (deck, id, label, season, [[month, day], ...])
PROLOGUE_DECKS = [
    ('00 القداس السنوى/توت،بابه،هاتور/03 القداس السنوى (توت بابه هاتور).pptx',
     'annual-a', 'السنوي (توت – هاتور)', 'annual', []),
    ('00 القداس السنوى/شهرى طوبه و أمشير/03 القداس السنوى (طوبه و أمشير).pptx',
     'annual-b', 'السنوي (طوبة – أمشير)', 'annual', []),
    ('00 القداس السنوى/أبيب مسرى و نسئ/القداس السنوى (أبيب مسرى و نسئ) .pptx',
     'annual-c', 'السنوي (أبيب – النسيء)', 'annual', []),
    ('01 عيد النيروز إلى 16 توت/03- قداس عيد النيروز.pptx', 'nayrouz', 'عيد النيروز', 'annual', [[1, 1]]),
    ('02 عيد الصليب/03 قداس عيد الصليب.pptx', 'cross', 'عيد الصليب', 'annual', [[1, 17], [9, 10]]),
    ('03  شهر كيهك/03 القداس شهر كيهك.pptx', 'kiahk', 'شهر كيهك', 'kiahk', []),
    ('04 برمون عيد الميلاد/03 قداس برمون عيد الميلاد.pptx',
     'nativity-eve', 'برمون عيد الميلاد', 'nativity_eve', [[4, 28]]),
    ('05 عيد الميلاد/05 قداس عيد الميلاد المجيد.pptx', 'nativity', 'عيد الميلاد', 'nativity', [[4, 29]]),
    ('06 من عيد الميلاد لعيد الختان/03 قداس من عيد الميلاد لعيد الختان.pptx',
     'christmas-octave', 'من عيد الميلاد إلى الختان', 'nativity',
     [[4, 30], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5]]),
    ('07 عيد الختان 6 طوبه/03 قداس عيد الختان.pptx', 'circumcision', 'عيد الختان', 'annual', [[5, 6]]),
    ('08 برمون عيد الغطاس/03 قداس برمون عيد الغطاس.pptx',
     'epiphany-eve', 'برمون عيد الغطاس', 'epiphany_eve', [[5, 10]]),
    ('10 عيد عرس قانا الجليل 13 طوبه/03 قداس عيد عرس قانا الجليل.pptx',
     'cana', 'عرس قانا الجليل', 'annual', [[5, 13]]),
    ('11 الصوم الكبير و صوم نينوى/01 صوم نينوى/03 قداس صوم نينوى.pptx',
     'jonah', 'صوم نينوى', 'jonah_fast', []),
    ('11 الصوم الكبير و صوم نينوى/03 أحد الرفاع/03 قداس أحد الرفاع.pptx',
     'prep-week', 'أحد الرفاع', 'prep_week', []),
    ('11 الصوم الكبير و صوم نينوى/04  الأحاد و السبوت و جمعة ختام الصوم/03 قداس الأحاد و جمعة ختام الصوم.pptx',
     'lent-weekend', 'آحاد وسبوت الصوم الكبير', 'great_lent', []),
    ('11 الصوم الكبير و صوم نينوى/06 سبت لعازر/03 قداس سبت لعازر .pptx',
     'lazarus', 'سبت لعازر', 'lazarus_saturday', []),
    ('12 عيد دخول المسيح الهيكل 8 أمشير/03 قداس عيد دخول المسيح الهيكل.pptx',
     'presentation', 'دخول المسيح الهيكل', 'annual', [[6, 8]]),
    ('13 عيد البشارة 29 برمهات/03 قداس عيد البشارة.pptx',
     'annunciation', 'عيد البشارة', 'annual', [[7, 29]]),
    ('14 البصخة/03 خميس العهد/04 قداس خميس العهد.pptx',
     'covenant-thursday', 'خميس العهد', 'holy_week', []),
    ('15 عيد القيامة/03 القداس عيد القيامة المجيد.pptx',
     'resurrection', 'عيد القيامة', 'resurrection', []),
    ('16 الخماسين حتى عيد الصعود/03  قداس الخماسين المقدسة حتى عيد الصعود.pptx',
     'pentecost', 'الخماسين حتى عيد الصعود', 'pentecost', []),
    ('17 عيد الصعود إلى العنصرة/03 قداس عيد الصعود.pptx', 'ascension', 'عيد الصعود', 'pentecost', []),
    ('18 عيد العنصرة و صلاة السجدة/03 قداس عيد العنصرة.pptx',
     'feast-pentecost', 'عيد العنصرة', 'pentecost', []),
    ('19 عيد دخول المسيح أرض مصر 24 بشنس/03 قداس دخول المسيح أرض مصر.pptx',
     'egypt-entry', 'دخول المسيح أرض مصر', 'annual', [[9, 24]]),
    ('20 صوم الرسل/03 قداس صوم الرسل.pptx', 'apostles', 'صوم الرسل', 'apostles_fast', []),
    ('22 عيد التجلى/03 قداس عيد التجلي.pptx',
     'transfiguration', 'عيد التجلي', 'transfiguration', [[12, 13]]),
    ('23 تذكار البشارة و الميلاد و القيامة 29 من كل شهر قبطي عدا طوبة و أمشير/03 قداس 29 من كل شهر قبطي.pptx',
     '29th', 'تذكار 29 من كل شهر', 'annual',
     [[m, 29] for m in (1, 2, 3, 4, 7, 8, 9, 10, 11, 12, 13)]),
]

# A unit whose title is only the opening words of its own text is a continuation
# of the slide before it, not a new part.
SECTION_HINTS = (
    'صلاة', 'مزمور', 'مقدمة', 'إنجيل', 'انجيل', 'أوشية', 'اوشية', 'أواشي', 'الثلاث',
    'قطع', 'تحليل', 'قانون', 'السلام', 'لحن', 'رُبع', 'ربع', 'القدس', 'قدوس',
    'هلليلويا', 'بارالكس', 'بدء', 'ختام', 'ثم', 'يقول', 'يرد', 'يرفع', 'يُقال',
    'الأمانة', 'التقديسات', 'أرباع', 'اربعاع', 'الهيتينيات', 'مجدا', 'الرشومات',
    'رشومات', 'اسبسمس', 'إسباتير', 'اسباتير', 'المرد', 'مرد', 'الليلويا', 'آبيناف',
    'أل القربان', 'البركة', 'التوزيع', 'الدورة', 'دورة',
)

# A deck's own navigation slide carries only these labels.
NAV_EXACT = {'هلليلويا', 'الليلويا'}
NAV_PREFIX = ('مزامير', 'انجيل', 'إنجيل', 'قراءات', 'نبوات', 'أبصاليات', 'ابصاليات')
NAV_MENU = re.compile(r'^[^()]{1,24}\((الأيام|الأحاد|عشية الأيام|باكر الأيام|عشية الأحاد|باكر الأحاد)\)$')


def load_units():
    units = {}
    for pattern in ('content-staging/*/*.json', 'content-staging/*/*/*.json'):
        for f in glob.glob(os.path.join(ROOT, pattern)):
            if '/provenance/' in f:
                continue
            try:
                d = json.load(open(f, encoding='utf-8'))
            except Exception:
                continue
            if not (isinstance(d, dict) and 'id' in d and 'content' in d):
                continue
            prev = units.get(d['id'])
            if prev is None or count_lines(d) > count_lines(prev[1]):
                units[d['id']] = (f, d)
    return units


def count_lines(d):
    return sum(
        len(b.get('text_ar') or []) + len(b.get('text_co') or []) + len(b.get('text_ar_co') or [])
        for b in (d.get('content') or [])
    )


def load_prov():
    prov = {}
    for f in glob.glob(os.path.join(ROOT, 'content-staging/provenance/*.json')):
        try:
            d = json.load(open(f, encoding='utf-8'))
        except Exception:
            continue
        prov[d['unit_id']] = d
    return prov


def norm(text):
    t = (text or '').replace('\x0b', ' ').replace('\n', ' ')
    t = re.sub(r'[\u064b-\u0652\u0670\u0653-\u0655]', '', t)
    t = re.sub(r'[إأآ]', 'ا', t).replace('ة', 'ه').replace('ى', 'ي')
    t = re.sub(r'[*✝()\[\]:،.٫\-–—]', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()


def title_of(unit):
    titles = unit.get('titles') or {}
    return str(titles.get('ar') or '').strip()


def lines_of(unit):
    out = []
    for block in unit.get('content') or []:
        for key in ('text_ar', 'text_ar_co', 'text_co'):
            for line in block.get(key) or []:
                if str(line).strip():
                    out.append(str(line).strip())
    return out


def is_navigation(unit):
    lines = lines_of(unit)
    if not lines:
        return False

    def nav_line(line):
        if line in NAV_EXACT:
            return True
        if any(line.startswith(p) for p in NAV_PREFIX) and len(line) <= 32:
            return True
        return bool(NAV_MENU.match(line))

    return all(nav_line(line) for line in lines)


def is_continuation(unit):
    """True when the slide carries no part label of its own.

    Two shapes in the source decks: a slide whose title is just the opening
    words of its own text, and a slide whose title is a whole sentence with no
    section word in it. Both continue the part started on the slide before.
    """
    title = norm(title_of(unit))
    if not title:
        return False
    if any(h in title for h in SECTION_HINTS):
        return False
    lines = lines_of(unit)
    text = norm(lines[0]) if lines else ''
    if text.startswith(title):
        return True
    return len(title) >= 30 and len(lines) <= 8


def clean_blocks(blocks):
    out = []
    for c in blocks:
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


def deck_units(deck, prov, units, stop_titles=()):
    """The deck's units in slide order, continuations folded into their part."""
    rows = sorted(
        (p.get('slides_range', [0])[0], uid)
        for uid, p in prov.items()
        if p.get('source_file') == deck
    )
    merged = []
    stopped = False
    for start, uid in rows:
        if uid not in units:
            continue
        path, unit = units[uid]
        prov_entry = prov[uid]
        title = norm(title_of(unit))
        if stop_titles and any(title.startswith(norm(s)) for s in stop_titles):
            stopped = True
            break
        if is_navigation(unit):
            continue
        blocks = clean_blocks(unit.get('content') or [])
        if not blocks:
            continue
        record = {
            'id': uid,
            'title': title_of(unit),
            'style': unit.get('style') if isinstance(unit.get('style'), int) else 1,
            'speaker': unit.get('speaker'),
            'intonation': unit.get('intonation'),
            'conclusion': unit.get('conclusion'),
            'blocks': blocks,
            'source': {
                'deck': deck,
                'slides': list(prov_entry.get('slides_range') or []),
            },
        }
        if merged and is_continuation(unit):
            merged[-1]['blocks'].extend(blocks)
            if record['source']['slides']:
                merged[-1]['source']['slides'] = [
                    merged[-1]['source']['slides'][0],
                    record['source']['slides'][-1],
                ]
            continue
        merged.append(record)
    return merged, stopped


def slug(uid):
    s = re.sub(r'^\d+-', '', uid)
    s = re.sub(r'-\d+$', '', s)
    s = re.sub(r'[^0-9A-Za-z\u0600-\u06ff-]+', '-', s)
    return s[:80].strip('-')


def write_service(base, service_id, records, extra):
    folder = os.path.join(OUT, base, service_id)
    if os.path.exists(folder):
        shutil.rmtree(folder)
    os.makedirs(folder)
    files = []
    for i, rec in enumerate(records, start=1):
        name = f'{i:03d}-{slug(rec["id"])}.json'
        body = {
            'code': rec['id'],
            'title': rec['title'],
            'section_label': extra['label'],
            'service': service_id,
            'order': i,
            'style': rec['style'],
            'speaker': rec['speaker'],
            'intonation': rec['intonation'],
            'conclusion': rec['conclusion'],
            'has_coptic': any(b['text_co'] for b in rec['blocks']),
            'source': rec['source'],
            'content': rec['blocks'],
        }
        with open(os.path.join(folder, name), 'w', encoding='utf-8') as fh:
            json.dump(body, fh, ensure_ascii=False, indent=1)
            fh.write('\n')
        files.append(f'{service_id}/{name}')
    return files


def line_count(records):
    return sum(len(b['text_ar']) + len(b['text_co']) + len(b['text_ar_co'])
               for r in records for b in r['blocks'])


def build_agpeya(prov, units, write):
    hours = []
    report = []
    for deck, hid, label, order, group in AGPEYA_DECKS:
        records, _ = deck_units(deck, prov, units)
        if not records:
            report.append(f'  !! {hid}: no units for {deck}')
            continue
        files = write_service('agpeya', hid, records, {'label': label}) if write else [f'{hid}/…']
        coptic = sum(1 for r in records for b in r['blocks'] if b['text_co'])
        report.append(f'  {hid:20} {label:34} units={len(records):3} lines={line_count(records):5} coptic_blocks={coptic:3}')
        hours.append({
            'id': hid, 'label': label, 'group': group, 'order': order,
            'deck': deck, 'files': files,
        })
    if write:
        index = {
            'schemaVersion': '1.0.0',
            'note': ('فهرس صلوات الأجبية. كل وحدة منقولة حرفيًا من العرض المصدر في مكتبة المحتوى، '
                     'وبكل ملف اسم العرض ومدى الشرائح. لا نص مولَّد.'),
            'hours': hours,
        }
        with open(os.path.join(OUT, 'agpeya/index.json'), 'w', encoding='utf-8') as fh:
            json.dump(index, fh, ensure_ascii=False, indent=1)
            fh.write('\n')
    return report


OPENING_DIR = os.path.join(OUT, 'incense', '_opening')


def load_opening():
    """وحدات افتتاح رفع البخور (أبانا، المزموز الخمسون) من ملفاتها الثابتة."""
    records = {}
    for path in sorted(glob.glob(os.path.join(OPENING_DIR, '*.json'))):
        with open(path, encoding='utf-8') as fh:
            unit = json.load(fh)
        records[unit['code']] = {
            'id': unit['code'],
            'title': unit['title'],
            'style': unit.get('style', 1),
            'speaker': unit.get('speaker'),
            'intonation': unit.get('intonation'),
            'conclusion': unit.get('conclusion'),
            'blocks': [
                {
                    'speaker': block.get('speaker'),
                    'text_ar': block.get('text_ar', []),
                    'text_co': block.get('text_co', []),
                    'text_ar_co': block.get('text_ar_co', []),
                }
                for block in unit.get('content', [])
            ],
            'source': unit.get('source', {}),
        }
    return records


def with_opening(records, kind):
    """الافتتاح يُضاف لخدمات العشية: أبانا قبل صلاة الشكر، والمزمور الخمسون بعدها."""
    if kind != 'vespers':
        return records
    opening = load_opening()
    abana = opening.get('opening-abana')
    psalm50 = opening.get('opening-psalm50')
    out = []
    inserted = False
    if abana:
        out.append(abana)
    for record in records:
        out.append(record)
        if psalm50 and not inserted and 'صلاة الشكر' in record['title']:
            out.append(psalm50)
            inserted = True
    if psalm50 and not inserted:
        out.append(psalm50)
    return out


def build_incense(prov, units, write):
    services = []
    report = []
    for deck, sid, kind, label, season, dates in INCENSE_DECKS:
        records, _ = deck_units(deck, prov, units)
        if not records:
            report.append(f'  !! {sid}: no units for {deck}')
            continue
        records = with_opening(records, kind)
        files = write_service('incense', sid, records, {'label': label}) if write else [f'{sid}/…']
        report.append(f'  {sid:28} units={len(records):3} lines={line_count(records):5}  {label}')
        services.append({
            'id': sid, 'kind': kind, 'label': label, 'season': season,
            'dates': dates, 'months': MONTHS_BY_ID.get(sid, []),
            'deck': deck, 'files': files,
        })
    if write:
        index = {
            'schemaVersion': '1.0.0',
            'note': ('فهرس خدمات رفع البخور (عشية وباكر). كل وحدة منقولة حرفيًا من العرض المصدر، '
                     'والترتيب هو ترتيب الشرائح. لا نص مولَّد.'),
            'services': services,
        }
        with open(os.path.join(OUT, 'incense/index.json'), 'w', encoding='utf-8') as fh:
            json.dump(index, fh, ensure_ascii=False, indent=1)
            fh.write('\n')
    return report


def build_prologue(prov, units, write):
    entries = []
    report = []
    for deck, pid, label, season, dates in PROLOGUE_DECKS:
        records, stopped = deck_units(deck, prov, units, stop_titles=('مجدا و اكراما', 'مجدا واكراما', 'رشومات الحمل', 'الرشومات'))
        if not records:
            report.append(f'  !! {pid}: no prologue for {deck}')
            continue
        if not stopped:
            report.append(f'  ?? {pid}: «مجدا و اكراما» not found, prologue is the whole prefix')
        files = write_service('liturgy/prologue', pid, records, {'label': label}) if write else [f'{pid}/…']
        report.append(f'  {pid:20} {label:30} units={len(records):3} lines={line_count(records):5}')
        entries.append({
            'id': pid, 'label': label, 'season': season, 'dates': dates,
            'months': MONTHS_BY_ID.get(pid, []),
            'deck': deck, 'files': files,
        })
    if write:
        index = {
            'schemaVersion': '1.0.0',
            'note': ('مقدمة القداس: شرائح العرض المصدر التي تسبق «مجدا و اكراما» — بدء قداس الكلمة، '
                     'تقديم الحمل، لحن أل القربان، آبيناف شوبي، الأرباع وختامها. منقولة حرفيًا.'),
            'prologues': entries,
        }
        with open(os.path.join(OUT, 'liturgy/prologue/index.json'), 'w', encoding='utf-8') as fh:
            json.dump(index, fh, ensure_ascii=False, indent=1)
            fh.write('\n')
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--write', action='store_true')
    args = ap.parse_args()
    prov = load_prov()
    units = load_units()
    print('AGPEYA')
    for line in build_agpeya(prov, units, args.write):
        print(line)
    print('INCENSE')
    for line in build_incense(prov, units, args.write):
        print(line)
    print('PROLOGUE')
    for line in build_prologue(prov, units, args.write):
        print(line)
    print('written' if args.write else 'report only')


if __name__ == '__main__':
    main()
