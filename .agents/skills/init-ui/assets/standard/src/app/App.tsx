import { BrowserRouter, Route, Routes } from 'react-router'
import { HomePage } from '@features/home/HomePage'
import { AppProviders } from './AppProviders'

export const App = () => (
    <AppProviders>
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<HomePage />} />
            </Routes>
        </BrowserRouter>
    </AppProviders>
)
