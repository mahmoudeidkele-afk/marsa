/* ============================================================
   Marsa — service worker (offline shell)
   بيخزّن كل ملفات التطبيق على الجهاز أول مرة، وبعدها بيفتح من
   غير نت. الملفات الصوتية الخارجية مش بتتخزن (بتتسمع من النت).
   غيّر VERSION لو غيّرت أي ملف عشان التحديث ينزل للناس.
   ============================================================ */
const VERSION = "3.9.9";
const CACHE = "marsa-shell-" + VERSION;

const PRECACHE = [
  "./index.html",
  "./manifest.webmanifest",
  "./css/art.css",
  "./css/base.css",
  "./css/components.css",
  "./css/content.css",
  "./css/daily.css",
  "./css/finish.css",
  "./css/fonts.css",
  "./css/lab.css",
  "./css/layout.css",
  "./css/life.css",
  "./css/pages.css",
  "./css/persona.css",
  "./css/polish.css",
  "./css/responsive.css",
  "./css/spaces.css",
  "./css/theme.css",
  "./css/today.css",
  "./css/v3.css",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon.svg",
  "./assets/fonts/amiri-400-normal.woff2",
  "./assets/fonts/amiri-700-normal.woff2",
  "./assets/fonts/amiri-quran-400-normal.woff2",
  "./assets/fonts/aref-ruqaa-400-normal.woff2",
  "./assets/fonts/aref-ruqaa-700-normal.woff2",
  "./assets/fonts/tajawal-400-normal.woff2",
  "./assets/fonts/tajawal-500-normal.woff2",
  "./assets/fonts/tajawal-700-normal.woff2",
  "./assets/fonts/tajawal-800-normal.woff2",
  "./assets/images/fashion-abaya.jpg",
  "./assets/images/fashion-beige.jpg",
  "./assets/images/fashion-details.jpg",
  "./assets/images/fashion-hijab-white.jpg",
  "./assets/images/fashion-jewelry.jpg",
  "./assets/images/fashion-neutral.jpg",
  "./assets/images/sea-beach.jpg",
  "./assets/images/sea-diving.jpg",
  "./assets/images/sea-palms.jpg",
  "./assets/images/sea-positano.jpg",
  "./assets/images/sea-sail.jpg",
  "./assets/images/sea-santorini.jpg",
  "./assets/images/sea-waves.jpg",
  "./assets/images/travel-road.jpg",
  "./js/ai-chat.js",
  "./js/ai-config.js",
  "./js/ai.js",
  "./js/alarm.js",
  "./js/app.js",
  "./js/audio.js",
  "./js/you.js",
  "./js/background.js",
  "./js/backup.js",
  "./js/content-db.js",
  "./js/content.js",
  "./js/cycle.js",
  "./js/daily.js",
  "./js/data.js",
  "./js/decor.js",
  "./js/emergency.js",
  "./js/fashion-studio.js",
  "./js/fashion.js",
  "./js/finance.js",
  "./js/first-aid.js",
  "./js/focus.js",
  "./js/girls.js",
  "./js/glossary-data.js",
  "./js/glossary.js",
  "./js/home.js",
  "./js/install.js",
  "./js/life-data.js",
  "./js/life-store.js",
  "./js/life.js",
  "./js/marriage-data.js",
  "./js/medical.js",
  "./js/memorial.js",
  "./js/native.js",
  "./js/novels.js",
  "./js/nursing-tools.js",
  "./js/nursing.js",
  "./js/prayer.js",
  "./js/productivity.js",
  "./js/profile.js",
  "./js/quick-exit.js",
  "./js/quicknote.js",
  "./js/quran-data.js",
  "./js/quran-index.js",
  "./js/quran.js",
  "./js/reader.js",
  "./js/reminders.js",
  "./js/safe-trip.js",
  "./js/safety.js",
  "./js/sea.js",
  "./js/security.js",
  "./js/spaces.js",
  "./js/store.js",
  "./js/theme.js",
  "./js/today.js",
  "./js/ui.js",
  "./js/welcome.js",
  "./js/wellbeing.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE).catch(() => null))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // الصوت والمصادر الخارجية بتمشي على النت

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put("./index.html", copy)).catch(() => null);
          return response;
        })
        .catch(() => caches.match("./index.html").then((hit) => hit || caches.match(request)))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => hit || caches.match(request, { ignoreSearch: true })).then((hit) => {
      if (hit) {
        fetch(request)
          .then((response) => {
            if (response && response.ok) caches.open(CACHE).then((cache) => cache.put(request, response)).catch(() => null);
          })
          .catch(() => null);
        return hit;
      }
      return fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => null);
          }
          return response;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});

/* إشعارات المنبه من الصفحة */
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "marsa-notify") return;
  event.waitUntil(
    self.registration.showNotification(data.title || "مَرْسَى", {
      body: data.body || "",
      icon: "./assets/icon-192.png",
      badge: "./assets/icon-192.png",
      tag: "marsa-alarm",
      renotify: true
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((list) => {
      const open = list.find((client) => "focus" in client);
      if (open) return open.focus();
      return self.clients.openWindow("./#/life");
    })
  );
});
