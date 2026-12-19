# Hos-Eroaf — التسبحة (سنوي + كيهك + ليلة السبت)

الباتش **إضافة** فوق الريبو الحالي (HEAD: `04341d1f`). لا يحذف ولا يعيد تسمية أي ملف موجود،
ولا يمسّ محتوى القداس أو القطمارس.

## خطوات التطبيق

1. فك ضغط الـ ZIP فوق جذر المشروع (نفس مكان `package.json`) مع الموافقة على الاستبدال.
2. لا حزم جديدة: `package.json` لم يتغيّر. لو الـ `node_modules` موجودة، مش محتاج `npm install`.
3. التحقق:
   ```
   npm test        # 265 اختبار ناجح / 0 فاشل
   npm run lint    # 0 أخطاء (69 تحذيرًا موجودًا من قبل، منها 0 جديد من التسبحة)
   npm run build
   ```
4. شغّل التطبيق: الرئيسية ← كارت **التسبحة** (كان قبل كده بيفتح وضع مزامير القطمارس ومفيش محتوى).

## الملفات

**جديدة**

| الملف | الغرض |
| --- | --- |
| `resources/content/psalmody/**` | محتوى التسبحة: 856 وحدة + `index.json` + `PSALMODY_SOURCES.md` |
| `src/core/psalmody/PsalmodyConfigService.ts` | ترتيب الليلة: عشية ← نصف الليل ← تسبحة اليوم ← دفنار اليوم ← باكر |
| `src/services/psalmodyDataLoader.ts` | تحويل وحدات التسبحة إلى شرائح العرض |
| `src/tests/psalmodyContent.test.ts` | مطابقة كل وحدة لوحدة المصدر حرفيًا + وجود الملفات + تسجيل المصدر |
| `src/tests/psalmodyConfig.test.ts` | ترتيب الليلة وموضع الدفنار وحالة النقص |
| `src/tests/psalmodyPresentation.test.ts` | تجميع ليلة كاملة من المحتوى المشحون + البحث |
| `tools/psalmody/build_psalmody.py` | إعادة توليد المحتوى من `content-staging` |
| `tools/psalmody/write_sources_md.py` | إعادة توليد `PSALMODY_SOURCES.md` |

**معدّلة (بأقل قدر ممكن)**

| الملف | التغيير |
| --- | --- |
| `electron/contentManager.ts` | `getPsalmodyIndex` و`getPsalmody`، وإدخال ملفات التسبحة في البحث |
| `electron/main.ts`, `electron/preload.ts` | قناتا IPC الجديدتان |
| `src/App.tsx`, `src/lib/router.tsx` | مسار `/presentation/psalmody` |
| `src/pages/PresentationPage.tsx` | تحميل التسبحة + اختيار الطقس واليوم (في الهيدر على الشاشة الكبيرة، وتحت فهرس الصلاة على الموبايل) |
| `src/pages/Dashboard.tsx` | كارت التسبحة يفتح القسم الجديد بدل وضع المزامير الفاضي |
| `src/core/search/ContentSearchService.ts` | نتيجة التسبحة تظهر باسم «تسبحة — …» بدل «قداس — …» |
| `src/index.css` | صف اختيار الطقس/اليوم على الموبايل |

## ما لم يُختبر

مفيش تشغيل لـ Electron عندي. المُثبت: 265 اختبارًا، و`tsc` نظيف، وبناء Vite ناجح،
وصور من المتصفح للصفحة نفسها (سطح المكتب والموبايل) بمحتوى حقيقي.
