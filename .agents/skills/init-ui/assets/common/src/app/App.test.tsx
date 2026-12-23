import { render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { expect, it } from 'vitest'
import { App } from './App'

it('presents the home page with an accessible heading', async () => {
    const { container } = render(<App />)
    const main = screen.getByRole('main')
    const heading = await screen.findByRole('heading', { level: 1 })
    expect(main).toContainElement(heading)
    expect(heading).toBeVisible()
    expect(heading).toHaveAccessibleName('__APP_NAME__')
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(results.violations).toEqual([])
})
