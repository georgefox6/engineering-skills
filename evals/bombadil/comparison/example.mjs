import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { root } from '../lab.mjs'
import { serve } from './hire.mjs'
import { runProbe } from './probe.mjs'

process.chdir(root)
const dir = 'runs/delivery-' + Date.now()
const source = readFileSync('comparison/delivery.ts', 'utf8')
mkdirSync(dir, { recursive: true })
for (const rename of [false, true]) {
    for (const variant of ['clean', 'repriced', 'dispatch']) {
        const app = await serve(variant, 0, rename)
        try {
            const prefix = dir + '/' + variant + (rename ? '-renamed' : '')
            const result = await runProbe({ source, prefix, url: app.url, seconds: 10 })
            console.log(prefix, result.code, result.properties, result.actions)
            assert(result.actions > 0)
            assert.equal(result.code, variant === 'dispatch' ? 2 : 0)
            assert.deepEqual(result.properties, variant === 'dispatch' ? ['deliveryChargedOnce'] : [])
        } finally {
            app.close()
        }
    }
}
