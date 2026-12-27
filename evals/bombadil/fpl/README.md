# FPL Assistant experiment

[Findings](findings.md) · [Windows setup](../README.md)

This optional integration uses the FPL demo from the separate UI verification evaluation. It needs `evals/verify-ui/server.mjs`, `cases.json` and the built fixture. If that evaluation is absent, you can still run all [Outpost checks](../comparison/README.md).

When the demo is available, run `npm ci` and `npm run build` in `evals/verify-ui`. Then run these commands from `evals/bombadil`. The first checks that both builds receive the same 503 and that only the healthy control offers Retry.

```powershell
npm run check:fpl
npm run experiment -- burst quick V06,V08 1 12
npm run summarise -- quick
```

Use a fresh batch name each time. The arguments are mode, batch name, case IDs or `all`, repetitions per case and seconds per run. The example starts and closes its own disposable servers. V06 permits overlapping picks. V08 is the unseeded control. Results vary.

- `default` runs Bombadil without a specification.
- [rules](rules.ts) checks [observable FPL properties](properties.ts) with the built-in action generator.
- [guided](guided.ts) adds usable select choices, button interactions, Escape and waits. It limits navigation so a reload cannot silently clear the simulated 503.
- [burst](burst.ts) also allows enabled Add buttons while another pick is pending.

Cases V01–V08 from `evals/verify-ui/cases.json` use the same fixture as the browser baseline. A [local proxy](fixture.mjs) returns one 503 for V04 and the extra R08 control. V02 starts at 375 × 900. All others start at 1366 × 900. Select choices dispatch a DOM change event. The test does not exercise native option rendering. The unique-name check assumes this fixture's fictional names and the two-second recovery bound is specific to localhost.

The runner keeps a log, launch arguments, counters and binary trace in `runs/<batch>/`. An experiment accepts Bombadil codes 0 (finished without a violation) and 2 (property violated). It stops on infrastructure failure. The summary counts flags. Inspect the property and state before crediting the intended defect. Preserve errors when retrying with a new batch name.

## Investigate

```powershell
npm run bombadil -- trace runs/quick/V06-1.bin --json --state 0..2
npm run replay -- runs/quick/V06-1.bin
npm run shrink -- runs/quick/V06-1.bin
```

Use a failing trace for replay and reduction. The replay helper opens the same local port and fixture from the adjacent JSON, preserving the dimensions, mode and browser variant. Keep the same app build, package lock, spec and browser version. If that port is occupied, the helper stops. A reproduced violation exits with 2. Check the log for the same failure. Divergence is inconclusive. Shrinking has a 35-second budget and writes a new sibling trace. Replay that file to verify it.

Use `npm run bombadil -- trace runs/quick/V06-1.bin --screenshots runs/stills` for offline inspection. The interactive `browser inspect --no-open` command in 0.9.0 listened on all interfaces during testing. Prefer offline evidence, especially on shared networks. Keep traces, credentials and private data out of Git.
