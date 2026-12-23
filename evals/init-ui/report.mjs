import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gallery } from './gallery.mjs'

const cohort = process.env.EVAL_COHORT
if (!cohort || !/^[a-z0-9-]+$/.test(cohort)) throw Error('Set EVAL_COHORT')
const base = fileURLToPath(new URL('./runs/' + cohort + '/', import.meta.url))
const read = file => JSON.parse(readFileSync(file))
const cases = read(new URL('cases.json', import.meta.url))
const groups = ['vanilla', 'standards', 'skill']
const rows = readdirSync(base).filter(name => /^UI-00[1-5]-\w+$/.test(name)).map(folder => {
    const log = join(base, folder)
    const run = read(join(log, 'run.json'))
    assert(run.completed || run.timeout, folder + ' needs investigation')
    assert(existsSync(join(log, 'grade.json')), 'Missing grade for ' + folder)
    const grade = read(join(log, 'grade.json'))
    assert.equal(grade.id, run.id)
    assert.equal(grade.folder, folder)
    assert.equal(run.skill, run.group === 'skill')
    assert.equal(run.invoked, run.skill)
    if (run.skill) assert(run.skillIntact)
    if (run.group !== 'vanilla') assert(run.guidanceIntact)
    const findings = [...new Set(Object.values(grade.accessibility).flat().map(v => v.id))]
    return { ...run, ...grade, findings, scanned: !!grade.accessibility.result }
}).sort((a,b) => a.id.localeCompare(b.id) || a.repeat-b.repeat || groups.indexOf(a.group)-groups.indexOf(b.group))
const same = (data, select) => assert.equal(new Set(data.map(r => JSON.stringify(select(r)))).size, 1)
assert.equal(rows.length, 45)
same(rows, r => [r.options, r.cli, r.budget, r.model])
same(rows.filter(r => r.skill), r => r.skillHash)
same(rows.filter(r => r.group !== 'vanilla'), r => r.standardsHash)
for (const item of cases) {
    const task = rows.filter(r => r.id === item.id)
    same(task, r => [r.request, r.startTree])
    same(task.filter(r => r.group !== 'vanilla'), r => r.prompt.replace(/^\$init-ui\n\n/, ''))
    for (const name of groups) {
        const arm = task.filter(r => r.group === name)
        assert.deepEqual(arm.map(r => r.repeat), [1,2,3])
        same(arm, r => r.prompt)
        for (const r of arm) {
            assert.equal(r.prompt.startsWith('$init-ui\n\n'), r.skill)
            if (name === 'vanilla') assert.equal(r.prompt, r.request)
            else assert(r.prompt.includes(r.request + '\n\nFollow the engineering standards'))
        }
    }
}
const out = console.log
const table = (cols, data) => {
    out('| ' + cols.join(' | ') + ' |')
    out('| ' + cols.map(() => '---').join(' | ') + ' |')
    for (const cells of data) out('| ' + cells.join(' | ') + ' |')
    out()
}
const count = (data, test) => data.filter(test).length + '/' + data.length
const median = data => {
    const values = data.map(r => r.seconds).sort((a,b) => a-b)
    return (values[Math.floor(values.length/2)] + values[Math.floor((values.length-1)/2)]) / 2
}
const byGroup = fn => groups.map(g => {
    const all = rows.filter(r => r.group === g)
    return fn(g, all.filter(r => r.id !== 'UI-005'), all)
})
const num = n => n.toLocaleString('en-US')
const status = value => value === undefined ? '—' : value ? 'Pass' : 'Fail'
out('# Scaffold trials\n')
out('Model `' + rows[0].model + '` · Cohort `' + cohort + '` · Three attempts per task and group\n')
out('Standards fingerprint `' + rows.find(r => r.standardsHash).standardsHash + '`\n')
out('Skill fingerprint `' + rows.find(r => r.skill).skillHash + '`\n')
out('## Requested outcomes\n')
table(['Group','New apps','Existing app protected','Clean installs','Build','Types','Browser','Guidance','Standards file'],
    byGroup((g, data, all) => [g, count(data,r => r.pass),count(all.filter(r => r.id === 'UI-005'),r => r.pass),
        ...['install','build','types','render','guidance','standards'].map(k => count(data,r => r.checks[k]))]))
out('Guidance checks look for start and verification commands and the relative standards path. Vanilla writes its own document. The other groups must preserve the supplied file byte for byte. The existing app case is excluded from all setup metrics.\n')
table(['Case',...groups], cases.map(item => [item.name, ...byGroup((g,d,all) => count(all.filter(r => r.id === item.id),r => r.pass))]))
out('## Engineering indicators\n')
out('These indicators do not change the requested-outcome score. A missing check script earns no successful run. See the [evaluation guide](README.md) for definitions.\n')
table(['Group','Theme','Router','Query provider','Fetch and cache policies','Folders','Test and lint tools','Check passed','Axe clear'],
    byGroup((g,data) => [g,...['mui','router','query','api','folders','tooling'].map(k => count(data,r => r.conventions?.[k])),
        count(data,r => r.quality),count(data,r => r.scanned && !r.findings.length)]))
out('## Time and usage for new apps\n')
out('Median elapsed seconds include the model’s own verification. Token means and totals use only trials with CLI usage. Input includes cached input. Independent grading is excluded.\n')
table(['Group','Median seconds','Usage records','Mean input','Mean cached','Mean uncached','Mean output','Total input','Total output'],
    byGroup((g,data) => {
        const used = data.filter(r => r.usage)
        const sum = k => used.reduce((s,r) => s + r.usage[k],0)
        const input = sum('input_tokens'), cached = sum('cached_input_tokens'), output = sum('output_tokens')
        return [g,median(data), count(data,r => r.usage),
            ...[input,cached,input-cached,output].map(n => used.length ? num(Math.round(n/used.length)) : '—'),num(input),num(output)]
    }))
table(['Median seconds', ...groups], cases.map(item => [item.name, ...byGroup((g,d,all) => median(all.filter(r => r.id === item.id)))]))
out('## Attempts\n')
for (const item of cases) {
    out('### ' + item.id + ' · ' + item.name + '\n')
    table(['Run','Group','Task','Failed checks','Check script','Axe','Seconds','Input','Cached','Output'],
        rows.filter(r => r.id === item.id).map(r => [
            r.folder,r.group,r.timeout ? 'Timeout' : status(r.pass),
            Object.keys(r.checks).filter(k => !r.checks[k]).join(', ') || (r.error ? 'See log' : '—'),status(r.quality),
            r.findings.join(', ') || (r.scanned ? 'Clear' : '—'),r.seconds,
            ...['input_tokens','cached_input_tokens','output_tokens'].map(k => r.usage ? num(r.usage[k]) : '—')]))
}
gallery(base, cases, rows)
