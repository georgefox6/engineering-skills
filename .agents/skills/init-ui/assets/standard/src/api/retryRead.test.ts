import { expect, it } from 'vitest'
import { retryRead } from './retryRead'

it('limits retries to two transient failures', () => {
    const error = Object.assign(new Error(), { transient: true })
    expect(retryRead(0, new Error())).toBe(false)
    expect(retryRead(1, error)).toBe(true)
    expect(retryRead(2, error)).toBe(false)
})
