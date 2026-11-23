#!/usr/bin/env python3
"""Record navigation links from the original root PowerPoint, in slide order."""
import json
import urllib.parse
from pathlib import Path
from pptx import Presentation

ROOT = Path(__file__).resolve().parents[2]
PPTX = Path("/mnt/MINA/projects/Hos_Erof2/slalawat/slalawat/start.pptx")
OUT = ROOT / "content-staging/root-navigation.json"


def href(shape):
    try:
        return shape.click_action.hyperlink.address or ""
    except Exception:
        return ""


def main():
    prs = Presentation(str(PPTX))
    menus = []
    for slide_index, slide in enumerate(prs.slides, 1):
        links = []
        for shape_index, shape in enumerate(slide.shapes):
            if not getattr(shape, "has_text_frame", False):
                continue
            label = shape.text_frame.text.strip()
            target = href(shape)
            if target:
                links.append({
                    "order": len(links) + 1,
                    "shape_index": shape_index,
                    "label": label,
                    "target_raw": target,
                    "target_decoded": urllib.parse.unquote(target),
                })
        if links:
            heading = next((shape.text_frame.text.strip() for shape in slide.shapes
                            if getattr(shape, "has_text_frame", False)
                            and "Title" in getattr(shape, "name", "")
                            and shape.text_frame.text.strip()), "")
            menus.append({"slide": slide_index, "heading": heading, "links": links})
    payload = {
        "source": str(PPTX),
        "slide_count": len(prs.slides),
        "menus": menus,
        "root_menu_slide": 7,
        "root_level_links": next((menu["links"] for menu in menus if menu["slide"] == 7), []),
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"Recorded {sum(len(menu['links']) for menu in menus)} links across {len(menus)} linked slides")


if __name__ == "__main__":
    main()
