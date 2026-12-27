import { existsSync, readFileSync } from 'node:fs'
import { launch, root } from '../lab.mjs'
import { fixture } from './fixture.mjs'

process.chdir(root)
const [operation, input] = process.argv.slice(2)
const match = /^runs\/[a-z0-9-]+\/([VR]0[1-8])-\d+(?:-short-\d+)?\.bin$/.exec(input || '')
if (!match || !existsSync(input) || !['replay', 'shrink'].includes(operation))
    throw Error('Supply replay or shrink and the relative runs/batch/V01-1.bin path')
const original = input.replace(/(-short-\d+)?\.bin$/, '.json')
const { id, mode, args } = JSON.parse(readFileSync(original, 'utf8'))
const url = args.find((s) => /^http:\/\/127\.0\.0\.1:\d+\/$/.test(s))
if (!url || id !== match[1] || !['default', 'rules', 'guided', 'burst'].includes(mode))
    throw Error('Incompatible run metadata')
const app = await fixture(id, Number(new URL(url).port))
try {
    if (url !== app.url) throw Error('Could not restore the original loopback URL')
    const shrink = operation === 'shrink'
    const output = input.slice(0, -4) + '-' + (shrink ? 'short' : 'replay') + '-' + Date.now() + '.bin'
    const options = shrink
        ? ['shrink', '--trace', input, '--time-limit', '35s', '--parallelism', '1']
        : ['test', '--reproduce', input]
    const command = [
        'browser',
        ...options,
        '--chrome-variant',
        'headless-shell',
        '--width',
        id === 'V02' ? '375' : '1366',
        '--height',
        '900',
        '--output-path',
        output,
        url,
    ]
    if (mode !== 'default') command.push('fpl/' + mode + '.ts')
    console.log('New trace:', output)
    process.exitCode = await launch(command, { profile: true, timeout: shrink ? 100 : 50 }).done
} finally {
    app.close()
}
