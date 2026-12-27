# Replaying new features with verify-ui

27 December 2026 · Codex CLI 0.180.0-alpha.5.1 · Windows · Headless Chromium

**Use GPT-6.2 Sol Low to replay established journeys. Keep Sol Medium for initial verification and writing journeys.** Low matched Medium on all six replay verdicts with 16% less elapsed time and 8% lower estimated cost. Only Medium wrote journeys in this experiment. Its strongest added evidence was a pair of recordings showing the same failure on desktop and phone.

## Results

Each reader received the same saved Markdown for each feature. Each ran once on a working build and once on a build containing one regression. The skill stayed fixed throughout.

| Reader | Defects found | False alarms | Defects with video | Mean time | Mean USD |
| --- | ---: | ---: | ---: | ---: | ---: |
| Luna Low | 2/3 | 0/3 | 0/3 | 3m 35s | $0.0085 |
| Sol Low | 3/3 | 0/3 | 3/3 | 2m 03s | $0.0647 |
| Sol Medium | 3/3 | 0/3 | 3/3 | 2m 26s | $0.0702 |

| Failure | Luna Low | Sol Low | Sol Medium |
| --- | --- | --- | --- |
| A removed player reappears after a shortlist reload | Missed | Found | Found |
| Selecting a division while on a later page skips the leaders | Found | Found | Found |
| Retrying a failed reminder save reports success but loses the value on reload | Found | Found | Found |

All 18 readers kept the original journey files unchanged. The activity log confirmed that every reader reached the relevant interaction, including all nine exposures to wrong values. All detected faults were in the written paths. No model flagged the deliberately simulated initial 503 as a regression.

## What the evidence showed

- Luna's shortlist replay reached the fault three times. Removing Alex from two saved players should leave only Noah. Both returned on reload. The run timed out waiting for the expected single saved player, described the keyboard path as partial, and incorrectly reported the independent removal check as passing. Its only screenshot showed an empty starting state.
- Luna returned screenshots but no clips. Two control reports claimed the necessary annotation methods were unavailable. All runs had the same Playwright build. One probe listed object properties rather than checking the actual methods. The league reproduction also misstated a navigation step, though the result and affected rows were correct.
- Sol Low included short, legible videos for all three defects and stills for each working build. Sol Medium also recorded each working replay. Extra videos on successful routine replays are optional. All linked clips were within the requested 15–60 seconds. The generated reports loaded without broken media or horizontal overflow at 1366px and 375px.
- The [checkpoint regression test](../checkpoint.test.mjs) now reproduces the missed shortlist count and checks that the HTML report shows both counts and a screenshot. These model runs predate that change.

## Usage

| Group | Sessions | Elapsed | Input | Cached | Uncached | Output | Estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Sol Medium writing | 3 | 7m 03s | 875,507 | 839,347 | 36,160 | 7,616 | $0.2324 |
| Luna Low replay | 6 | 21m 28s | 2,324,864 | 2,218,928 | 105,936 | 36,370 | $0.0510 |
| Sol Low replay | 6 | 12m 15s | 1,357,721 | 1,288,972 | 68,749 | 12,164 | $0.3880 |
| Sol Medium replay | 6 | 14m 34s | 1,516,222 | 1,445,105 | 71,117 | 13,429 | $0.4210 |

Across 21 sessions the total was 55m 20s and about $1.09 in [standard short-context API equivalents](https://developers.openai.com/api/docs/pricing/). These are estimates, not observed account charges. The [grader](../holdout-grade.mjs) prices uncached, cached and output tokens separately. Elapsed time includes recording and model verification. Independent review is excluded.

## Method and limits

The [holdout](../README.md#independent-feature-holdout) introduced three small local features after the transfer pilot. Sol Medium wrote the three journeys on working builds. Only Markdown carried over to fresh reader sessions. Each received the same feature requirements and a fresh URL. Luna Low and Sol Medium ran in random order. Sol Low ran later as a follow-up using the original files. Reports and sampled media were reviewed under opaque IDs before checking each cohort against its build key and activity logs. The follow-up model was known. The skill was unchanged and all groups had it, so this comparison cannot establish its incremental effect.

These three examples support a provisional workflow choice. They give no stable estimate of detection rates across other applications, models writing their own journeys or less specific requirements. The cost and speed advantage also includes differences in evidence volume.
