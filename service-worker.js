const CACHE_NAME = 'physiyoga-v11';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './about.html',
    './services.html',
    './blog.html',
    './education.html',
    './testimonials.html',
    './contact.html',
    './styles.css',
    './modal.css',
    './carousel.css',
    './script.js',
    './manifest.json',
    './images/logo_icon.png'
];

// Install Event
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
    self.skipWaiting(); // Force the waiting service worker to become active immediately
});

// Activate Event (Cleanup old caches)
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    if (cache !== CACHE_NAME) {
                        return caches.delete(cache);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

// Fetch Event (Network-First with Cache Fallback for public static pages only)
self.addEventListener('fetch', (event) => {
    // Only handle same-origin GET requests
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin) return;

    // Never intercept SPA dashboard, consent form, login, or admin routes
    if (
        url.pathname === '/dashboard' ||
        url.pathname.startsWith('/dashboard/') ||
        url.pathname === '/consent' ||
        url.pathname.startsWith('/consent/') ||
        url.pathname === '/consent_form.html' ||
        url.pathname === '/admin.html' ||
        url.pathname === '/login.html'
    ) {
        return;
    }

    event.respondWith(
        fetch(event.request)
            .then((response) => {
                if (response && response.status === 200 && response.type === 'basic') {
                    const responseToCache = response.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseToCache);
                    });
                }
                return response;
            })
            .catch(() => {
                return caches.match(event.request);
            })
    );
});
