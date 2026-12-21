// VÉRTICE · Menu de coluna no estilo do Microsoft Lists (pedido do MARLON, 26/11/2026).
// Cada cabeçalho ganha "⌄" com: A a Z, Z a A, Filtrar por (lista de valores com busca), Agrupar por <coluna>,
// Configurações da coluna (ocultar/mostrar) e Totais (contagem, soma, média, mínimo, máximo).
// Funciona em cima da tabela já desenhada (reordena/esconde as linhas no DOM), então vale para qualquer tela da lista
// MENU_COL_TELAS sem mexer em como cada tela monta a tabela. Ordenar, filtros, agrupar, colunas ocultas e totais ficam
// guardados neste navegador. Nessas telas as barras de filtro antigas saíram (pedido do MARLON, 26/11/2026).

const MENU_COL_TELAS = new Set(["wlaacoes", "cronacoes", "supmapa", "supcompras", "supoin", "suprec", "suppq", "efcad", "toresumo", "toitens", "topq", "topainel", "toconf"]);
const menuColAtivo = () => MENU_COL_TELAS.has(estado.aba) || (estado.aba === "programacao" && estado.visao === "pendencias");
function mcGuardados() { try { return JSON.parse(localStorage.getItem("vertice_menu_col") || "{}") || {}; } catch (e) { return {}; } }
function mcEstado(k) {
  const m = estado.menuCol = estado.menuCol || {};
  if (!m[k]) { const g = mcGuardados()[k] || {}; m[k] = { ord: g.ord || null, grupo: g.grupo ?? null, ocultas: g.ocultas || [], totais: g.totais || {}, filtros: g.filtros || {}, fechados: [] }; }
  return m[k];
}
function mcGravar(k) {
  const s = mcEstado(k), g = mcGuardados(); g[k] = { ord: s.ord, grupo: s.grupo, ocultas: s.ocultas, totais: s.totais, filtros: s.filtros };
  try { localStorage.setItem("vertice_menu_col", JSON.stringify(g)); } catch (e) {}
}
const mcNome = th => { const c = (th.querySelector(".pf-th > span") || th).cloneNode(true);
  c.querySelectorAll("button, input, select, textarea, .mc-bt").forEach(x => x.remove());
  c.querySelectorAll("small").forEach(x => { x.textContent = x.textContent.trim() ? ` (${x.textContent.trim()})` : ""; }); // ex.: QTDE ACM (planilha) × QTDE ACM (sistema)
  return c.textContent.replace(/\s+/g, " ").trim(); };
function mcValor(td) {
  if (!td) return "";
  const c = td.querySelector("select, input:not([type=checkbox]), textarea"); if (c && c.value != null && !td.textContent.trim()) return String(c.value).trim();
  return (td.innerText || td.textContent || "").replace(/\s+/g, " ").trim();
}
/** Layouts salvos (item 1 da lista do P6, pedido do MARLON 26/11/2026): visões com nome por tabela, neste navegador. */
function mcLayouts(k) { try { return (JSON.parse(localStorage.getItem("vertice_menu_col_layouts") || "{}") || {})[k] || []; } catch (e) { return []; } }
function mcGravarLayouts(k, ls) {
  try { const g = JSON.parse(localStorage.getItem("vertice_menu_col_layouts") || "{}") || {}; g[k] = ls; localStorage.setItem("vertice_menu_col_layouts", JSON.stringify(g)); } catch (e) {}
}
/** Número (1.234,56 · 12% · R$ 10) ou data (dd/mm/aaaa) para ordenar e totalizar. */
function mcNum(v) {
  const d = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(v); if (d) return { t: "d", n: +(d[3] + d[2] + d[1]) };
  const s = v.replace(/R\$|%|\s/g, ""); if (!/^-?[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const n = Number(/,\d+$/.test(s) || /\.\d{3}(\.|$)/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""));
  return Number.isFinite(n) ? { t: "n", n } : null;
}
function mcComparar(a, b) {
  const x = mcNum(a), y = mcNum(b);
  if (!a && b) return 1; if (a && !b) return -1;
  if (x && y && x.t === y.t) return x.n - y.n;
  return a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });
}

/** Chamado depois de cada desenho da tela. */
function menuColunas() {
  if (!menuColAtivo()) return;
  const tabs = [...document.querySelectorAll("#conteudo table")].filter(t => t.tHead && t.tBodies[0] && !t.closest("td") && !t.closest("dialog"));
  tabs.forEach((t, ti) => {
    const cab = t.tHead.rows[t.tHead.rows.length - 1]; if (!cab) return;
    const ths = [...cab.cells]; if (ths.length < 2 || ths.some(th => th.colSpan > 1)) return;
    const k = t.dataset.mcChave || [estado.aba, estado.aba === "programacao" ? "pend" : "", ti].join("|"), s = mcEstado(k);
    t.dataset.mc = k; t.classList.add("mc-tab");
    ths.forEach((th, i) => {
      const nome = mcNome(th); if (!nome) return;
      th.dataset.mcCol = i;
      const filtrada = s.filtros[i]?.length, ord = s.ord && s.ord.c === i ? s.ord.d : "";
      const bt = document.createElement("button"); bt.type = "button"; bt.className = "mc-bt" + (filtrada || ord || s.grupo === i ? " on" : "");
      bt.title = `${nome}: ordenar, filtrar, agrupar, totais`; bt.setAttribute("aria-label", bt.title);
      bt.innerHTML = `${filtrada ? `<i class="mc-ic-f" title="Filtrada">⏷</i>` : ""}${ord ? `<i>${ord === "asc" ? "↑" : "↓"}</i>` : ""}<span>⌄</span>`;
      bt.addEventListener("click", e => { e.stopPropagation(); e.preventDefault(); mcAbrir(t, i, bt); });
      bt.addEventListener("pointerdown", e => e.stopPropagation());
      (th.querySelector(".pf-th > span") || th).appendChild(bt);
    });
    mcAplicar(t);
  });
}
/** Linhas de dados (com o mesmo nº de células do cabeçalho) e as linhas de detalhe que vêm logo depois delas. */
function mcUnidades(t) {
  const n = t.tHead.rows[t.tHead.rows.length - 1].cells.length, us = [];
  [...t.tBodies[0].rows].forEach(r => {
    if (r.classList.contains("mc-grp")) { r.remove(); return; }
    // Linha de resumo (seção com nível, ex.: itens-pai da PQ no Mapa de Suprimentos): aparece só se tiver alguma linha visível abaixo dela.
    if (r.classList.contains("mc-sec")) { us.push({ r, extra: [], v: null, sec: +r.dataset.nivel || 1 }); return; }
    const cs = [...r.cells].reduce((a, c) => a + c.colSpan, 0);
    if (r.cells.length === n) us.push({ r, extra: [], v: [...r.cells].map(mcValor) });
    else if (us.length && cs >= n - 1 && r.cells.length !== 1) us[us.length - 1].extra.push(r);
    else if (us.length && r.cells.length === 1 && r.cells[0].colSpan >= n && !r.textContent.trim().startsWith("Nenhum")) us[us.length - 1].extra.push(r);
    else us.push({ r, extra: [], v: null }); // linha "Nenhum…" ou de resumo: fica onde está
  });
  return us;
}
/** Valores das linhas lidos de novo das células (a linha pode ter sido editada no lugar, como no modo planilha do Take Off,
 * sem redesenhar a tela): sem isso o filtro continuava mostrando o valor antigo (pedido do MARLON, 17/12/2026). */
function mcReler(t) { (t._mcOrig || []).forEach(u => { if (u.v && u.r.cells.length === u.v.length) u.v = [...u.r.cells].map(mcValor); }); }
function mcAplicar(t) {
  const k = t.dataset.mc, s = mcEstado(k), ths = [...t.tHead.rows[t.tHead.rows.length - 1].cells], tb = t.tBodies[0];
  if (!t._mcOrig) t._mcOrig = mcUnidades(t); else mcReler(t); // ordem original da tela
  const us = t._mcOrig.filter(u => u.v), fixas = t._mcOrig.filter(u => !u.v && !u.sec), secs = t._mcOrig.filter(u => u.sec);
  // Filtros
  const filt = Object.entries(s.filtros).filter(([, v]) => v && v.length);
  let vis = us.filter(u => filt.every(([c, vals]) => vals.includes(u.v[c] ?? "")));
  // Campo de pesquisa da tabela (pedido do MARLON, 27/11/2026): todas as palavras digitadas em qualquer coluna da linha.
  const q = mcPalavras(s.busca);
  if (q.length) vis = vis.filter(u => { const txt = normItem([...u.v, ...u.extra.map(r => r.textContent)].join(" ")); return q.every(w => txt.includes(w)); });
  // Ordenar (estável) e agrupar
  if (s.ord && s.ord.c < ths.length) { const { c, d } = s.ord; vis = vis.map((u, i) => [u, i]).sort((a, b) => (d === "desc" ? -1 : 1) * mcComparar(a[0].v[c], b[0].v[c]) || a[1] - b[1]).map(x => x[0]); }
  us.forEach(u => [u.r, ...u.extra].forEach(r => r.remove())); secs.forEach(u => u.r.remove());
  t.querySelectorAll("tr.mc-grp").forEach(r => r.remove());
  const por = s.grupo != null && s.grupo < ths.length ? s.grupo : null, n = ths.length;
  const linhaGrupo = (val, l) => { const tr = document.createElement("tr"); tr.className = "mc-grp"; const fech = s.fechados.includes(val);
    tr.innerHTML = `<td colspan="${n}"><span class="mc-grp-txt"><button type="button" class="mc-grp-bt" aria-expanded="${!fech}">${fech ? "▸" : "▾"}</button><b>${esc(mcNome(ths[por]))}: ${esc(val || "(vazio)")}</b><span class="mc-grp-n">${l.length}</span>${mcTotaisTxt(s, ths, l)}</span></td>`;
    tr.addEventListener("click", e => { e.stopPropagation(); s.fechados = fech ? s.fechados.filter(x => x !== val) : [...s.fechados, val]; mcAplicar(t); });
    return tr; };
  const frag = document.createDocumentFragment();
  if (por != null) {
    const m = new Map(); vis.forEach(u => { const g = u.v[por] ?? ""; (m.get(g) || m.set(g, []).get(g)).push(u); });
    const chaves = [...m.keys()].sort((a, b) => (s.ord && s.ord.c === por && s.ord.d === "desc" ? -1 : 1) * mcComparar(a, b));
    chaves.forEach(g => { frag.appendChild(linhaGrupo(g, m.get(g))); if (!s.fechados.includes(g)) m.get(g).forEach(u => [u.r, ...u.extra].forEach(r => frag.appendChild(r))); });
  } else if (secs.length && !s.ord) {
    // Na ordem original, com as linhas de resumo de cima de cada linha visível.
    const ver = new Set(vis), pilha = [];
    t._mcOrig.forEach(u => {
      if (u.sec) { while (pilha.length && pilha[pilha.length - 1].u.sec >= u.sec) pilha.pop(); pilha.push({ u, foi: false }); return; }
      if (!ver.has(u)) return;
      pilha.forEach(p => { if (!p.foi) { frag.appendChild(p.u.r); p.foi = true; } });
      [u.r, ...u.extra].forEach(r => frag.appendChild(r));
    });
  } else vis.forEach(u => [u.r, ...u.extra].forEach(r => frag.appendChild(r)));
  tb.appendChild(frag);
  fixas.forEach(u => { if (u.r.parentNode !== tb) tb.appendChild(u.r); });
  let vazio = tb.querySelector("tr.mc-vazio");
  if (!vis.length && us.length) { if (!vazio) { vazio = document.createElement("tr"); vazio.className = "mc-vazio"; vazio.innerHTML = `<td colspan="${n}">Nenhuma linha com a pesquisa ou os filtros das colunas. <button type="button" class="bt-txt">Limpar filtros</button></td>`; vazio.querySelector("button").onclick = () => { s.filtros = {}; s.busca = ""; menuColRedesenhar(t); }; tb.appendChild(vazio); } }
  else if (vazio) vazio.remove();
  // Colunas ocultas
  const cols = t.querySelector("colgroup");
  ths.forEach((th, i) => { const o = s.ocultas.includes(i); th.classList.toggle("mc-oculta", o); if (cols?.children[i]) cols.children[i].style.visibility = o ? "collapse" : ""; });
  [...tb.rows].forEach(r => { if (r.cells.length === n) [...r.cells].forEach((c, i) => c.classList.toggle("mc-oculta", s.ocultas.includes(i))); });
  // Totais no rodapé
  let tf = t.querySelector("tfoot.mc-tot"); const temTot = Object.values(s.totais).some(Boolean);
  if (temTot) {
    if (!tf) { tf = document.createElement("tfoot"); tf.className = "mc-tot"; t.appendChild(tf); }
    tf.innerHTML = `<tr>${ths.map((_, i) => `<td class="${s.ocultas.includes(i) ? "mc-oculta" : ""}">${s.totais[i] ? mcTotal(s.totais[i], vis.map(u => u.v[i])) : ""}</td>`).join("")}</tr>`;
  } else if (tf) tf.remove();
  // Faixa com o que está ativo
  mcFaixa(t, s, ths, vis.length, us.length);
  // Tela que mostra só as primeiras linhas ("Mostrar todos/mais"): com filtro, ordem ou grupo, carrega tudo para valer na lista inteira.
  if (filt.length || q.length || s.ord || por != null) {
    const box = t.closest(".wla-tab-box, .cartao, .pend-plan") || t.parentNode;
    const mais = [...box.querySelectorAll("button")].find(b => !b.closest("table") && /^Mostrar (todos|todas|mais)\b/i.test(b.textContent.trim()));
    if (mais) setTimeout(() => { if (mais.isConnected) mais.click(); }, 0);
  }
}
const MC_TOT = { cont: "Contagem", soma: "Soma", media: "Média", min: "Mínimo", max: "Máximo" };
function mcTotal(tipo, vals) {
  const nn = vals.map(mcNum).filter(x => x && x.t === "n").map(x => x.n), ne = vals.filter(v => v !== "");
  const f = x => x.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (tipo === "cont") return `<small>Contagem</small><b>${ne.length}</b>`;
  if (!nn.length) return `<small>${MC_TOT[tipo]}</small><b>—</b>`;
  const v = tipo === "soma" ? nn.reduce((a, b) => a + b, 0) : tipo === "media" ? nn.reduce((a, b) => a + b, 0) / nn.length : tipo === "min" ? Math.min(...nn) : Math.max(...nn);
  return `<small>${MC_TOT[tipo]}</small><b>${f(v)}</b>`;
}
function mcTotaisTxt(s, ths, l) {
  const t = Object.entries(s.totais).filter(([, v]) => v); if (!t.length) return "";
  return t.map(([c, tp]) => `<span class="mc-grp-tot">${esc(mcNome(ths[c]))}: ${mcTotal(tp, l.map(u => u.v[c])).replace(/<[^>]+>/g, " ").trim()}</span>`).join("");
}
const mcPalavras = v => normItem(v || "").split(/\s+/).filter(Boolean);
function mcFaixa(t, s, ths, nVis, nTot) {
  const box = t.closest(".wla-rolagem, .tab-app, .tabela, .to-rol-p") || t;
  // A tela pode reservar um lugar para a faixa (ex.: Efetivo do mapa põe a pesquisa na barra de cima, 10/12/2026).
  const destino = t.closest("[data-mc-faixa-em]") ? document.getElementById(t.closest("[data-mc-faixa-em]").dataset.mcFaixaEm) : null;
  let f = destino ? destino.querySelector(".mc-faixa") : box.previousElementSibling?.classList?.contains("mc-faixa") ? box.previousElementSibling : null;
  const partes = [];
  Object.entries(s.filtros).filter(([, v]) => v && v.length).forEach(([c, v]) => partes.push(`<span class="mc-chip">Filtro ${esc(mcNome(ths[c]))}: ${v.length === 1 ? esc(v[0] || "(vazio)") : v.length + " valores"}<button type="button" data-f="${c}" title="Tirar filtro">✕</button></span>`));
  if (s.ord && ths[s.ord.c]) partes.push(`<span class="mc-chip">Ordem: ${esc(mcNome(ths[s.ord.c]))} ${s.ord.d === "asc" ? "A a Z" : "Z a A"}<button type="button" data-x="ord" title="Voltar à ordem da tela">✕</button></span>`);
  if (s.grupo != null && ths[s.grupo]) partes.push(`<span class="mc-chip">Agrupado por ${esc(mcNome(ths[s.grupo]))}<button type="button" data-x="grupo" title="Desagrupar">✕</button></span>`);
  if (s.ocultas.length) partes.push(`<span class="mc-chip">${s.ocultas.length} coluna(s) oculta(s)<button type="button" data-x="ocultas" title="Mostrar todas">✕</button></span>`);
  if (!f) { f = document.createElement("div"); f.className = "mc-faixa"; if (destino) destino.appendChild(f); else box.parentNode.insertBefore(f, box); }
  // O campo de pesquisa fica fixo na faixa (não é redesenhado a cada letra, para não perder o cursor).
  let pq = f.querySelector(".mc-pesq");
  if (!pq) {
    f.innerHTML = `<label class="mc-pesq"><svg class="mc-lupa" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" placeholder="Pesquisar nesta tabela" aria-label="Pesquisar nesta tabela"></label><span class="mc-info"></span>`;
    pq = f.querySelector(".mc-pesq");
  }
  const inp = pq.querySelector("input");
  if (document.activeElement !== inp && inp.value !== (s.busca || "")) inp.value = s.busca || "";
  inp.oninput = () => { s.busca = inp.value; clearTimeout(inp._t); inp._t = setTimeout(() => { if (t.isConnected) mcAplicar(t); else menuColRedesenhar(t); }, 150); };
  // A tela pode ser redesenhada enquanto se digita (ex.: carregar "Mostrar todos"): o cursor volta para o campo novo.
  inp.onfocus = () => { estado.mcFocoBusca = t.dataset.mc; }; inp.onblur = () => { setTimeout(() => { if (inp.isConnected && estado.mcFocoBusca === t.dataset.mc) estado.mcFocoBusca = null; }, 0); };
  if (estado.mcFocoBusca === t.dataset.mc && document.activeElement !== inp && !document.querySelector("dialog[open], #mcMenu")) { inp.focus(); const n = inp.value.length; try { inp.setSelectionRange(n, n); } catch (e) {} }
  inp.onkeydown = e => { if (e.key === "Escape" && inp.value) { e.stopPropagation(); inp.value = ""; inp.oninput(); } };
  const info = f.querySelector(".mc-info");
  const conta = `<span class="mudo">${nVis !== nTot ? `${nVis} de ${nTot}` : nTot} linha(s)</span>`;
  if (!partes.length && !s.busca) info.innerHTML = conta + `<span class="mudo">· use o ⌄ de cada coluna para ordenar, filtrar, agrupar e somar</span>`;
  else info.innerHTML = `${partes.join("")}${conta}<button type="button" class="bt-txt" data-x="tudo">Limpar tudo</button>`;
  info.onclick = e => { const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.f != null) delete s.filtros[b.dataset.f];
    else if (b.dataset.x === "ord") s.ord = null; else if (b.dataset.x === "grupo") s.grupo = null; else if (b.dataset.x === "ocultas") s.ocultas = [];
    else if (b.dataset.x === "tudo") { s.filtros = {}; s.ord = null; s.grupo = null; s.ocultas = []; s.totais = {}; s.busca = ""; inp.value = ""; }
    mcGravar(t.dataset.mc); menuColRedesenhar(t); };
}
function menuColRedesenhar(t) {
  const k = t.dataset.mc, nova = document.querySelector(`#conteudo table[data-mc="${CSS.escape(k)}"]`) || t;
  // Atualiza os botões do cabeçalho e reaplica sem redesenhar a tela inteira.
  nova.querySelectorAll(".mc-bt").forEach(b => b.remove());
  const ths = [...nova.tHead.rows[nova.tHead.rows.length - 1].cells], s = mcEstado(k);
  ths.forEach((th, i) => {
    if (th.dataset.mcCol == null) return;
    const filtrada = s.filtros[i]?.length, ord = s.ord && s.ord.c === i ? s.ord.d : "";
    const bt = document.createElement("button"); bt.type = "button"; bt.className = "mc-bt" + (filtrada || ord || s.grupo === i ? " on" : "");
    bt.title = `${mcNome(th)}: ordenar, filtrar, agrupar, totais`;
    bt.innerHTML = `${filtrada ? `<i class="mc-ic-f">⏷</i>` : ""}${ord ? `<i>${ord === "asc" ? "↑" : "↓"}</i>` : ""}<span>⌄</span>`;
    bt.addEventListener("click", e => { e.stopPropagation(); e.preventDefault(); mcAbrir(nova, i, bt); });
    bt.addEventListener("pointerdown", e => e.stopPropagation());
    (th.querySelector(".pf-th > span") || th).appendChild(bt);
  });
  mcAplicar(nova);
}

// ---- Janela do menu
function mcFechar() { document.getElementById("mcMenu")?.remove(); }
function mcAbrir(t, i, bt) {
  mcFechar();
  const k = t.dataset.mc, s = mcEstado(k), ths = [...t.tHead.rows[t.tHead.rows.length - 1].cells], nome = mcNome(ths[i]);
  const m = document.createElement("div"); m.id = "mcMenu"; m.className = "mc-menu"; m.setAttribute("role", "menu");
  const it = (acao, txt, extra = "") => `<button type="button" role="menuitem" data-a="${acao}" ${extra}>${txt}</button>`;
  const principal = () => `${it("asc", "A a Z", s.ord?.c === i && s.ord.d === "asc" ? 'class="sel"' : "")}${it("desc", "Z a A", s.ord?.c === i && s.ord.d === "desc" ? 'class="sel"' : "")}<hr>
    ${it("filtro", `Filtrar por${s.filtros[i]?.length ? ` <em>(${s.filtros[i].length})</em>` : ""}`)}${it("grupo", s.grupo === i ? `Desagrupar` : `Agrupar por ${esc(nome)}`)}<hr>
    ${it("cfg", `Configurações da coluna <span class="mc-seta">›</span>`)}${it("lay", `Layouts salvos${mcLayouts(k).length ? ` <em>(${mcLayouts(k).length})</em>` : ""} <span class="mc-seta">›</span>`)}${it("tot", `Totais${s.totais[i] ? ` <em>(${MC_TOT[s.totais[i]]})</em>` : ""} <span class="mc-seta">›</span>`)}`;
  const cfg = () => `${it("voltar", "‹ Configurações da coluna")}<hr>${it("ocultar", "Ocultar esta coluna")}${s.ocultas.length ? it("mostrar", `Mostrar colunas ocultas (${s.ocultas.length})`) : ""}<hr>${it("limpar", "Limpar ordem, filtros e agrupamento da tabela")}`;
  const tot = () => `${it("voltar", "‹ Totais")}<hr>${it("t:", "Nenhum", !s.totais[i] ? 'class="sel"' : "")}${Object.entries(MC_TOT).map(([kk, tt]) => it("t:" + kk, tt, s.totais[i] === kk ? 'class="sel"' : "")).join("")}`;
  const lay = () => `${it("voltar", "‹ Layouts salvos")}<hr><p class="mc-dica">Guarda ordem, filtros, agrupamento, colunas ocultas e totais desta tabela com um nome.</p>
    ${mcLayouts(k).map((l, n) => `<div class="mc-lay">${it("l:" + n, esc(l.nome))}<button type="button" class="mc-lay-x" data-a="lx:${n}" title="Apagar layout ${esc(l.nome)}" aria-label="Apagar layout ${esc(l.nome)}">✕</button></div>`).join("") || `<p class="mudo mc-dica">Nenhum layout salvo ainda.</p>`}
    <hr><input class="mc-nome-lay" placeholder="Nome do layout (ex.: Elétrica atrasadas)" aria-label="Nome do layout"><div class="mc-acoes"><button type="button" class="primario" data-a="lsalvar">Salvar layout atual</button></div>`;
  const filtro = () => {
    mcReler(t);
    const us = (t._mcOrig || mcUnidades(t)).filter(u => u.v), outros = Object.entries(s.filtros).filter(([c, v]) => +c !== i && v && v.length);
    const base = us.filter(u => outros.every(([c, vals]) => vals.includes(u.v[c] ?? "")));
    const cont = new Map(); base.forEach(u => { const v = u.v[i] ?? ""; cont.set(v, (cont.get(v) || 0) + 1); });
    const vals = [...cont.keys()].sort(mcComparar), sel = new Set(s.filtros[i]?.length ? s.filtros[i] : vals);
    return `${it("voltar", "‹ Filtrar por " + esc(nome))}<hr><input class="mc-busca" placeholder="Procurar valor…" aria-label="Procurar valor">
      <label class="mc-ck mc-todos"><input type="checkbox" ${sel.size === vals.length ? "checked" : ""}> <b>Selecionar tudo</b></label>
      <div class="mc-vals">${vals.map(v => `<label class="mc-ck" data-v="${esc(normItem(v))}"><input type="checkbox" value="${esc(v)}" ${sel.has(v) ? "checked" : ""}> <span>${esc(v || "(vazio)")}</span><small>${cont.get(v)}</small></label>`).join("")}</div>
      <div class="mc-acoes"><button type="button" class="bt-sec" data-a="flimpar">Limpar</button><button type="button" class="primario" data-a="faplicar">Aplicar</button></div>`;
  };
  const pagina = p => { m.dataset.p = p; m.innerHTML = p === "cfg" ? cfg() : p === "lay" ? lay() : p === "tot" ? tot() : p === "filtro" ? filtro() : principal();
    if (p === "filtro") {
      const busca = m.querySelector(".mc-busca"), todos = m.querySelector(".mc-todos input");
      busca.addEventListener("input", () => { const q = normItem(busca.value); m.querySelectorAll(".mc-vals .mc-ck").forEach(l => l.style.display = !q || l.dataset.v.includes(q) ? "" : "none"); });
      todos.addEventListener("change", () => m.querySelectorAll(".mc-vals .mc-ck").forEach(l => { if (l.style.display !== "none") l.querySelector("input").checked = todos.checked; }));
      setTimeout(() => busca.focus(), 0);
    } else m.querySelector("button")?.focus();
    posicionar(); };
  const salvar = () => { mcGravar(k); menuColRedesenhar(t); };
  m.addEventListener("click", e => {
    e.stopPropagation(); const b = e.target.closest("button[data-a]"); if (!b) return; const a = b.dataset.a;
    if (a === "asc" || a === "desc") { s.ord = { c: i, d: a }; mcFechar(); return salvar(); }
    if (a === "grupo") { s.grupo = s.grupo === i ? null : i; s.fechados = []; mcFechar(); return salvar(); }
    if (a === "filtro" || a === "cfg" || a === "tot" || a === "lay") return pagina(a);
    if (a === "lsalvar") { const nm = m.querySelector(".mc-nome-lay").value.trim(); if (!nm) return m.querySelector(".mc-nome-lay").focus();
      const ls = mcLayouts(k).filter(l => l.nome !== nm); ls.push({ nome: nm, ord: s.ord, grupo: s.grupo, ocultas: s.ocultas, totais: s.totais, filtros: s.filtros }); mcGravarLayouts(k, ls); return pagina("lay"); }
    if (a.startsWith("lx:")) { const ls = mcLayouts(k); ls.splice(+a.slice(3), 1); mcGravarLayouts(k, ls); return pagina("lay"); }
    if (a.startsWith("l:")) { const l = mcLayouts(k)[+a.slice(2)]; if (l) Object.assign(s, { ord: l.ord || null, grupo: l.grupo ?? null, ocultas: [...(l.ocultas || [])], totais: { ...(l.totais || {}) }, filtros: JSON.parse(JSON.stringify(l.filtros || {})), fechados: [] }); mcFechar(); return salvar(); }
    if (a === "voltar") return pagina("");
    if (a === "ocultar") { s.ocultas = [...new Set([...s.ocultas, i])]; mcFechar(); return salvar(); }
    if (a === "mostrar") { s.ocultas = []; mcFechar(); return salvar(); }
    if (a === "limpar") { s.filtros = {}; s.ord = null; s.grupo = null; mcFechar(); return salvar(); }
    if (a.startsWith("t:")) { const tp = a.slice(2); if (tp) s.totais[i] = tp; else delete s.totais[i]; mcFechar(); return salvar(); }
    if (a === "flimpar") { delete s.filtros[i]; mcFechar(); return salvar(); }
    if (a === "faplicar") {
      const cks = [...m.querySelectorAll(".mc-vals input")], marc = cks.filter(c => c.checked).map(c => c.value);
      if (marc.length === cks.length || !marc.length) delete s.filtros[i]; else s.filtros[i] = marc;
      mcFechar(); return salvar();
    }
  });
  m.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); mcFechar(); bt.focus(); } if (e.key === "Enter" && e.target.classList.contains("mc-nome-lay")) m.querySelector('[data-a="lsalvar"]')?.click();
    if (e.key === "Enter" && e.target.classList.contains("mc-busca")) m.querySelector('[data-a="faplicar"]')?.click(); });
  (bt.closest("dialog[open]") || document.body).appendChild(m);
  function posicionar() {
    const r = bt.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    let x = Math.min(r.left, innerWidth - w - 8), y = r.bottom + 4; if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 4);
    m.style.left = Math.max(8, x) + "px"; m.style.top = y + "px";
  }
  pagina("");
}
document.addEventListener("click", e => { const m = document.getElementById("mcMenu"); if (m && !m.contains(e.target)) mcFechar(); });
addEventListener("resize", mcFechar);
