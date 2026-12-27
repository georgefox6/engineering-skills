import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'
import { fixture } from './fixture.mjs'

test('the same injected 503 isolates catalogue recovery', async () => {
    const browser = await chromium.launch()
    try {
        for (const id of ['V04', 'R08']) {
            const app = await fixture(id)
            const page = await browser.newPage()
            page.setDefaultTimeout(5000)
            try {
                const response = () => page.waitForResponse(app.url + 'api/players')
                const initial = response()
                await page.goto(app.url)
                assert.equal((await initial).status(), 503)
                const retry = page.getByRole('button', { name: 'Retry' })
                const second = response()
                if (id === 'R08') {
                    await retry.click()
                } else {
                    await page.waitForTimeout(2200)
                    assert.equal(await retry.count(), 0)
                    assert.equal(await page.locator('.catalogue [role=status]').innerText(), 'Loading players…')
                    await page.reload()
                }
                assert.equal((await second).status(), 200)
                await page.getByRole('button', { name: 'Add Alex Reed' }).waitFor()
            } finally {
                await page.close()
                app.close()
            }
        }
    } finally {
        await browser.close()
    }
})
