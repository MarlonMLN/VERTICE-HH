// ------------------------------------------------------------------ Efetivo do mapa em modo planilha (pedido do MARLON, 14/12/2026)
/**
 * "Quero mudar para estilo tabela e passar a editar o efetivo parecido com o Excel, função de copiar e colar e tudo mais."
 * Na tela Mapa de Efetivo › Efetivo, o botão Tabela | Planilha troca o jeito de editar:
 *  - Tabela: como antes (clique na linha abre a ficha da pessoa).
 *  - Planilha: grade estilo Excel. Clicar seleciona a célula; arrastar ou Shift+setas seleciona um bloco; digitar ou
 *    F2/duplo clique edita; Enter/Tab confirmam e andam; Esc cancela; Delete apaga; Ctrl+C/Ctrl+X/Ctrl+V copiam,
 *    recortam e colam (inclusive blocos copiados do Excel); Ctrl+D copia para baixo; Ctrl+Z desfaz; Ctrl+A seleciona tudo.
 *    No fim da grade ficam linhas em branco para incluir pessoas (a pessoa é gravada quando a linha ganha um NOME).
 * Cada alteração grava na hora (ef_itens) e só troca o texto das células: a grade não é redesenhada a cada tecla.
 * A ordem das linhas e colunas é a que está na tela (o menu de coluna pode ordenar, filtrar e esconder colunas).
 */
const EFM_PLAN_NOVAS = 20;
const efmModoPlan = () => { if (estado.efmModo == null) { try { estado.efmModo = localStorage.getItem("vertice_efm_modo") || "tabela"; } catch (e) { estado.efmModo = "tabela"; } } return estado.efmModo === "planilha"; };
function efmTrocarModo(m) { estado.efmModo = m; try { localStorage.setItem("vertice_efm_modo", m); } catch (e) {} estado.efmSel = null; desenhar(); }
function efmBotaoModo() {
  const m = efmModoPlan() ? "planilha" : "tabela";
  return `<div class="segmentado efm-modo" title="Tabela: clique abre a ficha da pessoa. Planilha: edita direto nas células, como no Excel.">
    <button class="${m === "tabela" ? "sel" : ""}" onclick="efmTrocarModo('tabela')">Tabela</button><button class="${m === "planilha" ? "sel" : ""}" onclick="efmTrocarModo('planilha')">Planilha</button></div>`;
}
/** Campo gravado por coluna (a coluna SITUAÇÃO mostra e grava a situação do RH). */
const efmPlanCampo = k => k === "situacao" ? "statusRh" : k;
const efmPlanTexto = (c, k) => k === "situacao" ? String(c.statusRh || "") : String(c[k] ?? "");

/** Linhas da grade: as pessoas (na ordem da tela) e, para quem edita, linhas em branco para incluir. */
function efmPlanLinhas(lf, ed) {
  const cel = (c, k, cls) => `<td class="${cls}" data-k="${k}">${esc(efmPlanTexto(c, k))}</td>`;
  const cls = k => ["matricula", "tipo", "disciplina", "codigoEquipe", "area", "situacao", "alocacao"].includes(k) ? "c" : "";
  const linha = (c, attr, cl) => `<tr class="${cl}" ${attr}>${EFM_COLS.map(([k]) => cel(c, k, cls(k) + (k === "nome" ? " efm-nome" : ""))).join("")}</tr>`;
  const rasc = estado.efmRasc = estado.efmRasc || {};
  const n = ed ? Math.max(EFM_PLAN_NOVAS, (estado.efmNovas || 0)) : 0;
  return lf.map(c => linha(c, `data-id="${esc(c.id)}"`, ativoRh(c) ? "" : "inativo")).join("")
    + Array.from({ length: n }, (_, i) => linha(rasc[i] || {}, `data-novo="${i}"`, "efm-novo")).join("")
    + (ed ? `<tr class="efm-mais"><td colspan="${EFM_COLS.length}"><button class="bt-txt" onclick="efmPlanMaisLinhas()">＋ ${EFM_PLAN_NOVAS} linhas em branco</button><span class="mudo"> · Digite ou cole (Ctrl+V) do Excel. A pessoa é gravada quando a linha tem NOME.</span></td></tr>` : "");
}
function efmPlanMaisLinhas() { estado.efmNovas = Math.max(EFM_PLAN_NOVAS, estado.efmNovas || 0) + EFM_PLAN_NOVAS; desenhar(); }

// ---- Grade na tela: linhas e colunas visíveis, na ordem em que aparecem
const efmPlanTabela = () => estado.aba === "efcad" && efmModoPlan() ? document.querySelector(".efm-grade table") : null;
function efmPlanGrade() {
  const t = efmPlanTabela(); if (!t) return null;
  const cols = [...t.tHead.rows[0].cells].filter(th => th.offsetParent !== null).map(th => (th.className.match(/\bef-([a-zA-Z]+)/) || [])[1]).filter(Boolean);
  const rows = [...t.tBodies[0].rows].filter(r => (r.dataset.id || r.dataset.novo != null) && r.offsetParent !== null);
  return { t, cols, rows };
}
const efmPlanChave = tr => tr.dataset.id ? "i:" + tr.dataset.id : "n:" + tr.dataset.novo;
const efmPlanCelula = (g, r, c) => g.rows[r]?.querySelector(`td[data-k="${g.cols[c]}"]`) || null;
function efmPlanPos(g, td) { const tr = td?.closest("tr"); return tr ? { r: g.rows.indexOf(tr), c: g.cols.indexOf(td.dataset.k) } : null; }
/** Seleção guardada por pessoa e coluna, para voltar igual depois de um redesenho. */
function efmPlanSel(g) {
  const s = estado.efmSel; if (!s || !g) return null;
  const ach = ({ ch, k }) => ({ r: g.rows.findIndex(tr => efmPlanChave(tr) === ch), c: g.cols.indexOf(k) });
  const a = ach(s.a), f = ach(s.f);
  return a.r < 0 || a.c < 0 ? null : { a, f: f.r < 0 || f.c < 0 ? a : f };
}
function efmPlanMarcar(g, a, f, rolar = true) {
  const cl = (r, c) => ({ r: Math.max(0, Math.min(g.rows.length - 1, r)), c: Math.max(0, Math.min(g.cols.length - 1, c)) });
  a = cl(a.r, a.c); f = cl(f.r, f.c);
  estado.efmSel = { a: { ch: efmPlanChave(g.rows[a.r]), k: g.cols[a.c] }, f: { ch: efmPlanChave(g.rows[f.r]), k: g.cols[f.c] } };
  g.t.querySelectorAll(".efm-sel, .efm-ativa").forEach(x => x.classList.remove("efm-sel", "efm-ativa"));
  const [r0, r1] = [Math.min(a.r, f.r), Math.max(a.r, f.r)], [c0, c1] = [Math.min(a.c, f.c), Math.max(a.c, f.c)];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) efmPlanCelula(g, r, c)?.classList.add("efm-sel");
  const at = efmPlanCelula(g, a.r, a.c); at?.classList.add("efm-ativa");
  const fim = efmPlanCelula(g, f.r, f.c);
  efmPlanMolduras(g);
  if (rolar && fim) fim.scrollIntoView({ block: "nearest", inline: "nearest" });
  return { a, f };
}
const efmPlanBloco = s => ({ r0: Math.min(s.a.r, s.f.r), r1: Math.max(s.a.r, s.f.r), c0: Math.min(s.a.c, s.f.c), c1: Math.max(s.a.c, s.f.c) });
/** Depois de cada desenho: devolve a seleção (chamado em desenhar()). */
function efmPlanDepois() { const g = efmPlanGrade(); if (!g) return; const s = efmPlanSel(g); if (s) efmPlanMarcar(g, s.a, s.f, false); else efmPlanMolduras(g); }

// ---- Molduras como no Excel: contorno azul da seleção e borda tracejada andando no que foi copiado (Ctrl+C / Ctrl+X)
/** Retângulo (no conteúdo da área com rolagem) que cobre as células do bloco. */
function efmPlanRet(g, b, par) {
  const a = efmPlanCelula(g, b.r0, b.c0), z = efmPlanCelula(g, b.r1, b.c1); if (!a || !z) return null;
  const rp = par.getBoundingClientRect(), ra = a.getBoundingClientRect(), rz = z.getBoundingClientRect();
  const x = ra.left - rp.left - par.clientLeft + par.scrollLeft, y = ra.top - rp.top - par.clientTop + par.scrollTop;
  return { x, y, w: rz.right - ra.left, h: rz.bottom - ra.top };
}
function efmPlanMolduras(g) {
  g = g || efmPlanGrade(); if (!g) return;
  const par = g.t.parentElement; if (getComputedStyle(par).position === "static") par.style.position = "relative";
  const caixa = (cls, b, svg) => {
    let el = par.querySelector(":scope > ." + cls);
    const r = b && efmPlanRet(g, b, par);
    if (!r) { el?.remove(); return; }
    if (!el) { el = document.createElement("div"); el.className = cls; par.appendChild(el); }
    Object.assign(el.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
    if (svg) el.innerHTML = `<svg width="${r.w}" height="${r.h}"><rect x="1" y="1" width="${Math.max(0, r.w - 2)}" height="${Math.max(0, r.h - 2)}"/></svg>`;
  };
  const s = efmPlanSel(g); caixa("efm-moldura-sel", s && efmPlanBloco(s));
  const cp = estado.efmCopia, ach = ({ ch, k }) => ({ r: g.rows.findIndex(tr => efmPlanChave(tr) === ch), c: g.cols.indexOf(k) });
  const ca = cp && ach(cp.a), cf = cp && ach(cp.f);
  const sc = cp && ca.r >= 0 && ca.c >= 0 && cf.r >= 0 && cf.c >= 0 ? { a: ca, f: cf } : null;
  caixa("efm-moldura-cp", sc && efmPlanBloco(sc), true);
}
/** Marca o bloco selecionado como copiado (recortado = some depois de colar). */
function efmPlanMarcarCopia(recorte) { if (!estado.efmSel) return; estado.efmCopia = { ...estado.efmSel, recorte: !!recorte }; efmPlanMolduras(); }
function efmPlanTirarCopia() { if (!estado.efmCopia) return; estado.efmCopia = null; efmPlanMolduras(); }
window.addEventListener("resize", () => efmPlanMolduras());

// ---- Gravar: muda as células de várias linhas de uma vez (com desfazer)
/** mudancas: [{ tr, k, v }]. Linhas existentes gravam na hora; linhas em branco viram pessoa quando têm NOME. */
async function efmPlanAplicar(mudancas, desfazendo) {
  if (!efmPode()) { aviso("Sua conta só visualiza o efetivo do mapa."); return; }
  const P = new Map(efmPessoas().map(c => [c.id, c])), rasc = estado.efmRasc = estado.efmRasc || {};
  const porLinha = new Map();
  mudancas.forEach(m => { const ch = efmPlanChave(m.tr); if (!porLinha.has(ch)) porLinha.set(ch, { tr: m.tr, campos: {} }); porLinha.get(ch).campos[efmPlanCampo(m.k)] = String(m.v ?? "").replace(/\s+/g, " ").trim(); });
  const regs = [], antes = [], criados = [];
  let semNome = 0;
  for (const { tr, campos } of porLinha.values()) {
    if (tr.dataset.id) {
      const c = P.get(tr.dataset.id); if (!c) continue;
      const { id, ...d } = c;
      if ("nome" in campos && !campos.nome) { delete campos.nome; semNome++; }
      if (!Object.keys(campos).some(k => String(d[k] ?? "") !== campos[k])) continue;
      antes.push({ id, dados: { ...d } });
      regs.push(efmReg(id, { ...d, ...campos }));
    } else {
      const i = +tr.dataset.novo, d = { ...(rasc[i] || {}), ...campos };
      if (d.nome) { const id = efmId(); delete rasc[i]; d.ativo = 1; regs.push(efmReg(id, d)); criados.push({ id, tr }); antes.push({ id, dados: null }); }
      else rasc[i] = d;
      efmPlanPintar(tr, d);
    }
  }
  if (semNome) aviso("O NOME não pode ficar em branco (para tirar a pessoa, use o botão direito › Excluir linha).");
  if (!regs.length) return;
  if (!(await gravarEfItens(regs, true))) return;
  if (!desfazendo) { const pilha = estado.efmDesfazer = estado.efmDesfazer || []; pilha.push(antes); if (pilha.length > 50) pilha.shift(); }
  // Linha em branco que ganhou nome passa a ser a pessoa: troca a identificação e a seleção continua nela.
  const s = estado.efmSel;
  criados.forEach(({ id, tr }) => { const velha = efmPlanChave(tr); delete tr.dataset.novo; tr.dataset.id = id; tr.classList.remove("efm-novo");
    if (s) { if (s.a.ch === velha) s.a.ch = "i:" + id; if (s.f.ch === velha) s.f.ch = "i:" + id; } });
  const Q = new Map(efmPessoas().map(c => [c.id, c]));
  for (const { tr } of porLinha.values()) if (tr.dataset.id && Q.get(tr.dataset.id)) efmPlanPintar(tr, Q.get(tr.dataset.id));
  efmPlanResumo();
}
/** Troca só o texto das células da linha (sem redesenhar a tela). */
function efmPlanPintar(tr, c) {
  tr.querySelectorAll("td[data-k]").forEach(td => { if (td.querySelector("input")) return; const v = efmPlanTexto(c, td.dataset.k); if (td.textContent !== v) td.textContent = v; });
  if (tr.dataset.id) tr.classList.toggle("inativo", !ativoRh(c));
}
/** Atualiza a contagem do alto sem redesenhar. */
function efmPlanResumo() {
  const P = efmPessoas(), el = document.querySelector(".efm-barra > .mudo"); if (!el) return;
  el.textContent = `${P.length} pessoa(s) · ${new Set(P.map(c => normItem(c.supervisor || "")).filter(Boolean)).size} supervisor(es) · ${new Set(P.map(c => normItem(c.encarregado || "")).filter(Boolean)).size} encarregado(s)`;
}
async function efmPlanDesfazer() {
  const antes = (estado.efmDesfazer || []).pop(); if (!antes) return aviso("Nada para desfazer.");
  const voltar = antes.filter(x => x.dados).map(x => efmReg(x.id, x.dados)), apagar = antes.filter(x => !x.dados).map(x => x.id);
  if (voltar.length && !(await gravarEfItens(voltar, true))) return;
  if (apagar.length && !(await efmApagar(apagar))) return;
  desenhar(); aviso("Desfeito.");
}

// ---- Editar uma célula
function efmPlanEditar(td, inicial) {
  efmPlanTirarCopia();
  if (!efmPode()) return aviso("Sua conta só visualiza o efetivo do mapa.");
  if (!td || td.querySelector("input")) return;
  const k = td.dataset.k, velho = td.textContent;
  const P = efmPessoas(), campo = efmPlanCampo(k);
  const sug = [...new Set(P.map(c => String(c[campo] || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  document.getElementById("efmPlanLista")?.remove();
  const dl = document.createElement("datalist"); dl.id = "efmPlanLista";
  if (!["nome", "matricula"].includes(k)) dl.innerHTML = sug.slice(0, 400).map(x => `<option value="${esc(x)}">`).join("");
  document.body.appendChild(dl);
  td.classList.add("efm-editando");
  td.innerHTML = `<input class="efm-ed" list="efmPlanLista" autocomplete="off">`;
  const inp = td.firstChild; inp.value = inicial != null ? inicial : velho;
  inp.focus(); const n = inp.value.length; inp.setSelectionRange(n, n);
  let feito = false;
  const fechar = (gravar, mover) => {
    if (feito) return; feito = true;
    const v = inp.value; td.classList.remove("efm-editando"); td.textContent = gravar ? v : velho;
    if (gravar && v.trim() !== velho.trim()) efmPlanAplicar([{ tr: td.closest("tr"), k, v }]);
    if (mover) efmPlanMover(mover.dr, mover.dc, false);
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
function efmPlanMover(dr, dc, estender, ate) {
  const g = efmPlanGrade(); if (!g) return; const s = efmPlanSel(g) || { a: { r: 0, c: 0 }, f: { r: 0, c: 0 } };
  const base = estender ? s.f : s.a;
  let r = base.r + dr, c = base.c + dc;
  if (ate) { if (dr) r = dr > 0 ? g.rows.length - 1 : 0; if (dc) c = dc > 0 ? g.cols.length - 1 : 0; }
  if (estender) efmPlanMarcar(g, s.a, { r, c }); else efmPlanMarcar(g, { r, c }, { r, c });
}

// ---- Copiar, recortar, colar, apagar
function efmPlanTextoBloco() {
  const g = efmPlanGrade(), s = g && efmPlanSel(g); if (!s) return "";
  const b = efmPlanBloco(s), l = [];
  for (let r = b.r0; r <= b.r1; r++) { const v = []; for (let c = b.c0; c <= b.c1; c++) v.push((efmPlanCelula(g, r, c)?.textContent || "").replace(/[\t\n]/g, " ")); l.push(v.join("\t")); }
  return l.join("\r\n");
}
function efmPlanLimpar() {
  const g = efmPlanGrade(), s = g && efmPlanSel(g); if (!s) return;
  const b = efmPlanBloco(s), m = [];
  for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) { const td = efmPlanCelula(g, r, c); if (td && td.textContent && g.cols[c] !== "nome") m.push({ tr: g.rows[r], k: g.cols[c], v: "" }); }
  if (b.c0 <= g.cols.indexOf("nome") && g.cols.indexOf("nome") <= b.c1) aviso("O NOME não é apagado com Delete (para tirar a pessoa, use o botão direito › Excluir linha).");
  if (m.length) efmPlanAplicar(m);
}
/** Texto copiado do Excel (tabulação entre colunas, quebra entre linhas; aspas quando a célula tem quebra). */
function efmPlanLerTsv(txt) {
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
async function efmPlanColar(txt) {
  const g = efmPlanGrade(), s = g && efmPlanSel(g); if (!s || txt == null) return;
  const dados = efmPlanLerTsv(String(txt)); if (!dados.length) return;
  const b = efmPlanBloco(s), m = [];
  if (dados.length === 1 && dados[0].length === 1) {
    // Um valor só: preenche toda a seleção (como no Excel).
    for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) m.push({ tr: g.rows[r], k: g.cols[c], v: dados[0][0] });
    await efmPlanAplicar(m); return;
  }
  // Bloco: começa na célula de cima à esquerda; se passar do fim, abre mais linhas em branco antes.
  const falta = b.r0 + dados.length - g.rows.length;
  if (falta > 0) { estado.efmNovas = Math.max(EFM_PLAN_NOVAS, estado.efmNovas || 0) + falta + 5; desenhar(); return efmPlanColar(txt); }
  dados.forEach((lin, i) => lin.forEach((v, j) => { const c = b.c0 + j; if (c < g.cols.length) m.push({ tr: g.rows[b.r0 + i], k: g.cols[c], v }); }));
  const larg = Math.min(g.cols.length - b.c0, Math.max(...dados.map(l => l.length)));
  efmPlanMarcar(g, { r: b.r0, c: b.c0 }, { r: b.r0 + dados.length - 1, c: b.c0 + larg - 1 });
  await efmPlanAplicar(m);
  aviso(`${dados.length} linha(s) colada(s).`);
}
/** Ctrl+D: copia a primeira linha da seleção para as de baixo. */
function efmPlanPreencherBaixo() {
  const g = efmPlanGrade(), s = g && efmPlanSel(g); if (!s) return; const b = efmPlanBloco(s); if (b.r1 === b.r0) return;
  const m = [];
  for (let c = b.c0; c <= b.c1; c++) { const v = efmPlanCelula(g, b.r0, c)?.textContent || ""; for (let r = b.r0 + 1; r <= b.r1; r++) m.push({ tr: g.rows[r], k: g.cols[c], v }); }
  efmPlanAplicar(m);
}
function efmPlanExcluirLinhas() {
  const g = efmPlanGrade(), s = g && efmPlanSel(g); if (!s) return; const b = efmPlanBloco(s);
  const ids = g.rows.slice(b.r0, b.r1 + 1).map(tr => tr.dataset.id).filter(Boolean);
  if (!ids.length) return;
  const P = new Map(efmPessoas().map(c => [c.id, c]));
  dialogo("Excluir linhas", `<p style="margin-top:0">Excluir <b>${ids.length}</b> pessoa(s) do efetivo do mapa?</p><p class="mudo">${ids.slice(0, 8).map(id => esc(P.get(id)?.nome || "")).join(", ")}${ids.length > 8 ? "…" : ""}</p>`, [
    { texto: "Cancelar" },
    { texto: "Excluir", classe: "perigo", acao: () => {
      const antes = ids.map(id => { const { id: _, ...d } = P.get(id) || {}; return { id, dados: d }; });
      efmApagar(ids).then(ok => { if (!ok) return; (estado.efmDesfazer = estado.efmDesfazer || []).push(antes); estado.efmSel = null; desenhar(); aviso(`${ids.length} pessoa(s) excluída(s). Ctrl+Z desfaz.`); });
    } }]);
}
/** Botão direito na grade. */
function efmPlanMenu(ev) {
  const td = ev.target.closest(".efm-grade td[data-k]"); if (!td) return;
  ev.preventDefault(); document.getElementById("efmCtx")?.remove();
  const g = efmPlanGrade(), p = efmPlanPos(g, td), s = efmPlanSel(g);
  if (!s || (() => { const b = efmPlanBloco(s); return p.r < b.r0 || p.r > b.r1 || p.c < b.c0 || p.c > b.c1; })()) efmPlanMarcar(g, p, p, false);
  const ed = efmPode(), tr = td.closest("tr");
  const m = document.createElement("div"); m.id = "efmCtx"; m.className = "menu-lista efm-ctx";
  m.innerHTML = `<button data-a="copiar">Copiar <span class="mudo">Ctrl+C</span></button>${ed ? `<button data-a="recortar">Recortar <span class="mudo">Ctrl+X</span></button><button data-a="colar">Colar <span class="mudo">Ctrl+V</span></button>
    <button data-a="limpar">Apagar conteúdo <span class="mudo">Delete</span></button><button data-a="baixo">Copiar para baixo <span class="mudo">Ctrl+D</span></button><button data-a="desfazer">Desfazer <span class="mudo">Ctrl+Z</span></button>` : ""}
    ${tr.dataset.id ? `<button data-a="ficha">Abrir ficha da pessoa</button>` : ""}${ed ? `<button data-a="excluir" class="perigo">Excluir linha(s)</button>` : ""}`;
  m.style.top = Math.min(ev.clientY, innerHeight - 330) + "px"; m.style.left = Math.min(ev.clientX, innerWidth - 320) + "px";
  m.onclick = async e => { const b = e.target.closest("button"); if (!b) return; m.remove();
    const a = b.dataset.a;
    if (a === "copiar" || a === "recortar") { try { await navigator.clipboard.writeText(efmPlanTextoBloco()); } catch (er) { aviso("O navegador não deixou copiar pelo menu: use Ctrl+C."); return; } if (a === "recortar") { efmPlanTirarCopia(); efmPlanLimpar(); } else efmPlanMarcarCopia(); }
    else if (a === "colar") { try { efmPlanColar(await navigator.clipboard.readText()); } catch (er) { aviso("O navegador não deixou colar pelo menu: use Ctrl+V."); } }
    else if (a === "limpar") efmPlanLimpar();
    else if (a === "baixo") efmPlanPreencherBaixo();
    else if (a === "desfazer") efmPlanDesfazer();
    else if (a === "ficha") dialogoEfm(tr.dataset.id);
    else if (a === "excluir") efmPlanExcluirLinhas(); };
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener("click", () => m.remove(), { once: true }), 0);
}

// ---- Mouse e teclado (ligados uma vez; só agem na grade do Efetivo em modo planilha)
const efmPlanLivre = () => !document.getElementById("dlg")?.open && !document.querySelector("#mcMenu");
const efmPlanFocoFora = () => { const a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.classList.contains("efm-ed"); };
let efmPlanArrastando = false;
document.addEventListener("mousedown", e => {
  if (e.button !== 0) return;
  const td = e.target.closest?.(".efm-grade td[data-k]"); if (!td || td.querySelector("input")) return;
  const g = efmPlanGrade(); if (!g) return; const p = efmPlanPos(g, td); if (!p || p.r < 0) return;
  e.preventDefault(); document.activeElement?.blur?.();
  const s = efmPlanSel(g);
  if (e.shiftKey && s) efmPlanMarcar(g, s.a, p, false); else efmPlanMarcar(g, p, p, false);
  efmPlanArrastando = true;
});
document.addEventListener("mouseover", e => {
  if (!efmPlanArrastando) return; const td = e.target.closest?.(".efm-grade td[data-k]"); if (!td) return;
  const g = efmPlanGrade(), s = g && efmPlanSel(g), p = g && efmPlanPos(g, td); if (s && p && p.r >= 0) efmPlanMarcar(g, s.a, p, false);
});
document.addEventListener("mouseup", () => { efmPlanArrastando = false; });
document.addEventListener("dblclick", e => { const td = e.target.closest?.(".efm-grade td[data-k]"); if (td) efmPlanEditar(td); });
document.addEventListener("contextmenu", e => { if (e.target.closest?.(".efm-grade td[data-k]")) efmPlanMenu(e); });
document.addEventListener("keydown", e => {
  const g = efmPlanGrade(); if (!g || !estado.efmSel || !efmPlanLivre() || efmPlanFocoFora() || document.activeElement?.classList.contains("efm-ed")) return;
  const s = efmPlanSel(g); if (!s) return;
  const ctrl = e.ctrlKey || e.metaKey, k = e.key;
  const setas = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (setas[k]) { e.preventDefault(); efmPlanMover(...setas[k], e.shiftKey, ctrl); return; }
  if (k === "Tab") { e.preventDefault(); efmPlanMover(0, e.shiftKey ? -1 : 1, false); return; }
  if (k === "Enter") { e.preventDefault(); efmPlanMover(e.shiftKey ? -1 : 1, 0, false); return; }
  if (k === "Home" || k === "End") { e.preventDefault(); efmPlanMover(0, k === "End" ? 1 : -1, e.shiftKey, true); return; }
  if (k === "PageDown" || k === "PageUp") { e.preventDefault(); efmPlanMover(k === "PageDown" ? 15 : -15, 0, e.shiftKey); return; }
  if (k === "F2") { e.preventDefault(); efmPlanEditar(efmPlanCelula(g, s.a.r, s.a.c)); return; }
  if (k === "Delete" || k === "Backspace") { e.preventDefault(); efmPlanTirarCopia(); efmPlanLimpar(); return; }
  if (k === "Escape") { if (estado.efmCopia) { efmPlanTirarCopia(); return; } estado.efmSel = null; g.t.querySelectorAll(".efm-sel, .efm-ativa").forEach(x => x.classList.remove("efm-sel", "efm-ativa")); efmPlanMolduras(g); return; }
  if (ctrl && (k === "z" || k === "Z")) { e.preventDefault(); efmPlanDesfazer(); return; }
  if (ctrl && (k === "d" || k === "D")) { e.preventDefault(); efmPlanPreencherBaixo(); return; }
  if (ctrl && (k === "a" || k === "A")) { e.preventDefault(); efmPlanMarcar(g, { r: 0, c: 0 }, { r: g.rows.length - 1, c: g.cols.length - 1 }, false); return; }
  if (!ctrl && !e.altKey && k.length === 1) { e.preventDefault(); efmPlanMarcar(g, s.a, s.a, false); efmPlanEditar(efmPlanCelula(g, s.a.r, s.a.c), k); }
});
// Copiar / recortar / colar pelo teclado: usa a área de transferência do navegador (funciona com o Excel).
document.addEventListener("copy", e => { if (!efmPlanTabela() || !estado.efmSel || efmPlanFocoFora() || document.activeElement?.classList.contains("efm-ed")) return;
  e.preventDefault(); e.clipboardData.setData("text/plain", efmPlanTextoBloco()); efmPlanMarcarCopia(); });
document.addEventListener("cut", e => { if (!efmPlanTabela() || !estado.efmSel || efmPlanFocoFora() || document.activeElement?.classList.contains("efm-ed")) return;
  e.preventDefault(); e.clipboardData.setData("text/plain", efmPlanTextoBloco()); efmPlanTirarCopia(); efmPlanLimpar(); });
document.addEventListener("paste", e => { if (!efmPlanTabela() || !estado.efmSel || efmPlanFocoFora() || document.activeElement?.classList.contains("efm-ed") || !efmPlanLivre()) return;
  e.preventDefault(); efmPlanColar(e.clipboardData.getData("text/plain")); });
