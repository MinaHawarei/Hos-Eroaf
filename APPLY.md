# تعليمات تطبيق الباتش (Hos-Eroaf)

## 1) محتوى القراءات
- فك ضغط hos-eroaf-lectionary-content.zip — جواه مجلدات days/ وsundays/ وgreat_lent/ إلخ مباشرة.
  اعمل مجلد `resources/content/lectionary/` وحط المجلدات دي جواه، بحيث يبقى المسار:
  `resources/content/lectionary/days/1/1.json` وهكذا. (MANIFEST.json وREADME.md ممكن يفضلوا جنبهم أو يتحذفوا.)

## 2) ملفات كاملة للاستبدال (انسخها مكان الموجود)
- `src/core/readings/ReadingResolverService.ts` — استبدال كامل.
  الجديد: `lectionaryRoute` + `routeKey` في الـ DTO، وتوجيه الأيام/الآحاد/الصوم/الخماسين/أسبوع الآلام/يونان.
  ملحوظة: نافذة الصوم الكبير اتوسعت لتشمل أسبوع الاستعداد (السبت والحد قبل أول أثنين)،
  فاليومين دول هيبقى seasonLabel بتاعهم "الصوم الكبير" بدل "السنوي".
- `src/services/dashboardService.ts` — استبدال كامل.
  الجديد: `dayKey` بقى الـ routeKey (بيستخدم مباشرة في لينكات العرض)،
  واتصلح بج اسم اليوم بعد الساعة 6 مساءً (كان بيعرض اسم النهاردة مع قراءات بكرة).

## 3) تعديلات يدوية صغيرة
### أ) `electron/contentManager.ts`
- استبدل ميثود `getLectionary` بالكامل بالنسخة في `patches/contentManager.getLectionary.ts` (الجزء الأول).
- استبدل ميثود `readCategoryFiles` بالكامل بالنسخة في نفس الملف (الجزء الثاني) — بتمشي recursive جوه المجلدات الفرعية.

### ب) `src/pages/Dashboard.tsx` (اختياري بس مستحسن — عشان نتائج البحث من المجلدات الفرعية)
في سطرين فيهم regex:
  /^(lectionary|synaxarium)-([a-zA-Z0-9_]+)/
غيّرهم لـ:
  /^(lectionary|synaxarium)-([a-zA-Z0-9_-]+)/

## 4) ملفات جديدة
- `electron-builder.yml` — كونفيج تغليف جديد (راجع main/output paths حسب package.json عندك).
- `README.md` — ريدمي حقيقي للمشروع.

## 5) حذف ملفات ميتة (starter kit)
- شوف DELETE.txt — كلها ملفات مش مستخدمة (متأكد إن الصفحات الحية بتستخدم HosLayout بس).

## 6) تحقق سريع بعد التطبيق
- شغّل التطبيق: قراءات النهاردة لازم تظهر بنفس الشاشة الحالية.
- جرّب يوم أحد (مثلاً من التقويم): لازم قراءات الأحد تظهر مش قراءات اليوم العادي.
- جرّب تاريخ في الصوم الكبير: لازم قراءات الأسبوع المناسب تظهر.
