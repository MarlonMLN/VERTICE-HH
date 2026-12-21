// ------------------------------------------------------------------ Espelho do tablet
// Cada tablet envia as tabelas do app (projetos, efetivo, índices, notas, relatórios...) para a tabela "espelho".
function espelhos() { return estado.dados?.espelho || {}; }
/** Tablets que a conta enxerga: só o próprio; o administrador, todos. */
function tablets() { const e = espelhos(); if (!ehAdmin()) return e[meuId()] ? [meuId()] : []; return Object.keys(e).sort((a, b) => String(e[b]._em || "").localeCompare(String(e[a]._em || ""))); }
/**
 * Tabela do app. Cadastros e configurações (efetivo, listas, capacidade) são de cada conta: vêm sempre da conta
 * em uso (o administrador escolhe de qual conta), com as alterações feitas no web por cima. O resto vem do tablet escolhido.
 */
function T(nome) { if (TABS_CAD.has(nome)) return cadastrosDe(contaCad(), nome); const e = espelhos()[ehAdmin() ? estado.tablet : meuId()]; return (e && e[nome]) || []; }
/** Tabela do tablet escolhido, para ligar nomes às atividades dele (cadastros de outra conta: só o administrador lê). */
function Tdo(nome) { if (!TABS_CAD.has(nome) || estado.tablet === contaCad() || contaCad() === TODAS) return T(nome); return espelhos()[estado.tablet]?.[nome] || []; }
function cfgTablet() { return T("config")[0] || { ...CFG_PADRAO }; }
const mapa = l => Object.fromEntries(l.map(x => [x.id, x]));
/** Sem seletor no topo: os dados vêm do tablet da própria conta (sem tablet: o que sincronizou por último). O administrador troca em Configurações. */
function desenharSeletorTablet() {
  const l = tablets(), el = document.getElementById("seletorTablet");
  if (!ehAdmin()) estado.tablet = meuId();
  else if (!l.includes(estado.tablet)) estado.tablet = l.includes(meuId()) ? meuId() : (l[0] || null);
  if (el) el.innerHTML = "";
}
function semEspelho(o) {
  return vazio("Nada recebido do tablet ainda", `${o} aparecem aqui depois que o tablet sincronizar com a versão nova do app (Backup › Conta e sincronização › Sincronizar agora).
    ${estado.dados?.avisoEsp ? `<br><span class="erro">${esc(estado.dados.avisoEsp)}</span>` : ""}`);
}

// Datas do app: dia como número (dias desde 01/01/1970).
const diaDe = iso => Math.round(Date.parse(String(iso).slice(0, 10) + "T00:00:00Z") / 864e5);
const isoDia = d => new Date(d * 864e5).toISOString().slice(0, 10);
const hojeDia = () => diaDe(hoje());
const dsIso = d => ((new Date(d * 864e5).getUTCDay() + 6) % 7) + 1;
const segundaDia = d => d - dsIso(d) + 1;
const fmtDia = d => d == null ? "—" : dataBR(isoDia(d));
const curtaDia = d => { const [, m, x] = isoDia(d).split("-"); return `${x}/${m}`; };
function semanaIso(d) {
  const t = new Date(d * 864e5), dn = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - dn + 3);
  const p = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((t - p) / 864e5 - 3 + ((p.getUTCDay() + 6) % 7)) / 7);
}
const dataHoraMs = ms => ms ? new Date(Number(ms)).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";
const codAtv = a => a ? "ATV-" + String(a.seq || 0).padStart(4, "0") : "";
/**
 * Número (ATV-0000) para atividade criada no web: o próximo depois do maior do tablet e das programações.
 * Vai na linha da programação ("seq") e o tablet usa o mesmo número ao criar a atividade.
 */
function maiorSeqConhecido(extra = []) {
  let m = 0;
  T("atividades").forEach(a => { m = Math.max(m, Number(a.seq) || 0); });
  (estado.dados?.edicoes || []).forEach(e => { if (e.campos?._nova) m = Math.max(m, Number(e.campos.seq) || 0); });
  (estado.dados?.programacoes || []).forEach(p => (p.dados?.linhas || []).forEach(l => { m = Math.max(m, Number(l.seq) || 0); }));
  [...(estado.prog?.linhas || []), ...extra].forEach(l => { m = Math.max(m, Number(l.seq) || 0); });
  return m;
}
/** Dá número às atividades da programação que ainda não existem no tablet e não têm número. */
function numerarNovas(linhas) {
  const doTablet = new Set(T("atividades").map(a => a.id));
  let m = maiorSeqConhecido(linhas);
  linhas.forEach(l => { if (l.t === "a" && l.id && !doTablet.has(l.id) && !(Number(l.seq) > 0)) l.seq = ++m; });
}
/** Unidade cadastrada para o tipo (cadastro do tablet); sem cadastro, a mais usada nesse tipo. */
function unidadeDoTipo(tipo) {
  const k = String(tipo || "").trim().toLowerCase();
  if (!k) return "";
  const cad = T("tipos_unidades").find(x => String(x.tipo || "").trim().toLowerCase() === k && x.unidade);
  if (cad) return cad.unidade;
  const c = {};
  T("atividades").forEach(a => { if (String(a.tipo || "").trim().toLowerCase() === k && a.unidade) c[a.unidade] = (c[a.unidade] || 0) + 1; });
  (estado.dados?.programacoes || []).forEach(p => (p.dados?.linhas || []).forEach(l => { if (l.t === "a" && String(l.tipo || "").trim().toLowerCase() === k && l.und) c[l.und] = (c[l.und] || 0) + 1; }));
  return Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0] || "";
}
function tipoMudou(idTipo, idUnd) {
  const u = unidadeDoTipo(val(idTipo)), el = document.getElementById(idUnd);
  if (u && el) el.value = u;
}
/**
 * Encarregados/supervisores que a conta pode escolher numa atividade: os cadastrados na própria conta
 * (inclusive os da importação do efetivo); o administrador escolhe entre os de todas as contas.
 */
function contasDeCadastro() {
  if (!ehAdmin()) return [meuId()];
  return [...new Set([contaCad(), ...(estado.dados?.perfis || []).map(x => x.id), ...Object.keys(espelhos())].filter(Boolean))];
}
function cadastroEscolha(nome) {
  const vistos = new Set(), l = [];
  contasDeCadastro().forEach(u => (u === contaCad() ? T(nome) : cadastrosDe(u, nome)).forEach(x => {
    if (!x || !x.id || vistos.has(x.id)) return;
    vistos.add(x.id); l.push({ ...x, _conta: u });
  }));
  return l.sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
}
/** Nomes (sem repetir) dos ativos de um cadastro, para as listas de escolha. */
function nomesCadastro(nome) {
  const m = new Map();
  cadastroEscolha(nome).filter(x => x.ativo !== 0 && x.ativo !== false).forEach(x => { const k = normEf(x.nome); if (k && !m.has(k)) m.set(k, String(x.nome).trim()); });
  return [...m.values()];
}
/** Supervisor do encarregado: o do cadastro dele; sem isso, o mais comum entre os colaboradores da equipe. */
function supervisorDoEncarregado(e) {
  if (!e) return null;
  const sps = cadastroEscolha("supervisores"), achar = id => id ? sps.find(s => s.id === id) : null;
  let s = achar(e.supervisorId);
  if (s) return s;
  const c = {};
  cadastroEscolha("colaboradores").forEach(x => { if (x.encarregadoId === e.id && x.supervisorId) c[x.supervisorId] = (c[x.supervisorId] || 0) + 1; });
  return achar(Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0]);
}
/** Encarregado escolhido: o supervisor dele entra sozinho (cadastro do tablet: encarregado → supervisor). */
function encarregadoMudou(idEnc, idSup, porNome) {
  const v = val(idEnc).trim(), el = document.getElementById(idSup);
  if (!v || !el) return;
  const encs = cadastroEscolha("encarregados"), k = normEf(v);
  const e = porNome ? (encs.find(x => normEf(x.nome) === k && x.ativo !== 0 && x.ativo !== false) || encs.find(x => normEf(x.nome) === k)) : encs.find(x => x.id === v);
  let nomeSup = supervisorDoEncarregado(e)?.nome || "";
  if (!e && porNome) { // sem cadastro: o supervisor que mais aparece com esse encarregado nas programações
    const c = {};
    [...(estado.prog?.linhas || []), ...programacoes().flatMap(p => p.dados?.linhas || [])]
      .forEach(l => { if (l.t === "a" && linhaMinha(l) && normEf(l.encarregado) === k && l.supervisor) c[l.supervisor] = (c[l.supervisor] || 0) + 1; });
    nomeSup = Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0] || "";
  }
  if (!nomeSup && !e?.supervisorId) return;
  if (porNome) { if (nomeSup) el.value = nomeSup; return; }
  const sup = supervisorDoEncarregado(e);
  if (!sup) return;
  if (![...el.options].some(o => o.value === sup.id)) el.insertAdjacentHTML("beforeend", `<option value="${esc(sup.id)}">${esc(sup.nome || "")}</option>`);
  el.value = sup.id;
}
const STATUS_ATV = { NAO_INICIADA: "Não iniciada", PROGRAMADA: "Programada", LIBERADA: "Liberada p/ execução", EM_EXECUCAO: "Em execução", BLOQUEADA: "Bloqueada", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" };
const STATUS_FUNDO = { NAO_INICIADA: "#E6E8EA", PROGRAMADA: "#DCE8F7", LIBERADA: "#D9F0F0", EM_EXECUCAO: "#FFF0C7", BLOQUEADA: "#FBD9D6", CONCLUIDA: "#D7EFD9", CANCELADA: "#EDE7E3" };
const STATUS_TEXTO = { NAO_INICIADA: "#5F6368", PROGRAMADA: "#1A56A8", LIBERADA: "#0B6E6E", EM_EXECUCAO: "#8A5A00", BLOQUEADA: "#B3261E", CONCLUIDA: "#1B6E20", CANCELADA: "#6D5E55" };
const chipStatus = s => `<span class="chip-st" style="background:${STATUS_FUNDO[s] || "#eee"};color:${STATUS_TEXTO[s] || "#333"}">${esc(STATUS_ATV[s] || s)}</span>`;
const encerrada = s => s === "CONCLUIDA" || s === "CANCELADA";

/** HH necessária: quantidade × índice (HH/un) ou quantidade ÷ índice (un/HH). Sem índice válido, null. */
function hhNecessaria(a, indices) {
  const i = indices[a.indiceId], q = Number(a.quantidadePrevista) || 0;
  if (!i || !(i.valor > 0) || q < 0) return null;
  return i.tipo === "UNIDADE_POR_HH" ? q / i.valor : q * i.valor;
}
/** Pendência escrita na Semanal (web) mais recente que a da atividade: vale a da Semanal até o tablet sincronizar. */
function pendenciasDaSemana() {
  const m = {}, ver = (linhas, t) => (linhas || []).forEach(l => { if (l.t === "a" && l.id && !(m[l.id]?.t >= t)) m[l.id] = { t, l }; });
  programacoes().forEach(p => ver(p.dados?.linhas, Date.parse(p.atualizado_em || p.recebido_em) || 0));
  if (estado.prog?.sujo || estado.prog?.salvando) ver(estado.prog.linhas, Infinity);
  return m;
}
function comPendencia(a, x) {
  if (!x || !(x.t > (Number(a.updatedAt) || 0))) return a;
  const l = x.l, iguais = (l.pendencia || "") === (a.pendencia || "") && (l.responsavel || "") === (a.responsavelTratativa || "") && (l.status || "") === (a.statusPendencia || "");
  if (iguais) return a;
  return { ...a, pendencia: l.pendencia || "", responsavelTratativa: l.responsavel || "", statusPendencia: l.status || "",
    dataRetirada: l.data_retirada ? Math.round(Date.parse(l.data_retirada + "T00:00:00Z") / 864e5) : null };
}
/** Edições feitas no web que o tablet ainda não aplicou: valem por cima do espelho até ele sincronizar. */
/** Edições agrupadas por atividade (antes cada atividade varria todas as edições: lento com milhares, 17/12/2026). */
let EDICOES_IDX = { arr: null, n: -1, m: null };
function edicoesPorAtv() {
  const arr = estado.dados?.edicoes || [];
  if (EDICOES_IDX.arr !== arr || EDICOES_IDX.n !== arr.length) {
    const m = new Map(); arr.forEach(e => { const k = e.atividade_id; if (!m.has(k)) m.set(k, []); m.get(k).push(e); });
    EDICOES_IDX = { arr, n: arr.length, m };
  }
  return EDICOES_IDX.m;
}
function comEdicoes(a) {
  const l = (edicoesPorAtv().get(a.id) || []).filter(e => Date.parse(e.editado_em) > (Number(a.updatedAt) || 0));
  if (!l.length) return a;
  const r = { ...a };
  l.forEach(e => Object.assign(r, e.campos || {}));
  r.updatedAt = Math.max(...l.map(e => Date.parse(e.editado_em)));
  return r;
}
/** Técnico (nas disciplinas liberadas) e administrador editam a atividade inteira pelo web. */
/** A atividade foi criada por esta conta (dono pela programação). */
const criadaPorMim = a => !!a && donosDasAtividades()[a.id] === meuId();
// REGRA DO MARLON (15/11/2026): só o administrador cria e edita atividades e programações; técnico só lança avanço e pendência.
const podeEditarAtv = a => ehGerente();
/** Atividades do tablet já com nomes e HH (como AtividadeLinha no app). */
/** Programações de todas as semanas, com a semana aberta na tela (ainda não salva) por cima da do servidor. */
function semanasProg() {
  const semanas = programacoes().map(p => ({ inicio: diaDe(p.inicio), linhas: p.dados?.linhas || [] }));
  if (estado.prog?.linhas && (estado.prog.sujo || estado.prog.nova || estado.prog.salvando)) {
    const ini = diaDe(estado.prog.inicio), k = semanas.findIndex(x => x.inicio === ini);
    if (k >= 0) semanas[k] = { inicio: ini, linhas: estado.prog.linhas }; else semanas.push({ inicio: ini, linhas: estado.prog.linhas });
  }
  return semanas;
}
/** Dias com quantidade programada por atividade (todas as semanas): definem o início e o término planejados. */
function diasProgramadosPorAtv(semanas = semanasProg()) {
  const r = {};
  for (const w of semanas) for (const l of w.linhas) {
    if (l.t !== "a" || !l.id) continue;
    (l.prog || []).forEach((v, d) => { if (Number(v) > 0) (r[l.id] = r[l.id] || []).push(w.inicio + d); });
  }
  return r;
}
const prazoDosDias = (a, dias) => dias?.length ? { ...a, inicioPlanejado: Math.min(...dias), terminoPlanejado: Math.max(...dias) } : a;
function atividadesDoTablet() {
  const pj = mapa(T("projetos")), en = mapa(Tdo("encarregados")), sp = mapa(Tdo("supervisores")), ix = mapa(T("indices_produtividade")), h = hojeDia(), pend = pendenciasDaSemana(), dp = diasProgramadosPorAtv();
  // Cadastro de outra conta que esta não lê: o nome vem da linha da programação.
  const nl = {}; programacoes().forEach(p => (p.dados?.linhas || []).forEach(l => { if (l.t === "a" && l.id && !nl[l.id]) nl[l.id] = l; }));
  return T("atividades").map(comEdicoes).map(a => prazoDosDias(comPendencia(a, pend[a.id]), dp[a.id])).map(a => ({ ...a, codigo: codAtv(a), projetoCodigo: pj[a.projetoId]?.codigo || "", encarregadoNome: en[a.encarregadoId]?.nome || (a.encarregadoId && nl[a.id]?.encarregado) || "",
    supervisorNome: sp[a.supervisorId]?.nome || (a.supervisorId && nl[a.id]?.supervisor) || "", hh: hhNecessaria(a, ix), indice: ix[a.indiceId] || null,
    atrasada: !encerrada(a.status) && a.terminoPlanejado < h })).sort((x, y) => x.inicioPlanejado - y.inicioPlanejado || x.seq - y.seq);
}
/**
 * Atividades da Tabela/Kanban: as do tablet e, enquanto ele não sincroniza, as que só existem na programação semanal
 * (criadas ou importadas pelo web). Prazo = dias programados; avanço = REAL ÷ PROG de todas as semanas.
 */
/** Dias guardados no cadastro (atividade fora da Semanal) para a semana [P]; null se não houver. */
function progGuardado(id, P) {
  if (!P?.inicio) return null;
  const ini = diaDe(P.inicio);
  const e = (estado.dados?.edicoes || []).filter(x => x.atividade_id === id && x.campos?.prog && x.campos.progSemana === ini).pop();
  return e && somar(e.campos.prog) > 0 ? e.campos.prog.slice(0, 7) : null;
}
/** Atividades criadas no web (registro "_nova") e excluídas pela Tabela do web ("_excluida"). */
function cadastroWeb() {
  const criadas = new Map(), excluidas = new Set();
  (estado.dados?.edicoes || []).forEach(e => {
    if (e.campos?._excluida) excluidas.add(e.atividade_id);
    else if (e.campos?._nova && !criadas.has(e.atividade_id)) criadas.set(e.atividade_id, e);
  });
  return { criadas, excluidas };
}
function atividadesTablet() {
  const cw = cadastroWeb();
  const doTablet = atividadesDoTablet().filter(a => !cw.excluidas.has(a.id)), ja = new Set(doTablet.map(a => a.id)), novas = new Map(), h = hojeDia();
  const semanas = semanasProg();
  for (const w of semanas) for (const l of w.linhas) {
    if (l.t !== "a" || !l.id || ja.has(l.id)) continue;
    const dias = (l.prog || []).map((v, d) => Number(v) > 0 ? w.inicio + d : null).filter(x => x != null);
    let a = novas.get(l.id);
    if (!a) {
      a = { id: l.id, seq: Number(l.seq) || 0, codigo: Number(l.seq) > 0 ? codAtv({ seq: l.seq }) : "Nova", provisoria: true, descricao: l.atividade || "", disciplina: l.disciplina || "", area: l.ativo || "", cwp: "", edt: l.edt || "", tipo: l.tipo || "",
        unidade: l.und || unidadeDoTipo(l.tipo), projetoId: null, projetoCodigo: l.desenho || "", encarregadoId: null, encarregadoNome: l.encarregado || "", supervisorId: null, supervisorNome: l.supervisor || "",
        inicioPlanejado: w.inicio, terminoPlanejado: w.inicio + 6, quantidadePrevista: 0, real: 0, percentualConcluido: 0, efetivoPrevisto: 0, prioridade: 2, ponderacao: 100, status: "PROGRAMADA",
        observacoes: "", pendencia: l.pendencia || "", responsavelTratativa: l.responsavel || "", statusPendencia: l.status || "",
        dataRetirada: l.data_retirada ? diaDe(l.data_retirada) : null, updatedAt: 0, hh: null, indice: null, _dias: [] };
      novas.set(l.id, a);
    }
    a._dias.push(...dias); a.quantidadePrevista += somar(l.prog); a.real += somar(l.real);
  }
  // Sem número ainda (criadas antes desta versão): mostra o próximo número, na ordem em que aparecem.
  let mSeq = maiorSeqConhecido();
  [...novas.values()].forEach(a => { if (!(a.seq > 0)) { a.seq = ++mSeq; a.codigo = codAtv(a); } });
  const pj = mapa(T("projetos")), en = mapa(cadastroEscolha("encarregados")), sp = mapa(cadastroEscolha("supervisores"));
  const prov = [...novas.values()].map(a => {
    if (a._dias.length) { a.inicioPlanejado = Math.min(...a._dias); a.terminoPlanejado = Math.max(...a._dias); }
    a.percentualConcluido = a.quantidadePrevista > 0 ? Math.min(100, Math.round(a.real / a.quantidadePrevista * 10000) / 100) : 0;
    if (a.real > 0) a.status = a.percentualConcluido >= 100 ? "CONCLUIDA" : "EM_EXECUCAO";
    a.atrasada = !encerrada(a.status) && a.terminoPlanejado < h;
    const r = comEdicoes(a);
    // Prazo, quantidade e avanço vêm dos dias programados nas semanas (não do cadastro feito no web).
    if (a._dias.length) Object.assign(r, { inicioPlanejado: a.inicioPlanejado, terminoPlanejado: a.terminoPlanejado, quantidadePrevista: a.quantidadePrevista });
    r.percentualConcluido = a.percentualConcluido; r.seq = Number(r.seq) || a.seq; r.codigo = codAtv(r);
    if (r.projetoId && pj[r.projetoId]) r.projetoCodigo = pj[r.projetoId].codigo;
    if (r.encarregadoId && en[r.encarregadoId]) r.encarregadoNome = en[r.encarregadoId].nome || "";
    if (r.supervisorId && sp[r.supervisorId]) r.supervisorNome = sp[r.supervisorId].nome || "";
    r.atrasada = !encerrada(r.status) && r.terminoPlanejado < h;
    return r;
  }).filter(a => !cw.excluidas.has(a.id));
  // Criadas na Tabela do web e ainda fora de qualquer programação (o tablet cria ao sincronizar).
  for (const [id, e] of cw.criadas) {
    if (ja.has(id) || novas.has(id) || cw.excluidas.has(id)) continue;
    const r = comEdicoes({ id, provisoria: true, quantidadePrevista: 0, real: 0, percentualConcluido: 0, efetivoPrevisto: 0, prioridade: 2, ponderacao: 100, status: "PROGRAMADA",
      descricao: "", disciplina: "", area: "", cwp: "", edt: "", tipo: "", unidade: "", projetoId: null, encarregadoId: null, supervisorId: null, indiceId: null, observacoes: "",
      pendencia: "", responsavelTratativa: "", statusPendencia: "", dataRetirada: null, inicioPlanejado: h, terminoPlanejado: h, updatedAt: 0, createdAt: Date.parse(e.editado_em) || 0 });
    r.seq = Number(r.seq) || 0; r.codigo = r.seq > 0 ? codAtv(r) : "Nova";
    r.projetoCodigo = pj[r.projetoId]?.codigo || ""; r.encarregadoNome = en[r.encarregadoId]?.nome || ""; r.supervisorNome = sp[r.supervisorId]?.nome || "";
    r.hh = null; r.indice = null; r.atrasada = false;
    prov.push(r);
  }
  const donos = donosDasAtividades();
  return aplicarWBS(doTablet.concat(prov)).filter(a => veTudo() || atvMinha(a, donos)).sort((x, y) => x.inicioPlanejado - y.inicioPlanejado || x.seq - y.seq);
}
