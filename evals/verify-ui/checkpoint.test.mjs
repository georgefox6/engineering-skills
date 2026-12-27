import { strict as assert } from 'node:assert'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { checkValue } from '../../.agents/skills/verify-ui/scripts/checkpoint.mjs'
import { writeReport } from '../../.agents/skills/verify-ui/scripts/report.mjs'
import { serveHoldout } from './holdout/server.mjs'

const fresh = () => {
    mkdirSync('test-results', { recursive: true })
    return mkdtempSync('test-results/checkpoint-')
}
const evidence = (dir) => {
    const files = readdirSync(dir).filter((name) => name.endsWith('.json'))
    assert.equal(files.length, 1)
    return JSON.parse(readFileSync(join(dir, files[0]), 'utf8'))
}
const report = {
    title: 'Shortlist persistence',
    summary: 'Checked which players remain after reload.',
    environment: 'Practice league · Chromium',
}

test('shortlist check captures the wrong live count on reload and prevents a false pass', async (t) => {
    const browser = await chromium.launch()
    t.after(() => browser.close())
    for (const faulty of [false, true]) {
        const app = await serveHoldout('shortlist', faulty)
        t.after(app.close)
        const page = await browser.newPage()
        const dir = fresh()
        const count = page.getByRole('status')
        const verify = () =>
            checkValue(dir, {
                label: 'Saved players after reload',
                expected: '1 saved',
                locator: count,
                timeout: 500,
            })
        await page.goto(app.url)
        for (const name of ['Save Alex Reed', 'Save Noah Ali', 'Remove Alex Reed']) {
            await page.getByRole('button', { name }).click()
        }
        await verify()
        await page.reload()
        if (faulty) {
            await assert.rejects(verify(), /2 saved/)
            const record = evidence(dir)
            assert.equal(record.expected, '1 saved')
            assert.equal(record.actual, '2 saved')
            assert(readFileSync(join(dir, record.image)).length > 0)
        } else {
            assert.equal(await verify(), '1 saved')
            assert.deepEqual(readdirSync(dir), [])
        }
        const path = writeReport(dir, { ...report, checks: ['Removed Alex before reloading.'] })
        await page.goto(pathToFileURL(path).href)
        assert.equal(await page.locator('header b').textContent(), faulty ? 'Partial' : 'Passed')
        if (faulty) {
            const details = await page.locator('main').innerText()
            assert.match(details, /Expected\s+"1 saved"/)
            assert.match(details, /Observed at failure\s+"2 saved"/)
            assert(await page.locator('img').evaluate((img) => img.naturalWidth > 0))
        }
        await page.close()
    }
})

test('value checks retry transitions, handle missing controls and escape report text', async (t) => {
    const browser = await chromium.launch()
    t.after(() => browser.close())
    const page = await browser.newPage()
    const dir = fresh()
    await page.setContent('<p>Ready</p><input value="Pending">')
    const locator = page.getByRole('textbox')
    await page.evaluate(() =>
        setTimeout(() => {
            document.querySelector('input').value = 'Ready'
        }, 200),
    )
    assert.equal(await checkValue(dir, { locator, property: 'value', expected: 'Ready', label: 'State' }), 'Ready')
    assert.deepEqual(readdirSync(dir), [])
    await assert.rejects(
        checkValue(dir, {
            label: 'Missing <script>test</script>',
            locator: page.getByRole('status'),
            expected: 'Ready',
            timeout: 150,
            screenshot: false,
        }),
        /no unique visible value/,
    )
    const record = evidence(dir)
    assert.equal(record.actual, null)
    assert.equal(record.image, null)
    const path = writeReport(dir, report)
    await page.goto(pathToFileURL(path).href)
    assert.equal(await page.locator('header b').textContent(), 'Blocked')
    assert.equal(await page.locator('script').count(), 0)
    assert.equal(await page.locator('img').count(), 0)
})

test('an action timeout preserves the live value and cause, even if the value matches', async (t) => {
    const browser = await chromium.launch()
    t.after(() => browser.close())
    const page = await browser.newPage()
    await page.setContent('<div role="status">Ready</div><input value="private">')
    const dir = fresh()
    await assert.rejects(
        checkValue(dir, {
            label: 'After saving',
            expected: 'Ready',
            locator: page.getByRole('status'),
            action: () => page.getByRole('button').click({ timeout: 150 }),
            mask: [page.getByRole('textbox')],
        }),
        (error) => error.cause.name === 'TimeoutError',
    )
    const record = evidence(dir)
    assert.equal(record.reason, 'Action timed out')
    assert.equal(record.actual, 'Ready')
    assert(record.image)
    assert(!JSON.stringify(record).includes('private'))
})
