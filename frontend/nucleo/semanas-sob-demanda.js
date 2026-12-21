/**
 * Programação semanal sob demanda (pedido do MARLON, 14/12/2026: "o VÉRTICE só carregar semanas passadas quando eu
 * selecionar alguma; quando não estiver selecionada, não carregue").
 *
 * Antes, cada carga (ao entrar e a cada minuto) baixava a programação INTEIRA de TODAS as semanas (programacoes_campo,
 * com todas as linhas de cada semana). Agora:
 *  1) Toda carga baixa só o "cabeçalho" de cada semana (id, início, nome, revisão...): poucos bytes, serve para o
 *     seletor de semanas e para saber o que mudou no servidor.
 *  2) As linhas só vêm das semanas que a tela precisa: a TRISEMANAL (a anterior à vigente, a vigente e a próxima,
 *     pedido do MARLON 21/12/2026) e a semana selecionada. Qualquer outra (passada ou futura) só baixa quando é escolhida.
 *  3) Telas que somam várias semanas (Gráficos, Histórico PPC/IPC, Paretos, Ofensores, Produtividade, Histórico do
 *     efetivo) pedem o histórico quando são abertas.
 *  4) Semana já baixada fica guardada no navegador (IndexedDB) com a revisão dela: só baixa de novo se mudou no
 *     servidor. A atualização automática de cada minuto compara as revisões e não baixa nada que não mudou.
 * Semana que não foi baixada aparece na lista com dados.linhas vazio e _parcial = true.
 */
const SEM_COLUNAS = "id, inicio, semana, atividades, usuario_id, atualizado_em, recebido_em, rev:dados->>revisao, origem:dados->>origem, editado_por:dados->>editado_por, ordem_em:dados->>ordem_em, ordem_disc:dados->ordem_disc";
const SEM = {
  mem: new Map(),        // id da semana -> { sig, row } (semanas completas já baixadas nesta sessão ou guardadas no PC)
  meta: [],              // cabeçalhos da última carga
  historico: false,      // alguma tela já pediu todas as semanas (fica valendo até sair)
  pedidas: new Set(),    // semanas pedidas fora da regra (ex.: destino de uma importação)
  buscando: new Map(),   // id -> promessa (não pede a mesma semana duas vezes ao mesmo tempo)
  dono: "",              // conta|obra do que está em SEM.mem (trocar de conta ou de obra limpa)
  cab: null,             // cabeçalhos com os campos do JSON, por id (semCabecalhos: a conferência de cada minuto é leve)
  idbLido: ""
};

/** Assinatura de uma semana: muda sempre que alguém grava (revisão, data da gravação e de chegada no servidor). */
function semAssin(x) {
  const rev = x.rev ?? x.dados?.revisao ?? "";
  return [rev, x.atualizado_em || "", x.recebido_em || ""].join("|");
}
function semDono() { return (estado.perfil?.id || "") + "|" + (estado.obra?.id || ""); }

// ---------------------------------------------------------------- Cópia no navegador (IndexedDB)
let semDbP = null;
function semDb() {
  if (!semDbP) semDbP = new Promise((ok, falha) => {
    if (!window.indexedDB) return falha(new Error("sem IndexedDB"));
    const r = indexedDB.open("vertice-semanas", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("semanas", { keyPath: "chave" });
    r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error);
  }).catch(() => null);
  return semDbP;
}
async function semIdbLerTudo(dono) {
  const db = await semDb(); if (!db) return [];
  return new Promise(ok => {
    try {
      const r = db.transaction("semanas").objectStore("semanas").getAll();
      r.onsuccess = () => ok((r.result || []).filter(x => x.dono === dono)); r.onerror = () => ok([]);
    } catch (e) { ok([]); }
  });
}
async function semIdbGravar(lista, apagar = []) {
  const db = await semDb(); if (!db || (!lista.length && !apagar.length)) return;
  try {
    const t = db.transaction("semanas", "readwrite"), s = t.objectStore("semanas"), dono = semDono();
    lista.forEach(x => s.put({ chave: dono + "|" + x.row.id, dono, sig: x.sig, row: x.row }));
    apagar.forEach(id => s.delete(dono + "|" + id));
  } catch (e) {}
}

// ---------------------------------------------------------------- Quais semanas a tela precisa
/** Trisemanal: semana anterior, vigente e próxima, mais a selecionada (e o histórico, se alguma tela pediu). */
function semNecessarias(meta) {
  const h = hoje(), ids = new Set(SEM.pedidas);
  if (SEM.historico) { meta.forEach(m => ids.add(m.id)); return ids; }
  const ord = meta.slice().sort((a, b) => String(b.inicio).localeCompare(String(a.inicio)));
  const vig = ord.find(m => m.inicio <= h && addDias(m.inicio, 6) >= h) || ord.find(m => m.inicio <= h);
  // Trisemanal (pedido do MARLON, 21/12/2026): só a semana passada, a vigente e a PRÓXIMA carregam na hora. As outras
  // futuras (e as passadas) ficam só no banco, sem apagar, e são buscadas quando forem escolhidas no seletor.
  const prox = ord.filter(m => m.inicio > h).pop();
  if (prox) ord.filter(m => m.inicio === prox.inicio).forEach(m => ids.add(m.id));
  if (vig) {
    ord.filter(m => m.inicio === vig.inicio).forEach(m => ids.add(m.id));
    const ant = ord.find(m => m.inicio < vig.inicio); if (ant) ord.filter(m => m.inicio === ant.inicio).forEach(m => ids.add(m.id));
  }
  if (estado.semana) ids.add(estado.semana);
  if (estado.prog?.id) ids.add(estado.prog.id);
  return ids;
}
/** Semana só com o cabeçalho (linhas não baixadas). */
function semParcial(m) {
  const { rev, origem, editado_por, ordem_em, ordem_disc, ...r } = m;
  return { ...r, _parcial: true, dados: { revisao: rev || "", origem, editado_por, ordem_em, ...(ordem_disc ? { ordem_disc } : {}), linhas: [] } };
}

/** Baixa as semanas completas (de 20 em 20). */
async function semBaixar(ids) {
  const out = [], t0 = performance.now();
  for (let i = 0; i < ids.length; i += 20) {
    const { data, error } = await sb.from("programacoes_campo").select("*").in("id", ids.slice(i, i + 20));
    if (error) throw error;
    out.push(...(data || []));
  }
  if (typeof medirTempo === "function") medirTempo("semana", ids.length === 1 ? "1 semana" : ids.length + " semanas", performance.now() - t0, out.reduce((n, r) => n + (r.dados?.linhas?.length || 0), 0));
  return out;
}

/**
 * Usado por carregar(): cabeçalho de todas as semanas + linhas só das necessárias (e das que já estão guardadas
 * com a mesma revisão). Devolve a lista no formato de antes (uma linha por semana).
 */
async function carregarSemanasProg() {
  const dono = semDono();
  if (SEM.dono !== dono) { SEM.mem.clear(); SEM.pedidas.clear(); SEM.historico = false; SEM.dono = dono; SEM.idbLido = ""; }
  const [meta, guardadas] = await Promise.all([semCabecalhos(), SEM.idbLido === dono ? [] : semIdbLerTudo(dono)]);
  if (SEM.idbLido !== dono) { SEM.idbLido = dono; guardadas.forEach(x => { if (!SEM.mem.has(x.row.id)) SEM.mem.set(x.row.id, { sig: x.sig, row: x.row }); }); }
  // Banco ou cliente que devolve a linha inteira (ex.: modo demonstração): já serve como semana completa.
  meta.forEach(m => { if (m.dados?.linhas) SEM.mem.set(m.id, { sig: semAssin(m), row: m }); });
  SEM.meta = meta;
  const precisa = semNecessarias(meta);
  const baixar = meta.filter(m => precisa.has(m.id) && SEM.mem.get(m.id)?.sig !== semAssin(m)).map(m => m.id);
  if (baixar.length) semGuardar(await semBaixar(baixar));
  // Semana apagada no servidor sai da cópia do navegador.
  const ids = new Set(meta.map(m => m.id)), sumiram = [...SEM.mem.keys()].filter(id => !ids.has(id));
  sumiram.forEach(id => SEM.mem.delete(id)); if (sumiram.length) semIdbGravar([], sumiram);
  return meta.map(m => { const c = SEM.mem.get(m.id); return c && c.sig === semAssin(m) ? c.row : semParcial(m); });
}
/**
 * Cabeçalho de todas as semanas, leve para o banco (16/12/2026: o banco Nano chegou a 100% de CPU e o login parou).
 * Ler dados->>revisao etc. obriga o banco a abrir o JSON inteiro de cada semana; feito por todos a cada minuto, travava.
 * Agora a conferência de cada minuto lê só id + datas; os campos tirados do JSON só vêm das semanas que mudaram
 * (atualizado_em ou recebido_em diferentes), e a lista inteira é relida a cada 10 minutos por segurança.
 */
async function semCabecalhos() {
  const cache = SEM.cab, inteira = !cache || cache.dono !== SEM.dono || Date.now() - cache.em > 10 * 60 * 1000;
  if (inteira) {
    const meta = await tudo(() => sb.from("programacoes_campo").select(SEM_COLUNAS).order("inicio", { ascending: false }));
    // Banco/cliente que devolve a linha inteira (modo demonstração) não entra no cache leve.
    if (!meta.some(m => m.dados)) SEM.cab = { dono: SEM.dono, em: Date.now(), porId: new Map(meta.map(m => [m.id, m])) };
    return meta;
  }
  const leve = await tudo(() => sb.from("programacoes_campo").select("id, atualizado_em, recebido_em").order("inicio", { ascending: false }));
  const mudou = leve.filter(l => { const c = cache.porId.get(l.id); return !c || c.atualizado_em !== l.atualizado_em || c.recebido_em !== l.recebido_em; }).map(l => l.id);
  for (let i = 0; i < mudou.length; i += 50) {
    const { data, error } = await sb.from("programacoes_campo").select(SEM_COLUNAS).in("id", mudou.slice(i, i + 50));
    if (error) throw error;
    (data || []).forEach(m => cache.porId.set(m.id, m));
  }
  const ids = new Set(leve.map(l => l.id));
  [...cache.porId.keys()].forEach(id => { if (!ids.has(id)) cache.porId.delete(id); });
  return leve.map(l => cache.porId.get(l.id)).filter(Boolean);
}
/** Guarda semanas completas na memória e no navegador. */
function semGuardar(rows) {
  const l = rows.map(row => ({ sig: semAssin(row), row }));
  l.forEach(x => SEM.mem.set(x.row.id, x));
  semIdbGravar(l);
}

/** A semana tem só o cabeçalho? */
const semanaParcial = p => !!p?._parcial;
/** Todas as semanas estão completas (o histórico inteiro está na tela)? */
const historicoCompleto = () => !(estado.dados?.programacoes || []).some(semanaParcial);

/**
 * Garante as linhas das semanas pedidas (ids) e troca na lista da tela. Volta quando estiverem prontas.
 * Sem internet ou erro: as semanas continuam só com o cabeçalho.
 */
async function garantirSemanas(ids, redesenhar = true) {
  const lista = estado.dados?.programacoes; if (!lista) return false;
  ids = [...new Set(ids)].filter(Boolean);
  ids.forEach(id => SEM.pedidas.add(id));
  const falta = ids.filter(id => semanaParcial(lista.find(p => p.id === id)));
  if (!falta.length) return true;
  const novas = falta.filter(id => !SEM.buscando.has(id));
  if (novas.length) {
    const pr = semBaixar(novas).then(rows => { semGuardar(rows); return rows; });
    novas.forEach(id => SEM.buscando.set(id, pr));
    pr.catch(() => {}).finally(() => novas.forEach(id => SEM.buscando.delete(id)));
  }
  try { await Promise.all(falta.map(id => SEM.buscando.get(id)).filter(Boolean)); } catch (e) { console.warn(e); return false; }
  const l2 = estado.dados?.programacoes; if (!l2) return false;
  let mudou = false;
  falta.forEach(id => {
    const c = SEM.mem.get(id), i = l2.findIndex(p => p.id === id);
    if (c && i >= 0 && semanaParcial(l2[i])) { l2[i] = prepararSemana(c.row); mudou = true; }
  });
  if (mudou) { if (typeof cacheCodigos !== "undefined") cacheCodigos = null; if (redesenhar) desenhar(); }
  return !falta.some(id => semanaParcial(l2.find(p => p.id === id)));
}
/** Garante a semana que começa em [inicio] (se existir). */
async function garantirSemanaDe(inicio) {
  const ids = (estado.dados?.programacoes || []).filter(p => p.inicio === inicio).map(p => p.id);
  return ids.length ? garantirSemanas(ids, false) : true;
}
/** Todas as semanas (telas de histórico). Mostra um aviso pequeno enquanto baixa. */
let semHistP = null;
function garantirHistorico(redesenhar = true) {
  SEM.historico = true;
  if (historicoCompleto()) return Promise.resolve(true);
  if (semHistP) return semHistP;
  avisoHistorico(true);
  semHistP = garantirSemanas((estado.dados?.programacoes || []).filter(semanaParcial).map(p => p.id), redesenhar)
    .finally(() => { semHistP = null; avisoHistorico(false); });
  return semHistP;
}
function avisoHistorico(mostrar) {
  let el = document.getElementById("semHistAviso");
  if (!mostrar) { el?.remove(); return; }
  if (el) return;
  el = document.createElement("div"); el.id = "semHistAviso"; el.className = "sem-hist-aviso";
  el.textContent = "Carregando as semanas anteriores…";
  document.body.appendChild(el);
}

/** Telas que somam várias semanas: pedem o histórico ao abrir. */
function telaPrecisaHistorico() {
  if (estado.ferramenta === "inicio") return false;
  const a = estado.aba;
  if (["produtiv", "efhist", "progreal", "dashboard", "painel"].includes(a)) return true;
  if (a === "programacao") { const s = estado.sub || "semanal"; return !["semanal", "resumo", "producao"].includes(s); }
  return false;
}
/** Chamado antes de desenhar cada tela. */
function pedirSemanasDaTela() {
  if (!estado.dados?.programacoes) return;
  if (telaPrecisaHistorico()) { if (!historicoCompleto()) garantirHistorico(); return; }
  const p = estado.semana && estado.dados.programacoes.find(x => x.id === estado.semana);
  if (semanaParcial(p)) garantirSemanas([p.id]);
}
/** A semana selecionada ainda está baixando? (as telas mostram "Carregando a semana…" no lugar de "sem programação"). */
function semanaAbertaCarregando() {
  const p = estado.semana && (estado.dados?.programacoes || []).find(x => x.id === estado.semana);
  return semanaParcial(p);
}

/**
 * Antes de gravar uma semana com linhas novas: o código (ELE-001...) e o número ATV não podem repetir os de nenhuma
 * semana. Se o histórico não está todo na tela, baixa antes e tira das linhas novas o código/número que já é de outra
 * linha em outra semana (a gravação dá o próximo livre).
 */
async function semCodigosSemRepetir(P) {
  if (!P || historicoCompleto()) return;
  const nova = l => !P.base?.ids?.has(idLinha(l));
  if (!P.linhas.some(nova)) return;
  if (!await garantirHistorico(false)) return;
  const seqDe = new Map(), codDe = new Map();
  (estado.dados?.programacoes || []).filter(p => p.id !== P.id).forEach(p => {
    const ls = p.dados?.linhas || [], ks = chavesCodigo(ls);
    ls.forEach((l, i) => {
      if (l.t === "a" && l.id && Number(l.seq) > 0 && !seqDe.has(Number(l.seq))) seqDe.set(Number(l.seq), l.id);
      if (l.cod && !codDe.has(l.cod)) codDe.set(l.cod, l.t === "a" ? "a|" + l.id : "r");
    });
  });
  P.linhas.forEach(l => {
    if (!nova(l)) return;
    const s = Number(l.seq); if (l.t === "a" && s > 0 && seqDe.has(s) && seqDe.get(s) !== l.id) delete l.seq;
    // Resumo é de cada semana (código próprio); atividade só pode ter o código que já é dela em outra semana.
    if (l.cod && codDe.has(l.cod) && (l.t !== "a" || codDe.get(l.cod) !== "a|" + l.id)) l.cod = "";
  });
}

/** Para o modo sem internet (offline.js): a semana que esta tela já tem guardada, pelo id. */
function linhaGuardadaNoPc(tabela, id) {
  if (tabela !== "programacoes_campo") return null;
  const c = SEM.mem.get(id); return c ? JSON.parse(JSON.stringify(c.row)) : null;
}
