# Rite order report

Independent verifier: direct reads of the root and unit PPTX files. Sequence status: 1 pass, 5 fail, 3 unverifiable.

The root library menu and slide order take precedence. Each sequence below is checked against the root PowerPoint hyperlinks, unit source slide ranges, and reconstructed row source positions.

| Service sequence | Status | Entries | Row order | Findings |
|---|---:|---:|---|---|
| `liturgy_of_the_word` | pass | 1 | pass | — |
| `liturgy_st_basil` | fail | 9 | pass | slide order moves backward within صلوات الأجبية/01 الساعة الثالثة.pptx: 49 after 55; slide order moves backward within صلوات الأجبية/01 الساعة الثالثة.pptx: 2 after 49 |
| `liturgy_st_cyril` | unverifiable | 2 | pass | no matching root-menu link sequence |
| `liturgy_st_gregory` | fail | 4 | pass | slide order moves backward within صلوات الأجبية/01 الساعة الثالثة.pptx: 49 after 55 |
| `midnight_praise` | fail | 3 | pass | slide order moves backward within صلوات الأجبية/07 نصف الليل.pptx: 64 after 79 |
| `placeholders` | fail | 0 | pass | sequence has no mapped unit entries |
| `raising_of_incense_matins` | unverifiable | 4 | pass | no matching root-menu link sequence |
| `raising_of_incense_vespers` | unverifiable | 4 | pass | no matching root-menu link sequence |
| `sacramental_services` | fail | 0 | pass | sequence has no mapped unit entries |

Only Liturgy of the Word passes sequence order. Basil, Gregory, and Midnight Praise have backward slide ranges; the placeholder and sacramental sequences have no mapped units and fail the nonempty-sequence gate. Cyril and both Raising Incense sequences remain unverifiable against root menu links. Reconstructed row positions pass PPTX order in all nine sequences. No external material was used to change the PowerPoint order.

Order-only external cross-checks:

- [St-Takla St. Basil Liturgy index](https://st-takla.org/Lyrics-Spiritual-Songs/Words-of-Coptic-Alhan-Tasbeha-Kodas/Arabic-Coptic-Liturgy-Lyrics/Arab-Copts-Mass-Book-002-index-El-Kodas-El-Basily.html), retrieved 2026-11-24: broad component order.
- [CopticChurch.net St. Basil Liturgy PDF](https://copticchurch.net/pdf/liturgy/liturgy_of_st_basil.pdf), retrieved 2026-11-24: broad offertory, catechumens, faithful grouping.
- Both sources agree on broad stages; the PowerPoint remains authoritative where details differ or the verifier is inconclusive.
