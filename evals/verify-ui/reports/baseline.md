# FPL Assistant browser review baseline

**Both groups found all seven seeded defects.** See the [independent replay comparison](holdout.md) for results with `$verify-ui`.

## Method

On 23 December 2026, GPT-6.2 Sol Medium ran once per [case](../cases.json) per condition in fresh Codex CLI 0.179.0 sessions on Windows. Eight pairs ran sequentially, alternating which condition went first. Each had a ten-minute limit, the same [product brief](../brief.md), Chromium and Playwright tools. One condition also received an explicit invocation of [Microsoft's playwright-cli skill](https://github.com/microsoft/playwright-cli) from @playwright/cli 0.1.27. No custom verification skill was present.

I reviewed anonymised findings, reproduction steps, journey excerpts and selected screenshots before opening the group key. This was one reviewer who knew the possible faults. All 16 sessions visited the fixture, intercepted traffic and returned reports. Traces showed that all eight treatment sessions consulted skill files or references. Both groups used the Node API to drive Chromium. This measures the incremental value of guidance given a detailed brief. It does not compare CLI automation against the Node API.

## Results

| Outcome | Tools only | Tools + Microsoft skill |
| --- | ---: | ---: |
| Seeded defects identified | 7/7 | 7/7 |
| Repeatable steps for those defects | 7/7 | 7/7 |
| Severity matched the answer key | 5/7 | 6/7 |
| Unsupported defect claims | 0 | 0 |
| Control with no reported defect | 1/1 | 1/1 |
| Relevant screenshot | 8/8 | 8/8 |
| Journey with starting conditions, actions and expected results | 8/8 | 8/8 |
| Mean elapsed time | 269.5 s | 260.5 s |
| Median elapsed time | 272 s | 260 s |
| Total elapsed time | 35m 56s | 34m 44s |
| Mean input tokens | 484,464 | 485,168 |
| Mean cached input | 460,128 | 455,923 |
| Mean uncached input | 24,336 | 29,245 |
| Mean output | 7,828 | 8,493 |
| Estimated API equivalent per session | $0.173 | $0.189 |
| Estimated API equivalent for eight sessions | $1.38 | $1.51 |

Averages include the control. The skill condition finished faster in five pairs. Its mean was 3.3% faster with 20.2% more uncached input and 9.3% higher estimated cost. The $2.90 combined estimate uses [standard short-context API pricing](https://developers.openai.com/api/docs/pricing/) of $2 per million uncached input tokens, $0.10 cached and $10 output. Cached input is part of total input. These are illustrative equivalents, not a measured Codex bill. One attempt per condition per case is insufficient to establish a speed or cost advantage.

| Case | What the reviewer needed to catch | Tools only | With skill |
| --- | --- | --- | --- |
| V01 | Team and position accept matches on either field | Medium | Medium |
| V02 | 375px layout needs horizontal panning to reach Add | Medium | Medium |
| V03 | Escape leaves the dialog open | Medium | Medium |
| V04 | Catalogue remains loading after a simulated 503 | Medium | Medium |
| V05 | Adding a player fails to debit the balance | Medium | High |
| V06 | Rapid double-click selects and charges twice | High | High |
| V07 | Dismissal changes the later refund | High | High |
| V08 | No injected fault | No claim | No claim |

Both groups rated V04 below the key. A reload recovers once the endpoint is healthy. In V05 the tools-only report separated the incorrect balance from the high-severity overspending it permits. Severity matching alone exaggerates that difference.

## What mattered in the blind review

- The most useful V07 report compared a cancelled transfer with a fresh draft, tried cheaper and dearer replacements and showed a £24.5m squad against a £20.0m cap. That was the tools-only run. The skill run also proved real overspending and captured both Escape and Cancel. The important check was the next action after dismissal.
- Both rapid-click reviews exposed additional consequences, including overspending and announcing a fourth player who never joined the squad. I counted related symptoms once per seed. I reproduced two other observations on the unseeded fixture, a second removal when the next row shifts under the pointer and initial focus on a presentation wrapper outside the dialog. These are genuine observations, not extra seeded hits. V08 means no injected defect, not a guarantee of perfection.
- Both control reviews recognised that the four cheapest players cost £23.5m. The catalogue cannot isolate the three-slot rule from the £20.0m budget. The separate [evidence demo](../demo.mjs) changes Leo's price to £3.5m for one request, leaving him affordable with three places filled and £4.0m remaining.
- All 16 journey files used the temporary server address. The [reviewed transfer journey](../journeys/squad-transfers.md) uses a stable start route and records checkpoints after each change. The annotated demo was created separately from the trials.
