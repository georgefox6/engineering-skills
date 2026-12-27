import { spawnSync } from 'node:child_process'
import { readdirSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { root } from '../lab.mjs'
import { serve, cases } from './hire.mjs'
import { runProbe } from './probe.mjs'

process.chdir(root)
const [batch, pass = '1'] = process.argv.slice(2)
if (!/^[a-z0-9-]+$/.test(batch || '') || !['1', '2'].includes(pass)) throw Error('Supply cohort and pass (1 or 2)')
const dir = 'runs/' + batch
const read = (file) => readFileSync(file, 'utf8')
const save = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2))
const ids = readdirSync(dir)
    .filter((id) => /^[0-9a-f]{8}$/.test(id) && existsSync(dir + '/' + id + '/result.json'))
    .sort()
if (pass === '2') ids.reverse()
for (const [i, id] of ids.entries()) {
    const work = dir + '/' + id
    if (!existsSync(work + '/spec.ts')) continue
    const source = read(work + '/spec.ts')
    const folder = work + '/pass' + pass
    if (cases.every((c) => existsSync(folder + '/' + c + '.json'))) continue
    mkdirSync(folder, { recursive: true })
    const check = spawnSync(
        process.execPath,
        [
            'node_modules/typescript/bin/tsc',
            '--noEmit',
            '--strict',
            '--moduleResolution',
            'bundler',
            '--module',
            'esnext',
            '--target',
            'es2022',
            '--skipLibCheck',
            work + '/spec.ts',
        ],
        { encoding: 'utf8' },
    )
    writeFileSync(work + '/typescript.log', check.stdout + check.stderr)
    const sequence = pass === '2' ? [...cases].reverse() : cases
    for (const variant of sequence) {
        const prefix = folder + '/' + variant
        if (existsSync(prefix + '.json')) continue
        const app = await serve(variant)
        let result
        try {
            result = await runProbe({ source, prefix, url: app.url, seconds: 10 })
        } catch (error) {
            result = { code: null, error: error.message }
        } finally {
            app.close()
        }
        save(prefix + '.json', { ...result, variant, typecheck: check.status === 0 })
    }
    console.log('Scored', i + 1, 'of', ids.length, 'pass', pass)
}
