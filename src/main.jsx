import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles/vendor.css'
import './styles/index.scss'
import App from './App.jsx'

if (import.meta.env.MODE === 'android') {
  const nativeApp = window.Capacitor?.Plugins?.App
  nativeApp?.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else nativeApp.exitApp()
  })
} else if ('serviceWorker' in navigator) {
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return
    reloading = true
    window.location.reload()
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
)
