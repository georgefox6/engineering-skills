import { always } from '@antithesishq/bombadil'
import { extract } from '@antithesishq/bombadil/browser'
export { clicks } from '@antithesishq/bombadil/browser/defaults/actions'
export {
    noUncaughtExceptions,
    noUnhandledPromiseRejections,
} from '@antithesishq/bombadil/browser/defaults/properties'

// Keep the DOM knowledge in one place. If the feature is missing or the
// charge is unreadable, fail a separate observability check.
const delivery = extract(({ document }) => {
    const buttons = Array.from(document.querySelectorAll('button[aria-pressed]'))
    const toggle = buttons.find((button) => button.textContent?.trim().startsWith('Delivery'))
    const pressed = toggle?.getAttribute('aria-pressed')
    const charge = toggle?.parentElement?.querySelector('output')?.textContent?.trim()
    const match = charge?.match(/^£(\d+)\.(\d{2})$/)
    if (!match || (pressed !== 'true' && pressed !== 'false')) return null
    return { selected: pressed === 'true', pence: Number(match[1]) * 100 + Number(match[2]) }
})

export const canReadDelivery = always(() => delivery.current !== null)

// Contract from the brief, independent of the price displayed by the UI.
export const deliveryChargedOnce = always(() => {
    const value = delivery.current
    return value === null || value.pence === (value.selected ? 600 : 0)
})
