import { always, eventually, next, now } from '@antithesishq/bombadil'
import { extract } from '@antithesishq/bombadil/browser'

// The recovery scenarios deliberately fail an HTTP request. Check whether the
// catalogue becomes usable or offers Retry instead of treating that 503 as a bug.
export {
    noUncaughtExceptions,
    noUnhandledPromiseRejections,
} from '@antithesishq/bombadil/browser/defaults/properties'

const draft = extract(({ document }) => {
    const amount = (text: string) => {
        const match = text.match(/£(-?\d+)\.(\d)m/)
        return match ? Math.round(Number(match[1] + '.' + match[2]) * 10) : null
    }
    const balance = document.querySelector('[data-testid="budget"]')
    const players = Array.from(document.querySelectorAll('.squad li .player'), (player) => ({
        name: player.querySelector('strong')?.textContent ?? '',
        cost: amount(player.querySelector('small')?.textContent ?? ''),
    }))
    return { ready: !!balance, remaining: amount(balance?.textContent ?? ''), players }
})

export const balancedBudget = always(() => {
    const { ready, remaining, players } = draft.current
    return (
        !ready ||
        (remaining !== null &&
            remaining >= 0 &&
            players.every((player) => player.cost !== null) &&
            remaining + players.reduce((sum, player) => sum + (player.cost ?? 0), 0) === 200)
    )
})

export const uniquePlayers = always(() => {
    const names = draft.current.players.map((player) => player.name)
    return names.length === new Set(names).size
})
export const atMostThree = always(() => draft.current.players.length <= 3)

const filters = extract(({ document }) => {
    const [team, position] = Array.from(
        document.querySelectorAll<HTMLSelectElement>('.filters select'),
        (el) => el.value,
    )
    const rows = Array.from(document.querySelectorAll('tbody .player small'), (el) => el.textContent ?? '')
    return { team: team || '', position: position || '', rows }
})
export const matchingRows = always(() => {
    const { team, position, rows } = filters.current
    return rows.every((row) => {
        const [club, role] = row.split(' · ')
        return (!team || team === club) && (!position || position === role)
    })
})

const layout = extract(({ document, window }) => ({
    width: window.innerWidth,
    content: document.documentElement.scrollWidth,
}))
export const fitsViewport = always(
    () => layout.current.width < 375 || layout.current.content <= layout.current.width,
)

const loadedOrRecoverable = extract(
    ({ document }) =>
        !!document.querySelector('.catalogue table, .catalogue [role="alert"] button') ||
        document.querySelector('.catalogue .notice')?.textContent === 'No matching players',
)
export const usableCatalogue = eventually(() => loadedOrRecoverable.current).within(2, 'seconds')

const dialog = extract(({ document, lastAction }) => ({
    open: !!document.querySelector('[role="dialog"]'),
    escape:
        !!lastAction &&
        typeof lastAction === 'object' &&
        'PressKey' in lastAction &&
        lastAction.PressKey.code === 27,
}))
// The guided generator reserves the next observation for the settled dialog.
export const escapeCloses = always(
    now(() => dialog.current.open && dialog.current.escape).implies(next(() => !dialog.current.open)),
)
