
const CACHE_NAME = "barbearia-martin-v15";

const ARQUIVOS = [
    "./style.css",
    "./logo.jpg",
    "./icon-192.png",
    "./icon-512.png",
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

                        chave.startsWith(
                            "barbearia-martin-"
                        ) &&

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

    // PAGINAS SEMPRE ATUALIZADAS

    if (request.mode === "navigate") {

        event.respondWith(

            fetch(request, {
                cache: "no-store"
            })

            .catch(() => new Response(

                `<!DOCTYPE html>
                <html lang="pt-BR">
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport"
                    content="width=device-width, initial-scale=1">
                    <title>Sem conexão</title>
                </head>
                <body style="
                    background:#111111;
                    color:#D4B36C;
                    font-family:Arial,sans-serif;
                    text-align:center;
                    padding:40px 20px;
                ">

                    <h1>Barbearia Martin</h1>

                    <h2>Sem conexão com a internet</h2>

                    <p style="color:#FFFFFF">
                        Conecte-se à internet para
                        acessar os agendamentos.
                    </p>

                    <button
                        onclick="location.reload()"
                        style="
                            background:#B08A43;
                            color:#111111;
                            border:none;
                            border-radius:8px;
                            padding:15px 25px;
                            font-weight:bold;
                        ">

                        Tentar novamente

                    </button>

                </body>
                </html>`,

                {
                    status: 503,
                    headers: {
                        "Content-Type":
                            "text/html; charset=UTF-8"
                    }
                }

            ))

        );

        return;

    }

    // JAVASCRIPT SEM CACHE DO SERVICE WORKER

    if (url.pathname.endsWith(".js")) {

        event.respondWith(

            fetch(request, {
                cache: "no-store"
            })

        );

        return;

    }

    // CACHE SOMENTE DE ARQUIVOS VISUAIS

    const permitido = ARQUIVOS.some(arquivo =>

        new URL(
            arquivo,
            self.registration.scope
        ).href === url.href

    );

    if (!permitido) return;

    event.respondWith(

        (async () => {

            const cache = await caches.open(
                CACHE_NAME
            );

            try {

                const resposta = await fetch(
                    request,
                    { cache: "no-cache" }
                );

                if (resposta.ok) {

                    await cache.put(
                        request,
                        resposta.clone()
                    );

                }

                return resposta;

            } catch (erro) {

                const salvo = await cache.match(
                    request
                );

                return salvo || new Response(

                    "Sem conexão com a internet.",

                    { status: 503 }

                );

            }

        })()

    );

});

// FIM SW.JS V1.5
