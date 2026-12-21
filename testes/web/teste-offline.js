/**
 * Teste do VÉRTICE sem internet (app no PC, nucleo/offline.js + sw.js), com um Supabase de mentira:
 * entra com internet, salva sem internet, reabre sem internet e confere que, quando a internet volta, só entra o que o
 * sistema ainda não tinha (regra "Samsung Notes": nada do sistema é sobrescrito nem volta depois de excluído).
 *
 * Uso:  PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS=1 node testes/web/teste-offline.js caminho/supabase.js
 *   (supabase.js = dist/umd/supabase.js do pacote @supabase/supabase-js@2.49.4; precisa de python3 para o servidor local)
 */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const FRONT = path.resolve(__dirname, "../../frontend"), SITE = "http://localhost:8123/", SUPA = "https://mfjfitzmjfvqwqsiglmw.supabase.co";
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const JWT = b64({ alg: "HS256" }) + "." + b64({ sub: "U1", role: "authenticated", exp: Math.floor(Date.now() / 1000) + 7200 }) + ".x";
const user = { id: "U1", email: "m@x.com", aud: "authenticated", role: "authenticated" };
const sem = (linhas) => ({ id: "W1", inicio: "2026-12-07", semana: 50, usuario_id: "U1", atualizado_em: "2026-12-09T10:00:00Z", dados: { inicio: "2026-12-07", semana: 50, revisao: "r1", linhas } });
const db = {
  perfis: [{ id: "U1", nome: "MARLON", email: "m@x.com", papel: "admin", ativo: true }],
  programacoes_campo: [sem([
    { t: "a", id: "A", atividade: "Montar", real: [0, 0, 0, 0, 0, 0, 0], prog: [1, 1, 1, 1, 1, 0, 0], obs: "" },
    { t: "a", id: "B", atividade: "Soldar", real: [0, 0, 0, 0, 0, 0, 0], prog: [1, 1, 1, 1, 1, 0, 0], obs: "texto sistema" },
    { t: "a", id: "C", atividade: "Pintar", real: [0, 0, 0, 0, 0, 0, 0], prog: [1, 1, 1, 1, 1, 0, 0], obs: "" }])],
  sala_guerra: [{ id: "Y", titulo: "Ação Y", status: "aberta", responsavel: "" }]
};
let offline = false, log = [];
function filtrar(rows, sp) {
  let r = rows;
  for (const [k, v] of sp) if (v.startsWith("eq.")) r = r.filter(x => String(x[k]) === v.slice(3));
  return r;
}
async function supa(route) {
  const req = route.request(), u = new URL(req.url()), m = req.method();
  if (offline) return route.abort("internetdisconnected");
  const json = (o, s = 200) => route.fulfill({ status: s, contentType: "application/json", body: JSON.stringify(o), headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" } });
  if (m === "OPTIONS") return json({});
  if (u.pathname.startsWith("/auth/v1/token")) return json({ access_token: JWT, refresh_token: "rt", token_type: "bearer", expires_in: 7200, expires_at: Math.floor(Date.now() / 1000) + 7200, user });
  if (u.pathname === "/auth/v1/user") return json(user);
  if (u.pathname.startsWith("/auth/v1/")) return json({});
  if (u.pathname.startsWith("/rest/v1/rpc/")) return json({ message: "nao existe" }, 404);
  if (!u.pathname.startsWith("/rest/v1/")) return json({}, 404);
  const t = u.pathname.slice(9), rows = db[t] = db[t] || [];
  const h = req.headers(), body = req.postData() ? JSON.parse(req.postData()) : null;
  if (m === "GET") {
    let r = filtrar(rows, u.searchParams);
    const off = Number(u.searchParams.get("offset") || 0), lim = Number(u.searchParams.get("limit") || 1e9); r = r.slice(off, off + lim);
    if (/object/.test(h.accept || "")) return r.length ? json(r[0]) : json({ message: "0 rows", code: "PGRST116" }, 406);
    return json(r);
  }
  log.push(m + " " + t + u.search + " " + (req.postData() || "").slice(0, 300));
  if (m === "POST") {
    const pk = (u.searchParams.get("on_conflict") || "id").split(",");
    for (const l of Array.isArray(body) ? body : [body]) {
      const i = rows.findIndex(x => pk.every(c => String(x[c]) === String(l[c])));
      if (i >= 0) { if (/ignore-duplicates/.test(h.prefer || "")) continue; if (/merge-duplicates/.test(h.prefer || "")) rows[i] = { ...rows[i], ...l }; else return json({ message: "duplicate" }, 409); }
      else rows.push(l);
    }
    return json([], 201);
  }
  if (m === "PATCH") { filtrar(rows, u.searchParams).forEach(x => Object.assign(x, body)); return json([], 200); }
  if (m === "DELETE") { const f = filtrar(rows, u.searchParams); db[t] = rows.filter(x => !f.includes(x)); return json([], 200); }
}
const tipos = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp" };
const servidor = require("child_process").spawn("python3", ["-m", "http.server", "8123", "-b", "127.0.0.1", "-d", FRONT], { stdio: "ignore" });
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ viewport: { width: 1400, height: 850 }, serviceWorkers: "allow" });
  await ctx.route("**/*", async route => {
    const url = route.request().url();
    if (url.startsWith(SUPA)) return supa(route);
    if (offline) return route.abort("internetdisconnected");
    if (url.startsWith(SITE)) return route.continue();
    if (url.includes("supabase-js")) return route.fulfill({ status: 200, contentType: "application/javascript", body: fs.readFileSync(process.argv[2]), headers: { "access-control-allow-origin": "*" } });
    return route.fulfill({ status: 200, contentType: url.endsWith(".css") || url.includes("fonts.googleapis") ? "text/css" : "application/javascript", body: "" });
  });
  const pg = await ctx.newPage(); const erros = [];
  pg.on("pageerror", e => erros.push(e.message));
  await pg.goto(SITE);
  await pg.waitForTimeout(1500);
  await pg.evaluate(async () => { const { error } = await sb.auth.signInWithPassword({ email: "m@x.com", password: "123456" }); if (error) throw error; await carregarPerfil(); });
  await pg.evaluate(() => navigator.serviceWorker.register("sw.js"));
  await pg.evaluate(() => navigator.serviceWorker.ready);
  await pg.waitForTimeout(2500);
  // No teste a CDN real é bloqueada: põe a biblioteca do Supabase no cache do app (como ficaria com internet de verdade).
  await pg.evaluate(async () => { const u = document.querySelector('script[src*="supabase-js"]').src; const c = await caches.open("vertice-app-v1"); await c.put(u, await fetch(u)); });
  const ok = (c, t) => { console.log((c ? "✓ " : "✗ ") + t); if (!c) process.exitCode = 1; };
  ok(await pg.evaluate(() => !!estado.dados && estado.dados.programacoes.length === 1), "abriu online com a programação");
  ok(await pg.evaluate(() => !!navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true)), "service worker ativo");

  // ---------------- sem internet
  offline = true; servidor.kill();
  const r = await pg.evaluate(async () => {
    const out = {};
    const { data } = await sb.from("programacoes_campo").select("*").eq("id", "W1");
    const w = JSON.parse(JSON.stringify(data[0]));
    w.dados.linhas[0].real[0] = 5;                 // A: REAL do dia vazio -> entra
    w.dados.linhas[1].obs = "texto pc";            // B: sistema já tem obs -> não entra
    w.dados.linhas[2].obs = "obs C pc";            // C: sistema vai excluir C -> não volta
    w.dados.linhas.splice(1, 0, { t: "a", id: "N", atividade: "Nova offline", real: [2, 0, 0, 0, 0, 0, 0], prog: [1, 0, 0, 0, 0, 0, 0], obs: "" });
    w.dados.rev_base = "r1"; w.dados.revisao = "rPC";
    out.up = (await sb.from("programacoes_campo").upsert(w)).error?.message || "ok";
    out.ins = (await sb.from("sala_guerra").insert({ id: "X", titulo: "Ação nova offline", status: "aberta" })).error?.message || "ok";
    out.upd = (await sb.from("sala_guerra").update({ status: "fechada", responsavel: "Ray" }).eq("id", "Y")).error?.message || "ok";
    out.del = (await sb.from("sala_guerra").delete().eq("id", "Y")).error?.message || "ok";
    const l = await sb.from("sala_guerra").select("*");
    out.lista = l.data; out.fila = OFF.fila.length; out.semRede = OFF.semRede;
    out.status = document.getElementById("latOffline")?.innerHTML;
    return out;
  });
  console.log(JSON.stringify(r));
  ok(r.up === "ok" && r.ins === "ok" && r.upd === "ok", "gravações sem internet aceitas");
  ok(/excluir só com conexão/.test(r.del), "excluir sem internet bloqueado");
  ok(r.lista.some(x => x.id === "X") && r.lista.find(x => x.id === "Y").status === "fechada", "leitura sem internet mostra o que foi salvo no PC");
  ok(r.fila === 3 && /Sem internet/.test(r.status), "fila com 3 e aviso Sem internet na barra");

  // reabrir o app sem internet
  await pg.reload(); await pg.waitForTimeout(3000);
  const re = await pg.evaluate(() => ({ perfil: estado.perfil?.nome, semanas: estado.dados?.programacoes?.length, real: estado.dados?.programacoes?.[0]?.dados?.linhas?.find(l => l.id === "A")?.real?.[0] }));
  console.log(JSON.stringify(re));
  ok(re.perfil === "MARLON" && re.semanas === 1 && re.real === 5, "reabriu SEM internet, já com o que foi salvo no PC");

  // enquanto isso, o sistema muda
  db.programacoes_campo[0].dados.linhas = db.programacoes_campo[0].dados.linhas.filter(l => l.id !== "C");
  db.programacoes_campo[0].dados.linhas[0].real[1] = 3;
  db.programacoes_campo[0].dados.revisao = "r2";
  db.sala_guerra[0].status = "em andamento";

  // ---------------- internet volta
  offline = false; log = [];
  await pg.evaluate(() => OFF.enviarFila());
  await pg.waitForTimeout(1500);
  const w = db.programacoes_campo[0].dados, y = db.sala_guerra.find(x => x.id === "Y");
  console.log(JSON.stringify(w.linhas.map(l => [l.id, l.real.join(""), l.obs])), JSON.stringify(db.sala_guerra));
  console.log(log.join("\n"));
  ok(w.linhas.find(l => l.id === "A").real.join(",") === "5,3,0,0,0,0,0", "A: REAL do PC entrou e o do sistema ficou");
  ok(w.linhas.find(l => l.id === "B").obs === "texto sistema", "B: texto do sistema não foi sobrescrito");
  ok(!w.linhas.some(l => l.id === "C"), "C: excluída no sistema não voltou");
  ok(w.linhas.map(l => l.id).join("") === "ANB", "N: atividade nova entrou na posição certa");
  ok(w.revisao === "r2", "revisão do sistema mantida");
  ok(db.sala_guerra.some(x => x.id === "X"), "X: ação criada sem internet entrou");
  ok(y.status === "em andamento" && y.responsavel === "Ray", "Y: status do sistema mantido, responsável vazio preenchido");
  ok(await pg.evaluate(() => OFF.fila.length) === 0, "fila vazia");
  ok(!erros.length, "sem erros de JavaScript " + erros.join(" | "));
  await nav.close();
})();
