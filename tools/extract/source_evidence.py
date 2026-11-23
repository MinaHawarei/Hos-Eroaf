#!/usr/bin/env python3
"""Extract immutable PPTX text-shape evidence for staged unit provenance.

Output is raw source evidence only. Arabic-script text is not assigned between
Arabic translation and Coptic-Arabized without established layout evidence.
"""
import hashlib
import json
from pathlib import Path

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

from coptic_mapper import convert_coptic_text

ROOT = Path(__file__).resolve().parents[2]
LIBRARY = Path("/mnt/MINA/projects/Hos_Erof2/slalawat/slalawat")
STAGING = ROOT / "content-staging"
PROVENANCE = STAGING / "provenance"
CONVERSION_MAP = STAGING / "converted_ppt/ppt_conversion_map.json"
OUT = STAGING / "pptx-evidence"
LEGACY_COPTIC_FONTS = ("athanasius", "shenouda", "abraam", "marcos")


def safe_color(font):
    try:
        color = font.color
        if color.type is None:
            return None
        return str(color.rgb) if color.rgb else str(color.theme_color)
    except Exception:
        return None


def iter_shapes(shapes):
    for shape in shapes:
        if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from iter_shapes(shape.shapes)
        else:
            yield shape


def paragraph_record(paragraph, paragraph_index, shape, cell=None):
    runs = []
    for run in paragraph.runs:
        font = run.font
        font_name = font.name or ""
        text = run.text
        evidence = []
        if any(marker in font_name.lower() for marker in LEGACY_COPTIC_FONTS):
            language = "co"
            evidence.append("legacy-coptic-font")
        elif any("\u2c80" <= char <= "\u2cff" or "\u03e2" <= char <= "\u03ef" for char in text):
            language = "co"
            evidence.append("unicode-coptic-script")
        elif any("\u0600" <= char <= "\u06ff" for char in text):
            language = None
            evidence.extend(["arabic-script", "ar-vs-arCo-needs-layout-evidence"])
        else:
            language = None
            evidence.append("language-unresolved")
        runs.append({
            "text": text,
            "font": font_name,
            "font_size_pt": font.size.pt if font.size else None,
            "bold": font.bold,
            "italic": font.italic,
            "color": safe_color(font),
            "language_evidence": evidence,
            "certain_language": language,
            "converted_coptic": convert_coptic_text(text, font_name)[0]
                if language == "co" and any(marker in font_name.lower() for marker in LEGACY_COPTIC_FONTS)
                else None,
            "unmapped_coptic": convert_coptic_text(text, font_name)[1]
                if language == "co" and any(marker in font_name.lower() for marker in LEGACY_COPTIC_FONTS)
                else [],
        })
    record = {
        "paragraph_index": paragraph_index,
        "text": "".join(run["text"] for run in runs),
        "runs": runs,
    }
    if cell:
        record["cell"] = cell
    return record


def source_path(source_file, conversion_map):
    path = LIBRARY / source_file
    absolute = str(path)
    if path.suffix.lower() == ".ppt" and absolute in conversion_map:
        converted = Path(conversion_map[absolute])
        if converted.exists():
            return converted
    if path.exists():
        return path
    if absolute in conversion_map:
        converted = Path(conversion_map[absolute])
        if converted.exists():
            return converted
    return None


def main():
    conversion_map = json.loads(CONVERSION_MAP.read_text(encoding="utf-8")) if CONVERSION_MAP.exists() else {}
    records = []
    for path in sorted(PROVENANCE.glob("*.json")):
        item = json.loads(path.read_text(encoding="utf-8"))
        item["_provenance_path"] = path
        item["_source_path"] = source_path(item["source_file"], conversion_map)
        records.append(item)
    by_source = {}
    source_labels = {}
    missing = []
    failed = []
    for record in records:
        source = record["_source_path"]
        if source is None:
            missing.append({"unit_id": record["unit_id"], "source_file": record["source_file"]})
        else:
            by_source.setdefault(source, []).append(record)
            source_labels[source] = record["source_file"]
    graph_path = STAGING / "navigation_graph.json"
    if graph_path.exists():
        graph = json.loads(graph_path.read_text(encoding="utf-8"))
        for rel_path in sorted(graph.get("nodes", {})):
            source = source_path(rel_path, conversion_map)
            if source is None:
                missing.append({"source_file": rel_path, "reason": "no source or conversion mapping"})
            else:
                by_source.setdefault(source, [])
                source_labels[source] = rel_path
    OUT.mkdir(parents=True, exist_ok=True)
    slide_total = 0
    for source, units in sorted(by_source.items(), key=lambda pair: str(pair[0])):
        source_key = hashlib.sha256(str(source).encode("utf-8")).hexdigest()[:16]
        output = OUT / f"{source_key}.json"
        if output.exists():
            continue
        try:
            presentation = Presentation(str(source))
        except Exception as exc:
            failed.append({"source_file": source_labels.get(source), "resolved_source_path": str(source), "reason": str(exc)})
            continue
        slides = {}
        requested = sorted({slide for unit in units for slide in range(unit["slides_range"][0], unit["slides_range"][1] + 1)})
        if not requested:
            requested = list(range(1, len(presentation.slides) + 1))
        for slide_number in requested:
            if slide_number < 1 or slide_number > len(presentation.slides):
                continue
            slide = presentation.slides[slide_number - 1]
            shape_records = []
            for shape_index, shape in enumerate(iter_shapes(slide.shapes)):
                if not getattr(shape, "has_text_frame", False) and not getattr(shape, "has_table", False):
                    continue
                item = {
                    "shape_index": shape_index,
                    "shape_id": getattr(shape, "shape_id", None),
                    "shape_name": getattr(shape, "name", ""),
                    "shape_type": str(getattr(shape, "shape_type", "")),
                    "left_emu": getattr(shape, "left", None),
                    "top_emu": getattr(shape, "top", None),
                    "width_emu": getattr(shape, "width", None),
                    "height_emu": getattr(shape, "height", None),
                    "paragraphs": [],
                }
                if getattr(shape, "has_text_frame", False):
                    for pidx, paragraph in enumerate(shape.text_frame.paragraphs):
                        item["paragraphs"].append(paragraph_record(paragraph, pidx, shape))
                if getattr(shape, "has_table", False):
                    table = shape.table
                    for ridx, row in enumerate(table.rows):
                        for cidx, cell in enumerate(row.cells):
                            cell_pos = {"row": ridx, "column": cidx,
                                        "left_emu": getattr(shape, "left", 0) + sum(table.columns[k].width for k in range(cidx)),
                                        "top_emu": getattr(shape, "top", 0) + sum(table.rows[k].height for k in range(ridx))}
                            for pidx, paragraph in enumerate(cell.text_frame.paragraphs):
                                item["paragraphs"].append(paragraph_record(paragraph, pidx, shape, cell_pos))
                if any(p["text"] for p in item["paragraphs"]):
                    shape_records.append(item)
            slides[str(slide_number)] = {"slide_index": slide_number, "shapes": shape_records}
        payload = {
            "source_file": source_labels.get(source),
            "resolved_source_path": str(source),
            "slide_count": len(presentation.slides),
            "slides": slides,
            "language_policy": "legacy font or Unicode Coptic is certain co; Arabic script remains unresolved ar versus arCo absent layout evidence",
        }
        output.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        slide_total += len(slides)
    manifest = {
        "unit_provenance_count": len(records),
        "source_deck_count": len(by_source),
        "unprovenanced_source_files": sorted(source_labels[source] for source, units in by_source.items() if not units),
        "missing_sources": missing,
        "failed_sources": failed,
        "evidence_deck_files": sorted(p.name for p in OUT.glob("*.json")),
        "language_assignment_policy": "Arabic text stays unassigned to ar/arCo unless source layout evidence resolves it",
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"Evidence decks: {len(list(OUT.glob('*.json'))) - 1}; units: {len(records)}; missing source mappings: {len(missing)}; failed decks: {len(failed)}")


if __name__ == "__main__":
    main()
