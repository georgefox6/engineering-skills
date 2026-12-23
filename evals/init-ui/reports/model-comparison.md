# Which model should run `$init-ui`?

**Use GPT-6 Luna Low for routine scaffolding.** It matched Sol Low on acceptance and blind review at **94.1% lower estimated cost**. Choose Sol Low if saving five seconds at the median matters more.

23 December 2026 · 30 trials · [Method and pricing](../README.md)

| Outcome | GPT-6 Luna Low | GPT-6.2 Sol Low |
| --- | ---: | ---: |
| New apps accepted | 12/12 | 12/12 |
| Existing apps preserved | 3/3 | 3/3 |
| Blind review | 99.8/100 | 99.8/100 |
| Median time | 95.5 s | **90.5 s** |
| Estimated credits per app | **0.0960** | 1.6363 |
| Estimated USD per app | **$0.00384** | $0.06545 |
| Estimated USD per 100 apps | **$0.38** | $6.55 |

## Blind review

All 24 new apps matched their reference source and instructions. Every app passed the clean build, type checks, browser checks, axe scan and full check script. Each model lost points once for omitting the verification command in its handover. Both generated guides included it.

## Average tokens per new app

| Tokens | Luna Low | Sol Low | Luna vs Sol |
| --- | ---: | ---: | ---: |
| Input | 182,615 | 273,810 | 33.3% fewer |
| Cached input | 164,224 | 258,589 | 36.5% fewer |
| Uncached input | 18,391 | 15,220 | 20.8% more |
| Output | 718 | 915 | 21.6% fewer |
| Reasoning | 76 | 10 | 66 more |

Time, usage and cost exclude existing-app controls. Input includes cached tokens and output includes reasoning. Values are rounded independently. USD figures use API-equivalent rates. Actual charges depend on the account.

**Scope.** An earlier comparison favoured Sol after Luna misplaced root apps. This rerun used explicit paths, bundled standards and a revised scaffold. Luna placed all six root apps correctly. The result applies to those conditions. Nine pilot runs with different instructions were excluded.
