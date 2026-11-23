#!/usr/bin/env python3
"""Check source slide/unit provenance coverage without modifying content."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STAGING = ROOT / "content-staging"
GRAPH = STAGING / "navigation_graph.json"
PROVENANCE = STAGING / "provenance"
OUT = STAGING / "row-v2-source/coverage-conformance.json"


def main():
    graph = json.loads(GRAPH.read_text(encoding="utf-8"))
    provenance = {}
    for path in PROVENANCE.glob("*.json"):
        item = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(item, dict) and item.get("unit_id"):
            provenance.setdefault(item["source_file"], []).append(item)
    consumed = {}
    for source, units in provenance.items():
        for unit in units:
            start, end = unit.get("slides_range", [0, -1])
            if start > 0 and end >= start:
                consumed.setdefault(source, set()).update(range(start, end + 1))
    issues = []
    per_source = []
    for source, node in sorted(graph.get("nodes", {}).items()):
        count = node.get("slides_count") or 0
        used = consumed.get(source, set())
        missing = [slide for slide in range(1, count + 1) if slide not in used]
        status = "pass" if not missing else "fail"
        if not provenance.get(source):
            reason = "no unit provenance; slide ignore reasons not recorded"
            if not missing and count == 0:
                missing = [0]
        else:
            reason = "slides not referenced by any unit and no approved ignored-slide list"
        if missing:
            issues.append({"source_file": source, "reachable": node.get("is_reachable", False), "unconsumed_slide_count": len(missing), "sample_slides": missing[:20], "reason": reason})
        per_source.append({"source_file": source, "reachable": node.get("is_reachable", False), "slides_count": count, "consumed_slide_count": len(used), "unconsumed_slide_count": len(missing), "status": status})
    missing_units = []
    provenance_ids = {item["unit_id"] for items in provenance.values() for item in items}
    for family in ("agpeya", "feasts", "hymns", "liturgy", "readings_daily", "readings_sundays"):
        for file in (STAGING / "row-v2-source" / family).glob("*.json"):
            if file.name == "QUALITY_FLAGS.json":
                continue
            unit = json.loads(file.read_text(encoding="utf-8"))
            if unit.get("id") and unit["id"] not in provenance_ids:
                missing_units.append({"unit_id": unit["id"], "file": file.relative_to(STAGING / "row-v2-source").as_posix()})
    result = {
        "graph_node_count": len(graph.get("nodes", {})),
        "reachable_node_count": graph.get("reachable_count", 0),
        "provenanced_source_count": len(provenance),
        "unit_provenance_count": sum(map(len, provenance.values())),
        "source_files_with_unconsumed_slides": len(issues),
        "unconsumed_slide_count": sum(item["unconsumed_slide_count"] for item in issues),
        "units_without_provenance": missing_units,
        "issues": issues,
        "sources": per_source,
        "status": "pass" if not issues and not missing_units else "fail",
        "policy": "A source slide is covered only by a unit provenance range or an explicit ignored-slide record; no ignored-slide records are currently accepted implicitly.",
    }
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"Coverage {result['status']}: {result['graph_node_count']} source files; {result['source_files_with_unconsumed_slides']} files and {result['unconsumed_slide_count']} slides unconsumed; {len(missing_units)} units without provenance")
    if result["status"] != "pass":
        raise SystemExit(1)


if __name__ == "__main__":
    main()
