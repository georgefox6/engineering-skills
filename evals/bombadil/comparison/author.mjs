import { randomUUID, randomInt } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import {
    closeSync,
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    openSync,
    readFileSync,
    renameSync,
    writeFileSync,
    unlinkSync,
} from 'node:fs'
import { root, launch } from '../lab.mjs'
import { runProbe } from './probe.mjs'
import { serve } from './hire.mjs'

process.chdir(root)
const cli = process.env.EVAL_CODEX
const cohort = process.argv[2]
if (!cli || !/^[a-z0-9-]+$/.test(cohort || '')) throw Error('Set EVAL_CODEX and supply a batch')
const dir = 'runs/' + cohort
const save = (p, data) => writeFileSync(p, JSON.stringify(data, null, 2))
const read = (p) => readFileSync(p, 'utf8')
const guides = ['writing-specifications', 'fuzzing', 'investigating-failures']
// Keep user installations out of both conditions. Only the guided projects
// get the official, version-matched copies staged under runs/vendor.
const skillNames = ['writing-bombadil-specifications', 'fuzzing-with-bombadil', 'investigating-bombadil-failures']
const userSkills = [
    join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'skills'),
    join(homedir(), '.agents', 'skills'),
]
const disabled = userSkills.flatMap((base) =>
    skillNames.map((name) => `{path=${JSON.stringify(join(base, name, 'SKILL.md'))},enabled=false}`),
)
for (const name of skillNames) {
    if (!existsSync(join('runs/vendor/.agents/skills', name, 'SKILL.md'))) {
        throw Error('Stage the official skills first. See comparison/README.md.')
    }
}
const version = execFileSync(cli, ['--version'], { encoding: 'utf8' }).trim()
if (!existsSync(dir)) {
    mkdirSync(dir)
    const jobs = []
    const first = randomInt(2)
    for (let r = 0; r < 3; r++)
        for (const n of r === 1 ? [1, 0] : [0, 1])
            for (const k of [0, 1]) {
                jobs.push({
                    alias: randomUUID().slice(0, 8),
                    round: r + 1,
                    model: ['gpt-6-luna', 'gpt-6.2-sol'][n],
                    skills: !!((first + r + n + k) % 2),
                })
            }
    for (const name of guides) {
        const fd = openSync(dir + '/' + name + '.md', 'wx')
        const code = await launch(['skill', 'show', name], { stdio: ['ignore', fd, 'inherit'] }).done
        closeSync(fd)
        if (code !== 0) throw Error('Missing official guidance')
    }
    save(dir + '/plan.json', { version, jobs })
}
const plan = JSON.parse(read(dir + '/plan.json'))
if (plan.version !== version) throw Error('CLI changed')
for (const [i, job] of plan.jobs.entries()) {
    const log = dir + '/' + job.alias
    if (existsSync(log + '/result.json')) continue
    mkdirSync(log)
    const work = mkdtempSync(join(tmpdir(), 'outpost-eval-'))
    const at = (name) => join(work, name)
    execFileSync('git', ['init', '-q'], { cwd: work })
    save(at('package.json'), { type: 'module', private: true })
    for (const file of ['page.html', 'page.png']) cpSync('runs/outpost/' + file, at(file))
    cpSync('comparison/client.mjs', at('lab.mjs'))
    const pkg = 'node_modules/@antithesishq/bombadil'
    for (const file of ['/dist', '/package.json']) cpSync(pkg + file, at(pkg + file), { recursive: true })
    cpSync('node_modules/typescript', at('node_modules/typescript'), { recursive: true })
    let prompt = read('comparison/brief.md')
    if (job.skills) {
        for (const name of skillNames) {
            const folder = join('.agents', 'skills', name)
            cpSync(join('runs/vendor', folder), at(folder), { recursive: true })
        }
        mkdirSync(at('.guides'))
        for (const name of guides) cpSync(dir + '/' + name + '.md', at('.guides/' + name + '.md'))
        mkdirSync(at('node_modules/.bin'))
        writeFileSync(at('node_modules/.bin/bombadil.cmd'), '@echo off\r\nnode lab.mjs %*\r\n')
        prompt =
            '$writing-bombadil-specifications $fuzzing-with-bombadil $investigating-bombadil-failures\nUse the three official skills. Load the bundled guidance via node lab.mjs skill show writing-specifications, node lab.mjs skill show fuzzing and node lab.mjs skill show investigating-failures. These do not use the browser budget.\n\n' +
            prompt
    }
    save(log + '/launch.json', { work, prompt })
    const app = await serve('dispatch')
    const args = [
        'exec',
        '--json',
        '--ephemeral',
        '--ignore-user-config',
        '--ignore-rules',
        '--sandbox',
        'workspace-write',
        '-m',
        job.model,
        '-c',
        'model_reasoning_effort="low"',
        '-c',
        'windows.sandbox="elevated"',
        '-c',
        `skills.config=[${disabled.join(',')}]`,
        '-',
    ]
    const out = openSync(log + '/events.jsonl', 'wx'),
        err = openSync(log + '/stderr.log', 'wx')
    const start = Date.now()
    const proc = spawn(cli, args, { cwd: work, windowsHide: true, stdio: ['pipe', out, err] })
    closeSync(out)
    closeSync(err)
    proc.stdin.on('error', () => {})
    proc.stdin.end(prompt)
    let last,
        active = false,
        timeout = false
    const attempts = []
    const service = setInterval(async () => {
        if (active || !existsSync(at('request.json'))) return
        active = true
        try {
            const packet = JSON.parse(read(at('request.json')))
            unlinkSync(at('request.json'))
            const { method, id, source } = packet
            if (!/^\d{13}$/.test(id) || !['test', 'replay', 'shrink'].includes(method)) return
            const prefix = log + '/browser-' + (attempts.length + 1)
            let answer = 'Browser budget used up'
            if (attempts.length < 4) {
                try {
                    const trial = await runProbe({ source, method, url: app.url, prefix, last })
                    attempts.push({ ...trial, elapsed: Date.now() - start })
                    if (method === 'test' && trial.bytes) last = prefix
                    answer = 'Bombadil exit ' + trial.code + '\n' + read(prefix + '.log').replaceAll(log, 'traces')
                } catch (e) {
                    answer = e.message
                    attempts.push({ method, error: answer })
                }
            }
            writeFileSync(at(id + '.part'), answer)
            renameSync(at(id + '.part'), at(id + '.log'))
        } finally {
            active = false
        }
    }, 200)
    const timer = setTimeout(() => {
        timeout = true
        try {
            execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { windowsHide: true })
        } catch {}
    }, 480000)
    const code = await new Promise((ok, fail) => proc.once('error', fail).once('close', ok))
    clearTimeout(timer)
    clearInterval(service)
    while (active) await new Promise((done) => setTimeout(done, 100))
    app.close()
    const events = read(log + '/events.jsonl')
        .trim()
        .split('\n')
        .flatMap((s) => {
            try {
                return [JSON.parse(s)]
            } catch {
                return []
            }
        })
    const usage = events.findLast((e) => e.type === 'turn.completed')?.usage
    for (const name of ['spec.ts', 'report.md'])
        if (existsSync(at(name))) writeFileSync(log + '/' + name, read(at(name)))
    const used = guides.filter((g) =>
        events.some((e) => e.item?.command?.includes('skill show ' + g) && e.item.exit_code === 0),
    )
    const summary = { code, timeout, usage, seconds: Math.round((Date.now() - start) / 1000), attempts, used }
    save(log + '/result.json', summary)
    console.log(
        'Session',
        i + 1,
        code,
        summary.seconds + 's',
        attempts.map((t) => t.code),
        existsSync(log + '/spec.ts'),
        existsSync(log + '/report.md'),
    )
    if (!timeout && (!usage || code !== 0)) throw Error('Check CLI status before resuming')
}
