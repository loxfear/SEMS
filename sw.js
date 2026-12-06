// Mind the Neighbours service worker: only for push notifications (it doesn't cache anything; updates work as before).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Mind the Neighbours', { body: d.body || '', tag: d.tag, renotify: !!d.tag }));
});

// Tapping one opens the game (or brings it to the front if it's already open).
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of open) if ('focus' in c) return c.focus();
    return self.clients.openWindow(self.registration.scope);
  })());
});
