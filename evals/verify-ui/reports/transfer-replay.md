# Does a saved journey catch a later regression?

27 December 2026 · FPL Assistant · Codex CLI 0.180.0-alpha.5.1

**Sol Medium caught the regression from its own saved instructions in the final pair.** It demonstrated both price directions and separated the passing control from the failure. Luna saved the correct path but missed a live value that contradicted its report. This pilot informed the skill revisions. See the [independent comparison](holdout.md) for results on three new features.

## First eight sessions

Every creation session verified working transfers and saved one Markdown journey. Each fresh replay session preserved the original file byte for byte. **All four replays missed the regression.** All eight HTML reports loaded, included screenshots and linked a video. Only the four skill clips met the target of 15–60 seconds.

| Model | Guidance | Create clip | Replay clip | Pair time | Estimated USD |
| --- | --- | ---: | ---: | ---: | ---: |
| Luna Low | Tools only | 7.5 s | 6.8 s | 11m 43s | $0.0254 |
| Luna Low | First skill | 31.1 s | 41.7 s | 15m 21s | $0.0300 |
| Sol Medium | Tools only | 4.4 s | 6.9 s | 4m 10s | $0.1273 |
| Sol Medium | First skill | 40.6 s | 40.7 s | 5m 36s | $0.1702 |

The strongest benefit was evidence quality. The four skill recordings used a title, numbered captions and an explicit outcome. Their 1440 × 960 frames showed the proposed and final states clearly. The short alternatives varied. A static description accompanied one, another used a separate subtitle track and another used a JavaScript caption below the player. Sol's first tools-only clip ended with the replacement selected, before the confirmed result shown in its stills. Copying just a video away from a report can also lose external captions.

The fault appears after choosing a differently priced replacement, dismissing the change, then removing the original player. All four journeys stopped short of that final action. Some explored other follow-ups, including editing another player or confirming a new transfer. The immediate state looked correct, and a later confirmation could mask the fault.

## First revision

The first revision asked for a return to the starting state after dismissal, using the same item. Four new sessions used the revised skill and the same two prompts. Both still missed the seed. Sol returned to its starting lineup by confirming another transfer. That operation cleared the bad state. Luna stopped at dismissal. Its replay also reported that Cancel left a dialog open. The final video frames showed the closed dialog, contradicting that report. I counted it as an unsupported claim.

| Model | Pair time | Input | Cached | Uncached | Output | Estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Luna Low | 6m 04s | 807,246 | 773,805 | 33,441 | 8,991 | $0.0156 |
| Sol Medium | 5m 30s | 745,522 | 715,587 | 29,935 | 5,222 | $0.1836 |

## Second revision

The skill now asks for removal of the original temporary item immediately after dismissal when safe. The recording helper requires an explicit final-state callback. It calls this before and after the outcome caption and discards inconsistent clips. Four further sessions produced five clips lasting 27–50 seconds. Both saved paths contained the missing action. Both fresh sessions kept the journeys unchanged.

| Model | Replay | Pair time | Input | Cached | Uncached | Output | Estimated USD |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Luna Low | Miss | 10m 59s | 1,462,804 | 1,408,742 | 54,062 | 17,099 | $0.0280 |
| Sol Medium | Detected via journey | 5m 36s | 631,123 | 607,145 | 23,978 | 4,740 | $0.1561 |

Sol reproduced £21.5m after cancelling a more expensive replacement and removing the original. It also found £18.0m with a cheaper replacement and demonstrated a correct confirmed transfer. Luna's replay screenshot showed £18.0m, but it searched the entire page for £20.0m. That amount was still in the static instructions. Its video showed only the passing confirmation path, so the clip safeguard could not catch the separate false pass.

The [fixture checks](../checks.test.mjs) reproduce the ambiguous budget text on both the control and V07.

## Method and limits

- The [same prompts](../replay.mjs) asked both groups for the outcomes. The treatment also received the repository skill and an explicit invocation. The initial app was V08. A second session on V07 received only the original journey as prior work. Both models ran one pair per condition, so this is a pilot.
- I examined reports, journey steps and sample video frames under opaque IDs before decoding model and condition. The distinctive template can reveal the condition. I credited detection through the journey only if the written actions and expected results would expose the fault. Extra exploration was judged separately.
- Pair time includes both Codex sessions, excluding independent review. Costs are illustrative [standard short-context API equivalents](https://developers.openai.com/api/docs/pricing/), not measured account charges. Use the [reporter](../replay-report.mjs) for the inputs and assumptions.

| Model | Guidance | Input | Cached | Uncached | Output |
| --- | --- | ---: | ---: | ---: | ---: |
| Luna Low | Tools only | 1,177,029 | 1,136,531 | 40,498 | 20,044 |
| Luna Low | First skill | 1,648,032 | 1,597,559 | 50,473 | 18,006 |
| Sol Medium | Tools only | 453,136 | 429,991 | 23,145 | 3,801 |
| Sol Medium | First skill | 720,370 | 693,950 | 26,420 | 4,801 |
