import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'
import axe from 'axe-core'
import cases from './cases.json' with { type: 'json' }
import { serve } from './server.mjs'

const exercise = async (page, url, variant) => {
    page.setDefaultTimeout(6000)
    const button = (name) => page.getByRole('button', { name, exact: true })
    const balance = () => page.getByTestId('budget').innerText()
    const add = button('Add Alex Reed')
    const transfer = button('Transfer Alex Reed')
    const reload = async () => {
        await page.goto(url)
        await add.waitFor()
    }
    const failures = []
    await reload()
    await page.getByRole('combobox', { name: 'Team' }).selectOption('City')
    await page.getByRole('combobox', { name: 'Position' }).selectOption('MID')
    if (
        (await page.locator('tbody tr').count()) !== 1 ||
        !(await page.locator('tbody').innerText()).includes('Noah Ali')
    )
        failures.push(1)
    await reload()
    await page.setViewportSize({ width: 375, height: 812 })
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) failures.push(2)
    await page.setViewportSize({ width: 1366, height: 900 })
    const scan = async () => {
        await page.addScriptTag({ content: axe.source })
        const violations = await page.evaluate(async () => (await window.axe.run()).violations.map((v) => v.id))
        assert.deepEqual(violations, [])
    }
    if (!variant) await scan()
    await add.click()
    await transfer.waitFor()
    if ((await balance()) !== '£13.5m') failures.push(5)
    await transfer.click()
    const dialog = page.getByRole('dialog')
    await dialog.waitFor()
    if (!variant) {
        await dialog.evaluate(async (element) => {
            await Promise.allSettled(
                element.parentElement.getAnimations({ subtree: true }).map((animation) => animation.finished),
            )
        })
        await scan()
    }
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    if (await dialog.isVisible()) failures.push(3)
    else assert(await transfer.evaluate((el) => el === document.activeElement))
    await reload()
    await add.dblclick()
    await transfer.first().waitFor()
    await page.waitForTimeout(150)
    if ((await transfer.count()) !== 1) failures.push(6)
    await reload()
    await add.click()
    await transfer.click()
    await page.getByRole('combobox', { name: 'Replacement' }).selectOption('2')
    await button('Cancel').click()
    await dialog.waitFor({ state: 'hidden' })
    const before = await balance()
    await button('Remove Alex Reed').click()
    const after = await balance()
    if (variant !== 5) {
        assert.equal(before, '£13.5m')
        if (after === '£21.5m') failures.push(7)
        else assert.equal(after, '£20.0m')
    }
    if (variant === 7 || !variant) {
        // A whole-page text search matches the static budget instructions even when the refund is wrong.
        await reload()
        await add.click()
        await transfer.click()
        await page.getByRole('combobox', { name: 'Replacement' }).selectOption({ label: 'Owen Lane · £4.5m' })
        await button('Cancel').click()
        await dialog.waitFor({ state: 'hidden' })
        await button('Remove Alex Reed').click()
        assert((await page.locator('body').innerText()).includes('£20.0m'))
        assert.equal(await balance(), variant === 7 ? '£18.0m' : '£20.0m')
    }
    if (!variant) {
        for (const confirm of [false, true]) {
            await reload()
            await add.click()
            await transfer.click()
            await page.getByRole('combobox', { name: 'Replacement' }).selectOption('2')
            if (confirm) await button('Confirm transfer').click()
            else await page.keyboard.press('Escape')
            await dialog.waitFor({ state: 'hidden' })
            assert.equal(await balance(), confirm ? '£12.0m' : '£13.5m')
            if (!confirm) assert(await transfer.evaluate((el) => el === document.activeElement))
            await button(confirm ? 'Remove Leo Park' : 'Remove Alex Reed').click()
            assert.equal(await balance(), '£20.0m')
        }
    }
    await page.route('**/api/players', (route) => route.fulfill({ status: 503, json: { error: 'Unavailable' } }), {
        times: 1,
    })
    await page.reload()
    await page.waitForTimeout(750)
    if (!(await button('Retry').isVisible())) failures.push(4)
    else {
        await button('Retry').click()
        await add.waitFor()
    }
    return failures
}

test('each fixture exposes its own fault and the control clears all probes', async (t) => {
    const browser = await chromium.launch()
    try {
        for (const { id, variant, area } of cases) {
            await t.test(id + ' ' + area, async () => {
                const server = await serve(variant)
                const page = await browser.newPage()
                const errors = []
                page.on('pageerror', (e) => errors.push(e.message))
                try {
                    const faults = await exercise(page, server.url, variant)
                    assert.deepEqual(errors, [])
                    assert.deepEqual(faults, variant ? [variant] : [])
                } finally {
                    await page.close()
                    server.close()
                }
            })
        }
    } finally {
        await browser.close()
    }
})
