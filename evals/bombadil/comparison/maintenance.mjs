import { chromium } from 'playwright'
import { readdirSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { root } from '../lab.mjs'
import { serve } from './hire.mjs'
import { runProbe } from './probe.mjs'
process.chdir(root)
const batch = process.argv[2]
if (!/^[a-z0-9-]+$/.test(batch || '')) throw Error('Supply a cohort name')
const dir = 'runs/' + batch
const ids = readdirSync(dir)
    .filter((id) => /^[a-f0-9]{8}$/.test(id) && existsSync(dir + '/' + id + '/spec.ts'))
    .sort()
const browser = await chromium.launch()
const capture = async (variant, rename) => {
    const app = await serve(variant, 0, rename)
    const page = await browser.newPage({ viewport: { width: 1152, height: 768 } })
    const observations = []
    try {
        await page.goto(app.url)
        for (const name of [
            '',
            'One more day',
            'Add Stove',
            'Delivery · £6 once',
            'Clear basket',
            'Undo last change',
        ]) {
            if (name) await page.getByRole('button', { name, exact: true }).click({ timeout: 2000 })
            await page.mouse.move(0, 0)
            observations.push([await page.screenshot(), await page.locator('body').ariaSnapshot()])
        }
        assert.equal(await page.locator('.total output').textContent(), variant === 'clean' ? '£16.00' : '£22.00')
        return observations
    } finally {
        await page.close()
        app.close()
    }
}
try {
    for (const variant of ['clean', 'dispatch']) {
        const before = await capture(variant, false)
        const after = await capture(variant, true)
        for (const [index, [image, aria]] of before.entries()) {
            assert(image.equals(after[index][0]), 'Screenshot differs')
            assert.equal(aria, after[index][1])
        }
    }
} finally {
    await browser.close()
}
console.log('12 matched snapshots and accessibility trees verified')
for (const id of ids) {
    const work = dir + '/' + id
    const source = readFileSync(work + '/spec.ts', 'utf8')
    mkdirSync(work + '/ids', { recursive: true })
    for (const variant of ['clean', 'dispatch']) {
        const prefix = work + '/ids/' + variant
        const app = await serve(variant, 0, true)
        try {
            const probe = await runProbe({ source, prefix, url: app.url, seconds: 10 })
            writeFileSync(prefix + '.json', JSON.stringify(probe, null, 2))
            console.log(id, variant, probe.code, probe.properties, probe.actions)
        } finally {
            app.close()
        }
    }
}
