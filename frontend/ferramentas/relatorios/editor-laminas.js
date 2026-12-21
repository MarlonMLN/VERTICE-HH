// ------------------------------------------------------------------ Central de Relatórios: editor de lâminas
/**
 * Editor no estilo PowerPoint. Um relatório tem lâminas { id, oculta, semCab, secao, fundo, notas, elementos[] } e cada
 * elemento { id, t, x, y, w, h, … } fica em unidades da lâmina: 1000 × 707 (paisagem) ou 707 × 1000 (retrato), o
 * tamanho de uma folha A4. Tipos: texto, imagem, tabela, grafico, forma e logo (logotipo do modelo).
 * Cores "primaria", "secundaria" e "texto" vêm do modelo da empresa (relatorios.js → rlModelo).
 * Tela: miniaturas à esquerda (criar, duplicar, ocultar, excluir, arrastar), lâmina no centro (mover, redimensionar,
 * editar com dois cliques) e propriedades à direita. Desfazer/refazer, copiar/colar entre lâminas e relatórios,
 * salvamento automático com cópia no navegador. Apresentação em tela cheia (setas, Esc). A exportação está em
 * exportar-relatorio.js.
 */
const rlId = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const RL_EL_PADRAO = {
  texto: { w: 400, h: 60, texto: "", tam: 16, cor: "texto" },
  imagem: { w: 400, h: 300, arquivo: "", ajuste: "conter" },
  tabela: { w: 600, h: 140, linhas: [["Coluna 1", "Coluna 2", "Coluna 3"], ["", "", ""], ["", "", ""]], cab: true, tam: 12 },
  grafico: { w: 600, h: 360, tipo: "colunas", titulo: "", serie: "", sufixo: "", dados: [], cor: "secundaria", valores: true },
  forma: { w: 200, h: 120, forma: "retangulo", cor: "primaria", fundo: "", esp: 2 },
  logo: { w: 200, h: 90 }
};
function rlEl(t, p = {}) {
  const e = { id: rlId(), t, x: 40, y: 80, ...JSON.parse(JSON.stringify(RL_EL_PADRAO[t] || {})), ...p };
  ["x", "y", "w", "h"].forEach(k => e[k] = Math.round(e[k]));
  return e;
}
const rlObra = () => { let o = ""; try { o = cfgTablet().obra || ""; } catch (e) {} return o || estado.dados?.obra?.nome || ""; };
const RL_LAYOUTS = [["capa", "Capa"], ["titulo-texto", "Título e texto"], ["foto-lado", "Texto e foto"], ["duas-fotos", "Duas fotos"], ["quatro-fotos", "Quatro fotos"],
  ["tabela", "Tabela"], ["grafico", "Gráfico"], ["secao", "Seção"], ["branco", "Em branco"]];
/** Lâmina nova num layout pronto. Os textos começam vazios, com uma dica que só aparece no editor. */
function rlNovaLamina(lay, d) {
  const [W, H] = RL_TAM[d.orient || "l"], M = 40, T = 70, B = H - 46, CW = W - 2 * M, Y = T + 58, AH = B - Y;
  const L = { id: rlId(), oculta: false, elementos: [] }, E = (t, p) => { const e = rlEl(t, p); L.elementos.push(e); return e; };
  const tit = () => E("texto", { x: M, y: T, w: CW, h: 46, dica: "Título da lâmina", tam: 26, negrito: true, cor: "primaria" });
  const leg = (x, y, w) => E("texto", { x, y, w, h: 26, dica: "Legenda da foto", tam: 12, alinhar: "centro", cor: "#444444" });
  const fotos = (cols, rows) => { const g = 16, cw = (CW - (cols - 1) * g) / cols, ch = (AH - (rows - 1) * g) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = M + c * (cw + g), y = Y + r * (ch + g);
      E("imagem", { x, y, w: cw, h: ch - 30 }); leg(x, y + ch - 28, cw); } };
  if (lay === "capa") {
    L.semCab = true; const fx = Math.round(H * 0.58);
    E("forma", { x: 0, y: 0, w: W, h: fx, fundo: "primaria", cor: "" });
    E("forma", { x: 0, y: fx, w: W, h: 8, fundo: "secundaria", cor: "" });
    E("texto", { x: M + 20, y: fx - 220, w: CW - 40, h: 120, texto: d.titulo || "", dica: "Título do relatório", tam: 42, negrito: true, cor: "#FFFFFF", valinhar: "base" });
    E("texto", { x: M + 20, y: fx - 90, w: CW - 40, h: 60, texto: [rlObra(), dataBR(hoje())].filter(Boolean).join(" · "), dica: "Obra · data", tam: 20, cor: "#FFFFFF" });
    E("logo", { x: W - M - 220, y: H - 150, w: 220, h: 100 });
    E("texto", { x: M + 20, y: H - 130, w: CW - 300, h: 70, texto: d.criadoPor ? "Elaborado por " + d.criadoPor : "", dica: "Elaborado por", tam: 15, cor: "texto", valinhar: "meio" });
  } else if (lay === "titulo-texto") { tit(); E("texto", { x: M, y: Y, w: CW, h: AH, dica: "Clique duas vezes para escrever. Cada linha vira um tópico.", tam: 18, marcadores: true }); }
  else if (lay === "foto-lado") { tit(); const h2 = (CW - 24) / 2; E("texto", { x: M, y: Y, w: h2, h: AH, dica: "Descrição", tam: 16 }); E("imagem", { x: M + h2 + 24, y: Y, w: h2, h: AH - 30 }); leg(M + h2 + 24, B - 28, h2); }
  else if (lay === "duas-fotos") { tit(); fotos(2, 1); }
  else if (lay === "quatro-fotos") { tit(); fotos(2, 2); }
  else if (lay === "tabela") { tit(); E("tabela", { x: M, y: Y, w: CW, h: Math.min(AH, 36 * 5), linhas: [["Coluna 1", "Coluna 2", "Coluna 3", "Coluna 4"], ...Array.from({ length: 4 }, () => ["", "", "", ""])], tam: 13 }); }
  else if (lay === "grafico") { tit(); E("grafico", { x: M, y: Y, w: CW, h: AH }); }
  else if (lay === "secao") {
    L.secao = "Seção"; E("forma", { x: 0, y: Math.round(H * 0.36), w: W, h: Math.round(H * 0.28), fundo: "primaria", cor: "" });
    E("texto", { x: M, y: Math.round(H * 0.36), w: CW, h: Math.round(H * 0.28), dica: "Nome da seção", tam: 36, negrito: true, cor: "#FFFFFF", alinhar: "centro", valinhar: "meio" });
  }
  return L;
}

// ---- Desenho de uma lâmina (miniatura, editor, apresentação: o mesmo HTML em escalas diferentes)
const RL_AL = { esquerda: "left", centro: "center", direita: "right", justificado: "justify" };
const RL_VAL = { topo: "flex-start", meio: "center", base: "flex-end" };
const RL_PALETA = ["#54C2D9", "#E65100", "#7A5195", "#2E7D32", "#F9A825", "#8D6E63", "#C2185B", "#455A64"];
function rlCor(c, m, padrao) { if (!c) return padrao ?? m.texto; return c === "primaria" ? m.primaria : c === "secundaria" ? m.secundaria : c === "texto" ? m.texto : c; }
const rlFundo = (c, m) => c ? rlCor(c, m) : "transparent";
const rlNum = (v, suf = "") => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + suf;
const rlLinhas = e => String(e.texto || "").split("\n");
function rlTxtHtml(e) { return rlLinhas(e).map(l => `<div>${l ? esc(l) : "<br>"}</div>`).join(""); }
function rlVisiveis(d) { return (d.laminas || []).filter(l => !l.oculta); }
function rlChromeHtml(d, L, m, n, tot) {
  if (L.semCab) return "";
  const [W, H] = RL_TAM[d.orient || "l"], faixa = m.cabEstilo !== "linha", tc = faixa ? "#FFFFFF" : m.primaria;
  return `<div class="rl-cab ${faixa ? "" : "linha"}" style="background:${faixa ? m.primaria : "#fff"};border-color:${m.primaria}">
      ${m.logo ? `<span class="rl-cab-logo ${faixa ? "caixa" : ""}"><img src="${m.logo}" alt=""></span>` : ""}<span class="rl-cab-tx" style="color:${tc}">${esc(m.cabecalho || d.titulo || "")}</span></div>
    <div class="rl-rod" style="top:${H - 32}px;border-color:${m.secundaria};color:${m.texto}"><span>${esc(m.rodape || rlObra())}</span><span>${m.numeracao && n ? `${n} / ${tot}` : ""}</span></div>`;
}
function rlElHtml(e, m, ed) {
  const fonte = `font-family:${e.fonte || m.fonte},sans-serif`;
  if (e.t === "texto") {
    const s = `${fonte};font-size:${e.tam || 16}px;color:${rlCor(e.cor, m)};font-weight:${e.negrito ? 700 : 400};font-style:${e.italico ? "italic" : "normal"};text-align:${RL_AL[e.alinhar] || "left"};background:${rlFundo(e.fundo, m)};justify-content:${RL_VAL[e.valinhar] || "flex-start"}`;
    return `<div class="rl-tx ${e.marcadores ? "lista" : ""}" style="${s}">${e.texto ? rlTxtHtml(e) : ed ? `<div class="rl-dica">${esc(e.dica || "Texto")}</div>` : ""}</div>`;
  }
  if (e.t === "imagem") return e.arquivo ? `<img data-rlarq="${esc(e.arquivo)}" alt="" style="object-fit:${e.ajuste === "cobrir" ? "cover" : "contain"}${e.borda ? `;border:2px solid ${m.primaria}` : ""}">`
    : ed ? `<div class="rl-vazio">📷<span>Foto</span><small>clique duas vezes ou arraste uma foto</small></div>` : "";
  if (e.t === "logo") return m.logo ? `<img src="${m.logo}" alt="" style="object-fit:contain">` : ed ? `<div class="rl-vazio"><span>Logotipo</span><small>envie em Modelos</small></div>` : "";
  if (e.t === "tabela") {
    const L = e.linhas || [];
    return `<table class="rl-tb" style="${fonte};font-size:${e.tam || 12}px;color:${m.texto}">${L.map((l, r) => `<tr>${l.map(c => r === 0 && e.cab
      ? `<th style="background:${m.primaria}">${esc(c)}</th>` : `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
  }
  if (e.t === "grafico") return rlGraficoSvg(e, m, ed);
  if (e.t === "forma") return rlFormaSvg(e, m);
  return "";
}
function rlFormaSvg(e, m) {
  const w = e.w, h = e.h, c = e.cor ? rlCor(e.cor, m) : "none", f = rlFundo(e.fundo, m), s = e.cor ? (e.esp ?? 2) : 0;
  let x = "";
  if (e.forma === "elipse") x = `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${Math.max(0, w / 2 - s / 2)}" ry="${Math.max(0, h / 2 - s / 2)}" fill="${f}" stroke="${c}" stroke-width="${s}"/>`;
  else if (e.forma === "linha" || e.forma === "seta") {
    const sw = Math.max(1, e.esp ?? 2), cc = rlCor(e.cor || "primaria", m), ponta = e.forma === "seta" ? Math.max(8, sw * 4) : 0;
    x = `<line x1="0" y1="${h / 2}" x2="${w - ponta}" y2="${h / 2}" stroke="${cc}" stroke-width="${sw}"/>${ponta ? `<polygon points="${w},${h / 2} ${w - ponta},${h / 2 - ponta / 2} ${w - ponta},${h / 2 + ponta / 2}" fill="${cc}"/>` : ""}`;
  } else x = `<rect x="${s / 2}" y="${s / 2}" width="${Math.max(0, w - s)}" height="${Math.max(0, h - s)}" rx="${e.raio || 0}" fill="${f}" stroke="${c}" stroke-width="${s}"/>`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none">${x}</svg>`;
}
/** Gráfico em SVG (colunas, barras, linhas ou pizza). O mesmo desenho vai para o PDF e o Word como imagem; no PowerPoint
 * o gráfico sai nativo, editável. */
function rlGraficoSvg(e, m, ed) {
  const w = e.w, h = e.h, dd = (e.dados || []).filter(x => x && (x.rot || x.val !== "")), F = `font-family="${esc(e.fonte || m.fonte)}, sans-serif"`;
  const cor = rlCor(e.cor || "secundaria", m), tx = m.texto, suf = e.sufixo || "";
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">`;
  let top = 8;
  if (e.titulo) { s += `<text x="${w / 2}" y="22" text-anchor="middle" font-size="16" font-weight="700" fill="${tx}" ${F}>${esc(e.titulo)}</text>`; top = 34; }
  if (!dd.length) return s + (ed ? `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="none" stroke="#B5B5B5" stroke-dasharray="6 4"/><text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="15" fill="#777" ${F}>Gráfico sem dados: preencha no painel ao lado</text>` : "") + "</svg>";
  const vals = dd.map(x => Number(x.val) || 0), max = Math.max(...vals, 0) || 1, min = Math.min(0, ...vals);
  const cort = (t, n) => { t = String(t || ""); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
  if (e.tipo === "pizza") {
    const tot = vals.reduce((a, b) => a + Math.max(0, b), 0) || 1, r = Math.min(w * 0.6, h - top - 10) / 2, cx = r + 14, cy = top + (h - top) / 2;
    let a0 = -Math.PI / 2;
    dd.forEach((x, i) => { const v = Math.max(0, vals[i]), a1 = a0 + v / tot * Math.PI * 2, c = i ? RL_PALETA[(i - 1) % RL_PALETA.length] : cor;
      if (v >= tot) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>`;
      else if (v > 0) s += `<path d="M${cx},${cy} L${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)} Z" fill="${c}" stroke="#fff" stroke-width="1.5"/>`;
      const ly = top + 14 + i * 22; if (ly < h - 4) s += `<rect x="${cx + r + 24}" y="${ly - 10}" width="12" height="12" fill="${c}"/><text x="${cx + r + 42}" y="${ly}" font-size="13" fill="${tx}" ${F}>${esc(cort(x.rot, 28))} · ${rlNum(vals[i], suf)}${e.valores ? ` (${Math.round(Math.max(0, vals[i]) / tot * 100)}%)` : ""}</text>`;
      a0 = a1; });
    return s + "</svg>";
  }
  if (e.tipo === "barras") {
    const lx = Math.min(w * 0.34, 200), x0 = lx + 8, aw = w - x0 - 50, bh = Math.min(56, (h - top - 6) / dd.length), k = aw / (max - min || 1);
    dd.forEach((x, i) => { const y = top + i * bh, bw = Math.max(0, (vals[i] - min) * k);
      s += `<text x="${lx}" y="${y + bh / 2 + 5}" text-anchor="end" font-size="${Math.min(13, bh * 0.6)}" fill="${tx}" ${F}>${esc(cort(x.rot, 30))}</text><rect x="${x0}" y="${y + bh * 0.15}" width="${bw}" height="${bh * 0.7}" fill="${cor}" rx="2"/>`;
      if (e.valores) s += `<text x="${x0 + bw + 5}" y="${y + bh / 2 + 5}" font-size="${Math.min(13, bh * 0.6)}" fill="${tx}" ${F}>${rlNum(vals[i], suf)}</text>`; });
    return s + `<line x1="${x0}" y1="${top}" x2="${x0}" y2="${top + bh * dd.length + 4}" stroke="#9A9A9A"/></svg>`;
  }
  const bx = 10, base = h - 34, ah = base - top - 18, cw = (w - 2 * bx) / dd.length, k = ah / (max - min || 1), y0 = base - (0 - min) * k;
  s += `<line x1="${bx}" y1="${y0}" x2="${w - bx}" y2="${y0}" stroke="#9A9A9A"/>`;
  const pts = [];
  dd.forEach((x, i) => { const cx = bx + i * cw + cw / 2, y = base - (vals[i] - min) * k, fs = Math.min(13, cw / 4 + 6);
    if (e.tipo === "linhas") pts.push(`${cx},${y}`);
    else s += `<rect x="${cx - Math.min(cw * 0.32, 45)}" y="${Math.min(y, y0)}" width="${Math.min(cw * 0.64, 90)}" height="${Math.abs(y0 - y)}" fill="${cor}" rx="2"/>`;
    s += `<text x="${cx}" y="${base + 18}" text-anchor="middle" font-size="${fs}" fill="${tx}" ${F}>${esc(cort(x.rot, Math.max(4, Math.floor(cw / 7))))}</text>`;
    if (e.valores) s += `<text x="${cx}" y="${Math.min(y, y0) - 6}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${tx}" ${F}>${rlNum(vals[i], suf)}</text>`; });
  if (pts.length) s += `<polyline points="${pts.join(" ")}" fill="none" stroke="${cor}" stroke-width="3"/>` + pts.map(p => `<circle cx="${p.split(",")[0]}" cy="${p.split(",")[1]}" r="4.5" fill="${cor}"/>`).join("");
  return s + "</svg>";
}
function rlLaminaHtml(d, L, ed, mod) {
  const m = mod || rlModelo(d.modeloId), [W, H] = RL_TAM[d.orient || "l"], vis = rlVisiveis(d), n = vis.indexOf(L) + 1;
  return `<div class="rl-lam" style="width:${W}px;height:${H}px;background:${L.fundo || "#fff"};font-family:${m.fonte},sans-serif">${rlChromeHtml(d, L, m, n, vis.length)}
    ${(L.elementos || []).map(e => `<div class="rl-el rl-${e.t}" data-el="${esc(e.id)}" style="left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px">${rlElHtml(e, m, ed)}</div>`).join("")}</div>`;
}
function rlMiniatura(d, L, idx, larg, mod, dicas) {
  const [W, H] = RL_TAM[d.orient || "l"], k = larg / W;
  return `<div class="rl-mini" style="width:${larg}px;height:${Math.round(H * k)}px"><div class="rl-escala" style="transform:scale(${k})">${rlLaminaHtml(d, L, !!dicas, mod)}</div></div>`;
}

// ---- Abrir, salvar e fechar
const RL_BKP = id => "vertice_rl_rascunho_" + id;
function rlAbrir(id) {
  const x = rlReg(id); if (!x) return;
  if (!rlPode()) return rlApresentar(id);
  let d = JSON.parse(JSON.stringify(x.dados));
  try { // cópia do navegador mais nova que a do servidor (ex.: internet caiu antes de salvar)
    const b = JSON.parse(localStorage.getItem(RL_BKP(id)) || "null");
    if (b && b.em > new Date(x.atualizado_em).getTime() + 2000 && confirm(`Há alterações deste relatório que não chegaram ao servidor (${new Date(b.em).toLocaleString("pt-BR")}). Recuperar essas alterações?`)) d = b.d;
    else if (b) localStorage.removeItem(RL_BKP(id));
  } catch (e) {}
  d.laminas = d.laminas || []; if (!d.laminas.length) d.laminas.push(rlNovaLamina("titulo-texto", d));
  estado.rlEd = { id, d, i: 0, els: [], hist: [], fut: [], sujo: false, versao: 0 };
  estado.ferramenta = "relatorios"; estado.aba = "rlcentral"; desenhar(); window.scrollTo(0, 0);
}
async function rlEdSalvar(avisar) {
  const ed = estado.rlEd; if (!ed) return true;
  clearTimeout(rlEdSalvar.t);
  if (ed.salvando) { rlEdSalvar.t = setTimeout(() => rlEdSalvar(avisar), 800); return false; }
  if (!ed.sujo && !avisar) return true;
  const x = rlReg(ed.id); if (!x) return false;
  ed.salvando = true; rlEdStatus(); const v = ed.versao;
  const dados = { ...JSON.parse(JSON.stringify(ed.d)), editadoPor: quemSou(), editadoEm: agoraIso() };
  const ok = await gravarRl([{ ...x, dados }], true);
  ed.salvando = false;
  if (ok) { if (ed.versao === v) { ed.sujo = false; try { localStorage.removeItem(RL_BKP(ed.id)); } catch (e) {} } ed.erro = false; if (avisar) aviso("Relatório salvo."); }
  else ed.erro = true;
  rlEdStatus(); return ok;
}
function rlEdStatus() {
  const ed = estado.rlEd, s = document.getElementById("rlSalvo"); if (!ed || !s) return;
  s.className = "rl-salvo " + (ed.erro ? "erro" : ed.sujo ? "sujo" : "");
  s.textContent = ed.salvando ? "Salvando…" : ed.erro ? "Não salvo (cópia guardada neste navegador)" : ed.sujo ? "Alterações não salvas" : "Tudo salvo";
}
async function rlEdFechar() {
  const ed = estado.rlEd; if (!ed) return;
  if (ed.sujo && !(await rlEdSalvar()) && !confirm("O relatório não foi salvo no servidor (há uma cópia neste navegador). Sair mesmo assim?")) return;
  rlShowFechar(); estado.rlEd = null; desenhar();
}
window.addEventListener("beforeunload", ev => { if (estado.rlEd?.sujo) { ev.preventDefault(); ev.returnValue = ""; } });

// ---- Alterações (com desfazer)
const rlEdLam = () => estado.rlEd.d.laminas[estado.rlEd.i];
const rlEdElem = id => rlEdLam()?.elementos.find(e => e.id === id);
const rlEdSel = () => estado.rlEd.els.map(rlEdElem).filter(Boolean);
/** Toda alteração passa por aqui: guarda a versão anterior para desfazer, marca para salvar e redesenha [partes]:
 * l = lâmina, m = miniatura da lâmina atual, M = todas as miniaturas, p = painel, t = editor inteiro.
 * [junta] agrupa várias alterações seguidas do mesmo campo (digitação) num único passo de desfazer. */
function rlEdMudar(fn, partes = "lmp", junta) {
  const ed = estado.rlEd; if (!ed) return;
  const agora = Date.now();
  if (!junta || ed.ultJunta !== junta || agora - ed.ultEm > 1500) { ed.hist.push(JSON.stringify({ d: ed.d, i: ed.i })); if (ed.hist.length > 80) ed.hist.shift(); ed.fut = []; }
  ed.ultJunta = junta; ed.ultEm = agora;
  fn(ed.d);
  rlEdSujo(); rlEdRedesenhar(partes);
}
function rlEdSujo() {
  const ed = estado.rlEd; ed.sujo = true; ed.versao++;
  try { localStorage.setItem(RL_BKP(ed.id), JSON.stringify({ em: Date.now(), d: ed.d })); } catch (e) {}
  clearTimeout(rlEdSalvar.t); rlEdSalvar.t = setTimeout(() => rlEdSalvar(), 4000); rlEdStatus();
}
function rlEdDesfazer(volta = true) {
  const ed = estado.rlEd, de = volta ? ed.hist : ed.fut, para = volta ? ed.fut : ed.hist; if (!de.length) return;
  para.push(JSON.stringify({ d: ed.d, i: ed.i }));
  const s = JSON.parse(de.pop()); ed.d = s.d; ed.i = Math.min(s.i, ed.d.laminas.length - 1); ed.els = []; ed.ultJunta = null;
  rlEdSujo(); rlEdRedesenhar("t");
}
function rlEdRedesenhar(partes) {
  if (!document.getElementById("rlEd")) return desenhar();
  if (partes.includes("t")) { document.getElementById("rlEd").outerHTML = rlEditorHtml(); rlEdMontar(); return; }
  if (partes.includes("l")) rlEdCanvas();
  if (partes.includes("M")) rlEdMiniaturas();
  else if (partes.includes("m")) { const t = document.querySelector(`#rlLams .rl-th[data-i="${estado.rlEd.i}"] .rl-mini`), ed = estado.rlEd;
    if (t) { t.outerHTML = rlMiniatura(ed.d, rlEdLam(), ed.i, 150); rlCarregarImgs(document.getElementById("rlLams")); } }
  if (partes.includes("p")) rlEdPainel();
  rlEdBotoes();
}

// ---- Editor: HTML
function rlEditorHtml() {
  const ed = estado.rlEd, d = ed.d, mods = rlTipo("modelo"), x = rlReg(ed.id);
  if (!x) { estado.rlEd = null; return `<div class="cartao erro">Este relatório não existe mais.</div>`; }
  const ins = (ic, tx, fn, tit) => `<button class="bt-sec" title="${tit || tx}" onclick="${fn}">${ic} <span>${tx}</span></button>`;
  return `<div id="rlEd" class="rl-ed">
    <div class="rl-ed-barra">
      <button class="bt-sec" onclick="rlEdFechar()" title="Voltar para a galeria (salva antes)">← Relatórios</button>
      <input class="rl-ed-tit" value="${esc(d.titulo || "")}" placeholder="Título do relatório" oninput="rlEdMudar(d=>d.titulo=this.value,'m','tit')" title="Título do relatório">
      <select onchange="rlEdMudar(d=>d.status=this.value,'')" title="Situação">${["Rascunho", "Em revisão", "Finalizado"].map(s => `<option ${s === (d.status || "Rascunho") ? "selected" : ""}>${s}</option>`).join("")}</select>
      <select onchange="rlEdOrient(this.value)" title="Orientação"><option value="l" ${d.orient !== "p" ? "selected" : ""}>Paisagem</option><option value="p" ${d.orient === "p" ? "selected" : ""}>Retrato</option></select>
      <select onchange="rlEdMudar(d=>d.modeloId=this.value,'lMp')" title="Modelo da empresa"><option value="">${esc(RL_PADRAO.nome)}</option>${mods.map(m => `<option value="${esc(m.id)}" ${m.id === d.modeloId ? "selected" : ""}>${esc(m.dados.nome)}</option>`).join("")}</select>
      <button class="bt-ic" id="rlDesf" title="Desfazer (Ctrl+Z)" onclick="rlEdDesfazer()">↶</button><button class="bt-ic" id="rlRef" title="Refazer (Ctrl+Y)" onclick="rlEdDesfazer(false)">↷</button>
      <span class="espaco"></span><span id="rlSalvo" class="rl-salvo"></span>
      <button class="bt-sec" onclick="rlApresentar(null, estado.rlEd.i)" title="Apresentar a partir desta lâmina (F5)">▶ Apresentar</button>
      <span class="rl-grupo"><button class="bt-sec" onclick="rlExportar(null,'pdf')">PDF</button><button class="bt-sec" onclick="rlExportar(null,'pptx')">PPTX</button><button class="bt-sec" onclick="rlExportar(null,'docx')">DOCX</button></span>
      <button class="primario" onclick="rlEdSalvar(true)">Salvar</button>
    </div>
    <div class="rl-ed-ins">
      ${ins("＋", "Lâmina", "rlEdEscolherLayout()", "Nova lâmina depois desta")}
      ${ins("𝐓", "Título", "rlEdInserir('titulo')")}${ins("¶", "Texto", "rlEdInserir('texto')")}${ins("🖼️", "Foto", "rlEdFoto()", "Inserir fotos do computador")}
      ${typeof qlItens === "function" && qlPode() ? ins("✅", "Fotos da Qualidade", "rlEdFotosQualidade()", "Inserir fotos das SITs e RNCs") : ""}
      ${rlFontesDados().length ? ins("📥", "Dados da obra", "rlEdDadosObra()", "Lâminas prontas com dados da Programação e da Qualidade") : ""}
      ${ins("▦", "Tabela", "rlEdInserir('tabela')")}${ins("📊", "Gráfico", "rlEdInserir('grafico')")}
      <select onchange="if(this.value){rlEdInserir('forma',this.value);this.value=''}" title="Formas"><option value="">◻ Forma…</option><option value="retangulo">Retângulo</option><option value="elipse">Elipse</option><option value="linha">Linha</option><option value="seta">Seta</option></select>
      ${ins("🏷️", "Logotipo", "rlEdInserir('logo')", "Logotipo do modelo")}
      <span class="rl-sep"></span>
      <button class="bt-ic" title="Copiar (Ctrl+C)" onclick="rlEdCopiar()">⧉</button><button class="bt-ic" title="Colar (Ctrl+V)" onclick="rlEdColar()">📋</button>
      <button class="bt-ic" title="Excluir o elemento (Delete)" onclick="rlEdExcluirEls()">🗑️</button>
      <span class="mudo rl-dica-teclas">Dois cliques editam · arraste para mover · Shift+clique seleciona vários</span>
    </div>
    <div class="rl-ed-corpo">
      <div class="rl-ed-lams" id="rlLams"></div>
      <div class="rl-ed-palco" id="rlPalco"></div>
      <div class="rl-ed-painel" id="rlPainel"></div>
    </div></div>`;
}
function rlEdMontar() {
  if (!document.getElementById("rlEd")) return;
  rlEdMiniaturas(); rlEdCanvas(); rlEdPainel(); rlEdStatus(); rlEdBotoes();
  const palco = document.getElementById("rlPalco");
  palco.addEventListener("pointerdown", rlEdPonteiro);
  palco.addEventListener("dblclick", rlEdDuploClique);
  palco.addEventListener("dragover", ev => { if ([...ev.dataTransfer.items].some(i => i.kind === "file")) { ev.preventDefault(); palco.classList.add("solta"); } });
  palco.addEventListener("dragleave", () => palco.classList.remove("solta"));
  palco.addEventListener("drop", ev => { ev.preventDefault(); palco.classList.remove("solta"); const f = [...ev.dataTransfer.files].filter(f => /^image\//.test(f.type)); if (f.length) rlEdInserirFotos(f); });
}
const rlEdAtivo = () => !!(estado.rlEd && document.getElementById("rlEd"));
function rlEdBotoes() {
  const ed = estado.rlEd, a = document.getElementById("rlDesf"), b = document.getElementById("rlRef");
  if (a) a.disabled = !ed.hist.length; if (b) b.disabled = !ed.fut.length;
}
function rlEdMiniaturas() {
  const ed = estado.rlEd, box = document.getElementById("rlLams"); if (!box) return;
  box.innerHTML = ed.d.laminas.map((L, i) => `${L.secao ? `<div class="rl-secao" title="Seção">§ ${esc(L.secao)}</div>` : ""}
    <div class="rl-th ${i === ed.i ? "atual" : ""} ${L.oculta ? "oculta" : ""}" draggable="true" data-i="${i}" onclick="rlEdIr(${i})">
      <span class="rl-th-n">${i + 1}</span>${rlMiniatura(ed.d, L, i, 150)}
      ${L.oculta ? `<span class="rl-th-oc">Oculta</span>` : ""}
      <span class="rl-th-bts"><button title="Duplicar" onclick="event.stopPropagation();rlEdDupLam(${i})">⧉</button><button title="${L.oculta ? "Mostrar" : "Ocultar"}" onclick="event.stopPropagation();rlEdOcultar(${i})">${L.oculta ? "👁" : "🚫"}</button><button title="Excluir" onclick="event.stopPropagation();rlEdExcluirLam(${i})">🗑️</button></span></div>`).join("")
    + `<button class="rl-th-novo" onclick="rlEdEscolherLayout()">＋ Nova lâmina</button>`;
  rlCarregarImgs(box);
  // Arrastar para reordenar
  box.querySelectorAll(".rl-th").forEach(th => {
    th.addEventListener("dragstart", ev => { ev.dataTransfer.setData("text/rl-lam", th.dataset.i); ev.dataTransfer.effectAllowed = "move"; th.classList.add("arrastando"); });
    th.addEventListener("dragend", () => { th.classList.remove("arrastando"); box.querySelectorAll(".antes,.depois").forEach(x => x.classList.remove("antes", "depois")); });
    th.addEventListener("dragover", ev => { if (!ev.dataTransfer.types.includes("text/rl-lam")) return; ev.preventDefault(); const r = th.getBoundingClientRect(), dep = ev.clientY > r.top + r.height / 2;
      box.querySelectorAll(".antes,.depois").forEach(x => x.classList.remove("antes", "depois")); th.classList.add(dep ? "depois" : "antes"); });
    th.addEventListener("drop", ev => { const de = Number(ev.dataTransfer.getData("text/rl-lam")); if (isNaN(de)) return; ev.preventDefault();
      const r = th.getBoundingClientRect(); let para = Number(th.dataset.i) + (ev.clientY > r.top + r.height / 2 ? 1 : 0); rlEdMoverLam(de, para); });
  });
  const at = box.querySelector(".rl-th.atual"); // rola só a lista de miniaturas (não a página)
  if (at) { const r = at.getBoundingClientRect(), rb = box.getBoundingClientRect();
    if (r.top < rb.top) box.scrollTop -= rb.top - r.top + 8; else if (r.bottom > rb.bottom) box.scrollTop += r.bottom - rb.bottom + 8;
    if (r.left < rb.left) box.scrollLeft -= rb.left - r.left + 8; else if (r.right > rb.right) box.scrollLeft += r.right - rb.right + 8; }
}
function rlEdEscala() {
  const ed = estado.rlEd, palco = document.getElementById("rlPalco"), [W, H] = RL_TAM[ed.d.orient || "l"];
  if (!palco) return 0.5;
  const pw = palco.clientWidth - 32, ph = Math.max(300, window.innerHeight - palco.getBoundingClientRect().top - 28);
  return Math.max(0.2, Math.min(pw / W, ph / H, 1.6));
}
function rlEdCanvas() {
  const ed = estado.rlEd, palco = document.getElementById("rlPalco"); if (!palco) return;
  const L = rlEdLam(), [W, H] = RL_TAM[ed.d.orient || "l"], k = ed.k = rlEdEscala();
  ed.els = ed.els.filter(id => L.elementos.some(e => e.id === id));
  palco.innerHTML = `<div class="rl-folha" id="rlFolha" style="width:${Math.round(W * k)}px;height:${Math.round(H * k)}px"><div class="rl-escala" style="transform:scale(${k});--k:${k}">${rlLaminaHtml(ed.d, L, true)}</div></div>
    <div class="rl-palco-rod mudo">Lâmina ${ed.i + 1} de ${ed.d.laminas.length}${L.oculta ? " · oculta (não sai na apresentação nem na exportação)" : ""}</div>`;
  rlEdMarcarSel(); rlCarregarImgs(palco);
}
function rlEdMarcarSel() {
  const ed = estado.rlEd, folha = document.getElementById("rlFolha"); if (!folha) return;
  folha.querySelectorAll(".rl-el").forEach(el => { const s = ed.els.includes(el.dataset.el); el.classList.toggle("sel", s); el.querySelectorAll(".rl-al").forEach(a => a.remove());
    if (s && ed.els.length === 1) el.insertAdjacentHTML("beforeend", ["nw", "n", "ne", "e", "se", "s", "sw", "w"].map(h => `<i class="rl-al" data-h="${h}"></i>`).join("")); });
}
window.addEventListener("resize", () => { if (rlEdAtivo()) { clearTimeout(rlEdCanvas.t); rlEdCanvas.t = setTimeout(rlEdCanvas, 120); } });

// ---- Lâminas
function rlEdIr(i) { const ed = estado.rlEd; if (i < 0 || i >= ed.d.laminas.length) return; rlEdTerminarTexto(); ed.i = i; ed.els = []; rlEdMiniaturas(); rlEdCanvas(); rlEdPainel(); }
function rlEdEscolherLayout() {
  const ed = estado.rlEd, dd = { ...ed.d, laminas: [] };
  leitura("Nova lâmina", `<p class="mudo">Escolha o layout. A lâmina entra depois da lâmina ${ed.i + 1}.</p><div class="rl-layouts">${RL_LAYOUTS.map(([k, n]) => { const L = rlNovaLamina(k, dd); dd.laminas = [L];
    return `<button class="rl-layout" onclick="document.getElementById('dlg').close();rlEdNovaLamina('${k}')">${rlMiniatura(dd, L, 0, 168)}<span>${n}</span></button>`; }).join("")}</div>`, true);
  document.getElementById("dlg").classList.add("largo");
}
function rlEdNovaLamina(lay) {
  const ed = estado.rlEd, L = rlNovaLamina(lay, ed.d);
  rlEdMudar(d => d.laminas.splice(ed.i + 1, 0, L), ""); ed.i++; ed.els = []; rlEdRedesenhar("lMp");
}
function rlEdDupLam(i) {
  const ed = estado.rlEd, c = JSON.parse(JSON.stringify(ed.d.laminas[i])); c.id = rlId(); c.elementos.forEach(e => e.id = rlId()); delete c.secao;
  rlEdMudar(d => d.laminas.splice(i + 1, 0, c), ""); ed.i = i + 1; ed.els = []; rlEdRedesenhar("lMp");
}
function rlEdOcultar(i) { rlEdMudar(d => d.laminas[i].oculta = !d.laminas[i].oculta, "lMp"); }
function rlEdExcluirLam(i) {
  const ed = estado.rlEd; if (ed.d.laminas.length < 2) return aviso("O relatório precisa ter pelo menos uma lâmina. Oculte a lâmina se não quiser que ela apareça.");
  if (!confirm(`Excluir a lâmina ${i + 1}? Dá para desfazer (Ctrl+Z) e as versões anteriores ficam no histórico.`)) return;
  rlEdMudar(d => d.laminas.splice(i, 1), ""); ed.i = Math.min(ed.i, ed.d.laminas.length - 1); ed.els = []; rlEdRedesenhar("lMp");
}
function rlEdMoverLam(de, para) {
  const ed = estado.rlEd; if (para === de || para === de + 1) return;
  const atual = ed.d.laminas[ed.i];
  rlEdMudar(d => { const [L] = d.laminas.splice(de, 1); d.laminas.splice(para > de ? para - 1 : para, 0, L); }, "");
  ed.i = ed.d.laminas.indexOf(atual); rlEdRedesenhar("lMp");
}
/** Trocar a orientação: posições e tamanhos acompanham a folha nova (as fotos mantêm a proporção dentro da caixa). */
function rlEdOrient(o) {
  const ed = estado.rlEd, de = ed.d.orient || "l"; if (o === de) return;
  const [W1, H1] = RL_TAM[de], [W2, H2] = RL_TAM[o], sx = W2 / W1, sy = H2 / H1;
  rlEdMudar(d => { d.orient = o; d.laminas.forEach(L => L.elementos.forEach(e => {
    e.x = Math.round(e.x * sx); e.w = Math.round(e.w * sx); e.y = Math.round(e.y * sy); e.h = Math.round(e.h * sy);
    if (e.t === "texto" && sx < 1) e.tam = Math.max(8, Math.round((e.tam || 16) * Math.max(sx, 0.8))); })); }, "t");
  aviso(`Orientação trocada para ${o === "p" ? "retrato" : "paisagem"}. Confira as lâminas; Ctrl+Z desfaz.`);
}

// ---- Elementos
function rlEdAreaLivre(w, h) {
  const ed = estado.rlEd, [W, H] = RL_TAM[ed.d.orient || "l"], n = rlEdLam().elementos.length % 6;
  return { x: Math.round((W - w) / 2 + n * 14 - 35), y: Math.round(Math.max(80, (H - h) / 2 + n * 14 - 35)) };
}
function rlEdInserir(t, forma) {
  const ed = estado.rlEd; let p = {};
  if (t === "titulo") { const [W] = RL_TAM[ed.d.orient || "l"]; t = "texto"; p = { x: 40, y: 70, w: W - 80, h: 46, tam: 26, negrito: true, cor: "primaria", dica: "Título da lâmina" }; }
  else if (t === "texto") p = { dica: "Texto" };
  else if (t === "forma") p = forma === "linha" || forma === "seta" ? { forma, h: 24, w: 260, fundo: "" } : { forma, fundo: "secundaria", cor: "" };
  const e = rlEl(t, p); if (!p.x) Object.assign(e, rlEdAreaLivre(e.w, e.h));
  rlEdMudar(() => rlEdLam().elementos.push(e), "lmp"); ed.els = [e.id]; rlEdMarcarSel(); rlEdPainel();
  if (t === "texto") setTimeout(() => rlEdEditarTexto(e.id), 30);
}
async function rlEdFoto(substituir) {
  const fs = await escolherArquivos("image/*", !substituir); if (fs.length) rlEdInserirFotos(fs, substituir);
}
/** Fotos novas entram nas caixas de foto vazias da lâmina (na ordem) ou como elementos novos; [substituir] troca a foto de um elemento. */
async function rlEdInserirFotos(fs, substituir) {
  const ed = estado.rlEd, L = rlEdLam(), [W, H] = RL_TAM[ed.d.orient || "l"];
  aviso(fs.length > 1 ? `Enviando ${fs.length} fotos…` : "Enviando a foto…");
  const novos = [];
  for (const f of fs) {
    try { const r = await rlReduzir(f, f.name); novos.push({ ...(await rlEnviarArquivo(r.f, "img")), w: r.w, h: r.h }); }
    catch (e) { aviso(e.message || String(e)); return; }
  }
  if (!rlEdAtivo() || rlEdLam() !== L) return;
  rlEdMudar(() => {
    const vazias = substituir ? [rlEdElem(substituir)].filter(Boolean) : L.elementos.filter(e => e.t === "imagem" && !e.arquivo);
    ed.els = [];
    novos.forEach((n, k) => {
      const alvo = vazias[k];
      if (alvo) { alvo.arquivo = n.arquivo; alvo.nome = n.nome; ed.els.push(alvo.id); return; }
      const kk = n.w && n.h ? Math.min((W * 0.6) / n.w, (H * 0.6) / n.h) : 1, w = n.w ? n.w * kk : 400, h = n.h ? n.h * kk : 300;
      const e = rlEl("imagem", { ...rlEdAreaLivre(w, h), w, h, arquivo: n.arquivo, nome: n.nome }); e.x += k * 20; e.y += k * 20; L.elementos.push(e); ed.els.push(e.id);
    });
  }, "lmp");
  aviso(novos.length > 1 ? `${novos.length} fotos inseridas.` : "Foto inserida.");
}
/** Fotos das SITs e RNCs (copiadas para a pasta dos relatórios, com a legenda do anexo). */
async function rlEdFotosQualidade() {
  if (!estado.ql) { await qlCarregar(); }
  const regs = [...qlTipo("sit"), ...qlTipo("rnc")].filter(x => (x.dados.anexos || []).some(qlEhFoto))
    .sort((a, b) => String(a.dados.num).localeCompare(String(b.dados.num), "pt-BR", { numeric: true }));
  if (!regs.length) return aviso("Nenhuma SIT ou RNC tem fotos anexadas ainda.");
  dialogo("Fotos da Qualidade", `<p class="mudo">Marque as fotos. Elas são copiadas para o relatório com a legenda do anexo.</p><div class="rl-qlfotos">${regs.map(x => `<div class="rl-qlreg"><b>${esc(x.dados.num)} · ${esc(x.dados.status || "")}</b> <span class="mudo">${esc(x.dados.local || x.dados.descricao || "").slice(0, 80)}</span>
    <div class="rl-qlgrade">${(x.dados.anexos || []).filter(qlEhFoto).map(a => `<label><input type="checkbox" class="rlqf" data-arq="${esc(a.arquivo)}" data-leg="${esc((x.dados.num + " · " + (a.legenda || a.nome || "")).trim())}"><img data-qlarq="${esc(a.arquivo)}" alt=""><small>${esc(a.legenda || a.nome || "")}</small></label>`).join("")}</div></div>`).join("")}</div>
`, [{ texto: "Cancelar" }, { texto: "Inserir fotos marcadas", classe: "primario", acao: () => { rlEdInserirQl(); return false; } }]);
  document.getElementById("dlg").classList.add("largo"); qlMiniaturas(document.getElementById("dlg"));
}
async function rlEdInserirQl() {
  const marc = [...document.querySelectorAll(".rlqf:checked")].map(c => ({ arq: c.dataset.arq, leg: c.dataset.leg }));
  if (!marc.length) return aviso("Marque pelo menos uma foto.");
  document.getElementById("dlg").close(); aviso("Copiando as fotos…");
  const ed = estado.rlEd, L = rlEdLam(), [W, H] = RL_TAM[ed.d.orient || "l"], n = marc.length, cols = n > 1 ? 2 : 1, rows = Math.ceil(n / cols);
  const M = 40, Y = 128, AH = H - 46 - Y, g = 14, cw = (W - 2 * M - (cols - 1) * g) / cols, ch = Math.max(90, (AH - (rows - 1) * g) / rows);
  const novos = [];
  for (const m of marc) { try { const r = await rlReduzir(await qlBaixarArquivo(m.arq), "foto.jpg", 1800); novos.push({ ...(await rlEnviarArquivo(r.f, "img")), leg: m.leg }); } catch (e) { console.warn(e); } }
  if (!novos.length) return aviso("Não foi possível copiar as fotos.");
  if (!rlEdAtivo() || rlEdLam() !== L) return;
  rlEdMudar(() => { ed.els = []; novos.forEach((f, k) => { const x = M + (k % cols) * (cw + g), y = Y + Math.floor(k / cols) * (ch + g);
    const im = rlEl("imagem", { x, y, w: cw, h: ch - 26, arquivo: f.arquivo }), tx = rlEl("texto", { x, y: y + ch - 24, w: cw, h: 24, texto: f.leg, tam: 11, alinhar: "centro", cor: "#444444" });
    L.elementos.push(im, tx); ed.els.push(im.id); }); }, "lmp");
  aviso(`${novos.length} foto(s) inserida(s). Ajuste a posição se precisar.`);
}
function rlEdExcluirEls() {
  const ed = estado.rlEd; if (!ed.els.length) return aviso("Selecione um elemento na lâmina.");
  const ids = new Set(ed.els); rlEdMudar(() => { const L = rlEdLam(); L.elementos = L.elementos.filter(e => !ids.has(e.id)); }, "lmp"); ed.els = []; rlEdPainel();
}
function rlEdDupEls() {
  const ed = estado.rlEd, sel = rlEdSel(); if (!sel.length) return;
  const cs = sel.map(e => ({ ...JSON.parse(JSON.stringify(e)), id: rlId(), x: e.x + 16, y: e.y + 16 }));
  rlEdMudar(() => rlEdLam().elementos.push(...cs), "lmp"); ed.els = cs.map(e => e.id); rlEdMarcarSel(); rlEdPainel();
}
function rlEdOrdem(frente) {
  const ed = estado.rlEd, ids = new Set(ed.els); if (!ids.size) return;
  rlEdMudar(() => { const L = rlEdLam(), s = L.elementos.filter(e => ids.has(e.id)), r = L.elementos.filter(e => !ids.has(e.id)); L.elementos = frente ? [...r, ...s] : [...s, ...r]; }, "lm");
}
/** Alinhar à lâmina (um elemento) ou entre si (vários). */
function rlEdAlinhar(como) {
  const ed = estado.rlEd, sel = rlEdSel(); if (!sel.length) return;
  const [W, H] = RL_TAM[ed.d.orient || "l"], uni = sel.length === 1;
  const x0 = uni ? 0 : Math.min(...sel.map(e => e.x)), x1 = uni ? W : Math.max(...sel.map(e => e.x + e.w)), y0 = uni ? 0 : Math.min(...sel.map(e => e.y)), y1 = uni ? H : Math.max(...sel.map(e => e.y + e.h));
  rlEdMudar(() => sel.forEach(e => {
    if (como === "esq") e.x = x0 + (uni ? 40 : 0); if (como === "dir") e.x = x1 - e.w - (uni ? 40 : 0); if (como === "centro") e.x = Math.round((x0 + x1 - e.w) / 2);
    if (como === "topo") e.y = y0 + (uni ? 70 : 0); if (como === "base") e.y = y1 - e.h - (uni ? 46 : 0); if (como === "meio") e.y = Math.round((y0 + y1 - e.h) / 2);
  }), "lmp");
}

// ---- Copiar e colar (entre lâminas e entre relatórios, pela memória deste navegador)
function rlEdCopiar(recortar) {
  const ed = estado.rlEd, sel = rlEdSel();
  const clip = sel.length ? { t: "els", els: JSON.parse(JSON.stringify(sel)) } : { t: "lam", lam: JSON.parse(JSON.stringify(rlEdLam())) };
  try { localStorage.setItem("vertice_rl_clip", JSON.stringify(clip)); } catch (e) {} window.RL_CLIP = clip;
  aviso(sel.length ? `${sel.length} elemento(s) copiado(s).` : "Lâmina copiada. Cole com Ctrl+V.");
  if (recortar && sel.length) rlEdExcluirEls();
}
function rlEdColar() {
  let c = window.RL_CLIP; try { c = JSON.parse(localStorage.getItem("vertice_rl_clip") || "null") || c; } catch (e) {}
  const ed = estado.rlEd; if (!c) return aviso("Nada copiado ainda.");
  if (c.t === "els") {
    const mesma = c.els.every(e => rlEdElem(e.id)), cs = c.els.map(e => ({ ...e, id: rlId(), x: e.x + (mesma ? 16 : 0), y: e.y + (mesma ? 16 : 0) }));
    rlEdMudar(() => rlEdLam().elementos.push(...cs), "lmp"); ed.els = cs.map(e => e.id); rlEdMarcarSel(); rlEdPainel();
  } else { const L = { ...JSON.parse(JSON.stringify(c.lam)), id: rlId() }; L.elementos.forEach(e => e.id = rlId()); delete L.secao;
    rlEdMudar(d => d.laminas.splice(ed.i + 1, 0, L), ""); ed.i++; ed.els = []; rlEdRedesenhar("lMp"); }
}

// ---- Mouse/toque na lâmina: selecionar, mover, redimensionar
function rlEdPonteiro(ev) {
  const ed = estado.rlEd, alca = ev.target.closest(".rl-al"), el = ev.target.closest(".rl-el");
  if (ev.target.closest("[contenteditable=true]")) return;
  rlEdTerminarTexto();
  if (!el) { if (ed.els.length) { ed.els = []; rlEdMarcarSel(); rlEdPainel(); } return; }
  const id = el.dataset.el;
  if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { ed.els = ed.els.includes(id) ? ed.els.filter(x => x !== id) : [...ed.els, id]; rlEdMarcarSel(); rlEdPainel(); return; }
  if (!ed.els.includes(id)) { ed.els = [id]; rlEdMarcarSel(); rlEdPainel(); }
  ev.preventDefault();
  const k = ed.k, x0 = ev.clientX, y0 = ev.clientY, sel = rlEdSel(), ini = sel.map(e => ({ x: e.x, y: e.y, w: e.w, h: e.h })), h = alca?.dataset.h;
  const [W, H] = RL_TAM[ed.d.orient || "l"], doms = sel.map(e => document.querySelector(`#rlFolha .rl-el[data-el="${CSS.escape(e.id)}"]`));
  let mexeu = false;
  const mover = mv => {
    const dx = (mv.clientX - x0) / k, dy = (mv.clientY - y0) / k; if (!mexeu && Math.abs(dx) + Math.abs(dy) < 2) return; mexeu = true;
    sel.forEach((e, n) => { const o = ini[n]; let { x, y, w, h: hh } = o;
      if (!h) { x = o.x + dx; y = o.y + dy; // atrai para as bordas e o centro da lâmina
        const im = (v, alvos) => { for (const a of alvos) if (Math.abs(v - a) < 6) return a; return v; };
        if (sel.length === 1) { x = im(x, [0, 40, (W - w) / 2, W - w - 40, W - w]); y = im(y, [0, 70, (H - hh) / 2, H - hh - 46, H - hh]); } }
      else {
        if (h.includes("e")) w = Math.max(10, o.w + dx); if (h.includes("s")) hh = Math.max(10, o.h + dy);
        if (h.includes("w")) { w = Math.max(10, o.w - dx); x = o.x + o.w - w; } if (h.includes("n")) { hh = Math.max(10, o.h - dy); y = o.y + o.h - hh; }
        if (mv.shiftKey && h.length === 2) { const r = o.w / o.h; if (w / hh > r) w = hh * r; else hh = w / r; if (h.includes("w")) x = o.x + o.w - w; if (h.includes("n")) y = o.y + o.h - hh; }
      }
      e._p = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hh) };
      const d = doms[n]; if (d) Object.assign(d.style, { left: e._p.x + "px", top: e._p.y + "px", width: e._p.w + "px", height: e._p.h + "px" }); });
  };
  const soltar = () => {
    window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); window.removeEventListener("pointercancel", soltar);
    if (!mexeu) return;
    const ps = sel.map(e => e._p); sel.forEach(e => delete e._p);
    rlEdMudar(() => sel.forEach((e, n) => { if (ps[n]) Object.assign(e, ps[n]); }), h && sel.some(e => e.t === "grafico" || e.t === "forma") ? "lmp" : "mp");
  };
  window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar); window.addEventListener("pointercancel", soltar);
}
function rlEdDuploClique(ev) {
  const el = ev.target.closest(".rl-el"); if (!el) return;
  const e = rlEdElem(el.dataset.el); if (!e) return;
  if (e.t === "texto") rlEdEditarTexto(e.id);
  else if (e.t === "imagem") rlEdFoto(e.id);
  else document.querySelector("#rlPainel textarea, #rlPainel input:not([type=color]):not([type=checkbox])")?.focus();
}
/** Edição do texto direto na lâmina. */
function rlEdEditarTexto(id) {
  const ed = estado.rlEd, dom = document.querySelector(`#rlFolha .rl-el[data-el="${CSS.escape(id)}"]`), e = rlEdElem(id); if (!dom || !e) return;
  ed.els = [id]; rlEdMarcarSel();
  const tx = dom.querySelector(".rl-tx"); if (!e.texto) tx.innerHTML = "<div><br></div>";
  tx.contentEditable = "true"; dom.classList.add("editando"); tx.focus();
  const r = document.createRange(); r.selectNodeContents(tx); if (e.texto) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  tx.onkeydown = k => { if (k.key === "Escape") { k.preventDefault(); tx.blur(); } k.stopPropagation(); };
  tx.onblur = () => rlEdTerminarTexto();
  ed.editandoTexto = id;
}
function rlEdTerminarTexto() {
  const ed = estado.rlEd, id = ed?.editandoTexto; if (!id) return;
  ed.editandoTexto = null;
  const dom = document.querySelector(`#rlFolha .rl-el[data-el="${CSS.escape(id)}"] .rl-tx`), e = rlEdElem(id); if (!dom || !e) return;
  const v = dom.innerText.replace(/ /g, " ").replace(/\n+$/, "");
  dom.contentEditable = "false"; dom.parentElement.classList.remove("editando");
  if (v !== (e.texto || "")) rlEdMudar(() => { e.texto = v; }, "lmp"); else rlEdCanvas();
}

// ---- Painel de propriedades
const RL_TOKENS = [["primaria", "Cor principal do modelo"], ["secundaria", "Cor de destaque do modelo"], ["texto", "Cor do texto do modelo"]];
function rlCorCampo(atual, set, nenhum) {
  const m = rlModelo(estado.rlEd.d.modeloId), tok = RL_TOKENS.some(([k]) => k === atual), hex = /^#[0-9a-f]{6}$/i.test(atual || "") ? atual : (atual ? rlCor(atual, m) : "#ffffff");
  return `<span class="rl-cor"><select onchange="${set}(this.value==='_'?this.nextElementSibling.value:this.value)">${nenhum ? `<option value="" ${!atual ? "selected" : ""}>Nenhuma</option>` : ""}${RL_TOKENS.map(([k, n]) => `<option value="${k}" ${atual === k ? "selected" : ""}>${n}</option>`).join("")}<option value="_" ${atual && !tok ? "selected" : ""}>Outra cor</option></select>
    <input type="color" value="${hex}" oninput="this.previousElementSibling.value='_';${set}(this.value)"></span>`;
}
function rlEdSet(id, k, v, partes = "lm", junta) { rlEdMudar(() => { const e = rlEdElem(id); if (e) e[k] = v; }, partes, junta || id + k); }
function rlEdPainel() {
  const ed = estado.rlEd, box = document.getElementById("rlPainel"); if (!box) return;
  const sel = rlEdSel(), L = rlEdLam(), ij = s => esc(JSON.stringify(s));
  const alin = `<div class="rl-p-linha" title="Alinhar ${sel.length > 1 ? "entre si" : "na lâmina"}">${[["esq", "⇤"], ["centro", "↔"], ["dir", "⇥"], ["topo", "⤒"], ["meio", "↕"], ["base", "⤓"]].map(([k, s]) => `<button class="bt-ic" title="${{ esq: "Esquerda", centro: "Centro", dir: "Direita", topo: "Topo", meio: "Meio", base: "Base" }[k]}" onclick="rlEdAlinhar('${k}')">${s}</button>`).join("")}</div>`;
  if (!sel.length) {
    box.innerHTML = `<h4>Lâmina ${ed.i + 1}</h4>
      <label class="rl-p-ch"><input type="checkbox" ${L.oculta ? "checked" : ""} onchange="rlEdMudar(()=>rlEdLam().oculta=this.checked,'lMp')"> Ocultar (não sai na apresentação nem na exportação)</label>
      <label class="rl-p-ch"><input type="checkbox" ${L.semCab ? "checked" : ""} onchange="rlEdMudar(()=>rlEdLam().semCab=this.checked,'lm')"> Sem cabeçalho e rodapé do modelo</label>
      <label>Começa a seção<input value="${esc(L.secao || "")}" placeholder="Deixe vazio se não começa seção" oninput="rlEdMudar(()=>rlEdLam().secao=this.value.trim(),'','sec')" onchange="rlEdMiniaturas()"></label>
      <label>Cor de fundo<input type="color" value="${L.fundo || "#ffffff"}" oninput="rlEdMudar(()=>rlEdLam().fundo=this.value,'lm','fundo')"></label>
      <label>Anotações do apresentador<textarea rows="3" placeholder="Saem nas anotações do PowerPoint" oninput="rlEdMudar(()=>rlEdLam().notas=this.value,'','notas')">${esc(L.notas || "")}</textarea></label>
      <label>Trocar o layout<select onchange="if(this.value)rlEdTrocarLayout(this.value)"><option value="">Escolha…</option>${RL_LAYOUTS.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
      <p class="mudo">Clique num elemento para editar. Arraste fotos do computador direto para a lâmina.</p>`;
    return;
  }
  if (sel.length > 1) { box.innerHTML = `<h4>${sel.length} elementos</h4>${alin}<div class="rl-p-linha"><button class="bt-sec" onclick="rlEdDupEls()">⧉ Duplicar</button><button class="bt-sec" onclick="rlEdOrdem(true)">Trazer à frente</button><button class="bt-sec" onclick="rlEdOrdem(false)">Enviar para trás</button></div><button class="bt-sec perigo" onclick="rlEdExcluirEls()">🗑️ Excluir</button>`; return; }
  const e = sel[0], I = ij(e.id), nome = { texto: "Texto", imagem: "Foto", tabela: "Tabela", grafico: "Gráfico", forma: "Forma", logo: "Logotipo" }[e.t];
  const set = (k, partes = "lm") => `v=>rlEdSet(${I},'${k}',v,'${partes}')`;
  const num = (k, rot, min = 0, partes = "lm") => `<label>${rot}<input type="number" value="${Math.round(e[k] ?? 0)}" min="${min}" onchange="rlEdSet(${I},'${k}',Number(this.value)||0,'${partes}')"></label>`;
  let h = `<h4>${nome}</h4><div class="rl-p-pos">${num("x", "X", -2000)}${num("y", "Y", -2000)}${num("w", "Largura", 10, "lmp")}${num("h", "Altura", 10, "lmp")}</div>`;
  if (e.t === "texto") h += `<label>Texto<textarea rows="5" oninput="rlEdSet(${I},'texto',this.value,'lm')">${esc(e.texto || "")}</textarea></label>
    <div class="rl-p-linha"><select onchange="rlEdSet(${I},'fonte',this.value)" title="Fonte"><option value="">Fonte do modelo</option>${RL_FONTES.map(f => `<option ${e.fonte === f ? "selected" : ""}>${f}</option>`).join("")}</select>
      <input type="number" class="rl-p-tam" min="6" max="200" value="${e.tam || 16}" title="Tamanho" onchange="rlEdSet(${I},'tam',Math.max(6,Number(this.value)||16))"></div>
    <div class="rl-p-linha"><button class="bt-ic ${e.negrito ? "ativo" : ""}" title="Negrito" onclick="rlEdSet(${I},'negrito',${!e.negrito},'lmp')"><b>N</b></button><button class="bt-ic ${e.italico ? "ativo" : ""}" title="Itálico" onclick="rlEdSet(${I},'italico',${!e.italico},'lmp')"><i>I</i></button>
      <button class="bt-ic ${e.marcadores ? "ativo" : ""}" title="Tópicos" onclick="rlEdSet(${I},'marcadores',${!e.marcadores},'lmp')">•≡</button>
      ${[["esquerda", "⯇"], ["centro", "≡"], ["direita", "⯈"], ["justificado", "☰"]].map(([k, s]) => `<button class="bt-ic ${(e.alinhar || "esquerda") === k ? "ativo" : ""}" title="${k}" onclick="rlEdSet(${I},'alinhar','${k}','lmp')">${s}</button>`).join("")}</div>
    <label>Posição vertical<select onchange="rlEdSet(${I},'valinhar',this.value)">${[["topo", "Topo"], ["meio", "Meio"], ["base", "Base"]].map(([k, n]) => `<option value="${k}" ${(e.valinhar || "topo") === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <label>Cor do texto${rlCorCampo(e.cor || "texto", set("cor"))}</label><label>Fundo${rlCorCampo(e.fundo, set("fundo"), true)}</label>`;
  if (e.t === "imagem") h += `<div class="rl-p-linha"><button class="bt-sec" onclick="rlEdFoto(${I})">🖼️ ${e.arquivo ? "Trocar foto" : "Escolher foto"}</button></div>
    <label>Encaixe<select onchange="rlEdSet(${I},'ajuste',this.value)"><option value="conter" ${e.ajuste !== "cobrir" ? "selected" : ""}>Foto inteira (conter)</option><option value="cobrir" ${e.ajuste === "cobrir" ? "selected" : ""}>Preencher a caixa (cortar)</option></select></label>
    <label class="rl-p-ch"><input type="checkbox" ${e.borda ? "checked" : ""} onchange="rlEdSet(${I},'borda',this.checked)"> Moldura na cor do modelo</label><p class="mudo">Shift + arrastar o canto mantém a proporção.</p>`;
  if (e.t === "tabela") h += `<label class="rl-p-ch"><input type="checkbox" ${e.cab ? "checked" : ""} onchange="rlEdSet(${I},'cab',this.checked)"> Primeira linha é cabeçalho</label>
    <label>Tamanho do texto<input type="number" min="6" max="60" value="${e.tam || 12}" onchange="rlEdSet(${I},'tam',Number(this.value)||12)"></label>
    <div class="rl-p-tab"><table>${(e.linhas || []).map((l, r) => `<tr>${l.map((c, k) => `<td><input value="${esc(c)}" oninput="rlEdCelula(${I},${r},${k},this.value)"></td>`).join("")}</tr>`).join("")}</table></div>
    <div class="rl-p-linha"><button class="bt-sec" onclick="rlEdTab(${I},'l+')">＋ Linha</button><button class="bt-sec" onclick="rlEdTab(${I},'l-')">− Linha</button><button class="bt-sec" onclick="rlEdTab(${I},'c+')">＋ Coluna</button><button class="bt-sec" onclick="rlEdTab(${I},'c-')">− Coluna</button></div>
    <label>Colar do Excel<textarea rows="2" placeholder="Copie as células no Excel e cole aqui" onpaste="setTimeout(()=>rlEdColarTabela(${I},this.value),0)"></textarea></label>`;
  if (e.t === "grafico") h += `<label>Tipo<select onchange="rlEdSet(${I},'tipo',this.value)">${[["colunas", "Colunas"], ["barras", "Barras"], ["linhas", "Linhas"], ["pizza", "Pizza"]].map(([k, n]) => `<option value="${k}" ${e.tipo === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <label>Título do gráfico<input value="${esc(e.titulo || "")}" oninput="rlEdSet(${I},'titulo',this.value)"></label>
    <div class="duas"><label>Nome da série<input value="${esc(e.serie || "")}" oninput="rlEdSet(${I},'serie',this.value,'')"></label><label>Unidade<input value="${esc(e.sufixo || "")}" placeholder="%, m, t…" oninput="rlEdSet(${I},'sufixo',this.value)"></label></div>
    <label class="rl-p-ch"><input type="checkbox" ${e.valores ? "checked" : ""} onchange="rlEdSet(${I},'valores',this.checked)"> Mostrar os valores</label>
    <label>Cor${rlCorCampo(e.cor || "secundaria", set("cor"))}</label>
    <div class="rl-p-tab"><table><tr><th>Categoria</th><th>Valor</th><th></th></tr>${(e.dados || []).map((x, r) => `<tr><td><input value="${esc(x.rot)}" oninput="rlEdDado(${I},${r},'rot',this.value)"></td><td><input type="number" step="any" value="${esc(x.val)}" oninput="rlEdDado(${I},${r},'val',this.value)"></td><td><button class="bt-ic" title="Tirar" onclick="rlEdDadoTirar(${I},${r})">✕</button></td></tr>`).join("")}</table></div>
    <div class="rl-p-linha"><button class="bt-sec" onclick="rlEdDadoNovo(${I})">＋ Categoria</button></div>
    <label>Colar do Excel (categoria e valor)<textarea rows="2" placeholder="Duas colunas: categoria e valor" onpaste="setTimeout(()=>rlEdColarGrafico(${I},this.value),0)"></textarea></label>`;
  if (e.t === "forma") h += `<label>Forma<select onchange="rlEdSet(${I},'forma',this.value)">${[["retangulo", "Retângulo"], ["elipse", "Elipse"], ["linha", "Linha"], ["seta", "Seta"]].map(([k, n]) => `<option value="${k}" ${e.forma === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    ${e.forma === "linha" || e.forma === "seta" ? "" : `<label>Preenchimento${rlCorCampo(e.fundo, set("fundo"), true)}</label>`}
    <label>Contorno${rlCorCampo(e.cor, set("cor"), e.forma !== "linha" && e.forma !== "seta")}</label>
    <label>Espessura<input type="number" min="0" max="40" value="${e.esp ?? 2}" onchange="rlEdSet(${I},'esp',Number(this.value)||0)"></label>
    ${e.forma === "retangulo" ? `<label>Cantos arredondados<input type="number" min="0" max="200" value="${e.raio || 0}" onchange="rlEdSet(${I},'raio',Number(this.value)||0)"></label>` : ""}`;
  if (e.t === "logo") h += `<p class="mudo">Mostra o logotipo do modelo escolhido. Troque o logotipo em Relatórios › Modelos.</p>`;
  h += `<h5>Arrumar</h5>${alin}<div class="rl-p-linha"><button class="bt-sec" onclick="rlEdDupEls()">⧉ Duplicar</button><button class="bt-sec" onclick="rlEdOrdem(true)">Trazer à frente</button><button class="bt-sec" onclick="rlEdOrdem(false)">Enviar para trás</button></div>
    <button class="bt-sec perigo" onclick="rlEdExcluirEls()">🗑️ Excluir ${nome.toLowerCase()}</button>`;
  box.innerHTML = h;
}
function rlEdTrocarLayout(lay) {
  const ed = estado.rlEd, L = rlEdLam(), novo = rlNovaLamina(lay, ed.d);
  const temConteudo = L.elementos.some(e => e.texto || e.arquivo || (e.dados || []).length || (e.t === "tabela" && (e.linhas || []).slice(1).some(l => l.some(Boolean))));
  if (temConteudo && !confirm("Trocar o layout substitui o conteúdo desta lâmina. Continuar? (Ctrl+Z desfaz)")) return rlEdPainel();
  rlEdMudar(d => { d.laminas[ed.i] = { ...novo, id: L.id, oculta: L.oculta, notas: L.notas, secao: novo.secao || L.secao, fundo: L.fundo }; }, "lMp");
}
function rlEdCelula(id, r, k, v) { rlEdMudar(() => { const e = rlEdElem(id); if (e?.linhas?.[r]) e.linhas[r][k] = v; }, "lm", id + "c" + r + "_" + k); }
function rlEdTab(id, op) {
  rlEdMudar(() => { const e = rlEdElem(id), L = e.linhas = e.linhas || [[""]], nc = L[0]?.length || 1, rh = e.h / Math.max(1, L.length);
    if (op === "l+") { L.push(Array(nc).fill("")); e.h = Math.round(e.h + rh); }
    if (op === "l-" && L.length > 1) { L.pop(); e.h = Math.round(Math.max(20, e.h - rh)); }
    if (op === "c+") L.forEach(l => l.push(""));
    if (op === "c-" && nc > 1) L.forEach(l => l.pop()); }, "lmp");
}
const rlGradeColada = t => String(t || "").replace(/\r/g, "").split("\n").filter((l, i, a) => l.trim() || i < a.length - 1).map(l => l.split("\t"));
function rlEdColarTabela(id, t) {
  const g = rlGradeColada(t); if (!g.length) return; const nc = Math.max(...g.map(l => l.length));
  rlEdMudar(() => { const e = rlEdElem(id); e.linhas = g.map(l => Array.from({ length: nc }, (_, k) => (l[k] || "").trim())); e.h = Math.round(Math.max(e.h, 30 * g.length)); }, "lmp");
  aviso(`${g.length} linha(s) coladas.`);
}
const rlNumero = s => { s = String(s ?? "").trim().replace(/%$/, ""); if (/,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); return s === "" ? "" : (isFinite(Number(s)) ? Number(s) : ""); };
function rlEdColarGrafico(id, t) {
  const g = rlGradeColada(t).filter(l => l.length >= 2 && rlNumero(l[1]) !== ""); if (!g.length) return aviso("Cole duas colunas: categoria e valor.");
  rlEdMudar(() => { rlEdElem(id).dados = g.map(l => ({ rot: l[0].trim(), val: rlNumero(l[1]) })); }, "lmp");
  aviso(`${g.length} categoria(s) coladas.`);
}
function rlEdDado(id, r, k, v) { rlEdMudar(() => { const e = rlEdElem(id); if (e?.dados?.[r]) e.dados[r][k] = k === "val" ? rlNumero(v) : v; }, "lm", id + "d" + r + k); }
function rlEdDadoNovo(id) { rlEdMudar(() => { const e = rlEdElem(id); (e.dados = e.dados || []).push({ rot: "", val: "" }); }, "lmp"); }
function rlEdDadoTirar(id, r) { rlEdMudar(() => rlEdElem(id).dados.splice(r, 1), "lmp"); }

// ---- Teclado
document.addEventListener("keydown", ev => {
  if (document.getElementById("rlShow")) return rlShowTecla(ev);
  if (!rlEdAtivo() || document.getElementById("dlg")?.open) return;
  const alvo = ev.target, digitando = alvo.closest?.("input, textarea, select, [contenteditable=true]"), c = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase(), ed = estado.rlEd;
  if (c && k === "s") { ev.preventDefault(); rlEdTerminarTexto(); rlEdSalvar(true); return; }
  if (ev.key === "F5") { ev.preventDefault(); rlApresentar(null, ed.i); return; }
  if (digitando) return;
  if (c && k === "z") { ev.preventDefault(); rlEdDesfazer(!ev.shiftKey); }
  else if (c && k === "y") { ev.preventDefault(); rlEdDesfazer(false); }
  else if (c && k === "c") { ev.preventDefault(); rlEdCopiar(); }
  else if (c && k === "x") { ev.preventDefault(); rlEdCopiar(true); }
  else if (c && k === "v") { /* colar é tratado no evento "paste" (pode ser uma foto da área de transferência) */ }
  else if (c && k === "d") { ev.preventDefault(); rlEdDupEls(); }
  else if ((ev.key === "Delete" || ev.key === "Backspace") && ed.els.length) { ev.preventDefault(); rlEdExcluirEls(); }
  else if (ev.key === "Escape" && ed.els.length) { ed.els = []; rlEdMarcarSel(); rlEdPainel(); }
  else if (ev.key === "Enter" && ed.els.length === 1 && rlEdElem(ed.els[0])?.t === "texto") { ev.preventDefault(); rlEdEditarTexto(ed.els[0]); }
  else if (ev.key.startsWith("Arrow") && ed.els.length) {
    ev.preventDefault(); const p = ev.shiftKey ? 10 : 1, dx = { ArrowLeft: -p, ArrowRight: p }[ev.key] || 0, dy = { ArrowUp: -p, ArrowDown: p }[ev.key] || 0;
    rlEdMudar(() => rlEdSel().forEach(e => { e.x += dx; e.y += dy; }), "lm", "setas");
  } else if (ev.key === "PageDown" || (ev.key === "ArrowDown" && !ed.els.length)) { ev.preventDefault(); rlEdIr(ed.i + 1); }
  else if (ev.key === "PageUp" || (ev.key === "ArrowUp" && !ed.els.length)) { ev.preventDefault(); rlEdIr(ed.i - 1); }
});
document.addEventListener("paste", ev => {
  if (!rlEdAtivo() || document.getElementById("dlg")?.open || ev.target.closest?.("input, textarea, [contenteditable=true]")) return;
  const fotos = [...(ev.clipboardData?.files || [])].filter(f => /^image\//.test(f.type));
  ev.preventDefault();
  if (fotos.length) rlEdInserirFotos(fotos.map((f, i) => new File([f], f.name && f.name !== "image.png" ? f.name : `colada-${i + 1}.png`, { type: f.type })));
  else rlEdColar();
});

// ---- Apresentação em tela cheia
function rlApresentar(id, desde = 0) {
  const d = id ? rlReg(id)?.dados : estado.rlEd?.d; if (!d) return;
  if (!id) rlEdTerminarTexto();
  const vis = rlVisiveis(d); if (!vis.length) return aviso("Todas as lâminas estão ocultas.");
  const L0 = (d.laminas || [])[desde], i0 = Math.max(0, L0 && !L0.oculta ? vis.indexOf(L0) : vis.findIndex(L => d.laminas.indexOf(L) >= desde));
  rlShowFechar();
  const ov = document.createElement("div"); ov.id = "rlShow"; ov.tabIndex = -1;
  ov.innerHTML = `<div class="rl-show-folha"></div><div class="rl-show-bar"><button onclick="rlShowIr(-1)" title="Anterior (←)">‹</button><span id="rlShowN"></span><button onclick="rlShowIr(1)" title="Próxima (→)">›</button><button onclick="rlShowFechar()" title="Sair (Esc)">✕</button></div>`;
  document.body.appendChild(ov); window.RL_SHOW = { d, vis, i: i0 };
  ov.querySelector(".rl-show-folha").addEventListener("click", () => rlShowIr(1));
  ov.requestFullscreen?.().catch(() => {});
  document.addEventListener("fullscreenchange", rlShowSaiuTelaCheia);
  window.addEventListener("resize", rlShowDesenhar);
  rlShowDesenhar(); ov.focus();
}
function rlShowDesenhar() {
  const S = window.RL_SHOW, ov = document.getElementById("rlShow"); if (!S || !ov) return;
  const [W, H] = RL_TAM[S.d.orient || "l"], k = Math.min(window.innerWidth / W, (window.innerHeight - 4) / H), f = ov.querySelector(".rl-show-folha");
  f.innerHTML = `<div style="width:${W * k}px;height:${H * k}px;overflow:hidden"><div class="rl-escala" style="transform:scale(${k})">${rlLaminaHtml(S.d, S.vis[S.i], false)}</div></div>`;
  document.getElementById("rlShowN").textContent = `${S.i + 1} / ${S.vis.length}`; rlCarregarImgs(f);
}
function rlShowIr(p, abs) { const S = window.RL_SHOW; if (!S) return; const n = abs != null ? abs : S.i + p; if (n < 0 || n >= S.vis.length) return; S.i = n; rlShowDesenhar(); }
function rlShowTecla(ev) {
  const S = window.RL_SHOW; if (!S) return;
  const k = ev.key;
  if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter", "n"].includes(k)) rlShowIr(1);
  else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace", "p"].includes(k)) rlShowIr(-1);
  else if (k === "Home") rlShowIr(0, 0); else if (k === "End") rlShowIr(0, S.vis.length - 1);
  else if (k === "Escape") rlShowFechar(); else return;
  ev.preventDefault(); ev.stopPropagation();
}
function rlShowSaiuTelaCheia() { if (!document.fullscreenElement && document.getElementById("rlShow")) rlShowFechar(); }
function rlShowFechar() {
  const ov = document.getElementById("rlShow"); if (!ov) return;
  document.removeEventListener("fullscreenchange", rlShowSaiuTelaCheia); window.removeEventListener("resize", rlShowDesenhar);
  ov.remove(); window.RL_SHOW = null;
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}
