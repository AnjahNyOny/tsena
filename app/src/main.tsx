import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'

// Mises à jour : sur iPhone, l'app installée revient souvent de l'arrière-plan sans
// recharger la page, donc sans chercher de nouvelle version. On vérifie à chaque retour
// au premier plan (et toutes les heures) ; une nouvelle version recharge l'app d'elle-même.
registerSW({
  immediate: true,
  onRegisteredSW(_url, enregistrement) {
    if (!enregistrement) return
    const verifier = () => {
      if (navigator.onLine) void enregistrement.update()
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') verifier()
    })
    setInterval(verifier, 60 * 60 * 1000)
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
