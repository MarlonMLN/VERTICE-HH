// ------------------------------------------------------------------ Grade estilo Excel reaproveitável (pedido do MARLON, 14/12/2026)
/**
 * "Quero esse mesmo estilo de tabela no Take Off, nas Ações de Sala de Guerra": a mesma planilha do Efetivo do mapa
 * (efetivo-planilha.js), agora genérica para qualquer tela que registre um adaptador em PG_ADAPT[estado.aba].
 *
 * Como a tela participa:
 *  - a <table> tem a classe "pg-grade"; cada <th> e <td> de dado tem data-k (chave da coluna);
 *  - cada linha de dado tem data-pg-id (registro existente) ou data-pg-novo="n" (linha em branco para incluir);
 *  - o adaptador diz o que cada célula vale e como gravar:
 *      ativo()            → a tela está no modo planilha
 *      pode()             → a conta edita (senão só seleciona e copia)
 *      editavel(k, id)    → a coluna pode ser editada nessa linha (id vazio = linha em branco)
 *      ler(id, k)         → texto da célula para editar e copiar
 *      async gravar([{ id, k, v }])  → grava as mudanças (v é texto); devolve true quando deu certo
 *      linhaHtml(id)      → os <td> da linha já atualizados (a linha é repintada sem redesenhar a tela)
 *      criarVarios([campos]) → (opcional) cria vários de uma vez (colar muitas linhas do Excel num envio só); devolve [id|null]
 *      colarTabela(linhas) → (opcional) recebe o bloco colado; devolve true quando tratou (ex.: veio com linha de cabeçalho)
 *      criar(campos)      → (opcional) cria um registro a partir de uma linha em branco; devolve o id novo ou null
 *                           (enquanto faltar o campo obrigatório, devolve null e os valores ficam guardados na linha)
 *      async excluir(ids) → (opcional) apaga registros (Excluir linha no botão direito)
 *      sugestoes(k)       → (opcional) lista para completar ao digitar
 *      abrir(id)          → (opcional) abre a ficha do registro (botão direito › Abrir)
 *      nome               → como chamar um registro nas mensagens ("ação", "item")
 * Teclas: setas, Shift+setas, Tab, Enter, Home/End, PageUp/PageDown, F2 ou duplo clique editam, Esc cancela,
 * Delete apaga, Ctrl+C / Ctrl+X / Ctrl+V (inclusive blocos do Excel), Ctrl+D copia para baixo, Ctrl+Z desfaz,
 * Ctrl+A seleciona tudo. O que foi copiado fica com a borda tracejada andando, como no Excel.
 */
const PG_ADAPT = {};
const PG_NOVAS = 20;
const pgAd = () => { const a = PG_ADAPT[estado.aba]; return a && a.ativo() ? a : null; };
const pgEst = () => (estado.pg = estado.pg || {});

/** Botão Tabela | Planilha (cada tela guarda o modo com a chave dela). */
function pgModo(chave) { const e = pgEst(); e.modos = e.modos || {}; if (e.modos[chave] == null) { try { e.modos[chave] = localStorage.getItem("vertice_pg_" + chave) || "tabela"; } catch (er) { e.modos[chave] = "tabela"; } } return e.modos[chave] === "planilha"; }
function pgTrocarModo(chave, m) { const e = pgEst(); (e.modos = e.modos || {})[chave] = m; try { localStorage.setItem("vertice_pg_" + chave, m); } catch (er) {} e.sel = null; e.copia = null; desenhar(); }
function pgBotaoModo(chave, dica) {
  const m = pgModo(chave) ? "planilha" : "tabela";
  return `<div class="segmentado pg-modo" title="${esc(dica || "Tabela: clique abre a ficha. Planilha: edita direto nas células, como no Excel.")}">
    <button class="${m === "tabela" ? "sel" : ""}" onclick="pgTrocarModo('${chave}','tabela')">Tabela</button><button class="${m === "planilha" ? "sel" : ""}" onclick="pgTrocarModo('${chave}','planilha')">Planilha</button></div>`;
}
/** Linhas em branco do fim da grade (o adaptador monta as células com linhaBranca). */
const pgQtdNovas = () => Math.max(PG_NOVAS, pgEst().novas || 0);
function pgMaisLinhas() { pgEst().novas = pgQtdNovas() + PG_NOVAS; desenhar(); }
/** Valores já digitados numa linha em branco que ainda não virou registro. */
function pgRascTela() { const e = pgEst(); e.rasc = e.rasc || {}; return (e.rasc[estado.aba] = e.rasc[estado.aba] || {}); }
const pgRasc = i => pgRascTela()[i] || {};
function pgRodapeNovas(ncol, dica) {
  return `<tr class="pg-mais"><td colspan="${ncol}"><button class="bt-txt" onclick="pgMaisLinhas()">＋ ${PG_NOVAS} linhas em branco</button><span class="mudo"> · ${esc(dica || "Digite ou cole (Ctrl+V) do Excel.")}</span></td></tr>`;
}

// ---- Grade na tela: linhas e colunas visíveis, na ordem em que aparecem
const pgTabela = () => pgAd() ? document.querySelector("#conteudo table.pg-grade") : null;
function pgGrade() {
  const t = pgTabela(); if (!t || !t.tHead) return null;
  const cols = [...t.tHead.rows[t.tHead.rows.length - 1].cells].filter(th => th.dataset.k && th.offsetParent !== null).map(th => th.dataset.k);
  const rows = [...t.tBodies[0].rows].filter(r => (r.dataset.pgId || r.dataset.pgNovo != null) && r.offsetParent !== null);
  return { t, cols, rows };
}
const pgChave = tr => tr.dataset.pgId ? "i:" + tr.dataset.pgId : "n:" + tr.dataset.pgNovo;
const pgCelula = (g, r, c) => g.rows[r]?.querySelector(`td[data-k="${g.cols[c]}"]`) || null;
function pgPos(g, td) { const tr = td?.closest("tr"); return tr ? { r: g.rows.indexOf(tr), c: g.cols.indexOf(td.dataset.k) } : null; }
function pgAchar(g, p) { return p ? { r: g.rows.findIndex(tr => pgChave(tr) === p.ch), c: g.cols.indexOf(p.k) } : { r: -1, c: -1 }; }
/** Seleção guardada por registro e coluna, para voltar igual depois de um redesenho. */
function pgSel(g) {
  const s = pgEst().sel; if (!s || !g || s.tela !== estado.aba) return null;
  const a = pgAchar(g, s.a), f = pgAchar(g, s.f);
  return a.r < 0 || a.c < 0 ? null : { a, f: f.r < 0 || f.c < 0 ? a : f };
}
const pgBloco = s => ({ r0: Math.min(s.a.r, s.f.r), r1: Math.max(s.a.r, s.f.r), c0: Math.min(s.a.c, s.f.c), c1: Math.max(s.a.c, s.f.c) });
function pgMarcar(g, a, f, rolar = true) {
  if (!g.rows.length || !g.cols.length) return null;
  const cl = (r, c) => ({ r: Math.max(0, Math.min(g.rows.length - 1, r)), c: Math.max(0, Math.min(g.cols.length - 1, c)) });
  a = cl(a.r, a.c); f = cl(f.r, f.c);
  pgEst().sel = { tela: estado.aba, a: { ch: pgChave(g.rows[a.r]), k: g.cols[a.c] }, f: { ch: pgChave(g.rows[f.r]), k: g.cols[f.c] } };
  g.t.querySelectorAll(".pg-sel, .pg-ativa").forEach(x => x.classList.remove("pg-sel", "pg-ativa"));
  const b = pgBloco({ a, f });
  for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) pgCelula(g, r, c)?.classList.add("pg-sel");
  pgCelula(g, a.r, a.c)?.classList.add("pg-ativa");
  pgMolduras(g);
  const fim = pgCelula(g, f.r, f.c); if (rolar && fim) fim.scrollIntoView({ block: "nearest", inline: "nearest" });
  return { a, f };
}
/** Depois de cada desenho (chamado em desenhar()): devolve a seleção e as molduras. */
function pgDepois() { const g = pgGrade(); if (!g) return; const s = pgSel(g); if (s) pgMarcar(g, s.a, s.f, false); else pgMolduras(g); }

// ---- Molduras: contorno azul da seleção e borda tracejada andando no que foi copiado
function pgRet(g, b, par) {
  const a = pgCelula(g, b.r0, b.c0), z = pgCelula(g, b.r1, b.c1); if (!a || !z) return null;
  const rp = par.getBoundingClientRect(), ra = a.getBoundingClientRect(), rz = z.getBoundingClientRect();
  return { x: ra.left - rp.left - par.clientLeft + par.scrollLeft, y: ra.top - rp.top - par.clientTop + par.scrollTop, w: rz.right - ra.left, h: rz.bottom - ra.top };
}
function pgMolduras(g) {
  g = g || pgGrade(); if (!g) return;
  const par = g.t.parentElement; if (getComputedStyle(par).position === "static") par.style.position = "relative";
  const caixa = (cls, b, svg) => {
    let el = par.querySelector(":scope > ." + cls);
    const r = b && pgRet(g, b, par);
    if (!r) { el?.remove(); return; }
    if (!el) { el = document.createElement("div"); el.className = cls; par.appendChild(el); }
    Object.assign(el.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
    if (svg) el.innerHTML = `<svg width="${r.w}" height="${r.h}"><rect x="1" y="1" width="${Math.max(0, r.w - 2)}" height="${Math.max(0, r.h - 2)}"/></svg>`;
  };
  const s = pgSel(g); caixa("pg-moldura-sel", s && pgBloco(s));
  const cp = pgEst().copia, ca = cp && cp.tela === estado.aba ? pgAchar(g, cp.a) : null, cf = ca && pgAchar(g, cp.f);
  caixa("pg-moldura-cp", ca && ca.r >= 0 && ca.c >= 0 && cf.r >= 0 && cf.c >= 0 ? pgBloco({ a: ca, f: cf }) : null, true);
}
function pgMarcarCopia() { const s = pgEst().sel; if (!s) return; pgEst().copia = { ...s }; pgMolduras(); }
function pgTirarCopia() { if (!pgEst().copia) return; pgEst().copia = null; pgMolduras(); }
window.addEventListener("resize", () => pgMolduras());

// ---- Gravar (com desfazer)
const pgLimpo = v => String(v ?? "").replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
/** mudancas: [{ tr, k, v }]. Registros existentes gravam na hora; linhas em branco viram registro quando o adaptador aceita. */
async function pgAplicar(mudancas, desfazendo) {
  const ad = pgAd(); if (!ad) return;
  if (!ad.pode()) { aviso("Sua conta só visualiza esta tabela."); return; }
  const porLinha = new Map(); let travadas = 0;
  mudancas.forEach(m => {
    const id = m.tr.dataset.pgId || "";
    if (!ad.editavel(m.k, id)) { travadas++; return; }
    const ch = pgChave(m.tr); if (!porLinha.has(ch)) porLinha.set(ch, { tr: m.tr, campos: {} });
    porLinha.get(ch).campos[m.k] = pgLimpo(m.v);
  });
  const mud = [], antes = [], criados = [], pend = [];
  const resultado = (tr, i, d, novo, rasc) => {
    if (novo) { delete rasc[i]; criados.push({ id: novo, tr }); antes.push({ id: novo, criado: true }); }
    else { rasc[i] = d; tr.querySelectorAll("td[data-k]").forEach(td => { if (td.dataset.k in d && !td.querySelector("input")) td.textContent = d[td.dataset.k]; }); }
  };
  for (const { tr, campos } of porLinha.values()) {
    const id = tr.dataset.pgId;
    if (id) { Object.entries(campos).forEach(([k, v]) => { const velho = ad.ler(id, k); if (velho !== v) { mud.push({ id, k, v }); antes.push({ id, k, v: velho }); } }); }
    else if (ad.criar || ad.criarVarios) {
      const i = tr.dataset.pgNovo, rasc = pgRascTela(), d = { ...(rasc[i] || {}), ...campos };
      if (ad.criarVarios) pend.push({ tr, i, d, rasc });
      else resultado(tr, i, d, await ad.criar(d), rasc);
    }
  }
  if (pend.length) { const ids = await ad.criarVarios(pend.map(p => p.d)); pend.forEach((p, j) => resultado(p.tr, p.i, p.d, ids?.[j] || null, p.rasc)); }
  if (travadas && !mud.length && !criados.length && !porLinha.size) aviso("Essas colunas são calculadas ou travadas para a sua conta.");
  if (mud.length && !(await ad.gravar(mud))) return;
  if (antes.length && !desfazendo) { const p = pgEst().desfazer = pgEst().desfazer || {}; (p[estado.aba] = p[estado.aba] || []).push(antes); if (p[estado.aba].length > 50) p[estado.aba].shift(); }
  // Linha em branco que virou registro: troca a identificação e a seleção continua nela.
  const s = pgEst().sel;
  criados.forEach(({ id, tr }) => { const velha = pgChave(tr); delete tr.dataset.pgNovo; tr.dataset.pgId = id; tr.classList.remove("pg-novo");
    if (s) { if (s.a.ch === velha) s.a.ch = "i:" + id; if (s.f.ch === velha) s.f.ch = "i:" + id; } });
  // Registro novo: redesenha a tela (a linha em branco usada volta vazia e o registro entra na lista).
  if (criados.length) desenhar(); else pgRepintar([...new Set(mud.map(m => m.id))]);
}
/** Repinta só as linhas mudadas (sem redesenhar a tela) e devolve a seleção. */
function pgRepintar(ids) {
  const ad = pgAd(), g = pgGrade(); if (!ad || !g) return;
  ids.forEach(id => { const tr = g.rows.find(r => r.dataset.pgId === id); if (tr && !tr.querySelector("input.pg-ed")) { const h = ad.linhaHtml(id); if (h != null) tr.innerHTML = h; } });
  pgDepois();
}
async function pgDesfazer() {
  const ad = pgAd(), pilha = pgEst().desfazer?.[estado.aba], antes = pilha?.pop(); if (!ad || !antes) return aviso("Nada para desfazer.");
  const voltar = antes.filter(x => !x.criado), apagar = antes.filter(x => x.criado).map(x => x.id);
  if (voltar.length && !(await ad.gravar(voltar))) return;
  if (apagar.length && ad.excluir && !(await ad.excluir(apagar))) return;
  if (apagar.length) desenhar(); else pgRepintar([...new Set(voltar.map(x => x.id))]);
  aviso("Desfeito.");
}

// ---- Editar uma célula
function pgEditar(td, inicial) {
  const ad = pgAd(); if (!ad || !td || td.querySelector("input")) return;
  pgTirarCopia();
  if (!ad.pode()) return aviso("Sua conta só visualiza esta tabela.");
  const tr = td.closest("tr"), id = tr.dataset.pgId || "", k = td.dataset.k;
  if (!ad.editavel(k, id)) return aviso("Esta coluna é calculada ou travada para a sua conta.");
  const velho = id ? ad.ler(id, k) : (pgRasc(tr.dataset.pgNovo)[k] || "");
  document.getElementById("pgLista")?.remove();
  const sug = ad.sugestoes ? ad.sugestoes(k) || [] : [];
  const dl = document.createElement("datalist"); dl.id = "pgLista";
  dl.innerHTML = sug.slice(0, 400).map(x => `<option value="${esc(x)}">`).join(""); document.body.appendChild(dl);
  const larg = td.getBoundingClientRect().width;
  td.classList.add("pg-editando"); td.style.minWidth = larg + "px";
  td.innerHTML = `<input class="pg-ed" list="pgLista" autocomplete="off">`;
  const inp = td.firstChild; inp.value = inicial != null ? inicial : velho;
  inp.focus(); const n = inp.value.length; inp.setSelectionRange(n, n);
  let feito = false;
  const fechar = (gravar, mover) => {
    if (feito) return; feito = true;
    const v = inp.value; td.classList.remove("pg-editando"); td.style.minWidth = "";
    if (gravar && pgLimpo(v) !== pgLimpo(velho)) { td.textContent = v; pgAplicar([{ tr, k, v }]); }
    else { const h = id ? ad.linhaHtml(id) : null; if (h != null) { tr.innerHTML = h; pgDepois(); } else td.textContent = velho; }
    if (mover) pgMover(mover.dr, mover.dc, false);
  };
  inp.onkeydown = e => {
    if (e.key === "Enter") { e.preventDefault(); fechar(true, { dr: e.shiftKey ? -1 : 1, dc: 0 }); }
    else if (e.key === "Tab") { e.preventDefault(); fechar(true, { dr: 0, dc: e.shiftKey ? -1 : 1 }); }
    else if (e.key === "Escape") { e.preventDefault(); fechar(false); }
    else if (inicial != null && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); fechar(true, { dr: e.key === "ArrowUp" ? -1 : 1, dc: 0 }); }
    e.stopPropagation();
  };
  inp.onblur = () => fechar(true);
}
function pgMover(dr, dc, estender, ate) {
  const g = pgGrade(); if (!g) return; const s = pgSel(g) || { a: { r: 0, c: 0 }, f: { r: 0, c: 0 } };
  const base = estender ? s.f : s.a;
  let r = base.r + dr, c = base.c + dc;
  if (ate) { if (dr) r = dr > 0 ? g.rows.length - 1 : 0; if (dc) c = dc > 0 ? g.cols.length - 1 : 0; }
  if (estender) pgMarcar(g, s.a, { r, c }); else pgMarcar(g, { r, c }, { r, c });
}

// ---- Copiar, recortar, colar, apagar
function pgTextoCel(g, r, c) {
  const ad = pgAd(), tr = g.rows[r], k = g.cols[c];
  return tr.dataset.pgId ? ad.ler(tr.dataset.pgId, k) : (pgRasc(tr.dataset.pgNovo)[k] || "");
}
function pgTextoBloco() {
  const g = pgGrade(), s = g && pgSel(g); if (!s) return "";
  const b = pgBloco(s), l = [];
  for (let r = b.r0; r <= b.r1; r++) { const lin = []; for (let c = b.c0; c <= b.c1; c++) { const v = String(pgTextoCel(g, r, c) ?? ""); lin.push(/[\t\n"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v); } l.push(lin.join("\t")); }
  return l.join("\r\n");
}
function pgLimpar() {
  const ad = pgAd(), g = pgGrade(), s = g && pgSel(g); if (!s) return;
  const b = pgBloco(s), m = [];
  for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) { const k = g.cols[c], tr = g.rows[r]; if (ad.editavel(k, tr.dataset.pgId || "") && pgTextoCel(g, r, c) !== "" && !(ad.obrigatorio || []).includes(k)) m.push({ tr, k, v: "" }); }
  if ((ad.obrigatorio || []).some(k => { const c = g.cols.indexOf(k); return c >= b.c0 && c <= b.c1; })) aviso(`A coluna obrigatória não é apagada com Delete (para tirar a linha, use o botão direito › Excluir linha).`);
  if (m.length) pgAplicar(m);
}
/** Texto copiado do Excel (tabulação entre colunas, quebra entre linhas; aspas quando a célula tem quebra). */
function pgLerTsv(txt) {
  const linhas = []; let lin = [], cel = "", aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (aspas) { if (ch === '"' && txt[i + 1] === '"') { cel += '"'; i++; } else if (ch === '"') aspas = false; else cel += ch; continue; }
    if (ch === '"' && cel === "") aspas = true;
    else if (ch === "\t") { lin.push(cel); cel = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && txt[i + 1] === "\n") i++; lin.push(cel); linhas.push(lin); lin = []; cel = ""; }
    else cel += ch;
  }
  if (cel !== "" || lin.length) { lin.push(cel); linhas.push(lin); }
  return linhas;
}
async function pgColar(txt) {
  const ad = pgAd(), g = pgGrade(), s = g && pgSel(g); if (!s || txt == null) return;
  if (!ad.pode()) return aviso("Sua conta só visualiza esta tabela.");
  const dados = pgLerTsv(String(txt)); if (!dados.length) return;
  if (dados.length > 1 && ad.colarTabela && await ad.colarTabela(dados)) return;
  const b = pgBloco(s), m = [];
  if (dados.length === 1 && dados[0].length === 1) {
    for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) m.push({ tr: g.rows[r], k: g.cols[c], v: dados[0][0] });
    await pgAplicar(m); return;
  }
  // Bloco: começa na célula de cima à esquerda; se passar do fim e a tela inclui registros, abre mais linhas em branco antes.
  const falta = b.r0 + dados.length - g.rows.length;
  if (falta > 0 && (ad.criar || ad.criarVarios) && !pgEst().colando) { pgEst().novas = pgQtdNovas() + falta + 5; pgEst().colando = true; desenhar(); try { return await pgColar(txt); } finally { pgEst().colando = false; } }
  const n = Math.min(dados.length, g.rows.length - b.r0);
  for (let i = 0; i < n; i++) dados[i].forEach((v, j) => { const c = b.c0 + j; if (c < g.cols.length) m.push({ tr: g.rows[b.r0 + i], k: g.cols[c], v }); });
  const larg = Math.min(g.cols.length - b.c0, Math.max(...dados.map(l => l.length)));
  pgMarcar(g, { r: b.r0, c: b.c0 }, { r: b.r0 + n - 1, c: b.c0 + larg - 1 });
  await pgAplicar(m);
  aviso(`${n} linha(s) colada(s).${n < dados.length ? ` ${dados.length - n} ficaram de fora (fim da tabela).` : ""}`);
}
/** Ctrl+D: copia a primeira linha da seleção para as de baixo. */
function pgPreencherBaixo() {
  const g = pgGrade(), s = g && pgSel(g); if (!s) return; const b = pgBloco(s); if (b.r1 === b.r0) return;
  const m = [];
  for (let c = b.c0; c <= b.c1; c++) { const v = pgTextoCel(g, b.r0, c); for (let r = b.r0 + 1; r <= b.r1; r++) m.push({ tr: g.rows[r], k: g.cols[c], v }); }
  pgAplicar(m);
}
function pgExcluirLinhas() {
  const ad = pgAd(), g = pgGrade(), s = g && pgSel(g); if (!s || !ad.excluir) return; const b = pgBloco(s);
  const ids = g.rows.slice(b.r0, b.r1 + 1).map(tr => tr.dataset.pgId).filter(Boolean); if (!ids.length) return;
  const nome = ad.nome || "registro";
  dialogo("Excluir linhas", `<p style="margin-top:0">Excluir <b>${ids.length}</b> ${esc(nome)}(s)? Isso não tem Ctrl+Z.</p>`, [
    { texto: "Cancelar" },
    { texto: "Excluir", classe: "perigo", acao: () => { ad.excluir(ids).then(ok => { if (!ok) return; pgEst().sel = null; desenhar(); aviso(`${ids.length} ${nome}(s) excluído(s).`); }); } }]);
}
/** Botão direito na grade. */
function pgMenu(ev) {
  const ad = pgAd(), td = ev.target.closest("table.pg-grade td[data-k]"); if (!ad || !td) return;
  ev.preventDefault(); document.getElementById("pgCtx")?.remove();
  const g = pgGrade(), p = pgPos(g, td), s = pgSel(g);
  if (!s || (() => { const b = pgBloco(s); return p.r < b.r0 || p.r > b.r1 || p.c < b.c0 || p.c > b.c1; })()) pgMarcar(g, p, p, false);
  const ed = ad.pode(), tr = td.closest("tr");
  const m = document.createElement("div"); m.id = "pgCtx"; m.className = "menu-lista pg-ctx";
  m.innerHTML = `<button data-a="copiar">Copiar <span class="mudo">Ctrl+C</span></button>${ed ? `<button data-a="recortar">Recortar <span class="mudo">Ctrl+X</span></button><button data-a="colar">Colar <span class="mudo">Ctrl+V</span></button>
    <button data-a="limpar">Apagar conteúdo <span class="mudo">Delete</span></button><button data-a="baixo">Copiar para baixo <span class="mudo">Ctrl+D</span></button><button data-a="desfazer">Desfazer <span class="mudo">Ctrl+Z</span></button>` : ""}
    ${tr.dataset.pgId && ad.abrir ? `<button data-a="abrir">Abrir ${esc(ad.nome || "registro")}</button>` : ""}${ed && ad.excluir ? `<button data-a="excluir" class="perigo">Excluir linha(s)</button>` : ""}`;
  m.style.top = Math.min(ev.clientY, innerHeight - 330) + "px"; m.style.left = Math.min(ev.clientX, innerWidth - 320) + "px";
  m.onclick = async e => { const b = e.target.closest("button"); if (!b) return; m.remove();
    const a = b.dataset.a;
    if (a === "copiar" || a === "recortar") { try { await navigator.clipboard.writeText(pgTextoBloco()); } catch (er) { aviso("O navegador não deixou copiar pelo menu: use Ctrl+C."); return; } if (a === "recortar") { pgTirarCopia(); pgLimpar(); } else pgMarcarCopia(); }
    else if (a === "colar") { try { pgColar(await navigator.clipboard.readText()); } catch (er) { aviso("O navegador não deixou colar pelo menu: use Ctrl+V."); } }
    else if (a === "limpar") pgLimpar();
    else if (a === "baixo") pgPreencherBaixo();
    else if (a === "desfazer") pgDesfazer();
    else if (a === "abrir") ad.abrir(tr.dataset.pgId);
    else if (a === "excluir") pgExcluirLinhas(); };
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener("click", () => m.remove(), { once: true }), 0);
}

// ---- Mouse e teclado (ligados uma vez; só agem numa grade .pg-grade de tela com adaptador no modo planilha)
const pgLivre = () => !document.getElementById("dlg")?.open && !document.querySelector("#mcMenu");
const pgFocoFora = () => { const a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.classList.contains("pg-ed"); };
const pgEditando = () => document.activeElement?.classList.contains("pg-ed");
let pgArrastando = false;
document.addEventListener("mousedown", e => {
  if (e.button !== 0) return;
  const td = e.target.closest?.("table.pg-grade td[data-k]"); if (!td || td.querySelector("input")) return;
  const g = pgGrade(); if (!g) return; const p = pgPos(g, td); if (!p || p.r < 0 || p.c < 0) return;
  e.preventDefault(); document.activeElement?.blur?.();
  const s = pgSel(g);
  if (e.shiftKey && s) pgMarcar(g, s.a, p, false); else pgMarcar(g, p, p, false);
  pgArrastando = true;
});
document.addEventListener("mouseover", e => {
  if (!pgArrastando) return; const td = e.target.closest?.("table.pg-grade td[data-k]"); if (!td) return;
  const g = pgGrade(), s = g && pgSel(g), p = g && pgPos(g, td); if (s && p && p.r >= 0 && p.c >= 0) pgMarcar(g, s.a, p, false);
});
document.addEventListener("mouseup", () => { pgArrastando = false; });
document.addEventListener("dblclick", e => { const td = e.target.closest?.("table.pg-grade td[data-k]"); if (td && pgAd()) pgEditar(td); });
document.addEventListener("contextmenu", e => { if (e.target.closest?.("table.pg-grade td[data-k]") && pgAd()) pgMenu(e); });
document.addEventListener("keydown", e => {
  const g = pgGrade(); if (!g || !pgEst().sel || !pgLivre() || pgFocoFora() || pgEditando()) return;
  const s = pgSel(g); if (!s) return;
  const ctrl = e.ctrlKey || e.metaKey, k = e.key;
  const setas = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (setas[k]) { e.preventDefault(); pgMover(...setas[k], e.shiftKey, ctrl); return; }
  if (k === "Tab") { e.preventDefault(); pgMover(0, e.shiftKey ? -1 : 1, false); return; }
  if (k === "Enter") { e.preventDefault(); pgMover(e.shiftKey ? -1 : 1, 0, false); return; }
  if (k === "Home" || k === "End") { e.preventDefault(); pgMover(0, k === "End" ? 1 : -1, e.shiftKey, true); return; }
  if (k === "PageDown" || k === "PageUp") { e.preventDefault(); pgMover(k === "PageDown" ? 15 : -15, 0, e.shiftKey); return; }
  if (k === "F2") { e.preventDefault(); pgEditar(pgCelula(g, s.a.r, s.a.c)); return; }
  if (k === "Delete" || k === "Backspace") { e.preventDefault(); pgTirarCopia(); pgLimpar(); return; }
  if (k === "Escape") { if (pgEst().copia) { pgTirarCopia(); return; } pgEst().sel = null; g.t.querySelectorAll(".pg-sel, .pg-ativa").forEach(x => x.classList.remove("pg-sel", "pg-ativa")); pgMolduras(g); return; }
  if (ctrl && (k === "z" || k === "Z")) { e.preventDefault(); pgDesfazer(); return; }
  if (ctrl && (k === "d" || k === "D")) { e.preventDefault(); pgPreencherBaixo(); return; }
  if (ctrl && (k === "a" || k === "A")) { e.preventDefault(); pgMarcar(g, { r: 0, c: 0 }, { r: g.rows.length - 1, c: g.cols.length - 1 }, false); return; }
  if (!ctrl && !e.altKey && k.length === 1) { e.preventDefault(); pgMarcar(g, s.a, s.a, false); pgEditar(pgCelula(g, s.a.r, s.a.c), k); }
});
// Copiar / recortar / colar pelo teclado: usa a área de transferência do navegador (funciona com o Excel).
const pgTeclaVale = () => pgTabela() && pgEst().sel && !pgFocoFora() && !pgEditando();
document.addEventListener("copy", e => { if (!pgTeclaVale()) return; e.preventDefault(); e.clipboardData.setData("text/plain", pgTextoBloco()); pgMarcarCopia(); });
document.addEventListener("cut", e => { if (!pgTeclaVale()) return; e.preventDefault(); e.clipboardData.setData("text/plain", pgTextoBloco()); pgTirarCopia(); pgLimpar(); });
document.addEventListener("paste", e => { if (!pgTeclaVale() || !pgLivre()) return; e.preventDefault(); pgColar(e.clipboardData.getData("text/plain")); });

// ---- Conversões de texto usadas pelos adaptadores
/** Número digitado ou colado do Excel: "1.234,56", "1234.56", "12,5" → número; vazio → null; inválido → NaN. */
function pgNum(v) {
  let s = String(v ?? "").trim().replace(/\s/g, ""); if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s); return Number.isFinite(n) ? n : NaN;
}
/** Data digitada ou colada: dd/mm/aaaa, dd/mm/aa, aaaa-mm-dd ou número de série do Excel → "aaaa-mm-dd"; vazio → "". */
function pgData(v) {
  const s = String(v ?? "").trim(); if (!s) return "";
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) { const a = m[3].length === 2 ? "20" + m[3] : m[3]; return `${a}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; }
  if (/^\d{5}$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + Number(s) * 864e5); return d.toISOString().slice(0, 10); }
  return null;
}
