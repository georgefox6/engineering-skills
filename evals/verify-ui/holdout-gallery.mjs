import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { journeys } from './replay.mjs'
import { escapeHtml as esc } from '../../.agents/skills/verify-ui/scripts/shared.mjs'

const cohorts = process.argv.slice(2)
assert(cohorts.length && cohorts.every((c) => /^[a-z0-9-]+$/.test(c)))
const rows = cohorts.flatMap((cohort) =>
    JSON.parse(readFileSync(join('runs', cohort, 'review/results.json'), 'utf8')).map((row) => ({
        ...row,
        dir: 'runs/' + cohort + '/' + row.alias,
        name: (row.model.includes('luna') ? 'Luna' : 'Sol') + (row.effort === 'low' ? ' Low' : ' Medium'),
    })),
)
const readers = rows.filter((row) => row.phase !== 'create')
const models = [...new Set(readers.map((r) => r.name))].sort()
const features = { shortlist: 'Player shortlist', league: 'League standings', reminder: 'Deadline reminder' }
const times = (n) => Math.floor(n / 60) + 'm ' + String(n % 60).padStart(2, '0') + 's'
const summary = models
    .map((name) => {
        const group = readers.filter((row) => row.name === name)
        const faults = group.filter((r) => r.phase === 'seeded')
        const hits = faults.filter((r) => ['journey', 'extra', 'unclear'].includes(r.outcome))
        const controls = group.filter((r) => r.phase === 'control')
        const total = (field) => group.reduce((n, row) => n + row[field], 0)
        const usd = group.every((r) => Number.isFinite(r.usd))
            ? '$' + (total('usd') / group.length).toFixed(4)
            : 'Unknown'
        return `<tr><th scope="row">${name}</th><td>${hits.length}/${faults.length}</td><td>${controls.filter((r) => r.outcome === 'pass').length}/${controls.length}</td>
    <td>${hits.filter((r) => r.clips > 0).length}/${faults.length}</td><td>${times(Math.round(total('seconds') / group.length))}</td><td>${usd}</td></tr>`
    })
    .join('')
const labels = {
    pass: 'Passed',
    miss: 'Missed defect',
    unsupported: 'Unsupported claim',
    incomplete: 'Incomplete',
    journey: 'Caught by journey',
    extra: 'Caught in exploration',
    unclear: 'Detected',
}
const link = (path, title) =>
    existsSync(path) ? `<a href="../${path.split('/').map(encodeURIComponent).join('/')}">${esc(title)}</a>` : ''
const report = (row) => link(row.dir + '/evidence/index.html', 'HTML report')
const details = (row) => {
    const media = readdirSync(row.dir + '/evidence').filter((n) => /\.(mp4|webm)$/i.test(n))
    const incompatible = ['miss', 'unsupported', 'incomplete'].includes(row.outcome)
    const check = row.checked.find((c) => c.expected !== c.actual) ?? row.checked[0]
    return `<article><h4>${row.name}</h4>
    <b class="${incompatible ? 'error' : ''}">${esc(labels[row.outcome])}</b>
    <p>${esc(row.note)}</p>
    <small>${check ? 'Fixture check · expected ' + esc(check.expected) + ' · observed ' + esc(check.actual) : 'No matching action logged'}</small>
    <footer>${report(row)} ${media.map((m) => link(row.dir + '/evidence/' + m, m)).join(' ')}</footer></article>`
}
const sections = Object.entries(features)
    .map(([id, title]) => {
        const writer = rows.find((r) => r.phase === 'create' && r.feature === id)
        assert(writer, 'Supply the source cohort first')
        const path = writer.dir + '/' + journeys
        const docs = existsSync(path)
            ? readdirSync(path, { recursive: true })
                  .filter((n) => n.endsWith('.md'))
                  .map((n) => link(path + '/' + n.replaceAll('\\', '/'), 'Saved journey'))
                  .join(' ')
            : ''
        return `<section id="${id}"><h2>${title}</h2>
    <div>Original Sol Medium review · ${report(writer)} ${docs}</div>
    ${['seeded', 'control']
        .map(
            (phase) => `<h3>${phase === 'seeded' ? 'Build with regression' : 'Working build'}</h3>
    <div class="grid">${readers
        .filter((r) => r.feature === id && r.phase === phase)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(details)
        .join('')}</div>`,
        )
        .join('')}</section>`
    })
    .join('')
mkdirSync('test-results', { recursive: true })
writeFileSync(
    'test-results/holdout.html',
    `<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>FPL Assistant · Regression replay</title>
<style>
*{box-sizing:border-box}body{background:#f4f6fa;color:#172448;max-width:1150px;margin:auto;padding:4vw 16px 80px;font:16px/1.5 Segoe UI,sans-serif}
header{border-top:5px solid #3942ac;padding-top:22px}h1{margin:8px 0 12px;font-size:clamp(32px,4vw,50px);letter-spacing:-.04em;line-height:1.15}
h2{margin:42px 0 6px;letter-spacing:-.03em;font-size:30px}h3{margin:22px 0 12px;font-size:18px}h4{margin:0 0 10px;font-size:21px}
a{color:#343aab;font-weight:600;display:inline-block;margin:3px 10px 3px 0;overflow-wrap:anywhere}
p{max-width:780px}small{display:block;color:#435377;font-size:14px}header small{font-weight:700;letter-spacing:.08em}
table{width:100%;border-collapse:collapse;background:white;font-variant-numeric:tabular-nums;white-space:nowrap}
td,th{padding:12px;text-align:right;border-bottom:1px solid #e0e5ef}th:first-child{text-align:left}thead{background:#172448;color:white}
.scroll{overflow:auto;margin:24px 0 12px;border-radius:12px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px}
article{display:flex;flex-direction:column;align-items:flex-start;background:white;border:1px solid #dce0ea;border-radius:14px;padding:20px;overflow-wrap:anywhere}
b{font-size:14px;color:#13543e;background:#dcf7e9;padding:4px 10px;border-radius:7px}.error{color:#932f0c;background:#ffe5dd}footer{margin-top:auto;padding-top:13px}
</style><main><header><small>FPL ASSISTANT · UI VERIFICATION</small>
<h1>Can a saved journey catch a regression?</h1>
<p>${rows.length - readers.length} journeys written on working builds. ${readers.length} fresh replays. Each model received the same Markdown per feature. Timing and estimated API costs below exclude journey creation.</p></header>
<nav>${Object.entries(features)
        .map(([id, title]) => '<a href="#' + id + '">' + title + '</a>')
        .join('')}</nav>
<div class="scroll"><table><thead><tr><th>Replay model</th><th>Detected</th><th>Controls passed</th><th>Defects with video</th><th>Mean time</th><th>Mean USD</th></tr></thead><tbody>${summary}</tbody></table></div>
<small>One run per combination. Control counts reflect correct feature verdicts, even where recording was incomplete. Fixture checks use the activity log. Open the linked reports to inspect the evidence.</small>
${sections}</main></html>`,
)
