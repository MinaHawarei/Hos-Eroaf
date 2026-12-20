#!/usr/bin/env python3
"""
tools/extract/pipeline.py

Production Liturgical Extraction Pipeline for Hos Erof.
Extracts logical liturgical units from PowerPoint presentations into structured JSON,
preserves provenance, tracks slide coverage, and supports deterministic batch runs.
"""

import os
import sys
import json
import re
import time
import hashlib
import unicodedata
from typing import Dict, List, Any, Optional, Tuple
from collections import defaultdict
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coptic_mapper import convert_coptic_text, get_mapping_for_font

LIBRARY_ROOT = "/mnt/MINA/projects/Hos_Erof2/slalawat/slalawat"
STAGING_ROOT = "/mnt/MINA/projects/Hos-Erof/content-staging"
PROVENANCE_ROOT = os.path.join(STAGING_ROOT, "provenance")
STATE_FILE = "/mnt/MINA/projects/Hos-Erof/tools/extract/state.json"

_SEPARATOR_LETTER = re.compile(r"[0-9A-Za-z\u0600-\u06FF\u0700-\u074F\u2C80-\u2CFF\u0750-\u077F]")
_SEPARATOR_MARKS = re.compile("[\u271D\u2720]")


def strip_separator_marks(text):
    """Remove the cross marks the printed books and the legacy Coptic fonts emit.

    coptic_mapper maps the legacy '+'/'~' glyphs to U+271D, so a converted cell can
    carry a cross at the start of a real hymn line, or a run of crosses on its own.
    The marks carry no text: strip them from both ends, collapse any interior run,
    and keep whatever letters are left.
    """
    if not isinstance(text, str):
        return text
    out = re.sub(r"^[\s\u271D\u2720]+", "", text)
    out = re.sub(r"[\s\u271D\u2720]+$", "", out)
    out = re.sub(r"\s*[\u271D\u2720]+\s*", " ", out)
    return out.strip()


def is_separator_text(text) -> bool:
    """True when nothing with a letter or digit is left after stripping marks."""
    if text is None:
        return True
    stripped = strip_separator_marks(str(text)).strip()
    if not stripped:
        return True
    return _SEPARATOR_LETTER.search(stripped) is None


CONTENT_KEYS = {"text", "text_ar", "text_co", "text_ar_co", "ar", "co", "ar_co"}


def sanitize_record(node, key=None):
    """Strip separator marks from every string value, whatever the key.

    The record shapes differ by family (text_ar/text_co here, ar/co/ar_co in the
    row records), so the walk is key-agnostic: any future schema is covered. Only
    content fields are then emptied out, and a content entry that is left with no
    letters at all is dropped.
    """
    if isinstance(node, str):
        return strip_separator_marks(node)
    if isinstance(node, list):
        out = []
        for item in node:
            value = sanitize_record(item, key)
            if key in CONTENT_KEYS and isinstance(value, str) and is_separator_text(value):
                continue
            if isinstance(value, dict) and any(k in value for k in CONTENT_KEYS):
                texts = []
                for k in CONTENT_KEYS:
                    if k in value:
                        v = value[k]
                        texts += v if isinstance(v, list) else [v]
                if texts and all(isinstance(t, str) and is_separator_text(t) for t in texts):
                    continue
            out.append(value)
        return out
    if isinstance(node, dict):
        return {k: sanitize_record(v, k) for k, v in node.items()}
    return node


def drop_separators(items):
    """Strip cross marks and drop entries that were only a separator."""
    return sanitize_record(items)


SPEAKER_PATTERNS = {
    "الكاهن": [r"يقول الكاهن", r"الكاهن", r"صلاة الكاهن", r"صلاة سرية", r"صلاة جهرية"],
    "الشماس": [r"يقول الشماس", r"الشماس", r"تنبيه الشماس", r"مرد الشماس"],
    "الشعب": [r"يقول الشعب", r"الشعب", r"مرد الشعب", r"يجاوبه الشعب"],
}

ARABIC_COPTIC_TERMS = [
    "شينيهيت", "إفنوتي", "إفيوت", "إبشيري", "بي بنيڤما", "بيبنفما", "إثؤواب", "إثوؤاب",
    "تين أوأوشت", "مارين", "طوبه هينا", "إك إسمارؤوت", "آليثوس", "كيريى", "إليسون",
    "آمين", "هليللويا", "الليلويا", "إشليل", "إيريني", "باسي", "كيطو", "طاي شوري", "تي شوري"
]

def iter_shapes(shapes):
    for shape in shapes:
        if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
            try:
                yield from iter_shapes(shape.shapes)
            except Exception:
                pass
        else:
            yield shape

def slugify(text: str) -> str:
    # Transliterate or normalize to ASCII kebab-case
    text = unicodedata.normalize("NFKD", text)
    # Simple phonetic transliteration for Arabic titles
    trans = {
        'أ': 'a', 'إ': 'e', 'آ': 'a', 'ا': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th',
        'ج': 'g', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'th', 'ر': 'r', 'ز': 'z',
        'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a',
        'غ': 'gh', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n',
        'ه': 'h', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ة': 'h', 'ء': 'a', 'ئ': 'e', 'ؤ': 'o',
        ' ': '-', '_': '-', ':': '', '(': '', ')': '', '،': '', '.': '', '/': '-'
    }
    out = []
    for ch in text.lower():
        if ch in trans:
            out.append(trans[ch])
        elif ch in 'abcdefghijklmnopqrstuvwxyz0123456789-':
            out.append(ch)
    res = ''.join(out)
    res = re.sub(r'-+', '-', res).strip('-')
    return res or "unit"

def is_arabic_text(text: str) -> bool:
    arabic_chars = sum(1 for ch in text if '\u0600' <= ch <= '\u06FF')
    return arabic_chars > len(text) * 0.4

def is_coptic_arabized(text: str) -> bool:
    # Check if Arabic script represents Coptic phonetics
    if not is_arabic_text(text):
        return False
    count = sum(1 for term in ARABIC_COPTIC_TERMS if term in text)
    return count >= 1

class ExtractorPipeline:
    def __init__(self, state_path: str = STATE_FILE):
        self.state_path = state_path
        self.state = self._load_state()
        self.extracted_units = {} # unit_id -> unit_json
        self.provenance = {} # unit_id -> prov_json
        self.slide_coverage = defaultdict(dict) # file_rel -> {slide_idx: status}
        os.makedirs(PROVENANCE_ROOT, exist_ok=True)
        os.makedirs(os.path.join(STAGING_ROOT, "readings", "daily"), exist_ok=True)
        os.makedirs(os.path.join(STAGING_ROOT, "readings", "sundays"), exist_ok=True)
        os.makedirs(os.path.join(STAGING_ROOT, "liturgy"), exist_ok=True)
        os.makedirs(os.path.join(STAGING_ROOT, "hymns"), exist_ok=True)
        os.makedirs(os.path.join(STAGING_ROOT, "feasts"), exist_ok=True)

    def _load_state(self) -> Dict:
        if os.path.exists(self.state_path):
            try:
                with open(self.state_path, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                pass
        return {"version": "1.0.0", "files": {}}

    def save_state(self):
        with open(self.state_path, "w", encoding="utf-8") as f:
            json.dump(self.state, f, ensure_ascii=False, indent=2)

    def extract_presentation(self, file_path: str, working_path: Optional[str] = None) -> List[Dict]:
        """
        Extracts all logical units from a single presentation.
        Returns list of extracted unit dictionaries.
        """
        wpath = working_path or file_path
        rel_path = os.path.relpath(file_path, LIBRARY_ROOT)

        try:
            prs = Presentation(wpath)
        except Exception as e:
            print(f"Error opening presentation {rel_path}: {e}")
            return []

        slide_count = len(prs.slides)
        if slide_count == 0:
            return []

        # Step 1: Detect if this is a Menu-driven presentation (like Katameros readings)
        # Check Slide 1 for internal slide jumps
        slide1 = prs.slides[0]
        menu_jumps = self._extract_menu_jumps(slide1)

        units = []
        if menu_jumps and len(menu_jumps) > 2:
            units = self._extract_menu_driven_presentation(prs, file_path, wpath, menu_jumps)
        else:
            units = self._extract_linear_presentation(prs, file_path, wpath)

        # Update state
        file_meta = self.state.get("files", {}).get(rel_path, {})
        file_meta["extraction_status"] = "extracted"
        file_meta["last_processing_timestamp"] = time.strftime("%Y-%m-%d %H:%M:%S")
        file_meta["extracted_units"] = len(units)
        self.state.setdefault("files", {})[rel_path] = file_meta

        return units

    def _extract_menu_jumps(self, slide) -> List[Tuple[str, int]]:
        jumps = []
        for shp in iter_shapes(slide.shapes):
            anchor = shp.text_frame.text.strip() if shp.has_text_frame else ""
            target = ""
            if shp.click_action and shp.click_action.hyperlink:
                target = shp.click_action.hyperlink.address or ""
            if target and ("slide" in target.lower() or "hlinksldjump" in target.lower()):
                # extract slide index from target e.g. slide18.xml -> 18
                m = re.search(r'slide(\d+)\.xml', target, re.IGNORECASE)
                if m:
                    s_num = int(m.group(1))
                    jumps.append((anchor, s_num))
        # Sort jumps by slide number
        jumps.sort(key=lambda x: x[1])
        return jumps

    def _extract_menu_driven_presentation(self, prs, file_path, working_path, menu_jumps) -> List[Dict]:
        units = []
        rel_path = os.path.relpath(file_path, LIBRARY_ROOT)
        self.slide_coverage[rel_path][1] = "ignored: navigation menu slide"

        # Determine boundaries between menu jump targets
        for idx, (anchor, start_slide_idx) in enumerate(menu_jumps):
            # End slide is right before the next jump, or prs slide_count
            end_slide_idx = len(prs.slides)
            if idx + 1 < len(menu_jumps):
                end_slide_idx = menu_jumps[idx + 1][1] - 1

            # Extract slides in range [start_slide_idx, end_slide_idx]
            unit = self._build_unit_from_slides(prs, file_path, working_path, start_slide_idx, end_slide_idx, anchor)
            if unit:
                units.append(unit)
                self.extracted_units[unit["id"]] = unit
                self._save_unit(unit)

        return units

    def _extract_linear_presentation(self, prs, file_path, working_path) -> List[Dict]:
        units = []
        rel_path = os.path.relpath(file_path, LIBRARY_ROOT)
        current_unit_slides = []
        current_title = ""

        for s_idx, slide in enumerate(prs.slides):
            slide_no = s_idx + 1
            slide_title = self._get_slide_title(slide)

            # Skip title cover / index slides
            if slide_no == 1 and not any(s.has_table for s in slide.shapes) and len(slide.shapes) <= 3:
                self.slide_coverage[rel_path][slide_no] = "ignored: title cover slide"
                continue

            # Check if this slide starts a new logical unit
            is_new_unit = False
            if slide_title and slide_title != current_title:
                # If title contains continuation markers, it's not a new unit
                if not any(x in slide_title for x in ["(تابع)", "تابع", "(...)"]):
                    is_new_unit = True

            if is_new_unit and current_unit_slides:
                # Flush previous unit
                unit = self._build_unit_from_slides(prs, file_path, working_path, current_unit_slides[0], current_unit_slides[-1], current_title)
                if unit:
                    units.append(unit)
                    self.extracted_units[unit["id"]] = unit
                    self._save_unit(unit)
                current_unit_slides = []

            if slide_title:
                current_title = slide_title

            current_unit_slides.append(slide_no)

        if current_unit_slides:
            unit = self._build_unit_from_slides(prs, file_path, working_path, current_unit_slides[0], current_unit_slides[-1], current_title)
            if unit:
                units.append(unit)
                self.extracted_units[unit["id"]] = unit
                self._save_unit(unit)

        return units

    def _get_slide_title(self, slide) -> str:
        for shp in slide.shapes:
            if "Title" in shp.name and shp.has_text_frame:
                t = shp.text_frame.text.strip().replace("\n", " ")
                if t and len(t) < 80:
                    return t
        # Fallback to top-most short header
        for shp in iter_shapes(slide.shapes):
            if shp.has_text_frame:
                t = shp.text_frame.text.strip().replace("\n", " ")
                top_pos = getattr(shp, "top", 10000000)
                if top_pos is not None and top_pos < 800000 and 0 < len(t) < 60:
                    # Ensure it is not liturgical content
                    if not any(term in t for term in ARABIC_COPTIC_TERMS):
                        return t
        return ""

    def _build_unit_from_slides(self, prs, file_path, working_path, start_slide: int, end_slide: int, title_hint: str) -> Optional[Dict]:
        rel_path = os.path.relpath(file_path, LIBRARY_ROOT)
        content_items = []
        lines = []
        line_id = 0
        current_speaker = None
        unit_title = title_hint
        intonation = None
        conclusion = None
        has_coptic = False

        for s_num in range(start_slide, min(end_slide + 1, len(prs.slides) + 1)):
            slide = prs.slides[s_num - 1]
            self.slide_coverage[rel_path][s_num] = "consumed"

            # Parse slide elements
            for shape in iter_shapes(slide.shapes):
                # 1. Check Tables
                if shape.has_table:
                    tbl = shape.table
                    cell_texts_ar = []
                    cell_texts_co = []
                    cell_texts_ar_co = []

                    for row in tbl.rows:
                        for cell in row.cells:
                            c_ar = []
                            c_co = []
                            c_arco = []
                            for p in cell.text_frame.paragraphs:
                                for r in p.runs:
                                    t = r.text.strip()
                                    if not t: continue
                                    fn = r.font.name or "Default"
                                    if any(cf.lower() in fn.lower() for cf in ["athanasius", "shenouda", "abraam", "marcos"]):
                                        conv_t, _ = convert_coptic_text(t, fn)
                                        c_co.append(conv_t)
                                        has_coptic = True
                                    elif is_coptic_arabized(t):
                                        c_arco.append(t)
                                    else:
                                        c_ar.append(t)

                            if c_co: cell_texts_co.append(" ".join(c_co))
                            if c_arco: cell_texts_ar_co.append(" ".join(c_arco))
                            if c_ar: cell_texts_ar.append(" ".join(c_ar))

                    cell_texts_ar = drop_separators(cell_texts_ar)
                    cell_texts_co = drop_separators(cell_texts_co)
                    cell_texts_ar_co = drop_separators(cell_texts_ar_co)

                    if cell_texts_ar or cell_texts_co or cell_texts_ar_co:
                        content_items.append({
                            "speaker": current_speaker,
                            "text_ar": cell_texts_ar,
                            "text_co": cell_texts_co,
                            "text_ar_co": cell_texts_ar_co,
                        })
                        for t in cell_texts_ar:
                            lines.append({"id": line_id, "lang_type": "arabic", "text": t, "speaker": current_speaker})
                            line_id += 1
                        for t in cell_texts_ar_co:
                            lines.append({"id": line_id, "lang_type": "coptic_arabized", "text": t, "speaker": current_speaker})
                            line_id += 1
                        for t in cell_texts_co:
                            lines.append({"id": line_id, "lang_type": "coptic", "text": t, "speaker": current_speaker})
                            line_id += 1

                # 2. Check Text Boxes
                elif shape.has_text_frame:
                    raw_text = shape.text_frame.text.strip()
                    if not raw_text:
                        continue

                    # Check for speaker designation
                    found_speaker = False
                    for spk, patterns in SPEAKER_PATTERNS.items():
                        if any(re.search(pat, raw_text) for pat in patterns):
                            current_speaker = spk
                            found_speaker = True
                            break
                    if found_speaker:
                        continue

                    # Check for intonation / conclusion
                    if "ختام اللحن" in raw_text or "إڤ إيه إي إهري" in raw_text:
                        conclusion = raw_text
                        continue
                    if "يقال بعد" in raw_text or "بلحن" in raw_text:
                        intonation = raw_text
                        continue

                    # Check title
                    if ("Title" in shape.name or raw_text == unit_title) and len(raw_text) < 80:
                        if not unit_title:
                            unit_title = raw_text.replace("\n", " ")
                        continue

                    # Regular paragraph text
                    p_ar = []
                    p_co = []
                    p_arco = []
                    for p in shape.text_frame.paragraphs:
                        for r in p.runs:
                            t = r.text.strip()
                            if not t: continue
                            fn = r.font.name or "Default"
                            if any(cf.lower() in fn.lower() for cf in ["athanasius", "shenouda", "abraam", "marcos"]):
                                conv_t, _ = convert_coptic_text(t, fn)
                                p_co.append(conv_t)
                                has_coptic = True
                            elif is_coptic_arabized(t):
                                p_arco.append(t)
                            else:
                                p_ar.append(t)

                    p_ar = drop_separators(p_ar)
                    p_co = drop_separators(p_co)
                    p_arco = drop_separators(p_arco)

                    if p_ar or p_co or p_arco:
                        content_items.append({
                            "speaker": current_speaker,
                            "text_ar": [" ".join(p_ar)] if p_ar else [],
                            "text_co": [" ".join(p_co)] if p_co else [],
                            "text_ar_co": [" ".join(p_arco)] if p_arco else [],
                        })
                        for t in p_ar:
                            lines.append({"id": line_id, "lang_type": "arabic", "text": t, "speaker": current_speaker})
                            line_id += 1
                        for t in p_arco:
                            lines.append({"id": line_id, "lang_type": "coptic_arabized", "text": t, "speaker": current_speaker})
                            line_id += 1
                        for t in p_co:
                            lines.append({"id": line_id, "lang_type": "coptic", "text": t, "speaker": current_speaker})
                            line_id += 1

        if not content_items and not lines:
            return None

        # Build stable ID with safe length
        base_slug = slugify(unit_title or "liturgical-unit")[:40].rstrip('-')
        file_slug = slugify(os.path.splitext(os.path.basename(file_path))[0])[:30].rstrip('-')
        unit_id = f"{file_slug}-{base_slug}-{start_slide}"

        family = self._determine_family(file_path)

        unit = {
            "schemaVersion": "1.0.0",
            "id": unit_id,
            "family": family,
            "type": self._determine_type(unit_title, file_path),
            "titles": {
                "ar": unit_title or "بدون عنوان",
            },
            "speaker": current_speaker,
            "style": 1,
            "intonation": intonation,
            "conclusion": conclusion,
            "has_coptic": has_coptic,
            "content": content_items,
            "lines": lines
        }

        # Save provenance
        self.provenance[unit_id] = {
            "unit_id": unit_id,
            "source_file": rel_path,
            "slides_range": [start_slide, end_slide],
            "total_slides": end_slide - start_slide + 1,
            "title_hint": title_hint,
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S")
        }

        return unit

    def _determine_family(self, file_path: str) -> str:
        fp_lower = file_path.lower()
        if "قراءات الأيام" in fp_lower or "أيام" in fp_lower:
            return "readings_daily"
        if "قراءات الأحاد" in fp_lower or "أحاد" in fp_lower:
            return "readings_sundays"
        if any(x in fp_lower for x in ["عيد", "نيروز", "صليب", "ميلاد", "غطاس", "قيامة", "بشارة"]):
            return "feasts"
        if "قداس" in fp_lower or "بخور" in fp_lower or "عشية" in fp_lower or "باكر" in fp_lower:
            return "liturgy"
        if "تسبحة" in fp_lower or "ألحان" in fp_lower:
            return "hymns"
        if "أجبية" in fp_lower:
            return "agpeya"
        return "liturgy"

    def _determine_type(self, title: str, file_path: str) -> str:
        t_lower = (title or "").lower()
        if any(x in t_lower for x in ["إنجيل", "مزمور", "بولس", "كاثوليكون", "إبركسيس", "قراءات", "نبوات"]):
            return "reading"
        if any(x in t_lower for x in ["لحن", "تسبحة", "ذكصولوجية", "ثيئوطوكية", "مرد", "إسبسمس"]):
            return "hymn"
        if any(x in t_lower for x in ["صلاة", "أوشية", "تحليل", "قداس", "بركة"]):
            return "prayer"
        return "prayer"

    def _save_unit(self, unit: Dict):
        fam_dir = os.path.join(STAGING_ROOT, unit["family"])
        os.makedirs(fam_dir, exist_ok=True)
        unit_file = os.path.join(fam_dir, f"{unit['id']}.json")
        with open(unit_file, "w", encoding="utf-8") as f:
            json.dump(unit, f, ensure_ascii=False, indent=2)

        prov_file = os.path.join(PROVENANCE_ROOT, f"{unit['id']}.json")
        with open(prov_file, "w", encoding="utf-8") as f:
            json.dump(self.provenance[unit["id"]], f, ensure_ascii=False, indent=2)

if __name__ == "__main__":
    pipeline = ExtractorPipeline()
    test_file = "/mnt/MINA/projects/Hos_Erof2/slalawat/slalawat/01 عيد النيروز إلى 16 توت/01- عشية عيد النيروز.pptx"
    extracted = pipeline.extract_presentation(test_file)
    print(f"Test run extracted {len(extracted)} units from {test_file}")
    pipeline.save_state()
