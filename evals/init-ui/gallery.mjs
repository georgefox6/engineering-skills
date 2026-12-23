import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export function gallery(base, cases, rows) {
    const sections = cases.map(item => {
        const group = rows.filter(row => row.id === item.id)
        if (!group.length) return ''
        const cards = group.map((r, index) => {
            const screenshot = existsSync(join(base, r.folder, 'result.png')) ? `
                <a href="${r.folder}/result.png"><img src="${r.folder}/result.png"
                   alt="${item.id} attempt ${index + 1}"></a>` : ''
            return `<article>
                <header>${escape(r.group)} · ${r.repeat} <b class="${r.pass ? '' : 'issue'}">${r.pass ? 'Pass' : 'Fail'}</b></header>
                ${r.pass ? '' : '<p class="issue">' + escape(r.error ||
                    Object.keys(r.checks).filter(key => !r.checks[key]).join(', ')) + '</p>'}
                ${screenshot}
                <p>${r.seconds}s · ${r.usage ? r.usage.output_tokens.toLocaleString('en-GB') + ' output tokens' : 'No token report'}</p>
                <p class="${r.findings.length ? 'issue' : ''}">${escape(r.findings.join(', ') ||
                    (r.scanned ? 'No axe findings' : r.id === 'UI-005' ? 'Preservation check only' : 'Scan incomplete'))}</p>
                <a href="${r.folder}/grade.json">Checks</a> · <a href="${r.folder}/changes.patch">Diff</a>
            </article>`
        }).join('')
        return `<section id="${item.id}"><small>${item.id}</small><h2>${escape(item.name)}</h2>
            <details><summary>Task</summary><p>${escape(item.task)}</p></details>
            <div>${cards}</div></section>`
    }).join('')
    writeFileSync(join(base, 'index.html'), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Frontend evaluation · Trial evidence</title>
<style>
* { box-sizing: border-box }
body { font: 16px/1.5 system-ui,sans-serif; color:#142d34; background:#f5f6f4; margin:0 auto; padding:4vw; max-width:1480px }
h1,h2,p { margin:0 0 .65rem } h1 { font-size:clamp(2rem,4vw,3.6rem); line-height:1.1; letter-spacing:-.045em }
h2 { font-size:1.45rem; letter-spacing:-.02em } small { font-weight:700; letter-spacing:.1em; color:#276058 }
section { margin:2rem 0; border-top:1px solid #bdc9c7; padding-top:1.25rem }
div { display:grid; gap:1rem; grid-template-columns:repeat(auto-fit,minmax(min(19rem,100%),1fr)) }
article { background:white; padding:1rem; border:1px solid #d2dcd9; border-radius:10px; font-size:.93rem; overflow-wrap:anywhere }
header { display:flex; justify-content:space-between; margin-bottom:.8rem; font-weight:650 }
img { width:100%; border:1px solid #e5e9e9; border-radius:3px; vertical-align:middle; margin-bottom:.7rem }
b,a,summary { color:#006553 } .issue {color:#983b16} summary {cursor:pointer} details {margin-bottom:1rem}
</style><main><small>ENGINEERING SKILLS / INIT-UI / ${escape(rows[0].model)}</small>
<h1>Frontend trial evidence</h1>
<p>${rows.filter(r => r.pass).length} of ${rows.length} trials passed the task checks.
Axe flagged ${rows.filter(r => r.findings.length).length} trials. Select a screenshot to view it at full size.</p>
${sections}</main></html>`)
}
