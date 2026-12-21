# استرجاع العربي للوحدات اللي كانت قبطي بس

## المشكلة

٢٠٥٢ وحدة من وحدات الفصول (من ٣١٥٧) كانت اتشحنتش، لأن سجل الاستخراج بتاعها في
`content-staging/row-v2-source` كان فيه القبطي بس، والنص العربي كان متسجّل
«unresolved» — يعني الاستخراج شاف الخلية بس ماعرفش يقول دي ترجمة عربية ولا
تعريب قبطي. النص نفسه كان موجود في الديك، اللي ناقص هو التصنيف.

## الطريقة

النص بيتاخد من الديك حرفياً زي ما هو (`tools/content/recover_arabic_units.py`)،
والتصنيف بيتقرر من الديك نفسه مش من الصياغة:

1. **الخلايا المزدوجة.** أي بلوك فيه صف قبطي وخلّيتين بحروف عربية بيتقارن
   بالصف القبطي بـ«هيكل الحروف الساكنة» (consonant skeleton): التعريب بيمشي
   ورا القبطي في الأصوات، والترجمة لأ. الأعلى تشابهاً هو التعريب، والأقل هو
   الترجمة. النتيجة فاصلة في ١٧٣٠ بلوك من ١٧٣١ (فارق ≥ 0.10، والمتوسط
   0.86 للتعريب مقابل 0.40 للترجمة).
2. **خريطة الأعمدة.** البلوكات الفاصلة دي بتحدد لكل (ديك، شكل، رقم عمود) هوية
   العمود — ٤٤٤ مفتاح. البلوكات اللي فيها خلية عربية واحدة بتاخد تصنيفها من
   الخريطة دي.
3. **الاحتياطي.** لو مفيش خريطة: نفس مقياس التشابه (≥0.65 تعريب، ≤0.55 ترجمة)،
   وبعده اختبار كلمات وظيفية، وبعده جدول مختصر للعبارات القصيرة
   (`tools/content/short_forms.json`، ١٥٣ عبارة، كلها قابلة للمراجعة سطر بسطر).

اللي مافتش له دليل مابيتكتبش: فضلت خلية واحدة غير مصنّفة في كل الـ٢٠٥٢ وحدة،
وهي مسجّلة تحت.

## النتيجة

| | قبل | بعد |
|---|---|---|
| وحدات الفصول المشحونة | ١١٠٥ | ٣١٥٧ |
| وحدات ناقصة | ٢٠٥٢ | ٠ |

كل وحدة مسترجعة سجلها فيه `"recovered": "row-v2-source"` و`arabicEvidence`،
والمصدر (الديك ورقم الشريحة) زي باقي الوحدات. الوحدات اللي الديك نفسه مافيهوش
فيها غير عنوان أو إشارة طقس (زي «يقول الكاهن»، «عودة للقداس»، «توزيع عيد
الميلاد») بتتشحن بنص الديك زي ما هو، ومفيش فيها قبطي.

## اللي لسه ناقص

- خلية واحدة عربية مافتش لها دليل تصنيف:
  `03-alkdas-ayd-alkyamh-almgyd-ykwl-alkahn-218` (سطر «لأنك أنت حياتنا كلنا…»).
- الوحدات اللي كل محتواها إشارة طقس أو عنوان من غير نص صلاة — دي مش ناقصة نص،
  دي شكل الديك نفسه.

## فحص الاسترجاع (تحقق مستقل عن الدرجة)

### ١. الهندسة: أين يقف عمود الترجمة فعلاً

اتقريت جداول الـXML في ٢٤ ديك pptx لكل الوحدات المسترجعة (٢٥٨٠ جدول):

- في كل الجداول اللي فيها العمودين، الترجمة العربية في العمود ٠ والتعريب في العمود ١ — ٢٠٧ نمط عرض مختلف، كلهم بنفس الترتيب.
- عرض عمود الترجمة أضيق من عمود التعريب في ٢٥٧٨ جدول من ٢٥٨٠. الاتنين الشاذين (شريحة ٢٠٥ في ديك القيامة، وشريحة ١٧٠ في ديك الخماسين) العرضين متساويين تقريباً (٤.٦٧ و٤.٤٧ مليون EMU) واتقروا بالعين: العمود ٠ «أيها المسيح مخلصنا، أن الملائكة…» ترجمة، والعمود ١ «تين أناسطاسين سو خريستي…» تعريب — التصنيف صح.
- ٩٦ وحدة على ديك واحد بصيغة .ppt قديمة (`03 قداس عيد الصعود.ppt`) مفيش لها XML، فاتفحصت بالنص مش بالهندسة (تحت).

### ٢. النص: ٦٧ وحدة مقروءة واحدة واحدة

عينة طبقية: من كل فصل من الـ٢٨ فصل، ومنها ٤ وحدات من ديك الصعود القديم. كل وحدة قريت السطور التلاتة (قبطي/عربي/تعريب) وحكمت بنفسي: العربي ترجمة معنى، والتعريب بيمشي ورا أصوات القبطي.

| # | الفصل | الوحدة | الحكم |
|---|---|---|---|
| 1 | عيد النيروز إلى 16 توت | `03-kdas-ayd-alnyrwz-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 2 | عيد النيروز إلى 16 توت | `03-kdas-ayd-alnyrwz-ambyn-ywt-77` | مطابق |
| 3 | عيد الصليب | `03-kdas-ayd-alslyb-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 4 | عيد الصليب | `03-kdas-ayd-alslyb-alabrksys-fsl-mn-aamal-abayna-alrsl-alkd-159` | مطابق |
| 5 | الأحاد و السبوت و جمعة ختام الصوم | `03-kdas-alahad-w-gmah-khtam-al-w-ykwlwn-ma-ynasb-kdys-alywm-thm-alrba-a-97` | مطابق |
| 6 | الأحاد و السبوت و جمعة ختام الصوم | `03-kdas-alahad-w-gmah-khtam-al-almhyr-149` | مطابق |
| 7 | برمون عيد الميلاد | `03-kdas-brmwn-ayd-almylad-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 8 | برمون عيد الميلاد | `03-kdas-brmwn-ayd-almylad-mkdmh-albwls-kbtya-100` | مطابق |
| 9 | عيد الميلاد | `05-kdas-ayd-almylad-almgyd-bda-kdas-alklmh-kdas-almwawzyn-2` | مطابق |
| 10 | عيد الميلاد | `05-kdas-ayd-almylad-almgyd-w-atha-kan-alaskf-hadra-ydaf-alaty-100` | مطابق |
| 11 | من عيد الميلاد لعيد الختان | `03-kdas-mn-ayd-almylad-layd-al-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 12 | من عيد الميلاد لعيد الختان | `03-kdas-mn-ayd-almylad-layd-al-lhn-taa-shwry-fa-ayam-alaftar-84` | مطابق |
| 13 | عيد الختان 6 طوبه | `03-kdas-ayd-alkhtan-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 14 | عيد الختان 6 طوبه | `03-kdas-ayd-alkhtan-lhn-by-ahmwt-ghar-alkbyr-yrtl-fa-hdwr-al-113` | مطابق |
| 15 | برمون عيد الغطاس | `03-kdas-brmwn-ayd-alghtas-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 16 | برمون عيد الغطاس | `03-kdas-brmwn-ayd-alghtas-mkdmh-albwls-kbtya-100` | مطابق |
| 17 | عيد الغطاس | `06-kdas-ayd-alghtas-almgyd-bda-kdas-alklmh-kdas-almwawzyn-2` | مطابق |
| 18 | عيد الغطاس | `06-kdas-ayd-alghtas-almgyd-lhn-alfdaylyrtl-fa-hdwr-alaskf-121` | مطابق |
| 19 | عيد عرس قانا الجليل 13 طوبه | `03-kdas-ayd-ars-kana-alglyl-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 20 | عيد عرس قانا الجليل 13 طوبه | `03-kdas-ayd-ars-kana-alglyl-thm-khtam-albwls-kbtya-102` | مطابق |
| 21 | الصوم الكبير و صوم نينوى | `03-kdas-alahad-w-gmah-khtam-al-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 22 | الصوم الكبير و صوم نينوى | `03-kdas-alahad-w-gmah-khtam-al-w-ykwlwn-ma-ynasb-kdys-alywm-thm-ykhtmwn-184` | مطابق |
| 23 | عيد دخول المسيح الهيكل 8 أمشير | `03-kdas-ayd-dkhwl-almsyh-alhyk-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 24 | عيد دخول المسيح الهيكل 8 أمشير | `03-kdas-ayd-dkhwl-almsyh-alhyk-mkdmh-albwls-kbtya-100` | مطابق |
| 25 | عيد البشارة 29 برمهات | `03-kdas-ayd-albsharh-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 26 | عيد البشارة 29 برمهات | `03-kdas-ayd-albsharh-thm-khtam-albwls-kbtya-103` | مطابق |
| 27 | عيد القيامة | `03-alkdas-ayd-alkyamh-almgyd-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 28 | عيد القيامة | `03-alkdas-ayd-alkyamh-almgyd-lhn-ywnany-yrtl-fa-hdwr-alaskf-123` | مطابق |
| 29 | الخماسين حتى عيد الصعود | `03-kdas-alkhmasyn-almkdsh-hta-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 30 | الخماسين حتى عيد الصعود | `03-kdas-alkhmasyn-almkdsh-hta-lhn-ya-kl-alsfwf-158` | مطابق |
| 31 | عيد الصعود إلى العنصرة | `03-kdas-ayd-alsawd-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 32 | عيد الصعود إلى العنصرة | `03-kdas-ayd-alsawd-lhn-akhrstws-anysta-alsghyr-194` | مطابق |
| 33 | عيد العنصرة و صلاة السجدة | `03-kdas-ayd-alansrh-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 34 | عيد العنصرة و صلاة السجدة | `03-kdas-ayd-alansrh-thm-ykml-alshmas-altfsyr-ballghh-alarbyh-143` | مطابق |
| 35 | عيد دخول المسيح أرض مصر 24 بشنس | `03-kdas-dkhwl-almsyh-ard-msr-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 36 | عيد دخول المسيح أرض مصر 24 بشنس | `03-kdas-dkhwl-almsyh-ard-msr-mkdmh-albwls-kbtya-100` | مطابق |
| 37 | عيد الرسل | `04-alkdas-ayd-alrsl-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 38 | عيد الرسل | `04-alkdas-ayd-alrsl-lhn-ywnany-yrtl-fa-hdwr-alaskf-118` | مطابق |
| 39 | عيد التجلى | `03-kdas-ayd-altgly-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 40 | عيد التجلى | `03-kdas-ayd-altgly-thm-khtam-albwls-kbtya-102` | مطابق |
| 41 | تذكار البشارة و الميلاد و القيامة 29 من كل شهر قبطي عدا طوبة و أمشير | `03-kdas-29-mn-kl-shhr-kbty-lhn-albrkh-yrtl-kbl-slah-alswaayand-artd-2` | مطابق |
| 42 | تذكار البشارة و الميلاد و القيامة 29 من كل شهر قبطي عدا طوبة و أمشير | `03-kdas-29-mn-kl-shhr-kbty-lhn-ta-shwry-fy-ayam-alaswam-81` | مطابق |
| 43 | عيد الصعود (ppt) | `03-kdas-ayd-alsawd-1-155` | مطابق |
| 44 | عيد الصعود (ppt) | `03-kdas-ayd-alsawd-alkds-almhya-almsawa-lk-alan-w-kl-awan-222` | مطابق |
| 45 | عيد الصعود (ppt) | `03-kdas-ayd-alsawd-almrd-141` | مطابق |
| 46 | عيد الصعود (ppt) | `03-kdas-ayd-alsawd-almzmwr-24-9-10-225` | مطابق |
| 47 | عيد النيروز إلى 16 توت | `03-kdas-ayd-alnyrwz-thlyl-alkhdam-71` | مطابق |
| 48 | عيد الصليب | `03-kdas-ayd-alslyb-mkdmh-albwls-kbtya-103` | مطابق |
| 49 | الأحاد و السبوت و جمعة ختام الصوم | `03-kdas-alahad-w-gmah-khtam-al-althlath-tkdysat-155` | مطابق |
| 50 | برمون عيد الميلاد | `03-kdas-brmwn-ayd-almylad-lhn-taa-shwry-fa-ayam-alaftar-81` | مطابق |
| 51 | عيد الميلاد | `05-kdas-ayd-almylad-almgyd-thm-khtam-albwls-kbtya-90` | مطابق |
| 52 | من عيد الميلاد لعيد الختان | `03-kdas-mn-ayd-almylad-layd-al-ykml-alshab-82` | مطابق |
| 53 | عيد الختان 6 طوبه | `03-kdas-ayd-alkhtan-w-ykwlwn-ma-ynasb-kdys-alywm-thm-alrba-a-100` | مطابق |
| 54 | برمون عيد الغطاس | `03-kdas-brmwn-ayd-alghtas-lhn-taa-shwry-fa-ayam-alaftar-81` | مطابق |
| 55 | عيد الغطاس | `06-kdas-ayd-alghtas-almgyd-thm-khtam-albwls-kbtya-90` | مطابق |
| 56 | عيد عرس قانا الجليل 13 طوبه | `03-kdas-ayd-ars-kana-alglyl-lhn-alhytynyat-82` | مطابق |
| 57 | الصوم الكبير و صوم نينوى | `03-kdas-alahad-w-gmah-khtam-al-mrd-angyl-ahad-wsbwt-alswm-alkbyr-182` | مطابق |
| 58 | عيد دخول المسيح الهيكل 8 أمشير | `03-kdas-ayd-dkhwl-almsyh-alhyk-lhn-alhytynyat-82` | مطابق |
| 59 | عيد البشارة 29 برمهات | `03-kdas-ayd-albsharh-lhn-ta-shwry-fy-ayam-alaswam-81` | مطابق |
| 60 | عيد القيامة | `03-alkdas-ayd-alkyamh-almgyd-alalhan-alta-trtl-fa-hdwr-alaskfbad-kraa-110` | مطابق |
| 61 | الخماسين حتى عيد الصعود | `03-kdas-alkhmasyn-almkdsh-hta-lhn-ta-shwry-fy-ayam-alaswam-87` | مطابق |
| 62 | عيد الصعود إلى العنصرة | `03-kdas-ayd-alsawd-lhn-twn-thyna-196` | مطابق |
| 63 | عيد العنصرة و صلاة السجدة | `03-kdas-ayd-alansrh-lhn-ywnany-yrtl-fa-hdwr-alaskf-119` | مطابق |
| 64 | عيد دخول المسيح أرض مصر 24 بشنس | `03-kdas-dkhwl-almsyh-ard-msr-lhn-alhytynyat-82` | مطابق |
| 65 | عيد الرسل | `04-alkdas-ayd-alrsl-aw-yrtl-rba-wahd-mgma-llarbah-shhdaa-alm-89` | مطابق |
| 66 | عيد التجلى | `03-kdas-ayd-altgly-lhn-alhytynyat-82` | مطابق |
| 67 | تذكار البشارة و الميلاد و القيامة 29 من كل شهر قبطي عدا طوبة و أمشير | `03-kdas-29-mn-kl-shhr-kbty-ykml-alshab-78` | مطابق |

**عدد الوحدات اللي اختلفت: ٠ من ٦٧.**

### ٣. اللي اتصلّح بعد الفحص

- **١٣٤ خلية** كانت متسجّلة تعريب وهي عربي فصيح (إشارات طقس زي «ثم يسجد الكاهن الخديم قدام باب المذبح…» و«و أثناء ذلك يصلي الكاهن»). دي خلايا ملهاش قبطي جانبها فماكانش فيه دليل تشابه، والتصنيف اتعمل بخريطة العمود. اتصلّحت بـ`tools/content/fix_arabic_labels.py` (اختبار لغة: ≥٣٠٪ كلمات وظيفية/معرفة عربية و≥٥ كلمات) واتعاد الترقية.
- **٤١ خلية** رصدها مقياس التشابه كحالات شاذة، واتقروا كلهم بالعين وكلهم سليمين: «توتيه آليثوس» و«كيريه ليسون» و«إبصالموس تو داڤيد» يوناني/قبطي منقول في عمود الترجمة زي ما الديك حاططه، و«هلليلويا» عربي بقاعدة العمود، و«الليلويا» تعريب.
- **٣٢٤ خلية** في عمود الترجمة فيها عبارة قبطية بين قوسين جوه إشارة عربية (زي «ختام اللحن (إڤ إيه إي إهري)»). سيبتها في مكانها لأنها إشارة عربية الديك كتبها كده، مش تعريب خالص.

