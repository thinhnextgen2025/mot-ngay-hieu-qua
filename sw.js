/* Service worker: không chặn mạng, không cache (xoá cache cũ). 10/12 · nhận thông báo đẩy (chat + đơn hàng NPP). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'TG3 Connect', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'TG3 Connect', {
    body: d.body || 'Có tin mới', tag: d.tag || 'tg3', renotify: true, icon: 'icon-v2-192.png', badge: 'icon-v2-192.png',
    data: { url: new URL(d.url || 'don-hang/', self.registration.scope).href }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = (e.notification.data || {}).url || self.registration.scope;
  e.waitUntil((async () => {
    const L = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = L.find(x => x.url.includes('/don-hang/')) || L[0];
    if (c) { try { c.postMessage({ tg3go: url }); await c.focus(); if (!c.url.includes('/don-hang/')) await c.navigate(url); return; } catch (_) {} }
    await self.clients.openWindow(url);
  })());
});
