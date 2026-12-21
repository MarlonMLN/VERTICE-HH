// ------------------------------------------------------------------ Painel do cronograma (pedido do MARLON, 19/11/2026)
// Gráficos no modelo das imagens dele: indicadores (término previsto e projetado, avanço físico, críticas atrasadas),
// curva S com linha de base, previsto, realizado e projeção pelo IDP, e "onde está o atraso" por pacote.
// (19/11: Planejado x realizado, Pacotes no tempo e Macrofluxo foram retirados a pedido dele.)
// Pacote = disciplina das atividades. Peso de cada atividade = duração da linha de base (dias corridos).
const COR_CP = { base: "#9AA3B2", prev: "#1762FD", real: "#54C2D9", proj: "#E65100", hoje: "#D71920", ok: "#1E8E3E", atr: "#D93025", folga: "#E07B00" };
let CRON_PAINEL_ULT = null;

const semanaDia = d => ((d + 4) % 7 + 7) % 7; // dia 0 = 01/01/1970, quinta-feira
/** Dias úteis (segunda a sexta) de a até b; negativo se b vem antes de a. */
function diasUteisCron(a, b) {
  if (a == null || b == null || a === b) return 0;
  const s = b > a ? 1 : -1; let n = 0;
  for (let d = Math.min(a, b) + 1; d <= Math.max(a, b); d++) { const w = semanaDia(d); if (w >= 1 && w <= 5) n++; }
  return s * n;
}
const lbIni = a => a.iniLB ?? a.ini, lbFim = a => a.fimLB ?? a.fim, tdIni = a => a.ini ?? a.iniLB, tdFim = a => a.fim ?? a.fimLB;
// Peso = trabalho (homem-hora) da linha de base, como no Excel da curva (MARLON, 09/12/2026); sem a coluna, o trabalho
// atual; sem trabalho nenhum, a duração da linha de base (dias corridos), como era antes.
const trabCron = a => typeof a.trabLB === "number" ? a.trabLB : typeof a.trab === "number" ? a.trab : null;
const pesoCron = a => { const w = trabCron(a); if (w != null) return w; const i = lbIni(a), f = lbFim(a); return i != null && f != null ? Math.max(1, f - i + 1) : 1; };
/** % previsto no dia t (0–100), pela distribuição linear de cada atividade entre início e término. */
function previstoCron(atvs, t, ini = lbIni, fim = lbFim) {
  let s = 0, w = 0;
  atvs.forEach(a => { const i = ini(a), f = fim(a), p = pesoCron(a); if (i == null || f == null) return; w += p; s += p * Math.min(1, Math.max(0, (t - i + 1) / (f - i + 1))); });
  return w ? s / w * 100 : 0;
}
function realCron(atvs) {
  // Com Trabalho e Trabalho real: realizado = Σ trabalho real ÷ Σ trabalho (tendência), igual ao Excel da curva.
  const comT = atvs.filter(a => typeof a.trab === "number" && typeof a.trabR === "number");
  if (comT.length && comT.length >= atvs.length * 0.5) { const t = comT.reduce((x, a) => x + a.trab, 0); if (t > 0) return comT.reduce((x, a) => x + a.trabR, 0) / t * 100; }
  let s = 0, w = 0; atvs.forEach(a => { const p = pesoCron(a); w += p; s += p * Math.min(100, Math.max(0, a.pct ?? 0)); }); return w ? s / w : 0;
}
/** Dias úteis de atraso: quanto tempo atrás a linha de base previa o avanço que existe hoje. */
function diasAtrasCron(atvs, real, h, fLB = t => previstoCron(atvs, t), i0 = Math.min(...atvs.map(lbIni).filter(x => x != null))) {
  if (fLB(h) <= real + 0.05) return 0;
  let t = h; while (t > i0 && fLB(t) > real + 0.05) t--;
  return Math.max(0, diasUteisCron(t, h));
}
const nomePacote = d => { const s = String(d || "Sem disciplina").trim(); return s.charAt(0) + s.slice(1).toLowerCase().replace(/\b(cts?|tr|hh)\b/gi, x => x.toUpperCase()); };
const pp = (v, c = 0) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${num(Math.abs(v), c)}`; // percentuais com 2 casas: pp(v, 2) (MARLON, 03/12/2026)

/** Números da obra (ou do filtro) e de cada pacote. */
function calcPainelCron(atvs, h) {
  const comData = atvs.filter(a => lbIni(a) != null && lbFim(a) != null);
  if (!comData.length) return null;
  const i0 = Math.min(...comData.map(a => Math.min(lbIni(a), tdIni(a)))), fimLB = Math.max(...comData.map(lbFim)), fimTd = Math.max(...comData.map(tdFim));
  const real = realCron(comData), prevLB = previstoCron(comData, h), prevTd = previstoCron(comData, h, tdIni, tdFim);
  const idp = prevLB > 0 ? real / prevLB : 1;
  // Projeção no ritmo atual: o avanço por dia desde o início segue igual até 100%.
  const decorridos = Math.max(1, h - i0 + 1), ritmo = real / decorridos;
  const fimProj = real >= 99.95 ? h : ritmo > 0 ? Math.round(h + (100 - real) / ritmo) : null;
  const crits = comData.filter(a => (a.pct ?? 0) < 100 && (a.crit === true || (a.folga != null && a.folga <= 0)));
  const critAtr = crits.filter(a => { const av = avaliarCron(a, h); return av && av.desvio > 0; });
  const grupos = new Map(); comData.forEach(a => { const k = String(a.disc || "Sem disciplina").trim(); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(a); });
  const pacotes = [...grupos.entries()].map(([disc, l]) => {
    const r = realCron(l), p = previstoCron(l, h);
    const atrasos = l.map(a => tdFim(a) - lbFim(a)).filter(x => !isNaN(x));
    const atr = Math.max(0, ...atrasos.map(x => x));
    const atrDU = Math.max(0, ...l.map(a => diasUteisCron(lbFim(a), tdFim(a))));
    const folgas = l.map(a => a.folga).filter(x => x != null), folga = folgas.length ? Math.min(...folgas) : null;
    const critico = l.some(a => (a.pct ?? 0) < 100 && (a.crit === true || (a.folga != null && a.folga <= 0)));
    return { disc, nome: nomePacote(disc), l, real: r, prev: p, atras: diasAtrasCron(l, r, h), atr, atrDU, folga, critico,
      iniLB: Math.min(...l.map(lbIni)), fimLB: Math.max(...l.map(lbFim)), ini: Math.min(...l.map(tdIni)), fim: Math.max(...l.map(tdFim)) };
  });
  const c = { atvs: comData, i0, fimLB, fimTd, real, prevLB, prevTd, idp, fimProj, crits, critAtr, pacotes, atras: diasAtrasCron(comData, real, h), h,
    fLB: t => previstoCron(comData, t), fTd: t => previstoCron(comData, t, tdIni, tdFim), fReal: null };
  // Curva importada (Excel CURVA PLAN ou gerada do .mpp): a obra inteira usa os valores semanais em homem-hora da planilha,
  // na data de status dela (MARLON, 09/12/2026). Com filtro de disciplina/ativo, continua o cálculo pelas atividades.
  const cv = !estado.cronDisc && !estado.cronAtivo && typeof curvaHHCron === "function" ? curvaHHCron(curvaCron()) : null;
  if (cv && cv.st != null) {
    const st = cv.st;
    Object.assign(c, { curva: cv, h: st, i0: Math.min(c.i0, cv.ini), real: cv.real(st), prevLB: cv.lb(st), prevTd: cv.td ? cv.td(st) : c.prevTd,
      fLB: cv.lb, fTd: cv.td || c.fTd, fReal: cv.real });
    c.idp = c.prevLB > 0 ? c.real / c.prevLB : 1;
    const ritmo = c.real / Math.max(1, st - c.i0 + 1);
    c.fimProj = c.real >= 99.95 ? st : ritmo > 0 ? Math.round(st + (100 - c.real) / ritmo) : null;
    c.atras = diasAtrasCron(comData, c.real, st, cv.lb, c.i0);
  }
  return c;
}

function painelCron(atvs, h = hojeDia()) {
  const c = calcPainelCron(atvs, h);
  if (!c) return vazio("Sem datas", "O cronograma não tem datas de linha de base para montar o painel.");
  CRON_PAINEL_ULT = { atvs, h };
  const temTrab = atvs.some(a => trabCron(a) != null);
  const fonte = c.curva ? `Curva S em homem-hora da planilha ${esc(c.curva.arquivo || "")} (LB ${num(c.curva.totLB, 0)} h · real ${num(c.curva.totR, 0)} h · tendência ${num(c.curva.totT, 0)} h) · status ${dataCron(c.h)}`
    : `Pacotes = disciplinas do cronograma · peso de cada atividade = ${temTrab ? "trabalho (homem-hora) da linha de base" : "duração na linha de base"} · hoje ${dataCron(h)}${estado.cronDisc || estado.cronAtivo ? " · com filtro, a curva é calculada pelas atividades" : ""}`;
  return `<div class="barra-filtro"><span class="mudo">${fonte}</span>
      ${ehGerente() ? `<button onclick="importarCurvaCron()" title="Excel CURVA PLAN (abas TP e Base Cronograma) ou a planilha gerada do .mpp (aba Curva VÉRTICE)">${ic("importar")} Importar curva</button>` : ""}
      <button onclick="pdfPainelCron()">${ic("pdf")} PDF do painel</button></div>
    <div class="cp-painel">${htmlPainelCron(c)}</div>`;
}
function htmlPainelCron(c, pdf) {
  // Sem a curva da planilha, o painel só estima (pesos pela duração ou pelo trabalho, avanço em linha reta): o MS Project
  // distribui o trabalho de cada recurso no tempo, e só a curva importada reproduz isso (MARLON, 09/12/2026).
  const aviso = c.curva || pdf ? "" : `<div class="cp-aviso-curva"><b>Percentuais estimados.</b> Para a curva ficar igual à do MS Project (trabalho em homem-hora distribuído semana a semana, LB5, real e tendência), importe a planilha CURVA PLAN da semana ou a gerada do .mpp.${ehGerente() ? ` <button class="primario" onclick="importarCurvaCron()">${ic("importar")} Importar curva</button>` : " Peça ao administrador para importar."}</div>`;
  return aviso + kpisCron(c) + `<div class="cartao cp-curva"><div class="cp-cab"><div><h3>Curva S do cronograma</h3><span class="mudo">Base (linha de base), previsto (tendência), realizado e projeção pelo IDP · em vermelho, onde está o atraso</span></div>
      <button class="cp-pdf" onclick="pdfPainelCron('curva')">${ic("pdf")} PDF</button></div>${svgCurvaCron(c)}</div>
    ${cartaoQuantidadesCron(c.h)}${cartaoAtrasoCron(c)}`;
}

function kpisCron(c) {
  const du = diasUteisCron(c.fimLB, c.fimTd), duP = c.fimProj == null ? null : diasUteisCron(c.fimLB, c.fimProj), dpp = c.real - c.prevLB;
  const k = (rot, val, sub, cls) => `<div class="cp-kpi ${cls}"><span>${rot}</span><b>${val}</b><small>${sub}</small></div>`;
  return `<div class="cp-kpis">
    ${k("Término previsto", dataCron(c.fimTd), du ? `${pp(du)} d.u. vs linha de base (${dataCron(c.fimLB)})` : `igual à linha de base`, du > 0 ? "atr" : "ok")}
    ${k("Término projetado", c.fimProj == null ? "—" : dataCron(c.fimProj), `no ritmo atual · IDP ${num(c.idp, 2)}${duP ? ` · ${pp(duP)} d.u.` : ""}`, duP > 0 ? "atr" : "ok")}
    ${k("Avanço físico", num(c.real, 2) + "%", `${pp(dpp, 2)} p.p. do previsto (${num(c.prevLB, 2)}%)`, dpp < -0.5 ? "atr" : "ok")}
    ${k("Críticas atrasadas", String(c.critAtr.length), `de ${c.crits.length} no caminho crítico`, c.critAtr.length ? "atr" : "ok")}</div>`;
}

/** Curva S com eixo de meses, 0–100% e a linha de hoje. */
function svgCurvaCron(c) {
  const W = 1400, H = 560, e = 44, d = 70, t = 18, b = 512; // mais alta (pedido do MARLON, 02/12/2026)
  const ini = c.i0, fim = Math.max(c.fimLB, c.fimTd, c.fimProj ?? 0, c.h) + 2, span = Math.max(1, fim - ini);
  const x = v => e + (v - ini) / span * (W - e - d), y = v => b - Math.min(100, Math.max(0, v)) / 100 * (b - t);
  const passo = Math.max(1, Math.ceil(span / 240)), dias = []; for (let v = ini; v <= fim; v += passo) dias.push(v); if (dias[dias.length - 1] !== fim) dias.push(fim);
  const kReal = c.prevTd > 0 ? c.real / c.prevTd : 0, fLB = c.fLB, fTd = c.fTd;
  const serie = (fn, ate = fim) => dias.filter(v => v <= ate).map(v => `${x(v).toFixed(1)},${y(fn(v)).toFixed(1)}`).join(" ");
  const base = serie(fLB), prev = serie(fTd);
  const real = serie(c.fReal || (v => Math.min(c.real, fTd(v) * kReal)), c.h) + ` ${x(c.h).toFixed(1)},${y(c.real).toFixed(1)}`;
  const proj = c.fimProj != null && c.fimProj > c.h ? `<polyline points="${x(c.h)},${y(c.real)} ${x(c.fimProj)},${y(100)}" fill="none" stroke="${COR_CP.proj}" stroke-width="2.5" stroke-dasharray="3 5" stroke-linecap="round"/>` : "";
  let grade = "";
  [0, 25, 50, 75, 100].forEach(v => grade += `<line x1="${e}" x2="${W - d}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity="${v ? .1 : .3}"/><text x="${e - 8}" y="${y(v) + 4}" text-anchor="end" class="gx">${v}%</text>`);
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"], mesesTot = span / 30;
  for (let v = ini; v <= fim; v++) { const [a, m, dd] = isoDia(v).split("-").map(Number);
    if (dd === 1 && (mesesTot <= 14 || m % 3 === 1)) grade += `<line x1="${x(v)}" x2="${x(v)}" y1="${t}" y2="${b}" stroke="currentColor" opacity=".07"/><text x="${x(v) + 3}" y="${b + 18}" class="gx">${MES[m - 1]}/${String(a).slice(2)}</text>`; }
  const hx = x(c.h);
  // Onde está o atraso (pedido do MARLON, 01/12/2026): o realizado de hoje foi previsto pela linha de base no dia tb.
  // A seta deitada mostra os dias de atraso e a de pé, os pontos percentuais que faltam.
  let atraso = "";
  if (c.prevLB - c.real > 0.5) {
    let tb = c.h; while (tb > ini && fLB(tb) > c.real + 0.05) tb--;
    const xb = x(tb), yr = y(c.real), yp = y(c.prevLB);
    atraso = `<polygon points="${xb},${yr} ${hx},${yr} ${hx},${yp}" fill="${COR_CP.hoje}" opacity=".08"/>
      <line x1="${xb}" x2="${hx}" y1="${yr}" y2="${yr}" stroke="${COR_CP.hoje}" stroke-width="1.6" marker-start="url(#cpSeta)" marker-end="url(#cpSeta)"/>
      <line x1="${hx + 14}" x2="${hx + 14}" y1="${yr}" y2="${yp}" stroke="${COR_CP.hoje}" stroke-width="1.6" marker-start="url(#cpSeta)" marker-end="url(#cpSeta)"/>
      <text x="${(xb + hx) / 2}" y="${yr + 16}" text-anchor="middle" class="cp-atraso-txt">Atraso ≈ ${c.atras} d.u.</text>
      <text x="${hx + 20}" y="${(yr + yp) / 2 + 4}" class="cp-atraso-txt">−${num(c.prevLB - c.real, 2)} p.p.</text>`;
  }
  // Caixa ao passar o mouse (MARLON, 09/12/2026): semana a semana, base, previsto, realizado e desvio.
  const pts = []; for (let w = domingoDia(ini); w <= fim; w += 7) { const v = Math.min(fim, w + 6), l = [], vb = fLB(v), vp = fTd(v);
    l.push(["Base (linha de base)", num(vb, 2) + "%", COR_CP.base, +y(vb).toFixed(1)], ["Previsto (tendência)", num(vp, 2) + "%", COR_CP.prev, +y(vp).toFixed(1)]);
    if (w <= c.h) { const vr = c.fReal ? c.fReal(Math.min(v, c.h)) : Math.min(c.real, fTd(Math.min(v, c.h)) * kReal); l.push(["Realizado", num(vr, 2) + "%", COR_CP.real, +y(vr).toFixed(1)], ["Desvio x base", (vr - vb >= 0 ? "+" : "−") + num(Math.abs(vr - vb), 2) + " p.p.", vr >= vb ? COR_CP.ok : COR_CP.atr, null]); }
    if (c.curva) { const hh = c.curva; l.push(["Base acumulada", num(vb / 100 * hh.totLB, 0) + " h", COR_CP.base, null]); if (w <= c.h) l.push(["Real acumulado", num((c.fReal(Math.min(v, c.h))) / 100 * hh.totT, 0) + " h", COR_CP.real, null]); }
    pts.push({ x: +x(Math.min(fim, w + 3)).toFixed(1), tit: rotSemCv(w), l }); }
  const fimRot = (v, val, cor, txt, dy = 0) => `<text x="${x(v) + 6}" y="${y(val) + 4 + dy}" class="gs gl" style="fill:${cor}">${txt}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="grafico cp-svg" role="img" aria-label="Curva S do cronograma"><defs><marker id="cpSeta" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" fill="${COR_CP.hoje}"/></marker></defs>${grade}${atraso}
    <line x1="${hx}" x2="${hx}" y1="${t - 6}" y2="${b}" stroke="${COR_CP.hoje}" stroke-width="1.5" stroke-dasharray="4 3"/><text x="${hx}" y="${t - 8}" text-anchor="middle" class="gs" style="fill:${COR_CP.hoje}">${c.curva ? "Status" : "Hoje"}</text>
    <polyline points="${base}" fill="none" stroke="${COR_CP.base}" stroke-width="2.5" stroke-dasharray="7 5"/>
    <polyline points="${prev}" fill="none" stroke="${COR_CP.prev}" stroke-width="2.5"/>
    ${proj}<polyline points="${real}" fill="none" stroke="${COR_CP.real}" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="${hx}" cy="${y(c.real)}" r="5" fill="${COR_CP.real}" stroke="var(--surface,#fff)" stroke-width="2"/>
    <text x="${hx - 8}" y="${y(c.real) - 10}" text-anchor="end" class="gs gl" style="fill:${COR_CP.real}">${num(c.real, 2)}%</text>
    <circle cx="${hx}" cy="${y(c.prevLB)}" r="4" fill="${COR_CP.base}"/><text x="${hx + 8}" y="${y(c.prevLB) + 4}" class="gs gl" style="fill:${COR_CP.base}">${num(c.prevLB, 2)}%</text>
    ${fimRot(c.fimLB, 100, COR_CP.base, "Base " + dataCron(c.fimLB).slice(0, 5), 14)}${c.fimTd !== c.fimLB ? fimRot(c.fimTd, 100, COR_CP.prev, dataCron(c.fimTd).slice(0, 5), -8) : ""}${camadaDica(pts, e, W - d, t, b)}</svg>
    ${legenda([["Base (linha de base)", COR_CP.base], ["Previsto (tendência)", COR_CP.prev], ["Realizado", COR_CP.real], ["Projeção (IDP " + num(c.idp, 2) + ")", COR_CP.proj], [c.curva ? "Data de status" : "Hoje", COR_CP.hoje]])}`;
}

function cartaoAtrasoCron(c) {
  const l = c.pacotes.slice().sort((a, b) => b.atrDU - a.atrDU || a.nome.localeCompare(b.nome)), max = Math.max(1, ...l.map(p => p.atrDU));
  const nCrit = l.filter(p => p.critico && p.atrDU > 0).length;
  const linhas = l.map(p => { const cor = p.atrDU <= 0 ? COR_CP.ok : p.critico ? COR_CP.atr : COR_CP.folga;
    const tag = p.atrDU <= 0 ? "no prazo" : p.critico ? "crítico" : p.folga != null ? `folga ${num(p.folga, 0)} d` : "com folga";
    return `<div class="cp-barra"><span class="cp-nome" title="${esc(p.disc)}">${esc(p.nome)}</span><div class="cp-trilho"><i style="width:${p.atrDU > 0 ? Math.max(3, p.atrDU / max * 100) : 0}%;background:${cor}"></i></div>
      <b style="color:${cor}">${p.atrDU > 0 ? "+" + p.atrDU + " d.u." : "0"}</b><span class="cp-tag" style="color:${cor};border-color:${cor}">${tag}</span></div>`; }).join("");
  const maxAtr = Math.max(0, ...l.map(p => p.atrDU));
  return `<div class="cartao"><h3 style="margin-top:0">Onde está o atraso</h3>
    <div class="cp-resumo"><div><b class="${maxAtr ? "ruim" : "bom"}">${maxAtr} d.u.</b><span>atraso máximo</span></div><div><b class="${nCrit ? "ruim" : "bom"}">${nCrit}</b><span>pacote${nCrit === 1 ? "" : "s"} no caminho crítico</span></div></div>
    ${linhas}<p class="mudo cp-nota">Atraso = término de tendência − término da linha de base (dias úteis). Crítico = atividade com folga total ≤ 0.</p></div>`;
}

/** PDF do painel inteiro ou só da curva S (janela de impressão: "Salvar como PDF"). */
function pdfPainelCron(parte) {
  if (!CRON_PAINEL_ULT) return;
  const c = calcPainelCron(CRON_PAINEL_ULT.atvs, CRON_PAINEL_ULT.h); if (!c) return;
  const filtro = [estado.cronDisc && "Disciplina: " + estado.cronDisc, estado.cronAtivo && "Ativo: " + estado.cronAtivo].filter(Boolean).join(" • ");
  const corpo = parte === "curva" ? `<div class="cp-painel">${kpisCron(c)}<div class="cartao cp-curva">${svgCurvaCron(c)}</div></div>` : `<div class="cp-painel">${htmlPainelCron(c, true)}</div>`;
  imprimirPdf(parte === "curva" ? "Curva S do cronograma" : "Painel do cronograma", corpo, { sub: [filtro, "Hoje " + dataCron(c.h)].filter(Boolean).join(" • "), folha: 1100,
    css: `.cp-duas{grid-template-columns:1fr 1fr!important} .cp-kpis{grid-template-columns:repeat(4,1fr)!important}` });
}
