// ------------------------------------------------------------------ Programação (igual à ProgramacaoScreen.kt do app)
// Ícones Material (outlined) usados pela tela no app.
const IC = {
  semanal: "M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zM8 18H4V6h4v12zm6 0h-4V6h4v12zm6 0h-4V6h4v12z",
  tabela: "M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 2v3H5V5h14zm0 5v4H5v-4h14zM5 19v-3h14v3H5z",
  pendencias: "M12 5.99 19.53 19H4.47L12 5.99M12 2 1 21h22L12 2zm1 14h-2v2h2v-2zm0-6h-2v4h2v-4z",
  kanban: "M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zM7 7h2v10H7zm4 0h2v5h-2zm4 0h2v8h-2z",
  exportar: "M18 15v3H6v-3H4v3c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-3h-2zm-1-4l-1.41-1.41L13 12.17V4h-2v8.17L8.41 9.59 7 11l5 5 5-5z",
  mais: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
  busca: "M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
  fechar: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
  aviso: "M12 5.99 19.53 19H4.47L12 5.99M12 2 1 21h22L12 2zm1 14h-2v2h2v-2zm0-6h-2v4h2v-4z",
  bloq: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zM4 12c0-4.42 3.58-8 8-8 1.85 0 3.55.63 4.9 1.69L5.69 16.9A7.9 7.9 0 0 1 4 12zm8 8c-1.85 0-3.55-.63-4.9-1.69L18.31 7.1A7.9 7.9 0 0 1 20 12c0 4.42-3.58 8-8 8z",
  relogio: "M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z",
  ordenar: "M3 18h6v-2H3v2zM3 6v2h18V6H3zm0 7h12v-2H3v2z",
  pdf: "M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm12 6V9c0-.55-.45-1-1-1h-2v5h2c.55 0 1-.45 1-1zm-2-3h1v3h-1V9zm4 2h1v-1h-1V9h1V8h-2v5h1v-2zm-8 0h1c.55 0 1-.45 1-1V9c0-.55-.45-1-1-1H9v5h1v-2zm0-2h1v1h-1V9z",
  esq: "M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z",
  dir: "M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z",
  check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  importar: "M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11zM8 15.01l1.41 1.41L11 14.84V19h2v-4.16l1.59 1.59L16 15.01 12.01 11z",
  niveis: "M22 11V3h-7v3H9V3H2v8h7V8h2v10h4v3h7v-8h-7v3h-2V8h2v3z",
  listaMais: "M14 10H3v2h11v-2zm0-4H3v2h11V6zm4 8v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zM3 16h7v-2H3v2z",
  lixo: "M16 9v10H8V9h8m-1.5-6h-5l-1 1H5v2h14V4h-3.5l-1-1zM18 7H6v12c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7z",
  setaBaixo: "M7 10l5 5 5-5z",
  semFiltro: "M10.83 8H21V6H8.83l2 2zm5 5H18v-2h-4.17l2 2zM14 16.83V18h-4v-2h3.17l-3-3H6v-2h2.17l-3-3H3V6h.17L1.39 4.22 2.8 2.81l18.38 18.38-1.41 1.41L14 16.83z",
  maisV: "M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z",
  colar: "M19 2h-4.18C14.4.84 13.3 0 12 0S9.6.84 9.18 2H5c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm7 18H5V4h2v3h10V4h2v16z",
  trocar: "M16 17.01V10h-2v7.01h-3L15 21l4-3.99h-3zM9 3 5 6.99h3V14h2V6.99h3L9 3z",
  salvar: "M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67 2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z"
};
const ic = (k, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const VISOES = [["semanal", "Semanal"], ["tabela", "Tabela"], ["kanban", "Kanban"], ["pendencias", "Pendências"]];
const PERIODOS = [["TODOS", "Todas"], ["DIA", "Dia"], ["SEMANA", "Semana"], ["MES", "Mês"]];
const ORDENACOES = [["INICIO", "Data de início"], ["TERMINO", "Data de término"], ["PRIORIDADE", "Prioridade"], ["CODIGO", "WBS"]];
const ORDEM_ST = ["NAO_INICIADA", "PROGRAMADA", "LIBERADA", "EM_EXECUCAO", "BLOQUEADA", "CONCLUIDA", "CANCELADA"];
const COR_ATRASO = "#C0392B", COR_ALERTA = "#B7791F", COR_OK = "#2E7D32";
// Cores do StatusChip do app (CoresStatus).
const ST_FUNDO = { NAO_INICIADA: "#E6E8EA", PROGRAMADA: "#DCE8F7", LIBERADA: "#D9F0F0", EM_EXECUCAO: "#FFF0C7", BLOQUEADA: "#FBD9D6", CONCLUIDA: "#D7EFD9", CANCELADA: "#EDE7E3" };
const ST_TEXTO = { NAO_INICIADA: "#41484D", PROGRAMADA: "#1D4F8A", LIBERADA: "#0F5E5E", EM_EXECUCAO: "#7A5200", BLOQUEADA: "#9C1D14", CONCLUIDA: "#1F6B2A", CANCELADA: "#6B5E57" };
const stChip = s => `<span class="st-chip" style="background:${ST_FUNDO[s] || "#eee"};color:${ST_TEXTO[s] || "#333"}">${esc(STATUS_ATV[s] || s)}</span>`;

/** Botões segmentados do Material 3: com ícone próprio (visões) ou com ✓ no escolhido (período). */
function segM3(opcoes, atual, acao, icones) {
  return `<div class="seg-m3" role="tablist">${opcoes.map(([k, t]) => `<button role="tab" class="${k === atual ? "sel" : ""}" onclick="${acao}('${k}')">${icones ? ic(k) : k === atual ? ic("check") : ""}<span>${t}</span></button>`).join("")}</div>`;
}

async function trocarSub(k) { fecharMenus(); if (estado.prog?.sujo) await gravarSemana(); estado.sub = k; desenhar(); }
async function trocarVisao(v) { fecharMenus(); if (estado.prog?.sujo) await gravarSemana(); estado.visao = v; estado.sub = "semanal"; estado.selProg = new Set(); desenhar(); }

function filtrosProg() {
  return estado.fp = estado.fp || { busca: "", projetoId: null, disciplina: null, encarregadoId: null, supervisorId: null, status: null,
    periodo: "TODOS", dataRef: hojeDia(), somenteAlertas: false, ordenacao: "CODIGO" };
}
const ativosFp = f => ["projetoId", "disciplina", "encarregadoId", "supervisorId", "status"].filter(k => f[k] != null).length + (f.somenteAlertas ? 1 : 0);
function mudarFp(campo, v) { filtrosProg()[campo] = v; fecharMenus(); desenhar(); }
function mudarPeriodo(p) { mudarFp("periodo", p); }
function limparFp() { const f = filtrosProg(); Object.assign(f, { projetoId: null, disciplina: null, encarregadoId: null, supervisorId: null, status: null, somenteAlertas: false }); desenhar(); }
function buscarProg(el) {
  filtrosProg().busca = el.value; const pos = el.selectionStart; desenhar();
  const n = document.getElementById("buscaProg"); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
}
// Mês e semana a partir do dia (dias desde 01/01/1970), como Datas.kt.
const inicioMes = d => { const [a, m] = isoDia(d).split("-"); return diaDe(`${a}-${m}-01`); };
const fimMes = d => { const [a, m] = isoDia(d).split("-").map(Number); return diaDe(new Date(Date.UTC(a, m, 0)).toISOString()); };
function intervaloFp(f) {
  if (f.periodo === "DIA") return [f.dataRef, f.dataRef];
  if (f.periodo === "SEMANA") { const s = segundaDia(f.dataRef); return [s, s + 6]; }
  if (f.periodo === "MES") return [inicioMes(f.dataRef), fimMes(f.dataRef)];
  return null;
}
function descricaoPeriodo(f) {
  const i = intervaloFp(f);
  if (f.periodo === "DIA") return fmtDia(f.dataRef);
  if (f.periodo === "SEMANA") return `Semana ${semanaIso(i[0])}: ${curtaDia(i[0])} a ${curtaDia(i[1])}`;
  if (f.periodo === "MES") { const t = new Date(f.dataRef * 864e5).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }); return t[0].toUpperCase() + t.slice(1); }
  return "Todo o período";
}
function deslocarFp(passo) {
  const f = filtrosProg();
  if (f.periodo === "SEMANA") f.dataRef += 7 * passo;
  else if (f.periodo === "MES") { const t = new Date(f.dataRef * 864e5); t.setUTCMonth(t.getUTCMonth() + passo); f.dataRef = Math.round(t / 864e5); }
  else f.dataRef += passo;
  desenhar();
}
/** Alertas da atividade em relação a hoje (Alerta / alertas() do app). */
function alertasDe(a, h = hojeDia()) {
  const l = [];
  if (a.status === "BLOQUEADA") l.push("BLOQUEADA");
  if (!encerrada(a.status) && a.terminoPlanejado < h) l.push("ATRASADA");
  else if (["NAO_INICIADA", "PROGRAMADA", "LIBERADA"].includes(a.status) && a.inicioPlanejado < h) l.push("INICIO_ATRASADO");
  return l;
}
function iconeAlerta(al) {
  if (al.includes("BLOQUEADA")) return `<span title="Bloqueada" style="color:${COR_ATRASO}">${ic("bloq")}</span>`;
  if (al.includes("ATRASADA")) return `<span title="Atrasada" style="color:${COR_ATRASO}">${ic("aviso")}</span>`;
  if (al.includes("INICIO_ATRASADO")) return `<span title="Início atrasado" style="color:${COR_ALERTA}">${ic("relogio")}</span>`;
  return "";
}
/** Atividades do tablet com o filtro e a ordenação da tela (filtrar() do ProgramacaoViewModel). */
function linhasProg(fx) {
  const f = fx || filtrosProg(), t = f.busca.trim().toLowerCase(), it = intervaloFp(f), h = hojeDia(), pd = mapa(T("documentos").map(d => ({ id: d.projetoId })));
  const l = atividadesTablet().filter(a => (f.projetoId == null || a.projetoId === f.projetoId)
    && (f.disciplina == null || String(a.disciplina || "").toLowerCase() === f.disciplina.toLowerCase())
    && (f.encarregadoId == null || a.encarregadoId === f.encarregadoId) && (f.supervisorId == null || a.supervisorId === f.supervisorId)
    && (f.status == null || a.status === f.status) && (!it || (a.inicioPlanejado <= it[1] && a.terminoPlanejado >= it[0]))
    && (!f.somenteAlertas || alertasDe(a, h).length)
    && (!t || [a.codigo, a.atv, a.descricao, a.area, a.cwp, a.disciplina, a.observacoes, a.pendencia, a.projetoCodigo, a.encarregadoNome, a.supervisorNome].some(x => String(x || "").toLowerCase().includes(t))))
    .map(a => ({ ...a, alertas: alertasDe(a, h), temPdf: !!pd[a.projetoId] }));
  const por = { INICIO: (x, y) => x.inicioPlanejado - y.inicioPlanejado || x.seq - y.seq, TERMINO: (x, y) => x.terminoPlanejado - y.terminoPlanejado || x.seq - y.seq,
    PRIORIDADE: (x, y) => (x.prioridade || 0) - (y.prioridade || 0) || x.inicioPlanejado - y.inicioPlanejado, CODIGO: (x, y) => String(x.codigo).localeCompare(String(y.codigo), "pt-BR", { numeric: true }) || x.seq - y.seq };
  return l.sort(por[f.ordenacao] || por.CODIGO);
}

function telaProgramacao() {
  // Só a programação semanal fica nesta área (pedido do MARLON, 10/12/2026): Tabela, Kanban e Pendências saíram.
  const visao = estado.visao = "semanal";
  // A contagem de atividades (todas as semanas) só aparece no Painel e nos Apontamentos: não calcula nas outras abas.
  const sub0 = estado.sub || "semanal", conta = sub0 === "painel" || sub0 === "producao";
  const linhas = conta ? linhasProg() : [];
  const atr = linhas.filter(a => a.alertas.includes("ATRASADA")).length, bloq = linhas.filter(a => a.status === "BLOQUEADA").length;
  const acoes = segM3(VISOES, visao, "trocarVisao", true)
    + (visao === "pendencias" ? `<button class="bt-sec" onclick="exportarPendencias()">${ic("exportar")}Exportar Excel</button>` : "")
    + (visao === "tabela" || visao === "kanban" ? `<div class="menu"><button class="bt-sec" onclick="alternarMenu(this)">${ic("exportar")}Exportar</button><div class="menu-lista">
        <button onclick="exportarTabelaProg(false)">${ic("salvar")}Excel: salvar</button><button onclick="exportarTabelaProg(true)">${ic("salvar")}PDF: salvar</button></div></div>` : "")
    + (visao === "semanal" ? "" : `<button class="bt-pri" onclick="novaAtividadeProg()">${ic("mais")}Nova atividade</button>`);
  const t = { titulo: "Programação", sub: `${linhas.length} atividade(s) • ${atr} atrasada(s) • ${bloq} bloqueada(s)`, acoes };
  if (visao === "semanal") {
    const sub = estado.sub || "semanal";
    if (sub === "painel" || sub === "producao") {
      const volta = `<div class="barra-app"><button class="bt-txt" onclick="trocarSub('semanal')">${ic("esq")}Voltar para a programação semanal</button>
        <b class="semana-txt">${sub === "painel" ? "Painel PPC / IPC" : "Apontamentos de produção"}</b></div>`;
      const corpo = sub === "painel" ? abaPainel() : T("registros_producao").length ? telaApontamentosTablet()
        : estado.dados.producao.length ? abaProducao(filtrar().producao) : semEspelho("Os apontamentos de produção");
      return { ...t, html: volta + corpo };
    }
    // Aba Resumo (pedido do MARLON, 13/12/2026): N1 de cada disciplina + uma linha por tipo de atividade.
    if (sub === "resumo") return { titulo: "", sub: "", acoes: "", html: abaResumoProg() };
    // Abas do antigo Dashboard (14/12/2026): PPC/IPC, Ofensores, Interferências, Gráficos (Curvas S, Histórico e Paretos).
    if (/^d_/.test(sub)) { estado.dashAba = sub.slice(2); return telaDashboard(); }
    // Semanal: o título, as visões e os avisos ficam na barra da própria tela (uma linha só, modelo de 06/12/2026).
    return { titulo: "", sub: "", acoes: "", html: abaProgramacao() };
  }
  if (!tablets().length && !atividadesTablet().length) return { ...t, html: semEspelho("As atividades da programação") };
  const f = filtrosProg(), opc = estado.opcFp = {};
  const pj = T("projetos").filter(p => !p.arquivado), encs = T("encarregados"), sups = T("supervisores");
  const discs = [...new Set(atividadesTablet().map(a => String(a.disciplina || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const chip = (rot, campo, atual, opcoes, icone = false, limpar = true) => {
    opc[campo] = opcoes;
    const sel = atual != null && limpar;
    return `<div class="menu"><button class="chip-f ${sel ? "sel" : ""}" onclick="alternarMenu(this)">${icone ? ic("ordenar") : ""}<span>${esc(atual != null ? (limpar ? `${rot}: ${atual}` : atual) : rot)}</span></button><div class="menu-lista">
      ${limpar ? `<button onclick="escolherFp('${campo}',-1)">Todos</button>` : ""}${opcoes.length ? "" : `<button disabled>Nenhum cadastrado</button>`}
      ${opcoes.map(([, r], k) => `<button onclick="escolherFp('${campo}',${k})">${esc(r)}</button>`).join("")}</div></div>`;
  };
  const nomeDeLista = (l, id, campo) => l.find(x => x.id === id)?.[campo];
  const html = `
    <div class="prog-linha1">
      <label class="busca-app">${ic("busca")}<input id="buscaProg" placeholder="Pesquisar atividades, projeto, área, CWP…" value="${esc(f.busca)}" oninput="buscarProg(this)">
        ${f.busca ? `<button class="bt-ic" title="Limpar" onclick="mudarFp('busca','')">${ic("fechar")}</button>` : ""}</label>
      ${segM3(PERIODOS, f.periodo, "mudarPeriodo", false)}
    </div>
    <div class="prog-chips">
      ${f.periodo !== "TODOS" ? `<button class="bt-ic" title="Anterior" onclick="deslocarFp(-1)">${ic("esq")}</button><b class="periodo-txt">${esc(descricaoPeriodo(f))}</b>
        <button class="bt-ic" title="Próximo" onclick="deslocarFp(1)">${ic("dir")}</button><button class="bt-txt" onclick="mudarFp('dataRef', hojeDia())">Hoje</button>` : ""}
      ${chip("Projeto", "projetoId", nomeDeLista(pj, f.projetoId, "codigo"), pj.map(p => [p.id, p.codigo]))}
      ${chip("Disciplina", "disciplina", f.disciplina, discs.map(d => [d, d]))}
      ${chip("Encarregado", "encarregadoId", nomeDeLista(encs, f.encarregadoId, "nome"), encs.map(e => [e.id, e.nome]))}
      ${chip("Supervisor", "supervisorId", nomeDeLista(sups, f.supervisorId, "nome"), sups.map(s => [s.id, s.nome]))}
      ${chip("Status", "status", f.status ? STATUS_ATV[f.status] : null, ORDEM_ST.map(s => [s, STATUS_ATV[s]]))}
      <button class="chip-f ${f.somenteAlertas ? "sel" : ""}" onclick="mudarFp('somenteAlertas', !filtrosProg().somenteAlertas)">${ic("aviso")}<span>Atrasadas / bloqueadas</span></button>
      ${chip("Ordenar", "ordenacao", ORDENACOES.find(o => o[0] === f.ordenacao)?.[1], ORDENACOES, true, false)}
      ${ativosFp(f) ? `<button class="bt-txt" onclick="limparFp()">${ic("semFiltro")}Limpar filtros</button>` : ""}
    </div>
    ${visao === "pendencias" ? telaPendencias(f) : barraLote(linhas) + (!linhas.length ? vazio("Nenhuma atividade", ativosFp(f) || f.busca.trim() || f.periodo !== "TODOS" ? "Nenhuma atividade corresponde aos filtros." : "Cadastre a primeira atividade da programação.")
      : visao === "tabela" ? `<div style="zoom:${zoomProg()}">${tabelaProg(linhas)}</div>${progRodapeZoom()}` : kanbanProg(linhas))}`;
  return { ...t, html };
}
// ---- Comentários nas atividades e justificativas de baixa produtividade
const comentariosDe = id => (estado.dados?.comentarios || []).filter(c => c.atividade_id === id);
const abertosDe = id => comentariosDe(id).filter(c => !c.resposta_de && !c.resolvido);
const meuNome = () => estado.perfil?.nome || estado.perfil?.email || "";
/** Botão 💬 com o total e quem comentou por último (aberto = há comentário sem resolver). */
function seloComentarios(id) {
  const l = comentariosDe(id); if (!l.length) return "";
  const ult = l[l.length - 1], ab = abertosDe(id).length;
  return `<button class="selo-com ${ab ? "aberto" : ""}" title="${ab ? ab + " comentário(s) sem resolver" : "Comentários resolvidos"}" onclick="event.stopPropagation();dialogoComentarios('${id}')">💬 ${l.length}<span>${esc(String(ult.autor_nome || "").split(" ")[0])} ${ult.resposta_de ? "respondeu" : "comentou"}</span></button>`;
}
function dialogoComentarios(id, respondendo) {
  const a = atividadesTablet().find(x => x.id === id), P = estado.prog, lp = P?.linhas.find(l => l.id === id);
  const titulo = a?.descricao || lp?.atividade || "Atividade";
  const l = comentariosDe(id), raiz = l.filter(c => !c.resposta_de), respostas = c => l.filter(r => r.resposta_de === c.id);
  const pode = c => c.autor_id === estado.perfil.id || ["tecnico", "gerente", "admin"].includes(estado.perfil.papel);
  const escreve = podeComentar();
  const item = (c, resp) => `<div class="coment ${resp ? "resp" : ""} ${c.resolvido ? "resolvido" : ""}">
      <div class="coment-cab">${avatarConta(c.autor_id, c.autor_nome || nomeDe(c.autor_id), 32)}<span class="coment-quem"><b>${esc(c.autor_nome || nomeDe(c.autor_id))}</b><small>${resp ? "respondeu" : "comentou"} • ${dataExtenso(c.criado_em)}</small></span>${c.resolvido ? `<span class="etiqueta">Resolvido</span>` : ""}</div>
      <div>${esc(c.texto).replace(/\n/g, "<br>")}</div>
      ${c.autor_id === estado.perfil.id || ehAdmin() ? `<button class="bt-txt coment-apagar" title="Apagar ${resp ? "esta resposta" : "este comentário"}" onclick="apagarComentario('${id}','${c.id}')">Apagar</button>` : ""}
      ${resp || !escreve ? "" : `<div class="coment-acoes"><button class="bt-txt" onclick="dialogoComentarios('${id}','${c.id}')">Responder</button>${pode(c) ? `<button class="bt-txt" onclick="resolverComentario('${c.id}', ${!c.resolvido})">${c.resolvido ? "Reabrir" : "Marcar como resolvido"}</button>` : ""}</div>`}
    </div>${resp ? "" : respostas(c).map(r => item(r, true)).join("")}`;
  const alvo = respondendo && l.find(c => c.id === respondendo);
  const lista = `<div class="lista-coment">${raiz.length ? raiz.map(c => item(c, false)).join("") : `<p class="mudo">Nenhum comentário ainda.</p>`}</div>`;
  if (!escreve) return dialogo(`Comentários • ${esc(titulo)}`, lista + `<p class="mudo">Só técnicos, administrador e cliente fazem comentários na Programação.</p>`, [{ texto: "Fechar" }]);
  dialogo(`Comentários • ${esc(titulo)}`, `
    ${lista}
    <label>${alvo ? `Responder a ${esc(alvo.autor_nome)}` : "Novo comentário"}<textarea id="fComent" rows="3" ${alvo ? `class="colar-livre"` : ""} placeholder="${alvo ? "Ex.: corrigido, medição refeita…" : "Ex.: cliente não concorda com o avanço de terça…"}"></textarea></label>`, [
    { texto: "Fechar" },
    { texto: alvo ? "Enviar resposta" : "Comentar", classe: "primario", acao: () => {
      const t = val("fComent").trim(); if (!t) { aviso("Escreva o comentário."); return false; }
      salvarComentario({ atividade_id: id, semana: P?.id || null, autor_id: estado.perfil.id, autor_nome: meuNome(), texto: t, resposta_de: alvo ? alvo.id : null, resolvido: false });
    } }
  ]);
}
async function salvarComentario(c, quieto = false) {
  if (!podeComentar()) return aviso("Só técnicos, administrador e cliente fazem comentários na Programação.");
  const novo = { id: (crypto.randomUUID ? crypto.randomUUID() : novoId()), ...c, criado_em: new Date().toISOString() };
  const { error } = await sb.from("comentarios").insert(novo);
  if (error) return aviso("Não foi possível comentar: " + traduzir(error.message));
  estado.dados.comentarios.push(novo); desenhar();
  if (!quieto) aviso(c.resposta_de ? "Resposta enviada." : "Comentário enviado: aparece na programação para todos.");
}
/** Cada pessoa apaga os próprios comentários e respostas (o administrador apaga qualquer um). Pedido do MARLON, 25/11/2026. */
async function apagarComentario(id, cid) {
  const c = (estado.dados?.comentarios || []).find(x => x.id === cid); if (!c) return;
  if (c.autor_id !== estado.perfil.id && !ehAdmin()) return aviso("Só quem escreveu pode apagar este comentário.");
  const nResp = c.resposta_de ? 0 : estado.dados.comentarios.filter(x => x.resposta_de === cid).length;
  if (!confirm(`Apagar ${c.resposta_de ? "esta resposta" : "este comentário"}?${nResp ? `\n\nAs ${nResp} resposta(s) dele também saem.` : ""}`)) return;
  const { error } = await sb.from("comentarios").delete().eq("id", cid);
  if (error) return aviso("Não foi possível apagar: " + traduzir(error.message));
  estado.dados.comentarios = estado.dados.comentarios.filter(x => x.id !== cid && x.resposta_de !== cid);
  aviso(c.resposta_de ? "Resposta apagada." : "Comentário apagado.");
  desenhar(); dialogoComentarios(id);
}
async function resolverComentario(cid, resolvido) {
  const { error } = await sb.from("comentarios").update({ resolvido }).eq("id", cid);
  if (error) return aviso("Não foi possível: " + traduzir(error.message));
  const c = estado.dados.comentarios.find(x => x.id === cid); if (c) c.resolvido = resolvido;
  document.getElementById("dlg").close(); desenhar();
}

const justificativaDe = (id, iso) => (estado.dados?.justificativas || []).find(j => j.atividade_id === id && String(j.dia).slice(0, 10) === iso);
/** Dia com programado e realizado menor (até hoje): o técnico justifica a baixa produtividade. */
function dialogoJustificativa(i, d) {
  const P = estado.prog, l = P.linhas[i], iso = addDias(P.inicio, d), j = justificativaDe(l.id, iso);
  const pode = ["tecnico", "gerente", "admin"].includes(estado.perfil.papel) && linhaMinha(l);
  dialogo(`Justificativa • ${DIAS[d]} ${curta(iso)}`, `
    <p style="margin-top:0"><b>${esc(l.atividade)}</b><br><span class="mudo">Programado ${num(Number(l.prog[d]) || 0, 2)} ${esc(l.und)} • realizado ${num(Number(l.real[d]) || 0, 2)} ${esc(l.und)}</span></p>
    <label>Por que não foi executada ou ficou abaixo do programado?<textarea id="fJust" rows="4" ${pode ? "" : "readonly"} placeholder="Ex.: chuva, falta de material, frente não liberada…">${esc(causaDoTexto(j?.texto).texto)}</textarea></label>
    ${pode ? chipsCausa("fCausaJ", causaDoTexto(j?.texto).explicita ? causaDoTexto(j?.texto).causa : "") : ""}
    ${j ? `<p class="mudo" style="font-size:13px">Escrita por ${esc(j.autor_nome)} em ${dataHora(j.atualizado_em)}.</p>` : ""}`,
    pode ? [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => { const tx = val("fJust").trim(); salvarJustificativa(l.id, iso, tx ? comCausa(document.getElementById("fCausaJ")?.dataset.v || "", tx) : ""); } }] : [{ texto: "Fechar" }]);
}
async function salvarJustificativa(id, iso, texto) {
  const lista = estado.dados.justificativas;
  if (!texto) {
    const { error } = await sb.from("justificativas").delete().eq("atividade_id", id).eq("dia", iso);
    if (error) return aviso("Não foi possível apagar: " + traduzir(error.message));
    estado.dados.justificativas = lista.filter(j => !(j.atividade_id === id && String(j.dia).slice(0, 10) === iso));
  } else {
    const j = { atividade_id: id, dia: iso, texto, autor_id: estado.perfil.id, autor_nome: meuNome(), atualizado_em: new Date().toISOString() };
    const { error } = await sb.from("justificativas").upsert(j); // pela chave da tabela: (atividade, dia) ou, no SaaS passo 2, (obra, atividade, dia)
    if (error) return aviso("Não foi possível salvar: " + traduzir(error.message));
    const k = lista.findIndex(x => x.atividade_id === id && String(x.dia).slice(0, 10) === iso);
    if (k >= 0) lista[k] = j; else lista.push(j);
  }
  desenhar(); aviso("Justificativa salva.");
}

// ---- Pendências / impactos (gerente): todas as atividades com impacto, dia a dia
/**
 * Pendências / impactos no modelo da planilha de campo (pedido do MARLON, 17/11/2026): todas as pendências lançadas
 * na Semanal, dia a dia (a mesma conta do Pareto: cada dia com pendência é uma), com a situação da atividade e
 * filtro em cada coluna. A Tabela (atividade) só entrava com a pendência geral e deixava de fora as do dia.
 */
const COLS_PEND = [["dia", "DIA", "sel"], ["atv", "ATIVIDADE / FRENTE", "txt"], ["disc", "DISCIPLINA", "sel"], ["ativo", "ATIVO", "sel"],
  ["pend", "PENDÊNCIA / IMPACTO", "txt"], ["resp", "RESPONSÁVEL", "sel"], ["st", "STATUS", "sel"]];
/** Situação da atividade na semana, até ontem (a mesma régua do Prog. x Real). */
function situacaoAtiv(a, p) {
  const h = hoje(), tp = somar(a.prog), tr = somar(a.real);
  let pa = 0, ra = 0; for (let d = 0; d < 7; d++) if (addDias(p.inicio, d) < h) { pa += Number(a.prog?.[d]) || 0; ra += Number(a.real?.[d]) || 0; }
  if (tp > 0 && tr >= tp - 1e-9) return "CONCLUÍDA";
  if (pa > 0 && ra < pa - 1e-9) return "ATRASADA";
  if (tr > 0) return "EM ANDAMENTO";
  return tp > 0 ? "A INICIAR" : "SEM PROGRAMAÇÃO";
}
function pendenciasDoPeriodo(f) {
  const it = intervaloFp(f), b = String(f.busca || "").trim().toLowerCase(), out = [];
  for (const p0 of programacoes()) {
    const ini = diaDe(p0.inicio);
    if (it && (ini + 6 < it[0] || ini > it[1])) continue;
    // A semana aberta na tela vale pelo que está nela (pode ter pendência ainda não gravada).
    const p = estado.prog && estado.prog.id === p0.id ? { ...p0, dados: { ...(p0.dados || {}), linhas: estado.prog.linhas } } : p0;
    const linhas = (p.dados?.linhas || []).filter(l => l.t === "a" && (veTudo() || linhaMinha(l))
      && (f.disciplina == null || normItem(l.disciplina) === normItem(f.disciplina)));
    pendenciasParaPareto(p, linhas, false).forEach(x => {
      if (it && x.dia != null && (ini + x.dia < it[0] || ini + x.dia > it[1])) return;
      if (!estado.pendTodas && x.st === "RESOLVIDA") return;
      const a = x.a, iso = x.dia != null ? addDias(p.inicio, x.dia) : "";
      const v = { dia: iso ? `${DIAS[x.dia]} ${curta(iso)}` : "Semana", atv: a.atividade || "", disc: a.disciplina || "", ativo: a.ativo || "", sit: situacaoAtiv(a, p),
        pend: `${iso ? curta(iso) + " - " : ""}${x.causa && x.causa !== SEM_CAUSA ? `[${x.causa}] ` : ""}${x.texto || ""}`, resp: x.resp || "-", st: x.st };
      if (b && ![a.atividade, a.edt, a.ativo, a.tipo, a.disciplina, x.texto, x.causa, x.resp].some(t => String(t || "").toLowerCase().includes(b))) return;
      out.push({ ...x, p, iso, v });
    });
  }
  const ordem = d => { const k = casaBloco(d); return k < 0 ? 999 : k; };
  return out.sort((x, y) => (x.iso || x.p.inicio).localeCompare(y.iso || y.p.inicio) || ordem(x.v.disc) - ordem(y.v.disc) || x.v.atv.localeCompare(y.v.atv, "pt-BR"));
}
const filtrosPendCol = () => estado.pendCol = estado.pendCol || {};
function aplicarFiltrosPend(l, menos) {
  const fc = filtrosPendCol();
  return l.filter(x => COLS_PEND.every(([k, , tipo]) => { const q = fc[k]; if (!q || k === menos) return true;
    return tipo === "txt" ? x.v[k].toLowerCase().includes(q.toLowerCase()) : x.v[k] === q; }));
}
function telaPendencias(f) {
  const todas = pendenciasDoPeriodo(f), l = todas; // filtros agora no menu de cada coluna (pedido do MARLON, 26/11/2026)
  const semanas = [...new Set(todas.map(x => x.p.semana || nomeSemana(x.p.inicio)))];
  const onde = f.periodo === "DIA" ? `em ${fmtDia(f.dataRef)}` : semanas.length === 1 ? `na semana ${semanas[0].toUpperCase()}` : `• ${descricaoPeriodo(f)}`;
  const topo = `<div class="prog-chips">
      <button class="chip-f ${estado.pendTodas ? "" : "sel"}" onclick="estado.pendTodas=false;desenhar()">${estado.pendTodas ? "" : ic("check")}<span>Em aberto</span></button>
      <button class="chip-f ${estado.pendTodas ? "sel" : ""}" onclick="estado.pendTodas=true;desenhar()">${estado.pendTodas ? ic("check") : ""}<span>Todas, inclusive resolvidas</span></button>
      <span class="mudo">${f.periodo === "TODOS" ? "Escolha Dia ou Semana para ver só um período." : "Use as setas para ver outros dias."}</span></div>`;
  const larg = largurasPend();
  const th = ([k, t]) => `<th class="pf-${k}" data-k="${k}"><span class="col-ajuste" title="Arraste para ajustar a largura (duplo clique volta ao padrão)" onmousedown="ajustarColPend(event,'${k}')" ondblclick="event.stopPropagation();ajustarColPend(null,'${k}')"></span><div class="pf-th"><span>${t}</span></div></th>`;
  const corSt = s => (COR_ST_PEND.find(([n]) => n === s) || [, "#C62828"])[1];
  const faixa = `<div class="pend-faixa">${ic("aviso")}<b>PENDÊNCIAS / IMPACTOS ${estado.pendTodas ? "" : "EM ABERTO "}— ${l.length} pendência(s) ${onde}</b></div>`;
  const corpo = l.length ? l.map(x => `<tr onclick="abrirPendDia('${x.p.id}','${x.a.id}',${x.dia ?? -1})">
      <td class="c">${esc(x.v.dia)}</td><td>${esc(x.v.atv)}</td><td class="c">${esc(x.v.disc)}</td><td class="c">${esc(x.v.ativo || "-")}</td><td>${esc(x.v.pend)}</td><td class="c">${esc(x.v.resp)}</td>
      <td class="c"><span class="pend-st" style="background:${corSt(x.st)}">${x.st}</span></td></tr>`).join("")
    : `<tr><td colspan="${COLS_PEND.length}" class="c mudo" style="padding:24px">${f.periodo === "TODOS" ? "Nenhuma pendência lançada." : `Nenhuma pendência ${esc(onde)}.`}</td></tr>`;
  return topo + `<div class="pend-plan">${faixa}<div class="tab-app"><table class="${Object.keys(larg).length ? "pend-fixa" : ""}"${COLS_PEND.every(([k]) => larg[k]) ? ` style="width:${COLS_PEND.reduce((t, [k]) => t + larg[k], 0)}px"` : ""}><colgroup>${COLS_PEND.map(([k]) => `<col data-k="${k}"${larg[k] ? ` style="width:${larg[k]}px"` : ""}>`).join("")}</colgroup><thead><tr>${COLS_PEND.map(th).join("")}</tr></thead><tbody>${corpo}</tbody></table></div></div>`;
}
/** Largura das colunas da tabela de Pendências, ajustada à mão (pedido do MARLON, 19/11/2026); fica guardada no navegador. */
function largurasPend() { try { return JSON.parse(localStorage.getItem("vertice_pend_larg") || "{}") || {}; } catch (e) { return {}; } }
function ajustarColPend(ev, k) {
  const L = largurasPend();
  if (!ev) { delete L[k]; try { localStorage.setItem("vertice_pend_larg", JSON.stringify(L)); } catch (e) {} desenhar(); return; }
  ev.preventDefault(); ev.stopPropagation();
  const th = ev.target.closest("th"), tab = th.closest("table"), x0 = ev.clientX;
  // Fixa a largura atual de todas as colunas antes de mexer (a tabela passa a respeitar o que foi arrastado).
  tab.querySelectorAll("thead th").forEach(t => { const kk = t.dataset.k; if (!L[kk]) L[kk] = Math.round(t.getBoundingClientRect().width); });
  tab.classList.add("pend-fixa");
  const col = tab.querySelector(`col[data-k="${k}"]`), w0 = L[k];
  tab.querySelectorAll("col").forEach(c => { c.style.width = L[c.dataset.k] + "px"; });
  tab.style.width = Object.values(L).reduce((a, b) => a + b, 0) + "px";
  document.body.classList.add("arrastando-col");
  const mover = e => { L[k] = Math.max(50, Math.round(w0 + e.clientX - x0)); col.style.width = L[k] + "px"; tab.style.width = COLS_PEND.reduce((a, [kk]) => a + (L[kk] || 0), 0) + "px"; };
  const soltar = () => { document.removeEventListener("mousemove", mover); document.removeEventListener("mouseup", soltar); document.body.classList.remove("arrastando-col");
    try { localStorage.setItem("vertice_pend_larg", JSON.stringify(L)); } catch (e) {} };
  document.addEventListener("mousemove", mover); document.addEventListener("mouseup", soltar);
}
/** Abre a pendência do dia na semana dela (sem dia: a pendência geral da linha). */
async function abrirPendDia(semId, id, d) {
  if (estado.prog?.id !== semId) { if (estado.prog?.sujo) await gravarSemana(); await garantirSemanas([semId], false); estado.semana = semId; estado.prog = null; }
  const P = semanaDeTrabalho(), i = P ? P.linhas.findIndex(l => l.t === "a" && l.id === id) : -1;
  if (i < 0) return dialogoAtividadeTablet(id);
  if (d >= 0) dialogoPendenciaDia(i, d); else dialogoPendencia(i);
}
function exportarPendencias() {
  if (!window.XLSX) return aviso("A biblioteca do Excel não carregou. Verifique a internet.");
  const f = filtrosProg(), l = aplicarFiltrosPend(pendenciasDoPeriodo(f));
  const cab = ["Dia", "Atividade / frente", "Disciplina", "Ativo", "Pendência / impacto", "Responsável", "Data da tratativa", "Status"];
  const ws = XLSX.utils.aoa_to_sheet([[`Pendências / impactos ${estado.pendTodas ? "" : "em aberto "}• ${descricaoPeriodo(f)} • ${l.length} pendência(s)`], cab,
    ...l.map(x => [x.v.dia, x.v.atv, x.v.disc, x.v.ativo, x.v.pend, x.v.resp === "-" ? "" : x.v.resp, x.data ? dataBR(x.data) : "", x.st])]);
  ws["!cols"] = [12, 60, 18, 16, 70, 22, 14, 14].map(w => ({ wch: w }));
  ws["!autofilter"] = { ref: `A2:H${l.length + 2}` };
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Pendências");
  XLSX.writeFile(wb, `Pendencias_${f.periodo === "DIA" ? isoDia(f.dataRef) : hoje()}.xlsx`);
}
function escolherFp(campo, k) { const o = estado.opcFp?.[campo] || []; mudarFp(campo, k < 0 ? null : o[k][0]); }

// ---- Seleção (a barra de edição em lote do app; alterar em lote é feito no tablet)
function selProg() { return estado.selProg = estado.selProg || new Set(); }
function alternarSel(id, ev) { ev?.stopPropagation(); const s = selProg(); s.has(id) ? s.delete(id) : s.add(id); desenhar(); }
function selecionarTodas() { const ids = linhasProg().map(a => a.id), s = selProg(); if (ids.every(i => s.has(i))) ids.forEach(i => s.delete(i)); else ids.forEach(i => s.add(i)); desenhar(); }
function barraLote(linhas) {
  const s = selProg(); if (!s.size) return "";
  return `<div class="lote">${`<b>${s.size} selecionada(s)</b>`}
    <button class="bt-sec" onclick="incluirSelecionadas()">${ic("listaMais")}Incluir na programação da semana</button>
    <button class="bt-sec" onclick="exportarTabelaProg(false, true)">${ic("exportar")}Exportar seleção</button>
    <button class="bt-txt" onclick="estado.selProg=new Set();desenhar()">Cancelar seleção</button></div>`;
}

// ---- Tabela (mesmas colunas e larguras da Tabela do app)
const COLS_PROG = [["", 52], ["WBS", 96], ["Projeto", 170], ["Descrição", 300], ["Obs. da Semanal", 240], ["Disciplina", 110], ["Área", 120], ["CWP", 90], ["Encarregado", 150], ["Supervisor", 150],
  ["Início", 96], ["Término", 96], ["Qtd", 90], ["Un", 56], ["HH nec.", 90], ["Avanço", 150], ["Efetivo", 72], ["Status", 170], ["Observações", 220], ["", 48]];
function barraProgresso(p) {
  const v = Math.max(0, Math.min(100, Number(p) || 0));
  return `<div class="progresso"><div class="trilha"><i style="width:${v}%;background:${v >= 100 ? COR_OK : "var(--primary)"}"></i></div><span>${pc2(Number(p) || 0)}</span></div>`;
}
function linkProjeto(a) {
  if (!a.projetoCodigo) return `<span class="mudo">—</span>`;
  return `<button class="link-pj ${a.temPdf ? "com-pdf" : ""}" onclick="event.stopPropagation();abrirProjetoProg('${a.projetoId}')" title="Abrir projeto">${ic("pdf")}<span>${esc(a.projetoCodigo)}</span></button>`;
}
function tabelaProg(linhas) {
  const s = selProg(), todas = linhas.length && linhas.every(a => s.has(a.id));
  const td = (t, k, extra = "") => `<td ${extra}>${t}</td>`;
  return `<div class="tab-app"><table>
    <colgroup>${COLS_PROG.map(([, w]) => `<col style="width:${w}px">`).join("")}</colgroup>
    <thead><tr>${COLS_PROG.map(([t], i) => i === 0 ? `<th><input type="checkbox" ${todas ? "checked" : ""} onclick="selecionarTodas()" aria-label="Selecionar todas"></th>` : `<th>${t}</th>`).join("")}</tr></thead>
    <tbody>${linhas.map(a => `<tr class="${s.has(a.id) ? "sel" : ""}" onclick="dialogoAtividadeTablet('${a.id}')">
      <td><input type="checkbox" ${s.has(a.id) ? "checked" : ""} onclick="alternarSel('${a.id}', event)" aria-label="Selecionar"></td>
      <td class="cod">${esc(a.codigo)}</td><td>${linkProjeto(a)}</td><td><div class="desc">${esc(a.descricao)}</div>${seloComentarios(a.id)}</td>
      <td>${a.pendencia ? `<div class="desc">${esc(a.pendencia)}</div>` : "—"}</td>
      ${td(esc(a.disciplina || ""))}${td(esc(a.area || ""))}${td(esc(a.cwp || ""))}${td(esc(a.encarregadoNome || "—"))}${td(esc(a.supervisorNome || "—"))}
      <td style="${a.alertas.includes("INICIO_ATRASADO") ? `color:${COR_ALERTA}` : ""}">${fmtDia(a.inicioPlanejado)}</td>
      <td style="${a.alertas.includes("ATRASADA") ? `color:${COR_ATRASO};font-weight:600` : ""}">${fmtDia(a.terminoPlanejado)}</td>
      ${td(a.quantidadePrevista > 0 ? num(a.quantidadePrevista, 2) : "—")}${td(esc(a.unidade || ""))}${td(a.hh == null ? "—" : num(a.hh, 1))}
      <td>${barraProgresso(a.percentualConcluido)}</td>${td(a.efetivoPrevisto > 0 ? a.efetivoPrevisto : "—")}<td>${stChip(a.status)}</td>
      <td><div class="desc">${esc(a.observacoes || "—")}</div></td><td>${iconeAlerta(a.alertas)}</td></tr>`).join("")}
    </tbody></table></div>`;
}

// ---- Kanban (uma coluna por status, cartões como CartaoKanban)
function kanbanProg(linhas) {
  return `<div class="kanban">${ORDEM_ST.map(st => {
    const itens = linhas.filter(a => a.status === st);
    return `<div class="kb-col"><div class="kb-cab">${stChip(st)}<b>${itens.length}</b></div><div class="kb-lista">${itens.map(a => `
      <div class="kb-card" onclick="dialogoAtividadeTablet('${a.id}')">
        <div class="kb-topo"><b>${esc(a.codigo)}</b><span class="espaco"></span>${iconeAlerta(a.alertas)}</div>
        <div class="kb-desc">${esc(a.descricao)}</div>${seloComentarios(a.id)}
        <div>${linkProjeto(a)}</div>
        <div class="mudo">${esc([a.encarregadoNome, a.area].filter(Boolean).join(" • ") || "Sem encarregado")}</div>
        <div style="color:${a.alertas.includes("ATRASADA") ? COR_ATRASO : "var(--muted)"}">${curtaDia(a.inicioPlanejado)} → ${curtaDia(a.terminoPlanejado)}</div>
        ${a.pendencia ? `<div class="kb-pend"><b>Obs.:</b> ${esc(a.pendencia)}</div>` : ""}
        ${a.observacoes ? `<div class="mudo" style="font-size:13px">${esc(a.observacoes)}</div>` : ""}
        ${barraProgresso(a.percentualConcluido)}
      </div>`).join("")}</div></div>`;
  }).join("")}</div>`;
}

// ---- Atividade do tablet: detalhes (como o FormAtividade) e inclusão na programação da semana
function dialogoAtividadeTablet(id, soVer) {
  const a = linhasProg().find(x => x.id === id) || atividadesTablet().find(x => x.id === id); if (!a) return;
  if (!soVer && podeEditarAtv(a)) return dialogoEditarAtividadeTablet(a);
  const c = (r, v) => `<div class="campo-l"><span>${r}</span><b>${v === "" || v == null ? "—" : v}</b></div>`;
  const P = semanaDeTrabalho(), iSem = P ? P.linhas.findIndex(l => l.id === a.id) : -1, naSemana = iSem >= 0;
  const progSem = naSemana ? P.linhas[iSem].prog.map((v, d) => Number(v) ? `${DIAS[d]} ${num(Number(v), 2)}` : "").filter(Boolean) : [];
  const totSem = naSemana ? somar(P.linhas[iSem].prog) : 0;
  dialogo(`${esc(a.codigo)} · ${esc(a.descricao)}`, `
    <div class="secao">Identificação</div>
    <div class="duas">${c("ID cronograma (EDT)", esc(a.edt))}${c("Projeto / desenho", esc(a.projetoCodigo))}</div>
    <div class="duas">${c("Disciplina", esc(a.disciplina))}${c("Área / ativo", esc(a.area))}</div>
    <div class="duas">${c("CWP", esc(a.cwp))}${c("Status", stChip(a.status))}</div>
    <div class="secao">Responsáveis</div>
    <div class="duas">${c("Encarregado", esc(a.encarregadoNome))}${c("Supervisor", esc(a.supervisorNome))}</div>
    <div class="secao">Prazo e quantidades</div>
    <div class="duas">${c("Início", fmtDia(a.inicioPlanejado))}${c("Término", fmtDia(a.terminoPlanejado))}</div>
    <div class="duas">${c("Programado na semana", progSem.length ? `${esc(progSem.join(" • "))} (total ${num(totSem, 2)} ${esc(a.unidade || "")})` : "")}${c("HH necessária", a.hh == null ? "" : num(a.hh, 1))}</div>
    <div class="duas">${c("Efetivo previsto", a.efetivoPrevisto > 0 ? a.efetivoPrevisto : "")}${c("Prioridade", a.prioridade ?? "")}</div>
    <div class="secao">Avanço</div>${barraProgresso(a.percentualConcluido)}
    ${a.pendencia ? `<div class="secao">Observações da Semanal</div><p>${esc(a.pendencia)}</p>` : ""}
    ${a.observacoes ? `<div class="secao">Observações</div><p>${esc(a.observacoes)}</p>` : ""}
    <p class="mudo">${podeEditarAtv(a) ? "" : "Só o administrador edita atividades. Você lança o avanço (REAL) e as pendências na Semanal."}</p>`, [
    ...(a.projetoId ? [{ texto: "Abrir projeto", acao: () => { setTimeout(() => dialogoProjeto(a.projetoId), 0); } }] : []),
    ...(naSemana && ehGerente() ? [{ texto: "Programar dias", acao: () => { setTimeout(() => dialogoAtividade(iSem), 0); } }] : []),
    { texto: "Fechar" },
    ...(P && !naSemana && ehGerente() ? [{ texto: "Incluir na programação da semana", classe: "primario", acao: () => { setTimeout(() => incluirNaSemana([a]), 0); } }] : [])
  ]);
}
/** Formulário completo da atividade do tablet (como o FormAtividade do app). A edição vai para o tablet na sincronização. */
function dialogoEditarAtividadeTablet(a) {
  const P = semanaDeTrabalho(), iSem = P ? P.linhas.findIndex(l => l.id === a.id) : -1, l = iSem >= 0 ? P.linhas[iSem] : null;
  const ativo = (x, atual) => x.ativo !== 0 && x.ativo !== false || x.id === atual;
  const sel = (id, rot, lista, atual, txt, vazio, extra = "") => `<label>${rot}<select id="${id}" ${extra}><option value="">${vazio}</option>${lista.map(x => `<option value="${esc(x.id)}" ${x.id === atual ? "selected" : ""}>${esc(txt(x))}</option>`).join("")}</select></label>`;
  const inp = (id, rot, v, extra = "") => `<label>${rot}<input id="${id}" value="${esc(v ?? "")}" ${extra}></label>`;
  // Início/término não são digitados: saem dos dias programados (outras semanas + os marcados aqui).
  const P0 = P, ini0 = P0?.inicio ? diaDe(P0.inicio) : null;
  estado.prazoEdicao = { outras: (diasProgramadosPorAtv()[a.id] || []).filter(x => ini0 == null || x < ini0 || x > ini0 + 6), ini0, a };
  const dt = (id, rot, d) => `<label>${rot}<input id="${id}" type="date" value="${d != null ? isoDia(d) : ""}" readonly disabled class="calc"></label>`;
  const pend = { pendencia: a.pendencia || "", responsavel: a.responsavelTratativa || "", data_retirada: a.dataRetirada != null ? isoDia(a.dataRetirada) : "", status: a.statusPendencia || "" };
  // Fora da Semanal: os dias ficam guardados no cadastro e vão junto quando a atividade for puxada para esta semana.
  const lp = { prog: l ? [...l.prog] : (P && progGuardado(a.id, P)) || vazio7(), und: a.unidade };
  const comDias = !!P;
  const foraDaSemana = P && !l && a._paraSemana == null;
  const nomeEnc = x => x.nome || x.encarregado?.nome || "";
  const ix = T("indices_produtividade").filter(x => ativo(x, a.indiceId));
  dialogo(a._nova ? "Nova atividade" : `${esc(a.codigo)} — editar atividade`, `
    <div class="secao">Identificação</div>
    ${sel("eProj", "Número / código do projeto", T("projetos"), a.projetoId, x => `${x.codigo} — ${x.titulo || ""}`, "Sem projeto")}
    <label>Descrição da atividade *<textarea id="eDesc" rows="2">${esc(a.descricao)}</textarea></label>
    <div class="duas">${inp("eDis", "Disciplina", a.disciplina, `list="dl-disciplina"`)}${inp("eArea", "Ativo / área / localização", a.area, `list="dl-ativo"`)}</div>
    <div class="duas">${inp("eCwp", "CWP / pacote", a.cwp)}${inp("eEdt", "EDT / ID cronograma", a.edt)}</div>
    <div class="duas">${inp("eTipo", "Tipo de atividade", a.tipo, `list="dl-tipo" onchange="tipoMudou('eTipo','eUnd')"`)}${inp("eUnd", "Unidade", a.unidade, `list="dl-und"`)}</div>
    <div class="secao">Responsáveis</div>
    <div class="duas">${sel("eEnc", "Encarregado", cadastroEscolha("encarregados").filter(x => ativo(x, a.encarregadoId)), a.encarregadoId, nomeEnc, "—", `onchange="encarregadoMudou('eEnc','eSup')"`)}${sel("eSup", "Supervisor", cadastroEscolha("supervisores").filter(x => ativo(x, a.supervisorId)), a.supervisorId, x => x.nome, "—")}</div>
    <div class="secao">Planejamento</div>
    <div class="duas">${dt("eIni", "Início planejado", a.inicioPlanejado)}${dt("eFim", "Término planejado", a.terminoPlanejado)}</div>
    <p class="mudo" style="margin:-4px 0 8px;font-size:13px">Início e término vêm dos dias com quantidade programada (SEG a DOM, em todas as semanas).</p>
    <div class="duas"><label>Prioridade<select id="ePrio">${[[1, "Alta"], [2, "Média"], [3, "Baixa"]].map(([v, t]) => `<option value="${v}" ${Number(a.prioridade || 2) === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>${inp("eEfet", "Efetivo previsto (pessoas)", a.efetivoPrevisto > 0 ? a.efetivoPrevisto : "", `inputmode="numeric"`)}</div>
    ${sel("eInd", "Índice de produtividade aplicado", ix, a.indiceId, x => `${x.codigo || ""} — ${x.descricao || ""} (${num(Number(x.valor) || 0, 4)} ${x.tipo === "UNIDADE_POR_HH" ? `${x.unidade || ""}/HH` : `HH/${x.unidade || ""}`})`, ix.length ? "Sem índice" : "Nenhum índice cadastrado")}
    <div class="duas">${inp("ePond", "Ponderação do serviço (%)", String(a.ponderacao ?? 100).replace(".", ","), `inputmode="decimal"`)}<span></span></div>
    ${comDias ? camposDias(lp) + `<p class="mudo" style="margin:6px 0 0;font-size:13px">A quantidade prevista é a soma dos dias programados. O avanço segue o realizado da Semanal sobre esse total.${foraDaSemana ? " A atividade fica na Tabela: ela só entra na Semanal (com estes dias) quando você puxar em Adicionar atividades ou \"+ atividades\" no resumo." : ""}</p>`
      : `<p class="mudo">Crie a programação da semana (Semanal › Nova programação) para programar os dias desta atividade.</p>`}
    <div class="secao">Status</div>
    <label>Status<select id="eSt">${Object.entries(STATUS_ATV).map(([k, t]) => `<option value="${k}" ${k === a.status ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    ${camposPendencia(pend, "Observações da Semanal")}
    <div class="secao">Observações e restrições</div>
    <label>Observações, restrições, interferências<textarea id="eObs" rows="3">${esc(a.observacoes)}</textarea></label>
    ${["disciplina", "ativo", "tipo", "und"].map(opcoesDe).join("")}
    <p class="mudo">A alteração vai para o tablet na próxima sincronização.</p>`, [
    ...(a.projetoId ? [{ texto: "Abrir projeto", acao: () => { setTimeout(() => dialogoProjeto(a.projetoId), 0); } }] : []),
    ...(!a._nova && !ehTecnico() ? [{ texto: "Excluir", classe: "perigo", acao: () => { excluirAtividadeWeb(a); } }] : []),
    { texto: "Cancelar" },
    ...(P && !l && !a._nova ? [{ texto: "Incluir na semana", acao: () => { setTimeout(() => incluirNaSemana([a]), 0); } }] : []),
    { texto: a._nova ? "Adicionar" : "Salvar", classe: "primario", acao: () => salvarAtividadeTablet(a, l, lp) }
  ]);
}
/** Dias marcados agora no formulário + os das outras semanas -> início e término. */
function prazoDoFormulario() {
  const pe = estado.prazoEdicao; if (!pe) return null;
  const dias = [...pe.outras];
  if (pe.ini0 != null && document.querySelector(".dias-prog"))
    for (let d = 0; d < 7; d++) if (document.querySelector(`.dia-prog[data-d="${d}"]`)?.classList.contains("sel") && Number(val("fDia" + d).replace(",", ".")) > 0) dias.push(pe.ini0 + d);
  return dias.length ? { ini: Math.min(...dias), fim: Math.max(...dias) } : { ini: pe.a.inicioPlanejado, fim: pe.a.terminoPlanejado };
}
function atualizarPrazoForm() {
  const ei = document.getElementById("eIni"), ef = document.getElementById("eFim"), p = prazoDoFormulario();
  if (!ei || !ef || !p) return;
  ei.value = p.ini != null ? isoDia(p.ini) : ""; ef.value = p.fim != null ? isoDia(p.fim) : "";
}
function salvarAtividadeTablet(a, l, lp) {
  const desc = val("eDesc").trim();
  if (!desc) { aviso("Informe a descrição da atividade."); return false; }
  const pz = prazoDoFormulario() || { ini: a.inicioPlanejado, fim: a.terminoPlanejado }, ini = pz.ini, fim = pz.fim;
  const pond = Number(val("ePond").replace(",", "."));
  if (!(pond > 0 && pond <= 100)) { aviso("A ponderação deve ser de 1 a 100%."); return false; }
  const efet = val("eEfet").trim() ? parseInt(val("eEfet"), 10) : 0;
  if (!(efet >= 0)) { aviso("Efetivo previsto inválido."); return false; }
  let qtd = a.quantidadePrevista;
  const P = semanaDeTrabalho();
  if (a._nova && !(Number(a.seq) > 0)) a.seq = maiorSeqConhecido() + 1;
  if (P && document.querySelector(".dias-prog")) {
    for (let d = 0; d < 7; d++) if (document.querySelector(`.dia-prog[data-d="${d}"]`)?.classList.contains("sel") && !(Number(val("fDia" + d).replace(",", ".")) > 0)) { aviso("Informe a quantidade de cada dia marcado."); return false; }
    lerDias(lp);
    // Quantidade prevista = programado desta semana + o das outras semanas.
    const outras = programacoes().filter(p => p.id !== P.id).reduce((t, p) => t + somar((p.dados?.linhas || []).find(x => x.id === a.id)?.prog), 0);
    const s = somar(lp.prog) + outras; if (s > 0) qtd = s;
  }
  const pend = { responsavel: a.responsavelTratativa || "", data_retirada: a.dataRetirada != null ? isoDia(a.dataRetirada) : "", status: a.statusPendencia || "" }; lerPendencia(pend);
  { const ok = tipoPermitido(val("eDis").trim(), val("eTipo")); if (ok === null) return avisoTipoRecusado(val("eDis").trim(), val("eTipo").trim()); document.getElementById("eTipo").value = ok; }
  const st = val("eSt") || a.status;
  const novo = { descricao: desc, projetoId: val("eProj") || null, disciplina: val("eDis").trim(), area: val("eArea").trim(), cwp: val("eCwp").trim(), edt: val("eEdt").trim().toUpperCase(),
    tipo: val("eTipo").trim(), unidade: val("eUnd").trim(), encarregadoId: val("eEnc") || null, supervisorId: val("eSup") || null, indiceId: val("eInd") || null,
    inicioPlanejado: ini, terminoPlanejado: fim, prioridade: Number(val("ePrio")) || 2, efetivoPrevisto: efet, quantidadePrevista: qtd, ponderacao: pond,
    status: st, observacoes: val("eObs").trim(), pendencia: pend.pendencia, responsavelTratativa: pend.responsavel, statusPendencia: pend.status,
    dataRetirada: pend.data_retirada ? diaDe(pend.data_retirada) : null };
  if (st === "CONCLUIDA") novo.percentualConcluido = 100;
  const campos = {}, padrao = { prioridade: 2, ponderacao: 100, efetivoPrevisto: 0, quantidadePrevista: 0 };
  for (const [k, v] of Object.entries(novo)) if (a._nova || String(v ?? "") !== String(a[k] ?? padrao[k] ?? "")) campos[k] = v;
  // Atividade nova: o registro leva tudo e o número; o tablet cria a atividade ao sincronizar, esteja ou não numa programação.
  if (a._nova) Object.assign(campos, { _nova: true, seq: a.seq });
  // Fora da Semanal: guarda os dias no cadastro (entram na semana só quando a atividade for puxada).
  if (P && !l && a._paraSemana == null && document.querySelector(".dias-prog")) {
    const antes = progGuardado(a.id, P) || vazio7();
    if (JSON.stringify(lp.prog) !== JSON.stringify(antes)) Object.assign(campos, { prog: lp.prog, progSemana: diaDe(P.inicio) });
  }
  const progMudou = l ? JSON.stringify(lp.prog) !== JSON.stringify(l.prog) : !!campos.prog;
  if (!Object.keys(campos).length && !progMudou) { aviso("Nada foi alterado."); return; }
  if (!naMinhaDisc(novo.disciplina) && !ehAdmin() && !criadaPorMim(a)) { aviso("Você só pode deixar a atividade numa disciplina liberada para a sua conta."); return false; }
  // A programação pode ter sido recarregada (salvamento automático) com o formulário aberto: pega a linha atual.
  if (l) l = semanaDeTrabalho()?.linhas.find(x => x.id === a.id) || l;
  // Só entra na semana a nova criada em "Adicionar atividades": embaixo do resumo escolhido (ou no fim).
  if (!l && a._nova && a._paraSemana != null && P) {
    const nl = { ...linhaDeAtividade(a), seq: a.seq }, r = a._paraSemana;
    if (r >= 0 && P.linhas[r]?.t === "r") P.linhas.splice(fimDoGrupo(P.linhas, r), 0, nl); else P.linhas.push(nl);
    estado.ordem = "manual";
    l = nl;
  }
  if (l) {
    // A linha da semana também muda, para o tablet não voltar os valores antigos ao aplicar a programação.
    const pj = mapa(T("projetos")), en = mapa(cadastroEscolha("encarregados")), sp = mapa(cadastroEscolha("supervisores"));
    Object.assign(l, { atividade: desc, edt: novo.edt, und: novo.unidade, desenho: pj[novo.projetoId]?.codigo || "", ativo: novo.area, disciplina: novo.disciplina, tipo: novo.tipo,
      encarregado: en[novo.encarregadoId]?.nome || "", supervisor: sp[novo.supervisorId]?.nome || "", pendencia: pend.pendencia, responsavel: pend.responsavel,
      data_retirada: pend.data_retirada, status: pend.status, prog: lp.prog });
  }
  enviarEdicao(a, campos, !!l);
}
async function enviarEdicao(a, campos, naSemana) {
  if (Object.keys(campos).length) {
    const { error } = await sb.from("edicoes_atividade").insert({ atividade_id: a.id, campos, usuario_id: estado.perfil?.id });
    if (error) {
      const falta = /edicoes_atividade|does not exist|schema cache/i.test(error.message || "");
      aviso(falta ? "Falta atualizar o banco: rode o arquivo edicao-atividades.sql no SQL Editor do Supabase (projeto mfjfitzmjfvqwqsiglmw)." : traduzir(error.message));
      if (naSemana) alterou();
      return;
    }
    (estado.dados.edicoes = estado.dados.edicoes || []).push({ atividade_id: a.id, campos, usuario_id: meuId(), editado_em: new Date().toISOString() });
  }
  if (naSemana) alterou(); else desenhar();
  aviso(a._nova && !naSemana ? "Atividade criada na Tabela (fora da programação). Para programar, puxe para a Semanal em Adicionar atividades."
    : "Atividade salva. O tablet recebe na próxima sincronização.");
}
/**
 * Atividade que só existe nas linhas da programação (criada no web antes desta versão): grava o cadastro dela,
 * para continuar na Tabela quando for retirada da Semanal.
 */
async function guardarCadastroDaLinha(l) {
  if (!l || l.t !== "a" || !l.id) return;
  if (T("atividades").some(a => a.id === l.id) || cadastroWeb().criadas.has(l.id)) return;
  const a = atividadesTablet().find(x => x.id === l.id);
  const campos = { _nova: true, seq: Number(a?.seq || l.seq) || maiorSeqConhecido() + 1, descricao: l.atividade || a?.descricao || "", disciplina: l.disciplina || "", area: l.ativo || "",
    cwp: a?.cwp || "", edt: l.edt || "", tipo: l.tipo || "", unidade: l.und || a?.unidade || "", projetoId: a?.projetoId || null, encarregadoId: a?.encarregadoId || null, supervisorId: a?.supervisorId || null,
    indiceId: a?.indiceId || null, inicioPlanejado: a?.inicioPlanejado ?? hojeDia(), terminoPlanejado: a?.terminoPlanejado ?? hojeDia(), prioridade: a?.prioridade || 2,
    efetivoPrevisto: a?.efetivoPrevisto || 0, quantidadePrevista: a?.quantidadePrevista || 0, ponderacao: a?.ponderacao || 100, status: a?.status || "PROGRAMADA", observacoes: a?.observacoes || "",
    pendencia: l.pendencia || "", responsavelTratativa: l.responsavel || "", statusPendencia: l.status || "", dataRetirada: l.data_retirada ? diaDe(l.data_retirada) : null };
  const { error } = await sb.from("edicoes_atividade").insert({ atividade_id: l.id, campos, usuario_id: estado.perfil?.id });
  if (!error) (estado.dados.edicoes = estado.dados.edicoes || []).push({ atividade_id: l.id, campos, usuario_id: meuId(), editado_em: new Date().toISOString() });
}
/** Excluir de vez: só pela Tabela. Sai da Tabela, desta programação e, no tablet, de tudo na próxima sincronização. */
async function excluirAtividadeWeb(a) {
  if (tecnicoNaoExclui()) return false;
  if (!TECNICO_APAGA_POSTADA && ehTecnico() && programacoes().some(p => (p.dados?.linhas || []).some(l => l.t === "a" && l.id === a.id && !l.rascunho)))
    return aviso("Esta atividade já está numa programação postada: só o administrador pode excluí-la."), false;
  if (!confirm(`Excluir a atividade ${a.codigo || ""} "${a.descricao || ""}"?\n\nEla sai da Tabela e das programações. O tablet apaga na próxima sincronização.`)) return false;
  const { error } = await sb.from("edicoes_atividade").insert({ atividade_id: a.id, campos: { _excluida: true }, usuario_id: estado.perfil?.id });
  if (error) { aviso(traduzir(error.message)); return false; }
  (estado.dados.edicoes = estado.dados.edicoes || []).push({ atividade_id: a.id, campos: { _excluida: true }, usuario_id: meuId(), editado_em: new Date().toISOString() });
  const P = semanaDeTrabalho(), i = P ? P.linhas.findIndex(x => x.t === "a" && x.id === a.id) : -1;
  if (i >= 0) { P.linhas.splice(i, 1); alterou(); } else desenhar();
  aviso("Atividade excluída.");
}
/** Linha da programação semanal a partir da atividade do tablet (mesmo id, para o tablet reconhecer). */
function linhaDeAtividade(a) {
  return { t: "a", id: a.id, ...(Number(a.seq) > 0 ? { seq: Number(a.seq) } : {}), edt: a.edt || "", desenho: a.projetoCodigo || "", ativo: a.area || "", disciplina: a.disciplina || "", tipo: a.tipo || "", atividade: a.descricao || "",
    und: a.unidade || "", supervisor: a.supervisorNome || "", encarregado: a.encarregadoNome || "",
    // Pendências / impactos são de cada semana: a atividade entra na semana sem a pendência de outra semana.
    pendencia: "", responsavel: "", data_retirada: "", status: "", previsto: Number(a.quantidadePrevista) || 0,
    avanco: Number(a.percentualConcluido) || 0, prog: vazio7(), real: vazio7() };
}
function incluirNaSemana(lista) {
  const P = semanaDeTrabalho();
  if (!P) { aviso("Crie a programação da semana primeiro (Semanal › Nova programação)."); return; }
  const ja = new Set(P.linhas.map(l => l.id)), novas = lista.filter(a => !ja.has(a.id));
  if (!novas.length) { aviso("As atividades já estão nesta programação."); return; }
  const colocar = r => {
    const linhas = novas.map(a => ({ ...linhaDeAtividade(a), prog: progGuardado(a.id, P) || vazio7() }));
    if (r >= 0 && P.linhas[r]?.t === "r") { P.linhas.splice(fimDoGrupo(P.linhas, r), 0, ...linhas); estado.ordem = "manual"; } else P.linhas.push(...linhas);
    alterou(false);
    aviso(`${novas.length} atividade(s) incluída(s) na programação ${rotuloSemana(P)}${r >= 0 ? ` embaixo de "${P.linhas[r].titulo}"` : ""}.`);
  };
  // Escolhe embaixo de qual tarefa resumo as atividades entram (só os resumos que a conta enxerga).
  const dentro = escopoDisc(P.linhas, true), resumos = P.linhas.map((l, k) => ({ l, k })).filter(x => x.l.t === "r" && dentro.has(x.k));
  if (!resumos.length) { colocar(-1); return; }
  const recuo = n => "\u00a0\u00a0\u00a0".repeat(Math.max(0, (Number(n) || 1) - 1));
  dialogo(`Incluir ${novas.length} atividade(s) na programação`, `
    <label>Entram embaixo da tarefa resumo<select id="fAbaixoInc">${resumos.map(({ l, k }) => `<option value="${k}">${recuo(l.nivel)}${esc([l.cod, l.titulo].filter(Boolean).join(" • "))}</option>`).join("")}<option value="-1">Fim da programação (sem resumo)</option></select></label>
    <p class="mudo" style="margin:8px 0 0;font-size:13px">${novas.map(a => esc(a.descricao || a.id)).slice(0, 5).join("<br>")}${novas.length > 5 ? `<br>… e mais ${novas.length - 5}` : ""}</p>`, [
    { texto: "Cancelar" },
    { texto: "Incluir", classe: "primario", acao: () => { colocar(Number(val("fAbaixoInc"))); desenhar(); } }
  ]);
}
function incluirSelecionadas() { const s = selProg(); incluirNaSemana(atividadesTablet().filter(a => s.has(a.id))); estado.selProg = new Set(); desenhar(); }

/**
 * "Nova atividade": a atividade é cadastrada na Tabela e chega ao tablet na sincronização.
 * Só entra numa programação quando for puxada para a Semanal (Adicionar atividades / "+ atividades" no resumo).
 */
async function novaAtividadeProg() {
  fecharMenus();
  novaAtividadeCompleta();
}

function exportarTabelaProg(pdf, soSelecao = false) {
  fecharMenus();
  const s = selProg(), l = linhasProg().filter(a => !soSelecao || s.has(a.id));
  const cab = ["WBS", "EDT", "Projeto", "Descrição", "Disciplina", "Área", "CWP", "Encarregado", "Supervisor", "Início", "Término", "Qtd", "Un", "HH nec.", "Avanço %", "Efetivo", "Status", "Prioridade", "Obs. da Semanal", "Observações"];
  const linhas = l.map(a => [a.codigo, a.edt || "", a.projetoCodigo, a.descricao, a.disciplina || "", a.area || "", a.cwp || "", a.encarregadoNome, a.supervisorNome,
    fmtDia(a.inicioPlanejado), fmtDia(a.terminoPlanejado), Number(a.quantidadePrevista) || 0, a.unidade || "", a.hh == null ? "" : Number(a.hh.toFixed(1)),
    Number(a.percentualConcluido) || 0, Number(a.efetivoPrevisto) || 0, STATUS_ATV[a.status] || a.status, a.prioridade ?? "", a.pendencia || "", a.observacoes || ""]);
  const nome = `Programacao_${hoje()}`;
  if (!pdf) {
    if (!window.XLSX) { aviso("A biblioteca do Excel não carregou. Verifique a internet."); return; }
    const ws = XLSX.utils.aoa_to_sheet([cab, ...linhas]);
    ws["!cols"] = [10, 12, 18, 50, 14, 16, 10, 22, 22, 12, 12, 10, 6, 10, 10, 9, 20, 10, 40, 16, 40].map(w => ({ wch: w }));
    cab.forEach((_, i) => { const c = ws[XLSX.utils.encode_cell({ r: 0, c: i })]; if (c) c.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "0149D1" } }, alignment: { wrapText: true, vertical: "center" } }; });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Programação"); XLSX.writeFile(wb, nome + ".xlsx");
  } else {
    if (!window.jspdf) { aviso("A biblioteca do PDF não carregou. Verifique a internet."); return; }
    const doc = new jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a3" });
    doc.setFontSize(14); doc.text(`Programação • ${l.length} atividade(s)`, 10, 12);
    doc.autoTable({ head: [cab.slice(0, 18)], body: linhas.map(x => x.slice(0, 18).map(v => typeof v === "number" ? num(v, 1) : v)), startY: 18, styles: { fontSize: 7, cellPadding: 1.2 },
      headStyles: { fillColor: [1, 73, 209] }, margin: { left: 8, right: 8 } });
    doc.save(nome + ".pdf");
  }
}
function buscar(chave, el, fn) { (estado.busca = estado.busca || {})[chave] = el.value; document.getElementById("lista").innerHTML = window[fn](); }
const busca = k => (estado.busca?.[k] || "").trim().toLowerCase();
const contem = (t, ...c) => !t || c.some(x => String(x ?? "").toLowerCase().includes(t));

function baixarCsv(nome, cab, linhas) {
  const csv = "﻿" + [cab, ...linhas].map(l => l.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = nome; a.click();
}
const nBR = v => String(Number(v) || 0).replace(".", ",");
function apontamentosVisiveis() {
  const at = mapa(atividadesTablet()), t = busca("prod");
  return T("registros_producao").map(r => ({ ...r, a: at[r.atividadeId] })).filter(r => contem(t, r.a?.codigo, r.a?.descricao, r.a?.projetoCodigo, r.observacao, fmtDia(r.data)))
    .sort((x, y) => y.data - x.data || String(x.a?.codigo).localeCompare(String(y.a?.codigo)));
}
function telaApontamentosTablet() {
  return `<div class="barra-filtro"><input class="pesquisa" placeholder="Atividade, projeto, data ou observação…" value="${esc(estado.busca?.prod || "")}" oninput="buscar('prod', this, 'listaApontamentosTablet')">
      <button onclick="exportarApontamentosTablet()">Exportar planilha (CSV)</button></div><div id="lista">${listaApontamentosTablet()}</div>`;
}
function listaApontamentosTablet() {
  const l = apontamentosVisiveis();
  if (!l.length) return vazio("Nenhum apontamento", "Não há apontamentos para este filtro.");
  const hh = l.reduce((s, r) => s + (Number(r.hhConsumidas) || 0), 0);
  return `<div class="mudo" style="margin:0 4px 8px">${l.length} apontamento(s) • ${num(hh, 1)} HH consumidas</div><div class="cartao sem-pad"><div class="tabela"><table><thead><tr><th>Data</th><th>Atividade</th><th>Projeto</th><th class="n">Quantidade</th><th class="n">HH</th><th class="n">Efetivo</th><th>Observação</th></tr></thead><tbody>
    ${l.slice(0, 1000).map(r => `<tr><td>${fmtDia(r.data)}</td><td><b>${esc(r.a?.codigo)}</b> ${esc(r.a?.descricao)}</td><td>${esc(r.a?.projetoCodigo)}</td><td class="n">${num(r.quantidadeExecutada, 2)} ${esc(r.a?.unidade)}</td>
      <td class="n">${num(r.hhConsumidas, 1)}</td><td class="n">${num(r.efetivoReal, 0)}</td><td>${esc(r.observacao)}</td></tr>`).join("")}</tbody></table></div></div>`;
}
function exportarApontamentosTablet() {
  baixarCsv(`vertice_apontamentos_${hoje()}.csv`, ["Data", "Atividade", "Descrição", "Projeto", "Quantidade", "Unidade", "HH", "Efetivo", "Observação"],
    apontamentosVisiveis().map(r => [fmtDia(r.data), r.a?.codigo, r.a?.descricao, r.a?.projetoCodigo, nBR(r.quantidadeExecutada), r.a?.unidade, nBR(r.hhConsumidas), r.efetivoReal, r.observacao]));
}
