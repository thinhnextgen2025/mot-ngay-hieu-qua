/* Service worker tối giản: chỉ để cài được app vào màn hình chính.
   KHÔNG lưu cache gì (luôn lấy từ mạng) để không bao giờ hiện số cũ. */
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return; // dữ liệu, ảnh, data.enc: để trình duyệt tự lấy từ mạng
  e.respondWith(fetch(e.request, {cache: 'no-store'}).catch(() =>
    new Response('<meta charset="utf-8"><body style="font-family:system-ui;text-align:center;padding:20vh 16px;color:#0B4A28"><h2>Chưa có mạng</h2><p>Kết nối mạng rồi mở lại app.</p></body>',
      {headers: {'Content-Type': 'text/html; charset=utf-8'}})));
});
