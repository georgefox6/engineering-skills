import { randomInt, randomUUID } from 'node:crypto'
import { cpSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export const verifySkill = '../../.agents/skills/verify-ui'
export const journeys = 'docs/verification/journeys'

export const replayPlan = () => {
    const first = randomInt(2)
    const jobs = []
    for (const [i, [model, effort]] of [
        ['gpt-6-luna', 'low'],
        ['gpt-6.2-sol', 'medium'],
    ].entries()) {
        for (const offset of [0, 1]) {
            const withSkill = !!((first + i + offset) % 2)
            jobs.push({ model, effort, withSkill, id: 'create', variant: 0, alias: randomUUID().slice(0, 8) })
        }
    }
    return [
        ...jobs,
        ...jobs.map((job) => ({
            ...job,
            id: 'replay',
            variant: 7,
            parent: job.alias,
            alias: randomUUID().slice(0, 8),
        })),
    ]
}

export const setupReplay = (job, root, work, url) => {
    if (job.withSkill) cpSync(verifySkill, join(work, '.agents/skills/verify-ui'), { recursive: true })
    if (job.parent) {
        const previous = join(root, job.parent, journeys)
        if (existsSync(previous)) cpSync(previous, join(work, journeys), { recursive: true })
    }
    const request = job.parent
        ? 'We have a new build. Replay the saved player transfer journey from scratch. Tell me if anything regressed, what the saved steps caught and what you found through extra exploration. Keep valid journeys intact. If no journey exists, flag that and verify the feature separately.'
        : 'Please verify the new player transfer feature. A confirmed switch replaces the player and adjusts the remaining budget. Dismissing a transfer should leave the draft unchanged. Save a short, reusable Markdown regression journey under docs/verification/journeys for the next build.'
    return (
        (job.withSkill ? '$verify-ui\n\n' : '') +
        request +
        `
Give me a local HTML report at evidence/index.html with screenshots and short, captioned, silent video for the new feature or a significant multi-step defect. Include reproduction steps for any issue. Keep media beside the report.

FPL Assistant runs at ${url} and reload resets the local draft. Use headless Chromium via the local Node Playwright package. Only use this URL and its resources. Work in this disposable project. Verify through the UI without inspecting app source, bundles or internal state. No external services, installs, commits, delegation, app changes or permanent tests. Close browsers when done.`
    )
}
