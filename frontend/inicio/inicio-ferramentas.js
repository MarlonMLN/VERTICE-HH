// ------------------------------------------------------------------ Início e ferramentas do VÉRTICE (pedido do MARLON, 18/11/2026)
/**
 * O sistema passa a abrir no Início: faixa da obra, indicadores e um cartão por ferramenta. Cada ferramenta abre só as
 * telas dela no menu lateral (com o botão Início no topo). As contas ficam só no Início (engrenagem); as configurações
 * da programação ficam na Programação. O balão de Importantes aparece só no Início.
 * - Programação: tudo o que existia, menos Cronograma e Marcos.
 * - Cronograma: a tela do cronograma (Gantt, tabela, críticas).
 * - Milestones: o quadro de Marcos.
 * - 6WLA, Pull Planning, Restrições, Mapa de Efetivo e Quantidades aparecem como "Em breve".
 * O acesso segue a hierarquia das contas (FERR_PAPEIS); o banco continua com as mesmas regras de cada tabela.
 */
const VERSAO_VERTICE = "2.5.0";
const ICONES_FERR = {
  programacao: ICONES.programacao,
  wla: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/><path d="M12 12l6-6M15 6h3v3"/></svg>`,
  cronograma: `<svg viewBox="0 0 24 24"><path d="M4 4v16h16"/><path d="M8 8h6M10 12h7M8 16h5"/></svg>`,
  milestones: ICONES.marcos,
  pull: `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8v6M12 8v4M16 8v8"/></svg>`,
  suprimentos: `<svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/><path d="M7.5 5l9 4"/></svg>`,
  mapaefetivo: ICONES.efetivo,
  medicao: `<svg viewBox="0 0 24 24"><path d="M4 4h12l4 4v12H4z"/><path d="M7 16l3-3 2 2 4-4"/><path d="M7 19h10M7 19v-1.5M17 19v-1.5"/></svg>`,
  quantidades: `<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M8 10h1M11 10h5M8 14h1M11 14h5M8 18h1M11 18h3"/></svg>`,
  inicio: `<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>`,
  busca: `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>`,
  alvo: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>`,
  sobe: `<svg viewBox="0 0 24 24"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>`,
  alerta: `<svg viewBox="0 0 24 24"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/></svg>`,
  rede: `<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/></svg>`,
  seta: `<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`
};
/** Ferramentas, na ordem do Início. telas = itens do menu lateral que a ferramenta abre. */
const FERRAMENTAS = [
  { k: "programacao", nome: "Programação", desc: "Programação semanal com programado × realizado.", cor: "#1762FD", fundo: "#E8F0FF", base: true,
    telas: ["programacao", "materiais", "projetos", "caderno", "efetivo", "config"] }, // Notas retirada (pedido do MARLON, 17/12/2026)
  { k: "wla", nome: "6WLA", desc: "Lookahead de 6 semanas com análise e remoção de restrições.", cor: "#00A86B", fundo: "#E3F7EE", telas: ["wla", "wlaacoes", "wlapainel", "wlacartilha", "cronograma", "wlainterf", "cronacoes", "cronpainel", "wlaconfig"] },
  // O Cronograma é postado só dentro do 6WLA (pedido do MARLON, 01/12/2026): as telas dele ficam no menu do 6WLA. A entrada
  // continua aqui (oculta) só para o nível de acesso em Configurações › Permissões, que decide quem vê essas telas.
  { k: "cronograma", nome: "Cronograma (no 6WLA)", desc: "Gantt estilo P6, EAP, plano de ação das atrasadas e curva S, dentro do 6WLA.", cor: "#EF8F00", fundo: "#FFF1DE", telas: [], oculta: true },
  // Os Milestones também passaram para dentro do 6WLA, igual ao Cronograma (pedido do MARLON, 01/12/2026).
  { k: "milestones", nome: "Milestones (no 6WLA)", desc: "Marcos contratuais, planos de ação e status de entrega, dentro do 6WLA.", cor: "#8E44AD", fundo: "#F3E8FA", telas: [], oculta: true },
  { k: "pull", nome: "Pull Planning", desc: "Quadro colaborativo Lean com compromissos das equipes.", cor: "#0097A7", fundo: "#E0F5F7", breve: true },
  // Suprimentos (pedido do MARLON, 02/12/2026): a ferramenta virou "Suprimentos", com o Mapa de Suprimentos dentro (abas Mapa,
  // Compras, Recebimentos, Notas fiscais e PQ) e o fluxo de compra das SCs (técnico → supervisão → comprador → Fluig → entregue).
  { k: "suprimentos", nome: "Suprimentos", desc: "Mapa de Suprimentos, fluxo de compra das SCs e compras OIN (fora da PQ): do técnico ao comprador, Fluig e entrega na obra.", cor: "#E53935", fundo: "#FDE8E8", telas: ["supmapa", "supsol", "supcompras", "supoin", "suprec", "supnf", "suppq"] },
  { k: "mapaefetivo", nome: "Mapa de Efetivo", desc: "Distribuição das equipes e encarregados por área.", cor: "#D81B60", fundo: "#FCE4EE", telas: ["efmob", "efmapa", "efhist", "efequipes", "eforg", "efcad"] },
  { k: "medicao", nome: "Medição", desc: "Desenhos em PDF por pasta para pintar, marcar, comentar com balões e cotar.", cor: "#6D4C41", fundo: "#EFEBE9", telas: ["meddes", "medlista"] },
  { k: "quantidades", nome: "Quantidades", desc: "Take-off, medição e controle de materiais por disciplina.", cor: "#3949AB", fundo: "#E8EAF6", breve: true }
];
/**
 * Ferramentas que vivem DENTRO da Programação (pedido do MARLON, 08/12/2026): Índices de Produtividade, Memória da Obra e
 * Relatórios saem da barra lateral e as telas delas entram no menu da Programação, antes de Configurações, com uma linha separando.
 * A entrada da ferramenta continua (oculta) só para o nível de acesso em Configurações › Permissões, que decide quem vê
 * cada tela (igual ao Cronograma e aos Milestones dentro do 6WLA).
 */
const TELA_DONA = {}, ORDEM_DENTRO_PROG = ["indices", "memoria", "relatorios"];
const TELAS_SEPARADAS = new Set();
function integrarNaProgramacao(f) {
  const prog = FERRAMENTAS.find(x => x.k === "programacao");
  (f.telas || []).forEach((t, i) => { TELA_DONA[t] = f.k; if (!i) TELAS_SEPARADAS.add(t); if (!prog.telas.includes(t)) prog.telas.push(t); });
  // Ordem no menu da Programação igual à que estava na barra: Índices, Memória da Obra, Relatórios.
  const ord = t => t === "config" ? 99 : TELA_DONA[t] ? ORDEM_DENTRO_PROG.indexOf(TELA_DONA[t]) : -1; // Configurações fica por último
  prog.telas = prog.telas.map((t, i) => [t, i]).sort((x, y) => ord(x[0]) - ord(y[0]) || x[1] - y[1]).map(x => x[0]);
  f.telas = []; f.oculta = true; f.dentro = "programacao";
  return f;
}
/** Engrenagem do Início (pedido do MARLON, 18/11/2026): só o criador de contas. As configurações da programação
 * (cadastros, parâmetros, cabeçalho de cada disciplina) ficam dentro da ferramenta Programação. */
const FERR_CONFIG = { k: "config", nome: "Contas e acessos", telas: ["equipe"] };
/** Hierarquia: quem abre cada ferramenta. O administrador abre todas; o cliente só olha. */
const FERR_PAPEIS = { programacao: ["admin", "gerente", "tecnico", "apropriador", "cliente", "medicao", "producao", "qualidade"], wla: ["admin", "gerente", "tecnico", "cliente", "medicao", "producao", "qualidade"], suprimentos: ["admin", "gerente", "tecnico", "apropriador", "sup_supervisor", "sup_comprador"], mapaefetivo: ["admin", "gerente", "tecnico", "producao", "qualidade"], medicao: ["admin", "gerente", "tecnico", "medicao"], cronograma: ["admin", "gerente", "tecnico", "producao", "qualidade"], milestones: ["admin", "gerente", "tecnico", "cliente", "medicao", "producao", "qualidade"], config: ["admin", "gerente"] };
/** Ferramenta "Em breve" para esta conta. O Cronograma ainda recebe melhorias, então só o administrador abre; para as
 * outras contas ele aparece como "Em breve" (pedido do MARLON, 19/11/2026). A Produção também abre (23/11/2026). */
const FERR_SO_ADMIN = new Set(["cronograma"]);
// Desde 27/11/2026 quem decide é o nível da conta (Configurações › Permissões): com "Sem acesso" o Cronograma aparece "Em breve".
const ehBreve = f => !!f && (f.breve || (FERR_SO_ADMIN.has(f.k) && nivelFerr(f.k) < 1));
/** O cliente só vê estas ferramentas no Início (pedido do MARLON, 19/11/2026); as outras nem aparecem para ele. */
const FERR_CLIENTE = new Set(["programacao", "wla", "pull", "milestones", "salaguerra"]);
/** A conta de Produção (pedido do MARLON, 23/11/2026): Programação (só lança avanço), 6WLA, Pull Planning, Milestones,
 * Cronograma (só olha), Ações Sala de Guerra e Mapa de Efetivo (monta e altera o efetivo). */
const FERR_PRODUCAO = new Set(["programacao", "wla", "pull", "milestones", "cronograma", "salaguerra", "mapaefetivo"]);
/** Ferramentas retiradas do VÉRTICE (pedido do MARLON, 26/11/2026): Qualidade e SESMT não aparecem nem abrem para
 * ninguém. O código continua carregado só porque a Central de Relatórios usa funções dele; os dados no banco ficam. */
// O Fluxograma da Programação também foi retirado (pedido do MARLON, 01/12/2026).
// Pull Planning e Milestones também foram retirados (pedido do MARLON, 16/12/2026); os dados no banco ficam.
const FERR_RETIRADAS = new Set(["qualidade", "sesmt", "fluxo", "pull", "pullinstr", "milestones"]);
/** Técnico de medição (pedido do MARLON, 26/11/2026): as ferramentas do cliente (só olha e baixa) e a Medição (completa). */
const FERR_TEC_MEDICAO = new Set([...FERR_CLIENTE, "medicao"]);
/**
 * Permissões por ferramenta (pedido do MARLON, 27/11/2026): o Início mostra as ferramentas em que a conta tem algum nível
 * (Configurações › Permissões). FERR_PAPEIS, FERR_CLIENTE, FERR_PRODUCAO e FERR_TEC_MEDICAO viraram só o histórico do
 * padrão (PERM_PADRAO em nucleo/permissoes.js). O técnico continua vendo o Cronograma como "Em breve".
 */
/** Ordem do menu (pedido do MARLON, 01/12/2026): Compromissos, Ações Sala de Guerra, Programação, 6WLA, Pull Planning; o resto depois. */
const ORDEM_FERR = ["compromissos", "salaguerra", "programacao", "wla"];
const ordemFerr = k => { const i = ORDEM_FERR.indexOf(k); return i < 0 ? ORDEM_FERR.length : i; };
const ferrVisiveis = () => FERRAMENTAS.map((f, i) => [f, i]).sort((a, b) => ordemFerr(a[0].k) - ordemFerr(b[0].k) || a[1] - b[1]).map(a => a[0]).filter(f => !FERR_RETIRADAS.has(f.k) && !f.oculta).filter(f => ehGerente() || nivelFerr(f.k) >= 1
  || (f.breve && !contaSoLeitura()) || (FERR_SO_ADMIN.has(f.k) && estado.perfil?.papel === "tecnico"));
const podeFerramenta = k => !FERR_RETIRADAS.has(k) && (k === "config" ? ehGerente() : nivelFerr(k) >= 1);
const ferramentaAtual = () => estado.ferramenta === "config" ? FERR_CONFIG : FERRAMENTAS.find(f => f.k === estado.ferramenta) || null;
/** Ferramenta dona de uma tela do menu (ex.: "marcos" → Milestones). */
function ferramentaDaTela(tela) {
  if (FERR_CONFIG.telas.includes(tela)) return "config";
  if (tela === "marcos") return "milestones"; // Milestones saiu do 6WLA (retirado em 16/12/2026)
  return (FERRAMENTAS.find(f => (f.telas || []).includes(tela)) || FERRAMENTAS[0]).k;
}
function abrirFerramenta(k) {
  const f = k === "config" ? FERR_CONFIG : FERRAMENTAS.find(x => x.k === k);
  if (!f || ehBreve(f)) return aviso(`${f?.nome || "Ferramenta"} chega em breve no VÉRTICE.`);
  if (!podeFerramenta(k)) return aviso(`Sua conta não tem acesso a ${f.nome}. Fale com o administrador.`);
  estado.ferramenta = k;
  if (!f.telas.includes(estado.aba)) estado.aba = f.telas[0];
  if (k === "suprimentos" && ehSupEquipe() && estado.aba === "supmapa") estado.aba = "supsol"; // a equipe de suprimentos abre nas SCs
  trocarAba(estado.aba);
}
async function irInicio() {
  fecharMenus(); if (estado.prog?.sujo) await gravarSemana();
  estado.ferramenta = "inicio"; estado.cfgInicio = null; window.scrollTo(0, 0); desenhar();
}

// ---- Indicadores do Início
/** Linha de situação de cada ferramenta no cartão do Início (só texto, com o número em destaque). */
function situacaoFerr(k) {
  const em = (n, t, resto = "") => `<em>${n} ${t}</em>${resto}`;
  try {
    if (k === "programacao") { const p = programacaoAtual(); if (!p) return ""; const n = filtrarLinhas(p).filter(l => l.t === "a").length; return `Semana ${Number(nomeSemana(p.inicio).replace(/\D/g, "")) || ""} · ${em(n, n === 1 ? "atividade" : "atividades")}`; }
    if (k === "wla") { const ab = wlaItens("acao").filter(acaoAberta), at = ab.filter(acaoAtrasada).length; return ab.length ? em(ab.length, ab.length === 1 ? "ação aberta" : "ações abertas", at ? ` · ${at} atrasada${at > 1 ? "s" : ""}` : "") : "Nenhuma ação aberta"; }
    if (k === "cronograma") { const at = cronogramasObra().flatMap(c => c.dados?.atividades || []).filter(a => !a.res && typeof a.pct === "number"); return at.length ? `Avanço físico ${em(pct(at.reduce((s, a) => s + a.pct, 0) / at.length / 100, 1), "")}` : ""; }
    if (k === "milestones") { const s = segundaDe(hoje()), n = marcosObra().filter(m => m.semana === s).length; return n ? `${em(n, n === 1 ? "entrega" : "entregas")} nesta semana` : "Nenhuma entrega nesta semana"; }
    if (k === "suprimentos" && ehSupEquipe()) return scSituacaoEquipe();
    if (k === "suprimentos") { const n = supTipo("sc").filter(x => !supScMorta(x) && !["ENTREGUE NA OBRA", "CONCLUÍDO"].includes(x.dados.status)).length; return n ? `${em(n, n === 1 ? "SC" : "SCs")} em andamento` : "Nenhuma SC em andamento"; }
    if (k === "medicao") { const d = medDesenhos(), n = d.reduce((s, r) => s + (r.dados.nMarcas || 0), 0); return d.length ? `${em(d.length, d.length === 1 ? "desenho" : "desenhos")} · ${n} marcações` : "Nenhum desenho ainda"; }
    if (k === "salaguerra") { const ab = sgAcoes().filter(sgAberta), at = ab.filter(sgAtrasada).length; return ab.length ? em(ab.length, ab.length === 1 ? "ação aberta" : "ações abertas", at ? ` · ${at} atrasada${at > 1 ? "s" : ""}` : "") : "Nenhuma ação aberta"; }
    if (k === "compromissos") return cpSituacao();
    if (k === "memoria") return moSituacao();
    if (k === "mapaefetivo") { const E = efListaEquipes(); return E.ativos.length ? `${em(E.ativos.length, "pessoas")} em ${E.eq.length} equipes` : ""; }
  } catch (e) {}
  return "";
}
// ---- "Continuar de onde parou": as últimas telas abertas ficam guardadas neste navegador.
const RECENTES_INI = "vertice_recentes";
function lembrarRecente(tela) {
  if (!tela || !MENU.some(m => m[0] === tela)) return;
  try { const l = JSON.parse(localStorage.getItem(RECENTES_INI) || "[]").filter(x => x.t !== tela); l.unshift({ t: tela, em: Date.now() }); localStorage.setItem(RECENTES_INI, JSON.stringify(l.slice(0, 6))); } catch (e) {}
}
function haQuanto(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return "agora"; if (m < 60) return `há ${m} min`; const h = Math.round(m / 60); if (h < 24) return `há ${h} h`; const d = Math.round(h / 24); return d === 1 ? "ontem" : `há ${d} dias`;
}
function recentesInicio() {
  let l = []; try { l = JSON.parse(localStorage.getItem(RECENTES_INI) || "[]"); } catch (e) {}
  l = l.map(x => ({ ...x, f: FERRAMENTAS.find(f => (f.telas || []).includes(x.t)) })).filter(x => x.f && !ehBreve(x.f) && podeFerramenta(x.f.k)).slice(0, 3);
  if (!l.length) return "";
  return `<div class="ini-rec"><h3>Continuar de onde parou</h3>${l.map(x => `<button class="ini-rec-it" style="--fc:${x.f.cor};--ff:${x.f.fundo}" onclick="estado.ferramenta='${x.f.k}';trocarAba('${x.t}')">
    <i>${ICONES_FERR[x.f.k]}</i><span><b>${esc((MENU.find(m => m[0] === x.t) || [, x.t])[1])}</b><small>${esc(x.f.nome)} · ${haQuanto(x.em)}</small></span></button>`).join("")}</div>`;
}
/**
 * Centro do Início (pedido do MARLON, 21/11/2026): as ferramentas foram para a barra lateral (nucleo/barra-lateral.js) e
 * o meio da tela apresenta o VÉRTICE em seções em zigue-zague: texto à esquerda e imagem à direita, depois o contrário,
 * e assim por diante. As imagens ficam em img/sobre-*.webp (telas do sistema). O botão de cada seção só aparece para
 * quem tem acesso àquela tela.
 */
const SOBRE_VERTICE = [
  { img: "img/sobre-programacao.webp", selo: "Programação semanal", tit: "A programação da obra num só lugar",
    txt: "Cada técnico monta e acompanha a semana da sua disciplina, o apropriador lança o realizado no campo e o administrador vê a obra inteira, no mesmo instante.",
    itens: ["Programação semanal por disciplina e nível", "Pendências por dia, com causa, responsável e status", "Excel, PDF e e-mail do avanço do dia prontos para a reunião"], f: "programacao", tela: "programacao", bt: "Abrir a Programação" },
  { img: "img/sobre-indicadores.webp", selo: "Indicadores", tit: "Quanto do programado foi cumprido?",
    txt: "PPC e IPC calculados sozinhos, dia a dia e por disciplina. HH, andaime e atividades extras ficam fora do PPC e entram só no IPC, para o indicador mostrar o compromisso real da equipe.",
    itens: ["Prog. x Real por disciplina e tipo de atividade", "Curvas S, histórico do PPC/IPC e Pareto das causas", "Produtividade: capacidade da equipe × o que foi programado"], f: "programacao", tela: "dashboard", bt: "Abrir os indicadores" },
  { img: "img/sobre-6wla.webp", selo: "6WLA e cronograma", tit: "Olhar 6 semanas à frente e não perder o prazo",
    txt: "O cronograma importado no Lookahead alimenta o 6WLA e o Gantt no estilo P6. As restrições viram ações com responsável e prazo, antes de a atividade chegar na semana.",
    itens: ["Lookahead com janela de blindagem e restrições", "Gantt, EAP, caminho crítico e curva S do cronograma", "Milestones e Pull Planning com as entregas ligadas"], f: "wla", tela: "wla", bt: "Abrir o 6WLA" },
  { img: "img/sobre-projetos.webp", selo: "Caderno de Projeto", tit: "O desenho certo, marcado e ligado à programação",
    txt: "Todos os projetos do sistema num caderno só: marque o desenho, ache os tags e marque o tipo de serviço. Menos retrabalho e mais segurança na execução.",
    itens: ["Marcar projeto, achar tag e tipo de serviço", "Lista de cabos e montagem da programação", "Os mesmos PDFs no tablet e no web, com Medição e Take Off"], f: "programacao", tela: "projetos", bt: "Abrir o Caderno" },
  { img: "img/sobre-campo.webp", selo: "Campo e escritório", tit: "O campo não para. A informação também não.",
    txt: "Tablet no campo e navegador no escritório, sincronizados em cerca de um minuto. Cada conta é independente e o administrador decide o que cada uma vê e faz em cada ferramenta.",
    itens: ["Uma conta por técnico, com base própria", "Permissões por ferramenta e por tipo de conta", "Funciona no computador, no celular e no tablet"], f: "programacao", tela: "dashboard", bt: "Abrir os indicadores" },
  { img: "img/sobre-rotina.webp", selo: "Rotina da obra", tit: "Reuniões e ações que não se perdem",
    txt: "Os compromissos da obra num calendário com o link do Teams a um clique e lembrete antes de começar. O que sai da reunião vira ação na Sala de Guerra, com dono, prazo e status.",
    itens: ["Calendário por mês, semana e lista, com repetição", "Ações em Kanban ou lista, com filtros e importação", "Produção, técnicos e cliente na mesma página"], f: "compromissos", tela: "cpcal", bt: "Abrir os Compromissos" },
  { img: "img/sobre-suprimentos.webp", selo: "Materiais e equipes", tit: "Onde está cada material e cada pessoa",
    txt: "O mapa de suprimentos cruza a PQ com o que foi solicitado, comprado e entregue, com notas fiscais e recebimentos. O mapa de efetivo mostra as equipes por área e monta o organograma sozinho.",
    itens: ["Solicitações de compra acompanhadas até a entrega", "Notas fiscais e recebimentos ligados ao mapa", "Histograma, equipes e organograma do efetivo"], f: "suprimentos", tela: "supmapa", bt: "Abrir Suprimentos" },
  { img: "img/sobre-memoria.webp", selo: "Memória da Obra", tit: "O que a equipe aprendeu fica guardado",
    txt: "Lições aprendidas, decisões técnicas, contatos e o diário da obra em notas ligadas entre si. Escreva [[nome de outra nota]] para ligar e veja no grafo como os assuntos se conectam.",
    itens: ["Notas com fotos, tarefas, pastas e #etiquetas", "Modelos prontos e a nota do dia (diário de obra)", "Versões anteriores e importação do Obsidian"], f: "programacao", tela: "monotas", bt: "Abrir a Memória da Obra" },
  { img: "img/sobre-ferramentas.webp", selo: "Plataforma integrada", tit: "Todas as frentes da obra em um só VÉRTICE",
    txt: "Programação, 6WLA, cronograma, suprimentos, efetivo, medição, relatórios e a memória da obra usam a mesma base de dados. Uma atividade atualizada reflete em todas as ferramentas.",
    ferramentas: true, f: "wla", tela: "wla", bt: "Abrir o 6WLA" }
];
const ICONE_OK_INI = `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
function secaoSobre(x, i) {
  const f = FERRAMENTAS.find(q => q.k === x.f);
  const pode = f && !ehBreve(f) && podeFerramenta(f.k) && ferrVisiveis().includes(f) && telasDaFerr(f).some(([k]) => k === x.tela);
  const st = pode && i === 0 ? situacaoFerr("programacao") : "";
  const lista = x.ferramentas
    ? `<div class="ini-zz-ferr">${ferrDaLateral().filter(q => !ehBreve(q) && q.k !== "programacao").map(q => `<button class="ini-zz-chip" onclick="abrirFerramenta('${q.k}')"><i>${ICONES_FERR[q.k] || ""}</i>${esc(q.nome)}</button>`).join("")}</div>`
    : `<ul class="ini-zz-lista">${x.itens.map(t => `<li><i>${ICONE_OK_INI}</i>${esc(t)}</li>`).join("")}</ul>`;
  return `<section class="ini-zz ${i % 2 ? "inv" : ""}">
    <div class="ini-zz-txt">
      <span class="ini-zz-selo"><b>${String(i + 1).padStart(2, "0")}</b>${esc(x.selo)}</span>
      <h2>${esc(x.tit)}</h2><p>${esc(x.txt)}</p>${lista}
      ${st ? `<div class="ini-zz-st">${st}</div>` : ""}
      ${pode ? `<button class="primario ini-zz-bt" onclick="abrirTelaLateral('${x.f}','${x.tela}')">${esc(x.bt)} ${ICONES_FERR.seta}</button>` : ""}
    </div>
    <figure class="ini-zz-img"><img src="${x.img}" alt="${esc(x.selo)}: tela do VÉRTICE" loading="lazy" draggable="false"></figure>
  </section>`;
}
function telaInicio() {
  const salvo = estado.prog?.sujo ? `<b class="laranja">Salvando…</b>` : `<b class="bom">Tudo salvo</b>`;
  return `<div class="ini">
    <section class="ini-capa"><img src="img/capa-inicio.webp" alt="" draggable="false">
      <div class="ini-capa-txt"><h1>Planejamento e acompanhamento da obra</h1>
        <p>Programe a semana, lance o realizado e acompanhe prazos, equipes e materiais em um só lugar.</p></div></section>
    ${estado.cfgInicio && todasCfg().some(o => o.k === estado.cfgInicio) ? areaConfigInicio() : `${recentesInicio()}
    ${typeof secaoFMDS === "function" ? secaoFMDS() : ""}
    ${secaoTreinamentos()}
    <div class="ini-zz-cab"><span class="ini-zz-sobre">Conheça o VÉRTICE</span><p>As ferramentas ficam no menu. Clique numa delas para ver as telas e as opções.</p></div>
    <div class="ini-zz-lista-sec">${SOBRE_VERTICE.map(secaoSobre).join("")}</div>`}
    <footer class="ini-rod"><b class="ini-marca">VÉRTICE${MARCA_SUFIXO}</b> v${VERSAO_VERTICE} · Gestão Integrada de Obras · ${salvo}</footer>
  </div>`;
}

// ---- Configurações do Início (engrenagem): abre as opções e cada opção abre a sua área abaixo da capa (pedido do MARLON, 18/11/2026)
// "Minha conta e senha" (pedido do MARLON, 22/11/2026): toda conta abre, para trocar a própria senha; as outras opções
// continuam só do administrador.
const OPCOES_CFG_INICIO = [
  { k: "contas", nome: "Contas e acessos", ic: "👤", desc: "Criar contas, papéis e disciplinas" },
  { k: "permissoes", nome: "Permissões", ic: "🛡️", desc: "O que cada tipo de conta pode fazer em cada ferramenta" },
  { k: "empresa", nome: "Minha empresa", ic: "🏢", desc: "Plano, limites e obras da empresa", empresa: true },
  // Nomes da reunião FMDS no cartão do Início e na apresentação (fmds.js, pedido do MARLON, 15/12/2026).
  { k: "apresentacao", nome: "Modo apresentação", ic: "🖥️", desc: "Nomes da reunião (FMDS) no cartão do Início e na apresentação da programação", gerente: true },
  // Largura da barra lateral e tamanho dos ícones, guardados neste aparelho (pedido do MARLON, 17/12/2026).
  { k: "lateral", nome: "Barra lateral", ic: "↔️", desc: "Largura da barra lateral e tamanho dos ícones", admin: true },
  { k: "senha", nome: "Minha conta e senha", ic: "🔑", desc: "Seus dados de acesso e troca da sua senha", todos: true },
  // Só o super administrador do VÉRTICE (tabela super_admins, backend/supabase/saas-gestao.sql).
  { k: "saas", nome: "Gestão SaaS", ic: "🌐", desc: "VÉRTICE | Gestão SaaS: empresas, licenças, módulos e auditoria", super: true }];
/** Opções de Configurações que esta conta abre. */
const opcoesCfg = () => OPCOES_CFG_INICIO.filter(o => o.super ? ehSuperAdmin() : o.admin ? ehAdmin() : o.gerente ? ehGerente() && typeof areaConfigApresentacao === "function" : o.empresa ? ehGerente() && !!(estado.obras || estado.licenca) : o.todos || podeFerramenta("config"));
/** Saindo da tela de Permissões com alterações não salvas: pergunta antes de perder. */
function permPodeSair() {
  if (!estado.permSujo) return true;
  if (!confirm("As alterações nas permissões não foram salvas. Sair mesmo assim?")) return false;
  estado.permRasc = null; estado.permSujo = false; return true;
}
function abrirConfigInicio(k) {
  fecharMenus();
  if (k !== estado.cfgInicio && !permPodeSair()) return;
  if (!todasCfg().some(o => o.k === k)) return aviso("Só o administrador abre esta configuração.");
  estado.cfgInicio = k; estado.ferramenta = "inicio"; window.scrollTo(0, 0); desenhar();
}
function fecharConfigInicio() { if (!permPodeSair()) return; estado.cfgInicio = null; desenhar(); }
/**
 * Configurações (engrenagem da barra lateral) responde por TODAS as configurações do VÉRTICE (pedido do MARLON, 20/12/2026):
 * à esquerda um menu como a barra lateral, com "Geral" (contas, permissões, conta e senha…) e um grupo para cada ferramenta,
 * na ordem da barra, com as configurações dela. As telas de configuração saíram do menu de cada ferramenta.
 */
function gruposCfgFerr() {
  const ord = ferrDaLateral().map(f => f.k), out = [];
  const tem = (fk, tela) => { const f = FERRAMENTAS.find(x => x.k === fk); return !!f && ord.includes(fk) && telasDaFerr(f).some(([k]) => k === tela); };
  if (tem("programacao", "config") && typeof cfgAbasProg === "function") out.push({ f: "programacao", itens: cfgAbasProg().filter(([k]) => k !== "conta").map(([k, t]) => ({ k: "prog:" + k, nome: t })) });
  if (tem("wla", "wlaconfig")) out.push({ f: "wla", itens: [{ k: "wla:cores", nome: "Cores dos níveis e severidade" }] });
  if (ord.includes("salaguerra") && ehGerente() && typeof dialogoSetoresSg === "function") out.push({ f: "salaguerra", itens: [{ k: "sg:setores", nome: "Setores" }] });
  return out.sort((a, b) => ord.indexOf(a.f) - ord.indexOf(b.f));
}
const todasCfg = () => opcoesCfg().concat(gruposCfgFerr().flatMap(g => g.itens));
/** Conteúdo de uma configuração de ferramenta: a mesma tela de antes, sem as abas (o menu da esquerda faz o papel delas). */
function corpoCfgFerr(k) {
  const [g, sub] = k.split(":"), semAbas = h => String(h || "").replace(/<nav class="abas-pagina"[\s\S]*?<\/nav>/, "");
  if (g === "prog") { estado.cfgAba = sub; const t = telaConfig(); return { nome: (CFG_ABAS.find(x => x[0] === sub) || [, sub])[1], desc: "Programação", html: semAbas(t.html) }; }
  if (g === "wla") return { nome: "Cores dos níveis e severidade", desc: "6WLA", html: telaWlaConfig().html };
  if (g === "sg") return { nome: "Setores", desc: "Ações Sala de Guerra", html: `<div class="cartao bloco"><p class="mudo" style="margin-top:0">Setores que aparecem nas ações da sala de guerra, cada um com a sua cor.</p>
    <div class="sg-setor-opcoes" style="margin-bottom:12px">${sgSetores().map(o => `<span class="sg-setor" style="background:${esc(o.cor)};color:${sgTextoCor(o.cor)}">${esc(o.nome)}</span>`).join("")}</div>
    <button class="primario" onclick="dialogoSetoresSg()">🎨 Editar setores…</button></div>` };
  return { nome: "", desc: "", html: "" };
}
function areaConfigInicio() {
  const ops = opcoesCfg(), grupos = gruposCfgFerr(), todas = todasCfg();
  let k = estado.cfgInicio; if (!todas.some(x => x.k === k)) k = estado.cfgInicio = ops[0].k;
  const o = ops.find(x => x.k === k);
  let corpo = "", acao = "", nome = o?.nome || "", desc = o?.desc || "", ic = o?.ic || "";
  if (!o) { const c = corpoCfgFerr(k); corpo = c.html; nome = c.nome; desc = c.desc; ic = ICONES_FERR[grupos.find(g => g.itens.some(x => x.k === k))?.f] || ICONES.config; }
  else if (o.k === "senha") {
    corpo = areaMinhaConta();
  } else if (o.k === "contas") {
    corpo = abaEquipe(estado.dados.perfis);
    acao = ehGerente() ? `<button class="primario" onclick="dialogoCriarConta()">＋ Criar conta</button>` : "";
  } else if (o.k === "permissoes") {
    corpo = areaPermissoes();
  } else if (o.k === "empresa") {
    corpo = areaMinhaEmpresa();
  } else if (o.k === "apresentacao") {
    corpo = areaConfigApresentacao();
  } else if (o.k === "lateral") {
    corpo = areaConfigLateral();
  } else if (o.k === "saas") {
    corpo = areaGestaoSaas();
  } else {
    corpo = cartaoInformacoes() || `<p class="mudo">Nenhuma informação cadastrada.</p>`;
  }
  // Menu da esquerda no mesmo jeito da barra lateral: Geral e depois cada ferramenta com as configurações dela.
  const it = x => `<button class="cfg-it ${x.k === k ? "sel" : ""}" onclick="abrirConfigInicio('${x.k}')">${esc(x.nome)}</button>`;
  const grupo = (icone, titulo, itens) => `<div class="cfg-grupo"><div class="cfg-gtit"><i>${icone}</i><span>${esc(titulo)}</span></div>${itens.map(it).join("")}</div>`;
  const menu = grupo(ICONES.config, "Geral", ops) + grupos.map(g => grupo(ICONES_FERR[g.f] || "", (FERRAMENTAS.find(f => f.k === g.f) || {}).nome || g.f, g.itens)).join("");
  return `<section class="ini-cfg com-menu">
    <nav class="cfg-menu" aria-label="Configurações">${menu}
      <div class="ini-cfg-extra"><button class="bt-sec" onclick="trocarTema()">${ICONE_TEMA} Tema claro / escuro</button>${ehAdmin() ? `<button class="bt-sec" onclick="abrirDesempenho()" title="Tempo de consulta ao banco, processamento e tela (Ctrl+Shift+D)">⏱ Desempenho</button>` : ""}<button class="bt-sec" onclick="sair()">${ICONES.sair} Sair</button></div></nav>
    <div class="ini-cfg-area"><div class="ini-cfg-cab"><div><h2>${/<svg/.test(ic) ? `<span class="cfg-cab-ic">${ic}</span>` : ic} ${esc(nome)}</h2><span class="mudo">${esc(desc)}</span></div><span class="espaco"></span>${acao}
      <button class="bt-ic" onclick="fecharConfigInicio()" title="Fechar" aria-label="Fechar">✕</button></div>
      <div class="ini-cfg-corpo tela-paleta">${corpo}</div></div>
  </section>`;
}

/** Minha conta e senha: nome, e-mail e papel da conta, e a troca da própria senha (confere a senha atual antes). */
function areaMinhaConta() {
  const p = estado.perfil || {};
  return `<div class="mc-conta">
    <dl class="mc-dados"><dt>Nome</dt><dd>${esc(p.nome || "—")}</dd><dt>E-mail</dt><dd>${esc(p.email || "—")}</dd>
      <dt>Papel</dt><dd>${esc(nomeTipoConta(p) || "—")}</dd>${p.disciplina ? `<dt>Disciplinas</dt><dd>${esc(p.disciplina)}</dd>` : ""}</dl>
    <div class="mc-foto">${avatarConta(p.id, p.nome || p.email, 72)}<div><h3>Foto de perfil</h3>
      <p class="mudo">Aparece ao lado do seu nome quando você edita uma atividade da programação.</p>
      <label class="bt-sec mc-foto-bt">${fotoDe(p.id) ? "Trocar a foto" : "Adicionar foto"}<input type="file" accept="image/*" hidden onchange="escolherMinhaFoto(this)"></label>
      ${fotoDe(p.id) ? `<button class="bt-txt" onclick="gravarMinhaFoto('')">Remover foto</button>` : ""}
      ${estado.dados?.faltaFotos ? `<p class="mudo">Para salvar a foto, o administrador precisa rodar o arquivo fotos-e-alertas.sql no Supabase.</p>` : ""}</div></div>
    <form class="mc-senha" autocomplete="off" onsubmit="event.preventDefault();trocarMinhaSenha(this)">
      <h3>Trocar a senha</h3>
      <input type="email" name="usuario" autocomplete="username" value="${esc(p.email || "")}" hidden>
      <label>Senha atual<input name="atual" type="password" required autocomplete="current-password"></label>
      <label>Senha nova (mínimo 6 caracteres)<input name="nova" type="password" required minlength="6" autocomplete="new-password"></label>
      <label>Repita a senha nova<input name="rep" type="password" required minlength="6" autocomplete="new-password"></label>
      <div class="mc-msg" role="status"></div>
      <button class="primario" type="submit">Salvar senha nova</button>
    </form></div>`;
}
async function trocarMinhaSenha(f) {
  const msg = (t, cls = "") => { const m = f.querySelector(".mc-msg"); m.className = "mc-msg " + cls; m.textContent = t; };
  const atual = f.atual.value, nova = f.nova.value, rep = f.rep.value;
  if (nova.length < 6) return msg("A senha nova precisa ter pelo menos 6 caracteres.", "erro");
  if (nova !== rep) return msg("As duas senhas novas não são iguais.", "erro");
  if (nova === atual) return msg("A senha nova é igual à atual.", "erro");
  if (typeof DEMO !== "undefined" && DEMO) return msg("No modo demonstração a senha não é trocada.", "erro");
  if (!sb?.auth?.updateUser) return msg("Sem conexão com o servidor. Confira a internet e tente de novo.", "erro");
  const bt = f.querySelector("button[type=submit]"); bt.disabled = true; msg("Aguarde…");
  try {
    const email = estado.perfil?.email || (await sb.auth.getUser()).data?.user?.email;
    if (!email) return msg("Não achei o e-mail desta conta. Saia e entre de novo.", "erro");
    // Confere a senha atual (entrar de novo com ela) antes de trocar.
    const { error: e1 } = await sb.auth.signInWithPassword({ email, password: atual });
    if (e1) return msg(/invalid login/i.test(e1.message) ? "A senha atual está errada." : traduzir(e1.message), "erro");
    const { error } = await sb.auth.updateUser({ password: nova });
    if (error) return msg(/different from the old/i.test(error.message) ? "A senha nova precisa ser diferente da atual." : traduzir(error.message), "erro");
    f.reset(); msg("Senha trocada. Use a senha nova no próximo login (web e tablet).", "ok"); aviso("Senha nova salva.");
  } finally { bt.disabled = false; }
}

// ---- Busca em todas as ferramentas (topo do Início, Ctrl K)
function resultadosBusca(q) {
  q = normItem(q); if (q.length < 2) return [];
  const out = [], tem = t => normItem(t).includes(q);
  ferrVisiveis().filter(f => tem(f.nome + " " + f.desc)).forEach(f => out.push({ tipo: "Ferramenta", t: f.nome, s: ehBreve(f) ? "Em breve" : f.desc, ir: `abrirFerramenta('${f.k}')` }));
  MENU.filter(([k, t]) => tem(t) && (FERR_CONFIG.telas.includes(k) ? podeFerramenta("config") : podeFerramenta(ferramentaDaTela(k)))).forEach(([k, t]) =>
    out.push({ tipo: "Tela", t, s: ferramentaDaTela(k) === "config" ? "Configurações" : (FERRAMENTAS.find(f => f.k === ferramentaDaTela(k)) || {}).nome, ir: `abrirTelaBusca('${k}')` }));
  if (podeFerramenta("milestones")) (estado.dados?.marcos || []).filter(m => tem([m.id_cron, m.descricao_cron, m.entrega].join(" "))).slice(0, 6).forEach(m =>
    out.push({ tipo: "Marco", t: `${m.id_cron} · ${m.entrega || m.descricao_cron || ""}`, s: "Milestones", ir: `abrirMarcoBusca(${JSON.stringify(String(m.id_cron || "")).replace(/"/g, "&quot;")})` }));
  if (podeFerramenta("cronograma")) { let n = 0; cronogramasObra().forEach(c => (c.dados?.atividades || []).forEach(a => {
    if (n < 6 && tem([a.id, a.nome].join(" "))) { n++; out.push({ tipo: "Cronograma", t: `${a.id || ""} · ${a.nome || ""}`, s: "Cronograma", ir: `abrirCronBusca(${JSON.stringify(String(a.id || a.nome || "")).replace(/"/g, "&quot;")})` }); } })); }
  if (podeFerramenta("programacao")) try { const p = programacaoAtual(); if (p) filtrarLinhas(p).filter(l => l.t === "a" && tem([l.wbs, l.edt, l.atividade, l.disciplina].join(" "))).slice(0, 6).forEach(l =>
    out.push({ tipo: "Atividade", t: `${l.wbs || l.edt || ""} ${l.atividade || ""}`.trim(), s: `Programação · ${rotuloSemana(p)}`, ir: `abrirTelaBusca('programacao')` })); } catch (e) {}
  return out.slice(0, 14);
}
function buscarTudo(v) {
  const box = document.getElementById("buscaRes"); if (!box) return;
  const r = resultadosBusca(v);
  box.hidden = !String(v || "").trim();
  box.innerHTML = r.length ? r.map(x => `<button class="busca-item" onmousedown="event.preventDefault()" onclick="document.getElementById('buscaRes').hidden=true;${x.ir}"><span class="busca-tipo">${x.tipo}</span><span class="busca-t"><b>${esc(x.t)}</b><small>${esc(x.s || "")}</small></span></button>`).join("")
    : `<div class="busca-vazio">Nada encontrado para "${esc(v)}".</div>`;
}
function abrirTelaBusca(k) { if (k === "equipe") return abrirConfigInicio("contas"); if (k === "config") return abrirConfigInicio("prog:" + (estado.cfgAba || "cadastros")); if (k === "wlaconfig") return abrirConfigInicio("wla:cores"); estado.ferramenta = ferramentaDaTela(k); trocarAba(k); }
function abrirMarcoBusca(id) {
  (estado.busca = estado.busca || {}).marco = id;
  const m = (estado.dados?.marcos || []).find(x => x.id_cron === id); if (m?.semana) estado.marcoMes = mesDe(m.semana);
  estado.ferramenta = "wla"; trocarAba("marcos");
}
function abrirCronBusca(id) { (estado.busca = estado.busca || {}).cron = id; estado.cronSo = "gantt"; estado.ferramenta = "wla"; trocarAba("cronograma"); }
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && estado.perfil) {
    e.preventDefault(); if (estado.ferramenta !== "inicio") irInicio().then(() => document.getElementById("buscaGeral")?.focus()); else document.getElementById("buscaGeral")?.focus();
  }
});

/** Topo do sistema: no Início mostra a busca e a engrenagem; dentro de uma ferramenta, o caminho "Início · Ferramenta". */
function desenharTopoInicio() {
  const no = estado.ferramenta === "inicio", f = ferramentaAtual();
  document.body.classList.toggle("em-inicio", no);
  const mg = document.getElementById("migalha"), bz = document.getElementById("buscaTopo"), cfg = document.getElementById("btConfig");
  const cf = (() => { try { return cfgTablet(); } catch (e) { return {}; } })(), obra = cf.obra || "";
  if (mg) mg.innerHTML = no ? `<b>Início</b>${obra ? ` · ${esc(obra)}` : ""}` : `<b>${esc(f?.nome || "")}</b>`;
  if (bz && no && !bz.firstChild) bz.innerHTML = `<label class="busca-geral">${ICONES_FERR.busca}<input id="buscaGeral" placeholder="Buscar em todas as ferramentas… (atividade, marco…)" autocomplete="off"
      oninput="buscarTudo(this.value)" onfocus="buscarTudo(this.value)" onblur="setTimeout(()=>{const b=document.getElementById('buscaRes');if(b)b.hidden=true},150)" onkeydown="if(event.key==='Escape'){this.value='';this.blur()}"><kbd>Ctrl K</kbd></label><div id="buscaRes" class="busca-res" hidden></div>`;
  if (bz && !no) bz.innerHTML = "";
  // Engrenagem do Início: configurações (só quem pode) e, no fim, Sair da conta (todos).
  if (cfg) { cfg.hidden = !no; const pode = podeFerramenta("config"); cfg.querySelectorAll("[data-cfg]").forEach(x => x.hidden = !pode); }
}
