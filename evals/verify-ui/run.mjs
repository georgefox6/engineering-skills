import { createHash, randomInt, randomUUID } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import {
    closeSync,
    cpSync,
    existsSync,
    mkdirSync,
    openSync,
    readFileSync,
    readdirSync,
    writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { prepare, skill } from './workspace.mjs'
import { serve } from './server.mjs'
import { journeys, replayPlan, setupReplay, verifySkill } from './replay.mjs'
import { holdoutPlan, prepareHoldout } from './holdout/plan.mjs'
import { serveHoldout } from './holdout/server.mjs'
import cases from './cases.json' with { type: 'json' }

const cohort = process.env.EVAL_COHORT
if (!/^[a-z0-9-]+$/.test(cohort || '')) throw Error('Choose an EVAL_COHORT')
const root = join('runs', cohort)
const holdout = process.argv.includes('--holdout')
const followUp = process.argv.find((arg) => arg.startsWith('--sol-low-from='))
const source = followUp?.slice('--sol-low-from='.length)
if (followUp && (!holdout || !/^[a-z0-9-]+$/.test(source) || source === cohort))
    throw Error('Supply a separate holdout cohort as the source of saved journeys')
const inputs = source ? join('runs', source) : root
const replay = holdout || process.argv.includes('--replay')
const retest = replay && process.argv.includes('--skill-only')
const binary = process.env.EVAL_CODEX || 'codex'
const model = 'gpt-6.2-sol'
const effort = 'medium'
const budget = replay ? 720000 : 600000
const read = (path) => readFileSync(path, 'utf8')
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2))
const planFile = join(root, 'plan.json')
const hash = createHash('sha256')
if (retest) hash.update('skill-only')
if (holdout && retest) throw Error('Use --holdout alone')
const digest = (path) => {
    hash.update(path)
    hash.update(readFileSync(path))
}
for (const file of [
    'brief.md',
    'cases.json',
    'server.mjs',
    'workspace.mjs',
    'run.mjs',
    'package-lock.json',
    'fixture/players.json',
])
    digest(file)
if (replay) digest('replay.mjs')
const writers = []
if (source) {
    const original = join(inputs, 'plan.json')
    digest(original)
    for (const writer of JSON.parse(read(original)).jobs.filter((j) => j.id === 'create')) {
        if (!/^[a-f0-9]{8}$/.test(writer.alias)) throw Error('Unexpected writer ID')
        const dir = join(inputs, writer.alias, journeys)
        const docs = readdirSync(dir, { recursive: true }).filter((name) => name.endsWith('.md'))
        if (!docs.length) throw Error('Missing original journey')
        for (const doc of docs) digest(join(dir, doc))
        writers.push(writer)
    }
    if (writers.length !== 3) throw Error('Expected three writers')
}
for (const dir of [holdout ? 'holdout' : 'fixture/dist', replay ? verifySkill : skill])
    for (const item of readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()))
        digest(join(item.parentPath, item.name))
const fingerprint = hash.digest('hex')
const version = execFileSync(binary, ['--version'], { encoding: 'utf8' }).trim()
if (existsSync(planFile) && process.env.EVAL_RESUME !== '1') throw Error('Use a fresh cohort')
if (!existsSync(planFile)) {
    mkdirSync(root, { recursive: true })
    const order = randomInt(2)
    const jobs = cases.flatMap((item, i) =>
        [0, 1].map((offset) => ({
            id: item.id,
            variant: item.variant,
            withSkill: !!((order + i + offset) % 2),
            alias: randomUUID().slice(0, 8),
        })),
    )
    if (source) {
        const readers = holdoutPlan().filter((job) => job.parent && job.model === 'gpt-6.2-sol')
        for (const job of readers) {
            job.effort = 'low'
            job.parent = writers.find((w) => w.feature === job.feature).alias
        }
        save(planFile, { jobs: readers, source, writers, fingerprint, budget, version })
    } else if (holdout) {
        save(planFile, { jobs: holdoutPlan(), fingerprint, budget, version })
    } else if (replay) {
        const pairs = replayPlan().filter((job) => !retest || job.withSkill)
        save(planFile, { jobs: pairs, fingerprint, budget, version })
    } else save(planFile, { jobs, fingerprint, model, effort, budget, version })
}
const plan = JSON.parse(read(planFile))
if (plan.fingerprint !== fingerprint || plan.version !== version) throw Error('Benchmark inputs changed')
const windows = process.platform === 'win32'
for (const [i, job] of plan.jobs.entries()) {
    const log = join(root, job.alias)
    if (existsSync(join(log, 'result.json'))) continue
    mkdirSync(log)
    const { work, env } = prepare(!replay && job.withSkill)
    const app = holdout ? await serveHoldout(job.feature, job.faulty) : await serve(job.variant)
    const prompt = holdout
        ? prepareHoldout(job, inputs, work, app.url)
        : replay
          ? setupReplay(job, root, work, app.url)
          : (job.withSkill ? '$playwright-cli\n\n' : '') + read('brief.md').replace('{{URL}}', app.url)
    save(join(log, 'launch.json'), { work, prompt })
    const args = [
        'exec',
        '--json',
        '--ephemeral',
        '--ignore-user-config',
        '--ignore-rules',
        '--sandbox',
        'workspace-write',
        '-m',
        job.model ?? model,
        '-c',
        'model_reasoning_effort="' + (job.effort ?? effort) + '"',
        '-c',
        'sandbox_workspace_write.network_access=true',
    ]
    if (windows) args.push('-c', 'windows.sandbox="elevated"')
    const trace = join(log, 'trace.jsonl')
    const out = openSync(trace, 'w')
    const err = openSync(join(log, 'stderr.log'), 'w')
    const start = Date.now()
    const proc = spawn(binary, [...args, '-'], { cwd: work, env, stdio: ['pipe', out, err], windowsHide: true })
    closeSync(out)
    closeSync(err)
    proc.stdin.on('error', () => {})
    proc.stdin.end(prompt)
    let timeout = false
    const timer = setTimeout(() => {
        timeout = true
        if (windows) execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { windowsHide: true })
        else proc.kill()
    }, budget)
    const exit = await new Promise((done, fail) => proc.once('error', fail).once('close', done))
    clearTimeout(timer)
    const seconds = Math.round((Date.now() - start) / 1000)
    app.close()
    const lines = read(trace).split('\n').filter(Boolean)
    if (timeout && lines.length) {
        try {
            JSON.parse(lines.at(-1))
        } catch {
            lines.pop()
        }
    }
    const events = lines.map(JSON.parse)
    const usage = events.findLast((e) => e.type === 'turn.completed')?.usage
    const final = events.findLast((e) => e.item?.type === 'agent_message')?.item.text ?? ''
    const evidence = join(work, 'evidence')
    cpSync(evidence, join(log, 'evidence'), { recursive: true, filter: (path) => !path.endsWith('node_modules') })
    writeFileSync(join(log, 'final.md'), final)
    const visits = app.requests.filter((p) => p === '/').length
    if (replay && existsSync(join(work, journeys)))
        cpSync(join(work, journeys), join(log, journeys), { recursive: true })
    const report = existsSync(join(log, 'evidence', replay ? 'index.html' : 'report.md'))
    save(join(log, 'result.json'), { exit, timeout, usage, seconds, visits, report, requests: app.requests })
    console.log(
        'Trial',
        i + 1,
        'of',
        plan.jobs.length,
        timeout ? 'timeout' : exit === 0 ? 'complete' : 'CLI failure',
        visits ? 'visited' : 'no visit',
        report ? 'reported' : 'no report',
    )
    if (!timeout && (!usage || exit !== 0)) throw Error('Inspect failed launch before resuming')
}
