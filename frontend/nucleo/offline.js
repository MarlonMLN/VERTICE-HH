/**
 * VÉRTICE no PC sem internet (pedido do MARLON, 10/12/2026: "quero que ele funcione de forma off line no pc também").
 *
 * O site vira um aplicativo instalável no PC (Edge ou Chrome › Instalar VÉRTICE): ícone na área de trabalho e no menu
 * Iniciar, abre em janela própria e funciona sem internet.
 *
 *  1) O próprio sistema (telas, bibliotecas, fontes) fica guardado no PC pelo sw.js (service worker).
 *  2) Toda leitura do banco que deu certo fica guardada no PC (IndexedDB "vertice-offline"). Sem internet, as telas
 *     abrem com a última cópia guardada desta conta e desta obra.
 *  3) Gravação feita sem internet fica numa fila no PC e aparece na tela como se tivesse sido salva. Quando a internet
 *     volta, a fila sobe sozinha seguindo a MESMA REGRA do tablet (pedido do MARLON, 10/12/2026, "igual ao Samsung
 *     Notes"): o que foi feito sem internet só ENTRA onde o sistema ainda não tem a informação. Nunca sobrescreve:
 *       - linha que não existe no sistema (criada sem internet) entra inteira;
 *       - linha que existe: só os campos vazios no sistema são preenchidos (texto vazio, 0, lista vazia);
 *       - listas dentro da linha (ex.: atividades da semana): itens novos entram, os do sistema ficam como estão;
 *       - linha ou item que o sistema excluiu enquanto o PC estava sem internet NÃO volta;
 *       - excluir sem internet não é permitido (só o que foi criado sem internet e ainda não subiu).
 *
 * Funciona em qualquer ferramenta, porque fica entre o sistema e o banco (fetch do cliente Supabase), sem mexer nelas.
 */
const OFF = (() => {
  const fetchNativo = window.fetch.bind(window);
  const BANCO = "vertice-offline";
  // Funções do banco que só leem: sem internet devolvem a última resposta guardada. As outras pedem conexão.
  const RPC_LEITURA = new Set(["minhas_obras", "minha_licenca", "saas_painel", "saas_empresas", "saas_empresa"]);
  const PARAMS_FORA = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
  let semRede = false, fila = [], falhas = [], enviando = false, promptInstalar = null;

  // ---------------------------------------------------------------- IndexedDB
  let dbP = null;
  function db() {
    if (!dbP) dbP = new Promise((ok, falha) => {
      const r = indexedDB.open(BANCO, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore("leituras", { keyPath: "chave" }).createIndex("tabela", "tabela");
        d.createObjectStore("info");
      };
      r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error);
    });
    return dbP;
  }
  const pedido = r => new Promise((ok, falha) => { r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
  async function loja(nome, modo = "readonly") { return (await db()).transaction(nome, modo).objectStore(nome); }
  const ler = async (nome, chave) => pedido((await loja(nome)).get(chave));
  const gravar = async (nome, valor, chave) => pedido((await loja(nome, "readwrite")).put(valor, chave));

  // ---------------------------------------------------------------- Conta e obra desta leitura/gravação
  function jwtSub(h) {
    const a = h.get("authorization") || ""; const t = a.replace(/^Bearer\s+/i, "").split(".")[1];
    if (!t) return "";
    try { return JSON.parse(atob(t.replace(/-/g, "+").replace(/_/g, "/"))).sub || ""; } catch (e) { return ""; }
  }
  function usuarioDe(h) {
    const sub = jwtSub(h);
    if (sub) { try { localStorage.setItem("vertice_off_uid", sub); } catch (e) {} return sub; }
    try { return localStorage.getItem("vertice_off_uid") || ""; } catch (e) { return ""; }
  }
  const ehFalhaRede = e => e && e.name === "TypeError";
  function marcarRede(ok) {
    if (semRede === !ok) return;
    semRede = !ok;
    desenharStatus();
    if (typeof aviso === "function" && estadoLogado()) aviso(ok ? "Internet de volta." : "Sem internet: o VÉRTICE continua funcionando com os dados guardados neste PC. O que você salvar sobe quando a internet voltar.");
    if (ok) setTimeout(enviarFila, 1500);
  }
  const estadoLogado = () => typeof estado !== "undefined" && !!estado.perfil;
  const resposta = (corpo, status = 200, tipo = "application/json") =>
    new Response(status === 204 ? null : corpo, { status, headers: { "content-type": tipo } });
  const respostaErro = msg => resposta(JSON.stringify({ message: msg, code: "VERTICE_OFFLINE", details: "", hint: "" }), 503);

  // ---------------------------------------------------------------- Filtros simples (coluna=eq.valor)
  function filtrosDe(u) {
    const f = {}; let complexo = false;
    u.searchParams.forEach((v, k) => {
      if (PARAMS_FORA.has(k)) return;
      if (v.startsWith("eq.")) f[k] = v.slice(3); else complexo = true;
    });
    return { f, complexo };
  }
  const passa = (linha, f) => Object.entries(f).every(([k, v]) => linha && String(linha[k]) === v);
  const chavePk = (linha, pk) => pk.every(c => linha && linha[c] != null && linha[c] !== "") ? JSON.stringify(pk.map(c => String(linha[c]))) : null;

  // ---------------------------------------------------------------- Fila (gravações feitas sem internet)
  async function carregarFila() {
    try { fila = (await ler("info", "fila")) || []; falhas = (await ler("info", "falhas")) || []; } catch (e) {}
    return fila;
  }
  async function salvarFila() { try { await gravar("info", fila, "fila"); await gravar("info", falhas, "falhas"); } catch (e) {} desenharStatus(); }

  /** Linha como o PC a conhecia antes de ficar sem internet (última leitura guardada), para saber o que mudou aqui. */
  async function baseDaLinha(tabela, uid, obra, pk, chave) {
    try {
      const todas = await pedido((await loja("leituras")).index("tabela").getAll(tabela));
      for (const g of todas) {
        if (g.uid !== uid || g.obra !== obra) continue;
        let corpo; try { corpo = JSON.parse(g.corpo); } catch (e) { continue; }
        const lista = Array.isArray(corpo) ? corpo : [corpo];
        const achada = lista.find(l => chavePk(l, pk) === chave);
        if (achada) return achada;
      }
    } catch (e) {}
    return null;
  }

  async function guardarEscrita(metodo, u, h, corpoTexto) {
    await carregarFila();
    const tabela = decodeURIComponent(u.pathname.slice("/rest/v1/".length));
    const uid = usuarioDe(h), obra = h.get("x-obra") || "";
    const unico = /vnd\.pgrst\.object/.test(h.get("accept") || "");
    const devolve = (linhas, status = 201) => /return=representation/.test(h.get("prefer") || "")
      ? resposta(JSON.stringify(unico ? (linhas[0] ?? null) : linhas), status) : resposta(null, 204);
    const { f } = filtrosDe(u);
    const mesmas = i => i.tabela === tabela && i.uid === uid && i.obra === obra;

    if (metodo === "DELETE") {
      // Só sai da fila o que foi criado sem internet e ainda não subiu; o resto precisa de conexão.
      const antes = fila.length;
      fila = fila.filter(i => !(mesmas(i) && i.tipo === "linha" && !i.base && Object.keys(f).length && passa(i.linha, f)));
      if (fila.length < antes) { await salvarFila(); return resposta(null, 204); }
      return respostaErro("Sem internet: excluir só com conexão. Nada foi excluído.");
    }
    let corpo = null; try { corpo = corpoTexto ? JSON.parse(corpoTexto) : null; } catch (e) {}
    if (!corpo) return respostaErro("Sem internet: esta gravação precisa de conexão.");

    if (metodo === "PATCH") {
      // Alteração numa linha criada sem internet: entra direto nela.
      const nova = Object.keys(f).length && fila.find(i => mesmas(i) && i.tipo === "linha" && passa(i.linha, f));
      if (nova) { Object.assign(nova.linha, corpo); await salvarFila(); return devolve([nova.linha], 200); }
      const busca = [...u.searchParams].filter(([k]) => !PARAMS_FORA.has(k)).map(([k, v]) => k + "=" + v).sort().join("&");
      if (!busca) return respostaErro("Sem internet: esta gravação precisa de conexão.");
      const ja = fila.find(i => mesmas(i) && i.tipo === "patch" && i.busca === busca);
      if (ja) Object.assign(ja.corpo, corpo);
      else {
        const bases = f.id ? [await baseDaLinha(tabela, uid, obra, ["id"], JSON.stringify([f.id]))].filter(Boolean) : [];
        fila.push({ tipo: "patch", tabela, uid, obra, busca, filtros: f, corpo, bases, em: new Date().toISOString() });
      }
      await salvarFila();
      return devolve([corpo], 200);
    }

    // POST / PUT: inclusão ou "upsert" (linha inteira).
    const pk = (u.searchParams.get("on_conflict") || "id").split(",").map(s => s.trim());
    const linhas = Array.isArray(corpo) ? corpo : [corpo];
    for (const linha of linhas) {
      const chave = chavePk(linha, pk);
      const ja = chave && fila.find(i => mesmas(i) && i.tipo === "linha" && i.chave === chave);
      if (ja) { ja.linha = { ...ja.linha, ...linha }; ja.em = new Date().toISOString(); continue; }
      const base = chave ? await baseDaLinha(tabela, uid, obra, pk, chave) : null;
      fila.push({ tipo: "linha", tabela, uid, obra, pk, chave, linha: JSON.parse(JSON.stringify(linha)), base, em: new Date().toISOString() });
    }
    await salvarFila();
    return devolve(linhas);
  }

  /** O que está na fila aparece nas leituras (a tela mostra o que foi salvo sem internet). */
  function comFila(tabela, u, h, texto) {
    const uid = usuarioDe(h), obra = h.get("x-obra") || "";
    const minhas = fila.filter(i => i.tabela === tabela && i.uid === uid && i.obra === obra);
    if (!minhas.length) return texto;
    let corpo; try { corpo = JSON.parse(texto); } catch (e) { return texto; }
    const unico = !Array.isArray(corpo), lista = unico ? (corpo ? [corpo] : []) : corpo.slice();
    const { f, complexo } = filtrosDe(u);
    const primeiraPagina = !/^(items=)?[1-9]/.test(h.get("range") || "") && !(Number(u.searchParams.get("offset")) > 0);
    for (const i of minhas) {
      if (i.tipo === "patch") { lista.forEach((l, k) => { if (passa(l, i.filtros)) lista[k] = { ...l, ...i.corpo }; }); continue; }
      const k = i.chave ? lista.findIndex(l => chavePk(l, i.pk) === i.chave) : -1;
      if (k >= 0) lista[k] = { ...lista[k], ...i.linha };
      else if (!complexo && primeiraPagina && passa(i.linha, f) && !(unico && lista.length)) lista.push(i.linha);
    }
    return JSON.stringify(unico ? (lista[0] ?? null) : lista);
  }

  // ---------------------------------------------------------------- Juntar sem sobrescrever (regra do Samsung Notes)
  const ehObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const vazio = v => v === undefined || v === null || v === "" || v === 0 || (Array.isArray(v) && (!v.length || v.every(vazio))) || (ehObj(v) && !Object.keys(v).length);
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /** Chave de um item de lista: id (ou uid/chave); tarefa resumo da programação pelo código/título; aviso de REAL por id+dia. */
  function chaveItem(o) {
    if (!ehObj(o)) return null;
    const id = o.id ?? o.uid ?? o.chave ?? (o.t === "r" ? "r|" + (o.cod || o.titulo || "") : null);
    if (id == null) return "json:" + JSON.stringify(o);
    return String(id) + (o.d != null && o.v !== undefined ? "|d" + o.d : "");
  }
  function chavesLista(lista) {
    const vistas = {};
    return lista.map(o => { const k = chaveItem(o) ?? "json:" + JSON.stringify(o); vistas[k] = (vistas[k] || 0) + 1; return k + "#" + vistas[k]; });
  }
  /**
   * s = como está no sistema agora, l = como ficou no PC sem internet, b = como o PC conhecia antes (ou undefined).
   * Devolve o sistema com o que foi feito no PC acrescentado só onde o sistema não tem nada.
   */
  function juntar(s, l, b) {
    if (vazio(s)) {
      if (vazio(l)) return s === undefined ? l : s;
      if (b !== undefined && igual(l, b)) return s; // o PC não mexeu: o sistema apagou de propósito, fica apagado
      return l;
    }
    if (ehObj(s) && ehObj(l)) {
      const out = { ...s };
      for (const k of Object.keys(l)) out[k] = juntar(s[k], l[k], ehObj(b) ? b[k] : undefined);
      // Programação: a versão que o banco confere é a do sistema agora (o PC não "pula" a gravação de ninguém).
      if ("rev_base" in l) out.rev_base = s.revisao || "";
      return out;
    }
    if (Array.isArray(s) && Array.isArray(l)) {
      if (s.some(ehObj) || l.some(ehObj)) {
        const ks = chavesLista(s), kl = chavesLista(l), kb = Array.isArray(b) ? chavesLista(b) : [];
        const out = s.slice(), chavesOut = ks.slice();
        kl.forEach((k, i) => {
          const j = chavesOut.indexOf(k);
          if (j >= 0) { out[j] = juntar(out[j], l[i], Array.isArray(b) ? b[kb.indexOf(k)] : undefined); return; }
          if (kb.includes(k)) return; // existia antes e o sistema excluiu: não volta
          // Item novo do PC: entra logo depois do item que estava acima dele no PC.
          let pos = 0;
          for (let a = i - 1; a >= 0; a--) { const p = chavesOut.indexOf(kl[a]); if (p >= 0) { pos = p + 1; break; } }
          out.splice(pos, 0, l[i]); chavesOut.splice(pos, 0, k);
        });
        return out;
      }
      if (s.length === l.length) return s.map((v, i) => juntar(v, l[i], Array.isArray(b) ? b[i] : undefined));
      return s;
    }
    return s; // o sistema já tem a informação: fica a do sistema
  }

  // ---------------------------------------------------------------- Envio da fila quando a internet volta
  async function chamar(caminho, metodo, token, obra, corpo, prefer) {
    const h = { apikey: SUPABASE_CHAVE, authorization: "Bearer " + token, "content-type": "application/json", accept: "application/json" };
    if (obra) h["x-obra"] = obra;
    if (prefer) h.prefer = prefer;
    const r = await fetchNativo(SUPABASE_URL + "/rest/v1/" + caminho, { method: metodo, headers: h, body: corpo == null ? undefined : JSON.stringify(corpo) });
    const texto = await r.text();
    if (!r.ok) { let m = texto; try { m = JSON.parse(texto).message || texto; } catch (e) {} const e = new Error(m); e.http = r.status; throw e; }
    try { return texto ? JSON.parse(texto) : null; } catch (e) { return null; }
  }
  const eqs = (pk, linha) => pk.map(c => encodeURIComponent(c) + "=eq." + encodeURIComponent(String(linha[c]))).join("&");
  function diferencas(srv, junto) {
    const d = {}; Object.keys(junto).forEach(k => { if (!igual(srv[k], junto[k])) d[k] = junto[k]; }); return d;
  }
  async function enviarItem(i, token) {
    const t = encodeURIComponent(i.tabela);
    if (i.tipo === "linha") {
      if (!i.chave) return chamar(t, "POST", token, i.obra, [i.linha], "return=minimal");
      const [srv] = (await chamar(`${t}?select=*&${eqs(i.pk, i.linha)}`, "GET", token, i.obra)) || [];
      if (!srv) {
        if (i.base) return "excluida"; // o sistema excluiu enquanto o PC estava sem internet
        return chamar(`${t}?on_conflict=${encodeURIComponent(i.pk.join(","))}`, "POST", token, i.obra, [i.linha], "resolution=ignore-duplicates,return=minimal");
      }
      const d = diferencas(srv, juntar(srv, i.linha, i.base || undefined));
      if (Object.keys(d).length) await chamar(`${t}?${eqs(i.pk, srv)}`, "PATCH", token, i.obra, d, "return=minimal");
      return;
    }
    const linhas = (await chamar(`${t}?select=*&${i.busca}`, "GET", token, i.obra)) || [];
    if (!linhas.length) return "excluida";
    for (const srv of linhas) {
      const base = i.bases.find(b => b.id != null && b.id === srv.id) || (linhas.length === 1 ? i.bases[0] : undefined);
      const d = diferencas(srv, juntar(srv, i.corpo, base));
      if (!Object.keys(d).length) continue;
      await chamar(`${t}?${srv.id != null ? "id=eq." + encodeURIComponent(srv.id) : i.busca}`, "PATCH", token, i.obra, d, "return=minimal");
    }
  }
  async function enviarFila() {
    if (enviando || typeof sb === "undefined" || !sb) return;
    const rodar = async () => {
      await carregarFila();
      if (!fila.length) return;
      const { data } = await sb.auth.getSession().catch(() => ({ data: {} }));
      const token = data?.session?.access_token, uid = data?.session?.user?.id;
      if (!token) return;
      enviando = true; desenharStatus();
      let enviadas = 0, naoVoltaram = 0;
      try {
        for (const i of fila.slice()) {
          if (i.uid !== uid) continue; // fila de outra conta deste PC: espera essa conta entrar
          try {
            const r = await enviarItem(i, token);
            if (r === "excluida") { naoVoltaram++; falhas.push({ ...i, motivo: "Excluído no sistema enquanto este PC estava sem internet: não voltou." }); }
            else enviadas++;
          } catch (e) {
            if (ehFalhaRede(e)) { marcarRede(false); break; }
            falhas.push({ ...i, motivo: e.message || String(e) });
          }
          fila = fila.filter(x => x !== i);
          await salvarFila();
        }
      } finally { enviando = false; await salvarFila(); }
      if (enviadas || naoVoltaram) {
        if (typeof aviso === "function") aviso(`${enviadas} alteração(ões) feitas sem internet foram enviadas (só entrou o que o sistema ainda não tinha).${naoVoltaram ? ` ${naoVoltaram} não voltaram porque foram excluídas no sistema.` : ""}`);
        if (typeof carregar === "function" && estadoLogado()) carregar(true);
      }
    };
    // Duas janelas abertas não enviam a mesma fila duas vezes.
    if (navigator.locks?.request) return navigator.locks.request("vertice-fila", { ifAvailable: true }, l => l ? rodar() : null);
    return rodar();
  }

  // ---------------------------------------------------------------- fetch do cliente Supabase
  async function fetchVertice(entrada, opcoes = {}) {
    const url = typeof entrada === "string" ? entrada : entrada.url;
    let u; try { u = new URL(url, location.href); } catch (e) { return fetchNativo(entrada, opcoes); }
    const metodo = (opcoes.method || (typeof entrada === "string" ? "GET" : entrada.method) || "GET").toUpperCase();
    if (!u.pathname.startsWith("/rest/v1/")) {
      // Login, arquivos e funções: passam direto (só anotam se a internet caiu).
      try { const r = await fetchNativo(entrada, opcoes); marcarRede(true); return r; }
      catch (e) { if (ehFalhaRede(e)) marcarRede(false); throw e; }
    }
    const h = new Headers(opcoes.headers || (typeof entrada === "string" ? {} : entrada.headers));
    const caminho = decodeURIComponent(u.pathname.slice("/rest/v1/".length));
    const rpc = caminho.startsWith("rpc/");
    const leitura = metodo === "GET" || metodo === "HEAD" || (rpc && RPC_LEITURA.has(caminho.slice(4)));
    const uid = usuarioDe(h), obra = h.get("x-obra") || "";
    if (leitura) {
      const chave = [uid, obra, metodo, u.pathname + u.search, h.get("range") || "", h.get("accept") || "", rpc ? opcoes.body || "" : ""].join("¦");
      if (navigator.onLine !== false) {
        try {
          const r = await fetchNativo(entrada, opcoes);
          marcarRede(true);
          if (!r.ok || metodo === "HEAD") return r;
          const texto = await r.text();
          const guardado = { chave, tabela: caminho, uid, obra, status: r.status, tipo: r.headers.get("content-type") || "application/json", faixa: r.headers.get("content-range") || "", corpo: texto, em: new Date().toISOString() };
          gravar("leituras", guardado).catch(() => {});
          if (fila.length && !enviando) setTimeout(enviarFila, 500);
          return montarLeitura(guardado, caminho, u, h);
        } catch (e) { if (!ehFalhaRede(e)) throw e; }
      }
      marcarRede(false);
      const g = await ler("leituras", chave).catch(() => null) || (!rpc && await lerDaTabelaInteira(caminho, uid, obra, u, h));
      if (!g) throw new TypeError("Sem internet e esta informação ainda não foi aberta neste PC com internet.");
      return montarLeitura(g, caminho, u, h);
    }
    if (rpc) {
      try { const r = await fetchNativo(entrada, opcoes); marcarRede(true); return r; }
      catch (e) { if (!ehFalhaRede(e)) throw e; marcarRede(false); return respostaErro("Sem internet: esta ação precisa de conexão."); }
    }
    if (navigator.onLine !== false) {
      try { const r = await fetchNativo(entrada, opcoes); marcarRede(true); return r; }
      catch (e) { if (!ehFalhaRede(e)) throw e; }
    }
    marcarRede(false);
    return guardarEscrita(metodo, u, h, typeof opcoes.body === "string" ? opcoes.body : "");
  }
  /** Consulta filtrada (coluna=eq.valor) que nunca foi aberta com internet: sai da tabela inteira guardada. */
  async function lerDaTabelaInteira(tabela, uid, obra, u, h) {
    const { f, complexo } = filtrosDe(u);
    if (complexo || /^(items=)?[1-9]/.test(h.get("range") || "") || Number(u.searchParams.get("offset")) > 0) return null;
    try {
      const todas = await pedido((await loja("leituras")).index("tabela").getAll(tabela));
      const g = todas.filter(x => x.uid === uid && x.obra === obra && !/vnd\.pgrst\.object/.test(x.chave.split("¦")[5] || "")).find(x => {
        const ux = new URL(x.chave.split("¦")[3], location.href);
        return (ux.searchParams.get("select") || "*") === "*" && !filtrosDe(ux).complexo && !Object.keys(filtrosDe(ux).f).length && !(Number(ux.searchParams.get("offset")) > 0);
      });
      // Sem a tabela inteira guardada (ex.: programação, que baixa semana por semana — semanas-sob-demanda.js): uma linha
      // pedida pelo id sai da última leitura que trouxe esse id (id=eq.X ou id=in.(X,Y...)).
      if (!g) return f.id ? linhaPorIdGuardada(todas.filter(x => x.uid === uid && x.obra === obra), f, h) || linhaDoSistema(tabela, f, h) : null;
      const lista = JSON.parse(g.corpo).filter(l => passa(l, f));
      const unico = /vnd\.pgrst\.object/.test(h.get("accept") || "");
      return { ...g, faixa: "", corpo: JSON.stringify(unico ? (lista[0] ?? null) : lista) };
    } catch (e) { return null; }
  }
  /** Semana da programação guardada pela própria tela (semanas-sob-demanda.js guarda as semanas que já baixou). */
  function linhaDoSistema(tabela, f, h) {
    const l = typeof linhaGuardadaNoPc === "function" ? linhaGuardadaNoPc(tabela, f.id) : null;
    if (!l || !passa(l, f)) return null;
    const unico = /vnd\.pgrst\.object/.test(h.get("accept") || "");
    return { status: 200, tipo: "application/json", faixa: "", corpo: JSON.stringify(unico ? l : [l]) };
  }
  function linhaPorIdGuardada(leituras, f, h) {
    const idsDe = ux => { const v = ux.searchParams.get("id") || ""; return v.startsWith("eq.") ? [v.slice(3)] : /^in\.\(.*\)$/.test(v) ? v.slice(4, -1).split(",").map(x => x.trim().replace(/^"|"$/g, "")) : []; };
    const g = leituras.filter(x => {
      const ux = new URL(x.chave.split("¦")[3], location.href);
      return (ux.searchParams.get("select") || "*") === "*" && idsDe(ux).includes(f.id);
    }).sort((a, b) => String(b.em).localeCompare(String(a.em)))[0];
    if (!g) return null;
    let corpo; try { corpo = JSON.parse(g.corpo); } catch (e) { return null; }
    const lista = (Array.isArray(corpo) ? corpo : [corpo]).filter(l => passa(l, f));
    const unico = /vnd\.pgrst\.object/.test(h.get("accept") || "");
    return { ...g, faixa: "", corpo: JSON.stringify(unico ? (lista[0] ?? null) : lista) };
  }
  function montarLeitura(g, caminho, u, h) {
    const corpo = comFila(caminho, u, h, g.corpo);
    const cab = { "content-type": g.tipo || "application/json" };
    if (g.faixa) cab["content-range"] = g.faixa;
    return new Response(corpo, { status: g.status || 200, headers: cab });
  }

  // ---------------------------------------------------------------- Status na barra lateral e instalar no PC
  function desenharStatus() {
    const el = document.getElementById("latOffline"); if (!el) return;
    const n = fila.length, partes = [];
    if (semRede) partes.push(`<div class="lat-off sem-rede" data-dica="Sem internet · usando os dados guardados neste PC"><i>●</i><span class="lat-txt"><b>Sem internet</b><small>${n ? n + " alteração(ões) guardada(s) no PC" : "dados guardados neste PC"}</small></span></div>`);
    else if (n) partes.push(`<button class="lat-off" onclick="OFF.enviarFila()" data-dica="Enviar o que foi salvo sem internet"><i>↑</i><span class="lat-txt"><b>${enviando ? "Enviando…" : "Enviar " + n + " alteração(ões)"}</b><small>feitas sem internet</small></span></button>`);
    if (falhas.length) partes.push(`<button class="lat-off aviso" onclick="OFF.verFalhas()" data-dica="Alterações feitas sem internet que não entraram"><i>!</i><span class="lat-txt"><b>${falhas.length} não entraram</b><small>ver detalhes</small></span></button>`);
    if (promptInstalar) partes.push(`<button class="lat-off instalar" onclick="OFF.instalar()" data-dica="Instalar o VÉRTICE como aplicativo neste PC"><i>⤓</i><span class="lat-txt"><b>Instalar app no PC</b><small>funciona sem internet</small></span></button>`);
    if (typeof NO_APP_PC !== "undefined" && NO_APP_PC) partes.push(`<button class="lat-off atualizar" onclick="atualizarAppPC()" data-dica="Buscar a versão nova do VÉRTICE e recarregar"><i>⟳</i><span class="lat-txt"><b>Atualizar app</b><small>buscar a versão nova</small></span></button>`);
    el.innerHTML = partes.join("");
  }
  function verFalhas() {
    if (typeof dialogo !== "function") return;
    const linhas = falhas.slice(-100).reverse().map(f => `<tr><td>${esc(f.tabela)}</td><td>${esc(dataHora(f.em))}</td><td>${esc(f.motivo)}</td></tr>`).join("");
    dialogo("Alterações feitas sem internet que não entraram", `<p class="mudo" style="margin-top:0">Pela regra do VÉRTICE, o que foi feito sem internet só entra onde o sistema ainda não tem a informação. Estes itens não entraram:</p>
      <div style="max-height:50vh;overflow:auto"><table class="tabela"><thead><tr><th>Onde</th><th>Feito em</th><th>Motivo</th></tr></thead><tbody>${linhas}</tbody></table></div>`,
      [{ texto: "Limpar lista", acao: () => { falhas = []; salvarFila(); } }, { texto: "Fechar", classe: "primario" }]);
  }
  async function instalar() {
    if (!promptInstalar) return;
    promptInstalar.prompt();
    try { await promptInstalar.userChoice; } catch (e) {}
    promptInstalar = null; desenharStatus();
  }
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); promptInstalar = e; desenharStatus(); });
  window.addEventListener("appinstalled", () => { promptInstalar = null; desenharStatus(); if (typeof aviso === "function") aviso("VÉRTICE instalado neste PC. Abra pelo ícone da área de trabalho ou do menu Iniciar."); });
  window.addEventListener("online", () => { if (typeof sb !== "undefined" && sb) sb.auth.getSession().catch(() => {}); setTimeout(enviarFila, 2000); });
  window.addEventListener("offline", () => marcarRede(false));
  setInterval(() => { if (fila.length && !enviando && navigator.onLine !== false) enviarFila(); }, 60000);
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
  carregarFila().then(desenharStatus);

  // ---------------------------------------------------------------- Entrar sem internet
  function guardarUsuario(u) { try { localStorage.setItem("vertice_off_usuario", JSON.stringify({ id: u.id, email: u.email })); localStorage.setItem("vertice_off_uid", u.id); } catch (e) {} }
  /** Sem internet e com a sessão ainda guardada neste PC (não saiu da conta): entra com a última conta usada. */
  function usuarioOffline() {
    if (!semRede && navigator.onLine !== false) return null;
    try {
      const ref = new URL(SUPABASE_URL).hostname.split(".")[0];
      if (!localStorage.getItem(`sb-${ref}-auth-token`)) return null;
      return JSON.parse(localStorage.getItem("vertice_off_usuario") || "null");
    } catch (e) { return null; }
  }

  return { fetch: fetchVertice, enviarFila, verFalhas, instalar, desenharStatus, guardarUsuario, usuarioOffline, juntar,
    get semRede() { return semRede; }, get fila() { return fila; } };
})();
