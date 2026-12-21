// ------------------------------------------------------------------ Dados
/**
 * Carregamento por módulo + cache por tabela (pedido do MARLON, 21/12/2026: "deixar o sistema mais leve").
 * Na entrada tudo vem uma vez. Na atualização automática de cada minuto, só são relidas as tabelas do "núcleo" (contas,
 * programação, comentários, justificativas, cadastros, configurações, permissões, compromissos...) e as da ferramenta que
 * está aberta. As das outras ferramentas ficam no cache do navegador e são relidas quando a ferramenta é aberta (ou a cada
 * 10 minutos, para o Início ficar em dia). Antes, cada minuto baixava de novo ~25 tabelas inteiras de todas as ferramentas.
 */
const CARGA = { ult: {}, dono: "", ferr: "" };
const CARGA_MAX_MS = 10 * 60 * 1000;
/** Ferramenta da tela aberta ("inicio" no Início). */
function cargaFerrAtual() {
  if (estado.ferramenta === "inicio" || !estado.ferramenta) return "inicio";
  try { return ferramentaDaTela(estado.aba); } catch (e) { return estado.ferramenta; }
}
/** Tabelas de cada ferramenta (as que não estão aqui são do núcleo e vêm a cada minuto). */
const CARGA_FERR = {
  espelho: ["programacao"], projetos_web: ["programacao", "medicao"], paginas_pintadas: ["programacao", "medicao"],
  producao: ["programacao"], mat_prog: ["programacao"], memoria_itens: ["programacao"], cabos_itens: ["programacao"],
  prod_itens: ["programacao"], ef_itens: ["mapaefetivo", "programacao"], atividades_campo: ["wla", "cronograma"],
  cronogramas: ["wla", "cronograma"], wla_itens: ["wla", "cronograma"], sup_itens: ["suprimentos"], med_itens: ["medicao"],
  sala_guerra: ["salaguerra"], marcos_entregas: [], pull_itens: [], fluxo_vinculos: [] // Milestones, Pull e Fluxograma retirados
};
/** A tabela precisa ser relida agora? (primeira carga, troca de conta/obra, ferramenta aberta, núcleo ou cache velho) */
function cargaPrecisa(nome, silencioso) {
  const u = CARGA.ult[nome], ferrs = CARGA_FERR[nome];
  if (!silencioso || !u || u.dono !== semDono() || !ferrs) return true;
  return ferrs.includes(cargaFerrAtual()) || Date.now() - u.em > CARGA_MAX_MS;
}
/** Lê uma tabela com cache por ferramenta e mede o tempo da consulta (monitor de desempenho). */
function cargaTab(nome, silencioso, consulta, tolerante = true) {
  if (!cargaPrecisa(nome, silencioso)) return Promise.resolve(CARGA.ult[nome].r);
  const t0 = performance.now();
  const p = tudo(consulta).then(d => ({ d, falta: false }), e => { if (!tolerante) throw e; return { d: [], falta: true }; });
  return p.then(r => {
    if (typeof medirTempo === "function") medirTempo("consulta", nome, performance.now() - t0, r.d.length);
    if (!r.falta) CARGA.ult[nome] = { em: Date.now(), r, dono: semDono() };
    return r;
  });
}
/**
 * Tabela que só recebe linhas novas (edicoes_atividade: o histórico de edições só cresce, nunca é alterado): na
 * atualização de cada minuto lê só as linhas dos últimos minutos e junta com as que já tem (antes lia o histórico inteiro
 * a cada minuto, e ele cresce todo dia). A lista inteira é relida a cada 10 minutos (pega exclusões).
 */
function cargaIncremental(nome, silencioso, campoData, consulta) {
  const u = CARGA.ult[nome];
  if (!silencioso || !u || u.dono !== semDono() || Date.now() - (u.cheia || 0) > CARGA_MAX_MS)
    return cargaTab(nome, false, consulta).then(r => { if (CARGA.ult[nome]) CARGA.ult[nome].cheia = Date.now(); return r; });
  const ult = u.r.d.reduce((m, x) => (x[campoData] > m ? x[campoData] : m), "");
  const desde = ult ? new Date(Date.parse(ult) - 2 * 60 * 1000).toISOString() : "1970-01-01T00:00:00Z";
  const t0 = performance.now();
  return tudo(() => consulta().gte(campoData, desde)).then(novas => {
    if (typeof medirTempo === "function") medirTempo("consulta", nome + " (só as novas)", performance.now() - t0, novas.length);
    const ja = new Set(u.r.d.map(x => x.id)), entram = novas.filter(x => !ja.has(x.id));
    if (!entram.length) return u.r;
    const r = { d: u.r.d.concat(entram).sort((a, b) => String(a[campoData]).localeCompare(String(b[campoData]))), falta: false };
    CARGA.ult[nome] = { ...u, em: Date.now(), r };
    return r;
  }, () => u.r);
}
/** Ao abrir outra ferramenta: se as tabelas dela estão no cache há mais de 1 minuto, relê em segundo plano. */
function cargaAoTrocarFerramenta() {
  const f = cargaFerrAtual(); if (f === CARGA.ferr) return; CARGA.ferr = f;
  if (!estado.dados || estado.carregando) return;
  const velha = Object.keys(CARGA_FERR).some(n => CARGA_FERR[n].includes(f) && CARGA.ult[n] && Date.now() - CARGA.ult[n].em > 60000);
  if (velha) setTimeout(() => { if (!estado.carregando && !estado.prog?.sujo) carregar(true); }, 0);
}
/** Links assinados das páginas pintadas valem 1 h: guardados por 50 min (antes eram pedidos de novo a cada minuto). */
const URLS_ASSINADAS = new Map();
async function urlsAssinadas(caminhos) {
  const agora = Date.now(), urls = {}, falta = [];
  caminhos.forEach(c => { const u = URLS_ASSINADAS.get(c); if (u && agora - u.em < 50 * 60 * 1000) urls[c] = u.url; else falta.push(c); });
  for (let i = 0; i < falta.length; i += 100) {
    const { data } = await sb.storage.from("paginas").createSignedUrls(falta.slice(i, i + 100), 3600);
    (data || []).forEach(d => { if (d.signedUrl) { urls[d.path] = d.signedUrl; URLS_ASSINADAS.set(d.path, { url: d.signedUrl, em: agora }); } });
  }
  return urls;
}
async function tudo(consulta) {
  // Busca paginada (o servidor devolve no máximo 1000 linhas por vez).
  const linhas = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await consulta().range(de, de + 999);
    if (error) throw error;
    linhas.push(...data);
    if (data.length < 1000) return linhas;
  }
}

async function carregar(silencioso = false) {
  estado.carregando = true; if (!silencioso) desenhar();
  try {
    const f = estado.filtros;
    const adm = ehAdmin();
    // Conta que não vê tudo (técnico, apropriador...): o servidor já manda só as linhas dela (antes baixava as de todas as
    // contas e jogava fora aqui; o espelho dos tablets de todo mundo pesava a cada minuto — pedido do MARLON, 14/12/2026).
    const eu = meuId(), soMinhas = q => adm || !eu ? q : q.eq("usuario_id", eu);
    const t0 = performance.now();
    if (CARGA.dono !== semDono()) { CARGA.ult = {}; CARGA.dono = semDono(); }
    // Cada tabela passa pelo cache por ferramenta (cargaTab): na atualização de cada minuto só relê o núcleo e a ferramenta aberta.
    const op = (nome, c) => cargaTab(nome, silencioso, c);
    // Ferramenta sem acesso para a conta (ex.: técnico sem Mapa de Efetivo, Suprimentos e Pull Planning): não baixa a tabela.
    const vazia = { d: [], falta: false }, comAcesso = (k, nome, c) => nivelFerr(k) >= 1 ? op(nome, c) : vazia;
    // Caderno de Projeto e Notas fora da conta técnico (pedido do MARLON, 14/12/2026): não baixa as notas dos documentos
    // nem a lista de cabos. Projetos e páginas continuam (o link da coluna DESENHO da Programação abre o desenho).
    const semTec = (nome, c) => ehTecnico() ? vazia : op(nome, c);
    const [rPerfis, rAtiv, rProdu, rPag] = await Promise.all([
      cargaTab("perfis", silencioso, () => sb.from("perfis").select("*").order("nome"), false),
      adm ? cargaTab("atividades_campo", silencioso, () => sb.from("atividades_campo").select("*").order("codigo"), false) : vazia,
      adm ? cargaTab("producao", silencioso, () => sb.from("producao").select("*").order("data", { ascending: false }), false) : vazia,
      op("paginas_pintadas", () => soMinhas(sb.from("paginas_pintadas").select("*")).order("atualizado_em", { ascending: false }))
    ]);
    // Cópias: o código abaixo filtra perfis/páginas no lugar (splice) e não pode mexer na lista guardada no cache.
    const perfis = rPerfis.d.slice(), atividades = rAtiv.d, producao = rProdu.d, paginas = rPag.d.slice();
    const urls = await urlsAssinadas(paginas.map(p => p.imagem).filter(Boolean));
    // Todas as tabelas de uma vez, em paralelo (antes era uma depois da outra: a atualização de cada minuto
    // demorava a soma de todas e a tela travava esperando). Tabela que não existe no banco = lista vazia + aviso.
    const [rProg, rEsp, rCom, rJus, rEdi, rPdf, rCad, rCron, rInf, rMar, rWla, rEf, rSup, rMed, rSg, rCp, rCfg, rMat, rMo, rCb, rPp, rFx, rProd, , rFotos, rAlert] = await Promise.all([
      // Programação: só o cabeçalho de cada semana + as linhas das semanas que a tela precisa (semanas-sob-demanda.js).
      carregarSemanasProg().then(d => { if (typeof medirTempo === "function") medirTempo("consulta", "programacoes_campo (trisemanal)", performance.now() - t0, d.filter(p => !p._parcial).length); return { d, falta: false }; }, e => { console.warn(e); return { d: [], falta: true }; }),
      op("espelho", () => soMinhas(sb.from("espelho").select("*"))),
      op("comentarios", () => sb.from("comentarios").select("*").order("criado_em")),
      op("justificativas", () => sb.from("justificativas").select("*")),
      cargaIncremental("edicoes_atividade", silencioso, "editado_em", () => sb.from("edicoes_atividade").select("*").order("editado_em")),
      op("projetos_web", () => soMinhas(sb.from("projetos_web").select("*")).order("criado_em", { ascending: false })),
      op("cadastros_web", () => sb.from("cadastros_web").select("*").order("editado_em")),
      op("cronogramas", () => sb.from("cronogramas").select("*")),
      op("informacoes_obra", () => sb.from("informacoes_obra").select("*")),
      op("marcos_entregas", () => sb.from("marcos_entregas").select("*")),
      op("wla_itens", () => sb.from("wla_itens").select("*")),
      comAcesso("mapaefetivo", "ef_itens", () => sb.from("ef_itens").select("*")),
      comAcesso("suprimentos", "sup_itens", () => sb.from("sup_itens").select("*")),
      op("med_itens", () => sb.from("med_itens").select("*")),
      op("sala_guerra", () => sb.from("sala_guerra").select("*")),
      op("compromissos", () => sb.from("compromissos").select("*")),
      op("config_obra", () => sb.from("config_obra").select("*")),
      op("mat_prog", () => sb.from("mat_prog").select("*")),
      op("memoria_itens", () => sb.from("memoria_itens").select("*")),
      semTec("cabos_itens", () => sb.from("cabos_itens").select("*")),
      comAcesso("pull", "pull_itens", () => sb.from("pull_itens").select("*")),
      op("fluxo_vinculos", () => sb.from("fluxo_vinculos").select("*")),
      op("prod_itens", () => sb.from("prod_itens").select("*")),
      carregarPermissoes(),
      op("perfis_fotos", () => sb.from("perfis_fotos").select("*")),
      adm ? op("alertas_exclusao", () => sb.from("alertas_exclusao").select("*").order("criado_em", { ascending: false })) : { d: [], falta: false }
    ]);
    const t1 = performance.now();
    if (typeof medirTempo === "function") medirTempo("consulta", "todas as tabelas (em paralelo)", t1 - t0);
    // Programação semanal: tolerante a banco antigo (tabela criada na versão nova do schema.sql).
    const programacoes = rProg.d.map(prepararSemana);
    const avisoProg = rProg.falta ? "A tabela da programação ainda não existe no servidor: rode de novo o arquivo schema.sql no SQL Editor do Supabase." : "";
    // Espelho do tablet (projetos, efetivo, índices, notas, relatórios...): tolerante a banco sem a tabela nova.
    const espelho = {}, avisoEsp = rEsp.falta ? "A tabela \"espelho\" ainda não existe no servidor: rode de novo o arquivo schema.sql no SQL Editor do Supabase." : "";
    rEsp.d.forEach(r => {
      const e = espelho[r.usuario_id] = espelho[r.usuario_id] || {};
      e[r.tabela] = Array.isArray(r.dados) ? r.dados : [];
      (e._rec = e._rec || {})[r.tabela] = r.recebido_em;
      if (!e._em || r.recebido_em > e._em) e._em = r.recebido_em;
    });
    const comentarios = rCom.d, justificativas = rJus.d, edicoes = rEdi.d;
    let pdfsWeb = rPdf.d;
    const cadastrosWeb = rCad.d, faltaCad = rCad.falta;
    const cronogramas = rCron.d, faltaCron = rCron.falta, infos = rInf.d, faltaInfos = rInf.falta, marcos = rMar.d, faltaMarcos = rMar.falta;
    const wla = rWla.d, faltaWla = rWla.falta, ef = rEf.d, faltaEf = rEf.falta, sup = rSup.d, faltaSup = rSup.falta, med = rMed.d, faltaMed = rMed.falta;
    const sg = rSg.d, faltaSg = rSg.falta, cp = rCp.d, faltaCp = rCp.falta, cfgObra = rCfg.d, faltaCfgObra = rCfg.falta, matProg = rMat.d, faltaMat = rMat.falta;
    const mo = rMo.d, faltaMo = rMo.falta, cb = rCb.d, faltaCb = rCb.falta, pp = rPp.d, faltaPp = rPp.falta, fx = rFx.d, faltaFx = rFx.falta, prod = rProd.d, faltaProd = rProd.falta;
    // Fotos de perfil (todas as contas) e alertas de exclusão (só o administrador lê). Banco sem as tabelas: listas vazias.
    // Permissões (Configurações › Permissões) são relidas a cada atualização, junto com as tabelas acima.
    const fotos = rFotos.d, faltaFotos = rFotos.falta, alertasExc = rAlert.d;
    // Conta que não é administrador: um sistema só dela (sem tablets, PDFs, páginas nem contas de outras).
    // Ids das contas administradoras (só os ids): a linha que o administrador montou continua aparecendo pela disciplina.
    estado.idsAdmin = new Set(perfis.filter(x => x.papel === "admin" || x.papel === "gerente").map(x => x.id));
    estado.idsTecnico = new Set(perfis.filter(x => x.papel === "tecnico").map(x => x.id));
    if (!ehAdmin()) {
      const so = l => l.filter(x => x.usuario_id === eu);
      Object.keys(espelho).forEach(u => { if (u !== eu) delete espelho[u]; });
      paginas.splice(0, paginas.length, ...so(paginas)); pdfsWeb = so(pdfsWeb);
      // A supervisão de suprimentos precisa da lista dos compradores para destinar as SCs (fluxo-compras.js).
      perfis.splice(0, perfis.length, ...perfis.filter(x => x.id === eu || (ehSupEquipe() && ["sup_supervisor", "sup_comprador"].includes(x.papel))));
    }
    estado.dados = { perfis, atividades, producao, paginas, urls, programacoes, avisoProg, espelho, avisoEsp, comentarios, justificativas, edicoes, pdfsWeb, cadastrosWeb, faltaCad, em: new Date() };
    Object.assign(estado.dados, { cronogramas: ehAdmin() || ehProducao() || (nivelFerr("cronograma") >= 1 && nivelFerr("cronograma") < 4) ? cronogramas : cronogramas.filter(c => c.id === meuId()), faltaCron, infos, faltaInfos, marcos, faltaMarcos, wla, faltaWla, ef, faltaEf, sup, faltaSup, sg, faltaSg, cp, faltaCp, mo, faltaMo, cfgObra, faltaCfgObra, matProg, faltaMat, cb, faltaCb, med, faltaMed, pp, faltaPp, fx, faltaFx, prod, faltaProd, fotos, faltaFotos, alertasExc });
    estado.erro = null;
    sincronizarTrabalho();
    // Atualização automática sem nada novo no servidor: não redesenha a tela (redesenhar tudo a cada minuto travava a página).
    // Programação entra pela assinatura de cada semana (revisão + datas), sem passar o texto de todas as linhas pelo hash.
    const assin = [rPerfis.d, atividades, producao, rPag.d, rProg.d.map(p => p.id + "|" + semAssin(p) + (p._parcial ? "|p" : "")), rEsp.d, rCom.d, rJus.d, rEdi.d, rPdf.d, rCad.d, rCron.d, rInf.d, rMar.d, rWla.d, rEf.d, rSup.d, rMed.d, rSg.d, rCp.d, rCfg.d, rMat.d, rMo.d, rCb.d, rPp.d, rFx.d, rProd.d, rFotos.d, rAlert.d, estado.permissoes || []]
      .map(assinarListaMemo).join("#");
    const igual = silencioso && assin === estado._assinDados;
    estado._assinDados = assin;
    if (typeof medirTempo === "function") { medirTempo("processar", "montar os dados", performance.now() - t1); medirTempo("carga", silencioso ? "atualização automática" : "entrada", performance.now() - t0); }
    if (igual) { estado.carregando = false; return; }
  } catch (e) {
    estado.erro = traduzir(e.message || String(e));
  }
  estado.carregando = false;
  desenhar();
}
/** Semana da programação pronta para a tela: sem o rascunho de outro técnico e com a lista do que aguarda o administrador. */
function prepararSemana(p) {
  return p.dados?.linhas ? { ...p, _aguardando: aguardandoAdmin(p.dados.linhas), dados: { ...p.dados, linhas: semRascunhoAlheio(p.dados.linhas) } } : p;
}
/** Assinatura de uma lista do banco: tamanho + hash (FNV-1a) do conteúdo inteiro; guarda só um número, não o texto. */
function assinarLista(l) {
  const t = JSON.stringify(l || []); let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return t.length + ":" + (h >>> 0).toString(36);
}
/** Assinatura guardada por lista: tabela que veio do cache (mesmo objeto) não é serializada de novo a cada minuto. */
const ASSIN_MEMO = new WeakMap();
function assinarListaMemo(l) {
  if (!l || typeof l !== "object") return assinarLista(l);
  let a = ASSIN_MEMO.get(l); if (a === undefined) { a = assinarLista(l); ASSIN_MEMO.set(l, a); }
  return a;
}
/** Hora do último toque/tecla do usuário: a atualização automática espera a pessoa parar de mexer (não trava o que está digitando). */
let ultimaAcaoUsuario = 0;
["keydown", "pointerdown", "input", "wheel"].forEach(ev => document.addEventListener(ev, () => { ultimaAcaoUsuario = Date.now(); }, { capture: true, passive: true }));
const usuarioMexendo = () => Date.now() - ultimaAcaoUsuario < 20000;

const nomeDe = id => { const p = estado.dados?.perfis.find(x => x.id === id); return p ? (p.nome || p.email) : "—"; };

function filtrar() {
  const d = estado.dados, f = estado.filtros, b = f.busca.trim().toLowerCase();
  const casa = (...campos) => !b || campos.some(c => String(c || "").toLowerCase().includes(b));
  const doUsuario = r => !f.usuario || r.usuario_id === f.usuario;
  const noPeriodo = iso => (!f.de || iso >= f.de) && (!f.ate || iso <= f.ate);
  const producao = d.producao.filter(r => doUsuario(r) && noPeriodo(r.data || "") && casa(r.atividade_codigo, r.atividade_descricao, r.projeto_codigo, r.observacao));
  const paginas = d.paginas.filter(p => doUsuario(p) && noPeriodo((p.atualizado_em || "").slice(0, 10)) && casa(p.projeto_codigo, p.projeto_titulo, p.documento));
  const totalPorAtiv = {};
  d.producao.forEach(r => { totalPorAtiv[r.atividade_id] = (totalPorAtiv[r.atividade_id] || 0) + (Number(r.quantidade) || 0); });
  const periodoPorAtiv = {}, ultimoPorAtiv = {};
  producao.forEach(r => {
    periodoPorAtiv[r.atividade_id] = (periodoPorAtiv[r.atividade_id] || 0) + (Number(r.quantidade) || 0);
    if (!ultimoPorAtiv[r.atividade_id] || r.data > ultimoPorAtiv[r.atividade_id]) ultimoPorAtiv[r.atividade_id] = r.data;
  });
  const atividades = d.atividades.filter(a => doUsuario(a) && casa(a.codigo, a.descricao, a.projeto_codigo, a.area, a.cwp))
    .map(a => ({ ...a, executado: totalPorAtiv[a.id] || 0, noPeriodo: periodoPorAtiv[a.id] || 0, ultimo: ultimoPorAtiv[a.id] || "" }));
  return { producao, paginas, atividades };
}
