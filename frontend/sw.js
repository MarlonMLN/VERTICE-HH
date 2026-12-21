/**
 * Service worker do VÉRTICE (app no PC sem internet, 10/12/2026).
 * Guarda no PC as telas, bibliotecas e fontes do sistema para ele abrir sem internet.
 *  - Arquivos do próprio site: sempre busca a versão nova (cada merge publica na Netlify); sem internet, usa a guardada.
 *  - Bibliotecas e fontes (endereços com versão fixa): usa a guardada; baixa só na primeira vez.
 *  - Banco (Supabase): não passa por aqui; quem cuida é nucleo/offline.js.
 */
const CACHE = "vertice-app-v1";
const CDNS = ["cdn.jsdelivr.net", "cdnjs.cloudflare.com", "fonts.googleapis.com", "fonts.gstatic.com", "unpkg.com"];
// Bibliotecas que as ferramentas carregam só quando usadas (PDF, Word, PowerPoint): guardadas já na instalação.
const EXTRAS = [
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js",
  "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"
];

async function guardarTudo() {
  const c = await caches.open(CACHE);
  const r = await fetch("index.html", { cache: "no-cache" });
  if (!r.ok) return;
  const html = await r.clone().text();
  await c.put("index.html", r);
  const locais = [...html.matchAll(/(?:src|href)="((?!https?:|data:|#)[^"]+)"/g)].map(m => m[1]);
  const externos = [...html.matchAll(/(?:src|href)="(https:\/\/[^"]+)"/g)].map(m => m[1]).filter(u => CDNS.includes(new URL(u).hostname));
  const lista = [...new Set(["./", "manifest.webmanifest", "img/app-192.png", "img/capa-inicio.webp", "img/capa-login-painel.webp", ...locais])];
  await Promise.all(lista.map(u => c.add(new Request(u, { cache: "no-cache" })).catch(() => {})));
  await Promise.all([...new Set([...externos, ...EXTRAS])].map(u => c.add(new Request(u, { mode: "no-cors" })).catch(() => {})));
}
self.addEventListener("install", e => { e.waitUntil(guardarTudo().catch(() => {})); self.skipWaiting(); });
self.addEventListener("message", e => { if (e.data === "ativar") self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

/** Rede primeiro (com limite de tempo para internet ruim); sem rede, a cópia guardada. */
async function redePrimeiro(req) {
  const c = await caches.open(CACHE);
  try {
    const r = await Promise.race([fetch(req), new Promise((_, n) => setTimeout(() => n(new Error("lenta")), 8000))]);
    if (r.ok && r.type === "basic") { c.put(req, r.clone()); return r; }
    // Erro do servidor ou da rede da empresa (proxy): se houver cópia guardada, vale a cópia.
    return (await c.match(req, { ignoreSearch: true })) || r;
  } catch (e) {
    const g = await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" ? await c.match("index.html") : null);
    if (g) return g;
    throw e;
  }
}
async function guardadoPrimeiro(req) {
  const c = await caches.open(CACHE);
  const g = await c.match(req, { ignoreVary: true }) || await c.match(req.url, { ignoreVary: true });
  if (g) return g;
  const r = await fetch(req);
  if (r.ok || r.type === "opaque") c.put(req, r.clone());
  return r;
}
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) return e.respondWith(redePrimeiro(req));
  if (CDNS.includes(u.hostname)) return e.respondWith(guardadoPrimeiro(req));
});
