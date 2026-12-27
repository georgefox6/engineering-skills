import { chromium } from 'playwright'
import { recordWalkthrough, viewport } from '../../.agents/skills/verify-ui/scripts/record.mjs'
import { writeReport } from '../../.agents/skills/verify-ui/scripts/report.mjs'
import { mkdirSync, mkdtempSync } from 'node:fs'
import assert from 'node:assert/strict'
import { serve } from './server.mjs'

mkdirSync('test-results', { recursive: true })
const out = mkdtempSync('test-results/review-') + '/'
const browser = await chromium.launch()
const app = await serve(7)
const control = await serve()

try {
    const page = await browser.newPage({ viewport })
    const button = (name) => page.getByRole('button', { name, exact: true })
    const shot = (name) => page.screenshot({ path: out + name + '.png', fullPage: true, animations: 'disabled' })
    const ready = () => button('Add Alex Reed').waitFor()
    const balance = async (expected) => assert.equal(await page.getByTestId('budget').innerText(), expected)
    await page.goto(app.url)
    await ready()
    await balance('£20.0m')
    await shot('start')
    const transfer = async () => {
        await button('Transfer Alex Reed').click()
        await page.waitForTimeout(900)
        await page.getByRole('combobox', { name: 'Replacement' }).selectOption('2')
    }
    const draft = [
        {
            caption: 'Add Alex Reed for £6.5m. We have £13.5m left.',
            run: async () => {
                await button('Add Alex Reed').click()
                await button('Transfer Alex Reed').waitFor()
                await balance('£13.5m')
            },
        },
        { caption: 'Choose Leo Park at £8.0m as a potential replacement.', run: transfer },
    ]
    const defect = await recordWalkthrough(page, out, {
        file: 'cancel-transfer.webm',
        title: 'Cancelling a transfer',
        description: 'Can removing a player leave us with more than £20.0m?',
        steps: [
            ...draft,
            {
                caption: 'Cancel the transfer. Alex stays and the balance still looks right.',
                run: async () => {
                    await button('Cancel').click()
                    await page.getByRole('dialog').waitFor({ state: 'hidden' })
                    await balance('£13.5m')
                },
            },
            {
                caption: 'Remove Alex. An empty squad should have £20.0m again.',
                run: async () => {
                    await button('Remove Alex Reed').click()
                    await balance('£21.5m')
                },
            },
        ],
        label: 'HIGH',
        outcome: 'The empty squad has £21.5m. We got £1.5m too much back.',
        verifyOutcome: async () =>
            (await page.getByTestId('budget').innerText()) === '£21.5m' &&
            (await page.getByRole('button', { name: /^Remove / }).count()) === 0,
    })
    await shot('refund')
    // Capture unobstructed supporting stills outside the recording.
    await page.reload()
    await draft[0].run()
    await transfer()
    await button('Cancel').click()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    await balance('£13.5m')
    await shot('cancelled')
    await page.goto(control.url)
    await ready()
    const feature = await recordWalkthrough(page, out, {
        file: 'confirm-transfer.webm',
        title: 'Confirming a transfer',
        description: 'Replace a midfielder and check the remaining budget.',
        steps: [
            ...draft,
            {
                caption: 'Confirm the swap. Leo takes Alex’s place.',
                run: async () => {
                    await button('Confirm transfer').click()
                    await page.getByRole('dialog').waitFor({ state: 'hidden' })
                    await button('Remove Leo Park').waitFor()
                    assert.equal(await button('Remove Alex Reed').count(), 0)
                    await balance('£12.0m')
                },
            },
        ],
        outcome: 'Leo costs £1.5m more. The remaining budget is £12.0m.',
        verifyOutcome: async () =>
            (await page.getByTestId('budget').innerText()) === '£12.0m' &&
            (await button('Remove Leo Park').isVisible()),
    })
    await shot('confirmed')

    await page.route('**/api/players', (route) => route.fulfill({ status: 503, json: { error: 'Unavailable' } }), {
        times: 1,
    })
    await page.goto(control.url)
    await button('Retry').waitFor()
    await shot('mock-503')
    const response = page.waitForResponse(control.url + 'api/players')
    await button('Retry').click()
    assert.equal((await response).status(), 200)
    await ready()
    await shot('recovered')
    await page.setViewportSize({ width: 375, height: 812 })
    await shot('phone')
    await page.route(
        '**/api/players',
        async (route) => {
            const original = await route.fetch()
            const players = await original.json()
            const alex = players.find((player) => player.name === 'Alex Reed')
            assert.equal(alex.cost, 65)
            alex.cost = 70
            await route.fulfill({ response: original, json: players })
        },
        { times: 1 },
    )
    await page.reload()
    await button('Add Alex Reed').click()
    await button('Transfer Alex Reed').waitFor()
    await balance('£13.0m')
    await shot('mock-price')
    // With stock prices, even the four cheapest players exceed the budget.
    // Isolate the three-slot rule with a fourth, affordable player.
    await page.setViewportSize(viewport)
    await page.route(
        '**/api/players',
        async (route) => {
            const original = await route.fetch()
            const players = await original.json()
            players.find((player) => player.name === 'Leo Park').cost = 35
            await route.fulfill({ response: original, json: players })
        },
        { times: 1 },
    )
    await page.reload()
    for (const player of ['Owen Lane', 'Eli Ross', 'Alex Reed']) {
        assert(await button('Add Leo Park').isEnabled())
        await button('Add ' + player).click()
        await button('Transfer ' + player).waitFor()
    }
    await balance('£4.0m')
    const leo = page.getByRole('row').filter({ hasText: 'Leo Park' })
    assert.match(await leo.innerText(), /£3\.5m/)
    assert(await button('Add Leo Park').isDisabled())
    await shot('mock-cap')
    const path = writeReport(out, {
        title: 'Cancelling a transfer can inflate the budget by £1.5m',
        summary:
            'An empty squad should have £20.0m. After a cancelled switch and removal, the draft has £21.5m. Confirming the same switch on the control gives the correct balance.',
        environment: 'FPL Assistant · Local fixtures V07 and V08 · Chromium · 1440 × 960 and 375 × 812',
        videos: [
            { ...defect, poster: 'cancelled.png' },
            { ...feature, poster: 'confirmed.png' },
        ],
        findings: [
            {
                severity: 'high',
                title: 'Removing Alex refunds Leo’s higher price',
                impact: 'A manager can spend more than the draft limit.',
                steps: [
                    'Reload V07 with its standard catalogue. Add Alex Reed for £6.5m.',
                    'Open Transfer, select Leo Park at £8.0m and choose Cancel.',
                    'Check Alex is still selected with £13.5m left, then remove him.',
                ],
                expected: 'An empty draft with £20.0m.',
                observed: 'An empty draft with £21.5m.',
                evidence: 'V07 · Cancelling a transfer · No network overrides',
            },
        ],
        screenshots: [
            ['cancelled', 'V07 · After Cancel, Alex remains and £13.5m is available.'],
            ['refund', 'V07 · After Remove, no players remain but the balance is £21.5m.'],
            ['mock-503', 'V08 · Simulated 503 response with a Retry action.'],
            ['recovered', 'V08 · Retry restored the six players without an override.'],
            ['mock-cap', 'V08 · Simulated £3.5m Leo cannot be added as a fourth player.'],
            ['mock-price', 'V08 · Simulated £7.0m Alex leaves £13.0m on a phone.'],
        ].map(([name, caption]) => ({ file: name + '.png', caption })),
        checks: [
            'V08 · Switching Alex for Leo reduced the remaining budget from £13.5m to £12.0m.',
            'V08 · After a single simulated 503, Retry fetched the local catalogue with a 200.',
            'V08 · Separate one-response price overrides isolated the three-slot limit and verified the balance on mobile.',
        ],
        journeys: [
            'FPL-01 · Replayed Cancel on V07 and Confirm on V08. See journeys/squad-transfers.md in the evaluation fixture.',
        ],
        gaps: ['This scripted sample covers Chromium only. The keyboard path is exercised in the fixture tests.'],
    })
    console.log('Open', path)
} finally {
    await browser.close()
    app.close()
    control.close()
}
