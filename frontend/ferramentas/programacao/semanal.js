// ------------------------------------------------------------------ Programação semanal (vinda dos tablets)
const DIAS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
const somar = v => (v || []).reduce((s, x) => s + (Number(x) || 0), 0);
const pct = v => isFinite(v) ? (v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%" : "—"; // sempre 2 casas (13/12/2026)
function addDias(iso, n) { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
function curta(iso) { const [, m, d] = iso.split("-"); return `${Number(d)}/${Number(m)}`; }

function programacoes() { return (estado.dados?.programacoes || []).slice().sort((a, b) => b.inicio.localeCompare(a.inicio) || nomeDe(a.usuario_id).localeCompare(nomeDe(b.usuario_id))); }
function programacaoAtual() {
  const l = programacoes();
  if (!l.length) return null;
  let p = l.find(x => x.id === estado.semana);
  if (!p) {
    const h = hoje();
    // Ao entrar: sempre a semana vigente. Sem programação nela, a mais recente que já começou (senão a mais próxima).
    p = l.find(x => x.inicio <= h && addDias(x.inicio, 6) >= h) || l.find(x => x.inicio <= h) || l[l.length - 1];
    estado.semana = p.id;
  }
  return p;
}
function rotuloSemana(p) { return `${(p.semana || nomeSemana(p.inicio)).replace("_", " ")} • ${curta(p.inicio)} a ${dataBR(addDias(p.inicio, 6))}`; }
function quemEditou(p) { return (p.dados?.origem === "web" ? "web • " : "tablet • ") + (p.dados?.editado_por || nomeDe(p.usuario_id)); }

/** "Sem_45": semana ISO da segunda-feira. */
function nomeSemana(iso) {
  const d = new Date(iso + "T12:00:00Z"), dia = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dia + 3);
  const jan4 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const n = 1 + Math.round(((d - jan4) / 864e5 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return "Sem_" + String(n).padStart(2, "0");
}
function segundaDe(iso) { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
function novoId() { try { return crypto.randomUUID(); } catch (e) { return "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); } }
const vazio7 = () => [null, null, null, null, null, null, null];

/** Recuo de cada linha e soma, por dia, das atividades abaixo de cada tarefa resumo (como no tablet). */
/**
 * Código único de cada tarefa resumo, no estilo do Primavera P6 (pedido do MARLON, 13/11/2026): prefixo do bloco + número,
 * ex. ELE-001. Não muda depois de dado e não se repete na semana, então cada técnico mantém os seus grupos mesmo com
 * títulos iguais em outras contas (ex. "ATIVIDADES FORA DA PROGRAMAÇÃO" em todos os blocos).
 */
/**
 * Bloco (posição em ordemBlocos) de uma tarefa resumo N1: a disciplina escolhida nela, o título, a disciplina de quem a
 * criou e, por último, a disciplina mais comum das atividades embaixo dela. -1 se nada casa com a ordem do administrador.
 */
function blocoDoResumo(l, abaixo = []) {
  const perfil = l.criado_por ? (estado.dados?.perfis || []).find(x => x.id === l.criado_por) : null;
  for (const t of [l.disc, l.titulo, ...String(perfil?.disciplina || "").split(/[,;]/)]) { const i = casaBloco(t); if (i >= 0) return i; }
  const c = {}; abaixo.forEach(a => { const d = casaBloco(a.disciplina); if (d >= 0) c[d] = (c[d] || 0) + 1; });
  const m = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
  return m == null ? -1 : Number(m);
}
/**
 * Nome da disciplina de um bloco como o administrador cadastrou (Configurações › Disciplinas), para gravar na linha.
 * Sem cadastro com esse nome: o nome da ordem das disciplinas.
 */
function nomeDiscDoBloco(b) {
  const o = ordemBlocos()[b]; if (!o) return "";
  let cad = []; try { cad = discsCadastradas(); } catch (e) {}
  return cad.find(n => normBloco(n) === normBloco(o.nome)) || o.nome;
}
/**
 * Pedido do MARLON (14/12/2026): quando o administrador adiciona ou importa a programação de uma disciplina, o campo
 * Disciplina das tarefas resumo (N1/N2/N3) e das atividades já fica preenchido com a disciplina do bloco (a do N1, ou a
 * escolhida num N2/N3), sem ninguém escolher à mão. Vale também para as linhas que já estão na semana.
 * - Resumo sem disciplina (ou com a lista antiga "A, B" do técnico): recebe a do bloco.
 * - Atividade sem disciplina, de outro bloco, ou com um nome que não está no cadastro (ex.: "EQUIPAMENTOS | PREDIO E CTs",
 *   o título do N1): recebe a do bloco. Atividade com outra disciplina cadastrada do MESMO bloco (ex.: EQUIP | PRED. |
 *   CTs - ANDAIME) fica como está.
 * Só mexe nesses campos: não muda ordem, bloco, resumo, avanço nem dono. Devolve quantas linhas mudaram.
 */
function preencherDisciplinas(linhas) {
  if (!linhas?.length || typeof blocoDasLinhas !== "function") return 0;
  const bl = blocoDasLinhas(linhas), ob = ordemBlocos(), nomes = new Map();
  let cad = []; try { cad = discsCadastradas().map(normBloco); } catch (e) {}
  const nome = b => { if (!nomes.has(b)) nomes.set(b, nomeDiscDoBloco(b)); return nomes.get(b); };
  let n = 0;
  linhas.forEach((l, i) => {
    const b = bl[i]; if (!(b >= 0 && b < ob.length)) return;
    if (l.t === "r") {
      if (String(l.disc || "").trim() && !/[,;]/.test(l.disc) && casaBloco(l.disc) >= 0) return;
      l.disc = nome(b); n++;
      return;
    }
    if (l.t !== "a") return;
    const d = String(l.disciplina || "").trim();
    if (d && casaBloco(d) === b && (cad.includes(normBloco(d)) || ob[b].chaves.includes(normBloco(d)))) return;
    const novo = nome(b); if (!novo || normBloco(novo) === normBloco(d)) return;
    l.disciplina = novo; n++;
  });
  return n;
}
function prefixoDoBloco(titulo) {
  const i = casaBloco(titulo); if (i >= 0) return ordemBlocos()[i].sigla;
  const t = normBloco(titulo).replace(/[^A-Z0-9 ]/g, " ").trim();
  if (/^TAPAMENTO/.test(t)) return "TAP";
  return (t.split(" ")[0] || "RES").slice(0, 3) || "RES";
}
/** Chave de uma linha para achar o código dela em outra versão: atividade pelo id; resumo por nível + título + bloco N1. */
function chavesCodigo(ls) {
  const n = {}; let n1 = "";
  return ls.map(l => {
    if (l.t !== "r") return l.id ? "a|" + l.id : null;
    const nv = Number(l.nivel) || 1; if (nv === 1) n1 = normCab(l.titulo);
    const k = "r|" + nv + "|" + normCab(l.titulo) + "|" + (nv === 1 ? "" : n1); n[k] = (n[k] || 0) + 1; return k + "#" + n[k];
  });
}
/** Códigos já dados em todas as semanas: o maior número de cada prefixo e o código de cada linha (para não mudar de uma semana para outra). */
let cacheCodigos = null;
function codigosDasSemanas() {
  const ps = estado.dados?.programacoes || [];
  const assin = ps.map(p => p.id + ":" + (p.dados?.revisao || "") + ":" + (p.dados?.linhas?.length || 0)).join(",");
  if (cacheCodigos?.assin === assin) return cacheCodigos;
  const maior = {}, porChave = new Map();
  ps.forEach(p => { const ls = p.dados?.linhas || [], ks = chavesCodigo(ls);
    ls.forEach((l, i) => { const m = /^([A-Z0-9]+)-(\d+)$/.exec(l.cod || ""); if (!m) return;
      maior[m[1]] = Math.max(maior[m[1]] || 0, Number(m[2])); if (ks[i] && !porChave.has(ks[i])) porChave.set(ks[i], l.cod); }); });
  return cacheCodigos = { assin, maior, porChave };
}
/**
 * Numeração corrida por disciplina (pedido do MARLON, 13/11/2026): cada linha, resumo ou atividade, recebe o próximo número
 * do prefixo do bloco dela (ELE-001, ELE-002, ELE-003...). O código não muda depois de dado e não se repete; a mesma
 * atividade mantém o código nas outras semanas. Cada resumo é da sua semana e tem código próprio (23/11/2026).
 */
/**
 * Disciplina escolhida num resumo de nível 2 ou 3 (posição na ordem dos blocos), ou -1 se ele segue a do resumo acima.
 * Só vale uma disciplina só: "disc" com vírgula é a lista de disciplinas do técnico que criou (gravada antes).
 */
function discDoResumo(l) {
  if (!l || l.t !== "r" || (Number(l.nivel) || 1) === 1 || !l.disc || /[,;]/.test(l.disc)) return -1;
  return casaBloco(l.disc);
}
function atribuirCodigos(linhas) {
  let glob = { maior: {}, porChave: new Map() }; try { glob = codigosDasSemanas(); } catch (e) {}
  const maior = { ...glob.maior }, vistos = new Set(), ks = chavesCodigo(linhas);
  linhas.forEach(l => { const m = /^([A-Z0-9]+)-(\d+)$/.exec(l.cod || ""); if (m) maior[m[1]] = Math.max(maior[m[1]] || 0, Number(m[2])); });
  const usados = new Set(linhas.map(l => l.cod).filter(Boolean));
  let pref = "RES", fixo = false;
  // Sigla de cada resumo aberto: o N1 dá a do bloco; um N2/N3 com disciplina escolhida dá a dele para tudo abaixo
  // (pedido do MARLON, 23/11/2026); sem disciplina, segue a do resumo acima.
  const pilha = [];
  linhas.forEach((l, i) => {
    if (l.t === "r") {
      const nv = Number(l.nivel) || 1;
      while (pilha.length && pilha[pilha.length - 1].nv >= nv) pilha.pop();
      if (nv === 1) {
        let fim = linhas.findIndex((x, k) => k > i && x.t === "r" && (Number(x.nivel) || 1) === 1); if (fim < 0) fim = linhas.length;
        const b = blocoDoResumo(l, linhas.slice(i + 1, fim).filter(x => x.t === "a"));
        fixo = b >= 0; pref = fixo ? ordemBlocos()[b].sigla : prefixoDoBloco(l.titulo);
      } else {
        const b = discDoResumo(l), acima = pilha[pilha.length - 1];
        if (b >= 0) { fixo = true; pref = ordemBlocos()[b].sigla; }
        else if (acima) { fixo = acima.fixo; pref = acima.pref; }
      }
      pilha.push({ nv, pref, fixo });
    } else if (pilha.length) { ({ pref, fixo } = pilha[pilha.length - 1]); }
    // Código com sigla diferente da do bloco (ex.: EQP2 no bloco que hoje é EQP1, ou ERR de um resumo sem disciplina)
    // ganha a sigla da disciplina configurada pelo administrador (pedidos do MARLON, 15/11/2026).
    const pc = (l.cod || "").split("-")[0], trocar = l.cod && fixo && pc !== pref;
    if (trocar) { usados.delete(l.cod); l.cod = ""; }
    if (l.cod && !vistos.has(l.cod)) { vistos.add(l.cod); return; }
    // Resumo é exclusivo de cada semana (pedido do MARLON, 23/11/2026): só a atividade herda o código de outra semana;
    // um resumo novo sempre ganha código próprio, para nada de uma semana mexer em outra.
    const antigo = !l.cod && ks[i] && l.t === "a" ? glob.porChave.get(ks[i]) || wbsProvisorio.get(l.id) : null;
    if (antigo && !usados.has(antigo) && (!fixo || antigo.split("-")[0] === pref)) { l.cod = antigo; usados.add(antigo); vistos.add(antigo); return; }
    const p = l.cod ? l.cod.split("-")[0] : pref; maior[p] = (maior[p] || 0) + 1;
    l.cod = `${p}-${String(maior[p]).padStart(3, "0")}`; usados.add(l.cod); vistos.add(l.cod);
  });
  return linhas;
}
/** Linhas do servidor sem código (gravadas antes do código ou pelo tablet antigo) recebem o código da mesma linha desta tela. */
function copiarCodigos(doServidor, minhas) {
  const km = chavesCodigo(minhas), mapa = new Map(); minhas.forEach((l, i) => { if (km[i] && l.cod) mapa.set(km[i], l.cod); });
  const ks = chavesCodigo(doServidor);
  return doServidor.map((l, i) => !l.cod && ks[i] && mapa.has(ks[i]) ? { ...l, cod: mapa.get(ks[i]) } : l);
}
/**
 * WBS na Tabela (pedido do MARLON, 15/11/2026): a coluna que era ID (ATV-0174) mostra o código WBS da atividade, o mesmo
 * da Semanal (EQP2-007). Atividade que ainda não está em nenhuma semana recebe o próximo número da sigla da disciplina
 * dela (na ordem do número ATV); ao entrar na Semanal, fica com esse mesmo código. O ATV continua na busca (a.atv).
 */
let wbsProvisorio = new Map(), aplicandoWBS = false;
function aplicarWBS(lista) {
  // A sigla da disciplina passa por listas que chamam atividadesTablet() de novo: sem esta trava o sistema entra em laço.
  if (aplicandoWBS) return lista;
  aplicandoWBS = true;
  try { return aplicarWBS_(lista); } finally { aplicandoWBS = false; }
}
function aplicarWBS_(lista) {
  let glob = { maior: {}, porChave: new Map() }; try { glob = codigosDasSemanas(); } catch (e) {}
  const maior = { ...glob.maior }, prov = new Map(), sig = new Map();
  lista.forEach(a => { a.atv = a.atv || a.codigo; const c = glob.porChave.get("a|" + a.id); if (c) a.codigo = c; });
  lista.filter(a => !glob.porChave.has("a|" + a.id)).sort((x, y) => (Number(x.seq) || 0) - (Number(y.seq) || 0)).forEach(a => {
    const kd = normItem(a.disciplina || ""); let sg = sig.get(kd);
    if (sg == null) { sg = "RES"; try { sg = siglaDisc(a.disciplina) || "RES"; } catch (e) {} sig.set(kd, sg); }
    maior[sg] = (maior[sg] || 0) + 1; a.codigo = `${sg}-${String(maior[sg]).padStart(3, "0")}`; prov.set(a.id, a.codigo);
  });
  wbsProvisorio = prov;
  return lista;
}
function normalizarLinhas(linhas, semCodigo = false) {
  const pilha = [], cont = [];
  // Numeração EDT / WBS (igual ao app): um contador por profundidade (resumo = 1, abaixo dele 1.1, 1.2...).
  const numerar = n => { cont.length = Math.min(cont.length, n + 1); while (cont.length < n + 1) cont.push(0); cont[n]++; return cont.join("."); };
  const out = linhas.map(l => ({ ...l, prog: (l.prog || vazio7()).slice(0, 7), real: (l.real || vazio7()).slice(0, 7),
    ...(typeof l.pend_dias === "string" ? { pend_dias: l.pend_dias ? (() => { try { return JSON.parse(l.pend_dias); } catch (e) { return []; } })() : [] } : {}) }));
  if (!semCodigo) atribuirCodigos(out);
  for (const l of out) {
    if (l.t === "r") {
      l.nivel = Math.min(3, Math.max(1, Number(l.nivel) || 1));
      while (pilha.length && pilha[pilha.length - 1].nivel >= l.nivel) pilha.pop();
      l.recuo = pilha.length; const n = numerar(pilha.length); l.wbs = l.cod || n; l.prog = [0, 0, 0, 0, 0, 0, 0]; l.real = [0, 0, 0, 0, 0, 0, 0]; l.atividades = 0;
      pilha.push(l);
    } else {
      // Tipo e unidade sempre como no cadastro (pedido do MARLON, 08/12/2026); vale ao gravar a semana.
      if (l.tipo && typeof tipoUndCadastrados === "function") { const c = tipoUndCadastrados(l.tipo, l.und); l.tipo = c.tipo; l.und = c.und; }
      l.recuo = pilha.length; const n = numerar(pilha.length); l.wbs = l.cod || n;
      for (const r of pilha) { r.atividades++; for (let d = 0; d < 7; d++) { r.prog[d] += Number(l.prog[d]) || 0; r.real[d] += Number(l.real[d]) || 0; } }
    }
  }
  return out;
}

/**
 * Ordem fixa dos blocos (tarefa resumo N1 e tudo abaixo dela) na Semanal, não importa quem salvou primeiro
 * (pedido do MARLON, 11/11/2026). Bloco que não casa com nenhum fica no fim, na ordem em que estava.
 */
const ORDEM_PADRAO = [["HH - NOVO ESCOPO", "HH"], ["ESTRUTURAS METALICAS", "EST"], ["CALDEIRARIA", "CAL"], ["EQUIPAMENTOS - PREDIO E CTS", "EQP1"],
  ["EQUIPAMENTOS - MONTAGEM DE EQUIPAMENTO", "EQP2"], ["TUBULACAO", "TUB"], ["ELETRICA", "ELE"]].map(([nome, sigla]) => ({ nome, sigla }));
const normBloco = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9|/ -]/g, " ").toUpperCase().replace(/\s+/g, " ").trim().replace(/([A-Z])S\b/g, "$1"); // sem plural: ESTRUTURA METALICA = ESTRUTURAS METALICAS
/** Sigla da WBS sugerida para uma disciplina (EST, EQP1, EQP2...). */
function siglaPadrao(nome) {
  const t = normBloco(nome);
  if (/^HH\b/.test(t)) return "HH"; if (/^ESTRUT/.test(t)) return "EST"; if (/^CALD/.test(t)) return "CAL";
  if (/^EQUIP|^EQP/.test(t)) return /126|MONTAGEM DE EQ/.test(t) ? "EQP2" : "EQP1";
  if (/^TUB/.test(t)) return "TUB"; if (/^ELET/.test(t)) return "ELE"; if (/^TAPAM/.test(t)) return "TAP";
  return (t.replace(/[^A-Z0-9 ]/g, " ").trim().split(" ")[0] || "RES").slice(0, 3) || "RES";
}
/**
 * Ordem das disciplinas montada pelo administrador em Configurações (pedido do MARLON, 14/11/2026): a mais nova entre a
 * config dos administradores e a que vai junto de cada semana salva no web (assim o técnico também recebe).
 */
function estruturaDisc() {
  let m = null; const ver = o => { if (o?.itens?.length && (!m || msData(o.em) > msData(m.em))) m = o; };
  (estado.dados?.perfis || []).filter(p => p.papel === "admin").forEach(p => { try { ver(cadastrosDe(p.id, "config")[0]?.ordemDisc); } catch (e) {} });
  (estado.dados?.programacoes || []).forEach(p => ver(p.dados?.ordem_disc));
  return m;
}
/** Blocos N1 na ordem: disciplinas com a mesma sigla formam um bloco só (ex.: EQUIPAMENTOS - PREDIO E CTS e EQUIP | PRED. | CTs - ANDAIME). */
let cacheOrdem = null;
function ordemBlocos() {
  const d = estado.dados, chave = [d?.em, (d?.cadastrosWeb || []).length, (d?.programacoes || []).map(p => p.dados?.ordem_disc?.em || "").join()].join("|");
  if (cacheOrdem?.chave === chave) return cacheOrdem.l;
  const l = [], porSig = new Map();
  [...(estruturaDisc()?.itens || ORDEM_PADRAO)].forEach(x => {
    const sigla = String(x.sigla || siglaPadrao(x.nome)).trim().toUpperCase() || siglaPadrao(x.nome);
    let o = porSig.get(sigla); if (!o) { o = { nome: x.nome, sigla, chaves: [] }; porSig.set(sigla, o); l.push(o); }
    o.chaves.push(normBloco(x.nome));
  });
  // Os nomes de sempre continuam valendo para a sigla deles (títulos dos blocos já salvos).
  ORDEM_PADRAO.forEach(p => porSig.get(p.sigla)?.chaves.push(normBloco(p.nome)));
  // Disciplina cadastrada que não está na lista entra no bloco da sigla sugerida (ex.: EQUIP | TR-126 - ANDAIME → EQP2).
  try { discsCadastradas().forEach(n => { const k = normBloco(n); if (k && !l.some(o => o.chaves.includes(k))) porSig.get(siglaPadrao(n))?.chaves.push(k); }); } catch (e) {}
  l.forEach(o => { o.chaves = [...new Set(o.chaves.filter(Boolean))]; });
  cacheOrdem = { chave, l };
  return l;
}
/** Posição de um texto (título do resumo ou disciplina) na ordem dos blocos; -1 se não casa com nenhum. */
function casaBloco(t) { t = normBloco(t); if (!t) return -1; let m = -1, tam = 0; const ob = ordemBlocos();
  ob.forEach((o, i) => o.chaves.forEach(k => { if (t.startsWith(k) && k.length > tam) { m = i; tam = k.length; } }));
  if (m < 0 && t.length >= 4) ob.forEach((o, i) => o.chaves.forEach(k => { if (m < 0 && k.startsWith(t)) m = i; }));
  // Nome com outra pontuação ou mais curto (pedido do MARLON, 23/11/2026: "EQUIPAMENTOS | PREDIO E CTs" = "EQUIPAMENTOS -
  // PREDIO E CTs"; "EQUIPAMENTOS - TR-1310KN-126" = "EQUIPAMENTOS - MONTAGEM DE EQUIPAMENTO | TR-1310KN-126"): vale a
  // disciplina que tem todas as palavras do nome, a de menos palavras sobrando.
  if (m < 0) {
    const pal = x => x.replace(/[|/-]/g, " ").split(/\s+/).filter(Boolean), pt = pal(t);
    if (pt.length >= 2) { let sobra = Infinity;
      ob.forEach((o, i) => o.chaves.forEach(k => { const pk = pal(k); if (pt.every(w => pk.includes(w)) && pk.length - pt.length < sobra) { sobra = pk.length - pt.length; m = i; } })); }
  }
  return m; }
function posicaoBloco(r, atividades) {
  const casa = casaBloco;
  let i = r.disc ? casa(r.disc) : -1; if (i < 0) i = casa(r.titulo);
  if (i < 0 && r.criado_por) { const p = (estado.dados?.perfis || []).find(x => x.id === r.criado_por); String(p?.disciplina || "").split(/[,;]/).some(d => (i = casa(d)) >= 0); }
  if (i < 0) { const c = {}; atividades.forEach(a => { const d = normBloco(a.disciplina); if (d) c[d] = (c[d] || 0) + 1; });
    const d = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; if (d) i = casa(d); }
  return i < 0 ? ordemBlocos().length : i;
}
/** Mesma pessoa: "ISRAEL" = "ISRAEL SILVA SANTOS", "JOAO FELIPE" = "JOÃO FELIPE". */
function mesmoNome(a, b) { a = normBloco(a); b = normBloco(b); return !!a && !!b && (a === b || a.startsWith(b + " ") || b.startsWith(a + " ")); }
function ordenarBlocos(linhas) {
  // REGRA DO MARLON (15/11/2026): depois de postada, o sistema não muda mais a ordem de nada (atividades, resumos ou
  // blocos). Cada bloco fica na sequência em que foi montado/adicionado; quem muda a ordem é só a pessoa (arrastar).
  return linhas;
}

/** Liga cada resumo às atividades abaixo dele (até o próximo resumo de nível igual ou menor). */
function estruturar(linhas) {
  const pilha = [];
  const out = linhas.map(l => ({ ...l, filhos: [] }));
  for (const l of out) {
    if (l.t === "r") {
      while (pilha.length && pilha[pilha.length - 1].nivel >= l.nivel) pilha.pop();
      pilha.push(l);
    } else { pilha.forEach(r => r.filhos.push(l)); l._extra = pilha.some(r => resumoExtra(r.titulo)); }
  }
  return out;
}

/** Dias que contam: os já passados da semana (até hoje); semana futura conta todos. */
function diasValidos(p, dia) {
  if (dia != null && dia >= 0) return [dia];
  const h = hoje();
  const ate = [0, 1, 2, 3, 4, 5, 6].filter(d => addDias(p.inicio, d) <= h);
  return ate.length ? ate : [0, 1, 2, 3, 4, 5, 6];
}

/**
 * PPC = atividades cumpridas (REAL ≥ PROG nos dias) ÷ atividades programadas nos dias.
 * IPC = soma do REAL ÷ soma do PROG nos dias (mesma conta das linhas P/R da planilha).
 */
/** HH e andaime não contam no PPC (pedido do MARLON, 11/11/2026): tipo ou disciplina começando com HH, ou com ANDAIME no nome. */
/** Resumo de atividades fora da programação (extra / pacote informal), ou bloco de HH ou de andaime: o que fica embaixo conta só no IPC
 *  (igual à planilha, que tira do PPC tudo o que está nos blocos de HH e de andaime, qualquer que seja a disciplina da linha). */
function resumoExtra(t) {
  t = String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  return /FORA DA PROGRAMACAO|\bEXTRAS?\b|PACOTE INFORMAL|\bHH\b|ANDAIME/.test(t);
}
function foraDoPPC(a) {
  if (a._extra || a.extra) return true; // extra = atividade nova do técnico fora da programação (só IPC)
  const n = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
  const t = n(a.tipo), d = n(a.disciplina);
  return /^HH\b/.test(t) || /^HH\b/.test(d) || /ANDAIME/.test(t) || /ANDAIME/.test(d);
}
/**
 * [diasPPC]: dias que entram no PPC. Na semana é a semana inteira, como na planilha: a atividade só é cumprida
 * (100%) quando o realizado chega a todo o programado da semana; abaixo disso vale 0%.
 */
const SEMANA_TODA = [0, 1, 2, 3, 4, 5, 6];
function indicadores(atividades, dias, diasPPC = dias) {
  let programadas = 0, cumpridas = 0, prog = 0, real = 0;
  for (const a of atividades) {
    const soma = (k, ds) => ds.reduce((s, d) => s + (Number(a[k][d]) || 0), 0);
    prog += soma("prog", dias); real += soma("real", dias);
    const p = soma("prog", diasPPC), r = soma("real", diasPPC);
    if (p > 0 && !foraDoPPC(a)) { programadas++; if (r >= p - 1e-9) cumpridas++; }
  }
  return { programadas, cumpridas, ppc: programadas ? cumpridas / programadas : NaN, ipc: prog ? real / prog : NaN, prog, real };
}

function filtrarLinhas(p) {
  const f = estado.filtrosProg, b = (f.busca || "").trim().toLowerCase();
  const linhas = estruturar(p.dados.linhas || []);
  const restrito = !veTudo();
  if (!b && !f.supervisor && !f.encarregado && !restrito) return linhas;
  const casa = a => (!restrito || linhaMinha(a)) && (!f.supervisor || a.supervisor === f.supervisor) && (!f.encarregado || a.encarregado === f.encarregado) &&
    (!b || [a.atividade, a.edt, a.desenho, a.ativo, a.tipo, a.disciplina].some(x => String(x || "").toLowerCase().includes(b)));
  const manter = new Set(linhas.filter(l => l.t === "a" && casa(l)));
  return linhas.filter(l => l.t === "a" ? manter.has(l) : (!restrito || linhaMinha(l)) && l.filhos.some(x => manter.has(x)));
}

function seletorSemana() {
  const l = programacoes(), p = programacaoAtual();
  return `<label>Semana<select onchange="trocarSemana(this.value)">${l.map(x => `<option value="${x.id}" ${x.id === p.id ? "selected" : ""}>${esc(rotuloSemana(x))}</option>`).join("")}</select></label>`;
}

function semProgramacao() {
  if (semanaAbertaCarregando()) return `<div class="cartao vazio">Carregando a programação da semana…</div>`;
  return `<div class="cartao vazio">Nenhuma programação semanal ainda.<br>Crie a da semana aqui em "Nova programação semanal" ou pelo tablet (entre com a conta em Configurações › Conta e sincronização; ela vem sozinha quando houver internet).
    ${estado.dados?.avisoProg ? `<p class="erro">${esc(estado.dados.avisoProg)}</p>` : ""}</div>`;
}

const CAB = ["EDT / WBS", "ID CRONOGRAMA", "DESENHO", "ATIVO", "DISCIPLINA", "TIPO", "ATIVIDADE", "UND", "SUPERVISOR", "ENCARREGADO", "DISTRIB."];
/** Colunas de pendência, depois do TOTAL SEMANA (como na planilha de campo). */
const FIN = ["OBSERVAÇÕES"];
const STATUS_PEND = ["PENDENTE", "EM TRATATIVA", "RESOLVIDA"];
function classeStatus(s) { const t = String(s || "").toUpperCase(); return !t ? "" : /RESOLV|CONCLU/.test(t) ? "st-resolvida" : /TRATATIVA|ANDAMENTO/.test(t) ? "st-tratativa" : "st-pendente"; }
const finais = l => [l.pendencia || ""];
// Formatador criado uma vez (toLocaleString cria um novo a cada número: milhares por tela).
const FMT_DEC2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function dec2(v) { return FMT_DEC2.format(Number(v) || 0); }
function fmt(v) { return v == null || v === 0 ? "" : dec2(v); }
/** Percentual sempre com duas casas (ex.: 87,50%). */
function pc2(v) { return dec2(v) + "%"; }
/** Unidade "%": a quantidade é fração do total (1 = 100%) e aparece em percentual. */
const ehPct = l => String(l?.und || (l?.t === "a" && estado.tabelaSem ? comTabela(l, estado.tabelaSem).und : "") || "").trim() === "%";
function fmtU(v, l) { return ehPct(l) ? (v == null || v === 0 ? "" : pc2(Number(v) * 100)) : fmt(v); }
/** REAL do dia: zero lançado aparece como 0,00 (vazio = não lançado). */
function fmtRealU(v, l) { return v == null || v === "" ? "" : ehPct(l) ? pc2(Number(v) * 100) : dec2(v); }
const totU = (v, l) => ehPct(l) ? pc2(Number(v) * 100) : dec2(v);
/** Lê o que foi digitado na célula; na unidade "%", 50 ou 50% = 0,5. */
function lerCelula(t, l, zeroVale = false) { const v = (zeroVale ? lerNumeroZero : lerNumero)(String(t ?? "").replace("%", "")); return v != null && ehPct(l) ? v / 100 : v; }

// ================================================================== Programação semanal (igual ao tablet)
// A semana aberta fica numa cópia de trabalho (estado.prog). Cada alteração é gravada sozinha no servidor
// pouco depois (como no tablet, sem botão Salvar). PROG, campos, títulos e ordem são de quem programa;
// o REAL é lançado no tablet: ao gravar, vale sempre o REAL que está no servidor.


function lerNumero(t) {
  t = String(t ?? "").trim(); if (!t) return null;
  t = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const v = Number(t); return isFinite(v) && v !== 0 ? v : null;
}
/** Como lerNumero, mas o zero vale (REAL lançado como zero). */
function lerNumeroZero(t) {
  t = String(t ?? "").trim(); if (!t) return null;
  t = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const v = Number(t); return isFinite(v) ? v : null;
}

/** Abre (ou mantém) a cópia de trabalho da semana escolhida. */
function semanaDeTrabalho() {
  const P = estado.prog;
  if (P && (P.nova || P.id === estado.semana)) return P;
  const p = programacaoAtual();
  if (!p) return null;
  // Semana passada ainda não baixada (só o cabeçalho): baixa agora e a tela redesenha quando chegar.
  if (semanaParcial(p)) { garantirSemanas([p.id]); return null; }
  estado.prog = { id: p.id, inicio: p.inicio, semana: p.semana || nomeSemana(p.inicio), revisao: p.dados?.revisao || "", recebido: p.recebido_em, quem: quemEditou(p),
    linhas: normalizarLinhas(ordenarBlocos(soltarRascunhos(JSON.parse(JSON.stringify(semRascunhoAlheio(p.dados?.linhas)))))), realWeb: (p.dados?.real_web || []).slice(), sujo: false, salvando: false, salvoEm: null, erro: null, nova: false };
  estado.prog.base = baseDe(estado.prog.linhas);
  histDe(p.id).ultimo = fotoLinhas(estado.prog.linhas);
  estado.prog.ordemEm = Number(p.dados?.ordem_em) || 0;
  estado.prog._ordem = chavesLinhas(estado.prog.linhas).join("\n");
  conferirDisciplinasDaSemana(estado.prog);
  return estado.prog;
}

/**
 * Administrador abriu a semana: se alguma linha está sem a disciplina do bloco, ou com dono que não é o técnico da
 * disciplina (ex.: Sem com EQUIPAMENTOS - PREDIO E CTs importada antes de 14/12/2026), grava a semana uma vez. A gravação
 * preenche as disciplinas e entrega as linhas ao técnico (entregarAoTecnico), sem mexer na organização.
 */
function conferirDisciplinasDaSemana(P) {
  if (!P || P.nova || P.conferida || !ehAdmin() || contaSoLeitura()) return;
  P.conferida = true;
  try {
    const c = JSON.parse(JSON.stringify(P.linhas)), antes = JSON.stringify(c);
    entregarAoTecnico(c);
    if (JSON.stringify(c) === antes) return;
  } catch (e) { return; }
  setTimeout(() => { if (estado.prog === P && !P.salvando) { P.sujo = true; gravarSemana(P).catch(() => {}); } }, 1500);
}
/** Depois de recarregar do servidor: se ninguém está mexendo aqui e a semana mudou lá (tablet ou outro técnico), atualiza. */
function sincronizarTrabalho() {
  const P = estado.prog;
  if (!P || P.nova || P.sujo || P.salvando) return;
  // Janela aberta (pendência, atividade, resumo…): atualiza depois que ela fechar.
  if (document.querySelector("dialog[open]")) return;
  const p = (estado.dados?.programacoes || []).find(x => x.id === P.id);
  if (!p) { estado.prog = null; return; }
  if ((p.dados?.revisao || "") !== P.revisao) estado.prog = null;
}

/** Chave estável de cada linha (atividade pelo id; resumo pelo nível + título, com nº de ocorrência). */
function chavesLinhas(linhas) {
  const n = {};
  // Resumo com código: pelo código + título (títulos repetidos em contas diferentes não se misturam mais).
  return linhas.map(l => { const k = l.t === "r" ? (l.cod ? "r|" + l.cod + "|" : "r|" + l.nivel + "|") + normCab(l.titulo) : "a|" + l.id; n[k] = (n[k] || 0) + 1; return k + "#" + n[k]; });
}
/** Conteúdo editável da linha (sem o que é calculado e sem o REAL, que tem regra própria). */
function assinatura(l) {
  const { wbs, recuo, atividades, real, em, _s, por, por_id, por_em, ...r } = l;
  if (l.t === "r") { delete r.prog; }
  return JSON.stringify(r);
}
/** Como a semana estava quando foi aberta/salva aqui: para saber o que ESTA tela mudou. */
const idLinha = l => l.t === "a" ? "a|" + l.id : "r|" + (l.cod || l.titulo);
function baseDe(linhas) { const ks = chavesLinhas(linhas); return { ordem: ks, conteudo: new Map(ks.map((k, i) => [k, assinatura(linhas[i])])), ids: new Set(linhas.map(idLinha)) }; }
/**
 * Junta o que esta tela mudou com a versão do servidor (outra pessoa, outro computador ou o tablet pode ter salvo depois
 * que abrimos). Vale sempre a última edição, de qualquer aparelho (mesma regra do tablet, MesclaSemana.kt):
 * - conteúdo: linha mexida só de um lado fica com a mudança; mexida dos dois, fica a mais nova ("em");
 * - linha nova de um lado entra; apagada de um lado sai, a não ser que o outro tenha mexido nela;
 * - ordem (mover / empilhar): fica a do lado que mexeu por último ("ordem_em"); as linhas que só o outro lado tem
 *   entram logo depois da linha que vinha antes delas lá.
 * Devolve { linhas, ordemEm }.
 */
function juntarComServidor(minhas, doServidor, base, ordemEmMinha, ordemEmSrv, emSrv, forcarMinha = false) {
  const srv = normalizarLinhas(copiarCodigos(doServidor, minhas), true), ksS = chavesLinhas(srv), ksM = chavesLinhas(minhas);
  const mapM = new Map(ksM.map((k, i) => [k, minhas[i]])), mapS = new Map(ksS.map((k, i) => [k, srv[i]]));
  const conteudoBase = base?.conteudo || new Map(), ordemBase = base?.ordem || [];
  const mudouM = k => mapM.has(k) && conteudoBase.get(k) !== assinatura(mapM.get(k));
  const mudouS = k => mapS.has(k) && conteudoBase.get(k) !== assinatura(mapS.get(k));
  const emDe = (l, padrao) => Number(l.em) || padrao;
  const escolha = new Map();
  new Set([...ksM, ...ksS]).forEach(k => {
    const lm = mapM.get(k), ls = mapS.get(k);
    let fica = null;
    if (lm && ls) fica = mudouM(k) && mudouS(k) ? (emDe(lm, Date.now()) >= emDe(ls, emSrv) ? lm : ls) : mudouM(k) ? lm : ls;
    else if (lm) fica = conteudoBase.has(k) ? (mudouM(k) ? lm : null) : lm;   // sumiu do servidor: só fica se mexi aqui
    else if (ls) fica = conteudoBase.has(k) ? (mudouS(k) ? ls : null) : ls;   // tirei aqui: só volta se mexeram lá
    if (fica) escolha.set(k, fica);
  });
  const mesmaOrdem = (a, b) => { const sa = new Set(a), sb = new Set(b); return a.filter(k => sb.has(k)).join("\n") === b.filter(k => sa.has(k)).join("\n"); };
  const ordemAqui = !mesmaOrdem(ksM, ordemBase), ordemLa = !mesmaOrdem(ksS, ordemBase);
  const deste = (ordemAqui || forcarMinha) && (!ordemLa || (ordemEmMinha || 0) >= (ordemEmSrv || 0));
  const principal = deste ? ksM : ksS, outra = deste ? ksS : ksM;
  const kres = principal.filter(k => escolha.has(k));
  outra.forEach((k, i) => {
    if (!escolha.has(k) || kres.includes(k)) return;
    let pos = 0;
    for (let j = i - 1; j >= 0; j--) { const at = kres.indexOf(outra[j]); if (at >= 0) { pos = at + 1; break; } }
    kres.splice(pos, 0, k);
  });
  const ordemEm = deste ? ordemEmMinha : ordemLa ? ordemEmSrv : Math.max(ordemEmMinha || 0, ordemEmSrv || 0);
  return { linhas: kres.map(k => escolha.get(k)), ordemEm: ordemEm || 0 };
}

// ------------------------------------------------------------------ Voltar / avançar alterações (Ctrl+Z / Ctrl+Y)
/** Cada semana guarda, nesta tela, até 60 passos para voltar e avançar. Importar uma planilha é um passo só. */
const PASSOS_MAX = 60;
function histDe(id) { estado.hist = estado.hist || {}; return estado.hist[id] = estado.hist[id] || { voltar: [], avancar: [], ultimo: null }; }
const fotoLinhas = linhas => JSON.stringify(linhas.map(({ _s, em, ...l }) => l));
function guardarPasso(P) {
  const h = histDe(P.id), novo = fotoLinhas(P.linhas);
  if (h.ultimo == null) h.ultimo = P.nova ? "[]" : null;
  if (!P._restaurando && h.ultimo != null && h.ultimo !== novo) {
    h.voltar.push(h.ultimo); if (h.voltar.length > PASSOS_MAX) h.voltar.shift();
    h.avancar = [];
  }
  h.ultimo = novo;
}
function podePassos() { const P = estado.prog, h = P && histDe(P.id); return { voltar: !!h?.voltar.length, avancar: !!h?.avancar.length }; }
/** passo -1 = voltar (desfazer), +1 = avançar (refazer). A semana volta a ser gravada como ficou. */
function desfazer(passo) {
  fecharMenus();
  const P = semanaDeTrabalho(); if (!P) return;
  const h = histDe(P.id), de = passo < 0 ? h.voltar : h.avancar, para = passo < 0 ? h.avancar : h.voltar;
  if (!de.length) return aviso(passo < 0 ? "Não há alteração para voltar nesta semana." : "Não há alteração para avançar.");
  para.push(h.ultimo ?? fotoLinhas(P.linhas));
  const s = de.pop();
  P.linhas = JSON.parse(s);
  P._restaurando = true; try { alterou(); } finally { P._restaurando = false; }
}
document.addEventListener("keydown", e => {
  if (!(e.ctrlKey || e.metaKey) || estado.aba !== "programacao" || document.querySelector("dialog[open]")) return;
  if (e.target?.matches?.("input, textarea, select, [contenteditable=true]")) return; // dentro de uma célula, o Ctrl+Z é do próprio campo
  const k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey) { e.preventDefault(); desfazer(-1); }
  else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); desfazer(1); }
});

// ------------------------------------------------------------------ Versões salvas no servidor (para recuperar depois de fechar a página)
async function guardarVersao(P, motivo) {
  try {
    const { data } = await sb.from("programacoes_campo").select("dados, atualizado_em, usuario_id").eq("id", P.id).maybeSingle();
    if (!data?.dados?.linhas?.length) return;
    await sb.from("programacoes_versoes").insert({ semana_id: P.id, dados: data.dados, usuario_id: estado.perfil.id, motivo, versao_de: data.atualizado_em });
  } catch (e) {}
}
async function dialogoVersoes() {
  fecharMenus();
  const P = semanaDeTrabalho(); if (!P) return;
  const { data, error } = await sb.from("programacoes_versoes").select("id, criado_em, motivo, dados").eq("semana_id", P.id).order("criado_em", { ascending: false }).limit(60);
  if (error) return aviso(/does not exist|schema cache/i.test(error.message) ? "Rode o script versoes-programacao.sql no SQL Editor do Supabase para guardar as versões." : traduzir(error.message));
  estado.versoes = data || [];
  const linha = (v, i) => { const n = (v.dados?.linhas || []).filter(l => l.t === "a").length;
    return `<tr><td>${new Date(v.criado_em || Date.now()).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</td><td>${esc(v.dados?.editado_por || "")}${v.dados?.origem ? " • " + esc(v.dados.origem) : ""}</td>
      <td>${esc(v.motivo || "")}</td><td class="n">${n}</td><td style="white-space:nowrap"><button class="link" onclick="restaurarOrganizacao(${i})" title="Volta resumos e a ordem dessa versão, mantendo PROG., REAL, pendências e observações de agora">Restaurar organização</button> • <button class="link" onclick="restaurarVersao(${i})" title="Volta a semana inteira como estava">Restaurar tudo</button></td></tr>`; };
  dialogo("Versões salvas da " + esc(P.semana.replace("_", " ")), estado.versoes.length
    ? `<p class="mudo" style="margin-top:0">Cada versão é a semana como estava naquela hora. <b>Restaurar organização</b> volta os resumos e a posição de cada atividade embaixo deles, sem mexer no PROG., REAL, pendências e observações de agora. <b>Restaurar tudo</b> volta a semana inteira. Se não gostar, use Voltar (↶).</p>
      <div class="tabela"><table><thead><tr><th>Quando</th><th>Quem salvou</th><th>Motivo</th><th class="n">Atividades</th><th></th></tr></thead><tbody>${estado.versoes.map(linha).join("")}</tbody></table></div>`
    : `<p class="mudo">Ainda não há versões guardadas desta semana. A partir de agora, o sistema guarda uma versão antes de cada importação e a cada 10 minutos de edição.</p>`, [{ texto: "Fechar" }]);
}
/**
 * Volta só a organização de uma versão (resumos e em qual resumo cada atividade está), com o conteúdo de agora em cada
 * atividade (pedido do MARLON, 23/11/2026, para recuperar a Sem 47). Linhas que entraram depois da versão ficam logo
 * depois da linha que vem antes delas agora.
 */
function restaurarOrganizacao(i) {
  const v = estado.versoes?.[i], P = semanaDeTrabalho(); if (!v || !P) return;
  document.getElementById("dlg").close();
  const chave = l => l.t === "a" ? "a|" + l.id : "r|" + (l.cod || (Number(l.nivel) || 1) + "|" + normCab(l.titulo));
  const agora = new Map(); P.linhas.forEach(l => { const k = chave(l); if (!agora.has(k)) agora.set(k, l); });
  const out = [], dentro = new Set();
  (v.dados?.linhas || []).forEach(l => {
    const k = chave(l); if (dentro.has(k)) return;
    if (l.t === "a") { const a = agora.get(k); if (!a) return; out.push(a); } // atividade retirada depois da versão continua fora
    else out.push({ ...JSON.parse(JSON.stringify(l)), ...(agora.has(k) ? { titulo: agora.get(k).titulo, disc: agora.get(k).disc } : {}) });
    dentro.add(k);
  });
  // Resumo que só mudou de código (mesmo nível e título) é o mesmo: não entra de novo.
  const nt = l => (Number(l.nivel) || 1) + "|" + normCab(l.titulo);
  const resumosVersao = new Set(out.filter(l => l.t === "r").map(nt));
  let novas = 0;
  P.linhas.forEach((l, j) => {
    const k = chave(l); if (dentro.has(k) || (l.t === "r" && resumosVersao.has(nt(l)))) return;
    let pos = 0;
    for (let m = j - 1; m >= 0; m--) { const at = out.findIndex(x => chave(x) === chave(P.linhas[m])); if (at >= 0) { pos = at + 1; break; } }
    out.splice(pos, 0, l); dentro.add(k); if (l.t === "a") novas++;
  });
  P.linhas = normalizarLinhas(out); estado.ordem = "manual";
  P.ordemForcada = true;
  alterou();
  aviso("Organização de " + new Date(v.criado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) + " restaurada (PROG., REAL e pendências de agora mantidos)." + (novas ? ` ${novas} atividade(s) que entraram depois ficaram no lugar mais próximo.` : "") + " Para desfazer, use Voltar (↶).");
}
function restaurarVersao(i) {
  const v = estado.versoes?.[i], P = semanaDeTrabalho(); if (!v || !P) return;
  document.getElementById("dlg").close();
  P.linhas = normalizarLinhas(JSON.parse(JSON.stringify(v.dados?.linhas || [])));
  P.ordemForcada = true;
  alterou();
  aviso("Versão de " + new Date(v.criado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) + " restaurada. Para desfazer, use Voltar.");
}

let timerGravar = null;
/** Hora em que cada linha foi mexida nesta tela ("em") e em que a ordem mudou ("ordemEm"): decide quem é mais novo ao juntar. */
function marcarMexidas(P) {
  const agora = Date.now(), ks = chavesLinhas(P.linhas), cb = P.base?.conteudo || new Map();
  P.linhas.forEach((l, i) => {
    const a = assinatura(l);
    if (l._s === a) return;
    // Conta não administradora só assina "alterado por" nas linhas dela (pedido do MARLON, 03/12/2026: o nome do Renildo
    // ficou em atividades da Elétrica do Ray porque a tela dele regravou a semana inteira).
    if (cb.get(ks[i]) !== a && linhaMinha(l)) { l.em = agora; l.por = estado.perfil?.nome || estado.perfil?.email || ""; l.por_id = meuId(); l.por_em = agora; }
    l._s = a;
  });
  const o = ks.join("\n");
  if (o !== P._ordem) { P._ordem = o; P.ordemEm = agora; }
}
function alterou(redesenhar = true) {
  const P = estado.prog;
  P.linhas = normalizarLinhas(ordenarBlocos(P.linhas));
  guardarPasso(P);
  marcarMexidas(P);
  P.sujo = true; P.erro = null;
  clearTimeout(timerGravar);
  // A gravação é desta semana (P), mesmo que a tela já tenha trocado de semana quando o tempo acabar.
  timerGravar = setTimeout(() => gravarSemana(P), 1200);
  if (redesenhar) redesenharMantendoFoco(); else mostrarStatus();
}

function redesenharMantendoFoco() {
  // O foco já foi para a próxima célula quando o "change" dispara: redesenha e devolve o foco a ela.
  setTimeout(() => {
    const el = document.activeElement, id = el?.id, ini = el?.selectionStart;
    desenhar();
    const novo = id && document.getElementById(id);
    if (novo) { novo.focus(); try { if (ini != null) novo.setSelectionRange(0, novo.value.length); } catch (e) {} }
  }, 0);
}

function mostrarStatus() {
  const el = document.getElementById("statusGravacao"); if (!el) return;
  const P = estado.prog;
  el.className = "status-grav chip-av " + (P?.erro ? "falha" : P?.sujo || P?.salvando ? "salvando" : "ok");
  el.textContent = !P ? "" : P.erro ? "Não salvo: " + P.erro : P.salvando ? "Salvando…" : P.sujo ? "Alterações pendentes…" :
    P.salvoEm ? "✓ Salvo às " + P.salvoEm.toLocaleTimeString("pt-BR", { timeStyle: "short" }) : "✓ Tudo salvo";
  ajustarGrades(); // o texto do status pode quebrar linha e empurrar a grade
}

/** Resumo de cada atividade (o resumo logo acima dela), pela chave do resumo (código ou nível + título). */
function resumoDeCada(linhas) {
  const m = new Map(); let r = "";
  (linhas || []).forEach(l => { if (l.t === "r") r = l.cod || (Number(l.nivel) || 1) + "|" + normCab(l.titulo); else if (l.id) m.set(l.id, r); });
  return m;
}
/** Alguma atividade ficou embaixo de um resumo que não é o dela nem nesta tela nem no servidor? */
function atividadesSoltas(junto, minhas, doServidor) {
  const j = resumoDeCada(junto), a = resumoDeCada(minhas), b = resumoDeCada(doServidor);
  for (const [id, r] of j) { if (a.has(id) && b.has(id) && r !== a.get(id) && r !== b.get(id)) return true; }
  return false;
}
/** O banco recusou porque outra conta salvou a semana entre a leitura e a gravação (base-por-disciplina.sql). */
const conflitoDeVersao = e => e?.code === "40001" || /VERTICE_CONFLITO/.test(e?.message || "");
/** Tenta de novo logo em seguida: gravarSemana lê a versão nova do servidor e junta antes de salvar. */
function gravarDeNovo(P) { P.denovo = false; return new Promise(r => setTimeout(() => r(gravarSemana(P)), 150 * (P.tentativas || 1))); }
async function gravarSemana(P = estado.prog) {
  if (!P) return;
  if (P.salvando) { P.denovo = true; return; }
  clearTimeout(timerGravar);
  P.salvando = true; P.sujo = false; mostrarStatus();
  try {
    await semCodigosSemRepetir(P);
    const { data: atual, error: erroLer } = await sb.from("programacoes_campo").select("*").eq("id", P.id).maybeSingle();
    if (erroLer) throw erroLer;
    // REAL do servidor (lançado no tablet) manda.
    const realDe = {};
    (atual?.dados?.linhas || []).forEach(l => { if (l.t === "a" && l.id) realDe[l.id] = l.real; });
    let mudouReal = false;
    // REAL lançado aqui no web: vale até o tablet aplicar e reenviar a semana (depois disso, o do tablet manda).
    const tabletDepois = e => atual?.dados?.origem === "tablet" && atual.atualizado_em && new Date(atual.atualizado_em) > new Date(e.em);
    const realWeb = new Map();
    [...(atual?.dados?.real_web || []), ...(P.realWeb || []).filter(e => !tabletDepois(e))].forEach(e => {
      const k = e.id + "|" + e.d, x = realWeb.get(k); if (!x || x.em <= e.em) realWeb.set(k, e);
    });
    P.realWeb = [...realWeb.values()];
    P.linhas.forEach(l => {
      if (l.t !== "a") return;
      const antes = JSON.stringify(l.real);
      if (realDe[l.id]) l.real = realDe[l.id].slice(0, 7);
      P.realWeb.forEach(e => { if (e.id === l.id) l.real[e.d] = e.v; });
      if (JSON.stringify(l.real) !== antes) mudouReal = true;
    });
    // Outra pessoa, outro computador ou o tablet salvou depois que esta tela abriu: junta em vez de sobrescrever.
    if (atual?.dados?.linhas && !P.nova && (atual.dados.revisao || "") !== P.revisao) {
      const junta = forcar => juntarComServidor(P.linhas, atual.dados.linhas, P.base, P.ordemEm || 0, Number(atual.dados.ordem_em) || 0,
        new Date(atual.atualizado_em || 0).getTime() || 0, forcar);
      let j = junta(!!P.ordemForcada);
      // Trava (MARLON, 23/11/2026): juntar duas versões nunca pode tirar uma atividade do resumo em que ela está nas
      // duas. Se isso acontecer, vale a organização desta tela inteira.
      if (!P.ordemForcada && atividadesSoltas(j.linhas, P.linhas, atual.dados.linhas)) j = junta(true);
      P.linhas = j.linhas; P.ordemEm = j.ordemEm;
    }
    // Linha criada nesta tela fica com o dono: esta conta (atividade que já existia em outra semana ou no tablet mantém o dono que tinha).
    // Linha que já está no servidor sem dono (criada por outra conta, por exemplo no tablet) NÃO passa a ser desta conta
    // (bug de 02/12/2026: linhas do HH do Renildo ficaram com o Ray, da Elétrica, porque ele salvou a semana depois).
    { const donos = donosDasAtividades(), noTablet = new Set(T("atividades").map(a => a.id)), ks = chavesLinhas(P.linhas);
      const noServidor = new Set(chavesLinhas(atual?.dados?.linhas || []));
      P.linhas.forEach((l, i) => {
        if (l.criado_por || P.base?.conteudo?.has(ks[i])) return;
        if (noServidor.has(ks[i])) { if (l.t === "a" && donos[l.id]) l.criado_por = donos[l.id]; return; }
        if (l.t === "r") l.criado_por = meuId();
        else if (donos[l.id]) l.criado_por = donos[l.id];
        else if (!noTablet.has(l.id)) l.criado_por = meuId();
      }); }
    // Técnico: linha nova desta conta (que não estava na versão aberta) entra como rascunho até ele postar.
    // (Só com o fluxo de postar ligado; desligado, a linha entra direto e as marcas antigas saem.)
    soltarRascunhos(P.linhas);
    if (FLUXO_POSTAR && ehTecnico()) P.linhas.forEach(l => { if (l.rascunho == null && (l.criado_por === meuId() || !l.criado_por) && !(P.base?.ids?.has(idLinha(l)))) l.rascunho = true; });
    entregarAoTecnico(P.linhas);
    P.linhas = normalizarLinhas(ordenarBlocos(P.linhas));
    numerarNovas(P.linhas);
    const linhas = P.linhas.filter(l => l.t === "r" ? l.titulo : l.atividade).map(({ _s, ...l }) => l);
    const revisao = novoId();
    const linha = {
      id: P.id, inicio: P.inicio, semana: P.semana, atividades: linhas.filter(l => l.t === "a").length,
      // rev_base: a versão do servidor que esta tela leu e juntou agora. Com base-por-disciplina.sql rodado, o banco recusa
      // a gravação se outra conta salvou no meio (aí a tela lê de novo, junta e tenta outra vez) e protege as linhas dos
      // outros técnicos. Sem o script, o campo só fica guardado e nada muda.
      dados: { inicio: P.inicio, semana: P.semana, linhas, real_web: P.realWeb, ordem_em: P.ordemEm || Date.now(), revisao, rev_base: atual?.dados?.revisao || "", origem: "web", editado_por: estado.perfil.nome || estado.perfil.email, ...(estruturaDisc() ? { ordem_disc: estruturaDisc() } : {}) },
      usuario_id: estado.perfil.id, atualizado_em: new Date().toISOString()
    };
    const { error } = await sb.from("programacoes_campo").upsert(linha);
    if (error && conflitoDeVersao(error) && (P.tentativas || 0) < 5) { P.tentativas = (P.tentativas || 0) + 1; P.sujo = true; P.denovo = true; P.salvando = false; return gravarDeNovo(P); }
    if (error) throw error;
    P.tentativas = 0;
    P.ordemForcada = false;
    P.linhas = semRascunhoAlheio(P.linhas); // rascunho de outro técnico vai salvo, mas não fica nesta tela
    P.revisao = revisao; P.nova = false; P.salvoEm = new Date(); P.base = baseDe(P.linhas); P._ordem = chavesLinhas(P.linhas).join("\n"); P.quem = "web • " + linha.dados.editado_por;
    // Mantém a lista local em dia (seletor de semanas e painel) sem esperar a próxima leitura.
    const lista = estado.dados.programacoes, i = lista.findIndex(x => x.id === P.id);
    const copia = { ...linha, _aguardando: aguardandoAdmin(linha.dados.linhas), dados: { ...JSON.parse(JSON.stringify(linha.dados)), linhas: semRascunhoAlheio(JSON.parse(JSON.stringify(linha.dados.linhas))) }, recebido_em: new Date().toISOString() };
    if (i >= 0) lista[i] = copia; else lista.push(copia);
    // Só volta a tela para esta semana se ela ainda é a aberta (trocou de semana durante a gravação: fica na nova).
    // Antes a gravação da Sem 48 terminando com a Sem 47 aberta deixava a tela numa semana e as edições caindo em outra.
    if (estado.prog === P) estado.semana = P.id;
    if (estado.prog === P && mudouReal && !document.activeElement?.closest?.("table.prog")) desenhar();
  } catch (err) {
    P.sujo = true; P.erro = traduzir(err.message || String(err));
  }
  P.salvando = false;
  mostrarStatus();
  if (P.denovo) { P.denovo = false; gravarSemana(P); }
}

window.addEventListener("beforeunload", e => { if (estado.prog?.sujo || estado.prog?.salvando) { e.preventDefault(); e.returnValue = ""; } });
