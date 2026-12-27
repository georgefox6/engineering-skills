import { chromium } from 'playwright'
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { journeys } from './replay.mjs'

const root = process.argv[2]
if (!root) throw Error('Supply a report directory or a replay cohort directory')
const single = existsSync(join(root, 'index.html'))
const ids = single
    ? ['demo']
    : readdirSync(root)
          .filter((name) => /^[a-f0-9]{8}$/.test(name))
          .sort()
const output = join(root, 'review')
mkdirSync(output, { recursive: true })
const browser = await chromium.launch()
try {
    for (const id of ids) {
        const dir = single ? root : join(root, id, 'evidence')
        const file = join(dir, 'index.html')
        if (!existsSync(file)) {
            console.log(id, 'Missing HTML')
            continue
        }
        const url = new URL('http://review.invalid/index.html')
        const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
        page.setDefaultTimeout(6000)
        const failures = []
        page.on('requestfailed', (req) => {
            if (req.failure()?.errorText !== 'net::ERR_ABORTED') failures.push(req.url())
        })
        const files = readdirSync(dir, { withFileTypes: true })
            .filter((f) => f.isFile())
            .map((f) => f.name)
        await page.route('**/*', (route) => {
            const requested = new URL(route.request().url())
            const name = decodeURIComponent(requested.pathname.slice(1))
            if (requested.origin !== url.origin || !files.includes(name)) return route.abort()
            return route.fulfill({
                path: join(dir, name),
                headers: {
                    'Content-Security-Policy':
                        "default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:",
                },
            })
        })
        try {
            await page.goto(url.href)
            await page.screenshot({ path: join(output, id + '-desktop.png') })
            const summary = { id, overflow: [], media: [], failures }
            for (const width of [1366, 375]) {
                await page.setViewportSize({ width, height: 900 })
                if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
                    summary.overflow.push(width)
            }
            await page.screenshot({ path: join(output, id + '-phone.png') })
            const images = await page.locator('img').evaluateAll((images) => images.map((img) => img.naturalWidth))
            summary.images = images.length
            if (images.includes(0)) failures.push('Broken screenshot')
            const doc = join(root, id, journeys)
            if (!single)
                summary.journeys = existsSync(doc)
                    ? readdirSync(doc, { recursive: true }).filter((f) => f.endsWith('.md')).length
                    : 0
            writeFileSync(join(output, id + '.txt'), await page.locator('body').innerText())
            const player = await browser.newPage()
            for (const [i, element] of (await page.locator('video').all()).entries()) {
                try {
                    const src = await element.evaluate((v) => v.currentSrc || v.src)
                    const file = decodeURIComponent(new URL(src).pathname.slice(1))
                    if (!files.includes(file) || !/\.(mp4|webm)$/i.test(file)) throw Error('Missing local clip')
                    // The mocked report server doesn't implement byte ranges. Seek in a local copy.
                    await player.setContent('<video muted preload="auto"></video>')
                    const video = player.locator('video')
                    const format = file.endsWith('.mp4') ? 'mp4' : 'webm'
                    await video.evaluate(
                        (v, src) => {
                            v.src = src
                        },
                        'data:video/' + format + ';base64,' + readFileSync(join(dir, file)).toString('base64'),
                    )
                    await player.waitForFunction(() => document.querySelector('video').readyState >= 1, null, {
                        timeout: 6000,
                    })
                    const result = await video.evaluate(async (v) => {
                        const { videoWidth, videoHeight } = v
                        // Some streaming WebM writers omit duration. Decode once to find the last frame.
                        if (!Number.isFinite(v.duration)) {
                            v.muted = true
                            v.playbackRate = 8
                            await new Promise((done, fail) => {
                                const timer = setTimeout(() => fail(Error('No end of stream')), 15000)
                                v.onended = () => {
                                    clearTimeout(timer)
                                    done()
                                }
                                v.play().catch(fail)
                            })
                        }
                        const duration = Number.isFinite(v.duration) ? v.duration : v.currentTime
                        if (!duration) throw Error('Unknown video duration')
                        const canvas = document.createElement('canvas')
                        canvas.width = 1000
                        canvas.height = 1002
                        const ctx = canvas.getContext('2d')
                        const scale = Math.min(500 / videoWidth, 334 / videoHeight)
                        const w = videoWidth * scale,
                            h = videoHeight * scale
                        for (const [index, fraction] of [0.06, 0.23, 0.4, 0.54, 0.72, 0.93].entries()) {
                            await new Promise((done, fail) => {
                                const timer = setTimeout(() => fail(Error('Seek failed')), 4000)
                                v.onseeked = () => {
                                    clearTimeout(timer)
                                    done()
                                }
                                v.currentTime = fraction * duration
                            })
                            ctx.drawImage(
                                v,
                                (index % 2) * 500 + (500 - w) / 2,
                                Math.floor(index / 2) * 334 + (334 - h) / 2,
                                w,
                                h,
                            )
                        }
                        return {
                            duration,
                            videoWidth,
                            videoHeight,
                            frames: canvas.toDataURL('image/jpeg', 0.9).split(',')[1],
                        }
                    })
                    const { frames, ...meta } = result
                    writeFileSync(join(output, id + '-' + i + '.jpg'), Buffer.from(frames, 'base64'))
                    summary.media.push(meta)
                } catch (error) {
                    failures.push(error.message.slice(0, 180))
                }
            }
            await player.close()
            console.log(JSON.stringify(summary))
            writeFileSync(join(output, id + '.json'), JSON.stringify(summary, null, 2))
        } finally {
            await page.close()
        }
    }
} finally {
    await browser.close()
}
