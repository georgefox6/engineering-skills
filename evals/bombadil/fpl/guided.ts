import { isAction } from '@antithesishq/bombadil/actions'
import { actions, extract, registerCustomAction, weighted } from '@antithesishq/bombadil/browser'
import { clicks, scroll } from '@antithesishq/bombadil/browser/defaults/actions'

export * from './properties.ts'

// Native select menus are outside the page DOM. Change one enabled option at
// a time, via the same change event consumed by the React form.
const choose = registerCustomAction('choose', async (document, _window, menu: number, value: string) => {
    const select = document.querySelectorAll('select')[menu]
    if (!select || select.disabled || !Array.from(select.options).some((o) => !o.disabled && o.value === value))
        throw Error('Choice is no longer available')
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
})

const state = extract(({ document, lastAction }) => {
    const modal = document.querySelector('[role="dialog"]')
    const menus = Array.from(document.querySelectorAll('select')).flatMap((select, menu) => {
        if (select.disabled || (modal && !modal.contains(select))) return []
        return Array.from(select.options)
            .filter((o) => !o.disabled && o.value !== select.value)
            .map((o) => ({ menu, value: o.value }))
    })
    return {
        menus,
        modal: !!modal,
        closing:
            !!modal &&
            !modal
                .querySelector('h2')
                ?.textContent?.trim()
                .replace(/^Transfer$/, ''),
        loading: document.querySelector('.catalogue [role="status"]') !== null,
        pending: document.querySelector('.feedback')?.textContent?.startsWith('Adding ') ?? false,
        justEscaped:
            !!lastAction &&
            typeof lastAction === 'object' &&
            'PressKey' in lastAction &&
            lastAction.PressKey.code === 27,
    }
})

const options = actions(() => state.current.menus.map((o) => choose(o.menu, o.value)))
const buttons = clicks.filter((a) => isAction(a, 'Click') && a.Click.fingerprint.tag === 'button')
const rapid = buttons.flatMap((a) =>
    isAction(a, 'Click') && a.Click.fingerprint.textContent === '+ Add' ? [{ DoubleClick: a.Click }] : [],
)
const escape = actions(() => (state.current.modal ? [{ PressKey: { code: 27 } }] : []))
const wait = actions(() => ['Wait'])
const settling = () => state.current.pending || state.current.loading || state.current.closing
// Do not let a subsequent Cancel click hide a failed Escape.
const pause = registerCustomAction('observeDismissal', async (_document, window) => {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 500))
})
const observing = () => state.current.justEscaped && state.current.modal

// One action at a time. No scenario ID, named player or predetermined journey.
// Allow asynchronous updates to settle and avoid masking an error by reloading.
export const explore = weighted([
    [10, buttons],
    [3, rapid],
    [5, options],
    [3, escape],
    [1, scroll],
    [1, wait],
]).when(() => !settling() && !observing())
export const settle = wait.when(() => settling() && !observing())
export const observe = actions(() => [pause()]).when(observing)
