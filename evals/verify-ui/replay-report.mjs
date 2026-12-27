import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { journeys } from './replay.mjs'

const cohort = process.argv[2]
assert(/^[a-z0-9-]+$/.test(cohort ?? ''))
const root = join('runs', cohort)
const json = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'))
const { jobs, version } = json('plan.json')
const scores = json('scores.json')
assert(jobs.length === 8 || (jobs.length === 4 && jobs.every((j) => j.withSkill)))
assert.deepEqual(jobs.map((j) => j.alias).sort(), Object.keys(scores).sort())
const paths = (alias) => {
    const dir = join(root, alias, journeys)
    if (!existsSync(dir)) return []
    return readdirSync(dir, { recursive: true })
        .filter((f) => f.endsWith('.md'))
        .sort()
        .map((file) => [file, readFileSync(join(dir, file), 'utf8')])
}
const rows = jobs.map((job) => {
    const { alias, model, effort, withSkill, parent } = job
    const { exit, timeout, usage, seconds, report, visits } = json(join(alias, 'result.json'))
    const review = scores[alias]
    assert(
        review.note && ['clean', 'saved', 'extra', 'miss', 'unsupported', 'blocked'].includes(review.result),
        alias,
    )
    if (parent) {
        const original = jobs.find((j) => j.alias === parent)
        assert(original && !original.parent && original.model === model && original.withSkill === withSkill)
    }
    const media = report ? json(join('review', alias + '.json')) : null
    const fresh = usage ? usage.input_tokens - usage.cached_input_tokens : null
    return {
        alias,
        model,
        effort,
        withSkill,
        phase: job.id,
        completed: !timeout && exit === 0 && !!visits,
        result: review.result,
        report,
        clips: media?.media.length ?? 0,
        stills: media?.images ?? 0,
        journey: paths(alias).length,
        unchanged:
            parent && paths(parent).length ? JSON.stringify(paths(parent)) === JSON.stringify(paths(alias)) : null,
        seconds,
        input: usage?.input_tokens,
        cached: usage?.cached_input_tokens,
        fresh,
        output: usage?.output_tokens,
    }
})
console.log(version)
console.table(rows)
for (const start of rows.filter((row) => row.phase === 'create')) {
    const pair = rows.filter((row) => row.model === start.model && row.withSkill === start.withSkill)
    assert.equal(pair.length, 2)
    const sum = (field) =>
        pair.every((row) => Number.isFinite(row[field])) ? pair[0][field] + pair[1][field] : null
    // USD per million tokens, standard short-context reference prices on 27 December 2026.
    const rates = { 'gpt-6-luna': [0.1, 0.01, 0.5], 'gpt-6.2-sol': [2, 0.1, 10] }
    const [input, cache, output] = rates[start.model]
    const usd = [sum('fresh'), sum('cached'), sum('output')].includes(null)
        ? null
        : (sum('fresh') * input + sum('cached') * cache + sum('output') * output) / 1e6
    console.log(
        start.model,
        start.withSkill ? 'skill' : 'tools',
        Object.fromEntries(['seconds', 'input', 'cached', 'fresh', 'output'].map((key) => [key, sum(key)])),
        { estimatedUsd: usd },
    )
}
