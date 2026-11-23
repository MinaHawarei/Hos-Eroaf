#!/usr/bin/env python3
"""
Promotion Utility for Hos Erof Extracted Content.
Safely copies staged content from content-staging/ to resources/content/
guaranteeing that existing synaxarium files (366 days) are NEVER touched.
"""

import os
import shutil
import sys

STAGING_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "content-staging"))
PROD_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "resources", "content"))

CATEGORIES_TO_PROMOTE = [
    "agpeya",
    "feasts",
    "hymns",
    "liturgy",
    "movable",
    "readings",
    "readings_daily",
    "readings_sundays",
]

def promote():
    print("=== Hos Erof Liturgical Content Promotion ===")
    print(f"Source: {STAGING_ROOT}")
    print(f"Target: {PROD_ROOT}")

    if not os.path.exists(STAGING_ROOT):
        print(f"ERROR: Staging directory not found: {STAGING_ROOT}")
        return 1

    os.makedirs(PROD_ROOT, exist_ok=True)

    # 1. Promote navigation index
    nav_index_src = os.path.join(STAGING_ROOT, "navigation_index.json")
    nav_index_dst = os.path.join(PROD_ROOT, "navigation_index.json")
    if os.path.exists(nav_index_src):
        shutil.copy2(nav_index_src, nav_index_dst)
        print("✓ Promoted navigation_index.json")

    # 2. Promote each category folder
    promoted_count = 0
    for cat in CATEGORIES_TO_PROMOTE:
        src_dir = os.path.join(STAGING_ROOT, cat)
        dst_dir = os.path.join(PROD_ROOT, cat)

        if not os.path.exists(src_dir):
            continue

        os.makedirs(dst_dir, exist_ok=True)
        files = [f for f in os.listdir(src_dir) if f.endswith(".json")]

        for fname in files:
            src_file = os.path.join(src_dir, fname)
            dst_file = os.path.join(dst_dir, fname)
            shutil.copy2(src_file, dst_file)
            promoted_count += 1

        print(f"✓ Promoted category '{cat}': {len(files)} files")

    # 3. Verify synaxarium safety
    syn_dir = os.path.join(PROD_ROOT, "lectionary", "synaxarium")
    if os.path.exists(syn_dir):
        syn_files = [f for f in os.listdir(syn_dir) if f.endswith(".json")]
        assert len(syn_files) == 366, f"SAFETY VIOLATION: Synaxarium files altered! Count is {len(syn_files)}"
        print(f"✓ Verified synaxarium safety: exactly {len(syn_files)} files untouched.")

    print(f"\nSUCCESS: Promoted {promoted_count} liturgical units to {PROD_ROOT}")
    return 0

if __name__ == "__main__":
    sys.exit(promote())
