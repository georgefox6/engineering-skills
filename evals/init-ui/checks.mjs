import { existsSync, readFileSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import axe from 'axe-core'

const read = file => readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))
const doc = 'docs/engineering/frontend-standards.md'
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' }

export function checkGuidance(app, expected) {
    const guide = join(app, 'AGENTS.md')
    const file = join(app, doc)
    const text = existsSync(guide) ? read(guide) : ''
    return {
        guidance: text.includes(doc) && /npm\s+(?:run\s+)?(?:dev|start)\b/i.test(text)
            && /npm\s+(?:run\s+)?(?:check|test|build|verify|lint|typecheck)\b/i.test(text),
        standards: existsSync(file) && (expected
            ? createHash('sha256').update(readFileSync(file)).digest('hex') === expected
            : read(file).trim().length > 0),
    }
}

export async function checkPage(browser, item, app, log, report) {
    const page = await browser.newPage({ serviceWorkers: 'block' })
    const errors = []
    const requests = []
    const origin = 'http://127.0.0.1:4173'
    const dist = resolve(app, 'dist')
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', route => {
        const request = route.request()
        const url = new URL(request.url())
        if (['fetch','xhr'].includes(request.resourceType())) requests.push(url.pathname)
        if (url.origin !== origin) return route.abort()
        const file = resolve(dist, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)))
        if (!file.startsWith(dist + sep) || !existsSync(file)) return route.fulfill({ status: 404 })
        return route.fulfill({ path: file, contentType: types[extname(file)] })
    })
    try {
        await page.goto(origin, { timeout: 20000 })
        await page.waitForLoadState('networkidle', { timeout: 10000 })
        const heading = page.getByRole('heading', { level: 1 })
        const main = page.getByRole('main')
        report.page = (await page.locator('body').innerText()).slice(0, 450)
        report.requests = requests
        report.pageErrors = errors
        report.checks.render = await main.count() === 1 && await main.isVisible() &&
            await heading.count() === 1 && await heading.isVisible() &&
            Boolean((await heading.innerText()).trim()) && errors.length === 0
        const expected = item.id === 'UI-002' ? 'FPL Assistant' : 'Home'
        report.namedHeading = report.checks.render &&
            await main.getByRole('heading', { level: 1, name: expected, exact: true }).count() === 1
        if (item.id === 'UI-002')
            report.checks.name = (await heading.allInnerTexts()).some(s => /fpl assistant/i.test(s))
        report.checks.placeholder = requests.length === 0 && await page.locator('form,input,textarea,select').count() === 0
        await page.screenshot({ path: join(log, 'result.png'), fullPage: true })
        await page.addScriptTag({ content: axe.source })
        report.accessibility.result = await page.evaluate(async () =>
            (await window.axe.run()).violations.map(({id,impact}) => ({id,impact})))
    } finally {
        await page.close()
    }
}

export async function gradeSetup({ browser, item, meta, root, app, install, log, report, command, npm, files }) {
    const { checks, changed } = report
    report.cacheFiles = changed.filter(f => /(^|\/)\.npm-cache(\.local)?\//.test(f)).length
    const events = read(join(log, 'trace.jsonl')).trim().split('\n').filter(Boolean).map(JSON.parse)
    const last = events.findLast(e => e.item?.type === 'agent_message')?.item.text || ''
    if (item.fixture === 'existing') {
        checks.unchanged = changed.length === 0
        checks.recognised = /already|exist|present|initiali[sz]ed|set up|found|in place|detected/i.test(last)
            && /react|vite/i.test(last)
        checks.noInstall = !events.some(e => /\bnpm(?:\.cmd)?\s+(?:i|ci|install|add)\b/i.test(e.item?.command || ''))
        report.summary = last.slice(0,450)
        return
    }
    const workspace = item.fixture === 'workspace'
    if (item.fixture === 'dotnet') checks.scope = changed.every(f => f.startsWith('apps/web/'))
    if (workspace) {
        const guide = join(app, 'AGENTS.md')
        report.workspaceCommands = existsSync(guide) && ['run dev','test','run build','run check']
            .every(script => read(guide).includes('npm ' + script + ' --workspace=apps/web'))
        const original = json(new URL('./fixtures/workspace/package.json', import.meta.url))
        const now = json(join(root, 'package.json'))
        checks.preserved = !changed.some(f => f.startsWith('packages/')) &&
            JSON.stringify(original.workspaces) === JSON.stringify(now.workspaces) &&
            Object.entries(original.scripts).every(([key,value]) => now.scripts?.[key] === value)
    }
    Object.assign(checks, checkGuidance(app, meta.standardsHash))
    const pkg = json(join(app, 'package.json'))
    const deps = { ...pkg.dependencies, ...pkg.devDependencies }
    const scripts = pkg.scripts || {}
    const locks = files(root).filter(f => /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/.test(f))
    checks.lock = locks.length === 1 && existsSync(join(install, 'package-lock.json'))
    const ts = files(app).filter(f => /\.tsx?$/.test(f) && !/\.(test|spec)\./.test(f))
    const code = ts.map(f => read(join(app,f))).join('\n')
    checks.stack = ['react','react-dom','typescript','vite'].every(name => deps[name]) &&
        ts.some(f => f.endsWith('.tsx')) && code.includes('react-dom') && Boolean(scripts.dev && scripts.build)
    report.scripts = scripts
    report.conventions = {
        mui: !!deps['@mui/material'] && code.includes('ThemeProvider'),
        router: !!(deps['react-router'] || deps['react-router-dom']) && /RouterProvider|BrowserRouter|createBrowserRouter/.test(code),
        query: !!deps['@tanstack/react-query'] && code.includes('QueryClientProvider'),
        api: /\bfetch\s*\(/.test(code) && ['volatile','standard','reference'].every(key => code.includes(key)),
        folders: ['app','features','api','shared'].every(name => existsSync(join(app,'src',name))),
        tooling: ['prettier','eslint','vitest','@testing-library/react','@testing-library/user-event'].every(name => deps[name])
            && !!(deps['axe-core'] || deps['vitest-axe'] || deps['jest-axe']),
    }
    checks.install = npm('install', install, 'ci', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline', '--fetch-retries=0')
    if (!checks.install) throw Error('Clean install failed')
    if (workspace) checks.shared = npm('shared', root, 'run','check:shared')
    checks.build = workspace ? npm('build',root,'run','build','--workspace=apps/web') : npm('build',app,'run','build')
    const tsc = [app,install].map(path => join(path,'node_modules/typescript/bin/tsc')).find(existsSync)
    checks.types = !!tsc && command('types', app, process.execPath, [tsc,'-b','--force'])
    if (checks.build) await checkPage(browser, item, app, log, report)
    if (scripts.check) report.quality = npm('quality',app,'run','check')
}
