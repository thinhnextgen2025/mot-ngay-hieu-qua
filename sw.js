/* Service worker trống: thay bản cũ (bản cũ giữ cache trang). Không chặn mạng, chỉ xoá cache cũ một lần. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) await caches.delete(k); await self.clients.claim(); })()));
