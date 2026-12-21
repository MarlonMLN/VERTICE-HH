// ------------------------------------------------------------------ Colar datas do MS Project (pedido do MARLON, 16/12/2026)
/**
 * Atualiza as datas do Cronograma (base do 6WLA) sem importar o arquivo inteiro: no MS Project o usuário seleciona uma
 * ou mais colunas (Id exclusiva, Nome, Início, Término, Início/Término da LB, % concluído), copia (Ctrl+C) e cola aqui.
 * As linhas casam pelo Id exclusiva (ou EDT, ou nome); sem nenhuma dessas colunas, pela ordem das linhas do cronograma.
 * Mostra a prévia do que muda antes de gravar; a gravação é UMA só (o registro "base" do 6WLA), leve para o banco.
 * "↶ Desfazer colagem" volta as datas de antes enquanto a página estiver aberta.
 */
const CAMPOS_COLA_CRON = [
  ["", "Ignorar"], ["id", "Id exclusiva"], ["edt", "EDT"], ["nome", "Nome da tarefa"],
  ["ini", "Início"], ["fim", "Término"], ["iniLB", "Início da LB"], ["fimLB", "Término da LB"], ["pctT", "% concluído"]];
const DATAS_COLA_CRON = ["ini", "fim", "iniLB", "fimLB"];
const normCola = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Cabeçalho do MS Project (português ou inglês) → campo. */
function campoCabCola(t) {
  const s = normCola(t).replace(/\d+$/, "").trim();
  if (!s) return null;
  if (/^(id exclusiva|id unic[ao]|unique id|id)$/.test(s)) return "id";
  if (/^(edt|wbs|estrutura de divisao)/.test(s)) return "edt";
  if (/^(nome( da tarefa)?|task name|name|atividade|descricao)$/.test(s)) return "nome";
  if (/^(inicio da linha de base|baseline start|inicio lb)/.test(s)) return "iniLB";
  if (/^(termino da linha de base|baseline finish|termino lb)/.test(s)) return "fimLB";
  if (/^(inicio|start|inicio previsto|inicio tend)/.test(s) && !/real|actual/.test(s)) return "ini";
  if (/^(termino|finish|termino previsto|termino tend)/.test(s) && !/real|actual/.test(s)) return "fim";
  if (/^% (trabalho )?conclu|^% (work )?complete/.test(s)) return "pctT";
  return null;
}
const vazioProj = s => { const t = normCola(s); return !t || t === "na" || t === "nd" || t === "n/d" || t === "n/a" || t === "-" || t === "—"; };
const pctCola = s => { if (vazioProj(s)) return null; const n = Number(String(s).replace("%", "").replace(/\s/g, "").replace(",", ".")); return isFinite(n) ? Math.round(n * 100) / 100 : null; };

/** Texto colado (tabulado) → linhas e colunas; cabeçalho reconhecido vira o mapeamento das colunas. */
function lerColaCron(txt) {
  const linhas = String(txt || "").replace(/\r/g, "").split("\n").map(l => l.split("\t"));
  while (linhas.length && linhas[linhas.length - 1].every(c => !c.trim())) linhas.pop();
  if (!linhas.length) return null;
  const nc = Math.max(...linhas.map(l => l.length));
  const cab = linhas[0].map(campoCabCola), temCab = cab.some(Boolean) && !linhas[0].some(c => diaCron(c) != null);
  const corpo = temCab ? linhas.slice(1) : linhas;
  // Sem cabeçalho: adivinha pelo conteúdo (números inteiros = Id, % = concluído, texto = nome). Datas o usuário escolhe.
  const mapa = [];
  for (let k = 0; k < nc; k++) {
    if (temCab) { mapa.push(cab[k] || ""); continue; }
    const vs = corpo.map(l => (l[k] || "").trim()).filter(v => !vazioProj(v));
    const tudo = re => vs.length && vs.every(v => re.test(v));
    mapa.push(!vs.length ? "" : vs.every(v => diaCron(v) != null) ? "?" : tudo(/%$/) ? "pctT" : tudo(/^\d+$/) ? "id" : "nome");
  }
  // Datas sem cabeçalho: com duas colunas de data, a 1ª é Início e a 2ª Término; com uma só, o usuário escolhe.
  const dts = mapa.map((m, k) => m === "?" ? k : -1).filter(k => k >= 0);
  if (dts.length === 2) { mapa[dts[0]] = "ini"; mapa[dts[1]] = "fim"; }
  else if (dts.length === 4) ["ini", "fim", "iniLB", "fimLB"].forEach((c, i) => { mapa[dts[i]] = c; });
  else dts.forEach(k => { mapa[k] = ""; });
  // A mesma chave em duas colunas: vale a primeira.
  const vistos = new Set(); mapa.forEach((m, k) => { if (m && vistos.has(m)) mapa[k] = ""; else if (m) vistos.add(m); });
  return { corpo, mapa, temCab, nc, semEscolha: dts.length && dts.length !== 2 && dts.length !== 4 };
}

/** Casa as linhas coladas com o cronograma e calcula o que muda. */
function calcColaCron(P, mapa) {
  const base = wlaItem("base")?.dados?.atividades || [];
  const col = c => mapa.indexOf(c), cel = (l, c) => col(c) >= 0 ? String(l[col(c)] ?? "").trim() : "";
  const porId = new Map(), porEdt = new Map(), porNome = new Map();
  base.forEach((a, i) => { if (a.id != null && a.id !== "") porId.set(String(a.id), i); if (a.edt) porEdt.set(normCola(a.edt), i); const n = normCola(a.nome); if (n && !porNome.has(n)) porNome.set(n, i); });
  const modo = col("id") >= 0 ? "id" : col("edt") >= 0 ? "edt" : col("nome") >= 0 ? "nome" : "ordem";
  // Pela ordem: a 1ª linha colada é a 1ª do cronograma. Se o Project não copiou a linha do projeto (Id 0), começa na 2ª.
  let desloc = 0;
  if (modo === "ordem" && base.length && P.corpo.length === base.length - 1 && (String(base[0].id) === "0" || base[0].nivel === 0)) desloc = 1;
  const mud = [], semPar = [], ilegiveis = []; let achadas = 0;
  P.corpo.forEach((l, r) => {
    let i;
    if (modo === "id") i = porId.get(cel(l, "id").replace(/\.0+$/, ""));
    else if (modo === "edt") i = porEdt.get(normCola(cel(l, "edt")));
    else if (modo === "nome") i = porNome.get(normCola(cel(l, "nome")));
    else i = r + desloc < base.length ? r + desloc : undefined;
    if (i == null) { if (l.some(c => c.trim())) semPar.push(r + 1); return; }
    achadas++;
    const a = base[i], novo = {};
    DATAS_COLA_CRON.forEach(k => { const t = cel(l, k); if (col(k) < 0 || vazioProj(t)) return; const d = diaCron(t); if (d == null) { ilegiveis.push(`linha ${r + 1}: "${t}"`); return; } if (d !== a[k]) novo[k] = d; });
    if (col("pctT") >= 0) { const p = pctCola(cel(l, "pctT")); const atual = a.pctT ?? a.pct; if (p != null && p !== atual) novo.pctT = p; }
    if (Object.keys(novo).length) mud.push({ i, a, novo });
  });
  return { base, modo, desloc, mud, semPar, ilegiveis, achadas };
}

function colarDatasCron() {
  if (!ehGerente()) return aviso("Só o administrador atualiza as datas do cronograma.");
  if (!cronDo6wla()) return aviso("Ainda não há cronograma no 6WLA: importe uma vez no Lookahead (📥 Importar planilha 6WLA) e depois cole só as datas.");
  estado.colaCron = { txt: "", mapa: null };
  dialogo("Colar datas do MS Project", `<p style="margin-top:0">No MS Project, selecione as colunas (clique no título da coluna; com <b>Ctrl</b> pega várias), copie com <b>Ctrl+C</b> e cole aqui com <b>Ctrl+V</b>.</p>
    <p class="mudo" style="font-size:13px">Dica: copie junto a coluna <b>Id exclusiva</b> para casar cada linha com certeza. Sem ela, casa pela EDT ou pelo nome; sem nenhuma, pela ordem das linhas (o Project precisa mostrar todas as tarefas, sem filtro, na mesma ordem do cronograma importado).</p>
    <textarea id="cola-cron" rows="6" style="width:100%;font-family:monospace;font-size:12px;white-space:pre" placeholder="Cole aqui (Ctrl+V)…" oninput="previaColaCron(true)"></textarea>
    <div id="cola-cron-prev"></div>`, [
    { texto: "Cancelar" },
    { texto: "Aplicar datas", classe: "primario", acao: aplicarColaCron }]);
  document.getElementById("dlg").classList.add("largo");
}
function mapaColaCron(k, v) { const m = estado.colaCron?.mapa; if (!m) return; if (v) m.forEach((x, j) => { if (x === v) m[j] = ""; }); m[k] = v; previaColaCron(false); }
function previaColaCron(novoTexto) {
  const el = document.getElementById("cola-cron-prev"), txt = document.getElementById("cola-cron")?.value || "";
  if (!el) return;
  const P = lerColaCron(txt); if (!P) { el.innerHTML = ""; estado.colaCron = { txt: "", mapa: null }; return; }
  if (novoTexto || !estado.colaCron?.mapa || estado.colaCron.mapa.length !== P.nc) estado.colaCron = { txt, mapa: P.mapa.slice() };
  const mapa = estado.colaCron.mapa, R = calcColaCron(P, mapa); estado.colaCron.R = R;
  const nomeCampo = c => (CAMPOS_COLA_CRON.find(x => x[0] === c) || [, c])[1];
  const sel = k => `<select onchange="mapaColaCron(${k},this.value)" style="width:100%">${CAMPOS_COLA_CRON.map(([c, t]) => `<option value="${c}" ${mapa[k] === c ? "selected" : ""}>${t}</option>`).join("")}</select>`;
  const amostra = P.corpo.slice(0, 4);
  const grade = `<div class="wla-rolagem" style="max-height:none;margin:8px 0"><table class="wla-tab"><thead><tr>${mapa.map((_, k) => `<th style="min-width:120px">${sel(k)}</th>`).join("")}</tr></thead>
    <tbody>${amostra.map(l => `<tr>${mapa.map((_, k) => `<td>${esc(l[k] || "")}</td>`).join("")}</tr>`).join("")}${P.corpo.length > 4 ? `<tr><td colspan="${mapa.length}" class="mudo">… mais ${P.corpo.length - 4} linha(s)</td></tr>` : ""}</tbody></table></div>`;
  const temDado = mapa.some(c => DATAS_COLA_CRON.includes(c) || c === "pctT");
  const comoCasa = { id: "pelo Id exclusiva", edt: "pela EDT", nome: "pelo nome da tarefa", ordem: `pela ordem das linhas${R.desloc ? " (a partir da 2ª linha do cronograma, a do projeto ficou de fora)" : ""}` }[R.modo];
  const difQtd = R.modo === "ordem" && P.corpo.length !== R.base.length - R.desloc;
  const muda = R.mud.slice(0, 60).map(m => `<tr><td class="mono">${esc(m.a.id ?? "")}</td><td>${esc(m.a.nome || "")}</td>${Object.keys(m.novo).map(k => `<td>${nomeCampo(k)}: ${k === "pctT" ? `${(m.a.pctT ?? m.a.pct) == null ? "—" : num(m.a.pctT ?? m.a.pct, 2) + "%"} → <b>${num(m.novo[k], 2)}%</b>` : `${m.a[k] == null ? "—" : dataCron(m.a[k])} → <b>${dataCron(m.novo[k])}</b>`}</td>`).join("")}</tr>`).join("");
  el.innerHTML = `<p style="margin:8px 0 0"><b>${P.corpo.length}</b> linha(s) coladas${P.temCab ? " (com títulos)" : ""}. Diga o que é cada coluna:</p>${grade}
    ${!temDado ? `<p class="ruim" style="margin:4px 0">Escolha em cima da coluna qual data ela é (Início, Término, Início da LB, Término da LB) ou % concluído.</p>` : `
    <p style="margin:4px 0">Casando ${comoCasa}: <b>${R.achadas}</b> linha(s) encontradas; <b>${R.mud.length}</b> com data ou avanço diferente.</p>
    ${difQtd ? `<p class="ruim" style="margin:4px 0">⚠ Você colou ${P.corpo.length} linhas e o cronograma tem ${R.base.length}. Pela ordem, as linhas podem cair na atividade errada: confira a prévia ou copie junto a coluna Id exclusiva.</p>` : ""}
    ${R.semPar.length ? `<p class="mudo" style="margin:4px 0">${R.semPar.length} linha(s) coladas não existem no cronograma do VÉRTICE e ficam de fora (ex.: linha ${R.semPar.slice(0, 5).join(", ")}).</p>` : ""}
    ${R.ilegiveis.length ? `<p class="ruim" style="margin:4px 0">Datas não reconhecidas (ficam como estão): ${esc(R.ilegiveis.slice(0, 4).join(" · "))}${R.ilegiveis.length > 4 ? ` (+${R.ilegiveis.length - 4})` : ""}</p>` : ""}
    ${R.mud.length ? `<div class="wla-rolagem" style="max-height:260px"><table class="wla-tab"><thead><tr><th>ID</th><th>Atividade</th><th colspan="5">O que muda</th></tr></thead><tbody>${muda}</tbody></table></div>
      ${R.mud.length > 60 ? `<p class="mudo" style="margin:4px 0">… e mais ${R.mud.length - 60} atividade(s).</p>` : ""}` : ""}`}`;
}
function aplicarColaCron() {
  const R = estado.colaCron?.R;
  if (!R || !R.mud.length) { aviso(R ? "Nada muda: as datas coladas são iguais às do cronograma." : "Cole as colunas do MS Project primeiro."); return false; }
  const item = wlaItem("base"), b = item?.dados; if (!b?.atividades) { aviso("Cronograma do 6WLA não encontrado."); return false; }
  const antes = b.atividades, novas = antes.slice();
  R.mud.forEach(m => { const a = { ...novas[m.i], ...m.novo }; if (m.novo.pctT != null && m.novo.pctT >= 100 && (a.pct ?? 0) < 100) a.pct = 100; novas[m.i] = a; });
  const agora = new Date().toISOString();
  // Uma gravação só (o registro "base" inteiro), como o "Importar só o cronograma": nada de uma requisição por linha.
  gravarWlaItens([{ id: "base", tipo: "base", atualizado_em: agora, dados: { ...b, atividades: novas, cronograma: { ...(b.cronograma || {}), arquivo: b.cronograma?.arquivo || b.arquivo || "Cronograma", em: agora, colado: agora } } }])
    .then(ok => { if (!ok) return; estado.colaCronAnt = { dados: b, n: R.mud.length }; desenhar(); aviso(`Datas atualizadas em ${R.mud.length} atividade(s). Se algo saiu errado, use ↶ Desfazer colagem.`); });
}
function desfazerColaCron(direto) {
  const ant = estado.colaCronAnt; if (!ant) return;
  if (direto) return gravarWlaItens([{ id: "base", tipo: "base", atualizado_em: new Date().toISOString(), dados: ant.dados }]).then(ok => { if (ok) { estado.colaCronAnt = null; desenhar(); aviso("Desfeito: datas de antes restauradas."); } });
  dialogo("Desfazer colagem", `<p style="margin-top:0">Voltar as datas de antes da última colagem (${ant.n} atividade(s))?</p>`, [
    { texto: "Cancelar" },
    { texto: "Desfazer", classe: "primario", acao: () => { gravarWlaItens([{ id: "base", tipo: "base", atualizado_em: new Date().toISOString(), dados: ant.dados }])
      .then(ok => { if (ok) { estado.colaCronAnt = null; desenhar(); aviso("Datas de antes restauradas."); } }); } }]);
}
/** Botão ↶ Desfazer colagem na barra do Cronograma e do Lookahead (só administrador, depois de colar). */
const btsColaCron = () => typeof ehGerente === "function" && ehGerente() && cronDo6wla()
  ? (estado.colaCronAnt ? `<button class="bt-sec" onclick="desfazerColaCron()" title="Volta as datas de antes da última colagem">↶ Desfazer colagem</button>` : "") : ""; // botão "📋 Colar datas do Project" retirado a pedido do MARLON (16/12/2026): cola-se direto na Tabela

// ---- Seleção e colagem como no Excel, na Tabela do Cronograma (pedido do MARLON, 16/12/2026)
/**
 * Células de Início/Término (LB e tendência) e % da Tabela: clicar seleciona; arrastar, Shift+clique ou Shift+setas
 * selecionam um intervalo (fundo verde-claro e borda em volta, célula ativa em branco, como no Excel). Ctrl+C copia o
 * intervalo; Ctrl+V cola a partir do canto de cima à esquerda (linhas na ordem da tela, colunas para a direita) e deixa
 * selecionadas todas as células coladas. Um valor só colado num intervalo preenche o intervalo todo. Ctrl+Z desfaz.
 * Grava uma vez só (registro "base" do 6WLA).
 */
const CELS_COLA_CRON = ["iniLB", "fimLB", "ini", "fim", "pct"];
const podeColarCron = () => typeof ehGerente === "function" && ehGerente() && cronDo6wla();
/** Grade das células editáveis na tela: linhas (tr) e chaves das colunas. */
function gradeCron() {
  const trs = [...document.querySelectorAll(".tab-cron tbody tr[data-cid]")];
  const cols = trs.length ? [...trs[0].querySelectorAll("td.cron-ed")].map(x => x.dataset.cc) : [];
  return { trs, cols, cel: (r, c) => trs[r]?.querySelector(`td.cron-ed[data-cc="${cols[c]}"]`) };
}
const posCron = (G, p) => p ? { r: G.trs.findIndex(t => t.dataset.cid === p.id), c: G.cols.indexOf(p.k) } : { r: -1, c: -1 };
const refCron = td => ({ id: td.parentElement.dataset.cid, k: td.dataset.cc });
/** Pinta o intervalo selecionado (ativa = estado.cronSel, outro canto = estado.cronFim). */
function marcarFaixaCron(focar) {
  document.querySelectorAll(".tab-cron td.cron-fx").forEach(x => x.classList.remove("cron-fx", "fx-t", "fx-b", "fx-l", "fx-r", "cron-sel"));
  const G = gradeCron(), A = posCron(G, estado.cronSel); if (A.r < 0 || A.c < 0) return;
  let B = posCron(G, estado.cronFim || estado.cronSel); if (B.r < 0 || B.c < 0) B = A;
  const r0 = Math.min(A.r, B.r), r1 = Math.max(A.r, B.r), c0 = Math.min(A.c, B.c), c1 = Math.max(A.c, B.c);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const td = G.cel(r, c); if (!td) continue;
    td.classList.add("cron-fx"); if (r === r0) td.classList.add("fx-t"); if (r === r1) td.classList.add("fx-b"); if (c === c0) td.classList.add("fx-l"); if (c === c1) td.classList.add("fx-r"); }
  const at = G.cel(A.r, A.c); if (at) { at.classList.add("cron-sel"); if (focar && document.activeElement !== at && !document.querySelector("dialog[open]")) at.focus({ preventScroll: true }); }
  return { G, r0, r1, c0, c1 };
}
let arrastoCron = false;
document.addEventListener("mousedown", e => {
  const td = e.target.closest?.("td.cron-ed"); if (!td || e.button !== 0) return;
  e.preventDefault(); td.focus({ preventScroll: true });
  if (e.shiftKey && estado.cronSel) estado.cronFim = refCron(td); else { estado.cronSel = refCron(td); estado.cronFim = null; }
  arrastoCron = true; marcarFaixaCron();
});
document.addEventListener("mouseover", e => { if (!arrastoCron) return; const td = e.target.closest?.("td.cron-ed"); if (td) { estado.cronFim = refCron(td); marcarFaixaCron(); } });
document.addEventListener("mouseup", () => { arrastoCron = false; });
document.addEventListener("keydown", e => {
  const td = e.target.closest?.("td.cron-ed"); if (!td) return;
  const m = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1], Enter: [1, 0], Tab: [0, e.shiftKey ? -1 : 1] }[e.key];
  if (m && !e.ctrlKey && !e.altKey) {
    e.preventDefault(); const G = gradeCron(), ext = e.shiftKey && e.key.startsWith("Arrow");
    const P = posCron(G, ext ? (estado.cronFim || estado.cronSel) : estado.cronSel); if (P.r < 0) return;
    const r = Math.max(0, Math.min(G.trs.length - 1, P.r + m[0])), c = Math.max(0, Math.min(G.cols.length - 1, P.c + m[1])), alvo = G.cel(r, c); if (!alvo) return;
    if (ext) estado.cronFim = refCron(alvo); else { estado.cronSel = refCron(alvo); estado.cronFim = null; alvo.focus({ preventScroll: true }); }
    alvo.scrollIntoView({ block: "nearest", inline: "nearest" }); marcarFaixaCron(); return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && estado.colaCronAnt) { e.preventDefault(); desfazerColaCron(true); }
});
document.addEventListener("copy", e => {
  const td = e.target.closest?.("td.cron-ed"); if (!td) return;
  const F = marcarFaixaCron(); if (!F) return;
  const linhas = [];
  for (let r = F.r0; r <= F.r1; r++) { const l = []; for (let c = F.c0; c <= F.c1; c++) { const t = (F.G.cel(r, c)?.textContent || "").trim(); l.push(t === "—" ? "" : t); } linhas.push(l.join("\t")); }
  e.preventDefault(); e.clipboardData.setData("text/plain", linhas.join("\r\n") + "\r\n");
  aviso(`Copiado: ${F.r1 - F.r0 + 1} linha(s) × ${F.c1 - F.c0 + 1} coluna(s).`);
});
document.addEventListener("paste", e => {
  const td = e.target.closest?.("td.cron-ed"); if (!td || !podeColarCron()) return;
  e.preventDefault();
  colarNaCelCron(e.clipboardData?.getData("text/plain") || "");
});
function colarNaCelCron(txt) {
  let linhas = String(txt).replace(/\r/g, "").split("\n").map(l => l.split("\t"));
  while (linhas.length && linhas[linhas.length - 1].every(c => !c.trim())) linhas.pop();
  if (!linhas.length) return aviso("Nada para colar: copie uma coluna no MS Project ou no Excel (Ctrl+C).");
  // Título copiado junto (ex.: "Início"): pula a primeira linha.
  if (linhas.length > 1 && linhas[0].some(c => campoCabCola(c)) && !linhas[0].some(c => diaCron(c) != null || pctCola(c) != null)) linhas.shift();
  const F = marcarFaixaCron(); if (!F) return;
  const { G } = F;
  // Como no Excel: um valor só colado num intervalo preenche o intervalo inteiro.
  if (linhas.length === 1 && linhas[0].length === 1 && (F.r1 > F.r0 || F.c1 > F.c0)) linhas = Array.from({ length: F.r1 - F.r0 + 1 }, () => Array(F.c1 - F.c0 + 1).fill(linhas[0][0]));
  const item = wlaItem("base"), b = item?.dados; if (!b?.atividades) return aviso("Cronograma do 6WLA não encontrado.");
  const idx = new Map(); b.atividades.forEach((a, i) => { const k = String(a.id ?? ""); if (!idx.has(k)) idx.set(k, i); });
  const novas = b.atividades.slice(); let mud = 0, sobra = 0, rFim = F.r0, cFim = F.c0; const ileg = [];
  linhas.forEach((l, r) => {
    const tr = G.trs[F.r0 + r]; if (!tr) { sobra++; return; }
    rFim = F.r0 + r;
    const i = idx.get(tr.dataset.cid); if (i == null) return;
    let a = novas[i], mudou = false;
    l.forEach((t, c) => {
      const k = G.cols[F.c0 + c]; if (!k) return; cFim = Math.max(cFim, F.c0 + c);
      if (vazioProj(t)) return;
      if (k === "pct") { const p = pctCola(t); if (p == null) { ileg.push(t); return; } if (p !== (a.pctT ?? a.pct)) { a = { ...a, pctT: p, ...(p >= 100 && (a.pct ?? 0) < 100 ? { pct: 100 } : {}) }; mudou = true; } return; }
      const d = diaCron(t); if (d == null) { ileg.push(t); return; }
      if (d !== a[k]) { a = { ...a, [k]: d }; mudou = true; }
    });
    if (mudou) { novas[i] = a; mud++; }
  });
  // As células coladas ficam todas selecionadas (como no Excel).
  estado.cronSel = refCron(G.cel(F.r0, F.c0)); estado.cronFim = refCron(G.cel(rFim, cFim) || G.cel(F.r0, F.c0)); marcarFaixaCron();
  const extra = `${sobra ? ` ${sobra} linha(s) passaram do fim da tabela e ficaram de fora.` : ""}${ileg.length ? ` Não entendi: ${ileg.slice(0, 3).map(x => `"${x}"`).join(", ")}${ileg.length > 3 ? "…" : ""}.` : ""}`;
  if (!mud) return aviso("Nada mudou: os valores colados são iguais aos da tabela." + extra);
  const agora = new Date().toISOString();
  gravarWlaItens([{ id: "base", tipo: "base", atualizado_em: agora, dados: { ...b, atividades: novas, cronograma: { ...(b.cronograma || {}), arquivo: b.cronograma?.arquivo || b.arquivo || "Cronograma", em: agora, colado: agora } } }])
    .then(ok => { if (!ok) return; estado.colaCronAnt = { dados: b, n: mud }; desenhar(); aviso(`Colado: ${mud} atividade(s) atualizada(s). Ctrl+Z desfaz.${extra}`); });
}
