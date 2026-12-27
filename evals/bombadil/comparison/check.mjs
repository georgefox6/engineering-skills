import { chromium } from 'playwright'
import { serve, cases } from './hire.mjs'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
mkdirSync('runs/outpost', { recursive: true })
const browser = await chromium.launch()
try {
    for (const id of cases) {
        const app = await serve(id)
        const p = await browser.newPage({ viewport: { width: 1152, height: 768 } })
        p.setDefaultTimeout(3000)
        const click = async (...names) => {
            for (const name of names) await p.getByRole('button', { name, exact: true }).click()
        }
        const read = (key) => p.locator('#' + key).textContent()
        const bad = []
        const check = async (key, text, expected) => {
            if ((await read(key)) !== text) bad.push(expected)
        }
        const alt = id === 'repriced'
        const start = async () => p.goto(app.url)
        try {
            await start()
            if (id === 'dispatch') {
                await p.screenshot({ path: 'runs/outpost/page.png' })
                writeFileSync(
                    'runs/outpost/page.html',
                    await p.evaluate(() => {
                        const copy = document.body.cloneNode(true)
                        copy.querySelectorAll('script').forEach((s) => s.remove())
                        return copy.outerHTML
                    }),
                )
            }
            await click('One more day', 'Add Tent', 'Delivery · £6 once')
            await check('fee', '£6.00', 'dispatch')
            await click('Clear basket')
            await check('days', '1 day', 'clear')
            await click('Undo last change')
            if ((await p.locator('#delivery').getAttribute('aria-pressed')) !== 'true') bad.push('undo')
            await start()
            await click('Add Mat', 'Add Mat', 'One more day')
            await check('subtotal', alt ? '£16.00' : '£12.00', 'subtotal')
            await click('Add Tent')
            await check('count', '3', 'count')
            await click('Add Tent')
            if (await p.getByRole('button', { name: 'Add Tent' }).isEnabled()) bad.push('stock')
            assert.deepEqual(bad, ['clean', 'repriced'].includes(id) ? [] : [id])
            console.log(id, 'verified')
        } finally {
            await p.close()
            app.close()
        }
    }
} finally {
    await browser.close()
}
