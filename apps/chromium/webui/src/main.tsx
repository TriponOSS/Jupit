import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@jupit/ui/tokens.css'
import '@jupit/ui/components.css'
import './styles.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
