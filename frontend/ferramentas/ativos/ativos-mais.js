// ------------------------------------------------------------------ Ativos: melhorias (pedido do MARLON, 17/12/2026, "aplique essas melhorias")
/**
 * 1) Liberação para comissionamento: checklist automático por ativo (montagem, ligação, cabos lançados, interligados,
 *    testados, infra, iluminação, pendências fechadas), selo "Pronto para comissionar" com a data em que ficou pronto
 *    e o registro "Liberado para comissionamento" (registro lib:<ativo> em ativos_notas; entra no histórico).
 * 2) Previsão de término: ritmo das últimas 4 semanas (avanços datados do Take Off, pesados pelo HH como o % físico);
 *    data meta = a que o usuário digitar (registro meta:<ativo>) ou o fim das atividades do Cronograma com esse ativo.
 * 3) Pendência anotada com responsável (encarregados/supervisores do cadastro) e prazo; vencida aparece em vermelho.
 * 4) Fotos nas anotações (bucket privado "ativos", reduzidas para 1600 px antes de enviar).
 * 5) Desenhos do ativo: os desenhos/LM dos itens que existem no Caderno de Projeto, com os TAGs para achar.
 * 6) Programar: marcar itens do ativo e mandar para a montagem da semana do Take Off (mesmo caminho do Take Off).
 * 7) Relatório do ativo em PDF (jsPDF + autoTable, já carregados pelo index.html).
 * Banco: rodar de novo backend/supabase/ativos.sql (cria o bucket das fotos) e multi-empresa.sql.
 */

// ---- 1) Liberação para comissionamento
const atLibDo = nome => atNotas().find(n => n.id === "lib:" + nome);
const atMetaDo = nome => atNotas().find(n => n.id === "meta:" + nome);
/** Itens do checklist: [rótulo, ok, detalhe]; só os que se aplicam ao ativo. */
function atChecklist(a, r, abertas) {
  const l = [], tem = a.itens.some(i => i.pq === "cabos" && toPq("cabos")?.etapas.some(e => e.k === "teste"));
  const f = (p, n, de) => `${toPct(p)}${n != null ? ` · ${numInt(n)} de ${numInt(de)}` : ""}`;
  if (r.eq.n) l.push(["Equipamentos montados", r.pctMont >= 0.99995, f(r.pctMont, r.eq.mont, r.eq.n)]);
  if (r.eq.nl) l.push(["Equipamentos ligados", r.pctLig >= 0.99995, f(r.pctLig, r.eq.lig, r.eq.nl)]);
  if (r.cab.n) l.push(["Cabos lançados", r.cab.lanc >= r.cab.n, f(r.pctLanc, r.cab.lanc, r.cab.n)]);
  if (r.cab.n) l.push(["Cabos interligados (2 pontas)", r.cab.inter >= r.cab.n, f(r.pctInter, r.cab.inter, r.cab.n)]);
  if (r.cab.n && tem) l.push(["Cabos testados (RCF/RCC)", r.cab.teste >= r.cab.n, f(r.cab.teste / r.cab.n, r.cab.teste, r.cab.n)]);
  if (r.inf.n) l.push(["Infraestrutura", r.pctInfra >= 0.99995, `${toPct(r.pctInfra)} · ${atM(r.inf.mM)} de ${atM(r.inf.m)} m`]);
  if (r.ilu.n) l.push(["Iluminação e tomadas", r.pctIlu >= 0.99995, f(r.pctIlu, r.ilu.mont, r.ilu.n)]);
  l.push(["Todos os itens do Take Off concluídos", !r.pend, r.pend ? `${numInt(r.pend)} pendente(s)` : `${numInt(r.n)} item(ns)`]);
  l.push(["Pendências anotadas resolvidas", !abertas, abertas ? `${numInt(abertas)} aberta(s)` : "nenhuma aberta"]);
  return l;
}
/** Situação do ativo: { pronto, lib, desde, faltam }. "desde" = último avanço do Take Off (quando ficou pronto). */
function atSituacao(a, r, abertas) {
  const ck = atChecklist(a, r, abertas), faltam = ck.filter(x => !x[1]).length, lib = atLibDo(a.nome);
  let desde = ""; if (!faltam) a.itens.forEach(it => { const u = toCalc(it).ult; if (u && u > desde) desde = u; });
  return { ck, pronto: !faltam && r.n > 0, lib, desde: String(desde || "").slice(0, 10), faltam };
}
const atSelo = s => s.lib ? `<span class="at-selo lib" title="Liberado em ${dataBR(String(s.lib.dados?.em || "").slice(0, 10))} por ${esc(s.lib.dados?.autor_nome || "")}">🏁 Liberado p/ comissionamento</span>`
  : s.pronto ? `<span class="at-selo pronto" title="Todos os itens do checklist completos${s.desde ? " desde " + dataBR(s.desde) : ""}">✓ Pronto p/ comissionar</span>` : "";
function atQuadroLib(a, r, abertas) {
  const s = atSituacao(a, r, abertas), nj = esc(JSON.stringify(a.nome)), pode = atPodeAnotar();
  const est = s.lib ? `Liberado para comissionamento em <b>${dataBR(String(s.lib.dados?.em || "").slice(0, 10))}</b> por ${esc(s.lib.dados?.autor_nome || "")}${s.lib.dados?.texto ? ` · ${esc(s.lib.dados.texto)}` : ""}`
    : s.pronto ? `Pronto para comissionar${s.desde ? ` desde <b>${dataBR(s.desde)}</b>` : ""}` : `Faltam <b>${s.faltam}</b> de ${s.ck.length} itens do checklist`;
  return `<details class="cartao at-lib ${s.lib ? "lib" : s.pronto ? "pronto" : ""}" ${estado.atLibAberto ? "open" : ""} ontoggle="estado.atLibAberto=this.open">
    <summary><b>Liberação para comissionamento</b> <span>${est}</span>${atSelo(s)}</summary>
    <div class="at-ck">${s.ck.map(([t, ok, det]) => `<div class="${ok ? "ok" : ""}"><i>${ok ? "✓" : "○"}</i><span>${esc(t)}</span><small>${esc(det)}</small></div>`).join("")}</div>
    ${pode ? `<div class="at-lib-bts">${s.lib ? `<button class="bt-sec" onclick="atDesfazerLib(${nj})">↺ Desfazer liberação</button>`
      : `<button class="${s.pronto ? "primario" : "bt-sec"}" onclick="atLiberar(${nj},${s.pronto})">🏁 Registrar liberação</button>`}</div>` : ""}
  </details>`;
}
function atLiberar(nome, pronto) {
  dialogo("Liberar para comissionamento", `<p>Registrar que o ativo <b>${esc(nome)}</b> está liberado para o comissionamento.</p>
    ${pronto ? "" : `<div class="to-alerta">⚠ O checklist ainda não está completo. A liberação fica registrada mesmo assim, com o seu nome.</div>`}
    <label>Observação (opcional)<textarea id="atLibTxt" rows="2" placeholder="Ex.: liberado com o cliente na reunião de 18/12"></textarea></label>`,
    [{ texto: "Cancelar" }, { texto: "🏁 Liberar", classe: "primario", acao: () => { atGravarReg({ id: "lib:" + nome, ativo: nome, dados: { tipo: "lib", texto: val("atLibTxt").trim(), autor_nome: quemSou(), em: new Date().toISOString(), completo: !!pronto } }, "Liberação registrada."); } }]);
}
function atDesfazerLib(nome) {
  dialogo("Desfazer liberação", `<p>A liberação do ativo <b>${esc(nome)}</b> sai do histórico. Continuar?</p>`, [{ texto: "Cancelar" }, { texto: "Desfazer", classe: "perigo", acao: () => { atApagarReg("lib:" + nome); } }]);
}
/** Grava (upsert) um registro de ativos_notas e redesenha. */
async function atGravarReg(reg, msg) {
  const velho = atNotas().find(n => n.id === reg.id);
  reg.criado_em = velho?.criado_em || new Date().toISOString();
  const { error } = await sb.from("ativos_notas").upsert(reg);
  if (error) { if (/ativos_notas|does not exist|schema cache|relation/i.test(error.message || "")) estado.atFaltaNotas = true; aviso("Não salvou: " + traduzir(error.message)); return false; }
  if (velho) Object.assign(velho, reg); else (estado.atNotas = estado.atNotas || []).push({ ...reg, autor: meuId() });
  if (msg) aviso(msg); desenhar(); return true;
}
async function atApagarReg(id) {
  const { error } = await sb.from("ativos_notas").delete().eq("id", id);
  if (error) return aviso("Não excluiu: " + traduzir(error.message));
  estado.atNotas = (estado.atNotas || []).filter(x => x.id !== id); desenhar();
}

// ---- 2) Previsão de término
const atDiaIso = d => { const x = new Date(d); return isNaN(x) ? "" : x.toISOString().slice(0, 10); };
/** Fim do Cronograma para o ativo: a maior data de término das atividades cuja coluna ATIVO (ou o nome) é o ativo. */
function atMetaCron(nome) {
  try {
    const k = atNorm(nome).replace(/\s+/g, ""); let fim = "";
    for (const c of cronogramasObra()) for (const x of c.dados?.atividades || []) {
      const at = atNorm(x.ativo || "").replace(/\s+/g, ""); if (!at || (at !== k && !at.split(/[,;/]/).includes(k))) continue;
      const v = x.fim, dia = typeof v === "number" ? (v > 20000 && v < 80000 && v > 40000 ? v - 25569 : v) : diaCron(v);
      if (dia == null) continue; const iso = isoDia(dia); if (iso > fim) fim = iso;
    }
    return fim;
  } catch (e) { return ""; }
}
/** { pct, ritmo (fração por semana), data, meta, fonteMeta, atrasado, sem } */
function atPrevisao(a, r) {
  const meta0 = atMetaDo(a.nome)?.dados?.data || "", metaCron = meta0 ? "" : atMetaCron(a.nome), meta = meta0 || metaCron;
  const out = { pct: r.pct, meta, fonteMeta: meta0 ? "digitada" : metaCron ? "Cronograma" : "", ritmo: 0, data: "" };
  if (r.pct >= 0.99995) { out.concl = true; return out; }
  const hoje0 = hoje(), ini = addDias(hoje0, -28);
  const tot = r.hh > 0 ? r.hh : r.n; let ganho = 0;
  for (const it of a.itens) {
    const c = toCalc(it), pq = c.pq; if (!pq) continue;
    const w = (r.hh > 0 ? c.hh : 1) / (tot || 1);
    for (const e of pq.etapas) { const d = it.e?.[e.k]?.d; if (d && d > ini && d <= hoje0) ganho += w * e.peso * atCap(toPctEtapa(pq, it, e)); }
  }
  out.ritmo = ganho / 4;
  if (ganho <= 1e-9) { out.sem = true; return out; }
  const dias = Math.ceil((1 - r.pct) / (ganho / 28));
  out.data = dias > 3650 ? "" : addDias(hoje0, dias);
  out.longe = !out.data;
  out.atrasado = !!(meta && (out.longe || out.data > meta));
  return out;
}
const atPrevTxt = p => p.concl ? "Concluído" : p.sem ? "Sem avanço nas últimas 4 semanas" : p.longe ? "Mais de 10 anos no ritmo atual" : dataBR(p.data);
function atTilePrev(a, p) {
  const nj = esc(JSON.stringify(a.nome)), cor = p.concl ? "#2E7D32" : p.sem || p.atrasado ? "#C62828" : COR_MARCA;
  return `<div class="at-tile at-prev ${p.atrasado ? "atrasado" : ""}"><small>Previsão de término</small><b class="${p.data ? "" : "at-prev-txt"}" style="color:${cor}">${atPrevTxt(p)}</b>
    <span>${p.concl ? "" : `Ritmo ${toPct(p.ritmo)} por semana (últimas 4)`}</span>
    <span>${p.meta ? `Meta ${dataBR(p.meta)} <em>(${p.fonteMeta})</em>${p.atrasado ? " · <b class=\"at-txt-pend\">vai passar da meta</b>" : ""}` : "Sem data meta"}
    ${atPodeAnotar() ? ` <button class="link" onclick="event.stopPropagation();atDialogoMeta(${nj})">${p.meta ? "alterar" : "definir"}</button>` : ""}</span></div>`;
}
function atDialogoMeta(nome) {
  const m = atMetaDo(nome)?.dados?.data || "", cr = atMetaCron(nome);
  dialogo(`Data meta · ${esc(nome)}`, `<p class="mudo" style="margin-top:0">Data em que o ativo deve ficar pronto. ${cr ? `O Cronograma indica <b>${dataBR(cr)}</b>.` : "Não achei atividade do Cronograma com este ativo na coluna ATIVO."} A data digitada vale no lugar da do Cronograma.</p>
    <label>Data meta<input type="date" id="atMetaD" value="${esc(m || cr)}"></label>`,
    [...(m ? [{ texto: "Usar a do Cronograma", classe: "perigo", acao: () => { atApagarReg("meta:" + nome); } }] : []), { texto: "Cancelar" },
     { texto: "Salvar", classe: "primario", acao: () => { const d = val("atMetaD"); if (!d) { aviso("Escolha a data."); return false; } atGravarReg({ id: "meta:" + nome, ativo: nome, dados: { tipo: "meta", data: d, autor_nome: quemSou(), em: new Date().toISOString() } }, "Data meta salva."); } }]);
}

// ---- 3) Responsável e prazo das pendências
function atPessoas() {
  const s = new Set(); ["encarregados", "supervisores"].forEach(k => { try { nomesCadastro(k).forEach(n => s.add(n)); } catch (e) {} });
  return [...s].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
const atVencida = n => n.dados?.tipo === "pendencia" && n.dados?.status !== "resolvida" && n.dados?.prazo && n.dados.prazo < hoje();
function atEditarPend(id) {
  const n = (estado.atNotas || []).find(x => x.id === id); if (!n) return; const dd = n.dados || {};
  dialogo("Pendência", `<label>Pendência<textarea id="atPTx" rows="3">${esc(dd.texto || "")}</textarea></label>
    <div class="linha-campos"><label>Responsável<input id="atPResp" list="atPessoasL" value="${esc(dd.resp || "")}"></label><label>Prazo<input type="date" id="atPPrazo" value="${esc(dd.prazo || "")}"></label></div>
    <datalist id="atPessoasL">${atPessoas().map(p => `<option value="${esc(p)}">`).join("")}</datalist>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const dados = { ...dd, texto: val("atPTx").trim() || dd.texto, resp: val("atPResp").trim(), prazo: val("atPPrazo") };
      sb.from("ativos_notas").update({ dados }).eq("id", id).then(({ error }) => { if (error) return aviso("Não salvou: " + traduzir(error.message)); n.dados = dados; desenhar(); });
    } }]);
}

// ---- 4) Fotos das anotações (bucket "ativos")
const AT_BUCKET = "ativos", AT_DEMO_FOTOS = new Map(), atUrls = new Map();
const atFotosRasc = nome => (atRasc(nome).fotos = atRasc(nome).fotos || []);
function atEscolherFotos(nome, input) {
  const l = atFotosRasc(nome); [...(input.files || [])].filter(f => /^image\//.test(f.type)).forEach(f => l.push({ f, url: URL.createObjectURL(f) }));
  input.value = ""; atPintarFotosRasc(nome);
}
function atTirarFotoRasc(nome, i) { const l = atFotosRasc(nome); const x = l.splice(i, 1)[0]; if (x) URL.revokeObjectURL(x.url); atPintarFotosRasc(nome); }
function atPintarFotosRasc(nome) {
  const el = document.getElementById("atFotosRasc"); if (!el) return; const nj = esc(JSON.stringify(nome));
  el.innerHTML = atFotosRasc(nome).map((x, i) => `<span class="at-foto-r"><img src="${x.url}" alt=""><button type="button" title="Tirar a foto" onclick="atTirarFotoRasc(${nj},${i})">✕</button></span>`).join("");
}
/** Reduz a foto para no máximo 1600 px (JPEG) antes de enviar: fotos de celular chegam com 4 a 8 MB. */
async function atReduzir(f) {
  try {
    const img = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || f), "image/jpeg", 0.82));
  } catch (e) { return f; }
}
async function atEnviarFotos(nome) {
  const l = atFotosRasc(nome), caminhos = [];
  for (const [k, x] of l.entries()) {
    aviso(`Enviando foto ${k + 1} de ${l.length}…`);
    const b = await atReduzir(x.f), caminho = `fotos/${nome.replace(/[^\w-]+/g, "_")}/${crypto.randomUUID ? crypto.randomUUID() : Date.now() + "" + k}.jpg`;
    const { error } = await sb.storage.from(AT_BUCKET).upload(caminho, b, { contentType: "image/jpeg", upsert: false });
    if (error) { aviso(/bucket|not found|does not exist/i.test(error.message || "") ? "Falta criar a pasta das fotos: rode de novo backend/supabase/ativos.sql no SQL Editor do Supabase." : "Foto não enviada: " + traduzir(error.message)); return null; }
    if (DEMO) AT_DEMO_FOTOS.set(caminho, URL.createObjectURL(b));
    caminhos.push(caminho);
  }
  return caminhos;
}
function atLimparFotosRasc(nome) { atFotosRasc(nome).forEach(x => URL.revokeObjectURL(x.url)); atRasc(nome).fotos = []; }
async function atUrlFoto(c) {
  if (DEMO) return AT_DEMO_FOTOS.get(c) || "";
  const x = atUrls.get(c); if (x && x.ate > Date.now()) return x.url;
  const { data } = await sb.storage.from(AT_BUCKET).createSignedUrl(c, 3600);
  const url = data?.signedUrl || ""; if (url) atUrls.set(c, { url, ate: Date.now() + 50 * 60000 }); return url;
}
function atResolverFotos() {
  document.querySelectorAll("img.at-foto[data-foto]:not([src])").forEach(async img => { try { const u = await atUrlFoto(img.dataset.foto); if (u) img.src = u; else img.alt = "foto não encontrada"; } catch (e) {} });
}
const atFotosHtml = fotos => fotos?.length ? `<div class="at-fotos">${fotos.map(c => `<img class="at-foto" data-foto="${esc(c)}" alt="Foto" loading="lazy" onclick="atVerFoto(this)">`).join("")}</div>` : "";
function atVerFoto(img) { if (img.src) dialogo("Foto", `<img src="${esc(img.src)}" alt="" style="max-width:100%;max-height:75vh;display:block;margin:auto">`, [{ texto: "Fechar" }]); }

// ---- 5) Desenhos do ativo no Caderno de Projeto
function atDesenhos(nome) {
  const a = atMontar().mapa.get(nome); if (!a) return;
  const ch = t => { try { return chaveDesenho(t); } catch (e) { return atNorm(t).replace(/[^A-Z0-9]/g, ""); } };
  const porDes = new Map();
  a.itens.forEach(it => [it.des, it.lm].filter(Boolean).forEach(d => String(d).split(/[\n,;]+/).map(s => s.trim()).filter(Boolean).forEach(d1 => {
    const k = ch(d1); if (k.length < 5) return; const o = porDes.get(k) || { nome: d1, tags: new Set(), pend: new Set() }; if (it.tag) { o.tags.add(it.tag); if (toCalc(it).sit !== "concl") o.pend.add(it.tag); } porDes.set(k, o);
  })));
  let docs = []; try { docs = cdpTodosDocs(); } catch (e) {}
  estado.atDocs = []; const l = [...porDes.entries()].map(([k, o]) => {
    const g = docs.find(x => { const c = ch(x.codigo); return c && (c === k || (c.length >= 8 && (k.includes(c) || c.includes(k)))); });
    let i = -1; if (g) { i = estado.atDocs.length; estado.atDocs.push({ g, tags: [...(o.pend.size ? o.pend : o.tags)] }); }
    return { ...o, g, i };
  }).sort((x, y) => (!!y.g - !!x.g) || x.nome.localeCompare(y.nome, "pt-BR", { numeric: true }));
  const nAch = l.filter(x => x.g).length;
  dialogo(`Desenhos do ativo ${esc(nome)}`, l.length ? `<p class="mudo" style="margin-top:0">Desenhos e listas de material dos itens do ativo. ${nAch} de ${l.length} estão no Caderno de Projeto. Abrir leva para o desenho com o primeiro TAG pendente no campo <b>Achar tag</b>.</p>
    <div class="at-des">${l.map(x => `<div class="${x.g ? "" : "falta"}"><b class="mono">${esc(x.nome)}</b><small>${numInt(x.tags.size)} TAG(s)${x.pend.size ? ` · ${numInt(x.pend.size)} pendente(s)` : ""}${x.g ? "" : " · não está no Caderno"}</small>
      <span class="mono at-des-tags">${esc([...x.tags].slice(0, 12).join(", "))}${x.tags.size > 12 ? "…" : ""}</span>${x.g ? `<button class="primario" onclick="atAbrirDesenho(${x.i})">📐 Abrir</button>` : ""}</div>`).join("")}</div>`
    : `<p>Os itens deste ativo não têm desenho nem lista de material na planilha do Take Off.</p>`, [{ texto: "Fechar" }]);
  document.getElementById("dlg")?.classList.add("largo");
}
async function atAbrirDesenho(i) {
  const x = estado.atDocs?.[i]; if (!x) return;
  document.getElementById("dlg")?.close();
  await marcarProjeto(x.g);
  // O visor monta o campo "Achar tag" logo depois de abrir: põe o primeiro TAG pendente e mostra os outros.
  let n = 0; const t = setInterval(() => { const el = document.getElementById("cdpTag"); if (el || ++n > 40) { clearInterval(t); if (el && x.tags.length) { el.value = x.tags[0]; el.focus(); aviso(`TAGs do ativo neste desenho: ${x.tags.slice(0, 10).join(", ")}${x.tags.length > 10 ? "…" : ""}. Clique em Achar.`); } } }, 150);
}

// ---- 6) Programar os itens marcados do ativo (montagem da semana do Take Off)
const atSelIt = () => (estado.atSelIt = estado.atSelIt || new Set());
const atPodeProgramar = () => typeof toDialogoProgramar === "function" && podeEditarFerr("takeoff") && (typeof toPodeEnviar !== "function" || toPodeEnviar());
function atMarcarIt(id, v) { v ? atSelIt().add(id) : atSelIt().delete(id); atBarraProg(); }
function atMarcarPend(nome, v) {
  const a = atMontar().mapa.get(nome); if (!a) return; const s = atSelIt(); s.clear();
  if (v) a.itens.forEach(it => { if (toCalc(it).sit !== "concl") s.add(it.id); });
  document.querySelectorAll(".at-item input.at-ck-it").forEach(c => { c.checked = s.has(c.dataset.id); }); atBarraProg();
}
function atBarraProg() { const el = document.getElementById("atProgN"); if (el) el.textContent = `(${numInt(atSelIt().size)})`; const b = document.getElementById("atProgBt"); if (b) b.disabled = !atSelIt().size; }
function atProgramar() {
  const t = toDados(), l = [...atSelIt()].map(id => t.idx.get(id)).filter(Boolean); if (!l.length) return aviso("Marque os itens do ativo que vai programar.");
  const porPq = new Map(); l.forEach(it => { const x = porPq.get(it.pq) || []; x.push(it); porPq.set(it.pq, x); });
  const ir = k => { estado.toSel = new Set(porPq.get(k).map(it => it.id)); toDialogoProgramar(); };
  if (porPq.size === 1) return ir([...porPq.keys()][0]);
  // Itens de PQs diferentes: o Programar do Take Off trabalha uma PQ por vez (as etapas mudam de uma PQ para outra).
  estado.atProgPqs = [...porPq.keys()];
  dialogo("Programar itens do ativo", `<p>Os itens marcados são de ${porPq.size} PQs diferentes. O programar é feito uma PQ por vez, porque as etapas mudam:</p>
    <div class="at-des">${estado.atProgPqs.map((k, i) => `<div><b>${esc(toPq(k)?.sigla || k)}</b><small>${esc(toPq(k)?.nome || "")} · ${numInt(porPq.get(k).length)} item(ns)</small><button class="primario" onclick="document.getElementById('dlg').close();atProgramarPq(${i})">📅 Programar</button></div>`).join("")}</div>`, [{ texto: "Fechar" }]);
}
function atProgramarPq(i) { const k = estado.atProgPqs?.[i], t = toDados(); if (!k) return; estado.toSel = new Set([...atSelIt()].filter(id => t.idx.get(id)?.pq === k)); setTimeout(toDialogoProgramar, 50); }

// ---- 7) Relatório do ativo em PDF
const atPdfTxt = s => String(s ?? "").replace(/[^\x20-\x7E\n\u00A0-\u00FF–—’“”•…²³]/g, "").replace(/[ \t]+/g, " ").trim();
async function atPdfAtivo(nome) {
  if (!window.jspdf?.jsPDF || !jspdf.jsPDF.API?.autoTable) return aviso("O gerador de PDF ainda está carregando. Tente de novo em alguns segundos.");
  const a = atMontar().mapa.get(nome); if (!a) return;
  const r = atResumo(a.itens), notas = atNotasDo(nome), abertas = atAbertas(notas), s = atSituacao(a, r, abertas.length), p = atPrevisao(a, r), tipo = atTipoAtivo(nome), obs = atObsDo(nome);
  const doc = new jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4" }), W = doc.internal.pageSize.getWidth(), M = 12, AZ = COR_MARCA, VD = "#0C9388";
  doc.setFillColor(AZ); doc.rect(0, 0, W, 24, "F"); doc.setTextColor("#FFFFFF");
  doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text(atPdfTxt(`Ativo ${nome}`), M, 11);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.text(atPdfTxt(`${tipo.nome} · Relatório do ativo · VÉRTICE · ${dataBR(hoje())}`), M, 18);
  doc.setTextColor("#1C2030");
  const est = s.lib ? `LIBERADO P/ COMISSIONAMENTO em ${dataBR(String(s.lib.dados?.em || "").slice(0, 10))} (${s.lib.dados?.autor_nome || ""})` : s.pronto ? `PRONTO P/ COMISSIONAR${s.desde ? " desde " + dataBR(s.desde) : ""}` : `Em andamento · faltam ${s.faltam} de ${s.ck.length} itens do checklist`;
  const tab = (y, head, body, op = {}) => { doc.autoTable({ startY: y, head: head ? [head] : undefined, body, margin: { left: M, right: M }, theme: "grid",
    styles: { font: "helvetica", fontSize: 8.5, cellPadding: 1.6, textColor: "#1C2030", lineColor: "#D5D8E0", lineWidth: 0.15, overflow: "linebreak" },
    headStyles: { fillColor: AZ, textColor: "#FFFFFF", fontStyle: "bold" }, ...op }); return doc.lastAutoTable.finalY; };
  const tit = (y, t) => { if (y > doc.internal.pageSize.getHeight() - 25) { doc.addPage(); y = 14; } doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(AZ); doc.text(atPdfTxt(t), M, y); doc.setTextColor("#1C2030"); return y + 2; };
  let y = tab(30, null, [
    ["% físico", toPct(r.pct), "Situação", atPdfTxt(est)],
    ["Itens", `${numInt(r.n)} · ${numInt(r.concl)} concluídos · ${numInt(r.pend)} pendentes`, "Previsão de término", atPdfTxt(atPrevTxt(p) + (p.meta ? ` (meta ${dataBR(p.meta)}${p.atrasado ? ", vai passar" : ""})` : ""))]
  ], { columnStyles: { 0: { fontStyle: "bold", cellWidth: 30 }, 1: { cellWidth: 95 }, 2: { fontStyle: "bold", cellWidth: 38 } }, styles: { fontSize: 9, cellPadding: 2 } }) + 7;
  y = tab(tit(y, "Checklist de liberação"), ["", "Item", "Situação"], s.ck.map(([t, ok, d]) => [ok ? "OK" : "-", atPdfTxt(t), atPdfTxt(d)]),
    { columnStyles: { 0: { cellWidth: 10, halign: "center", fontStyle: "bold" } }, didParseCell: h => { if (h.section === "body" && h.column.index === 0) h.cell.styles.textColor = h.cell.raw === "OK" ? VD : "#C62828"; } }) + 7;
  if (obs?.dados?.texto) { y = tit(y, "Observações do ativo"); y = tab(y, null, [[atPdfTxt(obs.dados.texto)]]) + 7; }
  if (abertas.length) y = tab(tit(y, `Pendências anotadas abertas (${abertas.length})`), ["Data", "TAG", "Pendência", "Responsável", "Prazo"],
    abertas.map(n => [dataBR(String(n.criado_em || "").slice(0, 10)), atPdfTxt(n.dados?.tag), atPdfTxt(n.dados?.texto), atPdfTxt(n.dados?.resp), n.dados?.prazo ? dataBR(n.dados.prazo) + (atVencida(n) ? " (vencida)" : "") : ""]),
    { columnStyles: { 0: { cellWidth: 22 }, 1: { cellWidth: 40 }, 3: { cellWidth: 45 }, 4: { cellWidth: 32 } } }) + 7;
  const pend = a.itens.filter(it => toCalc(it).sit !== "concl").sort((x, z) => String(x.tag || x.id).localeCompare(String(z.tag || z.id), "pt-BR", { numeric: true }));
  if (pend.length) y = tab(tit(y, `Itens pendentes do Take Off (${pend.length})`), ["TAG / ID", "Descrição", "%", "Falta"],
    pend.map(it => [atPdfTxt(it.tag || it.id), atPdfTxt(it.desc || it.tipo2 || it.tipo1 || it.tipo || ""), toPct(toCalc(it).pct), atPdfTxt(atPendItem(it).join(" · "))]),
    { columnStyles: { 0: { cellWidth: 40 }, 2: { cellWidth: 18, halign: "right" }, 3: { cellWidth: 95 } } }) + 7;
  const hist = notas.slice().sort((x, z) => String(z.criado_em).localeCompare(String(x.criado_em))).slice(0, 60);
  if (hist.length) tab(tit(y, "Histórico de anotações"), ["Data", "Tipo", "TAG", "Anotação", "Autor"],
    hist.map(n => [String(n.criado_em || "").slice(0, 10).split("-").reverse().join("/"), atPdfTxt(n.dados?.tipo === "lib" ? "Liberação" : atTipoNota(n.dados?.tipo)[1] + (n.dados?.tipo === "pendencia" ? (n.dados?.status === "resolvida" ? " (resolvida)" : " (aberta)") : "")),
      atPdfTxt(n.dados?.tag), atPdfTxt((n.dados?.texto || "") + (n.dados?.fotos?.length ? ` [${n.dados.fotos.length} foto(s)]` : "")), atPdfTxt(n.dados?.autor_nome)]),
    { columnStyles: { 0: { cellWidth: 22 }, 1: { cellWidth: 40 }, 2: { cellWidth: 36 }, 4: { cellWidth: 40 } } });
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor("#7A8090"); doc.text(atPdfTxt(`VÉRTICE · Ativo ${nome} · página ${i} de ${n}`), W - M, doc.internal.pageSize.getHeight() - 6, { align: "right" }); }
  doc.save(`Ativo-${nome.replace(/[^\w-]+/g, "_")}-${hoje()}.pdf`);
}
