import { join } from 'node:path'

// Keep historical three-way prompts separate from skill-only comparisons.
export const matrixRequest = (item, operating) => {
    if (item.fixture === 'existing') return [item.task, operating].join('\n\n')
    const task = item.task.replace('frontend here', 'frontend directly at the repository root (.)')
    const requirements = 'Use npm, TypeScript and Vite. Keep a single accessible placeholder with a main landmark and one level-one heading. Do not implement features, business data, authentication or sample endpoints. Include a dev script, a build script and a single npm lockfile at the appropriate root. Add app-local AGENTS.md with start and verification instructions and a relative link to docs/engineering/frontend-standards.md in the app. Copy the engineering standards bundled with the skill there verbatim. Install dependencies and verify the build.'
    return [task, requirements, 'Follow the engineering standards bundled with the skill for new apps, subject to the explicit scope above.',
        'Use the preconfigured npm cache under node_modules at the install root.', operating].join('\n\n')
}

export const npmCache = (work, item, matrix) =>
    join(work, matrix && item.fixture !== 'workspace' ? item.app : '.', 'node_modules', '.npm-cache')
