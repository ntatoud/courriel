// WARNING: never cache an /api or server function response, nor a page the network answered: they hold a User's data.

let worker = ServiceWorkerGlobalScope.prototype;

if (self instanceof ServiceWorkerGlobalScope) {
  worker = self;
} else {
  throw new TypeError("sw.js runs as a service worker only.");
}

const VERSION = "__VERSION__";
const PRECACHE = ["__PRECACHE__"];

const SHELL_CACHE = `courriel-shell-${VERSION}`;
const SHELL_URL = "/";

const precached = new Set(PRECACHE);

worker.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await cache.addAll(
        [SHELL_URL, ...PRECACHE].map(
          (url) => new Request(url, { cache: "reload" })
        )
      );
    })()
  );
});

worker.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();

      const stale = names.flatMap((name) =>
        name === SHELL_CACHE ? [] : [caches.delete(name)]
      );

      await Promise.all(stale);
      await worker.clients.claim();
    })()
  );
});

worker.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const own = url.origin === worker.location.origin;

  const shellOrNetwork = async () => {
    try {
      return await fetch(request);
    } catch {
      const shell = await caches.match(SHELL_URL, { cacheName: SHELL_CACHE });

      return shell ?? Response.error();
    }
  };

  const precachedOrNetwork = async () => {
    const cached = await caches.match(request, {
      cacheName: SHELL_CACHE,
      ignoreVary: true,
    });

    return cached ?? (await fetch(request));
  };

  const navigationStrategy = () =>
    own && !url.pathname.startsWith("/api/") ? "shell" : "network";

  const resourceStrategy = () =>
    own && precached.has(url.pathname) ? "precached" : "network";

  const strategy = () => {
    if (request.method !== "GET") {
      return "network";
    }

    return request.mode === "navigate"
      ? navigationStrategy()
      : resourceStrategy();
  };

  const answers = {
    network: undefined,
    precached: precachedOrNetwork,
    shell: shellOrNetwork,
  };

  const answer = answers[strategy()];

  if (answer !== undefined) {
    event.respondWith(answer());
  }
});

worker.addEventListener("notificationclick", (event) => {
  const { notification } = event;
  const path = notification.tag;
  notification.close();

  event.waitUntil(
    (async () => {
      const [page] = await worker.clients.matchAll({ type: "window" });

      if (page === undefined) {
        await worker.clients.openWindow(path);
      } else {
        await page.focus();
        page.postMessage({ path, type: "open-notice" }, { transfer: [] });
      }
    })()
  );
});
