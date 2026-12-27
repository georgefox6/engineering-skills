# Bombadil evaluations

[When and how to use the official skills](../../docs/bombadil.md) · [Antithesis manual](https://antithesishq.github.io/bombadil/browser/1-introduction.html)

| Experiment | Question | Reproduce |
| --- | --- | --- |
| [Outpost](comparison/findings.md) | Do the three official skills help Luna Low and Sol Low write reliable checks for an unfamiliar basket? | [Comparison and scoring](comparison/README.md) |
| [FPL Assistant](fpl/findings.md) | Which product rules and generated actions catch the seven known UI defects? | [Optional FPL integration](fpl/README.md) |

## Run the standalone checks

Use PowerShell from `evals/bombadil`. The npm scripts run Bombadil 0.9.0 through the Windows adapter. The npm package's native launcher rejects Windows. The adapter uses the Linux x64 binary in WSL 1 and Chromium on Windows.

The tested machine used Windows 10 x64 build 19045, Node 22.18, npm 10.9.3, WSL 3.0.5, Ubuntu Base 24.04.5 in WSL 1 and the Playwright Windows headless shell revision 1259. WSL 1 support, Linux-to-Windows executable interop and a normal drive-mounted checkout are prerequisites. This is a project adapter, outside the vendor's native platforms.

```powershell
npm ci --ignore-scripts
npx playwright install chromium
.\setup-windows.ps1
npm run bombadil -- --version
npm run check
npm run example
```

The setup script checks for the dedicated BombadilLab distribution. If absent, it downloads and verifies a pinned Ubuntu Base archive and imports it under `%LOCALAPPDATA%\EngineeringSkills\BombadilWSL`. It leaves the default distribution, Windows features and firmware alone.

- `npm run check` type-checks the specifications, validates eight Outpost builds with Playwright and confirms that the Bombadil defaults flag an uncaught exception.
- `npm run example` checks the [delivery fee](comparison/delivery.ts) on six builds, including versions with renamed IDs. Expect a violation on each faulty build and none on the four healthy ones.

Both commands run locally without Codex usage or the FPL fixture. Only the [authoring comparison](comparison/README.md) launches new Codex sessions.

## Use the local adapter

View the version-matched agent guides without installing any skills globally.

```powershell
npm run bombadil -- skill show writing-specifications
npm run bombadil -- skill show fuzzing
npm run bombadil -- skill show investigating-failures
```

For another **disposable local app**, start it normally in Windows. The generic CLI uses the same launcher. For example, with a local dev server on port 5173, run `npm run bombadil -- browser test --chrome-variant headless-shell --time-limit 15s --output-path runs/local.bin http://127.0.0.1:5173/`. Supply a project-specific spec as a final relative path with forward slashes. The generic CLI accepts arbitrary origins. Exploration can submit forms and alter data. Use isolated data and stub any external side effects. A same-origin exploration limit does not isolate the application's network traffic.

[lab.mjs](lab.mjs) invokes WSL as the non-root user `auditor`. The [browser launcher](chrome-headless-shell) translates temporary profile paths. For another compatible browser revision set `BOMBADIL_SHELL` to the full Windows path of `chrome-headless-shell.exe`. The pinned browser is the verified one. The Windows adapter assumes Node 22 with WebSocket support. Codex workspaces that restrict WSL need permission to run the launcher.

All temporary profiles, traces and per-run files stay under the ignored `runs/` folder. The launcher tries to close the browser for its own profile and remove that profile on exit. A forced interruption can leave profiles behind. The WSL distribution persists across runs. To retire it, check `wsl --list --verbose` and save anything you need inside BombadilLab before unregistering **only** that distribution. Unregistering deletes the distribution's contents.
