import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'

const app = new URL('../../verify-ui/', import.meta.url)
const hasFile = (file) => existsSync(new URL(file, app))
if (!['cases.json', 'server.mjs'].every(hasFile)) {
    throw Error('The optional FPL experiment requires evals/verify-ui. Run npm run check for Outpost.')
}
const cases = JSON.parse(readFileSync(new URL('cases.json', app), 'utf8'))
const { serve } = await import(new URL('server.mjs', app))

export const scenarios = [...cases.map((c) => c.id), 'R08']

export const fixture = async (id, port = 0) => {
    if (!hasFile('fixture/dist/index.html')) throw Error('Build the FPL fixture in evals/verify-ui first.')
    if (!scenarios.includes(id)) throw Error('Unknown scenario ' + id)
    const fault = id === 'V04' || id === 'R08'
    const variant = cases.find((c) => c.id === id)?.variant ?? 0
    const base = await serve(variant, fault ? 0 : port)
    if (!fault) return base
    // Same one-shot 503 for the recovery defect and its matched control.
    let failed = false
    const requests = []
    const proxy = createServer(async (req, res) => {
        const path = req.url
        requests.push(path)
        if (path === '/api/players' && !failed) {
            failed = true
            res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
            res.end('{"error":"Unavailable"}')
            return
        }
        try {
            const response = await fetch(base.url.slice(0, -1) + path, { redirect: 'error' })
            res.writeHead(response.status, {
                'Content-Type': response.headers.get('content-type') || 'text/plain',
                'Cache-Control': 'no-store',
            })
            res.end(Buffer.from(await response.arrayBuffer()))
        } catch {
            res.writeHead(502).end()
        }
    })
    await new Promise((ok, fail) => proxy.once('error', fail).listen(port, '127.0.0.1', ok))
    return {
        url: 'http://127.0.0.1:' + proxy.address().port + '/',
        requests,
        close: () => {
            proxy.close()
            proxy.closeAllConnections()
            base.close()
        },
    }
}
