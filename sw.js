// UoD E-Clearance Service Worker for PWA Installability & Notifications
const SHELL_CACHE = 'uod-eclearance-v2';
const SHELL_ASSETS = [
    '/',
    '/manifest.json',
    '/favicon.png',
    '/assets/icons/icon-192.png',
    '/assets/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then((cache) => cache.addAll(SHELL_ASSETS))
            .catch(() => {})
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

// Network-first fetch handler for same-origin requests (required by Android/Samsung PWA)
self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    if (url.pathname.startsWith('/api/')) return;

    event.respondWith(
        fetch(req)
            .then((res) => {
                if (res && res.ok && res.type === 'basic') {
                    const clone = res.clone();
                    caches.open(SHELL_CACHE).then((cache) => cache.put(req, clone)).catch(() => {});
                }
                return res;
            })
            .catch(() => caches.match(req).then((cached) => cached || (req.mode === 'navigate' ? caches.match('/') : undefined)))
    );
});

// Handle Notification Click (Focus or open dashboard)
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            for (const client of clientList) {
                if (client.url.includes('dashboard') && 'focus' in client) {
                    return client.focus();
                }
            }
            if (self.clients.openWindow) {
                return self.clients.openWindow('/dashboard');
            }
        })
    );
});

// Listen for push notifications from push service
self.addEventListener('push', (event) => {
    let payload = { title: 'E-Clearance Update', body: 'تێنینی یان واژۆیەکا نووی هاتیە لێدان.' };
    if (event.data) {
        try { payload = event.data.json(); } catch (e) { payload.body = event.data.text(); }
    }
    event.waitUntil(
        self.registration.showNotification(payload.title || 'E-Clearance Update', {
            body: payload.body || 'داخوازیا تە هاتە نووکرن.',
            icon: payload.icon || '/assets/icons/icon-192.png',
            badge: '/assets/icons/icon-192.png',
            vibrate: [200, 100, 200, 100, 300],
            tag: 'clearance-push-' + Date.now(),
            renotify: true,
            requireInteraction: true,
            data: { url: '/dashboard' }
        })
    );
});

// Listen for background messages from application thread
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
        const { title, body, icon, tag } = event.data;
        self.registration.showNotification(title, {
            body: body,
            icon: icon || '/assets/icons/icon-192.png',
            badge: '/assets/icons/icon-192.png',
            vibrate: [200, 100, 200, 100, 300],
            tag: tag || 'clearance-notice',
            renotify: true,
            requireInteraction: true,
            data: { url: '/dashboard' }
        });
    }
});
