# Evidence helpers

Use a disposable Node .mjs file in the project, where the local Playwright package resolves. Import the helpers relative to that file, adjusting the paths below to the installed skill. The helpers have no dependencies of their own. Use a fresh ignored folder such as `test-results/verify-ui/<run-id>` for each review, or the requested destination. Keep the HTML and all media together. Use simple flat filenames without spaces. Existing reports and finished clips are protected against overwrite.

## Check a live value

Use a fresh run directory. Scope the locator to the changing display itself, independently of the expected text. A locator that includes the expected result can hide the real value.

```js
import { checkValue } from './.agents/skills/verify-ui/scripts/checkpoint.mjs'

await checkValue(dir, {
    label: 'Saved count after reload',
    locator: page.getByRole('status'),
    expected: '1 saved',
    action: () => page.reload(),
})
```

The optional action runs once. Wrap an interaction or custom assertion there to capture its errors too. Playwright's own action timeout applies. The helper then retries the exact, trimmed visible text for up to `timeout` milliseconds (default 4000). For an input or select, set `property: 'value'` and give the exact value string.

On failure the helper samples the live locator again, captures the viewport, writes a checkpoint JSON file and throws with the original cause. A missing or ambiguous value is recorded as unavailable. Use only safe test values. Set `mask` to an array of Playwright locators for sensitive surroundings or `screenshot: false` to skip the image. Masks do not redact the text in JSON.

Inspect before resetting. For example, an expected count that never appears may indicate that the wrong items are still listed. Confirm from reset before adding a defect. If automation or timing remains uncertain, describe the gap. Call `writeReport` in the same directory even after catching an error. It includes failed checkpoints automatically and prevents a green verdict. Use a fresh directory for a clean rerun.

## Record

After a successful exploration, reset to the starting state. Use a fresh browser page with the exported viewport unless the issue needs another size. Start recording after loading, with no other recording active. Each step has a caption and an async run function. Wait for and assert the visible outcome before advancing. Use `position: 'top'` on any step where a bottom caption would obscure the action. Keep captions short, especially on phones. Supply a read-only `verifyOutcome` callback that re-reads the live UI and returns true only when the caption is accurate. The helper checks it before and after the outcome card and discards the clip on mismatch. Wait for the expected transition in the step callback. A single immediate count or visibility read can catch an animation in progress. The helper handles timing, action markers, silent WebM recording and a text equivalent.

```js
import { recordWalkthrough, viewport } from './.agents/skills/verify-ui/scripts/record.mjs'
import { writeReport } from './.agents/skills/verify-ui/scripts/report.mjs'

const page = await browser.newPage({ viewport })
await page.goto(url)
const save = page.getByRole('button', { name: 'Save' })
await save.waitFor()
const clip = await recordWalkthrough(page, dir, {
    file: 'save.webm',
    title: 'Save a list',
    description: 'Check that the new list survives a reload.',
    steps: [
        { caption: 'Name the new list Weekend.', run: () => page.getByLabel('Name').fill('Weekend') },
        { caption: 'Save the list.', run: async () => {
            await save.click()
            await page.getByText('Weekend', { exact: true }).waitFor()
        } },
        { caption: 'Reload and find Weekend.', run: async () => {
            await page.reload()
            await page.getByText('Weekend', { exact: true }).waitFor()
        } },
    ],
    outcome: 'Weekend is still listed after reloading.',
    verifyOutcome: () => page.getByText('Weekend', { exact: true }).isVisible(),
})
await page.screenshot({ path: dir + '/saved.png' })
```

For a defect clip use a distinct filename, state the observed failure in the outcome and set `label: 'HIGH'` or the appropriate severity. Confirm the actual failure in the callback. If the Playwright build lacks screencast support, keep screenshots and document the gap. Review representative frames including the final state. Rerecord if obscured, misleading or too fast.

## Write the report

Call once when finished. Pass plain text. Optional arrays default to empty. Findings take precedence over gaps. A gap alone gives Partial or Blocked depending on whether any checks ran. Include observed results for checks and name mock overrides in context. Never report an unexecuted path as verified.

```js
const path = writeReport(dir, {
    title: 'Saved lists',
    summary: 'The new list survived a reload.',
    environment: 'Local test account · Chromium · 1440 × 960 · No mocks',
    checks: ['Created Weekend and found it again after reloading.'],
    videos: [{ ...clip, poster: 'saved.png' }],
    screenshots: [{ file: 'saved.png', caption: 'Weekend after reload' }],
    journeys: ['Created LIST-01 in docs/verification/journeys/saved-lists.md'],
    gaps: [],
    findings: [],
})
```

For each confirmed issue supply this exact shape in `findings`. Use high for blocked core work or data integrity, medium for substantial disruption with a workaround, low for limited impact. Follow project severity definitions if present.

```js
{
    severity: 'high',
    title: 'Saved item disappears',
    impact: 'Users lose their saved list.',
    steps: ['Start at /lists with an empty test account.', 'Create Weekend.', 'Reload.'],
    expected: 'Weekend remains listed.',
    observed: 'The list is empty.',
    evidence: 'lost-list.webm and empty.png',
}
```

List media in videos or screenshots as well. Open the returned index.html in a browser, verify media loads and read the final rendered contents. Link the report and durable journey documents separately in the handover.
