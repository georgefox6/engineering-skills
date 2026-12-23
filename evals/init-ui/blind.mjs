import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('./', import.meta.url))
const cohort = process.env.EVAL_COHORT
assert(/^[a-z0-9-]+$/.test(cohort || ''))
const base = join(here, 'runs', cohort)
const json = file => JSON.parse(readFileSync(file))
const cases = json(join(here, 'cases.json'))
const reference = join(base, 'reference')
const key = join(base, 'key.json')
const aliases = existsSync(key) ? json(key) : {}
const out = join(base, 'blind')
mkdirSync(out, {recursive:true})
const skip = new Set(['.git','.agents','.guidance','node_modules','dist','coverage','.vite'])
const files = dir => readdirSync(dir,{withFileTypes:true}).flatMap(entry => {
    if (skip.has(entry.name)) return []
    assert(!entry.isSymbolicLink(), 'Unexpected source link')
    if (entry.isDirectory()) return files(join(dir,entry.name)).map(f => entry.name + '/' + f)
    return [entry.name]
})
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const referenceFor = item => {
    const root = join(reference,item.id)
    if (existsSync(root)) return root
    mkdirSync(root,{recursive:true})
    if (item.fixture !== 'empty') cpSync(join(here,'fixtures',item.fixture),root,{recursive:true})
    if (item.fixture !== 'existing') execFileSync(process.execPath, [
        join(here,'../../.agents/skills/init-ui/scripts/scaffold.mjs'), item.app,
        ...(item.id === 'UI-002' ? ['--name','FPL Assistant'] : [])
    ], {cwd:root})
    return root
}
const scrub = text => text.replace(/(?:[A-Z]:[\\/]|\/)[^()\n]*?UI-00\d-\w+/gi, '[project]')
    .replace(/UI-00\d-\w+/gi, '[temporary folder]')
    .replace(/(?:gpt[- ]?)?6(?:\.\d)?[- ](?:astra|sol|luna)(?:[- ](?:low|medium))?/gi,'[model]')
    .replace(/\d+(?:\.\d+)?\s*(?:seconds?|minutes?|tokens?|ms)\b/gi,'[redacted]')
const reports = []
for (const folder of readdirSync(base).filter(f => /^UI-00[1-5]-\w+$/.test(f))) {
    const log = join(base,folder)
    const meta = json(join(log,'run.json'))
    if (!meta.completed && !meta.timeout) continue
    assert(meta.skillIntact && meta.guidanceIntact)
    const item = cases.find(c => c.id === meta.id)
    const ref = referenceFor(item)
    const id = aliases[folder] ??= randomUUID().slice(0,6)
    const actual = files(meta.work)
    const expected = files(ref)
    const delta = []
    const locks = []
    for (const f of new Set([...actual,...expected])) {
        const file = join(meta.work,f)
        if (!actual.includes(f)) delta.push('missing ' + f)
        else if (/(^|\/)\.npm-cache(\.local)?\//.test(f)) {
            const cache = 'local cache ' + f.match(/^.*?\.npm-cache(?:\.local)?\//)[0]
            if (!delta.includes(cache)) delta.push(cache)
        } else if (f.endsWith('package-lock.json') && item.fixture !== 'existing') {
            locks.push(f + ' ' + hash(file).slice(0,12))
        } else if (!expected.includes(f) || hash(file) !== hash(join(ref,f))) {
            delta.push((expected.includes(f) ? 'edited ' : 'added ') + f)
            cpSync(file,join(out,id,f))
        }
    }
    const events = readFileSync(join(log,'trace.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(JSON.parse)
    const commands = events.filter(e => e.type === 'item.completed' && e.item?.command)
    const checks = commands.filter(e => /npm(?:\.cmd)?\s+(?:--workspace\S*\s+)?(?:run|test)\b/i.test(e.item.command))
        .map(e => [e.item.command.match(/npm(?:\.cmd)?\s+(?:--workspace\S*\s+)?(?:run\s+[\w:-]+|test)/gi), e.item.exit_code])
    const last = events.findLast(e => e.item?.type === 'agent_message')?.item.text || ''
    reports.push({id, task:item.id, delta, locks, checks, handover:scrub(last)})
}
writeFileSync(key,JSON.stringify(aliases,null,2))
reports.sort((a,b) => a.task.localeCompare(b.task) || a.id.localeCompare(b.id))
writeFileSync(join(out,'review.json'),JSON.stringify(reports,null,2))
for (const row of reports) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(row.task)) continue
    console.log(row.task,row.id,row.delta.length ? row.delta.slice(0,15).join(', ') : 'match',row.locks.join(', '),JSON.stringify(row.checks))
    console.log(row.handover)
}
