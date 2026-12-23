import { act, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

// App.test.tsx exercises the real screen. This test isolates root mounting.
vi.mock('./app/App', () => ({ App: () => <main>Mounted</main> }))

it('mounts the application in the HTML entry point', async () => {
    document.body.innerHTML = '<div id="root"></div>'
    await act(async () => {
        await import('./main')
    })
    const { appRoot } = await import('./main')
    try {
        expect(await screen.findByRole('main')).toBeVisible()
    } finally {
        act(() => appRoot.unmount())
    }
})

it('reports a missing HTML mount point', async () => {
    document.body.replaceChildren()
    vi.resetModules()
    await expect(import('./main')).rejects.toThrow('Missing root element')
})
