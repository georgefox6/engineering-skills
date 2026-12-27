import { execFileSync } from 'node:child_process'
import { readdirSync, existsSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { root } from '../lab.mjs'
process.chdir(root)
const batch = process.argv[2]
if (!/^[a-z0-9-]+$/.test(batch || '')) throw Error('Supply cohort')
const folder = 'runs/' + batch
let n = 0
const start = Date.now()
while (n < 12) {
    if (Date.now() - start > 110 * 60000) throw Error('No further sessions available')
    const done = readdirSync(folder).filter(
        (id) => /^[0-9a-f]{8}$/.test(id) && existsSync(folder + '/' + id + '/result.json'),
    )
    if (done.length <= n) {
        await sleep(10000)
        continue
    }
    for (const pass of ['1', '2']) {
        execFileSync(process.execPath, ['comparison/evaluate.mjs', batch, pass], { stdio: 'inherit' })
    }
    n = done.length
    console.log('Reviewed at least', n, 'sessions')
}
