import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
const [method, sub, name] = process.argv.slice(2)
if (method === 'check') {
    const check = spawnSync(
        process.execPath,
        [
            'node_modules/typescript/bin/tsc',
            '--noEmit',
            '--strict',
            '--skipLibCheck',
            '--moduleResolution',
            'bundler',
            '--module',
            'esnext',
            '--target',
            'es2022',
            'spec.ts',
        ],
        { stdio: 'inherit' },
    )
    process.exit(check.status ?? 1)
}
if (method === 'skill' && sub === 'show' && /^[a-z-]+$/.test(name)) {
    console.log(readFileSync('.guides/' + name + '.md', 'utf8'))
    process.exit()
}
if (!['test', 'replay', 'shrink'].includes(method)) throw Error('Use test, replay, shrink or check')
const id = String(Date.now())
writeFileSync('packet.tmp', JSON.stringify({ id, method, source: readFileSync('spec.ts', 'utf8') }))
renameSync('packet.tmp', 'request.json')
const file = id + '.log'
for (let i = 0; i < 370; i++) {
    if (existsSync(file)) {
        const result = readFileSync(file, 'utf8')
        console.log(
            result.length < 4500
                ? result
                : result.slice(0, 500) + '\n... Full output in ' + file + ' ...\n' + result.slice(-3700),
        )
        process.exit()
    }
    await sleep(200)
}
throw Error('No result returned')
