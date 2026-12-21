// ------------------------------------------------------------------ Telas (mesmo menu e telas do app do tablet)
const ICONES = {
  supmapa: `<svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/></svg>`,
  supsol: `<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 15h7M9 19h4"/></svg>`,
  supcompras: `<svg viewBox="0 0 24 24"><path d="M3 4h2l2.5 11h11L21 7H6.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/></svg>`,
  suprec: `<svg viewBox="0 0 24 24"><path d="M2 6h11v10H2zM13 9h4l3 3v4h-7z"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/></svg>`,
  supnf: `<svg viewBox="0 0 24 24"><path d="M3 6h7l2 2h9v11H3z"/><path d="M8 13h8M8 16h5"/></svg>`,
  supoin: `<svg viewBox="0 0 24 24"><path d="M3 4h2l2.5 11h11L21 7H6.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/><path d="M12 8v4M10 10h4"/></svg>`,
  suppq: `<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>`,
  meddes: `<svg viewBox="0 0 24 24"><path d="M3 6h7l2 2h9v11H3z"/><path d="M9 16l2.5-2.5 1.5 1.5 3-3"/></svg>`,
  medlista: `<svg viewBox="0 0 24 24"><path d="M4 8v8M20 8v8M4 12h16"/><path d="M7 4h10M7 20h6"/></svg>`,
  efmob: `<svg viewBox="0 0 24 24"><circle cx="8" cy="7" r="3"/><path d="M2 20a6 6 0 0 1 12 0"/><path d="M15 12h6M18 9v6"/></svg>`,
  efmapa: `<svg viewBox="0 0 24 24"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>`,
  efhist: `<svg viewBox="0 0 24 24"><path d="M4 20V12M9 20V7M14 20v-9M19 20V5M2 20h20"/></svg>`,
  efcad: `<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/></svg>`,
  eforg: `<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="4" rx="1"/><rect x="3" y="16" width="6" height="4" rx="1"/><rect x="15" y="16" width="6" height="4" rx="1"/><path d="M12 7v4M6 16v-3h12v3"/></svg>`,
  efequipes: `<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20a6 6 0 0 1 12 0M14 20a4.5 4.5 0 0 1 8 0"/></svg>`,
  wla: `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 4v16M13 13h5M13 16h3"/></svg>`,
  wlaacoes: `<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>`,
  wlapainel: `<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`,
  wlacartilha: `<svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7M8 11h7"/></svg>`,
  dashboard: `<svg viewBox="0 0 24 24"><path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/></svg>`,
  materiais: `<svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/><path d="M16 4.8l-9 4"/></svg>`,
  programacao: `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`,
  projetos: `<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`,
  caderno: `<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>`,
  notas: `<svg viewBox="0 0 24 24"><path d="M4 6h12M4 10h12M4 14h7"/><path d="M14 20l1-3 5-5 2 2-5 5z"/></svg>`,
  relatorios: `<svg viewBox="0 0 24 24"><rect x="7" y="3" width="14" height="14" rx="2"/><path d="M3 7v12a2 2 0 0 0 2 2h12"/><path d="M7 14l4-4 3 3 2-2 5 5"/></svg>`,
  efetivo: `<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14a5 5 0 0 1 5 5"/></svg>`,
  indices: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 16v-4M12 16V8M16 16v-6"/></svg>`,
  progreal: `<svg viewBox="0 0 24 24"><path d="M3 21h18"/><rect x="4" y="11" width="3" height="10"/><rect x="8" y="7" width="3" height="14" fill="currentColor" fill-opacity=".35"/><rect x="13" y="13" width="3" height="8"/><rect x="17" y="9" width="3" height="12" fill="currentColor" fill-opacity=".35"/><path d="M4 5l5 2 5-3 6 2"/></svg>`,
  cronograma: `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18"/><path d="M6 12.5h6M9 16h7M13 19h4" stroke-width="2.4"/></svg>`,
  marcos: `<svg viewBox="0 0 24 24"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/><path d="M9 21h-6"/></svg>`,
  equipe: `<svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="3.5"/><path d="M3 20a7 7 0 0 1 14 0"/><path d="M19 8v6M16 11h6"/></svg>`,
  config: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  backup: `<svg viewBox="0 0 24 24"><path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8V3"/><rect x="7" y="13" width="10" height="8" rx="1"/></svg>`,
  atualizar: `<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/></svg>`,
  sair: `<svg viewBox="0 0 24 24"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/></svg>`
};
ICONES.wlaconfig = ICONES.config;
// Cronograma dentro do 6WLA (pedido do MARLON, 01/12/2026): plano de ação das atrasadas e painel com a curva S.
ICONES.cronacoes = `<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="5"/><path d="M8 5.5V8l1.6 1.2M15 7h6M15 12h6M4 17h17M4 21h12"/></svg>`;
// Reunião de interferências (só admin, pedido do MARLON, 09/12/2026): o que está liberado no 6WLA, com fila, eixo e equipamento.
ICONES.wlainterf = `<svg viewBox="0 0 24 24"><path d="M3 8h18M3 16h18M8 3v18M16 3v18"/><circle cx="16" cy="16" r="3" fill="currentColor" fill-opacity=".35"/></svg>`;
ICONES.cronpainel = `<svg viewBox="0 0 24 24"><path d="M3 21h18M3 21V3"/><path d="M5 18c4 0 6-1 8-5s4-7 8-8" /><path d="M14 15v3M17 12v6M11 16v2" stroke-dasharray="0"/></svg>`;
/** Iniciais da conta para o botão do topo (Marlon Marques Vieira → MM, as duas primeiras palavras). */
const iniciaisConta = t => { const p = String(t || "?").split("@")[0].trim().split(/[\s._-]+/).filter(Boolean); return esc(((p[0] || "?")[0] + (p.length > 1 ? p[1][0] : "")).toUpperCase()); };
// Mesma ordem e nomes do menu lateral do app (AppRaiz.kt).
const MENU = [["programacao", "Programação"], ["materiais", "Prog. de materiais"], ["dashboard", "Dashboard"], ["cronograma", "Cronograma"], ["marcos", "Milestones"], ["projetos", "Projetos"], ["caderno", "Caderno"], ["notas", "Notas"],
  ["relatorios", "Relatórios"], ["efetivo", "Efetivo"], ["config", "Configurações"], ["equipe", "Contas e acessos"],
  ["wla", "Lookahead"], ["wlaacoes", "Plano de ações 6WLA"], ["wlapainel", "Painel 6WLA"], ["wlacartilha", "Cartilha 6WLA"],
  ["wlainterf", "Reunião de interferências"], ["cronacoes", "Plano de ação Cron."], ["cronpainel", "Painel do Cronograma"], ["wlaconfig", "Configurações"],
  ["efmob", "Mobilização"], ["efmapa", "Mapa"], ["efhist", "Histograma"], ["efequipes", "Equipes"], ["eforg", "Organograma"], ["efcad", "Efetivo"],
  ["supmapa", "Mapa de Suprimentos"], ["supsol", "Solicitações de compra"], ["supcompras", "Compras"], ["supoin", "Compras OIN"], ["suprec", "Recebimentos"], ["supnf", "Notas fiscais"], ["suppq", "PQ"],
  ["meddes", "Desenhos"], ["medlista", "Cotas e comentários"]];
const ROTULO_CURTO = { "Prog. de materiais": "Materiais", "Notas fiscais": "NFs", "Solicitações de compra": "SCs", "Mapa de Suprimentos": "Mapa", "Recebimentos": "Receber", "Configurações": "Config.", "Contas e acessos": "Contas", "Plano de ação": "Ações", "Painel 6WLA": "Painel", "Cotas e comentários": "Cotas", "Reunião de interferências": "Interferências" };
/**
 * Telas que são abas de outra (não aparecem no menu lateral): Compras, Recebimentos, Notas fiscais e PQ ficam dentro do
 * Mapa de Suprimentos (pedido do MARLON, 02/12/2026). O menu marca a tela "mãe" enquanto uma das abas está aberta.
 */
const SUB_ABAS = { supcompras: "supmapa", supoin: "supmapa", suprec: "supmapa", supnf: "supmapa", suppq: "supmapa" };
const abaDoMenu = a => SUB_ABAS[a] || a;
/** Equipe e acessos só aparece para o administrador. */
/** O cliente não vê Equipe, Projetos, Caderno, Notas, Relatórios nem Índices. */
const SEM_CLIENTE = new Set(["equipe", "projetos", "caderno", "notas", "relatorios", "indices"]);
/** A conta técnico não vê o Caderno de Projeto (com as abas dele) nem as Notas (pedido do MARLON, 14/12/2026: a conta travava). */
const SEM_TECNICO = new Set(["projetos", "caderno", "cabos", "infra", "cdpmont", "notas"]);
const telaFechadaTec = k => ehTecnico() && SEM_TECNICO.has(k);
/** Só as telas da ferramenta aberta (ver inicio/inicio-ferramentas.js e nucleo/barra-lateral.js). */
const menuVisivel = () => telasDaFerr(ferramentaAtual() || FERRAMENTAS[0]);

function telaPrincipal() {
  const nome = esc(estado.perfil.nome || estado.perfil.email);
  app.innerHTML = `
    <div class="shell">
      <nav class="lateral" id="lateral" aria-label="Menu do VÉRTICE"></nav>
      <div class="lateral-veu" onclick="fecharLateralCel()"></div>
      <main class="conteudo-app">
        <div class="topo-fixo" id="topoFixo"><div class="topo-app">
          <button class="icone-redondo so-cel bt-menu-cel" onclick="abrirLateralCel()" title="Menu" aria-label="Abrir menu">☰</button>
          <button class="marca-cel" onclick="irInicio()" title="Início">${LOGO.replace(/id="lg"/, 'id="lg2"').replace("url(#lg)", "url(#lg2)")}<b>V<span>É</span>RTICE${MARCA_SUFIXO}</b></button>
          <span class="migalha" id="migalha"></span>
          <span class="abas-topo" id="abasTopo"></span>
          <span class="busca-topo" id="buscaTopo"></span>
          <span class="espaco"></span>
          ${DEMO ? `<span class="faixa-demo">Modo demonstração · dados de exemplo</span>` : ""}
          <span id="seletorObra"></span>
          <span id="seletorTablet"></span>
          <!-- Conta, tema, configurações, "Atualizado às", Atualizar e Sair ficam na barra lateral (no celular, no menu ☰): pedido do MARLON, 21/11/2026. -->
        </div>
        <div id="cab"></div></div>
        <div class="filtros cartao" id="filtrosGerais" style="display:none">
          <label>De<input type="date" id="fDe"></label>
          <label>Até<input type="date" id="fAte"></label>
          <label>Tablet (apropriador)<select id="fUsuario"></select></label>
          <label style="flex:1;min-width:200px">Buscar (atividade, projeto, área)<input id="fBusca" placeholder="Ex.: DE-3010, EQP2-007, tubulação"></label>
        </div>
        <div id="conteudo"></div>
      </main>
    </div>`;
  const f = estado.filtros;
  const ligar = (id, campo) => { const el = document.getElementById(id); el.value = f[campo]; el.oninput = () => { f[campo] = el.value; desenhar(); }; };
  ligar("fDe", "de"); ligar("fAte", "ate"); ligar("fBusca", "busca");
  aplicarTema(temaAtual());
  document.getElementById("fUsuario").onchange = e => { f.usuario = e.target.value; desenhar(); };
}

/** Cabeçalho das telas, como o Cabecalho(titulo, subtitulo, ações) do app. */
function cabecalho(titulo, sub, acoes = "") {
  if (!titulo && !sub && !acoes) return "";
  return `<div class="cab-app"><div class="cab-txt"><h2>${esc(titulo)}</h2>${sub ? `<div class="cab-sub" title="${esc(String(sub).replace(/<[^>]*>/g, ""))}">${sub}</div>` : ""}</div>${acoes ? `<div class="cab-acoes">${acoes}</div>` : ""}</div>`;
}
function segmentado(opcoes, atual, acao) {
  return `<div class="segmentado" role="tablist">${opcoes.map(([k, t]) => `<button role="tab" class="${k === atual ? "sel" : ""}" onclick="${acao}('${k}')">${t}</button>`).join("")}</div>`;
}
/**
 * Modelo padrão de página com abas (pedido do MARLON, 02/12/2026): nomes em linha, a aba atual sublinhada em azul,
 * linha fina embaixo de toda a faixa. No celular a faixa rola para o lado.
 */
function abasPagina(opcoes, atual, acao) {
  return `<nav class="abas-pagina" role="tablist">${opcoes.map(([k, t]) => `<button role="tab" aria-selected="${k === atual}" class="${k === atual ? "sel" : ""}" onclick="${acao}('${k}')">${esc(t)}</button>`).join("")}</nav>`;
}
function vazio(titulo, texto) { return `<div class="estado-vazio"><b>${esc(titulo)}</b><span>${texto}</span></div>`; }

/**
 * Grades com rolagem própria (Semanal, Tabela, Prog. x Real) cabem na janela: a barra de rolagem
 * horizontal fica sempre à vista, sem precisar rolar a página até o fim da grade.
 */
function ajustarGrades() {
  // Projetos: a lista de documentos e a de disciplinas rolam dentro delas, e o topo da página fica parado.
  // Toda grade larga (Gantt, EAP, quadros, tabelas) cabe na janela: a página não rola na vertical e a barra horizontal fica sempre à vista.
  const tabelas = document.querySelectorAll("#conteudo .tabela");
  const grades = [...document.querySelectorAll("#conteudo .grade-prog, #conteudo .tab-app, #conteudo .pr-rolagem:not(.pr-dash), #conteudo .wla-rolagem, #conteudo .g6, #conteudo .eap-rolagem, #conteudo .mc-quadro" + (window.innerWidth > 860 ? ", #conteudo .docs-linhas, #conteudo .docs-disc" : ""))];
  if (tabelas.length === 1) grades.push(tabelas[0]);
  // Semanal (pedido do MARLON, 06/12/2026): a grade termina com a mesma folga da borda direita da tela que tem da borda esquerda.
  document.querySelectorAll("#conteudo .tela-prog .grade-prog").forEach(el => {
    // Folga da esquerda = da barra lateral (ou da borda, no celular) até a grade; a da direita fica igual, até a borda da tela.
    el.style.width = ""; const r = el.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    const lat = document.getElementById("lateral"), ini = lat && lat.offsetParent ? Math.max(0, lat.getBoundingClientRect().right) : 0, folga = Math.max(0, r.left - ini);
    const w = Math.floor(vw - r.left - folga); if (w > 300) el.style.width = w + "px";
  });
  grades.forEach(el => {
    const prop = "maxHeight";
    const topo = el.getBoundingClientRect().top + window.scrollY;
    el.style[prop] = Math.max(240, Math.floor(window.innerHeight - topo - 12)) + "px";
    // O que vem embaixo (margens da página, notas) não pode empurrar a grade para fora da janela.
    const sobra = document.scrollingElement.scrollHeight - window.innerHeight;
    if (sobra > 0) el.style[prop] = Math.max(240, parseInt(el.style[prop], 10) - sobra) + "px";
  });
  // Prog. x Real: título, semana, KPIs e faixa dos dias ficam parados; só a lista das disciplinas rola (no celular, rola a página).
  document.querySelectorAll("#conteudo .prc-lista").forEach(el => {
    if (window.innerWidth <= 900) { el.style.maxHeight = ""; return; }
    const topo = el.getBoundingClientRect().top + window.scrollY;
    el.style.maxHeight = Math.max(240, Math.floor(window.innerHeight - topo - 12)) + "px";
    const sobra = document.scrollingElement.scrollHeight - window.innerHeight;
    if (sobra > 0) el.style.maxHeight = Math.max(240, parseInt(el.style.maxHeight, 10) - sobra) + "px";
    const fixo = el.parentElement.querySelector(".prc-fixo");
    if (fixo) fixo.style.marginRight = (el.offsetWidth - el.clientWidth) + "px"; // alinha os dias com as colunas (barra de rolagem)
  });
}
window.addEventListener("resize", () => { clearTimeout(ajustarGrades.t); ajustarGrades.t = setTimeout(ajustarGrades, 100); });

/** Telas de configuração: desenhadas no estilo "paleta" (grupos com moldura e título, como as janelas do Outlook). */
const TELAS_PALETA = new Set(["config", "equipe", "wlaconfig"]);
function desenhar() {
  // Modo apresentação FMDS aberto (fmds.js): a lâmina redesenha com os dados novos depois desta tela.
  if (estado.fmds && typeof fmdsAtualizar === "function") queueMicrotask(fmdsAtualizar);
  // Balão de Importantes retirado (pedido do MARLON, 02/12/2026).
  if (!estado.perfil || !document.getElementById("conteudo")) return;
  // Dashboard deixou de existir (14/12/2026): as abas dele estão na Programação.
  if (estado.aba === "painel" || estado.aba === "dashboard") { estado.aba = "programacao"; if (!/^d_|^resumo$/.test(estado.sub || "")) estado.sub = "d_" + dashAba(); }
  if (!estado.ferramenta) estado.ferramenta = "inicio";
  if (estado.ferramenta !== "inicio" && !ferramentaAtual()) estado.ferramenta = "inicio";
  desenharTopoInicio();
  if (estado.ferramenta !== "inicio" && !menuVisivel().some(([k]) => k === abaDoMenu(estado.aba))) estado.aba = (menuVisivel()[0] || ["programacao"])[0];
  desenharLateral();
  const c = document.getElementById("conteudo"), cab = document.getElementById("cab");
  document.getElementById("filtrosGerais").style.display = "none";
  if (estado.erro) { cab.innerHTML = ""; c.innerHTML = `<div class="cartao erro">${esc(estado.erro)}</div>`; return; }
  if (!estado.dados) { cab.innerHTML = ""; c.innerHTML = `<div class="vazio">Carregando…</div>`; return; }
  const atu = document.getElementById("atualizado"); if (atu) atu.textContent = atualizadoTxt();
  // Tela de uma ferramenta "Em breve" ou sem acesso para esta conta (ex.: Cronograma para quem não é administrador): volta ao Início.
  if (telaFechadaTec(estado.aba)) estado.aba = "programacao";
  if (estado.ferramenta !== "inicio" && ((f => ehBreve(f) || (f && !podeFerramenta(f.k)))(FERRAMENTAS.find(f => f.k === ferramentaDaTela(estado.aba))))) { estado.ferramenta = "inicio"; estado.aba = "programacao"; }
  const abasTopo = document.getElementById("abasTopo");
  if (estado.ferramenta === "inicio") { document.body.classList.remove("tela-semanal"); document.getElementById("topoFixo")?.classList.remove("fixo"); if (abasTopo) abasTopo.innerHTML = ""; cab.innerHTML = ""; c.innerHTML = telaInicio(); c.dataset.tela = "inicio"; c.classList.remove("tela-paleta"); return; }
  desenharSeletorTablet();
  // Semana selecionada ainda sem as linhas, ou tela que soma várias semanas: baixa o que falta e redesenha sozinha.
  pedirSemanasDaTela();
  // Abriu outra ferramenta: as tabelas dela saem do cache e são relidas em segundo plano (dados-servidor.js).
  cargaAoTrocarFerramenta();
  // Tela recém-aberta (não é redesenho da mesma): a Semanal pode desenhar as primeiras linhas antes e o resto logo depois.
  estado._telaNova = c.dataset.tela !== [estado.aba, estado.visao, estado.sub, estado.semana].join("|");
  const tela = TELAS[estado.aba]();
  estado._telaNova = false;
  // Redesenhar troca todo o HTML e a grade voltaria para a primeira linha: guarda a rolagem e devolve depois
  // (ex.: editar a penúltima atividade e salvar continua mostrando a penúltima). Trocar de tela começa do topo.
  const chaveTela = [estado.aba, estado.visao, estado.sub, estado.semana].join("|");
  const mesmaTela = c.dataset.tela === chaveTela, rolagens = mesmaTela ? guardarRolagens(c) : [], janela = window.scrollY;
  // Cabeçalho padrão de todas as ferramentas (pedido do MARLON, 10/12/2026, modelo da imagem): faixa branca no topo com o
  // nome da ferramenta e as abas (a atual em negrito, sublinhada), embaixo o título grande e o subtítulo cinza, sempre
  // com a mesma altura. A faixa e o título ficam parados no topo enquanto a página rola.
  let html = tela.html, abas = "";
  const ia = html.indexOf('<nav class="abas-pagina"');
  if (ia >= 0) { const fa = html.indexOf("</nav>", ia) + 6; abas = html.slice(ia, fa); html = html.slice(0, ia) + html.slice(fa); }
  document.getElementById("topoFixo")?.classList.add("fixo");
  if (abasTopo) abasTopo.innerHTML = abas;
  cab.innerHTML = cabecalho(tela.titulo, tela.sub, tela.acoes);
  document.body.classList.toggle("tela-semanal", estado.aba === "materiais" || estado.aba === "programacao" && (estado.visao || "semanal") === "semanal" && ["semanal", "resumo"].includes(estado.sub || "semanal"));
  c.innerHTML = html;
  c.dataset.tela = chaveTela;
  // Telas de configuração no estilo "paleta" (pedido do MARLON, 26/11/2026): cada quadro vira um grupo com moldura e título.
  c.classList.toggle("tela-paleta", TELAS_PALETA.has(estado.aba));
  larguraColunas();
  if (typeof matLarguras === "function") matLarguras(); // Prog. de materiais: larguras ajustáveis
  if (typeof toColunas === "function") toColunas(); // Take Off: colunas com largura ajustável
  ajustarGrades(); setTimeout(ajustarGrades, 0);
  if (typeof semAnexarResto === "function") semAnexarResto(); // Semanal: o resto das linhas entra depois da 1ª pintura
  if (typeof menuColunas === "function") menuColunas(); // menu de coluna estilo Microsoft Lists
  if (typeof efmPlanDepois === "function") efmPlanDepois(); // Efetivo do mapa em modo planilha: devolve a seleção
  if (typeof pgDepois === "function") pgDepois(); // grade estilo Excel (Sala de Guerra, Take Off): devolve a seleção
  if (mesmaTela) { devolverRolagens(c, rolagens); if (Math.abs(window.scrollY - janela) > 1) window.scrollTo(0, janela); }
  if (tela.filtros) mostrarFiltrosGerais();
  if (document.body.classList.contains("apresentando")) desenharApresentacao();
}

/** Elementos com rolagem dentro de [c], identificados pela classe e pela posição entre os da mesma classe. */
function chaveRolagem(el, c) {
  if (el.id) return "#" + el.id;
  const sel = el.tagName.toLowerCase() + [...el.classList].map(x => "." + CSS.escape(x)).join("");
  return sel + "@" + [...c.querySelectorAll(sel)].indexOf(el);
}
function guardarRolagens(c) {
  const g = [];
  c.querySelectorAll("*").forEach(el => { if (el.scrollTop || el.scrollLeft) g.push({ k: chaveRolagem(el, c), t: el.scrollTop, l: el.scrollLeft }); });
  return g;
}
function devolverRolagens(c, g) {
  g.forEach(({ k, t, l }) => {
    let el;
    if (k.startsWith("#")) el = document.getElementById(k.slice(1));
    else { const [sel, i] = k.split("@"); try { el = c.querySelectorAll(sel)[Number(i)]; } catch (e) {} }
    if (el && c.contains(el)) { el.scrollTop = t; el.scrollLeft = l; }
  });
}

function mostrarFiltrosGerais() {
  document.getElementById("filtrosGerais").style.display = "";
  const sel = document.getElementById("fUsuario");
  sel.innerHTML = `<option value="">Todos</option>` + estado.dados.perfis.map(p => `<option value="${p.id}" ${p.id === estado.filtros.usuario ? "selected" : ""}>${esc(p.nome || p.email)}</option>`).join("");
}

// As telas ficam em arquivos carregados depois deste: cada uma é chamada pelo nome na hora de desenhar.
const TELAS = {
  dashboard: () => telaDashboard(), programacao: () => telaProgramacao(), materiais: () => telaMateriais(), projetos: () => telaProjetos(), caderno: () => telaCaderno(), notas: () => telaNotas(),
  progreal: () => telaProgReal(), cronograma: () => telaCronograma(), marcos: () => telaMarcos(), relatorios: () => telaRelatorios(), efetivo: () => telaEfetivo(), indices: () => { estado.aba = "config"; estado.cfgAba = "indices"; return telaConfig(); }, equipe: () => telaEquipe(), config: () => telaConfig(),
  wla: () => telaWla(), wlaacoes: () => telaWlaAcoes(), wlapainel: () => telaWlaPainel(), wlacartilha: () => telaWlaCartilha(), wlaconfig: () => telaWlaConfig(), cronacoes: () => telaCronAcoes(), wlainterf: () => telaWlaInterf(), cronpainel: () => telaCronPainel(),
  efmob: () => telaEfMob(), efmapa: () => telaEfMapa(), efhist: () => telaEfHist(), efequipes: () => telaEfEquipes(), eforg: () => telaEfOrg(), efcad: () => telaEfMapaCad(),
  supmapa: () => supComAbas(telaSupMapa()), supsol: () => telaSupSol(), supcompras: () => supComAbas(telaSupCompras()), suprec: () => supComAbas(telaSupRec()), supoin: () => supComAbas(telaSupOin()), suppq: () => supComAbas(telaSupPQ()), supnf: () => supComAbas(telaSupNf()),
  meddes: () => telaMedDes(), medlista: () => telaMedLista()
};
