// ------------------------------------------------------------------ Take Off › Itens em modo planilha (pedido do MARLON, 14/12/2026)
/**
 * "Quero esse mesmo estilo de tabela no Take Off": botão Tabela | Planilha na tela Itens e avanço. No modo planilha a
 * grade genérica (nucleo/planilha-grade.js) edita direto nas células, copia e cola com o Excel, Ctrl+D, Ctrl+Z.
 *  - Etapas (quem lança avanço): quantidade executada; interligação em pontas "11" (as duas), "10" (ponta 1), "01"
 *    (ponta 2) ou ●●/●○/○●; teste "OK" ou vazio. Etapa lançada sem data ganha a data de hoje; o histórico do item
 *    registra a mudança, como na janela do item.
 *  - Data de cada etapa e "Data do avanço" (último lançamento) editáveis (pedido do MARLON, 20/12/2026).
 *  - Dados do item (só administrador): Item PQ, Área, Local, LM, Desenho, TAG, DE/PARA, Descrição, Elevação, Und,
 *    Qtd (= PESO TOTAL (TAKEOFF), a quantidade real), Peças e Índice.
 *  - Linhas em branco no fim (administrador): digitar ou colar várias linhas do Excel cria itens novos. Se o bloco colado
 *    vier com a linha de cabeçalho da planilha (ID ÚNICO, TAG, COMP. CIRC. (m)...), as colunas são casadas pelo nome.
 *  - ID (das linhas existentes), QTDE ACM, % ACM e valor são calculados (só copiam).
 * O critério de medição (pesos das etapas) não muda.
 */
const TO_PLAN_ADM = ["pq3", "area", "local", "lm", "des", "tag", "de", "para", "cb:comp", "cb:qcab", "cb:tensao", "cb:ncab", "cb:ncond", "cb:secao", "cb:isot", "cb:isokv", "desc", "elev", "und", "qtd", "pecas", "ih"];
const TO_PLAN_NOMES = { pq3: "Item PQ", area: "Área", local: "Local", lm: "LM", des: "Desenho", tag: "TAG", de: "DE", para: "PARA", desc: "Descrição", elev: "Elevação",
  und: "Und", qtd: "Qtd", pecas: "Peças", ih: "Índice", "cb:comp": "COMP. CIRC. (m)", "cb:qcab": "QTD. CABOS (m)", "cb:tensao": "TENSÃO (V)", "cb:ncab": "Nº DE CABOS", "cb:ncond": "Nº DE COND.", "cb:secao": "SEÇÃO (mm²)", "cb:isot": "ISOL. TIPO", "cb:isokv": "ISOL. kV" };
const toPlanAtivo = () => estado.aba === "toitens" && toF().pq !== "fora" && pgModo("toitens");
/** Texto do número para editar/copiar (vírgula decimal, como no Excel em português). */
const toPlanNumTxt = v => v == null || v === "" || !Number.isFinite(Number(v)) ? "" : String(Math.round(Number(v) * 1e6) / 1e6).replace(".", ",");

/**
 * Colunas da tela (Tabela e Planilha) NA ORDEM DA ABA DO EXCEL do Take Off (pedido do MARLON, 20/12/2026):
 * as colunas de cadastro seguem a lista da aba (cfg.colunas, ver toColunasPq); depois vêm as etapas do critério,
 * o controle (QTDE ACM, % ACM, valor, data do avanço) e as colunas que na planilha ficam depois do critério (OBS...).
 * Cada coluna: [chave, título, classe]. Colunas sem campo próprio do sistema usam a chave "x:<n>" (rótulo em TO_PLAN_X).
 */
const TO_PLAN_X = {};
function toPlanColCadastro(rot, usados) {
  const n = toNorm(rot), so = toSoAlnum(rot);
  if (n === "DE" || n === "PARA") return n.toLowerCase();
  const cb = TO_CABO_COLS.find(([, t]) => so.startsWith(toSoAlnum(t))); if (cb) return "cb:" + cb[0];
  const k = toChaveCol(rot), mapa = { uid: "id", pq3: "pq3", area: "area", local: "local", localiz: "local", lm: "lm", des: "des", tag: "tag", desc: "desc", und: "und", base: "qtd", pecas: "pecas", ih: "ih", elev: "elev" };
  if (k && mapa[k] && !usados.has(mapa[k])) return mapa[k];
  return null;
}
function toPlanCols(pq) {
  const cad = toColunasPq(pq, toDados().cfg), usados = new Set(), c = [], depois = [];
  const titulo = { id: [null, "mono"], pq3: [null, "mono"], lm: [null, "mono"], des: [null, "mono"], tag: [null, "mono"], de: [null, "to-ponta"], para: [null, "to-ponta"], desc: [null, "to-plan-desc"],
    qtd: ["PESO TOTAL (TAKEOFF)", "num"], pecas: [null, "num"], ih: [null, "num"] };
  cad.forEach(({ rot, lado }) => {
    let k = toPlanColCadastro(rot, usados);
    if (k && usados.has(k)) k = null;
    if (!k) { const x = Object.keys(TO_PLAN_X).find(z => TO_PLAN_X[z] === rot) || "x:" + Object.keys(TO_PLAN_X).length; TO_PLAN_X[x] = rot; k = x; }
    usados.add(k);
    const [t, cls] = titulo[k] || [null, ""], num = k.startsWith("cb:") && !/SECAO|ISOL\. TIPO/.test(toNorm(rot)) || (k.startsWith("x:") && toCampoNum(rot));
    (lado === "d" ? depois : c).push([k, esc(t || rot), cls || (num ? "num" : "")]);
  });
  // ID ÚNICO sempre a 1ª coluna (MARLON, 21/12/2026), esteja onde estiver na aba da planilha.
  [c, depois].forEach(l => { const i = l.findIndex(x => x[0] === "id"); if (i >= 0) l.splice(i, 1); });
  c.unshift(["id", "ID ÚNICO", "mono"]);
  [["tag", "TAG", "mono"], ["und", "UND.", ""], ["qtd", "PESO TOTAL (TAKEOFF)", "num"]].forEach(x => { if (!usados.has(x[0])) c.push(x); });
  if (pq.regra === "pecas" && !usados.has("pecas")) c.push(["pecas", "QTD. PC/UNID.", "num"]);
  pq.etapas.forEach(e => c.push(["e:" + e.k, `${esc(e.nome.length > 22 ? e.nome.slice(0, 20) + "…" : e.nome)}<small>${num(e.peso * 100, 0)}%</small>`, "to-et-cel"], ["d:" + e.k, `Data<small>${esc(e.nome.length > 14 ? e.nome.slice(0, 12) + "…" : e.nome)}</small>`, "to-plan-data"]));
  c.push(["acm", "QTDE ACM", "num"], ["pct", "% ACM", "num"], ["va", "Valor acum.", "num"], ["ult", "Data do avanço", "to-plan-data"]);
  return c.concat(depois);
}
/** Valor de uma coluna "x:" (coluna da planilha sem campo próprio, ou repetida). */
function toPlanXLer(it, k) { const rot = TO_PLAN_X[k], v = rot == null ? "" : toValorCol(it, rot); return v ?? ""; }
function toPlanXGravar(it, k, v) {
  const rot = TO_PLAN_X[k]; if (rot == null) return;
  const t = String(v ?? "").trim(), n = pgNum(t), val = t !== "" && Number.isFinite(n) && /^[\d.,\s-]+$/.test(t) ? n : t;
  const ch = toChaveCol(rot), proprio = ch && !(it.c && rot in it.c) && !["uid", "base", "pecas", "qtd"].includes(ch);
  if (proprio) { if (t === "") delete it[ch]; else it[ch] = val; return; }
  const c = { ...(it.c || {}) }; if (t === "") delete c[rot]; else c[rot] = val; it.c = c;
}
const TO_PLAN_CALC = new Set(["acm", "pct", "va"]);

function toPlanLer(it, k) {
  const pq = toPq(it.pq);
  if (k.startsWith("e:") || k.startsWith("d:")) {
    const e = pq.etapas.find(x => x.k === k.slice(2)), x = it.e?.[e?.k] || {}; if (!e) return "";
    if (k.startsWith("d:")) return x.d ? dataBR(x.d) : "";
    if (e.tipo === "pontas") return `${Number(x.p1) === 1 ? "1" : "0"}${Number(x.p2) === 1 ? "1" : "0"}`.replace(/^00$/, "");
    if (e.tipo === "ok") return Number(x.q) === 1 ? "OK" : "";
    return x.q ? toPlanNumTxt(x.q) : "";
  }
  const c = toCalc(it);
  switch (k) {
    case "id": return it.id; case "local": return it.local || it.localiz || ""; case "lm": return it.lm || ""; case "des": return it.des || "";
    case "desc": return it.desc || it.tipo2 || it.tipo1 || it.tipo || "";
    case "de": return toPonta(it, "de");
    case "cb:comp": case "cb:qcab": case "cb:tensao": case "cb:ncab": case "cb:ncond": case "cb:secao": case "cb:isot": case "cb:isokv": { const v = toCaboVal(it, k.slice(3)); return typeof v === "number" ? toPlanNumTxt(v) : String(v); } case "para": return toPonta(it, "para"); case "elev": return toElev(it);
    case "qtd": return toPlanNumTxt(c.base); case "pecas": return toPlanNumTxt(it.pecas); case "ih": return toPlanNumTxt(toIndice(it) || "");
    case "acm": return toPlanNumTxt(Math.round(c.acm * 100) / 100); case "pct": return toPct(c.pct);
    case "va": return c.vt ? toPlanNumTxt(Math.round(c.va * 100) / 100) : ""; case "ult": return c.ult ? dataBR(c.ult) : "";
    default: if (k.startsWith("x:")) { const v = toPlanXLer(it, k); return typeof v === "number" ? toPlanNumTxt(v) : String(v); } return String(it[k] ?? "");
  }
}
/** Células da linha no modo planilha (mesmas colunas da tabela). */
function toPlanCelulas(it, pq, lanc) {
  const c = toCalc(it), al = toAlertas(it), selS = estado.toSel || new Set(), idj = esc(it.id);
  const cel = ([k, , cls = ""]) => {
    if (k === "id") return `<td class="mono pg-calc" data-k="id">${esc(it.id)}${typeof toSeloProg === "function" ? toSeloProg(it) : ""}${al.length ? ` <span class="to-al" title="${esc(al.join("\n"))}">!</span>` : ""}</td>`;
    if (k.startsWith("e:")) {
      const e = pq.etapas.find(x => x.k === k.slice(2)), x = it.e?.[e.k] || {}, p = toPctEtapa(pq, it, e), cor = p >= 0.99995 ? "c" : p > 0 ? "a" : "n";
      const v = e.tipo === "pontas" ? `${Number(x.p1) === 1 ? "●" : "○"}${Number(x.p2) === 1 ? "●" : "○"}` : e.tipo === "ok" ? (Number(x.q) === 1 ? "OK" : "—") : (x.q ? toQ(x.q) : "—");
      return `<td class="to-et-cel ${cor}" data-k="${k}" title="${esc(e.nome)}: ${toPct(p)}${x.d ? " em " + dataBR(x.d) : ""}">${v}</td>`;
    }
    if (k === "qtd") return `<td class="num" data-k="qtd">${toQ(c.base)}</td>`;
    if (k === "pecas") return `<td class="num" data-k="pecas">${toQ(it.pecas)}</td>`;
    if (k === "ih") return `<td class="num" data-k="ih">${toIndice(it) ? toQ(toIndice(it), 3) : ""}</td>`;
    if (k === "acm") return `<td class="num pg-calc" data-k="acm"><b>${toQ(c.acm)}</b></td>`;
    if (k === "pct") return `<td class="num pg-calc" data-k="pct"><span class="to-pct ${c.sit}">${toPct(c.pct)}</span></td>`;
    if (k === "va") return `<td class="num pg-calc" data-k="va">${c.vt ? toR$(c.va) : `<span class="mudo">—</span>`}</td>`;
    if (cls === "num" && (k.startsWith("x:") || k.startsWith("cb:"))) { const v = k.startsWith("x:") ? toPlanXLer(it, k) : toCaboVal(it, k.slice(3)); return `<td class="num" data-k="${k}">${typeof v === "number" ? toQ(v) : esc(v)}</td>`; }
    return `<td class="${cls}" data-k="${k}">${esc(toPlanLer(it, k))}</td>`;
  };
  return (lanc ? `<td class="to-plan-chk"><input type="checkbox" ${selS.has(it.id) ? "checked" : ""} onchange="toMarcar('${idj}',this.checked)"></td>` : "")
    + toPlanCols(pq).map(cel).join("");
}
/** Linha em branco do fim da grade (administrador): vira item novo quando recebe TAG, descrição, desenho/LM ou quantidade. */
function toPlanCelulasNova(pq, lanc, rasc) {
  return (lanc ? `<td class="to-plan-chk"></td>` : "") + toPlanCols(pq).map(([k, , cls = ""]) =>
    `<td class="${TO_PLAN_CALC.has(k) ? "pg-calc " : ""}${cls}" data-k="${k}">${esc(rasc?.[k] || "")}</td>`).join("");
}
/** Cabeçalho do modo planilha (com data-k para a grade saber a coluna). */
function toPlanCab(pq, lanc) {
  return `<tr>${lanc ? `<th><input type="checkbox" title="Marcar os itens visíveis" onchange="toMarcarTodos(this.checked)"></th>` : ""}${toPlanCols(pq).map(([k, t]) =>
    `<th data-k="${k}"${k.startsWith("e:") ? ` class="to-et-th"` : k === "qtd" ? ` title="Quantidade real do item: PESO TOTAL (TAKEOFF)"` : ""}>${t}</th>`).join("")}</tr>`;
}
/** Linhas em branco + rodapé (só administrador cria itens). */
function toPlanNovas(pq, lanc) {
  if (!toPodeAdm()) return "";
  const n = toPlanCols(pq).length + (lanc ? 1 : 0);
  return Array.from({ length: pgQtdNovas() }, (_, i) => `<tr class="pg-novo" data-pg-novo="${i}">${toPlanCelulasNova(pq, lanc, pgRasc(i))}</tr>`).join("")
    + pgRodapeNovas(n, "Digite ou cole (Ctrl+V) várias linhas do Excel: cada linha vira um item novo. Colando junto a linha de cabeçalho da planilha (TAG, COMP. CIRC. (m)...), as colunas são casadas pelo nome.");
}

/** Converte o texto de uma etapa; devolve o objeto da etapa novo ou undefined (com o motivo em erros). */
function toPlanEtapa(e, x0, v, erros) {
  const x = { ...(x0 || {}) }, s = normItem(v).replace(/\s/g, "");
  if (e.tipo === "pontas") {
    delete x.p1; delete x.p2;
    const bolas = String(v).replace(/\s/g, "");
    let p1 = 0, p2 = 0;
    if (/^[●○]{2}$/.test(bolas)) { p1 = bolas[0] === "●" ? 1 : 0; p2 = bolas[1] === "●" ? 1 : 0; }
    else if (/^[01]{2}$/.test(s)) { p1 = +s[0]; p2 = +s[1]; }
    else if (["2", "AMBAS", "AS2", "OK", "SIM"].includes(s)) { p1 = p2 = 1; }
    else if (s === "1" || s === "P1") p1 = 1; else if (s === "P2") p2 = 1;
    else if (!["", "0", "-", "—", "NAO"].includes(s)) { erros.add(`Interligação "${v}": use 11 (as duas pontas), 10 (ponta 1), 01 (ponta 2) ou vazio`); return undefined; }
    if (p1) x.p1 = 1; if (p2) x.p2 = 1;
  } else if (e.tipo === "ok") {
    delete x.q;
    if (["OK", "1", "SIM", "X", "APROVADO"].includes(s)) x.q = 1;
    else if (!["", "0", "-", "—", "NAO"].includes(s)) { erros.add(`Teste "${v}": use OK ou deixe vazio`); return undefined; }
  } else {
    delete x.q;
    const n = ["-", "—"].includes(String(v).trim()) ? null : pgNum(v);
    if (Number.isNaN(n)) { erros.add(`"${v}" não é número`); return undefined; }
    if (n != null && n < 0) { erros.add("Quantidade negativa não vale"); return undefined; }
    if (n) x.q = n;
  }
  // Lançou sem data: vale hoje. Tirou o lançamento: a data sai junto (o número do relatório fica).
  if (x.q || x.p1 || x.p2) { if (!x.d) x.d = hoje(); } else delete x.d;
  return x;
}
/** Aplica uma célula (chave k, texto v) no item (cópia já feita); devolve false quando o valor não vale (motivo em erros). */
function toPlanAplicar(it, k, v, erros) {
  const pq = toPq(it.pq);
  if (k.startsWith("e:")) {
    const e = pq.etapas.find(x => x.k === k.slice(2)); if (!e) return false;
    const x = toPlanEtapa(e, it.e[e.k], v, erros); if (x === undefined) return false;
    if (Object.keys(x).length) it.e[e.k] = x; else delete it.e[e.k];
  } else if (k.startsWith("d:")) {
    const e = pq.etapas.find(x => x.k === k.slice(2)); if (!e) return false;
    const d = pgData(v), x = { ...(it.e[e.k] || {}) };
    if (d === null) { erros.add(`Data "${v}" não vale (use dd/mm/aaaa)`); return false; }
    if (!(Number(x.q) || Number(x.p1) || Number(x.p2))) { if (d) { erros.add(`${e.nome}: lance a quantidade antes da data`); return false; } return true; }
    if (!d) { erros.add(`${e.nome}: etapa lançada precisa de data`); return false; }
    x.d = d; it.e[e.k] = x;
  } else if (k === "ult") {
    const d = pgData(v); if (!d) { erros.add(d === null ? `Data "${v}" não vale (use dd/mm/aaaa)` : "Informe a data do avanço"); return false; }
    if (!toCalc(it).ult) { erros.add(`${it.id}: sem avanço lançado para mudar a data`); return false; }
    Object.assign(it, { e: toComDataAvanco(it, d).e });
  } else if (["qtd", "pecas", "ih"].includes(k)) {
    const n = pgNum(v); if (n == null || Number.isNaN(n) || n < 0) { if (!(k === "ih" && n == null)) { erros.add(`${TO_PLAN_NOMES[k]} "${v}" não vale`); return false; } }
    if (k === "qtd") it.base = n; else if (k === "pecas") it.pecas = n;
    else { it.ih = n || 0; if (it.ctl) it.ctl = { ...it.ctl, ic: n || 0 }; }
  } else if (k === "local") { it.local = v; if (it.localiz && !v) it.localiz = ""; }
  else if (k === "de" || k === "para") it.c = { ...(it.c || {}), [k.toUpperCase()]: v };
  else if (k.startsWith("cb:")) {
    const rot = toCaboRot(it, k.slice(3)), n = pgNum(v), c = { ...(it.c || {}) };
    if (k === "cb:qcab" && !(rot in c) && it.qtd != null) { it.qtd = Number.isFinite(n) ? n : 0; return true; } // QTDE TOTAL (M) importada mora em it.qtd
    if (String(v).trim() === "") delete c[rot]; else c[rot] = Number.isFinite(n) && /^[\d.,\s-]+$/.test(String(v).trim()) ? n : String(v).trim();
    it.c = c;
  }
  else if (k === "elev") { const kc = Object.keys(it.c || {}).find(x => /^ELEV|^EL\.?$/.test(toNorm(x))); if (kc) it.c = { ...it.c, [kc]: v }; else it.elev = v; }
  else if (k === "id") return true;
  else if (k.startsWith("x:")) toPlanXGravar(it, k, v);
  else it[k] = v;
  return true;
}
/** Linha de histórico das mudanças da planilha. */
function toPlanHist(velho, n, origem) {
  const m = [toResumoMudanca(velho, n)];
  TO_PLAN_ADM.concat(Object.keys(TO_PLAN_X)).forEach(k => { const a = toPlanLer(velho, k), b = toPlanLer(n, k); if (a !== b) m.push(`${TO_PLAN_NOMES[k] || TO_PLAN_X[k]}: ${a || "—"} → ${b || "—"}`); });
  const txt = m.filter(Boolean).join("; ");
  if (txt) n.hist = (velho.hist || []).concat([{ em: hoje(), por: toEu(), txt: txt + ` (${origem})` }]).slice(-40);
}
/** Itens novos a partir das linhas em branco (campos por chave da grade). */
function toPlanNovos(lista) {
  const pq = toPq(toF().pq), t = toDados(), erros = new Set(), res = [], novos = [], usados = new Set();
  let n = Math.max(0, ...t.itens.filter(i => i.pq === pq.k).map(i => i.n || 0));
  for (const d of lista) {
    const temDado = ["tag", "desc", "lm", "des", "qtd"].some(k => String(d[k] || "").trim());
    if (!temDado) { res.push(null); continue; }
    let id = String(d.id || "").trim();
    if (id && (t.idx.has(id) || usados.has(id))) { erros.add(`ID ${id} já existe`); res.push(null); continue; }
    if (!id) id = toProxId(pq, usados);
    usados.add(id);
    const it = { id, pq: pq.k, n: ++n, e: {}, hist: [{ em: hoje(), por: toEu(), txt: "Item criado no sistema (planilha)" }] };
    if (!d.und) it.und = toUnd(pq);
    Object.entries(d).forEach(([k, v]) => { if (k !== "id" && !TO_PLAN_CALC.has(k) && String(v).trim() !== "") toPlanAplicar(it, k, String(v).trim(), erros); });
    if (it.base == null) it.base = 0; if (it.qtd == null) it.qtd = it.base;
    novos.push(it); res.push(id);
  }
  return { novos, res, erros };
}

/** Bloco colado com a linha de cabeçalho da planilha: casa as colunas pelo nome e cria (ou atualiza) os itens. */
const TO_PLAN_APELIDOS = { "ID": "id", "ID UNICO": "id", "ITEM PQ": "pq3", "LM": "lm", "QTD": "qtd", "QTD PESO TOTAL (TAKE-OFF)": "qtd", "INDICE": "ih", "INDICE HH/UND": "ih",
  "ELEVACAO": "elev", "UND": "und", "DESCRICAO": "desc", "PECAS": "pecas", "DE": "de", "PARA": "para", "TAG": "tag", "AREA": "area", "LOCAL": "local", "DESENHO": "des" };
const TO_PLAN_IGNORAR = /^(QTDE ACM|% ACM|% QTD|VALOR|DATA DO AVANCO|DATA ULT|QTD ATUAL|SALDO|MEDICAO|HH|CONFERENCIA|ALERTAS)/;
async function toPlanColarTabela(dados) {
  const pq = toPq(toF().pq), t = toDados(); if (!pq || !toPodeAdm()) return false;
  const cols = toColunasPq(pq, t.cfg), porRot = new Map(cols.map(c => [toNorm(c.rot), c.rot]));
  const cab = dados[0].map(x => toNorm(x)), mapa = cab.map(n => !n || TO_PLAN_IGNORAR.test(n) ? null : TO_PLAN_APELIDOS[n] ? { k: TO_PLAN_APELIDOS[n] } : porRot.has(n) || toChaveCol(n) ? { rot: porRot.get(n) || n } : { rot: n, extra: true });
  const conhecidos = mapa.filter(m => m && !m.extra).length;
  if (conhecidos < 3) return false; // não é cabeçalho: colagem normal, célula a célula
  const rotulos = dados[0];
  const linhas = dados.slice(1).filter(l => l.some(v => String(v).trim()));
  if (!linhas.length) return true;
  const erros = new Set(), novos = [], mudados = [], usados = new Set();
  let n = Math.max(0, ...t.itens.filter(i => i.pq === pq.k).map(i => i.n || 0));
  for (const l of linhas) {
    const porK = {}, valores = {}, colsUsadas = [];
    mapa.forEach((m, j) => { if (!m) return; const v = String(l[j] ?? "").trim(); if (m.k) porK[m.k] = v; else { const rot = m.extra ? String(rotulos[j]).trim() : m.rot; valores[rot] = v; colsUsadas.push({ rot }); } });
    const id = porK.id, velho = id ? t.idx.get(id) : null;
    const it = velho ? { ...velho, e: { ...(velho.e || {}) }, c: { ...(velho.c || {}) } } : { id: id && !usados.has(id) ? id : toProxId(pq, usados), pq: pq.k, n: ++n, e: {}, hist: [{ em: hoje(), por: toEu(), txt: "Item criado no sistema (colado do Excel)" }] };
    usados.add(it.id);
    const base0 = it.base; toPreencherCols(it, valores, colsUsadas);
    if (velho && !Object.keys(valores).some(r => toNorm(r) === "PESO TOTAL (TAKEOFF)" && valores[r] !== "")) it.base = base0;
    Object.entries(porK).forEach(([k, v]) => { if (k !== "id" && v !== "") toPlanAplicar(it, k, v, erros); });
    if (!it.und) it.und = toUnd(pq);
    if (velho) { toPlanHist(velho, it, "colado do Excel"); mudados.push(it); } else novos.push(it);
  }
  if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
  const todos = novos.concat(mudados); if (!todos.length) return true;
  if (!(await toGravarNovos(todos))) return true;
  desenhar();
  aviso(`${novos.length} item(ns) novo(s)${mudados.length ? ` e ${mudados.length} atualizado(s) pelo ID ÚNICO` : ""} a partir do Excel (colunas casadas pelo cabeçalho).`);
  return true;
}

PG_ADAPT.toitens = {
  nome: "item",
  ativo: toPlanAtivo,
  pode: () => toPodeLancar(),
  editavel: (k, id) => {
    if (TO_PLAN_CALC.has(k)) return false;
    if (!id) return toPodeAdm();
    if (k === "id") return false;
    return k.startsWith("e:") || k.startsWith("d:") || k === "ult" ? toPodeLancar() : (TO_PLAN_ADM.includes(k) || k.startsWith("x:")) && toPodeAdm();
  },
  ler: (id, k) => { const it = toDados().idx.get(id); return it ? toPlanLer(it, k) : ""; },
  sugestoes(k) {
    if (!["pq3", "area", "local", "lm", "des", "und", "elev"].includes(k)) return [];
    const its = toDados().itens.filter(i => i.pq === toF().pq);
    return [...new Set(its.map(i => toPlanLer(i, k)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  },
  async gravar(mud) {
    const erros = new Set(), novos = new Map();
    for (const { id, k, v } of mud) {
      const it0 = toDados().idx.get(id); if (!it0) continue;
      const it = novos.get(id) || { ...it0, e: { ...(it0.e || {}) } };
      if (toPlanAplicar(it, k, v, erros)) novos.set(id, it);
    }
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    const lista = [...novos.values()]; if (!lista.length) return !erros.size;
    lista.forEach(n => toPlanHist(toDados().idx.get(n.id), n, "planilha"));
    if (!(await gravarTo(lista.map(toReg), true))) return false;
    toTrocar(lista);
    return true;
  },
  async criar(d) { const r = await this.criarVarios([d]); return r[0]; },
  /** Várias linhas em branco de uma vez (colar do Excel): grava tudo num envio só. */
  async criarVarios(lista) {
    const { novos, res, erros } = toPlanNovos(lista);
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    if (!novos.length) return res;
    if (!(await toGravarNovos(novos))) return lista.map(() => null);
    if (novos.length > 1) aviso(`${novos.length} itens novos criados.`);
    return res;
  },
  colarTabela: dados => toPlanColarTabela(dados),
  async excluir(ids) { if (!toPodeAdm()) { aviso("Só o administrador exclui itens."); return false; } return toApagarItens(ids); },
  linhaHtml: id => { const it = toDados().idx.get(id); return it ? toPlanCelulas(it, toPq(it.pq), toPodeLancar()) : null; },
  abrir: id => toEditar(id),
};
