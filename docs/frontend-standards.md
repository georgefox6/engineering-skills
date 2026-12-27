# React frontend standards

Use these defaults for new projects. Follow the conventions of an existing application and honour explicit project requirements.

Use npm, React, TypeScript, Vite, MUI, React Router with handwritten routes, and TanStack Query for server state. Write API types and request functions by hand. Leave out OpenAPI client generation and generated route trees.

## Initial setup

Start with an accessible placeholder home page, the shared theme, providers, a handwritten route and the shared HTTP client, retry settings and named cache policies. Include the TypeScript, Vite, ESLint, Prettier, testing and coverage configuration described below. Provide `npm run dev`, `npm run build` and `npm run check`. The check should cover formatting, lint, tests with coverage, type checking and production build.

Keep the scaffold free of product features, sample endpoints, authentication and example business data. The FPL examples below illustrate future development decisions. Add forms, resource-specific calls, screens and business logic when a feature requires them. A project that explicitly requires a smaller stack can override these defaults.

Keep a project-local copy of this document in `docs/engineering/frontend-standards.md` under the app. Link to it from the app's `AGENTS.md` alongside the commands to start and verify the app. Preserve existing instructions.

## Where code belongs

| Location | Responsibility | FPL example |
| --- | --- | --- |
| `app/` | Compose routes, providers and layouts, and apply the shared theme | Register the squad builder route |
| `api/<resource>/` | Define the API contract, requests, query options and mutations for a resource | Fetch a player by ID |
| `features/<feature>/` | Implement a user task, including its UI state, components, hooks and helpers | Preview the effect of a transfer on the remaining budget |
| `shared/` | House components, hooks and utilities reused across features | Render the same player summary in the catalogue and squad builder |

Start UI code in the feature that needs it. When a second feature needs the same behaviour, extract the common part into `shared/`. Leave feature-specific actions and state with their owners. A similar appearance alone is a weak reason to couple two components.

For example, the catalogue might show a player card with an **Add to squad** button. If the transfer planner needs the same player details with a **Replace** button, share the player summary and keep each button in its feature.

## Example after a second feature needs the player summary

```text
src/
  app/
    AppProviders.tsx
    AppRouter.tsx
  api/
    apiClient.ts
    cachePolicies.ts
    players/
      playerTypes.ts
      playerApi.ts
      playerQueries.ts
    squads/
      squadTypes.ts
      squadApi.ts
      squadQueries.ts
      squadMutations.ts
  features/
    player-catalogue/
      PlayerCataloguePage.tsx
      PlayerFilters.tsx
      PlayerFilters.test.tsx
    transfer-planner/
      TransferPlannerPage.tsx
      transferPlannerTypes.ts
      calculateRemainingBudget.ts
      calculateRemainingBudget.test.ts
  shared/
    theme.ts
    components/
      PlayerSummary.tsx
      PlayerSummary.test.tsx
```

Create files and subfolders as the implementation grows. Keep unit and component tests beside the code they exercise, using `.test.ts` or `.test.tsx`.

## Styling and formatting

Prefer MUI's `sx` prop for local styles. Keep the palette, typography and component defaults in `src/shared/theme.ts`. Apply the theme in `AppProviders` and reuse it in component tests. For example, use `sx={{ color: 'error.main' }}` for a budget warning so it follows the shared palette.

Use Prettier with four spaces and no trailing semicolons (`tabWidth: 4`, `useTabs: false`, `semi: false`).

## Components and types

Declare components as arrow functions and use named exports consistently across application code. Define props in a named interface alongside the component and destructure them in the parameter list.

```tsx
import { Typography } from '@mui/material'
import type { Player } from '@api/players/playerTypes'

interface PlayerSummaryProps {
    player: Player
}

export const PlayerSummary = ({ player }: PlayerSummaryProps) => (
    <Typography>
        {player.name} · {player.position}
    </Typography>
)
```

Prefer `interface` for object shapes, including API contracts. Use `type` for unions and derived types such as `Pick<Player, 'id' | 'name'>`.

## Imports

Use relative imports within a feature or API resource. Use aliases when crossing those boundaries. Import directly from the defining file and avoid barrel files that re-export a directory's contents.

| From | Example import path | Resolves to |
| --- | --- | --- |
| Player catalogue page | `./PlayerFilters` | `src/features/player-catalogue/PlayerFilters.tsx` |
| Player catalogue page | `@api/players/playerQueries` | `src/api/players/playerQueries.ts` |
| Transfer planner page | `@shared/components/PlayerSummary` | `src/shared/components/PlayerSummary.tsx` |
| App router | `@features/player-catalogue/PlayerCataloguePage` | `src/features/player-catalogue/PlayerCataloguePage.tsx` |

Keep alias resolution consistent across TypeScript, Vite and tests. The `@features` alias lets the app compose features. The same restrictions on imports between features apply to both aliases and relative paths.

## When to extract a component

Read the parent component from top to bottom. Can you tell what each section does in a couple of seconds? Keep straightforward JSX inline. If you have to trace nested conditions, loops or event handlers to understand a section, give it a descriptive name and consider extracting it, even if it appears only once.

Deep nesting is a cue to look closer. Five layers of MUI layout might be easy to scan, while two nested conditions inside a player list might obscure who can be selected. Use judgement instead of a fixed nesting or line limit.

For example, `<TransferSummary />` can make a page easier to read by grouping the outgoing player, replacement, budget change and affordability warning. Keep a simple heading inline. If you have to open several files to understand what the summary displays, consider combining the smaller pieces again.

A small, single-use component can live at the top level of the same file as its parent. Move it to a separate file when that makes the feature easier to navigate.

## When to extract logic

Use a well-named custom hook when a component has to coordinate a business workflow or when several components need the same React behaviour. A single consumer is enough if the hook makes the component easier to follow.

| Transfer planner task | Where it belongs |
| --- | --- |
| Fetch available players | Call `useQuery(playerQueries.list(filters))` directly when the query factory already describes everything needed. |
| Track a proposed transfer, clear a previous selection and reset the draft | Group the related state and actions in `useTransferDraft`. |
| Calculate the remaining budget from the current balance, selling price and purchase price | Use a plain `calculateRemainingBudget` function. The hook can call it and the calculation can be tested without rendering React. |
| Display the proposed change and its effect on the budget | Render `TransferSummary` using the values it receives. |

## Forms and validation

Default to TanStack Form with Zod schemas for form validation. Keep each form's rules with its feature.

Prefer small, reusable MUI field wrappers where they make forms easier to read and behave consistently. For example, a text field wrapper can connect the value, change and blur handlers, and error display. The squad form supplies the label and decides what makes a squad name valid.

Let each project decide when to validate, how to submit and how to handle unsaved changes.

## Where to fetch data

Let an independent component fetch its own data with TanStack Query. When nearby components need the same data, prefer fetching it in their closest common parent and passing each child the values it needs as props.

On the dashboard, `SquadOverview` calls `useQuery(squadQueries.current())` and handles loading, errors and retry for that section. It passes the squad to `SquadSummary` and the players to `SquadPitch`. `UpcomingFixtures` runs its own query so a failed fixtures request leaves the squad visible.

If the only common parent is several levels away and intermediate components would just forward props, let each consumer call the same query options factory directly.

## Query cache policies

Choose a named policy from `api/cachePolicies.ts` in each query options factory. Classify the response by how quickly it can become outdated and how useful it is when the user returns. For example, live points and position names have different requirements even if both come from the players API.

These browser timings are proposals to review against real usage.

| Policy | Example | `staleTime` | `gcTime` |
| --- | --- | --- | --- |
| `volatile` | Live points during a match | 15 seconds | 5 minutes |
| `standard` | Player catalogue | 2 minutes | 10 minutes |
| `reference` | Position names | 1 hour | 2 hours |

`staleTime` controls freshness. Use a separate refresh mechanism if an open screen needs periodic updates. `gcTime` controls how long unused results stay in memory. A small result that changes frequently can still be useful when the user navigates back. Shorten retention for large results or many distinct searches if memory use warrants it.

## Mutations and invalidation

Keep cache changes alongside each mutation in its resource's `mutationOptions` factory. Reuse query keys from the query factories. Identify every query affected by a successful write, including filtered lists and derived results.

Prefer targeted invalidation when the response is partial, empty or could be out of date. Use `setQueryData` for an exact query key only when the server returns the complete, authoritative result for that key and older requests cannot overwrite newer changes. A complete squad response can replace the current squad entry. Still invalidate any transfer and captain recommendations that depend on the squad.

Use `useMutation(squadMutations.update())` and pass screen-specific feedback to `mutate(request, callbacks)`. Spreading the factory options and supplying a new `onSuccess` would overwrite the shared handler. Keep essential cache changes out of per-call callbacks because the component may unmount before the save finishes.

### Optimistic updates

Start with pending feedback and wait for confirmation. Use an optimistic update when it removes a noticeable interruption and failure is easy to recover from. For example, someone scanning a list can keep starring players without waiting for each watchlist request. If a save fails, explain what happened and undo only that change, preserving any newer choices.

Editing a local squad draft already gives immediate feedback. Keep the saved squad unchanged until the server confirms the save.

### Verification scenarios

- Save from two screens, leaving one while the request is pending. Verify that the saved squad and recommendations reflect the change when revisited and unrelated position lookups stay fresh.
- Delay a squad read until after a successful save. Check that the old response cannot restore the previous captain.
- If watchlist updates are optimistic, fail the first of two additions. Verify that the second player stays on the watchlist and the user sees which addition failed.

## Shared API helpers

Use a lightweight wrapper around native Fetch in `api/apiClient.ts`. Centralise the base URL, headers, query parameters, JSON handling and error translation. Handle `204 No Content` without parsing JSON. Keep the helpers independent of React and put endpoint-specific calls in resource files.

For our own APIs, use handwritten interfaces and generic calls. Pass TanStack Query's `signal` through the resource function to Fetch.

```ts
// api/players/playerApi.ts
export const getPlayers = (signal?: AbortSignal) =>
    apiClient.get<Player[]>('/players', { signal })

// api/players/playerQueries.ts
export const playerQueries = {
    list: () =>
        queryOptions({
            ...cachePolicies.standard,
            queryKey: ['players', 'list'],
            queryFn: ({ signal }) => getPlayers(signal),
        }),
}
```

The generic describes the expected response at compile time. Check our own API contracts with integration tests. Use Zod selectively where data needs runtime validation, such as external feeds, imported files or AI recommendations. Read that input as `unknown` and parse it before use.

### Errors and recovery

Check `response.ok` and reject unsuccessful HTTP requests with an `ApiError`. Preserve the HTTP status even when the body is empty or malformed. Read ASP.NET Core `ProblemDetails` and `ValidationProblemDetails` when available, keeping the problem type, error code, field errors and trace ID. Use stable codes or types for decisions. Distinguish network failures, malformed successful responses and cancellations.

Let the component choose how to present the error. Prefer an MUI snackbar for brief feedback. Keep errors visible alongside the affected content when the user needs to act.

| Situation | Expected behaviour |
| --- | --- |
| Saving a squad fails | Preserve the draft and show a snackbar. |
| Captain selection fails validation | Show the message beside the field until corrected. |
| The first player request fails | Show an inline error with **Retry**. Reserve the empty state for a successful response with no matches. |
| A background refresh fails | Keep the last successful data visible and indicate that it may be stale. |
| A query is cancelled | Preserve cancellation and suppress error notifications. |

Let TanStack Query manage retries. Allow at most two automatic retries for transient read failures such as network interruptions and selected 5xx responses. Respect `Retry-After` for rate limits. Skip retries for validation, authentication and permission failures. Disable automatic mutation retries by default.

Test the shared client with Vitest and MSW, including empty responses, validation errors, non-JSON failures and cancellation. For a screen with manual retry, keep the mocked endpoint failing through automatic retries. Verify the inline error, allow the next request to succeed, click **Retry** and check that the result appears.

### Authentication

Keep `$init-ui` independent of authentication providers. Leave sign-in, credentials and session recovery to a separate future `$init-auth` skill. Preserve existing authentication when working in an established application.

## API and UI types

Use explicit resource names in filenames so they are easy to find in an editor.

- `playerTypes.ts` describes the requests and responses the frontend exchanges with the API. A backend database entity can contain fields the API never exposes.
- `playerApi.ts` contains request functions such as `getPlayer(id)`.
- `playerQueries.ts` defines reusable TanStack Query options such as `playerQueries.detail(id)`. Components and prefetching code use the same factory.
- Add `playerMutations.ts` when the application needs to write player data.

Both the catalogue and transfer planner can use `Player` from `playerTypes.ts`. A draft transfer with an outgoing player, a possible replacement and unsaved edits belongs in `features/transfer-planner/transferPlannerTypes.ts`. Keep those temporary fields off the API response type.

## Testing and accessibility

Use Vitest and React Testing Library. Find controls by role and accessible name. Prefer `userEvent.setup()` and await interactions. Reserve `fireEvent` for specific events that [user-event](https://testing-library.com/docs/user-event/intro/) cannot reproduce.

Run axe against meaningful rendered states, such as an open transfer dialog or a form after validation fails. Check keyboard navigation and focus separately. Include browser scans with [Playwright and axe](https://playwright.dev/docs/accessibility-testing) because [axe-core has limited support for JSDOM](https://github.com/dequelabs/axe-core#supported-browsers), including no colour contrast check.

### Property-based testing

Use property-based tests when a business rule must hold across many inputs or sequences of actions. Test pure calculations beside the implementation. Consider Bombadil for stateful browser interactions. For example, after any valid sequence of draft transfers, undoing the last transfer should restore both the previous squad and the remaining budget. Capture both values before the transfer so the expectation is independent of the application's calculation.

Keep exploratory specifications and traces local. Use disposable data, isolate external side effects and set a time limit. Replay a failure from a known state and shorten the sequence while checking that it still shows the same defect. Add a deterministic regression test for a confirmed bug at the simplest reliable level, using Vitest or Playwright.

Keep a browser property in `tests/bombadil/<feature>/` when it protects a stable, important rule across multiple paths. Before keeping it, demonstrate that it catches a known violation and passes on a healthy build. Give each rule a clear name. Isolate UI lookups in small helpers, prefer accessible names or stable test IDs, and report unreadable state separately from a broken business rule.

Document the safe environment, command and time budget in the project's `AGENTS.md` or README. Run browser exploration on demand or on a schedule. A run without a failure does not establish that a particular journey ran. Leave Bombadil out of the initial scaffold and the default `npm run check`.

## Automated checks

The scaffold provides `npm run check` for formatting, lint, tests with coverage, type checking and a production build. [Vitest coverage](https://vitest.dev/config/coverage) includes untested production files and excludes tests, declarations and test support. Minimum coverage is 80% for lines, functions and statements and 75% for branches.

ESLint checks TypeScript with type information, [React Hooks](https://react.dev/reference/eslint-plugin-react-hooks), [JSX accessibility](https://github.com/eslint-community/eslint-plugin-jsx-a11y-x) and, in the standard preset, [TanStack Query](https://tanstack.com/query/latest/docs/eslint/eslint-plugin-query). Both `react-hooks/exhaustive-deps` and `react-hooks/set-state-in-effect` are errors. For example, calculate a filtered player list during render instead of copying it into state in an effect.

### Optional project automation

The scaffold leaves hooks and CI to each project.

- **Pre-commit** — Run Prettier and ESLint on staged files. Use [Vitest related](https://vitest.dev/guide/cli#vitest-related) for affected tests, including their axe checks. Measure runtime before adopting the hook.
- **CI** — Run `npm run check` and add browser accessibility tests for the relevant screens.

### Import boundaries

Enforce these boundaries through linting in generated applications.

| Importing code | Allowed internal dependencies |
| --- | --- |
| `app/` | Application code, features, API and shared code |
| A feature | Its own files, API and shared code |
| `api/` | API code and UI-independent shared utilities |
| `shared/` | Shared code and type-only imports of API contracts |

Check both relative paths and configured aliases. Test the rules with allowed and forbidden imports. For example, the transfer planner can import `api/players/playerQueries.ts` and `shared/components/PlayerSummary.tsx`. An import of `features/player-catalogue/PlayerFilters.tsx` from the transfer planner should fail.
