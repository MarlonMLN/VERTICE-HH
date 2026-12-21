// ------------------------------------------------------------------ Efetivo próprio do Mapa de Efetivo (pedido do MARLON, 19/11/2026)
/**
 * O Mapa de Efetivo tem a sua própria lista de pessoas, separada do cadastro de efetivo da Programação ("por enquanto
 * não conversam"). Cada pessoa é um registro da tabela própria ef_itens (tipo "pessoa", id "efm-…"; backend/supabase/mapa-efetivo.sql), com supervisor e
 * encarregado escritos pelo nome. A hierarquia (supervisor › encarregado › colaboradores) sai desses nomes.
 * Entra por cadastro manual, pela planilha do efetivo (mesmo modelo do sistema) ou copiando uma vez o cadastro da
 * Programação. O administrador pode apagar o efetivo completo do mapa.
 * O mapa continua lendo a programação só para saber em que frente (ativo) cada encarregado está no dia.
 */
const EFM_CAMPOS = [["nome", "Nome *"], ["matricula", "Matrícula"], ["funcao", "Função"], ["tipo", "Tipo (direto / indireto)"], ["disciplina", "Disciplina"],
  ["coordenador", "Coordenador"], ["engenheiro", "Engenheiro"], ["supervisor", "Supervisor"], ["encarregado", "Encarregado"], ["codigoEquipe", "Código da equipe"], ["area", "Área / ativo"], ["turno", "Turno"], ["statusRh", "Situação RH"], ["mobilizacao", "Fase da mobilização"], ["alocacao", "Apropriação (PU / HH)"], ["observacoes", "Observações"]];
const efmPessoas = () => (estado.dados?.ef || []).filter(x => x.tipo === "pessoa").map(x => ({ ...x.dados, id: x.id }));
const efmPode = () => !!estado.perfil && podeEditarFerr("mapaefetivo");
const efmId = () => "efm-" + (crypto.randomUUID ? crypto.randomUUID() : novoId());
const efmReg = (id, dados) => ({ id, tipo: "pessoa", dados, atualizado_em: new Date().toISOString() });

/** Equipes do efetivo do mapa, no mesmo formato que as telas do mapa usam (ver efListaEquipes). */
function efmEquipes() {
  const P = efmPessoas(), mais = l => { const m = {}; l.filter(Boolean).forEach(x => m[x] = (m[x] || 0) + 1); return Object.entries(m).sort((a, b) => b[1] - a[1])[0]?.[0] || ""; };
  const cols = P.map(c => ({ ...c, ativo: c.ativo ?? 1, encarregadoId: c.encarregado ? "enc:" + normItem(c.encarregado) : "", supervisorId: c.supervisor ? "sup:" + normItem(c.supervisor) : "" }));
  const agrupar = campo => { const m = new Map(); cols.forEach(c => { const n = String(c[campo] || "").trim(); if (!n) return; const k = normItem(n); (m.get(k) || m.set(k, { nome: n, l: [] }).get(k)).l.push(c); }); return m; };
  const sups = [...agrupar("supervisor")].map(([k, s]) => ({ id: "sup:" + k, nome: s.nome, disciplina: mais(s.l.map(c => c.disciplina)), ativo: 1 }));
  const supNome = id => sups.find(s => s.id === id)?.nome || "";
  const eq = [...agrupar("encarregado")].map(([k, e]) => {
    const pessoas = e.l.filter(ativoRh);
    return { id: "enc:" + k, nome: e.nome, disc: mais(e.l.map(c => c.disciplina)), sup: supNome(mais(e.l.map(c => c.supervisorId))), pessoas };
  });
  const semEquipe = cols.filter(c => ativoRh(c) && !c.encarregadoId);
  return { eq, cols, ativos: cols.filter(ativoRh), semEquipe, fora: cols.filter(c => !ativoRh(c)), sups };
}

// ---- Tela "Efetivo" do mapa
function telaEfMapaCad() {
  const P = efmPessoas(), q = "", ed = efmPode(); // busca e filtros agora no menu de cada coluna (26/11/2026)
  const t = { titulo: "Efetivo do mapa", sub: "Lista própria do Mapa de Efetivo, separada do efetivo da Programação" };
  // Abas iguais às da planilha da proposta de equipes (pedido do MARLON, 14/12/2026; efetivo-abas.js).
  if (P.length && efmAba() !== "efetivo") return efmTelaAba(t);
  const l = P.filter(c => !q || normItem(EFM_CAMPOS.map(([k]) => c[k] || "").join(" ")).includes(q))
    .sort((a, b) => [a.supervisor, a.encarregado, a.nome].map(x => x || "~").join("|").localeCompare([b.supervisor, b.encarregado, b.nome].map(x => x || "~").join("|"), "pt-BR"));
  const nEnc = new Set(P.map(c => normItem(c.encarregado || "")).filter(Boolean)).size, nSup = new Set(P.map(c => normItem(c.supervisor || "")).filter(Boolean)).size;
  // Pesquisa e filtros da tabela na barra de cima; "＋ Pessoa" no cabeçalho da árvore; botões da mesma altura (pedido do MARLON, 10/12/2026).
  const barra = `<div class="wla-filtros cartao efm-barra">${P.length ? `<div id="efmFaixaTopo" class="efm-pesq"></div>` : ""}<span class="mudo">${P.length} pessoa(s) · ${nSup} supervisor(es) · ${nEnc} encarregado(s)</span>${P.length ? efmBotaoModo() : ""}${P.length ? orgBotaoFiltro(orgMontar()) + orgChipFiltro() : ""}
    ${ed ? `<button class="primario efm-bt-novo" onclick="dialogoEfm()">＋ Nova pessoa</button><div class="menu"><button class="bt-sec" onclick="alternarMenu(this)">${ic("importar")}Planilha</button><div class="menu-lista">
      <button onclick="importarEfm()">${ic("importar")}Importar planilha do efetivo (.xlsx ou .csv)</button><button onclick="importarMobilizacao()">${ic("importar")}Importar planilha de mobilização (.xlsm)</button><button onclick="baixarModeloEfetivo()">Baixar modelo de importação</button><button onclick="exportarEfmModelo()">Exportar o efetivo do mapa no modelo (Excel)</button>
      <button onclick="copiarEfmDaProgramacao()">Copiar o efetivo da Programação (uma vez)</button>${ehGerente() && P.length ? `<button class="perigo" onclick="apagarEfmTudo()">🗑️ Apagar efetivo completo</button>` : ""}</div></div>` : ""}</div>`;
  if (!P.length) return { ...t, html: avisoFaltaEf() + barra + vazio("Nenhuma pessoa no efetivo do mapa", "Cadastre em ＋ Pessoa, importe a planilha do efetivo (Planilha › Importar) ou copie uma vez o efetivo da Programação. O organograma e o mapa se montam com esta lista.") };
  // Cabeçalho travado e filtro em cada coluna, como na tabela de Pendências (pedido do MARLON, 20/11/2026).
  // Coluna em árvore à esquerda e filtro por coordenador / engenheiro / supervisor (arvore-equipes.js, 10/12/2026).
  const rc = efArvRecorte();
  const lf = rc.ids ? l.filter(c => rc.ids.has(c.id)) : l;
  const arv = efArvHtml(rc.R || efArvMontar(orgMontar()), ed);
  const th = ([k, t]) => `<th class="ef-${k}"><div class="pf-th"><span>${t}</span></div></th>`;
  // Qualquer célula (menos o nome) pode ficar em branco: ✕ ao passar o mouse ou botão direito (pedido do MARLON, 10/12/2026).
  const cel = (c, k, cls, txt, tem = txt) => `<td class="${cls}${ed && tem ? " efm-cel" : ""}"${ed ? ` data-k="${k}"` : ""}>${esc(txt)}</td>`;
  // Modo planilha (pedido do MARLON, 14/12/2026): grade estilo Excel, editar direto na célula, copiar e colar (efetivo-planilha.js).
  const plan = efmModoPlan();
  const linhas = plan ? efmPlanLinhas(lf, ed) : lf.map(c => `<tr class="${ativoRh(c) ? "" : "inativo"}" ${ed ? `title="Editar" data-id="${esc(c.id)}" onclick="efmCliqueLinha(event,this)" oncontextmenu="efmMenuCel(event,this)"` : ""}>
    <td><b>${esc(c.nome)}</b></td>${cel(c, "matricula", "c", c.matricula)}${cel(c, "funcao", "", c.funcao)}${cel(c, "tipo", "c", c.tipo)}${cel(c, "disciplina", "c", c.disciplina)}${cel(c, "coordenador", "", c.coordenador)}${cel(c, "engenheiro", "", c.engenheiro)}${cel(c, "supervisor", "", c.supervisor)}${cel(c, "encarregado", "", c.encarregado)}${cel(c, "codigoEquipe", "c", c.codigoEquipe)}${cel(c, "area", "c", c.area)}${cel(c, "statusRh", "c", efmValor(c, "situacao"), c.statusRh)}${cel(c, "alocacao", "c", c.alocacao)}</tr>`).join("");
  const faixa = `<div class="pend-faixa efm-faixa"><b>${rc.titulo ? "EQUIPE: " + esc(rc.titulo) + " — " : "EFETIVO DO MAPA — "}${lf.length} pessoa(s)</b>${rc.titulo ? `<button class="bt-txt" onclick="estado.efArvSel='';estado.orgFiltro={};desenhar()">Ver todos</button>` : ""}</div>`;
  return { ...t, html: efmAbasHtml() + avisoFaltaEf() + barra + `<div class="efm-corpo">${arv}<div class="pend-plan efm-plan${plan ? " efm-grade" : ""}" data-mc-faixa-em="efmFaixaTopo">${faixa}<div class="tab-app"><table><thead><tr>${EFM_COLS.map(th).join("")}</tr></thead><tbody>${linhas || `<tr><td colspan="${EFM_COLS.length}" class="c mudo" style="padding:24px">Ninguém com a busca e os filtros escolhidos.</td></tr>`}</tbody></table></div></div></div>` };
}
const EFM_COLS = [["nome", "NOME", "txt"], ["matricula", "MATRÍCULA", "txt"], ["funcao", "FUNÇÃO", "sel"], ["tipo", "TIPO", "sel"], ["disciplina", "DISCIPLINA", "sel"],
  ["coordenador", "COORDENADOR", "sel"], ["engenheiro", "ENGENHEIRO", "sel"], ["supervisor", "SUPERVISOR", "sel"], ["encarregado", "ENCARREGADO", "sel"], ["codigoEquipe", "CÓDIGO DA EQUIPE", "sel"], ["area", "ÁREA / ATIVO", "sel"], ["situacao", "SITUAÇÃO", "sel"], ["alocacao", "PU / HH", "sel"]];
const efmValor = (c, k) => k === "situacao" ? String(c.statusRh || (ativoRh(c) ? "Ativo" : "Inativo")) : String(c[k] || "").trim();

/** Nova pessoa ou edição (id). Supervisor e encarregado com sugestões dos nomes já usados. */
function dialogoEfm(id) {
  if (!efmPode()) return aviso("O cliente só visualiza o efetivo.");
  const P = efmPessoas(), c = P.find(x => x.id === id) || { ativo: 1 };
  const opc = k => [...new Set(P.map(x => String(x[k] || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")).map(x => `<option value="${esc(x)}">`).join("");
  const listas = ["funcao", "tipo", "disciplina", "engenheiro", "coordenador", "supervisor", "encarregado", "codigoEquipe", "area", "turno", "statusRh", "mobilizacao", "alocacao"];
  const campos = EFM_CAMPOS.map(([k, r]) => `<label>${r}<input id="efm_${k}" value="${esc(c[k] || "")}" ${listas.includes(k) ? `list="efmL_${k}" ${LISTA_TODA}` : ""}></label>`).join("");
  dialogo(id ? "Editar pessoa" : "Nova pessoa", `<div class="duas">${campos}<label class="chip-filtro" style="align-self:end"><input type="checkbox" id="efm_ativo" ${Number(c.ativo ?? 1) !== 0 ? "checked" : ""}> Ativo</label></div>
    ${listas.map(k => `<datalist id="efmL_${k}">${k === "tipo" ? `<option value="Direto"><option value="Indireto">` : opc(k)}</datalist>`).join("")}`, [
    ...(id ? [{ texto: "Excluir", classe: "perigo", acao: () => { excluirEfm(id); } }] : []),
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const d = Object.fromEntries(EFM_CAMPOS.map(([k]) => [k, val("efm_" + k).trim().replace(/\s+/g, " ")]));
      if (!d.nome) { aviso("Informe o nome."); return false; }
      d.ativo = document.getElementById("efm_ativo").checked ? 1 : 0;
      gravarEfItens([efmReg(id || efmId(), d)]).then(ok => ok && aviso(id ? "Pessoa atualizada." : "Pessoa incluída."));
    } }]);
}
/** Clique na linha abre a pessoa (célula em branco: botão direito). */
function efmCliqueLinha(ev, tr) { dialogoEfm(tr.dataset.id); }
const EFM_NOME_CAMPO = k => (EFM_CAMPOS.find(x => x[0] === k) || [, k])[1];
/** Botão direito numa célula: em branco só nela ou na coluna inteira das linhas que estão na tela (busca e filtros valem). */
function efmMenuCel(ev, tr) {
  const td = ev.target.closest("td[data-k]"); if (!td) return;
  ev.preventDefault(); document.getElementById("efmCtx")?.remove();
  const k = td.dataset.k, vis = [...tr.parentElement.rows].filter(r => r.dataset.id && r.offsetParent !== null).map(r => r.dataset.id);
  const m = document.createElement("div"); m.id = "efmCtx"; m.className = "menu-lista efm-ctx";
  m.innerHTML = `<button data-a="1">✕ Deixar esta célula em branco</button><button data-a="t">✕ Deixar "${esc(EFM_NOME_CAMPO(k))}" em branco nas ${vis.length} linha(s) da tela</button>`;
  m.style.top = ev.clientY + "px"; m.style.left = Math.min(ev.clientX, innerWidth - 380) + "px";
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return; m.remove();
    if (b.dataset.a === "1") efmLimparCelulas([tr.dataset.id], k);
    else dialogo("Deixar em branco", `<p style="margin-top:0">Apagar o campo <b>${esc(EFM_NOME_CAMPO(k))}</b> das <b>${vis.length}</b> pessoa(s) que estão na tela?</p>`, [{ texto: "Cancelar" }, { texto: "Deixar em branco", classe: "perigo", acao: () => { efmLimparCelulas(vis, k); } }]); };
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener("click", () => m.remove(), { once: true }), 0);
}
function efmLimparCelulas(ids, k) {
  const P = new Map(efmPessoas().map(c => [c.id, c]));
  const regs = ids.map(id => P.get(id)).filter(c => c && String(c[k] || "").trim()).map(c => { const { id, ...d } = c; d[k] = ""; return efmReg(id, d); });
  if (!regs.length) return;
  gravarEfItens(regs).then(ok => ok && aviso(regs.length === 1 ? "Célula em branco." : `${regs.length} célula(s) em branco.`));
}
async function excluirEfm(id) {
  const { error } = await sb.from("ef_itens").delete().eq("id", id);
  if (error) return aviso(traduzir(error.message));
  estado.dados.ef = (estado.dados.ef || []).filter(x => x.id !== id); desenhar(); aviso("Pessoa excluída do efetivo do mapa.");
}
async function efmApagar(ids) {
  for (let i = 0; i < ids.length; i += 200) { const { error } = await sb.from("ef_itens").delete().in("id", ids.slice(i, i + 200)); if (error) { aviso(traduzir(error.message)); return false; } }
  const s = new Set(ids); estado.dados.ef = (estado.dados.ef || []).filter(x => !s.has(x.id)); return true;
}
/** Administrador: apaga todas as pessoas do efetivo do mapa (o efetivo da Programação não muda). Pede para digitar APAGAR. */
function apagarEfmTudo() {
  if (!ehGerente()) return aviso("Só o administrador apaga o efetivo completo.");
  const ids = efmPessoas().map(c => c.id);
  dialogo("Apagar efetivo completo", `<p style="margin-top:0">Isto apaga as <b>${ids.length} pessoa(s)</b> do efetivo do Mapa de Efetivo, para todas as contas. Não dá para desfazer.</p>
    <p class="mudo">O efetivo da Programação não muda. A configuração do organograma (gerentes e engenheiros) também fica.</p>
    <label>Para confirmar, digite APAGAR<input id="efmConf" autocomplete="off"></label>`, [
    { texto: "Cancelar" },
    { texto: "Apagar tudo", classe: "perigo", acao: () => {
      if (normItem(val("efmConf")) !== "APAGAR") { aviso("Digite APAGAR para confirmar."); return false; }
      efmApagar(ids).then(ok => { if (ok) { desenhar(); aviso("Efetivo do mapa apagado."); } });
    } }]);
}

/** Grava a lista (substituir = apaga a atual antes). Casa pela matrícula e, sem ela, pelo nome. */
async function efmGravarLista(regs, substituir) {
  const P = efmPessoas(), porMat = new Map(P.filter(c => c.matricula).map(c => [normItem(c.matricula), c])), porNome = new Map(P.map(c => [normItem(c.nome), c]));
  if (substituir && !(await efmApagar(P.map(c => c.id)))) return;
  let novos = 0;
  const out = regs.map(r => {
    const ant = substituir ? null : (r.matricula && porMat.get(normItem(r.matricula))) || porNome.get(normItem(r.nome));
    if (!ant) novos++;
    const d = Object.fromEntries(EFM_CAMPOS.map(([k]) => [k, String(r[k] ?? "").trim()]));
    if (ant) for (const k in d) if (!d[k] && ant[k]) d[k] = ant[k];
    d.ativo = Number(r.ativo ?? 1) !== 0 ? 1 : 0;
    return efmReg(ant?.id || efmId(), d);
  });
  if (await gravarEfItens(out)) aviso(`Efetivo do mapa: ${novos} pessoa(s) nova(s)${out.length - novos ? ` e ${out.length - novos} atualizada(s)` : ""}.`);
}
function importarEfm() {
  if (!efmPode()) return;
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o leitor de Excel (sem internet?).");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xls,.csv";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" }); let l = null;
      for (const nome of wb.SheetNames) { const x = lerPlanilhaEfetivo(XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: false, defval: "" })); if (!x.faltando.length && x.registros.length) { l = x; break; } }
      if (!l) return aviso("Não encontrei o quadro de efetivo na planilha (precisa de uma coluna NOME). Use o modelo: Planilha › Baixar modelo.");
      const regs = l.registros.map(r => ({ ...r, matricula: ehProvisoria(r.matricula) ? "" : r.matricula }));
      efmEscolherModo(`Arquivo <b>${esc(f.name)}</b>: ${regs.length} pessoa(s).`, regs);
    } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}
/** Efetivo do mapa no modelo de importação (com ENGENHEIRO e COORDENADOR): corrige no Excel e importa de volta (pedido do MARLON, 10/12/2026). */
function exportarEfmModelo() {
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o gerador de Excel (sem internet?).");
  const cab = ["MATRÍCULA", "NOME", "FUNÇÃO", "TIPO", "DISCIPLINA", "SUPERVISOR", "ENCARREGADO", "CÓDIGO DA EQUIPE", "ÁREA", "TURNO", "STATUS RH", "OBSERVAÇÕES", "COORDENADOR", "ENGENHEIRO"];
  const l = efmPessoas().sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR")).map(c => [c.matricula || "", c.nome, c.funcao, c.tipo, c.disciplina, c.supervisor, c.encarregado, c.codigoEquipe || "", c.area, c.turno, c.statusRh, c.observacoes, c.coordenador, c.engenheiro].map(x => x ?? ""));
  const ws = XLSX.utils.aoa_to_sheet([["QUADRO DE EFETIVO — MODELO DE IMPORTAÇÃO VÉRTICE"], ["Só NOME é obrigatório. Não mude os títulos da linha 3. Importe em Mapa de Efetivo › Efetivo › Planilha."], cab, ...l]);
  ws["!cols"] = [13, 38, 30, 12, 16, 26, 26, 14, 20, 11, 16, 34, 30, 30].map(w => ({ wch: w }));
  ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 2, c: 0 }, e: { r: 2 + Math.max(l.length, 1), c: cab.length - 1 } }) };
  cab.forEach((_, i) => { const c = ws[XLSX.utils.encode_cell({ r: 2, c: i })]; if (c) c.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: i === 1 ? "E6007E" : "0000FF" } }, alignment: { horizontal: "center", vertical: "center", wrapText: true } }; });
  for (let r = 3; r < 3 + l.length; r++) { const c = ws[XLSX.utils.encode_cell({ r, c: 0 })]; if (c) { c.t = "s"; c.v = String(c.v); c.z = "@"; } }
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "EFETIVO");
  XLSX.writeFile(wb, `Efetivo_mapa_${hoje()}.xlsx`);
}
/** Cópia única do cadastro da Programação: depois disso as duas listas seguem separadas. */
function copiarEfmDaProgramacao() {
  if (!efmPode()) return;
  let cols = [], encs = [], sups = [];
  try { cols = T("colaboradores"); encs = T("encarregados"); sups = T("supervisores"); } catch (e) {}
  const nome = (l, id) => l.find(x => x.id === id)?.nome || "", eqCod = cod => encs.find(e => cod && normItem(e.equipe || "") === normItem(cod));
  const regs = cols.map(c => { const e = encs.find(x => x.id === c.encarregadoId) || eqCod(c.codigoEquipe);
    return { nome: c.nome, matricula: ehProvisoria(c.matricula) ? "" : c.matricula, funcao: c.funcao, tipo: c.tipo, disciplina: discsTxt(c), supervisor: nome(sups, c.supervisorId) || nome(sups, e?.supervisorId),
      encarregado: e?.nome || "", area: c.area, turno: c.turno, statusRh: c.statusRh, ativo: c.ativo }; }).filter(r => r.nome);
  if (!regs.length) return aviso("O efetivo da Programação está vazio.");
  efmEscolherModo(`Efetivo da Programação: ${regs.length} pessoa(s). É uma cópia: depois disso as duas listas não se falam.`, regs);
}
function efmEscolherModo(txt, regs) {
  const tem = efmPessoas().length;
  dialogo("Trazer para o efetivo do mapa", `<p style="margin-top:0">${txt}</p>${tem ? `<label class="chip-filtro"><input type="radio" name="efmModo" value="somar" checked> Somar: atualiza quem já está (matrícula ou nome) e inclui os novos</label>
    <label class="chip-filtro"><input type="radio" name="efmModo" value="subst"> Substituir: apaga as ${tem} pessoa(s) atuais antes</label>` : ""}`, [
    { texto: "Cancelar" },
    { texto: "Trazer", classe: "primario", acao: () => { efmGravarLista(regs, document.querySelector("input[name=efmModo]:checked")?.value === "subst"); } }]);
}

/** Grava (upsert) itens do Mapa de Efetivo (tabela ef_itens) em lotes e atualiza a tela. */
async function gravarEfItens(regs, silencioso) {
  for (let i = 0; i < regs.length; i += 300) {
    const { error } = await sb.from("ef_itens").upsert(regs.slice(i, i + 300));
    if (error) { const falta = /ef_itens|does not exist|schema cache|relation/i.test(error.message || "");
      aviso(falta ? "Falta criar a tabela do Mapa de Efetivo: rode backend/supabase/mapa-efetivo.sql no SQL Editor do Supabase." : traduzir(error.message));
      if (falta) { estado.dados.faltaEf = true; desenhar(); } return false; }
  }
  const ids = new Set(regs.map(r => r.id));
  estado.dados.ef = (estado.dados.ef || []).filter(x => !ids.has(x.id)).concat(regs);
  estado.dados.faltaEf = false;
  if (!silencioso) desenhar();
  return true;
}
/** Aviso no alto das telas do mapa quando a tabela ainda não existe no banco. */
const avisoFaltaEf = () => estado.dados?.faltaEf ? `<p class="erro cartao">Falta criar a tabela do Mapa de Efetivo no banco: rode o arquivo <b>backend/supabase/mapa-efetivo.sql</b> no SQL Editor do Supabase.</p>` : "";
