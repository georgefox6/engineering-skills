import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { basename, dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('.', import.meta.url))
const bin = './node_modules/@antithesishq/bombadil/binaries/bombadil-linux-x64'
const windows = process.platform === 'win32'
const wsl = ['-d', 'BombadilLab', '-u', 'auditor', '--exec']
const linuxPath = (path) => {
    if (!/^[A-Za-z]:\\/.test(path)) throw Error('Expected a local drive for the Windows browser')
    return '/mnt/' + path[0].toLowerCase() + path.slice(2).replaceAll('\\', '/')
}

// A Linux launcher can exit before its Windows browser. Close only the browser
// whose random DevTools endpoint was recorded inside this run's own profile.
const closeShell = async (dir) => {
    const endpoint = resolve(dir, 'DevToolsActivePort')
    if (!existsSync(endpoint)) return
    const [port, path] = readFileSync(endpoint, 'utf8').split(/\r?\n/)
    if (!/^\d{1,5}$/.test(port) || !/^\/devtools\/browser\/[a-f0-9-]{36}$/.test(path)) return
    await new Promise((done) => {
        const socket = new WebSocket('ws://127.0.0.1:' + port + path)
        const timer = setTimeout(() => {
            socket.close()
            done()
        }, 2000)
        socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: 'Browser.close' }))
        socket.onerror = socket.onclose = () => {
            clearTimeout(timer)
            done()
        }
    })
}

export const cleanProfile = async (temp) => {
    const target = realpathSync(temp)
    if (dirname(target) !== resolve(root, 'runs') || !/^profile-[a-zA-Z0-9]{6}$/.test(basename(target)))
        throw Error('Unexpected temporary path')
    for (const dir of readdirSync(target, { withFileTypes: true })) {
        if (dir.isDirectory() && /^chrome_user_data_\w+$/.test(dir.name))
            await closeShell(resolve(target, dir.name))
    }
    rmSync(target, { recursive: true, maxRetries: 6, retryDelay: 200 })
}

export const launch = (args, { timeout = 0, stdio = 'inherit', profile = false } = {}) => {
    let temp
    const cmd = []
    if (windows) {
        cmd.push(...wsl)
        if (profile) {
            const browser =
                process.env.BOMBADIL_SHELL ||
                resolve(
                    process.env.LOCALAPPDATA,
                    'ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe',
                )
            if (!existsSync(browser)) throw Error('Run npx playwright install chromium or set BOMBADIL_SHELL')
            mkdirSync('runs', { recursive: true })
            temp = mkdtempSync('runs/profile-')
            cmd.push(
                'env',
                'CHROME=./chrome-headless-shell',
                'TMPDIR=./' + temp.replaceAll(sep, '/'),
                'BROWSER_EXE=' + linuxPath(browser),
            )
        }
    }
    if (timeout) cmd.push('timeout', '--kill-after=10s', String(timeout))
    cmd.push(bin, ...args)
    const child = spawn(windows ? 'wsl.exe' : cmd.shift(), cmd, { stdio, cwd: root, windowsHide: true })
    const done = new Promise((ok, fail) => {
        child.once('error', fail)
        child.once('close', async (code, signal) => {
            if (temp) {
                try {
                    await cleanProfile(temp)
                } catch (e) {
                    console.warn('Temporary profile retained:', e.message)
                }
            }
            if (signal) fail(Error('Interrupted by ' + signal))
            else ok(code)
        })
    })
    return { child, done }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    process.chdir(root)
    const args = process.argv.slice(2)
    process.exitCode = await launch(args.length ? args : ['--version'], {
        profile: args[0] === 'browser' && ['test', 'shrink', 'fuzz'].includes(args[1]),
    }).done
}
