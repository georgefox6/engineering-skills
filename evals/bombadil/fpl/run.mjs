import { openSync, closeSync, mkdirSync, readFileSync, writeFileSync, statSync, existsSync } from 'node:fs'
import { launch, root } from '../lab.mjs'
import { fixture, scenarios } from './fixture.mjs'

process.chdir(root)
const [mode = 'rules', batch = 'local-' + Date.now(), selected = 'V05', count = '1', seconds = '12'] =
    process.argv.slice(2)
const ids = selected === 'all' ? scenarios : selected.split(',')
const bounded = (s, max) => /^\d+$/.test(s) && Number(s) > 0 && Number(s) <= max
if (
    !['default', 'rules', 'guided', 'burst'].includes(mode) ||
    !/^[a-z0-9-]+$/.test(batch) ||
    !ids.every((id) => scenarios.includes(id)) ||
    !bounded(count, 10) ||
    !bounded(seconds, 120)
)
    throw Error('Expected mode, new batch name, comma-separated cases or all, repeats (1-10), seconds (1-120)')
const dir = 'runs/' + batch
mkdirSync('runs', { recursive: true })
mkdirSync(dir)
const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')

for (let i = 1; i <= Number(count); i++)
    for (const id of ids) {
        const prefix = dir + '/' + id + '-' + i
        const app = await fixture(id)
        const width = id === 'V02' ? 375 : 1366
        const spec = mode === 'default' ? [] : ['fpl/' + mode + '.ts']
        const options = ['--chrome-variant', 'headless-shell', '--width', String(width), '--height', '900']
        const args = [
            'browser',
            'test',
            ...options,
            '--time-limit',
            seconds + 's',
            '--exit-on-violation',
            '--output-path',
            prefix + '.bin',
            app.url,
            ...spec,
        ]
        const log = openSync(prefix + '.log', 'wx')
        const start = Date.now()
        let code
        try {
            code = await launch(args, {
                profile: true,
                timeout: Number(seconds) + 40,
                stdio: ['ignore', log, log],
            }).done
        } finally {
            closeSync(log)
            app.close()
        }
        const lines = readFileSync(prefix + '.log', 'utf8').split(/\r?\n/)
        const result = {
            mode,
            id,
            i,
            seconds: Number(seconds),
            args,
            code,
            elapsedMs: Date.now() - start,
            catalogueRequests: app.requests.filter((p) => p === '/api/players').length,
            actions: lines.filter((s) => /^\d+:\d+\.\d+ /.test(s)).length,
            bytes: existsSync(prefix + '.bin') ? statSync(prefix + '.bin').size : 0,
            messages: lines
                .filter((s) => /violation|violated|^Error:|time limit/i.test(s))
                .map((s) => s.slice(0, 220)),
        }
        save(prefix + '.json', result)
        console.log(prefix, code, result.actions, result.elapsedMs, result.messages.join(' ').slice(0, 150))
        if (!result.bytes || !result.catalogueRequests || ![0, 2].includes(code)) {
            console.error(lines.slice(-12).join('\n'))
            throw Error('Infrastructure failure. Inspect ' + prefix + '.log')
        }
    }
