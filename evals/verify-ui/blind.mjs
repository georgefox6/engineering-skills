import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const cohort = process.argv[2]
if (!/^[a-z0-9-]+$/.test(cohort || '')) throw Error('Supply a cohort name')
const root = join('runs', cohort)
const get = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '')
const names = readdirSync(root)
    .filter((name) => /^[a-f0-9]{8}$/.test(name))
    .sort()
const scores = {}
for (const alias of names) {
    const dir = join(root, alias)
    if (!existsSync(join(dir, 'result.json'))) continue
    const folder = join(dir, 'evidence')
    const report = get(join(folder, 'report.md')) || get(join(dir, 'final.md'))
    const journey = get(join(folder, 'journey.md'))
    const images = readdirSync(folder, { recursive: true }).filter((path) => /\.(png|jpe?g|webp)$/i.test(path))
    scores[alias] = { findings: [], unsupported: 0, screenshot: false, journey: false, notes: '' }
    if (process.argv[3] && process.argv[3] !== alias) continue
    const redact = (text) =>
        text
            .replace(/127\.0\.0\.1:\d+/g, 'localhost')
            .replace(/^.*(?:playwright-cli|SKILL\.md|\.agents[\\/]|fpl-review-).*$/gim, '[tool reference removed]')
    console.log('##', alias, images.join(' '), '\n' + redact(report), '\n---\n' + redact(journey))
}
const template = join(root, 'scores.template.json')
writeFileSync(template, JSON.stringify(scores, null, 2) + '\n')
