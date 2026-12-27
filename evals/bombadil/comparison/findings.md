# Do the official Bombadil skills help?

**Use Sol Low with the official guides to draft checks for risky UI changes. Keep only reviewed, independently verified rules.** All three Sol submissions with the guides caught every hidden defect on both attempts and left both healthy builds alone. All 12 submissions were sensitive to changes in DOM identifiers.

## Experiment · 27 December 2026

The new Outpost equipment-hire basket was independent of the FPL example. Each session got the [same contract](brief.md), a screenshot, rendered DOM, Bombadil types and a Windows adapter. The exposed fault charged delivery per day instead of once. The five other defects were hidden until the submitted files were frozen.

The comparison used Codex CLI 0.180.0-alpha.5.1, GPT-6 Luna and GPT-6.2 Sol at low effort. Three fresh sessions per combination produced 12 specifications. The treatment explicitly invoked all three [official Bombadil skills](https://github.com/antithesishq/bombadil/tree/7e3056c32f31b85a186230ad52d779778df79b29/.agents/skills). Logs confirmed that all six treatment sessions read all three guides from 0.9.0. No baseline session read them. The guides describe writing specifications, running bounded exploration and investigating failures. This measures them together.

I reviewed the reports and test outcomes under opaque aliases before revealing model and skill labels. This was one reviewer with knowledge of the seeded defects. [Reproduction commands and scoring](README.md) are available alongside the fixture.

| Outcome | Luna Low | Luna + skills | Sol Low | Sol + skills |
| --- | ---: | ---: | ---: | ---: |
| Correctly reported delivery overcharge | 2/3 | 3/3 | 3/3 | 3/3 |
| Explicit replay reproduced delivery as a property violation | 2/3 | 2/3 | 0/3 | 3/3 |
| Healthy-build alarms | 8/12 | 2/12 | 0/12 | 0/12 |
| Submissions passing all four control runs | 1/3 | 2/3 | 3/3 | 3/3 |
| Hidden runs with any property alarm, including unrelated ones | 26/30 | 23/30 | 20/30 | 30/30 |
| Hidden runs ending in execution errors | 0/30 | 0/30 | 10/30 | 0/30 |
| Repeatable hidden defect checks | 3/15 | 7/15 | 10/15 | 15/15 |
| Submissions covering all five reliably | 0/3 | 0/3 | 2/3 | 3/3 |
| Median seconds to first correct delivery violation¹ | 91 | 97 | 113 | 77 |
| Mean authoring time, seconds | 136 | 156 | 136 | 137 |
| Mean input tokens | 478,997 | 503,253 | 382,365 | 453,193 |
| Mean cached input | 457,047 | 476,421 | 364,284 | 431,218 |
| Mean uncached input | 21,950 | 26,832 | 18,081 | 21,975 |
| Mean output tokens | 4,295 | 5,653 | 2,973 | 3,053 |
| Estimated API equivalent per submission | $0.0089 | $0.0103 | $0.1023 | $0.1176 |

¹ Time to completion of the first browser command returning a genuine delivery property violation among successful sessions. The unaided Luna figure is based on two successes. Replay counts require the replay command, the same symptom and a normal violation. One unaided Sol run instead confirmed the issue during shrink calibration, and another repeated an exception. Both reports identified the overcharge.

Across the 12 authoring sessions the illustrative total was **$0.72**. [Standard short-context API rates](https://developers.openai.com/api/docs/pricing/) per million uncached, cached and output tokens were $0.10 / $0.01 / $0.50 for Luna and $2 / $0.10 / $10 for Sol. Cached input is included in total input. These figures are estimates of equivalent API usage, not subscription billing. The browser-only reruns use no model tokens. Some overlapped authoring, so small time differences are inconclusive.

## Which behaviour survived reuse?

The 192 independent browser runs exercised each final specification twice on eight versions, up to ten seconds per run. These included the original failure, a healthy version, a healthy version with different prices and row order, and five unseen failures. One point means the correct property failed on both attempts and that submission passed all four healthy runs. A noisy submission receives no repeatability credit. This is a conservative measure of readiness for reuse, not raw bug discovery.

| Hidden defect | Luna Low | Luna + skills | Sol Low | Sol + skills |
| --- | ---: | ---: | ---: | ---: |
| Incorrect multi-day subtotal | 1/3 | 2/3 | 2/3 | 3/3 |
| Exceeding a product limit | 1/3 | 2/3 | 2/3 | 3/3 |
| Clear retains old duration | 0/3 | 2/3 | 2/3 | 3/3 |
| Undo drops a previously selected delivery charge | 0/3 | 0/3 | 2/3 | 3/3 |
| Item count reports distinct products | 1/3 | 1/3 | 2/3 | 3/3 |

All 12 files type-checked. One Sol submission without skills diagnosed all ten hidden mismatches by throwing exceptions. Bombadil classified those as execution failures. Counting these as debugging signals would bring unaided Sol to 15/15, too. The strongest advantage of the guides here was producing reusable failures and replay evidence. All three guided Sol attempts hit the adapter's lack of a property selector when shrinking multiple simultaneous violations. That is a harness limitation.

### Blind review notes

The raw alarm count alone would favour unaided Luna over unaided Sol. Two unaided Luna submissions raised an alarm on every healthy run, so an alarm on a faulty build provided little evidence of which defect mattered.

- The strongest reports explained the smallest clear example. Hire one stove at £5 per day for two days, then turn on delivery. Equipment is £10. The observed total was £22 instead of £16.
- Separate property names made it easy to distinguish a bad sum, a stock limit and a faulty undo. A single broad alarm could point to different errors during replay or shrinking. Always verify the final state.
- One submission computed both sides of its count check from row quantities. It could never detect an incorrect displayed count. Two assumed Clear must be enabled when the duration changed on an empty basket, a condition outside the supplied contract. A further submission kept unreliable edit history and raised two alarms on healthy builds.
- The three attempts in each group shared one feature. They are too few to establish a model-wide success rate. Larger, slower or authenticated applications may behave differently.

## Maintenance experiment

After scoring, I changed every internal DOM ID on a healthy and a faulty version. Twelve paired screenshots and accessibility-tree comparisons matched across six steps on each version. All 12 unchanged submissions failed before taking an action on both versions. Seven raised misleading violations on the healthy version and five hit execution errors. This is a deliberate stress test. The original brief asked for resilience to changed prices and row order, not ID changes.

I then wrote one [small delivery property](delivery.ts) with a single extractor using the delivery toggle and related output. It checks the independently specified £6 fee and reports unreadable state separately. It found the overcharge on both faulty versions and stayed quiet on all four healthy versions, including repricing, reordering and renamed IDs. This example still depends on the label and the relationship between the toggle and its output. It covers one rule, not the entire basket.

## Recommended policy for future projects

Keep exploratory specifications, traces, shrink attempts and mock data local by default. Promote a small set of important properties when the rule is stable, protects a meaningful risk, has an independent expected value, and demonstrably distinguishes a broken version from a healthy one. Keep extraction and action helpers small and shared where appropriate. Use stable accessible names or deliberately supported test identifiers.

| Location | Responsibility |
| --- | --- |
| Frontend engineering standards | When to retain a property, what constitutes independent evidence, control expectations, and when to use a deterministic regression instead |
| Project tests, e.g. `tests/bombadil/` | Reviewed business rules, shared state readers, meaningful action generators, fixtures and the project command |
| Project README or AGENTS.md | How to start the safe environment, which actions are safe, the command and time budget, and links to project-specific guidance |
| Official skills | Specification technique, bounded campaigns, investigation, replay and shrinking |
| UI verification workflow | Confirm impact through ordinary user actions, preserve short regression journeys and capture evidence |

On a confirmed bug, add a focused deterministic regression at the cheapest reliable layer. Keep the broader property if it protects other paths too. Run exploratory campaigns on demand or on a schedule while assessing stability. A time-limited pass does not prove a specific journey ran. Avoid making random exploration a required merge gate by default.

See the [frontend standards](../../../docs/frontend-standards.md#property-based-testing) for the adopted policy and the [Bombadil guide](../../../docs/bombadil.md) for example prompts.
