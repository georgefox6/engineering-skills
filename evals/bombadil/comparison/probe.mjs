import { launch } from '../lab.mjs'
import ts from 'typescript'
import { readFileSync, writeFileSync, openSync, closeSync, existsSync, statSync } from 'node:fs'

// Never import a model submission into the host process.
export const validate = (source) => {
    if (!source || source.length > 64000) throw Error('Expected one non-empty spec.ts under 64K')
    const file = ts.createSourceFile('spec.ts', source, ts.ScriptTarget.Latest, true)
    const visit = (node) => {
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
            if (node.moduleSpecifier && !/^@antithesishq\/bombadil(\/[a-z-]+)*$/.test(node.moduleSpecifier.text))
                throw Error('Only Bombadil module imports are supported')
        }
        if (
            ts.isImportEqualsDeclaration(node) ||
            (node.kind === ts.SyntaxKind.ImportKeyword && ts.isCallExpression(node.parent))
        )
            throw Error('Use static imports only')
        ts.forEachChild(node, visit)
    }
    visit(file)
}
export const runProbe = async ({ source, prefix, url, method = 'test', last, seconds = 12 }) => {
    validate(source)
    if (method !== 'test' && !last) throw Error('Run a test first')
    writeFileSync(prefix + '.ts', source)
    const command =
        method === 'test'
            ? ['test', '--time-limit', seconds + 's', '--exit-on-violation']
            : method === 'replay'
              ? ['test', '--reproduce', last + '.bin']
              : ['shrink', '--trace', last + '.bin', '--time-limit', '15s', '--parallelism', '1']
    const args = [
        'browser',
        ...command,
        '--chrome-variant',
        'headless-shell',
        '--width',
        '1152',
        '--height',
        '768',
        '--output-path',
        prefix + '.bin',
        url,
        prefix + '.ts',
    ]
    const log = openSync(prefix + '.log', 'wx')
    let code
    const start = Date.now()
    try {
        code = await launch(args, { profile: true, timeout: 52, stdio: ['ignore', log, log] }).done
    } finally {
        closeSync(log)
    }
    const output = readFileSync(prefix + '.log', 'utf8')
    const properties = [...new Set([...output.matchAll(/^(.+?) was violated:/gm)].map((m) => m[1]))]
    return {
        method,
        code,
        properties,
        ms: Date.now() - start,
        actions: output.split('\n').filter((s) => /^\d+:\d+\.\d+ /.test(s)).length,
        bytes: existsSync(prefix + '.bin') ? statSync(prefix + '.bin').size : 0,
    }
}
