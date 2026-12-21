// ------------------------------------------------------------------ Take Off: critérios de medição e leitura da planilha (pedido do MARLON, 21/11/2026)
/**
 * A planilha "FERRAMENTA TAKE OFF" tem uma aba por PQ (pacote de medição). Cada aba tem o seu CRITÉRIO DE MEDIÇÃO:
 * as etapas e o peso de cada uma ficam na linha 5 da aba, em cima da coluna da etapa. Os critérios abaixo são cópia
 * fiel da planilha SEM 47 e NÃO mudam no sistema (o importador confere os pesos e avisa se a planilha vier diferente).
 *
 * Avanço de cada item (igual à coluna "QTDE ACM" da planilha):  QTDE ACM = Σ (quantidade executada da etapa × peso)
 *   % avanço = QTDE ACM ÷ quantidade do take-off;  valor acumulado = % avanço × valor total do item (TAC vigente).
 * Regras próprias, também copiadas da planilha:
 *   - LANÇ. CABOS: lançamento 80% sobre os metros lançados; interligação 10% dos metros lançados só com as DUAS pontas
 *     ligadas (uma ponta aparece como 50% na coluna, mas não entra no avanço); testes 10% dos metros lançados com teste OK.
 *   - INFRA FORN.: a montagem é lançada em PEÇAS (coluna "MONTAGEM" = peças executadas ÷ peças do item).
 *
 * Este arquivo também roda no Node (gera o JSON da SEM 47): por isso não usa nada da tela.
 */
const TO_PQS = [
  { k: "cabos", aba: "LANÇ. CABOS", nome: "Lançamento de cabos", sigla: "CAB", grupo: "Cabos", regra: "cabos",
    etapas: [{ k: "lanc", nome: "Lançamento", peso: 0.8, tipo: "qtd" }, { k: "inter", nome: "Interligação", peso: 0.1, tipo: "pontas" }, { k: "teste", nome: "Testes", peso: 0.1, tipo: "ok" }] },
  { k: "infra", aba: "INFRA", nome: "Infraestrutura (eletrodutos e leitos)", sigla: "INF", grupo: "Infraestrutura",
    etapas: [{ k: "mont", nome: "Montagem", peso: 0.9, tipo: "qtd" }, { k: "comp", nome: "Complementação", peso: 0.1, tipo: "qtd" }] },
  { k: "ilum", aba: "ILUM. E FORÇA", nome: "Iluminação e força", sigla: "ILU", grupo: "Iluminação",
    etapas: [{ k: "mont", nome: "Montagem", peso: 0.9, tipo: "qtd" }, { k: "comp", nome: "Complementação", peso: 0.1, tipo: "qtd" }] },
  { k: "eq1", aba: "EQUIP. - 1", nome: "Equipamentos elétricos 1", sigla: "EQ1", grupo: "Equipamentos elétricos",
    etapas: [{ k: "mont", nome: "Montagem", peso: 0.5, tipo: "qtd" }, { k: "lig", nome: "Ligação", peso: 0.4, tipo: "qtd" }, { k: "compl", nome: "Completação", peso: 0.1, tipo: "qtd" }] },
  { k: "eq2", aba: "EQUIP.- 2 (SE)", nome: "Equipamentos 2 (subestação)", sigla: "EQ2", grupo: "Equipamentos elétricos",
    etapas: [{ k: "mont", nome: "Montagem", peso: 0.6, tipo: "qtd" }, { k: "lig", nome: "Ligação", peso: 0.3, tipo: "qtd" }, { k: "compl", nome: "Completação", peso: 0.1, tipo: "qtd" }] },
  { k: "eq3", aba: "EQUIP. - 3(LUs e UHs)", nome: "Equipamentos 3 (lubrificação e unidades hidráulicas)", sigla: "EQ3", grupo: "Equipamentos elétricos",
    etapas: [{ k: "pos", nome: "Posicionamento", peso: 0.3, tipo: "qtd" }, { k: "tub", nome: "Montagem do tubing, tubulação ou mangueiras", peso: 0.25, tipo: "qtd" },
      { k: "flush", nome: "Decapagem e flushing", peso: 0.25, tipo: "qtd" }, { k: "oleo", nome: "Abastecimento com óleo ou graxa", peso: 0.1, tipo: "qtd" },
      { k: "teste", nome: "Testes e aprovação final pela Vale", peso: 0.1, tipo: "qtd" }] },
  { k: "eq4", aba: "EQUIP. - 4 (URs e PBs)", nome: "Equipamentos 4 (remotas e painéis)", sigla: "EQ4", grupo: "Equipamentos elétricos",
    etapas: [{ k: "mont", nome: "Montagem e instalação física", peso: 0.6, tipo: "qtd" }, { k: "lig", nome: "Ligações elétricas", peso: 0.3, tipo: "qtd" },
      { k: "compl", nome: "Completação mecânica e testes finais (com relatórios)", peso: 0.1, tipo: "qtd" }] },
  { k: "spci", aba: "EQUIP. SPCI", nome: "Equipamentos SPCI", sigla: "SPCI", grupo: "Equipamentos SPCI",
    etapas: [{ k: "mont", nome: "Montagem", peso: 0.6, tipo: "qtd" }, { k: "lig", nome: "Ligação", peso: 0.25, tipo: "qtd" }, { k: "compl", nome: "Completação", peso: 0.15, tipo: "qtd" }] },
  { k: "bot", aba: "BOTOEIRAS", nome: "Botoeiras", sigla: "BOT", grupo: "Botoeiras",
    etapas: [{ k: "mont", nome: "Montagem", peso: 0.9, tipo: "qtd" }, { k: "lig", nome: "Ligação", peso: 0.1, tipo: "qtd" }] },
  { k: "cabosforn", aba: "CABOS FORN.", nome: "Cabos (fornecimento)", sigla: "CBF", grupo: "Cabos",
    etapas: [{ k: "lanc", nome: "Lançamento", peso: 1, tipo: "qtd" }] },
  { k: "infraforn", aba: "INFRA FORN.", nome: "Infra (fornecimento)", sigla: "IFF", grupo: "Infraestrutura", regra: "pecas",
    etapas: [{ k: "mont", nome: "Montagem (em peças)", peso: 1, tipo: "qtd" }] }
];
const TO_TAC_VIGENTE = "TAC3";

/** Quantidade acumulada ponderada (QTDE ACM) de um item, pelo critério da PQ. */
function toAcm(pq, it) {
  // Regra MARLON (2026-11-22): o executado pode passar da quantidade, mas cada etapa conta no máximo o peso dela
  // (ex.: lançamento 50 m de 40 m vale 80%, não 100%). O excesso fica só como alerta.
  const e = it.e || {}, base = Number(it.base) || 0;
  const lim = (v, t) => t > 0 ? Math.min(v, t) : v;
  const q = k => Number(e[k]?.q) || 0;
  // Quantidade real = PESO TOTAL (TAKEOFF) (it.base), também nos cabos (pedido do MARLON, 20/12/2026: antes os cabos usavam QTDE TOTAL (M)).
  if (pq.regra === "cabos") {
    const L = lim(q("lanc"), it.base == null ? Number(it.qtd) || 0 : base), duas = Number(e.inter?.p1) === 1 && Number(e.inter?.p2) === 1, ok = Number(e.teste?.q) === 1;
    return L * 0.8 + (ok ? L : 0) * 0.1 + (duas ? L : 0) * 0.1;
  }
  if (pq.regra === "pecas") { const pc = Number(it.pecas) || 0; return pc ? lim(q("mont"), pc) / pc * base : 0; }
  return pq.etapas.reduce((s, et) => s + lim(q(et.k), base) * et.peso, 0);
}
/** % de cada etapa (como as colunas do critério na planilha: executado ÷ quantidade). */
function toPctEtapa(pq, it, et) {
  const e = (it.e || {})[et.k] || {};
  if (et.tipo === "pontas") return Number(e.p1) === 1 && Number(e.p2) === 1 ? 1 : Number(e.p1) === 1 ? 0.5 : 0;
  if (et.tipo === "ok") return Number(e.q) === 1 ? 1 : 0;
  const tot = pq.regra === "pecas" ? Number(it.pecas) : Number(it.base ?? it.qtd);
  return tot ? (Number(e.q) || 0) / tot : 0;
}

// ---- Leitura da planilha (XLSX da SheetJS: no navegador é o global; no Node é passado)
const toNorm = t => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
/** Nome do cabeçalho sem o número que o Excel põe para não repetir (ex.: "Qtde Executada3" → "QTDE EXECUTADA"). */
const toCab = t => toNorm(t).replace(/(\D)\d+$/, "$1").trim();

function toGrade(X, ws, maxCol = 140) {
  const ref = ws["!ref"]; if (!ref) return { get: () => null, f: () => null, nl: 0, nc: 0 };
  const r = X.utils.decode_range(ref), nl = r.e.r + 1, nc = Math.min(r.e.c + 1, maxCol);
  const cel = (l, c) => ws[X.utils.encode_cell({ r: l - 1, c: c - 1 })];
  return { nl, nc, get: (l, c) => { const x = cel(l, c); return x ? (x.v ?? null) : null; }, f: (l, c) => cel(l, c)?.f || null };
}
const toTxt = v => v == null ? "" : v instanceof Date ? toIso(v) : String(v).trim();
const toNum = v => typeof v === "number" ? v : (v == null || v === "" ? 0 : Number(String(v).replace(/\./g, "").replace(",", ".")) || 0);
function toIso(v) {
  if (v == null || v === "") return "";
  if (v instanceof Date) { if (isNaN(v)) return ""; const d = new Date(v.getTime() + 12 * 36e5); return d.getUTCFullYear() < 1901 ? "" : d.toISOString().slice(0, 10); }
  if (typeof v === "number") { if (v < 2000) return ""; const d = new Date(Date.UTC(1899, 11, 30) + v * 864e5); return d.toISOString().slice(0, 10); }
  const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return /^\d{4}-\d{2}-\d{2}/.test(String(v)) ? String(v).slice(0, 10) : "";
}

/** Colunas descritivas que entram no item (rótulo da planilha → chave curta). As outras ficam em "c" com o rótulo. */
const TO_CAMPOS = {
  "ID UNICO": "uid", "ITEM": "item", "ID": "item", "ITEM PQ (TAC1)": "pq1", "ITEM PQ (TAC3)": "pq3", "ITEM PQ (TAC2)": "pq3", "ITEM SGC": "sgc", "ITEM CONTRATO": "sgc",
  "AREA": "area", "LOCAL": "local", "SUB AREA": "local", "LOCALIZACAO": "localiz", "LISTA DE MATERIAL": "lm", "DESENHO/LM": "lm", "DESENHO": "des", "TAG": "tag",
  "DESCRICAO": "desc", "TIPO": "tipo", "TIPO I": "tipo1", "UND.": "und", "QUANT. PECAS": "qtd", "QTDE TOTAL (M)": "qtd", "QTD. PC/UNID.": "pecas",
  "PESO UNITARIO": "pu", "PESO TOTAL (TAKEOFF)": "base", "INDICE (HH/M)": "ih", "INDICE (HH/T)": "ih", "QTDE ANTERIOR": "ant", "VALOR MEDIDO": "med", "OBS": "obs",
  "ID ESCL. CABOS": "idcabo", "TIPO II": "tipo2", "TIPO III": "tipo3", "ELEVACAO": "elev", "ELEV.": "elev", "EL.": "elev"
};
/** Colunas calculadas pela planilha que não precisam ir para o sistema (o sistema recalcula). */
const TO_PULAR = new Set(["HH TOTAL", "QUANT. PECAS2", "PESO TOTAL (TAKEOFF)2", "QTDE ACM", "QTD ATUAL", "% QTD ACM", "% QTD ANTERIOR", "% QTD ATUAL", "VALOR TOTAL ITEM",
  "CONFERENCIA", "VALOR ACUMULADO (R$)", "VALOR ATUAL (R$)", "SALDO (R$)", "MEDICAO ATUAL", "DATA ULT. AVANCO", "VALOR UNITARIO (TAC1)", "VALOR UNITARIO (TAC2)", "VALOR UNITARIO (TAC3)"]);

/** Lê uma aba de PQ de medição. Devolve { itens, avisos, colunas, pesos }. */
function toLerAba(X, ws, pq) {
  const g = toGrade(X, ws), avisos = [];
  let lc = 0;
  for (let l = 1; l <= Math.min(15, g.nl) && !lc; l++) for (let c = 1; c <= g.nc; c++) if (toNorm(g.get(l, c)) === "ITEM PQ (TAC1)") { lc = l; break; }
  if (!lc) return { itens: [], avisos: [`Aba "${pq.aba}": não achei o cabeçalho (coluna "ITEM PQ (TAC1)").`], colunas: [] };
  // Região do critério: da coluna "AVANÇO FÍSICO POR CRITÉRIO" até "CONTROLE DE AVANÇO FÍSICO (RESUMO)" (linha acima do cabeçalho).
  let c0 = 0, c1 = 0;
  for (let c = 1; c <= g.nc; c++) { const t = toNorm(g.get(lc - 1, c)); if (t.startsWith("AVANCO FISICO POR CRITERIO")) c0 = c; if (t.startsWith("CONTROLE DE AVANCO FISICO")) c1 = c; }
  if (!c0 || !c1) return { itens: [], avisos: [`Aba "${pq.aba}": não achei as colunas do critério de medição.`], colunas: [] };
  // Etapas: colunas da região com peso fixo (número digitado, sem fórmula) na linha 5.
  const estagios = [];
  for (let c = c0; c < c1; c++) { const v = g.get(5, c); if (typeof v === "number" && !g.f(5, c) && v > 0 && v <= 1) estagios.push({ c, peso: v, nome: toTxt(g.get(lc, c)) }); }
  if (estagios.length !== pq.etapas.length) avisos.push(`Aba "${pq.aba}": a planilha tem ${estagios.length} etapa(s) com peso e o critério tem ${pq.etapas.length}. Conferir.`);
  estagios.forEach((s, i) => { const et = pq.etapas[i]; if (et && Math.abs(et.peso - s.peso) > 1e-9) avisos.push(`Aba "${pq.aba}": peso da etapa "${s.nome}" na planilha = ${s.peso * 100}% e no critério = ${et.peso * 100}%. O sistema mantém o critério.`); });
  // Subcolunas de cada etapa (quantidade, data, pontas, relatório).
  const sub = estagios.map((s, i) => {
    const fim = i + 1 < estagios.length ? estagios[i + 1].c : c1, m = { rel: [] };
    for (let c = s.c + 1; c < fim; c++) {
      const t = toCab(g.get(lc, c)), tn = toNorm(g.get(lc, c));
      if (tn === "INTER. 1") m.p1 = c; else if (tn === "INTER. 2") m.p2 = c;
      else if (t === "QTDE EXECUTADA" || (t === "TESTES" && m.q == null)) m.q = c;
      else if (t === "DATA EXECUCAO") m.d = c;
      else if (t) m.rel.push([toTxt(g.get(lc, c)), c]);
    }
    return m;
  });
  // Colunas descritivas (antes da região do critério) e algumas depois (valor medido, anterior, obs, ID).
  const cols = [];
  for (let c = 1; c <= g.nc; c++) {
    const rot = toTxt(g.get(lc, c)); if (!rot) continue;
    const n = toNorm(rot), nc = toCab(rot);
    if (c >= c0 && c < c1) continue;
    if (c >= c1 && !["QTDE ANTERIOR", "VALOR MEDIDO", "OBS", "ID UNICO"].includes(n)) continue;
    if (TO_PULAR.has(n) || TO_PULAR.has(nc)) continue;
    if (/^(BM|\d)/.test(n) || /^MONTAGEM\d|^LIGACAO\d|^COMPLETACAO\d|^LANCAMENTO\d|^INTERLIGACAO\d|^TESTES\d/.test(n)) continue;
    cols.push({ c, rot, k: TO_CAMPOS[n] || null });
  }
  // Colunas calculadas da planilha usadas só para conferir o sistema (QTDE ACM e VALOR TOTAL ITEM).
  let cAcm = 0, cVt = 0;
  for (let c = c1; c <= g.nc; c++) { const n = toNorm(g.get(lc, c)); if (n === "QTDE ACM" && !cAcm) cAcm = c; if (n === "VALOR TOTAL ITEM" && !cVt) cVt = c; }
  let vtPlan = 0, acmPlan = 0;
  const usados = new Set();
  const itens = [];
  for (let l = lc + 1; l <= g.nl; l++) {
    const it = { pq: pq.k, n: itens.length + 1, lin: l, c: {}, e: {} };
    for (const col of cols) {
      const v = g.get(l, col.c); if (v == null || v === "" || v === "-") continue;
      if (col.k && it[col.k] == null) it[col.k] = typeof v === "number" ? v : toTxt(v);
      else it.c[col.rot] = typeof v === "number" ? Math.round(v * 1e6) / 1e6 : toTxt(v);
    }
    const texto = [it.desc, it.tag, it.lm, it.des, it.tipo, it.tipo1].filter(Boolean).join("");
    if (!texto || toNorm(it.item) === "ITEM" || toNorm(it.qtd) === "QTDE TOTAL") continue; // linha vazia ou 2ª linha de cabeçalho
    ["qtd", "base", "pecas", "pu", "ih", "ant", "med"].forEach(k => { if (it[k] != null) it[k] = toNum(it[k]); });
    if (it.base == null) it.base = it.qtd || 0;
    // Etapas lançadas
    pq.etapas.forEach((et, i) => {
      const m = sub[i]; if (!m) return;
      const x = {};
      if (m.q) { const v = toNum(g.get(l, m.q)); if (v) x.q = v; }
      if (m.p1) { const v = toNum(g.get(l, m.p1)); if (v) x.p1 = v; }
      if (m.p2) { const v = toNum(g.get(l, m.p2)); if (v) x.p2 = v; }
      if (m.d) { const d = toIso(g.get(l, m.d)); if (d) x.d = d; }
      m.rel.forEach(([rot, c]) => { const v = toTxt(g.get(l, c)); if (v) (x.rel = x.rel || {})[rot] = v; });
      if (Object.keys(x).length) it.e[et.k] = x;
    });
    if (!Object.keys(it.c).length) delete it.c;
    // Conferência: a QTDE ACM que a planilha mostra. Se for diferente do critério, guarda (célula digitada por cima da fórmula, fórmula deslocada...).
    const xa = cAcm ? toNum(g.get(l, cAcm)) : null, xf = cAcm ? g.f(l, cAcm) : null, calc = toAcm(pq, it);
    if (cAcm) { acmPlan += xa || 0; if (Math.abs((xa || 0) - calc) > 1e-6) it.xa = { v: xa || 0, f: xf ? "=" + xf : "valor digitado" }; }
    if (cVt) vtPlan += toNum(g.get(l, cVt));
    // Identificação única: o ID ÚNICO da planilha; sem ele (ou repetido), sigla da PQ + linha da planilha.
    let id = it.uid && !usados.has(it.uid) ? it.uid : `${pq.sigla}-L${l}`;
    if (it.uid && usados.has(it.uid)) avisos.push(`Aba "${pq.aba}": ID ÚNICO ${it.uid} repetido (linha ${l}); a linha ficou como ${id}.`);
    usados.add(id); it.id = id;
    itens.push(it);
  }
  // Posição de cada coluna (antes do critério = "a", depois = "d"): o Excel exportado volta com as colunas na mesma ordem da planilha.
  return { itens, avisos, colunas: cols.map(c => c.rot), lados: cols.map(c => c.c < c0 ? "a" : "d"), pesos: estagios.map(s => s.peso), acmPlan, vtPlan };
}

/** PQ contratual (aba "PQ TAC3", ou a de um TAC novo): itens com quantidades e preços do contrato e de cada TAC.
 * Lê pelos cabeçalhos (linha com "ITEM" e "DESCRIÇÃO DAS ATIVIDADES" + a linha de baixo com QUANTIDADE / UNITÁRIO / TOTAL),
 * então uma PQ de TAC novo com mais colunas (TAC 04, TAC 05...) também entra. Campos por linha:
 *   q0/u0/t0 = contrato original; q<n>/u<n>/t<n> = TAC n; qm/tm = medido acumulado; qt/uca/usa/tt = CONTRATO + TACs (vigente). */
function toLerPQ(X, ws) {
  const g = toGrade(X, ws, 120), linhas = [];
  let lc = 0;
  for (let l = 1; l <= Math.min(30, g.nl) && !lc; l++) {
    const t = []; for (let c = 1; c <= g.nc; c++) t.push(toNorm(g.get(l, c)));
    if (t.includes("ITEM") && t.some(x => x.startsWith("DESCRICAO"))) lc = l;
  }
  if (!lc) return { linhas, cab: {}, tacs: [], aviso: "Não achei o cabeçalho da PQ (colunas ITEM e DESCRIÇÃO DAS ATIVIDADES)." };
  const col = {}, achar = (re, l = lc) => { for (let c = 1; c <= g.nc; c++) if (re.test(toNorm(g.get(l, c)))) return c; return 0; };
  col.sgc = achar(/^ITEM SGC/); col.item = achar(/^ITEM$/); col.area = achar(/^EAP/); col.ativo = achar(/ATIVO/); col.cod = achar(/^COD/);
  col.desc = achar(/^DESCRICAO/); col.und = achar(/^UNID/); col.crit = achar(/^CRITERIO/);
  col.cm = achar(/^CM$/, lc + 1); col.cl = achar(/^CLASSIFICACAO$/, lc + 1);
  // Grupos de colunas (linha do cabeçalho) e as subcolunas de cada um (linha de baixo).
  const grupos = [];
  for (let c = (col.crit || col.und || 1) + 1; c <= g.nc; c++) { const t = toNorm(g.get(lc, c)); if (t) grupos.push({ c, t }); }
  const tacs = [], campos = [];
  grupos.forEach((gr, k) => {
    const fim = k + 1 < grupos.length ? grupos[k + 1].c : g.nc + 1, sub = [];
    for (let c = gr.c; c < fim; c++) { const t = toNorm(g.get(lc + 1, c)); if (t) sub.push({ c, t }); }
    const q = sub.find(x => x.t.startsWith("QUANTIDADE"))?.c, tot = sub.find(x => x.t.startsWith("TOTAL"))?.c;
    const uSem = sub.find(x => x.t.startsWith("UNITARIO") && /SEM ADM/.test(x.t))?.c, uCom = sub.find(x => x.t.startsWith("UNITARIO") && /COM ADM/.test(x.t))?.c;
    const u = sub.find(x => x.t.startsWith("UNITARIO"))?.c;
    const tac = gr.t.match(/^TAC\s*0?(\d+)/);
    if (/^CONTRATO\s*\+/.test(gr.t)) campos.push(["qt", q], ["uca", uCom || u], ["usa", uSem || u], ["tt", tot]);
    else if (tac) { tacs.push(Number(tac[1])); campos.push(["q" + tac[1], q], ["u" + tac[1], uSem || u], ["t" + tac[1], tot]); }
    else if (/^MEDIDO/.test(gr.t)) campos.push(["qm", q], ["tm", tot]);
    else if (/^SALDO CONTRATUAL.*NOVO BDI/.test(gr.t)) campos.push(["qs", q], ["us", u], ["ts", tot]);
    else if (/^PRECO CONTRATO/.test(gr.t)) campos.push(["u0", u || gr.c], ["t0", tot || gr.c + 1]);
    else if (gr.t === "QUANTIDADE" && !campos.some(x => x[0] === "q0")) campos.push(["q0", gr.c]);
  });
  if (!campos.some(x => x[0] === "usa" && x[1])) return { linhas, cab: {}, tacs, aviso: 'Não achei o grupo "CONTRATO + TACs" (quantidade, unitário e total vigentes) na PQ.' };
  for (let l = lc + 2; l <= g.nl; l++) {
    const item = toTxt(g.get(l, col.item)); if (!item || !/^\d/.test(item)) continue;
    const n = c => { if (!c) return 0; const x = g.get(l, c); return typeof x === "number" ? Math.round(x * 1e6) / 1e6 : 0; };
    const t = c => c ? toTxt(g.get(l, c)) : "";
    const critCod = col.crit ? [t(col.crit + 1), t(col.crit + 2), t(col.crit + 3), t(col.crit + 4)].filter(Boolean).join(".") : "";
    const r = { item, sgc: t(col.sgc), desc: t(col.desc), und: t(col.und), crit: t(col.cm) || [t(col.crit), critCod].filter(Boolean).join(" "),
      ativo: t(col.ativo), area: t(col.area), sub: col.area ? t(col.area + 1) : "", cod: col.cod ? [0, 1, 2, 3, 4].map(k => t(col.cod + k)).join(".") : "",
      cl1: t(col.cl), cl2: col.cl ? t(col.cl + 1) : "" };
    campos.forEach(([k, c]) => { r[k] = n(c); });
    Object.keys(r).forEach(k => { if (r[k] === "" || r[k] === 0) delete r[k]; });
    r.item = item;
    linhas.push(r);
  }
  // Cabeçalho do documento (título, nº Vale, nº da projetista, revisão).
  const perto = (re, dl = 1) => { for (let l = 1; l < lc; l++) for (let c = 1; c <= g.nc; c++) if (re.test(toNorm(g.get(l, c)))) return toTxt(g.get(l + dl, c)); return ""; };
  const direita = re => { for (let l = 1; l < lc; l++) for (let c = 1; c <= g.nc; c++) if (re.test(toNorm(g.get(l, c)))) return toTxt(g.get(l, c + 1)); return ""; };
  let contrato = "", local = "";
  for (let l = 1; l < lc; l++) for (let c = 1; c <= 6; c++) { const t = toTxt(g.get(l, c)); if (/^PACOTE/i.test(t)) { contrato = t; local = toTxt(g.get(l - 1, c)); } }
  const cab = { titulo: direita(/^CLASSIFICACAO$/), vale: perto(/^N. VALE/), snc: perto(/^N. SNC/), rev: perto(/^REV\.?$/), contrato, local };
  return { linhas, cab, tacs: tacs.sort((a, b) => a - b) };
}

/** Aba "CONTROLE ELÉTRICO": grupo, atividade do cronograma, índice de HH e equipe de cada ID ÚNICO. */
function toLerControle(X, ws) {
  const g = toGrade(X, ws, 30), m = {};
  for (let l = 5; l <= g.nl; l++) {
    const id = toTxt(g.get(l, 1)); if (!id) continue;
    // Colunas A–M da aba (09/12/2026: ÁREA, TIPO, DE/PARA, TAG e Localização também, para o Excel exportado sair igual à planilha).
    m[id] = { grp: toTxt(g.get(l, 2)), fonte: toTxt(g.get(l, 3)), proj: toTxt(g.get(l, 4)), lm: toTxt(g.get(l, 5)), area: toTxt(g.get(l, 6)), tipo: toTxt(g.get(l, 7)),
      de: toTxt(g.get(l, 8)), para: toTxt(g.get(l, 9)), sarea: toTxt(g.get(l, 10)), atv: toTxt(g.get(l, 11)), tag: toTxt(g.get(l, 12)), loc: toTxt(g.get(l, 13)),
      ic: toNum(g.get(l, 15)), eq: toNum(g.get(l, 20)) || 1 };
  }
  return m;
}
/** Aba "ITENS FORA ESCOPO": serviços feitos fora da PQ (local, desenho, tipo, descrição, quantidade, data). */
function toLerForaEscopo(X, ws) {
  const g = toGrade(X, ws, 12), r = [];
  for (let l = 2; l <= g.nl; l++) {
    const desc = toTxt(g.get(l, 7)); if (!desc) continue;
    r.push({ id: `FE-L${l}`, local: toTxt(g.get(l, 1)), lm: toTxt(g.get(l, 2)), rev: toTxt(g.get(l, 3)), des: toTxt(g.get(l, 4)), tipo: toTxt(g.get(l, 5)), elev: toTxt(g.get(l, 6)), desc, q: toNum(g.get(l, 8)), d: toIso(g.get(l, 9)) });
  }
  return r;
}
/** Aba "HISTÓRICO AVANÇO" (planilha de controle): fotos semanais por Área > Localização > Sub-área > Atividade → det de cada semana. */
function toLerHistorico(X, ws) {
  const g = toGrade(X, ws, 12), m = new Map();
  for (let l = 2; l <= g.nl; l++) {
    const cod = toNum(g.get(l, 1)); if (!cod) continue;
    const ano = Math.floor(cod / 100), sem = cod % 100, w = m.get(cod) || { sem, ano, data: toIso(g.get(l, 3)), origem: "planilha", det: [] };
    w.det.push({ a: toTxt(g.get(l, 4)), l: toTxt(g.get(l, 5)), s: toTxt(g.get(l, 6)), t: toTxt(g.get(l, 7)), mat: toNum(g.get(l, 8)), acm: toNum(g.get(l, 9)), exe: toNum(g.get(l, 10)), hh: toNum(g.get(l, 11)) });
    m.set(cod, w);
  }
  return [...m.values()];
}
/** Aba "QUANTIDADES": comparação de duas semanas por grupo (vira o histórico semanal do painel). */
function toLerQuantidades(X, ws) {
  const g = toGrade(X, ws, 25), tit = toTxt(g.get(1, 19)), sem = Number((tit.match(/(\d+)/) || [])[1]) || 0, ant = {}, atu = {};
  for (let l = 3; l <= g.nl; l++) {
    const k = toTxt(g.get(l, 2)); if (!k || /^total/i.test(k)) continue;
    ant[k] = { tot: toNum(g.get(l, 9)), acm: toNum(g.get(l, 10)), exe: toNum(g.get(l, 11)) };
    atu[k] = { tot: toNum(g.get(l, 14)), acm: toNum(g.get(l, 15)), exe: toNum(g.get(l, 16)) };
  }
  return sem ? [{ sem: sem - 1, grupos: ant, origem: "planilha" }, { sem, grupos: atu, origem: "planilha" }] : [];
}

/** Lê a planilha inteira. Devolve { pq, itens, fora, semanas, avisos, colunas } (sem gravar nada). */
function toLerPlanilha(X, wb) {
  const achar = nome => wb.SheetNames.find(n => toNorm(n) === toNorm(nome));
  const avisos = [], itens = [], colunas = {}, lados = {}, pesos = {}, plan = {};
  const nomePQ = achar("PQ TAC3") || wb.SheetNames.find(n => /^PQ/i.test(n));
  const pq = nomePQ ? toLerPQ(X, wb.Sheets[nomePQ]) : { linhas: [], cab: {} };
  if (!nomePQ) avisos.push('Não achei a aba "PQ TAC3" (preços da PQ).');
  const nomeCtl = achar("CONTROLE ELÉTRICO"), ctl = nomeCtl ? toLerControle(X, wb.Sheets[nomeCtl]) : {};
  for (const p of TO_PQS) {
    const nome = achar(p.aba); if (!nome) { avisos.push(`Não achei a aba "${p.aba}".`); continue; }
    const r = toLerAba(X, wb.Sheets[nome], p);
    r.itens.forEach(it => { const c = ctl[it.id]; if (c) it.ctl = c; });
    itens.push(...r.itens); avisos.push(...r.avisos); colunas[p.k] = r.colunas; lados[p.k] = r.lados; pesos[p.k] = r.pesos; plan[p.k] = { acm: r.acmPlan, vt: r.vtPlan, aba: nome };
  }
  const nomeFE = achar("ITENS FORA ESCOPO"), fora = nomeFE ? toLerForaEscopo(X, wb.Sheets[nomeFE]) : [];
  const nomeQ = achar("QUANTIDADES"), semanas = nomeQ ? toLerQuantidades(X, wb.Sheets[nomeQ]) : [];
  const nomeH = achar("HISTÓRICO AVANÇO"), hist = nomeH ? toLerHistorico(X, wb.Sheets[nomeH]) : [];
  return { pq, itens, fora, semanas, hist, avisos, colunas, lados, pesos, plan };
}

if (typeof module !== "undefined") module.exports = { TO_PQS, TO_TAC_VIGENTE, TO_CAMPOS, toAcm, toPctEtapa, toLerPlanilha, toNorm };
