/* 참깨 비서실 서비스 워커
   - 정적 파일(아이콘, 매니페스트 등)은 캐시 우선으로 빠르게 보여 줍니다.
   - index.html과 schedule.json은 네트워크 우선이라, 아침에 schedule.json만 갱신해 푸시해도
     다음 접속에 바로 최신 일정이 보입니다. (오프라인일 때만 캐시로 대체) */
const CACHE = "chamkkae-office-v1";
const CORE = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./assets/hero-room.jpg", "./assets/ck-mask.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        CORE.map((url) => cache.add(new Request(url, { cache: "reload" })).catch(() => {}))
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // 이 서비스 워커의 옛 캐시만 지웁니다. /accounting/·/crm/ 하위 앱 캐시는 건드리지 않습니다.
      await Promise.all(
        keys
          .filter((key) => key.startsWith("chamkkae-office-") && key !== CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  const isDocument =
    request.mode === "navigate" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("/index.html");
  const isSchedule = url.pathname.endsWith("/schedule.json");

  event.respondWith(isDocument || isSchedule ? networkFirst(request) : cacheFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === "navigate") {
      const shell = await cache.match("./index.html");
      if (shell) return shell;
    }
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) cache.put(request, response.clone());
  return response;
}
