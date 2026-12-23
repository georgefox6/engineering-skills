import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const json = file => JSON.parse(readFileSync(file))
const rates = {
    'gpt-6.3-astra': [200, 10, 1000],
    'gpt-6.2-sol': [50, 2.5, 250],
    'gpt-6-luna': [2.5, 0.25, 12.5],
}
const weights = [25,20,20,15,10,10]
const cohorts = process.argv.slice(2)
assert(cohorts.length && cohorts.every(c => /^[a-z0-9-]+$/.test(c)))
function load(cohort, index) {
    const base = join(here, 'runs', cohort)
    const plan = json(join(base,'plan.json'))
    const key = json(join(base,'key.json'))
    const scores = json(join(base, 'scores.json'))
    const dirs = readdirSync(base).filter(f => /^UI-00[1-5]-\w+$/.test(f))
    const rows = []
    for (const folder of dirs) {
        const run = json(join(base,folder,'run.json'))
        if (!run.completed && !run.timeout) {
            console.error('Excluded interrupted CLI launch',folder)
            continue
        }
        const alias = key[folder]
        const review = scores[alias]
        assert(review && alias, 'Missing review ' + alias)
        const control = run.id === 'UI-005'
        const [points, note] = review
        assert(note && points.length === (control ? 0 : 6))
        assert(points.every(v => Number.isInteger(v) && v >= 0 && v <= 5))
        const score = control ? null : points.reduce((s,v,i) => s + v * weights[i] / 5,0)
        const grade = json(join(base,folder,'grade.json'))
        const job = plan.jobs[run.number-1]
        assert(run.invoked && run.skill && run.skillIntact && run.guidanceIntact)
        assert.equal(run.skillHash,plan.snapshot.skill)
        assert.equal(run.standardsHash,plan.snapshot.standards)
        assert.equal(grade.folder,folder)
        assert.equal(grade.id,run.id)
        assert.deepEqual([run.id,run.model,run.effort,run.repeat],[job.item.id,job.model,job.effort,job.repeat])
        assert(run.options.includes(run.model) && run.options.includes('model_reasoning_effort="' + run.effort + '"'))
        const u = run.usage
        const input = u?.input_tokens
        const cached = u?.cached_input_tokens
        const uncached = u && input - cached
        const output = u?.output_tokens
        const reasoning = u?.reasoning_output_tokens
        const [a,b,c] = rates[run.model]
        const credits = u && (uncached*a + cached*b + output*c)/1e6
        if (u) assert(uncached >= 0 && output >= (reasoning ?? 0) && Number.isFinite(credits))
        rows.push({ ...run, alias, score, note, points, control, stage:index, grade, pass:grade.pass && run.completed,
            config:run.model + '/' + run.effort, input,cached,uncached,output,reasoning,credits })
    }
    assert.equal(rows.length,index === 0 ? 30 : 20)
    assert.equal(new Set(rows.map(r => r.number)).size,rows.length)
    assert.deepEqual(Object.keys(scores).sort(),rows.map(r => r.alias).sort())
    return rows
}
const rows = cohorts.flatMap(load)
const pair = json(join(here,'runs',cohorts[0],'plan.json')).snapshot.mode === 'low-pair'
const unique = (data, select) => [...new Set(data.map(select))].sort()
const same = (data, select) => assert.equal(unique(data,r => JSON.stringify(select(r))).length,1)
same(rows,r => [r.skillHash,r.standardsHash,r.cli,r.budget,r.options.filter(o => o !== r.model && !o.startsWith('model_reasoning_effort'))])
if (pair) {
    assert.equal(cohorts.length,1)
    assert.deepEqual(unique(rows,r => r.config),['gpt-6-luna/low','gpt-6.2-sol/low'])
    assert(rows.every(r => r.bundled && !r.prompt.includes('.guidance/')))
    assert.equal(unique(rows,r => r.id).length,5)
}
for (const id of unique(rows,r => r.id)) same(rows.filter(r => r.id === id),r => [r.prompt,r.startTree])
for (const config of unique(rows,r => r.config)) {
    const group = rows.filter(r => r.config === config)
    assert([5,15].includes(group.length))
    for (const id of unique(rows,r => r.id))
        assert.deepEqual(group.filter(r => r.id === id).map(r => r.repeat).sort(),group.length === 5 ? [1] : [1,2,3])
}
const output = console.log
const table = (head, data) => {
    const row = values => output('| ' + values.join(' | ') + ' |')
    row(head)
    row(head.map(() => '---'))
    data.forEach(row)
    output()
}
const fmt = n => n == null ? '—' : Math.round(n).toLocaleString('en-US')
const sum = (data,k) => data.reduce((s,r) => s + (r[k] || 0),0)
const avg = (data,k) => data.length ? sum(data,k)/data.length : null
const median = data => {
    const times = data.map(r => r.seconds).sort((a,b) => a-b)
    return (times[Math.floor(times.length/2)] + times[Math.floor((times.length-1)/2)])/2
}
const count = (data, test) => data.filter(test).length + '/' + data.length
const money = (v,denom=1) => v == null || !denom ? '—' : '$' + (v / 25 / denom).toFixed(5)
const credit = (v,denom=1) => v == null || !denom ? '—' : (v / denom).toFixed(4)
const label = s => s.replace('gpt-','GPT-').replace(/-([a-z])/,(_,letter) => ' ' + letter.toUpperCase()).replace('/',' ')
function summary(title, data) {
    output('## ' + title + '\n')
    const groups = unique(data,r => r.config).map(config => {
        const group = data.filter(r => r.config === config)
        const apps = group.filter(r => !r.control)
        const controls = group.filter(r => r.control)
        const known = apps.filter(r => r.usage)
        return {config:label(config),apps,controls,known,accepted:sum(apps,'pass'),total:sum(known,'credits')}
    })
    table(['Configuration','Apps passed','Control','Check passed','Axe clear','Blind /100','Median s','Usage','Credits / pass','USD / pass'],
        groups.map(({config,apps,controls,known,accepted,total}) => [
            config,count(apps,r => r.pass),count(controls,r => r.pass),count(apps,r => r.grade.quality),
            count(apps,r => r.grade.accessibility.result?.length === 0),avg(apps,'score').toFixed(1),
            median(apps),known.length+'/'+apps.length,credit(total,accepted),money(total,accepted)]))
    table(['Configuration','Mean input','Cached','Uncached','Output','Reasoning','Mean credits','Mean USD','Total credits','Total USD'],
        groups.map(({config,known,total}) => [config,...['input','cached','uncached','output','reasoning'].map(k =>
            known.every(r => r[k] != null) ? fmt(avg(known,k)) : '—'),credit(total,known.length),money(total,known.length),credit(total),money(total)]))
}
output('# $init-ui model comparison data\n')
output('See [method, review rubric and prices](README.md). Times are elapsed seconds per CLI turn, excluding independent grading. Summary time and blind scores cover new apps only. Means use available usage records. Reasoning is included in output and cached tokens are included in input. Costs are standard-rate estimates. Missing usage makes totals and cost per pass lower bounds.\n')
output('Skill fingerprint \x60' + rows[0].skillHash + '\x60\n\nStandards fingerprint \x60' + rows[0].standardsHash + '\x60\n')
summary(pair ? 'Three rounds' : 'Screen',rows.filter(r => !r.stage))
if (pair) {
    output('## Results by case\n')
    output('The independent heading probe checks the exact accessible name and containment within main. Workspace commands and cache files outside node_modules are secondary indicators.\n')
    table(['Configuration','Case','Passed','Median s','Mean USD','Stack indicators','Named heading','Workspace commands','Cache files'],
        unique(rows,r => r.config).flatMap(config => unique(rows,r => r.id).map(id => {
            const data = rows.filter(r => r.config === config && r.id === id)
            return [label(config),id,count(data,r => r.pass),median(data),money(avg(data.filter(r => r.usage),'credits')),
                id === 'UI-005' ? '—' : count(data,r => r.grade.conventions && Object.values(r.grade.conventions).every(Boolean)),
                id === 'UI-005' ? '—' : count(data,r => r.grade.namedHeading),
                id === 'UI-004' ? count(data,r => r.grade.workspaceCommands) : '—',
                data.reduce((s,r) => s+r.grade.cacheFiles,0)]
        })))
}
output(pair ? '## Results by target location\n' : '## Screen by target location\n')
output(rows[0].bundled
    ? 'Both target locations were explicit. The skill supplied the standards. The fixtures differ between locations.\n'
    : 'The two root tasks say “here” and include the supplied standards folder. The other two tasks explicitly target apps/web. Each pair has different fixtures, so this is descriptive.\n')
table(['Configuration','Root passes','Median s','Mean USD','Explicit path passes','Median s','Mean USD'],
    unique(rows,r => r.config).map(config => {
        const apps = rows.filter(r => r.config === config && !r.stage && !r.control)
        return [label(config),...[true,false].flatMap(atRoot => {
            const pair = apps.filter(r => ['UI-001','UI-002'].includes(r.id) === atRoot)
            return [count(pair,r => r.pass),median(pair),money(avg(pair.filter(r => r.usage),'credits'))]
        })]
    }))
if (cohorts.length > 1) {
    summary('Finalist repeats only',rows.filter(r => r.stage))
    summary('All attempts by configuration',rows)
}
const controls = rows.filter(r => r.control)
output('## Existing app controls\n')
table(['Configuration','Passed','Median s','Credits total','USD total'],unique(rows,r => r.config).map(config => {
    const group = controls.filter(r => r.config === config)
    const total = sum(group,'credits')
    return [label(config),count(group,r => r.pass),median(group),credit(total),money(total)]
}))
output('## Individual attempts\n')
const sorted = rows.sort((a,b) => a.config.localeCompare(b.config) || a.repeat-b.repeat || a.id.localeCompare(b.id))
table(['ID','Case','Configuration','Rep','Accepted','Seconds','Input','Cached','Uncached','Output','Reasoning','Credits','USD'],
    sorted.map(r => [r.alias,r.id,label(r.config),r.repeat,r.pass?'yes':r.timeout?'timeout':'no',r.seconds,
        ...[r.input,r.cached,r.uncached,r.output,r.reasoning].map(fmt),credit(r.credits),money(r.credits)]))
output('## Blind review notes\n')
output('Scores in order cover readability, scope, integration, guidance, tests and handover. Each component is out of five. Controls have notes only.\n')
table(['ID','Components','Weighted','Observation'],[...rows].sort((a,b) => a.alias.localeCompare(b.alias)).map(r => [
    r.alias,r.points.join(' / ') || '—',r.score ?? '—',r.note]))
output('## Total measured usage including controls\n')
output(count(rows,r => r.usage) + ' attempts reported usage. Total time was ' + fmt(sum(rows,'seconds')) +
    ' seconds. Total estimated usage was ' + credit(sum(rows,'credits')) + ' credits or ' + money(sum(rows,'credits')) + ' at API rates.')
