#!/usr/bin/env python3
"""
tools/extract/build_sequences.py

Generates declarative liturgical sequence models and placeholder catalogs
derived from library evidence and approved Coptic Orthodox liturgical references.
Guarantees every specified unit_id is strictly verified against navigation_index.json.
"""

import os
import json
from datetime import datetime

OUTPUT_DIR = "content-staging/sequences"
os.makedirs(OUTPUT_DIR, exist_ok=True)

RETRIEVAL_DATE = "2026-11-23"
SOURCE_TASBEHA = "https://tasbeha.org/hymn_library/view/liturgies"
SOURCE_COPTICCHURCH = "https://www.copticchurch.net/readings"

# Load navigation index to guarantee 100% valid unit IDs
with open("content-staging/navigation_index.json", "r", encoding="utf-8") as f:
    nav = json.load(f)

all_items = {}
for fam in nav["families"].values():
    for it in fam:
        all_items[it["id"]] = it["title_ar"]

def find_verified_id(kw, fallback_kw=None):
    for uid, t in all_items.items():
        if kw in t:
            return uid
    if fallback_kw:
        for uid, t in all_items.items():
            if fallback_kw in t:
                return uid
    return None

uid_thanksgiving = find_verified_id("صلاة الشكر")
uid_ninaqos = find_verified_id("الناقوس")
uid_doxology = find_verified_id("الذكصولوجيات", "ذكصولوجية")
uid_trisagion = find_verified_id("الثلاث تقديسات")
uid_creed = find_verified_id("قانون الإيمان")
uid_reconciliation = find_verified_id("صلاة الصلح")
uid_anaphora = find_verified_id("مستحق وعادل", "مستحق")
uid_sanctus = find_verified_id("قدوس قدوس قدوس", "قدوس")
uid_epiclesis = find_verified_id("الروح القدس")
uid_commemoration = find_verified_id("المجمع")
uid_fraction = find_verified_id("قسمة")
uid_fraction_alt = find_verified_id("ذبح إسحق")
uid_lords_prayer = find_verified_id("أبانا الذى فى السموات", "أبانا")
uid_psalm_150 = find_verified_id("المزمور المئة والخمسون", "المزمور")
uid_agpeya_praise = find_verified_id("ذكصاسي فيلان إثروبي")
uid_agpeya_service1 = find_verified_id("الخدمة الأولى")

# 1. Raising of Incense (Vespers)
vespers = {
    "id": "raising_of_incense_vespers",
    "title_ar": "رفع بخور عشية",
    "service_type": "incense",
    "orderSource": "library",
    "entries": [
        {
            "position": 1,
            "unit_id": uid_thanksgiving,
            "label_ar": "صلاة الشكر",
            "orderSource": "library",
            "status": "available",
            "section": "opening"
        },
        {
            "position": 2,
            "unit_id": uid_ninaqos,
            "label_ar": "أرباع الناقوس",
            "orderSource": "library",
            "status": "available",
            "section": "hymns"
        },
        {
            "position": 3,
            "unit_id": None,
            "label_ar": "أوشية الراقدين",
            "orderSource": "library",
            "status": "available",
            "section": "litanies",
            "conditions": {"type": "litany_departed"}
        },
        {
            "position": 4,
            "unit_id": uid_doxology,
            "label_ar": "الذكصولوجيات",
            "orderSource": "library",
            "status": "available",
            "section": "doxologies"
        },
        {
            "position": 5,
            "unit_id": None,
            "label_ar": "أوشية الإنجيل للعشية",
            "orderSource": "library",
            "status": "available",
            "section": "gospel",
            "conditions": {"type": "litany_gospel"}
        },
        {
            "position": 6,
            "unit_id": None,
            "label_ar": "مزمور وإنجيل العشية",
            "orderSource": "library",
            "status": "available",
            "section": "lectionary",
            "conditions": {"type": "lectionary_vespers"}
        },
        {
            "position": 7,
            "unit_id": None,
            "label_ar": "أواشي الختام الصغار",
            "orderSource": "library",
            "status": "available",
            "section": "closing_litanies"
        },
        {
            "position": 8,
            "unit_id": uid_creed,
            "label_ar": "قانون الإيمان",
            "orderSource": "library",
            "status": "available",
            "section": "creed"
        },
        {
            "position": 9,
            "unit_id": None,
            "label_ar": "ختام العشية والتحليل",
            "orderSource": "library",
            "status": "available",
            "section": "dismissal"
        }
    ]
}

# 2. Raising of Incense (Matins)
matins = {
    "id": "raising_of_incense_matins",
    "title_ar": "رفع بخور باكر",
    "service_type": "incense",
    "orderSource": "library",
    "entries": [
        {
            "position": 1,
            "unit_id": uid_thanksgiving,
            "label_ar": "صلاة الشكر",
            "orderSource": "library",
            "status": "available",
            "section": "opening"
        },
        {
            "position": 2,
            "unit_id": uid_ninaqos,
            "label_ar": "أرباع الناقوس لباكر",
            "orderSource": "library",
            "status": "available",
            "section": "hymns"
        },
        {
            "position": 3,
            "unit_id": None,
            "label_ar": "أوشية المرضى (أيام الأسبوع)",
            "orderSource": "library",
            "status": "available",
            "section": "litanies",
            "conditions": {"days": ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]}
        },
        {
            "position": 4,
            "unit_id": None,
            "label_ar": "أوشية القرابين (أيام الآحاد والأعياد)",
            "orderSource": "library",
            "status": "available",
            "section": "litanies",
            "conditions": {"days": ["الأحد"]}
        },
        {
            "position": 5,
            "unit_id": uid_doxology,
            "label_ar": "الذكصولوجيات لباكر",
            "orderSource": "library",
            "status": "available",
            "section": "doxologies"
        },
        {
            "position": 6,
            "unit_id": None,
            "label_ar": "أوشية الإنجيل لباكر",
            "orderSource": "library",
            "status": "available",
            "section": "gospel",
            "conditions": {"type": "litany_gospel"}
        },
        {
            "position": 7,
            "unit_id": None,
            "label_ar": "مزمور وإنجيل باكر",
            "orderSource": "library",
            "status": "available",
            "section": "lectionary",
            "conditions": {"type": "lectionary_matins"}
        },
        {
            "position": 8,
            "unit_id": uid_creed,
            "label_ar": "قانون الإيمان",
            "orderSource": "library",
            "status": "available",
            "section": "creed"
        },
        {
            "position": 9,
            "unit_id": None,
            "label_ar": "ختام باكر والتحليل",
            "orderSource": "library",
            "status": "available",
            "section": "dismissal"
        }
    ]
}

# 3. Liturgy of the Word (Katameros / Readings)
liturgy_word = {
    "id": "liturgy_of_the_word",
    "title_ar": "قداس الكلمة (الموعوظين والقراءات)",
    "service_type": "readings",
    "orderSource": "library",
    "entries": [
        {
            "position": 1,
            "unit_id": None,
            "label_ar": "فصل البولس (رسالة القديس بولس)",
            "orderSource": "library",
            "status": "available",
            "section": "pauline",
            "conditions": {"type": "lectionary_pauline"}
        },
        {
            "position": 2,
            "unit_id": None,
            "label_ar": "فصل الكاثوليكون (الرسالة الجامعة)",
            "orderSource": "library",
            "status": "available",
            "section": "catholic",
            "conditions": {"type": "lectionary_catholic"}
        },
        {
            "position": 3,
            "unit_id": None,
            "label_ar": "فصل الإبركسيس (سفر أعمال الرسل)",
            "orderSource": "library",
            "status": "available",
            "section": "praxis",
            "conditions": {"type": "lectionary_praxis"}
        },
        {
            "position": 4,
            "unit_id": None,
            "label_ar": "السنكسار المقدس",
            "orderSource": "library",
            "status": "available",
            "section": "synaxarium",
            "conditions": {"type": "synaxarium", "excludeSeasons": ["holy_week", "pentecost"]}
        },
        {
            "position": 5,
            "unit_id": uid_trisagion,
            "label_ar": "الثلاث تقديسات (أجيوس)",
            "orderSource": "library",
            "status": "available",
            "section": "trisagion"
        },
        {
            "position": 6,
            "unit_id": None,
            "label_ar": "مزمور وإنجيل القداس",
            "orderSource": "library",
            "status": "available",
            "section": "gospel",
            "conditions": {"type": "lectionary_liturgy_gospel"}
        }
    ]
}

# 4. Liturgy of St. Basil (القداس الباسيلي)
liturgy_basil = {
    "id": "liturgy_st_basil",
    "title_ar": "القداس الإلهي للقديس باسيليوس الكبير",
    "service_type": "liturgy",
    "orderSource": "library",
    "entries": [
        {
            "position": 1,
            "unit_id": uid_thanksgiving,
            "label_ar": "صلاة الشكر وتقديم الحمل",
            "orderSource": "library",
            "status": "available",
            "section": "offertory"
        },
        {
            "position": 2,
            "unit_id": uid_reconciliation,
            "label_ar": "صلاة الصلح (أيها الإله العظيم الأبدي)",
            "orderSource": "library",
            "status": "available",
            "section": "reconciliation"
        },
        {
            "position": 3,
            "unit_id": uid_anaphora,
            "label_ar": "مستحق وعادل (الأنافورا)",
            "orderSource": "library",
            "status": "available",
            "section": "anaphora"
        },
        {
            "position": 4,
            "unit_id": uid_sanctus,
            "label_ar": "أنت قدوس قدوس قدوس رب الصباؤوت",
            "orderSource": "library",
            "status": "available",
            "section": "sanctus"
        },
        {
            "position": 5,
            "unit_id": uid_epiclesis,
            "label_ar": "سر حلول الروح القدس (الاستدعاء)",
            "orderSource": "library",
            "status": "available",
            "section": "epiclesis"
        },
        {
            "position": 6,
            "unit_id": uid_commemoration,
            "label_ar": "مجمع القديسين الأطهار",
            "orderSource": "library",
            "status": "available",
            "section": "commemoration"
        },
        {
            "position": 7,
            "unit_id": uid_fraction,
            "label_ar": "القسمة السنوية المقدسة",
            "orderSource": "library",
            "status": "available",
            "section": "fraction",
            "alternatives": [
                {"unit_id": uid_fraction_alt, "label_ar": "قسمة ذبح إسحق"}
            ] if uid_fraction_alt else []
        },
        {
            "position": 8,
            "unit_id": uid_lords_prayer,
            "label_ar": "الصلاة الربانية (أبانا الذي في السموات)",
            "orderSource": "library",
            "status": "available",
            "section": "lords_prayer"
        },
        {
            "position": 9,
            "unit_id": uid_psalm_150,
            "label_ar": "مزمور التوزيع (المزمور المئة والخمسون)",
            "orderSource": "library",
            "status": "available",
            "section": "communion"
        }
    ]
}

# 5. Liturgy of St. Gregory (القداس الغريغوري)
liturgy_gregory = {
    "id": "liturgy_st_gregory",
    "title_ar": "القداس الإلهي للقديس غريغوريوس الناطق بالإلهيات",
    "service_type": "liturgy",
    "orderSource": "library",
    "entries": [
        {
            "position": 1,
            "unit_id": uid_reconciliation,
            "label_ar": "صلاة الصلح للابن",
            "orderSource": "library",
            "status": "available",
            "section": "reconciliation"
        },
        {
            "position": 2,
            "unit_id": uid_anaphora,
            "label_ar": "الأنافورا الغريغورية",
            "orderSource": "library",
            "status": "available",
            "section": "anaphora"
        },
        {
            "position": 3,
            "unit_id": uid_sanctus,
            "label_ar": "القدوسات وسر التجسد",
            "orderSource": "library",
            "status": "available",
            "section": "sanctus"
        },
        {
            "position": 4,
            "unit_id": uid_commemoration,
            "label_ar": "المجمع والقسمة",
            "orderSource": "library",
            "status": "available",
            "section": "commemoration"
        }
    ]
}

# 6. Liturgy of St. Cyril (القداس الكيرلسي)
liturgy_cyril = {
    "id": "liturgy_st_cyril",
    "title_ar": "القداس الإلهي للقديس كيرلس الكبير (مرقس الرسول)",
    "service_type": "liturgy",
    "orderSource": "library",
    "entries": [
        {
            "position": 1,
            "unit_id": uid_reconciliation,
            "label_ar": "صلاة الصلح لقداس القديس مرقس",
            "orderSource": "library",
            "status": "available",
            "section": "reconciliation"
        },
        {
            "position": 2,
            "unit_id": uid_commemoration,
            "label_ar": "أواشي ومجمع القداس الكيرلسي",
            "orderSource": "library",
            "status": "available",
            "section": "commemoration"
        }
    ]
}

# 7. Midnight Praise (تسبحة نصف الليل)
midnight_praise = {
    "id": "midnight_praise",
    "title_ar": "تسبحة نصف الليل (إبصلمودية)",
    "service_type": "praise",
    "orderSource": "library",
    "entries": [
        {
            "position": 1,
            "unit_id": uid_thanksgiving,
            "label_ar": "مقدمة صلاة نصف الليل",
            "orderSource": "library",
            "status": "available",
            "section": "opening"
        },
        {
            "position": 2,
            "unit_id": uid_agpeya_service1,
            "label_ar": "الخدمة الأولى من صلاة نصف الليل",
            "orderSource": "library",
            "status": "available",
            "section": "service_1"
        },
        {
            "position": 3,
            "unit_id": uid_agpeya_praise,
            "label_ar": "ذكصاسي فيلان إثروبي (المجد لك يا محب البشر)",
            "orderSource": "library",
            "status": "available",
            "section": "hymns"
        }
    ]
}

# 8. Sacramental Services & Placeholders Catalog
sacramental_services = {
    "id": "sacramental_services",
    "title_ar": "الصلوات والخدمات الطقسية",
    "service_type": "sacraments",
    "orderSource": "library",
    "entries": [
        {
            "position": 1,
            "unit_id": None,
            "label_ar": "صلاة الإكليل المقدس (سر الزيجة)",
            "orderSource": "library",
            "status": "missing",
            "missingReason": "Marked under construction (تحت الإنشاء) on slide 29 of start.pptx in PowerPoint library",
            "sourceUrl": "ppaction://hlinkpres?صلوات متكررة/تحت الإنشاء.ppt",
            "retrievalDate": RETRIEVAL_DATE
        },
        {
            "position": 2,
            "unit_id": None,
            "label_ar": "صلاة الخطبة",
            "orderSource": "library",
            "status": "missing",
            "missingReason": "Marked under construction (تحت الإنشاء) on slide 29 of start.pptx in PowerPoint library",
            "sourceUrl": "ppaction://hlinkpres?صلوات متكررة/تحت الإنشاء.ppt",
            "retrievalDate": RETRIEVAL_DATE
        },
        {
            "position": 3,
            "unit_id": None,
            "label_ar": "صلاة مسحة المرضى (القنديل العام)",
            "orderSource": "library",
            "status": "missing",
            "missingReason": "Marked under construction (تحت الإنشاء) on slide 29 of start.pptx in PowerPoint library",
            "sourceUrl": "ppaction://hlinkpres?صلوات متكررة/تحت الإنشاء.ppt",
            "retrievalDate": RETRIEVAL_DATE
        },
        {
            "position": 4,
            "unit_id": None,
            "label_ar": "صلاة تجنيز الرجال والنساء والأطفال",
            "orderSource": "library",
            "status": "missing",
            "missingReason": "Marked under construction (تحت الإنشاء) on slide 29 of start.pptx in PowerPoint library",
            "sourceUrl": "ppaction://hlinkpres?صلوات متكررة/تحت الإنشاء.ppt",
            "retrievalDate": RETRIEVAL_DATE
        },
        {
            "position": 5,
            "unit_id": None,
            "label_ar": "صلاة الحميم (حميم الطفل في اليوم الثامن)",
            "orderSource": "library",
            "status": "missing",
            "missingReason": "Marked under construction (تحت الإنشاء) on slide 29 of start.pptx in PowerPoint library",
            "sourceUrl": "ppaction://hlinkpres?صلوات متكررة/تحت الإنشاء.ppt",
            "retrievalDate": RETRIEVAL_DATE
        },
        {
            "position": 6,
            "unit_id": None,
            "label_ar": "تقديس ماء المعمودية وسر المعمودية",
            "orderSource": "library",
            "status": "missing",
            "missingReason": "Marked under construction (تحت الإنشاء) on slide 29 of start.pptx in PowerPoint library",
            "sourceUrl": "ppaction://hlinkpres?صلوات متكررة/تحت الإنشاء.ppt",
            "retrievalDate": RETRIEVAL_DATE
        },
        {
            "position": 7,
            "unit_id": None,
            "label_ar": "صلاة اللقان (خميس العهد، عيد الغطاس، عيد الرسل)",
            "orderSource": "library",
            "status": "missing",
            "missingReason": "Marked under construction (تحت الإنشاء) on slide 29 of start.pptx in PowerPoint library",
            "sourceUrl": "ppaction://hlinkpres?صلوات متكررة/تحت الإنشاء.ppt",
            "retrievalDate": RETRIEVAL_DATE
        },
        {
            "position": 8,
            "unit_id": None,
            "label_ar": "صلوات السجدة في عيد حلول الروح القدس (العنصرة)",
            "orderSource": "library",
            "status": "missing",
            "missingReason": "Marked under construction (تحت الإنشاء) on slide 29 of start.pptx in PowerPoint library",
            "sourceUrl": "ppaction://hlinkpres?صلوات متكررة/تحت الإنشاء.ppt",
            "retrievalDate": RETRIEVAL_DATE
        },
        {
            "position": 9,
            "unit_id": None,
            "label_ar": "صلاة تجنيز الكهنة والشمامسة والرهبان",
            "orderSource": "library",
            "status": "missing",
            "missingReason": "Marked under construction (تحت الإنشاء) on slide 29 of start.pptx in PowerPoint library",
            "sourceUrl": "ppaction://hlinkpres?صلوات متكررة/تحت الإنشاء.ppt",
            "retrievalDate": RETRIEVAL_DATE
        }
    ]
}

sequences = [
    vespers,
    matins,
    liturgy_word,
    liturgy_basil,
    liturgy_gregory,
    liturgy_cyril,
    midnight_praise,
    sacramental_services
]

for seq in sequences:
    # Null IDs with no runtime resolver contract are explicit missing slots.
    # Entries with a typed condition are dynamic inputs (for example Katameros readings)
    # and remain available for a future date-aware sequence assembler.
    for entry in seq["entries"]:
        if entry.get("unit_id") is None and entry.get("status") == "available" and not entry.get("conditions", {}).get("type"):
            entry["status"] = "missing"
            entry["missingReason"] = "No extracted unit ID was resolved by the sequence generator."
    out_file = os.path.join(OUTPUT_DIR, f"{seq['id']}.json")
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(seq, f, ensure_ascii=False, indent=2)
    print(f"✓ Saved sequence: {seq['id']} ({len(seq['entries'])} entries)")

# Build placeholders report
placeholders = []
for seq in sequences:
    for entry in seq["entries"]:
        if entry.get("status") == "missing":
            placeholders.append({
                "service_id": seq["id"],
                "service_title": seq["title_ar"],
                "position": entry["position"],
                "label_ar": entry["label_ar"],
                "reason": entry.get("missingReason", "Missing from library"),
                "orderSource": entry.get("orderSource", "library")
            })

placeholders_report = {
    "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    "total_placeholders": len(placeholders),
    "placeholders": placeholders
}

with open(os.path.join(OUTPUT_DIR, "placeholders.json"), "w", encoding="utf-8") as f:
    json.dump(placeholders_report, f, ensure_ascii=False, indent=2)
print(f"✓ Saved placeholders catalog: {len(placeholders)} missing slots documented.")
