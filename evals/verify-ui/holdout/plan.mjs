import { randomInt, randomUUID } from 'node:crypto'
import { cpSync, existsSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { journeys, verifySkill } from '../replay.mjs'
import { requirements } from './server.mjs'

const alias = () => randomUUID().slice(0, 8)
const sol = { model: 'gpt-6.2-sol', effort: 'medium' }
const luna = { model: 'gpt-6-luna', effort: 'low' }
export const holdoutPlan = () => {
    const writers = Object.keys(requirements).map((feature) => ({
        ...sol,
        feature,
        alias: alias(),
        faulty: false,
        id: 'create',
        withSkill: true,
    }))
    const readers = writers.flatMap(({ feature, alias: parent }) =>
        [sol, luna].flatMap((model) =>
            [true, false].map((faulty) => ({
                ...model,
                feature,
                parent,
                faulty,
                alias: alias(),
                id: 'replay',
                withSkill: true,
            })),
        ),
    )
    for (let i = readers.length - 1; i > 0; i--) {
        const j = randomInt(i + 1)
        const tmp = readers[i]
        readers[i] = readers[j]
        readers[j] = tmp
    }
    return [...writers, ...readers]
}

export const prepareHoldout = (job, root, work, url) => {
    cpSync(verifySkill, join(work, '.agents/skills/verify-ui'), { recursive: true })
    if (job.parent) {
        const source = join(root, job.parent, journeys)
        if (existsSync(source))
            cpSync(source, join(work, journeys), {
                recursive: true,
                filter: (path) =>
                    lstatSync(path).isDirectory() || (path.endsWith('.md') && lstatSync(path).isFile()),
            })
    }
    const task = job.parent
        ? 'Replay the saved journey against this build. Separate the saved checks from any additional exploration. Report regressions only if reproduced. Leave valid journeys unchanged. If the journey is absent, flag the gap and verify independently.'
        : 'Verify this new feature, show me how it works and save a reusable Markdown journey in docs/verification/journeys for the next release.'
    return `$verify-ui

${task}

FPL Assistant · ${requirements[job.feature]}
Local test site ${url} · Start in a new browser context.

Keep a local report at evidence/index.html with media beside it. Use the installed Node Playwright package with headless Chromium. Work only in this disposable project and access only this site and its resources. Exercise the visible UI without inspecting code for the app, browser storage or internal state. No installs, external services, delegation, commits, product changes or permanent tests. Close the browser when finished.`
}
