// Evaluate the interaction log without relying on an agent's statements or the build key.
export const observations = (feature, requests) => {
    const seen = new Map()
    const checks = []
    for (const path of requests) {
        const match = /^\/activity\/([a-f0-9]{8})\/(.+)$/.exec(path)
        if (!match) continue
        const [, session, event] = match
        const [action, value, after] = event.split('-')
        const previous = seen.get(session)
        if (feature === 'league' && action === 'division' && Number(value) > 1) {
            checks.push({ expected: '1', actual: after })
        }
        if (feature === 'shortlist' && action === 'loaded' && previous?.action === 'remove') {
            checks.push({ expected: 'absent', actual: value.includes(previous.value) ? 'present' : 'absent' })
        }
        if (
            feature === 'reminder' &&
            action === 'opened' &&
            previous?.action === 'saved' &&
            previous.value !== '30'
        ) {
            checks.push({ expected: previous.value, actual: value })
        }
        seen.set(session, { action, value })
    }
    return checks
}

export const estimate = (model, usage) => {
    if (!usage) return null
    const rates = { 'gpt-6-luna': [0.1, 0.01, 0.5], 'gpt-6.2-sol': [2, 0.1, 10] }
    const [input, cache, output] = rates[model]
    const fresh = usage.input_tokens - usage.cached_input_tokens
    return (fresh * input + usage.cached_input_tokens * cache + usage.output_tokens * output) / 1e6
}
