import { test } from 'node:test'
import { strictEqual } from 'node:assert'
import { welcome } from './index.js'

test('exports the welcome message', () => {
    strictEqual(welcome, 'Welcome to Clubhouse')
})
