# Engineering skills

Reusable Codex skills, the standards they apply and the evaluations behind them.

For stateful UI testing, see [when and how to use the three official Bombadil skills](docs/bombadil.md).

| Skill | Use it for | Recommended model |
| --- | --- | --- |
| [`$init-ui`](.agents/skills/init-ui/SKILL.md) | Scaffold a new React, TypeScript and Vite app with npm and local engineering guidance | **GPT-6 Luna · Low** |

## Use `$init-ui`

Copy the entire [init-ui folder](.agents/skills/init-ui) into the target repository’s `.agents/skills/` directory. Keep its scripts and assets together. Select the model and reasoning effort in Codex, then invoke the skill explicitly and name the destination.

> $init-ui Scaffold FPL Assistant at apps/web. Keep it to a single accessible placeholder.

Use `.` for a root app. The skill leaves existing applications alone. Each new app gets an `AGENTS.md` and a local copy of the [frontend standards](docs/frontend-standards.md).

## Evidence

- [Model comparison](evals/init-ui/reports/model-comparison.md) — 15 trials each for Luna Low and Sol Low.
- [Skill effectiveness](evals/init-ui/reports/skill-effectiveness.md) — what the scaffold adds to written standards.
- [Evaluation guide](evals/init-ui/README.md) — tests, reproduction and blind review.

Keep reusable cases, fixtures, checks and concise findings in Git. Keep generated projects, logs, scores and individual attempts local.
