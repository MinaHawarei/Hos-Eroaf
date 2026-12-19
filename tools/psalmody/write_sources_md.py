import io
import json
import os
from collections import OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'resources/content/psalmody')
index = json.load(io.open(os.path.join(OUT, 'index.json'), encoding='utf-8'))

paths = []
for rite in ('annual', 'kiahk'):
    books = index['rites'][rite]['books']
    for key in ('vespers', 'midnight', 'morning', 'occasions'):
        if key in books:
            paths.extend(u['path'] for u in books[key]['units'])
    for day in books['days'].values():
        paths.extend(u['path'] for u in day['units'])
    for month in books['difnar'].values():
        paths.extend(u['path'] for u in month['days'].values())

unique = list(OrderedDict.fromkeys(paths))

decks = OrderedDict()
for rel in unique:
    unit = json.load(io.open(os.path.join(OUT, rel), encoding='utf-8'))
    deck = unit['source']['source_file']
    entry = decks.setdefault(deck, {'units': 0, 'first': 10 ** 6, 'last': 0, 'rite': unit['rite']})
    entry['units'] += 1
    slides = unit['source']['slides']
    entry['first'] = min(entry['first'], slides[0])
    entry['last'] = max(entry['last'], slides[1])

lines = []
lines.append('# مصادر التسبحة\n')
lines.append('كل وحدة في هذا المجلد منقولة **حرفيًا** من وحدة المحتوى المحوَّلة من عرض المصدر نفسه')
lines.append('(`content-staging/…`)، وهو نفس المصدر الذي بُني منه محتوى القداس في التطبيق.')
lines.append('لا نص مولَّد ولا معاد صياغته ولا معدَّل؛ و`src/tests/psalmodyContent.test.ts`')
lines.append('يقارن كل وحدة بوحدة المصدر سطرًا بسطر.\n')
lines.append('الترتيب داخل كل كتاب هو ترتيب الشرائح في العرض المصدر، وفهرس `index.json` يحفظه كما هو.\n')
lines.append('| الطقس | العرض المصدر | الوحدات | الشرائح |')
lines.append('| --- | --- | --- | --- |')
for deck, e in decks.items():
    lines.append('| %s | %s | %d | %d–%d |' % (
        'سنوي' if e['rite'] == 'annual' else 'كيهك', deck, e['units'], e['first'], e['last']))

lines.append('\n**الإجمالي: %d وحدة في %d عرضًا.**\n' % (len(unique), len(decks)))
lines.append('كيهك يستخدم عرض ذكصولوجية باكر السنوي وعروض الدفنار السنوية لبقية الشهور،')
lines.append('لأنها ليست موسمية، فلا تُكرَّر ملفاتها.\n')

lines.append('## ترتيب الأعمدة (عربي / قبطي معرّب / قبطي)\n')
lines.append('في عروض المصدر، الترجمة العربية والنقل القبطي بالحروف العربية موضوعين في نفس')
lines.append('المصفوفة في أغلب الوحدات، وفي بعضها مقلوبين. لذلك يمر كل جزء على `script_classifier.py`')
lines.append('الذي يضع كل سطر في عموده بحسب خطه نفسه: القبطي بالحروف القبطية إلى عمود القبطي، والنقل')
lines.append('الذي يشبه القبطي صوتيًا إلى عمود المعرّب، والعربي الذي فيه علامات نثر عربي إلى عمود العربي،')
lines.append('وما لا دليل عليه يبقى في عموده كما ورد. لا يتغير حرف واحد من النص؛ والاختبار')
lines.append('`psalmodyContent.test.ts` يقارن كل سطر بنص المصدر ويؤكد أن كل عمود يحمل خطه.\n')
lines.append('## ما هو ناقص في المصدر\n')
lines.append('- **الدفنار — بابه ١**: عرض «02 دفنار بابه» يبدأ من يوم ٢، واليوم الأول غير موجود فيه،')
lines.append('  فلا يُخترع نص له. التطبيق يعرض مكانه علامة `[ناقص]` عند اختيار ١ بابه.')
lines.append('- **ذكصولوجيات الأيام العادية**: المصدر فيه «ذكصولوجيات الأعياد» (١٣ وحدة) فقط،')
lines.append('  ولا توجد فيه ذكصولوجيات مستقلة لكل يوم من أيام الأسبوع خارج عروض الأيام نفسها.')
lines.append('- **دفنار العيد** (`24 عشية و تمجيد السيدة العذراء/دفنار العيد.ppt`) يخص قسم الأعياد،')
lines.append('  وليس ضمن التسبحة اليومية، فلم يُضمَّن هنا.')
lines.append('')
lines.append('## إعادة البناء\n')
lines.append('`tools/psalmody/build_psalmody.py` يعيد توليد هذا المجلد من `content-staging` بنفس الترتيب.\n')

io.open(os.path.join(OUT, 'PSALMODY_SOURCES.md'), 'w', encoding='utf-8').write('\n'.join(lines))
print('units', len(unique), 'decks', len(decks))
