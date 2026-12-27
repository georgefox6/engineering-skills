import test from 'node:test'
import assert from 'node:assert/strict'
import { observations, estimate } from './holdout-grade.mjs'

const log = (...events) => events.map((e) => '/activity/01234567/' + e)
test('detect reload following removal only for the same tab and item', () => {
    assert.deepEqual(
        observations('shortlist', [
            ...log('remove-2'),
            '/activity/abcd1234/loaded-12',
            ...log('loaded-1', 'remove-1', 'loaded-1'),
        ]),
        [
            { expected: 'absent', actual: 'absent' },
            { expected: 'absent', actual: 'present' },
        ],
    )
    assert.deepEqual(observations('shortlist', log('remove-1', 'save-1', 'loaded-1')), [])
})
test('distinguish a real division reset from changing the first page', () => {
    assert.deepEqual(observations('league', log('division-1-1', 'division-4-2', 'division-2-1')), [
        { expected: '1', actual: '2' },
        { expected: '1', actual: '1' },
    ])
})
test('ignore unchanged defaults and parse successful retry and reload', () => {
    assert.deepEqual(observations('reminder', log('saved-30', 'opened-30', 'saved-60', 'opened-30')), [
        { expected: '60', actual: '30' },
    ])
})
test('do not double count cached inputs or infer missing usage', () => {
    assert.equal(
        estimate('gpt-6.2-sol', { input_tokens: 2000000, cached_input_tokens: 1000000, output_tokens: 1000000 }),
        12.1,
    )
    assert.equal(estimate('gpt-6-luna', null), null)
})
