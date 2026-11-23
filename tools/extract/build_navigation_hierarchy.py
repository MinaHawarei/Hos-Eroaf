#!/usr/bin/env python3
"""Add explicit home groups and parent metadata to the staging navigation index."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STAGING = ROOT / "content-staging"
INDEX = STAGING / "navigation_index.json"
SEQUENCES = STAGING / "sequences"

GROUPS = [
    {"id": "divine-liturgy", "title_ar": "القداس الإلهي", "parent": None, "order": 1,
     "showOnHome": True, "families": ["liturgy"],
     "sequenceIds": ["liturgy_of_the_word", "liturgy_st_basil", "liturgy_st_gregory", "liturgy_st_cyril"],
     "evidence": "User instruction; legacy annual/pentecost LiturgyConfig and old presentation section flow."},
    {"id": "katameros", "title_ar": "القطمارس", "parent": None, "order": 2,
     "showOnHome": True, "families": ["readings_daily", "readings_sundays"], "sequenceIds": [],
     "evidence": "The library organizes daily and Sunday readings under the liturgical calendar."},
    {"id": "tasbeha", "title_ar": "التسبحة", "parent": None, "order": 3,
     "showOnHome": True, "families": ["hymns"], "sequenceIds": ["midnight_praise"],
     "evidence": "Root PPTX slide 7 links the annual praise menu, whose children are on slide 8."},
    {"id": "agpeya", "title_ar": "صلوات الأجبية", "parent": None, "order": 4,
     "showOnHome": True, "families": ["agpeya"], "sequenceIds": [],
     "evidence": "Dedicated legacy prayer pages and the separate Agpeya content family."},
    {"id": "liturgical-services", "title_ar": "الصلوات الليتورجية الموسمية", "parent": None, "order": 5,
     "showOnHome": True, "families": ["feasts"],
     "sequenceIds": ["raising_of_incense_vespers", "raising_of_incense_matins"],
     "evidence": "Root PPTX slide 7 links seasonal liturgical prayers; slide 9 onward lists feast service menus."},
]


def main():
    index = json.loads(INDEX.read_text(encoding="utf-8"))
    available_sequences = {path.stem for path in SEQUENCES.glob("*.json")}
    for group in GROUPS:
        group["sequenceIds"] = [sid for sid in group["sequenceIds"] if sid in available_sequences]
    family_parent = {family: group["id"] for group in GROUPS for family in group["families"]}
    for family, entries in index.get("families", {}).items():
        parent = family_parent.get(family)
        for order, entry in enumerate(entries, 1):
            entry["parent"] = parent
            entry["order"] = order
            entry["showOnHome"] = False
            if family in {"liturgy", "feasts", "hymns", "readings_daily", "readings_sundays"}:
                entry["orderEvidence"] = "existing family index order; PowerPoint conformance pending"
    index["schemaVersion"] = "2.0.0"
    index["groups"] = GROUPS
    index["hierarchyFlags"] = [
        {"reason": "family-unit-order-not-yet-verified-against-source-menu", "families": ["liturgy", "feasts", "hymns", "readings_daily", "readings_sundays"]}
    ]
    serialized = json.dumps(index, ensure_ascii=False, indent=2) + "\n"
    INDEX.write_text(serialized, encoding="utf-8", newline="\n")
    row_index = STAGING / "row-v2/navigation_index.json"
    row_index.parent.mkdir(parents=True, exist_ok=True)
    row_index.write_text(serialized, encoding="utf-8", newline="\n")
    print(f"Wrote hierarchical navigation with {len(GROUPS)} home groups")


if __name__ == "__main__":
    main()
