# Engineering skills

Reusable Codex skills, the standards they apply and the evaluations behind them.

For stateful UI testing, see [when and how to use the three official Bombadil skills](docs/bombadil.md).

| Skill | Use it for | Recommended model |
| --- | --- | --- |
| [`$init-ui`](.agents/skills/init-ui/SKILL.md) | Scaffold a new React, TypeScript and Vite app with npm and local engineering guidance | **GPT-6 Luna · Low** |
| [`$verify-ui`](.agents/skills/verify-ui/SKILL.md) | Verify a running web feature, record annotated evidence and maintain regression journeys | **GPT-6.2 Sol** · Medium for new features, Low for replay (provisional) |

## Use `$init-ui`

Copy the entire [init-ui folder](.agents/skills/init-ui) into the target repository’s `.agents/skills/` directory. Keep its scripts and assets together. Select the model and reasoning effort in Codex, then invoke the skill explicitly and name the destination.

> $init-ui Scaffold FPL Assistant at apps/web. Keep it to a single accessible placeholder.

Use `.` for a root app. The skill leaves existing applications alone. Each new app gets an `AGENTS.md` and a local copy of the [frontend standards](docs/frontend-standards.md).

## Use `$verify-ui`

Copy the entire [verify-ui folder](.agents/skills/verify-ui) to the target repository’s `.agents/skills/`. Use a local test environment with Playwright and Chromium available. Recording requires Playwright's screencast annotations. The report helper runs on Node without extra dependencies.

> $verify-ui Check the new player transfer feature. Show me how it works and save the journey for the next release.

> $verify-ui Replay the transfer journey against the new build. Show what regressed.

The skill keeps the HTML report and media in a local run folder. Failed `checkValue` assertions include the expected value, the observed value and a screenshot when available. Save reusable Markdown journeys in version control, normally under `docs/verification/journeys/`. See the [working FPL demo and evaluation guide](evals/verify-ui/README.md).

## Evidence

- [UI regression replay comparison](evals/verify-ui/reports/holdout.md) — 21 sessions across three new features, working builds and seeded regressions.
- [Model comparison](evals/init-ui/reports/model-comparison.md) — 15 trials each for Luna Low and Sol Low.
- [Skill effectiveness](evals/init-ui/reports/skill-effectiveness.md) — what the scaffold adds to written standards.
- [Evaluation guide](evals/init-ui/README.md) — tests, reproduction and blind review.
- [UI verification baseline](evals/verify-ui/reports/baseline.md) — 16 FPL Assistant browser reviews with and without Microsoft's Playwright CLI skill. See the [fixture and evidence demo](evals/verify-ui/README.md).
- [Transfer replay pilot](evals/verify-ui/reports/transfer-replay.md) — evidence quality and regression detection across 16 sessions with Luna Low and Sol Medium.

Keep reusable cases, fixtures, checks and concise findings in Git. Keep generated projects, logs, scores and individual attempts local.
