// ControleFácil - Service Worker customizado
// O VitePWA vai injetar o precache manifest em self.__WB_MANIFEST
// Mantemos aqui os listeners de push/notificationclick

self.__WB_MANIFEST;

// Push notification listener
self.addEventListener('push', function (e) {
  const d = e.data ? e.data.json() : { title: 'ControleFácil', body: '' };
  const options = {
    body: d.body || '',
    icon: d.icon || '/icon-192.png',
    badge: d.badge || '/icon-192.png',
    vibrate: [200, 100, 200],
    data: { url: d.url || '/scheduled' },
    requireInteraction: true,
    actions: [
      { action: 'open', title: 'Ver no app' },
      { action: 'close', title: 'Fechar' },
    ],
  };
  e.waitUntil(self.registration.showNotification(d.title, options));
});

// Notification click listener
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  if (e.action === 'close') return;
  const url = e.notification.data ? e.notification.data.url || '/scheduled' : '/scheduled';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        if (clientList[i].url.includes(url) && 'focus' in clientList[i]) {
          return clientList[i].focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});
