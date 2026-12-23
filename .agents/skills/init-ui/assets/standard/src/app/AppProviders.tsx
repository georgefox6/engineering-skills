import { useState, type PropsWithChildren } from 'react'
import { CssBaseline, ThemeProvider } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { theme } from '@shared/theme'
import { retryRead } from '@api/retryRead'

export const AppProviders = ({ children }: PropsWithChildren) => {
    const [client] = useState(
        () =>
            new QueryClient({
                defaultOptions: { queries: { retry: retryRead }, mutations: { retry: false } },
            }),
    )
    return (
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <QueryClientProvider client={client}>{children}</QueryClientProvider>
        </ThemeProvider>
    )
}
