const CACHE_NAME = "barbearia-martin-v1";

const ARQUIVOS = [
    "./index.html",
    "./style.css",
    "./app.js",
    "./manifest.json"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(ARQUIVOS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(chaves => Promise.all(
                chaves
                    .filter(chave =>
                        chave.startsWith("barbearia-martin-") &&
                        chave !== CACHE_NAME
                    )
                    .map(chave => caches.delete(chave))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {
    const request = event.request;

    if (request.method !== "GET") return;

    const url = new URL(request.url);

    if (url.origin !== self.location.origin) return;

    const permitido = ARQUIVOS.some(arquivo =>
        new URL(arquivo, self.registration.scope).href === url.href
    );

    if (!permitido) return;

    event.respondWith(
        fetch(request)
            .then(response => {
                if (response.ok) {
                    const copia = response.clone();

                    caches.open(CACHE_NAME)
                        .then(cache => cache.put(request, copia))
                        .catch(() => {});
                }

                return response;
            })
            .catch(async () => {
                const salvo = await caches.match(request);

                return salvo || new Response(
                    "Sem conexão com a internet.",
                    { status: 503 }
                );
            })
    );
});
