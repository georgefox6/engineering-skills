export const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

export const required = value => {
    if (typeof value !== 'string' || !value.trim()) throw Error('Expected non-empty text')
    return value
}

export const mediaName = (file, kind) => {
    const allowed = kind === 'video' ? /\.webm$/i : /\.(png|jpe?g|webp)$/i
    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(required(file)) || !allowed.test(file)) {
        throw Error('Use a local ' + kind + ' filename without folders or spaces')
    }
    return file
}
