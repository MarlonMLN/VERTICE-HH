// ------------------------------------------------------------------ Ações Sala de Guerra (pedido do MARLON, 19/11/2026)
/**
 * Quadro de ações da sala de guerra da obra: cada ação tem o quê, responsável, prazo, prioridade, status, disciplina,
 * área/ativo e de onde veio (reunião diária, 6WLA, segurança…). Todas as contas abrem, inclusive a conta nova de
 * Produção; o cliente só olha. Três telas: Quadro (colunas por status), Lista (tabela com filtros) e Painel.
 * Banco: tabela sala_guerra (backend/supabase/sala-guerra.sql), um registro por ação com os campos em "dados".
 */
const SG_STATUS = ["A fazer", "Em andamento", "Aguardando terceiros", "Concluída", "Cancelada"];
const SG_COLUNAS = ["A fazer", "Em andamento", "Aguardando terceiros", "Concluída"];
const SG_COR_STATUS = { "A fazer": "#5B6B82", "Em andamento": "#1762FD", "Aguardando terceiros": "#EF8F00", "Concluída": "#2E7D32", "Cancelada": "#9AA5B1" };
const SG_PRIORIDADE = ["Alta", "Média", "Baixa"];
const SG_COR_PRIOR = { "Alta": "#C62828", "Média": "#E65100", "Baixa": "#2E7D32" };
/** Setores padrão com as cores do quadro que o MARLON usa (pedido de 25/11/2026). O administrador cria, renomeia e
 * troca as cores em "Setores"; a lista fica gravada no banco (sala_guerra, id "setores"). */
const SG_SETORES_PADRAO = [
  { nome: "Produção", cor: "#0078D4" }, { nome: "Planejamento", cor: "#038387" }, { nome: "Engenharia", cor: "#C7EFC7" },
  { nome: "Materiais", cor: "#373277" }, { nome: "Qualidade", cor: "#A4509E" }, { nome: "Almoxarifado/Compras", cor: "#C2F5F5" },
  { nome: "SESMT", cor: "#FFD5CF" }, { nome: "Logística", cor: "#76BDF2" }, { nome: "HH/RNP/Acabativas", cor: "#C9C9F5" }];
const sgSetores = () => { const s = (estado.dados?.sg || []).find(x => x.id === "setores")?.dados?.setores; return Array.isArray(s) && s.length ? s : SG_SETORES_PADRAO; };
/** Texto do selo: branco em cor escura; em cor clara, a mesma cor bem escurecida (como no quadro de referência). */
function sgTextoCor(hex) {
  const h = String(hex || "#888888").replace("#", ""), n = parseInt(h.length === 3 ? h.replace(/./g, c => c + c) : h, 16);
  const [r, g, b] = [n >> 16 & 255, n >> 8 & 255, n & 255], lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum < 0.62) return "#FFFFFF";
  const esc2 = v => Math.round(v * 0.38).toString(16).padStart(2, "0");
  return "#" + esc2(r) + esc2(g) + esc2(b);
}
function sgSetorSelo(nome) {
  if (!nome) return "";
  const s = sgSetores().find(x => x.nome === nome), cor = s?.cor || "#E3E7EC";
  return `<span class="sg-setor" style="background:${esc(cor)};color:${sgTextoCor(cor)}">${esc(nome)}</span>`;
}
const SG_ORIGENS = ["Reunião diária", "Sala de guerra", "6WLA / restrição", "Segurança", "Qualidade", "Cliente", "Suprimentos", "Engenharia", "Outro"];

// ---- Registro da ferramenta no Início e no menu (fica neste arquivo para não mexer nos outros)
ICONES_FERR.salaguerra = `<svg viewBox="0 0 24 24"><path d="M4 21V4"/><path d="M4 4h12l-2.5 4L16 12H4"/><path d="M14 17l2 2 4-4"/></svg>`;
ICONES.sgquadro = `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/></svg>`;
ICONES.sglista = `<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>`;
ICONES.sgpainel = `<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`;
FERRAMENTAS.splice(Math.max(0, FERRAMENTAS.findIndex(f => f.breve)), 0,
  { k: "salaguerra", nome: "Ações Sala de Guerra", desc: "Ações da reunião: o quê, quem, até quando e status, com produção, técnicos e cliente.", cor: "#C62828", fundo: "#FDECEC", telas: ["sgacoes", "sgpainel"] });
FERR_PAPEIS.salaguerra = ["admin", "gerente", "tecnico", "apropriador", "cliente", "producao", "qualidade", "medicao"];
// Uma entrada só para as ações, com a visualização Kanban ou Lista no topo (pedido do MARLON, 25/11/2026).
ICONES.sgacoes = ICONES.sgquadro;
MENU.push(["sgacoes", "Ações"], ["sgpainel", "Painel"]);
ROTULO_CURTO["Lista de ações"] = "Lista";
Object.assign(TELAS, { sgacoes: () => sgVisao() === "lista" ? telaSgLista() : sgVisao() === "planilha" ? telaSgPlanilha() : telaSgQuadro(), sgpainel: () => telaSgPainel() });
/** Visualização das ações: "kanban" (padrão) ou "lista"; fica lembrada neste navegador. */
function sgVisao() { if (!estado.sgVisao) { try { estado.sgVisao = localStorage.getItem("vertice_sg_visao") || "kanban"; } catch (e) { estado.sgVisao = "kanban"; } } return estado.sgVisao; }
function sgTrocarVisao(v) { estado.sgVisao = v; try { localStorage.setItem("vertice_sg_visao", v); } catch (e) {} desenhar(); }
const sgBotoesVisao = () => `<div class="sg-visao" role="group" aria-label="Visualização">${[["kanban", "▦ Kanban"], ["lista", "☰ Lista"], ["planilha", "▤ Planilha"]].map(([k, t]) =>
  `<button class="${sgVisao() === k ? "ativo" : ""}" onclick="sgTrocarVisao('${k}')" aria-pressed="${sgVisao() === k}">${t}</button>`).join("")}</div>`;

// ---- Dados
const sgAcoes = () => (estado.dados?.sg || []).filter(x => x.tipo === "acao");
const sgItem = id => (estado.dados?.sg || []).find(x => x.id === id);
const sgPodeEditar = () => podeEditarFerr("salaguerra");
const sgAberta = a => !["Concluída", "Cancelada"].includes(a.dados.status);
const sgPrazo = a => a.dados.reprog || a.dados.prazo || "";
const sgAtrasada = a => sgAberta(a) && !!sgPrazo(a) && sgPrazo(a) < hoje();
const sgNumero = a => a.dados.num ? "SG-" + String(a.dados.num).padStart(3, "0") : "";
/** Pode apagar: o administrador ou quem criou a ação. */
const sgPodeApagar = a => ehGerente() || (!!a.autor && a.autor === meuId());
function sgDisciplinas() {
  const v = new Set(["HH - NOVO ESCOPO", "ESTRUTURAS METÁLICAS", "CALDEIRARIA", "EQUIPAMENTOS", "TUBULAÇÃO", "ELÉTRICA", "TAPAMENTO E COBERTURA", "CIVIL", "SEGURANÇA", "QUALIDADE", "SUPRIMENTOS"]);
  try { listaCad("disciplinas").forEach(d => d && v.add(String(d).toUpperCase())); } catch (e) {}
  sgAcoes().forEach(a => a.dados.disc && v.add(a.dados.disc));
  return [...v].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
function sgAvisoBanco() {
  return estado.dados?.faltaSg ? `<div class="cartao aviso-banco">Falta criar a tabela das Ações Sala de Guerra: rode <b>backend/supabase/sala-guerra.sql</b> no SQL Editor do Supabase.</div>` : "";
}
/** Mensagem clara para o erro do banco ao gravar uma ação (o texto original vai junto, para achar a causa). */
function sgErroTexto(error) {
  const m = String(error?.message || error || ""), cod = String(error?.code || "");
  if (/PGRST205|42P01/.test(cod) || /does not exist|schema cache|could not find the table/i.test(m))
    return "A tabela das Ações Sala de Guerra não existe no banco. Rode backend/supabase/sala-guerra.sql no SQL Editor do Supabase.";
  if (cod === "42501" || /row-level security|permission denied/i.test(m))
    return `O banco recusou a gravação para a sua conta (papel: ${PAPEIS[estado.perfil?.papel] || estado.perfil?.papel || "?"}). Rode de novo backend/supabase/sala-guerra.sql no SQL Editor do Supabase. Detalhe: ${m}`;
  return "Não foi possível salvar a ação: " + (traduzir(m) || m) + (cod ? ` (código ${cod})` : "");
}
async function gravarSg(regs) {
  let error;
  try { ({ error } = await sb.from("sala_guerra").upsert(regs)); } catch (e) { error = e; }
  if (error) {
    const t = sgErroTexto(error); console.warn("Sala de Guerra:", error); aviso(t);
    if (/não existe no banco/.test(t)) { estado.dados.faltaSg = true; desenhar(); }
    return t;
  }
  const ids = new Set(regs.map(r => r.id));
  estado.dados.sg = (estado.dados.sg || []).filter(x => !ids.has(x.id)).concat(regs);
  estado.dados.faltaSg = false; desenhar();
  return true;
}

// ---- Filtros (iguais nas três telas)
function sgFiltro(k, v) { (estado.sgF = estado.sgF || { sit: "abertas" })[k] = v; desenhar(); }
// Status ocultos (pedido do MARLON, 26/11/2026): chips na barra de filtros escondem os status escolhidos (ex.: só os Concluídos)
// no Kanban e na Lista. Fica guardado no aparelho.
function sgOcultos() {
  if (!estado.sgOcultos) { let l = []; try { l = JSON.parse(localStorage.getItem("vertice_sg_ocultos") || "[]"); } catch (e) {} estado.sgOcultos = new Set(Array.isArray(l) ? l.filter(x => SG_STATUS.includes(x)) : []); }
  return estado.sgOcultos;
}
function sgAlternarOculto(st) {
  const o = sgOcultos(); o.has(st) ? o.delete(st) : o.add(st);
  try { localStorage.setItem("vertice_sg_ocultos", JSON.stringify([...o])); } catch (e) {}
  desenhar();
}
function sgChipsStatus(sts) {
  const o = sgOcultos();
  return `<div class="sg-ocultar"><span class="mudo" title="Clique num status para ocultar ou mostrar">Status:</span>${sts.map(st => `<button type="button" class="sg-oc ${o.has(st) ? "off" : ""}" style="--sc:${SG_COR_STATUS[st]}" onclick="sgAlternarOculto('${st}')" title="${o.has(st) ? "Mostrar" : "Ocultar"} ${st}">${o.has(st) ? "🚫" : "👁"} ${st}</button>`).join("")}</div>`;
}
// Zoom igual ao do 6WLA (rodapé − 100% +), guardado no aparelho.
function zoomSg() { let z = 1; try { z = Number(localStorage.getItem("vertice_sg_zoom")) || 1; } catch (e) {} return ZOOMS_WLA.includes(z) ? z : 1; }
function mudarZoomSg(d) {
  const i = ZOOMS_WLA.indexOf(zoomSg()), z = d === 0 ? 1 : ZOOMS_WLA[Math.max(0, Math.min(ZOOMS_WLA.length - 1, i + d))];
  try { localStorage.setItem("vertice_sg_zoom", String(z)); } catch (e) {}
  desenhar();
}
const sgRodapeZoom = () => `<div class="wla-rodape"><span class="wla-zoom-mini" title="Zoom"><button onclick="mudarZoomSg(-1)" aria-label="Diminuir zoom">−</button><button class="pct" onclick="mudarZoomSg(0)" title="Voltar a 100%">${Math.round(zoomSg() * 100)}%</button><button onclick="mudarZoomSg(1)" aria-label="Aumentar zoom">+</button></span></div>`;
function sgFiltradas(semSit, comOcultos = true) {
  const f = estado.sgF || { sit: "abertas" }, q = normItem(f.q || ""), oc = comOcultos ? sgOcultos() : new Set();
  return sgAcoes()
    .filter(a => !oc.has(a.dados.status))
    .filter(a => semSit || ({ abertas: sgAberta(a), atrasadas: sgAtrasada(a), alta: sgAberta(a) && a.dados.prior === "Alta", concl: a.dados.status === "Concluída", todas: true })[f.sit || "abertas"])
    .filter(a => (!f.setor || a.dados.setor === f.setor) && (!f.resp || a.dados.resp === f.resp) && (!f.disc || a.dados.disc === f.disc) && (!f.origem || a.dados.origem === f.origem))
    .filter(a => !q || normItem([sgNumero(a), ...Object.values(a.dados).filter(v => typeof v === "string")].join(" ")).includes(q));
}
function sgBarraFiltros(n, comSit = true, extra = "") {
  const f = estado.sgF || { sit: "abertas" }, A = sgAcoes();
  const uniq = k => [...new Set(A.map(a => a.dados[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const sel = (k, t, ops) => `<label>${t}<select onchange="sgFiltro('${k}',this.value)"><option value="">Todos</option>${ops.map(o => `<option ${f[k] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
  return `<div class="wla-filtros cartao">${comSit ? `<label>Situação<select onchange="sgFiltro('sit',this.value)">${[["abertas", "Abertas"], ["atrasadas", "Atrasadas"], ["alta", "Prioridade alta (abertas)"], ["concl", "Concluídas"], ["todas", "Todas"]].map(([k, t]) => `<option value="${k}" ${(f.sit || "abertas") === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
    ${sel("setor", "Setor", [...new Set(sgSetores().map(x => x.nome).concat(uniq("setor")))])}${sel("resp", "Responsável", uniq("resp"))}${sel("disc", "Disciplina", uniq("disc"))}${sel("origem", "Origem", uniq("origem"))}
    <label class="wla-busca">Buscar<input value="${esc(f.q || "")}" onchange="sgFiltro('q',this.value)" placeholder="Nº, ação, área, responsável"></label><span class="mudo">${n} ação(ões)</span><div class="sg-linha-st">${sgChipsStatus(comSit ? SG_STATUS : SG_COLUNAS)}${extra}</div></div>`;
}
function sgKpis() {
  const A = sgAcoes(), ab = A.filter(sgAberta), d7 = addDias(hoje(), 7), d_7 = addDias(hoje(), -7);
  const vence = ab.filter(a => sgPrazo(a) && sgPrazo(a) >= hoje() && sgPrazo(a) <= d7).length;
  const concl = A.filter(a => a.dados.status === "Concluída"), concl7 = concl.filter(a => (a.dados.concluida || "") >= d_7).length;
  const noPrazo = concl.filter(a => a.dados.prazo && a.dados.concluida && a.dados.concluida <= a.dados.prazo).length, comPrazo = concl.filter(a => a.dados.prazo && a.dados.concluida).length;
  return `<div class="wla-kpis">${kpiWla("Ações abertas", ab.length, `${ab.filter(a => a.dados.prior === "Alta").length} de prioridade alta`, "#1762FD")}
    ${kpiWla("Atrasadas", ab.filter(sgAtrasada).length, "prazo vencido sem conclusão", "#C62828")}
    ${kpiWla("Vencem em 7 dias", vence, "até " + dataBR(d7), "#EF8F00")}
    ${kpiWla("Concluídas", concl7, "nos últimos 7 dias", "#2E7D32")}
    ${kpiWla("Concluídas no prazo", comPrazo ? pctWla(noPrazo / comPrazo) : "—", `${noPrazo} de ${comPrazo}`, "#00A86B")}</div>`;
}
const sgAcoesTopo = () => (ehGerente() ? `<button class="bt-sec" onclick="importarSgPlanilha()" title="Importar a lista de ações da sala de guerra (Excel)">⭱ Importar planilha</button>` : "") + (sgPodeEditar() ? `<button class="primario" onclick="editarAcaoSg()">＋ Nova ação</button>` : "");
const sgPrior = p => p ? `<span class="sg-prior" style="--pc:${SG_COR_PRIOR[p] || "#5B6B82"}">${esc(p)}</span>` : "";
function sgPrazoTxt(a) {
  const p = sgPrazo(a); if (!p) return `<span class="mudo">sem prazo</span>`;
  const atr = sgAtrasada(a), dias = Math.round((new Date(hoje() + "T12:00") - new Date(p + "T12:00")) / 864e5);
  return `<span class="${atr ? "ruim" : ""}">${dataBR(p)}${a.dados.reprog ? " (reprog.)" : ""}${atr ? ` · ${dias} dia${dias > 1 ? "s" : ""} de atraso` : ""}</span>`;
}

// ---- Tela 1: Quadro (colunas por status)
function telaSgQuadro() {
  const l = sgFiltradas(true).filter(a => a.dados.status !== "Cancelada"), f = estado.sgF || {}, so = f.sit || "abertas";
  const ordem = (a, b) => (SG_PRIORIDADE.indexOf(a.dados.prior) - SG_PRIORIDADE.indexOf(b.dados.prior)) || String(sgPrazo(a) || "9999").localeCompare(String(sgPrazo(b) || "9999"));
  // Sem botões no cartão (pedido do MARLON, 25/11/2026): arrasta com o mouse para outra coluna e dois cliques abrem a ação.
  const pode = sgPodeEditar();
  const cartao = a => { const d = a.dados, idj = esc(a.id);
    return `<div class="sg-cartao ${sgAtrasada(a) ? "atrasada" : ""}" ${pode ? `draggable="true" data-id="${idj}" ondragstart="sgArrastar(event)" ondragend="sgFimArrasto(event)" ondblclick="editarAcaoSg('${idj}')" title="Arraste para outra coluna · dois cliques para editar"` : ""}>
      <div class="sg-c-topo"><span class="mono mudo">${sgNumero(a)}</span>${sgPrior(d.prior)}<span class="espaco"></span>${d.disc ? `<span class="sg-disc">${esc(d.disc)}</span>` : ""}</div>
      ${d.setor ? `<div>${sgSetorSelo(d.setor)}</div>` : ""}${sgOqueVer(d, "sg-oque")}
      ${d.area ? `<small class="mudo">${esc(d.area)}</small>` : ""}
      <div class="sg-c-info"><span>👤 ${esc(d.resp || "—")}${d.empresa ? ` · ${esc(d.empresa)}` : ""}</span><span>📅 ${sgPrazoTxt(a)}</span></div>
      ${(d.hist || []).length ? `<small class="sg-ult" title="${esc(d.hist[d.hist.length - 1].txt)}">💬 ${esc(d.hist[d.hist.length - 1].txt)}</small>` : ""}
    </div>`; };
  // Concluídas: só as dos últimos 14 dias (a não ser que o filtro peça todas/concluídas), para o quadro não encher.
  const limite = addDias(hoje(), -14), mostraConcl = a => so === "todas" || so === "concl" || (a.dados.concluida || "") >= limite;
  const cols = SG_COLUNAS.filter(st => !sgOcultos().has(st)).map(st => { const it = l.filter(a => a.dados.status === st && (st !== "Concluída" || mostraConcl(a))).sort(ordem);
    return `<div class="kb-col sg-col" ${pode ? `data-status="${st}" ondragover="sgSobre(event)" ondragleave="sgSaiu(event)" ondrop="sgSoltar(event)"` : ""}><div class="kb-cab" style="--sc:${SG_COR_STATUS[st]}"><b>${st}</b><span class="sg-n">${it.length}</span></div>
      <div class="sg-lista">${it.map(cartao).join("") || `<p class="mudo sg-vazio">Nenhuma ação.</p>`}</div></div>`; }).join("");
  return { titulo: "Ações Sala de Guerra · Kanban", sub: "Cada ação com o quê, quem e até quando. Arraste o cartão para mudar de coluna; dois cliques abrem a ação.",
    acoes: sgBotoesVisao() + sgAcoesTopo() + `<button class="bt-sec" onclick="exportarSgExcel()">⭳ Excel</button>`, html: sgAvisoBanco() + sgKpis() + sgBarraFiltros(l.length, false) + `<div class="kanban sg-kanban" style="zoom:${zoomSg()}">${cols || `<p class="mudo">Todos os status estão ocultos. Clique num status acima para mostrar.</p>`}</div>` + sgRodapeZoom() };
}

// ---- Tela 2: Lista
function telaSgLista() {
  const l = sgItensLista().sort((a, b) => String(sgPrazo(a) || "9999").localeCompare(String(sgPrazo(b) || "9999")) || (a.dados.num || 0) - (b.dados.num || 0));
  const st = a => `<span class="sg-st" style="--sc:${SG_COR_STATUS[a.dados.status] || "#5B6B82"}">${esc(a.dados.status || "")}</span>${sgAtrasada(a) ? ` <span class="wla-st atr">Atrasada</span>` : ""}`;
  const linha = a => { const d = a.dados, idj = esc(a.id);
    return `<tr class="sg-linha ${estado.sgSel === a.id ? "sel" : ""}" onclick="sgSelecionar('${idj}')" ${sgPodeEditar() ? `ondblclick="editarAcaoSg('${idj}')"` : ""}><td class="mono">${sgNumero(a)}</td><td class="wla-col-oq">${sgOqueHtml(d)}${d.obs ? `<small>${esc(d.obs)}</small>` : ""}</td><td>${esc(d.disc || "")}</td><td>${esc(d.area || "")}</td>
      <td>${sgSetorSelo(d.setor)}</td><td>${esc(d.resp || "")}</td><td>${esc(d.empresa || "")}</td><td>${esc(d.origem || "")}</td><td>${sgPrior(d.prior)}</td><td class="wla-criada">${d.criado ? dataBR(d.criado) : ""}</td><td>${sgPrazoTxt(a)}</td><td>${d.concluida ? dataBR(d.concluida) : ""}</td><td>${st(a)}</td>
      </tr>`; };
  const html = sgAvisoBanco() + `<div class="wla-filtros cartao sg-barra-lista"><div class="sg-linha-st">${sgChipsStatus(SG_STATUS)}${sgBarraSel(l)}</div></div>` + `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab" style="zoom:${zoomSg()}"><thead><tr><th>Nº</th><th class="wla-col-oq">Ação (o quê)</th><th>Disciplina</th><th>Área / ativo</th><th>Setor</th><th>Responsável</th><th>Empresa</th><th>Origem</th><th>Prioridade</th><th>Criada em</th><th>Prazo</th><th>Concluída</th><th>Status</th></tr></thead>
    <tbody>${l.map(linha).join("") || `<tr><td colspan="13" class="mudo">Nenhuma ação com esses filtros.</td></tr>`}</tbody></table></div></div>` + sgRodapeZoom();
  return { titulo: "Ações Sala de Guerra · Lista", sub: "Filtre, ordene e agrupe pelo ⌄ de cada coluna. Clique numa ação para editar, concluir ou excluir. Prazo vencido sem conclusão = atrasada.",
    acoes: sgBotoesVisao() + sgAcoesTopo() + `<button class="bt-sec" onclick="exportarSgExcel()">⭳ Excel</button>`, html };
}
// Lista no estilo Microsoft Lists (pedido do MARLON, 26/11/2026): sem ícones no fim da linha; clica na ação para
// selecionar e escolhe Editar, Concluir ou Excluir na barra de cima. Dois cliques também abrem para editar.
// Sem redesenhar a tela toda (senão os dois cliques não chegam na mesma linha): marca a linha e troca só a barra.
/** Lista: todas as ações, menos os status ocultos nos chips. Os filtros, a ordem, os totais e o agrupar ficam no menu
 * de cada coluna (⌄ no cabeçalho, igual ao 6WLA; pedido do MARLON, 27/11/2026); a barra de filtros antiga saiu da Lista. */
const sgItensLista = () => sgAcoes().filter(a => !sgOcultos().has(a.dados.status));
if (typeof MENU_COL_TELAS !== "undefined") MENU_COL_TELAS.add("sgacoes"); // no Kanban não há tabela, então o menu só aparece na Lista
function sgSelecionar(id) {
  estado.sgSel = id || null;
  document.querySelectorAll(".wla-tab tr.sg-linha").forEach(tr => tr.classList.toggle("sel", !!id && tr.getAttribute("onclick") === `sgSelecionar('${id}')`));
  const b = document.querySelector(".sg-sel-barra");
  if (b) { b.outerHTML = sgBarraSel(sgItensLista()); travarLeitura(document.querySelector(".sg-sel-barra")?.parentElement); } else desenhar();
}
function sgBarraSel(l) {
  if (!sgPodeEditar()) return "";
  const a = l.find(x => x.id === estado.sgSel);
  // Sempre à vista (pedido do MARLON, 26/11/2026): sem ação marcada, os botões ficam apagados.
  if (!a) { if (estado.sgSel) estado.sgSel = null; return `<div class="sg-sel-barra vazia" title="Clique numa ação da lista"><span class="mudo">Selecione uma ação</span><button class="bt-sec" disabled>✏️ Editar</button><button class="bt-sec" disabled>✔️ Concluir</button><button class="bt-sec sg-bt-exc" disabled>🗑️ Excluir</button></div>`; }
  const idj = esc(a.id);
  return `<div class="sg-sel-barra"><b class="mono">${sgNumero(a)}</b><span class="sg-sel-oq">${esc((a.dados.oque || "").slice(0, 80))}</span>
    <button class="bt-sec" onclick="editarAcaoSg('${idj}')">✏️ Editar</button>
    ${sgAberta(a) ? `<button class="bt-sec" onclick="salvarStatusSg('${idj}','Concluída')">✔️ Concluir</button>` : ""}
    ${sgPodeApagar(a) ? `<button class="bt-sec sg-bt-exc" onclick="excluirAcaoSg('${idj}')">🗑️ Excluir</button>` : ""}
    <button class="bt-ic" title="Tirar a seleção" onclick="sgSelecionar('')">✕</button></div>`;
}
function exportarSgExcel() {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda não carregou. Tente de novo em instantes.");
  const l = (sgVisao() !== "kanban" ? sgItensLista() : sgFiltradas()).map(a => { const d = a.dados; return { "Nº": sgNumero(a), "Ação": d.oque || "", "Disciplina": d.disc || "", "Área / ativo": d.area || "", "Setor": d.setor || "", "Responsável": d.resp || "", "Empresa": d.empresa || "",
    "Origem": d.origem || "", "Prioridade": d.prior || "", "Criada em": dataBR(d.criado), "Prazo": dataBR(d.prazo), "Reprogramada": dataBR(d.reprog), "Concluída": dataBR(d.concluida), "Status": d.status || "",
    "Atrasada": sgAtrasada(a) ? "SIM" : "", "Observação": d.obs || "", "Atualizações": (d.hist || []).map(h => `${dataBR(h.em)} ${h.por}: ${h.txt}`).join("\n") }; });
  const ws = XLSX.utils.json_to_sheet(l), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Ações");
  XLSX.writeFile(wb, `Acoes_Sala_de_Guerra_${hoje()}.xlsx`);
}

// ---- Tela 3: Painel
function telaSgPainel() {
  const l = sgFiltradas(true, false), ab = l.filter(sgAberta);
  const conta = (lista, k) => { const m = {}; lista.forEach(a => { const v = a.dados[k] || "(sem " + ({ resp: "responsável", disc: "disciplina", origem: "origem", setor: "setor" }[k]) + ")"; m[v] = (m[v] || 0) + 1; });
    return Object.entries(m).map(([t, n]) => ({ t, n })).sort((a, b) => b.n - a.n); };
  const atr = ab.filter(sgAtrasada);
  const html = sgAvisoBanco() + sgKpis() + sgBarraFiltros(l.length, false) + `<div class="sg-graf">
    ${cartaoGraf("Como estão as ações?", `${ab.length} abertas, ${atr.length} atrasadas.`, barraPartes(SG_STATUS.map(s => ({ t: s, n: l.filter(a => a.dados.status === s).length, cor: SG_COR_STATUS[s] }))))}
    ${cartaoGraf("Quem está com mais ações abertas?", "", barrasGL(conta(ab, "resp"), { cor: "#1762FD", vazio: "Nenhuma ação aberta." }))}
    ${cartaoGraf("Quem está com ações atrasadas?", atr.length ? "" : "Nenhuma ação atrasada.", atr.length ? barrasGL(conta(atr, "resp"), { cor: "#C62828" }) : "")}
    ${cartaoGraf("Ações abertas por disciplina", "", barrasGL(conta(ab, "disc"), { cor: "#5B6B82", vazio: "Nenhuma ação aberta." }))}
    ${cartaoGraf("Ações abertas por setor", "", barrasGL(conta(ab, "setor").map(x => ({ ...x, cor: sgSetores().find(s => s.nome === x.t)?.cor || "#B8C2CC" })), { vazio: "Nenhuma ação aberta." }))}
    ${cartaoGraf("De onde vêm as ações?", "", barrasGL(conta(l, "origem"), { cor: "#00A86B" }))}
  </div>`;
  return { titulo: "Ações Sala de Guerra · Painel", sub: "Resumo para a reunião: o que está aberto, atrasado e com quem.", acoes: sgAcoesTopo(), html };
}

// ---- Criar / editar
function editarAcaoSg(id) {
  if (!sgPodeEditar()) return;
  const item = id ? sgItem(id) : null, x = item?.dados || { status: "A fazer", prior: "Média", origem: "Sala de guerra" }, A = sgAcoes();
  const dl = (idl, ops) => `<datalist id="${idl}">${[...new Set(ops.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")).map(o => `<option value="${esc(o)}">`).join("")}</datalist>`;
  const opc = (lista, v) => lista.map(o => `<option ${v === o ? "selected" : ""}>${o}</option>`).join("");
  const nomes = (estado.dados?.perfis || []).map(p => p.nome || p.email);
  const criado = x.criado || hoje();
  const hist = (x.hist || []).slice().reverse().map(h => `<li><b>${esc(h.por || "")}</b> <span class="mudo">${dataBR(h.em)}</span><br>${esc(h.txt)}</li>`).join("");
  dialogo(id ? `Ação ${sgNumero(item)}` : "Nova ação da sala de guerra", `
    <p class="mudo" style="margin:0 0 6px">Criada em <b>${dataBR(criado)}</b>${x.criado_por ? ` por ${esc(x.criado_por)}` : id ? "" : " (hoje, automático)"}</p>
    <div class="sg-oque-campo"><span>Ação (o quê) *</span>${sgBarraFmt()}
      <div id="sgOque" class="sg-oque-ed" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Ação (o quê)"
        data-ph="Ex.: Liberar PT de trabalho a quente da LP-330" onpaste="sgColarTexto(event)" onkeyup="sgBarraEstado()" onmouseup="sgBarraEstado()">${sgOqueHtml(x)}</div></div>
    <div class="linha-campos"><label>Responsável *<input id="sgResp" list="sgResps" value="${esc(x.resp || "")}"></label><label>Empresa<input id="sgEmp" list="sgEmps" value="${esc(x.empresa || "")}"></label></div>
    <div class="sg-setor-campo"><span>Setor</span><input type="hidden" id="sgSetor" value="${esc(x.setor || "")}">
      <div class="sg-setor-opcoes">${sgSetores().map(o => `<button type="button" class="sg-setor sg-op ${x.setor === o.nome ? "sel" : ""}" style="background:${esc(o.cor)};color:${sgTextoCor(o.cor)}" data-nome="${esc(o.nome)}" onclick="sgEscolherSetor(this)">${esc(o.nome)}</button>`).join("")}</div></div>
    ${dl("sgResps", nomes.concat(A.map(a => a.dados.resp)))}${dl("sgEmps", ["PAREX", "VALE", "Produção", "Planejamento", "Segurança", "Qualidade", "Suprimentos", "Engenharia", ...A.map(a => a.dados.empresa)])}
    <div class="linha-campos"><label>Disciplina<input id="sgDisc" list="sgDiscs" value="${esc(x.disc || "")}"></label><label>Área / ativo<input id="sgArea" list="sgAreas" value="${esc(x.area || "")}"></label></div>
    ${dl("sgDiscs", sgDisciplinas())}${dl("sgAreas", A.map(a => a.dados.area))}
    <div class="linha-campos"><label>Origem<select id="sgOrigem">${opc(SG_ORIGENS, x.origem)}</select></label><label>Prioridade<select id="sgPrior">${opc(SG_PRIORIDADE, x.prior)}</select></label><label>Status<select id="sgStatus">${opc(SG_STATUS, x.status)}</select></label></div>
    <div class="linha-campos"><label>Prazo<input type="date" id="sgPrazo" value="${esc(x.prazo || "")}"></label><label>Reprogramado para<input type="date" id="sgReprog" value="${esc(x.reprog || "")}"></label><label>Concluída em<input type="date" id="sgConcl" value="${esc(x.concluida || "")}"></label></div>
    <p id="sgErro" class="mudo" role="alert"></p>
    <label>Observação<textarea id="sgObs" rows="2">${esc(x.obs || "")}</textarea></label>
    <label>Nova atualização (fica no histórico com seu nome e a data)<textarea id="sgHist" rows="2" placeholder="Ex.: Segurança liberou às 10h; falta o bloqueio elétrico"></textarea></label>
    ${hist ? `<div class="sg-hist"><b>Histórico</b><ul>${hist}</ul></div>` : ""}`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const ed = sgLerFmt(document.getElementById("sgOque")), oque = ed.texto, resp = val("sgResp").trim();
      if (!oque) { aviso("Descreva a ação."); return false; }
      if (!resp) { aviso("Informe o responsável."); return false; }
      let status = val("sgStatus"), concl = val("sgConcl");
      if (concl && sgAbertaSt(status)) status = "Concluída";
      if (status === "Concluída" && !concl) concl = hoje();
      if (status !== "Concluída") concl = "";
      const novaH = val("sgHist").trim(), eu = estado.perfil?.nome || estado.perfil?.email || "";
      const d = { ...x, criado, oque, oque_fmt: ed.fmt ? ed.html : "", resp, setor: val("sgSetor"), empresa: val("sgEmp").trim(), disc: val("sgDisc").trim().toUpperCase(), area: val("sgArea").trim(), origem: val("sgOrigem"), prior: val("sgPrior"),
        status, prazo: val("sgPrazo"), reprog: val("sgReprog"), concluida: concl, obs: val("sgObs").trim(),
        hist: (x.hist || []).concat(novaH ? [{ em: hoje(), por: eu, txt: novaH }] : []) };
      if (!id) { d.num = Math.max(0, ...A.map(a => Number(a.dados.num) || 0)) + 1; d.criado_por = eu; }
      // A janela só fecha depois que o banco confirma; se der erro, ela fica aberta com o motivo (nada do que foi digitado se perde).
      const bts = document.querySelectorAll("#dlg .dlg-botoes button"); bts.forEach(b => b.disabled = true);
      const er = document.getElementById("sgErro"); if (er) { er.textContent = "Salvando…"; er.className = "mudo"; }
      gravarSg([{ id: id || novoId(), tipo: "acao", dados: d, ...(item?.autor ? { autor: item.autor } : {}), atualizado_em: new Date().toISOString() }]).then(ok => {
        bts.forEach(b => b.disabled = false);
        if (ok === true) { document.getElementById("dlg").close(); aviso("Ação salva."); return; }
        if (er) { er.textContent = ok; er.className = "sg-erro"; }
      });
      return false;
    } }]);
  document.getElementById("dlg").classList.add("largo");
}

// ---- Negrito / itálico / sublinhado no texto da ação (pedido do MARLON, 18/12/2026)
/**
 * O campo "Ação (o quê)" virou um editor com os botões N / I / S (e Ctrl+B / Ctrl+I / Ctrl+U).
 * O texto puro continua em dados.oque (Excel, planilha, busca e listas seguem iguais); a versão formatada fica em
 * dados.oque_fmt, só com <b>, <i>, <u> e <br>. Se o texto for mudado em outro lugar (ex.: visão Planilha), a formatação
 * antiga é ignorada e vale o texto novo.
 */
function sgBarraFmt() {
  const bt = (c, t, r, s) => `<button type="button" class="sg-fmt-bt" data-cmd="${c}" title="${t}" onmousedown="event.preventDefault()" onclick="sgFmt('${c}')" style="${s}">${r}</button>`;
  return `<div class="sg-fmt-barra">${bt("bold", "Negrito (Ctrl+B)", "N", "font-weight:800")}${bt("italic", "Itálico (Ctrl+I)", "I", "font-style:italic;font-family:Georgia,serif")}${bt("underline", "Sublinhado (Ctrl+U)", "S", "text-decoration:underline")}</div>`;
}
function sgFmt(c) {
  const ed = document.getElementById("sgOque"); if (!ed) return;
  if (!ed.contains(document.getSelection()?.anchorNode)) ed.focus();
  try { document.execCommand("styleWithCSS", false, false); } catch (e) {}
  document.execCommand(c, false, null); sgBarraEstado();
}
function sgBarraEstado() {
  document.querySelectorAll(".sg-fmt-bt").forEach(b => { let on = false; try { on = document.queryCommandState(b.dataset.cmd); } catch (e) {} b.classList.toggle("on", on); });
}
/** Colar entra como texto simples (sem cores/fontes do Outlook ou Word); a formatação se faz com os botões. */
function sgColarTexto(e) {
  const t = e.clipboardData?.getData("text/plain"); if (t == null) return;
  e.preventDefault(); document.execCommand("insertText", false, t);
}
/** Lê o editor e devolve { texto, html, fmt } com HTML limpo (só b/i/u/br). */
function sgLerFmt(raiz) {
  let html = "", texto = "", fmt = false;
  const quebra = () => { if (texto && !texto.endsWith("\n")) { html += "<br>"; texto += "\n"; } };
  const andar = (n, est) => {
    if (n.nodeType === 3) { const t = n.nodeValue.replace(/\u00a0/g, " "); if (!t) return; let h = esc(t); if (est.u) h = `<u>${h}</u>`; if (est.i) h = `<i>${h}</i>`; if (est.b) h = `<b>${h}</b>`; if ((est.b || est.i || est.u) && t.trim()) fmt = true; html += h; texto += t; return; }
    if (n.nodeType !== 1) return;
    const tag = n.tagName, st = n.style || {};
    if (tag === "BR") { html += "<br>"; texto += "\n"; return; }
    const e2 = { b: est.b || /^(B|STRONG)$/.test(tag) || Number(st.fontWeight) >= 600 || st.fontWeight === "bold",
      i: est.i || /^(I|EM)$/.test(tag) || st.fontStyle === "italic", u: est.u || tag === "U" || /underline/.test(st.textDecoration || st.textDecorationLine || "") };
    const bloco = /^(DIV|P|LI|H[1-6])$/.test(tag);
    if (bloco) quebra();
    n.childNodes.forEach(c => andar(c, e2));
    if (bloco) quebra();
  };
  raiz?.childNodes.forEach(c => andar(c, {}));
  while (texto.endsWith("\n")) { texto = texto.slice(0, -1); html = html.replace(/<br>$/, ""); }
  const ini = texto.length - texto.trimStart().length; if (ini) { texto = texto.slice(ini); html = html.replace(/^(<br>)+/, ""); }
  html = html.replace(/<\/b><b>/g, "").replace(/<\/i><i>/g, "").replace(/<\/u><u>/g, "");
  return { texto: texto.trimEnd(), html, fmt };
}
/** HTML do texto da ação para mostrar: o formatado se ainda bate com o texto puro, senão o texto puro com as quebras de linha. */
function sgOqueHtml(d) {
  const t = d?.oque || "";
  if (d?.oque_fmt) { const tmp = document.createElement("div"); tmp.innerHTML = d.oque_fmt; const r = sgLerFmt(tmp); if (r.texto === t.trimEnd()) return r.html; }
  return esc(t).replace(/\n/g, "<br>");
}
const sgOqueVer = (d, cls) => `<div class="${cls}${d?.oque_fmt ? " fmt" : ""}">${sgOqueHtml(d)}</div>`;
const sgAbertaSt = s => !["Concluída", "Cancelada"].includes(s);
function salvarStatusSg(id, status) {
  const x = sgItem(id); if (!x || !sgPodeEditar()) return;
  const d = { ...x.dados, status, concluida: status === "Concluída" ? (x.dados.concluida || hoje()) : "" };
  gravarSg([{ ...x, dados: d, atualizado_em: new Date().toISOString() }]).then(ok => ok === true && aviso(`${sgNumero(x)} → ${status}.`));
}
async function excluirAcaoSg(id) {
  const x = sgItem(id); if (!x || !sgPodeApagar(x) || !confirm(`Excluir a ação ${sgNumero(x)} "${(x.dados.oque || "").slice(0, 60)}"?`)) return;
  const { error } = await sb.from("sala_guerra").delete().eq("id", id);
  if (error) return aviso(traduzir(error.message));
  estado.dados.sg = estado.dados.sg.filter(i => i.id !== id); desenhar(); aviso("Ação excluída.");
}

/** Clique num setor da ação: marca (ou desmarca, clicando de novo). */
function sgEscolherSetor(b) {
  const inp = document.getElementById("sgSetor"), ja = b.classList.contains("sel");
  b.parentElement.querySelectorAll(".sg-op").forEach(x => x.classList.remove("sel"));
  if (!ja) b.classList.add("sel"); inp.value = ja ? "" : b.dataset.nome;
}
// ---- Setores (só o administrador): criar, renomear, trocar a cor, apagar e mudar a ordem.
function dialogoSetoresSg() {
  if (!ehGerente()) return;
  estado.sgSetEd = sgSetores().map(x => ({ ...x }));
  const corpo = () => `<p class="mudo" style="margin:0 0 8px">Crie os setores e escolha a cor de cada um. A cor aparece no selo do setor nas ações, na lista e no painel.</p>
    <div class="sg-setores-ed">${estado.sgSetEd.map((s, i) => `<div class="sg-set-linha">
      <input type="color" value="${esc(s.cor)}" oninput="sgSetEd(${i},'cor',this.value)" title="Cor do setor">
      <input value="${esc(s.nome)}" oninput="sgSetEd(${i},'nome',this.value)" placeholder="Nome do setor">
      <span class="sg-setor" id="sgPrev${i}" style="background:${esc(s.cor)};color:${sgTextoCor(s.cor)}">${esc(s.nome || "—")}</span>
      <button type="button" class="bt-ic" title="Subir" onclick="sgSetMover(${i},-1)">▲</button><button type="button" class="bt-ic" title="Descer" onclick="sgSetMover(${i},1)">▼</button>
      <button type="button" class="bt-ic" title="Apagar setor" onclick="sgSetMover(${i},0)">🗑️</button></div>`).join("")}</div>
    <button type="button" class="bt-sec" style="margin-top:8px" onclick="sgSetMover(-1,0)">＋ Novo setor</button>
    <button type="button" class="link" style="margin-left:12px" onclick="estado.sgSetEd=SG_SETORES_PADRAO.map(x=>({...x}));document.querySelector('#dlg .dlg-corpo').innerHTML=window._sgSetCorpo()">Voltar aos setores padrão</button>`;
  window._sgSetCorpo = corpo;
  dialogo("Setores da Sala de Guerra", corpo(), [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
    const l = estado.sgSetEd.map(s => ({ nome: String(s.nome || "").trim(), cor: s.cor || "#5B6B82" })).filter(s => s.nome);
    if (new Set(l.map(s => s.nome.toLowerCase())).size !== l.length) { aviso("Há dois setores com o mesmo nome."); return false; }
    gravarSg([{ id: "setores", tipo: "config", dados: { setores: l }, atualizado_em: new Date().toISOString() }]).then(ok => ok === true && aviso("Setores salvos."));
  } }]);
}
function sgSetEd(i, k, v) {
  estado.sgSetEd[i][k] = v; const p = document.getElementById("sgPrev" + i); if (!p) return;
  const s = estado.sgSetEd[i]; p.textContent = s.nome || "—"; p.style.background = s.cor; p.style.color = sgTextoCor(s.cor);
}
function sgSetMover(i, d) {
  const l = estado.sgSetEd;
  if (i < 0) l.push({ nome: "", cor: "#5B6B82" });
  else if (d === 0) l.splice(i, 1);
  else { const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; }
  document.querySelector("#dlg .dlg-corpo").innerHTML = window._sgSetCorpo();
}

// ---- Arrastar cartões do Kanban entre as colunas (muda o status)
function sgArrastar(ev) { const c = ev.currentTarget; ev.dataTransfer.setData("text/plain", c.dataset.id); ev.dataTransfer.effectAllowed = "move"; c.classList.add("arrastando"); }
function sgFimArrasto(ev) { ev.currentTarget.classList.remove("arrastando"); document.querySelectorAll(".sg-col.alvo").forEach(x => x.classList.remove("alvo")); }
function sgSobre(ev) { ev.preventDefault(); ev.dataTransfer.dropEffect = "move"; ev.currentTarget.classList.add("alvo"); }
function sgSaiu(ev) { if (!ev.currentTarget.contains(ev.relatedTarget)) ev.currentTarget.classList.remove("alvo"); }
function sgSoltar(ev) {
  ev.preventDefault(); const col = ev.currentTarget; col.classList.remove("alvo");
  const id = ev.dataTransfer.getData("text/plain"), x = sgItem(id), st = col.dataset.status;
  if (x && st && x.dados.status !== st) salvarStatusSg(id, st);
}

// ---- Importar a planilha "LISTA DE AÇÕES - SALA DE GUERRA" (pedido do MARLON, 26/11/2026)
/** Colunas da planilha → campos da ação. O cabeçalho é achado em qualquer linha/aba (ID, DATA DE REGISTRO, DESCRIÇÃO DA AÇÃO…). */
const SG_COLS_IMPORT = { num: ["ID", "Nº", "N"], criado: ["DATA DE REGISTRO", "DATA REGISTRO", "CRIADA EM"], oque: ["DESCRICAO DA ACAO", "DESCRICAO", "ACAO", "ACAO (O QUE)"],
  setor: ["SETOR"], resp: ["RESPONSAVEL"], prazo: ["DATA PREVISTA", "PRAZO"], reprog: ["DATA REPROGRAMADA", "REPROGRAMADA"], concluida: ["DATA DE CONCLUSAO", "CONCLUIDA", "DATA CONCLUSAO"],
  status: ["STATUS"], obs: ["OBSERVACAO", "OBSERVACOES"], disc: ["DISCIPLINA"], area: ["AREA", "AREA / ATIVO", "ATIVO"], empresa: ["EMPRESA"], prior: ["PRIORIDADE"], origem: ["ORIGEM"] };
/** Data da planilha (data do Excel ou texto dd/mm/aaaa) → aaaa-mm-dd. */
function sgDataPlanilha(v) {
  const iso = (a, m, d) => { a = Number(a); m = Number(m); d = Number(d);
    // Ano digitado errado na planilha (026, 226, 22026, 202…): usa os dois últimos dígitos; sem jeito de saber, o ano atual.
    if (!(a >= 2000 && a <= 2099)) { const x = 2000 + (a % 100); a = x >= 2020 && x <= 2099 ? x : new Date().getFullYear(); }
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return "";
    return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; };
  if (v instanceof Date && !isNaN(v)) { const d = new Date(v.getTime() + 12 * 3600e3); return d.getFullYear() < 2000 ? "" : iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  if (typeof v === "number" && v > 30000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + v * 864e5); return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  const t = String(v ?? "").trim(); let m;
  if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})/))) return iso(m[1], m[2], m[3]);
  if ((m = t.match(/^(\d{1,2})\D+(\d{1,3})\D+(\d{2,5})$/))) return iso(m[3], m[2], m[1]);   // 17/05/026, 26/008/2026
  if ((m = t.match(/^(\d{1,2})\D+(\d{2})(\d{4})$/))) return iso(m[3], m[2], m[1]);           // 23/062026
  if ((m = t.match(/^(\d{2})(\d{2})\D+(\d{4})$/))) return iso(m[3], m[2], m[1]);             // 1905/2026
  return "";
}
/** Lê uma aba: devolve as ações (só linhas com descrição) ou null se não for a lista de ações. */
function sgLerAbaAcoes(pl) {
  for (let r = 0; r < Math.min(pl.length, 40); r++) {
    const cab = pl[r].map(normItem), col = {};
    for (const [k, nomes] of Object.entries(SG_COLS_IMPORT)) { const i = cab.findIndex(c => nomes.includes(c)); if (i >= 0) col[k] = i; }
    if (col.oque == null || (col.resp == null && col.setor == null)) continue;
    const out = [];
    for (let j = r + 1; j < pl.length; j++) {
      const L = pl[j], g = k => col[k] == null ? "" : L[col[k]];
      const oque = String(g("oque") ?? "").trim(); if (!oque || /^\d+$/.test(oque) && Number(oque) < 20) continue; // linha de índice (0,1,2…) ou vazia
      out.push({ num: Number(g("num")) || null, criado: sgDataPlanilha(g("criado")), oque, setor: String(g("setor") || "").trim(), resp: String(g("resp") || "").trim(),
        prazo: sgDataPlanilha(g("prazo")), reprog: sgDataPlanilha(g("reprog")), concluida: sgDataPlanilha(g("concluida")), status: String(g("status") || "").trim(), obs: String(g("obs") || "").trim(),
        disc: String(g("disc") || "").trim().toUpperCase(), area: String(g("area") || "").trim(), empresa: String(g("empresa") || "").trim(), prior: String(g("prior") || "").trim(), origem: String(g("origem") || "").trim() });
    }
    return out;
  }
  return null;
}
function importarSgPlanilha() {
  if (!ehGerente()) return aviso("Só o administrador importa a planilha de ações.");
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o leitor de Excel (sem internet?).");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xlsm,.xls";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    aviso("Lendo a planilha…");
    try { sgPreviaImport(f.name, await sgLerArquivo(await f.arrayBuffer())); } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}
async function sgLerArquivo(buf) {
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  for (const n of wb.SheetNames) { const l = sgLerAbaAcoes(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" })); if (l?.length) return { aba: n, l }; }
  throw new Error("não achei a aba com as colunas DESCRIÇÃO DA AÇÃO, SETOR e RESPONSÁVEL.");
}
/** Setor da planilha → setor cadastrado (sem diferença de maiúsculas/acentos); o que não existe vira setor novo. */
function sgCasarSetor(t, lista) { const n = normItem(t); return n ? (lista.find(s => normItem(s.nome) === n)?.nome || null) : ""; }
const sgNomeBonito = t => String(t).toLowerCase().replace(/(^|[\s/(-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|Dos|Das|E)\b/g, w => w.toLowerCase());
function sgMontarImport(l) {
  const setores = sgSetores().map(s => ({ ...s })), novos = [];
  const acoes = l.map(x => {
    let setor = sgCasarSetor(x.setor, setores);
    if (setor === null) { const nome = x.setor.length <= 4 ? x.setor.toUpperCase() : sgNomeBonito(x.setor); setores.push({ nome, cor: "#9AA5B1" }); novos.push(nome); setor = nome; }
    const st = normItem(x.status), concl = x.concluida;
    const status = concl || /CONCLU/.test(st) ? "Concluída" : /CANCEL/.test(st) ? "Cancelada" : /AGUARD/.test(st) ? "Aguardando terceiros" : /A FAZER|NAO INICI/.test(st) ? "A fazer" : "Em andamento";
    const prior = SG_PRIORIDADE.find(p => normItem(p) === normItem(x.prior)) || "Média";
    return { ...x, setor, status, concluida: status === "Concluída" ? (concl || x.reprog || x.prazo || hoje()) : "", prior, origem: x.origem || "Sala de guerra", criado: x.criado || hoje() };
  });
  return { acoes, setores, novos };
}
function sgPreviaImport(arquivo, { aba, l }) {
  const M = sgMontarImport(l), A = M.acoes, n = s => A.filter(a => a.status === s).length;
  const jaImport = new Set(sgAcoes().filter(a => a.dados.import_id).map(a => a.dados.import_id));
  const atualiza = A.filter(a => a.num && jaImport.has("pl-" + a.num)).length;
  estado.sgImport = M;
  dialogo("Importar ações da sala de guerra", `
    <p style="margin:0 0 8px">Arquivo <b>${esc(arquivo)}</b>, aba <b>${esc(aba)}</b>: <b>${A.length}</b> ações com descrição.</p>
    <ul class="sg-imp-res"><li><b>${n("Concluída")}</b> concluídas</li><li><b>${A.length - n("Concluída") - n("Cancelada")}</b> abertas (entram em "Em andamento"; atrasada = prazo vencido)</li>
      ${atualiza ? `<li><b>${atualiza}</b> já tinham sido importadas antes e serão <b>atualizadas</b> (pelo ID da planilha), sem duplicar</li>` : ""}
      ${M.novos.length ? `<li>Setores novos (cor cinza, troque em Configurações › Ações Sala de Guerra › Setores): <b>${M.novos.map(esc).join(", ")}</b></li>` : ""}</ul>
    <p class="mudo" style="font-size:13px">Colunas usadas: ID → Nº · Data de registro → Criada em · Descrição → Ação · Setor · Responsável · Data prevista → Prazo · Data reprogramada · Data de conclusão · Status · Observação.</p>
    <div class="sg-imp-prev"><table class="wla-tab"><thead><tr><th>Nº</th><th>Ação</th><th>Setor</th><th>Responsável</th><th>Prazo</th><th>Status</th></tr></thead><tbody>
      ${A.slice(0, 8).map(a => `<tr><td>${a.num ? "SG-" + String(a.num).padStart(3, "0") : ""}</td><td>${esc(a.oque)}</td><td>${esc(a.setor)}</td><td>${esc(a.resp)}</td><td>${dataBR(a.reprog || a.prazo)}</td><td>${a.status}</td></tr>`).join("")}</tbody></table>
      ${A.length > 8 ? `<p class="mudo">… e mais ${A.length - 8}.</p>` : ""}</div>
    <p id="sgErro" class="mudo" role="alert"></p>`, [{ texto: "Cancelar" }, { texto: `Importar ${A.length} ações`, classe: "primario", acao: () => { gravarSgImport(); return false; } }]);
  document.getElementById("dlg").classList.add("largo");
}
async function gravarSgImport() {
  const M = estado.sgImport; if (!M) return;
  const bts = document.querySelectorAll("#dlg .dlg-botoes button"), er = document.getElementById("sgErro"); bts.forEach(b => b.disabled = true);
  const eu = estado.perfil?.nome || estado.perfil?.email || "", agora = new Date().toISOString();
  // Mesma ação importada de novo (mesmo ID da planilha) atualiza a anterior em vez de duplicar.
  const porImp = new Map(sgAcoes().filter(a => a.dados.import_id).map(a => [a.dados.import_id, a]));
  let prox = Math.max(0, ...sgAcoes().map(a => Number(a.dados.num) || 0), ...M.acoes.map(a => a.num || 0));
  const regs = M.acoes.map(x => {
    const imp = x.num ? "pl-" + x.num : "", ant = imp && porImp.get(imp);
    const d = { ...(ant?.dados || {}), oque: x.oque, setor: x.setor, resp: x.resp, criado: x.criado, prazo: x.prazo, reprog: x.reprog, concluida: x.concluida, status: x.status, obs: x.obs,
      prior: x.prior, origem: x.origem, num: x.num || ant?.dados.num || ++prox, import_id: imp || undefined, criado_por: ant?.dados.criado_por || eu,
      ...(x.disc ? { disc: x.disc } : {}), ...(x.area ? { area: x.area } : {}), ...(x.empresa ? { empresa: x.empresa } : {}) };
    return { id: ant?.id || novoId(), tipo: "acao", dados: d, ...(ant?.autor ? { autor: ant.autor } : {}), atualizado_em: agora };
  });
  if (M.novos.length) regs.unshift({ id: "setores", tipo: "config", dados: { setores: M.setores }, atualizado_em: agora });
  for (let i = 0; i < regs.length; i += 200) {
    if (er) { er.textContent = `Gravando… ${Math.min(i + 200, regs.length)} de ${regs.length}`; er.className = "mudo"; }
    const ok = await gravarSg(regs.slice(i, i + 200));
    if (ok !== true) { bts.forEach(b => b.disabled = false); if (er) { er.textContent = ok; er.className = "sg-erro"; } return; }
  }
  document.getElementById("dlg").close(); estado.sgImport = null;
  desenhar();
  aviso(`${M.acoes.length} ações importadas.`);
}
