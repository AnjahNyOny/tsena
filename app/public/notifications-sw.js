// Notifications de Tsena, ajoutées au service worker généré (vite.config.ts, workbox.importScripts).
// Le rappel des courses est envoyé par la fonction Edge « rappel-courses ».

self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data ? event.data.json() : {}
  } catch {
    message = { corps: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(message.titre || 'Tsena', {
      body: message.corps || '',
      icon: '/pwa-192x192.png',
      tag: 'rappel-courses',
      data: { url: message.url || '/' },
    }),
  )
})

// Toucher la notification ouvre l'app sur l'onglet demandé (Vérifier pour le rappel).
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const adresse = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin)
  const onglet = adresse.searchParams.get('onglet')
  event.waitUntil(
    (async () => {
      const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const fenetre of fenetres) {
        if (new URL(fenetre.url).origin === self.location.origin && 'focus' in fenetre) {
          await fenetre.focus()
          if (onglet) fenetre.postMessage({ type: 'ouvrir-onglet', onglet })
          return
        }
      }
      await self.clients.openWindow(adresse.href)
    })(),
  )
})
