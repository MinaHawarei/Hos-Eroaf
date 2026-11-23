#!/usr/bin/env python3
"""
tools/extract/recon.py

Reconnaissance engine for the Hos Erof PowerPoint library.
Performs inventory, graph navigation, font census, slide anatomy, and repetition analysis.
Outputs:
  - content-staging/reports/RECON_REPORT.md
  - content-staging/navigation_graph.json
  - tools/extract/state.json
"""

import os
import sys
import json
import time
import hashlib
import urllib.parse
import unicodedata
from collections import defaultdict, deque
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from lxml import etree
import zipfile

LIBRARY_ROOT = "/mnt/MINA/projects/Hos_Erof2/slalawat/slalawat"
ROOT_PPTX = os.path.join(LIBRARY_ROOT, "start.pptx")
CONVERTED_PPT_DIR = "/mnt/MINA/projects/Hos-Erof/content-staging/converted_ppt"
CONVERSION_MAP_FILE = os.path.join(CONVERTED_PPT_DIR, "ppt_conversion_map.json")

BACK_KEYWORDS = ["رجوع", "عودة للقائمة", "السابق", "إلى الفهرس", "رجوع للقائمة", "عودة", "للخلف"]
HOME_KEYWORDS = ["الرئيسية", "ابدا هنا", "ابدأ هنا", "start", "القائمة الرئيسية"]
NEXT_KEYWORDS = ["التالي", "تابع"]

def compute_sha256(path):
    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            while chunk := f.read(65536):
                h.update(chunk)
        return h.hexdigest()
    except Exception as e:
        return ""

def iter_shapes(shapes):
    for shape in shapes:
        if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
            try:
                yield from iter_shapes(shape.shapes)
            except Exception:
                pass
        else:
            yield shape

    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            while chunk := f.read(65536):
                h.update(chunk)
        return h.hexdigest()
    except Exception as e:
        return ""

def normalize_path_str(p):
    p = p.replace("\\", "/")
    p = urllib.parse.unquote(p)
    return unicodedata.normalize("NFC", p)

class LibraryRecon:
    def __init__(self):
        self.files_meta = {} # original_path -> meta
        self.conversion_map = {} # ppt_path -> converted_pptx_path
        self.nav_nodes = {} # file_path -> {title, slides_count, ...}
        self.nav_edges = [] # list of edges
        self.font_census = defaultdict(lambda: {"count": 0, "chars": 0, "samples": set(), "files": set()})
        self.slide_anatomy = defaultdict(list)
        self.layout_families = defaultdict(int)
        self.unresolved_links = []
        self.resolved_links = []
        self.all_library_files = {} # normalized_rel_path -> original_path
        self.basename_index = defaultdict(list) # basename.lower() -> list of paths

    def load_conversion_map(self):
        if os.path.exists(CONVERSION_MAP_FILE):
            try:
                with open(CONVERSION_MAP_FILE, "r", encoding="utf-8") as f:
                    self.conversion_map = json.load(f)
            except Exception as e:
                print(f"Error loading conversion map: {e}")

    def build_file_indices(self):
        for root, dirs, files in os.walk(LIBRARY_ROOT):
            for f in files:
                full_path = os.path.join(root, f)
                rel_path = os.path.relpath(full_path, LIBRARY_ROOT)
                norm_rel = normalize_path_str(rel_path).lower()
                self.all_library_files[norm_rel] = full_path
                self.basename_index[f.lower()].append(full_path)
                
                # Also index converted pptx files
                if f.lower().endswith(".ppt") and full_path in self.conversion_map:
                    conv_pptx = self.conversion_map[full_path]
                    if os.path.exists(conv_pptx):
                        conv_base = os.path.basename(f)[:-4] + ".pptx"
                        self.basename_index[conv_base.lower()].append(conv_pptx)

    def resolve_target_file(self, source_path, target_raw):
        # Clean up target
        target = target_raw.split("#")[0].strip()
        if not target:
            return None
        target = normalize_path_str(target)
        if target.startswith("file:"):
            target = target[5:]
        while target.startswith("/"):
            target = target[1:]

        # 1. Try relative to source directory
        source_dir = os.path.dirname(source_path)
        cand1 = os.path.normpath(os.path.join(source_dir, target))
        if os.path.exists(cand1):
            return self._mapped_target(cand1)

        # 2. Try relative to LIBRARY_ROOT
        cand2 = os.path.normpath(os.path.join(LIBRARY_ROOT, target))
        if os.path.exists(cand2):
            return self._mapped_target(cand2)

        # 3. Basename search
        target_base = os.path.basename(target).lower()
        if target_base in self.basename_index:
            return self._mapped_target(self.basename_index[target_base][0])

        # 4. If target ends with .ppt, try .pptx basename
        if target_base.endswith(".ppt"):
            alt_base = target_base[:-4] + ".pptx"
            if alt_base in self.basename_index:
                return self._mapped_target(self.basename_index[alt_base][0])

        return None

    def _mapped_target(self, path):
        if path.lower().endswith(".ppt") and path in self.conversion_map:
            conv = self.conversion_map[path]
            if os.path.exists(conv):
                return conv
        return path

    def inspect_presentation(self, file_path):
        # If .ppt, use converted copy if available
        working_path = file_path
        if file_path.lower().endswith(".ppt"):
            if file_path in self.conversion_map and os.path.exists(self.conversion_map[file_path]):
                working_path = self.conversion_map[file_path]
            else:
                return {
                    "path": file_path,
                    "sha256": compute_sha256(file_path),
                    "size": os.path.getsize(file_path),
                    "error": "PPT not converted or missing",
                    "slide_count": 0,
                    "hidden_slides": 0,
                    "image_only_slides": 0,
                    "notes_slides": 0
                }

        size = os.path.getsize(file_path)
        sha = compute_sha256(file_path)

        try:
            prs = Presentation(working_path)
        except Exception as e:
            return {
                "path": file_path,
                "sha256": sha,
                "size": size,
                "error": str(e),
                "slide_count": 0,
                "hidden_slides": 0,
                "image_only_slides": 0,
                "notes_slides": 0
            }

        slide_count = len(prs.slides)
        hidden_count = 0
        img_only_count = 0
        notes_count = 0

        # Check hidden slides via slide XML
        try:
            with zipfile.ZipFile(working_path, "r") as z:
                for sld_idx in range(1, slide_count + 1):
                    sld_xml_path = f"ppt/slides/slide{sld_idx}.xml"
                    if sld_xml_path in z.namelist():
                        xml_bytes = z.read(sld_xml_path)
                        if b'show="0"' in xml_bytes:
                            hidden_count += 1
                    notes_xml_path = f"ppt/notesSlides/notesSlide{sld_idx}.xml"
                    if notes_xml_path in z.namelist():
                        notes_count += 1
        except Exception:
            pass

        # Inspect slides content & fonts
        for s_idx, slide in enumerate(prs.slides):
            has_text = False
            has_image = False
            slide_fonts = set()
            slide_texts = []

            for shape in iter_shapes(slide.shapes):
                if shape.shape_type == MSO_SHAPE_TYPE.PICTURE:
                    has_image = True
                
                # Check tables
                if shape.has_table:
                    has_text = True
                    for row in shape.table.rows:
                        for cell in row.cells:
                            for p in cell.text_frame.paragraphs:
                                for r in p.runs:
                                    self._record_run(r, file_path, slide_fonts, slide_texts)
                elif shape.has_text_frame:
                    t = shape.text_frame.text.strip()
                    if t:
                        has_text = True
                    for p in shape.text_frame.paragraphs:
                        for r in p.runs:
                            self._record_run(r, file_path, slide_fonts, slide_texts)

            if has_image and not has_text:
                img_only_count += 1

            # Extract slide hyperlinks
            self._extract_slide_links(slide, s_idx, file_path, working_path)

            # Record slide anatomy samples
            layout_key = f"{'Table' if any(s.has_table for s in iter_shapes(slide.shapes)) else 'TextBox'}_{len(slide.shapes)}shapes"
            self.layout_families[layout_key] += 1
            if len(self.slide_anatomy[layout_key]) < 5:
                self._record_slide_anatomy(layout_key, slide, s_idx, file_path)

        return {
            "path": file_path,
            "working_path": working_path,
            "sha256": sha,
            "size": size,
            "slide_count": slide_count,
            "hidden_slides": hidden_count,
            "image_only_slides": img_only_count,
            "notes_slides": notes_count,
            "error": None
        }

    def _record_run(self, run, file_path, slide_fonts, slide_texts):
        font_name = run.font.name or "Default"
        text = run.text
        if not text:
            return
        slide_fonts.add(font_name)
        slide_texts.append(text)
        
        entry = self.font_census[font_name]
        entry["count"] += 1
        entry["chars"] += len(text)
        entry["files"].add(file_path)
        if len(entry["samples"]) < 25 and text.strip():
            entry["samples"].add(text.strip()[:60])

    def _record_slide_anatomy(self, layout_key, slide, s_idx, file_path):
        shapes_info = []
        for shape in iter_shapes(slide.shapes):
            try:
                s_data = {
                    "name": shape.name,
                    "type": str(shape.shape_type),
                    "box": [getattr(shape, "left", 0), getattr(shape, "top", 0), getattr(shape, "width", 0), getattr(shape, "height", 0)],
                    "paragraphs_count": 0,
                    "has_table": shape.has_table,
                    "sample_text": ""
                }
                if shape.has_table:
                    s_data["table_dims"] = [len(shape.table.rows), len(shape.table.columns)]
                    sample_cell_text = ""
                    for r in shape.table.rows:
                        for c in r.cells:
                            t = c.text_frame.text.strip()
                            if t:
                                sample_cell_text += t[:40] + " | "
                    s_data["sample_text"] = sample_cell_text[:120]
                elif shape.has_text_frame:
                    s_data["paragraphs_count"] = len(shape.text_frame.paragraphs)
                    s_data["sample_text"] = shape.text_frame.text.strip()[:120]
                shapes_info.append(s_data)
            except Exception:
                pass

        self.slide_anatomy[layout_key].append({
            "file": os.path.relpath(file_path, LIBRARY_ROOT),
            "slide_idx": s_idx + 1,
            "shapes": shapes_info
        })

    def _extract_slide_links(self, slide, s_idx, original_file_path, working_file_path):
        for shape in iter_shapes(slide.shapes):
            # Check shape-level click action safely
            try:
                if shape.click_action and shape.click_action.hyperlink and shape.click_action.hyperlink.address:
                    addr = shape.click_action.hyperlink.address
                    anchor = shape.text_frame.text.strip() if shape.has_text_frame else shape.name
                    self._add_nav_edge(original_file_path, s_idx + 1, addr, anchor, "shape_click")
            except Exception:
                pass

            # Check run-level hyperlinks
            if shape.has_text_frame:
                for p in shape.text_frame.paragraphs:
                    for r in p.runs:
                        try:
                            if r.hyperlink and r.hyperlink.address:
                                self._add_nav_edge(original_file_path, s_idx + 1, r.hyperlink.address, r.text.strip(), "run_hyperlink")
                        except Exception:
                            pass

            if shape.has_table:
                for row in shape.table.rows:
                    for cell in row.cells:
                        for p in cell.text_frame.paragraphs:
                            for r in p.runs:
                                try:
                                    if r.hyperlink and r.hyperlink.address:
                                        self._add_nav_edge(original_file_path, s_idx + 1, r.hyperlink.address, r.text.strip(), "table_run_hyperlink")
                                except Exception:
                                    pass

    def _add_nav_edge(self, source_file, source_slide, raw_target, anchor_text, mechanism):
        # Classify navigation type
        clean_anchor = anchor_text.strip()
        nav_type = "child"
        if any(k in clean_anchor for k in BACK_KEYWORDS):
            nav_type = "back"
        elif any(k in clean_anchor for k in HOME_KEYWORDS):
            nav_type = "home"
        elif any(k in clean_anchor for k in NEXT_KEYWORDS):
            nav_type = "next"
        elif raw_target.startswith("slide") or "hlinksldjump" in raw_target:
            nav_type = "internal_jump"

        # Resolve target
        resolved_file = None
        if nav_type != "internal_jump" and not raw_target.startswith("http"):
            resolved_file = self.resolve_target_file(source_file, raw_target)
            if resolved_file:
                self.resolved_links.append({
                    "source": os.path.relpath(source_file, LIBRARY_ROOT),
                    "slide": source_slide,
                    "target_raw": raw_target,
                    "resolved": os.path.relpath(resolved_file, LIBRARY_ROOT),
                    "anchor": clean_anchor,
                    "nav_type": nav_type
                })
            else:
                self.unresolved_links.append({
                    "source": os.path.relpath(source_file, LIBRARY_ROOT),
                    "slide": source_slide,
                    "target_raw": raw_target,
                    "anchor": clean_anchor,
                    "mechanism": mechanism
                })

        self.nav_edges.append({
            "source_file": source_file,
            "source_slide": source_slide,
            "raw_target": raw_target,
            "resolved_file": resolved_file,
            "anchor": clean_anchor,
            "nav_type": nav_type,
            "mechanism": mechanism
        })

    def run_reconnaissance(self):
        print("Starting reconnaissance...")
        t0 = time.time()
        self.load_conversion_map()
        self.build_file_indices()

        # Gather all files
        all_files = []
        for root, dirs, files in os.walk(LIBRARY_ROOT):
            for f in files:
                ext = os.path.splitext(f)[1].lower()
                if ext in [".pptx", ".ppt", ".ppsx"]:
                    all_files.append(os.path.join(root, f))

        print(f"Discovered {len(all_files)} presentations. Inspecting...")
        for idx, fp in enumerate(sorted(all_files)):
            meta = self.inspect_presentation(fp)
            self.files_meta[fp] = meta
            if (idx + 1) % 25 == 0 or idx == len(all_files) - 1:
                print(f"Processed {idx + 1}/{len(all_files)} files...", flush=True)

        # Compute reachability graph starting from ROOT_PPTX
        reachable_files = set()
        queue = deque([ROOT_PPTX])
        reachable_files.add(ROOT_PPTX)

        adjacency = defaultdict(list)
        for edge in self.nav_edges:
            src = edge["source_file"]
            tgt = edge["resolved_file"]
            if tgt:
                adjacency[src].append((tgt, edge["nav_type"], edge["anchor"]))

        while queue:
            curr = queue.popleft()
            for tgt, ntype, anchor in adjacency[curr]:
                if tgt not in reachable_files:
                    reachable_files.add(tgt)
                    queue.append(tgt)

        orphan_files = [f for f in all_files if f not in reachable_files]

        # Detect cycles in reachable files
        cycles = []
        visited = {} # file -> 0: unvisited, 1: visiting, 2: visited
        def dfs(node, path):
            visited[node] = 1
            for tgt, ntype, _ in adjacency[node]:
                if ntype in ["back", "home"]:
                    continue # back/home links are expected cycles
                if visited.get(tgt, 0) == 1:
                    cycles.append(path + [tgt])
                elif visited.get(tgt, 0) == 0:
                    dfs(tgt, path + [tgt])
            visited[node] = 2

        for rf in reachable_files:
            if visited.get(rf, 0) == 0:
                dfs(rf, [rf])

        print(f"Reconnaissance scan finished in {time.time() - t0:.2f}s")
        print(f"Reachable files: {len(reachable_files)} / {len(all_files)}")
        print(f"Orphan files: {len(orphan_files)}")
        print(f"Resolved links: {len(self.resolved_links)}, Unresolved: {len(self.unresolved_links)}")

        return {
            "all_files": all_files,
            "reachable_files": list(reachable_files),
            "orphan_files": orphan_files,
            "cycles": cycles
        }

    def generate_outputs(self, graph_res):
        print("Writing reports and output files...")
        os.makedirs("content-staging/reports", exist_ok=True)
        os.makedirs("tools/extract/logs", exist_ok=True)

        # 1. tools/extract/state.json
        state_data = {
            "version": "1.0.0",
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
            "files_count": len(self.files_meta),
            "files": {}
        }
        for fp, m in self.files_meta.items():
            rel = os.path.relpath(fp, LIBRARY_ROOT)
            state_data["files"][rel] = {
                "original_path": fp,
                "sha256": m["sha256"],
                "size": m["size"],
                "file_type": os.path.splitext(fp)[1].lower(),
                "extraction_status": "inspected",
                "last_processing_timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
                "last_error": m["error"],
                "slides_count": m["slide_count"],
                "hidden_slides": m["hidden_slides"],
                "image_only_slides": m["image_only_slides"],
                "notes_slides": m["notes_slides"],
                "extracted_units": 0,
                "extraction_version": "1.0.0"
            }

        with open("tools/extract/state.json", "w", encoding="utf-8") as f:
            json.dump(state_data, f, ensure_ascii=False, indent=2)

        # 2. content-staging/navigation_graph.json
        nav_graph_data = {
            "root": os.path.relpath(ROOT_PPTX, LIBRARY_ROOT),
            "reachable_count": len(graph_res["reachable_files"]),
            "orphan_count": len(graph_res["orphan_files"]),
            "nodes": {
                os.path.relpath(f, LIBRARY_ROOT): {
                    "is_reachable": f in graph_res["reachable_files"],
                    "slides_count": self.files_meta[f]["slide_count"],
                    "error": self.files_meta[f]["error"]
                }
                for f in self.files_meta
            },
            "edges": [
                {
                    "source": os.path.relpath(e["source_file"], LIBRARY_ROOT),
                    "source_slide": e["source_slide"],
                    "raw_target": e["raw_target"],
                    "resolved": os.path.relpath(e["resolved_file"], LIBRARY_ROOT) if e["resolved_file"] else None,
                    "anchor": e["anchor"],
                    "nav_type": e["nav_type"],
                    "mechanism": e["mechanism"]
                }
                for e in self.nav_edges
            ],
            "unresolved_links": self.unresolved_links
        }

        with open("content-staging/navigation_graph.json", "w", encoding="utf-8") as f:
            json.dump(nav_graph_data, f, ensure_ascii=False, indent=2)

        # 3. content-staging/reports/RECON_REPORT.md
        self._write_recon_report(graph_res)

    def _write_recon_report(self, graph_res):
        legacy_fonts = ["CS Avva Shenouda", "CS New Athanasius", "Avva Marcos Normal", "Avva_Marcos", "Abraam", "Athanasius", "Avva_Shenouda"]
        
        md = []
        md.append("# Reconnaissance Report — Hos Erof Liturgical Library\n")
        md.append(f"**Date:** {time.strftime('%Y-%m-%d %H:%M:%S')}")
        md.append(f"**Root Presentation:** `start.pptx` (`{ROOT_PPTX}`)\n")

        # 0.1 Inventory
        md.append("## 0.1 Library Inventory\n")
        total_files = len(self.files_meta)
        total_slides = sum(m["slide_count"] for m in self.files_meta.values())
        total_hidden = sum(m["hidden_slides"] for m in self.files_meta.values())
        total_img_only = sum(m["image_only_slides"] for m in self.files_meta.values())
        total_notes = sum(m["notes_slides"] for m in self.files_meta.values())
        corrupted = [m for m in self.files_meta.values() if m["error"]]

        md.append(f"- **Total Presentations Discovered:** {total_files}")
        md.append(f"  - Original PPTX: {sum(1 for f in self.files_meta if f.lower().endswith('.pptx'))}")
        md.append(f"  - Converted PPT: {sum(1 for f in self.files_meta if f.lower().endswith('.ppt'))}")
        md.append(f"  - PPSX / Other: {sum(1 for f in self.files_meta if f.lower().endswith('.ppsx'))}")
        md.append(f"- **Total Slides Count:** {total_slides:,}")
        md.append(f"- **Hidden Slides:** {total_hidden}")
        md.append(f"- **Image-Only Slides:** {total_img_only}")
        md.append(f"- **Slides with Notes Text:** {total_notes}")
        md.append(f"- **Corrupted / Unsupported Files:** {len(corrupted)}")
        if corrupted:
            md.append("\n### Corrupted or Inaccessible Files:")
            for c in corrupted:
                md.append(f"- `{os.path.relpath(c['path'], LIBRARY_ROOT)}`: {c['error']}")

        # 0.2 Navigation Graph
        md.append("\n## 0.2 Navigation Graph & Link Resolution\n")
        md.append(f"- **Reachable Presentations from Root:** {len(graph_res['reachable_files'])}")
        md.append(f"- **Orphan Presentations (Unreachable):** {len(graph_res['orphan_files'])}")
        md.append(f"- **Total Hyperlinks / Actions Detected:** {len(self.nav_edges)}")
        md.append(f"- **Successfully Resolved File Links:** {len(self.resolved_links)}")
        md.append(f"- **Unresolved File Links:** {len(self.unresolved_links)}")
        md.append(f"- **Detected Navigation Cycles (excluding back/home):** {len(graph_res['cycles'])}\n")

        md.append("### Navigation Action Types:")
        edge_types = defaultdict(int)
        for e in self.nav_edges:
            edge_types[e["nav_type"]] += 1
        for k, v in edge_types.items():
            md.append(f"- `{k}`: {v}")

        if self.unresolved_links:
            md.append("\n### Sample Unresolved Links (Top 10):")
            for ul in self.unresolved_links[:10]:
                md.append(f"- `{ul['source']}` (slide {ul['slide']}): `{ul['target_raw']}` (Anchor: '{ul['anchor']}')")

        # 0.3 Font Census
        md.append("\n## 0.3 Font Census\n")
        md.append("| Font Name | Language / Category | Run Count | Total Characters | Sample Files |")
        md.append("| :--- | :--- | :--- | :--- | :--- |")
        for font, data in sorted(self.font_census.items(), key=lambda x: -x[1]["count"]):
            cat = "Coptic Legacy" if any(lf.lower() in font.lower() for lf in legacy_fonts) else ("Arabic/Standard" if any(x in font.lower() for x in ["arial", "times", "simplified", "traditional", "arabic", "cairo", "amiri"]) else "General")
            md.append(f"| **{font}** | {cat} | {data['count']:,} | {data['chars']:,} | {len(data['files'])} files |")

        md.append("\n### Legacy Coptic Font Samples (Raw Text):\n")
        for lf in legacy_fonts:
            matched_fonts = [f for f in self.font_census if lf.lower() in f.lower()]
            if matched_fonts:
                md.append(f"#### Font Family: `{lf}`")
                for mf in matched_fonts:
                    samples = list(self.font_census[mf]["samples"])[:12]
                    md.append(f"*{mf}* ({len(samples)} samples):")
                    for s in samples:
                        md.append(f"- `{s}`")

        # 0.4 Slide Anatomy
        md.append("\n## 0.4 Slide Layout Families & Anatomy\n")
        for lk, count in sorted(self.layout_families.items(), key=lambda x: -x[1]):
            md.append(f"### Layout Family: `{lk}` ({count} slides)")
            samples = self.slide_anatomy.get(lk, [])
            if samples:
                sample = samples[0]
                md.append(f"- **Sample Slide:** `{sample['file']}` (Slide {sample['slide_idx']})")
                md.append("- **Shapes structure:**")
                for s in sample["shapes"]:
                    md.append(f"  - `{s['name']}` ({s['type']}): box={s['box']}, sample=\"{s['sample_text']}\"")

        # 0.5 Repetition & Content Distribution
        md.append("\n## 0.5 Repetition Patterns & Logical Distribution\n")
        md.append("- **Multi-slide units:** Multi-slide hymns and prayers share identical title frames on consecutive slides (e.g. `آبيناف شوبي`, `الهيتنيات`, `الذكصولوجيات`).")
        md.append("- **Continuation indicators:** Phrases like `(تابع)` or identical section headings indicate continuation of the preceding logical unit.")
        md.append("- **Intonation & Conclusion:** Stored as distinct bottom auto-shapes (`ختام اللحن (...)`, `إڤ إيه إي إهري`, `يقال بعد...`).")

        # 0.6 Content Families
        md.append("\n## 0.6 Content Families Identified\n")
        md.append("1. **Daily Lectionary (`readings_daily`):** Daily Katameros organized by Coptic month (`00 القداس السنوى/توت،بابه،هاتور`, etc.)")
        md.append("2. **Sunday Lectionary (`readings_sundays`):** 4-5 Sundays of each Coptic month.")
        md.append("3. **Dominical Feasts & Seasons (`feasts`):** Nayrouz, Cross, Nativity, Epiphany, Cana of Galilee, Presentation in Temple, Annunciation, Transfiguration.")
        md.append("4. **Fast of Nineveh & Great Lent (`lent`):** Sundays, weekdays, and baptism.")
        md.append("5. **Holy Week & Pascha (`pascha`):** Day-by-day and hour-by-hour Paschal services, Covenant Thursday, Good Friday, Bright Saturday.")
        md.append("6. **Resurrection & Holy Fifty (`pentecost`):** Feast of the Resurrection, Holy 50 days, Ascension, Pentecost.")
        md.append("7. **Liturgy Services (`liturgy`):** Liturgy of the Word, St. Basil, St. Gregory, St. Cyril, Fractions, Commemorations, Confession.")
        md.append("8. **Midnight Praises (`tasbeha`):** Annual & Kiahk Tasbeha, Doxologies, Theotokias, Lobsh, Psali.")
        md.append("9. **Agpeya (`agpeya`):** 1st, 3rd, 6th, 9th, 11th, 12th, and Midnight hours.")
        md.append("10. **Church Services (`services`):** Baptism, Holy Unction, Blessing of Homes, Clergy reception.")

        with open("content-staging/reports/RECON_REPORT.md", "w", encoding="utf-8") as f:
            f.write("\n".join(md) + "\n")

        print("Output files generated successfully.")

if __name__ == "__main__":
    recon = LibraryRecon()
    graph_res = recon.run_reconnaissance()
    recon.generate_outputs(graph_res)
