#!/usr/bin/env python3
"""
Verify determinism of the extraction pipeline.
Runs extraction twice on sample presentations and compares outputs for
byte-for-byte identity across repeated runs.
"""

import sys
import os
import json
import hashlib
from pipeline import ExtractorPipeline

SAMPLE_FILES = [
    "/mnt/MINA/projects/Hos_Erof2/slalawat/slalawat/01 عيد النيروز إلى 16 توت/01- عشية عيد النيروز.pptx",
    "/mnt/MINA/projects/Hos_Erof2/slalawat/slalawat/01 عيد النيروز إلى 16 توت/02- باكر عيد النيروز.pptx"
]

def hash_obj(obj):
    s = json.dumps(obj, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(s.encode("utf-8")).hexdigest()

def test_determinism():
    print("Testing extraction determinism...")
    pipeline1 = ExtractorPipeline(state_path="/tmp/state_det_1.json")
    pipeline2 = ExtractorPipeline(state_path="/tmp/state_det_2.json")

    units_run1 = []
    for f in SAMPLE_FILES:
        res = pipeline1.extract_presentation(f)
        units_run1.extend(res)

    units_run2 = []
    for f in SAMPLE_FILES:
        res = pipeline2.extract_presentation(f)
        units_run2.extend(res)

    assert len(units_run1) == len(units_run2), f"Length mismatch: {len(units_run1)} vs {len(units_run2)}"
    assert len(units_run1) > 0, "No units were extracted from sample files!"

    mismatches = 0
    for u1, u2 in zip(units_run1, units_run2):
        h1 = hash_obj(u1)
        h2 = hash_obj(u2)
        if h1 != h2:
            print(f"Determinism mismatch in unit {u1.get('id')}: {h1} != {h2}")
            mismatches += 1

    # Cleanup temp state files
    for p in ("/tmp/state_det_1.json", "/tmp/state_det_2.json"):
        if os.path.exists(p):
            os.remove(p)

    if mismatches == 0:
        print(f"SUCCESS: 100% byte-identical determinism confirmed across all {len(units_run1)} extracted units.")
        return 0
    else:
        print(f"FAILED: {mismatches} non-deterministic units detected.")
        return 1

if __name__ == "__main__":
    sys.exit(test_determinism())
