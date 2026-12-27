import { readdirSync, readFileSync } from 'node:fs'
import { scenarios } from './fixture.mjs'
// Scoring stays separate from the browser spec. A rule match is a candidate
// detection. Review the underlying state to confirm the actual symptom.
const expected = {
    V01: 'matchingRows',
    V02: 'fitsViewport',
    V03: 'escapeCloses',
    V04: 'usableCatalogue',
    V05: 'balancedBudget',
    V06: 'uniquePlayers',
    V07: 'balancedBudget',
}
const matches = (trial) =>
    trial.code === 2 && trial.messages.some((message) => message.startsWith(expected[trial.id] + ' was violated'))
const dirs = process.argv.slice(2)
if (!dirs.length || !dirs.every((dir) => /^[a-z0-9-]+$/.test(dir)))
    throw Error('Supply the batch names under runs/')
const trials = dirs.flatMap((dir) =>
    readdirSync('runs/' + dir)
        .filter((f) => /^[VR]0\d-\d+\.json$/.test(f))
        .map((f) => JSON.parse(readFileSync('runs/' + dir + '/' + f, 'utf8'))),
)
for (const mode of ['default', 'rules', 'guided', 'burst']) {
    const group = trials.filter((t) => t.mode === mode)
    if (!group.length) continue
    const valid = group.filter((t) => [0, 2].includes(t.code) && t.bytes && t.catalogueRequests)
    const total = (key) => valid.reduce((sum, t) => sum + t[key], 0)
    console.log(mode, {
        completed: valid.length,
        errors: group.length - valid.length,
        seeded: valid.filter((t) => expected[t.id]).length,
        expectedRule: valid.filter(matches).length,
        otherSeededFlags: valid.filter((t) => expected[t.id] && t.code === 2 && !matches(t)).length,
        controlFlags: valid.filter((t) => !expected[t.id] && t.code === 2).length,
        seconds: total('elapsedMs') / 1000,
        actions: total('actions'),
        MB: Number((total('bytes') / 1e6).toFixed(1)),
    })
    console.table(
        scenarios.map((id) => {
            const runs = valid.filter((t) => t.id === id)
            const flags = runs.filter((t) => t.code === 2)
            return {
                id,
                runs: runs.length,
                flags: flags.length,
                expectedRule: expected[id] ? flags.filter(matches).length : null,
                properties: flags
                    .flatMap((t) =>
                        t.messages.filter((s) => s.includes('was violated')).map((s) => s.split(' ')[0]),
                    )
                    .join(', '),
            }
        }),
    )
}
