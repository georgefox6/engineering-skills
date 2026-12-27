import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const requirements = {
    shortlist:
        'Player shortlist. Managers can save and remove players independently. The saved count and individual picks must persist on this browser.',
    league: 'League standings. Managers can page through ranked results three at a time and filter by division. Changing division starts at the first page of the filtered results.',
    reminder:
        'Deadline reminder. The first save on each page load deliberately returns 503. Users should be able to retry without losing their choice. Only successful saves should change the saved lead time, which must survive a reload.',
}

export const serveHoldout = async (feature, faulty, port = 0) => {
    if (!Object.hasOwn(requirements, feature) || typeof faulty !== 'boolean') throw Error('Invalid build')
    const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
    const html = read('index.html')
    const js = read('app.js').replace('__FEATURE__', feature).replace('__FAULT__', String(faulty))
    const requests = []
    const server = createServer(async (req, res) => {
        const respond = (code, content = '', type = 'text/plain') =>
            res
                .writeHead(code, {
                    'Content-Type': type + '; charset=utf-8',
                    'Cache-Control': 'no-store',
                })
                .end(content)
        const path = req.url.split('?')[0]
        requests.push(path)
        if (req.method === 'GET' && path === '/') return respond(200, html, 'text/html')
        if (req.method === 'GET' && path === '/app.js') return respond(200, js, 'text/javascript')
        if (req.method === 'POST' && path.startsWith('/activity/')) return respond(204)
        if (req.method === 'POST' && path === '/reminder' && feature === 'reminder') {
            try {
                let payload = ''
                for await (const chunk of req) {
                    payload += chunk
                    if (payload.length > 1024) return respond(413)
                }
                const { first, lead } = JSON.parse(payload)
                if (typeof first !== 'boolean' || !['15', '30', '60'].includes(lead)) return respond(400)
                const status = first ? 503 : 200
                requests.push('response-' + status + '-' + lead)
                return respond(status, JSON.stringify({ saved: !first }), 'application/json')
            } catch {
                return respond(400)
            }
        }
        respond(404)
    })
    await new Promise((done, fail) => server.once('error', fail).listen(port, '127.0.0.1', done))
    return {
        url: 'http://127.0.0.1:' + server.address().port + '/',
        requests,
        close: () => {
            server.close()
            server.closeAllConnections()
        },
    }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
    const app = await serveHoldout(process.argv[2], process.argv.includes('--fault'), 4174)
    console.log(app.url)
}
