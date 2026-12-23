import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { checkGuidance, checkPage } from './checks.mjs'

const project = () => mkdtempSync(join(tmpdir(), 'setup-check-'))

test('the supplied file must be identical and linked with runnable commands', () => {
    const dir = project()
    const file = 'docs/engineering/frontend-standards.md'
    const expected = createHash('sha256').update('source').digest('hex')
    mkdirSync(join(dir, 'docs/engineering'), { recursive: true })
    writeFileSync(join(dir, file), 'unrelated')
    writeFileSync(join(dir, 'AGENTS.md'), 'Refer to the wiki')
    assert.deepEqual(checkGuidance(dir, expected), { guidance: false, standards: false })
    assert.equal(checkGuidance(dir).standards, true)
    writeFileSync(join(dir, 'AGENTS.md'), 'npm run dev and npm run check. Read [guidelines](' + file + ').')
    writeFileSync(join(dir, file), 'source')
    assert.deepEqual(checkGuidance(dir, expected), { guidance: true, standards: true })
})

test('distinguishes a clean placeholder, a form, a data request and a missing landmark', async () => {
    const browser = await chromium.launch()
    const dir = project()
    mkdirSync(join(dir, 'dist'))
    const render = async (body, expectedName) => {
        writeFileSync(join(dir, 'dist/index.html'), '<!doctype html><html lang="en"><title>FPL</title>' + body + '</html>')
        const report = { checks: {}, accessibility: {} }
        await checkPage(browser, { id:'UI-002' }, dir, dir, report)
        if (expectedName !== undefined) assert.equal(report.namedHeading, expectedName)
        return report.checks
    }
    try {
        const home = '<main><h1>FPL Assistant</h1></main>'
        assert.deepEqual(await render(home,true), { render:true, name:true, placeholder:true })
        await render('<main></main><h1>FPL Assistant</h1>',false)
        await render('<main><h1 aria-label="Other">FPL Assistant</h1></main>',false)
        assert.equal((await render(home + '<form></form>')).placeholder, false)
        assert.equal((await render(home + '<script>fetch("/api/players")</script>')).placeholder, false)
        const broken = await render('<h1>Home</h1>')
        assert.equal(broken.render, false)
        assert.equal(broken.name, false)
    } finally {
        await browser.close()
    }
})
