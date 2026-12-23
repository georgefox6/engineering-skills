import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: Object.fromEntries(
            ['api', 'features', 'shared'].map((name) => [
                '@' + name,
                fileURLToPath(new URL('./src/' + name, import.meta.url)),
            ]),
        ),
    },
    test: {
        include: ['src/**/*.test.{ts,tsx}'],
        environment: 'jsdom',
        setupFiles: ['./src/test/setup.ts'],
        coverage: {
            provider: 'v8',
            include: ['src/**/*.{ts,tsx}'],
            exclude: ['**/*.test.*', '**/*.d.ts', 'src/test/**'],
            thresholds: { lines: 80, functions: 80, statements: 80, branches: 75 },
        },
    },
})
