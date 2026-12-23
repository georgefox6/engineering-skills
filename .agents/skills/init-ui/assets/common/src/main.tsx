import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'

const root = document.getElementById('root')
if (!root) throw new Error('Missing root element')
export const appRoot = createRoot(root)
appRoot.render(
    <StrictMode>
        <App />
    </StrictMode>,
)
