// ------------------------------------------------------------------ VÉRTICE HH › Take Off das atividades (pedido do MARLON, 21/12/2026)
/**
 * As atividades do cronograma HH (MS Project) com o HH orçado de cada função (uma coluna por função, como os recursos
 * do Project), datas, avanço e os valores: HH total, HH ganho (orçado × avanço), HH gasto (apropriado nas equipes da
 * Programação HH ligadas à atividade), saldo, IDC e R$ (HH × valor da hora da função ou o padrão dos Parâmetros).
 * O avanço é digitado (%) ou vem de um Controle (coluna CONTROLE, e FILTRO "CAMPO=valor" para usar só parte dele,
 * ex.: PRIORIDADE=PRIORIDADE I).
 * Importação: Excel exportado do Project (ou qualquer planilha) com ATIVIDADE/NOME, EDT, INÍCIO, TÉRMINO, % e uma
 * coluna de horas por função; colunas que não são campos conhecidos e têm números viram funções.
 */
const HH_TO_BASE = [["cod", "CÓDIGO", "texto"], ["edt", "EDT", "texto"], ["nome", "ATIVIDADE", "texto"], ["local", "LOCAL", "texto"], ["grupo", "GRUPO", "texto"], ["inicio", "INÍCIO", "data"], ["fim", "TÉRMINO", "data"],
  ["qtd", "QTD", "numero"], ["und", "UND", "texto"]];
const HH_TO_FIM = [["_tot", "HH ORÇADO", "calc"], ["pct", "% AVANÇO", "numero"], ["_ganho", "HH GANHO", "calc"], ["_gasto", "HH GASTO", "calc"], ["_saldo", "SALDO HH", "calc"], ["_idc", "IDC", "calc"], ["_valor", "VALOR R$", "calc"], ["_vganho", "R$ GANHO", "calc"],
  ["ctrl", "CONTROLE", "texto"], ["filtro", "FILTRO DO CONTROLE", "texto"], ["obs", "OBSERVAÇÃO", "texto"]];
/** Funções que viram colunas: as usadas nas atividades + as escolhidas em "+ Função". */
function hhToFuncoes() {
  const C = hhCalc(), extra = (hhCfg().funcoesTO || []).map(f => hhFuncNome(f, C.mapa));
  return [...new Set([...Object.keys(C.orcF), ...extra])].sort((a, b) => (C.orcF[b] || 0) - (C.orcF[a] || 0) || a.localeCompare(b, "pt-BR"));
}
function hhToCols() { return [...HH_TO_BASE, ...hhToFuncoes().map(f => ["hh:" + f, f, "numero"]), ...HH_TO_FIM]; }
const hhToCalcK = k => k.startsWith("_");
function hhToFiltradas() {
  const f = estado.hhToF || {}, q = hhNorm(f.q || "");
  return hhDados().ativs.filter(a => { const d = a.dados;
    if (f.grupo && String(d.grupo || "") !== f.grupo) return false; if (f.local && String(d.local || "") !== f.local) return false;
    if (f.sit) { const r = hhCalc().ativ.get(a.id); if (f.sit === "andamento" && !(r.pct > 0 && r.pct < 1)) return false; if (f.sit === "nao" && r.pct > 0) return false; if (f.sit === "concl" && r.pct < 1) return false; if (f.sit === "idc" && !(r.idc != null && r.idc < 1)) return false; }
    return !q || hhNorm([d.cod, d.edt, d.nome, d.local, d.grupo, d.obs].join(" ")).includes(q); });
}
function hhToTexto(a, k) {
  if (!a) return ""; const d = a.dados, r = hhCalc().ativ.get(a.id) || {};
  if (k.startsWith("hh:")) { const f = k.slice(3), v = r.hh?.[f]; return v ? num(v) : ""; }
  if (k === "_tot") return num(r.tot); if (k === "_ganho") return num(r.ganho); if (k === "_gasto") return r.gasto ? num(r.gasto) : ""; if (k === "_saldo") return num(r.saldo);
  if (k === "_idc") return r.idc == null ? "" : num(r.idc); if (k === "_valor") return r.valor ? num(r.valor) : ""; if (k === "_vganho") return r.valorGanho ? num(r.valorGanho) : "";
  if (k === "pct") return hhPct(r.pct);
  if (k === "inicio" || k === "fim") return dataBR(d[k] || "");
  if (k === "qtd") return d.qtd === "" || d.qtd == null ? "" : num(d.qtd);
  if (k === "ctrl") return d.ctrl ? (hhCtrls().find(c => c.id === d.ctrl)?.dados.nome || "(controle excluído)") : "";
  return String(d[k] ?? "");
}
function hhToCelulas(a, rasc, cols = hhToCols()) {
  const r = a ? hhCalc().ativ.get(a.id) : null;
  return cols.map(([k, , tipo]) => { const v = a ? hhToTexto(a, k) : (rasc?.[k] || ""), calc = hhToCalcK(k) || (k === "pct" && r?.origem === "controle");
    let cls = (calc ? "pg-calc " : "") + (tipo === "numero" || tipo === "calc" ? "n" : tipo === "data" ? "c" : "") + (k.startsWith("hh:") ? " hh-fcol" : "");
    if (r && k === "_idc" && r.idc != null) cls += r.idc >= 1 ? " bom" : " ruim";
    if (k === "nome") cls += " hh-to-nome";
    return `<td class="${cls.trim()}" data-k="${esc(k)}"${k === "nome" && v ? ` title="${esc(v)}"` : ""}>${esc(v)}</td>`; }).join("");
}
function telaHhTo() {
  const t = { titulo: "Take Off", sub: "HH orçado por função de cada atividade, avanço, HH ganho × gasto e valores" };
  const b = hhAvisoBanco(); if (b && !hhDados().regs.size) return { ...t, html: b };
  const C = hhCalc(), cols = hhToCols(), l = hhToFiltradas(), pode = hhPode(), f = estado.hhToF || {}, A = hhDados().ativs;
  const uniq = k => [...new Set(A.map(a => a.dados[k]).filter(Boolean))].sort((x, y) => String(x).localeCompare(String(y), "pt-BR", { numeric: true }));
  const sel = (k, tt, ops) => `<label>${tt}<select onchange="hhToFiltro('${k}',this.value)"><option value="">Todos</option>${ops.map(o => `<option ${f[k] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
  const tot = { tot: 0, ganho: 0, gasto: 0, valor: 0, vg: 0, f: {} };
  l.forEach(a => { const r = C.ativ.get(a.id); tot.tot += r.tot; tot.ganho += r.ganho; tot.gasto += r.gasto; tot.valor += r.valor; tot.vg += r.valorGanho; Object.entries(r.hh).forEach(([fn, v]) => { tot.f[fn] = (tot.f[fn] || 0) + v; }); });
  const linhas = l.map(a => `<tr data-pg-id="${esc(a.id)}">${hhToCelulas(a, null, cols)}</tr>`).join("")
    + (pode ? Array.from({ length: pgQtdNovas() }, (_, i) => `<tr class="pg-novo" data-pg-novo="${i}">${hhToCelulas(null, pgRasc(i), cols)}</tr>`).join("") + pgRodapeNovas(cols.length, "Digite ou cole do Excel. A atividade é criada quando a coluna ATIVIDADE é preenchida.") : "");
  const pe = tot.tot ? tot.ganho / tot.tot : 0;
  const pe2 = c => { const k = c[0]; if (k === "nome") return `<td>TOTAL (${numInt(l.length)})</td>`; if (k.startsWith("hh:")) return `<td class="n">${num(tot.f[k.slice(3)] || 0)}</td>`;
    if (k === "_tot") return `<td class="n">${num(tot.tot)}</td>`; if (k === "pct") return `<td class="n">${hhPct(pe)}</td>`; if (k === "_ganho") return `<td class="n">${num(tot.ganho)}</td>`; if (k === "_gasto") return `<td class="n">${num(tot.gasto)}</td>`;
    if (k === "_saldo") return `<td class="n">${num(tot.tot - tot.ganho)}</td>`; if (k === "_idc") return `<td class="n">${tot.gasto ? num(tot.ganho / tot.gasto) : ""}</td>`; if (k === "_valor") return `<td class="n">${tot.valor ? num(tot.valor) : ""}</td>`; if (k === "_vganho") return `<td class="n">${tot.vg ? num(tot.vg) : ""}</td>`; return "<td></td>"; };
  const kpis = `<div class="kpis">${hhKpi("HH orçado", hhH(C.orc), `${numInt(A.length)} atividades`)}${hhKpi("HH ganho", hhH(C.ganho), `avanço ${hhPct(C.pct)}`, "#0C9388")}${hhKpi("HH gasto", hhH(C.gasto), "apropriado nas equipes ligadas")}
    ${hhKpi("IDC", C.idc == null ? "—" : num(C.idc), "HH ganho ÷ HH gasto", C.idc == null ? "" : C.idc >= 1 ? "#2E7D32" : "#C62828")}${C.valorOrc ? hhKpi("Valor orçado", hhR$(C.valorOrc), `ganho ${hhR$(C.valorGanho)}`) : hhKpi("Valor", "—", "informe o R$/hora nos Parâmetros")}</div>`;
  const html = b + kpis + `<div class="wla-filtros cartao">${sel("grupo", "Grupo", uniq("grupo"))}${sel("local", "Local", uniq("local"))}
      <label>Situação<select onchange="hhToFiltro('sit',this.value)">${[["", "Todas"], ["nao", "Não iniciadas"], ["andamento", "Em andamento"], ["concl", "Concluídas"], ["idc", "IDC abaixo de 1"]].map(([k, tt]) => `<option value="${k}" ${(f.sit || "") === k ? "selected" : ""}>${tt}</option>`).join("")}</select></label>
      <label class="wla-busca">Buscar<input value="${esc(f.q || "")}" onchange="hhToFiltro('q',this.value)" placeholder="Código, EDT, atividade…"></label>
      ${pode ? `<button class="bt-sec" onclick="hhToNovaFuncao()">＋ Função</button>` : ""}<span class="mudo">${numInt(l.length)} atividade(s)</span></div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab pg-grade hh-grade hh-to"><thead><tr>${cols.map(([k, tt, tipo]) => `<th data-k="${esc(k)}" class="${hhToCalcK(k) ? "pg-calc " : ""}${k.startsWith("hh:") ? "hh-fcol" : ""}">${esc(tt)}${k.startsWith("hh:") ? "<small>HH</small>" : ""}</th>`).join("")}</tr></thead>
    <tbody>${linhas || `<tr><td colspan="${cols.length}" class="mudo">Nenhuma atividade.</td></tr>`}</tbody><tfoot><tr class="hh-total">${cols.map(pe2).join("")}</tr></tfoot></table></div></div>
    <p class="mudo">Colunas das funções: horas orçadas da função na atividade. % AVANÇO cinza = vem do controle ligado (CONTROLE + FILTRO, ex.: PRIORIDADE=PRIORIDADE I). HH GASTO vem da Programação HH (equipes ligadas à atividade).</p>`;
  return { ...t, acoes: (pode ? `<button class="bt-sec" onclick="hhImportarTo()">⭱ Importar Excel</button>` : "") + `<button class="bt-sec" onclick="hhExportarTo()">⭳ Excel</button>`, html };
}
function hhToFiltro(k, v) { (estado.hhToF = estado.hhToF || {})[k] = v; desenhar(); }
function hhToNovaFuncao() {
  const ops = [...new Set(hhDados().funcoes.map(f => f.dados.nome).concat(hhDados().pessoas.map(p => hhFuncNome(p.dados.funcao))))].filter(f => !hhToFuncoes().includes(f)).sort();
  dialogo("Nova coluna de função", `<label>Função<input id="hhToFn" list="hhToFnL" placeholder="Ex.: SOLDADOR MIG"><datalist id="hhToFnL">${ops.map(o => `<option value="${esc(o)}">`).join("")}</datalist></label>`,
    [{ texto: "Cancelar" }, { texto: "Incluir", classe: "primario", acao: () => { const f = val("hhToFn").trim().toUpperCase(); if (!f) return false; const c = hhCfg(); hhGravar([{ id: "cfg", tipo: "cfg", dados: { ...c, funcoesTO: [...new Set([...(c.funcoesTO || []), f])] } }]); } }]);
}
/** Texto digitado → valor do campo da atividade. */
function hhToValor(k, v, erros) {
  v = String(v ?? "").trim();
  if (k.startsWith("hh:") || k === "qtd" || k === "pct") { if (!v) return ""; const n = pgNum(v.replace("%", "")); if (!Number.isFinite(n)) { erros.add(`"${v}" não é número`); return undefined; } return k === "pct" ? Math.max(0, Math.min(100, n)) : n; }
  if (k === "inicio" || k === "fim") { const x = pgData(v); if (x === null) { erros.add(`"${v}" não é data (dd/mm/aaaa)`); return undefined; } return x; }
  if (k === "ctrl") { if (!v) return ""; const c = hhCtrls().find(x => hhNorm(x.dados.nome) === hhNorm(v)); if (!c) { erros.add(`Controle "${v}" não existe`); return undefined; } return c.id; }
  return v;
}
function hhToAplicar(dados, k, x) { if (k.startsWith("hh:")) { const hh = { ...(dados.hh || {}) }; if (x === "" || !x) delete hh[k.slice(3)]; else hh[k.slice(3)] = x; dados.hh = hh; } else dados[k] = x; }
const hhToAdapt = {
  nome: "atividade", obrigatorio: ["nome"],
  ativo: () => estado.aba === "hhto",
  pode: () => hhPode(),
  editavel: (k, id) => !hhToCalcK(k) && !(k === "pct" && id && hhCalc().ativ.get(id)?.origem === "controle"),
  ler: (id, k) => { const a = hhReg(id); if (!a) return ""; if (k.startsWith("hh:")) { const v = a.dados.hh?.[k.slice(3)]; return v ? String(v).replace(".", ",") : ""; } if (k === "pct") return a.dados.pct ? String(a.dados.pct).replace(".", ",") : ""; if (k === "qtd") return a.dados.qtd === "" || a.dados.qtd == null ? "" : String(a.dados.qtd).replace(".", ","); return hhToTexto(a, k); },
  sugestoes: k => k === "ctrl" ? hhCtrls().map(c => c.dados.nome) : ["grupo", "local", "und"].includes(k) ? [...new Set(hhDados().ativs.map(a => a.dados[k]).filter(Boolean))].sort() : k === "filtro" ? hhCtrls().flatMap(c => (c.dados.agrupar || []).map(g => (hhCampos(c).find(x => x.k === g)?.t || g) + "=")) : [],
  async gravar(mud) {
    const erros = new Set(), por = new Map();
    mud.forEach(({ id, k, v }) => { const a = hhReg(id); if (!a) return; const x = hhToValor(k, v, erros); if (x === undefined) return; if (k === "nome" && !x) { erros.add("A ATIVIDADE não pode ficar em branco"); return; }
      const r = por.get(id) || { ...a, dados: { ...a.dados } }; hhToAplicar(r.dados, k, x); por.set(id, r); });
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    const ok = por.size ? await hhGravar([...por.values()], { redesenhar: false }) : !erros.size;
    if (ok && por.size && mud.some(m => m.k.startsWith("hh:") || ["pct", "ctrl", "filtro"].includes(m.k))) setTimeout(desenhar, 0); // totais e colunas calculadas
    return ok;
  },
  linhaHtml: id => { const a = hhReg(id); return a ? hhToCelulas(a) : null; },
  async criarVarios(lista) {
    const erros = new Set(), regs = [], ids = []; let n = Math.max(0, ...hhDados().ativs.map(a => Number(a.dados.n) || 0));
    lista.forEach(d => { if (!String(d.nome || "").trim()) { ids.push(null); return; }
      const dados = { n: ++n, hh: {}, pct: 0 }; Object.entries(d).forEach(([k, v]) => { if (hhToCalcK(k) || v === "") return; const x = hhToValor(k, v, erros); if (x !== undefined && x !== "") hhToAplicar(dados, k, x); });
      const id = "a:" + novoId(); ids.push(id); regs.push({ id, tipo: "ativ", dados }); });
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    const ok = await hhGravar(regs, { redesenhar: false }); if (ok) setTimeout(desenhar, 0);
    return ok ? ids : ids.map(() => null);
  },
  async criar(d) { const [id] = await this.criarVarios([d]); return id; },
  async excluir(ids) { return hhPode() ? await hhApagar(ids) : false; }
};
PG_ADAPT.hhto = hhToAdapt;

// ---- Importar e exportar
const HH_TO_CAB = { cod: ["codigo", "cod", "id", "item"], edt: ["edt", "eap", "wbs"], nome: ["atividade", "nome", "nome da tarefa", "descricao", "tarefa"], local: ["local", "area", "elevacao"], grupo: ["grupo", "prioridade", "fase"],
  inicio: ["inicio", "data de inicio", "start"], fim: ["termino", "fim", "data de termino", "finish"], qtd: ["qtd", "quantidade", "qtde"], und: ["und", "unidade", "un"], pct: ["% concluida", "% avanco", "%", "avanco", "% concluido", "percentual"],
  obs: ["observacao", "obs", "observacoes"], _ignorar: ["duracao", "trabalho", "hh total", "hh orcado", "total", "nivel", "nivel da estrutura de topicos", "predecessoras", "nomes dos recursos", "recursos", "custo", "hh ganho", "hh gasto", "saldo hh", "idc", "valor r$", "r$ ganho", "controle", "filtro do controle"] };
async function hhImportarTo() {
  if (!hhPode()) return; const r = await hhEscolherExcel(); if (!r) return;
  const conhecido = h => Object.values(HH_TO_CAB).some(l => l.includes(h));
  let melhor = null;
  r.wb.SheetNames.forEach(nome => { const rows = hhLinhas(r.wb.Sheets[nome]), i = hhAcharCabecalho(rows, conhecido, 2); if (i < 0) return;
    const cab = rows[i].map(x => hhNorm(x)); if (!HH_TO_CAB.nome.some(n => cab.includes(n))) return;
    const n = rows.length - i; if (!melhor || n > melhor.n) melhor = { nome, rows, i, cab, n, orig: rows[i].map(x => String(x ?? "").trim()) }; });
  if (!melhor) return aviso("Não achei a linha de títulos com a ATIVIDADE (ou NOME) na planilha.");
  const col = {}; Object.entries(HH_TO_CAB).forEach(([k, ns]) => { if (k === "_ignorar") return; const j = melhor.cab.findIndex(h => ns.includes(h)); if (j >= 0) col[k] = j; });
  const usadas = new Set(Object.values(col)), dados = melhor.rows.slice(melhor.i + 1);
  // Colunas de função: títulos que não são campos conhecidos e têm números
  const funcs = melhor.cab.map((h, j) => ({ h, j, t: melhor.orig[j] })).filter(x => x.h && !usadas.has(x.j) && !HH_TO_CAB._ignorar.includes(x.h) && dados.some(l => typeof l[x.j] === "number" || Number.isFinite(pgNum(l[x.j])) && String(l[x.j] ?? "").trim() !== ""));
  const linhas = dados.filter(l => String(l[col.nome] ?? "").trim());
  if (!linhas.length) return aviso("A planilha não tem atividades embaixo dos títulos.");
  const existentes = hhDados().ativs.length;
  dialogo("Importar take off", `<p>Aba <b>${esc(melhor.nome)}</b>: <b>${numInt(linhas.length)}</b> atividades.</p>
    <p>Colunas: ${Object.keys(col).map(k => `<b>${esc(melhor.orig[col[k]])}</b>`).join(", ")}.</p>
    <p>Funções (horas): ${funcs.length ? funcs.map(x => `<b>${esc(x.t)}</b>`).join(", ") : "nenhuma coluna de função reconhecida"}.</p>
    <p class="mudo">Atividades com o mesmo CÓDIGO (ou mesma EDT + ATIVIDADE) são atualizadas; as outras são incluídas. Linhas sem HH (resumos do Project) entram só se tiverem datas.</p>
    ${existentes ? `<label class="hh-check"><input type="checkbox" id="hhImpTrocar"> Apagar as ${numInt(existentes)} atividades atuais antes de importar</label>` : ""}`,
    [{ texto: "Cancelar" }, { texto: "Importar", classe: "primario", acao: () => { hhImportarToGravar(linhas, col, funcs, !!document.getElementById("hhImpTrocar")?.checked); } }]);
}
async function hhImportarToGravar(linhas, col, funcs, trocar) {
  if (trocar && !(await hhApagar(hhDados().ativs.map(a => a.id)))) return;
  const A = hhDados().ativs, porCod = new Map(), porNome = new Map();
  A.forEach(a => { if (a.dados.cod) porCod.set(hhNorm(a.dados.cod), a); porNome.set(hhNorm((a.dados.edt || "") + "|" + a.dados.nome), a); });
  let n = Math.max(0, ...A.map(a => Number(a.dados.n) || 0)); const regs = [];
  linhas.forEach(l => {
    const g = k => col[k] == null ? null : l[col[k]], d = { nome: String(g("nome")).trim() };
    ["cod", "edt", "local", "grupo", "und", "obs"].forEach(k => { const v = g(k); if (v != null && v !== "") d[k] = String(v).trim(); });
    ["inicio", "fim"].forEach(k => { const v = hhDataExcel(g(k)); if (v) d[k] = v; });
    if (g("qtd") != null && g("qtd") !== "") d.qtd = hhNumExcel(g("qtd"));
    if (g("pct") != null && g("pct") !== "") { let p = hhNumExcel(String(g("pct")).replace("%", "")); if (p > 0 && p <= 1 && typeof g("pct") === "number" && !/%/.test(String(g("pct")))) p = p * 100; d.pct = Math.max(0, Math.min(100, p)); }
    const hh = {}; funcs.forEach(x => { const v = hhNumExcel(l[x.j]); if (v) hh[x.t.toUpperCase()] = v; }); d.hh = hh;
    if (!Object.keys(hh).length && !d.inicio) return; // linha de resumo sem nada
    const ex = (d.cod && porCod.get(hhNorm(d.cod))) || porNome.get(hhNorm((d.edt || "") + "|" + d.nome));
    regs.push({ id: ex?.id || "a:" + novoId(), tipo: "ativ", dados: { ...(ex?.dados || { n: ++n }), ...d } });
  });
  aviso("Gravando…");
  if (await hhGravar(regs)) aviso(`${numInt(regs.length)} atividades importadas.`);
}
function hhExportarTo() {
  const cols = hhToCols(), C = hhCalc(), L = [cols.map(c => c[1])];
  hhDados().ativs.forEach(a => { const r = C.ativ.get(a.id), d = a.dados;
    L.push(cols.map(([k]) => k.startsWith("hh:") ? (r.hh[k.slice(3)] || "") : k === "_tot" ? r.tot : k === "pct" ? Math.round(r.pct * 10000) / 100 : k === "_ganho" ? Math.round(r.ganho * 100) / 100 : k === "_gasto" ? Math.round(r.gasto * 100) / 100
      : k === "_saldo" ? Math.round(r.saldo * 100) / 100 : k === "_idc" ? (r.idc == null ? "" : Math.round(r.idc * 100) / 100) : k === "_valor" ? Math.round(r.valor * 100) / 100 : k === "_vganho" ? Math.round(r.valorGanho * 100) / 100
      : k === "inicio" || k === "fim" ? (d[k] ? dataBR(d[k]) : "") : hhToTexto(a, k))); });
  hhBaixarExcel("Take Off HH.xlsx", { "Take Off": L });
}
