import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest'
import { apiClient } from './apiClient'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

it('accepts an empty response', async () => {
    server.use(http.get('*/api/items', () => new HttpResponse(null, { status: 204 })))
    await expect(apiClient.get<void>('/items')).resolves.toBeUndefined()
})

it('preserves validation details', async () => {
    const problem = { errors: { name: ['Required'] }, traceId: 'abc' }
    server.use(http.get('*/api/items', () => HttpResponse.json(problem, { status: 400 })))
    await expect(apiClient.get('/items')).rejects.toMatchObject({
        status: 400,
        problem,
        transient: false,
    })
})

it('retains the status of an invalid error body', async () => {
    server.use(http.get('*/api/items', () => HttpResponse.text('Unavailable', { status: 503 })))
    await expect(apiClient.get('/items')).rejects.toMatchObject({ status: 503, transient: true })
})

it('passes cancellation through', async () => {
    const signal = AbortSignal.abort()
    await expect(apiClient.get('/items', { signal })).rejects.toMatchObject({ name: 'AbortError' })
})

it('sends query parameters and reads JSON', async () => {
    server.use(
        http.get('*/api/items', ({ request }) =>
            HttpResponse.json({ filter: new URL(request.url).searchParams.get('filter') }),
        ),
    )
    await expect(apiClient.get('/items', { query: { filter: 'a & b' } })).resolves.toEqual({
        filter: 'a & b',
    })
})

it('distinguishes a broken connection from malformed JSON', async () => {
    server.use(http.get('*/api/items', () => HttpResponse.error()))
    await expect(apiClient.get('/items')).rejects.toMatchObject({
        kind: 'network',
        transient: true,
    })
    server.use(http.get('*/api/items', () => HttpResponse.text('invalid')))
    await expect(apiClient.get('/items')).rejects.toMatchObject({
        kind: 'invalid',
        transient: false,
    })
})
