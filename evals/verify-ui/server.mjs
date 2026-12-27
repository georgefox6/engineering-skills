import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const read = (file) => readFileSync(new URL('./fixture/' + file, import.meta.url), 'utf8')
export const serve = async (variant = 0, port = 0) => {
    if (!Number.isInteger(variant) || variant < 0 || variant > 7) throw Error('Unknown fixture')
    const html = read('dist/index.html')
    const files = new Map([
        ['/', ['text/html', html]],
        ['/api/players', ['application/json', read('players.json')]],
    ])
    for (const [url] of html.matchAll(/\/assets\/[\w.-]+\.(?:css|js)/g)) {
        const file = read('dist' + url).replaceAll('fixtureVariant', String(variant))
        files.set(url, [url.endsWith('.css') ? 'text/css' : 'text/javascript', file])
    }
    const requests = []
    const server = createServer((req, res) => {
        const path = req.url.split('?')[0]
        requests.push(path)
        const asset = files.get(path)
        if (req.method !== 'GET' || !asset) return res.writeHead(404).end()
        res.writeHead(200, { 'Content-Type': asset[0] + '; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end(asset[1])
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
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const app = await serve(Number(process.argv[2] || 0), Number(process.env.PORT || 4173))
    console.log('FPL Assistant running at', app.url)
}
