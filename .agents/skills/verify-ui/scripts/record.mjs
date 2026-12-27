import { mkdirSync, existsSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { escapeHtml, mediaName, required } from './shared.mjs'

export const viewport = { width: 1440, height: 960 }

const overlay = (label, text, position, narrow) => `
<div style="position:absolute;${position === 'top' ? 'top' : 'bottom'}:${narrow ? 12 : 32}px;left:50%;
transform:translateX(-50%);box-sizing:border-box;width:max-content;max-width:94%;overflow-wrap:anywhere;
background:#151733;color:white;border-radius:16px;padding:${narrow ? '10px 14px' : '18px 30px'};
font:600 ${narrow ? 16 : 23}px/1.3 Segoe UI,sans-serif;box-shadow:0 8px 30px #15173329">
<span style="color:#c7ff67;font-size:.82em;letter-spacing:1px;margin-right:16px">${escapeHtml(label)}</span>${escapeHtml(text)}</div>`

export const recordWalkthrough = async (page, dir, { file, title, description, steps, outcome, verifyOutcome, label = 'RESULT' }) => {
    const cast = page.screencast
    if (!cast?.showOverlay || !cast.showChapter || !cast.showActions) {
        throw Error('This Playwright lacks screencast annotations. Use screenshots and report the recording gap.')
    }
    mediaName(file, 'video')
    required(title)
    required(outcome)
    if (typeof verifyOutcome !== 'function') throw Error('Supply verifyOutcome returning true for the visible final state')
    if (!Array.isArray(steps) || !steps.length) throw Error('Supply at least one step')
    for (const step of steps) {
        required(step.caption)
        if (typeof step.run !== 'function') throw Error('Each step needs a run callback')
    }
    mkdirSync(dir, { recursive: true })
    const destination = join(dir, file)
    if (existsSync(destination)) throw Error('Use a fresh filename for ' + file)
    const temp = join(dir, randomUUID() + '.webm')
    const size = page.viewportSize() ?? viewport
    const show = async (tag, text, position, action, hold) => {
        const caption = await cast.showOverlay(overlay(tag, text, position, size.width < 800))
        try {
            // These pauses pace the narration. Each callback waits for the actual UI.
            await page.waitForTimeout(950)
            if (action) await action()
            await page.waitForTimeout(hold)
        } finally {
            await caption.dispose()
        }
    }
    try {
        await cast.start({ path: temp, size, fps: 30, quality: 95 })
        try {
            await cast.showChapter(title, { description, duration: 3000 })
            const marks = await cast.showActions({
                cursor: 'pointer',
                duration: 1000,
                style: {
                    highlight: 'outline:3px solid #6a52eb;border-radius:8px;background:#6a52eb22',
                    point: 'width:14px;height:14px;border-radius:50%;background:#f17539;border:2px solid white',
                    title: 'display:none',
                },
            })
            try {
                const number = value => String(value).padStart(2, '0')
                for (const [i, { caption, run, position }] of steps.entries()) {
                    const tag = number(i + 1) + ' / ' + number(steps.length)
                    await show(tag, caption, position, run, Math.max(2250, Math.min(4800, caption.length * 44)))
                }
            } finally {
                await marks.dispose()
            }
            // A transient state during a closing animation is not a stable finding.
            const check = async () => {
                if (await verifyOutcome() !== true) throw Error('The visible state did not confirm the recording outcome')
            }
            await check()
            await show(label, outcome, 'bottom', null, 3700)
            await check()
        } finally {
            await cast.stop()
        }
        renameSync(temp, destination)
    } finally {
        rmSync(temp, { force: true })
    }
    return { file, title, captions: [...steps.map(step => step.caption), outcome] }
}
