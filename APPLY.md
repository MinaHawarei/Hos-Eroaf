# باتش v3 (Hos-Eroaf) — إصلاح "القراءات مبتحملش"

## السبب الفعلي
ملف `electron/contentManager.ts` في الريبو لسه النسخة القديمة (دالة getLectionary ما اتبدلتش — كانت خطوة يدوية).
الـ resolver الجديد (اللي اتطبق) بيبعت مفاتيح زي `day-4-23` و`sunday-4-4`، والدالة القديمة بتدور على ملف
`lectionary/day-4-23.json` مش موجود، فبترجع null، فمفيش slides. (اختبرت: 365 من 365 يوم في 2026 بيرجعوا null بالكود الحالي.)

## الخطوات (استبدال ملفات كاملة، مفيش تعديل يدوي)
1. انسخ `electron/contentManager.ts` فوق الموجود (استبدال كامل).
2. انسخ `src/core/readings/ReadingResolverService.ts` فوق الموجود (استبدال كامل، فيه إصلاح الأحد الخامس).
3. فك hos-eroaf-lectionary-content.zip (النسخة الأخيرة v3) جوه `resources/content/lectionary/` بحيث
   يبقى `resources/content/lectionary/days/1/1.json` وكده. استبدل أي ملفات قديمة بنفس الأسماء.
4. امسح من `%APPDATA%/<اسم التطبيق>/content/lectionary` (مجلد userData) أي نسخة قديمة، أو سيب التطبيق يعمل sync لوحده.
5. شغّل التطبيق وافتح عرض القطمارس / القداس.
