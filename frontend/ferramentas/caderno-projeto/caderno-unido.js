// ------------------------------------------------------------------ Caderno de Projeto (pedido do MARLON, 04/12/2026)
// O menu da Programação tem um item só, "Caderno de Projeto", com as abas Caderno, Lista de cabos, Lista de infra e
// Montagem da programação. A aba "Projetos" (documentos por disciplina e pastas do tablet) foi retirada em 16/12/2026:
// "deixe somente o caderno". O item do menu continua com a chave "projetos" (permissões e Início usam essa chave) e
// abre direto o Caderno. SUB_ABAS esconde as outras abas do menu lateral e o menu marca "Caderno de Projeto".
const CDP_ABAS = [["caderno", "Caderno"], ["cabos", "Lista de cabos"], ["infra", "Lista de infra"], ["cdpmont", "Montagem da programação"]];
{
  const m = MENU.find(x => x[0] === "projetos"); if (m) m[1] = "Caderno de Projeto";
  ROTULO_CURTO["Caderno de Projeto"] = "Caderno";
  ["caderno", "cabos", "infra", "cdpmont"].forEach(k => { SUB_ABAS[k] = "projetos"; });
  ICONES.projetos = ICONES.caderno;
  ["caderno", "cabos", "infra", "cdpmont"].forEach(k => {
    const orig = TELAS[k];
    TELAS[k] = () => {
      const t = k === "caderno" ? cdpTelaCaderno() : orig();
      return { ...t, titulo: "Caderno de Projeto", sub: t.sub || t.titulo, html: abasPagina(CDP_ABAS, k, "trocarAba") + (t.html || "") };
    };
  });
  TELAS.projetos = TELAS.caderno;
}

// ------------------------------------------------------------------ Aba Caderno: todos os projetos do sistema + páginas do tablet (04/12/2026)
// "Essa parte não é só para ler os projetos do tablet: todo projeto que tenho deve aparecer aqui" (MARLON). A aba mostra
// todos os PDFs de Projetos (de todos os tablets, para o administrador, e os enviados pelo web), cada um com "Marcar
// projeto", e embaixo as páginas pintadas no tablet, como antes. A busca do filtro do topo vale para os dois.
let CDP_DOCS = [];
/** Documentos de Projetos de todas as contas que a pessoa enxerga, sem repetir o mesmo código. */
function cdpTodosDocs() {
  const vistos = new Set(), out = [], juntar = () => documentosAgrupados().forEach(g => { const k = chaveDesenho(g.codigo); if (!k || vistos.has(k)) return; vistos.add(k); out.push(g); });
  juntar();
  if (ehAdmin()) { const orig = estado.tablet; try { for (const t of tablets()) { if (t === orig) continue; estado.tablet = t; juntar(); } } finally { estado.tablet = orig; } }
  return out.sort((a, b) => a.codigo.localeCompare(b.codigo));
}
function cdpTelaCaderno() {
  const f = filtrar(), b = (estado.filtros?.busca || "").trim().toLowerCase();
  const casa = g => !b || [g.codigo, g.titulo, ...g.revs.map(r => r.nome)].some(c => String(c || "").toLowerCase().includes(b));
  const todos = cdpTodosDocs(); CDP_DOCS = todos.filter(casa);
  const MAX = 120, mostra = CDP_DOCS.slice(0, MAX), d = discDocInfo;
  const cartoes = mostra.map((g, i) => { const pg = paginasDoProjeto(g.codigo)[0], x = d(g.disc), url = pg && estado.dados.urls?.[pg.imagem];
    return `<div class="cartao-proj cdp-doc" role="button" tabindex="0" onclick="cdpMarcarDoc(${i})" onkeydown="if(event.key==='Enter')cdpMarcarDoc(${i})" title="Abrir para marcar, achar tag e marcar serviço">
      <div class="mini">${url ? `<img loading="lazy" src="${url}" alt="">` : `<div class="sem">${ic("pdf")}<span>Rev. ${esc(g.atual.rev)}${g.atual.paginas ? ` · ${g.atual.paginas} pág.` : ""}</span></div>`}</div>
      <div class="info"><b>${esc(nomeDocRev(g.atual))}</b><span>${esc(g.titulo || g.atual.nome || "")}&nbsp;</span>
        <span><span class="doc-tag" style="--c:${esc(x.cor)}">${esc(x.cod || "—")}</span> ${g.atual.fonte === "web" ? "enviado pelo web" : "do tablet"}</span>
        <button class="primario cdp-bt-mini" onclick="event.stopPropagation();cdpMarcarDoc(${i})">✏️ Marcar projeto</button>${cdpPodeExcluir(g.atual) ? ` <button class="link" onclick="event.stopPropagation();excluirPdfWeb('${esc(g.atual.id.slice(2))}')">Excluir</button>` : ""}</div></div>`; }).join("");
  const projetos = `<div class="cdp-sec"><div class="cdp-sec-cab"><b>Projetos do sistema</b><span class="mudo">${CDP_DOCS.length}${b ? ` de ${todos.length}` : ""} projeto(s)${CDP_DOCS.length > MAX ? ` · mostrando ${MAX}, use a busca` : ""}</span></div>
    ${mostra.length ? `<div class="grade-proj">${cartoes}</div>` : `<div class="cartao vazio">${b ? "Nenhum projeto com esse texto." : "Nenhum projeto ainda. Use o botão Adicionar PDF."}</div>`}</div>`;
  const paginas = f.paginas.length ? `<div class="cdp-sec"><div class="cdp-sec-cab"><b>Páginas pintadas no tablet</b><span class="mudo">${f.paginas.length} no período</span></div>${abaPinturas(f.paginas, estado.dados.urls)}</div>` : "";
  const podeEnviar = (ehAdmin() && !ehCliente()) || estado.perfil?.papel === "tecnico";
  return { titulo: "Caderno de Projeto", sub: "Todos os projetos do sistema para marcar, achar tag e marcar serviço, e as páginas pintadas no tablet", html: projetos + paginas, filtros: true,
    acoes: podeEnviar ? `<button class="bt-pri" onclick="dialogoEnviarPdf()">${ic("mais")}Adicionar PDF</button>` : "" };
}
/** PDF enviado pelo web: quem enviou (ou o administrador) pode excluir. Os do tablet saem pelo tablet. */
const cdpPodeExcluir = f => f?.fonte === "web" && !ehCliente() && (ehAdmin() || f.dono === meuId());
function cdpMarcarDoc(i) { const g = CDP_DOCS[i]; if (g) marcarProjeto(g); }
