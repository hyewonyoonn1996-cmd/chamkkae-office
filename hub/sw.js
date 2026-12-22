/* 보담·참깨 통합 워크스페이스 서비스 워커 (범위: /chamkkae-office/hub/)
   - hub/ 안의 파일은 전부 네트워크 우선(network-first) → 항상 최신 대시보드를 불러옵니다.
   - 오프라인일 때만 캐시된 파일(없으면 index.html 셸)을 보여 줍니다.
   - hub/ 밖의 요청(../schedule.json, 하위 앱 iframe, pickle.com·google·jsdelivr 등 외부 도메인)은
     이 스코프 밖이므로 손대지 않습니다. (fetch 핸들러에서도 한 번 더 경로를 확인) */
const CACHE = "chamkkae-hub-v2";
const HUB_PATH = new URL("./", self.location.href).pathname; // "/chamkkae-office/hub/"
const CORE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png",
];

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
      // 이 서비스 워커의 옛 캐시만 지웁니다. 다른 앱(/accounting/, /crm/, /threads/ …) 캐시는 건드리지 않습니다.
      await Promise.all(
        keys
          .filter((key) => key.startsWith("chamkkae-hub-") && key !== CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (request.headers.has("range")) return; // 동영상·부분 요청 등은 그대로 통과

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }

  // 외부 도메인(pickle.com, google, jsdelivr …)은 가로채지 않습니다.
  if (url.origin !== self.location.origin) return;
  // hub/ 스코프 밖(하위 앱 iframe, ../schedule.json, 다른 앱 정적 파일)은 가로채지 않습니다.
  if (!url.pathname.startsWith(HUB_PATH)) return;

  event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response && response.ok && response.type === "basic") {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === "navigate") {
      const shell = await cache.match("./index.html");
      if (shell) return shell;
      const root = await cache.match("./");
      if (root) return root;
    }
    throw err;
  }
}
