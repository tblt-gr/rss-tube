import '@/stores/theme-store'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './lib/i18n.js'
import App from './App.js'

const root = document.getElementById('root')
if (!root) throw new Error('Root element not found')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
