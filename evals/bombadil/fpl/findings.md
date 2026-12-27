# FPL Assistant and Bombadil · 27 December 2026

**Keep Bombadil available for targeted, stateful exploration. Use Playwright for repeatable feature checks. Defer a standalone skill.** Native Windows failed, but the [local npm adapter](../README.md) worked with WSL 1 and the existing Windows Playwright browser.

## What changed the result

The FPL Assistant fixture has seven deliberately faulty versions and an unseeded control. R08 adds a matched control for the one-shot 503. Each test had up to 12 seconds and stopped at the first violation. Scenarios were known during design. The same TypeScript specification ran across all cases within each mode. No spec references a scenario ID or reads app internals.

| Exact symptom detected | Stock | FPL rules | Guided | Guided with concurrent picks |
| --- | ---: | ---: | ---: | ---: |
| V01 · Combined filters | 0/2 | 0/2 | 3/3 | 3/3 |
| V02 · Phone overflow | 0/2 | 2/2 | 3/3 | 3/3 |
| V03 · Escape leaves dialog open | 0/2 | 0/2 | 3/3 | 3/3 |
| V04 · Catalogue stuck after 503 | 0/2 | 0/2 | 3/3 | 3/3 |
| V05 · Incorrect balance after Add | 0/2 | 2/2 | 3/3 | 3/3 |
| V06 · Duplicate pick | 0/2 | 1/2 | 0/3 | 3/3 |
| V07 · Incorrect refund after cancellation | 0/2 | 0/2 | 2/3 | 2/3 |
| Exact detections | **0/14** | **5/14** | **17/21** | **20/21** |
| Unseeded control alarms | 0/2 | 0/2 | 0/3 | 0/3 |
| Recovery control alarms | 0/2 | 0/2 | 0/3 | 0/3 |
| Completed runs | 18 | 18 | 27 | 27 |
| Total time across completed runs | 224.4 s | 160.8 s | 183.3 s | 146.3 s |
| Trace storage | 112.4 MB | 76.7 MB | 70.2 MB | 54.6 MB |

One additional V06 stock run failed on a pending browser frame while capturing a screenshot. Its retry completed. The table excludes that error, development pilots, replays, shrinking and sanity checks. Some runs overlapped with diagnostics. Elapsed times include launch and cleanup and favour modes that fail early. No per-run model calls are required. To recount flags locally use `npm run summarise -- defaults retry rules guided burst`.

The second rules-only V06 run did flag a real consequence of the same race. Eli, Leo and Max totalled £22m, leaving a negative £2m. Only the first run reported duplicate players, so the table credits one exact detection. The raw flag count for this mode is six. No other off-target violation appeared in the matrix.

- **General smoke checks.** The [defaults](https://antithesishq.github.io/bombadil/browser/3.3-default-properties-and-action-generators.html) caught a separate, deliberately uncaught browser exception. The FPL defects were mostly valid JavaScript producing incorrect outcomes. None triggered the stock checks in these attempts.
- **Product rules.** The most productive invariant was that the displayed squad plus remaining money must always total £20m, with a nonnegative balance. One rule exposed balance errors, overspending and the later consequences of a cancelled transfer.
- **Action selection.** The unrestricted generator regularly reloaded, clearing the one-shot failure. Guided actions stayed on the draft, exercised native select values via a synthetic change event, allowed the dialog to settle after Escape and exposed the recovery failure. A working control retried successfully. A separate Playwright check verified the actual 503 and 200.
- **Timing.** Waiting for every add masked the race, even with generated double-clicks. Allowing another enabled Add during an in-flight pick exposed it in all three trials. Two clicks 43 ms apart selected Owen twice in the first trace. The slower cancelled-transfer failure still escaped one of three final attempts.
- **False alarms.** A pilot used an 800 ms assertion but sampled at 900 ms. It blamed a healthy dialog that had already closed. I inspected the transition and changed the check to use a dedicated next observation after the animation. The final evaluation includes fresh healthy controls.

## Reproduction and evidence

The first run of each faulty version in the concurrent-pick mode was replayed at its original origin. All seven reproduced the same property violation. Timing and the number of violating states can change. An independent Playwright pass also verified all eight original fixtures. Generated evidence is intentionally ignored by Git.

A separate guided filter trace replayed successfully. [Experimental shrinking](https://antithesishq.github.io/bombadil/browser/4.2-shrinking-violations.html) reported 141 actions reduced to 60 within 35 seconds, with 3/3 original and 2/2 shortened confirmation runs. A further replay of the output reproduced the same rule. The human regression is simply to select MID, then City, and expect only Noah Ali. Preserve that journey and keep the raw trace local. [Replay can diverge](https://antithesishq.github.io/bombadil/browser/4.1-reproducing-violations.html).

Windows-specific rough edges included the unsupported native npm launcher, path translation and a pilot shell that outlived its Linux launcher. The adapter cleans up its unique profile, addressing only the recorded browser endpoint. I checked that Inspect rendered in Windows Chromium. Its server advertised 0.0.0.0, so the report uses exported images and no server.

## Follow-up

The FPL cases were known while designing the checks. The [Outpost comparison](../comparison/findings.md) tested whether the official skills helped Codex author and replay specifications on an unfamiliar feature. See [when and how to use the skills](../../../docs/bombadil.md) for the resulting recommendation.
