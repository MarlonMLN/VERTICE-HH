// ------------------------------------------------------------------ Take Off (pedido do MARLON, 21/11/2026)
/**
 * Ferramenta feita a partir da planilha "FERRAMENTA TAKE OFF - SEM 47": cada aba é uma PQ com o seu critério de medição
 * (etapas e pesos em takeoff-importar.js, TO_PQS, iguais aos da planilha e fixos). Telas:
 *   Resumo (KPIs e um cartão por PQ), Itens (lançar avanço por etapa, um a um ou em lote), PQ contratual × take-off,
 *   Painel (por grupo, por local e semana a semana) e Conferência (o que a planilha calcula diferente do critério).
 * Melhorias sem mexer no critério: o TAC vigente vale para todas as PQs, avanço com data e histórico de quem lançou,
 * validação (não passa da quantidade), lançamento em lote, saldo da PQ contra o levantado, fechamento de semana e de BM,
 * exportação para Excel e conferência automática da planilha.
 * Banco: tabela takeoff_itens (backend/supabase/takeoff.sql): um registro por item ("i:<ID ÚNICO>"), a PQ contratual
 * ("pq"), a configuração ("cfg"), as semanas fechadas ("sem:<ano>-<semana>") e os itens fora do escopo ("fe:<id>").
 * Os dados só são buscados quando a ferramenta abre (são milhares de itens).
 */

// ---- Registro da ferramenta (no lugar do cartão "Quantidades — em breve", que era o take-off)
ICONES_FERR.takeoff = ICONES_FERR.quantidades || `<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M8 10h1M11 10h5M8 14h1M11 14h5M8 18h1M11 18h3"/></svg>`;
ICONES.toresumo = `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg>`;
ICONES.toitens = `<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2"/><circle cx="5" cy="18" r="1.3"/></svg>`;
ICONES.topq = `<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>`;
ICONES.topainel = `<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`;
ICONES.toconf = `<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>`;
(() => {
  const i = FERRAMENTAS.findIndex(f => f.k === "quantidades");
  const f = { k: "takeoff", nome: "Take Off", desc: "Quantidades do take-off por PQ, avanço pelo critério de medição de cada uma, valores do TAC vigente e conferência.", cor: "#3949AB", fundo: "#E8EAF6",
    telas: ["toresumo", "toitens", "topq", "topainel", "toconf"] };
  if (i >= 0) FERRAMENTAS.splice(i, 1, f); else FERRAMENTAS.splice(Math.max(0, FERRAMENTAS.findIndex(x => x.breve)), 0, f);
})();
FERR_PAPEIS.takeoff = ["admin", "gerente", "tecnico", "apropriador"];
MENU.push(["toresumo", "Resumo"], ["toitens", "Itens e avanço"], ["topq", "PQ × take-off"], ["topainel", "Painel"], ["toconf", "Conferência"]);
Object.assign(ROTULO_CURTO, { "Itens e avanço": "Itens", "PQ × take-off": "PQ", "Conferência": "Confer." });
Object.assign(TELAS, { toresumo: () => telaToResumo(), toitens: () => telaToItens(), topq: () => telaToPq(), topainel: () => telaToPainel(), toconf: () => telaToConf() });

// ---- Dados
/** TACs da PQ carregada: o último é o vigente (preço "CONTRATO + TACs"); os anteriores usam o unitário daquele TAC. */
const toTacsPq = () => { const t = toDados().pq?.tacs; return t?.length ? t : [1, 2, 3]; };
const toUltTac = () => Math.max(...toTacsPq());
const TO_TACS_F = () => toTacsPq().map(n => ["TAC" + n, n === toUltTac() ? `TAC ${String(n).padStart(2, "0")} (contrato + TACs)` : `TAC ${String(n).padStart(2, "0")}`]);
const toPq = k => TO_PQS.find(p => p.k === k);
const toPodeLancar = () => podeEditarFerr("takeoff");
const toPodeAdm = () => ehGerente();
const toR$ = v => "R$ " + (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Valores sempre com duas casas decimais depois da vírgula (pedido do MARLON, 08/12/2026); só o índice HH usa 3.
const to2 = (v, c = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c });
const toR$k = v => { const n = Number(v) || 0; return Math.abs(n) >= 1e6 ? "R$ " + to2(n / 1e6) + " mi" : Math.abs(n) >= 1e3 ? "R$ " + to2(n / 1e3) + " mil" : toR$(n); };
const toPct = x => to2((Number(x) || 0) * 100) + "%";
const toQ = (v, c = 2) => to2(v, Math.max(2, c));

function toVazio() { return { itens: [], idx: new Map(), pq: { linhas: [], cab: {} }, pqIdx: new Map(), pqVersoes: [], cfg: {}, semanas: [], fora: [] }; }
async function toCarregar(forcar) {
  if (estado.toCarr && !forcar) return;
  estado.toCarr = true; estado.toLendo = true; if (forcar) desenhar();
  try {
    const l = await tudo(() => sb.from("takeoff_itens").select("*").order("id"));
    toMontar(l); estado.toFalta = false; estado.toErro = "";
  } catch (e) {
    estado.to = toVazio();
    estado.toFalta = /takeoff_itens|does not exist|schema cache|relation/i.test(e.message || "");
    estado.toErro = estado.toFalta ? "" : traduzir(e.message || String(e));
  }
  estado.toLendo = false; desenhar();
}
function toMontar(linhas) {
  const t = toVazio();
  for (const r of linhas) {
    if (r.tipo === "item") { const it = toBaseCabo({ ...r.dados, id: r.id.slice(2) }); t.itens.push(it); }
    else if (r.tipo === "pq" && r.id === "pq") t.pq = r.dados || t.pq;
    else if (r.tipo === "pq") t.pqVersoes.push({ id: r.id, ...r.dados });
    else if (r.tipo === "cfg") t.cfg = r.dados || {};
    else if (r.tipo === "semana") t.semanas.push(r.dados);
    else if (r.tipo === "fora") t.fora.push({ ...r.dados, id: r.id.slice(3) });
  }
  const ordem = Object.fromEntries(TO_PQS.map((p, i) => [p.k, i]));
  t.itens.sort((a, b) => (ordem[a.pq] - ordem[b.pq]) || (a.n || 0) - (b.n || 0));
  t.itens.forEach(it => t.idx.set(it.id, it));
  toUsarPqSup(t);
  t.semanas.sort((a, b) => (a.ano || 0) - (b.ano || 0) || (a.sem || 0) - (b.sem || 0));
  estado.to = t; toCalc.cache = new WeakMap();
}
const toDados = () => { if (!estado.to) { estado.to = toVazio(); toCarregar(); } else if (estado.to._pqSup !== toPqSupAtual()) toUsarPqSup(estado.to); return estado.to; };
/**
 * Uma PQ só no sistema (pedido do MARLON, 08/12/2026): o Take Off usa a PQ anexada no Mapa de Suprimentos (Suprimentos › PQ,
 * registro "pq" de sup_itens) e não tem mais PQ própria. O item do take-off liga pelo ITEM PQ (TAC3) = Item da PQ do Suprimentos.
 * Os registros "pq"/"pqv:" antigos de takeoff_itens ficam guardados no banco, mas não são mais usados.
 */
const toPqSupAtual = () => { try { return typeof supPQ === "function" ? supPQ() : null; } catch (e) { return null; } };
function toUsarPqSup(t) {
  const s = toPqSupAtual(); t._pqSup = s;
  t.pq = { fonte: "sup", tacs: [3], cab: { vale: s?.doc || "", rev: s?.rev ?? "", titulo: "PQ do Mapa de Suprimentos" },
    linhas: (s?.itens || []).map(p => ({ item: String(p.item), desc: p.desc || "", und: p.un || "", crit: p.crit || "", ativo: p.ativo || "", qt: Number(p.qtd) || 0, q1: Number(p.qtdC) || 0, usa: Number(p.unit) || 0, tt: Number(p.total) || 0 })) };
  t.pqIdx = new Map(); t.pq.linhas.forEach(l => { if (!t.pqIdx.has(l.item)) t.pqIdx.set(l.item, l); });
  t.pqVersoes = []; toCalc.cache = new WeakMap();
}
const toTac = () => toDados().cfg.tac || "TAC" + toUltTac();
/** Preço unitário do item no TAC vigente (mesma busca da planilha: ITEM PQ (TAC3) na aba PQ TAC3). */
function toUnit(it) {
  const l = toDados().pqIdx.get(String(it.pq3 || "").trim()); if (!l) return 0;
  const n = Number(String(toTac()).replace(/\D/g, "")) || toUltTac();
  return (n >= toUltTac() ? l.usa : l["u" + n]) || 0;
}
/** Tudo o que a planilha calcula de um item, pelo critério da PQ dele. */
function toCalc(it) {
  const c = toCalc.cache?.get(it); if (c) return c;
  const pq = toPq(it.pq), base = Number(it.base) || 0, acm = pq ? toAcm(pq, it) : 0, pct = base ? acm / base : 0;
  const unit = toUnit(it), vt = unit * base, va = vt * pct, med = Number(it.med) || 0;
  const ih = toIndice(it), hh = ih * base;
  const datas = Object.values(it.e || {}).map(x => x.d).filter(Boolean).sort();
  const prim = pq?.etapas[0], exe = prim ? Number(it.e?.[prim.k]?.q) || 0 : 0;
  const r = { pq, base, acm, pct, unit, vt, va, med, atual: va - med, hh, hhg: hh * pct, ult: datas[datas.length - 1] || "", exe,
    sit: pct >= 0.99995 ? "concl" : acm > 0 || exe > 0 ? "and" : "nao", ant: Number(it.ant) || 0 };
  (toCalc.cache = toCalc.cache || new WeakMap()).set(it, r);
  return r;
}
/** Grupo do item (aba CONTROLE ELÉTRICO / QUANTIDADES). Item sem linha no controle (ID repetido, item novo) segue a PQ dele;
 * as PQs de fornecimento ficam em grupos próprios para não somar com a montagem. */
function toGrupo(it) {
  if (it.ctl?.grp) return it.ctl.grp;
  const t = normItem([it.tipo, it.tipo1, it.desc].join(" ")), tag = normItem(it.tag);
  return ({ cabos: "CABOS", bot: "BOTOEIRAS", spci: "SPCI - EQUIPAMENTOS", cabosforn: "FORNECIMENTO - CABOS", infraforn: "FORNECIMENTO - INFRA",
    infra: /LEITO/.test(t) ? "LEITO DE CABOS" : "ELETRODUTOS", eq3: /^UH/.test(tag) ? "UNIDADE HIDRÁULICA" : "SISTEMA DE LUBRIFICAÇÃO" })[it.pq] || "PAINEIS E INSTRUMENTOS";
}
/** Total de uma etapa (o que vale 100% nela): peças na INFRA FORN., metros nos cabos, quantidade nas outras. */
// Quantidade real do item = PESO TOTAL (TAKEOFF) (it.base), em todas as PQs (pedido do MARLON, 20/12/2026); só a INFRA FORN. lança em peças.
const toTotEtapa = (pq, it) => pq.regra === "pecas" ? Number(it.pecas) || 0 : Number(it.base ?? it.qtd) || 0;
/** Índice de HH do item: o do CONTROLE ELÉTRICO ou, sem ele, a coluna ÍNDICE da aba da PQ. */
const toIndice = it => Number(it.ctl?.ic) || Number(it.ih) || 0;
/** Elevação do item (coluna ELEVAÇÃO / EL. da aba da PQ). */
function toElev(it) {
  if (it.elev != null && it.elev !== "") return String(it.elev);
  const k = Object.keys(it.c || {}).find(x => /^ELEV|^EL\.?$/.test(toNorm(x)));
  return k ? String(it.c[k]) : "";
}
function toSoma(itens) {
  const s = { n: itens.length, base: 0, acm: 0, vt: 0, va: 0, med: 0, atual: 0, hh: 0, hhg: 0, exe: 0, concl: 0, and: 0, nao: 0, ult: "" };
  for (const it of itens) { const c = toCalc(it); s.base += c.base; s.acm += c.acm; s.vt += c.vt; s.va += c.va; s.med += c.med; s.atual += c.atual; s.hh += c.hh; s.hhg += c.hhg; s.exe += c.exe; s[c.sit]++; if (c.ult > s.ult) s.ult = c.ult; }
  s.pct = s.base ? s.acm / s.base : 0; s.pctF = s.vt ? s.va / s.vt : 0; s.pctH = s.hh ? s.hhg / s.hh : 0;
  return s;
}
const toUnd = pq => { const u = new Set(toDados().itens.filter(i => i.pq === pq.k).map(i => i.und).filter(Boolean)); return u.size === 1 ? [...u][0] : "un"; };

async function gravarTo(regs, silencioso) {
  for (let i = 0; i < regs.length; i += 400) {
    const { error } = await sb.from("takeoff_itens").upsert(regs.slice(i, i + 400));
    if (error) {
      const falta = /takeoff_itens|does not exist|schema cache|relation/i.test(error.message || "");
      aviso(falta ? "Falta criar a tabela do Take Off: rode backend/supabase/takeoff.sql no SQL Editor do Supabase." : traduzir(error.message));
      if (falta) { estado.toFalta = true; desenhar(); }
      return false;
    }
    if (!silencioso && regs.length > 400) aviso(`Gravando… ${Math.min(regs.length, i + 400)} de ${regs.length}`);
  }
  return true;
}
/** Cabos: PESO TOTAL (TAKEOFF) = QTD. CABOS (m), automático (MARLON, 20/12/2026). Sem QTD. CABOS, fica o PESO TOTAL gravado. */
function toBaseCabo(it) {
  if (toPq(it.pq)?.regra !== "cabos" || typeof toCaboVal !== "function") return it;
  const v = toCaboVal(it, "qcab"), n = typeof v === "number" ? v : v === "" || v == null ? NaN : pgNumTo(v);
  if (Number.isFinite(n) && n > 0) it.base = n;
  return it;
}
const toReg = it => { toBaseCabo(it); const { id, ...d } = it; return { id: "i:" + id, tipo: "item", pq: it.pq, dados: d, atualizado_em: new Date().toISOString() }; };
/** Troca itens no estado (o cálculo de cada um é refeito porque o objeto é novo). */
function toTrocar(novos) { const t = toDados(); novos.forEach(n => { const i = t.itens.findIndex(x => x.id === n.id); if (i >= 0) t.itens[i] = n; else t.itens.push(n); t.idx.set(n.id, n); }); }
const toEu = () => estado.perfil?.nome || estado.perfil?.email || "";

function toAvisoBanco() {
  if (estado.toFalta) return `<div class="cartao aviso-banco">Falta criar a tabela do Take Off: rode <b>backend/supabase/takeoff.sql</b> no SQL Editor do Supabase.</div>`;
  if (estado.toErro) return `<div class="cartao erro">${esc(estado.toErro)}</div>`;
  return "";
}
function toSemDados() {
  if (estado.toLendo || !estado.toCarr) return `<div class="vazio">Carregando o take-off…</div>`;
  return `<div class="cartao to-vazio"><h3>O take-off ainda está vazio</h3>
    <p>Carregue a planilha <b>FERRAMENTA TAKE OFF</b> (a mesma da SEM 47): o sistema lê as ${TO_PQS.length} PQs com os critérios de medição de cada uma, a PQ TAC3 com os preços,
    o controle elétrico (grupos, atividades e índices de HH), os itens fora do escopo e a comparação semanal da aba QUANTIDADES.</p>
    ${toPodeAdm() ? `<button class="primario" onclick="toEscolherPlanilha()">⭱ Carregar a planilha do Take Off</button>` : `<p class="mudo">Peça ao administrador para carregar a planilha.</p>`}</div>`;
}
const toBtsTopo = () => `<button class="bt-sec" onclick="toCarregar(true)" title="Buscar de novo no servidor">⟳</button>${toPodeAdm() ? `<button class="bt-sec" onclick="toEscolherPlanilha()">⭱ Importar planilha</button>` : ""}`;

// ---- Tela 1: Resumo
function telaToResumo() {
  const t = toDados(), sub = "Cada PQ mede pelo seu critério (etapas e pesos da planilha). Valores no " + (TO_TACS_F().find(x => x[0] === toTac()) || [, toTac()])[1] + ".";
  if (!t.itens.length) return { titulo: "Take Off · Resumo", sub, acoes: toBtsTopo(), html: toAvisoBanco() + toSemDados() };
  const s = toSoma(t.itens);
  const kpis = `<div class="wla-kpis">${kpiWla("Avanço físico (HH)", toPct(s.pctH), `${num(s.hhg, 0)} de ${num(s.hh, 0)} HH ganhos`, "#3949AB")}
    ${kpiWla("Avanço financeiro", toPct(s.pctF), `${toR$k(s.va)} de ${toR$k(s.vt)}`, "#1762FD")}
    ${kpiWla("Medido (BMs)", toR$k(s.med), "valor já medido nos BMs", "#00A86B")}
    ${kpiWla("A medir", toR$k(s.atual), "acumulado − medido", s.atual < 0 ? "#C62828" : "#EF8F00")}
    ${kpiWla("Itens concluídos", numInt(s.concl), `${numInt(s.and)} em andamento · ${numInt(s.nao)} não iniciados`, "#2E7D32")}</div>`;
  const cartao = p => {
    const its = t.itens.filter(i => i.pq === p.k); if (!its.length) return "";
    const x = toSoma(its), u = toUnd(p);
    return `<div class="cartao to-pqc" onclick="toAbrirPq('${p.k}')" title="Abrir os itens da PQ">
      <div class="to-pqc-topo"><span class="to-sigla">${esc(p.sigla)}</span><div><b>${esc(p.nome)}</b><small>Aba "${esc(p.aba)}" · ${numInt(x.n)} itens</small></div><span class="to-pqc-pct">${toPct(x.pct)}</span></div>
      <div class="to-barra"><i style="width:${Math.min(100, x.pct * 100)}%"></i></div>
      <div class="to-crit">${p.etapas.map(e => `<span>${esc(e.nome)} <b>${num(e.peso * 100, 0)}%</b></span>`).join("")}</div>
      <div class="to-pqc-num"><span><small>Take-off</small>${toQ(x.base, 0)} ${esc(u)}</span><span><small>QTDE ACM</small>${toQ(x.acm, 1)} ${esc(u)}</span>
        <span><small>Valor total</small>${toR$k(x.vt)}</span><span><small>Acumulado</small>${toR$k(x.va)}</span><span><small>A medir</small>${toR$k(x.atual)}</span></div>
      <div class="to-pqc-sit"><i style="flex:${x.concl}" class="c"></i><i style="flex:${x.and}" class="a"></i><i style="flex:${x.nao}" class="n"></i></div>
      <small class="mudo">${numInt(x.concl)} concluídos · ${numInt(x.and)} em andamento · ${numInt(x.nao)} não iniciados${x.ult ? ` · último avanço ${dataBR(x.ult)}` : ""}</small></div>`;
  };
  const fe = t.fora.length ? `<div class="cartao to-pqc" onclick="toAbrirPq('fora')"><div class="to-pqc-topo"><span class="to-sigla fe">FE</span><div><b>Itens fora do escopo</b><small>${t.fora.length} serviço(s) feito(s) fora da PQ</small></div></div>
    <p class="mudo" style="margin:6px 0 0">Não entram no avanço nem no valor; ficam registrados para virar pleito/aditivo.</p></div>` : "";
  const cfg = t.cfg, info = cfg.importado_em ? `<p class="mudo to-info">Planilha "${esc(cfg.arquivo || "")}" carregada em ${dataHora(cfg.importado_em)}${cfg.por ? ` por ${esc(cfg.por)}` : ""}.
    ${t.pq.cab?.vale ? ` PQ ${esc(t.pq.cab.vale)} rev. ${esc(t.pq.cab.rev || "")} · ${esc(t.pq.cab.titulo || "")}.` : ""}</p>` : "";
  const acoes = toBtsTopo() + (toPodeAdm() ? `<button class="bt-sec" onclick="toFecharSemana()">Fechar semana</button><button class="bt-sec" onclick="toFecharBM()">Fechar BM</button>` : "") + `<button class="bt-sec" onclick="toExportar()" title="Arquivo completo: CONTROLE ELÉTRICO, RESUMO SEMANAL, AVANÇO DETALHADO e todas as abas do Take Off">⭳ Excel</button>`;
  return { titulo: "Take Off · Resumo", sub, acoes, html: toAvisoBanco() + kpis + info + `<div class="to-pqs">${TO_PQS.map(cartao).join("")}${fe}</div>` };
}
function toAbrirPq(k) { (estado.toF = estado.toF || {}).pq = k; estado.toF.lim = 150; estado.toSel = new Set(); trocarAba("toitens"); }

// ---- Tela 2: Itens e avanço
function toF() { return (estado.toF = estado.toF || { pq: "cabos", lim: 150 }); }
function toFiltro(k, v) { toF()[k] = v; toF().lim = 150; desenhar(); }
/** Ponta do cabo ("de" ou "para"): coluna DE/PARA da aba LANÇ. CABOS ou, se faltar, a do CONTROLE ELÉTRICO. */
function toPonta(it, k) {
  const v = it.c?.[k.toUpperCase()] ?? it.ctl?.[k] ?? "";
  return String(v).replace(/\s+/g, " ").trim();
}
function toFiltrados() {
  // Área, local, situação e busca agora ficam no menu de cada coluna (pedido do MARLON, 26/11/2026); só a PQ escolhida filtra aqui.
  const f = toF(), t = toDados();
  return t.itens.filter(it => it.pq === f.pq);
}
/** Avisos de um item: executado acima da quantidade, etapa posterior maior que a anterior, sem preço na PQ. */
function toAlertas(it) {
  const pq = toPq(it.pq), a = []; if (!pq) return a;
  const tot = toTotEtapa(pq, it);
  pq.etapas.forEach((e, i) => {
    const q = Number(it.e?.[e.k]?.q) || 0;
    if (e.tipo === "qtd" && tot && q > tot + 1e-9) a.push(`${e.nome}: executado (${toQ(q)}) maior que a quantidade (${toQ(tot)}); no avanço conta só ${toQ(tot)}`);
    if (i > 0 && e.tipo === "qtd" && pq.etapas[i - 1].tipo === "qtd" && q > (Number(it.e?.[pq.etapas[i - 1].k]?.q) || 0) + 1e-9) a.push(`${e.nome} maior que ${pq.etapas[i - 1].nome}`);
  });
  if (pq.regra === "cabos" && (Number(it.e?.inter?.p1) || Number(it.e?.inter?.p2) || Number(it.e?.teste?.q)) && !(Number(it.e?.lanc?.q) > 0)) a.push("Interligação/teste marcado sem metros lançados (não conta no avanço)");
  if (!toCalc(it).unit) a.push(/fora/i.test(it.pq3 || "") || !it.pq3 ? "Item fora da PQ (sem preço)" : `Item ${it.pq3} não achado na PQ`);
  return a;
}
function telaToItens() {
  const t = toDados(), f = toF();
  if (!t.itens.length) return { titulo: "Take Off · Itens e avanço", sub: "", acoes: toBtsTopo(), html: toAvisoBanco() + toSemDados() };
  const chips = TO_PQS.filter(p => t.itens.some(i => i.pq === p.k)).map(p => [p.k, p.sigla]).concat(t.fora.length || toPodeLancar() ? [["fora", "Fora do escopo"]] : []);
  const seg = `<div class="to-chips">${chips.map(([k, n]) => `<button class="${f.pq === k ? "sel" : ""}" onclick="toFiltro('pq','${k}')" title="${esc(toPq(k)?.nome || n)}">${esc(n)}</button>`).join("")}</div>`;
  if (f.pq === "fora") return telaToFora(seg);
  const pq = toPq(f.pq) || TO_PQS[0], todos = t.itens.filter(i => i.pq === pq.k), l = toFiltrados(), s = toSoma(l), u = toUnd(pq);
  const filtros = `<div class="wla-filtros cartao"><span class="mudo">${numInt(l.length)} itens · ${toQ(s.acm, 1)} de ${toQ(s.base, 1)} ${esc(u)} (${toPct(s.pct)}) · ${toR$k(s.va)}</span></div>`;
  const crit = `<div class="cartao to-critbox"><b>Critério de medição da PQ "${esc(pq.aba)}" (fixo, igual à planilha):</b> ${pq.etapas.map(e => `<span class="to-et">${esc(e.nome)} <b>${num(e.peso * 100, 0)}%</b></span>`).join(" + ")}
    <small>${pq.regra === "cabos" ? "Lançamento sobre os metros lançados; interligação conta 10% dos metros lançados só com as duas pontas ligadas (uma ponta = 50% na coluna, mas não entra no avanço); testes contam 10% dos metros lançados com teste aprovado."
      : pq.regra === "pecas" ? "A montagem é lançada em peças: % = peças executadas ÷ peças do item; a QTDE ACM fica na unidade do take-off (m)."
      : "QTDE ACM = Σ (quantidade executada da etapa × peso). % = QTDE ACM ÷ quantidade do take-off."}</small></div>`;
  const selS = estado.toSel = estado.toSel || new Set();
  const vis = l.slice(0, f.lim || 150), lanc = toPodeLancar(), cabos = pq.regra === "cabos";
  // Cabos: colunas DE e PARA (as duas pontas do cabo) da planilha, logo depois do TAG (pedido do MARLON, 10/12/2026).
  // (DE/PARA e colunas de cabo agora vêm na ordem da aba do Excel: toPlanCols)
  const celEtapa = (it, e) => {
    const x = it.e?.[e.k] || {}, p = toPctEtapa(pq, it, e), cor = p >= 0.99995 ? "c" : p > 0 ? "a" : "n";
    const v = e.tipo === "pontas" ? `${Number(x.p1) === 1 ? "●" : "○"}${Number(x.p2) === 1 ? "●" : "○"}` : e.tipo === "ok" ? (Number(x.q) === 1 ? "OK" : "—") : (x.q ? toQ(x.q) : "—");
    const pontas = e.tipo === "pontas" ? `\nPonta 1 (DE): ${toPonta(it, "de") || "—"}${Number(x.p1) === 1 ? " · ligada" : ""}\nPonta 2 (PARA): ${toPonta(it, "para") || "—"}${Number(x.p2) === 1 ? " · ligada" : ""}` : "";
    return `<td class="to-et-cel ${cor}" title="${esc(e.nome)}: ${toPct(p)}${x.d ? " em " + dataBR(x.d) : ""}${esc(pontas)}"><b>${v}</b><small>${x.d ? dataBR(x.d).slice(0, 5) : ""}</small></td>`;
  };
  // Colunas na ordem da aba do Excel (as mesmas da Planilha, sem as datas de cada etapa: a data vai embaixo do executado).
  const colsTela = toPlanCols(pq).filter(([k]) => !k.startsWith("d:"));
  const celTab = (it, c, [k, , cls = ""]) => {
    if (k === "id") { const al = toAlertas(it); return `<td class="mono">${esc(it.id)}${typeof toSeloProg === "function" ? toSeloProg(it) : ""}${al.length ? ` <span class="to-al" title="${esc(al.join("\n"))}">!</span>` : ""}</td>`; }
    if (k.startsWith("e:")) return celEtapa(it, pq.etapas.find(e => e.k === k.slice(2)));
    if (k === "qtd") return `<td class="num">${toQ(c.base)}</td>`;
    if (k === "pecas") return `<td class="num">${toQ(it.pecas)}</td>`;
    if (k === "ih") return `<td class="num">${toIndice(it) ? toQ(toIndice(it), 3) : ""}</td>`;
    if (k === "acm") return `<td class="num"><b>${toQ(c.acm)}</b></td>`;
    if (k === "pct") return `<td class="num"><span class="to-pct ${c.sit}">${toPct(c.pct)}</span></td>`;
    if (k === "va") return `<td class="num">${c.vt ? toR$(c.va) : `<span class="mudo">—</span>`}</td>`;
    if (k === "ult") return toCelUltimo(it, c, lanc);
    if (k === "desc") return `<td class="to-desc">${esc(it.desc || it.tipo2 || it.tipo1 || it.tipo || "")}${it.tipo1 && it.desc ? `<small>${esc(it.tipo1)}</small>` : ""}</td>`;
    const v = k.startsWith("x:") ? toPlanXLer(it, k) : k.startsWith("cb:") ? toCaboVal(it, k.slice(3)) : toPlanLer(it, k);
    return `<td class="${cls}">${typeof v === "number" ? toQ(v) : esc(v)}</td>`;
  };
  const linha = it => { const c = toCalc(it), idj = esc(it.id);
    return `<tr data-id="${idj}" onclick="toEditar('${idj}')">${lanc ? `<td onclick="event.stopPropagation()"><input type="checkbox" ${selS.has(it.id) ? "checked" : ""} onchange="toMarcar('${idj}',this.checked)"></td>` : ""}${colsTela.map(col => celTab(it, c, col)).join("")}</tr>`; };
  const cab = `<tr>${lanc ? `<th><input type="checkbox" title="Marcar os itens visíveis" onchange="toMarcarTodos(this.checked)"></th>` : ""}${colsTela.map(([k, t]) =>
    `<th${k.startsWith("e:") ? ' class="to-et-th"' : k === "qtd" ? ' title="Quantidade real do item"' : k === "ult" ? ' title="Data do último avanço: mude aqui para corrigir a data"' : ""}>${t}</th>`).join("")}</tr>`;
  const mais = l.length > vis.length ? `<button class="bt-sec to-mais" onclick="toF().lim=1e9;desenhar()">Mostrar todas as linhas (${numInt(l.length - vis.length)} restantes)</button>` : "";
  // Modo planilha (takeoff-planilha.js, pedido do MARLON 14/12/2026): edita nas células como no Excel.
  const plan = typeof toPlanAtivo === "function" && toPlanAtivo();
  const corpo = plan ? vis.map(it => `<tr data-id="${esc(it.id)}" data-pg-id="${esc(it.id)}">${toPlanCelulas(it, pq, lanc)}</tr>`).join("") + toPlanNovas(pq, lanc) : vis.map(linha).join("");
  const html = toAvisoBanco() + seg + crit + filtros +
    (lanc ? toBarraLote() : "") +
    `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab to-tab${plan ? " pg-grade to-plan" : ""}"><thead>${plan ? toPlanCab(pq, lanc) : cab}</thead><tbody>${corpo || `<tr><td colspan="20" class="mudo">Nenhum item com esses filtros.</td></tr>`}</tbody></table>${mais}</div></div>`;
  return { titulo: `Take Off · ${pq.nome}`, sub: plan ? "Planilha: digite o executado e a data nas etapas, copie e cole com o Excel (Ctrl+C / Ctrl+V; várias linhas nas linhas em branco do fim viram itens novos), Ctrl+D copia para baixo, Ctrl+Z desfaz. Botão direito abre o item."
      : "Clique no item para lançar o avanço de cada etapa. Marque vários para lançar em lote.",
    acoes: (typeof pgBotaoModo === "function" ? pgBotaoModo("toitens", "Tabela: clique abre o item. Planilha: lança o avanço direto nas células, como no Excel.") : "") + toBtsTopo() + (toPodeAdm() ? `<button class="bt-sec" onclick="toNovoItem()">＋ Item</button>` : "") + (toPodeAdm() && toPq(toF().pq)?.regra === "cabos" && typeof toImportarAvancosCabos === "function" ? `<button class="bt-sec" onclick="toImportarAvancosCabos()" title="Lê o Mapa de Controle de Cabos (relatórios de testes) e dá avanço de lançamento, interligação e testes pelo TAG">📥 Importar avanços de cabos</button>` : "") + `<button class="bt-sec" onclick="toExportar()" title="Arquivo completo: CONTROLE ELÉTRICO, RESUMO SEMANAL, AVANÇO DETALHADO e todas as abas do Take Off">⭳ Excel</button>` + toBtPdf(), html };
}
/** Botão do PDF da tabela da tela (takeoff-pdf.js), com os filtros do menu de cada coluna. */
const toBtPdf = () => `<button class="bt-sec" onclick="toExportarPdf()" title="PDF da tabela como está na tela: filtros, pesquisa, ordem, agrupamento e colunas visíveis">📄 PDF</button>`;
/** Barra dos itens marcados (sempre no lugar; vazia quando nada está marcado). */
function toBarraLote() {
  const n = (estado.toSel || new Set()).size;
  return `<div class="cartao to-lote" id="toLote"${n ? "" : ' style="display:none"'}><b>${n} item(ns) marcado(s)</b><button class="primario" onclick="toDialogoLote()">Lançar avanço em lote</button><button class="primario" onclick="toDialogoProgramar()" title="Montar a programação da semana com os itens marcados (ligados pelo ID único)">📅 Programar na semana</button>${toPodeAdm() ? `<button class="bt-sec perigo" onclick="toExcluirItens([...(estado.toSel || [])])" title="Apagar do Take Off os itens marcados">🗑 Excluir marcados</button>` : ""}<button class="bt-sec" onclick="toMarcarTodos(false)">Desmarcar</button></div>`;
}
// Marcar e desmarcar NÃO redesenham a tela (pedido do MARLON, 08/12/2026: com milhares de linhas, cada clique levava ~30 s):
// só a caixa e a barra dos marcados mudam.
function toAtualizarLote() { const el = document.getElementById("toLote"); if (el) el.outerHTML = toBarraLote(); else desenhar(); }
function toMarcar(id, v) { const s = estado.toSel = estado.toSel || new Set(); v ? s.add(id) : s.delete(id); toAtualizarLote(); }
function toMarcarTodos(v) {
  const s = estado.toSel = new Set(), vis = new Set();
  // Só as linhas visíveis (o filtro do menu da coluna esconde linhas sem redesenhar).
  document.querySelectorAll("#conteudo table.to-tab tbody tr[data-id]").forEach(tr => { if (v && tr.style.display !== "none" && !tr.hidden) { s.add(tr.dataset.id); vis.add(tr); } });
  document.querySelectorAll("#conteudo table.to-tab tbody tr[data-id] input[type=checkbox]").forEach(c => { c.checked = vis.has(c.closest("tr")); });
  if (!v) document.querySelectorAll("#conteudo table.to-tab thead input[type=checkbox]").forEach(c => { c.checked = false; });
  toAtualizarLote();
}

// ---- Data do avanço direto na tabela (pedido do MARLON, 20/12/2026)
/** Célula "Data do avanço": quem lança avanço muda a data ali mesmo (sem abrir o item). */
function toCelUltimo(it, c, lanc) {
  if (!lanc || !c.ult) return `<td>${c.ult ? dataBR(c.ult) : ""}</td>`;
  return `<td class="to-ult" onclick="event.stopPropagation()"><input type="date" value="${esc(c.ult)}" title="Data do último avanço (muda a data das etapas lançadas nesse dia)" onchange="toMudarDataAvanco('${esc(it.id)}',this.value)"></td>`;
}
/** Item com a data do último avanço trocada: as etapas lançadas na data antiga (ou sem data) passam para a nova. */
function toComDataAvanco(it, nova) {
  const velha = toCalc(it).ult, e = {};
  Object.entries(it.e || {}).forEach(([k, x]) => {
    const lancada = Number(x.q) || Number(x.p1) || Number(x.p2);
    e[k] = lancada && (!x.d || x.d === velha) ? { ...x, d: nova } : x;
  });
  return { ...it, e };
}
function toMudarDataAvanco(id, nova) {
  const it = toDados().idx.get(id); if (!it || !toPodeLancar()) return;
  if (!nova) { desenhar(); return aviso("Informe a data do avanço."); }
  const n = toComDataAvanco(it, nova), txt = toResumoMudanca(it, n); if (!txt) return;
  n.hist = (it.hist || []).concat([{ em: hoje(), por: toEu(), txt: txt + " (data do avanço)" }]).slice(-40);
  gravarTo([toReg(n)], true).then(ok => { if (ok) { toTrocar([n]); aviso(`Data do avanço de ${id}: ${dataBR(nova)}.`); } else desenhar(); });
}

// ---- Lançar avanço de um item
function toEditar(id) {
  const it = toDados().idx.get(id); if (!it) return;
  const pq = toPq(it.pq), c = toCalc(it), pode = toPodeLancar(), tot = toTotEtapa(pq, it), dis = pode ? "" : "disabled";
  const campoEt = (e, i) => {
    const x = it.e?.[e.k] || {}, rel = Object.entries(x.rel || {});
    const relCampos = (rel.length ? rel : [[pq.regra === "cabos" && e.k === "teste" ? "RCF – Relatório de Força" : "Nº Relatório", ""]].concat(pq.regra === "cabos" && e.k === "teste" && !rel.length ? [["RCC – Relatório de Continuidade", ""]] : []))
      .map(([r, v], j) => `<label>${esc(r)}<input class="to-rel" data-et="${e.k}" data-rot="${esc(r)}" value="${esc(v)}" ${dis}></label>`).join("");
    let q;
    if (e.tipo === "pontas") q = `<label class="to-chk"><input type="checkbox" id="toP1_${i}" ${Number(x.p1) === 1 ? "checked" : ""} ${dis} onchange="toPrevia('${esc(id)}')"> Ponta 1 ligada${toPonta(it, "de") ? ` <small>(DE: ${esc(toPonta(it, "de"))})</small>` : ""}</label>
      <label class="to-chk"><input type="checkbox" id="toP2_${i}" ${Number(x.p2) === 1 ? "checked" : ""} ${dis} onchange="toPrevia('${esc(id)}')"> Ponta 2 ligada${toPonta(it, "para") ? ` <small>(PARA: ${esc(toPonta(it, "para"))})</small>` : ""}</label>`;
    else if (e.tipo === "ok") q = `<label class="to-chk"><input type="checkbox" id="toQ_${i}" ${Number(x.q) === 1 ? "checked" : ""} ${dis} onchange="toPrevia('${esc(id)}')"> Teste aprovado</label>`;
    else q = `<label>Qtde executada <small>(de ${toQ(tot)} ${pq.regra === "pecas" ? "peças" : esc(it.und || "")})</small><span class="to-qtd"><input type="number" step="any" min="0" max="${tot}" id="toQ_${i}" value="${x.q ?? ""}" ${dis} oninput="toPrevia('${esc(id)}')">
      ${pode ? `<button type="button" class="bt-sec" onclick="document.getElementById('toQ_${i}').value='${tot}';toPrevia('${esc(id)}')">100%</button><button type="button" class="bt-sec" onclick="document.getElementById('toQ_${i}').value='';toPrevia('${esc(id)}')">0</button>` : ""}</span></label>`;
    return `<div class="to-etapa"><div class="to-etapa-cab"><b>${esc(e.nome)}</b><span class="to-peso">${num(e.peso * 100, 0)}%</span><span class="to-pe" id="toPe_${i}"></span></div>
      <div class="linha-campos">${q}<label>Data execução<input type="date" id="toD_${i}" value="${esc(x.d || "")}" ${dis}></label></div>${relCampos ? `<div class="linha-campos">${relCampos}</div>` : ""}</div>`;
  };
  const info = [["Item PQ (TAC3)", it.pq3], ["Item PQ (TAC1)", it.pq1], ["Item SGC", it.sgc], ["Área", it.area], ["Local", it.local || it.localiz], ["Lista de material / desenho", [it.lm, it.des].filter(Boolean).join(" · ")],
    ["TAG", it.tag], ["Tipo", [it.tipo, it.tipo1, it.tipo2, it.tipo3].filter(Boolean).join(" · ")], ["Quantidade do take-off", `${toQ(c.base)} ${it.und || ""}${pq.regra === "pecas" ? ` (${toQ(it.pecas)} peças)` : ""}`],
    ["Grupo / atividade (controle elétrico)", it.ctl ? `${it.ctl.grp} · ${it.ctl.atv}` : ""], ["HH do item", c.hh ? `${toQ(c.hh, 1)} HH (${toQ(it.ctl?.ic, 3)} HH/${it.und || "un"})` : ""],
    ...Object.entries(it.c || {})].filter(([, v]) => v !== "" && v != null);
  const hist = (it.hist || []).slice().reverse().map(h => `<li><b>${esc(h.por || "")}</b> <span class="mudo">${dataBR(h.em)}</span> — ${esc(h.txt)}</li>`).join("");
  dialogo(`${esc(it.id)} · ${esc(pq.sigla)}`, `
    <p class="to-dlg-desc"><b>${esc(it.desc || it.tipo2 || it.tipo1 || "")}</b>${it.tag ? ` <span class="mono">${esc(it.tag)}</span>` : ""}</p>
    ${toAlertas(it).map(a => `<div class="to-alerta">⚠ ${esc(a)}</div>`).join("")}
    ${it.xa ? `<div class="to-alerta">Na planilha esta linha mostra QTDE ACM = ${toQ(it.xa.v)} (${esc(it.xa.f)}); pelo critério da PQ dá ${toQ(c.acm)}. O sistema usa o critério.</div>` : ""}
    ${pq.etapas.map(campoEt).join("")}
    <div class="to-previa" id="toPrevia"></div>
    <label>Observação<textarea id="toObs" rows="2" ${dis}>${esc(it.obs || "")}</textarea></label>
    <details class="to-det"><summary>Dados do item (planilha)</summary><table class="to-info">${info.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(String(v))}</td></tr>`).join("")}</table></details>
    ${hist ? `<details class="to-det" open><summary>Histórico de lançamentos</summary><ul class="to-hist">${hist}</ul></details>` : ""}`,
    (toPodeAdm() ? [{ texto: "🗑 Excluir item", classe: "perigo", acao: () => { setTimeout(() => toExcluirItens([id]), 0); } }] : [])
      .concat(pode ? [{ texto: "Cancelar" }, { texto: "Salvar avanço", classe: "primario", acao: () => toSalvarItem(id) }] : [{ texto: "Fechar" }]));
  document.getElementById("dlg").classList.add("largo");
  toPrevia(id);
}
/** Lê o diálogo e devolve o item com as etapas novas (sem gravar). */
function toLerDialogo(it) {
  const pq = toPq(it.pq), e = {};
  pq.etapas.forEach((et, i) => {
    const x = { ...(it.e?.[et.k] || {}) }; delete x.q; delete x.p1; delete x.p2;
    if (et.tipo === "pontas") { if (document.getElementById("toP1_" + i)?.checked) x.p1 = 1; if (document.getElementById("toP2_" + i)?.checked) x.p2 = 1; }
    else if (et.tipo === "ok") { if (document.getElementById("toQ_" + i)?.checked) x.q = 1; }
    else { const v = Number(String(val("toQ_" + i)).replace(",", ".")); if (v) x.q = v; }
    const d = val("toD_" + i); if (d) x.d = d; else delete x.d;
    const rel = {}; document.querySelectorAll(`.to-rel[data-et="${et.k}"]`).forEach(el => { if (el.value.trim()) rel[el.dataset.rot] = el.value.trim(); });
    if (Object.keys(rel).length) x.rel = rel; else delete x.rel;
    if (Object.keys(x).length) e[et.k] = x;
  });
  return { ...it, e };
}
function toPrevia(id) {
  const it = toDados().idx.get(id), el = document.getElementById("toPrevia"); if (!it || !el) return;
  const novo = toLerDialogo(it), pq = toPq(it.pq), c = toCalc(novo), base = c.base;
  pq.etapas.forEach((e, i) => { const s = document.getElementById("toPe_" + i); if (s) s.textContent = toPct(toPctEtapa(pq, novo, e)); });
  const al = toAlertas(novo).filter(a => !/PQ|sem preço/.test(a));
  el.innerHTML = `<span>QTDE ACM <b>${toQ(c.acm)}</b> de ${toQ(base)} ${esc(it.und || "")}</span><span>% ACM <b>${toPct(c.pct)}</b></span><span>Valor acumulado <b>${toR$(c.va)}</b></span>${c.ant ? `<span>Anterior <b>${toQ(c.ant)}</b> → atual <b>${toQ(c.acm - c.ant)}</b></span>` : ""}
    ${al.map(a => `<div class="to-alerta">⚠ ${esc(a)}</div>`).join("")}`;
}
function toResumoMudanca(a, b) {
  const pq = toPq(a.pq), m = [];
  pq.etapas.forEach(e => {
    const x = a.e?.[e.k] || {}, y = b.e?.[e.k] || {};
    const f = z => e.tipo === "pontas" ? `${Number(z.p1) === 1 ? "P1" : "-"}/${Number(z.p2) === 1 ? "P2" : "-"}` : e.tipo === "ok" ? (Number(z.q) === 1 ? "OK" : "—") : toQ(z.q || 0);
    if (f(x) !== f(y) || (x.d || "") !== (y.d || "")) m.push(`${e.nome}: ${f(x)} → ${f(y)}${y.d ? ` (${dataBR(y.d)})` : ""}`);
  });
  return m.join("; ");
}
function toSalvarItem(id) {
  const it = toDados().idx.get(id); if (!it) return;
  const novo = toLerDialogo(it), pq = toPq(it.pq);
  // Executado acima da quantidade pode ser salvo (fica o alerta); no avanço cada etapa conta no máximo o peso dela (toAcm).
  if (pq.etapas.some(e => (Number(novo.e[e.k]?.q) || 0) < 0)) { aviso("Quantidade negativa não vale."); return false; }
  novo.obs = val("toObs").trim();
  const txt = toResumoMudanca(it, novo);
  if (txt) novo.hist = (it.hist || []).concat([{ em: hoje(), por: toEu(), txt }]).slice(-40);
  gravarTo([toReg(novo)]).then(ok => { if (ok) { toTrocar([novo]); desenhar(); aviso("Avanço salvo."); } });
}

// ---- Lançamento em lote
function toDialogoLote() {
  const sel = [...(estado.toSel || [])].map(id => toDados().idx.get(id)).filter(Boolean); if (!sel.length) return;
  const pq = toPq(sel[0].pq);
  dialogo(`Lançar avanço em ${sel.length} item(ns)`, `
    <p class="mudo" style="margin:0 0 8px">PQ ${esc(pq.sigla)} · o critério não muda: cada item recebe a etapa completa (100% da quantidade dele) na data escolhida.</p>
    <label>Etapa<select id="toLoteEt">${pq.etapas.map(e => `<option value="${e.k}">${esc(e.nome)} (${num(e.peso * 100, 0)}%)</option>`).join("")}</select></label>
    <div class="linha-campos"><label>O que fazer<select id="toLoteOp"><option value="100">Marcar como executada (100%)</option><option value="0">Zerar a etapa</option></select></label>
    <label>Data execução<input type="date" id="toLoteD" value="${hoje()}"></label></div>`,
    [{ texto: "Cancelar" }, { texto: "Lançar", classe: "primario", acao: () => {
      const k = val("toLoteEt"), et = pq.etapas.find(e => e.k === k), cheio = val("toLoteOp") === "100", d = val("toLoteD");
      const novos = sel.map(it => {
        const x = { ...(it.e?.[k] || {}) };
        if (cheio) { if (et.tipo === "pontas") { x.p1 = 1; x.p2 = 1; } else if (et.tipo === "ok") x.q = 1; else x.q = toTotEtapa(pq, it); if (d) x.d = d; }
        else { delete x.q; delete x.p1; delete x.p2; delete x.d; }
        const n = { ...it, e: { ...(it.e || {}), [k]: x } }; if (!Object.keys(x).length) delete n.e[k];
        const txt = toResumoMudanca(it, n); if (txt) n.hist = (it.hist || []).concat([{ em: hoje(), por: toEu(), txt: txt + " (lote)" }]).slice(-40);
        return n;
      });
      gravarTo(novos.map(toReg)).then(ok => { if (ok) { toTrocar(novos); estado.toSel = new Set(); desenhar(); aviso(`${novos.length} item(ns) atualizados.`); } });
    } }]);
}

// ---- Colunas de cadastro de cada PQ (as da aba da planilha, na mesma ordem)
/** Colunas padrão quando a planilha ainda não foi importada com a lista de colunas (pedido do MARLON, 20/12/2026:
 * cabos não têm descrição e precisam de COMP. CIRC., QTD. CABOS À BOBINA, Nº DE CABOS, Nº DE COND. e SEÇÃO). */
const TO_COLS_PADRAO = {
  cabos: ["ITEM PQ (TAC1)", "ITEM PQ (TAC3)", "ÁREA", "LOCAL", "LISTA DE MATERIAL", "DESENHO", "TAG", "ID ESCL. CABOS", "TIPO", "TIPO I", "DE", "PARA", "ELEVAÇÃO",
    "COMP. CIRC. (m)", "QTD. CABOS (m)", "TENSÃO (V)", "Nº DE CABOS", "Nº DE COND.", "SEÇÃO (mm²)", "ISOL. TIPO", "ISOL. kV", "UND.", "QTDE TOTAL (M)", "PESO TOTAL (TAKEOFF)", "ÍNDICE (HH/M)", "OBS"],
  pecas: ["ITEM PQ (TAC1)", "ITEM PQ (TAC3)", "ÁREA", "LOCAL", "LISTA DE MATERIAL", "DESENHO", "TAG", "DESCRIÇÃO", "TIPO", "UND.", "QTD. PC/UNID.", "PESO UNITÁRIO", "PESO TOTAL (TAKEOFF)", "ÍNDICE (HH/M)", "OBS"],
  metro: ["ITEM PQ (TAC1)", "ITEM PQ (TAC3)", "ÁREA", "LOCAL", "LISTA DE MATERIAL", "DESENHO", "TAG", "DESCRIÇÃO", "TIPO", "ELEVAÇÃO", "UND.", "QUANT. PEÇAS", "PESO UNITÁRIO", "PESO TOTAL (TAKEOFF)", "ÍNDICE (HH/M)", "OBS"],
  outros: ["ITEM PQ (TAC1)", "ITEM PQ (TAC3)", "ÁREA", "LOCAL", "LISTA DE MATERIAL", "DESENHO", "TAG", "DESCRIÇÃO", "TIPO", "ELEVAÇÃO", "UND.", "QUANT. PEÇAS", "PESO UNITÁRIO", "PESO TOTAL (TAKEOFF)", "ÍNDICE (HH/T)", "OBS"]
};
/** Campos que todo cabo precisa ter no cadastro, mesmo que a planilha importada não os tenha. */
const TO_COLS_CABO = ["DE", "PARA", "COMP. CIRC. (m)", "QTD. CABOS (m)", "TENSÃO (V)", "Nº DE CABOS", "Nº DE COND.", "SEÇÃO (mm²)", "ISOL. TIPO", "ISOL. kV", "PESO TOTAL (TAKEOFF)"];
/** Colunas de cabo visíveis na tela (pedido do MARLON, 20/12/2026: "conforme o Excel"). */
const TO_CABO_COLS = [["comp", "COMP. CIRC. (m)"], ["qcab", "QTD. CABOS (m)"], ["tensao", "TENSÃO (V)"], ["ncab", "Nº DE CABOS"], ["ncond", "Nº DE COND."], ["secao", "SEÇÃO (mm²)"], ["isot", "ISOL. TIPO"], ["isokv", "ISOL. kV"]];
const toSoAlnum = x => toNorm(x).replace(/[^A-Z0-9]/g, "");
/** Rótulo guardado no item para a coluna de cabo (a planilha pode ter espaços a mais ou "À BOBINA" no fim); sem ele, o rótulo padrão. */
function toCaboRot(it, k) {
  const rot = TO_CABO_COLS.find(c => c[0] === k)[1], alvo = toSoAlnum(rot), ap = TO_CABO_APELIDOS[k] || [];
  return Object.keys(it.c || {}).find(x => { const so = toSoAlnum(x); return so.startsWith(alvo) || ap.includes(so); }) || rot;
}
/**
 * Nomes curtos que a importação guardou de planilhas com cabeçalho em duas linhas ("COND.", "COMP.", "QTDE TOTAL (M)").
 * Os nomes certos são os do Excel (MARLON, 20/12/2026): Nº DE COND., COMP. CIRC. (m), QTD. CABOS (m).
 */
const TO_CABO_APELIDOS = { comp: ["COMP", "COMPCIRC", "CIRCM", "COMPCIRCUITO"], ncond: ["COND", "NCOND", "CONDUTORES", "NDECONDUTORES"], qcab: ["QTDETOTALM", "QTDETOTAL", "QTDCABOS", "QTDECABOSM"], tensao: ["V", "TENSAO", "TENSAOKV"] };
/** Rótulo certo (do Excel) para uma coluna de cabo com nome curto; outros rótulos voltam iguais. */
function toRotCabo(rot) {
  const so = toSoAlnum(rot), k = Object.keys(TO_CABO_APELIDOS).find(x => TO_CABO_APELIDOS[x].includes(so));
  if (k) return TO_CABO_COLS.find(c => c[0] === k)[1];
  const cb = TO_CABO_COLS.find(([, t]) => so.startsWith(toSoAlnum(t))); // "SEÇÃO (MM2)", "ISOL. KV", "COMP. CIRC.  (m)" → nome do Excel
  return cb ? cb[1] : rot;
}
function toCaboVal(it, k) {
  const v = it.c?.[toCaboRot(it, k)];
  if ((v == null || v === "") && k === "qcab" && it.qtd != null && it.qtd !== "") return it.qtd; // QTDE TOTAL (M) importada vai no campo qtd
  return v ?? "";
}
const TO_CHAVES_NUM = new Set(["qtd", "base", "pecas", "pu", "ih", "ant", "med"]);
const toChaveCol = rot => (typeof TO_CAMPOS !== "undefined" ? TO_CAMPOS : {})[toNorm(rot)] || null;
/**
 * Colunas da aba da PQ [{ rot, lado }] ("a" = antes do critério, "d" = depois, como QTDE ANTERIOR/VALOR MEDIDO/OBS):
 * as que a importação guardou (cfg.colunas) ou as padrão. Garante PESO TOTAL (TAKEOFF) e, nos cabos, os campos de cabo.
 */
/** Colunas da planilha que o MARLON mandou tirar da tela e do Excel (20/12/2026: PERCURSO, REAL LEVANTADO NA PROG., ITEM SGC; 21/12: ID ESCL. CABOS). O dado continua no item. */
const TO_COLS_RETIRADAS = ["PERCURSO", "REAL LEVANTADO NA PROG.", "ITEM SGC", "ID ESCL. CABOS"];
function toColunasPq(pq, cfg) {
  const salvas = cfg?.colunas?.[pq.k], lados = cfg?.lados?.[pq.k];
  let l = salvas?.length ? salvas.map((rot, i) => ({ rot: rot == null ? "" : String(rot).trim(), lado: lados?.[i] || null })).filter(c => c.rot)
    : TO_COLS_PADRAO[pq.regra === "cabos" ? "cabos" : pq.regra === "pecas" ? "pecas" : ["infra", "ilum", "cabosforn"].includes(pq.k) ? "metro" : "outros"].map(rot => ({ rot, lado: "a" }));
  l = l.filter(c => !TO_COLS_RETIRADAS.some(r => toSoAlnum(r) === toSoAlnum(c.rot)));
  const vistos = new Set(); l = l.filter(c => { const n = toNorm(c.rot); if (vistos.has(n)) return false; vistos.add(n); return true; });
  // Sem a posição gravada (importações antigas): o que vem depois de QTDE ANTERIOR / VALOR MEDIDO / OBS fica depois do critério.
  let depois = false;
  l.forEach(c => { if (c.lado) return; if (["QTDE ANTERIOR", "VALOR MEDIDO", "OBS"].includes(toNorm(c.rot))) depois = true; c.lado = depois ? "d" : "a"; });
  const tem = re => l.some(c => re.test(toNorm(c.rot)));
  const por = (rot, antesDe) => { const i = antesDe ? l.findIndex(c => antesDe.test(toNorm(c.rot))) : -1; const c = { rot, lado: "a" }; if (i >= 0) l.splice(i, 0, c); else { const k = l.findIndex(x => x.lado === "d"); k >= 0 ? l.splice(k, 0, c) : l.push(c); } };
  if (!tem(/^ITEM PQ \(TAC1\)$/)) l.unshift({ rot: "ITEM PQ (TAC1)", lado: "a" });
  if (pq.regra === "cabos") {
    l = l.filter(c => toNorm(c.rot) !== "DESCRICAO");
    l.forEach(c => { c.rot = toRotCabo(c.rot); });
    const vc = new Set(); l = l.filter(c => { const n = toNorm(c.rot); if (vc.has(n)) return false; vc.add(n); return true; });
    const so = x => toNorm(x).replace(/[^A-Z0-9]/g, ""), igual = (a, b) => a === b || (b.length >= 7 && a.slice(0, 7) === b.slice(0, 7));
    // Campo de cabo que falta entra antes do próximo campo de cabo que a aba tem (ordem do Excel), senão antes de UND.
    TO_COLS_CABO.forEach((rot, i) => {
      if (l.some(c => igual(so(c.rot), so(rot)))) return;
      const prox = TO_COLS_CABO.slice(i + 1).find(r => l.some(c => igual(so(c.rot), so(r))));
      if (prox) { const j = l.findIndex(c => igual(so(c.rot), so(prox))); l.splice(j, 0, { rot, lado: l[j].lado || "a" }); } else por(rot, /^UND/);
    });
  }
  if (pq.regra === "pecas" && !tem(/^QTD\. PC\/UNID\.$/)) por("QTD. PC/UNID.", /^PESO TOTAL/);
  if (!tem(/^PESO TOTAL \(TAKEOFF\)$/)) por("PESO TOTAL (TAKEOFF)", /^INDICE/);
  return l;
}
/** Valor de uma coluna da planilha no item (campo do sistema ou a coluna guardada com o rótulo em it.c). */
/**
 * TIPO II e TIPO III dos cabos são automáticos (MARLON, 20/12/2026), como no Excel:
 * TIPO II = Nº DE CABOS x Nº DE COND. x #SEÇÃO mm² (ex. 1x3x#1,5mm²); TIPO III = ISOL. TIPO + ISOL. kV (ex. PVC 0,6/1).
 * Faltando uma das partes, vale o que estiver gravado no item.
 */
function toTipoAuto(it, ch) {
  if (toPq(it.pq)?.regra !== "cabos") return "";
  const v = k => { const x = toCaboVal(it, k); return x == null ? "" : typeof x === "number" ? String(Math.round(x * 1e4) / 1e4).replace(".", ",") : String(x).trim(); };
  if (ch === "tipo2") { const a = v("ncab"), b = v("ncond"), c = v("secao").replace(/\s*mm[²2]?$/i, ""); return a && b && c ? `${a}x${b}x#${c}mm²` : ""; }
  if (ch === "tipo3") { const a = v("isot"), b = v("isokv"); return a && b ? `${a} ${b}` : ""; }
  return "";
}
function toValorCol(it, rot) {
  const ch = toChaveCol(rot); if (ch === "tipo2" || ch === "tipo3") { const a = toTipoAuto(it, ch); if (a) return a; }
  if (it.c && Object.prototype.hasOwnProperty.call(it.c, rot)) return it.c[rot];
  const cb = TO_CABO_COLS.find(([, t]) => toSoAlnum(rot).startsWith(toSoAlnum(t))); if (cb) return toCaboVal(it, cb[0]);
  const k = toChaveCol(rot); if (!k) return "";
  if (k === "elev") return toElev(it);
  if (k === "ih") return Number(it.ih) || it.ctl?.ic || "";
  return it[k] ?? "";
}
/** Preenche o item com os valores por rótulo (na ordem das colunas: o 1º rótulo de cada campo vai no campo, os repetidos em it.c). */
function toPreencherCols(it, valores, cols) {
  const usados = new Set();
  cols.forEach(({ rot }) => {
    if (!(rot in valores)) return;
    let v = valores[rot]; const k = toChaveCol(rot);
    const n = pgNumTo(v);
    if (k && !usados.has(k)) { usados.add(k); it[k] = TO_CHAVES_NUM.has(k) ? (Number.isFinite(n) ? n : 0) : String(v ?? "").trim(); if (it[k] === "" && !TO_CHAVES_NUM.has(k)) delete it[k]; }
    else { const t = String(v ?? "").trim(); if (t === "") { if (it.c) delete it.c[rot]; return; } (it.c = it.c || {})[rot] = Number.isFinite(n) && /^[\d.,\s-]+$/.test(t) ? n : t; }
  });
  // Quantidade real: PESO TOTAL (TAKEOFF); sem ela, QTDE TOTAL (M) / QUANT. PEÇAS × PESO UNITÁRIO / QUANT. PEÇAS.
  if (!(Number(it.base) > 0)) it.base = Number(it.qtd) && Number(it.pu) && it.pq !== "cabos" ? Math.round(it.qtd * it.pu * 1e6) / 1e6 : Number(it.qtd) || Number(it.base) || 0;
  if (it.qtd == null) it.qtd = it.base;
  return it;
}
/** Número digitado ou colado ("1.234,56" ou "12.5"); vazio/inválido → NaN. */
function pgNumTo(v) { const n = typeof pgNum === "function" ? pgNum(v) : Number(String(v).replace(",", ".")); return n == null ? NaN : n; }
const toCampoNum = rot => /^(QTD|QTDE|QUANT|COMP|N. DE|PESO|INDICE|SECAO|VALOR)/.test(toNorm(rot));
/** Próximo ID livre da PQ (sigla-N0001...). */
function toProxId(pq, reservados) {
  const t = toDados(); let n = t.itens.filter(i => i.pq === pq.k).length + 1, id;
  do { id = `${pq.sigla}-N${String(n++).padStart(4, "0")}`; } while (t.idx.has(id) || reservados?.has(id) || (t.cfg.excl || []).includes(id));
  return id;
}
/** Grava itens novos (um ou muitos de uma vez) e tira da lista de excluídos os IDs que voltaram. */
async function toGravarNovos(novos) {
  const t = toDados(), ids = new Set(novos.map(i => i.id)), excl = (t.cfg.excl || []).filter(x => !ids.has(x)), regs = novos.map(toReg);
  if (excl.length !== (t.cfg.excl || []).length) regs.push({ id: "cfg", tipo: "cfg", pq: "cfg", dados: { ...t.cfg, excl }, atualizado_em: new Date().toISOString() });
  if (!(await gravarTo(regs))) return false;
  t.cfg = { ...t.cfg, excl }; toTrocar(novos); return true;
}

// ---- Item novo (administrador): o formulário tem os campos da aba da PQ aberta (cabos: comprimento, nº de cabos, condutores, seção...)
function toNovoItem() {
  const pq = toPq(toF().pq); if (!pq || !toPodeAdm()) return;
  const t = toDados(), its = t.itens.filter(i => i.pq === pq.k), und = toUnd(pq);
  const cols = toColunasPq(pq, t.cfg).filter(c => !["ID UNICO", "QTDE ANTERIOR", "VALOR MEDIDO"].includes(toNorm(c.rot)));
  const lista = rot => { const k = toChaveCol(rot); if (!/^(ITEM PQ|AREA|LOCAL|SUB AREA|LOCALIZACAO|TIPO|UND|SECAO|N. DE)/.test(toNorm(rot))) return ""; return [...new Set(its.map(i => String(toValorCol(i, rot) ?? "")).filter(Boolean))].slice(0, 300); };
  const campo = (c, i) => {
    const n = toNorm(c.rot), obrig = pq.regra === "cabos" ? toSoAlnum(c.rot) === toSoAlnum("QTD. CABOS (m)") : n === "PESO TOTAL (TAKEOFF)", num = toCampoNum(c.rot) && !/^SECAO/.test(n), op = lista(c.rot);
    const pad = n === "UND." ? und : n === "AREA" ? its[0]?.area || "" : "";
    return `<label class="${n === "DESCRICAO" || n === "OBS" ? "to-nv-largo" : ""}">${esc(c.rot)}${obrig ? " *" : ""}${obrig ? `<small>quantidade real do item</small>` : ""}
      ${n === "OBS" || n === "DESCRICAO" ? `<textarea id="toNC_${i}" rows="2"></textarea>` : `<input id="toNC_${i}" ${num ? 'inputmode="decimal"' : ""} value="${esc(pad)}" ${op ? `list="toNL_${i}"` : ""}>`}
      ${op ? `<datalist id="toNL_${i}">${op.map(o => `<option value="${esc(o)}">`).join("")}</datalist>` : ""}</label>`;
  };
  dialogo(`Novo item · ${esc(pq.sigla)} · ${esc(pq.aba)}`, `
    <p class="mudo" style="margin:0 0 8px">Os campos são os da aba "${esc(pq.aba)}" da planilha${pq.regra === "cabos" ? " (cabo não tem descrição: ela sai do tipo, seção e pontas)" : ""}. A quantidade que vale no avanço é o <b>PESO TOTAL (TAKEOFF)</b>.</p>
    <div class="to-nv-grade"><label>ID único<input id="toNId" value="${esc(toProxId(pq))}"></label>${cols.map(campo).join("")}</div>`,
    [{ texto: "Cancelar" }, { texto: "Criar", classe: "primario", acao: () => {
      const id = val("toNId").trim();
      if (!id || t.idx.has(id)) { aviso("Informe um ID único que ainda não exista."); return false; }
      const valores = {}; cols.forEach((c, i) => { const v = val("toNC_" + i); if (String(v).trim() !== "") valores[c.rot] = v; });
      const it = toPreencherCols({ id, pq: pq.k, n: Math.max(0, ...its.map(i => i.n || 0)) + 1, e: {}, hist: [{ em: hoje(), por: toEu(), txt: "Item criado no sistema" }] }, valores, cols);
      toBaseCabo(it);
      if (!(Number(it.base) > 0)) { aviso(pq.regra === "cabos" ? "Informe a QTD. CABOS (m): ela preenche o PESO TOTAL (TAKEOFF), a quantidade real do cabo." : "Informe o PESO TOTAL (TAKEOFF): é a quantidade real do item."); return false; }
      if (pq.regra === "pecas" && !(Number(it.pecas) > 0)) { aviso("Informe a QTD. PC/UNID. (a montagem é lançada em peças)."); return false; }
      toGravarNovos([it]).then(ok => { if (ok) { desenhar(); aviso("Item criado."); } });
    } }]);
  document.getElementById("dlg")?.classList.add("largo");
}

// ---- Excluir itens (administrador, pedido do MARLON 17/12/2026)
// Apaga o registro do item em takeoff_itens (policy "apagar" = só admin) e guarda o ID em cfg.excl,
// para a próxima "Importar planilha" não trazer o item de volta (criar de novo com o mesmo ID pelo ＋ Item libera).
function toExcluirItens(ids) {
  const t = toDados(), l = ids.map(id => t.idx.get(id)).filter(Boolean); if (!l.length || !toPodeAdm()) return;
  const comAvanco = l.filter(it => toCalc(it).acm > 0).length;
  dialogo(l.length === 1 ? "Excluir item do Take Off" : `Excluir ${l.length} itens do Take Off`, `
    <p>${l.length === 1 ? `O item <b class="mono">${esc(l[0].id)}</b>${l[0].tag ? ` (${esc(l[0].tag)})` : ""} sai` : `Os <b>${l.length}</b> itens marcados saem`} do Take Off, do avanço, dos Ativos e das exportações.</p>
    ${l.length > 1 ? `<p class="mudo mono" style="max-height:120px;overflow:auto">${l.slice(0, 200).map(it => esc(it.id)).join(", ")}${l.length > 200 ? "…" : ""}</p>` : ""}
    ${comAvanco ? `<div class="to-alerta">⚠ ${comAvanco === 1 && l.length === 1 ? "Este item já tem" : `${comAvanco} deles já têm`} avanço lançado, que também será apagado.</div>` : ""}
    <p class="mudo">Não dá para desfazer. Ao importar a planilha de novo, os itens excluídos continuam fora.</p>`,
    [{ texto: "Cancelar" }, { texto: l.length === 1 ? "Excluir" : `Excluir ${l.length} itens`, classe: "perigo", acao: () => { toApagarItens(l.map(it => it.id)); } }]);
}
async function toApagarItens(ids) {
  const t = toDados();
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await sb.from("takeoff_itens").delete().in("id", ids.slice(i, i + 200).map(id => "i:" + id));
    if (error) { aviso("Não excluiu: " + traduzir(error.message)); return false; }
  }
  const excl = [...new Set([...(t.cfg.excl || []), ...ids])];
  await gravarTo([{ id: "cfg", tipo: "cfg", pq: "cfg", dados: { ...t.cfg, excl }, atualizado_em: new Date().toISOString() }], true);
  const fora = new Set(ids); t.cfg = { ...t.cfg, excl };
  t.itens = t.itens.filter(it => !fora.has(it.id)); ids.forEach(id => t.idx.delete(id));
  if (estado.toSel) ids.forEach(id => estado.toSel.delete(id));
  desenhar(); aviso(ids.length === 1 ? `Item ${ids[0]} excluído.` : `${ids.length} itens excluídos.`);
  return true;
}

// ---- Itens fora do escopo
function telaToFora(seg) {
  const t = toDados(), l = t.fora.slice().sort((a, b) => String(b.d || "").localeCompare(String(a.d || ""))), pode = toPodeLancar();
  const html = toAvisoBanco() + seg + `<div class="cartao to-critbox"><b>Itens fora do escopo:</b> serviços executados que não estão na PQ. Não entram no avanço nem no valor; ficam registrados para pleito/aditivo.</div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab to-tab"><thead><tr><th>Local</th><th>Desenho</th><th>Tipo</th><th>Elevação</th><th>Descrição</th><th>Qtde executada</th><th>Data</th>${pode ? "<th></th>" : ""}</tr></thead>
    <tbody>${l.map(x => `<tr><td>${esc(x.local || "")}</td><td class="mono">${esc(x.des || x.lm || "")}</td><td>${esc(x.tipo || "")}</td><td>${esc(x.elev || "")}</td><td class="to-desc">${esc(x.desc || "")}</td><td class="num">${toQ(x.q)}</td><td>${dataBR(x.d)}</td>
      ${pode ? `<td class="wla-bts"><button class="bt-ic" onclick="toEditarFora('${esc(x.id)}')">✏️</button></td>` : ""}</tr>`).join("") || `<tr><td colspan="8" class="mudo">Nenhum item fora do escopo.</td></tr>`}</tbody></table></div></div>`;
  return { titulo: "Take Off · Fora do escopo", sub: "Serviços feitos fora da PQ.", acoes: toBtsTopo() + (pode ? `<button class="primario" onclick="toEditarFora()">＋ Item fora do escopo</button>` : "") + toBtPdf(), html };
}
function toEditarFora(id) {
  const x = id ? toDados().fora.find(f => f.id === id) : {};
  dialogo(id ? "Item fora do escopo" : "Novo item fora do escopo", `
    <div class="linha-campos"><label>Local<input id="toFLocal" value="${esc(x.local || "")}"></label><label>Desenho<input id="toFDes" value="${esc(x.des || "")}"></label></div>
    <div class="linha-campos"><label>Tipo<input id="toFTipo" value="${esc(x.tipo || "")}" placeholder="Ex.: LEITO"></label><label>Elevação<input id="toFElev" value="${esc(x.elev || "")}"></label></div>
    <label>Descrição *<textarea id="toFDesc" rows="2">${esc(x.desc || "")}</textarea></label>
    <div class="linha-campos"><label>Qtde executada<input type="number" step="any" id="toFQ" value="${x.q ?? ""}"></label><label>Data execução<input type="date" id="toFD" value="${esc(x.d || hoje())}"></label></div>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const desc = val("toFDesc").trim(); if (!desc) { aviso("Descreva o serviço."); return false; }
      const d = { ...x, local: val("toFLocal").trim(), des: val("toFDes").trim(), tipo: val("toFTipo").trim(), elev: val("toFElev").trim(), desc, q: Number(val("toFQ")) || 0, d: val("toFD") };
      const nid = id || "FE-" + novoId().slice(0, 8); delete d.id;
      gravarTo([{ id: "fe:" + nid, tipo: "fora", pq: "fora", dados: d, atualizado_em: new Date().toISOString() }]).then(ok => {
        if (!ok) return; const t = toDados(); t.fora = t.fora.filter(f => f.id !== nid).concat([{ ...d, id: nid }]); desenhar(); aviso("Salvo.");
      });
    } }]);
}

// ---- Tela 3: PQ contratual × take-off
function telaToPq() {
  const t = toDados(), f = (estado.toPqF = estado.toPqF || { so: "com", lim: 400 });
  if (!t.pq.linhas?.length) return { titulo: "Take Off · PQ × take-off", sub: "", acoes: toBtsTopo(), html: toAvisoBanco() + vazio("Nenhuma PQ no Mapa de Suprimentos", "O Take Off usa a PQ anexada em <b>Suprimentos › PQ</b>. Importe a PQ lá (Importar PQ / Mapa) e ela aparece aqui.") };
  // Soma do take-off por item da PQ (ITEM PQ TAC3), também nos itens-pai (5.7.1 soma 5.7.1.2.15...).
  const porItem = new Map(), soma = (k, it) => { const x = porItem.get(k) || { base: 0, acm: 0, va: 0, n: 0, und: new Set() }; const c = toCalc(it); x.base += c.base; x.acm += c.acm; x.va += c.va; x.n++; if (it.und) x.und.add(it.und); porItem.set(k, x); };
  t.itens.forEach(it => { const k = String(it.pq3 || "").trim(); if (!k || !t.pqIdx.has(k)) return; soma(k, it); const p = k.split("."); for (let i = p.length - 1; i > 0; i--) soma(p.slice(0, i).join(".") + "#", it); });
  const q = ""; // busca agora no menu de cada coluna (26/11/2026)
  let l = t.pq.linhas.map(r => ({ r, to: porItem.get(r.item), toG: porItem.get(r.item + "#"), folha: !!r.und }));
  if (f.so === "com") l = l.filter(x => x.to || x.toG);
  if (f.so === "estouro") l = l.filter(x => x.to && x.folha && x.to.base > (x.r.qt || 0) + 1e-6);
  if (q) l = l.filter(x => normItem([x.r.item, x.r.desc, x.r.crit, x.r.ativo].join(" ")).includes(q));
  const vis = l.slice(0, f.lim);
  const linha = x => { const r = x.r, nv = r.item.split(".").length, to = x.to, sal = to ? (r.qt || 0) - to.base : null, g = !x.folha;
    return `<tr class="${g ? "wla-res" : ""}" ${toPodeAdm() ? `data-id="${esc(r.item)}"` : ""}><td class="mono" style="padding-left:${6 + (nv - 1) * 10}px">${esc(r.item)}</td><td class="to-desc">${esc(r.desc || "")}${r.ativo ? `<small>${esc(r.ativo)}</small>` : ""}</td><td>${esc(r.und || "")}</td><td class="mono">${esc(x.folha ? r.crit || "" : "")}</td>
      <td class="num">${x.folha ? toQ(r.qt) : ""}</td><td class="num">${x.folha && r.usa ? toR$(r.usa) : ""}</td><td class="num">${r.tt ? toR$k(r.tt) : ""}</td><td class="num">${x.folha && r.q1 ? toQ(r.q1) : ""}</td>
      <td class="num">${to ? toQ(to.base) : x.toG ? `<span class="mudo">${numInt(x.toG.n)} itens</span>` : ""}</td><td class="num">${to ? toQ(to.acm) : ""}</td><td class="num">${to?.base ? toPct(to.acm / to.base) : x.toG?.base && g ? toR$k(x.toG.va) : ""}</td>
      <td class="num ${sal != null && sal < -1e-6 ? "ruim" : ""}">${sal != null ? toQ(sal) : ""}</td></tr>`; };
  const seg = segmentado([["com", "Com take-off"], ["estouro", "Take-off acima da PQ"], ["todos", "PQ inteira"]], f.so, "toPqSo");
  const cab = t.pq.cab || {};
  const html = toAvisoBanco() + `<div class="wla-filtros cartao">${seg}<span class="mudo">${numInt(l.length)} linha(s) · PQ do Mapa de Suprimentos ${esc(cab.vale || "")} rev. ${esc(cab.rev || "")} · ${(n => `${numInt(n)} de ${numInt(t.itens.length)} itens do take-off ligados a um item da PQ`)(t.itens.filter(it => t.pqIdx.has(String(it.pq3 || "").trim())).length)}</span></div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab to-tab"><thead><tr><th>Item</th><th>Descrição</th><th>Und</th><th>Critério (CMS)</th><th>Qtd contrato + TACs</th><th>Unit. s/ adm</th><th>Total</th><th>Contrato<small>sem TACs</small></th>
      <th>Take-off<small>levantado</small></th><th>QTDE ACM<small>take-off</small></th><th>%</th><th>Saldo PQ<small>contrato − take-off</small></th></tr></thead>
    <tbody>${vis.map(linha).join("") || `<tr><td colspan="12" class="mudo">Nada com esse filtro.</td></tr>`}</tbody></table>
    ${l.length > vis.length ? `<button class="bt-sec to-mais" onclick="estado.toPqF.lim=1e9;desenhar()">Mostrar todas as linhas (${numInt(l.length - vis.length)} restantes)</button>` : ""}</div></div>`;
  return { titulo: "Take Off · PQ contratual × take-off", sub: "Quantidades e preços da PQ do Mapa de Suprimentos (a única PQ do sistema) ao lado do que foi levantado e executado no take-off. Saldo negativo = take-off acima da PQ (avaliar aditivo). Para trocar ou revisar a PQ, use Suprimentos › PQ.",
    acoes: `<button class="bt-sec" onclick="toCarregar(true)" title="Buscar de novo no servidor">⟳</button><button class="bt-sec" onclick="estado.aba='suppq';abrirFerramenta('suprimentos')">Abrir a PQ no Suprimentos</button>`, html };
}
function toPqSo(k) { estado.toPqF.so = k; estado.toPqF.lim = 400; desenhar(); }

// ---- Tela 4: Painel
/** Semana do Excel (WEEKNUM tipo 1, a semana começa no domingo), a mesma da planilha. */
function toSemana(iso) { const d = new Date(iso + "T12:00:00"), j = new Date(d.getFullYear(), 0, 1, 12); return Math.floor((Math.round((d - j) / 864e5) + j.getDay()) / 7) + 1; }
function toPorGrupo(itens) {
  const m = {};
  for (const it of itens) { const g = toGrupo(it) || "(sem grupo)", c = toCalc(it), x = m[g] = m[g] || { tot: 0, acm: 0, exe: 0, hh: 0, hhg: 0, va: 0, vt: 0 }; x.tot += c.base; x.acm += c.acm; x.exe += c.exe; x.hh += c.hh; x.hhg += c.hhg; x.va += c.va; x.vt += c.vt; }
  return m;
}
function telaToPainel() {
  const t = toDados();
  if (!t.itens.length) return { titulo: "Take Off · Painel", sub: "", acoes: toBtsTopo(), html: toAvisoBanco() + toSemDados() };
  const g = toPorGrupo(t.itens), grupos = Object.keys(g).sort((a, b) => a.localeCompare(b, "pt-BR")), sems = t.semanas.filter(s => s.grupos), ult = sems[sems.length - 1];
  const tabG = `<table class="wla-tab to-tab"><thead><tr><th>Grupo</th><th>Quantidade total<small>take-off</small></th><th>QTDE ACM<small>ponderada</small></th><th>Executada<small>sem ponderação</small></th><th>% ponderado</th>
    ${ult ? `<th>Realizado desde S${ult.sem}<small>ponderado</small></th>` : ""}<th>HH ganho</th></tr></thead><tbody>${grupos.map(k => { const x = g[k], a = ult?.grupos?.[k];
      return `<tr><td><b>${esc(k)}</b></td><td class="num">${toQ(x.tot, 0)}</td><td class="num">${toQ(x.acm, 1)}</td><td class="num">${toQ(x.exe, 1)}</td><td class="num">${toPct(x.tot ? x.acm / x.tot : 0)}</td>
        ${ult ? `<td class="num ${a && x.acm - a.acm < 0 ? "ruim" : ""}">${a ? toQ(x.acm - a.acm, 1) : "—"}</td>` : ""}<td class="num">${num(x.hhg, 0)} / ${num(x.hh, 0)}</td></tr>`; }).join("")}</tbody></table>`;
  // Por local (como a BASE CRON.): % ponderado pelo HH de cada item.
  const pl = {}; t.itens.forEach(it => { const k = it.local || it.localiz || "(sem local)", c = toCalc(it), x = pl[k] = pl[k] || { hh: 0, hhg: 0, n: 0 }; x.hh += c.hh; x.hhg += c.hhg; x.n++; });
  const locais = Object.entries(pl).filter(([, x]) => x.hh > 0).sort((a, b) => b[1].hh - a[1].hh).slice(0, 25);
  const barrasLocal = `<div class="gl-barras">${locais.map(([k, x]) => `<div class="gl-linha"><span class="gl-rot" title="${esc(k)}">${esc(k)}</span><span class="gl-trilho"><i style="width:${Math.max(2, x.hhg / x.hh * 100)}%;background:#3949AB"></i></span><b class="gl-val">${toPct(x.hhg / x.hh)}<small>${num(x.hh, 0)} HH</small></b></div>`).join("")}</div>`;
  // Semana a semana (aba QUANTIDADES da planilha + semanas fechadas no sistema): % ponderado de cada grupo.
  const tabS = sems.length ? `<table class="wla-tab to-tab"><thead><tr><th>Grupo</th>${sems.map(s => `<th>S${s.sem}<small>${s.origem === "planilha" ? "planilha" : dataBR(s.data)}</small></th>`).join("")}<th>Agora</th></tr></thead>
    <tbody>${grupos.map(k => `<tr><td><b>${esc(k)}</b></td>${sems.map(s => { const a = s.grupos?.[k]; return `<td class="num">${a?.tot ? toPct(a.acm / a.tot) : "—"}</td>`; }).join("")}<td class="num"><b>${toPct(g[k].tot ? g[k].acm / g[k].tot : 0)}</b></td></tr>`).join("")}</tbody></table>`
    : `<p class="mudo">Nenhuma semana fechada ainda. O administrador fecha a semana no Resumo (guarda a foto do avanço para comparar).</p>`;
  const porPq = TO_PQS.map(p => ({ p, s: toSoma(t.itens.filter(i => i.pq === p.k)) })).filter(x => x.s.n);
  const html = toAvisoBanco() + `<div class="gl-grade">
    <div class="to-largo">${cartaoGraf("Avanço por grupo", "Mesma visão da aba QUANTIDADES: total do take-off, quantidade ponderada pelo critério e executada sem ponderação.", `<div class="to-rol-p">${tabG}</div>`)}</div>
    ${cartaoGraf("Avanço físico por PQ", "Ponderado pela quantidade de cada PQ (critério dela).", `<div class="gl-barras">${porPq.map(({ p, s }) => `<div class="gl-linha"><span class="gl-rot">${esc(p.sigla)} · ${esc(p.nome)}</span><span class="gl-trilho"><i style="width:${Math.max(2, s.pct * 100)}%;background:#1762FD"></i></span><b class="gl-val">${toPct(s.pct)}</b></div>`).join("")}</div>`)}
    ${cartaoGraf("Avanço por local (ponderado por HH)", "Como a aba BASE CRON.: HH ganho ÷ HH do local. Os 25 locais com mais HH.", barrasLocal)}
    ${cartaoGraf("Semana a semana", "% ponderado de cada grupo em cada semana fechada.", `<div class="to-rol-p">${tabS}</div>`)}
    ${cartaoGraf("Financeiro por PQ", `Valores no ${toTac()}.`, `<div class="gl-barras">${porPq.filter(x => x.s.vt).map(({ p, s }) => `<div class="gl-linha"><span class="gl-rot">${esc(p.sigla)}</span><span class="gl-trilho"><i style="width:${Math.max(2, s.pctF * 100)}%;background:#00A86B"></i></span><b class="gl-val">${toR$k(s.va)}<small>${toPct(s.pctF)}</small></b></div>`).join("")}</div>`)}
  </div>`;
  return { titulo: "Take Off · Painel", sub: "Avanço por grupo, PQ, local e semana.", acoes: toBtsTopo() + (toPodeAdm() ? `<button class="bt-sec" onclick="toFecharSemana()">Fechar semana</button>` : "") + `<button class="bt-sec" onclick="toExportar()">⭳ Excel</button>`, html };
}

// ---- Tela 5: Conferência
/** O que foi visto nas fórmulas da planilha SEM 47 (não muda o critério; são pontos para corrigir na planilha). */
const TO_NOTAS_PLANILHA = [
  ["VALOR TOTAL ITEM com TAC3", "Em CABOS FORN., INFRA FORN., INFRA, EQUIP. - 1, EQUIP. - 4 e EQUIP. SPCI a fórmula só olha TAC1 e TAC2. Com o TAC vigente = TAC3 o valor do item fica R$ 0,00. No sistema o TAC vigente vale para todas as PQs."],
  ["ILUM. E FORÇA", "As fórmulas de valores apontam para outro arquivo ([3]ELÉTRICA - ILUMIN. E FORÇA) e várias colunas estão deslocadas (ex.: QTD ATUAL = AF − AG, % = AF ÷ U). O sistema recalcula pelo critério Montagem 90% + Complementação 10%."],
  ["EQUIP. - 3 (LUs e UHs)", "O critério tem 5 etapas (30% + 25% + 25% + 10% + 10% = 100%), mas a QTDE ACM da planilha só soma Posicionamento, Montagem do tubing e Testes (faltam Decapagem/flushing e Abastecimento). O sistema soma as 5 etapas."],
  ["INFRA FORN.", "A montagem é lançada em peças e a QTDE ACM da planilha fica em peças, mas o % divide pelo peso em metros (peça de 3 m): um item 100% montado aparece com 33%. O sistema usa o % da coluna do critério (peças executadas ÷ peças)."],
  ["LANÇ. CABOS", "A coluna INTERLIGAÇÃO mostra 50% com uma ponta, mas a QTDE ACM só conta interligação com as duas pontas (igual no sistema). Os pesos de interligação e testes estão trocados na fórmula, mas como os dois são 10% o resultado é o mesmo."],
  ["CONTROLE ELÉTRICO", "Para EQUIP.- 2 (SE), a QTDE ACM é buscada na coluna AA (peso da completação) em vez da AE (QTDE ACM)."],
  ["Valores por critério (R$)", "As colunas de R$ por etapa (MONTAGEM, LIGAÇÃO...) usam o preço do TAC2, não o do TAC vigente; a CONFERÊNCIA dá diferente do acumulado."],
  ["Executado acima da quantidade", "Na planilha, uma etapa lançada acima da quantidade (ex.: 50 m de 40 m) soma mais que o peso dela e o item chega a 100% sem as outras etapas. No sistema (regra de 22/11/2026) cada etapa conta no máximo o peso dela: o lançamento de cabos fica em 80% até a interligação e os testes serem lançados. O excesso aparece como alerta no item."],
  ["Células digitadas", "Algumas linhas têm a QTDE ACM digitada por cima da fórmula (ex.: 0 com etapas lançadas). Elas aparecem na lista abaixo."]
];
function telaToConf() {
  const t = toDados();
  if (!t.itens.length) return { titulo: "Take Off · Conferência", sub: "", acoes: toBtsTopo(), html: toAvisoBanco() + toSemDados() };
  const cfg = t.cfg, plan = cfg.plan || {};
  const linhasPQ = TO_PQS.map(p => { const its = t.itens.filter(i => i.pq === p.k); if (!its.length) return ""; const s = toSoma(its), pl = plan[p.k] || {};
    const difA = pl.acm != null && Math.abs(pl.acm - s.acm) > 0.01, difV = pl.vt != null && Math.abs(pl.vt - s.vt) > 1;
    return `<tr><td><b>${esc(p.sigla)}</b> ${esc(p.aba)}</td><td class="num">${numInt(its.length)}</td><td class="num ${difA ? "laranja" : ""}">${pl.acm != null ? toQ(pl.acm) : "—"}</td><td class="num">${toQ(s.acm)}</td>
      <td class="num ${difV ? "laranja" : ""}">${pl.vt != null ? toR$(pl.vt) : "—"}</td><td class="num">${toR$(s.vt)}</td><td class="num">${numInt(its.filter(i => !toCalc(i).unit).length)}</td><td class="num">${numInt(its.filter(i => i.xa).length)}</td></tr>`; }).join("");
  const xa = t.itens.filter(i => i.xa), semPreco = t.itens.filter(i => !toCalc(i).unit), alert = t.itens.filter(i => toAlertas(i).some(a => !/PQ|sem preço/.test(a)));
  const listaXa = xa.slice(0, 300).map(i => `<tr data-id="${esc(i.id)}" onclick="toEditar('${esc(i.id)}')"><td>${esc(toPq(i.pq)?.sigla || "")}</td><td class="mono">${esc(i.id)}</td><td class="num">${i.lin || ""}</td><td class="mono">${esc(i.tag || "")}</td>
    <td class="num">${toQ(i.xa.v)}</td><td class="mono to-f">${esc(i.xa.f)}</td><td class="num"><b>${toQ(toCalc(i).acm)}</b></td></tr>`).join("");
  const listaAl = alert.slice(0, 300).map(i => `<tr data-id="${esc(i.id)}" onclick="toEditar('${esc(i.id)}')"><td>${esc(toPq(i.pq)?.sigla || "")}</td><td class="mono">${esc(i.id)}</td><td class="mono">${esc(i.tag || "")}</td><td>${esc(toAlertas(i).filter(a => !/PQ|sem preço/.test(a)).join("; "))}</td></tr>`).join("");
  const contPq = {}; (t.pq.linhas || []).forEach(l => contPq[l.item] = (contPq[l.item] || 0) + 1);
  const repPq = Object.keys(contPq).filter(k => contPq[k] > 1);
  const semPorPq = TO_PQS.map(p => [p, semPreco.filter(i => i.pq === p.k)]).filter(([, l]) => l.length);
  const html = toAvisoBanco() + `<div class="cartao to-conf"><h3>Planilha × sistema, por PQ</h3><p class="mudo">O sistema calcula pelo critério de cada PQ. Onde a planilha dá diferente, é fórmula quebrada ou célula digitada (lista abaixo).</p>
    <div class="to-rol-p"><table class="wla-tab to-tab"><thead><tr><th>PQ (aba)</th><th>Itens</th><th>QTDE ACM<small>planilha</small></th><th>QTDE ACM<small>sistema</small></th><th>Valor total<small>planilha</small></th><th>Valor total<small>sistema (${esc(toTac())})</small></th><th>Sem preço<small>na PQ</small></th><th>Linhas<small>divergentes</small></th></tr></thead>
    <tbody>${linhasPQ}</tbody></table></div></div>
    <div class="cartao to-conf"><h3>O que foi visto nas fórmulas da planilha</h3><ul class="to-notas">${TO_NOTAS_PLANILHA.map(([k, v]) => `<li><b>${esc(k)}:</b> ${esc(v)}</li>`).join("")}</ul></div>
    <div class="cartao to-conf"><h3>Linhas em que a QTDE ACM da planilha difere do critério (${xa.length})</h3>
    ${xa.length ? `<div class="to-rol-p"><table class="wla-tab to-tab"><thead><tr><th>PQ</th><th>ID</th><th>Linha</th><th>TAG</th><th>Planilha</th><th>Fórmula / célula</th><th>Pelo critério</th></tr></thead><tbody>${listaXa}</tbody></table></div>` : `<p class="mudo">Nenhuma.</p>`}</div>
    <div class="cartao to-conf"><h3>Itens sem preço na PQ (${semPreco.length})</h3><p class="mudo">"Fora da PQ" ou item da PQ não encontrado na aba PQ TAC3: entram no avanço físico, mas com valor R$ 0,00.</p>
      <div class="to-chips-info">${semPorPq.map(([p, l]) => `<span><b>${esc(p.sigla)}</b> ${l.length}</span>`).join("")}</div>
      ${repPq.length ? `<p class="mudo" style="margin-top:10px">Itens repetidos na PQ (o preço vem do primeiro, como na planilha): ${esc(repPq.join(", "))}.</p>` : ""}</div>
    <div class="cartao to-conf"><h3>Alertas de lançamento (${alert.length})</h3>${alert.length ? `<div class="to-rol-p"><table class="wla-tab to-tab"><thead><tr><th>PQ</th><th>ID</th><th>TAG</th><th>Alerta</th></tr></thead><tbody>${listaAl}</tbody></table></div>` : `<p class="mudo">Nenhum.</p>`}</div>
    ${(cfg.avisos || []).length ? `<div class="cartao to-conf"><h3>Avisos da importação (${cfg.avisos.length})</h3><ul class="to-notas">${cfg.avisos.slice(0, 200).map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}`;
  return { titulo: "Take Off · Conferência", sub: "Diferenças entre a planilha e o critério de medição, itens sem preço e lançamentos com alerta.", acoes: toBtsTopo(), html };
}

// ---- Importar a planilha (administrador)
function toEscolherPlanilha() {
  if (!toPodeAdm()) return aviso("Só o administrador carrega a planilha do Take Off.");
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda não carregou. Tente de novo em instantes.");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xlsm,.xls";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    aviso("Lendo a planilha…");
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellFormula: true, cellDates: true, cellStyles: false });
      toPreviaImportacao(toLerPlanilha(XLSX, wb), f.name);
    } catch (e) { aviso("Não consegui ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}
function toPreviaImportacao(r, arquivo) {
  const t = toDados(), existe = t.itens.length > 0, excl = new Set(t.cfg.excl || []), nExcl = r.itens.filter(i => excl.has(i.id)).length, novos = r.itens.filter(i => !t.idx.has(i.id) && !excl.has(i.id)).length;
  const porPq = TO_PQS.map(p => { const l = r.itens.filter(i => i.pq === p.k); return l.length ? `<tr><td><b>${esc(p.sigla)}</b> ${esc(p.aba)}</td><td class="num">${l.length}</td><td>${p.etapas.map(e => `${esc(e.nome)} ${num(e.peso * 100, 0)}%`).join(" + ")}</td><td class="num">${(r.pesos[p.k] || []).map(x => num(x * 100, 0) + "%").join(" / ")}</td></tr>` : ""; }).join("");
  estado.toImp = { r, arquivo };
  dialogo("Carregar a planilha do Take Off", `
    <p><b>${esc(arquivo)}</b>: ${numInt(r.itens.length)} itens em ${TO_PQS.filter(p => r.itens.some(i => i.pq === p.k)).length} PQs (os preços vêm da PQ do Mapa de Suprimentos), ${r.fora.length} item(ns) fora do escopo, ${r.semanas.length} semana(s) da aba QUANTIDADES${r.hist?.length ? `, ${r.hist.length} semana(s) do HISTÓRICO AVANÇO` : ""}.</p>
    <table class="wla-tab to-tab"><thead><tr><th>PQ</th><th>Itens</th><th>Critério (fixo)</th><th>Pesos na planilha</th></tr></thead><tbody>${porPq}</tbody></table>
    ${r.avisos.length ? `<details class="to-det"><summary>${r.avisos.length} aviso(s) da leitura</summary><ul class="to-notas">${r.avisos.slice(0, 80).map(a => `<li>${esc(a)}</li>`).join("")}</ul></details>` : ""}
    ${existe ? `<label class="to-chk"><input type="radio" name="toModo" value="tudo" checked> Usar os avanços da planilha (substitui os lançados no sistema nos itens que vierem nela)</label>
      <label class="to-chk"><input type="radio" name="toModo" value="manter"> Manter os avanços já lançados no sistema; da planilha só itens novos (${novos}), quantidades e dados</label>` : ""}
    ${nExcl ? `<p class="mudo">${numInt(nExcl)} item(ns) da planilha foram excluídos no sistema e não serão carregados.</p>` : ""}
    <p class="mudo">Os critérios de medição não mudam: a planilha só traz quantidades, etapas executadas, datas, preços e valores medidos.</p>`,
    [{ texto: "Cancelar" }, { texto: "Carregar", classe: "primario", acao: () => { toImportar(document.querySelector('input[name="toModo"]:checked')?.value || "tudo"); } }]);
  document.getElementById("dlg").classList.add("largo");
}
async function toImportar(modo) {
  const { r, arquivo } = estado.toImp || {}; if (!r) return;
  const t = toDados(), agora = new Date().toISOString(), eu = toEu();
  const excl = new Set(t.cfg.excl || []);
  const itens = r.itens.filter(it => !excl.has(it.id)).map(it => {
    const { lin, ...x } = it, velho = t.idx.get(it.id);
    const n = { ...x, lin };
    if (velho && modo === "manter") { n.e = velho.e || {}; n.obs = velho.obs || n.obs; n.ant = velho.ant ?? n.ant; n.med = velho.med ?? n.med; n.bm = velho.bm; }
    n.hist = (velho?.hist || []).concat([{ em: hoje(), por: eu, txt: `Planilha ${arquivo}${velho ? "" : " (item novo)"}` }]).slice(-40);
    return n;
  });
  const regs = itens.map(toReg);
  // A PQ da planilha do Take Off não é mais gravada: vale a PQ do Mapa de Suprimentos (08/12/2026).
  regs.push({ id: "cfg", tipo: "cfg", pq: "cfg", dados: { ...t.cfg, tac: "TAC3", arquivo, importado_em: agora, por: eu, avisos: r.avisos, plan: r.plan, colunas: r.colunas, lados: r.lados, pesos: r.pesos }, atualizado_em: agora });
  r.semanas.forEach(s => regs.push({ id: `sem:p${s.sem}`, tipo: "semana", pq: "sem", dados: s, atualizado_em: agora }));
  // HISTÓRICO AVANÇO da planilha (09/12/2026): vira o detalhe das semanas (o Excel exportado compara a semana atual com a anterior).
  (r.hist || []).forEach(h => { const id = `sem:${h.ano}-${String(h.sem).padStart(2, "0")}`, velho = t.semanas.find(s => s.ano === h.ano && s.sem === h.sem);
    regs.push({ id, tipo: "semana", pq: "sem", dados: velho ? { ...velho, det: velho.det?.length ? velho.det : h.det } : h, atualizado_em: agora }); });
  r.fora.forEach(f => { const { id, ...d } = f; regs.push({ id: "fe:" + id, tipo: "fora", pq: "fora", dados: d, atualizado_em: agora }); });
  aviso(`Gravando ${numInt(regs.length)} registros…`);
  const ok = await gravarTo(regs);
  if (!ok) return;
  estado.toImp = null; await toCarregar(true);
  aviso(`Take Off carregado: ${numInt(itens.length)} itens.`);
}

// ---- TAC vigente, fechar semana e fechar BM (administrador)
function toFecharSemana() {
  const t = toDados(); if (!t.itens.length) return;
  // Número da semana como a obra conta (09/12/2026): sugerido pela última semana fechada, editável.
  const sg = toSemSugerida(t.semanas, hoje(), toSemana);
  dialogo("Fechar semana", `<p>Guarda a foto do avanço de hoje (${dataBR(hoje())}): por grupo e PQ (Painel) e por Área > Localização > Sub-área > Atividade
    (HISTÓRICO AVANÇO do Excel, base do RESUMO SEMANAL). Se a semana já foi fechada, a foto é trocada pela de agora.</p>
    <div class="linha-campos"><label>Ano<input type="number" id="toFsAno" value="${sg.ano}"></label><label>Semana<input type="number" id="toFsSem" min="1" max="53" value="${sg.sem}"></label></div>`,
    [{ texto: "Cancelar" }, { texto: "Fechar semana", classe: "primario", acao: () => {
      const ano = Number(val("toFsAno")) || sg.ano, sem = Number(val("toFsSem")) || sg.sem;
      const g = toPorGrupo(t.itens), grupos = {}; Object.entries(g).forEach(([k, x]) => grupos[k] = { tot: x.tot, acm: x.acm, exe: x.exe });
      const pqs = {}; TO_PQS.forEach(p => { const s = toSoma(t.itens.filter(i => i.pq === p.k)); if (s.n) pqs[p.k] = { base: s.base, acm: s.acm, va: s.va, vt: s.vt }; });
      const d = { sem, ano, data: hoje(), por: toEu(), grupos, pqs, det: toDetalhe(t.itens, toCtxExcel()) };
      gravarTo([{ id: `sem:${ano}-${String(sem).padStart(2, "0")}`, tipo: "semana", pq: "sem", dados: d, atualizado_em: new Date().toISOString() }]).then(ok => {
        if (!ok) return; t.semanas = t.semanas.filter(s => !(s.ano === ano && s.sem === sem)).concat([d]).sort((a, b) => (a.ano || 0) - (b.ano || 0) || a.sem - b.sem); desenhar(); aviso(`Semana ${sem} fechada.`); });
    } }]);
}
function toFecharBM() {
  const t = toDados(), l = t.itens.filter(i => Math.abs(toCalc(i).atual) > 0.005), tot = l.reduce((s, i) => s + toCalc(i).atual, 0);
  const n = Math.max(33, ...(t.cfg.bms || []).map(b => b.n || 0)) + 1;
  if (!l.length) return aviso("Nada a medir: o acumulado de todos os itens já está medido.");
  dialogo("Fechar BM", `<p>Mede <b>${toR$(tot)}</b> em ${numInt(l.length)} item(ns) (acumulado − já medido). Cada item passa a ter o valor medido = acumulado de hoje e a QTDE ANTERIOR = QTDE ACM de hoje.</p>
    <div class="linha-campos"><label>Nº do BM<input type="number" id="toBmN" value="${n}"></label><label>Data<input type="date" id="toBmD" value="${hoje()}"></label></div>`,
    [{ texto: "Cancelar" }, { texto: "Fechar BM", classe: "primario", acao: () => {
      const bm = Number(val("toBmN")) || n, d = val("toBmD") || hoje();
      const novos = l.map(it => { const c = toCalc(it); return { ...it, med: c.va, ant: c.acm, bm: { ...(it.bm || {}), [bm]: Math.round(c.atual * 100) / 100 }, hist: (it.hist || []).concat([{ em: d, por: toEu(), txt: `BM ${bm}: ${toR$(c.atual)}` }]).slice(-40) }; });
      const cfg = { ...t.cfg, bms: (t.cfg.bms || []).filter(b => b.n !== bm).concat([{ n: bm, data: d, valor: tot, itens: l.length, por: toEu() }]) };
      gravarTo(novos.map(toReg).concat([{ id: "cfg", tipo: "cfg", pq: "cfg", dados: cfg, atualizado_em: new Date().toISOString() }])).then(ok => { if (ok) { toTrocar(novos); t.cfg = cfg; desenhar(); aviso(`BM ${bm} fechado: ${toR$(tot)}.`); } });
    } }]);
}

// ---- Exportar: Excel completo no modelo de controle (takeoff-exportar.js, toExportar)

// ---- PQ alterável (pedido do MARLON, 22/11/2026): importar a PQ de um TAC novo, alterar linhas e voltar versões

// ---- Colunas das tabelas do Take Off: texto quebra linha e a largura se ajusta à mão
/**
 * Depois de cada desenho da tela, as tabelas .to-tab ganham uma alça na borda direita de cada cabeçalho:
 * arrastar ajusta a largura; duplo clique volta ao automático. A largura fica salva neste navegador
 * (localStorage "vertice_to_larguras"), por tela, tabela e nome da coluna. O texto quebra linha dentro da largura.
 */
const TO_CHAVE_LARG = "vertice_to_larguras";
function toLargSalvas() { try { return JSON.parse(localStorage.getItem(TO_CHAVE_LARG) || "{}") || {}; } catch { return {}; } }
function toLargGravar(o) { try { localStorage.setItem(TO_CHAVE_LARG, JSON.stringify(o)); } catch {} }
function toColunas() {
  if (!String(estado.aba || "").startsWith("to")) return;
  const salvas = toLargSalvas();
  document.querySelectorAll("#conteudo table.to-tab").forEach((t, ti) => {
    const ths = [...(t.tHead?.rows[0]?.cells || [])];
    if (!ths.length || t.classList.contains("to-fixa")) return;
    const ch = th => estado.aba + "|" + ti + "|" + (th.textContent || "").trim().toUpperCase() + "|" + ths.indexOf(th);
    // Mede no automático (célula numa linha, até 360 px) e depois fixa; colunas ajustadas usam a largura salva.
    // Lentidão (MARLON, 08/12/2026: 30 s para marcar um item com 1.650 linhas na tela): a medida usa só as primeiras
    // 60 linhas (as outras ficam fora do cálculo) e a largura medida fica guardada para a próxima vez.
    const cache = (toColunas.auto = toColunas.auto || {}), ck = estado.aba + "|" + ti + "|" + (toF?.().pq || "") + "|" + ths.length;
    let auto = cache[ck];
    if (!auto) { t.classList.add("to-medindo"); auto = ths.map(th => Math.min(360, th.getBoundingClientRect().width)); t.classList.remove("to-medindo"); cache[ck] = auto; }
    const w = ths.map((th, i) => Math.max(36, salvas[ch(th)] || auto[i] || 80));
    const cg = document.createElement("colgroup");
    w.forEach(x => { const c = document.createElement("col"); c.style.width = x + "px"; cg.appendChild(c); });
    t.prepend(cg);
    t.classList.add("to-fixa"); t.style.width = w.reduce((a, b) => a + b, 0) + "px";
    ths.forEach((th, i) => {
      const h = document.createElement("span"); h.className = "alca-col"; h.title = "Arraste para ajustar a largura (duplo clique: automático)";
      h.addEventListener("click", e => e.stopPropagation());
      h.addEventListener("pointerdown", e => {
        e.preventDefault(); e.stopPropagation();
        const col = cg.children[i], x0 = e.clientX, w0 = col.getBoundingClientRect().width || w[i], tw0 = t.getBoundingClientRect().width;
        h.setPointerCapture(e.pointerId); document.body.classList.add("arrastando-col");
        const mover = ev => { const nw = Math.max(36, Math.round(w0 + ev.clientX - x0)); col.style.width = nw + "px"; t.style.width = (tw0 - w0 + nw) + "px"; };
        const soltar = () => {
          h.removeEventListener("pointermove", mover); h.removeEventListener("pointerup", soltar); h.removeEventListener("pointercancel", soltar);
          document.body.classList.remove("arrastando-col");
          const o = toLargSalvas(); o[ch(th)] = parseInt(col.style.width, 10); toLargGravar(o);
        };
        h.addEventListener("pointermove", mover); h.addEventListener("pointerup", soltar); h.addEventListener("pointercancel", soltar);
      });
      h.addEventListener("dblclick", e => { e.stopPropagation(); const o = toLargSalvas(); delete o[ch(th)]; toLargGravar(o); desenhar(); });
      th.appendChild(h);
    });
  });
}
