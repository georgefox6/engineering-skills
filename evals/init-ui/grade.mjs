import { spawnSync, execFileSync } from 'node:child_process'
import { closeSync, cpSync, existsSync, mkdtempSync, openSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { gradeSetup } from './checks.mjs'
import { npmCache } from './protocol.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const cohort = process.env.EVAL_COHORT || ''
if (!cohort || !/^[a-z0-9-]+$/.test(cohort)) throw Error('Invalid cohort name')
const read = file => readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))
const cases = json(join(here, 'cases.json'))
const windows = process.platform === 'win32'
const skip = new Set(['node_modules', '.git', 'dist', '.vite', 'coverage'])
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (skip.has(entry.name)) return []
    if (entry.isSymbolicLink()) throw Error('Unexpected source symlink')
    return entry.isDirectory() ? files(join(dir, entry.name)).map(f => entry.name + '/' + f) : [entry.name]
})

function prepare(item, meta, log) {
    const copy = mkdtempSync(join(tmpdir(), 'verify-' + item.id + '-'))
    const git = (...args) => execFileSync('git', args, { cwd: copy, encoding: 'utf8', maxBuffer: 10000000, stdio: ['ignore', 'pipe', 'pipe'] })
    git('init', '-q')
    if (item.fixture !== 'empty') cpSync(join(here, 'fixtures', item.fixture), copy, { recursive: true })
    git('add', '-A')
    if (git('write-tree').trim() !== meta.startTree) throw Error('Starter changed since this trial')
    // Use a separate, fresh checkout so probes never change the original output.
    const root = mkdtempSync(join(tmpdir(), 'grade-' + item.id + '-'))
    const installed = meta.skill && join(meta.work, '.agents/skills/init-ui')
    if (installed && !meta.skillIntact) throw Error('Installed skill changed during the trial')
    const input = !meta.bundled && meta.standardsHash && join(meta.work, '.guidance/frontend-standards.md')
    if (meta.standardsHash && !meta.guidanceIntact) throw Error('Supplied standards changed during the trial')
    cpSync(meta.work, root, { recursive: true, filter: path =>
        path !== installed && path !== input && !skip.has(basename(path)) })
    const tracked = (...args) => git('--work-tree=' + root, ...args)
    tracked('add', '--force', '-A', '--', '.')
    const diff = (...args) => tracked('diff', '--cached', ...args, meta.startTree)
    // Stream large diffs to disk. Some submissions leave local npm caches in the project.
    const patch = openSync(join(log, 'changes.patch'), 'w')
    try {
        execFileSync('git', ['--work-tree=' + root, 'diff', '--cached', '--binary', meta.startTree,
            '--', '.', ':(exclude)**/.npm-cache/**', ':(exclude)**/.npm-cache.local/**'],
            { cwd: copy, stdio: ['ignore', patch, 'pipe'] })
    } finally {
        closeSync(patch)
    }
    return { root, changed: diff('--name-only').trim().split('\n').filter(Boolean) }
}

async function grade(browser, folder) {
    const log = join(here, 'runs', cohort, folder)
    const meta = json(join(log, 'run.json'))
    if (!meta.group || meta.cohort !== cohort) throw Error('Expected a scaffold trial for this cohort')
    const item = cases.find(c => c.id === meta.id)
    if (!meta.completed && !meta.timeout) throw Error('Trial did not finish')
    const { root, changed } = prepare(item, meta, log)
    const app = join(root, item.app)
    const install = item.fixture === 'workspace' ? root : app
    const checks = {}
    // Record the state of unfinished apps without crediting late submissions.
    if (meta.timeout) checks.withinBudget = false
    const report = { id: item.id, folder, root, changed, checks, accessibility: {}, commands: {} }
    const command = (name, cwd, exe, args) => {
        // Clean installs can spend minutes extracting packages on a busy Windows host.
        const result = spawnSync(exe, args, { cwd, timeout: ['install', 'quality'].includes(name) ? 300000 : 90000, encoding: 'utf8',
            shell: windows && exe === 'npm', windowsHide: true,
            env: { ...process.env, CI: 'true', npm_config_cache: npmCache(meta.work, item, meta.bundled) } })
        const output = [result.stdout, result.stderr, result.error?.message].filter(Boolean).join('\n')
        writeFileSync(join(log, name + '.log'), output)
        report.commands[name] = result.status
        return result.status === 0
    }
    const npm = (name, cwd, ...args) => command(name, cwd, 'npm', args)
    try {
        await gradeSetup({ browser, item, meta, root, app, install, log, report, command, npm, files })
    } catch (error) {
        report.error = error.message
    }
    report.pass = !report.error && Object.values(checks).every(Boolean)
    writeFileSync(join(log, 'grade.json'), JSON.stringify(report, null, 4))
    console.log(folder, report.pass ? 'PASS' : 'FAIL', Object.keys(checks).filter(k => !checks[k]), report.error?.slice(0,250) ?? '')
    if (!report.pass) process.exitCode = 1
}

const folders = process.argv.slice(2).filter(arg => arg !== '--setup')
if (!folders.length) throw Error('Supply run folder names from runs/ to grade')
const browser = await chromium.launch()
try {
    for (const name of folders) {
        if (!/^UI-00[1-5]-\w+$/.test(name)) throw Error('Expected a run folder name')
        await grade(browser, name)
    }
} finally {
    await browser.close()
}
