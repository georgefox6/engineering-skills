import { lstatSync, readdirSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { escapeHtml, mediaName, required } from './shared.mjs'

const text = (value) => escapeHtml(required(value))
const list = (values, tag = 'ul') =>
    `<${tag}>${values.map((value) => '<li>' + text(value) + '</li>').join('')}</${tag}>`
const section = (heading, body) => `<section><h2>${heading}</h2>${body}</section>`

export const writeReport = (
    dir,
    {
        title,
        summary,
        environment,
        checks = [],
        gaps = [],
        journeys = [],
        findings = [],
        videos = [],
        screenshots = [],
    },
) => {
    mkdirSync(dir, { recursive: true })
    const failures = readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && /^checkpoint-[a-f0-9-]+\.json$/.test(entry.name))
        .map((entry) => JSON.parse(readFileSync(join(dir, entry.name), 'utf8')))
    const incomplete = gaps.length || failures.length
    if (!checks.length && !incomplete && !findings.length) throw Error('Supply a check, finding or coverage gap')
    const media = (file, kind) => {
        const info = lstatSync(join(dir, mediaName(file, kind)))
        if (!info.isFile() || !info.size) throw Error('Expected a nonempty local file for ' + file)
        return file
    }
    const verdict = findings.length
        ? 'Issues found'
        : incomplete
          ? checks.length
              ? 'Partial'
              : 'Blocked'
          : 'Passed'
    const css = readFileSync(new URL('./report.css', import.meta.url), 'utf8')
    const clips = videos.map(({ file, title, captions, poster }) => {
        if (!captions?.length) throw Error('Include a text equivalent for ' + file)
        const cover = poster ? ` poster="${media(poster, 'image')}"` : ''
        return section(
            text(title),
            `<video controls playsinline preload="metadata" aria-label="${text(title)}"
            src="${media(file, 'video')}"${cover}></video>
            <details><summary>Read the walkthrough</summary>${list(captions, 'ol')}</details>`,
        )
    })
    const defects = findings.map(({ severity, title, steps, expected, observed, impact, evidence }) => {
        if (!steps?.length || !['high', 'medium', 'low'].includes(severity))
            throw Error('Check finding severity and steps')
        return `<article><b class="${severity}">${severity} severity</b>
            <h3>${text(title)}</h3><p>${text(impact)}</p>${list(steps, 'ol')}
            <p><strong>Expected</strong> ${text(expected)}</p>
            <p><strong>Observed</strong> ${text(observed)}</p>
            <small>${text(evidence)}</small></article>`
    })
    const failedChecks = failures.map(({ label, expected, actual, image, reason }) => {
        const observed = actual === null ? 'No unique visible value available' : escapeHtml(JSON.stringify(actual))
        const picture = image
            ? `<a href="${media(image, 'image')}"><img src="${image}" alt="${text(label)}"></a>`
            : '<small>Screenshot unavailable or disabled</small>'
        return `<article><h3>${text(label)}</h3><small>${text(reason)}</small>
            <p><strong>Expected</strong> ${escapeHtml(JSON.stringify(expected))}</p>
            <p><strong>Observed at failure</strong> ${observed}</p>${picture}</article>`
    })
    const images = screenshots.map(
        ({ file, caption }) => `<figure>
        <a href="${media(file, 'image')}"><img src="${file}" alt="${text(caption)}"></a>
        <figcaption>${text(caption)}</figcaption></figure>`,
    )
    const html = `<!doctype html><html lang="en-GB"><head>
        <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; media-src 'self' file:; style-src 'unsafe-inline'">
        <title>${text(title)} · UI review</title><style>${css}</style></head>
        <body><main><header><b class="${findings.length ? 'high' : incomplete ? 'medium' : 'pass'}">${verdict}</b>
        <small>UI verification</small><h1>${text(title)}</h1><p>${text(summary)}</p>
        <small>${text(environment)}</small></header>
        ${clips.join('')}
        ${defects.length ? section('Findings', defects.join('')) : ''}
        ${failedChecks.length ? section('Failed checkpoints', failedChecks.join('')) : ''}
        ${images.length ? section('Screenshots', '<div class="grid">' + images.join('') + '</div>') : ''}
        ${checks.length ? section('Checks performed', list(checks)) : ''}
        ${gaps.length ? section('Coverage gaps', list(gaps)) : ''}
        ${journeys.length ? section('Regression journeys', list(journeys)) : ''}
        </main></body></html>`
    const path = join(dir, 'index.html')
    writeFileSync(path, html, { flag: 'wx' })
    return path
}
