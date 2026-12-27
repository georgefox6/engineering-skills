import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { launch } from './lab.mjs'

test('the unmodified Bombadil defaults flag an uncaught exception', async () => {
    const server = createServer((_req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/html' })
        res.end(
            '<html><head><link rel="icon" href="data:,"></head><body><button onclick="throw Error(123)">Add</button></body></html>',
        )
    })
    await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok))
    try {
        mkdirSync('runs', { recursive: true })
        const folder = mkdtempSync('runs/sanity-')
        const url = 'http://127.0.0.1:' + server.address().port + '/'
        const { child, done } = launch(
            [
                'browser',
                'test',
                '--chrome-variant',
                'headless-shell',
                '--time-limit',
                '5s',
                '--exit-on-violation',
                '--output-path',
                folder + '/trace.bin',
                url,
            ],
            { profile: true, timeout: 35, stdio: ['ignore', 'pipe', 'pipe'] },
        )
        let log = ''
        for (const stream of [child.stdout, child.stderr])
            stream.on('data', (data) => {
                log += data
            })
        assert.equal(await done, 2, log.slice(-500))
        assert.match(log, /noUncaughtExceptions was violated/)
    } finally {
        server.close()
        server.closeAllConnections()
    }
})
