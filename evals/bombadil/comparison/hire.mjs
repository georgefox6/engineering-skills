import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'

const template = readFileSync(new URL('hire.html', import.meta.url), 'utf8')
export const cases = ['dispatch', 'clean', 'repriced', 'subtotal', 'stock', 'clear', 'undo', 'count']
export const serve = async (variant, port = 0, rename = false) => {
    if (!cases.includes(variant)) throw Error('Unknown build')
    const prefix = rename ? 'hire-' : ''
    const html = template
        .replace('BUILD_ID', JSON.stringify(variant))
        .replace('ID_PREFIX', JSON.stringify(prefix))
        .replaceAll('id="', 'id="' + prefix)
    const server = createServer((req, res) => {
        if (req.method !== 'GET' || req.url !== '/') return res.writeHead(404).end()
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end(html)
    })
    await new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', ok))
    return {
        url: 'http://127.0.0.1:' + server.address().port + '/',
        close: () => {
            server.close()
            server.closeAllConnections()
        },
    }
}
