import { isAction } from '@antithesishq/bombadil/actions'
import { extract } from '@antithesishq/bombadil/browser'
import { clicks } from '@antithesishq/bombadil/browser/defaults/actions'

export * from './guided.ts'

// Keep normal exploration, but let enabled Add buttons compete with Wait while
// a pick is in flight. Never force a click on a disabled control.
const pending = extract(
    ({ document }) => document.querySelector('.feedback')?.textContent?.startsWith('Adding ') ?? false,
)
export const concurrentPick = clicks
    .filter((a) => isAction(a, 'Click') && a.Click.fingerprint.textContent === '+ Add')
    .when(pending)
