export const retryRead = (count: number, error: Error) =>
    count < 2 && 'transient' in error && error.transient === true
