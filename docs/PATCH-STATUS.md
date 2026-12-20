# حالة شغل الباتش الكبير (للاستكمال في تشغيل جديد)

آخر تحديث: الأحد ٢٠ ديسمبر ٢٠٢٦، ٦:٥٨ صباحاً. المستودع `~/hos` (main = `583f6829`).

## خلص واتحقّق منه

| البند | الملفات | الحالة |
|---|---|---|
| استمرار الأنافورا + اختيار كل جزء لوحده | `src/pages/PresentationPage.tsx` (`alternativeIndex`, `carryAnaphora`), `src/tests/anaphoraSelection.test.ts` | ٨ اختبارات، مفيش تغيير في الشكل |
| القسمة لكل مناسبة | `src/core/liturgy/qismaOptions.ts`, `LiturgyConfigService.getConfig` | ١٤ اختبار، الـ٢١ قسمة بترتيب الديك |
| مقدمة القسمة | نفس الملف | باسيلي + غريغوري بديلين، الغريغوري الأول في خميس العهد |
| تصليح القبطي في المحتوى المشحون | `tools/content/fix_coptic_marks.py` | ٣٢٢ ملف، ١٩٤٩ سلسلة، ٦٩٠٧ علامة اتحركت، ١٦٨ ϧ→ⲭ، ٠ «;» |
| تصليح نفس القاعدة في staging التسبحة | `tools/content/fix_psalmody_staging.py` | ٣٠٦ ملف staging، عشان اختبار «حرفياً» يفضل صحيح |
| قسمة كيرلس | `resources/content/liturgy/كيرلسي 039 - صلاة القسمة للآب.json` | اتبنت من جديد من الأنبا تكلا بند ٤٣، ١٥ سطر بمصدرها |

**التحقق**: `npx tsc -b` نضيف · `npm run lint` ٠ أخطاء · `npm run build` تمام · **٢٩٩/٢٩٩ اختبار** في ٢٢ ملف.

## لسه (بالترتيب)

1. **١٧ قسمة ناقصة من فهرس الأنبا تكلا (٤٧ بند)** — عايزة جلب صفحات `5-Al-Kesam-Prayers/NN-*.html` ونسخ العمود العربي حرفياً + الـURL. المشكلة: `web_fetch` بيرجّع نص بدون لينكات، فلازم إما الـcloud browser يقرا الفهرس ويطلّع الـ٤٧ لينك، أو البحث لكل بند بالاسم.
2. **البدائل الناقصة غريغوري/كيرلسي** للأجزاء اللي ملهاش (من نص الديكات).
3. **جرد ألحان الأسقف/البطريرك** — ١٩٢ وحدة في ٢٠ عائلة جاهزة في `/tmp/cond_units.json` (بيضيع مع الـsandbox؛ المولّد موجود في `docs/liturgy-review-annual.md` وفي `tools/content/review_liturgy.py`).
4. **القراءات على القطمارس + السنكسار** — الفجوات معروفة: ٦ أيام فاضية (٧/٢٨، ٧/٢٩، ٧/٣٠، ٨/١، ٨/٢، ٨/١٨) و٦٠ يوم نحيف.
5. **الديكات المصلّحة** — `tools/extract/deck_coptic_repair.py` جاهز (جداول الخطوط مقروءة من الجليفات ومتحققة من نص حقيقي) ومحتاج: تشغيل dry-run، مراجعة عيّنات، تشغيل كامل على ٤٢٨ pptx، وتسليم منفصل (٣٨٦ ميجا — محتاج مكان تسليم، مش مرفق).
6. **الـZIP التراكمي** على main نظيف + NOTES-AR وAPPLY مع البنود المفتوحة في الأول.

## فهارس الأنافورا (اتقرأت من صفحات الفهارس نفسها)

- **القداس الغريغوري — ٣٤ جزء** (فهرس `Arab-Copts-Mass-Book-003`)، القاعدة: `.../3-St-Gregory-Liturgy/St-Ghrighorious-Mass-0NN-<Slug>.html`
  001 صلاة الحجاب · 002 صلاة الصلح · 003 قبلوا بعضكم · 004 صلح أخرى · 005 مستحق و عادل · 006 أيها الكائن السيد الرب · 007 أنت هو القيام حولك/قدوس · 008 حولت لي العقوبة خلاصاً · 009 أتيت إلى الذبح · 010 أقدم لك مشورات حريتي · 011 الرشومات · 012 أخذت كأساً · 013 في كل مرة · 014 صلوات التقديس · 015 الطلبة: ثبت أساس الكنيسة · 016 أوشية السلام · 017 أوشية الآباء · 018 أوشية الملوك · 019 أوشية القرابين · 020 جي ناي نان/ارحمنا · 021 وحدانية القلب · 022 خلاص هذا الموضع · 023 مجمع القديسين · 024 القارئون فليقولوا (الترحيم) · 025 بصلوات وشفاعات · 026 اذكر يا رب · 027 حل واغفر · 028 لكي بهذا · 029 مقدمة القسمة · 030 يا من بارك/فيئيطاف · 031 قسمة للابن · 032 خلصت حقاً · 033 الاعتراف · 034 بعد التناول والانصراف
- **القداس الكيرلسي — ٤١ جزء** (فهرس `Arab-Copts-Mass-Book-004`)، القاعدة: `.../4-St-Cyril-Liturgy/St-Kirellos-Mass-0NN-<Slug>.html` — منها 013 الترحيم، 036 ارحمنا، 039 قسمة للآب، 041 صلاة شكر وصرف الشعب.

## قرارات مينا السارية

- القسمة: اللي مش مربوطة بمناسبة تدخل المجموعة السنوية (مش تتخفي).
- الأنافورا: باسيلي افتراضي، التبديل من المنتقي اللي تحت الصلاة، بيكمّل لوحده، مفيش «رجوع»، مفيش تحكم جديد.
- مفيش نص متولّد: اللي مش موجود عند الأنبا تكلا يبقى `[ناقص]` ويتكتب في القائمة.
- الأعمدة متجمّدة: ممنوع تشغيل `pair_columns.py` أو `audit_columns.py`.

## مصادر مستخدمة

- فهرس صلوات القسم (٤٧ بند): https://st-takla.org/Lyrics-Spiritual-Songs/Words-of-Coptic-Alhan-Tasbeha-Kodas/Arabic-Coptic-Liturgy-Lyrics/Arab-Copts-Mass-Book-005-index-Salawat-Al-Kisam-El-Mokadasa.html
- قسمة القداس الكيرلسي للآب (بند ٤٣): https://st-takla.org/Lyrics-Spiritual-Songs/Words-of-Coptic-Alhan-Tasbeha-Kodas/Arabic-Coptic-Liturgy-Lyrics/5-Al-Kesam-Prayers/43-St-Kirollos-Liturgy-Fraction.html
- القسمة الوجيزة (بند ١): https://st-takla.org/Lyrics-Spiritual-Songs/Words-of-Coptic-Alhan-Tasbeha-Kodas/Arabic-Coptic-Liturgy-Lyrics/5-Al-Kesam-Prayers/01-Al-Kesma-Al-Wageeza.html
- القسمة السريانية (بند ١٨): https://st-takla.org/Lyrics-Spiritual-Songs/Words-of-Coptic-Alhan-Tasbeha-Kodas/Arabic-Coptic-Liturgy-Lyrics/5-Al-Kesam-Prayers/18-Al-Kesma-Al-Soriania.html
- مقدمة القسمة (باسيلي/كيرلسي مقابل غريغوري): https://madraset-elshamamsa.com/articles/Taqs/Esma.php
