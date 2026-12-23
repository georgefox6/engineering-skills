# What does `$init-ui` add to written standards?

**The scaffold cut median setup time by 49% and output tokens by 76%.** Both guided groups completed 11 of 12 setups within ten minutes. All 12 skill submissions built independently, including the one that timed out during verification.

22 December 2026 · GPT-6.3 Astra Medium · 45 trials · [Method](../README.md)

| New apps | Plain request | Standards only | Standards + skill |
| --- | ---: | ---: | ---: |
| Accepted in time | 12/12 | 11/12 | 11/12 |
| Clean build | 12/12 | 11/12 | 12/12 |
| Median time | 124.5 s | 417.5 s | 214 s |
| Mean input | 166,858 | 708,358 | 350,146 |
| Cached input | 157,124 | 686,452 | 334,186 |
| Uncached input | 9,734 | 21,906 | 15,960 |
| Mean output | 1,390 | 5,667 | 1,365 |

Against standards alone, the skill used **51% fewer input tokens** and **27% fewer uncached input tokens**. Medians include timeouts. Means use completed runs with usage data (12, 11 and 11 respectively). All nine existing-app controls passed.

Plain requests were fastest. They did not require the preferred stack or a combined check script. Both guided groups supplied the theme, routing, Query provider and shared client in every app.

## Lessons retained from earlier evaluations

- A production build passed while the development page was blank. Keep a browser check alongside the build. The current probe covers the built page only.
- Keep feature development separate from scaffolding. The earlier mixed suite asked for product features and used different acceptance criteria.
- Specify the destination and use the skill’s bundled standards for [model comparisons](model-comparison.md). An extra guidance folder interfered with root scaffolding.
