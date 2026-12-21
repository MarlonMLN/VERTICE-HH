// ------------------------------------------------------------------ Coluna em árvore e filtro das equipes (pedido do MARLON, 10/12/2026)
/**
 * Mapa de Efetivo › Efetivo ganha uma coluna à esquerda com a árvore das equipes, montada igual ao organograma:
 * Gerente de produção › setor › coordenador › engenheiro › supervisor › encarregado (equipe), cada um com a quantidade
 * de pessoas. Clicar num item mostra na tabela só as pessoas abaixo dele.
 * O botão "Filtrar equipe" (no Efetivo e no Organograma, junto das contagens) escolhe um coordenador, um engenheiro
 * e/ou um supervisor; o organograma, a árvore e a tabela passam a mostrar só esse ramo.
 */
const orgFiltro = () => estado.orgFiltro = estado.orgFiltro || {};
const orgFiltroAtivo = () => { const F = orgFiltro(); return !!(F.coord || F.eng || F.sup); };
const orgMesmo = (a, b) => !!a && !!b && (normItem(a) === normItem(b) || orgMesmoNome(a, b) || orgMesmoNome(b, a));

/** Cópia do organograma montado só com o ramo do coordenador / engenheiro / supervisor escolhidos. */
function orgFiltrar(O, F = orgFiltro()) {
  if (!F.coord && !F.eng && !F.sup) return O;
  const novo = new Map(O.engs.map(e => [e, { ...e, filhos: [...e.filhos], eqs: [...(e.eqs || [])], diretos: [...(e.diretos || [])] }]));
  novo.forEach(n => { if (n.pai) n.pai = novo.get(n.pai) || null; });
  let l = [...novo.values()];
  const limpa = n => { n.eqs = []; n.diretos = []; };
  if (F.coord) {
    const c = l.find(e => orgEhCoord(e) && orgMesmo(e.nome, F.coord));
    l = c ? l.filter(e => e === c || e.pai === c) : [];
  }
  if (F.eng) {
    const e = l.find(k => k.cargo === "eng" && orgMesmo(k.nome, F.eng));
    l = e ? l.filter(k => k === e || k === e.pai) : [];
    l.forEach(k => { if (k !== e) { k.filhos = []; limpa(k); } });
  }
  if (F.sup) {
    l.forEach(k => { k.filhos = k.filhos.filter(s => orgMesmo(s.nome, F.sup)); if (!(k.supsMesmo || []).some(x => x === normItem(F.sup))) limpa(k); });
    const tem = l.filter(k => k.filhos.length || k.eqs.length);
    l = l.filter(k => tem.includes(k) || tem.some(t => t.pai === k));
  }
  const setores = O.setores.map(x => ({ ...x, engs: l.filter(e => e.setor === x.nome) })).filter(x => x.engs.length)
    .map(x => ({ ...x, pessoas: x.engs.reduce((n, e) => n + orgQtdEng(e), 0) }));
  const total = setores.reduce((n, x) => n + x.pessoas, 0);
  return { ...O, engs: l, setores, total, prodDiretos: [], gerDiretos: [], semEquipe: [], filtrado: true };
}

/** Opções do filtro: coordenadores, engenheiros e supervisores do organograma (os engenheiros/supervisores seguem o que já foi escolhido acima). */
function orgOpcoesFiltro(O, F = orgFiltro()) {
  const coords = O.engs.filter(orgEhCoord).map(e => e.nome);
  const soCoord = F.coord ? orgFiltrar(O, { coord: F.coord }) : O;
  const engs = soCoord.engs.filter(e => e.cargo === "eng" && e.nome !== ORG_SEM_ENG).map(e => e.nome);
  const acima = F.coord || F.eng ? orgFiltrar(O, { coord: F.coord, eng: F.eng }) : O;
  const sups = acima.engs.flatMap(e => e.filhos.map(s => s.nome)).filter(n => !/^Sem /.test(n));
  const ord = l => [...new Set(l)].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return { coords: ord(coords), engs: ord(engs), sups: ord(sups) };
}

/** Botão "Filtrar equipe" com o menu de coordenador, engenheiro e supervisor. */
function orgBotaoFiltro(O) {
  const F = orgFiltro(), op = orgOpcoesFiltro(O, F);
  const sel = (k, rot, l) => `<label>${rot}<select onchange="orgMudarFiltro('${k}',this.value)"><option value="">Todos</option>${l.map(n => `<option ${F[k] && normItem(F[k]) === normItem(n) ? "selected" : ""} value="${esc(n)}">${esc(n)}</option>`).join("")}</select></label>`;
  const n = ["coord", "eng", "sup"].filter(k => F[k]).length;
  return `<div class="menu org-filtro-menu"><button class="bt-sec ${n ? "ativo-filtro" : ""}" title="Mostrar só a equipe de um coordenador, engenheiro ou supervisor" onclick="alternarMenu(this)">⏷ Filtrar equipe${n ? ` (${n})` : ""}</button>
    <div class="menu-lista org-filtro" onclick="event.stopPropagation()">${sel("coord", "Coordenador", op.coords)}${sel("eng", "Engenheiro", op.engs)}${sel("sup", "Supervisor", op.sups)}
    ${n ? `<button class="bt-sec" onclick="orgLimparFiltro()">✕ Limpar filtro</button>` : ""}</div></div>`;
}
function orgMudarFiltro(k, v) {
  const F = orgFiltro(); F[k] = v;
  // Trocar o de cima limpa os de baixo, que podem não pertencer mais ao ramo.
  if (k === "coord") { F.eng = ""; F.sup = ""; } if (k === "eng") F.sup = "";
  estado.efArvSel = ""; estado.orgScroll = null; desenhar();
  // Deixa o menu aberto para escolher o próximo nível.
  setTimeout(() => { const b = document.querySelector(".org-filtro-menu > button"); if (b) alternarMenu(b); }, 0);
}
function orgLimparFiltro() { estado.orgFiltro = {}; estado.efArvSel = ""; estado.orgScroll = null; desenhar(); }
/** Chip com o filtro escolhido, ao lado do botão. */
function orgChipFiltro() {
  const F = orgFiltro(); if (!orgFiltroAtivo()) return "";
  const p = [["coord", "Coordenador"], ["eng", "Engenheiro"], ["sup", "Supervisor"]].filter(([k]) => F[k]).map(([k, r]) => `${r}: <b>${esc(F[k])}</b>`).join(" › ");
  return `<span class="org-chip">${p}<button class="bt-ic" title="Limpar filtro" onclick="orgLimparFiltro()">✕</button></span>`;
}

// ---- Árvore das equipes
/** Nó da árvore: { k, tipo, nome, pessoas (lista de pessoas abaixo dele), filhos }. */
function efArvMontar(O) {
  const doEq = q => q.pessoas.map(x => x.c), dir = (k, l, quem) => l?.length ? [{ k, tipo: "dir", nome: "Sem encarregado (direto ao " + quem + ")", pessoas: l.map(x => x.c), filhos: [] }] : [];
  const eq = (pre, q) => ({ k: pre + "|enc:" + q.nome, tipo: "enc", nome: q.nome, sup: q.sup, pessoas: doEq(q), filhos: [] });
  const junta = (n, f) => ({ ...n, filhos: f, pessoas: [...new Set([...(n.pessoas || []), ...f.flatMap(x => x.pessoas)])] });
  const sup = (pre, s) => { const k = pre + "|sup:" + s.nome; return junta({ k, tipo: "sup", nome: s.nome }, [...s.eqs.map(q => eq(k, q)), ...dir(k + "|dir", s.diretos, "supervisor")]); };
  const eng = (pre, e, engs) => { const k = pre + "|" + e.cargo + ":" + e.nome;
    const filhos = [...engs.filter(x => x.pai === e).map(x => eng(k, x, engs)), ...e.filhos.map(s => sup(k, s)), ...(e.eqs || []).map(q => eq(k, q)), ...dir(k + "|dir", e.diretos, e.cargo === "eng" ? "engenheiro" : "coordenador")];
    return junta({ k, tipo: e.cargo === "eng" ? "eng" : e.cargo === "ger" ? "ger" : "coord", nome: e.nome }, filhos); };
  const setores = O.setores.map(x => { const k = "set:" + x.nome;
    const topo = x.engs.filter(e => !e.direto && (orgEhCoord(e) || !e.pai || !x.engs.includes(e.pai)));
    const f = [...topo.map(e => eng(k, e, x.engs)), ...x.engs.filter(e => e.direto).flatMap(e => [...e.filhos.map(s => sup(k, s)), ...(e.eqs || []).map(q => eq(k, q)), ...dir(k + "|dg", e.diretos, "gerente")]),
      ...(x.nome === ORG_PROD ? dir(k + "|dp", O.prodDiretos, "gerente de produção") : [])];
    return junta({ k, tipo: "setor", nome: x.nome === ORG_PROD ? "PRODUÇÃO" + (O.gerProd ? " · " + O.gerProd : "") : x.nome.toUpperCase() }, f); });
  return junta({ k: "raiz", tipo: "raiz", nome: O.gerente ? "Gerente · " + O.gerente : "Efetivo" }, [...setores, ...dir("raiz|dir", O.gerDiretos, "gerente de projeto")]);
}
const EF_ARV_IC = { raiz: "▣", setor: "📁", ger: "👔", coord: "🧭", eng: "📐", sup: "👷", enc: "👥", dir: "👤" };
function efArvAchar(n, k) { if (n.k === k) return n; for (const f of n.filhos) { const a = efArvAchar(f, k); if (a) return a; } return null; }
/** Caminho até o nó (para o título da tabela). */
function efArvCaminho(n, k, c = []) { if (n.k === k) return [...c, n]; for (const f of n.filhos) { const a = efArvCaminho(f, k, [...c, n]); if (a) return a; } return null; }
function efArvHtml(R, ed) {
  const fech = estado.efArvFech = estado.efArvFech || new Set(), sel = estado.efArvSel || "raiz";
  const no = (n, nv) => { const tem = n.filhos.length, ab = !fech.has(n.k);
    return `<li><div class="efarv-l ${sel === n.k ? "sel" : ""} efarv-${n.tipo}" style="padding-left:${4 + nv * 14}px" data-k="${esc(n.k)}" onclick="efArvClique(event,this.dataset.k)">
      ${tem ? `<button class="efarv-ab" title="${ab ? "Recolher" : "Expandir"}" data-k="${esc(n.k)}" onclick="event.stopPropagation();efArvAbre(this.dataset.k)">${ab ? "⊟" : "⊞"}</button>` : `<span class="efarv-ab">└</span>`}
      <span class="efarv-ic">${EF_ARV_IC[n.tipo] || ""}</span><span class="efarv-n">${esc(n.nome)}</span><span class="efarv-q">(${n.pessoas.length})</span></div>
      ${tem && ab ? `<ul>${n.filhos.map(f => no(f, nv + 1)).join("")}</ul>` : ""}</li>`; };
  return `<div class="efarv cartao"><div class="efarv-cab"><b>Equipes</b><span class="espaco"></span><button class="bt-ic" title="Expandir tudo" onclick="estado.efArvFech=new Set();desenhar()">⊞</button><button class="bt-ic" title="Recolher até os supervisores" onclick="efArvRecolher()">⊟</button>${ed ? `<button class="bt-ic efarv-mais" title="Cadastrar pessoa" onclick="dialogoEfm()">+</button>` : ""}</div><ul class="efarv-raiz">${no(R, 0)}</ul></div>`;
}
function efArvClique(ev, k) { estado.efArvSel = k; desenhar(); }
function efArvAbre(k) { const f = estado.efArvFech = estado.efArvFech || new Set(); f.has(k) ? f.delete(k) : f.add(k); desenhar(); }
function efArvRecolher() {
  const R = efArvMontar(orgFiltrar(orgMontar())), f = new Set();
  const anda = n => { if (n.tipo === "sup") f.add(n.k); n.filhos.forEach(anda); }; anda(R);
  estado.efArvFech = f; desenhar();
}
/** Pessoas que a árvore/filtro deixam na tabela do Efetivo (null = todas). Título da equipe escolhida. */
function efArvRecorte() {
  const sel = estado.efArvSel || "raiz";
  if (!orgFiltroAtivo() && sel === "raiz") return { R: null, ids: null, titulo: "" };
  const O = orgFiltrar(orgMontar()), R = efArvMontar(O);
  const n = efArvAchar(R, sel) || R;
  if (n === R && !orgFiltroAtivo()) return { R, ids: null, titulo: "" };
  const cam = efArvCaminho(R, n.k) || [n];
  const nomeTipo = { setor: "Setor", ger: "Gerente", coord: "Coordenador", eng: "Engenheiro", sup: "Supervisor", enc: "Equipe", dir: "" };
  const titulo = n === R ? orgChipTexto() : cam.slice(1).map(x => `${nomeTipo[x.tipo] ? nomeTipo[x.tipo] + " " : ""}${x.nome}`).join(" › ");
  return { R, ids: new Set(n.pessoas.map(c => c.id).filter(Boolean)), nomes: new Set(n.pessoas.map(c => normItem(c.nome))), titulo };
}
const orgChipTexto = () => { const F = orgFiltro(); return [["coord", "Coordenador"], ["eng", "Engenheiro"], ["sup", "Supervisor"]].filter(([k]) => F[k]).map(([k, r]) => `${r} ${F[k]}`).join(" › "); };
