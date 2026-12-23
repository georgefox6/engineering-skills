import { readFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import js from '@eslint/js'
import a11y from 'eslint-plugin-jsx-a11y-x'
import hooks from 'eslint-plugin-react-hooks'
import ts from 'typescript-eslint'

const src = resolve(import.meta.dirname, 'src')
const localPath = (file) => relative(src, file).split(sep)
const boundaries = {
    create(context) {
        const [layer, feature] = localPath(context.filename)
        const check = (node) => {
            const path = node.source?.value
            if (typeof path !== 'string') return
            const [to, name, ...rest] = path.startsWith('.')
                ? localPath(resolve(dirname(context.filename), path))
                : path.replace(/^@(api|shared|features)\//, '$1/').split('/')
            if (!['app', 'api', 'features', 'shared'].includes(to)) return
            const allowed =
                layer === 'app' ||
                (layer === 'features' &&
                    (to === 'api' || to === 'shared' || (to === layer && name === feature))) ||
                (layer === 'api' && (to === 'api' || (to === 'shared' && name === 'utils'))) ||
                (layer === 'shared' &&
                    (to === 'shared' ||
                        (to === 'api' && node.importKind === 'type' && /Types$/.test(rest.at(-1)))))
            if (!allowed && ['features', 'api', 'shared'].includes(layer))
                context.report({
                    node,
                    message: 'Invalid dependency from ' + layer + ' to ' + path,
                })
        }
        return {
            ImportDeclaration: check,
            ExportNamedDeclaration: check,
            ExportAllDeclaration: check,
            ImportExpression: check,
        }
    },
}
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
const query = pkg.devDependencies['@tanstack/eslint-plugin-query']
    ? (await import('@tanstack/eslint-plugin-query')).default
    : null

export default ts.config({
    files: ['src/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...ts.configs.recommendedTypeChecked],
    languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: {
        'jsx-a11y-x': a11y,
        'react-hooks': hooks,
        local: { rules: { boundaries } },
        ...(query && { '@tanstack/query': query }),
    },
    rules: {
        ...a11y.configs.recommended.rules,
        ...hooks.configs.flat.recommended.rules,
        ...query?.configs.recommended.rules,
        'react-hooks/exhaustive-deps': 'error',
        'react-hooks/set-state-in-effect': 'error',
        'local/boundaries': 'error',
    },
})
