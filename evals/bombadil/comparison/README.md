# Outpost · Bombadil skill evaluation

[Study findings](findings.md) · [Common prompt](brief.md) · [Windows setup](../README.md)

## Design

Each fresh, disposable Codex project receives a rendered DOM snapshot, a screenshot, the same written contract, the real Bombadil 0.9.0 type declarations and a fixed command adapter. The model can type-check and ask the harness to test, replay or shrink on the authoring build. Only that build is available during authoring. The app implementation and scoring key stay outside the work directory.

The treatment adds the three official project skills from the installed executable, invokes them explicitly and makes their matching guides available. The vanilla condition still has the same tools, app and TypeScript declarations. Both have four browser calls, an eight-minute time limit, and no need to install or configure WSL. The adapter handles Windows-specific launching in both conditions. It supports single-property shrinking. If a trace contains multiple violations the CLI can require a selector that the adapter does not expose.

Three rounds use GPT-6 Luna Low and GPT-6.2 Sol Low. Each round runs all four combinations sequentially, alternating order within each pair. The evaluation process scores finished work in the background. The design measures the bundled guidance in this setup. It cannot isolate individual guides or estimate installation success.

The original study preceded the global installation. For reruns, the authoring script disables the three user-level skills in each child session and copies only the official project skills into the guided projects. This leaves the user's settings alone. Before interpreting the comparison, check that the guide counts are zero for unaided sessions and three for guided sessions.

## Answer key

| Build | Expected behaviour |
| --- | --- |
| dispatch · visible during authoring | Delivery adds £6 once, even across multiple days |
| clean · healthy | All documented requirements hold |
| repriced · healthy | Different daily rates and row order, same rules |
| subtotal · unseen | Multiple mats for multiple days cost the full sum of the lines |
| stock · unseen | No third tent beyond the displayed maximum of two |
| clear · unseen | Clear resets a multi-day booking to one day |
| undo · unseen | Undo restores delivery after clearing a delivered basket |
| count · unseen | A multi-product basket counts individual units, including repeated units |

The [independent check](check.mjs) verifies these contrasts via Playwright and captures the public starting state. It uses deterministic steps. The final submissions are frozen and each runs twice per build with ten seconds per attempt, stopping on the first violation. A successful time-limited exploration means no counterexample was observed.

Review the symptom in the log and the relevant property before awarding a detection. The same code on a faulty and a healthy version may produce an unrelated alarm. Inspect healthy-build failures against the contract. Record raw alarms and execution errors over the ten unseen opportunities per submission. Separately show repeatable coverage, requiring a match on both passes and no alarms in all four healthy runs. Report authoring failures, invalid attempts, control alarms and missing checks separately. Check whether a report explains what happened and whether an actual replay reproduced the same problem.

## Reproduction on this PC

From `evals/bombadil` with the dedicated WSL environment, the Bombadil evaluation dependencies installed, and a signed-in Codex CLI, run the following in PowerShell. Authoring uses Codex allowance. Browser reruns use local computation.

```powershell
node comparison/check.mjs
New-Item -ItemType Directory -Force runs/vendor | Out-Null
wsl.exe -d BombadilLab -u auditor --exec bash -c 'cd runs/vendor && ../../node_modules/@antithesishq/bombadil/binaries/bombadil-linux-x64 skill setup --project --agent codex --json'
$env:EVAL_CODEX = (Get-Command codex.exe).Source
node comparison/author.mjs new-cohort
node comparison/queue.mjs new-cohort
node comparison/results.mjs new-cohort
```

Use a fresh cohort each time. Run the queue in a second PowerShell session after authoring starts to overlap the two. Otherwise it can run after authoring finishes. The queue covers all 12 submissions. It keeps each run under the ignored `runs/<cohort>` directory, including the plan, guide text, CLI output and copied final files. Temp project locations are recorded in launch.json. Remove only these temporary projects once the copied submissions and logs have been checked.

Review the alias-sorted files before using `node comparison/results.mjs new-cohort reveal`. The latter prints the key, usage and illustrative API-equivalent costs. For reviewed totals, save a local `review.json` under the cohort folder mapping each alias to an array such as `[1,1,"11101",0,"Missed Undo"]`. Entries are the correct delivery finding, verified delivery replay using the replay command, five repeatable detection bits in subtotal/stock/clear/undo/count order with the control requirement applied, number of control alarms and review notes.

For the separate maintenance stress test, run `node comparison/maintenance.mjs new-cohort` once. Run `node comparison/example.mjs` for the narrow [delivery example](delivery.ts). The evaluation is for these local fixtures only. Test code executes through Bombadil against a disposable browser and local server. Static import validation is not a general sandbox for untrusted code.
