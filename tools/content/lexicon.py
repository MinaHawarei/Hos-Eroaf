"""Shared word lists for column placement.

One rule set, used by every content family: the psalmody sorter
(tools/psalmody/script_classifier.py) and the liturgy / Agpeya / incense rules
(tools/content/column_rules.py) both read their evidence from here.

The pairs below are words that exist in two forms, an Arabic one and an arabized
Coptic one. Because the two spellings never cross, a single one of them decides a
line's column on its own, which is what the script alone cannot do.

«هلليلويا» is Arabic. «الليلويا» is the arabized Coptic form: it carries the
Coptic article, not the Arabic «ال». (Rule from Mina, 20 Dec 2026.)
"""

# The hallelujah pair: strong on its own, a line carrying one belongs in its column.
ARABIC_HALLELUYA = {'هلليلويا', 'هليلويا', 'هللويا'}
ARABIZED_HALLELUYA = {'الليلويا', 'الليللويا', 'الليليويا', 'لليلويا', 'بالليلويا', 'بالليللويا'}

# The same kind of pair in proper names: the arabized form keeps the Coptic
# prosthetic «إم/إ» that the Arabic spelling drops. Weaker evidence on its own,
# because name spelling varies.
ARABIC_NAMES = {'عمانوئيل', 'عمانويل', 'أكؤواب'}
ARABIZED_NAMES = {'إممانوئيل', 'إمانوئيل', 'إمبيسرائيل', 'إثؤواب', 'إفنوتي'}

ARABIC_FORMS = ARABIC_HALLELUYA | ARABIC_NAMES
ARABIZED_FORMS = ARABIZED_HALLELUYA | ARABIZED_NAMES

# Forms that start with «ال» but are not the Arabic definite article, so the
# "starts with ال" Arabic-prose test must not count them.
NOT_ARABIC_AL = set(ARABIZED_FORMS)

# Words that read as Arabic prose and never appear as a standalone token in a
# Coptic transliteration. Kept here so every family uses the same list.
ARABIC_PROSE = set("""
من في على إلى الى الذي التي الذين ما لا كل هذا هذه هو هي كان كانت قد ثم لأن كما بين عن مع لم لن أو او و
الرب الله المجد المسيح يسوع ابن الآب الابن الروح القدس القدوس أبانا لأنك أنت نحن أنا له لها به بها
عليه عليها إليه فيه فيها ذلك تلك كذلك أيضا ايضا آمين قائلا قال وقال ولما فلما حين إذ إذا
""".split())
