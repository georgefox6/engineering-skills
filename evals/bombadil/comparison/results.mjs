import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { root } from '../lab.mjs'
import { cases } from './hire.mjs'
process.chdir(root)
const [batch, mode] = process.argv.slice(2)
if (!/^[a-z0-9-]+$/.test(batch || '')) throw Error('Supply cohort name')
const dir = 'runs/' + batch
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const aliases = readdirSync(dir)
    .filter((id) => /^[a-f0-9]{8}$/.test(id) && existsSync(dir + '/' + id + '/result.json'))
    .sort()
const rates = { 'gpt-6-luna': [0.1, 0.01, 0.5], 'gpt-6.2-sol': [2, 0.1, 10] }
if (mode !== 'reveal') {
    for (const id of aliases) {
        const path = dir + '/' + id
        console.log(
            id,
            ...cases.map((c) =>
                [1, 2]
                    .map((p) => {
                        const f = path + '/pass' + p + '/' + c + '.json'
                        if (!existsSync(f)) return '-'
                        const { code, properties, bytes } = json(f)
                        return code === 2 ? properties.join('+') || '?' : code === 0 && bytes ? 'ok' : 'ERR'
                    })
                    .join('/'),
            ),
        )
    }
    console.log('Order', cases.join(' '))
} else {
    const { jobs } = json(dir + '/plan.json')
    if (aliases.length !== jobs.length) throw Error('Wait for all sessions before revealing the key')
    const review = existsSync(dir + '/review.json') ? json(dir + '/review.json') : null
    for (const model of Object.keys(rates))
        for (const skills of [false, true]) {
            const rows = jobs
                .filter((j) => j.model === model && j.skills === skills)
                .map(({ alias }) => {
                    const { usage, seconds, attempts, used } = json(dir + '/' + alias + '/result.json')
                    const input = usage?.input_tokens,
                        cached = usage?.cached_input_tokens,
                        fresh = input - cached,
                        output = usage?.output_tokens
                    const [a, b, c] = rates[model]
                    const usd = (fresh * a + cached * b + output * c) / 1e6
                    return {
                        alias,
                        seconds,
                        input,
                        cached,
                        fresh,
                        output,
                        usd,
                        guides: used.length,
                        probes: attempts.length,
                        firstFlag: attempts.find((t) => t.code === 2)?.elapsed / 1000,
                        replayFlag: attempts.some((t) => t.method === 'replay' && t.code === 2),
                    }
                })
            console.log(model, skills ? 'with skills' : 'no skills')
            console.table(rows)
            const mean = (key) => rows.reduce((sum, t) => sum + t[key], 0) / rows.length
            console.log(
                'Mean',
                Object.fromEntries(
                    ['seconds', 'input', 'cached', 'fresh', 'output', 'usd'].map((k) => [k, mean(k)]),
                ),
            )
            if (review) {
                const unseen = ['subtotal', 'stock', 'clear', 'undo', 'count']
                const totals = {
                    reported: 0,
                    replayed: 0,
                    repeatable: 0,
                    controlAlarms: 0,
                    controlClean: 0,
                    complete: 0,
                }
                const sumByCase = unseen.map(() => 0)
                for (const { alias } of rows) {
                    const [reported, replayed, bits, alarms] = review[alias]
                    const passes = [1, 2].map(
                        (n) => (name) => json(dir + '/' + alias + '/pass' + n + '/' + name + '.json'),
                    )
                    const controls = passes.flatMap((get) => ['clean', 'repriced'].map(get))
                    if (!/^[01]{5}$/.test(bits) || controls.filter((v) => v.code === 2).length !== alarms)
                        throw Error('Check review ' + alias)
                    totals.reported += reported
                    totals.replayed += replayed
                    totals.controlAlarms += alarms
                    if (controls.some((v) => v.code !== 0 || !v.bytes)) continue
                    totals.controlClean++
                    if (bits === '11111') totals.complete++
                    unseen.forEach((name, i) => {
                        if (bits[i] !== '1') return
                        if (!passes.every((get) => get(name).code === 2))
                            throw Error('Unexpected detection ' + alias + ' ' + name)
                        totals.repeatable++
                        sumByCase[i]++
                    })
                }
                console.log(JSON.stringify({ ...totals, sumByCase }))
            }
        }
}
