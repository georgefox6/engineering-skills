import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { recordWalkthrough, viewport } from '../../.agents/skills/verify-ui/scripts/record.mjs'
import { writeReport } from '../../.agents/skills/verify-ui/scripts/report.mjs'

mkdirSync('test-results', { recursive: true })
const fresh = () => mkdtempSync('test-results/check-')
const fixture = {
    title: '<script>Something bad</script>',
    summary: 'Reviewed "a" & "b"',
    environment: 'Local',
}
const finding = {
    severity: 'high',
    title: 'A missing pick',
    impact: 'Cannot select players',
    steps: ['Start empty', 'Select the first player'],
    expected: '1',
    observed: '0',
    evidence: 'Screenshot',
}

test('reject missing evidence, invalid paths and empty verdicts', () => {
    const dir = fresh()
    assert.throws(() => writeReport(dir, fixture))
    for (const file of ['../other.png', 'https://example.com/a.png', 'missing.png', 'script.js']) {
        assert.throws(() =>
            writeReport(dir, { ...fixture, checks: ['Checked'], screenshots: [{ file, caption: 'Evidence' }] }),
        )
    }
    assert(!existsSync(join(dir, 'index.html')))
})

test('render escaped reports with accurate verdicts and protect previous reports', async () => {
    const browser = await chromium.launch()
    try {
        const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
        for (const [status, options] of [
            ['Passed', { checks: ['A'] }],
            ['Blocked', { gaps: ['B'] }],
            ['Partial', { checks: ['A'], gaps: ['B'] }],
            ['Issues found', { findings: [finding], gaps: ['B'] }],
        ]) {
            const dir = fresh()
            const data = { ...fixture, ...options }
            await page.goto(pathToFileURL(writeReport(dir, data)).href)
            assert.equal(await page.locator('h1').textContent(), fixture.title)
            assert.equal(await page.locator('script').count(), 0)
            assert.equal(await page.locator('header b').innerText(), status)
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            assert.throws(() => writeReport(dir, data), /EEXIST/)
        }
    } finally {
        await browser.close()
    }
})

test('failed actions clean up annotations, stop recording and leave no misleading clip', async () => {
    const dir = fresh()
    const calls = []
    const cast = {
        start: async ({ path }) => writeFileSync(path, 'unfinished'),
        showChapter: async () => {},
        showActions: async () => ({ dispose: () => calls.push('marks') }),
        showOverlay: async (html) => {
            assert(!html.includes('<strong>'))
            return { dispose: () => calls.push('caption') }
        },
        stop: async () => calls.push('stop'),
    }
    const clip = {
        file: 'clip.webm',
        title: 'Test',
        outcome: 'Finished',
        verifyOutcome: () => true,
        steps: [
            {
                caption: '<strong>',
                run: () => {
                    throw Error('Mismatch')
                },
            },
        ],
    }
    await assert.rejects(
        recordWalkthrough({ screencast: cast, viewportSize: () => viewport, waitForTimeout: () => {} }, dir, clip),
        /Mismatch/,
    )
    assert.deepEqual(calls, ['caption', 'marks', 'stop'])
    assert.deepEqual(readdirSync(dir), [])
    const page = { screencast: cast, viewportSize: () => viewport, waitForTimeout: () => {} }
    clip.steps[0].run = () => {}
    let reads = 0
    clip.verifyOutcome = () => ++reads === 1
    await assert.rejects(recordWalkthrough(page, dir, clip), /visible state/)
    assert.equal(reads, 2)
    assert.deepEqual(readdirSync(dir), [])
    clip.verifyOutcome = () => false
    await assert.rejects(recordWalkthrough(page, dir, clip), /visible state/)
    assert.deepEqual(readdirSync(dir), [])
    await assert.rejects(recordWalkthrough({}, dir, clip), /screencast annotations/)
})
