interface ProblemDetails {
    title?: string
    detail?: string
    type?: string
    code?: string
    traceId?: string
    errors?: Record<string, string[]>
}

export class ApiError extends Error {
    readonly transient: boolean
    constructor(
        readonly kind: 'http' | 'network' | 'invalid',
        readonly status?: number,
        readonly problem?: ProblemDetails,
        readonly retryAfter?: string | null,
    ) {
        super(problem?.title ?? 'Request failed')
        this.transient =
            kind === 'network' || (!retryAfter && [500, 502, 503, 504].includes(status ?? 0))
    }
}

interface RequestOptions extends RequestInit {
    query?: Record<string, string>
}

const request = async <T>(path: string, { query, ...options }: RequestOptions = {}): Promise<T> => {
    const url = new URL('/api' + path, window.location.origin)
    if (query) url.search = new URLSearchParams(query).toString()
    const headers = new Headers(options.headers)
    headers.set('Accept', 'application/json, application/problem+json')
    let response: Response
    try {
        response = await fetch(url, { ...options, headers })
    } catch (error) {
        if (options.signal?.aborted || (error instanceof Error && error.name === 'AbortError'))
            throw error
        throw new ApiError('network')
    }
    if (response.status === 204) return undefined as T
    let data: unknown
    try {
        data = await response.json()
    } catch (error) {
        if (options.signal?.aborted || (error instanceof Error && error.name === 'AbortError'))
            throw error
        if (response.ok) throw new ApiError('invalid', response.status)
    }
    if (!response.ok) {
        const problem = data && typeof data === 'object' ? (data as ProblemDetails) : undefined
        throw new ApiError('http', response.status, problem, response.headers.get('Retry-After'))
    }
    return data as T
}

export const apiClient = {
    get: <T>(path: string, options?: RequestOptions) =>
        request<T>(path, { ...options, method: 'GET' }),
    request,
}
