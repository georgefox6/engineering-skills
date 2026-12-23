import { appendFileSync, readFileSync, existsSync, lstatSync, mkdirSync, readdirSync, cpSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, matchesGlob, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { name: { type: 'string' }, minimal: { type: 'boolean' }, api: { type: 'boolean' } },
})
const [target = '.'] = positionals
const minimal = values.minimal
const api = !minimal
if (positionals.length > 1 || target.startsWith('-') || (values.api && minimal))
    throw Error('Usage: node scaffold.mjs <directory> [--name "Product name"] [--minimal | --api]')

const name = values.name?.trim().replace(/\s+/g, ' ')
if (name === '') throw Error('Supply a non-empty product name or omit --name')
const packageName = name?.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 214).replace(/^-|-$/g, '') || 'web'
// Both HTML and JSX must treat the product name as literal text.
const displayName = name ?? 'Home'
const title = displayName.replace(/[&<>{}]/g, char => '&#' + char.charCodeAt(0) + ';')

const root = process.cwd()
const dir = resolve(root, target)
const path = relative(root, dir)
let parent = root
for (const part of path.split(sep)) {
    if (isAbsolute(path) || ['..', '.git', '.agents', 'node_modules'].includes(part.toLowerCase()))
        throw Error('Pick an application folder in this workspace')
    parent = join(parent, part)
    if (lstatSync(parent, { throwIfNoEntry: false })?.isSymbolicLink())
        throw Error('Refusing to write through a symlink or junction')
}
if (existsSync(dir)) {
    const other = readdirSync(dir).filter(f => !['.agents', '.git', '.gitignore', 'README.md', 'AGENTS.md', 'LICENSE', 'node_modules', 'docs'].includes(f))
    if (other.length) throw Error('Inspect existing files before integrating manually: ' + other.join(', '))
}

const assets = fileURLToPath(new URL('../assets/', import.meta.url))
const standards = join(dir, 'docs/engineering/frontend-standards.md')
const instructions = join(dir, 'AGENTS.md')
for (const folder of [join(dir, 'docs'), join(dir, 'docs/engineering')]) {
    const info = lstatSync(folder, { throwIfNoEntry: false })
    if (info && !info.isDirectory()) throw Error('Expected a local directory at ' + folder)
}
const previous = lstatSync(instructions, { throwIfNoEntry: false })
if (previous && (!previous.isFile() || previous.nlink !== 1))
    throw Error('Expected an ordinary AGENTS.md file')
const document = readFileSync(join(assets, 'standards/frontend-standards.md'))
const existing = lstatSync(standards, { throwIfNoEntry: false })
if (existing && (!existing.isFile() || !readFileSync(standards).equals(document)))
    throw Error('Preserve existing frontend standards. Resolve the conflict before scaffolding.')
const workspacePath = path.split(sep).join('/')
const manifest = join(root, 'package.json')
const isWorkspace = () => {
    if (!workspacePath || !existsSync(manifest)) return false
    const { workspaces } = JSON.parse(readFileSync(manifest, 'utf8').replace(/^\uFEFF/, ''))
    const patterns = Array.isArray(workspaces) ? workspaces : workspaces?.packages ?? []
    let included = false
    for (const pattern of patterns) {
        const glob = pattern.replace(/^!/, '').replace(/^\.\//, '').replace(/\/$/, '')
        if (matchesGlob(workspacePath, glob)) included = !pattern.startsWith('!')
    }
    return included
}
const workspace = isWorkspace()
const selector = /^[\w./-]+$/.test(workspacePath) ? workspacePath : JSON.stringify(workspacePath)
const guidance = readFileSync(join(assets, 'instructions.md'), 'utf8').trim()
    .replace('__INSTALL_GUIDANCE__', workspace
        ? 'Run commands from the workspace root. Install with `npm install` there and keep the single root `package-lock.json`.'
        : 'Run commands from this directory. Install with `npm install` and keep `package-lock.json` here.')
    .replaceAll('__WORKSPACE__', () => workspace ? ' --workspace=' + selector : '')
const current = previous ? readFileSync(instructions, 'utf8') : ''
const write = (name, text) => writeFileSync(join(dir, name), text + '\n', { flag: 'wx' })
const json = (name, value) => write(name, JSON.stringify(value, null, 4))
mkdirSync(dir, { recursive: true })
const copy = name => cpSync(join(assets, name), dir, { recursive: true, force: false, errorOnExist: true })
copy('common')
copy(minimal ? 'minimal' : 'standard')
if (api) copy('api')
for (const file of ['index.html', 'src/features/home/HomePage.tsx']) {
    const output = join(dir, file)
    const template = readFileSync(output, 'utf8')
    writeFileSync(output, template.replace('__APP_NAME__', () => title))
}
const testFile = join(dir, 'src/app/App.test.tsx')
const literal = displayName.includes("'") && !displayName.includes('"')
    ? JSON.stringify(displayName)
    : "'" + displayName.replaceAll('\\', '\\\\').replaceAll("'", "\\'") + "'"
writeFileSync(testFile, readFileSync(testFile, 'utf8').replace("'__APP_NAME__'", () => literal))
if (!existsSync(join(dir, '.gitignore'))) write('.gitignore', 'node_modules/\ndist/\ncoverage/\n*.local')
json('package.json', {
    name: packageName,
    version: '0.0.0',
    private: true,
    type: 'module',
    scripts: {
        dev: 'vite',
        build: 'tsc --noEmit && vite build',
        preview: 'vite preview',
        lint: 'eslint src --max-warnings 0',
        format: 'prettier --write src *.ts *.mjs',
        'format:check': 'prettier --check src *.ts *.mjs',
        test: 'vitest run',
        'test:coverage': 'vitest run --coverage',
        check: 'npm run format:check && npm run lint && npm run test:coverage && npm run build',
    },
    dependencies: {
        react: '19.3.1',
        'react-dom': '19.3.1',
        ...(!minimal && {
            '@emotion/react': '11.14.0',
            '@emotion/styled': '11.14.1',
            '@mui/material': '7.3.8',
            '@tanstack/react-query': '5.108.9',
            'react-router': '7.14.1',
        }),
    },
    devDependencies: {
        '@eslint/js': '10.0.1',
        '@testing-library/dom': '10.4.1',
        '@testing-library/jest-dom': '6.9.1',
        '@testing-library/react': '16.3.3',
        '@testing-library/user-event': '14.6.1',
        '@types/node': '22.18.0',
        '@types/react': '19.3.4',
        '@types/react-dom': '19.3.0',
        '@vitejs/plugin-react': '6.0.1',
        '@vitest/coverage-v8': '5.1.2',
        'axe-core': '4.10.3',
        eslint: '10.17.0',
        'eslint-plugin-jsx-a11y-x': '0.2.1',
        'eslint-plugin-react-hooks': '7.1.1',
        jsdom: '26.1.0',
        prettier: '3.6.2',
        typescript: '5.9.3',
        'typescript-eslint': '8.77.0',
        vite: '8.4.5',
        vitest: '5.1.2',
        ...(!minimal && { '@tanstack/eslint-plugin-query': '5.108.9' }),
        ...(api && { msw: '2.12.10' }),
    },
})
json('.prettierrc', { tabWidth: 4, useTabs: false, semi: false, singleQuote: true, printWidth: 100 })
json('tsconfig.json', {
    compilerOptions: {
        target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', jsx: 'react-jsx',
        strict: true, noEmit: true, skipLibCheck: true, noUnusedLocals: true, noUnusedParameters: true,
        types: ['vite/client', 'node'],
        paths: Object.fromEntries(['api','features','shared'].map(key => ['@' + key + '/*', ['./src/' + key + '/*']])),
    },
    include: ['src', 'vite.config.ts'],
})
mkdirSync(dirname(standards), { recursive: true })
if (!existing) writeFileSync(standards, document, { flag: 'wx' })
if (!previous) write('AGENTS.md', guidance)
else if (!current.includes(guidance)) appendFileSync(instructions, '\n\n' + guidance + '\n')
console.log('Created ' + dir + '. Review the package name and install with npm at the lockfile root.')
