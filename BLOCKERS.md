# Blockers

| Blocker | Evidence / attempts | Effect | Resume path |
|---|---|---|---|
| Unresolved language/layout/alignment | `row-v2-source/QUALITY_FLAGS.json`: 60,472 slides/unit records need source column evidence; 167,949 source rows remain language-unresolved. | Source-derived content cannot be promoted without review. | Inspect each cited PPTX slide and add deterministic layout evidence; rerun letters-skeleton, schema, and presentation gates. |
| Provenance and slide coverage | `row-v2-source/coverage-conformance.json`: 423/508 files, 4,825 slides unconsumed without explicit ignore reasons; 12 units lack provenance. | Coverage gate fails. | Add evidence-backed unit provenance and an explicit reason for each ignored slide, then rerun coverage. |
| Rite order | `row-v2-source/order-conformance.json`: 1/9 pass, 5/9 fail, 3/9 unverifiable. Basil/Gregory/Midnight Praise have backward slide transitions; the placeholder and sacramental sequences have no mapped units; Cyril and both Raising Incense sequences lack conclusive root menu sequence evidence. | Order gate fails. | Verify against the library PPTX and update sequence data only where direct evidence establishes the order. |
| Windows NSIS installer | `npx electron-builder --win nsis --x64` packages Windows app then fails `spawn wine ENOENT`; no usable installer produced. | Required installer gate fails. | Run the exact command on Windows or a host with Wine. |
| Manual presentation smoke review | No full deck export was produced for each service or Katameros feast/leap-year/Nasie sample in this run. | Requested presentation smoke gate remains unverified. | After language/order review, generate decks for each service plus ordinary, Sunday, feast, leap-year and Nasie dates; inspect line layout and placeholders. |
