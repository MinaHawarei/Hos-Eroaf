#!/usr/bin/env python3
"""Independent sequence-order check against source PPTX provenance and root links."""
import json
import urllib.parse
from pathlib import Path
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

ROOT = Path(__file__).resolve().parents[2]
STAGING = ROOT / "content-staging"
SOURCE_ROOT = STAGING / "row-v2-source"
PROVENANCE = SOURCE_ROOT / "provenance"
SEQUENCES = SOURCE_ROOT / "sequences"
ROOT_PPTX = Path("/mnt/MINA/projects/Hos_Erof2/slalawat/slalawat/start.pptx")
LIBRARY = ROOT_PPTX.parent
CONVERSION_MAP = STAGING / "converted_ppt/ppt_conversion_map.json"
OUT = SOURCE_ROOT / "order-conformance.json"


def hyperlinks(shape):
    try:
        return shape.click_action.hyperlink.address or ""
    except Exception:
        return ""


def source_path(relative, conversion_map):
    source = LIBRARY / relative
    mapped = conversion_map.get(str(source))
    candidate = Path(mapped) if mapped else source
    return candidate if candidate.exists() else None


def unit_rows(unit_id):
    for family in ("agpeya", "feasts", "hymns", "liturgy", "readings_daily", "readings_sundays"):
        path = SOURCE_ROOT / family / f"{unit_id}.json"
        if path.exists():
            unit = json.loads(path.read_text(encoding="utf-8"))
            return [row for block in unit.get("content", []) for row in block.get("rows", [])]
    return []


def main():
    provenance = {}
    for file in sorted(PROVENANCE.glob("*.json")):
        item = json.loads(file.read_text(encoding="utf-8"))
        if not isinstance(item, dict) or "unit_id" not in item:
            continue
        provenance[item["unit_id"]] = item
    menu_files = {}
    root_presentation = Presentation(str(ROOT_PPTX))
    menus = []
    for slide_number, slide in enumerate(root_presentation.slides, 1):
        links = []
        for shape in slide.shapes:
            target = urllib.parse.unquote(hyperlinks(shape))
            if target.lower().endswith((".pptx", ".ppt", ".ppsx")):
                links.append(target)
                menu_files.setdefault(target, []).append({"slide": slide_number, "order": len(links)})
        menus.append({"slide": slide_number, "source_file_order": links})
    conversion_map = json.loads(CONVERSION_MAP.read_text(encoding="utf-8")) if CONVERSION_MAP.exists() else {}
    checked_presentations = {}
    results = []
    for sequence_file in sorted(SEQUENCES.glob("*.json")):
        sequence = json.loads(sequence_file.read_text(encoding="utf-8"))
        entries = [entry for entry in sequence.get("entries", []) if entry.get("status") != "missing" and entry.get("unit_id")]
        mapped = []
        unresolved = []
        for entry in entries:
            prov = provenance.get(entry["unit_id"])
            if not prov:
                unresolved.append(f"missing provenance: {entry['unit_id']}")
                continue
            mapped.append({"unit_id": entry["unit_id"], "source_file": prov["source_file"], "slides_range": prov.get("slides_range", [])})
        internal_conflicts = []
        row_order_issues = []
        if not entries:
            unresolved.append("sequence has no mapped unit entries")
        last_by_file = {}
        for unit in mapped:
            file = unit["source_file"]
            start = unit["slides_range"][0] if unit["slides_range"] else None
            resolved = source_path(file, conversion_map)
            if resolved is None:
                unresolved.append(f"source presentation unavailable: {file}")
            elif file not in checked_presentations:
                try:
                    checked_presentations[file] = len(Presentation(str(resolved)).slides)
                except Exception as exc:
                    checked_presentations[file] = None
                    unresolved.append(f"source presentation unreadable: {file}: {exc}")
            if start is not None and checked_presentations.get(file) is not None and unit["slides_range"][1] > checked_presentations[file]:
                unresolved.append(f"slide range exceeds source presentation: {file} {unit['slides_range']}")
            if file in last_by_file and start is not None and last_by_file[file] is not None and start < last_by_file[file]:
                internal_conflicts.append(f"slide order moves backward within {file}: {start} after {last_by_file[file]}")
            last_by_file[file] = start
            rows = unit_rows(unit["unit_id"])
            positions = [(row.get("source", {}).get("slide"), row.get("source", {}).get("shapeIndex"),
                          row.get("source", {}).get("cellRow", -1), row.get("source", {}).get("cellColumn", -1),
                          row.get("source", {}).get("paragraphIndex")) for row in rows]
            if any(position[0] is None for position in positions) or positions != sorted(positions):
                row_order_issues.append(f"source row positions missing or out of PPTX order: {unit['unit_id']}")
        files = [unit["source_file"] for unit in mapped]
        unique_files = list(dict.fromkeys(files))
        matching_menus = []
        for menu in menus:
            ordered = menu["source_file_order"]
            positions = []
            valid = True
            for file in unique_files:
                try:
                    positions.append(ordered.index(file))
                except ValueError:
                    valid = False
                    break
            if valid and positions == sorted(positions):
                matching_menus.append(menu["slide"])
        if unresolved or internal_conflicts or row_order_issues:
            status = "fail"
        elif matching_menus:
            status = "pass"
        else:
            status = "unverifiable"
        results.append({
            "sequence_id": sequence.get("id", sequence_file.stem),
            "status": status,
            "entry_count": len(entries),
            "unit_sources_in_app_order": mapped,
            "pptx_menu_matches": matching_menus,
            "internal_slide_order_conflicts": internal_conflicts,
            "unresolved": unresolved,
            "row_order_status": "pass" if not row_order_issues else "fail",
            "row_order_issues": row_order_issues,
        })
    payload = {
        "source": "Direct reads of the original root and unit PPTX files; independent of the navigation and sequence extractors",
        "root_pptx": str(ROOT_PPTX),
        "sequence_count": len(results),
        "pass": sum(result["status"] == "pass" for result in results),
        "fail": sum(result["status"] == "fail" for result in results),
        "unverifiable": sum(result["status"] == "unverifiable" for result in results),
        "results": results,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"Checked {len(results)} sequences: {payload['pass']} pass, {payload['fail']} fail, {payload['unverifiable']} unverifiable")
    if payload["fail"] or payload["unverifiable"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
