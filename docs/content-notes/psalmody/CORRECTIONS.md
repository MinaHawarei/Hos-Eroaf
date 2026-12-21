# Psalmody line corrections

The table of documented line repairs lives with the test that needs it:
`src/tests/fixtures/psalmody-corrections.tsv`.

It moved out of this folder because `psalmodyContent.test.ts` reads it to compare
each unit's text with the recorded digest of its source deck. When the table sat
under `docs/`, a checkout without that folder (or a repo that never carried it)
made the test report «text differs from its source deck» instead of saying the
table was missing. The test now requires the fixture and fails with the path when
it is absent.

`CORRECTIONS_LOG.tsv` in this folder stays as the record of what was corrected
and why.
