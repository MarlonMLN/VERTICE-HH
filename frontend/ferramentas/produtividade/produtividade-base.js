// ------------------------------------------------------------------ Produtividade: dados e cálculos (pedido do MARLON, 02/12/2026)
/**
 * Base comum da ferramenta Índices de Produtividade e da tela Produtividade da Programação.
 * Banco: tabela prod_itens (backend/supabase/produtividade.sql), um registro por item, com o tipo:
 *   indice  · biblioteca central de índices (id "i:<uuid>")
 *   vinculo · índice e ponderação de uma atividade da Programação (id "v:<id da atividade>"): vale em todas as semanas
 *   curva   · uma versão das curvas de efetivo ou de quantidade (id "c:<uuid>"); as versões antigas ficam guardadas
 *   just    · justificativa de programação abaixo da capacidade (id "j:<uuid>")
 *   cfg     · versões em uso e parâmetros da análise (id "cfg")
 * A programação continua só em programacoes_campo: aqui ela é lida, nunca copiada.
 * Fórmulas documentadas em docs/PRODUTIVIDADE.md (cada número da tela diz de onde veio).
 */
const PD_DISCS = ["ELÉTRICA", "MECÂNICA", "CALDEIRARIA", "ESTRUTURA METÁLICA", "TUBULAÇÃO", "CIVIL", "EQUIPAMENTOS"];
const PD_MOTIVOS = [
  ["Falta de materiais", "ext"], ["Falta de equipamentos", "ext"], ["Frente de serviço não liberada", "ext"],
  ["Interferência de outras disciplinas", "ext"], ["Restrições de engenharia", "ext"], ["Falta de efetivo", "int"],
  ["Indisponibilidade de equipamentos de apoio", "ext"], ["Restrições de segurança", "ext"], ["Aguardando liberação da fiscalização", "ext"],
  ["Falha de planejamento", "int"], ["Outros motivos", ""]];
const PD_NATUREZA = { ext: "Restrição externa à equipe", int: "Falha interna (planejamento)" };
const PD_FORMAS = { HH_POR_UNIDADE: "HH por unidade", UNIDADE_POR_HH: "Unidade por HH" };
const PD_LIM_PADRAO = { baixo: 85, alto: 105 };

// ---- Dados
const pdItens = () => estado.dados?.prod || [];
const pdDoTipo = t => pdItens().filter(x => x.tipo === t);
const pdItem = id => pdItens().find(x => x.id === id);
const pdIndices = () => pdDoTipo("indice");
const pdCfg = () => ({ lim: { ...PD_LIM_PADRAO }, futuro: "disp", horizonte: 4, ...(pdItem("cfg")?.dados || {}) });
/** HH de um profissional numa semana: o que está em Produtividade › Configuração, senão jornada × dias dos parâmetros de capacidade. */
function pdHHSemana() {
  const v = Number(pdCfg().hhSemana); if (v > 0) return v;
  let cf = CFG_PADRAO; try { cf = cfgTablet(); } catch (e) {}
  return (Number(cf.jornada) || 8.8) * (Number(cf.diasPorSemana) || 5);
}
function pdAvisoBanco() {
  return estado.dados?.faltaProd ? `<div class="cartao aviso-banco">Falta criar a tabela da Produtividade: rode <b>backend/supabase/produtividade.sql</b> no SQL Editor do Supabase (desligue a tradução automática do navegador antes de colar).</div>` : "";
}
function pdErroTexto(error) {
  const m = String(error?.message || error || ""), cod = String(error?.code || "");
  if (/PGRST205|42P01/.test(cod) || /does not exist|schema cache|could not find the table/i.test(m))
    return "A tabela da Produtividade não existe no banco. Rode backend/supabase/produtividade.sql no SQL Editor do Supabase.";
  if (cod === "42501" || /row-level security|permission denied/i.test(m))
    return "O banco recusou a gravação para a sua conta (permissão da ferramenta ou disciplina). Detalhe: " + m;
  return "Não foi possível salvar: " + ((typeof traduzir === "function" && traduzir(m)) || m) + (cod ? ` (código ${cod})` : "");
}
async function pdGravar(regs) {
  regs = [].concat(regs).map(r => ({ autor: r.autor || meuId(), ...r, atualizado_em: new Date().toISOString() }));
  for (let i = 0; i < regs.length; i += 200) {
    let error;
    try { ({ error } = await sb.from("prod_itens").upsert(regs.slice(i, i + 200))); } catch (e) { error = e; }
    if (error) { const t = pdErroTexto(error); console.warn("Produtividade:", error); aviso(t); if (/não existe no banco/.test(t)) { estado.dados.faltaProd = true; desenhar(); } return false; }
  }
  const ids = new Set(regs.map(r => r.id));
  estado.dados.prod = pdItens().filter(x => !ids.has(x.id)).concat(regs);
  estado.dados.faltaProd = false; pdCache = null; desenhar();
  return true;
}
async function pdApagar(id) {
  let error;
  try { ({ error } = await sb.from("prod_itens").delete().eq("id", id)); } catch (e) { error = e; }
  if (error) { aviso(pdErroTexto(error)); return false; }
  estado.dados.prod = pdItens().filter(x => x.id !== id); pdCache = null; desenhar(); return true;
}
/** Versões anteriores de um registro (histórico gravado pelo banco a cada alteração ou exclusão). */
async function pdHistorico(id) {
  try {
    const { data, error } = await sb.from("historico_registros").select("*").eq("tabela", "prod_itens").eq("registro_id", id).order("em", { ascending: false });
    if (error) throw error; return data || [];
  } catch (e) { return null; }
}

// ---- Textos e números
const pdNorm = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
/** Unidade padronizada só para comparar (a original continua gravada como veio). */
function pdUnd(u) {
  const t = String(u ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\.$/, "").replace(/\s+/g, "").trim();
  if (!t || t === "-" || t === "—") return "";
  if (/^(t|ton|tons|tonelada|toneladas)$/.test(t)) return "t";
  if (/^(m|ml|mt|mts|metro|metros|metrolinear)$/.test(t)) return "m";
  if (/^(un|und|unid|unidade|unidades|pc|pç|pca|peca|pecas|u)$/.test(t)) return "un";
  if (/^(m2|m²|metroquadrado)$/.test(t)) return "m²";
  if (/^(m3|m³|metrocubico)$/.test(t)) return "m³";
  if (/^(pol|in|polegada|polegadas|pol\.diam|id|polxm)$/.test(t)) return "pol";
  return t;
}
const pdNum = (v, c = 2) => v == null || !isFinite(v) ? "—" : num(v, c);
const pdPct = v => v == null || !isFinite(v) ? "—" : num(v * 100, 0) + "%";
/** Número digitado em pt-BR ("1.234,5" ou "0,8") ou número do Excel. */
function pdLerNum(v) {
  if (typeof v === "number") return isFinite(v) ? v : null;
  let t = String(v ?? "").trim().replace("%", ""); if (!t || t === "-") return null;
  t = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = Number(t); return isFinite(n) ? n : null;
}
/** Ponderação lida como fração (100%, 100, 1 e 0,8 viram 1 e 0,8). */
function pdLerPond(v) {
  const s = String(v ?? "").trim(), n = pdLerNum(v); if (n == null) return null;
  return /%/.test(s) || n > 1.5 ? n / 100 : n;
}
const pdUIdx = ix => ix.forma === "UNIDADE_POR_HH" ? `${ix.und || "(sem unid.)"}/HH` : `HH/${ix.und || "(sem unid.)"}`;
const pdTxtIdx = ix => ix ? `${num(Number(ix.valor) || 0, 4)} ${pdUIdx(ix)}` : "";

// ---- Semanas (segunda-feira ISO, igual à Programação)
/** Segunda-feira da semana ISO [n] do ano [ano]. */
function pdSegundaIso(ano, n) {
  const j4 = new Date(Date.UTC(ano, 0, 4)), seg = new Date(j4); seg.setUTCDate(j4.getUTCDate() - ((j4.getUTCDay() + 6) % 7) + (n - 1) * 7);
  return seg.toISOString().slice(0, 10);
}
// Ano da semana ISO = ano da quinta-feira (a S01/26 começa em 29/12/2025).
const pdRotSem = iso => { const q = new Date(iso + "T12:00:00Z"); q.setUTCDate(q.getUTCDate() - ((q.getUTCDay() + 6) % 7) + 3); return nomeSemana(iso).replace("Sem_", "S") + "/" + String(q.getUTCFullYear()).slice(2); };
function pdIntervalo(de, ate) { const l = []; if (!de || !ate) return l; for (let s = de; s <= ate && l.length < 300; s = addDias(s, 7)) l.push(s); return l; }

// ---- Disciplinas: blocos da Programação (ordem do administrador) ligados a cada disciplina das curvas e dos índices
const pdPrimeira = t => normBloco(t).split(" ")[0] || "";
/** Blocos (posições em ordemBlocos) de uma disciplina: o bloco do mesmo nome, ou os que começam com a mesma palavra (EQUIPAMENTOS → os dois blocos de equipamentos). */
function pdBlocosDe(disc) {
  let ob = []; try { ob = ordemBlocos(); } catch (e) { return []; }
  const p = pdPrimeira(disc), out = new Set(), c = casaBloco(disc);
  if (c >= 0) out.add(c);
  if (p.length >= 4) ob.forEach((o, i) => { if (pdPrimeira(o.nome) === p) out.add(i); });
  return [...out];
}
const pdMesmaDisc = (a, b) => { const x = pdNorm(a), y = pdNorm(b); return !!x && !!y && (x === y || normBloco(a) === normBloco(b) || (x.length >= 6 && y.length >= 6 && x.slice(0, 6) === y.slice(0, 6))); };
/** A conta pode gravar nesta disciplina (administrador: todas; técnico: as do perfil). */
function pdPodeDisc(d) {
  if (ehGerente()) return true;
  const ds = minhasDiscs(); if (!ds.length) return !ehApresentador();
  return ds.some(x => pdMesmaDisc(x, d) || pdBlocosDe(x).some(b => pdBlocosDe(d).includes(b)));
}

// ---- Índice de uma atividade da Programação
/** Vínculo gravado (biblioteca) ou, sem ele, o índice da atividade na Tabela (cadastro da conta / tablet). */
function pdIndiceDaAtividade(l) {
  if (!l?.id) return null;
  const v = pdItem("v:" + l.id)?.dados;
  if (v?.idx) return { ...v.idx, pond: v.pond != null ? Number(v.pond) : (v.idx.pond ?? 1), origem: "biblioteca", em: v.em, por: v.por };
  try {
    const a = (estado.tabelaSem || mapaTabela()).get(l.id);
    if (a?.indiceId) {
      const i = T("indices_produtividade").find(x => x.id === a.indiceId);
      if (i && Number(i.valor) > 0) return { id: i.id, cod: i.codigo, valor: Number(i.valor), forma: i.tipo || "HH_POR_UNIDADE", und: i.unidade, desc: i.descricao, pond: a.ponderacao != null ? Number(a.ponderacao) / 100 : 1, origem: "Tabela" };
    }
  } catch (e) {}
  return null;
}
/**
 * HH de uma quantidade com um índice (docs/PRODUTIVIDADE.md, fórmula 1):
 *   HH por unidade: HH = quantidade × índice × ponderação · Unidade por HH: HH = quantidade ÷ índice × ponderação.
 * Unidade da atividade diferente da do índice: não calcula (status "und"). Atividade sem unidade: calcula e avisa.
 */
function pdHH(q, ix, undAtv) {
  if (!ix || !(Number(ix.valor) > 0)) return { hh: null, st: "semIdx" };
  const ua = pdUnd(undAtv), ui = pdUnd(ix.und);
  if (ua && ui && ua !== ui) return { hh: null, st: "und", msg: `Unidade da atividade (${undAtv}) diferente da do índice (${ix.und})` };
  const p = ix.pond != null && isFinite(ix.pond) ? Number(ix.pond) : 1, v = Number(ix.valor), qq = Number(q) || 0;
  const hh = (ix.forma === "UNIDADE_POR_HH" ? qq / v : qq * v) * p;
  return { hh, st: ua ? "ok" : "semUnd", msg: ua ? "" : "Atividade sem unidade: usada a do índice" };
}
/** HH programada e realizada de uma linha de atividade. */
function pdHHLinha(l) {
  const ix = pdIndiceDaAtividade(l), und = l.und || (estado.tabelaSem ? comTabela(l, estado.tabelaSem).und : "");
  if (String(und).trim() === "%") return { ix, hhP: null, hhR: null, st: ix ? "und" : "semIdx", msg: "Atividade em %: o índice precisa da quantidade física" };
  const p = pdHH(somar(l.prog), ix, und), r = pdHH(somar(l.real), ix, und);
  return { ix, hhP: p.hh, hhR: r.hh, st: p.st, msg: p.msg };
}

// ---- Curvas
const pdCurvas = t => pdDoTipo("curva").filter(c => c.dados?.tipoCurva === t).sort((a, b) => String(b.dados.criado_em || "").localeCompare(String(a.dados.criado_em || "")));
/** Versão em uso (Configuração); sem escolha, a mais nova. */
function pdCurvaAtiva(t) { const l = pdCurvas(t), id = pdCfg()[t]; return l.find(c => c.id === id) || l[0] || null; }

// ---- Programação por semana (linhas que a conta enxerga, sem repetir atividade)
let pdCache = null;
function pdAssinatura() { const d = estado.dados; return [d?.em, (d?.programacoes || []).map(p => p.id + (p.dados?.revisao || "")).join(","), pdItens().length, estado.prog?.sujo ? Date.now() : ""].join("|"); }
function pdSemanasProg() {
  const m = new Map();
  (estado.dados?.programacoes || []).forEach(p => {
    const ls = p.dados?.linhas || [], bl = blocoDasLinhas(ls), x = m.get(p.inicio) || { linhas: [], ids: new Set() };
    ls.forEach((l, i) => {
      if (l.t !== "a" || (l.id && x.ids.has(l.id))) return;
      if (!veTudo() && !linhaMinha(l)) return;
      if (l.id) x.ids.add(l.id); x.linhas.push({ l, b: bl[i] });
    });
    m.set(p.inicio, x);
  });
  return m;
}
/** Tudo o que a análise precisa, calculado uma vez por versão dos dados. */
function pdBase() {
  const assin = pdAssinatura();
  if (pdCache?.assin === assin) return pdCache;
  try { estado.tabelaSem = estado.tabelaSem || mapaTabela(); } catch (e) {}
  const sem = pdSemanasProg();
  sem.forEach(x => x.linhas.forEach(o => { o.c = pdHHLinha(o.l); }));
  return pdCache = { assin, sem };
}

/** Disciplinas da análise: as da curva de efetivo em uso (sem as de total agregado) e os blocos da Programação sem curva. */
function pdDisciplinas() {
  const cv = pdCurvaAtiva("efetivo"), out = [], usados = new Set();
  (cv?.dados?.series || []).filter(s => !s.agregado).forEach(s => {
    const blocos = (s.blocos?.length ? s.blocos.map(n => { try { return casaBloco(n); } catch (e) { return -1; } }).filter(i => i >= 0) : pdBlocosDe(s.disc));
    blocos.forEach(b => usados.add(b)); out.push({ nome: s.disc, blocos, serie: s });
  });
  let ob = []; try { ob = ordemBlocos(); } catch (e) {}
  const temLinha = new Set(); pdBase().sem.forEach(x => x.linhas.forEach(o => o.b >= 0 && temLinha.add(o.b)));
  ob.forEach((o, i) => { if (!usados.has(i) && temLinha.has(i) && !/^HH\b/.test(normBloco(o.nome))) out.push({ nome: o.nome, blocos: [i], serie: null }); });
  return out.filter(d => veTudo() || ehAdmin() || pdPodeDisc(d.nome));
}
/** Colaboradores diretos ativos do cadastro do Efetivo nesta disciplina (efetivo disponível quando a curva não tem o dado). */
function pdEfetivoCadastro(d) {
  let l = []; try { l = unirPorNome(T("colaboradores")); } catch (e) { try { l = T("colaboradores"); } catch (e2) {} }
  const bs = new Set(d.blocos);
  return l.filter(c => c.ativo !== 0 && c.ativo !== false && !/INDIRET/.test(pdNorm(c.tipo)) && c.disciplina
    && (pdMesmaDisc(c.disciplina, d.nome) || pdBlocosDe(c.disciplina).some(b => bs.has(b)))).length;
}

/**
 * Capacidade de uma disciplina numa semana (docs/PRODUTIVIDADE.md, fórmulas 2 a 6). Cada valor traz a origem.
 * filtroTipo: só as atividades deste TIPO (painel).
 */
function pdCapacidade(d, iso, filtroTipo = "") {
  const H = pdHHSemana(), cfg = pdCfg(), s = d.serie?.sem?.[iso] || {}, base = pdBase().sem.get(iso), bs = new Set(d.blocos);
  const prev = s.p != null ? Number(s.p) : null;
  let disp = s.d != null ? Number(s.d) : null, origemDisp = disp != null ? "curva" : "";
  if (disp == null && iso >= segundaDe(hoje())) { const n = pdEfetivoCadastro(d); if (n) { disp = n; origemDisp = "cadastro do Efetivo"; } }
  let hhP = 0, hhR = 0, n = 0, semIdx = 0, und = 0;
  const linhas = (base?.linhas || []).filter(o => bs.has(o.b) && (!filtroTipo || pdNorm(o.l.tipo) === pdNorm(filtroTipo)));
  linhas.forEach(o => { if (!(somar(o.l.prog) > 0) && !(somar(o.l.real) > 0)) return; n++;
    if (o.c.hhP == null) { if (o.c.st === "und") und++; else semIdx++; return; }
    hhP += o.c.hhP; hhR += o.c.hhR || 0; });
  const restr = pdJustificativas().filter(j => j.dados.semana === iso && j.dados.status !== "Resolvida" && (pdMesmaDisc(j.disciplina, d.nome) || pdBlocosDe(j.disciplina).some(b => bs.has(b))));
  const hhRestr = restr.reduce((t, j) => t + (Number(j.dados.hh) || 0), 0);
  const hhDisp = disp != null ? disp * H : null, hhPrev = prev != null ? prev * H : null;
  const cap = hhDisp != null ? Math.max(0, hhDisp - hhRestr) : null;
  const util = hhDisp ? hhP / hhDisp : null, nec = hhP / H;
  const st = [];
  if (util != null && n) st.push(util > cfg.lim.alto / 100 ? "acima" : util < cfg.lim.baixo / 100 ? "abaixo" : "dentro");
  if (prev != null && disp != null && disp < prev * 0.95) st.push("insuf");
  if (util != null && util < cfg.lim.baixo / 100 && n) st.push("ocioso");
  if (disp != null && nec > disp && (prev == null || nec > prev)) st.push("incomp");
  return { d, iso, H, prev, disp, origemDisp, hhPrev, hhDisp, hhP, hhR, nec, util, cap, hhRestr, restr, dif: hhDisp != null ? hhDisp - hhP : null, n, semIdx, und, st, linhas };
}
const PD_ST = {
  dentro: { t: "Dentro da capacidade", cor: "#2E9E5B", ic: "✓" }, abaixo: { t: "Abaixo da capacidade", cor: "#F08C1A", ic: "▼" },
  acima: { t: "Acima da capacidade", cor: "#E0413A", ic: "▲" }, insuf: { t: "Efetivo insuficiente", cor: "#B3261E", ic: "!" },
  ocioso: { t: "Efetivo ocioso", cor: "#8A5A00", ic: "◔" }, incomp: { t: "Programação incompatível com o efetivo", cor: "#7B1FA2", ic: "✕" }
};
const pdSelo = k => PD_ST[k] ? `<span class="pd-selo" style="--c:${PD_ST[k].cor}" title="${PD_ST[k].t}"><i>${PD_ST[k].ic}</i>${PD_ST[k].t}</span>` : "";

// ---- Justificativas
const pdJustificativas = () => pdDoTipo("just").sort((a, b) => String(b.dados.semana || "").localeCompare(String(a.dados.semana || "")));

// ---- Curvas de quantidade × realizado × programação (docs/PRODUTIVIDADE.md, fórmulas 7 a 12)
/** A atividade entra na categoria? Bloco da disciplina, uma das palavras no TIPO (ou na atividade, sem tipo) e unidade compatível. */
function pdCasaCategoria(o, s, bs) {
  if (!bs.has(o.b)) return false;
  const pal = String(s.palavras || "").split(/[,;]/).map(pdNorm).filter(Boolean);
  const alvo = pdNorm(o.l.tipo || o.l.atividade);
  if (pal.length && !pal.some(p => alvo.includes(p))) return false;
  const ua = pdUnd(o.l.und || (estado.tabelaSem ? comTabela(o.l, estado.tabelaSem).und : "")), uc = pdUnd(s.und);
  return !(ua && uc && ua !== uc) && ua !== "%";
}
/** Índice de referência da categoria: o escolhido nela; sem ele, o da biblioteca com a mesma disciplina, palavra e unidade (se for um só). */
function pdIndiceCategoria(s) {
  if (s.idx?.valor > 0) return { ...s.idx, origem: "categoria" };
  const pal = String(s.palavras || "").split(/[,;]/).map(pdNorm).filter(Boolean), uc = pdUnd(s.und);
  const c = pdIndices().map(x => x.dados).filter(x => x.ativo !== false && pdMesmaDisc(x.disc, s.disc) && (!uc || pdUnd(x.und) === uc)
    && pal.some(p => pdNorm(x.tipoAtv + " " + x.desc).includes(p)));
  const vals = [...new Set(c.map(x => `${x.valor}|${x.forma}|${x.pond}`))];
  return vals.length === 1 ? { ...c[0], origem: "biblioteca (" + c[0].cod + ")" } : null;
}
function pdAnaliseCategoria(s, s0) {
  const base = pdBase().sem, bs = new Set(pdBlocosDe(s.disc)), sem = s.sem || {};
  const semanas = Object.keys(sem).sort(), ultimaReal = semanas.filter(w => sem[w].r != null).pop() || "";
  const ini = s.ini || {}, prevAte = w => (Number(ini.p) || 0) + semanas.filter(x => x <= w).reduce((t, x) => t + (Number(sem[x].p) || 0), 0);
  const realSem = w => {
    if (sem[w]?.r != null) return { v: Number(sem[w].r), o: "curva" };
    if (w <= ultimaReal) return { v: 0, o: "curva" };
    const x = base.get(w); if (!x) return { v: null, o: "" };
    const ls = x.linhas.filter(o => pdCasaCategoria(o, s, bs));
    return { v: ls.reduce((t, o) => t + somar(o.l.real), 0), o: "programação", n: ls.length };
  };
  let ra = Number(ini.r) || 0; const origens = new Set();
  const todas = [...new Set([...semanas, ...base.keys()])].sort().filter(w => w < s0);
  todas.forEach(w => { const r = realSem(w); if (r.v != null) { ra += r.v; if (r.v) origens.add(r.o); } });
  const anterior = addDias(s0, -7), paAnt = prevAte(anterior), total = prevAte(semanas[semanas.length - 1] || s0);
  const x0 = base.get(s0), progS = x0 ? x0.linhas.filter(o => pdCasaCategoria(o, s, bs)).reduce((t, o) => t + somar(o.l.prog), 0) : 0;
  const fim = semanas[semanas.length - 1] || s0;
  return { s, s0, pa: paAnt, ra, atraso: paAnt - ra, avanco: total ? ra / total : null, total, prevSem: Number(sem[s0]?.p) || 0, progS,
    origens: [...origens], fim, prevAte, semanas, ix: pdIndiceCategoria(s) };
}
/**
 * Plano de recuperação de uma disciplina (fórmula 12): semana a semana, a capacidade (HH) primeiro cobre o previsto da curva;
 * a sobra recupera o atraso, repartida entre as categorias pelo tamanho do atraso de cada uma (em HH).
 * Capacidade das semanas futuras: efetivo disponível atual mantido, ou o previsto da curva (Configuração).
 */
function pdPlanoDisciplina(d, cats, s0, horizonte) {
  const cfg = pdCfg(), H = pdHHSemana(), c0 = pdCapacidade(d, s0);
  const ans = cats.map(s => pdAnaliseCategoria(s, s0));
  const fimCurva = ans.reduce((m, a) => a.fim > m ? a.fim : m, s0);
  const nSem = horizonte === "fim" ? Math.max(1, Math.round((Date.parse(fimCurva) - Date.parse(s0)) / 6048e5) + 1) : Number(horizonte) || 4;
  const semanas = []; for (let k = 0; k < nSem && k < 104; k++) semanas.push(addDias(s0, 7 * k));
  const hhU = a => a.ix ? pdHH(1, a.ix, a.s.und).hh : null;
  const resto = ans.map(a => Math.max(0, a.atraso));
  const linhas = [];
  let deficitHH = 0, semIdx = ans.some(a => !a.ix), recuperaEm = resto.every(r => r <= 0) ? s0 : "";
  semanas.forEach((w, k) => {
    const cw = k === 0 ? c0 : pdCapacidade(d, w);
    let disp = cw.disp;
    if (k > 0 && cfg.futuro !== "prev") disp = c0.disp != null ? c0.disp : cw.disp;
    if (k > 0 && cfg.futuro === "prev") disp = cw.prev;
    const capHH = disp != null ? Math.max(0, disp * H - (cw.hhRestr || 0)) : null;
    const manter = ans.map(a => Number(a.s.sem?.[w]?.p) || 0);
    const hhManter = ans.reduce((t, a, i) => t + (hhU(a) != null ? manter[i] * hhU(a) : 0), 0);
    let sobra = capHH != null ? capHH - hhManter : null;
    if (sobra != null && sobra < 0) { deficitHH += -sobra; sobra = 0; }
    const hhResto = ans.map((a, i) => hhU(a) != null ? resto[i] * hhU(a) : 0), totResto = hhResto.reduce((t, x) => t + x, 0);
    const rec = ans.map((a, i) => {
      if (!resto[i] || hhU(a) == null || sobra == null || !totResto) return 0;
      const hh = Math.min(hhResto[i], sobra * hhResto[i] / totResto); return hh / hhU(a);
    });
    rec.forEach((q, i) => { resto[i] = Math.max(0, resto[i] - q); });
    if (!recuperaEm && resto.every((r, i) => r <= 1e-6 || hhU(ans[i]) == null) && !semIdx) recuperaEm = w;
    linhas.push({ w, disp, capHH, hhManter, manter, rec, recomendado: manter.map((m, i) => m + rec[i]) });
  });
  // Recuperar tudo dentro do horizonte: o que faltar (em HH) vira déficit, e o déficit vira efetivo adicional.
  const restoHH = ans.reduce((t, a, i) => t + (hhU(a) != null ? resto[i] * hhU(a) : 0), 0);
  deficitHH += restoHH;
  const adicional = deficitHH > 0 ? Math.ceil(deficitHH / (H * semanas.length)) : 0;
  // Necessário na semana s0 para recuperar no horizonte (sem limite de capacidade): previsto + atraso ÷ semanas, ponderado pela curva.
  const necRec = ans.map(a => {
    const prevH = semanas.reduce((t, w) => t + (Number(a.s.sem?.[w]?.p) || 0), 0), at = Math.max(0, a.atraso);
    return prevH > 0 ? a.prevSem + at * a.prevSem / prevH : a.prevSem + at / semanas.length;
  });
  return { d, c0, ans, semanas, linhas, deficitHH, adicional, recuperaEm, semIdx, necRec, H };
}

// ---- Gráfico de linhas simples (um eixo só), com o valor ao parar o mouse em cada ponto
function pdGrafLinhas(rotulos, series, { unidade = "", altura = 210, vazio = "Sem dados para o período." } = {}) {
  const vals = series.flatMap(s => s.v.filter(v => v != null && isFinite(v)));
  if (!vals.length) return `<p class="mudo">${vazio}</p>`;
  const W = Math.min(760, Math.max(320, rotulos.length * 34)), Hh = altura, m = { l: 46, r: 10, t: 10, b: 26 };
  const mx = Math.max(...vals, 0) * 1.08 || 1, mn = Math.min(0, ...vals);
  const x = i => m.l + (rotulos.length === 1 ? (W - m.l - m.r) / 2 : i * (W - m.l - m.r) / (rotulos.length - 1));
  const y = v => m.t + (Hh - m.t - m.b) * (1 - (v - mn) / (mx - mn || 1));
  const grade = [0, .25, .5, .75, 1].map(f => { const v = mn + (mx - mn) * f; return `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" class="pd-grade"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" class="pd-eixo">${num(v, v >= 100 ? 0 : 1)}</text>`; }).join("");
  const esp = rotulos.length > 1 ? (W - m.l - m.r) / (rotulos.length - 1) : W, passo = Math.max(1, Math.ceil(64 / esp), Math.ceil(rotulos.length / 10));
  const rot = rotulos.map((r, i) => i % passo ? "" : `<text x="${x(i)}" y="${Hh - 8}" text-anchor="middle" class="pd-eixo">${esc(r)}</text>`).join("");
  const linhas = series.map(s => {
    let d = "", aberto = false;
    s.v.forEach((v, i) => { if (v == null || !isFinite(v)) { aberto = false; return; } d += (aberto ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); aberto = true; });
    const pts = s.v.map((v, i) => v == null || !isFinite(v) ? "" : `<circle cx="${x(i)}" cy="${y(v)}" r="${rotulos.length > 30 ? 2.5 : 4}" fill="${s.cor}" class="pd-ponto"><title>${esc(s.t)} · ${esc(rotulos[i])}: ${num(v, 2)} ${esc(unidade)}</title></circle>`).join("");
    return `<path d="${d}" fill="none" stroke="${s.cor}" stroke-width="2" ${s.tracejado ? `stroke-dasharray="6 4"` : ""}/>${pts}`;
  }).join("");
  return `<div class="pd-graf"><svg viewBox="0 0 ${W} ${Hh}" style="min-width:${Math.min(W, 640)}px" role="img">${grade}${rot}${linhas}</svg></div>
    <div class="gl-leg pequena">${series.map(s => `<div><i style="background:${s.cor}"></i><span>${esc(s.t)}</span></div>`).join("")}</div>`;
}
