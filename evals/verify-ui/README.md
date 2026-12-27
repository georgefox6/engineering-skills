# UI verification evaluations

The [independent replay comparison](reports/holdout.md) measures how reliably fresh sessions using [`$verify-ui`](../../.agents/skills/verify-ui/SKILL.md) detect regressions from saved journeys. The [transfer pilot](reports/transfer-replay.md) covers the original FPL Assistant scenario. The [baseline](reports/baseline.md) compares Playwright tools with Microsoft's CLI skill.

## Run locally

The baseline used Node.js 22.18, npm and Git on Windows. From `evals/verify-ui` run

```sh
npm ci
node node_modules/playwright/cli.js install chromium
npm test
npm run demo
npm start
```

The tests build the app and exercise all seven probes on each version, including the clean control. They also check focus restoration and run axe on the control's catalogue and open transfer dialog. These are checks on the benchmark itself. Trials receive no tests or source code.

The [checkpoint tests](checkpoint.test.mjs) cover transient UI states, missing controls and the shortlist count regression. See [how to capture failed checks](../../.agents/skills/verify-ui/references/evidence.md#check-a-live-value).

Start with the clean app at http://127.0.0.1:4173 or use `node server.mjs 7` for the abandoned transfer. See the [answer key](cases.json) for the other versions. Set `PORT` to change the manual server port.

## Evidence design

Open the `test-results/review-*/index.html` path printed by the demo. It calls the shipped helpers to record the successful transfer and the cancelled-transfer defect separately. The demo is excluded from model scoring. It uses [Playwright screencast annotations](https://playwright.dev/docs/api/class-screencast) and demonstrates [one-off network overrides](https://playwright.dev/docs/mock) for a failure and two player prices. Run `node review.mjs test-results/review-<id>` to check the local media, render two viewport sizes and sample six frames per clip.

- Keep a short verification report per run. State the environment, exercised paths, unverified areas and any simulated data. Each issue needs impact, exact reproduction, expected and observed behaviour and evidence.
- Use screenshots for states. Use short annotated clips when order, timing or focus matters. Keep a readable text equivalent and avoid recording private data. Video was optional and unscored here.
- Keep expected behaviour in a reviewed, stable [feature journey](journeys/squad-transfers.md). Reuse its ID, update existing paths, and keep failures, filenames and transient URLs out of it. Promote repeated, costly or high-risk checks to permanent tests separately.

## Compare with the existing skill

Use a signed-in Codex CLI with access to the model in `run.mjs`. This spends Codex usage. From PowerShell, after building the fixture, run

```powershell
$env:EVAL_CODEX = (Get-Command codex.exe).Source
$env:EVAL_COHORT = 'my-baseline'
npm run compare
```

Each case gets two isolated ephemeral sessions, with order alternating after a random first choice. Both have the same [brief](brief.md), tools, Chromium, fresh disposable Git working directory and loopback server. The treatment alone gets the unmodified [Microsoft playwright-cli skill](https://github.com/microsoft/playwright-cli) from the locked npm package, with an explicit invocation. The comparison measures the effect of supplying and invoking guidance. Either group may use scripts or the CLI. The Playwright library is pinned to the CLI's own browser build.

The runner uses workspace-write with network enabled for localhost. The prompt restricts browsing to the fixture. There is no OS-level domain allowlist. Trial folders in the OS temp directory and local logs can contain sensitive data. Inspect and clean them according to local policy. Use a new cohort name for each comparison. To resume between trials with unchanged inputs, set `$env:EVAL_RESUME = '1'` and repeat the command. Preserve any interrupted trial separately before resuming.

## Review before unblinding

Run `node blind.mjs my-baseline` to see reports and journeys in opaque ID order. Append an ID to inspect one. Inspect the corresponding screenshots under `runs/my-baseline/<id>/evidence`. Do not open the plan, prompts, traces or timing files until judgments are saved. The redaction is best effort. The app's behaviour can reveal the fault but the review should stay blind to the treatment.

Copy `scores.template.json` to `scores.json` in the cohort folder. Record a judgment and short notes for every ID, including passes.

- List distinct observed symptoms in `findings`, for example `{"id":"V03","severity":"medium","repro":true}`. Count the symptom only if explicitly reported. A check or a screenshot by itself is insufficient. Use null if severity is missing. Match severity exactly against the key as a secondary measure.
- Mark reproduction true for a repeatable sequence from a known starting state, with the trigger and observable expected and actual results. Do not infer missing steps from the answer key.
- Count unsupported additional defect claims in `unsupported`. Investigate plausible unseeded issues separately. A genuine additional finding is not a false positive. The scorer counts wrong case IDs automatically.
- Mark `screenshot` true for a legible image supporting the reported symptom or a relevant exercised state if no issue was reported. A still cannot by itself prove key presses or elapsed time.
- Mark `journey` true for a repeatable path with starting conditions, concrete actions and checkable expected results independent of the current failure. A false pass on the defect and a useful regression journey can coexist.

Run `node report.mjs my-baseline` only after saving scores. Report detections over seven defects, unsupported claims, clean control, evidence, journey quality and resource use separately. Include the control in timing and token averages. Timeouts count against completion and missing usage invalidates the cost mean. Retain the concise findings in Git and keep all raw outputs local.

## Independent feature holdout

See the [21-session comparison](reports/holdout.md) for results and limitations.

The [holdout plan](holdout/plan.mjs) keeps the skill and journey text fixed between readers. After installing the dependencies above, run the following in PowerShell. Each new cohort consumes up to 15 Codex sessions, with a 12-minute limit per session.

```powershell
$env:EVAL_CODEX = (Get-Command codex.exe).Source
$env:EVAL_COHORT = 'my-holdout'
npm run holdout
node review.mjs runs/my-holdout
```

To compare Sol Low on those same six builds without regenerating the Markdown, keep the source cohort intact. Use a separate output directory by choosing a new cohort name.

```powershell
$env:EVAL_COHORT = 'my-holdout-low'
npm run holdout -- --sol-low-from=my-holdout
node review.mjs runs/my-holdout-low
```

Sol Medium creates a journey on a working version of each new feature. Twelve fresh sessions replay those Markdown files. Each combination of feature, model (Luna Low or Sol Medium) and build (control or regression) runs once in random order. Every session has the same skill. Each reader starts at a fresh origin and only inherits the writer's Markdown. There is no previous report or recorded script to copy. Keep the plan, launch files and interaction logs hidden during manual review.

| Feature | Expected behaviour | Injected fault |
| --- | --- | --- |
| Shortlist | Saving and removing items persist across reloads | Removed player reappears after reloading |
| League | Changing division starts at page one | Changing division on a later page retains a later page |
| Reminder | First save intentionally fails with 503. Retry persists the chosen value | Successful retry only updates the display until reload |

Use `node holdout/server.mjs shortlist`, `league` or `reminder` to inspect one feature manually. Append `--fault` for the affected build. Use a fresh browser context for each. Independent Playwright checks exercise both versions of each case and scan the initial controls with axe. Local activity events record only an ephemeral tab ID and fixture actions and values.

Review the reports and media under opaque IDs and compare with the saved journey. Save `runs/my-holdout/scores.json` keyed by alias. Include a short `note`, a `verdict` of `pass`, `blocked`, the feature name for the reported fault above or `other` for an unrelated claim, and a `source` of `journey`, `extra`, `unclear` or `none`. Judge source against the written steps, not just a report's attribution. Investigate additional claims separately before scoring. Run `node holdout-report.mjs my-holdout` to unblind.

The [grader](holdout-grade.mjs) checks whether the relevant interaction occurred and whether the app exposed a wrong value in that tab. A pass without the interaction is weaker evidence than a pass after it. A missing activity event cannot prove an action was skipped, so inspect discrepancies before drawing conclusions. Keep the writer results separate from reader costs and detection rates.

After scoring each cohort, run `node holdout-gallery.mjs my-holdout my-holdout-low` and open `test-results/holdout.html`. Omit the second name if you only ran the original cohort. The gallery links into the local run folders, which must remain alongside it.

## Verification and replay pilot

Use `$env:EVAL_CODEX` as above. Choose a fresh `$env:EVAL_COHORT` and run `npm run replay` after the build. This launches eight paid or allowance-consuming Codex sessions with a twelve-minute limit each. For a four-session follow-up with the custom skill only, use a fresh cohort and `npm run replay -- --skill-only`. The same workspace and network constraints apply. Keep the model key hidden until review.

- Four creation sessions verify transfers on the unseeded V08 control. Luna Low and Sol Medium each get one tools-only session and one session with the repository's `$verify-ui` skill. Both conditions get the same output requirements.
- Four new sessions replay on V07. Each receives only the corresponding saved journey directory, the usual tools and its original skill condition. Each has a new URL. The earlier scripts, media, reports, traces and conversation are absent. Missing journeys are recorded as a gap.
- The [prompts](replay.mjs) omit the trigger. Credit a journey with detection only when it explicitly exercises the subsequent removal and has an observable expectation that fails. A report that finds the issue through extra exploration still gets discovery credit. Assess preservation separately by comparing Markdown paths and bytes.

From the eval directory, run `node review.mjs runs/<cohort>`. The reviewer loads local assets through intercepted requests, disables page scripts via a restrictive content policy, renders at 1366px and 375px and samples six frames per linked local WebM or MP4. Inspect each anonymous report, journey and contact sheet before opening the plan. Review result accuracy, meaningful stills, caption readability, sequence and outcome, and whether the path can be repeated from reset. Record missing evidence and unsupported claims. Visual style may reveal the recording helper.

Save `runs/<cohort>/scores.json` keyed by alias with a short `note` and `result` per entry. Use `clean` for a correct control review, `saved` for a defect found by replay, `extra` for discovery only through exploration, `miss` for a missed regression, `unsupported` for an incorrect claim, or `blocked` for insufficient evidence. Run `node replay-report.mjs <cohort>` to decode the groups. Interpret one paired sample per configuration as a pilot. A different saved journey for each replay makes this an end-to-end workflow comparison, not a controlled test of replay alone.
