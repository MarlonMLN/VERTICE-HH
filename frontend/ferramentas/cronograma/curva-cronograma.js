// ------------------------------------------------------------------ Curva S em homem-hora e curva de quantidades (pedido do MARLON, 09/12/2026)
/**
 * Por que a Curva S do VÉRTICE dava diferente do Excel "CURVA PLAN": o Excel usa o TRABALHO (homem-hora do recurso
 * "Homem Hora") distribuído semana a semana pelo MS Project: previsto = Trabalho da linha de base 5, realizado =
 * Trabalho real ÷ Trabalho total (tendência) e tendência = Trabalho. O VÉRTICE pesava cada atividade pela duração
 * da linha de base e espalhava o avanço em linha reta entre início e término, e usava a linha de base da coluna
 * importada (a LB0, que termina em 20/10/2026, enquanto a LB5 termina em 20/07/2027).
 *
 * Agora o admin importa a curva no Painel do Cronograma (botão "Importar curva"), com uma destas planilhas:
 *   - a "CURVA PLAN" da obra (abas TP e Base Cronograma): curva S em horas e as quantidades LB e real por material;
 *   - a planilha gerada do .mpp por ferramentas/curva-mpp/gerar_curva.py (aba "Curva VÉRTICE"): curva S e
 *     quantidades com LB, real e tendência (o que cada disciplina tem para montar em cada semana).
 * A curva fica em wla_itens (id "curva-cron", tipo "config"): não precisa de SQL novo.
 * Sem curva importada, o painel usa o trabalho das colunas do cronograma (Trabalho, Trabalho real, Trabalho da linha de base)
 * quando existem, e a duração só como último recurso.
 */
const ID_CURVA_CRON = "curva-cron";
const curvaCron = () => { try { return wlaItem(ID_CURVA_CRON)?.dados || null; } catch (e) { return null; } };
const domingoDia = d => d - semanaDia(d);
const nCv = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const HH_CURVA = /homem.?hora|^hh$|^curva s/i;
/** Disciplina (bloco N1) de um recurso material pelo nome. */
function discDoRecurso(n) {
  const s = nCv(n);
  if (/estrutura/.test(s)) return "ESTRUTURAS METÁLICAS"; if (/caldeir/.test(s)) return "CALDEIRARIA"; if (/equipamento/.test(s)) return "EQUIPAMENTOS";
  if (/tubula/.test(s)) return "TUBULAÇÃO"; if (/eletrodut|leito|cabo|eletric|bandeja|perfilado/.test(s)) return "ELÉTRICA"; if (/tapament|cobertura/.test(s)) return "TAPAMENTO E COBERTURA";
  return "GERAL";
}
const unidDoRecurso = n => /estrutura|caldeir|equipamento/.test(nCv(n)) ? "ton" : "m";
const numCel = v => typeof v === "number" ? v : v == null || v === "" ? 0 : Number(String(v).replace(/\./g, "").replace(",", ".")) || 0;

// ---- Leitura das planilhas
/** Planilha gerada do .mpp: aba "Curva VÉRTICE" (Recurso, Disciplina, Unidade, Série, Status, semanas...). */
function lerCurvaVertice(wb) {
  const n = wb.SheetNames.find(x => nCv(x) === nCv("Curva VÉRTICE")); if (!n) return null;
  const pl = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" }); if (!pl.length) return null;
  const T = pl[0].map(x => nCv(x)), cR = T.indexOf("recurso"), cD = T.indexOf("disciplina"), cU = T.indexOf("unidade"), cS = T.indexOf("serie"), cSt = T.indexOf("status");
  if (cR < 0 || cS < 0) return null;
  const cols = []; pl[0].forEach((v, j) => { const d = j > Math.max(cR, cD, cU, cS, cSt) ? diaCron(v) : null; if (d != null) cols.push([j, domingoDia(d)]); });
  const rec = new Map(); let status = null;
  pl.slice(1).forEach(l => {
    const nome = String(l[cR] ?? "").trim(), s = nCv(l[cS]); if (!nome || !s) return;
    const k = /^lb|linha/.test(s) ? "lb" : /^real/.test(s) ? "real" : /^tend/.test(s) ? "tend" : null; if (!k) return;
    if (cSt >= 0 && status == null) status = diaCron(l[cSt]);
    if (!rec.has(nome)) rec.set(nome, { nome, disc: String(l[cD] ?? "").trim() || discDoRecurso(nome), unid: String(l[cU] ?? "").trim() || unidDoRecurso(nome), lb: {}, real: {}, tend: {} });
    const r = rec.get(nome); cols.forEach(([j, d]) => { const v = numCel(l[j]); if (v) r[k][d] = (r[k][d] || 0) + v; });
  });
  if (!rec.size) return null;
  return { de: "aba " + n, status, recursos: [...rec.values()] };
}
/** Excel "CURVA PLAN": aba TP (curva S em horas: Prev.LbNN, Real, Tend por semana) e aba Base Cronograma (quantidades por dia). */
function lerCurvaPlan(wb) {
  const out = { de: "", status: null, recursos: [] };
  const tp = wb.SheetNames.find(x => nCv(x) === "tp");
  if (tp) {
    const pl = XLSX.utils.sheet_to_json(wb.Sheets[tp], { header: 1, raw: true, defval: "" });
    for (let r = 0; r < Math.min(pl.length, 60); r++) {
      const c = (pl[r] || []).findIndex(x => nCv(x) === "eventos"); if (c < 0) continue;
      const cols = []; (pl[r] || []).forEach((v, j) => { if (j > c) { const d = diaCron(v); if (d != null) cols.push([j, domingoDia(d)]); } });
      if (cols.length < 4) continue;
      const linhas = {}; let lbs = [];
      for (let i = r + 1; i < pl.length; i++) {
        const rot = nCv(pl[i]?.[c]); if (!rot) break;
        const serie = {}; let tot = 0; cols.forEach(([j, d]) => { const v = numCel(pl[i][j]); if (v) { serie[d] = (serie[d] || 0) + v; tot += v; } });
        if (/^prev/.test(rot)) { if (tot) lbs.push(serie); } else if (/^real/.test(rot)) linhas.real = serie; else if (/^tend/.test(rot)) linhas.tend = serie;
      }
      // A linha de base em uso é a última "Prev.LbNN" preenchida.
      if (lbs.length && linhas.real) {
        out.recursos.push({ nome: "Homem Hora", disc: "GERAL", unid: "h", lb: lbs[lbs.length - 1], real: linhas.real, tend: linhas.tend || {} });
        const semReal = Object.keys(linhas.real).map(Number).filter(d => linhas.real[d]); if (semReal.length) out.status = Math.max(...semReal) + 6;
        out.de = "aba " + tp;
      }
      break;
    }
  }
  const bc = wb.SheetNames.find(x => nCv(x) === nCv("Base Cronograma"));
  if (bc) {
    const pl = XLSX.utils.sheet_to_json(wb.Sheets[bc], { header: 1, raw: true, defval: "" }), mat = new Map();
    for (let r = 1; r < pl.length; r++) {
      const c = (pl[r] || []).findIndex(x => nCv(x) === "nome"); if (c < 0) continue;
      const tit = nCv(pl[r - 1]?.[c]), k = /linha de base/.test(tit) ? "lb" : /real/.test(tit) ? "real" : null; if (!k) continue;
      const cols = []; (pl[r] || []).forEach((v, j) => { if (j > c) { const d = diaCron(v); if (d != null) cols.push([j, domingoDia(d)]); } });
      if (cols.length < 7) continue;
      for (let i = r + 1; i < pl.length; i++) {
        const nome = String(pl[i]?.[c] ?? "").trim(); if (!nome) break;
        if (!mat.has(nCv(nome))) mat.set(nCv(nome), { nome, disc: discDoRecurso(nome), unid: unidDoRecurso(nome), lb: {}, real: {}, tend: {} });
        const m = mat.get(nCv(nome)); cols.forEach(([j, d]) => { const v = numCel(pl[i][j]); if (v) m[k][d] = (m[k][d] || 0) + v; });
      }
    }
    // O real semanal das abas "Curva de quantidade ..." vale por cima do Trabalho Real da Base Cronograma: na S49 ele foi
    // lançado (dos mapas) só nessas abas; na Base o real para em 07/08/2026 (MARLON, 09/12/2026).
    const abasQt = wb.SheetNames.filter(x => /^curva de (quantidade|tubula)/.test(nCv(x)));
    abasQt.forEach(n => {
      const pq = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" });
      for (let r = 0; r < pq.length - 1; r++) {
        const c = (pq[r] || []).findIndex(x => nCv(x) === "curva de quantidade"); if (c < 0) continue;
        const cols = []; (pq[r] || []).forEach((v, j) => { if (j > c && /^s\s*\d/i.test(String(pq[r + 1]?.[j] ?? "").trim())) { const d = diaCron(v); if (d != null) cols.push([j, domingoDia(d)]); } });
        if (!cols.length) continue;
        for (let i = r + 1; i < pq.length; i++) {
          const rot = nCv(pq[i]?.[c]); if (!/^real/.test(rot) || /acum|consolid/.test(rot)) continue;
          const k = chaveMatCv(rot); if (!k) continue;
          const m = [...mat.values()].find(x => chaveMatCv(x.nome) === k); if (!m) continue;
          cols.forEach(([j, d]) => { const v = numCel(pq[i][j]); if (v) m.real[d] = v; else delete m.real[d]; });
        }
        if (!out.de.includes(n)) out.de += ", " + n;
        break;
      }
    });
    if (mat.size) { out.recursos.push(...mat.values()); out.de += (out.de ? " e " : "aba ") + bc; }
  }
  return out.recursos.length ? out : null;
}
/** Mesma montagem com nomes diferentes nas abas ("Real - Estrutura metálica" = "Montagem de Estrutura Metálica"). */
function chaveMatCv(n) {
  const s = nCv(n);
  if (/tubula/.test(s)) return /fabrica/.test(s) ? "fabtub" : "monttub";
  if (/estrutura/.test(s)) return "est"; if (/caldeir/.test(s)) return "cal"; if (/equipamento/.test(s)) return "eqp";
  if (/eletroduto/.test(s)) return "eld"; if (/leito/.test(s)) return "lei"; if (/cabo/.test(s)) return "cab";
  return null;
}
function importarCurvaCron() {
  if (!ehGerente()) return aviso("Só o administrador importa a curva do cronograma.");
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o leitor de Excel (sem internet?).");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xlsm,.xls";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    aviso("Lendo a curva…");
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
      const x = lerCurvaVertice(wb) || lerCurvaPlan(wb);
      if (!x) return aviso("Não achei a curva: use a planilha CURVA PLAN (abas TP e Base Cronograma) ou a gerada do .mpp (aba Curva VÉRTICE).");
      const hh = x.recursos.find(r => HH_CURVA.test(r.nome)), mats = x.recursos.filter(r => r !== hh);
      const tot = o => Object.values(o).reduce((s, v) => s + v, 0);
      dialogo("Importar curva do cronograma", `<p style="margin-top:0">Arquivo: <b>${esc(f.name)}</b> (${esc(x.de)})</p>
        ${hh ? `<p>Curva S em homem-hora: LB <b>${num(tot(hh.lb), 0)} h</b> · real <b>${num(tot(hh.real), 0)} h</b>${tot(hh.tend) ? ` · tendência <b>${num(tot(hh.tend), 0)} h</b>` : ""}.</p>` : `<p class="erro">A planilha não tem a curva S em horas: o painel continua calculando pelo cronograma.</p>`}
        <p>${mats.length ? `Quantidades de <b>${mats.length}</b> materiais: ${mats.map(m => esc(m.nome)).join(", ")}.` : "Sem quantidades de materiais."}</p>
        ${(() => { const st = x.status; if (st == null) return ""; const velhos = mats.filter(m => { const ks = Object.keys(m.real).map(Number).filter(k => m.real[k]); return ks.length && Math.max(...ks) + 6 < st - 28; });
          return velhos.length ? `<p class="erro">O real destes materiais termina antes do status: ${velhos.map(m => `${esc(m.nome)} (até ${dataCron(Math.max(...Object.keys(m.real).map(Number).filter(k => m.real[k])) + 6)})`).join(", ")}. Atualize o Trabalho Real na planilha ou importe a gerada do .mpp.</p>` : ""; })()}
        ${mats.length && !mats.some(m => totSerie(m.tend)) ? `<p class="mudo">Esta planilha não traz a tendência das quantidades; a gerada do .mpp traz.</p>` : ""}
        ${x.status != null ? `<p>Data de status: <b>${dataCron(x.status)}</b>.</p>` : ""}
        <p class="mudo" style="font-size:13px">Substitui a curva importada antes. O cronograma e o lookahead não mudam.</p>`, [
        { texto: "Cancelar" },
        { texto: "Importar", classe: "primario", acao: () => {
          const agora = new Date().toISOString();
          gravarWlaItens([{ id: ID_CURVA_CRON, tipo: "config", atualizado_em: agora, dados: { arquivo: f.name, em: agora, status: x.status, recursos: x.recursos } }])
            .then(ok => { if (ok) { aviso("Curva importada: o Painel do Cronograma já usa os valores da planilha."); desenhar(); } });
        } }]);
    } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}

// ---- Curva acumulada a partir das semanas (domingo a sábado)
/** Função t → valor acumulado até o dia t (a semana corrente entra proporcional aos dias passados). */
function acumSemanas(serie) {
  const sem = Object.keys(serie || {}).map(Number).sort((a, b) => a - b), ac = []; let s = 0;
  sem.forEach(d => { s += serie[d] || 0; ac.push(s); });
  return t => {
    let lo = 0, hi = sem.length - 1, i = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (sem[m] <= t) { i = m; lo = m + 1; } else hi = m - 1; }
    if (i < 0) return 0;
    const ant = i ? ac[i - 1] : 0, frac = Math.min(1, (t - sem[i] + 1) / 7);
    return ant + (ac[i] - ant) * frac;
  };
}
const totSerie = o => Object.values(o || {}).reduce((s, v) => s + (v || 0), 0);
/** Curva S da planilha (homem-hora) no formato do painel: percentuais por dia e os números da data de status. */
function curvaHHCron(cv) {
  const hh = cv?.recursos?.find(r => HH_CURVA.test(r.nome)); if (!hh || !totSerie(hh.lb)) return null;
  const temTend = totSerie(hh.tend) > 0, totLB = totSerie(hh.lb), totT = temTend ? totSerie(hh.tend) : totLB;
  const fL = acumSemanas(hh.lb), fR = acumSemanas(hh.real), fT = temTend ? acumSemanas(hh.tend) : null;
  const semR = Object.keys(hh.real).map(Number).filter(d => hh.real[d]), st = cv.status ?? (semR.length ? Math.max(...semR) + 6 : null);
  const dias = Object.keys(hh.lb).concat(Object.keys(hh.tend || {})).map(Number);
  return { st, ini: Math.min(...dias), fimLB: Math.max(...Object.keys(hh.lb).map(Number).filter(d => hh.lb[d])) + 6,
    fimTd: temTend ? Math.max(...Object.keys(hh.tend).map(Number).filter(d => hh.tend[d])) + 6 : null,
    lb: t => fL(t) / totLB * 100, td: fT ? t => fT(t) / totT * 100 : null, real: t => fR(Math.min(t, st ?? t)) / totT * 100,
    totLB, totT, totR: totSerie(hh.real), arquivo: cv.arquivo, em: cv.em };
}

// ---- Cartão "Curva de quantidades por disciplina" do Painel do Cronograma
function cartaoQuantidadesCron(h) {
  const cv = curvaCron(), mats = (cv?.recursos || []).filter(r => !HH_CURVA.test(r.nome));
  const botao = ehGerente() ? `<button onclick="importarCurvaCron()">${ic("importar")} Importar curva</button>` : "";
  if (!mats.length) return `<div class="cartao cp-qt"><div class="cp-cab"><div><h3>Curva de quantidades por disciplina</h3><span class="mudo">Importe a planilha CURVA PLAN ou a gerada do .mpp para ver as quantidades previstas a montar em cada semana.</span></div>${botao}</div></div>`;
  const st = cv.status ?? h, semSt = domingoDia(st), fD = normItem(estado.cronDisc || "");
  // Três curvas, como no Excel da obra (MARLON, 09/12/2026): Mecânica (estrutura + caldeiraria + equipamentos), Tubulação e Elétrica.
  const grupo = m => /ESTRUTURA|CALDEIR|EQUIPAMENTO/.test(normItem(m.disc)) ? "MECÂNICA" : normItem(m.disc) === "GERAL" ? "OUTROS" : m.disc;
  const ORD_G = ["MECÂNICA", "TUBULAÇÃO", "ELÉTRICA"], posG = g => { const i = ORD_G.indexOf(g); return i < 0 ? 99 : i; };
  const discs = [...new Set(mats.map(grupo))].sort((a, b) => posG(a) - posG(b) || a.localeCompare(b, "pt-BR"));
  const sel = estado.cronQtDisc && discs.includes(estado.cronQtDisc) ? estado.cronQtDisc : "";
  const casaD = m => [m.disc, grupo(m)].some(x => normItem(x).includes(fD) || fD.includes(normItem(x)));
  const lista = mats.filter(m => sel ? grupo(m) === sel : !fD || casaD(m));
  const nSem = d => { const q = d + 4, a = new Date(q * 864e5).getUTCFullYear(); return "S" + String(1 + Math.floor((q - Date.UTC(a, 0, 1) / 864e5) / 7)).padStart(2, "0"); }; // semana da quinta-feira (S49 = 29/11 a 05/12/2026)
  const fmt = (v, u) => v ? num(v, u === "ton" || v < 100 ? 2 : 0) : "–";
  const curto = n => String(n).replace(/^(montagem|lan[cç]amento)\s+de\s+/i, "").replace(/^Fabrica[cç][aã]o de /i, "Fab. ").replace(/^./, c => c.toUpperCase());
  const prox = semSt + 7;
  const blocos = discs.filter(d => lista.some(m => grupo(m) === d)).map(d => {
    const ms = lista.filter(m => grupo(m) === d), un = [...new Set(ms.map(m => m.unid))], unid = un.length === 1 ? un[0] : "";
    // Todas as semanas: da primeira à última com quantidade; a tabela abre rolada na semana do status.
    const ds = ms.flatMap(m => ["lb", "real"].flatMap(k => Object.keys(m[k] || {}).filter(x => m[k][x]))).map(Number);
    const semanas = []; for (let w = Math.min(...ds, semSt), fimW = Math.max(...ds, prox); w <= fimW; w += 7) semanas.push(w);
    const th = semanas.map(s => `<th class="${s === prox ? "cp-qt-prox" : s <= semSt ? "cp-qt-pass" : ""}">${nSem(s)}<small>${dataCron(s).slice(0, 5)}/${String(new Date(s * 864e5).getUTCFullYear()).slice(2)}</small></th>`).join("");
    const chips = ms.map(m => { const tl = totSerie(m.lb), tr = totSerie(m.real), tt = totSerie(m.tend), saldo = Math.max(0, (tt || tl) - tr), aM = tt ? m.tend[prox] || 0 : m.lb[prox] || 0;
      return `<span class="cp-qt-chip"><b>${esc(curto(m.nome))}</b> ${num(tl ? tr / tl * 100 : 0, 2)}% · saldo ${fmt(saldo, m.unid)} ${esc(m.unid)} · <span class="cp-qt-a">a montar na ${nSem(prox)} <b>${fmt(aM, m.unid)} ${esc(m.unid)}</b></span></span>`; }).join("");
    // Linhas no modelo do Excel: Prev. X, Prev. X Acum., Real X, Real X Acum. (previsto azul, real vermelho-escuro).
    const quatro = (nome, u, lb, real, tot) => {
      let aL = 0, aR = 0; const acL = {}, acR = {}; semanas.forEach(s => { aL += lb[s] || 0; aR += real[s] || 0; acL[s] = aL; acR[s] = aR; });
      const lin = (rot, o, cls, so) => `<tr class="${cls}"><td class="cp-qt-f1">${esc(rot)}${u ? ` <small>${esc(u)}</small>` : ""}</td>${semanas.map(s => `<td class="${s === prox ? "cp-qt-prox" : ""}">${so && s > semSt ? "" : fmt(o[s], u)}</td>`).join("")}</tr>`;
      return lin(`Prev. ${nome}`, lb, `cp-qt-pv cp-qt-sep${tot ? " cp-qt-tot" : ""}`) + lin(`Prev. ${nome} Acum.`, acL, "cp-qt-pv cp-qt-ac") + lin(`Real ${nome}`, real, "cp-qt-rl", true) + lin(`Real ${nome} Acum.`, acR, "cp-qt-rl cp-qt-ac", true);
    };
    const somar = k => { const o = {}; ms.forEach(m => Object.entries(m[k] || {}).forEach(([s, v]) => { o[s] = (o[s] || 0) + v; })); return o; };
    const totLB = somar("lb"), totR = somar("real");
    const linhas = ms.map(m => quatro(curto(m.nome), m.unid, m.lb, m.real)).join("") + (unid && ms.length > 1 ? quatro(`${nomePacote(d)} (total)`, unid, totLB, totR, true) : "");
    return `<section class="cp-qt-item"><header><span class="cp-qt-disc">${esc(d)}</span>${chips}</header>
      <div class="cp-qt-corpo">${svgQuantGrupo(ms, unid, totLB, totR, st)}<div class="cp-qt-tab" data-sem="${semSt}"><table><thead><tr><th class="cp-qt-f1">Curva de Quantidade</th>${th}</tr></thead><tbody>${linhas}</tbody></table></div></div></section>`;
  }).join("");
  // Abre cada tabela rolada até a semana do status (as semanas passadas ficam à esquerda).
  setTimeout(() => document.querySelectorAll(".cp-qt-tab[data-sem]").forEach(el => { const c = el.querySelector("th.cp-qt-prox"), f = el.querySelector("th.cp-qt-f1"); if (c && f && !el.dataset.rolou) { el.scrollLeft = Math.max(0, c.offsetLeft - f.offsetLeft - f.offsetWidth - 4 * c.offsetWidth); el.dataset.rolou = 1; } }), 0);
  const selD = `<label class="chip-filtro" style="cursor:default">Disciplina<select onchange="estado.cronQtDisc=this.value;desenhar()"><option value="">Todas</option>${discs.map(d => `<option ${d === sel ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>`;
  return `<div class="cartao cp-qt"><div class="cp-cab"><div><h3>Curva de quantidades por disciplina</h3><span class="mudo">Quantidades previstas a montar por semana (${mats.some(m => totSerie(m.tend)) ? "tendência do cronograma e linha de base" : "linha de base"}) · status ${dataCron(st)} · ${esc(cv.arquivo || "")}</span></div>
      <div class="cp-qt-ctl">${selD}${botao}</div></div>${blocos || `<p class="mudo">Nenhum material nessa disciplina.</p>`}</div>`;
}
const COR_QPREV = "#1762FD", COR_QREAL = "#A31515"; // previsto azul, real vermelho-escuro (MARLON, 09/12/2026)
/** Uma curva por grupo (Mecânica, Tubulação, Elétrica): previsto acumulado (azul) e real acumulado (vermelho-escuro) somando as
 * montagens, na unidade delas; se as unidades forem diferentes, em % do total. Colunas finas = quantidade da semana. */
function svgQuantGrupo(ms, unid, lb, real, st) {
  const W = 1400, H = 270, e = 64, d = 14, t = 14, b = 240;
  const dias = [...Object.keys(lb), ...Object.keys(real)].map(Number).filter(Number.isFinite); if (!dias.length) return "";
  const ini = Math.min(...dias), fim = Math.max(...dias) + 6, span = Math.max(1, fim - ini);
  const tl = totSerie(lb) || 1, pct = !unid, esc1 = v => pct ? v / tl * 100 : v, max = pct ? 100 : Math.max(tl, totSerie(real), 1);
  const x = v => e + (v - ini) / span * (W - e - d), y = v => b - Math.min(max, Math.max(0, v)) / max * (b - t);
  const ser = (o, ate = fim) => { const f = acumSemanas(o), p = [], passo = Math.max(1, Math.round(span / 160)); for (let v = ini; v <= ate; v += passo) p.push(`${x(v).toFixed(1)},${y(esc1(f(v))).toFixed(1)}`); p.push(`${x(ate).toFixed(1)},${y(esc1(f(ate))).toFixed(1)}`); return p.join(" "); };
  // Colunas semanais no eixo da direita (escala própria), como as barras da curva do Excel.
  const maxS = Math.max(1, ...Object.values(lb), ...Object.values(real)), bw = Math.max(1.5, (W - e - d) / (span / 7) * 0.38), yS = v => b - v / maxS * (b - t) * 0.35;
  let cols = ""; Object.keys(lb).map(Number).forEach(s => { if (lb[s]) cols += `<rect x="${(x(s + 3) - bw).toFixed(1)}" y="${yS(lb[s]).toFixed(1)}" width="${bw.toFixed(1)}" height="${(b - yS(lb[s])).toFixed(1)}" fill="${COR_QPREV}" opacity=".22"/>`; });
  Object.keys(real).map(Number).filter(s => s <= st).forEach(s => { if (real[s]) cols += `<rect x="${x(s + 3).toFixed(1)}" y="${yS(real[s]).toFixed(1)}" width="${bw.toFixed(1)}" height="${(b - yS(real[s])).toFixed(1)}" fill="${COR_QREAL}" opacity=".25"/>`; });
  let grade = ""; [0, .25, .5, .75, 1].forEach(k => grade += `<line x1="${e}" x2="${W - d}" y1="${y(max * k)}" y2="${y(max * k)}" stroke="currentColor" opacity="${k ? .1 : .3}"/><text x="${e - 6}" y="${y(max * k) + 4}" text-anchor="end" class="gx">${pct ? num(max * k, 0) + "%" : num(max * k, 0)}</text>`);
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  for (let v = ini; v <= fim; v++) { const [a, m, dd] = isoDia(v).split("-").map(Number); if (dd === 1 && (span < 500 || m % 3 === 1)) grade += `<text x="${x(v) + 2}" y="${b + 16}" class="gx">${MES[m - 1]}/${String(a).slice(2)}</text>`; }
  const sx = x(Math.min(fim, Math.max(ini, st))), fR = acumSemanas(real), fL = acumSemanas(lb), vR = esc1(fR(st)), vL = esc1(fL(st));
  const fmtQ = v => pct ? num(v, 2) + "%" : num(v, unid === "ton" || Math.abs(v) < 100 ? 2 : 0) + " " + unid;
  const pts = []; for (let w = domingoDia(ini); w <= fim; w += 7) { const fimS = w + 6, l = [], aL = esc1(fL(fimS));
    l.push(["Prev. da semana", fmtQ(esc1(lb[w] || 0)), COR_QPREV, null], ["Prev. acumulado", fmtQ(aL), COR_QPREV, y(aL)]);
    if (w <= st) { const aR = esc1(fR(Math.min(fimS, st))); l.push(["Real da semana", fmtQ(esc1(real[w] || 0)), COR_QREAL, null], ["Real acumulado", fmtQ(aR), COR_QREAL, y(aR)], ["Desvio acumulado", fmtQ(aR - aL), aR >= aL ? "#1E8E3E" : COR_CP.hoje, null]); }
    ms.forEach(m => { if (m.lb[w] || (w <= st && m.real[w])) l.push([String(m.nome).replace(/^(montagem|lan[cç]amento)\s+de\s+/i, ""), `prev. ${num(m.lb[w] || 0, 2)} · real ${w <= st ? num(m.real[w] || 0, 2) : "–"} ${m.unid}`, "#9AA3B2", null]); });
    pts.push({ x: +x(Math.min(fim, w + 3)).toFixed(1), tit: rotSemCv(w), l }); }
  return `<div><svg viewBox="0 0 ${W} ${H}" class="grafico cp-qt-svg" role="img" aria-label="Curva de quantidade">${grade}${cols}
    <line x1="${sx}" x2="${sx}" y1="${t}" y2="${b}" stroke="${COR_CP.hoje}" stroke-dasharray="4 3"/>
    <polyline points="${ser(lb)}" fill="none" stroke="${COR_QPREV}" stroke-width="2.6"/>
    <polyline points="${ser(real, Math.min(fim, st))}" fill="none" stroke="${COR_QREAL}" stroke-width="3"/>
    <circle cx="${sx}" cy="${y(vL)}" r="4" fill="${COR_QPREV}"/><text x="${sx + 8}" y="${y(vL) - 6}" class="gs gl" style="fill:${COR_QPREV}">${pct ? num(vL, 2) + "%" : num(vL, 0)}</text>
    <circle cx="${sx}" cy="${y(vR)}" r="4" fill="${COR_QREAL}"/><text x="${sx + 8}" y="${y(vR) + 16}" class="gs gl" style="fill:${COR_QREAL}">${pct ? num(vR, 2) + "%" : num(vR, 0)}</text>${camadaDica(pts, e, W - d, t, b)}</svg>
    <div class="cp-qt-leg"><span><i style="border-color:${COR_QPREV}"></i>Prev. acumulado</span><span><i style="border-color:${COR_QREAL}"></i>Real acumulado</span><span><b style="display:inline-block;width:10px;height:10px;background:${COR_QPREV};opacity:.3"></b> Prev. da semana</span><span><b style="display:inline-block;width:10px;height:10px;background:${COR_QREAL};opacity:.3"></b> Real da semana</span><span>${pct ? "% do total" : esc(unid)}</span></div></div>`;
}

// ---- Caixa de informações ao passar o mouse, no estilo do Power BI (pedido do MARLON, 09/12/2026)
/** Camada invisível sobre o gráfico: pts = [{ x, tit, l: [[rótulo, valor, cor, y|null]] }] em coordenadas do viewBox. */
function camadaDica(pts, x0, x1, t, b) {
  if (!pts.length) return "";
  return `<g class="dg-guia" style="display:none;pointer-events:none"><line y1="${t}" y2="${b}" stroke="#1F2A44" stroke-width="1" stroke-dasharray="3 3" opacity=".7"/></g>
    <rect x="${x0}" y="${t}" width="${Math.max(1, x1 - x0)}" height="${b - t}" fill="transparent" style="cursor:crosshair" data-dica="${esc(JSON.stringify(pts))}"
      onmousemove="dicaGraf(event,this)" onmouseleave="dicaGrafSai(this)"/>`;
}
function dicaGraf(ev, r) {
  const svg = r.ownerSVGElement, pts = r._pts || (r._pts = JSON.parse(r.dataset.dica || "[]")); if (!svg || !pts.length) return;
  const m = svg.getScreenCTM(); if (!m) return;
  const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; const vx = p.matrixTransform(m.inverse()).x;
  let k = 0; for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i].x - vx) < Math.abs(pts[k].x - vx)) k = i;
  const pt = pts[k], g = svg.querySelector(".dg-guia"), ns = "http://www.w3.org/2000/svg";
  if (g) {
    g.style.display = ""; const ln = g.querySelector("line"); ln.setAttribute("x1", pt.x); ln.setAttribute("x2", pt.x);
    g.querySelectorAll("circle").forEach(c => c.remove());
    pt.l.forEach(([, , cor, y]) => { if (y == null) return; const c = document.createElementNS(ns, "circle"); c.setAttribute("cx", pt.x); c.setAttribute("cy", y); c.setAttribute("r", 5); c.setAttribute("fill", cor); c.setAttribute("stroke", "#fff"); c.setAttribute("stroke-width", 2); g.appendChild(c); });
  }
  let cx = document.getElementById("dicaGraf");
  if (!cx) { cx = document.createElement("div"); cx.id = "dicaGraf"; document.body.appendChild(cx); }
  cx.innerHTML = `<b>${esc(pt.tit)}</b>` + pt.l.map(([rot, val, cor]) => `<div><i style="background:${cor}"></i><span>${esc(rot)}</span><em>${esc(val)}</em></div>`).join("");
  cx.style.display = "block";
  const w = cx.offsetWidth, h = cx.offsetHeight;
  cx.style.left = (ev.clientX + 16 + w > innerWidth ? ev.clientX - w - 16 : ev.clientX + 16) + "px";
  cx.style.top = Math.max(8, Math.min(innerHeight - h - 8, ev.clientY - h / 2)) + "px";
}
function dicaGrafSai(r) {
  const g = r.ownerSVGElement?.querySelector(".dg-guia"); if (g) g.style.display = "none";
  const cx = document.getElementById("dicaGraf"); if (cx) cx.style.display = "none";
}
/** "S49 · 29/11 a 05/12/2026" para a semana que começa no domingo d. */
const rotSemCv = d => { const q = d + 4, a = new Date(q * 864e5).getUTCFullYear(); return `S${String(1 + Math.floor((q - Date.UTC(a, 0, 1) / 864e5) / 7)).padStart(2, "0")} · ${dataCron(d).slice(0, 5)} a ${dataCron(d + 6)}`; };
