---
name: verify-ui
description: Verify a web feature or replay its regression journeys in a real browser. Produce a local HTML review with screenshots, annotated walkthroughs and repeatable findings. Use for requested UI verification, feature demos or regression checks, not general implementation or writing a permanent test suite.
---

# Verify a UI

1. Establish the requested change, intended behaviour, safe test environment and applicable project guidance. Use supplied designs, acceptance criteria and relevant changes. Find related journeys by behaviour and shared state. Read [journey rules](references/journeys.md) before replaying or updating them. Honour narrower requests, including read-only reviews.

2. Exercise the running UI from a known state with Playwright. Prefer existing project tooling and disposable local scripts. For replay, follow the recorded path first, preserving the expected outcome. Separate additional exploration. Choose checks proportionate to risk, including keyboard, phone, failure and boundary states where relevant.

3. For an abandoned edit, follow the same item through its full lifecycle. Where safe, create or add it, propose a different value, dismiss, check it, then remove or undo that original addition directly. Check that associated totals or resources return to their initial values. Another edit or reload can mask a problem. Include this path in the journey. If it is absent on replay, try it separately as exploration.

4. Scope each checkpoint to the specific visible control, row or live value. Read and compare its exact result. Never infer a changed value from text appearing somewhere on the page, including static instructions or other rows. Use [checkValue](references/evidence.md#check-a-live-value) for live assertions so failures and timeouts capture evidence before reset. Wait for transitions to settle. Inspect what was actually visible and retry from a fresh state. An unmet expectation is an unresolved check until reproduced or explained. Never mark a timed-out step as passed. Resolve conflicts between captions, screenshots and the final visible state before reporting a pass or a defect. Keep observed facts separate from inferred causes.

5. Use isolated test data. When a condition is hard to reach, intercept only the relevant request, label the override and restore it before checking recovery. Verify the actual response and user-visible result. Keep simulated checks distinct from live integration coverage. Avoid external mutations, credentials and private data in evidence.

6. Use the [recording and report helpers](references/evidence.md). After exploring, deliberately record one polished walkthrough per new user-facing feature. Record significant sequence-dependent defects separately. Prefer stills for simple visual issues. Aim for 15–60 seconds per silent clip, with a title, numbered plain-language captions, highlighted actions and a clear outcome. If blocked, explain the gap and supply the best safe evidence available. Never stage a successful outcome.

7. Maintain concise Markdown journeys when appropriate. Leave implementation, permanent automated tests, dependencies and unrelated docs alone unless requested. Keep per-run files and temporary scripts out of Git.

8. Produce a local HTML report with actual checks, verdict, gaps, screenshots, recordings, journey changes and repeatable findings. Open it, check links and sample recorded frames for legibility and accuracy. Close browsers and any servers you started. Return the verdict, key findings and links to the report, videos and updated journeys.
