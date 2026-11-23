#!/usr/bin/env python3
"""Deterministically migrate staged legacy units to row schema v2.

Legacy parallel arrays contain no reliable pairing evidence. Each source string
is therefore retained in its explicit language field on a separate flagged row.
The script never edits letters, punctuation, Unicode normalization, or order.
"""
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "content-staging"
DEST = SOURCE / "row-v2"
FIELDS = [("text_co", "co"), ("text_ar_co", "arCo"), ("text_ar", "ar")]
COPTIC = re.compile(r"[\u2C80-\u2CFF\u03E2-\u03EF]")
ARABIC = re.compile(r"[\u0600-\u06FF]")
def skeleton(text):
    # Unicode categories L (letters), M (combining marks), and N (digits).
    import unicodedata
    return "".join(ch for ch in text if unicodedata.category(ch)[0] in "LMN")


def unit_json(path):
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    return value if isinstance(value, dict) and isinstance(value.get("content"), list) else None


def migrate(obj, rel):
    before = {lang: "" for _, lang in FIELDS}
    after = {lang: "" for _, lang in FIELDS}
    blocks = []
    for block_index, block in enumerate(obj["content"]):
        rows = []
        if "rows" in block:
            rows = block["rows"]
            for row in rows:
                for _, lang in FIELDS:
                    after[lang] += row.get(lang, "")
                    before[lang] += row.get(lang, "")
        else:
            for old_field, lang in FIELDS:
                values = block.get(old_field, []) or []
                for line_index, text in enumerate(values):
                    if not isinstance(text, str):
                        raise ValueError(f"non-string line: {rel} block {block_index} {old_field}[{line_index}]")
                    before[lang] += text
                    if not text.strip():
                        continue
                    row = {
                        "id": f"{obj.get('id', 'unit')}-b{block_index + 1}-{lang}-{line_index + 1}",
                        lang: text,
                        "flags": ["legacy-alignment-unresolved", "pptx-row-rederivation-required"],
                    }
                    if (lang == "co" and ARABIC.search(text)) or (lang in {"ar", "arCo"} and COPTIC.search(text)):
                        row["flags"].append("language-field-script-mismatch")
                    rows.append(row)
                    after[lang] += text
        output_block = {key: value for key, value in block.items() if key not in {"text_ar", "text_ar_co", "text_co"}}
        output_block["rows"] = rows
        blocks.append(output_block)
    for lang in before:
        if skeleton(before[lang]) != skeleton(after[lang]):
            raise ValueError(f"letters-skeleton mismatch in {rel} language {lang}")
    result = dict(obj)
    result["schemaVersion"] = "2.0.0"
    result["content"] = blocks
    return result


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    migrated = 0
    quality_flags = []
    removed_rows = []
    for path in sorted(SOURCE.rglob("*.json")):
        if DEST in path.parents or any(part in {"checkpoints", "converted_ppt", "pptx-evidence"} for part in path.parts):
            continue
        rel = path.relative_to(SOURCE)
        obj = unit_json(path)
        if obj is None:
            if rel.parts[0] in {"sequences", "provenance"} or path.name in {"navigation_index.json", "navigation_graph.json"}:
                out = DEST / rel
                out.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(path, out)
            continue
        result = migrate(obj, rel.as_posix())
        out = DEST / rel
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        if any(row.get("flags") for block in result["content"] for row in block.get("rows", [])):
            provenance_path = SOURCE / "provenance" / f"{result.get('id', path.stem)}.json"
            provenance = json.loads(provenance_path.read_text(encoding="utf-8")) if provenance_path.exists() else {}
            quality_flags.append({
                "file": rel.as_posix(),
                "slide": provenance.get("slides_range", "unknown"),
                "reason": "legacy language arrays have no reliable line-pairing evidence; PPTX row re-derivation required",
                "row_ids": [row["id"] for block in result["content"] for row in block.get("rows", []) if row.get("flags")],
            })
        migrated += 1
    flags_payload = {"total_scanned": migrated, "flag_count": len(quality_flags), "flags": quality_flags}
    flags_path = DEST / "QUALITY_FLAGS.json"
    flags_path.parent.mkdir(parents=True, exist_ok=True)
    flags_path.write_text(json.dumps(flags_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    schema_source = SOURCE / "liturgical-unit-v2.schema.json"
    if schema_source.exists():
        shutil.copyfile(schema_source, DEST / schema_source.name)
    removed_path = DEST / "provenance/removed-rows.json"
    removed_path.parent.mkdir(parents=True, exist_ok=True)
    removed_path.write_text(json.dumps(removed_rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"Migrated {migrated} unit files to {DEST.relative_to(ROOT)}")
    print(f"Recorded {len(quality_flags)} unresolved alignment flags")


if __name__ == "__main__":
    main()
