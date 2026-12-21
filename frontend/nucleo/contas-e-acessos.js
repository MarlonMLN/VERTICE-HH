// ------------------------------------------------------------------ Conta de cliente: só visualização
/** Funções da página que alteram dados: no cliente, o botão some e o campo fica travado. */
const FN_EDICAO = /^(dialogoCad|encarregadoMudou|dialogoResumo|tipoMudou|moverLinha|dialogoAdicionar|abrirNovaSemana|salvar\w*|gravar\w*|remover\w*|novaAtividade\w*|mudarReal|mudarProg|mudarCampo|marcarLinha|incluir\w*|importar\w*|excluir\w*|escolherPlanilha|editar\w*|digitouDiaProg|alternarDiaProg|dialogoTiposResumo|dialogoPendencia\w*|dialogoMover|dialogoJustificativa|dialogoEnviarPdf|dialogoEditar\w*|dialogoCriarConta|dialogoColar|dialogoAtividade|selecionarTodas|alternarSel|desfazer|restaurar\w*|dialogoVersoes)$/;
/** Técnico e apropriador (pedido do MARLON, 15/11/2026): só o administrador monta a programação e cria/edita atividades;
 * eles lançam o realizado (REAL), as pendências, justificativas e comentários. */
const FN_SO_ADMIN = /^(dialogoResumo|moverLinha|dialogoAdicionar|abrirNovaSemana|removerLinha|novaAtividade\w*|mudarProg|mudarCampo|incluir\w*|importar(?!Efm\b)\w*|escolherPlanilha|digitouDiaProg|alternarDiaProg|dialogoMover|dialogoColar|dialogoAtividade|desfazer|restaurar\w*|entrarEdicaoProg|sairEdicaoProg|postarProgramacao|excluirMinhaProgramacao|excluirSemana\w*|excluirDisciplinaDaSemana|excluirAtividade\w*|arrastarLinha|dialogoTiposResumo|marcarLinha|selecionarTodas|alternarSel|encarregadoMudou|tipoMudou)$/;
/** Técnico importa a programação da própria disciplina pela planilha do modelo (pedido do MARLON, 23/11/2026). */
// O técnico também corrige as atividades da programação dele (descrição, ativo, tipo, UND, encarregado...), menos a
// DISCIPLINA (pedido do MARLON, 24/11/2026): dialogoAtividade e os ajudantes do formulário ficam liberados para ele.
const FN_SO_ADMIN_TEC = new RegExp(FN_SO_ADMIN.source.replace("|escolherPlanilha", "").replace("|dialogoAtividade", "").replace("|encarregadoMudou", "").replace("|tipoMudou", "")
  // "Tipos no resumo" da Semanal: o técnico escolhe os tipos do resumo da conta dele (pedido do MARLON, 01/12/2026).
  .replace("|dialogoTiposResumo", ""));
/** Programação com "Acesso total" em Configurações › Permissões (pedido do MARLON, 27/11/2026): além do técnico de antes, a
 * conta digita os valores do PROG. das atividades dela (dias da semana). Montar a semana (nova semana, resumos, mover,
 * excluir) continua só do administrador. */
const FN_PROG_TOTAL = new RegExp(FN_SO_ADMIN_TEC.source.replace("|mudarProg", "").replace("|digitouDiaProg", "").replace("|alternarDiaProg", ""));
/**
 * Programação da semana vigente e das passadas (pedido do MARLON, 04/12/2026): o técnico não coloca, não importa e não
 * sobrescreve a programação dessas semanas; só lança o avanço (REAL), as pendências e as observações. Ao importar, ele
 * escolhe a semana de destino e só aparecem as semanas futuras. O administrador continua livre.
 */
const semanaVigente = () => segundaDe(hoje());
const semanaFechadaTec = ini => !ehGerente() && !!ini && ini <= semanaVigente();
/**
 * Autorização "Editar a própria programação" (pedido do MARLON, 15/12/2026): caixinha em Criar/Editar conta e em
 * Configurações › Permissões, igual à do Apresentador. O técnico marcado corrige as atividades da disciplina dele (descrição,
 * PROG. dos dias, ativo, tipo, UND...) também na semana VIGENTE. Continua sem excluir atividades, sem mudar a disciplina, sem
 * mexer em outra disciplina e sem alterar semanas passadas. Só vale para conta de técnico.
 */
const ehEditorProg = () => ehTecnico() && extraConta(estado.perfil, "editar_prog");
/** A semana [ini] está travada para a conta alterar a programação (vigente e passadas; vigente liberada ao editor). */
const semanaTravadaEdicao = ini => semanaFechadaTec(ini) && !(ehEditorProg() && ini === semanaVigente());
/** Segunda-feira da semana aberta na Programação (sem abrir nem mudar nada). */
function inicioSemanaAberta() {
  const P = estado.prog;
  if (P && (P.nova || P.id === estado.semana)) return P.inicio;
  return (estado.dados?.programacoes || []).find(x => x.id === estado.semana)?.inicio || null;
}
/** Regra que o papel já tinha antes das permissões (vale no acesso total de cada ferramenta, como era até 26/11/2026). */
const regraDoPapel = () => estado.perfil?.papel === "tecnico" ? FN_SO_ADMIN_TEC : ["apropriador", "producao", "qualidade"].includes(estado.perfil?.papel) ? FN_SO_ADMIN : null;
const juntarRx = (...rx) => new RegExp(rx.filter(Boolean).map(r => `(?:${r.source})`).join("|"));
/** Funções que baixam ou exportam: somem no nível "Só visualizar". */
const FN_BAIXAR = /^(baixar\w*|\w+Baixar\w*|exportar\w*|\w+Exportar\w*|pdf[A-Z]\w*|print|imprimir\w*)$/;
const FN_LEITURA_BAIXAR = FN_EDICAO, FN_LEITURA_SO_VER = juntarRx(FN_EDICAO, FN_BAIXAR);
/** Ferramenta cujas permissões valem agora (a que está aberta). No Início e nas Configurações: null. */
const ferrDaTrava = () => estado.ferramenta && !["inicio", "config"].includes(estado.ferramenta) ? estado.ferramenta : null;
/**
 * Funções travadas na tela, pelo nível da conta na ferramenta aberta (Configurações › Permissões):
 * 1 só visualizar (some também baixar/exportar), 2 visualizar e baixar, 3 lançar avanço (Programação),
 * 4 acesso total (na Programação o técnico não monta a semana; nas outras ferramentas vale a regra do papel).
 */
function regraTrava() {
  if (ehGerente()) return null;
  const k = ferrDaTrava();
  if (!k) return contaSoLeitura() ? FN_EDICAO : regraDoPapel();
  const n = nivelFerr(k);
  if (n <= 1) return FN_LEITURA_SO_VER;
  if (n === 2 || (n === 3 && k !== "programacao")) return FN_LEITURA_BAIXAR;
  // Na semana vigente e nas passadas o técnico não digita o PROG. (pedido do MARLON, 04/12/2026): só lança o avanço.
  // Técnico com "Editar a própria programação" (15/12/2026): digita o PROG. também na semana vigente, mesmo no nível 3.
  if (k === "programacao") return n >= 4 || (n === 3 && ehEditorProg()) ? (semanaTravadaEdicao(inicioSemanaAberta()) ? FN_SO_ADMIN_TEC : FN_PROG_TOTAL) : FN_SO_ADMIN;
  return regraDoPapel();
}
function travarLeitura(raiz) {
  const RX = regraTrava();
  if (!RX || !raiz?.querySelectorAll) return;
  const soLe = RX === FN_LEITURA_BAIXAR || RX === FN_LEITURA_SO_VER || RX === FN_EDICAO;
  // Visor da Medição (fica na página mesmo fora da ferramenta): quem tem acesso total à Medição trabalha nele por completo.
  const medLivre = nivelFerr("medicao") >= 4;
  const SEL = "[onclick],[onchange],[oninput],[onblur],[onkeydown],[onpointerdown]";
  [...(raiz.matches?.(SEL) ? [raiz] : []), ...raiz.querySelectorAll(SEL)].forEach(el => {
    const f = ["onclick", "onchange", "oninput", "onblur", "onkeydown", "onpointerdown"].map(a => el.getAttribute(a) || "").join(";");
    if (!(f.match(/[A-Za-z_]\w*(?=\()/g) || []).some(n => RX.test(n))) return;
    if (medLivre && el.closest("#medv")) return;
    if (el.matches("input, select, textarea")) { if (!el.disabled) el.disabled = true; }
    // Botões somem; células e linhas da tabela ficam no lugar (esconder uma célula desalinha as colunas), só perdem o clique.
    else if (el.matches("button, a, .link")) { if (el.style.display !== "none") el.style.display = "none"; }
    else ["onclick", "onchange", "oninput", "onblur", "onkeydown", "ondblclick", "onpointerdown"].forEach(a => el.removeAttribute(a)), el.style.cursor = "default";
  });
  if (soLe) raiz.querySelectorAll("[contenteditable=true]").forEach(e => { if (!(medLivre && e.closest("#medv"))) e.contentEditable = "false"; });
  // Menu que ficou vazio (ex.: Importar) some também.
  raiz.querySelectorAll(".menu").forEach(m => { const l = m.querySelector(".menu-lista");
    if (l && l.querySelector("button") && ![...l.querySelectorAll("button")].some(b => b.style.display !== "none") && m.style.display !== "none") m.style.display = "none"; });
}
/**
 * Liga as permissões da conta (toda conta que não é administrador):
 * - a página esconde o que a conta não pode fazer na ferramenta aberta (travarLeitura, a cada mudança da tela);
 * - o cliente do banco recusa gravar numa tabela de ferramenta sem o nível (o banco recusa também, permissoes.sql);
 * - conta que não grava em ferramenta nenhuma (cliente) fica toda em modo leitura, como antes.
 */
function protegerPorPermissao() {
  if (contaSoLeitura()) document.body.classList.add("leitura");
  // Só o que entrou na página é conferido (antes a página inteira era varrida a cada mudança, o que pesava na Semanal grande).
  let novos = new Set(), pend = false;
  new MutationObserver(ms => {
    ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) novos.add(n); }));
    if (pend || !novos.size) return; pend = true;
    queueMicrotask(() => {
      pend = false; const set = novos; novos = new Set();
      const dentroDeOutro = n => { for (let p = n.parentNode; p; p = p.parentNode) if (set.has(p)) return true; return false; };
      set.forEach(n => { if (n.isConnected && !dentroDeOutro(n)) travarLeitura(n); });
    });
  }).observe(document.body, { childList: true, subtree: true });
  travarLeitura(document.body);
  const recusa = t => ({ data: null, error: { message: `Sua conta não tem permissão para alterar ${t}. Peça ao administrador (Configurações › Permissões).` } });
  const nomeFerr = k => { try { return FERRAMENTAS.find(f => f.k === k)?.nome || k; } catch (e) { return k; } };
  // Tabela de ferramenta: precisa do nível. Comentários: da permissão "comentar". Outras tabelas: conta só leitura não grava
  // (o cliente continua livre para comentar, como antes).
  const livre = t => {
    if (t === "comentarios") return podeComentar();
    const r = PERM_TABELAS[t];
    if (r) return nivelFerr(r[0]) >= r[1];
    return !contaSoLeitura();
  };
  const livreArq = b => b === "medicao" ? nivelFerr("medicao") >= 4 : b === "memoria" ? nivelFerr("memoria") >= 4 : !contaSoLeitura();
  const nada = msg => { const p = new Proxy(function () {}, { get: (t, k) => k === "then" ? (ok, er) => Promise.resolve(msg).then(ok, er) : () => p, apply: () => p }); return p; };
  try {
    const from = sb.from.bind(sb);
    sb.from = t => { const q = from(t); if (livre(t)) return q; const msg = recusa(PERM_TABELAS[t] ? nomeFerr(PERM_TABELAS[t][0]) : "este registro");
      for (const m of ["insert", "upsert", "update", "delete"]) q[m] = () => nada(msg); return q; };
    if (contaSoLeitura()) { const msg = recusa("dados"); sb.rpc = () => nada(msg); }
    if (sb.storage?.from) { const sf = sb.storage.from.bind(sb.storage);
      sb.storage.from = b => { const x = sf(b); if (livreArq(b)) return x; for (const m of ["upload", "update", "remove", "move", "copy"]) x[m] = async () => recusa("arquivos"); return x; }; }
  } catch (e) {}
}
const normDisc = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();
/** Disciplinas de uma conta ("Elétrica, Mecânica"), normalizadas. */
const discsDe = t => String(t || "").split(/[,;]/).map(normDisc).filter(Boolean);
/** Disciplinas da conta (não administrador). Vazio = nenhuma. */
const minhasDiscs = () => ehAdmin() ? [] : discsDe(estado.perfil?.disciplina);
const minhaDisc = () => minhasDiscs().join(",");
/** Disciplina que a conta pode pôr numa atividade (sem disciplina cadastrada: qualquer uma). */
/** Disciplina que a conta pode usar: as liberadas pelo administrador e as que a própria conta cadastrou. */
const naMinhaDisc = t => {
  const ds = minhasDiscs();
  if (ehAdmin() || !ds.length || discNaLista(t, ds)) return true;
  try { return listaCad("disciplinas").some(x => normDisc(x) === normDisc(t)); } catch (e) { return false; }
};
const meuId = () => estado.perfil?.id || "";
/**
 * Conta apresentadora (pedido do MARLON, 15/12/2026): caixinha "Apresentador" em Criar/Editar conta e em Configurações ›
 * Permissões. Vê a programação de todas as disciplinas, mas só altera e dá avanço na dela: veTudo() = o que a conta VÊ;
 * linhaMinha() = o que ela ALTERA. Vale para qualquer tipo (a Produção marcada como apresentadora passa a lançar só nas
 * disciplinas da conta). Administrador, cliente e medição já veem tudo: para eles a caixinha não muda nada.
 */
let cacheApres = {};
function ehApresentador() {
  const p = estado.perfil, l = estado.permissoes;
  if (cacheApres.p !== p || cacheApres.l !== l) cacheApres = { p, l, v: !!p && !ehAdmin() && extraConta(p, "apresentador") };
  return cacheApres.v;
}
const AVISO_OUTRA_DISC = "Esta atividade é de outra disciplina: a sua conta só visualiza.";
/** Apresentador tentando mexer em linha de outra disciplina: avisa e devolve true (quem chamou para ali). */
const soVisualizaLinha = l => ehApresentador() && !!l && !linhaMinha(l) ? (aviso(AVISO_OUTRA_DISC), true) : false;
/**
 * Bloco (posição na ordem das disciplinas do administrador) de um nome de disciplina, com cache. -1 = não casa.
 * Pedido do MARLON (14/12/2026): a programação de EQUIPAMENTOS - PREDIO E CTs que o administrador importou não aparecia
 * para o técnico, porque as atividades entraram com a disciplina escrita como o título do N1 ("EQUIPAMENTOS | PREDIO E
 * CTs") e o perfil do técnico tem "EQUIPAMENTOS - PREDIO E CTs": o texto era comparado letra por letra. Agora vale a
 * mesma disciplina pelo bloco (mesma sigla, ex.: EQP1), como o código WBS já fazia.
 */
let cacheBlocoDisc = { ob: null, m: new Map() };
function blocoDaDisc(t) {
  if (typeof casaBloco !== "function" || typeof ordemBlocos !== "function") return -1;
  const ob = ordemBlocos(); if (cacheBlocoDisc.ob !== ob) cacheBlocoDisc = { ob, m: new Map() };
  const k = String(t || ""); if (!k.trim()) return -1;
  let b = cacheBlocoDisc.m.get(k); if (b === undefined) { b = casaBloco(k); cacheBlocoDisc.m.set(k, b); }
  return b;
}
/** Mesma disciplina: o mesmo nome (sem acento/caixa) ou o mesmo bloco da ordem do administrador. */
function mesmaDisc(a, b) {
  const x = normDisc(a), y = normDisc(b); if (!x || !y) return false;
  if (x === y) return true;
  const bx = blocoDaDisc(a); return bx >= 0 && bx === blocoDaDisc(b);
}
/** A disciplina d está numa lista de disciplinas (texto "A, B" ou array). */
const discNaLista = (d, lista) => (Array.isArray(lista) ? lista : discsDe(lista)).some(x => mesmaDisc(d, x));
/**
 * Cada conta só vê o que ela criou; o administrador vê tudo.
 * Linha sem dono (anterior a esta regra): fica com quem tem a disciplina dela cadastrada na conta.
 */
/**
 * A linha tem dono e o dono é outra conta que não é administrador. A conta não administradora só recebe o próprio perfil
 * do servidor; os ids dos administradores ficam em estado.idsAdmin (carregados em dados-servidor.js).
 */
function donoDeOutraConta(id) {
  if (!id || id === meuId()) return false;
  return !(estado.idsAdmin instanceof Set && estado.idsAdmin.has(id));
}
/** "Alterado por" de outro técnico: a conta não administradora não vê (cada conta é independente; o administrador vê tudo). */
function porDeOutroTecnico(l) {
  if (veTudo() || !l.por_id || l.por_id === meuId()) return false;
  return estado.idsTecnico instanceof Set ? estado.idsTecnico.has(l.por_id) : true;
}
function linhaMinha(l) {
  if (veTudo() && !ehApresentador()) return true;
  if (l.criado_por && l.criado_por === meuId()) return true;
  // Atividade criada por OUTRA conta (técnico, apropriador...) nunca aparece aqui, mesmo sendo da mesma disciplina
  // (pedido do MARLON, 02/12/2026: linhas do Renildo apareciam na conta da Carla). Cada conta é um sistema independente.
  if (donoDeOutraConta(l.criado_por)) return false;
  // Técnico com mais de uma disciplina (pedido do MARLON, 24/11/2026: CALDEIRARIA + EQUIPAMENTOS - PREDIO E CTs):
  // vê e trabalha as atividades sem dono (ou montadas pelo administrador) de TODAS as disciplinas liberadas no perfil.
  const ds = minhasDiscs();
  if (l.t === "a") return ds.length > 0 && discNaLista(l.disciplina, ds);
  return !l.criado_por && ds.length > 0 && discsDe(l.disc).some(x => discNaLista(x, ds));
}
/** Disciplinas da conta: as liberadas no perfil e as que ela cadastrou. */
function discsDaConta(u) {
  const p = (estado.dados?.perfis || []).find(x => x.id === u);
  let cad = []; try { cad = (cadastrosDe(u, "listas").find(x => x.lista === "disciplinas")?.itens || []).map(normDisc); } catch (e) {}
  return new Set([...discsDe(p?.disciplina), ...cad].filter(Boolean));
}
/**
 * Técnico responsável pela disciplina: o que tem a disciplina liberada ou cadastrada. Se forem vários,
 * o que já tem mais linhas dessa disciplina nas programações. Nenhum: null.
 */
function tecnicoDaDisciplina(d) {
  const k = normDisc(d);
  if (!k) return null;
  const ts = (estado.dados?.perfis || []).filter(p => p.papel === "tecnico" && p.ativo !== false);
  let c = ts.filter(p => discsDe(p.disciplina).includes(k));
  // Nome escrito de outro jeito ("EQUIPAMENTOS | PREDIO E CTs" x "EQUIPAMENTOS - PREDIO E CTS"): vale o técnico do mesmo bloco.
  if (!c.length) c = ts.filter(p => discNaLista(d, p.disciplina));
  // Só a disciplina liberada no perfil conta (a lista de disciplinas cadastradas pela conta não dá a disciplina a ela).
  if (c.length <= 1) return c[0]?.id || null;
  const n = {};
  programacoes().forEach(x => (x.dados?.linhas || []).forEach(l => { if (l.t === "a" && l.criado_por && mesmaDisc(l.disciplina, d)) n[l.criado_por] = (n[l.criado_por] || 0) + 1; }));
  return c.map(p => p.id).sort((a, b) => (n[b] || 0) - (n[a] || 0))[0];
}
/** A conta (perfil) não tem a disciplina no perfil: técnico com outras disciplinas, ou outro papel que não é administrador. */
function semADisciplina(p, d) {
  if (!p || p.papel === "admin" || p.papel === "gerente") return false;
  const ds = discsDe(p.disciplina);
  if (p.papel === "tecnico" && !ds.length) return false; // técnico sem disciplina no perfil: o que ele criou fica com ele
  return !!normDisc(d) && !discNaLista(d, ds);
}
/**
 * Administrador: a linha que ele cria ou muda vai para a programação do técnico da disciplina (dono = técnico),
 * para o técnico ver no web e no tablet dele. Resumo do administrador fica com o dono das atividades abaixo.
 */
function entregarAoTecnico(linhas) {
  if (!ehAdmin()) return;
  if (typeof preencherDisciplinas === "function") preencherDisciplinas(linhas);
  const perf = new Map((estado.dados?.perfis || []).map(p => [p.id, p]));
  const doAdmin = id => !id || perf.get(id)?.papel === "admin";
  linhas.forEach(l => {
    if (l.t !== "a") return;
    const t = tecnicoDaDisciplina(l.disciplina);
    if (!t || t === l.criado_por) return;
    const dono = perf.get(l.criado_por);
    // A linha do administrador (ou sem dono) vai para o técnico da disciplina.
    if (doAdmin(l.criado_por)) { l.criado_por = t; return; }
    // Linha de outra conta que NÃO tem a disciplina dela no perfil (pedido do MARLON, 09/12/2026: atividades do
    // HH - NOVO ESCOPO, montagem de eletroduto/reforços, ficaram com outra conta e sumiram da conta do técnico do HH):
    // passa ao técnico da disciplina, senão ninguém da disciplina vê nem lança avanço. A linha que o dono criou na
    // própria disciplina continua dele (isolamento entre técnicos da mesma disciplina, PR #297).
    if (dono && semADisciplina(dono, l.disciplina)) l.criado_por = t;
  });
  linhas.forEach((l, i) => {
    if (l.t !== "r" || !doAdmin(l.criado_por)) return;
    const donos = new Set();
    for (let j = i + 1; j < linhas.length; j++) {
      const x = linhas[j];
      if (x.t === "r" && (x.nivel || 1) <= (l.nivel || 1)) break;
      if (x.t === "a" && x.criado_por) donos.add(x.criado_por);
    }
    if (donos.size === 1) { const d = [...donos][0]; if (!doAdmin(d)) l.criado_por = d; }
  });
}
/** Dono de cada atividade pelas linhas das programações (a mais recente que tiver dono). */
function donosDasAtividades() {
  const d = {};
  (estado.dados?.edicoes || []).forEach(e => { if (e.campos?._nova && e.usuario_id && !d[e.atividade_id]) d[e.atividade_id] = e.usuario_id; });
  [...programacoes().slice().reverse().map(p => p.dados?.linhas || []), estado.prog?.linhas || []]
    .forEach(ls => ls.forEach(l => { if (l.t === "a" && l.id && l.criado_por) d[l.id] = l.criado_por; }));
  return d;
}
/** A atividade (do tablet ou do web) é desta conta. */
function atvMinha(a, donos = donosDasAtividades()) {
  if (veTudo() && !ehApresentador()) return true;
  const dono = donos[a.id];
  if (dono === meuId()) return true;
  if (donoDeOutraConta(dono)) return false; // atividade de outra conta: nunca (pedido do MARLON, 02/12/2026)
  const ds = minhasDiscs();
  return ds.length > 0 && discNaLista(a.disciplina, ds);
}
/**
 * Rascunho (pedido do MARLON, 14/11/2026): o que o técnico cria ou importa fica só com ele até apertar "Postar a programação".
 * Rascunho de outra conta não aparece aqui (nem no administrador) e não entra no PPC, nas curvas nem nas exportações.
 */
/** Postada pelo técnico e ainda não adicionada pelo administrador na compilada ("aguardando"): só o técnico que postou vê. */
const donoDoRascunho = l => l.aguardando ? l.postado_por || l.criado_por : l.criado_por;
/**
 * Fluxo "Postar a programação" DESLIGADO (desde 16/11/2026 a tela não tem mais o botão Postar; desde 23/11/2026 o técnico
 * importa a programação da disciplina dele direto). Com o fluxo desligado nada fica escondido: a linha que o técnico
 * importa ou cria entra na programação na hora, e o administrador e as outras contas veem.
 * Antes (bug de 27/11/2026): a linha entrava como rascunho, ninguém conseguia postar, o administrador não via a semana,
 * e quando outra conta gravava a semana o rascunho escondido era apagado do servidor.
 */
const FLUXO_POSTAR = false;
const rascunhoAlheio = l => FLUXO_POSTAR && (!!l.rascunho || !!l.aguardando) && !!donoDoRascunho(l) && donoDoRascunho(l) !== meuId();
/** Fluxo desligado: tira as marcas antigas de rascunho/aguardando (a linha passa a ser da programação normal). */
const soltarRascunhos = ls => { if (!FLUXO_POSTAR) (ls || []).forEach(l => { delete l.rascunho; delete l.aguardando; }); return ls; };
const semRascunhoAlheio = ls => (ls || []).filter(l => !rascunhoAlheio(l));
/** Administrador: linhas postadas pelos técnicos que ainda esperam ser adicionadas na compilada (ficam fora da tela dele). */
const chaveSimples = l => l.t === "a" ? "a|" + l.id : "r|" + (l.cod || l.nivel) + "|" + normCab(l.titulo);
/** Cada linha guarda em "_ant" a linha visível logo acima dela (onde o técnico a colocou), para entrar no mesmo lugar. */
function aguardandoAdmin(ls) {
  if (!ehAdmin() || !FLUXO_POSTAR) return [];
  let ant = null; const out = [];
  (ls || []).forEach(l => {
    if (l.aguardando && !l.rascunho) out.push({ ...JSON.parse(JSON.stringify(l)), _ant: ant });
    else if (!rascunhoAlheio(l)) ant = chaveSimples(l);
  });
  return out;
}
const ehTecnico = () => estado.perfil?.papel === "tecnico";
/**
 * Técnico só apaga o que ainda é rascunho dele; o que já foi postado só o administrador apaga.
 * POR ENQUANTO (pedido do MARLON, 14/11/2026): técnico também edita e apaga linhas já postadas. Para voltar a
 * travar, mude TECNICO_APAGA_POSTADA para false.
 */
const TECNICO_APAGA_POSTADA = true;
const podeApagar = l => (l?.t !== "a" || !ehTecnico()) && (TECNICO_APAGA_POSTADA || !ehTecnico() || !!l.rascunho);
/** Técnico nunca exclui atividade, nem a que ele criou (pedido do MARLON, 09/12/2026): só o administrador. */
const tecnicoNaoExclui = () => ehTecnico() ? (aviso("Técnico não exclui atividades. Peça ao administrador."), true) : false;
/**
 * Atividade da programação de um técnico (filtro "Técnico" do administrador e do cliente, pedido do MARLON 16/11/2026):
 * a que é dele (criado_por) ou, quando foi montada pelo administrador e ficou sem dono técnico, a da disciplina dele.
 */
function linhaDoTecnico(l, id) {
  if (l.t !== "a") return l.criado_por === id;
  if (l.criado_por === id) return true;
  const perf = estado.dados?.perfis || [], dono = perf.find(p => p.id === l.criado_por);
  if (dono && dono.papel !== "admin" && dono.papel !== "gerente") return false;
  const t = perf.find(p => p.id === id);
  return discNaLista(l.disciplina, t?.disciplina);
}
/**
 * Linhas da programação que a conta vê: só as que ela criou (resumos de outra conta não aparecem).
 * [paraAlterar] = só as que ela pode alterar (muda para o apresentador, que vê todas as disciplinas).
 */
function escopoDisc(linhas, paraAlterar = false) {
  const dentro = new Set();
  // Administrador escolheu um técnico no seletor: só as linhas dele (e os resumos acima delas).
  const so = ehAdmin() && estado.verTecnico, tudo = veTudo() && !(paraAlterar && ehApresentador());
  linhas.forEach((l, i) => { if (rascunhoAlheio(l)) return; if (so ? linhaDoTecnico(l, so) : tudo || linhaMinha(l)) dentro.add(i); });
  if (tudo && !so) return dentro;
  // Resumos de outra conta que estão acima de uma atividade desta conta aparecem também (a atividade não fica solta).
  const pilha = [];
  linhas.forEach((l, i) => {
    if (l.t === "r") { while (pilha.length && (linhas[pilha[pilha.length - 1]].nivel || 1) >= (l.nivel || 1)) pilha.pop(); pilha.push(i); }
    else if (dentro.has(i)) pilha.forEach(k => dentro.add(k));
  });
  // Resumo sem nenhuma atividade desta conta embaixo, dentro do bloco de outra disciplina (ex.: ELÉTRICA vazio na conta
  // da Tubulação): não aparece. Resumo vazio com título neutro (recém-criado pela conta) continua aparecendo.
  const meusBlocos = new Set(minhasDiscs().map(casaBloco).filter(x => x >= 0));
  let n1 = -1;
  linhas.forEach((l, i) => {
    if (l.t !== "r") return;
    if ((Number(l.nivel) || 1) === 1) n1 = casaBloco(l.titulo);
    if (!dentro.has(i)) return;
    const bl = casaBloco(l.titulo) >= 0 ? casaBloco(l.titulo) : n1;
    if (bl < 0 || meusBlocos.has(bl)) return;
    let tem = false;
    for (let j = i + 1; j < linhas.length; j++) { const x = linhas[j]; if (x.t === "r" && (x.nivel || 1) <= (l.nivel || 1)) break; if (x.t === "a" && dentro.has(j)) { tem = true; break; } }
    if (!tem) dentro.delete(i);
  });
  return dentro;
}

async function sair() { await sb.auth.signOut(); try { sessionStorage.removeItem("vertice_demo"); } catch (e) {} if (location.search) location.href = location.pathname; else location.reload(); }

// ------------------------------------------------------------------ Foto de perfil e alertas de exclusão (pedido do MARLON, 25/11/2026)
/** Foto da conta (pelo id; linhas antigas só têm o nome). */
function fotoDe(id, nome) {
  const f = estado.dados?.fotos || [];
  const x = (id && f.find(p => p.id === id)) || (nome && f.find(p => normDisc(p.nome) === normDisc(nome)));
  return x?.foto || "";
}
/** Bolinha com a foto da conta ou, sem foto, as iniciais do nome numa cor fixa por pessoa. */
function avatarConta(id, nome, tam = 22) {
  const foto = fotoDe(id, nome), st = `width:${tam}px;height:${tam}px;font-size:${Math.round(tam * 0.42)}px`;
  if (foto) return `<img class="avatar" src="${esc(foto)}" alt="" style="${st}">`;
  const ini = String(nome || "?").trim().split(/\s+/).filter(Boolean).map(p => p[0]).filter(c => /\p{L}/u.test(c)).slice(0, 2).join("").toUpperCase() || "?";
  let h = 0; for (const c of String(nome || "")) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `<span class="avatar ini" style="${st};background:hsl(${h} 62% 48%)">${esc(ini)}</span>`;
}
/** "25 de novembro de 2026 às 13:03" (data e hora de quem alterou / comentou). */
function dataExtenso(t) {
  const d = new Date(typeof t === "number" || /^\d+$/.test(String(t)) ? Number(t) : t); if (isNaN(d)) return "";
  return `${d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}
/** Minha conta: escolhe uma imagem, reduz para 160 px (JPEG) e grava. */
function escolherMinhaFoto(inp) {
  const f = inp.files?.[0]; if (!f) return;
  if (!/^image\//.test(f.type)) return aviso("Escolha uma imagem (JPG ou PNG).");
  const img = new Image(), url = URL.createObjectURL(f);
  img.onload = async () => {
    URL.revokeObjectURL(url);
    const L = 160, c = document.createElement("canvas"); c.width = c.height = L;
    const s = Math.min(img.width, img.height); // recorte quadrado no centro
    c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, L, L);
    await gravarMinhaFoto(c.toDataURL("image/jpeg", 0.82));
  };
  img.onerror = () => { URL.revokeObjectURL(url); aviso("Não consegui abrir essa imagem."); };
  img.src = url;
}
async function gravarMinhaFoto(foto) {
  const eu = meuId(); if (!eu) return;
  const reg = { id: eu, nome: estado.perfil?.nome || estado.perfil?.email || "", foto, atualizado_em: new Date().toISOString() };
  const { error } = await sb.from("perfis_fotos").upsert(reg);
  if (error) return aviso(/perfis_fotos|relation|schema cache/i.test(error.message) ? "Falta rodar o arquivo fotos-e-alertas.sql no Supabase para salvar a foto." : "Não foi possível salvar a foto: " + traduzir(error.message));
  const l = estado.dados.fotos = (estado.dados.fotos || []).filter(x => x.id !== eu);
  if (foto) l.push(reg);
  aviso(foto ? "Foto salva." : "Foto removida."); desenhar();
}

/** Alguém (que não é o administrador) excluiu uma linha da Programação: grava o alerta para o administrador. */
function alertarExclusao(l, P) {
  if (ehAdmin() || !l || typeof sb === "undefined" || !sb?.from) return;
  const reg = { id: crypto.randomUUID ? crypto.randomUUID() : novoId(), por_id: meuId(), por_nome: estado.perfil?.nome || estado.perfil?.email || "",
    semana: P?.id || null, semana_nome: P ? (typeof rotuloSemana === "function" ? `${String(P.semana || "").replace("_", " ")} • ${rotuloSemana(P)}` : P.semana) : "",
    tipo: l.t === "r" ? "resumo" : "atividade", cod: l.cod || l.edt || "", descricao: l.t === "r" ? l.titulo || "" : l.atividade || "", disciplina: l.disciplina || l.disc || "",
    criado_em: new Date().toISOString(), visto: false };
  Promise.resolve(sb.from("alertas_exclusao").insert(reg)).catch(() => {});
}
/** Quadro do administrador na Programação: "Fulano excluiu a atividade X" com botão de visto. */
function painelAlertasExclusao() {
  if (!ehAdmin()) return "";
  const l = (estado.dados?.alertasExc || []).filter(a => !a.visto); if (!l.length) return "";
  const dh = t => new Date(t).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  // Fechado vira só uma etiqueta "⚠ N exclusão(ões)" na linha de avisos da Semanal; toque abre a lista (06/12/2026).
  return `<details class="alertas-exc-det"><summary class="chip-av aviso">⚠ ${l.length} exclusão(ões) ›</summary><div class="alertas-exc"><div class="alertas-exc-cab">⚠️ <b>${l.length} exclusão(ões) na programação</b><span style="flex:1"></span><button class="bt-txt" onclick="marcarAlertasVistos()">Marcar todos como vistos</button></div>
    ${l.slice(0, 30).map(a => `<div class="alerta-exc">${avatarConta(a.por_id, a.por_nome, 24)}<span><b>${esc(a.por_nome || "Alguém")}</b> excluiu ${a.tipo === "resumo" ? "o resumo" : "a atividade"} <b>${esc([a.cod, a.descricao].filter(Boolean).join(" • ") || "sem descrição")}</b>${a.disciplina ? ` (${esc(a.disciplina)})` : ""}<span class="mudo"> • ${esc(a.semana_nome || "")} • ${dh(a.criado_em)}</span></span><button class="bt-txt" onclick="marcarAlertasVistos('${esc(a.id)}')">Visto</button></div>`).join("")}
    ${l.length > 30 ? `<div class="mudo">e mais ${l.length - 30}…</div>` : ""}</div></details>`;
}
async function marcarAlertasVistos(id) {
  const l = (estado.dados?.alertasExc || []).filter(a => !a.visto && (!id || a.id === id)); if (!l.length) return;
  const { error } = await sb.from("alertas_exclusao").update({ visto: true }).in("id", l.map(a => a.id));
  if (error) return aviso("Não foi possível: " + traduzir(error.message));
  l.forEach(a => a.visto = true); desenhar();
}
