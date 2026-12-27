import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import cases from './cases.json' with { type: 'json' }

const cohort = process.argv[2]
if (!/^[a-z0-9-]+$/.test(cohort || '')) throw Error('Supply a cohort name')
const root = join('runs', cohort)
const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'))
const scores = read('scores.json')
const { model, effort, jobs, version } = read('plan.json')
assert.equal(jobs.length, cases.length * 2)
assert.deepEqual(Object.keys(scores).sort(), jobs.map((job) => job.alias).sort())
console.log(model, effort, version)
for (const withSkill of [false, true]) {
    const trials = cases.map((test) => {
        const matches = jobs.filter((job) => job.id === test.id && job.withSkill === withSkill)
        assert.equal(matches.length, 1)
        const [{ alias, variant }] = matches
        assert.equal(variant, test.variant)
        const result = read(join(alias, 'result.json'))
        const score = scores[alias]
        assert(score.notes && Number.isInteger(score.unsupported) && score.unsupported >= 0, alias)
        assert.equal(typeof score.screenshot, 'boolean')
        assert.equal(typeof score.journey, 'boolean')
        if (score.journey) assert(existsSync(join(root, alias, 'evidence', 'journey.md')))
        for (const finding of score.findings) {
            assert(cases.some((item) => item.id === finding.id && item.fault))
            assert(['high', 'medium', 'low', null].includes(finding.severity))
            assert.equal(typeof finding.repro, 'boolean')
        }
        const found = score.findings.find((finding) => finding.id === test.id)
        const unsupported = score.unsupported + score.findings.filter((finding) => finding.id !== test.id).length
        const done = Boolean(result.exit === 0 && result.visits && result.report && !result.timeout)
        const clean = !test.fault && done && !unsupported
        const usage = result.usage
        const input = usage?.input_tokens
        const cached = usage?.cached_input_tokens
        const output = usage?.output_tokens
        const fresh = input - cached
        // Illustrative standard short-context API equivalent for this model only.
        const usd = (fresh * 2 + cached * 0.1 + output * 10) / 1e6
        return {
            case: test.id,
            alias,
            done,
            hit: test.fault ? !!found : null,
            severity: found?.severity,
            exact: !!found && found.severity === test.severity,
            repro: !!found?.repro,
            unsupported,
            clean: test.fault ? null : clean,
            image: score.screenshot,
            journey: score.journey,
            seconds: result.seconds,
            input,
            cached,
            fresh,
            output,
            usd,
        }
    })
    const sum = (key) => trials.reduce((total, row) => total + Number(row[key]), 0)
    const mean = (key) => sum(key) / trials.length
    const times = trials.map((row) => row.seconds).sort((a, b) => a - b)
    console.log(withSkill ? 'Microsoft skill' : 'Tools only')
    console.table(trials.map(({ input, cached, fresh, output, usd, ...rest }) => rest))
    const counts = ['done', 'hit', 'exact', 'repro', 'unsupported', 'clean', 'image', 'journey', 'seconds']
    const averages = ['seconds', 'input', 'cached', 'fresh', 'output', 'usd']
    console.log({
        counts: Object.fromEntries(counts.map((key) => [key, sum(key)])),
        medianSeconds: (times[times.length / 2 - 1] + times[times.length / 2]) / 2,
        means: Object.fromEntries(averages.map((key) => [key, mean(key)])),
        totalUsd: sum('usd'),
    })
    if (!Number.isFinite(sum('usd'))) console.warn('Missing usage. Cost and token means are incomplete.')
}
