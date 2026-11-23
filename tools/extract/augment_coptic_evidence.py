#!/usr/bin/env python3
"""Add approved legacy-font conversion results to raw source evidence sidecars."""
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/extract"))
from coptic_mapper import convert_coptic_text

EVIDENCE = ROOT / "content-staging/pptx-evidence"
FONTS = ("athanasius", "shenouda", "abraam", "marcos")


def main():
    files = 0
    for path in sorted(EVIDENCE.glob("*.json")):
        if path.name == "manifest.json":
            continue
        item = json.loads(path.read_text(encoding="utf-8"))
        changed = False
        for slide in item.get("slides", {}).values():
            for shape in slide.get("shapes", []):
                for paragraph in shape.get("paragraphs", []):
                    for run in paragraph.get("runs", []):
                        if run.get("certain_language") != "co" or not any(font in run.get("font", "").lower() for font in FONTS):
                            continue
                        converted, unmapped = convert_coptic_text(run["text"], run.get("font", ""))
                        run["converted_coptic"] = converted if not unmapped else None
                        run["unmapped_coptic"] = unmapped
                        changed = True
        if changed:
            path.write_text(json.dumps(item, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        files += 1
    print(f"Augmented source evidence for {files} decks")


if __name__ == "__main__":
    main()
