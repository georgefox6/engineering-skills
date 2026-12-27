import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { required } from './shared.mjs'

// Use the control itself as the locator. Filtering by the expected text would hide a mismatch.
export const checkValue = async (
    dir,
    { label, locator, expected, property = 'text', timeout = 4000, action, mask = [], screenshot = true },
) => {
    required(label)
    if (typeof expected !== 'string' || !['text', 'value'].includes(property)) {
        throw Error('Supply a string expectation and either text or value')
    }
    if (!Number.isFinite(timeout) || timeout <= 0) throw Error('Use a positive timeout')
    const page = locator.page()
    const target = locator.filter({ visible: true })
    const read = async (ms) =>
        property === 'value'
            ? target.inputValue({ timeout: ms })
            : (await target.innerText({ timeout: ms })).trim()
    let stage = 'Action'
    try {
        if (action) await action()
        stage = 'Value check'
        const deadline = Date.now() + timeout
        do {
            const actual = await read(Math.max(1, deadline - Date.now()))
            if (actual === expected) return actual
            await pause(Math.min(100, Math.max(0, deadline - Date.now())))
        } while (Date.now() < deadline)
        throw new Error('Value did not match within ' + timeout + 'ms')
    } catch (failure) {
        const id = 'checkpoint-' + randomUUID()
        const actual = await read(400).catch(() => null)
        const reason = stage + (failure?.name === 'TimeoutError' ? ' timed out' : ' failed')
        const evidence = { label, expected, actual, property, reason, image: null }
        let saved = false
        try {
            mkdirSync(dir, { recursive: true })
            if (screenshot && !page.isClosed()) {
                const file = id + '.png'
                try {
                    await page.screenshot({ path: join(dir, file), mask, timeout: 3000 })
                    evidence.image = file
                } catch {
                    // A closed or unresponsive browser must not swallow the failed check.
                }
            }
            writeFileSync(join(dir, id + '.json'), JSON.stringify(evidence, null, 2) + '\n', { flag: 'wx' })
            saved = true
        } catch (error) {
            console.warn('Could not persist failed checkpoint:', error.message)
        }
        throw new Error(
            label +
                ' failed. Expected ' +
                JSON.stringify(expected) +
                ', observed ' +
                (evidence.actual === null ? 'no unique visible value' : JSON.stringify(evidence.actual)) +
                (saved ? ' (' + join(dir, id + '.json') + ')' : ' (evidence unavailable)'),
            { cause: failure },
        )
    }
}
