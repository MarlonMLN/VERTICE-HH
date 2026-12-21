// ------------------------------------------------------------------ VÉRTICE HH › Mão de obra e Histograma (pedido do MARLON, 21/12/2026)
/**
 * Mão de obra (planilha "Plano de Mobilização HH"):
 *   Pessoas             matrícula, nome, função, MOD/MOI, líder, local, turno, status e datas (grade estilo Excel);
 *   Quadro por função   previsto × real (pessoas EM CAMPO) por função, outros nomes da função (ex.: SOLDADORES no
 *                       cronograma = SOLDADOR MIG no efetivo) e valor do HH da função;
 *   Equipes por líder   o efetivo agrupado pelo líder (como a aba EFET.POR.ENCARREGADO).
 * Histograma: previsto × real por função, MOD × MOI e o histograma semanal das funções (pessoas necessárias pelo HH do
 * take off ÷ horas da semana) contra as pessoas apropriadas na Programação HH.
 */
const HH_P_COLS = [["mat", "MAT."], ["nome", "NOME"], ["funcao", "FUNÇÃO"], ["tipo", "MOD / MOI"], ["lider", "LÍDER"], ["local", "LOCAL"], ["turno", "TURNO"], ["status", "STATUS"],
  ["necessidade", "NECESSIDADE NA OBRA"], ["admissao", "ADMISSÃO"], ["aso", "LIBERAÇÃO ASO"], ["obs", "OBSERVAÇÃO"]];
const HH_P_DATAS = ["necessidade", "admissao", "aso"];
const HH_F_COLS = [["nome", "FUNÇÃO"], ["tipo", "MOD / MOI"], ["previsto", "PREVISTO"], ["_real", "REAL (EM CAMPO)"], ["_dif", "DIFERENÇA"], ["_hh", "HH ORÇADO (TAKE OFF)"], ["valor", "R$ / HORA"], ["alias", "OUTROS NOMES"], ["obs", "OBSERVAÇÕES"]];
const HH_F_CALC = ["_real", "_dif", "_hh"];

function telaHhMao() {
  const t = { titulo: "Mão de obra", sub: "Efetivo mobilizado por função, líder e status: previsto × real" };
  const b = hhAvisoBanco(); if (b && !hhDados().regs.size) return { ...t, html: b };
  const aba = estado.hhMaoAba || "pessoas", C = hhCalc();
  const abas = abasPagina([["pessoas", "Pessoas"], ["funcoes", "Quadro por função"], ["lider", "Equipes por líder"]], aba, "hhMaoTrocar");
  const kpis = `<div class="kpis">${hhKpi("Em campo", numInt(C.ef.campo), `de ${numInt(C.ef.total)} cadastradas`)}${hhKpi("MOD", numInt(C.ef.mod), "mão de obra direta em campo")}${hhKpi("MOI", numInt(C.ef.moi), "mão de obra indireta em campo")}
    ${hhKpi("Previsto", C.ef.prev ? numInt(C.ef.prev) : "—", C.ef.prev ? `aderência ${hhPct(C.ef.campo / C.ef.prev)}` : "informe no Quadro por função", C.ef.prev && C.ef.campo < C.ef.prev ? "#C62828" : "")}
    ${Object.entries(C.ef.porStatus).filter(([s]) => !hhNorm(s).startsWith("em campo")).slice(0, 3).map(([s, n]) => hhKpi(esc(s), numInt(n), "pessoas", HH_COR_STATUS[s] || "")).join("")}</div>`;
  const corpo = aba === "funcoes" ? hhMaoFuncoes() : aba === "lider" ? hhMaoLider() : hhMaoPessoas();
  return { ...t, acoes: (hhPode() ? `<button class="bt-sec" onclick="hhImportarMao()">⭱ Importar plano de mobilização</button>` : "") + `<button class="bt-sec" onclick="hhExportarMao()">⭳ Excel</button>`, html: abas + b + kpis + corpo };
}
function hhMaoTrocar(a) { estado.hhMaoAba = a; desenhar(); }

// ---- Pessoas
function hhPFiltradas() {
  const f = estado.hhPF || {}, q = hhNorm(f.q || ""), mapa = hhMapaFuncoes();
  return hhDados().pessoas.filter(p => { const d = p.dados;
    if (f.status && String(d.status || "").toUpperCase() !== f.status) return false;
    if (f.funcao && hhFuncNome(d.funcao, mapa) !== f.funcao) return false;
    if (f.lider && String(d.lider || "") !== f.lider) return false;
    if (f.tipo && d.tipo !== f.tipo) return false;
    return !q || hhNorm([d.mat, d.nome, d.funcao, d.lider, d.local, d.obs].join(" ")).includes(q); });
}
function hhPFiltro(k, v) { (estado.hhPF = estado.hhPF || {})[k] = v; desenhar(); }
function hhPTexto(p, k) { const v = p?.dados?.[k]; return HH_P_DATAS.includes(k) ? dataBR(v || "") : String(v ?? ""); }
function hhPCelulas(p, rasc) {
  return HH_P_COLS.map(([k]) => { const v = p ? hhPTexto(p, k) : (rasc?.[k] || "");
    const st = k === "status" && p ? ` style="color:${HH_COR_STATUS[String(v).toUpperCase()] || "inherit"};font-weight:600"` : "";
    return `<td class="${HH_P_DATAS.includes(k) || ["tipo", "turno", "mat"].includes(k) ? "c" : ""}" data-k="${k}"${st}>${esc(v)}</td>`; }).join("");
}
function hhMaoPessoas() {
  const l = hhPFiltradas(), P = hhDados().pessoas, f = estado.hhPF || {}, pode = hhPode(), mapa = hhMapaFuncoes();
  const uniq = fn => [...new Set(P.map(fn).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const sel = (k, t, ops) => `<label>${t}<select onchange="hhPFiltro('${k}',this.value)"><option value="">Todos</option>${ops.map(o => `<option ${f[k] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
  const linhas = l.map(p => `<tr data-pg-id="${esc(p.id)}">${hhPCelulas(p)}</tr>`).join("")
    + (pode ? Array.from({ length: pgQtdNovas() }, (_, i) => `<tr class="pg-novo" data-pg-novo="${i}">${hhPCelulas(null, pgRasc(i))}</tr>`).join("") + pgRodapeNovas(HH_P_COLS.length, "Digite ou cole do Excel. A pessoa é criada quando o NOME é preenchido.") : "");
  return `<div class="wla-filtros cartao">${sel("status", "Status", uniq(p => String(p.dados.status || "").toUpperCase()))}${sel("funcao", "Função", uniq(p => hhFuncNome(p.dados.funcao, mapa)))}${sel("lider", "Líder", uniq(p => p.dados.lider))}${sel("tipo", "MOD / MOI", ["MOD", "MOI"])}
    <label class="wla-busca">Buscar<input value="${esc(f.q || "")}" onchange="hhPFiltro('q',this.value)" placeholder="Matrícula, nome, função…"></label><span class="mudo">${numInt(l.length)} pessoa(s)</span></div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab pg-grade hh-grade"><thead><tr>${HH_P_COLS.map(([k, t]) => `<th data-k="${k}">${t}</th>`).join("")}</tr></thead>
    <tbody>${linhas || `<tr><td colspan="${HH_P_COLS.length}" class="mudo">Nenhuma pessoa. Importe o plano de mobilização ou digite aqui.</td></tr>`}</tbody></table></div></div>`;
}
function hhPValor(k, v, erros) {
  v = String(v ?? "").trim();
  if (HH_P_DATAS.includes(k)) { const x = pgData(v); if (x === null) { erros.add(`"${v}" não é data (dd/mm/aaaa)`); return undefined; } return x; }
  if (k === "tipo") { const x = v.toUpperCase(); if (x && !["MOD", "MOI"].includes(x)) { erros.add("MOD / MOI aceita só MOD ou MOI"); return undefined; } return x; }
  if (["nome", "funcao", "lider", "status", "turno", "local"].includes(k)) return v.toUpperCase();
  return v;
}
const hhPAdapt = {
  nome: "pessoa", obrigatorio: ["nome"],
  ativo: () => estado.aba === "hhmao" && (estado.hhMaoAba || "pessoas") === "pessoas",
  pode: () => hhPode(), editavel: () => true,
  ler: (id, k) => hhPTexto(hhReg(id), k),
  sugestoes: k => k === "status" ? HH_STATUS : k === "tipo" ? ["MOD", "MOI"] : k === "turno" ? ["ADM", "NOTURNO"] : ["funcao", "lider", "local"].includes(k) ? [...new Set(hhDados().pessoas.map(p => p.dados[k]).concat(k === "funcao" ? hhDados().funcoes.map(f => f.dados.nome) : []).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")) : [],
  async gravar(mud) {
    const erros = new Set(), por = new Map();
    mud.forEach(({ id, k, v }) => { const p = hhReg(id); if (!p) return; const x = hhPValor(k, v, erros); if (x === undefined) return; if (k === "nome" && !x) { erros.add("O NOME não pode ficar em branco"); return; }
      const r = por.get(id) || { ...p, dados: { ...p.dados } }; r.dados[k] = x; if (k === "funcao" && !r.dados.tipo) r.dados.tipo = hhTipoFunc(hhFuncNome(x)) || ""; por.set(id, r); });
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    return por.size ? await hhGravar([...por.values()], { redesenhar: false }) : !erros.size;
  },
  linhaHtml: id => { const p = hhReg(id); return p ? hhPCelulas(p) : null; },
  async criarVarios(lista) {
    const erros = new Set(), regs = [], ids = [];
    lista.forEach(d => { if (!String(d.nome || "").trim()) { ids.push(null); return; }
      const dados = { status: "EM CAMPO" }; Object.entries(d).forEach(([k, v]) => { if (v === "") return; const x = hhPValor(k, v, erros); if (x !== undefined && x !== "") dados[k] = x; });
      if (!dados.tipo && dados.funcao) dados.tipo = hhTipoFunc(hhFuncNome(dados.funcao)) || "MOD";
      const id = "p:" + novoId(); ids.push(id); regs.push({ id, tipo: "pessoa", dados }); });
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    return (await hhGravar(regs, { redesenhar: false })) ? ids : ids.map(() => null);
  },
  async criar(d) { const [id] = await this.criarVarios([d]); return id; },
  async excluir(ids) { return hhPode() ? await hhApagar(ids) : false; }
};

// ---- Quadro por função
function hhFLinhas() {
  const C = hhCalc(), reg = new Map(hhDados().funcoes.map(f => [f.dados.nome, f]));
  const nomes = [...new Set([...reg.keys(), ...Object.keys(C.ef.realF), ...Object.keys(C.orcF)])].filter(Boolean).sort((a, b) => a.localeCompare(b, "pt-BR"));
  return nomes.map(n => ({ nome: n, reg: reg.get(n) || null, real: C.ef.realF[n] || 0, prev: Number(reg.get(n)?.dados.previsto) || 0, hh: C.orcF[n] || 0 }));
}
function hhFTexto(l, k) {
  if (!l) return "";
  if (k === "nome") return l.nome; if (k === "_real") return numInt(l.real); if (k === "_dif") return (l.real - l.prev > 0 ? "+" : "") + numInt(l.real - l.prev); if (k === "_hh") return l.hh ? num(l.hh) : "";
  if (k === "previsto") return l.reg?.dados.previsto != null && l.reg.dados.previsto !== "" ? numInt(l.reg.dados.previsto) : "";
  if (k === "tipo") return l.reg?.dados.tipo || hhTipoFunc(l.nome);
  if (k === "valor") return l.reg?.dados.valor ? num(l.reg.dados.valor) : "";
  return String(l.reg?.dados[k] ?? "");
}
function hhFCelulas(l, rasc) {
  return HH_F_COLS.map(([k]) => { const v = l ? hhFTexto(l, k) : (rasc?.[k] || ""), calc = HH_F_CALC.includes(k);
    const cls = (calc ? "pg-calc " : "") + (["previsto", "_real", "_dif", "_hh", "valor"].includes(k) ? "n" : k === "tipo" ? "c" : "") + (k === "_dif" && l ? (l.real < l.prev ? " ruim" : l.real > l.prev ? " bom" : "") : "");
    return `<td class="${cls.trim()}" data-k="${k}">${esc(v)}</td>`; }).join("");
}
/** Id da linha do quadro: o registro da função, ou "fx:<nome>" para a função que só existe nas pessoas / no take off. */
const hhFId = l => l.reg ? l.reg.id : "fx:" + l.nome;
const hhFDoId = id => hhFLinhas().find(l => hhFId(l) === id);
function hhMaoFuncoes() {
  const L = hhFLinhas(), pode = hhPode(), tot = L.reduce((s, l) => ({ p: s.p + l.prev, r: s.r + l.real, h: s.h + l.hh }), { p: 0, r: 0, h: 0 });
  const linhas = L.map(l => `<tr data-pg-id="${esc(hhFId(l))}">${hhFCelulas(l)}</tr>`).join("")
    + (pode ? Array.from({ length: Math.min(10, pgQtdNovas()) }, (_, i) => `<tr class="pg-novo" data-pg-novo="${i}">${hhFCelulas(null, pgRasc(i))}</tr>`).join("") : "");
  return `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab pg-grade hh-grade"><thead><tr>${HH_F_COLS.map(([k, t]) => `<th data-k="${k}"${HH_F_CALC.includes(k) ? ' class="pg-calc"' : ""}>${t}</th>`).join("")}</tr></thead>
    <tbody>${linhas}</tbody><tfoot><tr class="hh-total"><td>TOTAL</td><td></td><td class="n">${numInt(tot.p)}</td><td class="n">${numInt(tot.r)}</td><td class="n">${(tot.r - tot.p > 0 ? "+" : "") + numInt(tot.r - tot.p)}</td><td class="n">${num(tot.h)}</td><td colspan="3"></td></tr></tfoot></table></div></div>
    ${hhPode() && hhSemEquivalencia().length ? `<div class="alerta info">${numInt(hhSemEquivalencia().length)} função(ões) do Take Off não existem no efetivo com o mesmo nome (ex.: ${esc(hhSemEquivalencia()[0])}). <button class="bt-txt" onclick="hhSugerirEquivalencias()">Juntar funções</button></div>` : ""}
    <p class="mudo">REAL = pessoas com status EM CAMPO. OUTROS NOMES (separe com ;): nomes da mesma função no cronograma ou em outras planilhas (ex.: SOLDADORES, SOLDADOR) para o histograma juntar tudo numa função só.</p>`;
}
function hhFValor(k, v, erros) {
  v = String(v ?? "").trim();
  if (k === "previsto" || k === "valor") { if (!v) return ""; const n = pgNum(v); if (!Number.isFinite(n)) { erros.add(`"${v}" não é número`); return undefined; } return n; }
  if (k === "tipo") { const x = v.toUpperCase(); if (x && !["MOD", "MOI"].includes(x)) { erros.add("MOD / MOI aceita só MOD ou MOI"); return undefined; } return x; }
  if (k === "nome" || k === "alias") return v.toUpperCase();
  return v;
}
const hhFAdapt = {
  nome: "função", obrigatorio: ["nome"],
  ativo: () => estado.aba === "hhmao" && estado.hhMaoAba === "funcoes",
  pode: () => hhPode(), editavel: k => !HH_F_CALC.includes(k),
  ler: (id, k) => { const l = hhFDoId(id); return l ? (k === "previsto" ? String(l.reg?.dados.previsto ?? "") : k === "valor" ? String(l.reg?.dados.valor ?? "").replace(".", ",") : hhFTexto(l, k)) : ""; },
  sugestoes: k => k === "tipo" ? ["MOD", "MOI"] : [],
  async gravar(mud) {
    const erros = new Set(), por = new Map(), renomes = [];
    mud.forEach(({ id, k, v }) => { const l = hhFDoId(id); if (!l) return; const x = hhFValor(k, v, erros); if (x === undefined) return; if (k === "nome" && !x) { erros.add("A FUNÇÃO não pode ficar em branco"); return; }
      const r = por.get(id) || (l.reg ? { ...l.reg, dados: { ...l.reg.dados } } : { id: "f:" + hhNorm(l.nome), tipo: "funcao", dados: { nome: l.nome, tipo: hhTipoFunc(l.nome) } });
      if (k === "nome" && x !== l.nome) { renomes.push([l.nome, x]); r.dados.alias = [r.dados.alias, l.nome].filter(Boolean).join("; "); }
      r.dados[k] = x; por.set(id, r); });
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    const ok = por.size ? await hhGravar([...por.values()], { redesenhar: false }) : !erros.size;
    if (ok && por.size) setTimeout(desenhar, 0); // o quadro junta as funções pelos outros nomes: redesenha tudo
    return ok;
  },
  linhaHtml: id => { const l = hhFDoId(id); return l ? hhFCelulas(l) : null; },
  async criarVarios(lista) {
    const erros = new Set(), regs = [], ids = [];
    lista.forEach(d => { const nome = hhFValor("nome", d.nome, erros); if (!nome) { ids.push(null); return; }
      const dados = { nome }; Object.entries(d).forEach(([k, v]) => { if (k === "nome" || HH_F_CALC.includes(k) || v === "") return; const x = hhFValor(k, v, erros); if (x !== undefined && x !== "") dados[k] = x; });
      const id = "f:" + hhNorm(nome); ids.push(id); regs.push({ id, tipo: "funcao", dados }); });
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    const ok = await hhGravar(regs, { redesenhar: false }); if (ok) setTimeout(desenhar, 0);
    return ok ? ids : ids.map(() => null);
  },
  async criar(d) { const [id] = await this.criarVarios([d]); return id; },
  async excluir(ids) { const reais = ids.filter(id => id.startsWith("f:")); if (reais.length < ids.length) aviso("Função que vem só das pessoas ou do take off não tem cadastro para excluir."); return reais.length && hhPode() ? await hhApagar(reais) : false; }
};
/** Uma grade por tela: Pessoas ou Quadro por função, conforme a aba aberta. */
PG_ADAPT.hhmao = new Proxy({}, { get: (_, p) => { const a = (estado.hhMaoAba || "pessoas") === "funcoes" ? hhFAdapt : (estado.hhMaoAba || "pessoas") === "pessoas" ? hhPAdapt : null;
  if (!a) return p === "ativo" ? () => false : undefined; const v = a[p]; return typeof v === "function" ? v.bind(a) : v; } });

// ---- Equipes por líder
function hhMaoLider() {
  const mapa = hhMapaFuncoes(), g = new Map();
  hhDados().pessoas.filter(hhEmCampo).forEach(p => { const l = p.dados.lider || "SEM LÍDER"; if (!g.has(l)) g.set(l, []); g.get(l).push(p); });
  const cards = [...g.entries()].sort((a, b) => b[1].length - a[1].length).map(([l, ps]) => {
    const fs = {}; ps.forEach(p => { const f = hhFuncNome(p.dados.funcao, mapa); fs[f] = (fs[f] || 0) + 1; });
    return `<div class="cartao hh-lider"><div class="hh-lider-cab"><b>${esc(l)}</b><span>${numInt(ps.length)} pessoa(s)</span></div>
      <div class="hh-lider-funcs">${Object.entries(fs).sort((a, b) => b[1] - a[1]).map(([f, n]) => `<span>${esc(f)} <b>${n}</b></span>`).join("")}</div>
      <table class="wla-tab"><thead><tr><th>MAT.</th><th>NOME</th><th>FUNÇÃO</th><th>TURNO</th></tr></thead><tbody>${ps.map(p => `<tr><td>${esc(p.dados.mat || "")}</td><td>${esc(p.dados.nome || "")}</td><td>${esc(p.dados.funcao || "")}</td><td>${esc(p.dados.turno || "")}</td></tr>`).join("")}</tbody></table></div>`; }).join("");
  return cards ? `<div class="hh-lider-grade">${cards}</div>` : vazio("Ninguém em campo", "Cadastre as pessoas com o líder e o status EM CAMPO.");
}

// ---- Importar o plano de mobilização (aba das pessoas e aba "HH - POR FUNÇÃO")
async function hhImportarMao() {
  if (!hhPode()) return; const r = await hhEscolherExcel(); if (!r) return;
  const ehP = h => /^(mat|matricula|nome|funcao|lider|mod|local|status|turno|adm \/ noturno|data de necessidade)/.test(h);
  let pes = null, fun = null;
  r.wb.SheetNames.forEach(nome => { const rows = hhLinhas(r.wb.Sheets[nome]);
    const ip = hhAcharCabecalho(rows, ehP, 3);
    if (ip >= 0) { const cab = rows[ip].map(x => hhNorm(x)); if (cab.includes("nome") && cab.some(h => h.startsWith("funcao"))) { const n = rows.slice(ip + 1).filter(l => l[cab.indexOf("nome")]).length; if (!pes || n > pes.n) pes = { nome, rows, i: ip, cab, n }; } }
    const iff = hhAcharCabecalho(rows, h => /^(funcao|previsto|real|mod \/ moi|diferenca)$/.test(h), 3);
    if (iff >= 0) { const cab = rows[iff].map(x => hhNorm(x)); if (cab.includes("previsto") && !cab.includes("nome")) fun = { nome, rows, i: iff, cab }; } });
  if (!pes && !fun) return aviso("Não achei a lista de pessoas (MAT., NOME, FUNÇÃO…) nem o quadro por função (FUNÇÃO, PREVISTO, REAL) na planilha.");
  const P = []; if (pes) {
    const j = (...ns) => pes.cab.findIndex(h => ns.some(n => h === n || h.startsWith(n)));
    const c = { mat: j("mat"), nome: j("nome"), funcao: j("funcao"), lider: j("lider"), tipo: j("mod"), local: j("local"), status: j("status"), turno: j("adm / noturno", "turno"), necessidade: j("data de necessidade"), admissao: j("admissao"), aso: j("liberacao aso"), obs: j("obs") };
    pes.rows.slice(pes.i + 1).forEach(l => { const nome = String(l[c.nome] ?? "").trim(); if (!nome || /^#|^total/i.test(nome)) return;
      const d = { nome: nome.toUpperCase() }; Object.entries(c).forEach(([k, jj]) => { if (jj < 0 || k === "nome") return; const v = l[jj]; if (v == null || v === "" || /^#N\/A/.test(String(v))) return;
        d[k] = HH_P_DATAS.includes(k) ? hhDataExcel(v) : k === "mat" ? String(v).replace(/\.0$/, "") : String(v).trim().toUpperCase(); });
      if (d.tipo && !["MOD", "MOI"].includes(d.tipo)) delete d.tipo; if (!d.status) d.status = "EM CAMPO"; P.push(d); });
  }
  const F = []; if (fun) {
    const j = n => fun.cab.indexOf(n), jf = j("funcao"), jp = j("previsto"), jt = j("mod / moi"), jo = fun.cab.findIndex(h => h.startsWith("observ"));
    fun.rows.slice(fun.i + 1).forEach(l => { const nome = String(l[jf] ?? "").trim(); if (!nome || /^total/i.test(nome)) return; F.push({ nome: nome.toUpperCase(), previsto: hhNumExcel(l[jp]), tipo: String(l[jt] ?? "").trim().toUpperCase(), obs: jo >= 0 && l[jo] != null ? String(l[jo]) : "" }); });
  }
  const atuais = hhDados().pessoas.length;
  dialogo("Importar plano de mobilização", `<p>${pes ? `Aba <b>${esc(pes.nome)}</b>: <b>${numInt(P.length)}</b> pessoas.` : "Nenhuma lista de pessoas."}<br>${fun ? `Aba <b>${esc(fun.nome)}</b>: previsto de <b>${numInt(F.length)}</b> funções.` : "Nenhum quadro por função (aba com FUNÇÃO, PREVISTO e REAL)."}</p>
    <p class="mudo">Quem já existe (mesma matrícula, ou mesmo nome sem matrícula) é atualizado; os outros são incluídos.</p>
    ${atuais && P.length ? `<label class="hh-check"><input type="checkbox" id="hhImpDesm"> Marcar como DESMOBILIZADO quem não está na planilha (${numInt(atuais)} cadastradas hoje)</label>` : ""}`,
    [{ texto: "Cancelar" }, { texto: "Importar", classe: "primario", acao: () => { hhImportarMaoGravar(P, F, !!document.getElementById("hhImpDesm")?.checked); } }]);
}
async function hhImportarMaoGravar(P, F, desmobilizar) {
  const H = hhDados(), porMat = new Map(), porNome = new Map(), vistos = new Set(), regs = [];
  H.pessoas.forEach(p => { if (p.dados.mat) porMat.set(String(p.dados.mat), p); porNome.set(hhNorm(p.dados.nome), p); });
  P.forEach(d => { const ex = (d.mat && porMat.get(String(d.mat))) || porNome.get(hhNorm(d.nome)); const id = ex?.id || "p:" + novoId(); if (vistos.has(id)) return; vistos.add(id);
    regs.push({ id, tipo: "pessoa", dados: { ...(ex?.dados || {}), ...d } }); });
  if (desmobilizar) H.pessoas.filter(p => !vistos.has(p.id) && hhEmCampo(p)).forEach(p => regs.push({ ...p, dados: { ...p.dados, status: "DESMOBILIZADO" } }));
  F.forEach(f => { const ex = hhFuncReg(f.nome); regs.push({ id: ex?.id || "f:" + hhNorm(f.nome), tipo: "funcao", dados: { ...(ex?.dados || {}), ...f, tipo: f.tipo || ex?.dados.tipo || "" } }); });
  aviso("Gravando…");
  if (await hhGravar(regs)) aviso(`Importado: ${numInt(P.length)} pessoas e ${numInt(F.length)} funções.`);
}
function hhExportarMao() {
  const P = [HH_P_COLS.map(c => c[1])]; hhDados().pessoas.forEach(p => P.push(HH_P_COLS.map(([k]) => hhPTexto(p, k))));
  const F = [["FUNÇÃO", "MOD / MOI", "PREVISTO", "REAL", "DIFERENÇA", "HH ORÇADO", "R$ / HORA", "OUTROS NOMES", "OBSERVAÇÕES"]];
  hhFLinhas().forEach(l => F.push([l.nome, hhFTexto(l, "tipo"), l.prev, l.real, l.real - l.prev, Math.round(l.hh * 100) / 100, Number(l.reg?.dados.valor) || "", l.reg?.dados.alias || "", l.reg?.dados.obs || ""]));
  hhBaixarExcel("Mao de obra HH.xlsx", { "Plano mobilização HH": P, "HH - POR FUNÇÃO": F });
}

// ---- Histograma
function telaHhHist() {
  const t = { titulo: "Histograma", sub: "Efetivo previsto × real por função e o histograma semanal das funções (take off × apropriado)" };
  const b = hhAvisoBanco(); if (b && !hhDados().regs.size) return { ...t, html: b };
  const C = hhCalc(), hs = C.horasSem, fsel = estado.hhHistF || "";
  // 1) Previsto × real por função (agora)
  const fs = [...new Set([...Object.keys(C.ef.prevF), ...Object.keys(C.ef.realF)])].map(f => ({ t: f, a: C.ef.prevF[f] || 0, b: C.ef.realF[f] || 0 })).sort((a, b) => Math.max(b.a, b.b) - Math.max(a.a, a.b));
  const falta = fs.filter(x => x.b < x.a).sort((a, b) => (a.b - a.a) - (b.b - b.a))[0];
  const g1 = cartaoGraf("Previsto × real por função", fs.length ? `Em campo <b>${numInt(C.ef.campo)}</b>${C.ef.prev ? ` de <b>${numInt(C.ef.prev)}</b> previstos` : ""}.${falta ? ` A maior falta é de <b class="gl-ruim">${esc(falta.t)}</b> (${numInt(falta.b - falta.a)}).` : ""}` : "Cadastre as pessoas e o previsto por função em Mão de obra.", hhBarrasDuplas(fs));
  // 2) MOD × MOI
  const g2 = cartaoGraf("Direto ou indireto?", C.ef.campo ? `De cada 10 pessoas em campo, <b>${num(C.ef.moi / C.ef.campo * 10, 0)}</b> são indiretas (MOI).` : "", barraPartes([{ t: "MOD (direta)", n: C.ef.mod, cor: COR_MARCA }, { t: "MOI (indireta)", n: C.ef.moi, cor: "#EF8F00" }]));
  // 3) Histograma semanal: pessoas necessárias (HH previsto ÷ horas da semana) por função × pessoas apropriadas
  const sems = [...new Set([...C.prevSem.keys(), ...C.semanas])].sort();
  const funcs = [...new Set([...sems.flatMap(s => Object.keys(C.prevSem.get(s) || {})), ...C.semanas.flatMap(s => Object.keys(C.porSemana.get(s)?.realF || {}))])]
    .sort((a, b) => sems.reduce((x, s) => x + (C.prevSem.get(s)?.[b] || 0), 0) - sems.reduce((x, s) => x + (C.prevSem.get(s)?.[a] || 0), 0));
  const fv = fsel ? [fsel] : funcs, series = fv.map((f, i) => ({ t: f, cor: HH_CORES[i % HH_CORES.length] }));
  const cols = sems.map(s => { const pv = C.prevSem.get(s) || {}, rl = C.porSemana.get(s);
    return { t: hhSemRot(s), sub: dataBR(s).slice(0, 5), v: fv.map(f => Math.round((pv[f] || 0) / hs * 10) / 10), ref: rl ? (fsel ? (rl.realF[fsel] || 0) : rl.real) / hs : 0 }; });
  const hj = segundaDe(hoje()), cAt = cols[sems.indexOf(hj)];
  const g3 = cartaoGraf("Quantas pessoas cada semana precisa?", sems.length ? (cAt ? `Na ${hhSemRot(hj)} o take off pede <b>${num(cAt.v.reduce((s, x) => s + x, 0), 1)}</b> pessoas${fsel ? ` de ${esc(fsel)}` : ""}; a apropriação mostra <b>${num(cAt.ref, 1)}</b>.` : "Semanas do take off e da programação.") : "Cadastre atividades no Take Off com início, término e HH por função.",
    `<div class="hh-hist-rol">${colunasGL(cols, series, { linha: "Apropriado (pessoas-equivalentes)" })}</div>`,
    `Pessoas = HH da semana ÷ ${num(hs)} h (jornada dos Parâmetros). Previsto: HH de cada atividade dividido igualmente nos dias de trabalho entre início e término.`);
  // 4) Tabela semana × função
  const tab = sems.length ? `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab hh-grade"><thead><tr><th>FUNÇÃO</th>${sems.map(s => `<th class="n">${hhSemRot(s)}<small>${dataBR(s).slice(0, 5)}</small></th>`).join("")}<th class="n">HH TOTAL</th></tr></thead>
    <tbody>${funcs.map(f => { const tot = sems.reduce((x, s) => x + (C.prevSem.get(s)?.[f] || 0), 0);
      return `<tr><td>${esc(f)}</td>${sems.map(s => { const p = (C.prevSem.get(s)?.[f] || 0) / hs, r = (C.porSemana.get(s)?.realF[f] || 0) / hs; return `<td class="n" title="Previsto ${num(p, 1)} · Apropriado ${num(r, 1)} pessoas">${p ? num(p, 1) : ""}${r ? `<small class="hh-real"> ${num(r, 1)}</small>` : ""}</td>`; }).join("")}<td class="n">${num(tot)}</td></tr>`; }).join("")}</tbody></table></div></div>
    <p class="mudo">Em cada semana: pessoas previstas pelo take off e, menor, as apropriadas na Programação HH.</p>` : "";
  const sel = `<div class="wla-filtros cartao"><label>Função<select onchange="estado.hhHistF=this.value;desenhar()"><option value="">Todas</option>${funcs.map(f => `<option ${fsel === f ? "selected" : ""}>${esc(f)}</option>`).join("")}</select></label><span class="mudo">Jornada da semana: ${num(hs)} h por pessoa</span></div>`;
  return { ...t, acoes: `<button class="bt-sec" onclick="hhExportarHist()">⭳ Excel</button>`, html: b + sel + `<div class="gl-grade">${g3}${g1}${g2}</div>` + tab };
}
function hhExportarHist() {
  const C = hhCalc(), hs = C.horasSem, sems = [...new Set([...C.prevSem.keys(), ...C.semanas])].sort();
  const funcs = [...new Set([...sems.flatMap(s => Object.keys(C.prevSem.get(s) || {})), ...C.semanas.flatMap(s => Object.keys(C.porSemana.get(s)?.realF || {}))])].sort();
  const cab = ["FUNÇÃO", ...sems.flatMap(s => [`${hhSemRot(s)} PREV.`, `${hhSemRot(s)} REAL`])], P = [cab], H = [["FUNÇÃO", ...sems.flatMap(s => [`${hhSemRot(s)} HH PREV.`, `${hhSemRot(s)} HH REAL`])]];
  funcs.forEach(f => { P.push([f, ...sems.flatMap(s => [Math.round((C.prevSem.get(s)?.[f] || 0) / hs * 10) / 10, Math.round((C.porSemana.get(s)?.realF[f] || 0) / hs * 10) / 10])]);
    H.push([f, ...sems.flatMap(s => [Math.round((C.prevSem.get(s)?.[f] || 0) * 100) / 100, Math.round((C.porSemana.get(s)?.realF[f] || 0) * 100) / 100])]); });
  const F = [["FUNÇÃO", "PREVISTO", "REAL", "DIFERENÇA"]]; [...new Set([...Object.keys(C.ef.prevF), ...Object.keys(C.ef.realF)])].sort().forEach(f => F.push([f, C.ef.prevF[f] || 0, C.ef.realF[f] || 0, (C.ef.realF[f] || 0) - (C.ef.prevF[f] || 0)]));
  hhBaixarExcel("Histograma HH.xlsx", { "Pessoas por semana": P, "HH por semana": H, "Previsto x real": F });
}

// ---- Juntar funções com nomes diferentes (cronograma × efetivo): SOLDADORES → SOLDADOR MIG, PINTORES → PINTOR INDUSTRIAL…
/** Funções do take off que não têm pessoas nem previsto com o mesmo nome. */
function hhSemEquivalencia() {
  const C = hhCalc(), comGente = new Set([...Object.keys(C.ef.realF), ...hhDados().funcoes.filter(f => Number(f.dados.previsto)).map(f => f.dados.nome)]);
  return Object.keys(C.orcF).filter(f => !comGente.has(f)).sort();
}
/** Palavras principais do nome (sem "de", sem plural, só o começo de cada palavra) para comparar nomes parecidos. */
const hhRaizes = n => hhNorm(n).split(/[^a-z0-9]+/).filter(w => w && !["de", "da", "do", "dos", "das", "e"].includes(w)).map(w => w.replace(/(oes|aes|es|s)$/, "").slice(0, 6));
/** Quantas letras é preciso trocar para um nome virar o outro (pega erro de digitação: CALDEREIRO × CALDEIREIRO). */
function hhDistancia(a, b) { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
function hhParecido(a, b) {
  const A = hhRaizes(a), B = hhRaizes(b); if (!A.length || !B.length) return 0;
  const igual = (x, y) => y.startsWith(x) || x.startsWith(y) || (Math.min(x.length, y.length) >= 5 && hhDistancia(x, y) <= 1);
  const n = A.filter(x => B.some(y => igual(x, y))).length;
  return n / Math.max(A.length, B.length) + (igual(A[0], B[0]) ? 0.25 : 0);
}
function hhSugerirEquivalencias() {
  const C = hhCalc(), sem = hhSemEquivalencia(), alvos = [...new Set([...Object.keys(C.ef.realF), ...hhDados().funcoes.map(f => f.dados.nome)])].filter(f => !sem.includes(f)).sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (!sem.length) return aviso("Todas as funções do Take Off já existem no efetivo.");
  const linhas = sem.map((f, i) => { const melhor = alvos.map(a => [a, hhParecido(f, a), C.ef.realF[a] || 0]).sort((x, y) => y[1] - x[1] || y[2] - x[2])[0], pre = melhor && melhor[1] >= 0.75 ? melhor[0] : "";
    return `<tr><td><b>${esc(f)}</b><small class="mudo"> · ${hhH(C.orcF[f])}</small></td><td>→</td><td><select id="hhEq${i}"><option value="">(deixar separada)</option>${alvos.map(a => `<option ${a === pre ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></td></tr>`; }).join("");
  dialogo("Juntar funções do Take Off com as do efetivo", `<p class="mudo" style="margin-top:0">O nome do Take Off vira "outro nome" da função do efetivo: o HH orçado e o histograma passam a somar na mesma função. Já deixei marcadas as parecidas; confira.</p>
    <table class="wla-tab"><thead><tr><th>Função no Take Off</th><th></th><th>É a mesma que (efetivo)</th></tr></thead><tbody>${linhas}</tbody></table>`,
    [{ texto: "Cancelar" }, { texto: "Juntar", classe: "primario", acao: () => {
      const por = new Map();
      sem.forEach((f, i) => { const alvo = val("hhEq" + i); if (!alvo) return; const ex = por.get(alvo) || hhFuncReg(alvo);
        const r = ex?.dados ? { id: ex.id, tipo: "funcao", dados: { ...ex.dados } } : { id: "f:" + hhNorm(alvo), tipo: "funcao", dados: { nome: alvo, tipo: hhTipoFunc(alvo) } };
        r.dados.alias = [...new Set(String(r.dados.alias || "").split(";").map(x => x.trim()).filter(Boolean).concat(f))].join("; "); por.set(alvo, r); });
      if (por.size) hhGravar([...por.values()]).then(ok => ok && aviso(`${por.size} função(ões) com outros nomes juntados.`));
    } }]);
  document.getElementById("dlg").classList.add("largo");
}
