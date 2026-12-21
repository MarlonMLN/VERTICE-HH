// ------------------------------------------------------------------ Central de Relatórios (pedido do MARLON, 22/11/2026)
/**
 * Módulo independente de relatórios, no menu principal do VÉRTICE, para relatórios de qualquer área da obra.
 * Substitui a tela "Relatórios" que ficava dentro da Programação. Telas:
 *   Relatórios: galeria em miniaturas, "Novo relatório" (em branco, da Programação ou da Qualidade) e o editor de
 *     lâminas (editor-laminas.js), com apresentação em tela cheia e exportação PDF, PPTX e DOCX (exportar-relatorio.js).
 *   Modelos: identidade visual da empresa (logotipo, cores, fonte, cabeçalho, rodapé, numeração). Importa as cores,
 *     fontes, logotipo e orientação de um PPTX ou DOCX da empresa e guarda o arquivo original como referência.
 *   Fotográficos do tablet: os relatórios fotográficos criados no tablet (telaRelatorios, em
 *     ferramentas/programacao/caderno-notas-relatorios.js). Os dados continuam no espelho do tablet.
 * Banco: tabela rel_itens e pasta de arquivos "relatorios" (backend/supabase/relatorios.sql).
 */
ICONES_FERR.relatorios = `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8"/><path d="M7 12l3-3 2 2 4-4"/></svg>`;
ICONES.rlcentral = `<svg viewBox="0 0 24 24"><rect x="9" y="4" width="12" height="9" rx="1.5"/><rect x="3" y="4" width="4" height="3" rx=".8"/><rect x="3" y="9" width="4" height="3" rx=".8"/><rect x="3" y="14" width="4" height="3" rx=".8"/><path d="M12 17h6M15 13v4"/></svg>`;
ICONES.rlmodelos = `<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16M8 3v5M8 12h8M8 16h5"/></svg>`;
FERRAMENTAS.splice(Math.max(0, FERRAMENTAS.findIndex(f => f.breve)), 0,
  integrarNaProgramacao({ k: "relatorios", nome: "Relatórios", desc: "Central de relatórios da obra: editor de lâminas, modelos da empresa, apresentação e exportação em PDF, PPTX e DOCX.", cor: "#1F2A44", fundo: "#E6E9F0",
    telas: [] })); // Relatórios, Modelos de relatório e Relatórios do tablet RETIRADOS do sistema (pedido do MARLON, 17/12/2026); os dados ficam no banco.
FERR_RETIRADAS.add("relatorios");
FERR_PAPEIS.relatorios = ["admin", "gerente", "tecnico", "apropriador"];
// A tela antiga "relatorios" sai do meio das telas da Programação e vai para o fim das telas da Central, com outro nome.
MENU.splice(MENU.findIndex(m => m[0] === "relatorios"), 1);
MENU.push(["rlcentral", "Relatórios"], ["rlmodelos", "Modelos de relatório"], ["relatorios", "Relatórios do tablet"]); // dentro da Programação desde 08/12/2026
Object.assign(ROTULO_CURTO, { "Relatórios do tablet": "Tablet", "Modelos de relatório": "Modelos", "Índices de Produtividade": "Índices", "Memória da Obra": "Memória", "Grafo da Memória": "Grafo" });
Object.assign(TELAS, { rlcentral: () => telaRlCentral(), rlmodelos: () => telaRlModelos() });

// ---- Dados
const RL_BUCKET = "relatorios", RL_DEMO_ARQ = new Map(), RL_URLS = new Map();
const RL_TAM = { l: [1000, 707], p: [707, 1000] }; // lâmina A4 em unidades (paisagem / retrato)
const RL_FONTES = ["Arial", "Calibri", "Verdana", "Georgia", "Times New Roman", "Inter", "IBM Plex Sans"];
/** Modelo padrão (quando não há modelo da empresa): cores do VÉRTICE, título do relatório no cabeçalho, obra no rodapé. */
const RL_PADRAO = { nome: "Padrão VÉRTICE", primaria: "#1F2A44", secundaria: "#1762FD", texto: "#1E2430", fonte: "Arial", logo: "", logoW: 0, logoH: 0, cabecalho: "", rodape: "", numeracao: true, orient: "l" };
const rlItens = () => estado.rl?.itens || [];
const rlReg = id => rlItens().find(x => x.id === id);
const rlTipo = t => rlItens().filter(x => x.tipo === t && !x.excluido_em);
const rlPode = () => podeEditarFerr("relatorios");
function rlModelo(id) {
  const m = rlReg(id) || rlTipo("modelo").find(x => x.dados.padrao);
  return { ...RL_PADRAO, ...(m?.dados || {}) };
}
async function rlCarregar(forcar) {
  if (estado.rlLendo) return;
  if (!forcar && estado.rl && estado.rl.em >= (estado.dados?.em || 0)) return;
  estado.rlLendo = true;
  try { estado.rl = { itens: await tudo(() => sb.from("rel_itens").select("*").order("id")), em: new Date() }; }
  catch (e) { estado.rl = { itens: [], em: new Date(), falta: /rel_itens|does not exist|schema cache|relation/i.test(e.message || ""), erro: traduzir(e.message || String(e)) }; }
  estado.rlLendo = false; desenhar();
}
function rlAvisoBanco() {
  if (estado.rl?.falta) return `<div class="cartao aviso-banco">Falta criar as tabelas da Central de Relatórios: rode <b>backend/supabase/relatorios.sql</b> no SQL Editor do Supabase.</div>`;
  if (estado.rl?.erro) return `<div class="cartao erro">${esc(estado.rl.erro)}</div>`;
  return "";
}
async function gravarRl(regs, silencioso) {
  regs.forEach(r => { r.atualizado_em = agoraIso(); if (r.excluido_em === undefined) r.excluido_em = null; });
  const { error } = await sb.from("rel_itens").upsert(regs);
  if (error) {
    const falta = /rel_itens|does not exist|schema cache|relation/i.test(error.message || "");
    aviso(falta ? "Falta criar as tabelas da Central de Relatórios: rode backend/supabase/relatorios.sql no SQL Editor do Supabase." : traduzir(error.message));
    if (falta && estado.rl) estado.rl.falta = true;
    return false;
  }
  const ids = new Set(regs.map(r => r.id));
  estado.rl.itens = rlItens().filter(x => !ids.has(x.id)).concat(regs.map(r => JSON.parse(JSON.stringify(r))));
  if (!silencioso) desenhar();
  return true;
}
async function rlEnviarArquivo(f, pasta) {
  const ext = extArquivo(f.name) || "bin", caminho = `${pasta}/${crypto.randomUUID()}.${ext}`, mime = mimeDe(f.name, f.type);
  if (DEMO) RL_DEMO_ARQ.set(caminho, f);
  else {
    const { error } = await sb.storage.from(RL_BUCKET).upload(caminho, f, { contentType: mime, upsert: false });
    if (error) throw new Error(/bucket|not found|does not exist/i.test(error.message || "") ? "Falta criar a pasta de arquivos dos relatórios: rode backend/supabase/relatorios.sql no SQL Editor do Supabase." : traduzir(error.message));
  }
  return { arquivo: caminho, nome: f.name, mime, tam: f.size };
}
async function rlBaixarArquivo(caminho) {
  if (DEMO) { const b = RL_DEMO_ARQ.get(caminho); if (!b) throw new Error("No modo demonstração o arquivo só existe enquanto a página está aberta."); return b; }
  const { data, error } = await sb.storage.from(RL_BUCKET).download(caminho);
  if (error || !data) throw new Error("Arquivo não encontrado no servidor."); return data;
}
async function rlUrl(caminho) {
  const c = RL_URLS.get(caminho); if (c && c.ate > Date.now()) return c.url;
  let url = "";
  if (DEMO) { const b = RL_DEMO_ARQ.get(caminho); url = b ? URL.createObjectURL(b) : ""; }
  else { const { data } = await sb.storage.from(RL_BUCKET).createSignedUrl(caminho, 3600); url = data?.signedUrl || ""; }
  if (url) RL_URLS.set(caminho, { url, ate: Date.now() + 50 * 60000 }); return url;
}
/** Imagens das lâminas: o endereço é buscado depois que o HTML entra na tela. */
function rlCarregarImgs(raiz = document) {
  raiz.querySelectorAll("img[data-rlarq]:not([src])").forEach(async img => { const u = await rlUrl(img.dataset.rlarq); if (u) img.src = u; });
}
/** Foto reduzida para no máximo [max] px (JPEG), para o relatório abrir e exportar rápido. */
async function rlReduzir(blob, nome = "foto.jpg", max = 2000) {
  try {
    const u = URL.createObjectURL(blob), img = new Image(); img.src = u; await img.decode(); URL.revokeObjectURL(u);
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    if (k >= 1 && blob.size < 1.5 * 1048576) return { f: new File([blob], nome, { type: blob.type || "image/jpeg" }), w: img.naturalWidth, h: img.naturalHeight };
    const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.86));
    return { f: new File([b], nome.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }), w: c.width, h: c.height };
  } catch (e) { return { f: new File([blob], nome, { type: blob.type }), w: 0, h: 0 }; }
}

// ---- Tela Relatórios: galeria em miniaturas (ou o editor, quando um relatório está aberto)
function telaRlCentral() {
  rlCarregar();
  if (estado.rlEd && estado.rl) { setTimeout(rlEdMontar, 0); return { titulo: "", sub: "", html: rlAvisoBanco() + rlEditorHtml() }; }
  const t = { titulo: "Central de Relatórios", sub: "Relatórios de qualquer área da obra, montados em lâminas" };
  if (!estado.rl) return { ...t, html: `<div class="vazio">Carregando…</div>` };
  const pode = rlPode(), q = normItem(estado.rlBusca || ""), org = estado.rlOrigem || "", lix = !!estado.rlLixeira;
  const base = lix ? rlItens().filter(x => x.tipo === "relatorio" && x.excluido_em) : rlTipo("relatorio");
  const l = base.filter(r => (!org || (r.dados.origem || "geral") === org) && (!q || normItem([r.dados.titulo, r.dados.criadoPor, r.dados.origem].join(" ")).includes(q)))
    .sort((a, b) => String(b.atualizado_em).localeCompare(String(a.atualizado_em)));
  const ORIG = { geral: "Geral", programacao: "Programação", qualidade: "Qualidade", sesmt: "SESMT" };
  const cartao = r => { const d = r.dados, ij = esc(r.id), vis = (d.laminas || []).filter(x => !x.oculta).length, [W] = RL_TAM[d.orient || "l"];
    return `<div class="rl-card ${d.orient === "p" ? "retrato" : ""}">
      <button class="rl-card-mini" onclick="${lix ? "" : `rlAbrir('${ij}')`}" title="Abrir">${d.laminas?.length ? rlMiniatura(d, d.laminas[0], 0, d.orient === "p" ? 116 : 232) : `<span class="mudo">Sem lâminas</span>`}</button>
      <div class="rl-card-info"><b title="${esc(d.titulo || "")}">${esc(d.titulo || "(sem título)")}</b>
        <small>${vis} lâmina(s)${(d.laminas || []).length > vis ? ` · ${(d.laminas || []).length - vis} oculta(s)` : ""} · ${d.orient === "p" ? "Retrato" : "Paisagem"}</small>
        <small>${esc(ORIG[d.origem || "geral"] || "")} · ${dataHora(r.atualizado_em)}${d.editadoPor ? " · " + esc(d.editadoPor) : ""}</small>
        <span class="rl-card-st ${d.status === "Finalizado" ? "ok" : ""}">${esc(d.status || "Rascunho")}</span></div>
      <div class="rl-card-bts">${lix ? `${pode ? `<button class="bt-sec" onclick="rlRestaurar('${ij}')">↩️ Restaurar</button>` : ""}${ehGerente() ? `<button class="bt-sec perigo" onclick="rlApagarDeVez('${ij}')">Apagar de vez</button>` : ""}`
        : `<button class="bt-ic" title="Abrir e editar" onclick="rlAbrir('${ij}')">✏️</button><button class="bt-ic" title="Apresentar" onclick="rlApresentar('${ij}')">▶️</button>
        <button class="bt-ic" title="PDF" onclick="rlExportar('${ij}','pdf')">📕</button><button class="bt-ic" title="PowerPoint" onclick="rlExportar('${ij}','pptx')">📙</button><button class="bt-ic" title="Word" onclick="rlExportar('${ij}','docx')">📘</button>
        ${pode ? `<button class="bt-ic" title="Duplicar" onclick="rlDuplicar('${ij}')">⧉</button><button class="bt-ic" title="Histórico" onclick="rlHistorico('${ij}')">🕘</button><button class="bt-ic" title="Mandar para a lixeira" onclick="rlParaLixeira('${ij}')">🗑️</button>` : ""}`}</div></div>`; };
  const filtros = `<div class="wla-filtros cartao"><label class="wla-busca">Pesquisar<input value="${esc(estado.rlBusca || "")}" placeholder="Título, autor…" onchange="estado.rlBusca=this.value;desenhar()"></label>
    <label>Área<select onchange="estado.rlOrigem=this.value;desenhar()"><option value="">Todas</option>${Object.entries(ORIG).map(([k, v]) => `<option value="${k}" ${org === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
    <button class="bt-sec ${lix ? "ativo" : ""}" onclick="estado.rlLixeira=!estado.rlLixeira;desenhar()">🗑️ Lixeira (${rlItens().filter(x => x.tipo === "relatorio" && x.excluido_em).length})</button><span class="mudo">${l.length} relatório(s)</span></div>`;
  const novo = pode && !lix ? `<button class="rl-card rl-novo" onclick="dialogoRlNovo()"><span>＋</span><b>Novo relatório</b><small>Em branco ou com dados da Programação ou da Qualidade</small></button>` : "";
  setTimeout(() => rlCarregarImgs(document.getElementById("conteudo") || document), 0);
  return { ...t, acoes: pode ? `<button class="primario" onclick="dialogoRlNovo()">＋ Novo relatório</button>` : "",
    html: rlAvisoBanco() + filtros + `<div class="rl-galeria">${novo}${l.map(cartao).join("")}</div>${!l.length && !pode ? vazio("Nenhum relatório", "Os relatórios criados aparecem aqui.") : ""}` };
}

// ---- Novo relatório
function dialogoRlNovo(origem = "geral", sel = null, titulo = "", modeloId) {
  if (!rlPode()) return;
  const mods = rlTipo("modelo"), padrao = mods.find(m => m.dados.padrao);
  estado.rlNovoSel = sel;
  dialogo("Novo relatório", `<label>Título *<input id="rln_tit" value="${esc(titulo)}" placeholder="Ex.: Relatório semanal de avanço · Semana 47"></label>
    <div class="duas"><label>Orientação<select id="rln_or"><option value="l">Paisagem (horizontal)</option><option value="p" ${rlModelo(modeloId !== undefined ? modeloId : padrao?.id).orient === "p" ? "selected" : ""}>Retrato (vertical)</option></select></label>
    <label>Modelo<select id="rln_mod"><option value="">${esc(RL_PADRAO.nome)}</option>${mods.map(m => `<option value="${esc(m.id)}" ${(modeloId !== undefined ? m.id === modeloId : m === padrao) ? "selected" : ""}>${esc(m.dados.nome)}</option>`).join("")}</select></label></div>
    <label>Começar com<select id="rln_org" onchange="document.getElementById('rln_ql').hidden=this.value!=='qualidade'">
      <option value="geral">Em branco (capa + lâmina de título e texto)</option>
      ${rlFontesDados().map(f => `<option value="${f.k}" ${origem === f.k ? "selected" : ""}>${esc(f.nome)}</option>`).join("")}</select></label>
    <div id="rln_ql" ${origem === "qualidade" ? "" : "hidden"}>${rlCampoRegistrosQl("rln_qlq", sel)}</div>
    <p class="erro-campo" id="rln_erro"></p>`,
    [{ texto: "Cancelar" }, { texto: "Criar", classe: "primario", acao: () => { rlCriar(); return false; } }]);
  if (origem === "geral" && !document.getElementById("rln_tit").value) document.getElementById("rln_tit").focus();
}
async function rlCriar() {
  const tit = val("rln_tit").trim(), e = document.getElementById("rln_erro"); if (!tit) { e.textContent = "Dê um título ao relatório."; return; }
  const orient = val("rln_or"), modeloId = val("rln_mod"), fonte = val("rln_org"), origem = RL_FONTES_DADOS.find(f => f.k === fonte)?.origem || "geral";
  const d = { titulo: tit, orient, modeloId, origem, status: "Rascunho", laminas: [], criadoEm: agoraIso(), criadoPor: quemSou() };
  e.textContent = "Montando as lâminas…";
  try {
    d.laminas.push(rlNovaLamina("capa", d));
    if (fonte === "geral") d.laminas.push(rlNovaLamina("titulo-texto", d));
    else d.laminas.push(...await rlLaminasDe(fonte, d, val("rln_qlq"), fonte === "qualidade" ? estado.rlNovoSel : null));
  } catch (x) { console.error(x); e.textContent = x.message || String(x); return; }
  const reg = { id: "rel:" + crypto.randomUUID(), tipo: "relatorio", dados: d };
  if (!(await gravarRl([reg], true))) { e.textContent = "Não foi possível salvar. Veja o aviso."; return; }
  document.getElementById("dlg").close();
  estado.ferramenta = "relatorios"; estado.aba = "rlcentral"; rlAbrir(reg.id);
}
function rlSelQualidade(q) {
  const l = [...qlTipo("sit"), ...qlTipo("rnc")];
  return l.filter(x => q === "todos" || (q === "abertos" && qlAberto(x)) || x.tipo === q).sort((a, b) => String(a.dados.num).localeCompare(String(b.dados.num), "pt-BR", { numeric: true })).map(x => x.id);
}
async function rlDuplicar(id) {
  const x = rlReg(id); if (!x || !rlPode()) return;
  const d = JSON.parse(JSON.stringify(x.dados)); d.titulo += " (cópia)"; d.status = "Rascunho"; d.criadoEm = agoraIso(); d.criadoPor = quemSou();
  if (await gravarRl([{ id: "rel:" + crypto.randomUUID(), tipo: "relatorio", dados: d }])) aviso("Cópia criada.");
}
async function rlParaLixeira(id) {
  const x = rlReg(id); if (!x || !rlPode() || !confirm(`Mandar "${x.dados.titulo || x.dados.nome}" para a lixeira? Dá para restaurar depois.`)) return;
  if (await gravarRl([{ ...x, excluido_em: agoraIso(), dados: { ...x.dados, excluidoPor: quemSou() } }])) aviso("Enviado para a lixeira.");
}
async function rlRestaurar(id) { const x = rlReg(id); if (x && await gravarRl([{ ...x, excluido_em: null }])) aviso("Restaurado."); }
async function rlApagarDeVez(id) {
  const x = rlReg(id); if (!x || !ehGerente() || !confirm(`Apagar de vez "${x.dados.titulo || x.dados.nome}"? Isso não pode ser desfeito.`)) return;
  const { error } = await sb.from("rel_itens").delete().eq("id", id); if (error) return aviso(traduzir(error.message));
  estado.rl.itens = rlItens().filter(q => q.id !== id); desenhar(); aviso("Apagado de vez.");
}
async function rlHistorico(id) {
  const x = rlReg(id); if (!x) return;
  leitura(`Histórico · ${x.dados.titulo || x.dados.nome || ""}`, `<p class="mudo">Criado em ${dataHora(x.dados.criadoEm)} por ${esc(x.dados.criadoPor || "—")}.</p><div id="rlHist" class="mudo">Buscando…</div>`, true);
  const h = await historicoDe("rel_itens", id), box = document.getElementById("rlHist"); if (!box) return;
  if (h === null) { box.textContent = "O histórico aparece depois que o relatorios.sql for rodado no Supabase."; return; }
  box.innerHTML = h.length ? `<p>Versões anteriores guardadas (a mais nova primeiro). "Restaurar" volta o relatório para aquela versão, e a atual também fica guardada.</p><ul class="sm-hist">${h.map(r => `<li><b>${dataHora(r.em)}</b> · ${esc(nomeDe(r.por))} · ${(r.dados?.dados?.laminas || []).length} lâmina(s)
    ${r.dados?.dados && rlPode() ? ` <button class="link" onclick="rlRestaurarVersao('${esc(id)}',${r.id})">Restaurar esta versão</button>` : ""}</li>`).join("")}</ul>` : "Nenhuma alteração registrada ainda.";
  estado.rlHist = h;
}
async function rlRestaurarVersao(id, hid) {
  const x = rlReg(id), h = (estado.rlHist || []).find(r => r.id === hid); if (!x || !h?.dados?.dados) return;
  if (!confirm(`Voltar o relatório para a versão de ${dataHora(h.em)}?`)) return;
  if (await gravarRl([{ ...x, dados: { ...h.dados.dados, editadoPor: quemSou(), editadoEm: agoraIso() } }])) { document.getElementById("dlg").close(); aviso("Versão restaurada."); }
}

// ---- Lâminas prontas a partir dos outros módulos (sem duplicar dados: as lâminas guardam o que foi exibido naquele dia)
function rlLaminasProgramacao(d) {
  const p = typeof programacaoAtual === "function" ? programacaoAtual() : null;
  if (!p) throw new Error("Não há programação aberta para montar o relatório.");
  const ativ = filtrarLinhas(p).filter(l => l.t === "a"), dias = diasValidos(p, null), grupos = {};
  ativ.forEach(l => { const k = String(l.disciplina || "Sem disciplina").trim() || "Sem disciplina"; (grupos[k] = grupos[k] || []).push(l); });
  const linhas = Object.entries(grupos).map(([k, l]) => { const i = indicadores(l, dias, SEMANA_TODA); return { k, n: l.length, ppc: i.ppc, ipc: i.ipc }; }).sort((a, b) => a.k.localeCompare(b.k, "pt-BR"));
  const geral = indicadores(ativ, dias, SEMANA_TODA), fmt = v => isFinite(v) ? num(v * 100) + "%" : "—";
  const L1 = rlNovaLamina("grafico", d), L2 = rlNovaLamina("tabela", d);
  L1.elementos[0].texto = `PPC por disciplina · ${rotuloSemana(p)}`;
  const g = L1.elementos.find(x => x.t === "grafico"); g.titulo = `PPC geral ${fmt(geral.ppc)}`; g.serie = "PPC (%)"; g.dados = linhas.map(x => ({ rot: x.k, val: isFinite(x.ppc) ? Math.round(x.ppc * 100) : 0 }));
  L2.elementos[0].texto = `Resumo da semana · ${rotuloSemana(p)}`;
  const t = L2.elementos.find(x => x.t === "tabela"); t.linhas = [["Disciplina", "Atividades", "PPC", "IPC"], ...linhas.map(x => [x.k, String(x.n), fmt(x.ppc), fmt(x.ipc)]), ["Total", String(ativ.length), fmt(geral.ppc), fmt(geral.ipc)]];
  return [L1, L2];
}
/** Uma lâmina por SIT/RNC: dados à esquerda e até 4 fotos à direita; fotos a mais vão para lâminas seguintes.
 * As fotos são copiadas para a pasta dos relatórios, para o relatório continuar completo mesmo se o anexo sair da SIT/RNC. */
async function rlLaminasQualidade(d, ids) {
  const regs = ids.map(qlReg).filter(Boolean); if (!regs.length) throw new Error("Nenhuma SIT ou RNC para o relatório.");
  const [W, H] = RL_TAM[d.orient], out = [];
  for (const x of regs) {
    const D = QL_DEF[x.tipo], dd = x.dados, fotos = (dd.anexos || []).filter(qlEhFoto);
    const campos = D.campos.filter(([k]) => !["num", "observacoes"].includes(k) && dd[k]).map(([k, rot, tp]) => [rot.replace(" *", ""), tp === "data" ? dataBR(dd[k]) : tp === "sit" ? (qlReg(dd[k])?.dados.num || "") : String(dd[k])]);
    const copias = [];
    for (const a of fotos) { try { const r = await rlReduzir(await qlBaixarArquivo(a.arquivo), a.nome, 1800); copias.push({ ...(await rlEnviarArquivo(r.f, "img")), legenda: a.legenda || a.nome, w: r.w, h: r.h }); } catch (e) { console.warn(e); } }
    for (let i = 0; i === 0 || i < copias.length; i += 4) {
      const L = { id: rlId(), oculta: false, elementos: [] }, M = 36, topo = 84, alt = H - topo - 60;
      L.elementos.push(rlEl("texto", { x: M, y: 70 - 6, w: W - 2 * M, h: 36, texto: `${D.nome} ${dd.num}${i ? " (continuação)" : ""} · ${dd.status}`, tam: 22, negrito: true, cor: "primaria" }));
      const tw = copias.length ? (W - 2 * M) * 0.42 : W - 2 * M;
      if (!i) L.elementos.push(rlEl("tabela", { x: M, y: topo + 20, w: tw, h: Math.min(alt - 20, 24 * campos.length + 10), cab: false, tam: 11, linhas: campos }));
      const fx = i ? M : M + tw + 16, fw = (i ? W - 2 * M : W - 2 * M - tw - 16), grupo = copias.slice(i, i + 4), cols = grupo.length > 1 ? 2 : 1, rows = Math.ceil(grupo.length / 2) || 1;
      const cw = (fw - (cols - 1) * 12) / cols, ch = (alt - 20 - (rows - 1) * 12) / rows;
      grupo.forEach((c, k) => { const cx = fx + (k % cols) * (cw + 12), cy = topo + 20 + Math.floor(k / cols) * (ch + 12);
        const ih = c.w && c.h ? Math.min(ch - 24, cw * c.h / c.w) : ch - 24; // a legenda fica logo abaixo da foto
        L.elementos.push(rlEl("imagem", { x: cx, y: cy, w: cw, h: ih, arquivo: c.arquivo, ajuste: "conter" }));
        L.elementos.push(rlEl("texto", { x: cx, y: cy + ih + 2, w: cw, h: 22, texto: c.legenda, tam: 11, alinhar: "centro", cor: "#444444" })); });
      out.push(L);
    }
  }
  return out;
}
