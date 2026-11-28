// Monkey Quest - React entry point
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { initSoundManager } from './audio/soundManager.js'
import { applyTheme, savedTheme } from './services/themes.js'

applyTheme(savedTheme()) // show the last used theme straight away, even before login
initSoundManager()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
