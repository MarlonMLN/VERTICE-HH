// ------------------------------------------------------------------ Solicitação de Compras (pedido do MARLON, 19/11/2026)
/**
 * Ferramenta do Mapa de Suprimentos para criar a SC no modelo PAREX (FO-012-016):
 * - Nº automático e único entre todas as contas: SC-<empresa>-<obra>-<disciplina>-<ano>-<seq.>, ex. SC-PAR-CAR-EL-2026-001.
 *   O sequencial vem da função do banco sup_proximo_numero (suprimentos.sql), que nunca entrega o mesmo número duas vezes.
 * - Uma SC pode ter várias abas (tipos de compra); cada aba vira uma aba do Excel com o mesmo cabeçalho.
 * - Verde (digitável): descrição, referência/especificação, qtd., unidade, item PQ, prazo, similar atende? e informações.
 * - Rosa (Configurações da SC): projeto, local, solicitante, formulário, revisão, códigos da empresa e da obra, logo.
 * - Laranja (automático): data do dia em que o Excel é baixado.
 * A SC fica gravada como as outras ("sc" em sup_itens): aparece em Compras para acompanhar status, pedido e entrega,
 * e os itens com Item PQ entram no Mapa como solicitados.
 */
const SC_DISC = [["EL", "Elétrica"], ["ME", "Mecânica"], ["CI", "Civil"], ["ES", "Estrutura"], ["TU", "Tubulação"], ["IN", "Instrumentação"]];
const SC_CFG_PADRAO = { empresaCod: "PAR", obraCod: "CAR", projeto: "", local: "", formulario: "FO-012-016", rev: "0", titulo: "SOLICITAÇÃO DE COMPRAS", subtitulo: "Gerenciamento de Aquisições", logo: "" };
const scCfg = () => ({ ...SC_CFG_PADRAO, ...(supCfg().sc || {}) });
/** Nome de quem solicita/elabora: o da configuração pessoal da SC ou o nome da conta. */
const scMeuNome = () => (supCfg().pessoas || {})[meuId()] || estado.perfil?.nome || "";
const scEhDoc = s => Array.isArray(s?.dados?.abas);
// Depois de enviada ao suprimentos o técnico não muda mais a SC (fluxo-compras.js); o administrador continua podendo.
const scPodeEditar = s => podeEditarFerr("suprimentos") && !ehSupEquipe() && (!s || ehGerente() || ((s.dados.conta === meuId() || !s.dados.conta) && !s.dados.envio_em));
const scVazia = () => ({ desc: "", ref: "", qtd: "", un: "", itemPq: "", prazo: "", similar: "" });

// ---- Tela: lista das SCs e editor
function telaSupSol() {
  // SC salva abre em Visualizar (modelo da SC moderno); o layout de elaboração só aparece ao clicar em Editar (pedido do MARLON, 02/12/2026).
  if (estado.scAberta) return estado.scAberta === "novo" || estado.scEditando ? telaScEditor() : telaScVer();
  const f = estado.supS || {}, q = normItem(f.q || ""), ed = podeEditarFerr("suprimentos") && !ehSupEquipe(), vis = scVisaoAtual();
  const todas = supTipo("sc").filter(scEhDoc).sort((a, b) => String(b.dados.envio_em || b.dados.criado || "").localeCompare(String(a.dados.envio_em || a.dados.criado || "")) || String(b.dados.num || "").localeCompare(String(a.dados.num || "")));
  const l = todas.filter(s => scNaVisao(s, vis) && (!f.disc || s.dados.discCod === f.disc) && (!f.st || s.dados.status === f.st))
    .filter(s => !q || normItem([s.dados.num, s.dados.descricao, s.dados.fluig, s.dados.solicitante, s.dados.comprador, ...(s.dados.abas || []).flatMap(a => [a.nome, ...a.itens.map(i => i.desc + " " + i.ref + " " + i.itemPq)])].join(" ")).includes(q));
  const marc = estado.scMarc || (estado.scMarc = new Set()), marcaveis = l.filter(scMarcavel).map(s => s.id), comMarca = marcaveis.length > 0;
  const abas = abasPagina(scVisoes().map(([k, t]) => [k, t + scContaVisao(todas, k)]), vis, "scTrocarVisao");
  const filtros = `<div class="wla-filtros cartao">${supSel("supS", "disc", "Disciplina", SC_DISC.map(([k, t]) => [k, `${k} · ${t}`]), "Todas")}${supSel("supS", "st", "Status", SUP_ST)}
    ${supBusca("supS", "Nº SC, descrição, Fluig, comprador, item")}<span class="mudo">${l.length} solicitação(ões)</span><span class="espaco"></span>${scBarraAcoes()}</div>`;
  const linha = s => { const d = s.dados, idj = esc(s.id), n = (d.abas || []).reduce((t, a) => t + a.itens.filter(i => i.desc).length, 0);
    const bts = [`<button class="bt-ic" title="Acompanhar: etapas, comprador, Fluig e histórico" onclick="dialogoScFluxo('${idj}')">🔍</button>`,
      scPodeDestinar(s) ? `<button class="bt-ic" title="Destinar comprador" onclick="scDestinar(['${idj}'])">👤</button>` : "",
      scPodeAtualizar(s) ? `<button class="bt-ic" title="Atualizar a compra: nº Fluig e status" onclick="dialogoScCompra('${idj}')">✏️</button>` : "",
      scPodeEntregar(s) ? `<button class="bt-ic" title="Material chegou: marcar entregue com o local e o responsável" onclick="dialogoScEntregue('${idj}')">✅</button>` : "",
      scPodeEditar(s) ? `<button class="bt-ic" title="Editar a SC" onclick="abrirSc('${idj}', true)">✏️</button>` : "",
      `<button class="bt-ic" title="Baixar Excel no modelo da SC" onclick="exportarSc('${idj}')">📥</button>`,
      scPodeEditar(s) && !scNoFluxo(s) ? `<button class="bt-ic" title="Excluir" onclick="excluirSup('${idj}')">🗑️</button>` : ""].join("");
    return `<tr onclick="abrirSc('${idj}')" style="cursor:pointer">${comMarca ? `<td onclick="event.stopPropagation()">${scMarcavel(s) ? `<input type="checkbox" ${marc.has(s.id) ? "checked" : ""} onchange="scMarcar('${idj}',this.checked)">` : ""}</td>` : ""}
      <td class="mono"><b>${esc(d.num || "(sem número)")}</b></td><td class="sup-desc">${esc(d.descricao || "")}</td><td>${d.data ? dataBR(d.data) : ""}</td><td>${esc(d.discCod || "")}</td><td>${esc(d.solicitante || "")}</td>
      <td class="num">${n}</td><td class="sc-st-cel">${supStatus(d.status)}${scEtapasHtml(d)}${scPodeEncerrar(s) ? `<button class="primario sc-bt-enviar" onclick="event.stopPropagation();scEncerrar('${idj}')" title="Dar baixa: fecha o ciclo de compra desta SC">🔒 Encerrar SC</button>` : ""}${scBotaoProximo(s, "primario sc-bt-enviar")}</td><td class="mono">${esc(d.fluig || "")}</td><td>${esc(d.comprador || "")}</td>
      <td>${d.envio_em ? dataBR(d.envio_em.slice(0, 10)) : ""}</td><td>${d.previsao ? dataBR(d.previsao) : ""}</td>
      <td class="wla-bts" onclick="event.stopPropagation()">${bts}</td></tr>`; };
  const vazioTxt = ehSupEquipe() ? "Nenhuma SC nesta lista." : vis === "todas" ? "Nenhuma solicitação ainda. Clique em <b>＋ Nova SC</b>." : "Nenhuma SC nesta lista.";
  const html = supAvisoBanco() + abas + filtros + `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab sc-fluxo"><thead><tr>${comMarca ? `<th><input type="checkbox" title="Marcar todas" ${marcaveis.length && marcaveis.every(id => marc.has(id)) ? "checked" : ""} onchange="scMarcarTodas(this.checked, ${esc(JSON.stringify(marcaveis))})"></th>` : ""}<th>Nº SC</th><th class="sup-desc">Descrição / referência</th><th>Data</th><th>Disc.</th><th>Solicitante</th><th>Itens</th><th>Status</th><th>Nº SC Fluig</th><th>Comprador</th><th>Enviada em</th><th>Previsão</th><th></th></tr></thead>
    <tbody>${l.map(linha).join("") || `<tr><td colspan="13" class="mudo">${vazioTxt}</td></tr>`}</tbody></table></div></div>`;
  const sub = ehSupEquipe() ? (ehSupSupervisao() ? "SCs enviadas pelos técnicos: destine o comprador e acompanhe até a entrega." : "SCs destinadas a você: poste no Fluig, coloque o número e atualize o status.")
    : "Crie e salve as SCs; envie uma ou várias ao suprimentos e acompanhe o comprador, o Fluig e a entrega.";
  return { titulo: "Suprimentos · Solicitações de compra", sub,
    acoes: (ed ? `<button class="primario" onclick="novaSc()">＋ Nova SC</button><button class="bt-sec" onclick="dialogoScCfg()">⚙ Configurações da SC</button><button class="bt-sec" onclick="dialogoScEmailCfg()">✉️ E-mail da SC</button>` : ""), html };
}
function abrirSc(id, editar = false) { const s = supReg(id); if (!s) return; estado.scAberta = id; estado.scRasc = JSON.parse(JSON.stringify(s.dados)); estado.scAba = 0; estado.scEditando = editar && scPodeEditar(s); estado.scSujo = false; desenhar(); }
function editarSc() { const s = supReg(estado.scAberta); if (!s || !scPodeEditar(s)) return; estado.scRasc = JSON.parse(JSON.stringify(s.dados)); estado.scEditando = true; estado.scSujo = false; desenhar(); }
function novaSc() {
  estado.scAberta = "novo"; estado.scAba = 0;
  estado.scRasc = { num: "", discCod: "EL", data: hoje(), solicitante: scMeuNome(), conta: meuId(), status: "SC EM ELABORAÇÃO", abas: [{ nome: "Materiais", itens: [scVazia(), scVazia(), scVazia()], info: "" }] };
  desenhar();
}
function fecharSc() {
  if (estado.scSujo && !confirm("Sair sem salvar as mudanças da SC?")) return;
  // Editando uma SC já salva: Voltar volta para a visualização dela; senão, para a lista.
  if (estado.scEditando && estado.scAberta !== "novo" && supReg(estado.scAberta)) { estado.scEditando = false; estado.scSujo = false; estado.scRasc = JSON.parse(JSON.stringify(supReg(estado.scAberta).dados)); return desenhar(); }
  estado.scAberta = null; estado.scRasc = null; estado.scSujo = false; estado.scEditando = false; desenhar();
}

function telaScEditor() {
  const d = estado.scRasc, reg = estado.scAberta === "novo" ? null : supReg(estado.scAberta), ed = scPodeEditar(reg), c = scCfg();
  const ia = Math.min(estado.scAba || 0, d.abas.length - 1), aba = d.abas[ia], dis = ed ? "" : "disabled";
  const pq = (supPQ()?.itens || []).filter(p => p.un);
  const numPrev = d.num || `${scPrefixo(d.discCod)}-${"…"}`;
  const abas = `<div class="sc-abas">${d.abas.map((a, i) => `<button class="${i === ia ? "sel" : ""}" onclick="estado.scAba=${i};desenhar()">${esc(a.nome || "Aba " + (i + 1))}</button>`).join("")}
    ${ed ? `<button class="sc-aba-mais" onclick="scNovaAba()" title="Nova aba (outro tipo de compra)">＋ Nova aba</button>` : ""}</div>`;
  const cel = (i, k, extra = "") => `<td class="sc-v"><input ${dis} value="${esc(aba.itens[i][k] ?? "")}" oninput="scCampo(${i},'${k}',this.value)" ${extra}></td>`;
  const linhas = aba.itens.map((it, i) => `<tr><td class="c">${i + 1}</td>${cel(i, "desc")}${cel(i, "ref")}${cel(i, "qtd", `inputmode="decimal" class="c"`)}${cel(i, "un", `list="scUns" class="c"`)}${cel(i, "itemPq", `list="scPq" class="c"`)}${cel(i, "prazo", `class="c" placeholder="dd/mm/aaaa ou dias"`)}
    <td class="sc-v"><select ${dis} onchange="scCampo(${i},'similar',this.value)">${["", "SIM", "NÃO"].map(o => `<option ${it.similar === o ? "selected" : ""}>${o}</option>`).join("")}</select></td>
    <td>${ed ? `<button class="bt-ic" title="Tirar a linha" onclick="scTirarLinha(${i})">✕</button>` : ""}</td></tr>`).join("");
  const rosa = (rot, v) => `<div><span>${rot}</span><b class="sc-rosa">${esc(v || "—")}</b></div>`;
  const html = `<div class="cartao sc-cab">
      <div class="sc-logo"><img src="${esc(scLogo(c))}" alt="Logo"><div><b>${esc(c.titulo)}</b><span>${esc(c.subtitulo)}</span></div></div>
      <div class="sc-meta"><div><span>Nº SC</span><b class="sc-num">${esc(numPrev)}</b></div>
        <div><span>Disciplina</span><select ${d.num ? "disabled title=\"O número já foi gerado com esta disciplina\"" : dis} onchange="estado.scRasc.discCod=this.value;estado.scSujo=true;desenhar()">${SC_DISC.map(([k, t]) => `<option value="${k}" ${d.discCod === k ? "selected" : ""}>${k} · ${t}</option>`).join("")}</select></div>
        <div><span>Data</span><b class="sc-laranja" title="Automático: data do dia em que o Excel é baixado">${dataBR(hoje())}</b></div>
        <div><span>Nº da proposta</span><input ${dis} value="${esc(d.proposta || "")}" oninput="estado.scRasc.proposta=this.value;estado.scSujo=true"></div></div>
      <div class="sc-meta">${rosa("Projeto", c.projeto)}${rosa("Local", c.local)}${rosa("Solicitante", d.solicitante || scMeuNome())}</div>
      <div class="sc-meta">${rosa("PMO", c.formulario)}${rosa("Rev.", c.rev)}<div><span>Status</span>${supStatus(d.status)}${scEtapasHtml(d)}</div>${d.comprador ? `<div><span>Comprador</span><b>${esc(d.comprador)}</b></div>` : ""}</div>
      <div class="sc-meta sc-ref"><div><span>Descrição / referência</span><input ${dis} value="${esc(d.descricao || "")}" placeholder="Ex.: Compra de leitos de cabos e acessórios para a EL. 544,00" oninput="estado.scRasc.descricao=this.value;estado.scSujo=true"></div>
        <div><span>Nº SC Fluig</span><input ${dis || (d.envio_em && !ehGerente()) ? "disabled" : ""} value="${esc(d.fluig || "")}" placeholder="${d.envio_em ? "O comprador coloca ao postar no Fluig" : "Número da SC no Fluig"}" oninput="estado.scRasc.fluig=this.value;estado.scSujo=true"></div></div></div>
    ${reg && scNoFluxo(reg) ? `<div class="cartao">${scResumoFluxo(reg)}</div>` : ""}
    ${reg && !scNoFluxo(reg) && reg.dados.deacordo ? `<div class="cartao">${scDeAcordoHtml(reg)}</div>` : ""}
    ${ed && !d.envio_em && !ehSupEquipe() ? `<div class="cartao sc-faixa-enviar"><span>${scFaixaTexto(reg)}</span><button class="primario" onclick="scProximoDoEditor()">${scProximoRotulo(reg)}</button></div>` : ""}
    ${abas}
    <div class="cartao wla-tab-box">
      ${ed ? `<div class="sc-aba-cab"><label>Nome da aba<input value="${esc(aba.nome)}" oninput="scNomeAba(this.value)" onchange="desenhar()"></label>${d.abas.length > 1 ? `<button class="bt-sec" onclick="scTirarAba()">Excluir esta aba</button>` : ""}</div>` : ""}
      <div class="wla-rolagem"><table class="wla-tab sc-tab"><thead><tr><th>Item</th><th class="sc-desc">Descrição</th><th>Referência / especificação</th><th>Qtd.</th><th>Unidade</th><th>Item PQ</th><th>Prazo para atendimento</th><th>Similar atende?</th><th></th></tr></thead>
      <tbody>${linhas}</tbody></table></div>
      ${ed ? `<button class="bt-sec" style="margin-top:8px" onclick="scNovaLinha()">＋ Linha</button>` : ""}
      <label class="sc-info">Informações complementares<textarea class="sc-v-area" rows="3" ${dis} oninput="estado.scRasc.abas[${ia}].info=this.value;estado.scSujo=true">${esc(aba.info || "")}</textarea></label>
      <p class="mudo" style="font-size:12px;margin:8px 0 0"><span class="sc-leg verde"></span>digitável · <span class="sc-leg rosa"></span>vem de Configurações da SC · <span class="sc-leg laranja"></span>data do dia do download</p></div>
    <datalist id="scUns">${["un", "pç", "m", "m²", "m³", "kg", "t", "cj", "vb", "l", "rl", "br", "cx", "par", "jg", "h", "dia", "mês"].map(o => `<option value="${o}">`).join("")}</datalist>
    <datalist id="scPq">${pq.map(p => `<option value="${esc(p.item)}">${esc(String(p.desc).slice(0, 90))} (${esc(p.un)})</option>`).join("")}</datalist>`;
  return { titulo: d.num ? `SC ${supScRotulo(d)}` : "Nova solicitação de compras", sub: `${d.abas.length} aba(s) · ${d.abas.reduce((t, a) => t + a.itens.filter(i => i.desc).length, 0)} item(ns) preenchido(s)`,
    acoes: `<button class="bt-sec" onclick="fecharSc()">← Voltar</button>${ed ? `<button class="primario" onclick="salvarSc()">Salvar</button>` : ""}${ed && !d.envio_em && !ehSupEquipe() ? `<button class="primario" onclick="scProximoDoEditor()">${scProximoRotulo(reg)}</button>` : ""}${reg && scPodeAtualizar(reg) ? `<button class="primario" onclick="dialogoScCompra('${esc(reg.id)}')">✏️ Atualizar compra</button>` : ""}${reg && scPodeEntregar(reg) ? `<button class="bt-sec" onclick="dialogoScEntregue('${esc(reg.id)}')">✅ Marcar entregue</button>` : ""}<button class="bt-sec" onclick="exportarSc()">📥 Baixar Excel</button>`, html };
}
/** Visualizar a SC salva: o modelo da SC da empresa (FO-012-016) num formato moderno, só leitura. */
function telaScVer() {
  const reg = supReg(estado.scAberta); if (!reg) { estado.scAberta = null; return telaSupSol(); }
  const d = reg.dados, c = scCfg(), pq = new Map((supPQ()?.itens || []).map(p => [p.item, p]));
  const abas = (d.abas || []).filter(a => a.itens.some(i => String(i.desc || "").trim())), nIt = abas.reduce((t, a) => t + a.itens.filter(i => i.desc).length, 0);
  const campo = (rot, v, cls = "") => `<div class="scv-campo ${cls}"><span>${rot}</span><b>${v || "—"}</b></div>`;
  const tab = a => `<section class="scv-aba"><h4>${esc(a.nome || "Itens")}<small>${a.itens.filter(i => i.desc).length} item(ns)</small></h4>
    <div class="scv-rolagem"><table class="scv-tab"><thead><tr><th>Item</th><th class="scv-desc">Descrição</th><th>Referência / especificação</th><th>Qtd.</th><th>Un.</th><th>Item PQ</th><th>Prazo</th><th>Similar atende?</th></tr></thead>
    <tbody>${a.itens.filter(i => i.desc).map((i, k) => `<tr><td class="c">${k + 1}</td><td class="scv-desc">${esc(i.desc)}</td><td>${esc(i.ref || "")}</td><td class="num">${supQ(supNum(i.qtd))}</td><td class="c">${esc(i.un || "")}</td>
      <td class="c mono" title="${esc(pq.get(String(i.itemPq || "").trim())?.desc || "")}">${esc(i.itemPq || "")}</td><td class="c">${esc(i.prazo || "")}</td><td class="c">${esc(i.similar || "")}</td></tr>`).join("")}</tbody></table></div>
    ${a.info ? `<div class="scv-info"><span>Informações complementares</span><p>${esc(a.info)}</p></div>` : ""}</section>`;
  const html = `<article class="cartao scv">
      <header class="scv-cab"><div class="scv-marca"><img src="${esc(scLogo(c))}" alt="Logo"><div><b>${esc(c.titulo)}</b><span>${esc(c.subtitulo)}</span></div></div>
        <div class="scv-num"><span>Nº SC</span><b>${esc(d.num || "")}</b>${supStatus(d.status)}${scEtapasHtml(d)}</div></header>
      ${d.descricao ? `<p class="scv-ref">${esc(d.descricao)}</p>` : ""}
      <div class="scv-grade">${campo("Data", d.data ? dataBR(d.data) : "")}${campo("Disciplina", esc(`${d.discCod || ""} · ${(SC_DISC.find(([k]) => k === d.discCod) || [, ""])[1]}`))}${campo("Solicitante", esc(d.solicitante || ""))}${campo("Nº da proposta", esc(d.proposta || ""))}
        ${campo("Projeto", esc(c.projeto || ""))}${campo("Local", esc(c.local || ""))}${campo("Nº SC Fluig", d.fluig ? `<span class="mono">${esc(d.fluig)}</span>` : "")}${campo("Comprador", esc(d.comprador || ""))}</div>
      ${abas.map(tab).join("") || `<p class="mudo">Sem itens.</p>`}
      <footer class="scv-rodape"><span>PMO <b>${esc(c.formulario)}</b></span><span>Rev. <b>${esc(c.rev)}</b></span><span>${nIt} item(ns) · ${abas.length} aba(s)</span></footer></article>
    ${scNoFluxo(reg) || d.status !== "SC EM ELABORAÇÃO" ? `<div class="cartao">${scResumoFluxo(reg)}${scHistHtml(d)}</div>` : ""}`;
  const bts = [`<button class="bt-sec" onclick="fecharSc()">← Voltar</button>`,
    scPodeEditar(reg) ? `<button class="bt-sec" onclick="editarSc()">✏️ Editar</button>` : "",
    scBotaoProximo(reg, "primario"),
    scPodeAtualizar(reg) ? `<button class="primario" onclick="dialogoScCompra('${esc(reg.id)}')">✏️ Atualizar compra</button>` : "",
    scPodeEntregar(reg) ? `<button class="primario" onclick="dialogoScEntregue('${esc(reg.id)}')">✅ Marcar entregue</button>` : "",
    scPodeEncerrar(reg) ? `<button class="primario" onclick="scEncerrar('${esc(reg.id)}')">🔒 Encerrar SC</button>` : "",
    `<button class="bt-sec" onclick="exportarSc('${esc(reg.id)}')">📥 Baixar Excel</button>`].join("");
  return { titulo: `SC ${d.num || ""}`, sub: esc(d.descricao || "Solicitação de compras"), acoes: bts, html };
}
function scCampo(i, k, v) {
  const it = estado.scRasc.abas[Math.min(estado.scAba || 0, estado.scRasc.abas.length - 1)].itens[i]; it[k] = v; estado.scSujo = true;
  if (k === "itemPq" && v && !it.desc) { const p = (supPQ()?.itens || []).find(x => x.item === v.trim()); if (p) { it.desc = p.desc; it.un = it.un || p.un; desenhar(); } }
}
const scAbaAtual = () => estado.scRasc.abas[Math.min(estado.scAba || 0, estado.scRasc.abas.length - 1)];
function scNovaLinha() { scAbaAtual().itens.push(scVazia()); estado.scSujo = true; desenhar(); }
function scTirarLinha(i) { const a = scAbaAtual(); a.itens.splice(i, 1); if (!a.itens.length) a.itens.push(scVazia()); estado.scSujo = true; desenhar(); }
function scNovaAba() {
  const nomes = ["Materiais", "Serviços", "Equipamentos", "Locação", "Ferramentas", "Consumíveis", "EPI"], usados = new Set(estado.scRasc.abas.map(a => a.nome));
  estado.scRasc.abas.push({ nome: nomes.find(n => !usados.has(n)) || `Aba ${estado.scRasc.abas.length + 1}`, itens: [scVazia(), scVazia(), scVazia()], info: "" });
  estado.scAba = estado.scRasc.abas.length - 1; estado.scSujo = true; desenhar();
}
function scNomeAba(v) { scAbaAtual().nome = v.replace(/[\\/?*[\]:]/g, "").slice(0, 31); estado.scSujo = true; }
function scTirarAba() { if (!confirm(`Excluir a aba "${scAbaAtual().nome}" e os itens dela?`)) return; estado.scRasc.abas.splice(estado.scAba, 1); estado.scAba = 0; estado.scSujo = true; desenhar(); }

// ---- Número automático e único
const scPrefixo = disc => { const c = scCfg(); return ["SC", c.empresaCod, c.obraCod, disc || "EL", hoje().slice(0, 4)].filter(Boolean).join("-"); };
/** Próximo número: o banco guarda o último de cada prefixo e entrega o seguinte (nunca repete, mesmo com várias contas).
 * REGRA do MARLON (02/12/2026): o número é único para sempre; apagar uma SC não devolve o número (o contador não volta). */
async function scProximoNumero(disc) {
  const pre = scPrefixo(disc), usados = supTipo("sc").map(s => s.dados.num || "").filter(n => n.startsWith(pre + "-")).map(n => Number(n.slice(pre.length + 1)) || 0);
  let n = null;
  try { const { data, error } = await sb.rpc("sup_proximo_numero", { p_chave: pre, p_minimo: usados.length ? Math.max(...usados) : 0 }); if (!error && Number(data) > 0) n = Number(data); } catch (e) {}
  if (n == null) {
    if (!DEMO) { aviso("Falta a numeração automática no banco: rode backend/supabase/suprimentos.sql de novo no SQL Editor do Supabase."); return null; }
    // modo demonstração: guarda o último número entregue, então apagar uma SC não faz o número voltar
    const ult = estado.scUltDemo = estado.scUltDemo || {}; n = Math.max(ult[pre] || 0, usados.length ? Math.max(...usados) : 0) + 1; ult[pre] = n;
  }
  return `${pre}-${String(n).padStart(3, "0")}`;
}
async function salvarSc() {
  const d = estado.scRasc; if (!d) return;
  d.abas.forEach(a => { a.itens = a.itens.filter((it, i, l) => Object.values(it).some(v => String(v || "").trim()) || l.length === 1); });
  if (!d.abas.some(a => a.itens.some(i => String(i.desc || "").trim()))) return aviso("Preencha a descrição de pelo menos um item.");
  const faltaQtd = d.abas.flatMap(a => a.itens).filter(i => i.desc && !(supNum(i.qtd) > 0)); if (faltaQtd.length) return aviso(`Coloque a quantidade de "${faltaQtd[0].desc.slice(0, 50)}".`);
  d.descricao = String(d.descricao || "").trim(); d.fluig = String(d.fluig || "").trim();
  { const c = scItensCompletos(d); if (c.length) return aviso(scAvisoCompletos(c)); }
  if (!d.num) { const n = await scProximoNumero(d.discCod); if (!n) return; d.num = n; }
  const quem = estado.perfil?.nome || "", novo = estado.scAberta === "novo", id = novo ? "sc:" + novoId() : estado.scAberta;
  const pqOk = new Set((supPQ()?.itens || []).map(p => p.item));
  d.itens = d.abas.flatMap(a => a.itens).filter(i => i.itemPq && pqOk.has(String(i.itemPq).trim()) && supNum(i.qtd) > 0).map(i => ({ item: String(i.itemPq).trim(), qtd: supNum(i.qtd) }));
  d.disc = (SC_DISC.find(([k]) => k === d.discCod) || [, ""])[1].toUpperCase();
  // De acordo do fiscal vale para os itens que ele viu: se os itens mudaram, o de acordo cai e precisa ser pedido de novo.
  const antes = novo ? null : supReg(estado.scAberta)?.dados;
  if (antes?.deacordo && !d.envio_em && JSON.stringify(antes.abas) !== JSON.stringify(d.abas)) {
    if (!confirm("Os itens mudaram depois do pedido de de acordo do fiscal. Salvando, o de acordo é retirado e você precisa pedir de novo. Continuar?")) return;
    delete d.deacordo; d.status = "SC EM ELABORAÇÃO"; scHist(d, "Itens alterados: de acordo do fiscal retirado");
  }
  d.hist = (d.hist || []).concat(novo ? [{ em: supAgora(), status: d.status, por: quem, txt: `SC ${d.num} criada` }] : []);
  d.criado = d.criado || hoje();
  if (await gravarSup([{ id, tipo: "sc", atualizado_em: supAgora(), dados: JSON.parse(JSON.stringify(d)) }], true)) {
    estado.scAberta = id; estado.scSujo = false; estado.scEditando = false; desenhar(); aviso(d.envio_em ? `SC ${d.num} salva.` : `SC ${d.num} salva. Quando estiver pronta, peça o de acordo do fiscal (✉️).`);
  }
}

// ---- Configurações da SC (campos em rosa)
/** Logo próprio só se for uma imagem válida (data URL); senão o padrão da PAREX. */
const scLogoProprio = c => /^data:image\/(png|jpe?g);base64,/.test(c?.logo || "");
const scLogo = c => scLogoProprio(c) ? c.logo : "img/logo-parex.png";
function dialogoScCfg() {
  const c = scCfg(), adm = ehGerente(), dis = adm ? "" : "disabled";
  const campo = (k, rot, ph = "") => `<label>${rot}<input id="scc_${k}" value="${esc(c[k] || "")}" placeholder="${ph}" ${dis}></label>`;
  dialogo("⚙ Configurações da SC", `${adm ? "" : `<p class="mudo" style="margin-top:0">Os dados da empresa e da obra são do administrador. Aqui você ajusta o seu nome na SC.</p>`}
    <div class="linha-campos">${campo("projeto", "Projeto")}${campo("local", "Local")}</div>
    <div class="linha-campos">${campo("empresaCod", "Código da empresa no nº", "PAR")}${campo("obraCod", "Código da obra no nº", "CAR")}</div>
    <div class="linha-campos">${campo("formulario", "Formulário (PMO)", "FO-012-016")}${campo("rev", "Revisão do formulário", "0")}</div>
    <div class="linha-campos">${campo("titulo", "Título")}${campo("subtitulo", "Subtítulo")}</div>
    ${adm ? `<label>Logo da empresa (PNG ou JPG)<input type="file" id="scc_logo" accept="image/png,image/jpeg"></label><div class="sc-logo-atual"><img src="${esc(scLogo(c))}" alt="Logo atual"><span class="mudo" style="font-size:12px">${scLogoProprio(c) ? `Logo salvo nas configurações. <label style="display:inline"><input type="checkbox" id="scc_tirar"> voltar ao da PAREX</label>` : "Logo atual: o padrão da PAREX. Escolha um arquivo para trocar."}</span></div>` : ""}
    <label>Seu nome na SC (Solicitante, Solicitado por, Elaborado por)<input id="scc_nome" value="${esc(scMeuNome())}"></label>
    <p class="mudo" style="font-size:12px">Exemplo de número: <b>${esc(scPrefixo("EL"))}-001</b> (SC · empresa · obra · disciplina · ano · sequencial).</p>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const cfg = supCfg(), n = { ...cfg, pessoas: { ...(cfg.pessoas || {}), [meuId()]: val("scc_nome").trim() } };
      const fim = logo => { if (adm) { n.sc = { ...c }; ["projeto", "local", "empresaCod", "obraCod", "formulario", "rev", "titulo", "subtitulo"].forEach(k => n.sc[k] = val("scc_" + k).trim().toUpperCase() === "" ? "" : (["empresaCod", "obraCod"].includes(k) ? val("scc_" + k).trim().toUpperCase() : val("scc_" + k).trim())); if (logo === "-") n.sc.logo = ""; else if (logo) n.sc.logo = logo; }
        gravarSup([{ id: "cfg", tipo: "cfg", atualizado_em: supAgora(), dados: n }]).then(ok => ok && aviso("Configurações da SC salvas.")); };
      const arq = document.getElementById("scc_logo")?.files?.[0];
      // imagemAssinatura devolve uma tag <img>; o logo guarda só o data URL de dentro dela.
      if (arq) { imagemAssinatura(arq, 600).then(h => fim((/src="([^"]+)"/.exec(h) || [])[1] || "")).catch(() => { aviso("Não foi possível ler a imagem do logo."); fim(""); }); }
      else fim(document.getElementById("scc_tirar")?.checked ? "-" : "");
    } }]);
}

// ---- Excel no modelo da SC (uma aba do Excel por aba da SC)
/** Excel da SC no modelo FO-012-016. Com soGerar, não baixa: devolve { nome, dados } para ir anexado no e-mail do de acordo. */
async function exportarSc(id, soGerar) {
  const d = id ? supReg(id)?.dados : estado.scRasc; if (!d) return;
  if (!d.num) return aviso("Salve a SC primeiro: o número é gerado ao salvar.");
  const c = scCfg(), dia = dataBR(hoje()), nome = d.solicitante || scMeuNome(), ns = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", ct = "application/vnd.openxmlformats-officedocument";
  let logo = null;
  try { let r = await fetch(scLogo(c)).catch(() => null); if (!r?.ok) r = await fetch("img/logo-parex.png"); if (r.ok) { const b = new Uint8Array(await r.arrayBuffer()), tipo = (r.headers.get("content-type") || "").includes("jpeg") || (c.logo || "").startsWith("data:image/jpeg") ? "jpeg" : "png"; logo = { b, tipo, ...(await tamanhoImagem(b, tipo)) }; } } catch (e) {}
  // Estilos: 1 título, 2 subtítulo, 3 rótulo, 4 valor (vermelho nº), 5 cabeçalho tabela, 6 célula, 7 célula centro, 8 número, 9 info, 10 PMO negrito centro, 11 centro, 12 pág vermelho
  const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>
<fonts count="7"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="12"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFFF0000"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FFFF0000"/><name val="Calibri"/></font><font><b/><sz val="9"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/></patternFill></fill></fills>
<borders count="6"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF000000"/></left><right style="thin"><color rgb="FF000000"/></right><top style="thin"><color rgb="FF000000"/></top><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border><border><left/><right/><top style="thin"><color rgb="FF000000"/></top><bottom/><diagonal/></border><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border><border><left style="thin"><color rgb="FF000000"/></left><right/><top style="thin"><color rgb="FF000000"/></top><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="17"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="bottom" indent="1"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top" indent="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="6" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" indent="1"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="3" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" indent="1"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="4" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" indent="1"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="5" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  // Células com rótulo em negrito e valor em vermelho/normal (rich text) — como no modelo.
  const rico = (rot, v, verm) => ({ rico: [[rot + " ", true, false], [v || "", false, verm]] });
  const abas = d.abas.filter(a => a.itens.some(i => i.desc)).length ? d.abas.filter(a => a.itens.some(i => i.desc)) : d.abas;
  const folhas = abas.map((a, k) => {
    const P = xwPlanilha(), M = P.merges;
    P.larg = [6, 74, 26, 10, 11, 13, 20, 16];
    const merge = (r0, c0, r1, c1) => M.push(`${xwRef(r0, c0)}:${xwRef(r1, c1)}`);
    // Cabeçalho igual ao modelo FO-012-016: logo + título centralizado (A1:B4), bloco Nº SC/DATA/PROPOSTA e bloco
    // PROJETO/LOCAL/SOLICITANTE só com a borda de fora, valores em vermelho; PMO/formulário/revisão/página com linhas.
    for (let r = 0; r < 4; r++) for (let cc = 0; cc < 8; cc++) P.set(r, cc, "", cc < 2 ? 16 : cc === 7 ? 6 : r === 0 ? 13 : r === 3 ? 15 : 14);
    P.set(0, 0, { rico: [[c.titulo, true, false, 14], ["\n" + c.subtitulo, true, false, 12]] }, 16); merge(0, 0, 3, 1);
    P.set(0, 2, rico("Nº. SC:", d.num, true), 13); merge(0, 2, 0, 3);
    P.set(1, 2, rico("DATA:", dia, false), 14); merge(1, 2, 1, 3);
    P.set(2, 2, rico("Nº DA PROPOSTA:", d.proposta || "", false), 15); merge(2, 2, 3, 3);
    P.set(0, 4, rico("PROJETO:", String(c.projeto || "").toUpperCase(), true), 13); merge(0, 4, 0, 6);
    P.set(1, 4, rico("LOCAL:", String(c.local || "").toUpperCase(), true), 14); merge(1, 4, 1, 6);
    P.set(2, 4, rico("SOLICITANTE:", String(nome || "").toUpperCase(), true), 15); merge(2, 4, 3, 6);
    P.set(0, 7, "PMO", 10); P.set(1, 7, c.formulario, 11); P.set(2, 7, `REV. ${c.rev}`, 10); P.set(3, 7, `PÁG.: ${k + 1} de ${abas.length}`, 12);
    [0, 1, 2, 3].forEach(r => P.altura[r] = 19);
    P.linha(4, 0, ["ITEM", "DESCRIÇÃO", "REFERÊNCIA/ESPECIFICAÇÃO", "QTD", "UNIDADE", "ITEM PQ", "PRAZO PARA ATENDIMENTO", "SIMILAR ATENDE?"], 5); P.altura[4] = 30;
    const its = a.itens.filter(i => i.desc || i.qtd), n = Math.max(its.length, 1);
    its.forEach((i, j) => { const r = 5 + j; P.linha(r, 0, [j + 1, i.desc, i.ref || "", supNum(i.qtd) || "", i.un || "", i.itemPq || "-", i.prazo || "-", i.similar || "-"], [7, 6, 7, 8, 7, 7, 7, 7]); });
    if (!its.length) P.linha(5, 0, ["", "", "", "", "", "", "", ""], 6);
    const r0 = 5 + n;
    for (let r = r0; r < r0 + 3; r++) for (let cc = 0; cc < 8; cc++) P.set(r, cc, "", 6);
    P.set(r0, 0, rico("INFORMAÇÕES COMPLEMENTARES:", a.info ? "\n" + a.info : "", false), 9); merge(r0, 0, r0 + 2, 2);
    [["SOLICITADO POR:", nome, `DATA: ${dia}`], ["ELABORADO POR:", nome, `DATA: ${dia}`], ["APROVADO POR:", "", "DATA:"]].forEach(([rot, v, dt], j) => {
      P.set(r0 + j, 3, rot, 3); merge(r0 + j, 3, r0 + j, 4); P.set(r0 + j, 5, v, 6); merge(r0 + j, 5, r0 + j, 6); P.set(r0 + j, 7, dt.startsWith("DATA: ") && dt.length > 6 ? rico("DATA:", dia, false) : dt, 3); P.altura[r0 + j] = 22; });
    let xml = xwSheetXml(P, { grade: false, ajustar: true, filtro: `A5:H${5 + n}`, desenho: !!logo });
    // rich text (rótulo em negrito + valor) e mesclas
    xml = xml.replace(/<c r="([A-Z]+\d+)"( s="\d+")? t="inlineStr"><is><t xml:space="preserve">\[object Object\]<\/t><\/is><\/c>/g, (m, ref, st) => {
      const [, col, lin] = /([A-Z]+)(\d+)/.exec(ref), r = Number(lin) - 1, cIdx = col.split("").reduce((t, ch) => t * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const v = P.cel.get(r)?.get(cIdx)?.v; if (!v?.rico) return m;
      return `<c r="${ref}"${st || ""} t="inlineStr"><is>${v.rico.map(([t, b, verm, sz]) => `<r><rPr>${b ? "<b/>" : ""}<sz val="${sz || 10}"/>${verm ? `<color rgb="FFFF0000"/>` : ""}<rFont val="Calibri"/></rPr><t xml:space="preserve">${xwEsc(t)}</t></r>`).join("")}</is></c>`; });
    return { nome: (a.nome || `Aba ${k + 1}`).slice(0, 31), xml, fimFiltro: 5 + n };
  });
  // Nomes de aba únicos
  const vistos = new Set(); folhas.forEach(f => { let n = f.nome, i = 2; while (vistos.has(n.toUpperCase())) n = `${f.nome.slice(0, 28)} ${i++}`; vistos.add(n.toUpperCase()); f.nome = n; });
  // Âncora de duas células (como o próprio Excel grava), dentro de A1:B4, encostada à esquerda e centralizada na altura.
  const desenho = () => { const h = 40, w = Math.round(logo.w / logo.h * h), E = 9525, A = 47, top = Math.round((4 * 19 * 4 / 3 - h) / 2);
    const fimCol = 8 + w > A ? 1 : 0, fimOff = 8 + w > A ? 8 + w - A : 8 + w, linha = 19 * 4 / 3, fimLin = Math.floor((top + h) / linha), fimLinOff = Math.round(top + h - fimLin * linha);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${ns}"><xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${8 * E}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${top * E}</xdr:rowOff></xdr:from><xdr:to><xdr:col>${fimCol}</xdr:col><xdr:colOff>${fimOff * E}</xdr:colOff><xdr:row>${fimLin}</xdr:row><xdr:rowOff>${fimLinOff * E}</xdr:rowOff></xdr:to>
<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="${8 * E}" y="${top * E}"/><a:ext cx="${w * E}" cy="${h * E}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`; };
  const ext = logo?.tipo === "jpeg" ? "jpeg" : "png";
  const arq = [
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${logo ? `<Default Extension="${ext}" ContentType="image/${ext}"/>` : ""}<Override PartName="/xl/workbook.xml" ContentType="${ct}.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.spreadsheetml.styles+xml"/>${folhas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}.spreadsheetml.worksheet+xml"/>${logo ? `<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="${ct}.drawing+xml"/>` : ""}`).join("")}</Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${ns}"><bookViews><workbookView/></bookViews><sheets>${folhas.map((f, i) => `<sheet name="${xwEsc(f.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames>${folhas.map((f, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xwEsc(f.nome.replace(/'/g, "''"))}'!$A$5:$H$${f.fimFiltro}</definedName>`).join("")}</definedNames><calcPr calcId="191029"/></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${folhas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${folhas.length + 1}" Type="${ns}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", estilos],
    ...folhas.map((f, i) => [`xl/worksheets/sheet${i + 1}.xml`, f.xml]),
    ...(logo ? folhas.flatMap((_, i) => [
      [`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/drawing" Target="../drawings/drawing${i + 1}.xml"/></Relationships>`],
      [`xl/drawings/drawing${i + 1}.xml`, desenho()],
      [`xl/drawings/_rels/drawing${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/image" Target="../media/logo.${ext}"/></Relationships>`]]).concat([[`xl/media/logo.${ext}`, logo.b]]) : [])];
  try {
    const blob = await xwZip(arq), nomeArq = `${[d.num, String(d.descricao || "").replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 80)].filter(Boolean).join(" - ")}.xlsx`;
    if (soGerar) return { nome: nomeArq, dados: await blob.arrayBuffer() };
    const url = URL.createObjectURL(blob), el = document.createElement("a");
    el.href = url; el.download = nomeArq; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    aviso(`${d.num}.xlsx baixado (${folhas.length} aba(s)).`);
  } catch (e) { aviso("Não foi possível gerar o Excel: " + (e.message || e)); }
}
function tamanhoImagem(b, tipo) {
  return new Promise(ok => { const url = URL.createObjectURL(new Blob([b], { type: "image/" + tipo })), im = new Image();
    im.onload = () => { ok({ w: im.naturalWidth || 334, h: im.naturalHeight || 98 }); URL.revokeObjectURL(url); }; im.onerror = () => ok({ w: 334, h: 98 }); im.src = url; });
}
