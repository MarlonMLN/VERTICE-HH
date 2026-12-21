// ------------------------------------------------------------------ Ativos: acompanhamento ativo por ativo (pedido do MARLON, 17/12/2026)
/**
 * Ferramenta feita em cima do Take Off: junta os itens do take-off pelo ATIVO (coluna LOCAL da planilha, ex. TR-1310KN-126)
 * e mostra, para cada ativo, o que está montado, os cabos lançados e interligados, os testes, os percentuais e os TAGs de
 * cada item, com ícones grandes de cada instrumento/equipamento (ativos-icones.js).
 * Telas:
 *   Ativos  → um cartão por ativo (ícone do tipo, % físico, barras de montagem, cabos lançados e interligados, pendências).
 *             Clicar abre o ativo: todos os itens com TAG, etapas e % (filtro Pendentes / Concluídos / Todos), e ao lado o
 *             Histórico do ativo (anotações, pendências manuais com Resolver, liberações) junto com os avanços do Take Off.
 * Os números vêm do Take Off (mesmo critério de medição, toCalc/toPctEtapa); esta ferramenta não muda o avanço.
 * Clicar num item abre o lançamento de avanço do Take Off (só para quem tem acesso total ao Take Off).
 * Banco: as anotações ficam na tabela ativos_notas (backend/supabase/ativos.sql; depois rodar multi-empresa.sql de novo).
 * Os itens são lidos de takeoff_itens: a conta precisa ver o Take Off (nível 1 ou mais) para ver os ativos.
 */

// ---- Registro da ferramenta (logo depois do Take Off)
ICONES_FERR.ativos = `<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3.2"/><path d="M12 10l2-2"/><path d="M8 16h8M8 19h5"/></svg>`;
ICONES.atlista = `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>`;
(() => {
  const i = FERRAMENTAS.findIndex(f => f.k === "takeoff");
  const f = { k: "ativos", nome: "Ativos", desc: "Acompanhamento ativo por ativo a partir do Take Off: montagem, cabos lançados e interligados, TAGs, pendências e histórico de anotações.",
    cor: "#0C9388", fundo: "#E0F4F2", telas: ["atlista"] };
  FERRAMENTAS.splice(i >= 0 ? i + 1 : Math.max(0, FERRAMENTAS.findIndex(x => x.breve)), 0, f);
})();
FERR_PAPEIS.ativos = ["admin", "gerente", "tecnico", "apropriador"];
MENU.push(["atlista", "Ativos"]);
Object.assign(TELAS, { atlista: () => telaAtivos() });
try { PERM_TABELAS.ativos_notas = ["ativos", 4]; } catch (e) {}
// Ícone da barra lateral no estilo P6 (tema-p6.js carrega depois deste arquivo).
setTimeout(() => { if (typeof ICONES_P6 !== "undefined" && !ICONES_P6.ativos) ICONES_P6.ativos = '<rect x="4" y="3" width="16" height="18" rx="1"/><circle cx="12" cy="10" r="3"/><path d="M8 16h8M8 19h5"/>'; }, 0);

// ---- Agrupamento dos itens do Take Off por ativo
/** Grupos de itens dentro do ativo (pela PQ do Take Off). */
const AT_GRUPOS = [
  { k: "equip", nome: "Equipamentos e instrumentos", pqs: ["eq1", "eq2", "eq3", "eq4", "spci", "bot"] },
  { k: "ilum", nome: "Iluminação e tomadas", pqs: ["ilum"] },
  { k: "infra", nome: "Infraestrutura", pqs: ["infra", "infraforn"] },
  { k: "cabos", nome: "Cabos", pqs: ["cabos", "cabosforn"] }
];
const atGrupoDe = it => AT_GRUPOS.find(g => g.pqs.includes(it.pq)) || AT_GRUPOS[0];
/** Nome do ativo do item: coluna LOCAL da planilha (sem a quebra de linha "(Remota de Campo)"), senão Localização. */
function atAtivoDe(it) {
  const bruto = it.local || it.localiz || it.ctl?.loc || "";
  const n = String(bruto).replace(/_x000d_/gi, "").split(/\r?\n/)[0].replace(/\s+/g, " ").trim().toUpperCase();
  return !n || /^\(SEM/.test(n) || n === "INDEFINIDO" ? "(SEM ATIVO)" : n;
}
/** Ponta do cabo (DE/PARA) só com o TAG, sem o que vem entre parênteses. */
const atTagPonta = v => atNorm(String(v || "").split(/\s*\(/)[0]).replace(/\s+/g, "");
const atEhCabo = it => ["cabos", "cabosforn"].includes(it.pq);
/** Etapa de montagem (a primeira do critério) e a de ligação (se a PQ tiver). */
const atEtMont = pq => pq?.etapas[0];
const atEtLig = pq => pq?.etapas.find(e => /^lig/.test(e.k));
const atCap = p => Math.max(0, Math.min(1, Number(p) || 0));

/** Todos os ativos do Take Off: Map nome → { nome, itens }. Também liga cada instrumento aos cabos que chegam nele (DE/PARA). */
function atMontar() {
  const t = toDados(), m = new Map(), porTag = new Map();
  for (const it of t.itens) {
    const n = atAtivoDe(it); let a = m.get(n); if (!a) m.set(n, a = { nome: n, itens: [] }); a.itens.push(it);
    if (atEhCabo(it)) [toPonta(it, "de"), toPonta(it, "para")].map(atTagPonta).filter(Boolean).forEach(k => { const l = porTag.get(k) || []; l.push(it); porTag.set(k, l); });
  }
  return { mapa: m, porTag };
}
/** Números de um conjunto de itens (um ativo ou um grupo dele). */
function atResumo(itens) {
  const r = { n: itens.length, concl: 0, pend: 0, hh: 0, hhg: 0, somaPct: 0,
    eq: { n: 0, mont: 0, pm: 0, nl: 0, lig: 0, pl: 0 }, cab: { n: 0, m: 0, mL: 0, lanc: 0, inter: 0, teste: 0 }, inf: { n: 0, m: 0, mM: 0 }, ilu: { n: 0, mont: 0, pm: 0 } };
  for (const it of itens) {
    const c = toCalc(it), pq = c.pq; if (!pq) continue;
    const p = atCap(c.pct); r.somaPct += p; r.hh += c.hh; r.hhg += c.hhg;
    if (c.sit === "concl") r.concl++; else r.pend++;
    if (atEhCabo(it)) {
      const tot = Number(it.base ?? it.qtd) || 0, L = Math.min(Number(it.e?.lanc?.q) || 0, tot || Infinity);
      r.cab.n++; r.cab.m += tot; r.cab.mL += L; if (tot && L >= tot - 1e-9) r.cab.lanc++;
      if (Number(it.e?.inter?.p1) === 1 && Number(it.e?.inter?.p2) === 1) r.cab.inter++;
      if (pq.regra === "cabos" && Number(it.e?.teste?.q) === 1) r.cab.teste++;
    } else if (["infra", "infraforn"].includes(it.pq)) {
      const tot = Number(it.base) || 0, pm = atCap(toPctEtapa(pq, it, atEtMont(pq)));
      r.inf.n++; r.inf.m += tot; r.inf.mM += pm * tot;
    } else if (it.pq === "ilum") {
      const pm = atCap(toPctEtapa(pq, it, atEtMont(pq))); r.ilu.n++; r.ilu.pm += pm; if (pm >= 0.99995) r.ilu.mont++;
    } else {
      const pm = atCap(toPctEtapa(pq, it, atEtMont(pq))); r.eq.n++; r.eq.pm += pm; if (pm >= 0.99995) r.eq.mont++;
      const el = atEtLig(pq); if (el) { const pl = atCap(toPctEtapa(pq, it, el)); r.eq.nl++; r.eq.pl += pl; if (pl >= 0.99995) r.eq.lig++; }
    }
  }
  // % físico do ativo: ponderado pelo HH do take-off (como o CONTROLE ELÉTRICO); sem HH, a média dos itens.
  r.pct = r.hh > 0 ? r.hhg / r.hh : r.n ? r.somaPct / r.n : 0;
  r.pctMont = r.eq.n ? r.eq.pm / r.eq.n : null;
  r.pctLig = r.eq.nl ? r.eq.pl / r.eq.nl : null;
  r.pctLanc = r.cab.m ? r.cab.mL / r.cab.m : r.cab.n ? r.cab.lanc / r.cab.n : null;
  r.pctInter = r.cab.n ? r.cab.inter / r.cab.n : null;
  r.pctInfra = r.inf.m ? r.inf.mM / r.inf.m : null;
  r.pctIlu = r.ilu.n ? r.ilu.pm / r.ilu.n : null;
  return r;
}
/** O que falta em cada item (uma frase por etapa não concluída). */
function atPendItem(it) {
  const pq = toPq(it.pq); if (!pq) return [];
  const l = [];
  pq.etapas.forEach(e => {
    const x = it.e?.[e.k] || {}, p = toPctEtapa(pq, it, e);
    if (p >= 0.99995) return;
    if (e.tipo === "pontas") {
      const f = []; if (Number(x.p1) !== 1) f.push("DE" + (toPonta(it, "de") ? " (" + toPonta(it, "de") + ")" : "")); if (Number(x.p2) !== 1) f.push("PARA" + (toPonta(it, "para") ? " (" + toPonta(it, "para") + ")" : ""));
      l.push(`${e.nome}: falta ponta ${f.join(" e ")}`);
    } else if (e.tipo === "ok") l.push(`${e.nome}: pendente`);
    else l.push(`${e.nome}: ${toPct(p)}`);
  });
  return l;
}
// ---- Anotações (histórico) do ativo: tabela ativos_notas
const AT_TIPOS_NOTA = [["anotacao", "Anotação", COR_MARCA], ["pendencia", "Pendência", "#E53935"], ["problema", "Problema", "#EF8F00"], ["liberacao", "Liberação", "#2E7D32"]];
const atTipoNota = k => AT_TIPOS_NOTA.find(x => x[0] === k) || AT_TIPOS_NOTA[0];
async function atCarregarNotas(forcar) {
  if (estado.atNotasCarr && !forcar) return;
  estado.atNotasCarr = true;
  try {
    estado.atNotas = await tudo(() => sb.from("ativos_notas").select("*").order("criado_em"));
    estado.atFaltaNotas = false;
  } catch (e) {
    estado.atNotas = [];
    estado.atFaltaNotas = /ativos_notas|does not exist|schema cache|relation/i.test(e.message || "");
    if (!estado.atFaltaNotas) aviso("Não consegui ler as anotações dos ativos: " + traduzir(e.message || String(e)));
  }
  if (estado.aba === "atlista") desenhar();
}
const atNotas = () => { if (!estado.atNotasCarr) atCarregarNotas(); return estado.atNotas || []; };
const atNotasDo = nome => atNotas().filter(n => n.ativo === nome && n.dados?.tipo !== "obs" && n.dados?.tipo !== "meta");
/** Observações do ativo (texto livre que salva sozinho enquanto digita): registro "obs:<ativo>" de ativos_notas. */
const atObsDo = nome => atNotas().find(n => n.id === "obs:" + nome);
const atAbertas = notas => notas.filter(n => n.dados?.tipo === "pendencia" && n.dados?.status !== "resolvida");
const atPodeAnotar = () => podeEditarFerr("ativos");

// ---- Estado das telas
const atF = () => (estado.atF = estado.atF || { so: "todos", tipo: "", ord: "nome", q: "" });
const atDF = () => (estado.atDF = estado.atDF || { so: "pend", g: "", q: "" });
function atFiltro(k, v) { atF()[k] = v; desenhar(); }
function atDFiltro(k, v) { atDF()[k] = v; desenhar(); }
function atAbrir(nome) { estado.atSel = nome; estado.atAcomp = false; estado.atDF = { so: "pend", g: "", q: "" }; const c = document.getElementById("conteudo"); if (c) c.dataset.tela = ""; desenhar(); window.scrollTo(0, 0); }
function atVoltar() { estado.atSel = null; estado.atAcomp = false; desenhar(); }
/** Pesquisa sem redesenhar (o campo não perde o foco): esconde os cartões/linhas que não combinam. */
function atBuscar(el, sel, k) {
  const q = atNorm(el.value); if (k) (k === "d" ? atDF() : atF()).q = el.value;
  document.querySelectorAll(sel).forEach(x => { x.hidden = !!q && !atNorm(x.dataset.busca).includes(q); });
  document.querySelectorAll(".at-grupo").forEach(g => { g.hidden = !!q && !g.querySelector(".at-item:not([hidden])"); });
}
const atBarra = (p, cor) => p == null ? "" : `<span class="at-barra"><i style="width:${(atCap(p) * 100).toFixed(2)}%;${cor ? "background:" + cor : ""}"></i></span>`;
const atNum = v => to2(v);
const atM = v => to2(v);
const atAnel = (p, px = 86) => `<div class="at-anel" style="--p:${(atCap(p) * 100).toFixed(2)};width:${px}px;height:${px}px;font-size:${px < 80 ? 11 : 13.5}px"><span>${toPct(p)}</span></div>`;

/** Aviso quando o Take Off não pode ser lido ou está vazio. */
function atSemTakeoff() {
  const t = toDados();
  if (estado.toLendo || (!estado.toCarr && !t.itens.length)) return `<div class="cartao to-vazio"><h3>Carregando o Take Off…</h3><p class="mudo">Os ativos saem dos itens do Take Off.</p></div>`;
  if (estado.toErro) return `<div class="cartao erro">${esc(estado.toErro)}</div>`;
  if (!t.itens.length) return `<div class="cartao to-vazio"><h3>Nenhum item do Take Off</h3><p>Os ativos são montados a partir dos itens do <b>Take Off</b> (coluna LOCAL da planilha).
    ${estado.toFalta ? "A tabela do Take Off ainda não existe no banco." : nivelFerr("takeoff") < 1 && !ehGerente() ? "Sua conta não tem acesso ao Take Off: peça ao administrador para liberar o Take Off (pelo menos <b>Só visualizar</b>) em Configurações › Permissões." : "Carregue a planilha no Take Off para ver os ativos aqui."}</p></div>`;
  return "";
}

// ---- Tela: Ativos (cartões)
function telaAtivos() {
  if (estado.atSel) return estado.atAcomp && typeof telaAtAcomp === "function" ? telaAtAcomp(estado.atSel) : telaAtAtivo(estado.atSel);
  const vazio = atSemTakeoff();
  if (vazio) return { titulo: "Ativos", sub: "Acompanhamento ativo por ativo a partir do Take Off.", html: vazio };
  const { mapa } = atMontar(), f = atF(), notas = atNotas();
  let lista = [...mapa.values()].map(a => { const r = atResumo(a.itens), ab = atAbertas(notas.filter(n => n.ativo === a.nome));
    return { ...a, r, tipo: atTipoAtivo(a.nome), abertas: ab.length, venc: ab.filter(atVencida).length, sit: atSituacao(a, r, ab.length), prev: atPrevisao(a, r) }; });
  const geral = atResumo(lista.flatMap(a => a.itens));
  const tipos = [...new Set(lista.map(a => a.tipo.k))].map(k => AT_TIPOS_ATIVO.find(t => t.k === k));
  if (f.tipo) lista = lista.filter(a => a.tipo.k === f.tipo);
  if (f.so === "pend") lista = lista.filter(a => a.r.pend > 0 || a.abertas > 0); else if (f.so === "concl") lista = lista.filter(a => a.r.n && !a.r.pend && !a.abertas);
  else if (f.so === "pronto") lista = lista.filter(a => a.sit.pronto || a.sit.lib); else if (f.so === "atraso") lista = lista.filter(a => a.prev.atrasado);
  const ord = { nome: (a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }), menor: (a, b) => a.r.pct - b.r.pct, maior: (a, b) => b.r.pct - a.r.pct, pend: (a, b) => (b.r.pend + b.abertas) - (a.r.pend + a.abertas), prev: (a, b) => (a.prev.data || "9999").localeCompare(b.prev.data || "9999") };
  lista.sort(ord[f.ord] || ord.nome);
  // "(SEM ATIVO)" sempre no fim.
  lista.sort((a, b) => (a.nome === "(SEM ATIVO)") - (b.nome === "(SEM ATIVO)"));
  const chip = (k, v, txt, atual) => `<button class="${atual === v ? "sel" : ""}" onclick="atFiltro('${k}','${v}')">${txt}</button>`;
  const barra = `<div class="cartao at-barra-topo">
      <input type="search" class="at-busca" placeholder="Pesquisar ativo ou TAG…" value="${esc(f.q)}" oninput="atBuscar(this,'.at-card','l')">
      <div class="to-chips">${chip("so", "todos", "Todos", f.so)}${chip("so", "pend", "Com pendência", f.so)}${chip("so", "concl", "Concluídos", f.so)}${chip("so", "pronto", "Prontos p/ comissionar", f.so)}${chip("so", "atraso", "Vão passar da meta", f.so)}</div>
      <div class="to-chips at-tipos">${chip("tipo", "", "Todos os tipos", f.tipo)}${tipos.map(t => `<button class="${f.tipo === t.k ? "sel" : ""}" onclick="atFiltro('tipo','${t.k}')" title="${esc(t.nome)}">${atSvg(atSvgTipo(t), 18)} ${esc(t.k === "OUTRO" || t.k === "SEM" ? t.nome : t.k)}</button>`).join("")}</div>
      <label class="at-ord">Ordenar <select onchange="atFiltro('ord',this.value)">${[["nome", "Nome"], ["menor", "Menor %"], ["maior", "Maior %"], ["pend", "Mais pendências"], ["prev", "Previsão de término"]].map(([k, n]) => `<option value="${k}" ${f.ord === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <div class="at-kpis"><span><b>${numInt(mapa.size)}</b> ativos</span><span><b>${numInt(geral.n)}</b> itens</span><span><b>${toPct(geral.pct)}</b> físico</span><span><b>${numInt(geral.pend)}</b> itens pendentes</span></div>
    </div>`;
  const linhaBarra = (rot, p, txt, cor) => p == null ? "" : `<div class="at-l"><span>${rot}</span>${atBarra(p, cor)}<b>${toPct(p)}</b>${txt ? `<small>${txt}</small>` : ""}</div>`;
  const cartao = a => {
    const r = a.r, busca = [a.nome, a.tipo.nome, ...a.itens.map(i => i.tag || "")].join(" ");
    return `<div class="cartao at-card ${r.pend || a.abertas ? "" : "ok"}" data-nome="${esc(a.nome)}" data-busca="${esc(busca)}" onclick="atAbrir(this.dataset.nome)" title="Abrir ${esc(a.nome)}">
      <div class="at-card-topo"><div class="at-card-ic">${atSvg(atSvgTipo(a.tipo))}</div><div class="at-card-tit"><b>${esc(a.nome)}</b><small>${esc(a.tipo.nome)} · ${numInt(r.n)} itens</small></div>${atAnel(r.pct, 64)}</div>
      <div class="at-ls">
        ${linhaBarra("Montagem", r.pctMont, r.eq.n ? `${numInt(r.eq.mont)}/${numInt(r.eq.n)}` : "", COR_MARCA)}
        ${linhaBarra("Ligação", r.pctLig, r.eq.nl ? `${numInt(r.eq.lig)}/${numInt(r.eq.nl)}` : "", "#3949AB")}
        ${linhaBarra("Cabos lançados", r.pctLanc, r.cab.n ? `${numInt(r.cab.lanc)}/${numInt(r.cab.n)}` : "", "#0C9388")}
        ${linhaBarra("Interligados", r.pctInter, r.cab.n ? `${numInt(r.cab.inter)}/${numInt(r.cab.n)}` : "", "#2E7D32")}
        ${linhaBarra("Infra", r.pctInfra, r.inf.m ? `${atM(r.inf.mM)}/${atM(r.inf.m)} m` : "", "#6D4C41")}
        ${linhaBarra("Iluminação", r.pctIlu, r.ilu.n ? `${numInt(r.ilu.mont)}/${numInt(r.ilu.n)}` : "", "#F5B700")}
      </div>
      <div class="at-card-prev ${a.prev.atrasado || a.prev.sem ? "ruim" : ""}">${a.prev.concl ? "" : `Previsão: <b>${atPrevTxt(a.prev)}</b>${a.prev.meta ? ` · meta ${dataBR(a.prev.meta)}` : ""}`}</div>
      <div class="at-card-pe">${atSelo(a.sit)}${r.pend ? `<span class="at-tag-pend">${numInt(r.pend)} itens pendentes</span>` : a.sit.pronto || a.sit.lib ? "" : `<span class="at-tag-ok">✓ itens concluídos</span>`}${a.abertas ? `<span class="at-tag-nota">${numInt(a.abertas)} pendência(s) anotada(s)</span>` : ""}${a.venc ? `<span class="at-tag-pend">${numInt(a.venc)} vencida(s)</span>` : ""}</div>
    </div>`;
  };
  const html = (estado.atFaltaNotas ? atAvisoSql() : "") + barra +
    `<div class="wla-rolagem at-grade-box"><div class="at-grade">${lista.map(cartao).join("") || `<div class="mudo" style="padding:20px">Nenhum ativo com esses filtros.</div>`}</div></div>`;
  if (f.q) setTimeout(() => { const el = document.querySelector(".at-busca"); if (el) atBuscar(el, ".at-card"); }, 0);
  return { titulo: "Ativos", sub: "Cada ativo do Take Off com montagem, cabos lançados e interligados, percentuais e pendências. Clique no ativo para abrir os itens, os TAGs e o histórico.",
    acoes: `<button class="bt-sec" onclick="atExcelResumo()" title="Resumo de todos os ativos em Excel">⭳ Excel</button><button class="bt-sec" onclick="toCarregar(true);atCarregarNotas(true)" title="Ler de novo o Take Off e as anotações">↻ Atualizar</button>`, html };
}
const atAvisoSql = () => `<div class="alerta">As anotações dos ativos precisam da tabela nova no banco: rode <b>backend/supabase/ativos.sql</b> no SQL Editor do Supabase e, depois, <b>multi-empresa.sql</b> de novo. Os percentuais e pendências do Take Off já funcionam.</div>`;

// ---- Tela do ativo aberto
function telaAtAtivo(nome) {
  const vazio = atSemTakeoff();
  if (vazio) return { titulo: nome, sub: "", html: vazio };
  const { mapa, porTag } = atMontar(), a = mapa.get(nome);
  if (!a) { estado.atSel = null; return telaAtivos(); }
  const d = atDF(), tipo = atTipoAtivo(nome), r = atResumo(a.itens), notas = atNotasDo(nome), abertas = atAbertas(notas);
  // Indicadores do ativo
  const tile = (rot, p, txt, cor) => p == null ? "" : `<div class="at-tile"><small>${rot}</small><b style="color:${cor}">${toPct(p)}</b>${atBarra(p, cor)}<span>${txt}</span></div>`;
  const topo = `<div class="cartao at-topo">
      <div class="at-topo-ic">${atSvg(atSvgTipo(tipo))}</div>
      <div class="at-topo-tit"><h3>${esc(nome)}</h3><span>${esc(tipo.nome)}</span><small>${numInt(r.n)} itens do Take Off · ${numInt(r.concl)} concluídos · <b class="${r.pend ? "at-txt-pend" : ""}">${numInt(r.pend)} pendentes</b>${abertas.length ? ` · <b class="at-txt-pend">${abertas.length} pendência(s) anotada(s)</b>` : ""}</small></div>
      ${atAnel(r.pct, 92)}
      <div class="at-tiles">
        ${tile("Equipamentos montados", r.pctMont, `${numInt(r.eq.mont)} de ${numInt(r.eq.n)}`, COR_MARCA)}
        ${tile("Equipamentos ligados", r.pctLig, `${numInt(r.eq.lig)} de ${numInt(r.eq.nl)}`, "#3949AB")}
        ${tile("Cabos lançados", r.pctLanc, `${numInt(r.cab.lanc)} de ${numInt(r.cab.n)} · ${atNum(r.cab.mL)} de ${atNum(r.cab.m)} m`, "#0C9388")}
        ${tile("Cabos interligados", r.pctInter, `${numInt(r.cab.inter)} de ${numInt(r.cab.n)} (2 pontas)`, "#2E7D32")}
        ${r.cab.n && toPq("cabos") && a.itens.some(i => i.pq === "cabos") ? tile("Cabos testados", r.cab.n ? r.cab.teste / r.cab.n : null, `${numInt(r.cab.teste)} de ${numInt(r.cab.n)}`, "#00897B") : ""}
        ${tile("Infraestrutura", r.pctInfra, `${atNum(r.inf.mM)} de ${atNum(r.inf.m)} m`, "#6D4C41")}
        ${tile("Iluminação e tomadas", r.pctIlu, `${numInt(r.ilu.mont)} de ${numInt(r.ilu.n)}`, "#C79100")}
        ${atTilePrev(a, atPrevisao(a, r))}
      </div></div>` + atQuadroLib(a, r, abertas.length);
  // Itens (por grupo), com ícone, TAG, etapas e %.
  const lanc = typeof toPodeLancar === "function" && toPodeLancar(), prog = atPodeProgramar();
  if (estado.atSelDe !== nome) { estado.atSelDe = nome; estado.atSelIt = new Set(); }
  const passa = it => d.so === "todos" || (d.so === "pend" ? toCalc(it).sit !== "concl" : toCalc(it).sit === "concl");
  const grupos = AT_GRUPOS.map(g => ({ g, todos: a.itens.filter(it => atGrupoDe(it) === g) })).filter(x => x.todos.length);
  const etapaChip = (pq, it, e) => {
    const x = it.e?.[e.k] || {}, p = toPctEtapa(pq, it, e), cl = p >= 0.99995 ? "c" : p > 0 ? "a" : "n";
    const v = e.tipo === "pontas" ? `${Number(x.p1) === 1 ? "●" : "○"}${Number(x.p2) === 1 ? "●" : "○"}` : e.tipo === "ok" ? (Number(x.q) === 1 ? "OK" : "—") : p >= 0.99995 ? "✓" : toPct(p);
    const curto = e.nome.replace(/ e instalação física| \(.*\)|, tubulação ou mangueiras| e aprovação final pela Vale| com óleo ou graxa| mecânica e testes finais.*/g, "").replace("Montagem do tubing", "Tubing");
    return `<span class="at-et ${cl}" title="${esc(e.nome)}: ${toPct(p)}${x.d ? " em " + dataBR(x.d) : ""}">${esc(curto)} <b>${v}</b></span>`;
  };
  const linha = it => {
    const c = toCalc(it), pq = c.pq, ic = atIconeItem(it), cabo = atEhCabo(it);
    const cabos = !cabo && it.tag ? porTag.get(atTagPonta(it.tag)) || [] : [];
    const ligados = cabos.length ? `<span class="at-cabos" title="Cabos que chegam neste TAG (DE/PARA da lista de cabos)">🔌 ${cabos.length} cabo(s) · ${cabos.filter(x => (Number(x.e?.lanc?.q) || 0) >= (Number(x.qtd) || Number(x.base) || 1) - 1e-9).length} lançado(s) · ${cabos.filter(x => Number(x.e?.inter?.p1) === 1 && Number(x.e?.inter?.p2) === 1).length} interligado(s)</span>` : "";
    const pend = c.sit === "concl" ? [] : atPendItem(it);
    const desc = it.desc || it.tipo2 || it.tipo1 || it.tipo || "";
    const dePara = cabo && (toPonta(it, "de") || toPonta(it, "para")) ? `<span class="at-depara">${esc(toPonta(it, "de") || "—")} → ${esc(toPonta(it, "para") || "—")}</span>` : "";
    const qtd = `${toQ(pq?.regra === "pecas" ? it.pecas : c.base)} ${esc(it.und || "")}`;
    const busca = [it.tag, it.id, desc, toPonta(it, "de"), toPonta(it, "para")].join(" ");
    return `<div class="at-item ${c.sit}${prog ? " com-ck" : ""}" data-busca="${esc(busca)}" ${lanc ? `onclick="toEditar('${esc(it.id)}')" title="Lançar avanço no Take Off"` : ""}>
      ${prog ? `<input type="checkbox" class="at-ck-it" data-id="${esc(it.id)}" ${atSelIt().has(it.id) ? "checked" : ""} title="Marcar para programar" onclick="event.stopPropagation()" onchange="atMarcarIt(this.dataset.id,this.checked)">` : ""}
      <div class="at-item-ic" title="${esc(ic.nome)}">${atSvg(ic.svg)}</div>
      <div class="at-item-txt"><b class="mono">${esc(it.tag || it.id)}</b><span>${esc(desc)}</span>${dePara}
        <small>${esc(it.id)} · ${esc(pq?.sigla || it.pq)} · ${qtd}${it.lm || it.des ? " · " + esc(it.lm || it.des) : ""}</small>${ligados}
        ${pend.length ? `<em class="at-falta">Falta: ${esc(pend.join(" · "))}</em>` : ""}</div>
      <div class="at-ets">${pq ? pq.etapas.map(e => etapaChip(pq, it, e)).join("") : ""}</div>
      <div class="at-item-pct"><span class="to-pct ${c.sit}">${toPct(c.pct)}</span>${c.ult ? `<small>${dataBR(c.ult)}</small>` : ""}</div>
      ${atPodeAnotar() ? `<button class="link at-anotar" title="Anotar neste TAG" onclick="event.stopPropagation();atAnotarTag(${esc(JSON.stringify(it.tag || it.id))})">📝</button>` : ""}
    </div>`;
  };
  const chip = (k, v, txt) => `<button class="${d[k] === v ? "sel" : ""}" onclick="atDFiltro('${k}','${v}')">${txt}</button>`;
  const nSit = s => a.itens.filter(it => s === "todos" || (s === "pend" ? toCalc(it).sit !== "concl" : toCalc(it).sit === "concl")).length;
  const filtros = `<div class="at-itens-barra">
      <div class="to-chips">${chip("so", "pend", `Pendentes (${numInt(nSit("pend"))})`)}${chip("so", "concl", `Concluídos (${numInt(nSit("concl"))})`)}${chip("so", "todos", `Todos (${numInt(a.itens.length)})`)}</div>
      <div class="to-chips">${chip("g", "", "Todos os grupos")}${grupos.map(x => chip("g", x.g.k, esc(x.g.nome))).join("")}</div>
      <input type="search" class="at-busca" placeholder="Pesquisar TAG, ID ou descrição…" value="${esc(d.q)}" oninput="atBuscar(this,'.at-item','d')">
      ${prog ? `<div class="at-prog"><label class="to-chk"><input type="checkbox" onchange="atMarcarPend(${esc(JSON.stringify(nome))},this.checked)"> Marcar pendentes</label>
        <button class="primario" id="atProgBt" onclick="atProgramar()" ${atSelIt().size ? "" : "disabled"} title="Colocar os itens marcados na montagem da semana do Take Off">📅 Programar na semana <span id="atProgN">(${numInt(atSelIt().size)})</span></button></div>` : ""}</div>`;
  const corpoItens = grupos.filter(x => !d.g || x.g.k === d.g).map(x => {
    const vis = x.todos.filter(passa), rg = atResumo(x.todos);
    if (!vis.length) return "";
    // Ordem: instrumentos agrupados pelo ícone (tipo), depois pelo TAG.
    vis.sort((p, q) => atIconeItem(p).nome.localeCompare(atIconeItem(q).nome, "pt-BR") || String(p.tag || p.id).localeCompare(String(q.tag || q.id), "pt-BR", { numeric: true }));
    return `<section class="at-grupo"><h4>${esc(x.g.nome)} <small>${numInt(vis.length)} de ${numInt(x.todos.length)} · ${toPct(rg.pct)}</small>${atBarra(rg.pct)}</h4>${vis.map(linha).join("")}</section>`;
  }).join("") || `<div class="mudo" style="padding:18px">${d.so === "pend" ? "Nenhum item pendente neste ativo. 🎉" : "Nenhum item com esses filtros."}</div>`;
  const html = (estado.atFaltaNotas ? atAvisoSql() : "") + topo +
    `<div class="at-corpo"><div class="cartao at-col"><div class="at-col-tit">Itens do ativo</div>${filtros}<div class="at-rola">${corpoItens}</div></div>
     <div class="cartao at-col at-hist"><div class="at-col-tit">Histórico do ativo ${abertas.length ? `<span class="at-tag-nota">${abertas.length} aberta(s)</span>` : ""}</div><div class="at-rola">${atFormNota(a)}${atLinhaTempo(a, notas)}</div></div></div>`;
  if (d.q) setTimeout(() => { const el = document.querySelector(".at-itens-barra .at-busca"); if (el) atBuscar(el, ".at-item"); }, 0);
  setTimeout(() => { atAjustar(); atResolverFotos(); atPintarFotosRasc(nome); }, 0);
  return { titulo: `Ativo ${nome}`, sub: `${esc(tipo.nome)} · itens, TAGs, percentuais e pendências do Take Off, com o histórico de anotações do ativo.`,
    acoes: `<button class="bt-sec" onclick="atVoltar()">← Todos os ativos</button><button class="primario" onclick="atAbrirAcomp()" title="Painel do ativo: linha de balanço, curva S, mapa por data e EAP">📊 Acompanhamento</button><button class="bt-sec" onclick="atDesenhos(${esc(JSON.stringify(nome))})" title="Desenhos dos itens deste ativo no Caderno de Projeto">📐 Desenhos</button><button class="bt-sec" onclick="atPdfAtivo(${esc(JSON.stringify(nome))})" title="Relatório do ativo: resumo, checklist, pendências e histórico">📄 PDF</button><button class="bt-sec" onclick="atExcelAtivo(${esc(JSON.stringify(nome))})" title="Itens, pendências e anotações deste ativo">⭳ Excel</button>`, html };
}

/** Ativo aberto sem rolagem da página: as duas colunas vão até o fim da janela e rolam por dentro (o formulário fica parado). */
function atAjustar() {
  if (window.innerWidth <= 1100) return document.querySelectorAll(".at-rola").forEach(el => { el.style.height = ""; });
  document.querySelectorAll(".at-rola").forEach(el => { el.style.height = Math.max(160, Math.floor(window.innerHeight - el.getBoundingClientRect().top - 26)) + "px"; });
  const sobra = document.scrollingElement.scrollHeight - window.innerHeight;
  if (sobra > 0) document.querySelectorAll(".at-rola").forEach(el => { el.style.height = Math.max(160, parseInt(el.style.height, 10) - sobra) + "px"; });
}
window.addEventListener("resize", () => { clearTimeout(atAjustar.t); atAjustar.t = setTimeout(() => { if (estado.atSel && estado.aba === "atlista") atAjustar(); }, 120); });

/** Formulário de anotação (quem tem acesso total à ferramenta Ativos). */
function atFormNota(a) {
  const obs = atObsDo(a.nome), nj = esc(JSON.stringify(a.nome));
  if (!atPodeAnotar()) return obs?.dados?.texto ? `<div class="at-obs"><b>Observações do ativo</b><p>${esc(obs.dados.texto)}</p>${atObsQuem(obs)}</div>` : `<p class="mudo at-so-ver">Só visualizar: anotações são feitas por quem tem acesso total à ferramenta Ativos.</p>`;
  const tags = [...new Set(a.itens.map(i => i.tag).filter(Boolean))].sort();
  // Rascunhos (pedido do MARLON, 17/12/2026): o que está sendo digitado não se perde quando a tela redesenha.
  const r = atRasc(a.nome);
  if (r.obs == null) { try { const l = localStorage.getItem("vertice_at_obs:" + a.nome); if (l != null && l !== (obs?.dados?.texto ?? "")) { r.obs = l; setTimeout(() => atObsGravar(a.nome), 500); } } catch (e) {} }
  const txtObs = r.obs ?? obs?.dados?.texto ?? "";
  return `<div class="at-obs"><b>Observações do ativo <small class="mudo">· salva sozinho enquanto você digita</small></b>
      <textarea id="atObs" rows="4" placeholder="Digite aqui os comentários e observações do ativo. Tudo é salvo automaticamente." oninput="atObsDigitou(${nj},this.value)">${esc(txtObs)}</textarea>
      <span id="atObsSt" class="at-obs-st">${r.obs != null && r.obs !== (obs?.dados?.texto ?? "") ? "Salvando…" : atObsQuem(obs)}</span></div>
    <div class="at-form">
    <div class="at-form-l"><select id="atNTipo" onchange="atRasc(${nj}).tipo=this.value;document.getElementById('atNPend').hidden=this.value!=='pendencia'">${AT_TIPOS_NOTA.map(([k, n]) => `<option value="${k}" ${(r.tipo || "anotacao") === k ? "selected" : ""}>${n}</option>`).join("")}</select>
      <input id="atNTag" list="atTags" placeholder="TAG (opcional)" value="${esc(r.tag || "")}" oninput="atRasc(${nj}).tag=this.value"><datalist id="atTags">${tags.map(t => `<option value="${esc(t)}">`).join("")}</datalist></div>
    <div class="at-form-l" id="atNPend" ${(r.tipo || "anotacao") === "pendencia" ? "" : "hidden"}><input id="atNResp" list="atPessoasL" placeholder="Responsável" value="${esc(r.resp || "")}" oninput="atRasc(${nj}).resp=this.value">
      <label class="at-prazo">Prazo <input type="date" id="atNPrazo" value="${esc(r.prazo || "")}" onchange="atRasc(${nj}).prazo=this.value"></label><datalist id="atPessoasL">${atPessoas().map(p => `<option value="${esc(p)}">`).join("")}</datalist></div>
    <textarea id="atNTexto" rows="3" placeholder="Anotação que entra no histórico (com data e autor). Ctrl+Enter salva." oninput="atRasc(${nj}).nota=this.value" onkeydown="if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();atSalvarNota(${nj})}">${esc(r.nota || "")}</textarea>
    <div class="at-form-l"><label class="bt-sec at-bt-foto" title="Anexar fotos (no celular abre a câmera)">📷 Fotos<input type="file" accept="image/*" multiple hidden onchange="atEscolherFotos(${nj},this)"></label><span id="atFotosRasc" class="at-fotos-r"></span></div>
    <div class="at-form-l"><label class="at-auto"><input type="checkbox" ${estado.atAuto !== false ? "checked" : ""} onchange="estado.atAuto=this.checked;desenhar()"> Mostrar avanços do Take Off</label>
      <button class="primario" onclick="atSalvarNota(${esc(JSON.stringify(a.nome))})">Salvar anotação</button></div></div>`;
}
function atAnotarTag(tag) {
  const t = document.getElementById("atNTag"), x = document.getElementById("atNTexto");
  if (!t) return aviso("Sua conta não faz anotações nos ativos.");
  t.value = tag; x?.focus();
}
/** Linha do tempo: anotações + avanços do Take Off (agrupados por dia e etapa), do mais novo para o mais velho. */
function atLinhaTempo(a, notas) {
  const ev = notas.map(n => ({ quando: n.criado_em || "", nota: n }));
  if (estado.atAuto !== false) {
    const g = new Map();
    for (const it of a.itens) {
      const pq = toPq(it.pq); if (!pq) continue;
      for (const e of pq.etapas) {
        const x = it.e?.[e.k]; if (!x?.d) continue;
        const k = x.d + "|" + e.nome, o = g.get(k) || { d: x.d, et: e.nome, itens: [] }; o.itens.push(it); g.set(k, o);
      }
    }
    g.forEach(o => ev.push({ quando: o.d + "T00:00:00", auto: o }));
  }
  ev.sort((x, y) => String(y.quando).localeCompare(String(x.quando)));
  if (!ev.length) return `<div class="mudo at-vazio-hist">Sem anotações ainda. Use o campo acima para começar o histórico deste ativo.</div>`;
  const eu = meuId(), adm = ehGerente();
  return `<ol class="at-tempo">${ev.slice(0, 400).map(x => {
    if (x.auto) {
      const o = x.auto, tags = o.itens.map(i => i.tag || i.id);
      return `<li class="at-ev auto"><span class="at-ev-dia">${dataBR(o.d)}</span><div><b>📈 ${esc(o.et)}</b> em ${numInt(o.itens.length)} item(ns) <span class="mudo">(avanço do Take Off)</span>
        <small class="mono">${esc(tags.slice(0, 8).join(", "))}${tags.length > 8 ? ` (+${tags.length - 8})` : ""}</small></div></li>`;
    }
    const n = x.nota, dd = n.dados || {}, [, tn, cor] = dd.tipo === "lib" ? [, "🏁 Liberado p/ comissionamento", "#2E7D32"] : atTipoNota(dd.tipo), res = dd.tipo === "pendencia" && dd.status === "resolvida";
    const pode = atPodeAnotar() && (adm || n.autor === eu), idj = esc(JSON.stringify(n.id));
    return `<li class="at-ev nota ${res ? "resolvida" : ""}"><span class="at-ev-dia">${dataBR(String(n.criado_em || "").slice(0, 10))}<small>${String(n.criado_em || "").slice(11, 16)}</small></span>
      <div><span class="at-ev-tipo" style="background:${cor}">${tn}${dd.tipo === "pendencia" ? (res ? " · resolvida" : " · aberta") : ""}</span>${dd.tag ? `<span class="at-ev-tag mono">${esc(dd.tag)}</span>` : ""}
        ${dd.texto ? `<p>${esc(dd.texto)}</p>` : ""}${atFotosHtml(dd.fotos)}
        ${dd.tipo === "pendencia" && (dd.resp || dd.prazo) ? `<span class="at-resp ${atVencida(n) ? "venc" : ""}">${dd.resp ? `👤 ${esc(dd.resp)}` : ""}${dd.prazo ? ` · prazo ${dataBR(dd.prazo)}${atVencida(n) ? " · VENCIDA" : ""}` : ""}</span>` : ""}<small>${esc(dd.autor_nome || "")}${res && dd.resolvido_por ? ` · resolvida por ${esc(dd.resolvido_por)} em ${dataBR(String(dd.resolvido_em || "").slice(0, 10))}` : ""}</small>
        ${atPodeAnotar() && dd.tipo === "pendencia" ? `<button class="link" onclick="atResolver(${idj},${res ? "false" : "true"})">${res ? "↺ Reabrir" : "✓ Resolver"}</button>${res ? "" : `<button class="link" onclick="atEditarPend(${idj})">✏️ Responsável e prazo</button>`}` : ""}
        ${pode ? `<button class="link at-del" onclick="atExcluirNota(${idj})">Excluir</button>` : ""}</div></li>`;
  }).join("")}</ol>`;
}
async function atSalvarNota(ativo) {
  const texto = val("atNTexto").trim(), temFoto = atFotosRasc(ativo).length; if (!texto && !temFoto) return aviso("Escreva a anotação.");
  const tipo = val("atNTipo") || "anotacao", tag = val("atNTag").trim(), resp = tipo === "pendencia" ? val("atNResp").trim() : "", prazo = tipo === "pendencia" ? val("atNPrazo") : "";
  const fotos = temFoto ? await atEnviarFotos(ativo) : []; if (fotos == null) return;
  const reg = { id: (crypto.randomUUID ? crypto.randomUUID() : "an" + Date.now() + Math.random().toString(36).slice(2)), ativo, criado_em: new Date().toISOString(),
    dados: { tipo, texto, tag, autor_nome: quemSou(), ...(tipo === "pendencia" ? { status: "aberta", resp, prazo } : {}), ...(fotos.length ? { fotos } : {}) } };
  const { error } = await sb.from("ativos_notas").insert(reg);
  if (error) { if (/ativos_notas|does not exist|schema cache|relation/i.test(error.message || "")) { estado.atFaltaNotas = true; desenhar(); } return aviso("Não salvou: " + traduzir(error.message)); }
  reg.autor = meuId(); (estado.atNotas = estado.atNotas || []).push(reg); const r = atRasc(ativo); delete r.nota; delete r.tag; delete r.tipo; delete r.resp; delete r.prazo; atLimparFotosRasc(ativo);
  aviso("Anotação salva no histórico do ativo."); desenhar();
}
/** Rascunho do ativo: { obs, nota, tag, tipo } (fica na memória enquanto a página está aberta). */
function atRasc(nome) { const m = estado.atRasc = estado.atRasc || {}; return m[nome] = m[nome] || {}; }
const atObsQuem = o => o?.dados?.em ? `Salvo ${dataBR(String(o.dados.em).slice(0, 10))} às ${new Date(o.dados.em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}${o.dados.autor_nome ? " · " + esc(o.dados.autor_nome) : ""}` : "";
/** Digitou nas Observações: guarda o rascunho e grava 1,2 s depois da última tecla (sem redesenhar a tela). */
function atObsDigitou(nome, texto) {
  atRasc(nome).obs = texto;
  try { localStorage.setItem("vertice_at_obs:" + nome, texto); } catch (e) {}
  const st = document.getElementById("atObsSt"); if (st) st.textContent = "Salvando…";
  clearTimeout(atObsDigitou.t); atObsDigitou.t = setTimeout(() => atObsGravar(nome), 1200);
}
async function atObsGravar(nome) {
  const r = atRasc(nome), texto = r.obs; if (texto == null) return;
  const velho = atObsDo(nome), dados = { tipo: "obs", texto, autor_nome: quemSou(), em: new Date().toISOString() };
  const reg = { id: "obs:" + nome, ativo: nome, criado_em: velho?.criado_em || dados.em, dados };
  const { error } = await sb.from("ativos_notas").upsert(reg);
  const st = document.getElementById("atObsSt");
  if (error) {
    if (/ativos_notas|does not exist|schema cache|relation/i.test(error.message || "")) estado.atFaltaNotas = true;
    if (st) st.textContent = estado.atFaltaNotas ? "Guardado só neste computador: rode ativos.sql no Supabase para salvar no sistema." : "Não salvou: " + traduzir(error.message);
    return;
  }
  if (velho) Object.assign(velho, reg); else (estado.atNotas = estado.atNotas || []).push({ ...reg, autor: meuId() });
  if (r.obs === texto) delete r.obs;
  try { localStorage.removeItem("vertice_at_obs:" + nome); } catch (e) {}
  if (st && document.getElementById("atObs")?.value === texto) st.innerHTML = atObsQuem(reg);
}
async function atResolver(id, resolver) {
  const n = (estado.atNotas || []).find(x => x.id === id); if (!n) return;
  const dados = { ...n.dados, status: resolver ? "resolvida" : "aberta", resolvido_por: resolver ? quemSou() : "", resolvido_em: resolver ? new Date().toISOString() : "" };
  const { error } = await sb.from("ativos_notas").update({ dados }).eq("id", id);
  if (error) return aviso("Não salvou: " + traduzir(error.message));
  n.dados = dados; desenhar();
}
function atExcluirNota(id) {
  dialogo("Excluir anotação", "<p>A anotação sai do histórico do ativo. Continuar?</p>", [{ texto: "Cancelar" }, { texto: "Excluir", classe: "perigo", acao: () => {
    const fotos = (estado.atNotas || []).find(x => x.id === id)?.dados?.fotos || [];
    sb.from("ativos_notas").delete().eq("id", id).then(({ error }) => {
      if (error) return aviso("Não excluiu: " + traduzir(error.message));
      if (fotos.length && !DEMO) sb.storage.from(AT_BUCKET).remove(fotos).catch?.(() => {});
      estado.atNotas = (estado.atNotas || []).filter(x => x.id !== id); desenhar();
    });
  } }]);
}

// ---- Excel
function atExcelResumo() {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda não carregou. Tente de novo em instantes.");
  const { mapa } = atMontar(), notas = atNotas(), p = v => v == null ? "" : Math.round(atCap(v) * 10000) / 100;
  const cab = ["ATIVO", "TIPO", "ITENS", "CONCLUÍDOS", "PENDENTES", "% FÍSICO", "% MONTAGEM", "MONTADOS", "% LIGAÇÃO", "% CABOS LANÇADOS", "CABOS LANÇADOS", "CABOS (m) LANÇADOS", "CABOS (m) TOTAL", "% INTERLIGADOS", "INTERLIGADOS", "% INFRA", "% ILUMINAÇÃO", "PENDÊNCIAS ANOTADAS"];
  const linhas = [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true })).map(a => {
    const r = atResumo(a.itens);
    return [a.nome, atTipoAtivo(a.nome).nome, r.n, r.concl, r.pend, p(r.pct), p(r.pctMont), r.eq.n ? `${r.eq.mont}/${r.eq.n}` : "", p(r.pctLig), p(r.pctLanc), r.cab.n ? `${r.cab.lanc}/${r.cab.n}` : "",
      Math.round(r.cab.mL * 100) / 100, Math.round(r.cab.m * 100) / 100, p(r.pctInter), r.cab.n ? `${r.cab.inter}/${r.cab.n}` : "", p(r.pctInfra), p(r.pctIlu), atAbertas(notas.filter(n => n.ativo === a.nome)).length];
  });
  const ws = XLSX.utils.aoa_to_sheet([["ATIVOS · ACOMPANHAMENTO PELO TAKE OFF (" + dataBR(hoje()) + ")"], cab, ...linhas]);
  ws["!cols"] = cab.map((c, i) => ({ wch: i ? Math.max(10, c.length + 2) : 26 }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "ATIVOS");
  XLSX.writeFile(wb, `Ativos-resumo-${hoje()}.xlsx`);
}
function atExcelAtivo(nome) {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda não carregou. Tente de novo em instantes.");
  const { mapa } = atMontar(), a = mapa.get(nome); if (!a) return;
  const cab = ["GRUPO", "ÍCONE", "ID ÚNICO", "TAG", "DESCRIÇÃO", "DE", "PARA", "PQ", "QTD", "UND", "% ITEM", "SITUAÇÃO", "PENDÊNCIAS", "ÚLTIMO AVANÇO"];
  const sit = { concl: "Concluído", and: "Em andamento", nao: "Não iniciado" };
  const linhas = a.itens.map(it => { const c = toCalc(it); return [atGrupoDe(it).nome, atIconeItem(it).nome, it.id, it.tag || "", it.desc || it.tipo2 || it.tipo1 || it.tipo || "", toPonta(it, "de"), toPonta(it, "para"),
    c.pq?.sigla || it.pq, Math.round((c.pq?.regra === "pecas" ? Number(it.pecas) : c.base) * 100) / 100, it.und || "", Math.round(atCap(c.pct) * 10000) / 100, sit[c.sit], atPendItem(it).join(" · "), c.ult ? dataBR(c.ult) : ""]; });
  const ws = XLSX.utils.aoa_to_sheet([["ATIVO " + nome + " · " + atTipoAtivo(nome).nome], cab, ...linhas]);
  ws["!cols"] = [26, 26, 14, 22, 48, 26, 26, 8, 10, 8, 10, 14, 60, 14].map(w => ({ wch: w }));
  const ob = atObsDo(nome), notas = (ob?.dados?.texto ? [ob] : []).concat(atNotasDo(nome)).map(n => [String(n.criado_em || "").slice(0, 16).replace("T", " "), (n.dados?.tipo === "obs" ? "Observações" : n.dados?.tipo === "lib" ? "Liberação p/ comissionamento" : atTipoNota(n.dados?.tipo)[1]), n.dados?.status || "", n.dados?.tag || "", n.dados?.texto || "",
    n.dados?.resp || "", n.dados?.prazo ? dataBR(n.dados.prazo) : "", n.dados?.fotos?.length || "", n.dados?.autor_nome || ""]);
  const wn = XLSX.utils.aoa_to_sheet([["DATA", "TIPO", "STATUS", "TAG", "ANOTAÇÃO", "RESPONSÁVEL", "PRAZO", "FOTOS", "AUTOR"], ...notas]);
  wn["!cols"] = [18, 14, 12, 22, 80, 22, 12, 8, 26].map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "ITENS"); XLSX.utils.book_append_sheet(wb, wn, "HISTÓRICO");
  XLSX.writeFile(wb, `Ativo-${nome.replace(/[^\w-]+/g, "_")}-${hoje()}.xlsx`);
}
