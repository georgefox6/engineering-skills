# Using the official Bombadil skills

Use Bombadil when several sequences of actions could break the same rule. For example, adding, cancelling and replacing players should always leave the squad within budget. Use a deterministic test when you need to prove that one particular journey works.

We use the [three official Antithesis skills](https://github.com/antithesishq/bombadil/tree/7e3056c32f31b85a186230ad52d779778df79b29/.agents/skills). They load guidance from the installed CLI, so we can keep project-specific rules in the application and avoid maintaining a second set of tool instructions here.

## Which skill should I use?

| Starting point | Invoke in Codex | What you get |
| --- | --- | --- |
| A rule to protect or a specification to review | `$writing-bombadil-specifications` | Named checks, the UI values they read and actions that exercise them |
| A disposable app to explore | `$fuzzing-with-bombadil` | A time-limited search for failures, a summary and local traces |
| A failing trace or a fix to verify | `$investigating-bombadil-failures` | Replay evidence and, when possible, a shorter reproduction of the same defect |

Start at the row that fits the task. You can run the built-in checks without writing a specification. Give Bombadil a product rule when a valid-looking result could still be wrong.

## Example workflow for the FPL Assistant fixture

The example uses a fictional £20m squad budget. In your project, supply the actual rule, a safe local URL and any actions to exclude. Use disposable data and stub external writes. Even a local app can submit real requests.

### 1. Write or review the rule

> $writing-bombadil-specifications Draft a temporary specification for the squad builder. The displayed balance plus the prices of the selected players must equal £20m after every edit. Check separately that the balance never goes negative. Exercise adds, removals and cancelled transfers. Verify the checks on a healthy build and a known broken one. Report any states you couldn't read.

Review how the expected value was derived. Here the independent reference is the starting budget. Comparing two values from the same calculation can hide a bug. See the [small delivery example](../evals/bombadil/comparison/delivery.ts) for a separate check that the relevant UI can be read.

### 2. Explore different action sequences

> $fuzzing-with-bombadil Run the squad specification against the disposable fixture at http://127.0.0.1:4173/ for two minutes, with at most 15 seconds per run. Allow overlapping picks when Add is still enabled. Save failing traces locally and report the build, command, violated rules and any gaps.

Replace the example URL with the actual fixture address. Keep the original build, specification and starting state available for replay. A quiet run only tells you what happened during that time.

### 3. Investigate a failure

> $investigating-bombadil-failures Replay the failing budget trace from the previous run with the same fixture and specification. Preserve the original. Try to shorten the sequence and replay the shorter trace. Give me the actions, expected and observed balance, and whether the same failure reproduced.

In a new chat, supply the trace path, specification, original URL, build and reset instructions. If replay diverges, report it as inconclusive. After a fix, replay the original and run a fresh bounded search. Turn a confirmed defect into a focused regression test. Follow the [frontend standards](frontend-standards.md#property-based-testing) to decide whether to keep the broader property.

## Setup and evidence

These skills are installed separately from this repository. On a supported host, run `bombadil skill setup --agent codex` for the current user. Verify that `bombadil skill show fuzzing` prints the guide in the shell Codex uses.

For Windows Codex, install the three [official skill folders](https://github.com/antithesishq/bombadil/tree/7e3056c32f31b85a186230ad52d779778df79b29/.agents/skills) under `%USERPROFILE%\.codex\skills\`. Running setup inside WSL targets the Linux user. If the Windows shell has no `bombadil` command, follow the [local adapter setup](../evals/bombadil/README.md) and tell Codex to run `npm run bombadil -- skill show fuzzing` from `evals/bombadil`. The other guide names are `writing-specifications` and `investigating-failures`.

Our starting recommendation for drafting specifications is **Sol Low with the official skills**. In the [Outpost comparison](../evals/bombadil/comparison/findings.md) all three guided Sol sessions replayed the original violation and produced reliable checks for all five hidden defects. Unaided Sol also spotted the defects, but one submission raised execution errors. This was one feature with three attempts per configuration. The [FPL experiment](../evals/bombadil/fpl/findings.md) shows how changing the available actions exposed a timing bug.
