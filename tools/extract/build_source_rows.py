#!/usr/bin/env python3
"""Build row-v2 units from source PPTX shape/paragraph evidence.

Rows are aligned only inside the same source shape paragraph. Arabic-script
text remains explicitly unresolved between Arabic and Coptic-Arabized until
layout evidence establishes the language. No source text is deleted except
exact navigation/slide-number/header rows logged in removed-rows.json.
"""
import hashlib
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STAGING = ROOT / "content-staging"
SOURCE = STAGING / "row-v2"
OUT = STAGING / "row-v2-source"
PROVENANCE = STAGING / "provenance"
EVIDENCE = STAGING / "pptx-evidence"
CONVERSION_MAP = STAGING / "converted_ppt/ppt_conversion_map.json"
LIBRARY = Path("/mnt/MINA/projects/Hos_Erof2/slalawat/slalawat")
NAV_LABELS = {"رجوع", "الرئيسية", "التالي", "السابق", "عودة للقائمة", "عودة إلى القائمة"}
PUNCT_ONLY = re.compile(r"^[\W_]+$", re.UNICODE)
WORDS = re.compile(r"[^\W_]+", re.UNICODE)
LEADING_PUNCT = re.compile(r"^\s*[,.:;،؛)\]}]", re.UNICODE)
BRACKETS = {"(": ")", "[": "]", "{": "}"}


def skeleton(text):
    return "".join(c for c in text if unicodedata.category(c)[0] in "LMN")


def evidence_path(source_file, conversion_map):
    source = LIBRARY / source_file
    resolved = Path(conversion_map.get(str(source), source)) if source.suffix.lower() == ".ppt" else source
    digest = hashlib.sha256(str(resolved).encode("utf-8")).hexdigest()[:16]
    path = EVIDENCE / f"{digest}.json"
    if not path.exists() and str(source) in conversion_map:
        resolved = Path(conversion_map[str(source)])
        path = EVIDENCE / f"{hashlib.sha256(str(resolved).encode('utf-8')).hexdigest()[:16]}.json"
    return path if path.exists() else None


def clean_candidate(text, shape_name, unit_title):
    stripped = text.strip()
    if not stripped:
        return "empty-row"
    if stripped in NAV_LABELS:
        return "navigation-label"
    if re.fullmatch(r"\d+", stripped):
        return "slide-number"
    if PUNCT_ONLY.fullmatch(stripped):
        return "punctuation-only"
    if "title" in shape_name.lower() and stripped == (unit_title or "").strip():
        return "repeated-unit-title-header"
    return None


def classify_paragraph(paragraph):
    co_parts = []
    unresolved_parts = []
    unresolved_candidates = set()
    evidence_kinds = []
    for run in paragraph.get("runs", []):
        text = run.get("text", "")
        if not text:
            continue
        if run.get("certain_language") == "co" and run.get("converted_coptic") is not None:
            co_parts.append(run["converted_coptic"])
        else:
            unresolved_parts.append(text)
            candidates = ["ar", "arCo"] if "ar-vs-arCo-needs-layout-evidence" in run.get("language_evidence", []) else ["co", "arCo", "ar"]
            unresolved_candidates.update(candidates)
            evidence_kinds.extend(run.get("language_evidence", []))
    return co_parts, unresolved_parts, unresolved_candidates, evidence_kinds


def build_unit(unit, meta, evidence):
    source_file = meta["source_file"]
    start, end = meta.get("slides_range", [0, -1])
    new_blocks = []
    removed = []
    expected = {"co": "", "unresolved": ""}
    after = {"co": "", "unresolved": ""}
    unresolved_slides = {}
    missing_slides = []
    for slide_number in range(start, end + 1):
        slide = evidence.get("slides", {}).get(str(slide_number))
        if slide is None:
            missing_slides.append(slide_number)
            continue
        rows = []
        for shape in slide.get("shapes", []):
            shape_name = shape.get("shape_name", "")
            for paragraph in shape.get("paragraphs", []):
                raw_text = paragraph.get("text", "")
                co_parts, unresolved_parts, unresolved_candidates, evidence_kinds = classify_paragraph(paragraph)
                rule = clean_candidate(raw_text, shape_name, unit.get("titles", {}).get("ar", meta.get("title_hint", "")))
                if rule:
                    removed.append({"file": source_file, "slide": slide_number, "shapeId": shape.get("shape_id"),
                                    "shapeIndex": shape.get("shape_index"), "paragraphIndex": paragraph.get("paragraph_index"),
                                    "text": raw_text, "rule": rule})
                    continue
                expected["co"] += "".join(skeleton(part) for part in co_parts)
                expected["unresolved"] += "".join(skeleton(part) for part in unresolved_parts)
                cell = paragraph.get("cell") or {}
                cell_suffix = f"-r{cell['row']}-c{cell['column']}" if "row" in cell and "column" in cell else ""
                row = {
                    "id": f"{unit['id']}-s{slide_number}-sh{shape.get('shape_index', 0)}{cell_suffix}-p{paragraph.get('paragraph_index', 0)}",
                    "source": {
                        "file": source_file,
                        "slide": slide_number,
                        "shapeIndex": shape.get("shape_index", 0),
                        "shapeId": shape.get("shape_id"),
                        "paragraphIndex": paragraph.get("paragraph_index", 0),
                        "leftEmu": shape.get("left_emu"),
                        "topEmu": shape.get("top_emu"),
                        **({"cellRow": cell["row"], "cellColumn": cell["column"]} if cell_suffix else {}),
                    },
                    "flags": [],
                }
                if co_parts:
                    row["co"] = "".join(co_parts)
                    after["co"] += row["co"]
                    if re.search(r"[\u0600-\u06ff]", row["co"]):
                        row["flags"].append("language-field-script-mismatch")
                if unresolved_parts:
                    text = "".join(unresolved_parts)
                    row["unresolved"] = {"text": text, "candidates": sorted(unresolved_candidates), "evidence": sorted(set(evidence_kinds))}
                    row["flags"].append("source-language-unresolved")
                    after["unresolved"] += text
                    unresolved_slides.setdefault(slide_number, []).append(row["id"])
                if not co_parts and not unresolved_parts:
                    continue
                if len(WORDS.findall(" ".join(co_parts + unresolved_parts))) == 1:
                    row["flags"].append("single-word-review")
                if LEADING_PUNCT.match("".join(co_parts + unresolved_parts)):
                    row["flags"].append("leading-punctuation-review")
                for left, right in BRACKETS.items():
                    text = "".join(co_parts + unresolved_parts)
                    if text.count(left) != text.count(right):
                        row["flags"].append("unbalanced-brackets-review")
                        break
                if "co" in row and not any(key in row for key in ("ar", "arCo")):
                    row["flags"].append("translation-alignment-unresolved")
                if row.get("unresolved"):
                    row["flags"].append("language-needs-source-layout-review")
                rows.append(row)
        if rows:
            new_blocks.append({"speaker": unit.get("speaker"), "rows": rows})
    for language in expected:
        if skeleton(expected[language]) != skeleton(after[language]):
            baseline = skeleton(expected[language])
            transformed = skeleton(after[language])
            raise ValueError(f"source-row letters skeleton mismatch: {unit['id']} {language}; source={len(baseline)} output={len(transformed)} source_head={baseline[:80]!r} output_head={transformed[:80]!r}")
    result = dict(unit)
    result["schemaVersion"] = "2.0.0"
    result["content"] = new_blocks
    result.pop("lines", None)
    result["has_coptic"] = any("co" in row or "arCo" in row for block in new_blocks for row in block["rows"])
    return result, removed, unresolved_slides, missing_slides


def main():
    conversion_map = json.loads(CONVERSION_MAP.read_text(encoding="utf-8")) if CONVERSION_MAP.exists() else {}
    OUT.mkdir(parents=True, exist_ok=True)
    source_manifest = json.loads((EVIDENCE / "manifest.json").read_text(encoding="utf-8"))
    shutil_files = ["navigation_index.json", "navigation_graph.json", "QUALITY_FLAGS.json"]
    import shutil
    for name in shutil_files:
        src = SOURCE / name
        if src.exists():
            (OUT / name).write_bytes(src.read_bytes())
    schema_path = SOURCE / "liturgical-unit-v2.schema.json"
    if schema_path.exists():
        shutil.copyfile(schema_path, OUT / schema_path.name)
    for folder in ("sequences", "provenance"):
        src_dir = SOURCE / folder
        dst_dir = OUT / folder
        if dst_dir.exists():
            shutil.rmtree(dst_dir)
        if src_dir.exists():
            shutil.copytree(src_dir, dst_dir)
    flags = []
    removed_rows = []
    missing_sources = []
    built = 0
    units_by_source = {}
    for prov_path in sorted(PROVENANCE.glob("*.json")):
        meta = json.loads(prov_path.read_text(encoding="utf-8"))
        units_by_source.setdefault(meta["source_file"], []).append(meta)
    built_ids = set()
    for source_file, source_units in sorted(units_by_source.items()):
        ev_path = evidence_path(source_file, conversion_map)
        if ev_path is None:
            missing_sources.append(source_file)
            continue
        ev = json.loads(ev_path.read_text(encoding="utf-8"))
        for meta in source_units:
            unit = None
            for family in ("agpeya", "feasts", "hymns", "liturgy", "readings_daily", "readings_sundays"):
                candidate = SOURCE / family / f"{meta['unit_id']}.json"
                if candidate.exists():
                    unit = json.loads(candidate.read_text(encoding="utf-8"))
                    relative = candidate.relative_to(SOURCE)
                    break
            if unit is None:
                missing_sources.append(f"unit without staged content: {meta['unit_id']}")
                continue
            result, removed, unresolved, missing_slides = build_unit(unit, meta, ev)
            target = OUT / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
            built_ids.add(meta["unit_id"])
            removed_rows.extend(removed)
            for slide, row_ids in sorted(unresolved.items()):
                flags.append({"file": relative.as_posix(), "slide": slide, "reason": "Arabic-script or legacy language row needs column evidence; translation pairing unresolved", "row_ids": row_ids})
            if missing_slides:
                flags.append({"file": relative.as_posix(), "slide": missing_slides, "reason": "unit provenance references slides missing from source evidence"})
            built += 1
    for family_dir in ("agpeya", "feasts", "hymns", "liturgy", "readings_daily", "readings_sundays"):
        for candidate in sorted((SOURCE / family_dir).glob("*.json")):
            unit = json.loads(candidate.read_text(encoding="utf-8"))
            if unit.get("id") in built_ids:
                continue
            target = OUT / family_dir / candidate.name
            target.parent.mkdir(parents=True, exist_ok=True)
            for block in unit.get("content", []):
                for row in block.get("rows", []):
                    row.setdefault("flags", []).append("pptx-source-provenance-missing")
            target.write_text(json.dumps(unit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
            flags.append({"file": str(target.relative_to(OUT)), "slide": "unknown", "reason": "unit has no source provenance; original PPTX row reconstruction unavailable", "row_ids": [row["id"] for block in unit.get("content", []) for row in block.get("rows", [])]})
    (OUT / "QUALITY_FLAGS.json").write_text(json.dumps({"total_scanned": built, "flag_count": len(flags), "flags": flags}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    removed_path = OUT / "provenance/removed-rows.json"
    removed_path.parent.mkdir(parents=True, exist_ok=True)
    removed_path.write_text(json.dumps(removed_rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    result = {"units_built": built, "unresolved_source_files": missing_sources, "source_evidence_failures": source_manifest.get("failed_sources", []), "removed_row_count": len(removed_rows), "flagged_slide_count": len(flags)}
    (OUT / "source-row-build-report.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"Built source rows for {built} units; {len(missing_sources)} unresolved source/unit references; {len(flags)} flagged slides")


if __name__ == "__main__":
    main()
