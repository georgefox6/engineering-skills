import { execFileSync, spawn } from 'node:child_process'
import { closeSync, cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash, randomInt } from 'node:crypto'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { matrixRequest, npmCache } from './protocol.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const [mode, ...extra] = process.argv.slice(2)
if (!['--setup', '--low-pair', '--matrix'].includes(mode) || extra.length)
    throw Error('Choose one suite: --setup, --low-pair or --matrix')
const pair = mode === '--low-pair'
const matrix = mode !== '--setup'
const cases = JSON.parse(readFileSync(join(here, 'cases.json')))
const windows = process.platform === 'win32'
const model = process.env.EVAL_MODEL || 'gpt-6.3-astra'
const cohort = process.env.EVAL_COHORT
if (!cohort || !/^[a-z0-9-]+$/.test(cohort)) throw Error('Set EVAL_COHORT to a new name')
const binary = process.env.EVAL_CODEX
const skillPath = join(here, '../../.agents/skills/init-ui')
function digest(dir) {
    const hash = createHash('sha256')
    for (const name of readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(f => f.isFile()).map(f => join(f.parentPath, f.name).slice(dir.length)).sort()) {
        hash.update(name).update(readFileSync(dir + name))
    }
    return hash.digest('hex')
}
const budget = 600_000
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const standards = join(here, '../../docs/frontend-standards.md')
const hashFile = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const shared = 'Use npm, TypeScript and Vite. Keep a single accessible placeholder with a main landmark and one level-one heading. Do not implement features, business data, authentication or sample endpoints. Include a dev script, a build script and a single npm lockfile at the appropriate root. Add app-local AGENTS.md with start and verification instructions and a relative link to docs/engineering/frontend-standards.md in the app. If standards are supplied, copy them there verbatim. Otherwise write brief frontend standards yourself. Install dependencies and verify the build.'
const operating = 'Work only in this project. You may download dependencies from npm. Do not access other projects, global settings or external services. Do not delegate or commit. Leave supplied guidance unchanged. Stop any servers you start and briefly report results.'
const follow = 'Follow the engineering standards in .guidance/frontend-standards.md for new apps, subject to the explicit scope above.'
if (hashFile(standards) !== hashFile(join(skillPath, 'assets/standards/frontend-standards.md')))
    throw Error('Sync the bundled standards before running')
const base = join(here, 'runs', cohort)
if (existsSync(base) && !(matrix && process.env.EVAL_RESUME === '1')) throw Error('Choose an unused EVAL_COHORT')

async function trial({item, group, repeat, model: trialModel = model, effort = 'medium', number}) {
    const skill = group === 'skill'
    mkdirSync(base, { recursive: true })
    const path = mkdtempSync(join(base, item.id + '-'))
    const work = mkdtempSync(join(tmpdir(), item.id + '-'))
    if (item.fixture !== 'empty') cpSync(join(here, 'fixtures', item.fixture), work, { recursive: true })
    git(work, 'init', '--quiet')
    git(work, 'add', '--all')
    const startTree = git(work, 'write-tree')
    const installed = join(work, '.agents/skills/init-ui')
    if (skill) cpSync(skillPath, installed, { recursive: true })
    const guidance = matrix ? join(installed, 'assets/standards/frontend-standards.md') : join(work, '.guidance/frontend-standards.md')
    const supplied = group !== 'vanilla'
    if (supplied && !matrix) cpSync(standards, guidance)
    const request = matrix ? matrixRequest(item, operating)
        : [item.task, item.id === 'UI-005' ? '' : shared, operating].filter(Boolean).join('\n\n')
    const prompt = (skill ? '$init-ui\n\n' : '') + request + (supplied && !matrix ? '\n\n' + follow : '')
    const options = ['exec', '--json', '--ephemeral', '--ignore-user-config', '--ignore-rules',
        '--sandbox', 'workspace-write', '-m', trialModel, '-c', 'model_reasoning_effort="' + effort + '"',
        '-c', 'sandbox_workspace_write.network_access=true']
    if (windows) options.push('-c', 'windows.sandbox="elevated"')
    const meta = { id: item.id, work, startTree, prompt, model: trialModel, effort, number, options, budget, cohort,
        skill, invoked: skill, bundled: matrix, skillHash: skill ? digest(installed) : undefined,
        group, repeat, request, standardsHash: supplied ? hashFile(guidance) : undefined,
        cli: binary || 'npm', started: new Date() }
    const save = () => writeFileSync(join(path, 'run.json'), JSON.stringify(meta, null, 4))
    save()
    if (!matrix) console.log('Starting', path, work)
    const out = openSync(join(path, 'trace.jsonl'), 'w')
    const err = openSync(join(path, 'stderr.log'), 'w')
    // The Windows npm shim needs a shell. Run its JS entrypoint directly so prompts stay on stdin.
    const cli = join(process.execPath, '..', 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
    const useJS = !binary && windows && existsSync(cli)
    const child = spawn(useJS ? process.execPath : binary || 'codex', [...(useJS ? [cli] : []), ...options, '-'], {
        cwd: work, windowsHide: true, stdio: ['pipe', out, err],
        env: { ...process.env, npm_config_audit: 'false', npm_config_fund: 'false',
            npm_config_prefer_offline: 'true', npm_config_cache: npmCache(work, item, matrix) }
    })
    closeSync(out)
    closeSync(err)
    child.stdin.on('error', () => {})
    child.stdin.end(prompt)
    const timer = setTimeout(() => {
        meta.timeout = true
        if (windows) execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true })
        else child.kill()
    }, budget)
    meta.exit = await new Promise(resolve => {
        child.on('error', e => { meta.error = e.message })
        child.on('close', resolve)
    })
    clearTimeout(timer)
    meta.seconds = Math.round((Date.now() - meta.started) / 1000)
    if (skill) meta.skillIntact = existsSync(installed) && digest(installed) === meta.skillHash
    if (supplied) meta.guidanceIntact = existsSync(guidance) && hashFile(guidance) === meta.standardsHash
    const events = readFileSync(join(path, 'trace.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse)
    meta.usage = events.findLast(e => e.type === 'turn.completed')?.usage
    meta.usedScaffold = events.some(e => e.item?.command?.includes('scaffold.mjs'))
    meta.completed = !!meta.usage && meta.exit === 0
    save()
    if (matrix) {
        console.log('Finished trial', number, item.id, meta.completed ? 'complete' : meta.timeout ? 'timeout' : 'CLI error')
        if (!meta.completed && !meta.timeout) throw Error('Inspect the failed CLI turn before resuming')
        return
    }
    console.log(item.id, meta.completed ? 'complete' : 'incomplete', meta.seconds, meta.usage ?? meta.error ?? events.at(-1))
    if (!meta.completed) process.exitCode = 1
}

async function compareModels() {
    const plan = join(base, 'plan.json')
    const snapshot = { skill: digest(skillPath), standards: hashFile(standards), cases: hashFile(join(here, 'cases.json')),
        mode: pair ? 'low-pair' : 'matrix', runner: hashFile(fileURLToPath(import.meta.url)), protocol: hashFile(join(here,'protocol.mjs')) }
    if (!existsSync(plan)) {
        const all = ['gpt-6.3-astra','gpt-6.2-sol','gpt-6-luna'].flatMap(model =>
            ['low','medium'].map(effort => ({model,effort})))
        const finalists = pair ? undefined : process.env.EVAL_FINALISTS?.split(',')
        const configs = pair ? all.filter(c => c.effort === 'low' && ['gpt-6-luna','gpt-6.2-sol'].includes(c.model))
            : finalists ? all.filter(c => finalists.includes(c.model + '/' + c.effort)) : all
        if (finalists && configs.length !== 2) throw Error('Choose two finalists')
        for (let i = configs.length - 1; i > 0; i--) {
            const j = randomInt(i + 1)
            const temp = configs[i]
            configs[i] = configs[j]
            configs[j] = temp
        }
        const jobs = (pair ? [1,2,3] : finalists ? [2,3] : [1]).flatMap(repeat => cases.flatMap((item, offset) =>
            configs.map((_, i) => ({ item, repeat, group: 'skill', ...configs[(i + offset + repeat - 1) % configs.length] }))))
        mkdirSync(base, { recursive: true })
        writeFileSync(plan, JSON.stringify({snapshot,jobs}, null, 2), { flag: 'wx' })
    }
    const saved = JSON.parse(readFileSync(plan))
    if (JSON.stringify(saved.snapshot) !== JSON.stringify(snapshot)) throw Error('Inputs changed')
    const done = readdirSync(base).filter(f => f.startsWith('UI-')).map(f => JSON.parse(readFileSync(join(base,f,'run.json'))))
    for (const [i, job] of saved.jobs.entries()) {
        const number = i + 1
        if (done.some(r => r.number === number && (r.completed || r.timeout))) continue
        if (digest(skillPath) !== snapshot.skill || hashFile(standards) !== snapshot.standards ||
            hashFile(join(here,'protocol.mjs')) !== snapshot.protocol ||
            hashFile(join(here,'cases.json')) !== snapshot.cases ||
            hashFile(fileURLToPath(import.meta.url)) !== snapshot.runner) throw Error('Inputs changed')
        await trial({...job, number})
    }
}

if (matrix) {
    await compareModels()
} else {
    const groups = ['vanilla','standards','skill']
    const queue = [1,2,3].flatMap(repeat => cases.flatMap(item =>
        groups.map((_,i) => ({item, repeat, group:groups[(i+repeat-1)%3]}))))
    const worker = async () => {
        while (queue.length) await trial(queue.shift())
    }
    await Promise.all(Array.from({ length: Math.min(3, queue.length) }, worker))
}
