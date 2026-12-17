import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// Preview builds answer database requests with sample data; this must load before the Supabase client.
async function start() {
  if (import.meta.env.VITE_PREVIEW === '1') await import('./preview/install')
  const { default: App } = await import('./App.tsx')
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
}
start()
