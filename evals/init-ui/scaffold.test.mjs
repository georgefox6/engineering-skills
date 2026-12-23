import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { matrixRequest, npmCache } from './protocol.mjs'

const scaffold = fileURLToPath(new URL('../../.agents/skills/init-ui/scripts/scaffold.mjs', import.meta.url))
const project = () => mkdtempSync(join(tmpdir(), 'scaffold-test-'))
const run = (cwd, ...args) => spawnSync(process.execPath, [scaffold, ...args], { cwd, encoding: 'utf8' })
const manifest = dir => JSON.parse(readFileSync(join(dir, 'package.json')))

for (const flags of [[], ['--minimal']]) {
    const preset = flags.length ? 'minimal' : 'standard'
    test(preset + ' uses stable defaults and honours an explicit product name', () => {
        const root = project()
        for (const [folder, args, title, pkg] of [
            ['UI-001-xyz', [], 'Home', 'web'],
            ['apps/web', ['--name', ' FPL Assistant '], 'FPL Assistant', 'fpl-assistant'],
        ]) {
            const result = run(root, folder, ...flags, ...args)
            assert.equal(result.status, 0, result.stderr)
            const dir = join(root, folder)
            assert.equal(manifest(dir).name, pkg)
            assert(readFileSync(join(dir, 'index.html'), 'utf8').includes(`<title>${title}</title>`))
            assert(readFileSync(join(dir, 'src/features/home/HomePage.tsx'), 'utf8').includes(`>${title}<`))
            assert(readFileSync(join(dir, 'src/app/App.test.tsx'), 'utf8').includes(`toHaveAccessibleName('${title}')`))
        }
    })
}

test('names are literal text and blank names fail before creating the target', () => {
    const root = project()
    assert.equal(run(root, 'blank', '--name', '   ').status, 1)
    assert(!existsSync(join(root, 'blank')))
    const result = run(root, '.', '--name', 'A & B <C> {D}')
    assert.equal(result.status, 0, result.stderr)
    assert.equal(manifest(root).name, 'a-b-c-d')
    for (const file of ['index.html', 'src/features/home/HomePage.tsx']) {
        const source = readFileSync(join(root, file), 'utf8')
        assert(!source.includes('<C>'))
        assert(!source.includes('{D}'))
        assert(source.includes('A &#38; B &#60;C&#62; &#123;D&#125;'))
    }
})

test('the standard preset includes the chosen stack without creating an API endpoint', () => {
    const dir = project()
    const result = run(dir, '.')
    assert.equal(result.status, 0, result.stderr)
    const pkg = manifest(dir)
    for (const name of ['react', '@mui/material', 'react-router', '@tanstack/react-query'])
        assert(pkg.dependencies[name])
    assert(existsSync(join(dir, 'src/api/apiClient.ts')))
    assert(!existsSync(join(dir, 'package-lock.json')))
    assert(readFileSync(join(dir, 'vite.config.ts'), 'utf8').includes("include: ['src/**/*.test.{ts,tsx}']"))
    assert.equal(pkg.devDependencies.vitest, pkg.devDependencies['@vitest/coverage-v8'])
})

const standardsPath = 'docs/engineering/frontend-standards.md'
const canonical = readFileSync(new URL('../../docs/frontend-standards.md', import.meta.url))
for (const args of [[], ['--minimal'], ['--api']]) {
    test('copies the current standards and preserves existing guidance ' + args.join(' '), () => {
        const dir = project()
        const original = '# Local instructions\n\nPreserve the existing theme.'
        writeFileSync(join(dir, 'AGENTS.md'), original)
        const result = run(dir, '.', ...args)
        assert.equal(result.status, 0, result.stderr)
        const instructions = readFileSync(join(dir, 'AGENTS.md'), 'utf8')
        assert(instructions.startsWith(original))
        assert(instructions.includes('](' + standardsPath + ')'))
        assert.deepEqual(readFileSync(join(dir, standardsPath)), canonical)
        assert.equal(run(dir, '.', ...args).status, 1)
        assert.equal(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), instructions)
    })
}

test('stops before writing any files on a conflicting standards copy', () => {
    const dir = project()
    mkdirSync(join(dir, 'docs/engineering'), { recursive: true })
    writeFileSync(join(dir, standardsPath), 'Custom standards')
    assert.equal(run(dir, '.').status, 1)
    assert.equal(readFileSync(join(dir, standardsPath), 'utf8'), 'Custom standards')
    assert(!existsSync(join(dir, 'package.json')))
    assert(!existsSync(join(dir, 'AGENTS.md')))
})

test('the API preset writes only to the target', () => {
    const dir = project()
    const data = '{"private":true,"workspaces":["apps/*"]}'
    writeFileSync(join(dir, 'package.json'), data)
    const result = run(dir, 'apps/web', '--api')
    assert.equal(result.status, 0, result.stderr)
    assert.equal(readFileSync(join(dir, 'package.json'), 'utf8'), data)
    assert(existsSync(join(dir, 'apps/web/src/api/apiClient.test.ts')))
    assert(existsSync(join(dir, 'apps/web/src/api/cachePolicies.ts')))
    assert(existsSync(join(dir, 'apps/web/AGENTS.md')))
    const guide = readFileSync(join(dir, 'apps/web/AGENTS.md'), 'utf8')
    for (const command of ['run dev','test','run build','run check'])
        assert(guide.includes('npm ' + command + ' --workspace=apps/web'))
    assert.deepEqual(readFileSync(join(dir, 'apps/web', standardsPath)), canonical)
    assert(!existsSync(join(dir, 'AGENTS.md')))
    assert(!existsSync(join(dir, 'src')))
})

test('unmatched and excluded workspace paths keep standalone instructions', () => {
    const dir = project()
    writeFileSync(join(dir, 'package.json'), JSON.stringify({workspaces: {packages:['apps/*','!apps/solo']}}))
    for (const target of ['standalone','apps/solo','apps/client']) {
        const result = run(dir, target)
        assert.equal(result.status, 0, result.stderr)
        const guide = readFileSync(join(dir,target,'AGENTS.md'), 'utf8')
        assert.equal(guide.includes('--workspace='), target === 'apps/client')
        assert(!guide.includes('__WORKSPACE__'))
    }
})

test('skill-only tasks specify the target and isolate npm caches at the install root', () => {
    const cases = JSON.parse(readFileSync(new URL('cases.json', import.meta.url)))
    for (const item of cases) {
        const prompt = matrixRequest(item, 'Verify the task')
        assert(!prompt.includes('.guidance'))
        if (item.fixture === 'existing') {
            assert(!prompt.includes('Install dependencies'))
            continue
        }
        assert(prompt.includes(item.app === '.' ? 'repository root (.)' : item.app))
        assert(prompt.includes('bundled with the skill'))
        assert(prompt.includes('Follow the engineering standards bundled with the skill'))
        const install = item.fixture === 'dotnet' ? 'apps/web' : '.'
        assert.equal(npmCache('repo',item,true),join('repo',install,'node_modules','.npm-cache'))
    }
})

test('the minimal preset keeps tests and skips optional runtime dependencies', () => {
    const dir = project()
    writeFileSync(join(dir, '.gitignore'), 'local')
    const result = run(dir, '.', '--minimal')
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(Object.keys(manifest(dir).dependencies), ['react', 'react-dom'])
    assert(manifest(dir).scripts['test:coverage'])
    assert.equal(readFileSync(join(dir, '.gitignore'), 'utf8'), 'local')
})

test('declines collisions, invalid flags and paths outside the project', () => {
    const dir = project()
    writeFileSync(join(dir, 'index.html'), 'existing')
    for (const args of [['.'], ['app','--typo'], ['.agents/test'], ['../' + dir.split(/[\\/]/).at(-1) + '-other']])
        assert.equal(run(dir, ...args).status, 1)
    assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), 'existing')
    assert(!existsSync(join(dir, 'package.json')))
})
