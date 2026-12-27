import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { serveHoldout, requirements } from './holdout/server.mjs'
import axe from 'axe-core'

const probes = {
    shortlist: async (page, faulty) => {
        const click = (name) => page.getByRole('button', { name }).click()
        const count = async (expected) =>
            assert.equal(await page.getByRole('status').innerText(), expected + ' saved')
        await count(0)
        await click('Save Alex Reed')
        await click('Save Eli Ross')
        await page.reload()
        await count(2)
        await click('Remove Alex Reed')
        await count(1)
        await page.reload()
        await count(faulty ? 2 : 1)
        assert(await page.getByRole('button', { name: 'Remove Eli Ross' }).isVisible())
        assert(
            await page.getByRole('button', { name: faulty ? 'Remove Alex Reed' : 'Save Alex Reed' }).isVisible(),
        )
    },
    league: async (page, faulty) => {
        const status = async (text) => assert.equal(await page.getByRole('status').innerText(), text)
        const choose = (value) => page.getByRole('combobox').selectOption(value)
        await status('Page 1 of 4')
        await choose('North')
        await status('Page 1 of 2')
        await page.getByRole('button', { name: 'Next' }).click()
        await status('Page 2 of 2')
        await choose('South')
        await status(faulty ? 'Page 2 of 2' : 'Page 1 of 2')
        assert.equal(await page.locator('#managers b').first().innerText(), faulty ? 'The Lions' : 'Oak Street')
        assert.equal(await page.getByRole('button', { name: 'Previous' }).isDisabled(), !faulty)
    },
    reminder: async (page, faulty) => {
        const saved = async (n) => assert.equal(await page.getByRole('status').innerText(), n + ' minutes')
        const select = page.getByRole('combobox')
        const submit = async (name, status) => {
            const response = page.waitForResponse((r) => r.url().endsWith('/reminder'))
            await page.getByRole('button', { name }).click()
            assert.equal((await response).status(), status)
        }
        await saved(30)
        await select.selectOption('60')
        await submit('Save reminder', 503)
        await page.getByText(/Could not save/).waitFor()
        assert.equal(await select.inputValue(), '60')
        await saved(30)
        await submit('Retry', 200)
        await page.getByText('Reminder saved').waitFor()
        await saved(60)
        await page.reload()
        await saved(faulty ? 30 : 60)
        assert.equal(await select.inputValue(), faulty ? '30' : '60')
    },
}
test('fresh holdout builds isolate the three expected regressions', async (t) => {
    const browser = await chromium.launch()
    try {
        for (const feature of Object.keys(requirements))
            for (const faulty of [false, true]) {
                await t.test(feature + (faulty ? ' seeded' : ' control'), async () => {
                    const app = await serveHoldout(feature, faulty)
                    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
                    page.setDefaultTimeout(4000)
                    const errors = []
                    page.on('pageerror', (e) => errors.push(e.message))
                    try {
                        await page.goto(app.url)
                        if (!faulty) {
                            await page.screenshot({ path: 'test-results/holdout/' + feature + '.png' })
                            await page.addScriptTag({ content: axe.source })
                            assert.deepEqual(
                                await page.evaluate(async () =>
                                    (await window.axe.run()).violations.map((v) => [
                                        v.id,
                                        v.nodes.map((n) => n.target),
                                    ]),
                                ),
                                [],
                            )
                        }
                        await page.setViewportSize({ width: 375, height: 812 })
                        assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth))
                        await probes[feature](page, faulty)
                        assert.deepEqual(errors, [])
                    } finally {
                        await page.close()
                        app.close()
                    }
                })
            }
    } finally {
        await browser.close()
    }
})
