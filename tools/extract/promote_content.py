#!/usr/bin/env python3
"""
Promotion Utility for Hos Erof Extracted Content.
Safely copies staged content from content-staging/ to resources/content/
guaranteeing that existing synaxarium files (366 days) are NEVER touched,
updates content-version.json and generates a complete content-manifest.json.
"""

import os
import sys
import json
import shutil
import hashlib

STAGING_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "content-staging"))
PROD_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "resources", "content"))

CATEGORIES_TO_PROMOTE = [
    "agpeya",
    "feasts",
    "hymns",
    "liturgy",
    "readings_daily",
    "readings_sundays",
    "sequences",
]

EXPECTED_SYNAXARIUM_RAW_HASH = "34d145569b5a5fe47f4d8711f8fc034249e8eb70ebc664d55470a9bde3547c1f"

def compute_synaxarium_hash(syn_dir: str) -> tuple[int, str]:
    if not os.path.exists(syn_dir):
        return 0, ""
    files = sorted([f for f in os.listdir(syn_dir) if f.endswith(".json")])
    hasher = hashlib.sha256()
    for fname in files:
        fpath = os.path.join(syn_dir, fname)
        with open(fpath, "rb") as f:
            hasher.update(f.read())
    return len(files), hasher.hexdigest()

def compute_file_sha256(filepath: str) -> str:
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest()

def promote():
    print("==================================================")
    print("=== Hos Erof Liturgical Content Promotion ===")
    print("==================================================")
    print(f"Staging Root:    {STAGING_ROOT}")
    print(f"Production Root: {PROD_ROOT}")

    if not os.path.exists(STAGING_ROOT):
        print(f"ERROR: Staging directory not found: {STAGING_ROOT}")
        return 1

    syn_dir = os.path.join(PROD_ROOT, "lectionary", "synaxarium")
    init_count, init_hash = compute_synaxarium_hash(syn_dir)
    print(f"Pre-promotion Synaxarium check: {init_count} files, content hash: {init_hash}")
    if init_count != 366 or init_hash != EXPECTED_SYNAXARIUM_RAW_HASH:
        print(f"ERROR: Initial synaxarium checksum or count does not match expected!")
        return 1

    os.makedirs(PROD_ROOT, exist_ok=True)

    # 1. Promote navigation index
    nav_index_src = os.path.join(STAGING_ROOT, "navigation_index.json")
    nav_index_dst = os.path.join(PROD_ROOT, "navigation_index.json")
    if os.path.exists(nav_index_src):
        shutil.copy2(nav_index_src, nav_index_dst)
        print("✓ Promoted navigation_index.json")
    else:
        print("WARNING: navigation_index.json not found in staging!")

    # 2. Promote each category folder
    category_counts = {}
    for cat in CATEGORIES_TO_PROMOTE:
        src_dir = os.path.join(STAGING_ROOT, cat)
        dst_dir = os.path.join(PROD_ROOT, cat)

        if not os.path.exists(src_dir):
            print(f"Skipping missing category '{cat}'")
            continue

        os.makedirs(dst_dir, exist_ok=True)
        files = [f for f in os.listdir(src_dir) if f.endswith(".json")]

        for fname in files:
            src_file = os.path.join(src_dir, fname)
            dst_file = os.path.join(dst_dir, fname)
            shutil.copy2(src_file, dst_file)

        category_counts[cat] = len(files)
        print(f"✓ Promoted category '{cat}': {len(files)} files")

    # 3. Verify synaxarium safety post-promotion
    post_count, post_hash = compute_synaxarium_hash(syn_dir)
    print(f"Post-promotion Synaxarium check: {post_count} files, content hash: {post_hash}")
    assert post_count == 366, f"SAFETY VIOLATION: Synaxarium file count changed! Count={post_count}"
    assert post_hash == EXPECTED_SYNAXARIUM_RAW_HASH, f"SAFETY VIOLATION: Synaxarium hash altered!"
    print("✓ Synaxarium verified 100% untouched and byte-identical.")

    # 4. Update content-version.json
    version_file = os.path.join(PROD_ROOT, "content-version.json")
    version_data = {
        "version": "2.0.0",
        "name": "Hos Erof Liturgical Content",
        "updated_at": "2026-11-23"
    }
    with open(version_file, "w", encoding="utf-8") as f:
        json.dump(version_data, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print("✓ Updated content-version.json to version 2.0.0")

    # 5. Build full content-manifest.json
    print("Generating updated content-manifest.json...")
    manifest_files = {}
    for root, dirs, files in os.walk(PROD_ROOT):
        # Exclude hidden directories or tmp files
        dirs[:] = [d for d in dirs if not d.startswith(".")]
        for fname in sorted(files):
            if fname.startswith(".") or fname in ("content-manifest.json", "content-version.json"):
                continue
            if not fname.endswith(".json"):
                continue

            full_path = os.path.join(root, fname)
            rel_path = os.path.relpath(full_path, PROD_ROOT).replace("\\", "/")
            file_hash = compute_file_sha256(full_path)
            manifest_files[rel_path] = {
                "bundledHash": file_hash,
                "userModified": False
            }

    manifest = {
        "version": "2.0.0",
        "files": manifest_files
    }
    manifest_file = os.path.join(PROD_ROOT, "content-manifest.json")
    with open(manifest_file, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print(f"✓ Generated content-manifest.json with {len(manifest_files)} indexed files")

    print("\nPromotion Summary:")
    for cat, count in category_counts.items():
        print(f"  - {cat:20s}: {count} files")
    print(f"  - synaxarium (preserved): 366 files")
    print(f"Total files in production: {len(manifest_files)}")
    print("\nPromotion completed successfully!")
    return 0

if __name__ == "__main__":
    sys.exit(promote())
