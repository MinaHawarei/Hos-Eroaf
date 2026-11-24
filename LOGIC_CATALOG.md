# Legacy Logic Catalog

Reference: `/mnt/MINA/projects/Hos_Erof2/New folder/Hos_Eroaf`. Line numbers below refer to the read-only PHP/React source as inspected on 2026-11-24. This is the behavior catalog for the legacy services and the Electron migration baseline; the full per-file UI audit and exhaustive presentation comparison are still open and listed in `BLOCKERS.md`.

## Day selection and calendar

| User action / input | Legacy decision and output | Source |
|---|---|---|
| Open dashboard; optional `?day=YYYY-MM-DD` | Parse the query date or use today. Set the chosen date's time from current time; on any parse exception use now. Resolve a second date advanced by one day at hour >=18. Display Gregorian date/day for the unadvanced date, while Coptic date, season, and dayKey come from the advanced date. dayKey is the Coptic day index. | `app/Http/Controllers/DashboardController.php:17-51` |
| Resolve Gregorian date | Mutates Carbon to start of day; converts Gregorian date to JDN, subtracts epoch 1825030, partitions 1461-day cycles into 365/365/365/366, then converts 30-day months and Nasie. Index is `(month-1)*30+day`, except month 13 starts at 360. A DB ReadingDay match contributes sections in ReadingSection `order`, filtered to sections with count >0. | `app/Services/ReadingResolverService.php:37-103,105-145` |
| Determine season | Compute Orthodox Easter by `(19*y%19, y%4, y%7)`, `ra=(19a+15)%30`, `rb=(2b+4c+6ra+6)%7`, March/April Julian date plus 13 days. If date >= Easter, offsets 0–49 => Pentecost; offset >=50 through July 12 => Apostles fast. Before Easter, absolute offsets 1–6 => Holy Week, 7–55 => Great Lent, 67–69 => Jonah fast. Otherwise Nov 25 onward, December, Jan 1–6 => Nativity fast; Jan 7 => `advent`; else annual. | `app/Services/ReadingResolverService.php:147-240` |
| Season label | `annual=السنوي`, `great_lent=الصوم الكبير`, `holy_week=أسبوع الآلام`, `easter=عيد القيامة`, `pentecost=الخماسين المقدسة`, `jonah_fast=صوم يونان`, `apostles_fast=صوم الرسل`, `nativity_fast=صوم الميلاد`, `advent=عيدالميلاد`; unknown label falls back to annual. The `easter` branch is unreachable in `determineSeason`: Easter itself takes the `date >= easter` Pentecost branch. | `app/Services/ReadingResolverService.php:23-33,180-240` |

### Day-kind decision table

The resolver does not classify fixed or movable feasts and does not switch ordinary readings by weekday. Its date-kind behavior is only this season computation. Liturgy additionally applies the weekday/fast hymn override below.

| Kind / date condition | Season | Liturgy override |
|---|---|---|
| Easter day through +49 days | `pentecost` | Pentecost config; no fasting-season alleluia override |
| Easter +50 through July 12 | `apostles_fast` | Annual config; alleluia variant depends on Wednesday/Friday |
| 1–6 days before Easter | `holy_week` | Annual config; lectionary service skips synaxarium insertion |
| 7–55 days before Easter | `great_lent` | Annual config; Sunday or Wednesday/Friday selects `الليلويا جي افمفئي`, other Great Lent days `الليلويا إي إ` |
| 67–69 days before Easter | `jonah_fast` | Annual config; Wednesday/Friday fasting alleluia, otherwise other fasting alleluia |
| Nov 25–Dec 31; Jan 1–6 | `nativity_fast` | Annual config; Wednesday/Friday fasting alleluia, otherwise other fasting alleluia |
| Jan 7 | `advent` | Annual config; no fast override |
| All other dates | `annual` | Annual config |
| Explicit `easter` input | Not produced by the resolver | Config falls back to annual file if no `liturgy.easter` config exists |

No PHP day-of-week rule selects a separate `kind X` Katameros file. Old UI mode query parameters do not create service ordering in `ReadingResolverService`.

## Katameros / lectionary

The legacy content lookup is based on `storage/content/lectionary/{day padded to 3 digits}.json`. For Holy Week it first checks `lectionary/holy_week.json`, choosing key `$day` then the padded key; only if that combined file is absent does it check `lectionary/holy_week/{padded}.json`. Falsey/missing Holy Week data falls through to the ordinary numbered file. If still falsey but `lectionary/synaxarium/{padded}.json` exists, it creates an empty-day/style-1 reading shell. Otherwise it returns null. Existing embedded `synaxarium` data is removed. A separate synaxarium JSON is added for all seasons except Pentecost and Holy Week; its `content` is split on newline, trimmed, falsey lines filtered/reindexed, and labeled `السنكسار` with verbal Coptic-date intonation. A missing/invalid synaxarium file adds nothing. (`app/Services/ContentService.php:24-99`.)

Presentation fallback: when the main lectionary lookup is falsey, the controller retries the numbered synaxarium file directly and, if valid, makes a one-section synaxarium-only deck. If no data exists, it renders an empty deck with configured default font size. Errors are logged and redirect home. (`app/Http/Controllers/PresentationController.php:15-83`.)

For each JSON section in source order, array items are normalized to reading objects, assembled into language lines, empty-line readings removed, then flattened to slides in section/readings order. Section code and title are retained; intonation, conclusion, style, `text_ar`, `text_ar_co`, and `text_co` flow through. The default presentation body font size is 28 (`config/presentation.php:14`; controller fallback at `PresentationController.php:61-69,113-121`).

## Divine Liturgy assembly

The controller defaults season to `annual`, dayKey to integer 0, dayName to empty. Church settings come from `church_settings` cookie: defaults are Pope `تواضروس الثاني`, patron `العذراء مريم`, no diocesan bishop, and empty visiting bishops. If diocesan bishop `DefNoun` is exactly `ان`, a trailing space is added; an exception clears that bishop. Variable defaults include bishop role `أسقف`, Coptic role `أبيسكوبوس`, DefNoun `ان`, and empty bishop name. (`app/Http/Controllers/PresentationController.php:135-180`.)

`ContentService.getLiturgy` iterates config insertion order. Lectionary entries fetch the corresponding section key and append each item. Any other array is an alternatives list: each existing, truthy JSON is variable-substituted; missing/invalid candidates are skipped; the first loaded title/style supplies section metadata; section omitted if no alternatives loaded; first alternative active. Scalar entries load one liturgy JSON and use file code or config key. Missing/invalid files are skipped. If no sections remain it returns null, and the controller falls back to lectionary when available. (`app/Services/ContentService.php:143-262`.)

Annual and Pentecost configs are literal insertion-ordered PHP arrays: `config/liturgy/annual.php:3-115` and `config/liturgy/pentecost.php:3-129`. Pentecost adds its own readings and hymns and changes several values/alternatives (including `esbasmos_adam`, `asbasmos_wates`, and `el_qisma`). The config service chooses the requested season file when truthy, otherwise annual. It changes `aliloia_fay_be` only when that key is set: Great Lent Sunday and Wednesday/Friday in fasting seasons use `الليلويا جي افمفئي`; other days in fasting seasons use `الليلويا إي إ`. Fasting seasons are Apostles, Nativity, Jonah, and Great Lent; fasting weekdays are Wednesday and Friday. (`app/Services/LiturgyConfigService.php:10-41`.)

Every loaded ordinary section becomes a single reading with built lines. Alternative sections expose the alternatives and default active index 0. Empty reading lines suppress slides; an alternative section is suppressed only when its first alternative has no lines. Slide order is section order. (`app/Http/Controllers/PresentationController.php:220-347`.)

## Search, reader, windows, settings, content manager

| Action | Legacy behavior / evidence |
|---|---|
| Search | Presentation search endpoint rejects empty query and query length below configured minimum with empty results; type is passed to `PresentationSearchService`. Service scans top-level JSON files in liturgy, then lectionary (excluding metadata keys `Day`, `style`, `seasonLabel`, `synaxarium`), then nested synaxarium, stopping at the limit (default 60). Liturgy and lectionary match assembled line text only (titles are display labels); synaxarium matches the complete content string. Arabic normalization removes tashkeel/tatweel and unifies hamza, ta marbuta and alef maksura. `src/core/search/ContentSearchService.ts`; old `PresentationController.php:358-390`; `PresentationSearchService.php:1-486`. |
| Reader/listening | Reader page is Inertia-rendered by ReaderController; listening endpoints normalize Arabic by removing tashkeel, unifying alef/ta marbuta/alef maksura, stripping punctuation and collapsing whitespace. `findBestMatch` returns no match for PHP-empty transcript; otherwise it selects the highest Levenshtein score and rejects scores below 0.2. PHP `levenshtein` compares UTF-8 bytes while `mb_strlen` counts characters, preserved in TS. Listening sessions smooth over the last three modes, retain last matched line, and persist for one hour in Laravel cache; Electron keeps the same state transitions in process memory. `ReaderController.php`; `Api/ListeningController.php`; `ListeningSessionService.php`; `TranscriptNormalizationService.php`; `TranscriptMatchingService.php`; `Stt/MockSttProvider.php`; current `src/core/stt/*`. |
| Mirror/chroma | Routes render dedicated mirror and chroma pages; Electron migration replaces browser routes with secondary windows and cross-window sync. `PresentationController.php:348-356`; `routes/web.php:20-23`. |
| Settings | Church settings update defaults/options from config and persist in the legacy cookie; Electron migration uses local settings storage. The settings page itself is ported; exact key-by-key parity needs follow-up comparison. `SettingsController.php`; `config/church.php`; `resources/js/pages/Settings.tsx`. |
| Content manager | Legacy lists files in the actual content folders and reads/writes named files. Electron uses IPC and a category whitelist, realpath/path checks, atomic writes, and manifest-backed userData seeding. `ContentManagerController.php`; Electron `contentManager.ts`. |
| Dashboard cards/actions | Legacy dashboard has Katameros, Divine Liturgy, Vespers incense, Agpeya, Psalms, and hymns actions; its card labels and links are restored from the Electron migration baseline. `resources/js/pages/Dashboard.tsx`; `DashboardController.php`. |

## Content paths and data model

Legacy services read `storage/content/lectionary/{NNN}.json`, optional `storage/content/lectionary/holy_week.json` or `holy_week/{NNN}.json`, `storage/content/lectionary/synaxarium/{NNN}.json`, and `storage/content/liturgy/{config filename}.json`. Search reads the same lectionary/liturgy/synaxarium roots. `ContentService.php:10-98,143-280`; `PresentationSearchService.php:11-13`.

Lectionary section names are data keys (including `vespers_psalm`, `vespers_gospel`, `matins_psalm`, `matins_gospel`, `pauline`, `catholic`, `praxis`, `synaxarium`, `liturgy_psalm`, `liturgy_gospel`). Reading objects carry `title_ar`, optional intonation/conclusion, and arrays `text_ar`, `text_ar_co`, `text_co`. Liturgy files carry title, style, code and ordered content blocks; the resulting view models carry sections, readings/alternatives, and slides with ordered lines. Line assembly is in `app/Support/ReadingLineAssembler.php`.

## Branch coverage status

The current TypeScript core was restored to migration baseline for date, config, resolver, assembler, and route behavior; this baseline is not yet proven function-for-function against all PHP branches. Branch-to-test traceability for every service, route, and UI condition is incomplete. Do not treat this document as an exhaustive specification until `BLOCKERS.md` items are closed.
