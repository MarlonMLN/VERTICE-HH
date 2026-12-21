// ------------------------------------------------------------------ VÉRTICE HH › Controles genéricos (pedido do MARLON, 21/12/2026)
/**
 * "Quero montar um controle de reforços, mas esse controle não deve ficar preso só a reforços": cada controle tem os
 * campos que o usuário quiser (texto, número, data ou lista), um campo de QUANTIDADE (o que se mede), um campo de PESO
 * ou valor opcional (avanço ponderado, ex.: peso em kg) e os campos de AGRUPAMENTO (resumo do painel).
 * Modelos prontos: Reforços (o mesmo da planilha "Controle de Reforços": engenharia, tipo, OS, SO, OF, TAG, descrição,
 * quantidade, peso unitário, peso total, fila, elevação, eixo, prioridade e saldo em sistema), Atividades genéricas
 * (item, descrição, local, disciplina, quantidade, unidade) e Em branco (o usuário cria os campos ou eles vêm do Excel).
 * Cada item guarda as execuções com data (mont: [{ d, q }]): QTD MONTADA = soma, curva S semanal pelas datas.
 * Registros: "c:<id>" (tipo ctrl, a definição) e "ci:<id>" (tipo citem, { c: controle, n: ordem, v: valores, mont }).
 */
const HH_TIPOS_CAMPO = [["texto", "Texto"], ["numero", "Número"], ["data", "Data"], ["lista", "Lista"]];
/** Modelos de controle. Os "outros nomes" (alias) ajudam a reconhecer as colunas ao importar o Excel. */
function hhModeloCtrl(m) {
  const C = (k, t, tipo = "texto", alias = "") => ({ k, t, tipo, alias });
  if (m === "reforcos") return { modelo: "reforcos", qtd: "qtd", un: "un", peso: "peso", unPeso: "kg", agrupar: ["engenharia", "tipo", "prioridade", "elevacao"], campos: [
    C("engenharia", "ENGENHARIA", "lista"), C("tipo", "TIPO", "lista"), C("os", "OS"), C("so", "SO"), C("of", "OF"), C("tag", "TAG DA PEÇA", "texto", "TAG"), C("descricao", "DESCRIÇÃO", "texto", "DESCRIÇÃO LX;DESCRICAO"),
    C("qtd", "QUANTIDADE", "numero", "QTD;QTDE"), C("peso_un", "PESO UNITÁRIO", "numero", "PESO UNIT"), C("peso", "PESO TOTAL", "numero"), C("fila", "FILA"), C("elevacao", "ELEVAÇÃO"), C("eixo", "EIXO"),
    C("prioridade", "PRIORIDADE", "lista"), C("saldo", "SALDO EM SISTEMA", "numero")] };
  if (m === "generico") return { modelo: "generico", qtd: "qtd", un: "", peso: "", unPeso: "", agrupar: ["local", "disciplina"], campos: [
    C("item", "ITEM", "texto", "CÓDIGO;TAG"), C("descricao", "DESCRIÇÃO", "texto", "ATIVIDADE"), C("local", "LOCAL", "texto", "ÁREA"), C("disciplina", "DISCIPLINA", "lista"), C("qtd", "QUANTIDADE", "numero", "QTD;QTDE"), C("und", "UNIDADE", "texto", "UND;UN")] };
  return { modelo: "branco", qtd: "", un: "", peso: "", unPeso: "", agrupar: [], campos: [] };
}
const hhCtrls = () => hhDados().ctrls;
const hhCtrlItens = cid => hhDados().citens.get(cid) || [];
const hhCtrlAtual = () => { const c = hhCtrls().find(x => x.id === estado.hhCtrl); return c || null; };
const hhCampos = c => c?.dados.campos || [];
/** Quantidade prevista, executada e peso de um item. */
function hhItemNums(c, it) {
  const d = c.dados, v = it.dados.v || {}, prev = Number(v[d.qtd]) || 0;
  const exec = (it.dados.mont || []).reduce((s, m) => s + (Number(m.q) || 0), 0);
  let peso = d.peso ? Number(v[d.peso]) || 0 : 0;
  if (d.peso && !peso && v.peso_un != null) peso = (Number(v.peso_un) || 0) * prev; // peso total vazio: quantidade × peso unitário
  const pct = prev ? Math.min(1, exec / prev) : (exec ? 1 : 0);
  const ult = (it.dados.mont || []).reduce((m, x) => x.d && x.d > m ? x.d : m, "");
  return { prev, exec, pct, peso, pesoExec: peso * pct, saldo: Math.max(0, prev - exec), ult, acima: exec > prev + 1e-9 };
}
/** Resumo do controle: totais, % (pelo peso quando houver), grupos por campo de agrupamento e avanço por semana. */
function hhCtrlResumo(c) {
  const d = c.dados, itens = hhCtrlItens(c.id), temPeso = !!d.peso;
  const r = { itens: itens.length, prev: 0, exec: 0, peso: 0, pesoPrev: 0, pesoExec: 0, temPeso, un: d.un || "un", unPeso: d.unPeso || "", grupos: {}, semanas: new Map(), ult: "", semData: 0, acima: 0 };
  const ag = (d.agrupar || []).filter(k => hhCampos(c).some(x => x.k === k));
  itens.forEach(it => {
    const n = hhItemNums(c, it); r.prev += n.prev; r.exec += Math.min(n.exec, n.prev || n.exec); r.pesoPrev += n.peso; r.pesoExec += n.pesoExec; if (n.ult > r.ult) r.ult = n.ult; if (n.acima) r.acima++;
    ag.forEach(k => { const g = (r.grupos[k] = r.grupos[k] || []), val = String(it.dados.v?.[k] ?? "").trim() || "(vazio)"; let x = g.find(y => y.v === val); if (!x) g.push(x = { v: val, prev: 0, exec: 0, pesoPrev: 0, pesoExec: 0 });
      x.prev += n.prev; x.exec += Math.min(n.exec, n.prev || n.exec); x.pesoPrev += n.peso; x.pesoExec += n.pesoExec; });
    // Avanço por semana: cada execução na semana da data; peso proporcional à quantidade executada
    const pu = n.prev ? n.peso / n.prev : 0;
    (it.dados.mont || []).forEach(m => { const q = Number(m.q) || 0; if (!m.d) { r.semData += q; return; } const s = segundaDe(m.d), w = r.semanas.get(s) || { q: 0, p: 0 }; w.q += q; w.p += q * pu; r.semanas.set(s, w); });
  });
  r.pct = temPeso && r.pesoPrev ? r.pesoExec / r.pesoPrev : r.prev ? r.exec / r.prev : 0;
  Object.values(r.grupos).forEach(g => { g.forEach(x => { x.pct = temPeso && x.pesoPrev ? x.pesoExec / x.pesoPrev : x.prev ? x.exec / x.prev : 0; }); g.sort((a, b) => String(a.v).localeCompare(String(b.v), "pt-BR", { numeric: true })); });
  return r;
}
/** Avanço de um controle filtrado por "CAMPO=valor" (atividade do Take Off ligada a parte do controle). */
function hhCtrlPctFiltro(c, res, filtro) {
  const f = hhFiltroCtrl(filtro); if (!f) return res.pct;
  const campo = hhCampos(c).find(x => hhNorm(x.k) === hhNorm(f.k) || hhNorm(x.t) === hhNorm(f.k)); if (!campo) return 0;
  const g = (res.grupos[campo.k] || null)?.find(x => hhNorm(x.v) === hhNorm(f.v));
  if (g) return g.pct;
  // Campo que não é de agrupamento: calcula na hora
  let p = 0, e = 0; hhCtrlItens(c.id).filter(it => hhNorm(it.dados.v?.[campo.k]) === hhNorm(f.v)).forEach(it => { const n = hhItemNums(c, it); p += res.temPeso ? n.peso : n.prev; e += res.temPeso ? n.pesoExec : Math.min(n.exec, n.prev); });
  return p ? e / p : 0;
}

// ---- Tela: lista de controles ou o controle aberto
function telaHhCtrl() {
  const b = hhAvisoBanco(); if (b && !hhDados().regs.size) return { titulo: "Controles", html: b };
  const c = hhCtrlAtual();
  if (!c) return telaHhCtrlLista(b);
  const aba = estado.hhCtrlAba || "itens";
  const abas = abasPagina([["itens", "Itens"], ["lancar", "Lançar execução"], ["painel", "Painel"], ["campos", "Campos"]], aba, "hhCtrlTrocarAba");
  const corpo = aba === "lancar" ? hhCtrlLancar(c) : aba === "painel" ? hhCtrlPainel(c) : aba === "campos" ? hhCtrlCamposTela(c) : hhCtrlItensTela(c);
  const R = hhCtrlResumo(c);
  return { titulo: c.dados.nome || "Controle", sub: `${esc(c.dados.desc || "")}${c.dados.desc ? " · " : ""}${numInt(R.itens)} itens · ${hhPct(R.pct)} executado${R.ult ? ` · última execução ${dataBR(R.ult)}` : ""}`,
    acoes: `<button class="bt-sec" onclick="hhFecharCtrl()">‹ Controles</button>${hhPode() ? `<button class="bt-sec" onclick="hhImportarCtrl('${esc(c.id)}')">⭱ Importar Excel</button>` : ""}<button class="bt-sec" onclick="hhExportarCtrl('${esc(c.id)}')">⭳ Excel</button>`,
    html: abas + b + corpo };
}
function hhCtrlTrocarAba(a) { estado.hhCtrlAba = a; desenhar(); }
function hhFecharCtrl() { estado.hhCtrl = null; desenhar(); }
function telaHhCtrlLista(b) {
  const L = hhCtrls(), pode = hhPode();
  const cards = L.map(c => { const r = hhCtrlResumo(c);
    return `<button class="cartao hh-ctrl-card" onclick="hhAbrirCtrl('${esc(c.id)}')"><span class="hh-ctrl-mod">${esc({ reforcos: "Modelo Reforços", generico: "Atividades", branco: "Campos livres" }[c.dados.modelo] || "Controle")}</span>
      <b>${esc(c.dados.nome || "Controle")}</b>${c.dados.desc ? `<span class="mudo">${esc(c.dados.desc)}</span>` : ""}
      <span class="hh-barra"><i style="width:${Math.min(100, r.pct * 100)}%"></i></span>
      <span class="hh-ctrl-nums"><b>${hhPct(r.pct)}</b> · ${numInt(r.itens)} itens · ${num(r.exec)} de ${num(r.prev)} ${esc(r.un)}${r.temPeso ? ` · ${num(r.pesoExec)} de ${num(r.pesoPrev)} ${esc(r.unPeso)}` : ""}</span></button>`; }).join("");
  return { titulo: "Controles", sub: "Monte controles de qualquer atividade (reforços, suportes, chumbadores, pintura…): campos, quantidades, execução por data e painel",
    acoes: pode ? `<button class="primario" onclick="hhNovoCtrl()">＋ Novo controle</button>` : "",
    html: b + (cards ? `<div class="hh-ctrl-grade">${cards}</div>` : vazio("Nenhum controle ainda", pode ? "Clique em <b>＋ Novo controle</b> e escolha o modelo Reforços, Atividades ou Campos livres. Depois importe a sua planilha ou digite os itens." : "Peça a quem administra o HH para criar um controle.")) };
}
function hhNovoCtrl() {
  if (!hhPode()) return;
  dialogo("Novo controle", `<label>Nome do controle *<input id="hhcNome" placeholder="Ex.: Reforços ED-1310KN-01, Suportes de tubulação"></label>
    <label>Descrição<input id="hhcDesc" placeholder="Opcional"></label>
    <label>Modelo<select id="hhcMod"><option value="reforcos">Reforços (engenharia, TAG, quantidade, peso, fila, elevação, eixo, prioridade)</option><option value="generico">Atividades (item, descrição, local, disciplina, quantidade, unidade)</option><option value="branco">Campos livres (crio os campos ou eles vêm do Excel)</option></select></label>
    <p class="mudo">Os campos podem ser trocados depois, na aba Campos do controle.</p>`,
    [{ texto: "Cancelar" }, { texto: "Criar", classe: "primario", acao: () => {
      const nome = val("hhcNome").trim(); if (!nome) { aviso("Dê um nome ao controle."); return false; }
      const id = "c:" + novoId(); hhGravar([{ id, tipo: "ctrl", dados: { ...hhModeloCtrl(val("hhcMod")), nome, desc: val("hhcDesc").trim() } }]).then(ok => { if (ok) { estado.hhCtrl = id; estado.hhCtrlAba = "itens"; desenhar(); } });
    } }]);
}

// ---- Aba Itens: grade estilo Excel (campos do controle + QTD EXECUTADA + % + última data)
const HH_CI_CALC = ["_pct", "_ult", "_saldo"];
function hhCiCols(c) {
  return hhCampos(c).map(x => [x.k, x.t, x.tipo]).concat([["_exec", "QTD EXECUTADA", "numero"], ["_saldo", "SALDO", "numero"], ["_pct", "%", "numero"], ["_ult", "ÚLTIMA EXECUÇÃO", "data"]]);
}
function hhCiFiltrados(c) {
  const f = estado.hhCiF || {}, q = hhNorm(f.q || ""), itens = hhCtrlItens(c.id);
  return itens.filter(it => {
    const v = it.dados.v || {};
    if (f.campo && f.valor != null && f.valor !== "" && String(v[f.campo] ?? "").trim() !== f.valor) return false;
    if (f.sit) { const n = hhItemNums(c, it); if (f.sit === "pend" && n.pct >= 1) return false; if (f.sit === "ok" && n.pct < 1) return false; if (f.sit === "acima" && !n.acima) return false; }
    return !q || hhNorm(Object.values(v).join(" ")).includes(q);
  });
}
function hhCiTexto(c, it, k) {
  if (!it) return "";
  const n = hhItemNums(c, it), campo = hhCampos(c).find(x => x.k === k);
  if (k === "_exec") return n.exec ? num(n.exec) : "";
  if (k === "_saldo") return num(n.saldo);
  if (k === "_pct") return hhPct(n.pct);
  if (k === "_ult") return dataBR(n.ult);
  const v = it.dados.v?.[k];
  if (v == null || v === "") return "";
  if (campo?.tipo === "numero") return num(v, 3);
  if (campo?.tipo === "data") return dataBR(v);
  return String(v);
}
function hhCiCelulas(c, it, rasc) {
  return hhCiCols(c).map(([k, , tipo]) => {
    const v = it ? hhCiTexto(c, it, k) : (rasc?.[k] || ""), calc = HH_CI_CALC.includes(k);
    let cls = (calc ? "pg-calc " : "") + (tipo === "numero" ? "n" : tipo === "data" ? "c" : "");
    if (it && k === "_exec") { const n = hhItemNums(c, it); cls += n.acima ? " ruim" : n.pct >= 1 ? " bom" : ""; }
    return `<td class="${cls.trim()}" data-k="${esc(k)}">${esc(v)}</td>`;
  }).join("");
}
function hhCtrlItensTela(c) {
  const cols = hhCiCols(c), l = hhCiFiltrados(c), pode = hhPode(), f = estado.hhCiF || {};
  if (!hhCampos(c).length) return vazio("Este controle ainda não tem campos", pode ? `Crie os campos na aba <b>Campos</b> ou clique em <b>⭱ Importar Excel</b>: os títulos das colunas viram os campos.` : "");
  const lim = 1500, vis = l.slice(0, lim);
  const linhas = vis.map(it => `<tr data-pg-id="${esc(it.id)}">${hhCiCelulas(c, it)}</tr>`).join("")
    + (pode ? Array.from({ length: pgQtdNovas() }, (_, i) => `<tr class="pg-novo" data-pg-novo="${i}">${hhCiCelulas(c, null, pgRasc(i))}</tr>`).join("") + pgRodapeNovas(cols.length, `Digite ou cole do Excel. O item é criado quando a coluna ${esc(hhCampos(c).find(x => x.k === c.dados.qtd)?.t || hhCampos(c)[0].t)} é preenchida.`) : "");
  const tot = l.reduce((s, it) => { const n = hhItemNums(c, it); s.p += n.prev; s.e += n.exec; s.pp += n.peso; s.pe += n.pesoExec; return s; }, { p: 0, e: 0, pp: 0, pe: 0 });
  const campoOps = hhCampos(c).filter(x => x.tipo !== "numero" && x.tipo !== "data");
  const valores = f.campo ? [...new Set(hhCtrlItens(c.id).map(it => String(it.dados.v?.[f.campo] ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true })) : [];
  return `<div class="wla-filtros cartao">
      <label>Filtrar por<select onchange="hhCiFiltro('campo',this.value)"><option value="">—</option>${campoOps.map(x => `<option value="${esc(x.k)}" ${f.campo === x.k ? "selected" : ""}>${esc(x.t)}</option>`).join("")}</select></label>
      ${f.campo ? `<label>Valor<select onchange="hhCiFiltro('valor',this.value)"><option value="">Todos</option>${valores.map(v => `<option ${f.valor === v ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>` : ""}
      <label>Situação<select onchange="hhCiFiltro('sit',this.value)">${[["", "Todos"], ["pend", "Com saldo"], ["ok", "Executados"], ["acima", "Executado acima do previsto"]].map(([k, t]) => `<option value="${k}" ${(f.sit || "") === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="wla-busca">Buscar<input value="${esc(f.q || "")}" onchange="hhCiFiltro('q',this.value)" placeholder="TAG, descrição, local…"></label>
      <span class="mudo">${numInt(l.length)} item(ns) · previsto ${num(tot.p)} · executado ${num(tot.e)}${c.dados.peso ? ` · ${c.dados.unPeso || "peso"} ${num(tot.pe)} de ${num(tot.pp)}` : ""}</span></div>
    ${l.length > lim ? `<div class="alerta info">Mostrando os primeiros ${numInt(lim)} itens: use os filtros para ver os outros.</div>` : ""}
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab pg-grade hh-grade"><thead><tr>${cols.map(([k, t]) => `<th data-k="${esc(k)}"${HH_CI_CALC.includes(k) ? ' class="pg-calc"' : ""}>${esc(t)}</th>`).join("")}</tr></thead>
    <tbody>${linhas || `<tr><td colspan="${cols.length}" class="mudo">Nenhum item.</td></tr>`}</tbody></table></div></div>
    <p class="mudo">QTD EXECUTADA: digite o total executado do item (a diferença é lançada com a data de hoje) ou use a aba <b>Lançar execução</b> para lançar com outra data. Botão direito: excluir linha.</p>`;
}
function hhCiFiltro(k, v) { const f = (estado.hhCiF = estado.hhCiF || {}); f[k] = v; if (k === "campo") f.valor = ""; desenhar(); }
/** Texto digitado → valor do campo; undefined quando não vale. */
function hhCiValor(campo, v, erros) {
  if (v === "" || v == null) return "";
  if (campo?.tipo === "numero") { const n = pgNum(v); if (!Number.isFinite(n)) { erros.add(`"${v}" não é número`); return undefined; } return n; }
  if (campo?.tipo === "data") { const x = pgData(v); if (x === null) { erros.add(`"${v}" não é data (dd/mm/aaaa)`); return undefined; } return x; }
  return String(v).trim();
}
/** Nova execução para chegar ao total digitado (data de hoje); total menor que o lançado zera e lança de novo. */
function hhCiNovoExec(it, total) {
  const mont = (it.dados.mont || []).slice(), atual = mont.reduce((s, m) => s + (Number(m.q) || 0), 0), dif = total - atual;
  if (Math.abs(dif) < 1e-9) return mont;
  if (dif > 0) return mont.concat([{ d: hoje(), q: dif, por: quemSou() }]);
  // Diminuiu: tira das execuções mais novas
  let tirar = -dif; const ord = mont.map((m, i) => [m, i]).sort((a, b) => String(b[0].d || "").localeCompare(String(a[0].d || "")));
  for (const [m] of ord) { if (!tirar) break; const q = Number(m.q) || 0, t = Math.min(q, tirar); m.q = q - t; tirar -= t; }
  return mont.filter(m => (Number(m.q) || 0) > 0);
}
const hhCiAdapt = {
  nome: "item",
  ativo: () => estado.aba === "hhctrl" && !!hhCtrlAtual() && (estado.hhCtrlAba || "itens") === "itens",
  pode: () => hhPode(),
  editavel: k => !HH_CI_CALC.includes(k),
  ler: (id, k) => { const c = hhCtrlAtual(), it = hhReg(id); if (!c || !it) return ""; if (k === "_exec") { const n = hhItemNums(c, it); return n.exec ? String(n.exec).replace(".", ",") : ""; } const campo = hhCampos(c).find(x => x.k === k), v = it.dados.v?.[k]; return v == null ? "" : campo?.tipo === "numero" ? String(v).replace(".", ",") : campo?.tipo === "data" ? dataBR(v) : String(v); },
  sugestoes: k => { const c = hhCtrlAtual(), campo = hhCampos(c).find(x => x.k === k); if (!campo || campo.tipo === "numero" || campo.tipo === "data") return []; return [...new Set(hhCtrlItens(c.id).map(it => String(it.dados.v?.[k] ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")).slice(0, 300); },
  async gravar(mud) {
    const c = hhCtrlAtual(), erros = new Set(), por = new Map();
    mud.forEach(({ id, k, v }) => { const it = hhReg(id); if (!it) return; const r = por.get(id) || { ...it, dados: { ...it.dados, v: { ...(it.dados.v || {}) } } }; por.set(id, r);
      if (k === "_exec") { const n = pgNum(v); if (v !== "" && !Number.isFinite(n)) { erros.add(`"${v}" não é número`); return; } r.dados.mont = hhCiNovoExec(r, v === "" ? 0 : n); return; }
      const x = hhCiValor(hhCampos(c).find(f => f.k === k), v, erros); if (x !== undefined) r.dados.v[k] = x; });
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    return por.size ? await hhGravar([...por.values()], { redesenhar: false }) : !erros.size;
  },
  linhaHtml: id => { const c = hhCtrlAtual(), it = hhReg(id); return c && it ? hhCiCelulas(c, it) : null; },
  async criarVarios(lista) {
    const c = hhCtrlAtual(), erros = new Set(), regs = [], ids = [];
    let n = Math.max(0, ...hhCtrlItens(c.id).map(it => Number(it.dados.n) || 0));
    lista.forEach(d => {
      const v = {}; let exec = null;
      Object.entries(d).forEach(([k, x]) => { if (x === "" || HH_CI_CALC.includes(k)) return; if (k === "_exec") { const q = pgNum(x); if (Number.isFinite(q)) exec = q; return; } const y = hhCiValor(hhCampos(c).find(f => f.k === k), x, erros); if (y !== undefined && y !== "") v[k] = y; });
      if (!Object.keys(v).length) { ids.push(null); return; }
      const id = "ci:" + novoId(); ids.push(id); regs.push({ id, tipo: "citem", dados: { c: c.id, n: ++n, v, mont: exec ? [{ d: hoje(), q: exec, por: quemSou() }] : [] } });
    });
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    const ok = await hhGravar(regs, { redesenhar: false });
    return ok ? ids : ids.map(() => null);
  },
  async criar(d) { const [id] = await this.criarVarios([d]); return id; },
  async excluir(ids) { return hhPode() ? await hhApagar(ids) : false; }
};

// ---- Aba Lançar execução: data + quantidade por item (em lote)
function hhCtrlLancar(c) {
  if (!hhPode()) return vazio("Só visualização", "Sua conta não lança execução no HH.");
  const l = hhCiFiltrados(c).filter(it => hhItemNums(c, it).saldo > 0).slice(0, 600), f = estado.hhCiF || {};
  const camposVis = hhCampos(c).filter(x => x.k !== c.dados.qtd && x.tipo !== "numero").slice(0, 5);
  const campoOps = hhCampos(c).filter(x => x.tipo !== "numero" && x.tipo !== "data");
  const valores = f.campo ? [...new Set(hhCtrlItens(c.id).map(it => String(it.dados.v?.[f.campo] ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true })) : [];
  return `<div class="wla-filtros cartao">
      <label>Data da execução<input type="date" id="hhLData" value="${esc(estado.hhLData || hoje())}" onchange="estado.hhLData=this.value"></label>
      <label>Filtrar por<select onchange="hhCiFiltro('campo',this.value)"><option value="">—</option>${campoOps.map(x => `<option value="${esc(x.k)}" ${f.campo === x.k ? "selected" : ""}>${esc(x.t)}</option>`).join("")}</select></label>
      ${f.campo ? `<label>Valor<select onchange="hhCiFiltro('valor',this.value)"><option value="">Todos</option>${valores.map(v => `<option ${f.valor === v ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>` : ""}
      <label class="wla-busca">Buscar<input value="${esc(f.q || "")}" onchange="hhCiFiltro('q',this.value)" placeholder="TAG, descrição…"></label>
      <button class="bt-sec" onclick="hhLancarSaldo()" title="Preenche a quantidade de cada item com o saldo">Preencher com o saldo</button>
      <button class="primario" onclick="hhLancarSalvar()">Lançar</button></div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab hh-grade"><thead><tr>${camposVis.map(x => `<th>${esc(x.t)}</th>`).join("")}<th class="n">PREVISTO</th><th class="n">EXECUTADO</th><th class="n">SALDO</th><th class="n">EXECUTAR AGORA</th></tr></thead>
    <tbody>${l.map(it => { const n = hhItemNums(c, it); return `<tr>${camposVis.map(x => `<td>${esc(hhCiTexto(c, it, x.k))}</td>`).join("")}<td class="n">${num(n.prev)}</td><td class="n">${num(n.exec)}</td><td class="n">${num(n.saldo)}</td>
      <td class="n"><input class="hh-lq" data-id="${esc(it.id)}" data-saldo="${n.saldo}" inputmode="decimal" placeholder="0"></td></tr>`; }).join("") || `<tr><td colspan="${camposVis.length + 4}" class="mudo">Nenhum item com saldo nesse filtro.</td></tr>`}</tbody></table></div></div>`;
}
function hhLancarSaldo() { document.querySelectorAll(".hh-lq").forEach(i => { i.value = String(i.dataset.saldo).replace(".", ","); }); }
async function hhLancarSalvar() {
  const data = val("hhLData") || hoje(), regs = [];
  document.querySelectorAll(".hh-lq").forEach(i => { const q = pgNum(i.value); if (!Number.isFinite(q) || q <= 0) return; const it = hhReg(i.dataset.id); if (!it) return;
    regs.push({ ...it, dados: { ...it.dados, mont: (it.dados.mont || []).concat([{ d: data, q, por: quemSou() }]) } }); });
  if (!regs.length) return aviso("Digite a quantidade executada em algum item.");
  if (await hhGravar(regs)) aviso(`${regs.length} execução(ões) lançada(s) em ${dataBR(data)}.`);
}

// ---- Aba Painel: indicadores, curva S semanal e resumo por agrupamento
function hhCtrlPainel(c) {
  const R = hhCtrlResumo(c), d = c.dados;
  const kpis = `<div class="kpis">${hhKpi("Previsto", `${num(R.prev)} ${esc(R.un)}`, `${numInt(R.itens)} itens`)}${hhKpi("Executado", `${num(R.exec)} ${esc(R.un)}`, R.prev ? hhPct(R.exec / R.prev) + " da quantidade" : "", "#0C9388")}
    ${hhKpi("Saldo a executar", `${num(R.prev - R.exec)} ${esc(R.un)}`, R.ult ? `última execução ${dataBR(R.ult)}` : "nenhuma execução lançada")}
    ${R.temPeso ? hhKpi(`Executado em ${esc(R.unPeso || "peso")}`, num(R.pesoExec), `de ${num(R.pesoPrev)} · ${hhPct(R.pesoPrev ? R.pesoExec / R.pesoPrev : 0)}`, "#0C9388") : ""}
    ${R.acima ? hhKpi("Executado acima do previsto", numInt(R.acima), "itens para conferir", "#C62828") : ""}</div>`;
  // Curva S semanal
  const sems = [...R.semanas.keys()].sort(), hjSeg = segundaDe(hoje());
  if (sems.length) { for (let s = sems[0]; s < hjSeg; s = addDias(s, 7)) if (!R.semanas.has(s)) sems.push(s); sems.sort(); }
  const base = R.temPeso ? R.pesoPrev : R.prev; let ac = 0;
  const linhasS = [...new Set(sems)].map(s => { const w = R.semanas.get(s) || { q: 0, p: 0 }; ac += R.temPeso ? w.p : w.q; return { s, w, ac, pct: base ? ac / base : 0 }; });
  const curva = cartaoGraf("Como a execução está avançando semana a semana?", linhasS.length ? `Acumulado: <b>${hhPct(linhasS[linhasS.length - 1].pct)}</b>${R.temPeso ? " do peso previsto" : " da quantidade prevista"}.` : "Nenhuma execução lançada com data.",
    hhCurva(linhasS.map(x => hhSemRot(x.s)), [{ t: "% acumulado", cor: COR_MARCA, v: linhasS.map(x => x.pct) }], { pct: true }) +
    `<div class="wla-rolagem hh-tab-curta"><table class="wla-tab"><thead><tr><th>Semana</th><th>Início</th><th class="n">Qtd na semana</th>${R.temPeso ? `<th class="n">${esc(R.unPeso || "Peso")} na semana</th>` : ""}<th class="n">% acumulado</th></tr></thead>
    <tbody>${linhasS.map(x => `<tr><td>${hhSemRot(x.s)}</td><td>${dataBR(x.s)}</td><td class="n">${num(x.w.q)}</td>${R.temPeso ? `<td class="n">${num(x.w.p)}</td>` : ""}<td class="n">${hhPct(x.pct)}</td></tr>`).join("")}</tbody></table></div>`,
    R.semData ? `${num(R.semData)} ${esc(R.un)} executados sem data (importados) não entram na curva.` : "");
  // Resumo por agrupamento
  const grupos = (d.agrupar || []).map(k => { const campo = hhCampos(c).find(x => x.k === k), g = R.grupos[k] || []; if (!campo) return "";
    return cartaoGraf(`Por ${esc(campo.t)}`, "", `<div class="wla-rolagem hh-tab-curta"><table class="wla-tab"><thead><tr><th>${esc(campo.t)}</th><th class="n">Previsto</th><th class="n">Executado</th><th class="n">Saldo</th>${R.temPeso ? `<th class="n">${esc(R.unPeso || "Peso")} prev.</th><th class="n">${esc(R.unPeso || "Peso")} exec.</th>` : ""}<th>%</th></tr></thead>
      <tbody>${g.map(x => `<tr><td>${esc(x.v)}</td><td class="n">${num(x.prev)}</td><td class="n">${num(x.exec)}</td><td class="n">${num(x.prev - x.exec)}</td>${R.temPeso ? `<td class="n">${num(x.pesoPrev)}</td><td class="n">${num(x.pesoExec)}</td>` : ""}<td><span class="hh-barra pequena"><i style="width:${Math.min(100, x.pct * 100)}%"></i></span> ${hhPct(x.pct)}</td></tr>`).join("")}</tbody></table></div>`); }).join("");
  return kpis + `<div class="gl-grade">${curva}${grupos || cartaoGraf("Resumo por grupo", "Escolha os campos de agrupamento na aba Campos (ex.: ENGENHARIA, TIPO, PRIORIDADE).", "")}</div>`;
}

// ---- Aba Campos: editar a definição do controle
function hhCtrlCamposTela(c) {
  const d = c.dados, pode = hhPode(), dis = pode ? "" : "disabled";
  const ops = (sel, filtro = () => true, vazioT = "—") => `<option value="">${vazioT}</option>` + hhCampos(c).filter(filtro).map(x => `<option value="${esc(x.k)}" ${sel === x.k ? "selected" : ""}>${esc(x.t)}</option>`).join("");
  return `<div class="cartao hh-campos">
    <div class="hh-campos-topo">
      <label>Nome<input id="hhcfNome" value="${esc(d.nome || "")}" ${dis}></label>
      <label>Descrição<input id="hhcfDesc" value="${esc(d.desc || "")}" ${dis}></label>
      <label>Campo de QUANTIDADE<select id="hhcfQtd" ${dis}>${ops(d.qtd, x => x.tipo === "numero")}</select></label>
      <label>Unidade da quantidade<input id="hhcfUn" value="${esc(d.un || "")}" placeholder="un, m, t…" ${dis}></label>
      <label>Campo de PESO / valor (opcional)<select id="hhcfPeso" ${dis}>${ops(d.peso, x => x.tipo === "numero", "Sem peso")}</select></label>
      <label>Unidade do peso<input id="hhcfUnP" value="${esc(d.unPeso || "")}" placeholder="kg, t, R$…" ${dis}></label>
    </div>
    <p class="mudo">Com peso, o % do controle é ponderado pelo peso (como o "% montado — peso" da planilha de reforços); sem peso, pela quantidade.</p>
    <table class="wla-tab hh-campos-tab"><thead><tr><th>Título (como na planilha)</th><th>Tipo</th><th>Outros nomes (para importar)</th><th>Agrupar no painel</th><th></th></tr></thead>
    <tbody>${hhCampos(c).map((x, i) => `<tr><td><input data-i="${i}" data-f="t" value="${esc(x.t)}" ${dis}></td>
      <td><select data-i="${i}" data-f="tipo" ${dis}>${HH_TIPOS_CAMPO.map(([k, t]) => `<option value="${k}" ${x.tipo === k ? "selected" : ""}>${t}</option>`).join("")}</select></td>
      <td><input data-i="${i}" data-f="alias" value="${esc(x.alias || "")}" placeholder="separe com ;" ${dis}></td>
      <td class="c"><input type="checkbox" data-i="${i}" data-f="agrupar" ${(d.agrupar || []).includes(x.k) ? "checked" : ""} ${dis}></td>
      <td>${pode ? `<button class="bt-txt" onclick="hhCampoMover(${i},-1)" title="Subir">↑</button><button class="bt-txt" onclick="hhCampoMover(${i},1)" title="Descer">↓</button><button class="bt-txt" onclick="hhCampoTirar(${i})" title="Tirar o campo">✕</button>` : ""}</td></tr>`).join("")}</tbody></table>
    ${pode ? `<div class="hh-campos-bt"><button class="bt-sec" onclick="hhCampoNovo()">＋ Campo</button><span class="espaco"></span><button class="bt-sec perigo" onclick="hhExcluirCtrl()">Excluir controle</button><button class="primario" onclick="hhCamposSalvar()">Salvar campos</button></div>` : ""}</div>`;
}
/** Lê os campos digitados na tabela (sem gravar). */
function hhCamposLidos(c) {
  const campos = hhCampos(c).map(x => ({ ...x })), agrupar = [];
  document.querySelectorAll(".hh-campos-tab [data-i]").forEach(el => { const x = campos[el.dataset.i]; if (!x) return; if (el.dataset.f === "agrupar") { if (el.checked) agrupar.push(x.k); } else x[el.dataset.f] = el.value.trim(); });
  return { campos, agrupar };
}
function hhCampoNovo() {
  const c = hhCtrlAtual(); if (!c) return; const { campos, agrupar } = hhCamposLidos(c);
  campos.push({ k: "f" + Date.now().toString(36), t: "NOVO CAMPO", tipo: "texto", alias: "" });
  c.dados = { ...c.dados, campos, agrupar }; desenhar();
}
function hhCampoMover(i, d) { const c = hhCtrlAtual(); const { campos, agrupar } = hhCamposLidos(c); const j = i + d; if (j < 0 || j >= campos.length) return; [campos[i], campos[j]] = [campos[j], campos[i]]; c.dados = { ...c.dados, campos, agrupar }; desenhar(); }
function hhCampoTirar(i) {
  const c = hhCtrlAtual(); const { campos, agrupar } = hhCamposLidos(c), x = campos[i];
  dialogo("Tirar campo", `Tirar o campo <b>${esc(x.t)}</b>? Os valores dele nos itens ficam guardados, mas deixam de aparecer.`, [{ texto: "Cancelar" }, { texto: "Tirar", classe: "primario", acao: () => { campos.splice(i, 1); c.dados = { ...c.dados, campos, agrupar: agrupar.filter(k => k !== x.k) }; desenhar(); } }]);
}
async function hhCamposSalvar() {
  const c = hhCtrlAtual(); if (!c) return; const { campos, agrupar } = hhCamposLidos(c);
  if (campos.some(x => !x.t)) return aviso("Todo campo precisa de título.");
  const dados = { ...c.dados, campos, agrupar, nome: val("hhcfNome").trim() || c.dados.nome, desc: val("hhcfDesc").trim(), qtd: val("hhcfQtd"), un: val("hhcfUn").trim(), peso: val("hhcfPeso"), unPeso: val("hhcfUnP").trim() };
  if (await hhGravar([{ id: c.id, tipo: "ctrl", dados }])) aviso("Campos salvos.");
}
function hhExcluirCtrl() {
  const c = hhCtrlAtual(); if (!c) return; const n = hhCtrlItens(c.id).length;
  dialogo("Excluir controle", `Excluir o controle <b>${esc(c.dados.nome)}</b> e os seus <b>${numInt(n)}</b> itens? Não dá para desfazer. Atividades do Take Off ligadas a ele voltam para o avanço manual.`,
    [{ texto: "Cancelar" }, { texto: "Excluir", classe: "primario", acao: () => { hhApagar([c.id, ...hhCtrlItens(c.id).map(it => it.id)]).then(ok => { if (ok) { estado.hhCtrl = null; aviso("Controle excluído."); desenhar(); } }); } }]);
}

// ---- Importar e exportar Excel
/** Importa itens do Excel: reconhece as colunas pelos títulos (e outros nomes) dos campos; controle sem campos cria os campos pelos títulos. */
async function hhImportarCtrl(cid) {
  const c = hhCtrls().find(x => x.id === cid); if (!c || !hhPode()) return;
  const r = await hhEscolherExcel(); if (!r) return;
  const nomesCampo = x => [x.t, x.k, ...String(x.alias || "").split(";")].map(hhNorm).filter(Boolean);
  const reconhecidos = hhCampos(c).length ? hhCampos(c).flatMap(nomesCampo) : null;
  const ehExec = h => /^qtd montada|^qtd executada|^executado|^montado/.test(h), ehData = h => /^data realizad|^data da execu|^data de montagem|^data executad/.test(h);
  // Aba com a melhor linha de cabeçalho
  let melhor = null;
  r.wb.SheetNames.forEach(nome => { const rows = hhLinhas(r.wb.Sheets[nome]);
    const rec = h => reconhecidos ? reconhecidos.includes(h) || ehExec(h) : h.length > 0 && h.length < 40;
    const i = hhAcharCabecalho(rows, rec, reconhecidos ? 2 : 3); if (i < 0) return;
    const n = (rows[i] || []).filter(x => x != null && rec(hhNorm(x))).length;
    if (!melhor || n > melhor.n || (n === melhor.n && rows.length > melhor.rows.length)) melhor = { nome, rows, i, n }; });
  if (!melhor) return aviso("Não achei a linha de títulos na planilha (ex.: TAG DA PEÇA, DESCRIÇÃO, QUANTIDADE).");
  const cab = melhor.rows[melhor.i].map(x => String(x ?? "").trim());
  let campos = hhCampos(c).map(x => ({ ...x })), dadosCtrl = { ...c.dados };
  if (!campos.length) {
    // Campos livres: cada título vira um campo (menos as colunas de execução e de data de execução)
    const usados = new Set();
    cab.forEach((t, j) => { const h = hhNorm(t); if (!t || ehExec(h) || ehData(h) || usados.has(h)) return; usados.add(h);
      const nums = melhor.rows.slice(melhor.i + 1, melhor.i + 60).map(l => l[j]).filter(v => v != null && v !== "");
      const tipo = nums.length && nums.every(v => typeof v === "number") ? "numero" : nums.length && nums.every(v => v instanceof Date) ? "data" : "texto";
      campos.push({ k: "f" + j + "_" + h.replace(/[^a-z0-9]+/g, "_").slice(0, 20), t: t.toUpperCase(), tipo, alias: "" }); });
    const q = campos.find(x => x.tipo === "numero" && /qtd|quant/.test(hhNorm(x.t))) || campos.find(x => x.tipo === "numero");
    const p = campos.find(x => x.tipo === "numero" && /peso total|^peso$/.test(hhNorm(x.t)));
    dadosCtrl = { ...dadosCtrl, campos, qtd: q?.k || "", peso: p?.k || "", unPeso: p ? "kg" : "" };
  }
  const col = {}; campos.forEach(x => { const nomes = nomesCampo(x); const j = cab.findIndex(t => nomes.includes(hhNorm(t))); if (j >= 0) col[x.k] = j; });
  const jExec = cab.findIndex(t => ehExec(hhNorm(t))), jData = cab.findIndex(t => ehData(hhNorm(t)));
  const linhas = melhor.rows.slice(melhor.i + 1).filter(l => Object.values(col).some(j => l[j] != null && String(l[j]).trim() !== ""));
  // Linhas de total (ex.: "TOTAL" na primeira coluna) ficam de fora
  const validas = linhas.filter(l => !/^total/.test(hhNorm(l.find(v => v != null && v !== "")))).filter(l => !dadosCtrl.qtd || col[dadosCtrl.qtd] == null || l[col[dadosCtrl.qtd]] != null);
  if (!validas.length) return aviso("A planilha não tem linhas de itens embaixo dos títulos.");
  const existentes = hhCtrlItens(c.id).length;
  dialogo("Importar itens", `<p>Aba <b>${esc(melhor.nome)}</b>: <b>${numInt(validas.length)}</b> itens e <b>${Object.keys(col).length}</b> colunas reconhecidas (${campos.filter(x => col[x.k] != null).map(x => esc(x.t)).join(", ")}).</p>
    ${jExec >= 0 ? `<p>A coluna <b>${esc(cab[jExec])}</b> entra como quantidade executada${jData >= 0 ? `, com a data da coluna <b>${esc(cab[jData])}</b>` : " (sem data)"}.</p>` : ""}
    ${existentes ? `<label class="hh-check"><input type="checkbox" id="hhImpTrocar"> Apagar os ${numInt(existentes)} itens atuais antes de importar</label>` : ""}`,
    [{ texto: "Cancelar" }, { texto: "Importar", classe: "primario", acao: () => { hhImportarCtrlGravar(c, dadosCtrl, campos, col, validas, jExec, jData, !!document.getElementById("hhImpTrocar")?.checked); } }]);
}
async function hhImportarCtrlGravar(c, dadosCtrl, campos, col, linhas, jExec, jData, trocar) {
  if (trocar && !(await hhApagar(hhCtrlItens(c.id).map(it => it.id)))) return;
  let n = trocar ? 0 : Math.max(0, ...hhCtrlItens(c.id).map(it => Number(it.dados.n) || 0));
  const regs = [{ id: c.id, tipo: "ctrl", dados: dadosCtrl }];
  linhas.forEach(l => {
    const v = {}; campos.forEach(x => { const j = col[x.k]; if (j == null) return; const raw = l[j]; if (raw == null || raw === "") return;
      v[x.k] = x.tipo === "numero" ? hhNumExcel(raw) : x.tipo === "data" ? hhDataExcel(raw) : (raw instanceof Date ? dataBR(hhDataExcel(raw)) : String(raw).trim()); });
    const q = jExec >= 0 ? hhNumExcel(l[jExec]) : 0, d = jData >= 0 ? hhDataExcel(l[jData]) : "";
    regs.push({ id: "ci:" + novoId(), tipo: "citem", dados: { c: c.id, n: ++n, v, mont: q > 0 ? [{ d, q, por: "importação" }] : [] } });
  });
  aviso("Gravando os itens…");
  if (await hhGravar(regs)) aviso(`${numInt(regs.length - 1)} itens importados.`);
}
function hhExportarCtrl(cid) {
  const c = hhCtrls().find(x => x.id === cid); if (!c) return;
  const cols = hhCampos(c), itens = hhCtrlItens(cid);
  const linhas = [[...cols.map(x => x.t), "QTD EXECUTADA", "SALDO", "%", "ÚLTIMA EXECUÇÃO", ...(c.dados.peso ? [`${c.dados.unPeso || "PESO"} EXECUTADO`] : [])]];
  itens.forEach(it => { const n = hhItemNums(c, it); linhas.push([...cols.map(x => it.dados.v?.[x.k] ?? ""), n.exec, n.saldo, Math.round(n.pct * 10000) / 100, n.ult ? dataBR(n.ult) : "", ...(c.dados.peso ? [Math.round(n.pesoExec * 1000) / 1000] : [])]); });
  const exec = [["ITEM", ...cols.slice(0, 3).map(x => x.t), "DATA", "QUANTIDADE", "LANÇADO POR"]];
  itens.forEach(it => (it.dados.mont || []).forEach(m => exec.push([it.dados.n, ...cols.slice(0, 3).map(x => it.dados.v?.[x.k] ?? ""), m.d ? dataBR(m.d) : "", m.q, m.por || ""])));
  hhBaixarExcel(`${(c.dados.nome || "Controle").replace(/[\\/:*?"<>|]/g, "-")}.xlsx`, { Itens: linhas, "Execuções": exec });
}
PG_ADAPT.hhctrl = hhCiAdapt;
