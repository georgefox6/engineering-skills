import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, delimiter, join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

export const skill = 'node_modules/@playwright/cli/skills/playwright-cli'
export const prepare = (withSkill) => {
    const work = mkdtempSync(join(tmpdir(), 'fpl-review-'))
    const bin = join(work, 'node_modules', '.bin')
    mkdirSync(bin, { recursive: true })
    mkdirSync(join(work, 'evidence'))
    execFileSync('git', ['init', '--quiet'], { cwd: work })
    writeFileSync(join(work, 'package.json'), JSON.stringify({ private: true, type: 'module' }))
    for (const name of [
        'playwright',
        'playwright-core',
        '@playwright/cli',
        'axe-core',
        'napi-windows-process-start-time',
    ]) {
        const dir = join('node_modules', name)
        if (name.startsWith('napi-') && process.platform !== 'win32') continue
        cpSync(dir, join(work, dir), { recursive: true, filter: (p) => basename(p) !== 'skills' })
    }
    if (process.platform === 'win32') {
        // Keep the CLI registry inside this trial. The browser binaries are read-only.
        writeFileSync(
            join(bin, 'playwright-cli.cmd'),
            [
                '@echo off',
                'setlocal',
                'set "LOCALAPPDATA=%~dp0..\\..\\.playwright"',
                'node "%~dp0..\\@playwright\\cli\\playwright-cli.js" %*',
            ].join('\r\n'),
        )
    } else {
        writeFileSync(
            join(bin, 'playwright-cli'),
            '#!/bin/sh\nexec node "$(dirname "$0")/../@playwright/cli/playwright-cli.js" "$@"\n',
            { mode: 0o755 },
        )
    }
    if (withSkill) cpSync(skill, join(work, '.agents/skills/playwright-cli'), { recursive: true })
    mkdirSync(join(work, '.playwright'))
    writeFileSync(
        join(work, '.playwright', 'cli.config.json'),
        JSON.stringify({
            browser: {
                browserName: 'chromium',
                launchOptions: { headless: true },
                contextOptions: { viewport: { width: 1366, height: 900 } },
            },
        }),
    )
    const env = {
        ...process.env,
        CI: 'true',
        NO_UPDATE_NOTIFIER: '1',
        PLAYWRIGHT_CLI_SESSION: 'fpl-' + randomUUID().slice(0, 8),
        PWTEST_DAEMON_SESSION_DIR: join(work, '.playwright', 'sessions'),
        PLAYWRIGHT_MCP_BROWSER: 'chromium',
        PLAYWRIGHT_MCP_IDLE_TIMEOUT: '90000',
    }
    const path = Object.keys(env).find((k) => k.toLowerCase() === 'path')
    if (process.platform === 'win32')
        env.PLAYWRIGHT_BROWSERS_PATH ??= join(process.env.LOCALAPPDATA, 'ms-playwright')
    env[path] = bin + delimiter + env[path]
    return { work, env }
}
