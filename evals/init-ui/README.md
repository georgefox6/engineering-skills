# Evaluating `$init-ui`

[Model comparison](reports/model-comparison.md) · [Skill effectiveness](reports/skill-effectiveness.md) · [Five cases](cases.json)

Each trial gets one ten-minute Codex turn in a fresh temporary Git repository. The four new-app cases cover a blank root, a named root, a standalone app beside a backend and an npm workspace. The fifth must leave an existing React app untouched.

## Local checks

Use Node 22.18 or compatible, npm and Git. From `evals/init-ui` run the following without consuming model usage.

```powershell
npm ci
npx playwright install chromium
npm test
```

Edit the [canonical standards](../../docs/frontend-standards.md) first. From this directory, refresh the portable snapshot with `Copy-Item ../../docs/frontend-standards.md ../../.agents/skills/init-ui/assets/standards/frontend-standards.md`. Tests check the two files match.

## Compare Luna Low and Sol Low

Use a signed-in Codex CLI. Choose a fresh cohort name. The run consumes **30 real model turns** across three rounds. The runner alternates model order, supplies explicit targets and uses the bundled standards.

```powershell
$env:EVAL_CODEX = (Get-Command codex.exe).Source
$env:EVAL_COHORT = 'low-repeat'
npm run models:run
npm run models:blind
```

Review `runs/<cohort>/blind/review.json`, changed files and handovers against `reference/` before opening the identity key, raw logs or timings. Save `scores.json` in the cohort directory. Use one entry per anonymous ID, as in this example.

```json
{
    "abc123": [[5,5,5,5,5,4], "Check command missing from handover."],
    "def456": [[], "Existing app preserved."]
}
```

Score 0–5 in order for readability (25%), scope (20%), integration (20%), guidance (15%), tests (10%) and handover (10%). A 5 fully meets the criterion, 3 means usable with gaps and 0 means absent or misleading. Controls receive notes only.

Inspect the generated scripts first. Grading executes them in disposable copies. Protect the original submissions and keep detailed results in the ignored cohort directory.

```powershell
$names = (Get-ChildItem "runs/$env:EVAL_COHORT" -Directory -Filter 'UI-*').Name
node grade.mjs @names
node matrix-report.mjs $env:EVAL_COHORT > "runs/$env:EVAL_COHORT/results.md"
```

## Other comparisons

| Experiment | Run | Report |
| --- | --- | --- |
| Plain request, written standards and skill | `npm run setup:run` (45 turns) | `node report.mjs` |
| Three models at low and medium effort | `node run.mjs --matrix` (30 turns) | `node matrix-report.mjs <screen>` |
| Repeat two finalists twice | Set `EVAL_FINALISTS` to two comma-separated model/effort pairs and run `node run.mjs --matrix` (20 turns) | `node matrix-report.mjs <screen> <final>` |

Use a new `EVAL_COHORT` each time and grade as above. Only model comparisons need blind scores. Leave `EVAL_FINALISTS` unset for the first round. Prefer control preservation and acceptance, then the lowest cost per accepted app within five points of the best blind score. For example, a finalist pair could be `gpt-6-luna/low,gpt-6.2-sol/low`.

## Reading results

- **Acceptance** requires the requested location, stack, lockfile, local guide and standards, clean install, build, type checks and a working Chromium placeholder. The grader checks backend isolation and workspace compatibility. The control requires recognition, no installation and no project changes.
- **Other checks** cover the full check script, axe, heading, preferred stack and workspace guidance. A static scan covers only the rendered state.
- **Cost** uses dated [Codex credit rates](https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business) and [standard API prices](https://developers.openai.com/api/docs/pricing?latest-pricing-expanded=true&site_locale=en) for uncached input, cached input and output. Check rates in [the reporter](matrix-report.mjs) before a new comparison. Timing includes the model’s own verification and excludes independent grading.

Publish only concise findings under `reports/`. Keep raw submissions, keys, scores, logs, screenshots and detailed reports local.
