import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles/vendor.css'
import './styles/index.scss'
import App from './App.jsx'

// Mobile toolbars and the keyboard can reduce the visible area without resizing the layout viewport.
const viewport = window.visualViewport
function fitVisibleHeight() {
  if (viewport && viewport.scale !== 1) return
  const height = viewport?.height || window.innerHeight
  if (height > 0) document.documentElement.style.setProperty('--visible-height', height + 'px')
}
fitVisibleHeight()
viewport?.addEventListener('resize', fitVisibleHeight)
window.addEventListener('resize', fitVisibleHeight)
window.addEventListener('pageshow', fitVisibleHeight)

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
