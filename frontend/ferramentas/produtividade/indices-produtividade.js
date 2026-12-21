// ------------------------------------------------------------------ Índices de Produtividade (pedido do MARLON, 02/12/2026)
/**
 * Biblioteca central de índices de produtividade, por disciplina (prod_itens, tipo "indice"). Todas as contas leem;
 * o técnico cadastra e edita só nas disciplinas dele; o administrador em todas. Excluir deixa o histórico no banco.
 * Na Programação, a coluna ÍNDICE abre a lista dos índices da disciplina da atividade (pdEscolherIndice) e grava o
 * vínculo atividade → índice → ponderação (prod_itens, tipo "vinculo"), que vale em todas as semanas da atividade.
 * A tela "Índices" antiga da Programação (cadastro de cada conta, que vai para o tablet) continua como estava.
 */
ICONES_FERR.indices = `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 16l3-4 3 2 4-6"/><path d="M7 7h3"/></svg>`;
ICONES.idxlib = ICONES.indices;
FERRAMENTAS.splice(Math.max(0, FERRAMENTAS.findIndex(f => f.breve)), 0,
  integrarNaProgramacao({ k: "indices", nome: "Índices de Produtividade", desc: "Biblioteca de índices por disciplina, usada na Programação para calcular as HH.", cor: "#00796B", fundo: "#E0F2F1", telas: ["idxlib"] }));
FERR_PAPEIS.indices = ["admin", "gerente", "tecnico"];
MENU.push(["idxlib", "Índices de Produtividade"]); // dentro da Programação desde 08/12/2026
Object.assign(TELAS, { idxlib: () => telaIdxLib() });

const pdPodeIndices = () => nivelFerr("indices") >= 4 && !contaSoLeitura();
const pdIdxDados = () => pdIndices().map(x => ({ ...x.dados, id: x.id, _autor: x.autor, _em: x.atualizado_em }));

// ---- Tela da biblioteca: um botão por disciplina, cada uma com a sua tabela de índices (pedido do MARLON, 02/12/2026)
const PD_IDX_DISCS = [["ELÉTRICA", "Elétrica"], ["ESTRUTURA METÁLICA", "Estruturas Metálicas"], ["CALDEIRARIA", "Caldeiraria"], ["EQUIPAMENTOS", "Equipamentos"], ["TUBULAÇÃO", "Tubulação"]];
const PD_OUTRAS = "__outras";
/** Botão (disciplina) a que o índice pertence; PD_OUTRAS quando não é de nenhuma das cinco. */
const pdBotaoDisc = d => (PD_IDX_DISCS.find(([k]) => pdMesmaDisc(d, k)) || [PD_OUTRAS])[0];
const pdNomeBotao = k => (PD_IDX_DISCS.find(x => x[0] === k) || [, "Outras"])[1];
function pdIdxDiscAtual() {
  const f = estado.idxF = estado.idxF || { disc: "", tipo: "", grupo: "", st: "ativos", q: "" };
  if (f.disc !== PD_OUTRAS && !PD_IDX_DISCS.some(([k]) => k === f.disc)) {
    let m = ""; try { m = (minhasDiscs() || []).map(pdBotaoDisc).find(k => k !== PD_OUTRAS) || ""; } catch (e) {}
    f.disc = m || PD_IDX_DISCS[0][0]; f.tipo = ""; f.grupo = "";
  }
  if (f.disc === PD_OUTRAS && !pdIdxDados().some(i => pdBotaoDisc(i.disc) === PD_OUTRAS)) f.disc = PD_IDX_DISCS[0][0];
  return f.disc;
}
function pdTrocarDiscIdx(k) { Object.assign(estado.idxF, { disc: k, tipo: "", grupo: "" }); desenhar(); }
function telaIdxLib() {
  const t = { titulo: "Índices de Produtividade", sub: "Uma tabela de índices por disciplina · a Programação usa estes índices para calcular as HH" };
  return { ...t, html: pdIdxLibHtml() };
}
/** Conteúdo da biblioteca (também usado em Configurações › Índices). */
function pdIdxLibHtml() {
  const disc = pdIdxDiscAtual(), f = estado.idxF, todos = pdIdxDados(), daDisc = todos.filter(i => pdBotaoDisc(i.disc) === disc);
  const cont = {}; todos.forEach(i => { const k = pdBotaoDisc(i.disc); cont[k] = (cont[k] || 0) + 1; });
  const botoes = [...PD_IDX_DISCS, ...(cont[PD_OUTRAS] ? [[PD_OUTRAS, "Outras"]] : [])];
  const seg = `<div class="segmentado pd-discs" role="tablist">${botoes.map(([k, n]) => `<button role="tab" class="${k === disc ? "sel" : ""}" aria-selected="${k === disc}" onclick="pdTrocarDiscIdx('${k}')">${esc(n)}${cont[k] ? ` <small>${cont[k]}</small>` : ""}</button>`).join("")}</div>`;
  const ord = l => [...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const tipos = ord(daDisc.map(i => i.tipoAtv)), grupos = ord(daDisc.map(i => i.grupo));
  const ed = pdPodeIndices(), edDisc = ed && disc !== PD_OUTRAS && pdPodeDisc(disc);
  const opc = (l, v, todos) => `<option value="">${todos}</option>` + l.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("");
  const barra = `<div class="barra-filtro pd-barra">
      <input class="pesquisa" placeholder="Código, descrição ou atividade" value="${esc(f.q)}" oninput="estado.idxF.q=this.value;clearTimeout(window._idxT);window._idxT=setTimeout(()=>{document.getElementById('idxLista').innerHTML=listaIdxLib()},200)">
      ${grupos.length ? `<select onchange="estado.idxF.grupo=this.value;desenhar()">${opc(grupos, f.grupo, "Grupo: todos")}</select>` : ""}
      <select onchange="estado.idxF.tipo=this.value;desenhar()">${opc(tipos, f.tipo, "Atividade: todas")}</select>
      <select onchange="estado.idxF.st=this.value;desenhar()">${[["ativos", "Status: ativos"], ["inativos", "Status: inativos"], ["", "Status: todos"]].map(([k, x]) => `<option value="${k}" ${f.st === k ? "selected" : ""}>${x}</option>`).join("")}</select>
      <span style="flex:1"></span>
      <div class="menu"><button class="bt-sec" onclick="alternarMenu(this)">${ic("exportar")}Excel${ic("setaBaixo")}</button><div class="menu-lista">
        ${edDisc ? `<div class="menu-tit">Importar em ${esc(pdNomeBotao(disc))}</div><button onclick="fecharMenus();pdImportarIndicesArquivo()">${ic("importar")}Planilha de índices (.xlsx)…</button>` : ""}
        ${disc !== PD_OUTRAS ? `<div class="menu-tit">Modelo para a equipe</div><button onclick="fecharMenus();pdBaixarModeloIndices()">${ic("exportar")}Baixar modelo em branco — ${esc(pdNomeBotao(disc))}</button>` : ""}
        <div class="menu-tit">Exportar</div><button onclick="fecharMenus();pdExportarIndices()">${ic("salvar")}Índices de ${esc(pdNomeBotao(disc))} em Excel</button>
        ${ed ? `<div class="menu-tit">Outra planilha</div><button onclick="fecharMenus();pdImportarIndicesArquivo(true)" title="Planilha com coluna DISCIPLINA (modelo antigo) ou a própria planilha da programação semanal">${ic("importar")}Programação ou planilha com coluna DISCIPLINA…</button>` : ""}</div></div>
      ${ed && (ehGerente() || nivelFerr("programacao") >= 4) ? `<button class="bt-sec" onclick="pdAutoVincular()" title="Liga as atividades da Programação sem índice ao índice da mesma disciplina, TIPO e unidade">Vincular atividades…</button>` : ""}
      ${edDisc ? `<button class="bt-pri" onclick="pdDialogoIndice()">${ic("mais")}Novo índice</button>` : ""}</div>`;
  return `${pdAvisoBanco()}<div class="pd-discs-linha">${seg}</div>${barra}<div id="idxLista">${listaIdxLib()}</div>`;
}
function pdFiltrarIdx() {
  const f = estado.idxF || {}, q = pdNorm(f.q), disc = pdIdxDiscAtual();
  return pdIdxDados().filter(i => pdBotaoDisc(i.disc) === disc && (!f.tipo || i.tipoAtv === f.tipo) && (!f.grupo || i.grupo === f.grupo)
    && (f.st === "" || (f.st === "inativos" ? i.ativo === false : i.ativo !== false))
    && (!q || pdNorm([i.cod, i.tipoAtv, i.desc, i.grupo, i.disc, i.obs].join(" ")).includes(q)))
    .sort((a, b) => String(a.disc).localeCompare(String(b.disc), "pt-BR") || (Number(a.item) || 1e9) - (Number(b.item) || 1e9) || String(a.cod).localeCompare(String(b.cod), "pt-BR", { numeric: true }));
}
function listaIdxLib() {
  const l = pdFiltrarIdx(), ed = pdPodeIndices(), disc = pdIdxDiscAtual(), nome = pdNomeBotao(disc);
  const daDisc = pdIdxDados().filter(i => pdBotaoDisc(i.disc) === disc).length;
  if (!l.length) return vazio(daDisc ? "Nenhum índice neste filtro" : `Nenhum índice de ${nome}`,
    daDisc ? "Mude os filtros acima." : `Cadastre em ＋ Novo índice, ou baixe o modelo em branco (Excel › Baixar modelo), preencha e importe (Excel › Planilha de índices).`);
  const uso = pdUsoIndices(), outras = disc === PD_OUTRAS, temItem = l.some(i => i.item !== undefined && i.item !== ""), temGrupo = l.some(i => i.grupo);
  return `<div class="cartao sem-pad"><div class="tabela"><table class="pd-tab"><thead><tr>${outras ? "<th>Disciplina</th>" : ""}${temItem ? `<th class="n">Item</th>` : ""}<th>Código</th>${temGrupo ? "<th>Grupo</th>" : ""}<th>Descrição</th><th>Atividade</th><th>Unid.</th>
    <th class="n">Índice</th><th>Unid. do índice</th><th class="n">Ponderação</th><th>Observações</th><th>Status</th><th class="n">Atividades</th><th></th></tr></thead><tbody>
    ${l.map(i => { const pode = ed && pdPodeDisc(i.disc);
      return `<tr ${pode ? `class="clicavel" onclick="pdDialogoIndice('${esc(i.id)}')" title="Editar"` : ""}>${outras ? `<td>${esc(i.disc)}</td>` : ""}${temItem ? `<td class="n">${esc(i.item ?? "")}</td>` : ""}<td class="pd-cod"><b>${esc(i.cod)}</b></td>${temGrupo ? `<td>${esc(i.grupo || "")}</td>` : ""}<td class="pd-desc">${esc(i.desc)}</td><td>${esc(i.tipoAtv)}</td>
      <td>${esc(i.und)}</td><td class="n"><b>${num(Number(i.valor) || 0, 4)}</b></td><td>${esc(pdUIdx(i))}</td><td class="n">${pdPct(i.pond ?? 1)}</td><td class="pd-obs">${esc(i.obs)}</td>
      <td>${i.ativo === false ? `<span class="pd-inativo">Inativo</span>` : "Ativo"}</td><td class="n">${uso[i.id] || ""}</td>
      <td><button class="bt-ic" title="Histórico de alterações" onclick="event.stopPropagation();pdVerHistorico('${esc(i.id)}')">🕘</button></td></tr>`; }).join("")}</tbody></table></div></div>
    <p class="mudo pd-nota">${l.length} índice(s) de ${esc(nome)}. HH = quantidade × índice × ponderação (índice em HH por unidade) ou quantidade ÷ índice × ponderação (unidade por HH). A unidade da atividade precisa ser a mesma do índice.</p>`;
}
/** Quantas atividades usam cada índice (vínculos gravados). */
function pdUsoIndices() { const m = {}; pdDoTipo("vinculo").forEach(v => { const k = v.dados?.idx?.id; if (k) m[k] = (m[k] || 0) + 1; }); return m; }

function pdDialogoIndice(id) {
  if (!pdPodeIndices()) return aviso("Sua conta não pode alterar os índices.");
  const atual = id ? pdItem(id) : null, dAtual = pdIdxDiscAtual(), r = { disc: dAtual !== PD_OUTRAS ? dAtual : (minhasDiscs()[0] || ""), cod: "", grupo: "", tipoAtv: "", desc: "", und: "", valor: "", forma: "HH_POR_UNIDADE", pond: 1, obs: "", ativo: true, fonte: "", ...(atual?.dados || {}) };
  if (atual && !pdPodeDisc(r.disc)) return aviso("Este índice é de uma disciplina que não é da sua conta.");
  const discs = [...new Set([...PD_DISCS, ...pdIdxDados().map(i => i.disc).filter(Boolean)])].filter(pdPodeDisc);
  const tipos = [...new Set(pdIdxDados().map(i => i.tipoAtv).filter(Boolean))], grupos = [...new Set(pdIdxDados().filter(i => pdMesmaDisc(i.disc, r.disc)).map(i => i.grupo).filter(Boolean))];
  dialogo(atual ? "Editar índice" : "Novo índice", `<div class="duas">
      <label>Disciplina *<input id="ixDisc" list="ixDl" value="${esc(r.disc)}"></label>
      <label>Código do índice<input id="ixCod" value="${esc(r.cod)}" placeholder="em branco: automático"></label>
      <label>Grupo<input id="ixGrupo" list="ixDlG" value="${esc(r.grupo || "")}" placeholder="ex.: Cabos, Infraestrutura"></label>
      <label>Atividade *<input id="ixTipo" list="ixDlT" value="${esc(r.tipoAtv)}" placeholder="ex.: Lançar Cabo de Aterramento"></label>
      <label>Unidade de medição *<input id="ixUnd" value="${esc(r.und)}" placeholder="m, t, un…"></label>
      <label style="grid-column:1/-1">Descrição (material ou serviço) *<textarea id="ixDesc" rows="2">${esc(r.desc)}</textarea></label>
      <label>Índice de produtividade *<input id="ixVal" inputmode="decimal" value="${r.valor !== "" ? String(r.valor).replace(".", ",") : ""}"></label>
      <label>Unidade do índice<select id="ixForma">${Object.entries(PD_FORMAS).map(([k, t]) => `<option value="${k}" ${r.forma === k ? "selected" : ""}>${t} (${k === "HH_POR_UNIDADE" ? "HH/un" : "un/HH"})</option>`).join("")}</select></label>
      <label>Ponderação padrão (%)<input id="ixPond" inputmode="decimal" value="${num((r.pond ?? 1) * 100, 2)}"></label>
      <label>Fonte<input id="ixFonte" value="${esc(r.fonte)}" placeholder="planilha, contrato, histórico…"></label>
      <label style="grid-column:1/-1">Observações<textarea id="ixObs" rows="2">${esc(r.obs)}</textarea></label>
      <label class="chip-filtro"><input type="checkbox" id="ixAtivo" ${r.ativo !== false ? "checked" : ""}> Ativo</label></div>
      <datalist id="ixDl">${discs.map(x => `<option value="${esc(x)}">`).join("")}</datalist><datalist id="ixDlG">${grupos.map(x => `<option value="${esc(x)}">`).join("")}</datalist><datalist id="ixDlT">${tipos.map(x => `<option value="${esc(x)}">`).join("")}</datalist>`, [
    ...(atual ? [{ texto: "Excluir", classe: "perigo", acao: () => { pdExcluirIndice(atual); } }] : []),
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const g = k => document.getElementById(k).value.trim();
      const novo = { ...r, disc: g("ixDisc").toUpperCase(), cod: g("ixCod").toUpperCase(), grupo: g("ixGrupo"), tipoAtv: g("ixTipo"), desc: g("ixDesc"), und: g("ixUnd"), valor: pdLerNum(g("ixVal")),
        forma: g("ixForma"), pond: pdLerPond(g("ixPond") + "%") ?? 1, fonte: g("ixFonte"), obs: g("ixObs"), ativo: document.getElementById("ixAtivo").checked };
      if (!novo.cod && novo.disc) novo.cod = pdProxCodigos([novo.disc])[0];
      if (!novo.disc || !novo.cod || !novo.tipoAtv || !novo.desc || !novo.und) { aviso("Preencha os campos com *."); return false; }
      if (!(novo.valor > 0)) { aviso("Informe o índice (maior que zero)."); return false; }
      if (!(novo.pond > 0)) { aviso("A ponderação precisa ser maior que zero."); return false; }
      if (!pdPodeDisc(novo.disc)) { aviso("Você só cadastra índices das disciplinas da sua conta."); return false; }
      const id2 = atual?.id || "i:" + novoId();
      if (pdIdxDados().some(i => i.id !== id2 && pdNorm(i.cod) === pdNorm(novo.cod))) { aviso("Já existe um índice com esse código."); return false; }
      pdGravar({ id: id2, tipo: "indice", disciplina: novo.disc, dados: novo, autor: atual?.autor }).then(ok => ok && aviso(atual ? "Índice alterado." : "Índice incluído."));
    } }]);
}
function pdExcluirIndice(r) {
  const n = pdUsoIndices()[r.id] || 0;
  setTimeout(() => dialogo("Excluir índice", `<p>Excluir <b>${esc(r.dados.cod)}</b> — ${esc(r.dados.desc)}?</p>${n ? `<p class="ruim">${n} atividade(s) da Programação usam este índice. Elas continuam com o valor gravado nelas, mas o melhor é deixar o índice inativo.</p>` : ""}<p class="mudo">A versão apagada fica no histórico do banco.</p>`,
    [{ texto: "Cancelar" }, ...(n ? [{ texto: "Deixar inativo", acao: () => { pdGravar({ ...r, dados: { ...r.dados, ativo: false } }); } }] : []), { texto: "Excluir", classe: "perigo", acao: () => { pdApagar(r.id); } }]), 0);
}
async function pdVerHistorico(id) {
  const h = await pdHistorico(id), r = pdItem(id);
  if (h == null) return aviso("Não foi possível ler o histórico (rode backend/supabase/produtividade.sql).");
  const nomeP = u => { try { return nomeDe(u); } catch (e) { return ""; } };
  const linha = d => d?.tipo === "indice" ? `${esc(d.dados?.cod)} · ${num(Number(d.dados?.valor) || 0, 4)} ${esc(pdUIdx(d.dados || {}))} · pond. ${pdPct(d.dados?.pond ?? 1)}${d.dados?.ativo === false ? " · inativo" : ""}` : esc(d?.dados?.nome || d?.id || "");
  dialogo("Histórico de alterações", `${r ? `<p><b>Atual:</b> ${linha(r)} <span class="mudo">(${r.atualizado_em ? dataExtenso(r.atualizado_em) : ""})</span></p>` : ""}
    ${h.length ? `<div class="tabela"><table><thead><tr><th>Quando</th><th>Ação</th><th>Quem</th><th>Valor anterior</th></tr></thead><tbody>${h.map(x => `<tr><td>${esc(dataExtenso(x.em))}</td><td>${x.acao === "delete" ? "Excluído" : "Alterado"}</td><td>${esc(nomeP(x.por))}</td><td>${linha(x.dados)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="mudo">Nenhuma alteração anterior.</p>`}`, [{ texto: "Fechar" }]);
}

// ---- Excel
// Modelo da equipe (planilha do MARLON, 02/12/2026): título na linha 1 e colunas Item, Grupo, Descrição do Material, Unid.,
// Índice (Hh/unid.) e Atividade. A disciplina é a do botão escolhido na tela. A exportação usa o mesmo layout e acrescenta
// Código, Ponderação, Unidade do índice, Observações e Status, para poder voltar pela importação sem perder nada.
const PD_CAB_EQUIPE = ["Item", "Grupo", "Descrição do Material", "Unid.", "Índice (Hh/unid.)", "Atividade"];
const PD_CAB_EXTRA = ["Código", "Ponderação", "Unidade do índice", "Observações", "Status"];
const pdArqDisc = disc => pdNorm(pdNomeBotao(disc)).replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "").toLowerCase().replace(/(^|_)([a-z])/g, (m, a, b) => a + b.toUpperCase());
function pdExportarIndices() {
  if (nivelFerr("indices") < 2 && !ehGerente()) return aviso("Sua conta não pode baixar os índices.");
  const disc = pdIdxDiscAtual(), l = pdFiltrarIdx();
  if (!l.length) return aviso(`Nenhum índice de ${pdNomeBotao(disc)} neste filtro.`);
  const linhas = l.map(i => [i.item ?? "", i.grupo || "", i.desc, i.und, Number(i.valor) || 0, i.tipoAtv, i.cod, i.pond ?? 1, pdUIdx(i), i.obs || "", i.ativo === false ? "Inativo" : "Ativo"]);
  pdSalvarModeloEquipe(linhas, disc, `Indices_${pdArqDisc(disc)}_${hoje()}.xlsx`, PD_CAB_EXTRA);
}
/** Modelo limpo (só título e cabeçalho) para a equipe preencher e importar. */
function pdBaixarModeloIndices() {
  const disc = pdIdxDiscAtual();
  if (disc === PD_OUTRAS) return aviso("Escolha a disciplina (botões acima) para baixar o modelo.");
  pdSalvarModeloEquipe([], disc, `Modelo_Indices_${pdArqDisc(disc)}.xlsx`);
}
function pdSalvarModeloEquipe(linhas, disc, arq, extra = []) {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda está carregando. Tente de novo em alguns segundos.");
  const cab = [...PD_CAB_EQUIPE, ...extra], tit = `ÍNDICES DE PRODUTIVIDADE — ${pdNomeBotao(disc).toUpperCase()}`;
  const ws = XLSX.utils.aoa_to_sheet([[tit], cab, ...linhas]), wb = XLSX.utils.book_new();
  const fino = { style: "thin", color: { rgb: "BFBFBF" } }, borda = { top: fino, bottom: fino, left: fino, right: fino };
  ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: cab.length - 1 } }];
  ws.A1.s = { font: { bold: true, sz: 14, color: { rgb: "1F3864" } }, alignment: { horizontal: "center", vertical: "center" } };
  cab.forEach((_, c) => { const k = XLSX.utils.encode_cell({ r: 1, c });
    ws[k].s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "1F3864" } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: borda }; });
  linhas.forEach((l, i) => cab.forEach((_, c) => { const k = XLSX.utils.encode_cell({ r: i + 2, c }); if (!ws[k]) ws[k] = { t: "s", v: "" };
    ws[k].s = { border: borda, alignment: { vertical: "top", wrapText: c === 2 || c === 5 || c === 9, horizontal: [0, 3, 6, 10].includes(c) ? "center" : undefined } };
    if (c === 4 && typeof ws[k].v === "number") ws[k].z = "0.000000"; if (c === 7 && typeof ws[k].v === "number") ws[k].z = "0%"; }));
  ws["!cols"] = [8, 30, 55, 8, 16, 40, 14, 12, 16, 30, 10].slice(0, cab.length).map(wch => ({ wch }));
  ws["!rows"] = [{ hpt: 26 }, { hpt: 30 }];
  XLSX.utils.book_append_sheet(wb, ws, "Índice de Produtividade"); XLSX.writeFile(wb, arq);
}
/** Próximos códigos automáticos (sigla da disciplina + IDX + número), um para cada disciplina da lista. */
function pdProxCodigos(discs) {
  const cont = {};
  pdIdxDados().forEach(i => { const m = /^(.+)-IDX-(\d+)$/.exec(i.cod || ""); if (m) cont[m[1]] = Math.max(cont[m[1]] || 0, Number(m[2])); });
  return discs.map(d => { let s = "IDX"; try { s = siglaPadrao(d) || "IDX"; } catch (e) {} cont[s] = (cont[s] || 0) + 1; return `${s}-IDX-${String(cont[s]).padStart(3, "0")}`; });
}
/** Grava uma planilha simples (cabeçalho em negrito); colunas em pct ficam no formato %. */
function pdSalvarXlsx(aoa, aba, nome, { pct = [] } = {}) {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda está carregando. Tente de novo em alguns segundos.");
  const ws = XLSX.utils.aoa_to_sheet(aoa), wb = XLSX.utils.book_new();
  const r = XLSX.utils.decode_range(ws["!ref"]);
  for (let c = r.s.c; c <= r.e.c; c++) { const k = XLSX.utils.encode_cell({ r: 0, c }); if (ws[k]) ws[k].s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "1F2A44" } } }; }
  pct.forEach(c => { for (let i = 1; i <= r.e.r; i++) { const k = XLSX.utils.encode_cell({ r: i, c }); if (ws[k] && typeof ws[k].v === "number") ws[k].z = "0%"; } });
  ws["!cols"] = aoa[0].map((_, c) => ({ wch: Math.min(60, Math.max(10, ...aoa.slice(0, 200).map(l => String(l[c] ?? "").length + 2))) }));
  XLSX.utils.book_append_sheet(wb, ws, aba); XLSX.writeFile(wb, nome);
}
function pdEscolherXlsx(fn) {
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xls,.xlsm";
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return;
    if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda está carregando. Tente de novo.");
    try { aviso("Lendo a planilha…"); const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true }); fn(wb, f.name); }
    catch (e) { console.warn(e); aviso("Não consegui ler a planilha: " + (e.message || e)); } };
  inp.click();
}
const pdCab = v => pdNorm(v).replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
/**
 * Importar: a planilha do modelo da equipe vai para a disciplina do botão escolhido. Com `outra`, ou quando a planilha não
 * segue o modelo, lê o formato com coluna DISCIPLINA ou a própria planilha da programação semanal.
 */
function pdImportarIndicesArquivo(outra) {
  const disc = pdIdxDiscAtual();
  if (!outra && (disc === PD_OUTRAS || !pdPodeDisc(disc))) return aviso(disc === PD_OUTRAS ? "Escolha a disciplina (botões acima) antes de importar." : "Esta disciplina não é da sua conta.");
  pdEscolherXlsx((wb, nome) => {
    const r = outra ? null : pdLerModeloEquipe(wb, nome, disc);
    if (r?.itens.length) return pdPreviaIndices(r, nome, disc);
    if (r?.achou) return aviso("A planilha está no modelo, mas não tem nenhuma linha com descrição e índice preenchidos.");
    pdPreviaIndices(pdLerIndicesWb(wb, nome), nome);
  });
}
/** Lê o modelo da equipe (Item, Grupo, Descrição do Material, Unid., Índice, Atividade). Cada linha vira um índice. */
function pdLerModeloEquipe(wb, nome, disc) {
  const out = [], alertas = [], vistos = new Set(); let achou = false, semIdx = [], semUnd = 0, rep = 0, titulo = "";
  for (const aba of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[aba], { header: 1, raw: true, defval: "" });
    const hi = rows.findIndex((r, i) => i < 40 && r.some(c => /^INDICE/.test(pdCab(c))) && r.some(c => /^DESCRICAO/.test(pdCab(c))));
    if (hi < 0) continue;
    const cab = rows[hi].map(pdCab);
    if (cab.includes("DISCIPLINA")) continue; // formato antigo
    achou = true;
    titulo += " " + rows.slice(0, hi).flat().filter(x => String(x).trim()).join(" ");
    const col = re => cab.findIndex(c => re.test(c));
    const c = { item: col(/^ITEM$/), grupo: col(/^GRUPO/), desc: col(/^DESCRICAO/), und: col(/^(UNID|UND)(?!.*INDICE)/), valor: col(/^INDICE/), tipo: col(/^(ATIVIDADE|TIPO)/),
      cod: col(/^CODIGO/), pond: col(/^PONDERACAO/), uIdx: col(/^UNIDADE DO INDICE/), obs: col(/^OBS/), st: col(/^STATUS/) };
    const formaCab = /UNID(ADE)? (POR )?HH$|UN HH$|POR HH/.test(cab[c.valor]) ? "UNIDADE_POR_HH" : "HH_POR_UNIDADE";
    const v = (r, k) => c[k] >= 0 ? String(r[c[k]] ?? "").trim() : "";
    for (let i = hi + 1; i < rows.length; i++) {
      const r = rows[i], desc = v(r, "desc"), valor = pdLerNum(r[c.valor]);
      if (!desc && !(valor > 0)) continue;
      if (!(valor > 0) || !desc) { semIdx.push(i + 1); continue; }
      const und0 = v(r, "und"), und = und0 === "-" ? "" : und0; if (!und) semUnd++;
      const uI = v(r, "uIdx"), forma = uI ? (/\/\s*hh\s*$|por\s*hh/i.test(uI) ? "UNIDADE_POR_HH" : "HH_POR_UNIDADE") : formaCab;
      const grupo = v(r, "grupo"), chave = [pdNorm(grupo), pdNorm(desc), pdUnd(und)].join("|");
      if (vistos.has(chave)) { rep++; continue; } vistos.add(chave);
      const it = c.item >= 0 ? r[c.item] : "", pTxt = v(r, "pond");
      out.push({ disc, cod: v(r, "cod").toUpperCase(), item: typeof it === "number" ? it : String(it ?? "").trim(), grupo, tipoAtv: v(r, "tipo") || grupo || desc, desc, und, valor, forma,
        pond: pTxt ? (pdLerPond(r[c.pond]) || 1) : 1, obs: v(r, "obs"), ativo: !/INATIV/.test(pdCab(v(r, "st"))), fonte: `${nome} · linha ${i + 1}`, n: 1, modelo: "equipe" });
    }
  }
  const nomeDisc = pdNomeBotao(disc), citadas = PD_IDX_DISCS.filter(([k]) => new RegExp(`\\b${pdNorm(k).slice(0, 6)}`).test(pdNorm(titulo)));
  if (citadas.length && !citadas.some(([k]) => k === disc))
    alertas.push(`O título da planilha fala de ${citadas.map(x => x[1]).join(" / ")}, mas os índices vão para ${nomeDisc} (o botão escolhido). Se não for isso, cancele e escolha a disciplina certa.`);
  if (semIdx.length) alertas.push(`${semIdx.length} linha(s) sem descrição ou sem índice ficaram de fora (linha ${semIdx.slice(0, 8).join(", ")}${semIdx.length > 8 ? "…" : ""}).`);
  if (semUnd) alertas.push(`${semUnd} índice(s) sem unidade: a HH só é calculada depois que a unidade for informada.`);
  if (rep) alertas.push(`${rep} linha(s) repetida(s) (mesmo grupo, descrição e unidade) foram ignoradas.`);
  return { itens: out, alertas, achou, disc };
}
/** Lê a planilha de índices (modelo) ou a da programação semanal (colunas DISCIPLINA, TIPO, UND, ÍNDICE e PONDERAÇÃO DO ÍNDICE). */
function pdLerIndicesWb(wb, nome) {
  const out = [], vistos = new Map(), alertas = [], semDisc = [];
  // Planilha da programação: só as abas das semanas (SEM_43…); abas de rascunho com outro layout ficam de fora.
  const semanais = wb.SheetNames.filter(n => /^SEM[_ ]?\d{1,2}$/i.test(n.trim()));
  for (const aba of (semanais.length ? semanais : wb.SheetNames)) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[aba], { header: 1, raw: true, defval: "" });
    const hi = rows.findIndex((r, i) => i < 40 && r.some(c => /^INDICE( DE PRODUTIVIDADE)?$/.test(pdCab(c))) && r.some(c => pdCab(c) === "DISCIPLINA"));
    if (hi < 0) continue;
    const cab = rows[hi].map(pdCab), col = (...ns) => cab.findIndex(c => ns.includes(c));
    const c = { disc: col("DISCIPLINA"), cod: col("CODIGO DO INDICE", "CODIGO"), tipo: col("TIPO DE ATIVIDADE", "TIPO"), desc: col("DESCRICAO DETALHADA", "DESCRICAO"), und: col("UNIDADE DE MEDICAO", "UND", "UNIDADE"),
      valor: col("INDICE DE PRODUTIVIDADE", "INDICE"), uIdx: col("UNIDADE DO INDICE"), pond: col("PONDERACAO PADRAO", "PONDERACAO DO INDICE", "PONDERACAO"), obs: col("OBSERVACOES"), st: col("STATUS"), fonte: col("FONTE"),
      dist: cab.findIndex(x => /^DISTRIB/.test(x)) };
    const daProg = c.dist >= 0;
    for (let i = hi + 1; i < rows.length; i++) {
      const r = rows[i], valor = pdLerNum(r[c.valor]);
      if (!(valor > 0)) continue;
      if (daProg && !/^PROG/.test(pdCab(r[c.dist]))) continue;
      let disc = String(r[c.disc] || "").trim().toUpperCase(); disc = PD_DISCS.find(d => pdNorm(d) === pdNorm(disc)) || disc;
      if (disc.length > 40) continue;
      const tipo = String(c.tipo >= 0 ? r[c.tipo] : "").trim(), und = String(c.und >= 0 ? r[c.und] : "").trim();
      const pond = c.pond >= 0 && String(r[c.pond]).trim() !== "" ? pdLerPond(r[c.pond]) : 1;
      if (!disc) { semDisc.push(`${aba} L${i + 1}`); continue; }
      const uI = pdCab(c.uIdx >= 0 ? r[c.uIdx] : ""), forma = /\/ ?HH$|POR HH/.test(uI) ? "UNIDADE_POR_HH" : "HH_POR_UNIDADE";
      const chave = [pdNorm(disc), pdNorm(tipo), pdUnd(und), valor, pond, forma].join("|");
      if (vistos.has(chave)) { vistos.get(chave).n++; continue; }
      const x = { disc, cod: c.cod >= 0 ? String(r[c.cod] || "").trim().toUpperCase() : "", tipoAtv: tipo, desc: String(c.desc >= 0 ? r[c.desc] : "").trim() || tipo, und: und === "-" ? "" : und, valor, forma, pond: pond ?? 1,
        obs: c.obs >= 0 ? String(r[c.obs] || "").trim() : "", ativo: c.st >= 0 ? !/INATIV/.test(pdCab(r[c.st])) : true,
        fonte: (c.fonte >= 0 && String(r[c.fonte] || "").trim()) || `${nome} · aba ${aba} linha ${i + 1}`, n: 1 };
      if (daProg && !x.und) alertas.push(`${aba} linha ${i + 1}: "${tipo}" (${disc}) sem unidade na planilha; cadastrado sem unidade — informe a unidade antes de usar.`);
      vistos.set(chave, x); out.push(x);
    }
  }
  if (semDisc.length) alertas.push(`${semDisc.length} linha(s) com índice e sem DISCIPLINA não foram importadas (${semDisc.slice(0, 6).join(", ")}${semDisc.length > 6 ? "…" : ""}).`);
  const pct = out.filter(x => x.und === "%").length;
  if (pct) alertas.push(`${pct} índice(s) de atividades em % (valores diferentes por atividade): vêm desmarcados, porque o índice não é por %. Marque só se for o caso.`);
  // Sem unidade, mas igual a outro com unidade (mesma disciplina, tipo, índice e ponderação): fica só o com unidade.
  for (let k = out.length - 1; k >= 0; k--) { const x = out[k]; if (x.und) continue;
    const par = out.find(y => y !== x && y.und && pdNorm(y.disc) === pdNorm(x.disc) && pdNorm(y.tipoAtv) === pdNorm(x.tipoAtv) && y.valor === x.valor && y.pond === x.pond && y.forma === x.forma);
    if (par) { par.n += x.n; out.splice(k, 1); } }
  const alertasF = alertas.filter(a => { const m = /"(.+)" \((.+)\) sem unidade/.exec(a); return !m || out.some(x => !x.und && pdNorm(x.tipoAtv) === pdNorm(m[1])); });
  alertas.length = 0; alertas.push(...alertasF);
  // Código automático (sigla da disciplina + número) para o que veio sem código.
  const semCod = out.filter(x => !x.cod); pdProxCodigos(semCod.map(x => x.disc)).forEach((cd, k) => { semCod[k].cod = cd; });
  return { itens: out, alertas: [...new Set(alertas)] };
}
/** Prévia do modelo da equipe: o que já existe (mesmo código, ou mesma descrição e unidade na disciplina) é atualizado, não repete. */
function pdPreviaEquipe({ itens, alertas }, nome, disc) {
  setTimeout(() => document.getElementById("dlg")?.classList.add("largo"), 0);
  const exist = pdIdxDados().filter(i => pdBotaoDisc(i.disc) === disc), usados = new Set();
  const acha = x => exist.find(i => !usados.has(i.id) && x.cod && pdNorm(i.cod) === pdNorm(x.cod))
    || exist.find(i => !usados.has(i.id) && pdNorm(i.desc) === pdNorm(x.desc) && pdUnd(i.und) === pdUnd(x.und) && (!i.grupo || !x.grupo || pdNorm(i.grupo) === pdNorm(x.grupo)));
  const mesmo = (i, x) => Number(i.valor) === x.valor && Number(i.pond ?? 1) === x.pond && i.forma === x.forma && pdNorm(i.tipoAtv) === pdNorm(x.tipoAtv)
    && pdNorm(i.grupo || "") === pdNorm(x.grupo || "") && String(i.item ?? "") === String(x.item ?? "") && i.und === x.und && (i.ativo !== false) === x.ativo;
  itens.forEach(x => { const i = acha(x); if (i) usados.add(i.id); x._ex = i || null; x._ja = !!i && mesmo(i, x); x._ok = !x._ja; });
  const novos = itens.filter(x => !x._ex), atu = itens.filter(x => x._ex && !x._ja), ja = itens.length - novos.length - atu.length;
  const semCod = novos.filter(x => !x.cod); pdProxCodigos(semCod.map(() => disc)).forEach((cd, k) => { semCod[k].cod = cd; });
  estado.pdPreviaIdx = itens;
  const sit = x => x._ja ? `<span class="mudo">já existe</span>` : x._ex ? `<b>atualiza</b> ${esc(x._ex.cod)}${Number(x._ex.valor) !== x.valor ? ` <span class="mudo">${num(Number(x._ex.valor), 4)} → ${num(x.valor, 4)}</span>` : ""}` : `<b>novo</b> ${esc(x.cod)}`;
  dialogo(`Importar índices de ${pdNomeBotao(disc)} — conferir antes`, `<p class="mudo" style="margin-top:0">${esc(nome)} · ${itens.length} linha(s): <b>${novos.length}</b> novo(s)${atu.length ? `, <b>${atu.length}</b> para atualizar` : ""}${ja ? `, ${ja} já iguais na tabela (não repetem)` : ""}.
    Tudo entra na tabela de <b>${esc(pdNomeBotao(disc))}</b>, em HH por unidade e ponderação 100% (a ponderação muda depois, em cada índice ou na atividade).</p>
    ${alertas.length ? `<div class="pd-alertas"><b>Para validar:</b><ul>${alertas.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
    <div class="tabela" style="max-height:46vh"><table class="pd-tab"><thead><tr><th>Incluir</th><th class="n">Item</th><th>Grupo</th><th>Descrição</th><th>Atividade</th><th>Unid.</th><th class="n">Índice</th><th>Situação</th></tr></thead><tbody>
    ${itens.map((x, k) => `<tr class="${x._ok ? "" : "mudo"}"><td><input type="checkbox" data-k="${k}" ${x._ok ? "checked" : ""}></td><td class="n">${esc(x.item ?? "")}</td><td>${esc(x.grupo)}</td><td class="pd-desc">${esc(x.desc)}</td><td>${esc(x.tipoAtv)}</td>
      <td>${esc(x.und) || "<i class='ruim'>sem</i>"}</td><td class="n">${num(x.valor, 4)} ${esc(pdUIdx(x))}</td><td style="white-space:nowrap">${sit(x)}</td></tr>`).join("")}</tbody></table></div>`, [
    { texto: "Cancelar" },
    { texto: "Importar marcados", classe: "primario", acao: () => {
      const marc = [...document.querySelectorAll("#dlg input[data-k]:checked")].map(e => estado.pdPreviaIdx[Number(e.dataset.k)]);
      if (!marc.length) { aviso("Nada marcado."); return false; }
      const regs = marc.map(x => { const { n, _ja, _ok, _ex, modelo, ...d } = x;
        if (!_ex) return { id: "i:" + novoId(), tipo: "indice", disciplina: d.disc, dados: d };
        const { id, _autor, _em, ...ant } = _ex;
        return { id, tipo: "indice", disciplina: ant.disc || d.disc, autor: _autor, dados: { ...ant, ...d, disc: ant.disc || d.disc, cod: d.cod || ant.cod, obs: d.obs || ant.obs || "" } }; });
      const nn = marc.filter(x => !x._ex).length, na = marc.length - nn;
      pdGravar(regs).then(ok => ok && aviso(`${[nn ? `${nn} índice(s) incluído(s)` : "", na ? `${na} atualizado(s)` : ""].filter(Boolean).join(" e ")} em ${pdNomeBotao(disc)}.`));
    } }]);
}
function pdPreviaIndices(r, nome, disc) {
  if (disc) return pdPreviaEquipe(r, nome, disc);
  const { itens, alertas } = r;
  setTimeout(() => document.getElementById("dlg")?.classList.add("largo"), 0);
  if (!itens.length) return aviso("Não achei índices na planilha. Use o modelo (Excel › Baixar modelo em branco) ou uma planilha com as colunas DISCIPLINA e ÍNDICE.");
  const exist = pdIdxDados(), igual = x => exist.find(i => pdMesmaDisc(i.disc, x.disc) && pdNorm(i.tipoAtv) === pdNorm(x.tipoAtv) && pdUnd(i.und) === pdUnd(x.und) && Number(i.valor) === x.valor && Number(i.pond ?? 1) === x.pond);
  const fora = itens.filter(x => !pdPodeDisc(x.disc));
  itens.forEach(x => { x._ja = igual(x); x._ok = !x._ja && pdPodeDisc(x.disc) && pdUnd(x.und) !== "%"; x._pode = !x._ja && pdPodeDisc(x.disc); });
  const novos = itens.filter(x => x._ok);
  estado.pdPreviaIdx = itens;
  dialogo("Importar índices — conferir antes", `<p class="mudo" style="margin-top:0">${esc(nome)} · ${itens.length} índice(s) diferentes encontrados; <b>${novos.length}</b> novo(s) serão incluídos.
    ${itens.length - novos.length - fora.length ? ` ${itens.length - novos.length - fora.length} já existem na biblioteca (não repetem).` : ""}${fora.length ? ` ${fora.length} são de disciplinas que não são da sua conta.` : ""}</p>
    ${alertas.length ? `<div class="pd-alertas"><b>Para validar:</b><ul>${alertas.slice(0, 30).map(a => `<li>${esc(a)}</li>`).join("")}</ul>${alertas.length > 30 ? `<p class="mudo">… e mais ${alertas.length - 30}.</p>` : ""}</div>` : ""}
    <div class="tabela" style="max-height:46vh"><table class="pd-tab"><thead><tr><th>Incluir</th><th>Disciplina</th><th>Código</th><th>Tipo de atividade</th><th>Und</th><th class="n">Índice</th><th class="n">Pond.</th><th class="n">Linhas</th></tr></thead><tbody>
    ${itens.map((x, k) => `<tr class="${x._ok ? "" : "mudo"}"><td><input type="checkbox" data-k="${k}" ${x._ok ? "checked" : ""} ${x._pode ? "" : "disabled"}></td><td>${esc(x.disc)}</td><td>${esc(x.cod)}</td><td>${esc(x.tipoAtv)}</td><td>${esc(x.und) || "<i class='ruim'>sem</i>"}</td>
      <td class="n">${num(x.valor, 4)} ${esc(pdUIdx(x))}</td><td class="n">${pdPct(x.pond)}</td><td class="n">${x.n}${x._ja ? " · já existe" : ""}</td></tr>`).join("")}</tbody></table></div>`, [
    { texto: "Cancelar" },
    { texto: "Importar marcados", classe: "primario", acao: () => {
      const marc = [...document.querySelectorAll("#dlg input[data-k]:checked")].map(e => estado.pdPreviaIdx[Number(e.dataset.k)]);
      if (!marc.length) { aviso("Nada marcado."); return false; }
      pdGravar(marc.map(x => { const { n, _ja, _ok, _pode, ...d } = x; return { id: "i:" + novoId(), tipo: "indice", disciplina: d.disc, dados: d }; })).then(ok => ok && aviso(`${marc.length} índice(s) importado(s).`));
    } }]);
}

// ---- Escolha do índice na Programação (célula ÍNDICE ou PONDERAÇÃO)
const pdPodeVincular = l => !!l && l.t === "a" && (ehGerente() || (nivelFerr("programacao") >= 4 && !contaSoLeitura() && linhaMinha(l)));
function pdDiscDaLinha(i) {
  const P = estado.prog, l = P?.linhas[i]; if (!l) return "";
  let b = -1; try { b = blocoDasLinhas(P.linhas)[i]; } catch (e) {}
  let ob = []; try { ob = ordemBlocos(); } catch (e) {}
  return { nome: (b >= 0 ? ob[b]?.nome : "") || l.disciplina || "", bloco: b };
}
/** Índices compatíveis com a atividade: a disciplina do índice cai no mesmo bloco da Programação, ou tem o mesmo nome. */
function pdIndicesDaDisc(dd, l) {
  return pdIdxDados().filter(x => x.ativo !== false && ((dd.bloco >= 0 && pdBlocosDe(x.disc).includes(dd.bloco)) || pdMesmaDisc(x.disc, dd.nome) || pdMesmaDisc(x.disc, l?.disciplina)));
}
function pdEscolherIndice(i) {
  const P = estado.prog, l0 = P?.linhas[i]; if (!l0) return;
  const l = estado.tabelaSem ? comTabela(l0, estado.tabelaSem) : l0, atual = pdIndiceDaAtividade(l0), pode = pdPodeVincular(l0);
  if (!pode) {
    return dialogo("Índice da atividade", atual ? `<p><b>${esc(atual.cod)}</b> — ${esc(atual.desc || "")}</p><p>${esc(pdTxtIdx(atual))} · ponderação ${pdPct(atual.pond)} · origem: ${esc(atual.origem)}</p>` : `<p class="mudo">Esta atividade não tem índice.</p>`, [{ texto: "Fechar" }]);
  }
  if (!l0.id) return aviso("Salve a programação antes de escolher o índice desta atividade.");
  const dd = pdDiscDaLinha(i), sg = atual ? null : pdSugDaLinha(l0), sem = atual ? null : pdSugestoesSemana().get(l0.id);
  estado.pdPick = { i, q: "", todas: false, und: l.und, dd, sug: sg?.ix?.id || "" };
  dialogo(`Índice — ${l.atividade || "atividade"}`, `<p class="mudo" style="margin-top:0">Disciplina: <b>${esc(dd.nome || "—")}</b> · Tipo: ${esc(l.tipo || "—")} · Unidade: <b>${esc(l.und || "—")}</b>${atual ? ` · Atual: <b>${esc(atual.cod)}</b> (${esc(pdTxtIdx(atual))}, ${pdPct(atual.pond)})` : ""}</p>
    ${sg ? `<div class="pd-sug-caixa"><b>✨ Sugerido pelo sistema:</b> ${esc(sg.ix.cod)} — ${esc(sg.ix.desc)} · <b>${esc(pdTxtIdx(sg.ix))}</b> · ponderação ${pdPct(sg.pond)}
      <span class="pd-sug-conf ${sg.conf === "conferir" ? "c" : ""}">${sg.conf}</span><div class="mudo">${esc(sg.motivo)}</div></div>`
      : sem && !sem.ix && !atual ? `<div class="pd-sug-caixa mudo">Sem sugestão: ${esc(sem.motivo)}</div>` : ""}
    <div class="barra-filtro"><input class="pesquisa" id="pdPickQ" placeholder="Pesquisar nome, código ou descrição" oninput="estado.pdPick.q=this.value;pdPickLista()" autofocus>
      <label class="chip-filtro"><input type="checkbox" onchange="estado.pdPick.todas=this.checked;pdPickLista()"> Todas as disciplinas</label></div>
    <div id="pdPickLista" class="pd-pick"></div>
    <div class="pd-pick-pond"><label>Ponderação do índice nesta atividade (%) <input id="pdPickPond" inputmode="decimal" value="${atual ? num(atual.pond * 100, 2) : ""}" placeholder="padrão do índice"></label>
      <span class="mudo">Em branco: usa a ponderação padrão do índice escolhido.</span></div>`, [
    ...(sg ? [{ texto: "Não sugerir", acao: () => { pdRecusarSugLinha(i); } }] : []),
    ...(pdItem("v:" + l0.id) ? [{ texto: "Tirar o índice", classe: "perigo", acao: () => { pdApagar("v:" + l0.id).then(ok => ok && aviso("Índice retirado da atividade.")); } }] : []),
    { texto: "Cancelar" },
    ...(atual ? [{ texto: "Salvar só a ponderação", acao: () => {
      const p = pdLerPond((document.getElementById("pdPickPond").value || "") + "%");
      if (!(p > 0)) { aviso("Informe a ponderação."); return false; }
      const idx = atual.origem === "biblioteca" ? pdItem("v:" + l0.id).dados.idx : { id: atual.id, cod: atual.cod, valor: atual.valor, forma: atual.forma, und: atual.und, desc: atual.desc, pond: atual.pond, disc: dd.nome, origem: "Tabela" };
      pdSalvarVinculo(l0, idx, p);
    } }] : []),
    ...(sg ? [{ texto: "Confirmar sugestão", classe: "primario", acao: () => {
      const t = (document.getElementById("pdPickPond")?.value || "").trim(), p = t ? pdLerPond(t + "%") : sg.pond;
      if (!(p > 0)) { aviso("Ponderação inválida."); return false; }
      pdConfirmarSugestoes([{ ...sg, pond: p }]);
    } }] : [])]);
  document.getElementById("dlg").classList.add("largo");
  pdPickLista();
}
function pdPickLista() {
  const pk = estado.pdPick, el = document.getElementById("pdPickLista"); if (!pk || !el) return;
  const P = estado.prog, l = P.linhas[pk.i], q = pdNorm(pk.q);
  let l2 = (pk.todas ? pdIdxDados().filter(x => x.ativo !== false) : pdIndicesDaDisc(pk.dd, l)).filter(x => !q || pdNorm([x.cod, x.tipoAtv, x.desc].join(" ")).includes(q));
  const ua = pdUnd(pk.und), tipoL = pdNorm(l.tipo);
  l2 = l2.sort((a, b) => (b.id === pk.sug) - (a.id === pk.sug) || (pdNorm(b.tipoAtv) === tipoL) - (pdNorm(a.tipoAtv) === tipoL) || (pdUnd(b.und) === ua) - (pdUnd(a.und) === ua) || String(a.tipoAtv).localeCompare(String(b.tipoAtv), "pt-BR"));
  if (!l2.length) { el.innerHTML = vazio("Nenhum índice", pdIndices().length ? "Não há índice desta disciplina com essa pesquisa. Marque Todas as disciplinas ou cadastre em Índices de Produtividade." : "A biblioteca está vazia: cadastre em Índices de Produtividade (Início)."); return; }
  estado.pdPickL = l2;
  el.innerHTML = `<div class="tabela"><table class="pd-tab"><thead><tr><th>Disciplina</th><th>Tipo de atividade</th><th>Descrição</th><th>Und</th><th class="n">Índice</th><th class="n">Pond.</th><th></th></tr></thead><tbody>
    ${l2.map((x, k) => { const inc = ua && pdUnd(x.und) && pdUnd(x.und) !== ua;
      return `<tr class="clicavel ${inc ? "pd-inc" : ""} ${x.id === pk.sug ? "pd-sug-lin" : ""}" onclick="pdPickEscolher(${k})" title="${inc ? "Unidade diferente da atividade: a HH não será calculada" : "Escolher este índice"}"><td>${esc(x.disc)}</td><td><b>${esc(x.tipoAtv)}</b><div class="mudo">${esc(x.cod)}</div></td><td class="pd-desc">${esc(x.desc)}${x.obs ? `<div class="mudo">${esc(x.obs)}</div>` : ""}</td>
      <td>${esc(x.und)}${inc ? " ⚠" : ""}</td><td class="n"><b>${num(Number(x.valor), 4)}</b> ${esc(pdUIdx(x))}</td><td class="n">${pdPct(x.pond ?? 1)}</td><td><button class="bt-pri">Escolher</button></td></tr>`; }).join("")}</tbody></table></div>`;
}
function pdPickEscolher(k) {
  const x = estado.pdPickL?.[k], pk = estado.pdPick; if (!x || !pk) return;
  const l0 = estado.prog.linhas[pk.i], t = (document.getElementById("pdPickPond")?.value || "").trim();
  const p = t ? pdLerPond(t + "%") : (x.pond ?? 1);
  if (!(p > 0)) return aviso("Ponderação inválida.");
  fecharDialogo();
  pdSalvarVinculo(l0, { id: x.id, cod: x.cod, valor: Number(x.valor), forma: x.forma, und: x.und, desc: x.desc, tipoAtv: x.tipoAtv, disc: x.disc, pond: x.pond ?? 1 }, p);
}
function pdSalvarVinculo(l, idx, pond) {
  const dd = pdDiscDaLinha(estado.prog.linhas.indexOf(l));
  return pdGravar({ id: "v:" + l.id, tipo: "vinculo", disciplina: dd?.nome || l.disciplina || "", dados: { atv: l.id, atividade: l.atividade, idx, pond, por: estado.perfil?.nome || estado.perfil?.email || "", em: new Date().toISOString() } })
    .then(ok => ok && aviso(`Índice ${idx.cod} (${pdPct(pond)}) ligado à atividade. Vale em todas as semanas dela.`));
}
const fecharDialogo = () => { const d = document.getElementById("dlg"); if (d?.open) d.close(); else if (d) d.style.display = "none"; };

/** Liga as atividades sem índice ao índice da biblioteca de mesma disciplina, TIPO e unidade (quando há um só). */
function pdAutoVincular() {
  setTimeout(() => document.getElementById("dlg")?.classList.add("largo"), 0);
  const base = pdBase().sem, ja = new Set(pdDoTipo("vinculo").map(v => v.id)), feitos = new Map(), amb = [];
  let ob = []; try { ob = ordemBlocos(); } catch (e) {}
  base.forEach(x => x.linhas.forEach(o => {
    const l = o.l; if (!l.id || ja.has("v:" + l.id) || feitos.has(l.id) || !pdPodeVincular(l) || !l.tipo) return;
    const c = pdIndicesDaDisc({ nome: ob[o.b]?.nome || l.disciplina, bloco: o.b }, l).filter(i => pdNorm(i.tipoAtv) === pdNorm(l.tipo) && (pdUnd(i.und) === pdUnd(l.und) || !pdUnd(i.und)));
    if (c.length === 1) feitos.set(l.id, { l, ix: c[0], disc: ob[o.b]?.nome || l.disciplina }); else if (c.length > 1) amb.push(l);
  }));
  if (!feitos.size) return aviso(amb.length ? `Nenhuma atividade com um índice único: ${amb.length} têm mais de um índice possível (escolha na coluna ÍNDICE).` : "Nenhuma atividade sem índice com TIPO e unidade iguais aos da biblioteca.");
  const l = [...feitos.values()];
  dialogo("Vincular atividades sem índice", `<p>${l.length} atividade(s) da Programação sem índice têm exatamente um índice da biblioteca com a mesma disciplina, TIPO e unidade.${amb.length ? ` ${amb.length} têm mais de um índice possível e ficam para escolher na coluna ÍNDICE.` : ""}</p>
    <div class="tabela" style="max-height:44vh"><table class="pd-tab"><thead><tr><th>Atividade</th><th>Tipo</th><th>Und</th><th>Índice</th></tr></thead><tbody>${l.slice(0, 300).map(x => `<tr><td>${esc(x.l.atividade)}</td><td>${esc(x.l.tipo)}</td><td>${esc(x.l.und)}</td><td>${esc(x.ix.cod)} · ${esc(pdTxtIdx(x.ix))} · ${pdPct(x.ix.pond ?? 1)}</td></tr>`).join("")}</tbody></table></div>`,
    [{ texto: "Cancelar" }, { texto: `Vincular ${l.length}`, classe: "primario", acao: () => {
      const por = estado.perfil?.nome || estado.perfil?.email || "", em = new Date().toISOString();
      pdGravar(l.map(x => ({ id: "v:" + x.l.id, tipo: "vinculo", disciplina: x.disc || "", dados: { atv: x.l.id, atividade: x.l.atividade, idx: { id: x.ix.id, cod: x.ix.cod, valor: Number(x.ix.valor), forma: x.ix.forma, und: x.ix.und, desc: x.ix.desc, tipoAtv: x.ix.tipoAtv, disc: x.ix.disc, pond: x.ix.pond ?? 1 }, pond: x.ix.pond ?? 1, por, em, auto: true } })))
        .then(ok => ok && aviso(`${l.length} atividade(s) vinculada(s).`));
    } }]);
}

// ---- Células da Programação (chamadas por celulaFixa em semanal-tela.js)
function pdCelulaIndice(l, i) {
  const ix = pdIndiceDaAtividade(l), pode = pdPodeVincular(l), sg = !ix && pode ? pdSugDaLinha(l) : null;
  if (sg) return `<td rowspan="2" class="pd-cel-idx pd-sug clicavel" onclick="pdEscolherIndice(${i})" title="${esc(`Sugerido pelo sistema (confiança ${sg.conf}): ${sg.ix.cod} — ${sg.ix.desc || ""} (${pdTxtIdx(sg.ix)})\n${sg.motivo}\nToque para confirmar ou trocar.`)}"><i>${num(sg.ix.valor, 4)}</i><small>${esc(pdUIdx(sg.ix))}</small><span class="pd-sug-tag ${sg.conf === "conferir" ? "c" : ""}">sugerido</span></td>`;
  return `<td rowspan="2" class="pd-cel-idx ${pode ? "clicavel" : ""}" onclick="pdEscolherIndice(${i})" title="${ix ? esc(`${ix.cod} — ${ix.desc || ""} (${pdTxtIdx(ix)}) · origem: ${ix.origem}`) : pode ? "Toque para escolher o índice de produtividade" : "Sem índice"}">${ix ? `<b>${num(ix.valor, 4)}</b><small>${esc(pdUIdx(ix))}</small>` : pode ? `<span class="pd-escolher">escolher</span>` : ""}</td>`;
}
function pdCelulaPond(l, i) {
  const ix = pdIndiceDaAtividade(l), sg = !ix && pdPodeVincular(l) ? pdSugDaLinha(l) : null;
  if (sg) return `<td rowspan="2" class="n pd-sug clicavel" onclick="pdEscolherIndice(${i})" title="Ponderação sugerida: toque para confirmar ou trocar"><i>${pdPct(sg.pond)}</i></td>`;
  return `<td rowspan="2" class="n ${pdPodeVincular(l) ? "clicavel" : ""}" onclick="pdEscolherIndice(${i})">${ix ? pdPct(ix.pond) : ""}</td>`;
}
function pdCelulaHH(l) {
  const c = pdHHLinha(l);
  if (!c.ix) {
    const sg = pdPodeVincular(l) ? pdSugDaLinha(l) : null, und = l.und || (estado.tabelaSem ? comTabela(l, estado.tabelaSem).und : "");
    const h = sg ? pdHH(somar(l.prog), { ...sg.ix, pond: sg.pond }, und) : null;
    return h?.hh != null ? `<td rowspan="2" class="n pd-sug" title="HH com o índice sugerido (ainda não confirmado: não entra nos totais)"><i>${num(h.hh, 1)}</i></td>` : `<td rowspan="2" class="n"></td>`;
  }
  if (c.hhP == null) return `<td rowspan="2" class="n pd-und" title="${esc(c.msg || "Unidade incompatível")}">⚠</td>`;
  return `<td rowspan="2" class="n" title="HH programada = ${num(somar(l.prog), 2)} × ${num(c.ix.valor, 4)} × ${pdPct(c.ix.pond)}${c.msg ? " · " + esc(c.msg) : ""}\nHH realizada: ${num(c.hhR || 0, 1)}"><b>${num(c.hhP, 1)}</b><small class="pd-hhr">${num(c.hhR || 0, 1)}</small></td>`;
}
