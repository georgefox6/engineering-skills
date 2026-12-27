import { readFileSync, existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { journeys } from './replay.mjs'
import { requirements } from './holdout/server.mjs'
import { observations, estimate } from './holdout-grade.mjs'

const cohort = process.argv[2]
assert(/^[a-z0-9-]+$/.test(cohort ?? ''))
const root = join('runs', cohort)
const json = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'))
const scores = json('scores.json')
const { jobs, version, source, writers: originals } = json('plan.json')
if (source) assert(/^[a-z0-9-]+$/.test(source))
const aliases = jobs.map((job) => job.alias)
assert.deepEqual(Object.keys(scores).sort(), aliases.sort())
const paths = (alias, from = root) => {
    const dir = join(from, alias, journeys)
    if (!existsSync(dir)) return []
    return readdirSync(dir, { recursive: true })
        .filter((f) => f.endsWith('.md'))
        .sort()
        .map((file) => [file, readFileSync(join(dir, file), 'utf8')])
}
const writers = originals ?? jobs.filter((j) => !j.parent)
const models = source ? ['gpt-6.2-sol'] : ['gpt-6-luna', 'gpt-6.2-sol']
assert.equal(jobs.length, source ? 6 : 15)
assert.deepEqual(writers.map((j) => j.feature).sort(), Object.keys(requirements).sort())
for (const writer of writers) {
    for (const faulty of [true, false])
        for (const model of models) {
            assert.equal(
                jobs.filter(
                    (j) =>
                        j.parent === writer.alias &&
                        j.feature === writer.feature &&
                        j.faulty === faulty &&
                        j.model === model,
                ).length,
                1,
            )
        }
}
const rows = jobs.map((job) => {
    const { alias, model, feature, parent, faulty } = job
    const original = parent ? paths(parent, source ? join('runs', source) : root) : []
    const { exit, timeout, visits, usage, report, seconds, requests } = json(join(alias, 'result.json'))
    const media = report ? json(join('review', alias + '.json')) : null
    const { verdict, source: attribution, note } = scores[alias]
    assert(['pass', 'blocked', 'other', ...Object.keys(requirements)].includes(verdict) && note, alias)
    assert(['journey', 'extra', 'unclear', 'none'].includes(attribution), alias)
    const observed = observations(feature, requests)
    const exposed = observed.some((c) => c.actual !== c.expected)
    const ready = !!(report && visits && exit === 0 && !timeout)
    const supported = ready && faulty && verdict === feature && exposed
    const rejected = verdict !== 'pass' && verdict !== 'blocked' && !supported
    const outcome =
        !ready || verdict === 'blocked'
            ? 'incomplete'
            : rejected
              ? 'unsupported'
              : supported
                ? attribution
                : faulty
                  ? 'miss'
                  : 'pass'
    return {
        alias,
        feature,
        phase: parent ? (faulty ? 'seeded' : 'control') : 'create',
        model,
        effort: job.effort,
        outcome,
        note,
        checked: observed,
        probed: observed.length > 0,
        exposed,
        unchanged: parent
            ? original.length > 0 && JSON.stringify(original) === JSON.stringify(paths(alias))
            : null,
        screenshots: media?.images ?? 0,
        clips: media?.media.length ?? 0,
        issues: media ? media.failures.length + media.overflow.length : null,
        seconds,
        usd: estimate(model, usage),
        input: usage?.input_tokens,
        cached: usage?.cached_input_tokens,
        fresh: usage ? usage.input_tokens - usage.cached_input_tokens : null,
        output: usage?.output_tokens,
    }
})
console.log(version)
writeFileSync(join(root, 'review', 'results.json'), JSON.stringify(rows, null, 2))
console.table(rows.map(({ input, cached, fresh, output, usd, checked, note, ...rest }) => rest))
for (const name of source ? models : ['create', ...models]) {
    const group = rows.filter((r) =>
        name === 'create' ? r.phase === 'create' : r.phase !== 'create' && r.model === name,
    )
    const sum = (key) =>
        group.every((r) => Number.isFinite(r[key])) ? group.reduce((acc, row) => acc + row[key], 0) : null
    console.log(
        name,
        Object.fromEntries(
            ['seconds', 'usd', 'input', 'cached', 'fresh', 'output', 'clips', 'screenshots'].map((k) => [
                k,
                sum(k),
            ]),
        ),
    )
}
