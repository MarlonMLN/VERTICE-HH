// ------------------------------------------------------------------ Cadastros e configurações de cada conta
// Cada conta tem os seus (efetivo, listas suspensas, capacidade, cabeçalho dos relatórios); só o administrador vê os de outra conta.
// O que muda no web vai para a tabela "cadastros_web" e o tablet da conta aplica na sincronização (e manda o espelho de volta).
const TABS_CAD = new Set(["indices_produtividade", "supervisores", "encarregados", "colaboradores", "categorias_profissionais", "alocacoes_efetivo", "indisponibilidades", "config", "listas", "tipos_unidades"]);
const CFG_PADRAO = { jornada: 8.8, diasPorSemana: 5, empresa: "", contrato: "", responsavel: "" };
/** De qual conta são os cadastros na tela: a própria; o administrador escolhe (padrão: a do tablet em uso). */
/** Administrador: "todas as contas juntas" (padrão) ou uma conta escolhida. */
const TODAS = "*";
function contaCad() {
  if (!ehAdmin()) return meuId();
  // Efetivo (pedido do MARLON, 07/12/2026): sem escolher conta; tudo junto e o filtro é por disciplina, igual à Semanal.
  if (estado.aba === "efetivo") return TODAS;
  const p = estado.dados?.perfis || [];
  if (estado.contaCad && estado.contaCad !== TODAS && p.some(x => x.id === estado.contaCad)) return estado.contaCad;
  return TODAS;
}
/** Conta que recebe o que é gravado: a escolhida; com todas juntas, a do próprio administrador. */
const contaGravar = () => contaCad() === TODAS ? meuId() : contaCad();
/** Todas as contas que têm cadastros (perfis e tablets). */
function contasComCadastro() { return [...new Set([...(estado.dados?.perfis || []).map(x => x.id), ...Object.keys(espelhos())].filter(Boolean))]; }
/** Disciplina da conta (perfil) ou o nome dela, para descrever de onde vem um cadastro. */
function discDaConta(u) { const p = (estado.dados?.perfis || []).find(x => x.id === u); return p?.disciplina || p?.nome || p?.email || ""; }
/** Cadastros de todas as contas juntos (administrador). Registros pelo id, com a conta de origem; listas sem repetir. */
function cadastrosTodas(nome) {
  const contas = contasComCadastro();
  if (nome === "config") return cadastrosDe(meuId(), "config");
  if (nome === "listas") {
    const m = new Map();
    contas.forEach(u => cadastrosDe(u, "listas").forEach(r => {
      const x = m.get(r.lista) || { lista: r.lista, itens: [], proprios: [], unidades: {}, _k: new Set() };
      (r.itens || []).forEach(i => { const k = normItem(i); if (k && !x._k.has(k)) { x._k.add(k); x.itens.push(String(i).trim()); } });
      Object.assign(x.unidades, r.unidades || {});
      m.set(r.lista, x);
    }));
    return [...m.values()].map(({ _k, ...x }) => ({ ...x, proprios: x.itens.slice() }));
  }
  if (nome === "tipos_unidades") {
    const m = new Map();
    contas.forEach(u => cadastrosDe(u, "tipos_unidades").forEach(r => { const k = normItem(r.tipo); if (k && (!m.has(k) || (!m.get(k).unidade && r.unidade))) m.set(k, r); }));
    return [...m.values()];
  }
  const vistos = new Set(), l = [];
  contas.forEach(u => cadastrosDe(u, nome).forEach(r => { if (r && r.id && !vistos.has(r.id)) { vistos.add(r.id); l.push({ ...r, _conta: u }); } }));
  return l;
}
/**
 * Mesma pessoa cadastrada em mais de uma conta aparece uma vez só, com as disciplinas juntas.
 * Fora do "todas as contas" do administrador, devolve a lista como está.
 */
function unirPorNome(l) {
  if (contaCad() !== TODAS) return l;
  const m = new Map();
  l.forEach(r => {
    const k = normEf(r.nome) || r.id, d = String(r.disciplina || discDaConta(r._conta) || "").trim();
    const x = m.get(k);
    if (!x) m.set(k, { ...r, _discs: d ? [d] : [], _ids: [r.id] });
    else { x._ids.push(r.id); if (d && !x._discs.some(y => normItem(y) === normItem(d))) x._discs.push(d); if (!x.ativo && r.ativo) x.ativo = r.ativo; }
  });
  return [...m.values()];
}
/** Disciplina(s) do cadastro para mostrar: as juntas (todas as contas) ou a dele. */
const discsTxt = r => r._discs?.length ? r._discs.join(", ") : (r.disciplina || "");
const msData = iso => Date.parse(iso || 0) || 0;
/** Tabela de cadastro da conta [u]: a do tablet dela, com as alterações do web mais novas que o último envio do tablet. */
function cadastrosDe(u, nome) {
  if (u === TODAS) return cadastrosTodas(nome);
  const e = espelhos()[u] || {}, rec = msData(e._rec?.[nome]);
  const eds = (estado.dados?.cadastrosWeb || []).filter(x => x.usuario_id === u && msData(x.editado_em) > rec);
  if (nome === "config") {
    const c = { ...CFG_PADRAO, ...((e.config || [])[0] || {}) };
    eds.filter(x => x.tabela === "config" && x.dados).forEach(x => Object.assign(c, x.dados));
    // Só o web usa (o tablet não guarda): vale a última gravação, mesmo depois de o tablet reenviar a config.
    ["resumoTipos", "resumoVisiveis", "resumoOcultas", "docDisc", "docDisciplinas", "ordemDisc", "logo", "obra", "email", "emailSc", "emailFluig", "nomeArquivo"].forEach(k => {
      const r = (estado.dados?.cadastrosWeb || []).filter(x => x.usuario_id === u && x.tabela === "config" && x.dados && k in x.dados).pop();
      if (r) c[k] = r.dados[k];
    });
    return [c];
  }
  if (nome === "listas") {
    const m = new Map((e.listas || []).map(x => [x.lista, x]));
    if (!m.has("tipos") && e.tipos_unidades) m.set("tipos", { lista: "tipos", itens: e.tipos_unidades.map(x => x.tipo).filter(Boolean) });
    eds.filter(x => x.tabela === "listas" && x.dados).forEach(x => m.set(x.registro_id, { lista: x.registro_id, ...x.dados }));
    return [...m.values()];
  }
  if (nome === "tipos_unidades") {
    const ed = eds.filter(x => x.tabela === "listas" && x.registro_id === "tipos" && x.dados).pop();
    let l = e.tipos_unidades || [];
    if (ed) { const un = ed.dados.unidades || {}; l = (ed.dados.itens || []).map(t => ({ tipo: t, unidade: un[String(t).trim().toLowerCase()] || "" })); }
    // Técnico: unidade dos tipos que vêm do administrador (ver listaCad).
    if (!ehAdmin() && u === meuId()) { const k = new Set(l.map(x => normItem(x.tipo))); l = l.concat(tiposDoAdmin().filter(x => !k.has(normItem(x.tipo)) && tipoDasMinhas(x.tipo))); }
    return l;
  }
  let l = (e[nome] || []).slice();
  eds.filter(x => x.tabela === nome).forEach(x => {
    const i = l.findIndex(r => r.id === x.registro_id);
    if (!x.dados) { if (i >= 0) l.splice(i, 1); } else if (i >= 0) l[i] = { ...l[i], ...x.dados }; else l.push({ ...x.dados });
  });
  return l;
}
/** Itens de uma lista suspensa da conta (ativos, disciplinas, tipos). */
function listaCad(lista, u = contaCad(), soDaConta = false) {
  const reg = cadastrosDe(u, "listas").find(x => x.lista === lista), itens = (reg?.itens || []).filter(Boolean);
  // Ativos são locais da obra, comuns a várias contas: não são escondidos.
  const campo = { disciplinas: "disciplina", tipos: "tipo" }[lista];
  // Incluídos por esta conta (botão Incluir / Editar) ficam sempre, mesmo que outra conta use o mesmo nome.
  const proprios = new Set((reg?.proprios || []).map(normItem));
  const alheios = ehAdmin() || !campo ? null : itensAlheios(campo), vistos = new Set(), out = [];
  // Tipo das disciplinas do técnico nunca some por estar só em linhas de outra conta (pedido do MARLON, 04/12/2026:
  // técnico de CALDEIRARIA + EQUIPAMENTOS não via "CAL - CALDEIRARIA").
  const doTec = lista === "tipos" && !ehAdmin() && u === meuId();
  itens.forEach(x => { const k = normItem(x); if (!k || vistos.has(k) || (alheios?.has(k) && !proprios.has(k) && !(doTec && tipoDasMinhas(x) === 1))) return; vistos.add(k); out.push(String(x).trim().replace(/\s+/g, " ")); });
  // Técnico também recebe os tipos que o administrador cadastrou para as disciplinas dele e os gerais (ex.: AND.).
  if (doTec && !soDaConta) tiposDoAdmin().forEach(t => { const k = normItem(t.tipo); if (k && !vistos.has(k) && tipoDasMinhas(t.tipo)) { vistos.add(k); out.push(String(t.tipo).trim().replace(/\s+/g, " ")); } });
  return out;
}
/** Tipos de atividade das contas administrador ({tipo, unidade}): a última lista que cada uma gravou no web. */
function tiposDoAdmin() {
  const adm = new Set((estado.dados?.perfis || []).filter(p => p.papel === "admin" || p.papel === "gerente").map(p => p.id)), ult = new Map();
  (estado.dados?.cadastrosWeb || []).forEach(x => {
    if (x.tabela !== "listas" || x.registro_id !== "tipos" || !x.dados || x.usuario_id === meuId()) return;
    if (adm.size && !adm.has(x.usuario_id)) return;
    if (!ult.has(x.usuario_id) || msData(x.editado_em) >= msData(ult.get(x.usuario_id).editado_em)) ult.set(x.usuario_id, x);
  });
  const out = [];
  ult.forEach(x => { const un = x.dados.unidades || {}; (x.dados.itens || []).filter(Boolean).forEach(t => out.push({ tipo: t, unidade: un[String(t).trim().toLowerCase()] || "" })); });
  return out;
}
/** Só letras da sigla (EQP1 → EQP, "ELET." → ELET). */
const letrasSigla = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z]/g, "");
/** Siglas das disciplinas do técnico (cada parte de "EQUIPAMENTOS - PRÉDIO E CTs | CALDEIRARIA" conta). */
let cacheSiglas = null;
function siglasMinhas() {
  const ob = ordemBlocos(), ch = minhasDiscs().join("|");
  if (cacheSiglas?.ob === ob && cacheSiglas.ch === ch) return cacheSiglas.v;
  const v = new Set();
  minhasDiscs().forEach(d => {
    [d, ...String(d).split("|")].forEach(p => { if (!p.trim()) return; v.add(letrasSigla(siglaPadrao(p)));
      const i = casaBloco(p); if (i >= 0) v.add(letrasSigla(ordemBlocos()[i].sigla)); });
  });
  v.delete(""); cacheSiglas = { ob, ch, v }; return v;
}
/**
 * O tipo é das disciplinas do técnico? 1 = a sigla do começo ("CAL - ...", "ELET. - ...") é de uma disciplina dele;
 * 2 = tipo geral (sem sigla de nenhuma disciplina, ex.: "AND. - ...", "COBERTURA"); 0 = de outra disciplina.
 */
function tipoDasMinhas(t) {
  const m = String(t || "").match(/^\s*([A-Za-zÀ-ú.]{2,8})\s*-\s+/);
  if (!m) return 2;
  const pre = letrasSigla(m[1]); if (!pre) return 2;
  const casa = s => s.length >= 2 && (pre.startsWith(s) || s.startsWith(pre));
  if ([...siglasMinhas()].some(casa)) return 1;
  const todas = new Set(["HH", "EST", "CAL", "EQP", "TUB", "ELE", "TAP"]); ordemBlocos().forEach(o => todas.add(letrasSigla(o.sigla)));
  return [...todas].some(casa) ? 0 : 2;
}
/** Texto para comparar itens de lista: sem acento, sem diferença de maiúscula nem de espaços. */
const normItem = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toUpperCase();
/**
 * Itens (ativo, disciplina, tipo) que só aparecem em linhas de outras contas: vestígio de quando o tablet era
 * compartilhado. Não aparecem nas listas da conta; ao salvar a lista, saem de vez.
 */
function itensAlheios(campo) {
  const meus = new Set(), deOutros = new Set();
  const ver = l => { if (l.t !== "a" || !l[campo]) return; (linhaMinha(l) ? meus : deOutros).add(normItem(l[campo])); };
  programacoes().forEach(p => (p.dados?.linhas || []).forEach(ver));
  (estado.prog?.linhas || []).forEach(ver);
  const ca = { ativo: ["area"], disciplina: ["disciplina"], tipo: ["tipo", "tipoServico"] }[campo];
  try { atividadesTablet().forEach(a => ca.forEach(c => { if (a[c]) meus.add(normItem(a[c])); })); } catch (e) {}
  return new Set([...deOutros].filter(k => !meus.has(k)));
}
/** A conta em uso pode mudar estes cadastros (a própria conta; o administrador, qualquer uma). */
const podeCad = () => !!estado.perfil && !progSoLe() && (ehAdmin() || contaCad() === meuId());
/** Grava uma alteração de cadastro (dados = null exclui). O tablet da conta recebe na próxima sincronização. */
async function salvarCadastro(tabela, registro_id, dados, msg, conta) {
  if (!podeCad()) { aviso("Você só pode alterar os cadastros da sua conta."); return false; }
  if (dados) { dados = { ...dados }; delete dados._conta; delete dados._discs; delete dados._ids; }
  const linha = { usuario_id: (ehAdmin() && conta) || contaGravar(), tabela, registro_id, dados };
  const { data, error } = await sb.from("cadastros_web").insert(linha).select();
  if (error) {
    const falta = /cadastros_web|does not exist|schema cache/i.test(error.message || "");
    aviso(falta ? "Falta atualizar o banco: rode o arquivo cadastros-por-conta.sql no SQL Editor do Supabase (projeto mfjfitzmjfvqwqsiglmw)." : traduzir(error.message));
    return false;
  }
  (estado.dados.cadastrosWeb = estado.dados.cadastrosWeb || []).push({ ...linha, editado_em: data?.[0]?.editado_em || new Date().toISOString() });
  desenhar();
  aviso((msg || "Salvo.") + " O tablet desta conta recebe na próxima sincronização.");
  return true;
}
/** Administrador: de qual conta são os cadastros mostrados. Demais: aviso de que são só os seus. */
function seletorContaCad() {
  if (!ehAdmin()) return `<p class="mudo" style="margin:0 4px 10px">Cadastros da sua conta. Cada conta faz os seus; as alterações valem no web e no tablet.</p>`;
  const u = contaCad(), p = (estado.dados?.perfis || []).slice().sort((a, b) => String(a.nome || a.email).localeCompare(String(b.nome || b.email)));
  return `<div class="barra-filtro"><label class="chip-filtro" style="cursor:default">Configurações da disciplina
    <select onchange="estado.contaCad=this.value;desenhar()"><option value="${TODAS}" ${u === TODAS ? "selected" : ""}>Todas as disciplinas (juntas)</option>${p.map(x => `<option value="${x.id}" ${x.id === u ? "selected" : ""}>${x.disciplina ? esc(x.disciplina) + " — " : ""}${esc(x.nome || x.email)}${x.id === meuId() ? " (você)" : ""}</option>`).join("")}</select></label>
    <span class="mudo">${u === TODAS ? "Juntos os cadastros de todas as contas; a mesma pessoa em mais de uma aparece uma vez, com as disciplinas. Alterar um cadastro muda na conta de onde ele veio; o novo fica na sua conta." : "Cada conta tem os seus; o administrador vê e altera os de todas."}</span></div>`;
}
function avisoBancoCad() {
  return estado.dados?.faltaCad ? `<p class="erro" style="margin:0 4px 10px">Para alterar os cadastros pelo web, rode o arquivo cadastros-por-conta.sql no SQL Editor do Supabase.</p>` : "";
}

// Formulários dos cadastros do efetivo (mesmos campos do tablet).
/** Turnos da equipe (pedido do MARLON, 07/12/2026): definidos na caixa da equipe no organograma. */
const TURNOS_EF = ["DIURNO", "NOTURNO", "ADMINISTRATIVO"];
const CAD_DEF = {
  supervisores: { nome: "supervisor", padrao: { nome: "", matricula: "", disciplina: "", ativo: 1 }, unico: "nome", data: true,
    campos: [["nome", "Nome *"], ["matricula", "Matrícula"], ["disciplina", "Disciplina", "disc"], ["turno", "Turno", "opc", [["", "—"], ...TURNOS_EF.map(t => [t, t])]], ["ativo", "Ativo", "bool"]] },
  encarregados: { nome: "equipe / encarregado", padrao: { nome: "", matricula: "", disciplina: "", supervisorId: null, equipe: "", ativo: 1 }, unico: "nome", data: true,
    campos: [["nome", "Encarregado (nome) *"], ["matricula", "Matrícula"], ["equipe", "Equipe"], ["disciplina", "Disciplina", "disc"], ["supervisorId", "Supervisor", "sup"], ["turno", "Turno", "opc", [["", "—"], ...TURNOS_EF.map(t => [t, t])]], ["ativo", "Ativo", "bool"]] },
  colaboradores: { nome: "colaborador", padrao: { matricula: "", nome: "", codigoEquipe: "", funcao: "", tipo: "", disciplina: "", statusRh: "", supervisorId: null, encarregadoId: null, area: "", observacoes: "", turno: "", ativo: 1 }, unico: "matricula", data: true,
    campos: [["matricula", "Matrícula *"], ["nome", "Nome *"], ["funcao", "Função"], ["tipo", "Tipo (direto / indireto)"], ["codigoEquipe", "Código da equipe"], ["turno", "Turno"],
      ["encarregadoId", "Encarregado", "enc"], ["supervisorId", "Supervisor", "sup"], ["disciplina", "Disciplina", "disc"], ["area", "Área"], ["statusRh", "Situação RH"], ["ativo", "Ativo", "bool"], ["observacoes", "Observações", "texto"]] },
  categorias_profissionais: { nome: "categoria", padrao: { nome: "", ativo: 1 }, unico: "nome",
    campos: [["nome", "Nome da função *"], ["ativo", "Ativa", "bool"]] },
  indices_produtividade: { nome: "índice", padrao: { codigo: "", descricao: "", disciplina: "", unidade: "", valor: 0, tipo: "HH_POR_UNIDADE", fonte: "", validade: null, observacoes: "", ativo: 1 }, unico: "codigo", data: true,
    campos: [["codigo", "Código *"], ["disciplina", "Disciplina", "disc"], ["descricao", "Descrição do serviço *", "texto"], ["valor", "Índice *", "num"], ["unidade", "Unidade (m, un, kg…) *"],
      ["tipo", "Tipo do índice", "opc", [["HH_POR_UNIDADE", "HH por unidade"], ["UNIDADE_POR_HH", "Unidade por HH"]]], ["fonte", "Fonte"], ["validade", "Validade", "dia"], ["ativo", "Ativo", "bool"], ["observacoes", "Observações", "texto"]] },
  indisponibilidades: { nome: "indisponibilidade", padrao: { encarregadoId: null, data: null, hhIndisponiveis: 0, motivo: "" },
    campos: [["encarregadoId", "Encarregado *", "enc"], ["data", "Data *", "dia"], ["hhIndisponiveis", "HH indisponíveis *", "num"], ["motivo", "Motivo (folga, chuva, treinamento…)"]] }
};
const OBRIG_CAD = { indices_produtividade: ["codigo", "descricao", "valor", "unidade"], supervisores: ["nome"], encarregados: ["nome"], colaboradores: ["matricula", "nome"], categorias_profissionais: ["nome"], indisponibilidades: ["encarregadoId", "data", "hhIndisponiveis"] };
function campoCad(tabela, [k, rot, tipo, opcoes], r) {
  const id = "cad_" + k, v = r[k];
  const opc = (lista, txt) => `<label>${rot}<select id="${id}"><option value="">—</option>${lista.map(x => `<option value="${esc(x.id)}" ${x.id === v ? "selected" : ""}>${esc(txt(x))}</option>`).join("")}</select></label>`;
  const ativos = (l, atual) => l.filter(x => x.ativo || x.id === atual).sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  switch (tipo) {
    case "opc": return `<label>${rot}<select id="${id}">${opcoes.map(([o, t]) => `<option value="${o}" ${o === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>`;
    case "bool": return `<label class="chip-filtro" style="align-self:end"><input type="checkbox" id="${id}" ${v ? "checked" : ""}> ${rot}</label>`;
    case "sup": return opc(ativos(cadastrosDe(estado.contaDlg || contaCad(), "supervisores"), v), x => x.nome);
    case "enc": return opc(ativos(cadastrosDe(estado.contaDlg || contaCad(), "encarregados"), v), x => x.nome + (x.equipe ? ` (${x.equipe})` : ""));
    case "dia": return `<label>${rot}<input id="${id}" type="date" value="${v != null ? isoDia(v) : ""}"></label>`;
    case "num": return `<label>${rot}<input id="${id}" inputmode="decimal" value="${v ? String(v).replace(".", ",") : ""}"></label>`;
    case "texto": return `<label style="grid-column:1/-1">${rot}<textarea id="${id}" rows="2">${esc(v)}</textarea></label>`;
    case "disc": return `<label>${rot}<input id="${id}" list="dl-cad-disc" value="${esc(v)}"></label>`;
    default: return `<label>${rot}<input id="${id}" value="${esc(v)}"></label>`;
  }
}
function lerCampoCad([k, , tipo]) {
  const el = document.getElementById("cad_" + k);
  if (!el) return undefined;
  switch (tipo) {
    case "bool": return el.checked ? 1 : 0;
    case "sup": case "enc": return el.value || null;
    case "dia": return el.value ? diaDe(el.value) : null;
    case "num": { const n = Number(String(el.value).replace(/\./g, "").replace(",", ".")); return el.value.trim() === "" ? null : n; }
    default: return el.value.trim();
  }
}
/** Abre o formulário de um cadastro do efetivo (novo quando [id] é vazio). */
function dialogoCad(tabela, id) {
  if (!podeCad()) return aviso("Você só pode alterar os cadastros da sua conta.");
  const d = CAD_DEF[tabela], atual = id ? T(tabela).find(x => x.id === id) : null;
  const r = { ...d.padrao, ...(atual ? {} : estado.preCad || {}), ...(atual || {}) };
  // Novo pelo organograma: fica na conta da equipe/supervisor de cima (o tablet liga pelos ids da própria conta).
  estado.contaDlg = atual?._conta || (ehAdmin() && estado.preConta) || contaGravar(); estado.preCad = null; estado.preConta = null;
  const campos = d.campos.map(c => campoCad(tabela, c, r)).join("");
  const discs = [...new Set([...listaCad("disciplinas", estado.contaDlg), ...minhasDiscs()])].sort();
  const deOnde = ehAdmin() && estado.contaDlg !== meuId() ? `<p class="mudo" style="margin-top:0">Cadastro da conta <b>${esc(nomeDe(estado.contaDlg))}</b>.</p>` : "";
  dialogo(atual ? `Editar ${d.nome}` : `Novo ${d.nome}`, `${deOnde}<div class="duas">${campos}</div><datalist id="dl-cad-disc">${discs.map(x => `<option value="${esc(x)}">`).join("")}</datalist>`, [
    ...(atual ? [{ texto: "Excluir", classe: "perigo", acao: () => { excluirCad(tabela, atual); } }] : []),
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const novo = { ...r, id: atual?.id || novoId() };
      d.campos.forEach(c => { const v = lerCampoCad(c); if (v !== undefined) novo[c[0]] = v; });
      for (const k of OBRIG_CAD[tabela]) if (novo[k] == null || novo[k] === "" || (typeof novo[k] === "number" && !isFinite(novo[k]))) { aviso("Preencha os campos com *."); return false; }
      if (tabela === "indices_produtividade" && !(novo.valor > 0)) { aviso("Informe o índice (maior que zero)."); return false; }
      if (tabela === "indisponibilidades" && !(novo.hhIndisponiveis > 0)) { aviso("Informe as HH indisponíveis (maior que zero)."); return false; }
      const contaR = estado.contaDlg;
      if (d.unico) {
        const k = d.unico, igual = cadastrosDe(contaR, tabela).find(x => x.id !== novo.id && String(x[k] || "").trim().toLowerCase() === String(novo[k]).trim().toLowerCase());
        // Renomear para o nome de outro encarregado/supervisor já cadastrado (ex.: MAYCON → MAYCON FERNANDO): oferece juntar os dois.
        if (igual && atual && ["encarregados", "supervisores"].includes(tabela)) { setTimeout(() => juntarCadastros(tabela, atual, igual), 0); return; }
        if (igual) { aviso(`Já existe ${d.nome} com ${k === "matricula" ? "essa matrícula" : "esse nome"}.`); return false; }
      }
      if (d.data) novo.updatedAt = Date.now();
      // Nome do encarregado/supervisor corrigido (ex.: sobrenome): as programações passam a mostrar o nome novo (pedido do
      // MARLON, 06/12/2026). Trocar o supervisor de uma equipe NÃO mexe nas programações já feitas (histórico).
      const renomeou = atual && ["encarregados", "supervisores"].includes(tabela) && normEf(atual.nome) !== normEf(novo.nome) ? atual.nome : null;
      salvarCadastro(tabela, novo.id, novo, atual ? "Cadastro alterado." : "Cadastro incluído.", contaR)
        .then(async ok => {
          if (!ok) return;
          // A mesma pessoa cadastrada em outras contas (o organograma junta pelo nome): o "Ativo" vale para todas as cópias,
          // senão a cópia ativa de outra conta mantém a caixa no organograma (relato do MARLON, 07/12/2026).
          // O nome corrigido (sobrenome) também vale para todas as cópias (pedido do MARLON, 07/12/2026).
          if (atual && contaCad() === TODAS) {
            const g = unirPorNome(T(tabela)).find(x => (x._ids || [x.id]).includes(novo.id)) || {};
            const ids = new Set([...(g._ids || []), ...(renomeou ? unirPorNome(T(tabela)).filter(x => normEf(x.nome) === normEf(renomeou)).flatMap(x => x._ids || [x.id]) : [])]);
            for (const rid of ids) {
              const x = T(tabela).find(y => y.id === rid); if (!x || rid === novo.id) continue;
              const muda = {};
              if ("ativo" in novo && !!Number(x.ativo ?? 1) !== !!Number(novo.ativo)) muda.ativo = novo.ativo;
              if (renomeou && normEf(x.nome) === normEf(renomeou)) muda.nome = novo.nome;
              if (Object.keys(muda).length) await salvarCadastro(tabela, rid, { ...x, ...muda, ...(d.data ? { updatedAt: Date.now() } : {}) }, "Cadastro alterado.", x._conta);
            }
          }
          if (renomeou) renomearNasProgramacoes(tabela === "encarregados" ? "encarregado" : "supervisor", renomeou, novo.nome);
        });
    } }
  ]);
}
/**
 * Juntar dois cadastros (pedido do MARLON, 07/12/2026): [velho] ganhou o nome de [novo], que já existe. A equipe/as pessoas de
 * [velho] passam para [novo], [velho] é excluído e as programações trocam o nome antigo pelo de [novo].
 */
function juntarCadastros(tabela, velho, novo) {
  const d = CAD_DEF[tabela], filhoT = tabela === "supervisores" ? "encarregados" : "colaboradores", campo = tabela === "supervisores" ? "supervisorId" : "encarregadoId";
  const grupo = nome => unirPorNome(T(tabela)).filter(x => normEf(x.nome) === normEf(nome)).flatMap(x => x._ids || [x.id]);
  const idsV = [...new Set([velho.id, ...grupo(velho.nome)])], filhos = T(filhoT).filter(x => idsV.includes(x[campo]));
  dialogo(`Juntar ${d.nome}`, `<p>Já existe <b>${esc(novo.nome)}</b>. Juntar <b>${esc(velho.nome)}</b> com ele?</p>
    <p>${filhos.length ? `${filhos.length} ${tabela === "supervisores" ? "equipe(s)" : "pessoa(s)"} de ${esc(velho.nome)} passam para ${esc(novo.nome)}. ` : ""}O cadastro ${esc(velho.nome)} sai do organograma e as programações passam a mostrar <b>${esc(novo.nome)}</b> onde estava ${esc(velho.nome)}.</p>`, [
    { texto: "Cancelar" },
    { texto: "Juntar", classe: "primario", acao: async () => {
      for (const f of filhos) await salvarCadastro(filhoT, f.id, { ...f, [campo]: novo.id, ...(CAD_DEF[filhoT].data ? { updatedAt: Date.now() } : {}) }, "Cadastro alterado.", f._conta);
      for (const rid of idsV) { const x = T(tabela).find(y => y.id === rid); if (x) await salvarCadastro(tabela, rid, null, `${velho.nome} juntado com ${novo.nome}.`, x._conta); }
      renomearNasProgramacoes(tabela === "encarregados" ? "encarregado" : "supervisor", velho.nome, novo.nome);
    } }]);
}
/** Troca o nome antigo pelo novo na coluna [campo] de todas as semanas (só nas linhas que esta conta pode alterar). */
async function renomearNasProgramacoes(campo, antigo, novo) {
  const k = normEf(antigo), pode = l => l.t === "a" && normEf(l[campo]) === k && (ehAdmin() || linhaMinha(l));
  let n = 0, semanas = 0; const falhas = [];
  const P = estado.prog;
  if (P?.linhas?.some(pode)) { P.linhas.forEach(l => { if (pode(l)) { l[campo] = novo; n++; } }); semanas++; alterou(); }
  for (const x of programacoes()) {
    if (P && x.id === P.id) continue;
    if (!(x.dados?.linhas || []).some(pode)) continue;
    try {
      const { data: atual, error: e1 } = await sb.from("programacoes_campo").select("*").eq("id", x.id).maybeSingle();
      if (e1 || !atual?.dados?.linhas) throw e1 || new Error("semana não encontrada");
      let m = 0; const linhas = atual.dados.linhas.map(l => pode(l) ? (m++, { ...l, [campo]: novo }) : l);
      if (!m) continue;
      const reg = { ...atual, dados: { ...atual.dados, linhas, revisao: novoId(), rev_base: atual.dados.revisao || "", origem: "web", editado_por: estado.perfil.nome || estado.perfil.email }, atualizado_em: new Date().toISOString() };
      const { error: e2 } = await sb.from("programacoes_campo").upsert(reg);
      if (e2) throw e2;
      const i = estado.dados.programacoes.findIndex(y => y.id === x.id); if (i >= 0) estado.dados.programacoes[i] = { ...estado.dados.programacoes[i], dados: JSON.parse(JSON.stringify(reg.dados)) };
      n += m; semanas++;
    } catch (e) { falhas.push(x.semana || nomeSemana(x.inicio)); }
  }
  if (n || falhas.length) aviso(`${antigo} → ${novo}: ${n} atividade(s) em ${semanas} semana(s) da Programação atualizada(s).${falhas.length ? " Não deu para gravar em: " + falhas.join(", ") + "." : ""}`);
}
function excluirCad(tabela, r) {
  const d = CAD_DEF[tabela];
  if (tabela === "categorias_profissionais" && T("alocacoes_efetivo").some(x => x.categoriaId === r.id)) { aviso("Esta categoria tem efetivo alocado. Deixe-a inativa em vez de excluir."); return; }
  if (tabela === "indices_produtividade" && atividadesTablet().some(a => a.indiceId === r.id)) { aviso("Este índice está em uso em atividades. Deixe-o inativo em vez de excluir."); return; }
  const ligado = { encarregados: " As indisponibilidades e alocações dele também saem, e as atividades ficam sem encarregado.", supervisores: " As equipes e atividades dele ficam sem supervisor." }[tabela] || "";
  setTimeout(() => dialogo(`Excluir ${d.nome}`, `<p>Excluir <b>${esc(r.nome || r.codigo || fmtDia(r.data))}</b>?${ligado}</p><p class="mudo">Para só tirar das listas, deixe inativo.</p>`, [
    { texto: "Cancelar" }, { texto: "Excluir", classe: "perigo", acao: () => { salvarCadastro(tabela, r.id, null, "Cadastro excluído.", r._conta); } }]), 0);
}
const botaoNovoCad = (tabela, texto) => podeCad() ? `<button class="primario" onclick="dialogoCad('${tabela}')">＋ ${texto}</button>` : "";

// ------------------------------------------------------------------ Efetivo
function telaEfetivo() {
  const t = { titulo: "Efetivo", sub: "Organograma do efetivo da Programação: gerente de produção › disciplinas › engenheiros › supervisores › equipes › colaboradores" };
  // Sem abas (pedido do MARLON, 06/12/2026): o efetivo é montado no organograma. As listas antigas abrem pelo menu "Mais".
  const a = estado.ef && estado.ef !== "org" ? estado.ef : "";
  if (a) {
    const nomes = { colaboradores: "Lista de colaboradores", equipes: "Lista de equipes", supervisores: "Lista de supervisores", categorias: "Categorias (funções)", alocacao: "Alocação semanal", indisp: "Indisponibilidades" };
    const corpo = { colaboradores: efColaboradores, equipes: efEquipes, supervisores: efSupervisores, categorias: efCategorias, alocacao: efAlocacao, indisp: efIndisp }[a]();
    return { ...t, html: `${avisoBancoCad()}<div class="barra-filtro"><button class="bt-sec" onclick="estado.ef='org';desenhar()">‹ Voltar ao organograma</button><b style="margin-left:6px">${nomes[a] || ""}</b></div>${corpo}` };
  }
  setTimeout(orgEfVoltarScroll, 0);
  return { ...t, html: `${avisoBancoCad()}${efOrganograma()}` };
}

// ------------------------------------------------------------------ Efetivo por organograma (pedido do MARLON, 06/12/2026)
// Supervisor › encarregados (equipes) › colaboradores, montado e alterado no próprio desenho: ＋ cria abaixo, clicar edita,
// arrastar um colaborador para outra equipe (ou uma equipe para outro supervisor) muda a ligação. É o mesmo cadastro que
// alimenta as colunas SUPERVISOR e ENCARREGADO da Programação; cada equipe mostra quantas atividades tem na semana aberta.
const SEM_SUP = "__sem_sup", SEM_ENC = "__sem_enc";
function efOrganograma() {
  const ed = podeCad(), busca = normItem(estado.busca?.org || "");
  const sups = unirPorNome(T("supervisores")).filter(x => x.ativo || x.ativo == null).sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  const encs = unirPorNome(T("encarregados")).filter(x => x.ativo || x.ativo == null).sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  const cols = unirPorNome(T("colaboradores")).filter(x => x.ativo || x.ativo == null).sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  const idsDe = r => r._ids || [r.id];
  const supDeId = new Map(); sups.forEach(s => idsDe(s).forEach(id => supDeId.set(id, s)));
  const encDeId = new Map(); encs.forEach(e => idsDe(e).forEach(id => encDeId.set(id, e)));
  // Atividades da semana aberta por encarregado (pelo nome, como a Programação grava).
  const nAtv = new Map();
  (estado.prog?.linhas || []).forEach(l => { if (l.t === "a" && l.encarregado) { const k = normItem(l.encarregado); nAtv.set(k, (nAtv.get(k) || 0) + 1); } });
  const casa = (...xs) => !busca || xs.some(x => normItem(x || "").includes(busca));
  const colsDe = e => cols.filter(c => e ? encDeId.get(c.encarregadoId) === e : !encDeId.has(c.encarregadoId));
  const encsDe = s => encs.filter(e => s ? supDeId.get(e.supervisorId) === s : !supDeId.has(e.supervisorId));
  const abertos = estado.orgAbertos || (estado.orgAbertos = new Set());
  const arr = (tipo, id) => ed ? `draggable="true" ondragstart="orgEfArrastar(event,'${tipo}','${esc(id)}')"` : "";
  const alvo = (tipo, id) => ed ? `ondragover="orgEfSobre(event,'${tipo}')" ondragleave="this.classList.remove('alvo')" ondrop="orgEfSoltar(event,'${tipo}','${esc(id)}')"` : "";
  const mais = (titulo, js) => ed ? `<button class="oe-mais" title="${titulo}" onclick="event.stopPropagation();${js}">＋</button>` : "";
  const xis = (titulo, js) => ed ? `<button class="oe-x" title="${titulo}" onpointerdown="event.stopPropagation()" onclick="event.stopPropagation();${js}">✕</button>` : "";
  const pessoa = c => `<div class="oe-pes" ${arr("col", c.id)} onclick="dialogoCad('colaboradores','${esc(c.id)}')" title="Clique para editar${ed ? " · arraste para outra equipe" : ""}"><b>${esc(c.nome)}</b><small>${esc([c.funcao, c.matricula && !ehProvisoria(c.matricula) ? "Mat. " + c.matricula : ""].filter(Boolean).join(" • "))}</small>${xis("Excluir colaborador", `orgEfExcluir('colaboradores','${esc(c.id)}')`)}</div>`;
  const equipe = (e, s) => {
    const cs = colsDe(e), k = e ? e.id : SEM_ENC + (s ? s.id : ""), ab = abertos.has(k) || !!busca;
    const csV = cs.filter(c => casa(c.nome, c.funcao, c.matricula, e?.nome, s?.nome));
    if (busca && !csV.length && !casa(e?.nome, e?.equipe, s?.nome)) return "";
    if (!e && !cs.length) return "";
    const na = e ? nAtv.get(normItem(e.nome)) || 0 : 0;
    return `<div class="oe-enc ${e ? "" : "solto"}" ${e ? alvo("enc", e.id) : ""}>
      <div class="oe-caixa enc" ${e ? arr("enc", e.id) + ` onclick="dialogoCad('encarregados','${esc(e.id)}')" title="Clique para editar${ed ? " · arraste para outro supervisor" : ""}"` : ""}>
        <span class="oe-cargo">${e ? "Encarregado" + (e.equipe ? " • Equipe " + esc(e.equipe) : "") : "Sem encarregado"}</span><b>${e ? esc(e.nome) : "Colaboradores soltos"}</b>
        <small>${esc(discsTxt(e || {}))}${na ? `${discsTxt(e || {}) ? " • " : ""}<span class="oe-atv">${na} atividade(s) na semana</span>` : ""}</small>
        ${e && e.turno ? `<span class="oe-turno-t">Turno: ${esc(e.turno)}</span>` : ""}
        ${e ? mais("Novo colaborador nesta equipe", `orgEfNovoCol('${esc(e.id)}')`) + xis("Excluir equipe", `orgEfExcluir('encarregados','${esc(e.id)}')`) : ""}</div>
      <button class="oe-abre" onclick="orgEfAbrir('${esc(k)}')">${ab ? "▾" : "▸"} ${cs.length} pessoa(s)</button>
      ${ab ? `<div class="oe-pessoas">${(busca ? csV : cs).map(pessoa).join("") || `<span class="mudo">Ninguém nesta equipe.${ed ? " Use o ＋ ou arraste colaboradores para cá." : ""}</span>`}</div>` : ""}</div>`;
  };
  const ramo = s => {
    const es = encsDe(s), corpo = es.map(e => equipe(e, s)).join("") + (s ? "" : equipe(null, null));
    if (busca && !corpo && !casa(s?.nome)) return "";
    if (!s && !corpo) return "";
    const nP = es.reduce((n, e) => n + colsDe(e).length, 0);
    return `<div class="oe-ramo" ${s ? alvo("sup", s.id) : alvo("sup", SEM_SUP)}>
      <div class="oe-caixa sup ${s ? "" : "solto"}" ${s ? arr("sup", s.id) + ` onclick="dialogoCad('supervisores','${esc(s.id)}')" title="Clique para editar${ed ? " · arraste para outra disciplina" : ""}"` : ""}>
        <span class="oe-cargo">${s ? "Supervisor" : "Sem supervisor"}</span><b>${s ? esc(s.nome) : "Equipes sem supervisor"}</b>
        <small>${esc(s ? discDe(s) : "")}${s && discDe(s) ? " • " : ""}${es.length} equipe(s) • ${nP} pessoa(s)</small>${s && s.turno ? `<span class="oe-turno-t">Turno: ${esc(s.turno)}</span>` : ""}
        ${s ? mais("Nova equipe (encarregado) deste supervisor", `orgEfNovoEnc('${esc(s.id)}')`) + xis("Excluir supervisor", `orgEfExcluir('supervisores','${esc(s.id)}')`) : ""}</div>
      <div class="oe-filhos">${corpo || `<span class="mudo oe-vazio">Nenhuma equipe.${ed ? " Use o ＋ ou arraste equipes para cá." : ""}</span>`}</div></div>`;
  };
  // Gerente de produção › uma caixa por disciplina › engenheiros da disciplina › supervisores (pedido do MARLON, 06/12/2026).
  const cfgO = cfgOrgProg(), adm = ehGerente();
  const perfDisc = u => (estado.dados?.perfis || []).find(x => x.id === u)?.disciplina || "";
  const discDe = sp => { const rs = T("supervisores").filter(x => (sp._ids || [sp.id]).includes(x.id)); return String(rs.map(x => x.disciplina).find(Boolean) || sp.disciplina || rs.map(x => perfDisc(x._conta)).find(Boolean) || perfDisc(sp._conta) || "").trim(); };
  const discs = [];
  const addD = d => { const t = String(d || "").trim(); if (t && !discs.some(x => normItem(x) === normItem(t))) discs.push(t); };
  listaCad("disciplinas").forEach(addD); sups.forEach(sp => addD(discDe(sp)));
  const supsDe = d => sups.filter(sp => d ? normItem(discDe(sp)) === normItem(d) : !discDe(sp));
  const engsDe = d => String(cfgO.engenheiros?.[normItem(d)] || "").trim();
  const colDisc = d => {
    const ss = supsDe(d), corpo = ss.map(ramo).join("") + (d ? "" : ramo(null));
    if (busca && !corpo && !casa(d, engsDe(d))) return "";
    if (!d && !corpo) return "";
    const eng = d ? engsDe(d) : "", nEq = ss.reduce((n, sp) => n + encsDe(sp).length, 0);
    return `<div class="oe-ramo oe-col-disc" ${d ? alvo("disc", d) : ""}>
      <div class="oe-caixa disc ${d ? "" : "solto"}"><span class="oe-cargo">Disciplina</span><b>${esc(d || "Sem disciplina")}</b><small>${ss.length} supervisor(es) • ${nEq} equipe(s)</small>
        ${d ? mais("Novo supervisor desta disciplina", `orgEfNovoSup('${esc(d).replace(/'/g, "\\'")}')`) + xis("Excluir disciplina", `orgEfExcluirDisc('${esc(d).replace(/'/g, "\\'")}')`) : ""}</div>
      ${d ? `<div class="oe-liga"></div><div class="oe-caixa eng ${eng ? "" : "vazia"}" ${adm ? `onclick="orgEfEngenheiros('${esc(d).replace(/'/g, "\\'")}')" title="Clique para definir os engenheiros"` : ""}><span class="oe-cargo">Engenheiro(s)</span><b>${esc(eng) || (adm ? "Definir engenheiro" : "—")}</b>${cfgO.engTurnos?.[normItem(d)] ? `<span class="oe-turno-t">Turno: ${esc(cfgO.engTurnos[normItem(d)])}</span>` : ""}</div>` : ""}
      ${corpo ? `<div class="oe-liga"></div><div class="oe-ramos oe-sub">${corpo}</div>` : `<span class="mudo oe-vazio">Nenhum supervisor.</span>`}</div>`;
  };
  // Filtro "Disciplina:" igual ao da Semanal: só as disciplinas cadastradas; escolhida uma, só a coluna dela aparece.
  const cads = discsCadastradas(), fD = cads.find(d => normItem(d) === normItem(estado.oeDisc || "")) || "";
  const discsV = fD ? discs.filter(d => normItem(d) === normItem(fD)) : discs;
  const ramos = discsV.map(colDisc).join("") + (fD ? "" : colDisc(""));
  const supsV = fD ? supsDe(fD) : sups, encsV = fD ? encs.filter(e => supsV.includes(supDeId.get(e.supervisorId))) : encs, colsV = fD ? cols.filter(c => encsV.includes(encDeId.get(c.encarregadoId))) : cols;
  const filtroD = `<label class="pilula-sem pil-disc">Disciplina: <select onchange="estado.oeDisc=this.value;desenhar()"><option value="">Todas</option>${cads.map(d => `<option value="${esc(d)}" ${normItem(d) === normItem(fD) ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>`;
  const imp = ed ? `<div class="menu"><button class="bt-sec" onclick="alternarMenu(this)">${ic("importar")}Planilha ▾</button><div class="menu-lista">
      <button onclick="importarEfetivoWeb()">${ic("importar")}Importar planilha do efetivo (.xlsx ou .csv)</button>
      <button onclick="baixarModeloEfetivo()">Baixar modelo de importação</button>
      <button onclick="exportarEfetivoModelo()">Exportar o efetivo no modelo</button></div></div>` : "";
  const outros = `<div class="menu"><button class="bt-sec" onclick="alternarMenu(this)">Mais ▾</button><div class="menu-lista">
      ${[["colaboradores", "Lista de colaboradores"], ["equipes", "Lista de equipes"], ["supervisores", "Lista de supervisores"], ["categorias", "Categorias (funções)"], ["alocacao", "Alocação semanal"], ["indisp", "Indisponibilidades"]].map(([k, x]) => `<button onclick="fecharMenus();estado.ef='${k}';desenhar()">${x}</button>`).join("")}</div></div>`;
  const tudoAberto = estado.orgTudo;
  return `<div class="barra-filtro oe-barra"><input class="pesquisa" placeholder="Buscar nome, função, matrícula, equipe…" value="${esc(estado.busca?.org || "")}" oninput="(estado.busca=estado.busca||{}).org=this.value;clearTimeout(window._oeB);window._oeB=setTimeout(()=>{desenhar();const i=document.querySelector('.oe-barra .pesquisa');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},250)">
      ${filtroD}<span class="mudo">${supsV.length} supervisor(es) • ${encsV.length} equipe(s) • ${colsV.length} colaborador(es)</span><span class="espaco" style="flex:1"></span>
      <button class="bt-sec" onclick="orgEfTudo()">${tudoAberto ? "Recolher pessoas" : "Mostrar todas as pessoas"}</button>${imp}${outros}${ed ? `<button class="primario" onclick="${fD ? `orgEfNovoSup('${esc(fD).replace(/'/g, "\\'")}')` : "dialogoCad('supervisores')"}">＋ Supervisor</button>` : ""}</div>
    ${estado.dados?.faltaCfgObra && adm ? `<p class="erro" style="margin:0 4px 8px">Para gravar o gerente de produção e os engenheiros, rode o config-obra.sql no SQL Editor do Supabase e depois o multi-empresa.sql de novo.</p>` : ""}
    ${ed ? `<p class="mudo" style="margin:0 4px 8px">Clique numa caixa para editar. ＋ cria abaixo. Segure no fundo e arraste para mover o organograma. Arraste um colaborador para outra equipe, ou uma equipe para outro supervisor. As colunas SUPERVISOR e ENCARREGADO da Programação usam este organograma.</p>` : ""}
    <div class="oe-area" onpointerdown="orgEfPan(event,this)" onscroll="estado.oeScroll=[this.scrollLeft,this.scrollTop]"><div class="oe-raiz"><div class="oe-caixa raiz" ${adm ? `onclick="orgEfGerente()" title="Clique para definir o gerente de produção"` : ""}><span class="oe-cargo">Gerente de produção</span><b>${esc(cfgO.gerenteProd || "") || (adm ? "Definir gerente de produção" : "—")}</b></div></div>
      <div class="oe-ramos">${ramos || vazio("Nenhum supervisor", "Cadastre com ＋ Supervisor ou importe a planilha do efetivo.")}</div></div>`;
}
// Gerente de produção e engenheiros por disciplina: config_obra, chave orgProgramacao (vale a gravação mais nova; só o administrador grava).
const CHAVE_ORG_PROG = "orgProgramacao";
function cfgOrgProg() {
  const l = (estado.dados?.cfgObra || []).filter(x => x.chave === CHAVE_ORG_PROG);
  return l.reduce((m, x) => !m || msData(x.atualizado_em) >= msData(m.atualizado_em) ? x : m, null)?.dados || {};
}
async function gravarOrgProg(dados) {
  if (!ehGerente()) return aviso("Só o administrador define o gerente de produção e os engenheiros.");
  const reg = { id: CHAVE_ORG_PROG + ":" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), chave: CHAVE_ORG_PROG, dados, atualizado_em: new Date().toISOString() };
  const { error } = await sb.from("config_obra").insert(reg);
  if (error) {
    const falta = /config_obra|does not exist|schema cache/i.test(error.message || "");
    return aviso(falta ? "Falta atualizar o banco: rode o arquivo config-obra.sql no SQL Editor do Supabase e depois o multi-empresa.sql de novo." : traduzir(error.message));
  }
  (estado.dados.cfgObra = estado.dados.cfgObra || []).push(reg);
  desenhar(); aviso("Organograma salvo.");
}
function orgEfGerente() {
  const c = cfgOrgProg();
  dialogo("Gerente de produção", `<label>Nome<input id="oeGer" value="${esc(c.gerenteProd || "")}" placeholder="Nome do gerente de produção"></label>`, [
    { texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => { gravarOrgProg({ ...c, gerenteProd: val("oeGer").trim() }); } }]);
}
function orgEfEngenheiros(d) {
  const c = cfgOrgProg(), k = normItem(d);
  const tu = c.engTurnos?.[k] || "";
  dialogo(`Engenheiro(s) — ${esc(d)}`, `<label>Nome(s)<input id="oeEng" value="${esc(c.engenheiros?.[k] || "")}" placeholder="Ex.: João Silva, Ana Souza"></label><p class="mudo" style="margin:4px 0 10px">Mais de um: separe por vírgula.</p>
    <label>Turno<select id="oeEngT"><option value="">—</option>${[...new Set([...TURNOS_EF, tu].filter(Boolean))].map(t => `<option ${t === tu ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`, [
    { texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => { gravarOrgProg({ ...c, engenheiros: { ...(c.engenheiros || {}), [k]: val("oeEng").trim() }, engTurnos: { ...(c.engTurnos || {}), [k]: val("oeEngT") } }); } }]);
}
function orgEfNovoSup(d) { estado.preCad = { disciplina: d }; dialogoCad("supervisores"); }
/** Pan com o mouse (pedido do MARLON, 06/12/2026): segurar no fundo e arrastar move o organograma; caixas continuam clicáveis e arrastáveis. */
function orgEfPan(ev, c) {
  if (ev.button !== 0 && ev.button !== 1) return;
  if (ev.button === 0 && ev.target.closest(".oe-caixa, .oe-pes, button, input, select, a")) return;
  ev.preventDefault();
  const x0 = ev.clientX, y0 = ev.clientY, l0 = c.scrollLeft, t0 = c.scrollTop;
  c.classList.add("arrastando");
  const mover = e => { c.scrollLeft = l0 - (e.clientX - x0); c.scrollTop = t0 - (e.clientY - y0); };
  const soltar = () => { c.classList.remove("arrastando"); window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); };
  window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar);
}
/** Depois de redesenhar, o organograma volta para onde estava. */
function orgEfVoltarScroll() { const c = document.querySelector(".oe-area"); if (c && estado.oeScroll) { c.scrollLeft = estado.oeScroll[0]; c.scrollTop = estado.oeScroll[1]; } }
/** ✕ do organograma (pedido do MARLON, 07/12/2026): pergunta antes; a mesma pessoa em várias contas sai de todas. */
function orgEfExcluir(tabela, id) {
  const r = unirPorNome(T(tabela)).find(x => (x._ids || [x.id]).includes(id)); if (!r) return;
  const d = CAD_DEF[tabela], ids = r._ids || [r.id];
  const filhos = tabela === "supervisores" ? T("encarregados").filter(e => ids.includes(e.supervisorId)).length : tabela === "encarregados" ? T("colaboradores").filter(c => ids.includes(c.encarregadoId)).length : 0;
  const efeito = tabela === "supervisores" ? (filhos ? ` As ${filhos} equipe(s) dele ficam em "Sem supervisor".` : "") : tabela === "encarregados" ? (filhos ? ` As ${filhos} pessoa(s) da equipe ficam em "Colaboradores soltos".` : "") : "";
  dialogo(`Excluir ${d.nome}`, `<p>Excluir <b>${esc(r.nome)}</b> do organograma?${efeito}</p><p class="mudo">As programações já feitas continuam com o nome (histórico). Para só tirar das listas sem apagar, edite e desmarque "Ativo".</p>`, [
    { texto: "Cancelar" },
    { texto: "Excluir", classe: "perigo", acao: async () => { for (const rid of ids) { const x = T(tabela).find(y => y.id === rid); if (x) await salvarCadastro(tabela, x.id, null, `${r.nome} excluído(a).`, x._conta); } } }]);
}
function orgEfExcluirDisc(d) {
  const k = normItem(d), sups = T("supervisores").filter(x => normItem(x.disciplina) === k);
  dialogo("Excluir disciplina", `<p>Excluir a disciplina <b>${esc(d)}</b> do organograma e da lista de disciplinas?${sups.length ? ` Os ${sups.length} supervisor(es) dela ficam em "Sem disciplina".` : ""}</p><p class="mudo">As atividades que já usam esta disciplina continuam como estão.</p>`, [
    { texto: "Cancelar" },
    { texto: "Excluir", classe: "perigo", acao: async () => {
      for (const u of contasDoItem("disciplinas", d)) await gravarListaCad("disciplinas", listaCad("disciplinas", u).filter(y => normItem(y) !== k), unidadesAtuais(u), [], u, "Disciplina excluída.");
      for (const x of sups) await salvarCadastro("supervisores", x.id, { ...x, disciplina: "", updatedAt: Date.now() }, "Disciplina excluída.", x._conta);
    } }]);
}
function orgEfAbrir(k) { const a = estado.orgAbertos || (estado.orgAbertos = new Set()); a.has(k) ? a.delete(k) : a.add(k); desenhar(); }
function orgEfTudo() {
  estado.orgTudo = !estado.orgTudo;
  estado.orgAbertos = new Set(estado.orgTudo ? [...unirPorNome(T("encarregados")).map(e => e.id), SEM_ENC] : []);
  desenhar();
}
/** Registro da tabela na mesma conta de [ref] (o tablet liga pelo id da própria conta). */
function idNaConta(tabela, alvo, conta) {
  const ids = alvo._ids || [alvo.id], l = T(tabela).filter(x => ids.includes(x.id));
  return (l.find(x => x._conta === conta) || l[0] || alvo).id;
}
function orgEfNovoEnc(supId) { const s = T("supervisores").find(x => x.id === supId); estado.preCad = { supervisorId: supId, disciplina: s?.disciplina || "" }; estado.preConta = s?._conta; dialogoCad("encarregados"); }
function orgEfNovoCol(encId) { const e = T("encarregados").find(x => x.id === encId); estado.preCad = { encarregadoId: encId, supervisorId: e?.supervisorId || null, disciplina: e?.disciplina || "" }; estado.preConta = e?._conta; dialogoCad("colaboradores"); }
function orgEfArrastar(ev, tipo, id) { ev.stopPropagation(); ev.dataTransfer.setData("text/plain", tipo + "|" + id); ev.dataTransfer.effectAllowed = "move"; estado.oeArr = tipo; }
function orgEfSobre(ev, tipo) {
  // Colaborador cai numa equipe; equipe cai num supervisor.
  if ((estado.oeArr === "col" && tipo === "enc") || (estado.oeArr === "enc" && tipo === "sup") || (estado.oeArr === "sup" && tipo === "disc")) { ev.preventDefault(); ev.stopPropagation(); ev.currentTarget.classList.add("alvo"); }
}
async function orgEfSoltar(ev, tipo, alvoId) {
  const [orig, id] = String(ev.dataTransfer.getData("text/plain")).split("|");
  // Combinação que não vale aqui (ex.: supervisor solto sobre outro supervisor): deixa o evento subir para a caixa de cima.
  if (!((orig === "col" && tipo === "enc") || (orig === "enc" && tipo === "sup") || (orig === "sup" && tipo === "disc"))) return;
  ev.preventDefault(); ev.stopPropagation(); ev.currentTarget.classList.remove("alvo"); estado.oeArr = null;
  if (orig === "col" && tipo === "enc") {
    const c = unirPorNome(T("colaboradores")).find(x => (x._ids || [x.id]).includes(id)), e = unirPorNome(T("encarregados")).find(x => (x._ids || [x.id]).includes(alvoId));
    if (!c || !e) return;
    for (const rid of c._ids || [c.id]) {
      const r = T("colaboradores").find(x => x.id === rid); if (!r) continue;
      const eid = idNaConta("encarregados", e, r._conta), er = T("encarregados").find(x => x.id === eid);
      if (r.encarregadoId === eid) continue;
      await salvarCadastro("colaboradores", r.id, { ...r, encarregadoId: eid, supervisorId: er?.supervisorId ?? r.supervisorId, updatedAt: Date.now() }, `${r.nome} foi para a equipe de ${e.nome}.`, r._conta);
    }
  } else if (orig === "sup" && tipo === "disc") {
    const sp = unirPorNome(T("supervisores")).find(x => (x._ids || [x.id]).includes(id)); if (!sp) return;
    for (const rid of sp._ids || [sp.id]) {
      const r = T("supervisores").find(x => x.id === rid); if (!r || normItem(r.disciplina) === normItem(alvoId)) continue;
      await salvarCadastro("supervisores", r.id, { ...r, disciplina: alvoId, updatedAt: Date.now() }, `${r.nome} agora é da disciplina ${alvoId}.`, r._conta);
    }
  } else if (orig === "enc" && tipo === "sup") {
    const e = unirPorNome(T("encarregados")).find(x => (x._ids || [x.id]).includes(id)), s = alvoId === SEM_SUP ? null : unirPorNome(T("supervisores")).find(x => (x._ids || [x.id]).includes(alvoId));
    if (!e) return;
    for (const rid of e._ids || [e.id]) {
      const r = T("encarregados").find(x => x.id === rid); if (!r) continue;
      const sid = s ? idNaConta("supervisores", s, r._conta) : null;
      if (r.supervisorId === sid) continue;
      await salvarCadastro("encarregados", r.id, { ...r, supervisorId: sid, updatedAt: Date.now() }, s ? `Equipe de ${r.nome} agora é do supervisor ${s.nome}.` : `Equipe de ${r.nome} ficou sem supervisor.`, r._conta);
      // Os colaboradores da equipe acompanham o supervisor.
      for (const c of T("colaboradores").filter(x => x.encarregadoId === r.id && x.supervisorId !== sid))
        await salvarCadastro("colaboradores", c.id, { ...c, supervisorId: sid, updatedAt: Date.now() }, "Colaboradores acompanharam a equipe.", c._conta);
    }
  }
}
function efColaboradores() {
  const imp = podeCad() ? `<div class="menu"><button class="bt-sec" onclick="alternarMenu(this)">${ic("importar")}Planilha</button><div class="menu-lista">
      <button onclick="importarEfetivoWeb()">${ic("importar")}Importar planilha do efetivo (.xlsx ou .csv)</button>
      <button onclick="baixarModeloEfetivo()">Baixar modelo de importação</button>
      <button onclick="exportarEfetivoModelo()">Exportar o efetivo no modelo</button></div></div>` : "";
  return `<div class="barra-filtro"><input class="pesquisa" placeholder="Nome, matrícula, função, equipe…" value="${esc(estado.busca?.col || "")}" oninput="buscar('col', this, 'listaColaboradores')">${imp}${botaoNovoCad("colaboradores", "Novo colaborador")}</div><div id="lista">${listaColaboradores()}</div>`;
}

// ------------------------------------------------------------------ Importar o quadro de efetivo (igual ao tablet: domain/PlanilhaEfetivo.kt)
const normEf = s => String(s ?? "").normalize("NFD").replace(/\p{M}+/gu, "").toUpperCase().replace(/\s+/g, " ").trim();
const limpaEf = s => String(s ?? "").trim().replace(/\s+/g, " ");
const ehProvisoria = m => String(m || "").startsWith("S/M-");
/** Código de quem não tem matrícula: "S/M-" + FNV-1a do nome normalizado (o tablet calcula igual). */
function matriculaProvisoria(nome) {
  let h = 0x811c9dc5;
  for (const ch of normEf(nome)) for (let i = 0; i < ch.length; i++) { h ^= ch.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return "S/M-" + (h >>> 0).toString(36).toUpperCase().padStart(7, "0");
}
function campoCabEf(t) {
  const h = normEf(t);
  if (!h) return null;
  if (h.startsWith("ENCARREGADO")) return "encarregado";
  // Engenheiro e coordenador em colunas separadas (pedido do MARLON, 10/12/2026); a antiga "ENGENHEIRO / COORDENADOR" segue como engenheiro.
  if (h.startsWith("ENGENHEIRO")) return "engenheiro";
  if (h.startsWith("COORDENADOR")) return "coordenador";
  if (h.startsWith("CODIGO") || h.includes("EQUIPE")) return "codigoEquipe";
  if (h.startsWith("MATRICULA") || h === "MAT" || h === "MAT." || h.startsWith("MAT ") || h.startsWith("MAT.")) return "matricula";
  if (h === "NOME" || h.startsWith("NOME ") || h === "COLABORADOR" || h.startsWith("NOME DO")) return "nome";
  if (h.startsWith("FUNCAO") || h === "CARGO") return "funcao";
  if (h === "TIPO" || h.startsWith("TIPO ")) return "tipo";
  if (h.startsWith("DISCIPLINA")) return "disciplina";
  if (h.startsWith("STATUS") || h.startsWith("SITUACAO")) return "statusRh";
  if (h.startsWith("SUPERVISOR") || h.startsWith("SUPEVISOR") || h === "SUP" || h.startsWith("SUP.")) return "supervisor";
  if (h === "AREA" || h.startsWith("AREA ")) return "area";
  if (h.startsWith("OBSERVAC") || h.startsWith("OBS")) return "observacoes";
  if (h.startsWith("TURNO")) return "turno";
  return null;
}
const limpaMatricula = v => { const t = String(v ?? "").trim(); return /^\d+\.0+$/.test(t) ? t.split(".")[0] : t; };
/** Linhas da planilha → colaboradores (mesmas regras do tablet). */
function lerPlanilhaEfetivo(linhas) {
  const iCab = linhas.slice(0, 20).findIndex(l => { const c = new Set((l || []).map(campoCabEf).filter(Boolean)); return c.has("nome") && c.size >= 2; });
  if (iCab < 0) return { registros: [], avisos: [], faltando: ["NOME"], semMatricula: 0 };
  const mapa = {};
  linhas[iCab].forEach((t, i) => { const c = campoCabEf(t); if (c && !(c in mapa)) mapa[c] = i; });
  const avisos = [], reg = new Map(), porNome = new Map(); let sem = 0;
  for (let i = iCab + 1; i < linhas.length; i++) {
    const l = linhas[i] || [], v = c => c in mapa ? limpaEf(l[mapa[c]]) : "", num = i + 1;
    const nome = v("nome"); let mat = limpaMatricula(v("matricula"));
    if (!nome && !mat) continue;
    if (!nome) { avisos.push(`Linha ${num} (mat. ${mat}): sem nome, ignorada.`); continue; }
    const kn = normEf(nome);
    if (mat && reg.has(mat) && normEf(reg.get(mat).nome) !== kn) { avisos.push(`Linha ${num}: matrícula ${mat} também é de ${reg.get(mat).nome}; ${nome} ficou com código provisório.`); mat = ""; }
    const prov = !mat; if (prov) mat = matriculaProvisoria(nome);
    const ant = porNome.get(kn); let base = null;
    if (ant != null) {
      const a = reg.get(ant), antProv = ehProvisoria(a.matricula);
      if (prov && !antProv) { avisos.push(`Linha ${num}: ${nome} repetido(a); ficou a linha com matrícula.`); continue; }
      if (!(!prov && !antProv && a.matricula !== mat)) { avisos.push(`Linha ${num}: ${nome} repetido(a); valem os dados desta linha (o que estiver vazio vem da anterior).`); reg.delete(ant); if (antProv) sem--; base = a; }
    }
    if (prov) sem++;
    porNome.set(kn, mat);
    const novo = { linha: num, matricula: mat, nome, codigoEquipe: v("codigoEquipe"), funcao: v("funcao"), tipo: v("tipo"), disciplina: v("disciplina"), statusRh: v("statusRh"),
      supervisor: v("supervisor"), encarregado: v("encarregado"), area: v("area"), observacoes: v("observacoes"), turno: v("turno"), engenheiro: v("engenheiro"), coordenador: v("coordenador") };
    if (base) for (const k in novo) if (novo[k] === "" && base[k]) novo[k] = base[k];
    reg.set(mat, novo);
  }
  return { registros: [...reg.values()], avisos, faltando: [], semMatricula: sem };
}
const ativoEf = st => !["DESLIG", "DEMIT", "DEMISS", "RESCIS"].some(x => normEf(st).includes(x));
/** Quem da planilha já está cadastrado na conta: pela matrícula; senão pelo nome quando um dos dois é provisório. */
function casarEfetivo(registros, todos) {
  const porMat = new Map(todos.map(c => [String(c.matricula), c])), porNome = new Map(), usados = new Set(), r = new Map();
  todos.forEach(c => { const k = normEf(c.nome); if (!porNome.has(k)) porNome.set(k, []); porNome.get(k).push(c); });
  registros.forEach((l, i) => { const c = porMat.get(l.matricula); if (c && !usados.has(c.id)) { r.set(i, c); usados.add(c.id); } });
  registros.forEach((l, i) => {
    if (r.has(i)) return;
    const prov = ehProvisoria(l.matricula);
    const c = (porNome.get(normEf(l.nome)) || []).find(x => !usados.has(x.id) && (prov || ehProvisoria(x.matricula)) && (prov || !porMat.has(l.matricula)));
    if (c) { r.set(i, c); usados.add(c.id); }
  });
  return r;
}
const tokensEf = s => normEf(s).split(/[^A-Z0-9]+/).filter(Boolean);
/** "REGINALDO" e "REGINALDO MECANICA - PU": um nome é o começo do outro (igual a PlanilhaEfetivo.mesmoEncarregado). */
function mesmoEncarregado(a, b) {
  let x = tokensEf(a), y = tokensEf(b);
  if (!x.length || !y.length) return false;
  if (x.length > y.length) [x, y] = [y, x];
  return x.every((t, i) => y[i] === t);
}
/**
 * Encarregados da planilha × cadastrados (igual a PlanilhaEfetivo.planejarEncarregados, sem mover ligações:
 * no web o duplicado com atividades fica e o parecido é que fica inativo).
 */
function planejarEncarregados(planilha, existentes, substituir, emUso = () => false) {
  const nomes = new Map();
  planilha.filter(x => String(x || "").trim()).forEach(x => { const k = normEf(x); if (!nomes.has(k)) nomes.set(k, String(x).trim()); });
  const usar = new Map(), renomear = new Map(), excluir = new Map(), usados = new Set();
  for (const k of nomes.keys()) { const e = existentes.find(x => normEf(x.nome) === k); if (e) { usar.set(k, e.id); usados.add(e.id); } }
  if (substituir) for (const [k, nome] of nomes) {
    const exato = usar.get(k);
    const c = existentes.filter(x => !usados.has(x.id) && !nomes.has(normEf(x.nome)) && mesmoEncarregado(x.nome, nome));
    if (c.length !== 1) continue;
    if (exato && emUso(exato)) continue;
    const f = c[0]; usar.set(k, f.id); usados.add(f.id);
    if (String(f.nome).trim() !== nome) renomear.set(f.id, nome);
    if (exato) excluir.set(exato, f.id);
  }
  const inativar = substituir ? existentes.filter(x => x.ativo && !usados.has(x.id) && !excluir.has(x.id)).map(x => x.id) : [];
  return { usar, renomear, excluir, inativar };
}
const encEmUso = id => atividadesTablet().some(a => a.encarregadoId === id) || T("alocacoes_efetivo").some(a => a.encarregadoId === id) || T("indisponibilidades").some(a => a.encarregadoId === id);
function importarEfetivoWeb() {
  if (!podeCad()) return aviso("Você só pode alterar os cadastros da sua conta.");
  // Com todas as contas juntas, a importação vai para a conta do administrador (e compara só com os cadastros dela).
  if (contaCad() === TODAS) { estado.contaCad = meuId(); desenhar(); }
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o leitor de Excel (sem internet?).");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xls,.csv";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      // A primeira aba que tem o cabeçalho do efetivo (o modelo tem EFETIVO, LISTAS, RESUMO…).
      let l = null, aba = "";
      for (const nome of wb.SheetNames) {
        const x = lerPlanilhaEfetivo(XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: false, defval: "" }));
        if (!x.faltando.length && x.registros.length) { l = x; aba = nome; break; }
      }
      if (!l) return aviso("Não encontrei o quadro de efetivo na planilha (precisa de uma coluna NOME). Use o modelo: Planilha › Baixar modelo.");
      previaEfetivoWeb(l, f.name + (wb.SheetNames.length > 1 ? ` (aba ${aba})` : ""));
    } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}
function previaEfetivoWeb(l, origem) {
  const todos = T("colaboradores"), casados = casarEfetivo(l.registros, todos), usados = new Set([...casados.values()].map(c => c.id));
  const sup = new Set(T("supervisores").map(x => normEf(x.nome))), enc = new Set(T("encarregados").map(x => normEf(x.nome)));
  const novosDe = (k, set) => [...new Map(l.registros.filter(r => r[k] && !set.has(normEf(r[k]))).map(r => [normEf(r[k]), r[k]])).values()];
  const supN = novosDe("supervisor", sup), encN = novosDe("encarregado", enc), aus = todos.filter(c => c.ativo && !usados.has(c.id)).length;
  const encs = T("encarregados"), nomeEnc = mapa(encs), pl = planejarEncarregados(l.registros.map(r => r.encarregado), encs, true, encEmUso);
  const encNS = novosDe("encarregado", new Set(pl.usar.keys()));
  const blocoSub = `<div id="fSubInfo">${pl.renomear.size ? `<p>Passam a ter o nome da planilha (mantêm atividades e equipe): ${esc([...pl.renomear].map(([id, n]) => `${nomeEnc[id]?.nome} → ${n}`).join(", "))}.</p>` : ""}
    ${pl.excluir.size ? `<p>Duplicados que saem: ${esc([...pl.excluir.keys()].map(id => nomeEnc[id]?.nome).join(", "))}.</p>` : ""}
    ${pl.inativar.length ? `<p>Ficam inativos (não estão na planilha): ${esc(pl.inativar.map(id => nomeEnc[id]?.nome).join(", "))}.</p>` : ""}
    ${encNS.length ? `<p>Encarregados novos: ${esc(encNS.join(", "))}.</p>` : ""}</div>
    <div id="fSemSubInfo" style="display:none">${encN.length ? `<p>Encarregados novos: ${esc(encN.join(", "))}.</p>` : ""}</div>`;
  const conta = ehAdmin() ? `<p class="mudo">Vai para os cadastros da conta <b>${esc(nomeDe(contaGravar()))}</b>${contaCad() === TODAS ? " (a sua). Para importar na conta de um técnico, escolha a conta dele no topo da tela" : ""}.</p>` : "";
  dialogo("Importar quadro de efetivo", `<p style="margin-top:0">Arquivo: <b>${esc(origem)}</b></p>${conta}
    <p>${l.registros.length} colaborador(es) na planilha: <b>${l.registros.length - casados.size} novo(s)</b> e <b>${casados.size} já cadastrado(s)</b>, que serão atualizados.</p>
    ${l.semMatricula ? `<p>${l.semMatricula} pessoa(s) sem matrícula: entram com código provisório (S/M-…), trocado quando a matrícula vier numa próxima importação.</p>` : ""}
    ${supN.length ? `<p>Supervisores novos: ${esc(supN.join(", "))}.</p>` : ""}
    <label class="chip-filtro" style="margin:4px 0"><input type="checkbox" id="fSubEnc" checked onchange="document.getElementById('fSubInfo').style.display=this.checked?'':'none';document.getElementById('fSemSubInfo').style.display=this.checked?'none':''"> Substituir os encarregados cadastrados pelos da planilha</label>
    ${blocoSub}
    ${l.avisos.length ? `<details><summary class="erro">Avisos (${l.avisos.length})</summary><ul style="margin:6px 0;padding-left:18px;font-size:13px">${l.avisos.map(a => `<li>${esc(a)}</li>`).join("")}</ul></details>` : ""}
    ${aus ? `<label class="chip-filtro" style="margin-top:8px"><input type="checkbox" id="fInatEf"> Marcar como inativos os ${aus} colaborador(es) que não estão nesta planilha</label>` : ""}
    <p class="mudo" style="font-size:13px">O tablet desta conta recebe na próxima sincronização.</p>`, [
    { texto: "Cancelar" },
    { texto: "Importar", classe: "primario", acao: () => { gravarEfetivoWeb(l.registros, !!document.getElementById("fInatEf")?.checked, !!document.getElementById("fSubEnc")?.checked); } }
  ]);
}
/** Grava em cadastros_web em 3 etapas (supervisores → equipes e funções → colaboradores), para o tablet aplicar na ordem. */
async function gravarEfetivoWeb(registros, inativar, substituirEnc = false) {
  if (!podeCad()) return aviso("Você só pode alterar os cadastros da sua conta.");
  const agora = Date.now(), u = contaGravar();
  const sups = new Map(T("supervisores").map(x => [normEf(x.nome), x])), encs = new Map(T("encarregados").map(x => [normEf(x.nome), x]));
  const cats = new Set(T("categorias_profissionais").map(x => normEf(x.nome)));
  const etapa0 = [], etapa1 = [], etapa2 = [], etapa3 = [];
  const linha = (tabela, dados) => ({ usuario_id: u, tabela, registro_id: dados.id, dados });
  // Encarregados: com "substituir", os da planilha tomam o lugar dos cadastrados.
  const encLista = T("encarregados"), encPorId = mapa(encLista), pl = planejarEncarregados(registros.map(r => r.encarregado), encLista, substituirEnc, encEmUso);
  encs.clear(); encLista.filter(e => !pl.excluir.has(e.id)).forEach(e => { const k = normEf(e.nome); if (!encs.has(k)) encs.set(k, e); });
  pl.excluir.forEach((_, id) => etapa0.push({ usuario_id: u, tabela: "encarregados", registro_id: id, dados: null }));
  const primeira = new Map(); registros.forEach(r => { const k = normEf(r.encarregado); if (r.encarregado && !primeira.has(k)) primeira.set(k, r); });
  const encMud = new Map();
  pl.usar.forEach((id, k) => {
    const e = encPorId[id]; if (!e) return;
    const novo = pl.renomear.get(id), r = primeira.get(k);
    if (novo) { encs.delete(normEf(e.nome)); encMud.set(id, { ...e, nome: novo, ativo: 1, disciplina: r?.disciplina || e.disciplina, updatedAt: agora }); }
    else if (!e.ativo) encMud.set(id, { ...e, ativo: 1, updatedAt: agora });
    encs.set(k, encMud.get(id) || e);
  });
  pl.inativar.forEach(id => { const e = encPorId[id]; if (e) encMud.set(id, { ...e, ativo: 0, updatedAt: agora }); });
  encMud.forEach(e => etapa2.push(linha("encarregados", e)));
  const supId = (nome, disc) => {
    if (!nome) return null; const k = normEf(nome);
    if (!sups.has(k)) { const s = { id: novoId(), nome, matricula: "", disciplina: disc || "", ativo: 1, updatedAt: agora }; sups.set(k, s); etapa1.push(linha("supervisores", s)); }
    return sups.get(k).id;
  };
  const todos = T("colaboradores"), casados = casarEfetivo(registros, todos);
  registros.forEach((r, i) => {
    const sid = supId(r.supervisor, r.disciplina);
    let eid = null;
    if (r.encarregado) {
      const k = normEf(r.encarregado);
      if (!encs.has(k)) { const e = { id: novoId(), nome: r.encarregado, matricula: "", disciplina: r.disciplina || "", supervisorId: sid, equipe: "", ativo: 1, updatedAt: agora }; encs.set(k, e); etapa2.push(linha("encarregados", e)); }
      eid = encs.get(k).id;
    }
    if (r.funcao && !cats.has(normEf(r.funcao))) { cats.add(normEf(r.funcao)); const c = { id: novoId(), nome: r.funcao, ativo: 1 }; etapa2.push(linha("categorias_profissionais", c)); }
    const atual = casados.get(i);
    const matricula = atual && ehProvisoria(r.matricula) ? atual.matricula : r.matricula;
    const c = { ...(atual || { id: novoId() }), matricula, nome: r.nome, codigoEquipe: r.codigoEquipe, funcao: r.funcao, tipo: r.tipo, disciplina: r.disciplina, statusRh: r.statusRh,
      supervisorId: sid, encarregadoId: eid, area: r.area, observacoes: r.observacoes, turno: r.turno, ativo: ativoEf(r.statusRh) ? 1 : 0, updatedAt: agora };
    etapa3.push(linha("colaboradores", c));
  });
  if (inativar) {
    const usados = new Set([...casados.values()].map(c => c.id));
    todos.filter(c => c.ativo && !usados.has(c.id)).forEach(c => etapa3.push(linha("colaboradores", { ...c, ativo: 0, updatedAt: agora })));
  }
  aviso("Importando o efetivo…");
  for (const lote of [etapa0, etapa1, etapa2, etapa3]) {
    for (let i = 0; i < lote.length; i += 300) {
      const parte = lote.slice(i, i + 300);
      const { data, error } = await sb.from("cadastros_web").insert(parte).select("editado_em");
      if (error) {
        const falta = /cadastros_web|does not exist|schema cache/i.test(error.message || "");
        return aviso(falta ? "Falta atualizar o banco: rode o arquivo cadastros-por-conta.sql no SQL Editor do Supabase (projeto mfjfitzmjfvqwqsiglmw)." : "Não foi possível importar: " + traduzir(error.message));
      }
      const em = data?.[0]?.editado_em || new Date().toISOString();
      (estado.dados.cadastrosWeb = estado.dados.cadastrosWeb || []).push(...parte.map(x => ({ ...x, editado_em: em })));
    }
  }
  desenhar();
  const novos = registros.length - casados.size;
  const subs = pl.renomear.size + pl.excluir.size;
  aviso(`Efetivo importado: ${novos} novo(s), ${casados.size} atualizado(s)${etapa1.length ? `; ${etapa1.length} supervisor(es) novo(s)` : ""}${subs ? `; ${subs} encarregado(s) substituído(s)` : ""}${pl.inativar.length ? `; ${pl.inativar.length} encarregado(s) fora da planilha inativo(s)` : ""}. O tablet desta conta recebe na próxima sincronização.`);
}
/** Modelo em branco (o mesmo arquivo da pasta admin/). */
function baixarModeloEfetivo() {
  const a = document.createElement("a"); a.href = "modelos/modelo-efetivo-vertice.xlsx"; a.download = "Modelo_Importacao_Efetivo_VERTICE.xlsx"; document.body.appendChild(a); a.click(); a.remove();
}
/** O efetivo da conta já no formato do modelo: dá para corrigir no Excel e importar de volta. */
function exportarEfetivoModelo() {
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o gerador de Excel (sem internet?).");
  const en = mapa(T("encarregados")), sp = mapa(T("supervisores"));
  const cab = ["MATRÍCULA", "NOME", "FUNÇÃO", "TIPO", "DISCIPLINA", "SUPERVISOR", "ENCARREGADO", "CÓDIGO DA EQUIPE", "ÁREA", "TURNO", "STATUS RH", "OBSERVAÇÕES"];
  const l = T("colaboradores").slice().sort((a, b) => String(a.nome).localeCompare(String(b.nome))).map(c => [ehProvisoria(c.matricula) ? "" : c.matricula, c.nome, c.funcao, c.tipo, c.disciplina,
    sp[c.supervisorId]?.nome || "", en[c.encarregadoId]?.nome || "", c.codigoEquipe, c.area, c.turno, c.statusRh || (c.ativo ? "" : "DESLIGADO"), c.observacoes]);
  const ws = XLSX.utils.aoa_to_sheet([["QUADRO DE EFETIVO — MODELO DE IMPORTAÇÃO VÉRTICE"], ["Só NOME é obrigatório. Não mude os títulos da linha 3. Importe em Efetivo › Colaboradores › Planilha."], cab, ...l]);
  ws["!cols"] = [13, 38, 30, 12, 16, 20, 22, 14, 20, 11, 16, 34].map(w => ({ wch: w }));
  ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 2, c: 0 }, e: { r: 2 + Math.max(l.length, 1), c: cab.length - 1 } }) };
  if (ws.A1) ws.A1.s = { font: { bold: true, sz: 14, color: { rgb: "0000FF" } } };
  cab.forEach((_, i) => { const c = ws[XLSX.utils.encode_cell({ r: 2, c: i })]; if (c) c.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: i === 1 ? "E6007E" : "0000FF" } }, alignment: { horizontal: "center", vertical: "center", wrapText: true } }; });
  for (let r = 3; r < 3 + l.length; r++) { const c = ws[XLSX.utils.encode_cell({ r, c: 0 })]; if (c) { c.t = "s"; c.v = String(c.v); c.z = "@"; } }
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "EFETIVO");
  XLSX.writeFile(wb, `Efetivo_${hoje()}.xlsx`);
}
function listaColaboradores() {
  const en = mapa(T("encarregados")), sp = mapa(T("supervisores")), q = busca("col"), ed = podeCad();
  const l = unirPorNome(T("colaboradores")).filter(c => contem(q, c.nome, c.matricula, c.funcao, c.codigoEquipe, discsTxt(c), en[c.encarregadoId]?.nome, c.area)).sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  if (!l.length) return vazio("Nenhum colaborador", T("colaboradores").length ? "Ninguém com esse texto." : "Cadastre aqui (＋ Novo colaborador) ou importe a planilha do efetivo (Planilha › Importar).");
  return `<div class="cartao sem-pad"><div class="tabela"><table><thead><tr><th>Matrícula</th><th>Nome</th><th>Função</th><th>Tipo</th><th>Equipe</th><th>Encarregado</th><th>Supervisor</th><th>Disciplina</th><th>Turno</th><th>Situação RH</th><th>Ativo</th></tr></thead><tbody>
    ${l.map(c => `<tr class="${c.ativo ? "" : "inativo"}" ${ed ? `style="cursor:pointer" title="Editar" onclick="dialogoCad('colaboradores','${esc(c.id)}')"` : ""}><td>${esc(c.matricula)}</td><td><b>${esc(c.nome)}</b></td><td>${esc(c.funcao)}</td><td>${esc(c.tipo)}</td><td>${esc(c.codigoEquipe)}</td><td>${esc(en[c.encarregadoId]?.nome)}</td>
      <td>${esc(sp[c.supervisorId]?.nome)}</td><td>${esc(discsTxt(c))}${c._discs?.length > 1 ? ` <span class="etiqueta">${c._discs.length} disciplinas</span>` : ""}</td><td>${esc(c.turno)}</td><td>${esc(c.statusRh)}</td><td>${c.ativo ? "Sim" : "Não"}</td></tr>`).join("")}</tbody></table></div></div>`;
}
/** Linha da lista (clicável para editar quando a conta pode alterar). */
const linhaSimples = (titulo, detalhe, ativo, tabela, id) => {
  const ed = tabela && podeCad(), tag = ed ? "button" : "div";
  return `<${tag} class="linha-cartao ${ed ? "" : "estatico"} ${ativo ? "" : "inativo"}" ${ed ? `onclick="dialogoCad('${tabela}','${esc(id)}')"` : ""}><span class="lc-txt"><b>${esc(titulo)}</b><small>${esc(detalhe)}</small></span>${ativo ? "" : `<span class="etiqueta nao">Inativo</span>`}</${tag}>`;
};
function efEquipes() {
  const sp = mapa(T("supervisores")), cols = T("colaboradores"), l = unirPorNome(T("encarregados")).sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  const barra = podeCad() ? `<div class="barra-filtro"><span class="espaco" style="flex:1"></span>${botaoNovoCad("encarregados", "Nova equipe")}</div>` : "";
  if (!l.length) return barra + vazio("Nenhuma equipe", "Cadastre aqui (＋ Nova equipe) ou no tablet (Efetivo › Nova equipe).");
  return `${barra}<div class="lista-cartoes">${l.map(e => linhaSimples(e.nome, [discsTxt(e) && (e._discs?.length > 1 ? "Disciplinas: " : "") + discsTxt(e), e.equipe && "Equipe " + e.equipe, sp[e.supervisorId] && "Sup.: " + sp[e.supervisorId].nome, e.matricula && "Mat. " + e.matricula,
    cols.filter(c => (e._ids || [e.id]).includes(c.encarregadoId)).length + " pessoa(s)"].filter(Boolean).join("  •  "), e.ativo, "encarregados", e.id)).join("")}</div>`;
}
function efSupervisores() {
  const l = unirPorNome(T("supervisores")).sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  const barra = podeCad() ? `<div class="barra-filtro"><span class="espaco" style="flex:1"></span>${botaoNovoCad("supervisores", "Novo supervisor")}</div>` : "";
  if (!l.length) return barra + vazio("Nenhum supervisor", "Cadastre aqui (＋ Novo supervisor) ou no tablet.");
  return `${barra}<div class="lista-cartoes">${l.map(s => linhaSimples(s.nome, [discsTxt(s) && (s._discs?.length > 1 ? "Disciplinas: " : "") + discsTxt(s), s.matricula].filter(Boolean).join("  •  "), s.ativo, "supervisores", s.id)).join("")}</div>`;
}
function efCategorias() {
  const l = unirPorNome(T("categorias_profissionais")).sort((a, b) => String(a.nome).localeCompare(String(b.nome))), ed = podeCad();
  return `<div class="cartao" style="max-width:640px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><p class="mudo" style="margin:0;flex:1">Funções usadas no cálculo de HH (eletricista, ajudante, montador, instrumentista…).</p>${botaoNovoCad("categorias_profissionais", "Nova categoria")}</div>
    ${l.length ? l.map(c => `<div class="cat-l" ${ed ? `style="cursor:pointer" title="Editar" onclick="dialogoCad('categorias_profissionais','${esc(c.id)}')"` : ""}><span>${esc(c.nome)}</span><span class="etiqueta ${c.ativo ? "ok" : "nao"}">${c.ativo ? "Ativa" : "Inativa"}</span></div>`).join("") : `<p class="mudo">Nenhuma categoria.</p>`}</div>`;
}
function efAlocacao() {
  const at = mapa(atividadesTablet()), en = mapa(T("encarregados")), ct = mapa(T("categorias_profissionais"));
  const sem = estado.semAloc ?? segundaDia(hojeDia()), fim = sem + 6;
  const l = T("alocacoes_efetivo").filter(x => x.inicio <= fim && x.fim >= sem).sort((a, b) => String(en[a.encarregadoId]?.nome).localeCompare(String(en[b.encarregadoId]?.nome)));
  const hh = l.reduce((s, x) => s + x.quantidade * x.horasDia * x.dias * Painel.fracao(x.inicio, x.fim, sem, fim, { dias: Number(cfgTablet().diasPorSemana) || 5 }), 0);
  return `<div class="barra-app"><button class="icone" onclick="estado.semAloc=${sem - 7};desenhar()">‹</button><b class="semana-txt">Semana ${semanaIso(sem)} • ${curtaDia(sem)} a ${curtaDia(fim)}</b>
      <button class="icone" onclick="estado.semAloc=${sem + 7};desenhar()">›</button><button class="link" onclick="estado.semAloc=null;desenhar()">Semana atual</button><span class="espaco"></span><span class="mudo">${num(hh, 0)} HH alocadas na semana</span></div>
    ${l.length ? `<div class="cartao sem-pad"><div class="tabela"><table><thead><tr><th>Encarregado</th><th>Atividade</th><th>Categoria</th><th class="n">Profissionais</th><th class="n">Horas/dia</th><th>Período</th><th class="n">Dias</th><th class="n">HH previstas</th></tr></thead><tbody>
      ${l.map(x => `<tr><td>${esc(en[x.encarregadoId]?.nome || "—")}</td><td><b>${esc(at[x.atividadeId]?.codigo)}</b> ${esc(at[x.atividadeId]?.descricao)}</td><td>${esc(ct[x.categoriaId]?.nome || "—")}</td>
        <td class="n">${x.quantidade}</td><td class="n">${num(x.horasDia, 1)}</td><td>${curtaDia(x.inicio)} a ${curtaDia(x.fim)}</td><td class="n">${x.dias}</td><td class="n">${num(x.quantidade * x.horasDia * x.dias, 0)}</td></tr>`).join("")}</tbody></table></div></div>`
      : vazio("Sem alocação nesta semana", "A alocação do efetivo por atividade é feita no tablet.")}`;
}
function efIndisp() {
  const en = mapa(T("encarregados")), l = T("indisponibilidades").slice().sort((a, b) => b.data - a.data), ed = podeCad();
  const barra = ed ? `<div class="barra-filtro"><span class="espaco" style="flex:1"></span>${T("encarregados").length ? botaoNovoCad("indisponibilidades", "Nova indisponibilidade") : `<span class="mudo">Cadastre uma equipe antes.</span>`}</div>` : "";
  if (!l.length) return barra + vazio("Nenhuma indisponibilidade", "Faltas, treinamentos e paradas lançados aqui ou no tablet são descontados da capacidade.");
  return `${barra}<div class="cartao sem-pad"><div class="tabela"><table><thead><tr><th>Data</th><th>Encarregado</th><th class="n">HH indisponíveis</th><th>Motivo</th></tr></thead><tbody>
    ${l.map(i => `<tr ${ed ? `style="cursor:pointer" title="Editar" onclick="dialogoCad('indisponibilidades','${esc(i.id)}')"` : ""}><td>${fmtDia(i.data)}</td><td>${esc(en[i.encarregadoId]?.nome || "—")}</td><td class="n">${num(i.hhIndisponiveis, 1)}</td><td>${esc(i.motivo)}</td></tr>`).join("")}</tbody></table></div></div>`;
}

// ------------------------------------------------------------------ Índices de produtividade
function telaIndices() {
  const t = { titulo: "Índices de produtividade", sub: "Valores cadastrados conforme o padrão da empresa" };
  const disc = [...new Set(T("indices_produtividade").map(i => i.disciplina).filter(Boolean))].sort();
  return { ...t, html: `${seletorContaCad()}${avisoBancoCad()}<div class="barra-filtro"><input class="pesquisa" placeholder="Código, serviço, disciplina ou fonte" value="${esc(estado.busca?.idx || "")}" oninput="buscar('idx', this, 'listaIndices')">
      <select onchange="estado.discIdx=this.value;document.getElementById('lista').innerHTML=listaIndices()"><option value="">Disciplina: todas</option>${disc.map(d => `<option ${estado.discIdx === d ? "selected" : ""}>${esc(d)}</option>`).join("")}</select>
      <label class="chip-filtro"><input type="checkbox" ${estado.soAtivosIdx !== false ? "checked" : ""} onchange="estado.soAtivosIdx=this.checked;document.getElementById('lista').innerHTML=listaIndices()"> Só ativos</label>${botaoNovoCad("indices_produtividade", "Novo índice")}</div>
    <div id="lista">${listaIndices()}</div>` };
}
function listaIndices() {
  const q = busca("idx"), d = estado.discIdx || "", so = estado.soAtivosIdx !== false, h = hojeDia();
  const l = T("indices_produtividade").filter(i => (!so || i.ativo) && (!d || i.disciplina === d) && contem(q, i.codigo, i.descricao, i.disciplina, i.fonte)).sort((a, b) => String(a.codigo).localeCompare(String(b.codigo))), ed = podeCad();
  if (!l.length) return vazio(T("indices_produtividade").length ? "Nenhum índice" : "Nenhum índice cadastrado", T("indices_produtividade").length ? "Não há índices para este filtro." : "Cadastre aqui (＋ Novo índice) ou importe a tabela de índices no tablet.");
  return `<div class="cartao sem-pad"><div class="tabela"><table><thead><tr><th>Código</th><th>Descrição do serviço</th><th>Disciplina</th><th>Índice</th><th>Fonte</th><th>Validade</th><th>Ativo</th></tr></thead><tbody>
    ${l.map(i => { const venc = i.validade != null && i.validade < h; return `<tr ${ed ? `style="cursor:pointer" title="Editar" onclick="dialogoCad('indices_produtividade','${esc(i.id)}')"` : ""}><td><b>${esc(i.codigo)}</b></td><td>${esc(i.descricao)}${i.observacoes ? `<div class="mudo">${esc(i.observacoes)}</div>` : ""}</td><td>${esc(i.disciplina)}</td>
      <td><b>${num(i.valor, 4)} ${i.tipo === "UNIDADE_POR_HH" ? esc(i.unidade) + "/HH" : "HH/" + esc(i.unidade)}</b></td><td>${esc(i.fonte)}</td><td ${venc ? `class="ruim" style="font-weight:600"` : ""}>${i.validade != null ? fmtDia(i.validade) : "—"}</td><td>${i.ativo ? "Sim" : "Não"}</td></tr>`; }).join("")}</tbody></table></div></div>`;
}

// ------------------------------------------------------------------ Configurações e backup
const LISTAS_CAD = [["ativos", "Ativos / áreas", "ativo"], ["disciplinas", "Disciplinas", "disciplina"], ["tipos", "Tipos de atividade", "tipo de atividade"]];
function telaConfig() {
  if (estado.cfgAba == null) { try { estado.cfgAba = localStorage.getItem("vertice_cfg_aba") || ""; } catch (e) { estado.cfgAba = ""; } }
  const e = espelhos(), p = estado.perfil, cf = cfgTablet(), ed = podeCad();
  // Tablets: cada conta vê só o dela; o administrador vê todos.
  const l = tablets().filter(u => ehAdmin() || u === meuId());
  const contagem = u => { const x = e[u] || {}; return [["projetos", "projetos"], ["atividades", "atividades"], ["colaboradores", "colaboradores"], ["indices_produtividade", "índices"], ["notas", "notas"], ["relatorios", "relatórios"]]
    .map(([k, t]) => `${(x[k] || []).length} ${t}`).join(" • "); };
  const dis = ed ? "" : "disabled";
  const sec = {};
  sec.conta = () => `<div class="cartao bloco"><h3>Conta</h3><div class="duas"><div><div class="rotulo">Nome</div>${esc(p.nome || "—")}</div><div><div class="rotulo">E-mail</div>${esc(p.email)}</div>
      <div><div class="rotulo">Papel</div>${PAPEIS[p.papel] || p.papel}</div><div><div class="rotulo">Matrícula</div>${esc(p.matricula || "—")}</div></div>
      <div style="margin-top:12px"><button onclick="sair()">Sair desta conta</button></div></div>`;
  sec.cadastros = () => `<div class="cartao bloco"><h3>Cadastros</h3><p class="mudo" style="margin-top:0">Ativos e disciplinas que aparecem nas listas dos formulários. Os tipos de atividade ficam na aba Tipo, por disciplina. São desta conta e valem no web e no tablet.</p>${blocoListasCad()}</div>`;
  sec.tipo = () => telaTiposDisc();
  // Índices: a biblioteca do VÉRTICE, uma tabela por disciplina (botões), sem o seletor de conta (pedido do MARLON, 02/12/2026).
  sec.indices = () => typeof pdIdxLibHtml === "function" ? pdIdxLibHtml() : telaIndices().html.replace(seletorContaCad() + avisoBancoCad(), "");
  sec.capacidade = () => `<div class="cartao bloco"><h3>Parâmetros de capacidade</h3><p class="mudo" style="margin-top:0">Usados no Dashboard e na alocação semanal para contar as HH disponíveis.</p>
      <div class="duas"><label>Jornada diária (h)<input id="cfgJor" inputmode="decimal" value="${String(cf.jornada ?? 8.8).replace(".", ",")}" ${dis}></label>
        <label>Dias de trabalho por semana<select id="cfgDias" ${dis}>${[[5, "Segunda a sexta"], [6, "Segunda a sábado"], [7, "Todos os dias"]].map(([v, t]) => `<option value="${v}" ${Number(cf.diasPorSemana) === v ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>
      ${ed ? `<div style="margin-top:12px"><button class="primario" onclick="salvarCapacidade()">Salvar parâmetros</button></div>` : ""}</div>`;
  sec.cabecalho = () => `<div class="cartao bloco"><h3>Cabeçalho dos relatórios</h3><p class="mudo" style="margin-top:0">Aparece nos relatórios e nos PDFs do Prog. x Real e do Dashboard.</p>
      <div class="logo-cfg"><div class="logo-prev">${logoRelatorio() ? `<img src="${logoRelatorio()}" alt="Logotipo">` : `<span class="mudo">Sem logotipo</span>`}</div>
        ${ed ? `<label class="bt-sec" style="cursor:pointer">${logoRelatorio() ? "Trocar logotipo" : "Escolher logotipo"}<input type="file" accept="image/*" hidden onchange="escolherLogo(this)"></label>
        ${logoRelatorio() ? `<button class="bt-txt" onclick="salvarCadastro('config','config',{logo:''},'Logotipo removido.')">Remover</button>` : ""}` : ""}</div>
      <label>Empresa<input id="cfgEmp" value="${esc(cf.empresa)}" ${dis}></label>
      <label>Nome do arquivo Excel exportado<input id="cfgArq" placeholder="${esc(NOME_ARQ_PADRAO)}" value="${esc(cf.nomeArquivo || "")}" ${dis}></label>
      <p class="mudo" style="margin:-4px 0 8px;font-size:12px">Vazio = padrão "${esc(NOME_ARQ_PADRAO)}". Campos: {data} (data do dia, 16.11.2026) {semana} {obra} {contrato}.</p>
      <label>Descrição da obra (2ª linha do título do Excel)<input id="cfgObra" placeholder="Ex.: PABH 041 22 - VALE - ADEQUAÇÃO USINA 01 - CARAJÁS - PA" value="${esc(cf.obra || "")}" ${dis}></label>
      <div class="duas"><label>Contrato<input id="cfgCon" value="${esc(cf.contrato)}" ${dis}></label><label>Responsável pelo registro (padrão)<input id="cfgRes" value="${esc(cf.responsavel)}" ${dis}></label></div>
      ${ed ? `<div style="margin-top:12px"><button class="primario" onclick="salvarCabecalho()">Salvar cabeçalho</button></div>` : ""}</div>`;
  sec.email = () => cartaoEmailCfg();
  sec.cores = () => cartaoCoresSem();
  sec.tablets = () => `<div class="cartao bloco"><h3>${ehAdmin() ? "Tablets sincronizados" : "Seu tablet"}</h3>
      ${l.length ? l.map(u => `<div class="rev-l"><b>${esc(nomeDe(u))}</b><span class="mudo">${contagem(u)}</span><span class="mudo">recebido ${dataHora(e[u]._em)}</span>
        ${u === estado.tablet ? `<span class="etiqueta">Em uso</span>` : `<button class="link" onclick="estado.tablet='${u}';desenhar()">Ver este</button>`}</div>`).join("")
        : `<p class="mudo">Nenhum tablet enviou os dados ainda. No tablet: Backup › Conta e sincronização › Sincronizar agora (precisa da versão nova do app).</p>`}
      ${estado.dados.avisoEsp ? `<p class="erro">${esc(estado.dados.avisoEsp)}</p>` : ""}</div>`;
  sec.backup = () => `<div class="cartao bloco"><h3 style="display:flex;align-items:center;gap:8px"><span class="ic-titulo">${ICONES.backup}</span>Backup</h3><p class="mudo" style="margin:0">O backup completo (com os PDFs e as fotos) é feito no tablet, em Backup › Fazer backup agora. A programação semanal pode ser baixada em Excel ou PDF na tela Programação.</p></div>`;
  // Uma aba por configuração (modelo padrão de página com abas).
  const abas = cfgAbasProg();
  if (!abas.some(([k]) => k === estado.cfgAba)) estado.cfgAba = abas[0][0];
  const a = estado.cfgAba, porConta = ["cadastros", "tipo", "capacidade", "cabecalho"].includes(a);
  // Aba Tipo: no lugar do seletor de contas, o filtro "Disciplina:" com as disciplinas cadastradas (pedido do MARLON, 07/12/2026).
  const html = abasPagina(abas, a, "trocarAbaCfg") + (porConta ? (a === "tipo" ? "" : seletorContaCad()) + avisoBancoCad() : "") + sec[a]();
  return { titulo: "Configurações", sub: "Escolha a configuração nas abas", html };
}
/** Abas de configuração da Programação que esta conta vê (também usadas no menu de Configurações, 20/12/2026). */
const cfgAbasProg = () => CFG_ABAS.filter(([k]) => (!["email", "cores"].includes(k) || ehGerente()) && (k !== "indices" || estado.perfil?.papel !== "cliente"));
const CFG_ABAS = [["conta", "Conta"], ["cadastros", "Cadastros"], ["tipo", "Tipo"], ["indices", "Índices"], ["capacidade", "Capacidade"], ["cabecalho", "Cabeçalho dos relatórios"], ["email", "E-mail do avanço"], ["cores", "Cores dos níveis"], ["tablets", "Tablets"], ["backup", "Backup"]];

// ------------------------------------------------------------------ Cores dos níveis da Programação semanal
// Mesmo modelo de 6WLA › Configurações (pedido do MARLON, 06/12/2026): fundo e fonte dos resumos N1, N2 e N3, gravados
// na tabela config_obra (backend/supabase/config-obra.sql), que todas as contas leem; só o administrador grava.
// Paleta padrão = a do 6WLA (pedido do MARLON, 06/12/2026, com a árvore de níveis à esquerda): N1 #00007A com letra branca,
// N2 #FF3D10 com letra escura e N3 grafite #3C4048 com letra branca.
const CHAVE_CORES_SEM = "coresNiveisSemanal";
const CORES_SEM = [["#00007A", "Nível 1 (N1)"], ["#FF3D10", "Nível 2 (N2)"], ["#3C4048", "Nível 3 (N3)"]];
const FONTES_SEM = ["#FFFFFF", "#101010", "#FFFFFF"];
const corOk = c => /^#[0-9a-f]{6}$/i.test(c || "");
/** Gravação mais nova das cores (ou {} = paleta padrão). */
function cfgCoresSem() {
  const l = (estado.dados?.cfgObra || []).filter(x => x.chave === CHAVE_CORES_SEM);
  return l.reduce((m, x) => !m || msData(x.atualizado_em) >= msData(m.atualizado_em) ? x : m, null)?.dados || {};
}
const coresSem = () => { const c = cfgCoresSem(); return CORES_SEM.map(([p], i) => corOk(c.cores?.[i]) ? c.cores[i] : p); };
const fontesSem = () => { const c = cfgCoresSem(); return FONTES_SEM.map((p, i) => corOk(c.fontes?.[i]) ? c.fontes[i] : p); };
/** Cor clara? (para escolher o vermelho do REAL. no N1 e a cor do contorno do botão "＋ atividades"). */
const corClara = h => { const n = parseInt(String(h).slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) > 150; };
/** Põe as cores na página como variáveis CSS (estilos.css usa --sem-f1..3 e --sem-t1..3). Vai num <style>, para o PDF levar junto. */
function aplicarCoresSemanal() {
  const cs = coresSem(), fs = fontesSem();
  const css = `:root{${cs.map((c, i) => `--sem-f${i + 1}:${c}`).join(";")};${fs.map((c, i) => `--sem-t${i + 1}:${c}`).join(";")};--sem-r1:${corClara(cs[0]) ? "#C62828" : "#FF8A80"}}`;
  let el = document.getElementById("vtx-cores-sem");
  if (!el) { el = document.createElement("style"); el.id = "vtx-cores-sem"; document.head.appendChild(el); }
  if (el.textContent !== css) el.textContent = css;
}
/** Configurações › Cores dos níveis (só administrador): igual ao quadro do 6WLA. */
function cartaoCoresSem() {
  if (!ehGerente()) return `<div class="cartao bloco"><p class="mudo" style="margin:0">Só o administrador altera as cores dos níveis.</p></div>`;
  const cs = coresSem(), fs = fontesSem();
  return `<div class="cartao bloco wla-cfg"><h3 style="margin-top:0">Cores dos níveis das tarefas resumo</h3>
    <p class="mudo" style="margin-top:0">Fundo e fonte de cada nível. Valem para as linhas de resumo N1, N2 e N3 da Programação semanal, para todos que acessam a Programação.</p>
    ${estado.dados?.faltaCfgObra ? `<p class="erro" style="margin-top:0">Para gravar as cores, rode o arquivo config-obra.sql no SQL Editor do Supabase e depois o multi-empresa.sql de novo.</p>` : ""}
    <div class="wla-cfg-cores">${CORES_SEM.map(([, t], i) => `<div class="wla-cfg-nivel"><span class="wla-cfg-amostra" id="semAm${i}" style="background:${cs[i]};color:${fs[i]}">${t}</span>
      <label title="Cor do fundo"><input type="color" id="semCor${i}" value="${cs[i]}" oninput="document.getElementById('semAm${i}').style.background=this.value"><small>Fundo</small></label>
      <label title="Cor da fonte"><input type="color" id="semFon${i}" value="${fs[i]}" oninput="document.getElementById('semAm${i}').style.color=this.value"><small>Fonte</small></label></div>`).join("")}</div>
    <p style="margin-bottom:0"><button class="bt-sec" onclick="salvarCoresSem(true)">Voltar à paleta padrão</button> <button class="primario" onclick="salvarCoresSem()">Salvar cores</button></p></div>`;
}
async function salvarCoresSem(padrao) {
  if (!ehGerente()) return aviso("Só o administrador altera as cores dos níveis.");
  // "Voltar à paleta padrão" grava sem cores: todos os níveis voltam a CORES_SEM / FONTES_SEM.
  const dados = padrao ? {} : { cores: CORES_SEM.map((_, i) => val("semCor" + i)), fontes: CORES_SEM.map((_, i) => val("semFon" + i)) };
  const reg = { id: CHAVE_CORES_SEM + ":" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), chave: CHAVE_CORES_SEM, dados, atualizado_em: new Date().toISOString() };
  const { error } = await sb.from("config_obra").insert(reg);
  if (error) {
    const falta = /config_obra|does not exist|schema cache/i.test(error.message || "");
    return aviso(falta ? "Falta atualizar o banco: rode o arquivo config-obra.sql no SQL Editor do Supabase e depois o multi-empresa.sql de novo." : traduzir(error.message));
  }
  (estado.dados.cfgObra = estado.dados.cfgObra || []).push(reg);
  estado.dados.faltaCfgObra = false;
  aviso(padrao ? "Cores voltaram à paleta padrão." : "Cores dos níveis salvas.");
  desenhar();
}
/** Atalho do menu da Semanal: abre Configurações › Cores dos níveis. */
// As configurações da Programação ficam em Configurações (engrenagem da barra lateral), pedido do MARLON, 20/12/2026.
function abrirCoresSem() { fecharMenus(); estado.cfgAba = "cores"; try { localStorage.setItem("vertice_cfg_aba", "cores"); } catch (e) {} abrirConfigInicio("prog:cores"); }
function trocarAbaCfg(k) { estado.cfgAba = k; try { localStorage.setItem("vertice_cfg_aba", k); } catch (e) {} if (String(estado.cfgInicio || "").startsWith("prog:")) estado.cfgInicio = "prog:" + k; desenhar(); }
/** Os três cadastros (ativos, disciplinas, tipos) lado a lado, cada um no seu quadro com o próprio campo de incluir. */
function blocoListasCad() { return `<div class="quadros-cad${souAdmin() ? " com-ordem" : ""}">${LISTAS_CAD.filter(([k]) => k !== "tipos").map(([k]) => quadroListaCad(k)).join("")}${souAdmin() ? quadroOrdemDisc() : ""}</div>`; }
const souAdmin = () => estado.perfil?.papel === "admin";
/** Disciplinas cadastradas em Configurações (todas as contas), sem repetir. */
function discsCadastradas() {
  const v = new Map(); let l = [];
  try { l = listaCad("disciplinas", ehAdmin() ? TODAS : contaCad()); } catch (e) {}
  l.forEach(x => { const k = normItem(x); if (k && !v.has(k)) v.set(k, x); });
  return [...v.values()];
}
/** Lista inicial do quadro: a ordem de sempre e, junto de cada sigla, as disciplinas cadastradas que caem nela. */
function estruturaInicial() {
  const l = ORDEM_PADRAO.map(x => ({ ...x }));
  discsCadastradas().forEach(n => {
    if (l.some(x => normBloco(x.nome) === normBloco(n))) return;
    const i = casaBloco(n), sigla = i >= 0 ? ordemBlocos()[i].sigla : siglaPadrao(n);
    let j = -1; l.forEach((x, k) => { if (x.sigla === sigla) j = k; });
    const it = { nome: n, sigla }; if (j < 0) l.push(it); else l.splice(j + 1, 0, it);
  });
  return l;
}
/** Quadro "Ordem das disciplinas" (só o administrador): a ordem dos blocos N1 na Semanal e a sigla da WBS de cada um. */
function quadroOrdemDisc() {
  const ed = estado.ordemEd || (estado.ordemEd = (estruturaDisc()?.itens || estruturaInicial()).map(x => ({ nome: x.nome, sigla: x.sigla || siglaPadrao(x.nome) })));
  const fora = discsCadastradas().filter(n => !ed.some(x => normBloco(x.nome) === normBloco(n)));
  const mudou = JSON.stringify(ed) !== JSON.stringify((estruturaDisc()?.itens || estruturaInicial()).map(x => ({ nome: x.nome, sigla: x.sigla })));
  return `<section class="quadro-cad" id="quadro-ordem">
    <div class="qc-cab"><b>Ordem das disciplinas</b><span class="etiqueta">${ed.length}</span></div>
    <p class="mudo" style="margin:0 0 8px;font-size:13px">A de cima vem primeiro na programação. A sigla vira o código da WBS (ex.: EST-001). Disciplinas com a mesma sigla ficam no mesmo bloco.</p>
    <div class="qc-novo">${fora.length ? `<select id="ordemNova"><option value="">Incluir disciplina cadastrada…</option>${fora.map(n => `<option>${esc(n)}</option>`).join("")}</select>` : `<input id="ordemNova" placeholder="Nova disciplina">`}
      <button class="primario" onclick="incluirOrdemDisc()">Incluir</button></div>
    <div class="qc-lista" id="lista-ordem">${ed.map((x, i) => `<div class="cat-l od-l"><span class="od-pos">${i + 1}</span>
      <input class="od-sig" value="${esc(x.sigla)}" maxlength="6" title="Sigla da WBS" onchange="estado.ordemEd[${i}].sigla=this.value.trim().toUpperCase();this.value=estado.ordemEd[${i}].sigla;this.nextElementSibling.nextElementSibling.textContent=this.value+'-001'">
      <span class="od-nome">${esc(x.nome)}</span><span class="od-ex mudo">${esc(x.sigla)}-001</span>
      <span class="qc-acoes"><button class="link" title="Subir" ${i ? "" : "disabled"} onclick="moverOrdemDisc(${i},-1)">▲</button><button class="link" title="Descer" ${i < ed.length - 1 ? "" : "disabled"} onclick="moverOrdemDisc(${i},1)">▼</button><button class="link" title="Tirar da lista" style="color:var(--danger)" onclick="estado.ordemEd.splice(${i},1);desenhar()">✕</button></span></div>`).join("")}</div>
    <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="primario" onclick="salvarOrdemDisc()">Salvar ordem</button>
      ${mudou ? `<button onclick="estado.ordemEd=null;desenhar()">Desfazer</button>` : ""}<button class="link" onclick="estado.ordemEd=estruturaInicial();desenhar()">Voltar ao padrão</button></div></section>`;
}
function moverOrdemDisc(i, d) { const l = estado.ordemEd, j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; desenhar(); }
function incluirOrdemDisc() {
  const n = val("ordemNova").trim().replace(/\s+/g, " "); if (!n) return;
  if (estado.ordemEd.some(x => normBloco(x.nome) === normBloco(n))) return aviso("Essa disciplina já está na lista.");
  estado.ordemEd.push({ nome: n, sigla: siglaPadrao(n) }); desenhar();
}
async function salvarOrdemDisc() {
  const itens = (estado.ordemEd || []).map(x => ({ nome: String(x.nome).trim(), sigla: (String(x.sigla || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "") || siglaPadrao(x.nome)) })).filter(x => x.nome);
  if (!itens.length) return aviso("Deixe pelo menos uma disciplina na lista.");
  const ordemDisc = { itens, em: new Date().toISOString() };
  const ok = await salvarCadastro("config", "config", { ordemDisc }, "Ordem das disciplinas salva. Vale na programação ao abrir ou salvar a semana.", meuId());
  if (ok) { estado.ordemEd = null; if (estado.prog?.linhas) alterou(false); desenhar(); }
}
function quadroListaCad(k) {
  const [, titulo, singular] = LISTAS_CAD.find(x => x[0] === k), itens = listaCad(k).slice().sort((a, b) => a.localeCompare(b)), ed = podeCad();
  const un = k === "tipos" ? Object.fromEntries(T("tipos_unidades").map(x => [String(x.tipo).trim().toLowerCase(), x.unidade || ""])) : {};
  const q = (estado.buscaCad?.[k] || "").trim().toLowerCase();
  const vis = itens.map((x, i) => [x, i]).filter(([x]) => !q || x.toLowerCase().includes(q));
  return `<section class="quadro-cad" id="quadro-${k}">
    <div class="qc-cab"><b>${titulo}</b><span class="etiqueta">${itens.length}</span></div>
    ${ed ? `<div class="qc-novo"><input id="novoItemCad-${k}" placeholder="Novo (vários: use ;)" title="Novo ${singular} (vários: separe com ;)" onkeydown="if(event.key==='Enter')incluirItemCad('${k}')">
      ${k === "tipos" ? `<input id="novaUndCad" class="qc-und" placeholder="Unid.">` : ""}<button class="primario" onclick="incluirItemCad('${k}')">Incluir</button></div>` : ""}
    ${itens.length > 8 ? `<input class="qc-busca" placeholder="Pesquisar" value="${esc(estado.buscaCad?.[k] || "")}" oninput="(estado.buscaCad=estado.buscaCad||{})['${k}']=this.value;filtrarQuadroCad('${k}')">` : ""}
    <div class="qc-lista" id="lista-${k}">${vis.length ? vis.map(([x, i]) => `<div class="cat-l"><span>${esc(x)}${k === "tipos" && un[x.trim().toLowerCase()] ? ` <span class="mudo">• ${esc(un[x.trim().toLowerCase()])}</span>` : ""}</span>
      ${ed && podeMudarItemCad(k) ? `<span class="qc-acoes"><button class="link" onclick="editarItemCad('${k}',${i})">Editar</button><button class="link" style="color:var(--danger)" onclick="removerItemCad('${k}',${i})">Excluir</button></span>` : ""}</div>`).join("")
      : `<p class="mudo">${q ? "Nada com esse texto." : `Nenhum ${singular} cadastrado.`}</p>`}</div></section>`;
}
/** Pesquisa dentro de um quadro sem redesenhar a tela (o campo continua com o cursor). */
function filtrarQuadroCad(k) {
  const novo = document.createElement("div"); novo.innerHTML = quadroListaCad(k);
  document.getElementById("lista-" + k).replaceWith(novo.querySelector(".qc-lista"));
}
/** Grava a lista inteira (e, nos tipos, a unidade de cada um). */
function gravarListaCad(k, itens, unidades, novos = [], conta = contaGravar(), msg = "Lista salva.") {
  const limpo = [], vistos = new Set();
  itens.map(x => String(x).trim().replace(/\s+/g, " ")).filter(Boolean).forEach(x => { if (!vistos.has(x.toLowerCase())) { vistos.add(x.toLowerCase()); limpo.push(x); } });
  limpo.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const prop = new Set([...(cadastrosDe(conta, "listas").find(x => x.lista === k)?.proprios || []), ...novos].map(normItem));
  const dados = { itens: limpo, proprios: limpo.filter(x => prop.has(normItem(x))) };
  if (k === "tipos") dados.unidades = Object.fromEntries(Object.entries(unidades || {}).filter(([t, u]) => u && vistos.has(t)));
  if (k === "tipos" && typeof porDiscTipos === "function") { const pd = porDiscTipos(conta); if (Object.keys(pd).length) dados.porDisc = pd; } // não perde os tipos por disciplina
  if (k === "tipos" && typeof noResumoTipos === "function") { const nr = noResumoTipos(conta); if (nr) dados.noResumo = nr.filter(t => vistos.has(String(t).trim().toLowerCase())); } // nem os marcados "Visualizar no resumo"
  return salvarCadastro("listas", k, dados, msg, conta);
}
function unidadesAtuais(u = contaCad()) { return Object.fromEntries(cadastrosDe(u, "tipos_unidades").filter(x => x.unidade).map(x => [String(x.tipo).trim().toLowerCase(), x.unidade])); }
/** Contas onde a alteração de um item vale: a escolhida; com todas juntas, cada conta que tem o item. */
function contasDoItem(k, item) {
  if (contaCad() !== TODAS) return [contaCad()];
  const n = normItem(item);
  return contasComCadastro().filter(u => listaCad(k, u).some(x => normItem(x) === n));
}
function incluirItemCad(k) {
  const novos = val("novoItemCad-" + k).split(/[;\n]/).map(x => x.trim()).filter(Boolean), und = val("novaUndCad").trim();
  if (!novos.length) return aviso("Escreva o nome para incluir.");
  const u = contaGravar(), un = unidadesAtuais(u);
  if (k === "tipos" && und) novos.forEach(t => { un[t.toLowerCase()] = und; });
  gravarListaCad(k, [...listaCad(k, u, true), ...novos], un, novos, u);
}
/** Tipos de atividade: o técnico só cria; editar e excluir é do administrador (pedido do MARLON, 04/12/2026). */
const podeMudarItemCad = k => k !== "tipos" || ehAdmin();
function editarItemCad(k, i) {
  if (!podeMudarItemCad(k)) return aviso("Você pode criar tipos de atividade, mas só o administrador edita ou exclui.");
  const itens = listaCad(k).slice().sort((a, b) => a.localeCompare(b)), antigo = itens[i], un = unidadesAtuais();
  dialogo("Editar", `<label>Nome<input id="edItemCad" value="${esc(antigo)}"></label>${k === "tipos" ? `<label>Unidade<input id="edUndCad" value="${esc(un[antigo.toLowerCase()] || "")}"></label>` : ""}`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const novo = val("edItemCad").trim(); if (!novo) { aviso("Informe o nome."); return false; }
      if (novo.toLowerCase() !== antigo.toLowerCase() && itens.some(x => x.toLowerCase() === novo.toLowerCase())) { aviso("Já existe com esse nome."); return false; }
      const und = k === "tipos" ? val("edUndCad").trim() : "";
      contasDoItem(k, antigo).forEach(u => {
        const uu = unidadesAtuais(u);
        if (k === "tipos") { delete uu[antigo.toLowerCase()]; if (und) uu[novo.toLowerCase()] = und; }
        gravarListaCad(k, listaCad(k, u).map(x => normItem(x) === normItem(antigo) ? novo : x), uu, [novo], u);
      });
    } }]);
}
function removerItemCad(k, i) {
  if (!podeMudarItemCad(k)) return aviso("Você pode criar tipos de atividade, mas só o administrador edita ou exclui.");
  const itens = listaCad(k).slice().sort((a, b) => a.localeCompare(b)), x = itens[i], contas = contasDoItem(k, x);
  const onde = contaCad() === TODAS && contas.length > 1 ? `<p class="mudo">Sai das ${contas.length} contas que têm este item.</p>` : "";
  dialogo("Excluir", `<p>Tirar <b>${esc(x)}</b> da lista? As atividades que já usam continuam como estão.</p>${onde}`, [
    { texto: "Cancelar" }, { texto: "Excluir", classe: "perigo", acao: () => { contas.forEach(u => gravarListaCad(k, listaCad(k, u).filter(y => normItem(y) !== normItem(x)), unidadesAtuais(u), [], u)); } }]);
}
function salvarCapacidade() {
  const j = Number(val("cfgJor").replace(",", ".")), d = Number(val("cfgDias"));
  if (!(j > 0 && j <= 24)) return aviso("Informe uma jornada entre 0 e 24 h.");
  salvarCadastro("config", "config", { jornada: j, diasPorSemana: Math.min(7, Math.max(5, d || 5)) }, "Parâmetros salvos.");
}
/** Logotipo dos PDFs: reduzido para no máximo 480×160 px (PNG) e guardado na configuração da conta. */
function escolherLogo(inp) {
  const f = inp.files?.[0]; if (!f) return;
  if (!/^image\//.test(f.type)) return aviso("Escolha uma imagem (PNG ou JPG).");
  const r = new FileReader();
  r.onload = () => { const img = new Image(); img.onload = () => {
    const k = Math.min(1, 480 / img.width, 160 / img.height), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    salvarCadastro("config", "config", { logo: c.toDataURL("image/png") }, "Logotipo salvo.");
  }; img.onerror = () => aviso("Não foi possível ler esta imagem."); img.src = r.result; };
  r.readAsDataURL(f);
}
function salvarCabecalho() {
  salvarCadastro("config", "config", { empresa: val("cfgEmp").trim(), obra: val("cfgObra").trim(), nomeArquivo: val("cfgArq").trim(), contrato: val("cfgCon").trim(), responsavel: val("cfgRes").trim() }, "Cabeçalho salvo.");
}

// ------------------------------------------------------------------ Equipe e acessos
function telaEquipe() {
  const acoes = ehGerente() ? `<button class="primario" onclick="dialogoCriarConta()">＋ Criar conta</button>` : "";
  return { titulo: "Equipe e acessos", sub: "Contas, papéis e disciplinas", acoes, html: abaEquipe(estado.dados.perfis) };
}


function statusTxt(s) {
  return ({ NAO_INICIADA: "Não iniciada", PROGRAMADA: "Programada", LIBERADA: "Liberada p/ execução", EM_EXECUCAO: "Em execução", BLOQUEADA: "Bloqueada", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" })[s] || (s || "").replace(/_/g, " ").toLowerCase();
}

function abaProducao(lista) {
  if (!lista.length) return `<div class="cartao vazio">Nenhum apontamento no período.</div>`;
  return `<div class="cartao">
    <div class="topo-tabela"><span class="mudo">${lista.length} apontamento(s)</span><button onclick="exportar('producao')">Exportar planilha (CSV)</button></div>
    <div class="tabela"><table><thead><tr>
      <th>Data</th><th>Atividade</th><th>Projeto</th><th class="n">Quantidade</th><th class="n">HH</th><th class="n">Efetivo</th><th>Observação</th><th>Apropriador</th><th>Recebido</th>
    </tr></thead><tbody>${lista.map(p => `<tr>
      <td>${dataBR(p.data)}</td><td><b>${esc(p.atividade_codigo)}</b> ${esc(p.atividade_descricao)}</td><td>${esc(p.projeto_codigo)}</td>
      <td class="n">${num(p.quantidade, 2)} ${esc(p.unidade)}</td><td class="n">${num(p.hh, 1)}</td><td class="n">${num(p.efetivo, 0)}</td>
      <td>${esc(p.observacao)}</td><td>${esc(nomeDe(p.usuario_id))}</td><td class="mudo">${dataHora(p.recebido_em)}</td>
    </tr>`).join("")}</tbody></table></div></div>`;
}

function abaPinturas(lista, urls) {
  if (!lista.length) return `<div class="cartao vazio">Nenhuma página pintada no período.</div>`;
  return `<div class="grade">${lista.map((p, i) => `
    <div class="cartao pag" onclick="marcarPaginaCaderno(${i})" title="Abrir o projeto para marcar, pôr cota e balão de anotações" style="cursor:pointer">
      ${urls[p.imagem] ? `<img loading="lazy" src="${urls[p.imagem]}" alt="">` : `<div class="vazio">Imagem indisponível</div>`}
      <div class="info"><b>${esc(p.projeto_codigo)}</b> <span class="etiqueta">Rev. ${esc(p.revisao)}</span><br>
      ${esc(p.documento)} · pág. ${p.pagina}/${p.total_paginas}<br>
      <span class="mudo">${p.anotacoes} marcação(ões) · ${esc(nomeDe(p.usuario_id))} · ${dataHora(p.atualizado_em)}</span>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="primario" onclick="event.stopPropagation();marcarPaginaCaderno(${i})">✏️ Marcar projeto</button>
        <button onclick="event.stopPropagation();abrir(${i})">Ver imagem do tablet</button></div></div>
    </div>`).join("")}</div>`;
}

function abrir(i) { abrirVisor(filtrar().paginas, i); }

// ------------------------------------------------------------------ Tipos de atividade por disciplina (pedido do MARLON, 06/12/2026)
// Configurações › Cadastros: os quadros gerais ficam em cima e, embaixo, um botão para cada disciplina cadastrada.
// Dentro de cada uma se marca quais tipos de atividade são dela. Fica no mesmo registro da lista de tipos
// (cadastros_web, listas/tipos, campo porDisc = { DISCIPLINA normalizada: [tipos] }), que os técnicos já podem ler
// (tipos-do-admin.sql). Sem nada marcado, a disciplina continua vendo todos os tipos.
/** Mapa disciplina → tipos: o da conta escolhida (última gravação com porDisc) e, por baixo, o dos administradores. */
function porDiscTipos(u = contaGravar()) {
  const adm = new Set((estado.dados?.perfis || []).filter(p => p.papel === "admin" || p.papel === "gerente").map(p => p.id));
  const ult = new Map();
  (estado.dados?.cadastrosWeb || []).forEach(x => {
    if (x.tabela !== "listas" || x.registro_id !== "tipos" || !x.dados?.porDisc) return;
    if (!ult.has(x.usuario_id) || msData(x.editado_em) >= msData(ult.get(x.usuario_id).editado_em)) ult.set(x.usuario_id, x);
  });
  const m = {};
  ult.forEach((x, id) => { if (id !== u && (!adm.size || adm.has(id))) Object.assign(m, x.dados.porDisc); });
  if (ult.has(u)) Object.assign(m, ult.get(u).dados.porDisc);
  return m;
}
/**
 * Tipos marcados em Configurações › Tipo como "Visualizar no resumo" (pedido do MARLON, 13/12/2026): mesmo registro da lista
 * de tipos (campo noResumo = [tipos]); vale o da conta e, sem ele, o dos administradores. null = ninguém marcou ainda.
 */
function noResumoTipos(u = contaGravar()) {
  const adm = new Set((estado.dados?.perfis || []).filter(p => p.papel === "admin" || p.papel === "gerente").map(p => p.id));
  const ult = new Map();
  (estado.dados?.cadastrosWeb || []).forEach(x => {
    if (x.tabela !== "listas" || x.registro_id !== "tipos" || !Array.isArray(x.dados?.noResumo)) return;
    if (!ult.has(x.usuario_id) || msData(x.editado_em) >= msData(ult.get(x.usuario_id).editado_em)) ult.set(x.usuario_id, x);
  });
  if (ult.has(u)) return ult.get(u).dados.noResumo;
  const l = new Set(); let achou = false;
  ult.forEach((x, id) => { if (!adm.size || adm.has(id)) { achou = true; x.dados.noResumo.forEach(t => l.add(t)); } });
  return achou ? [...l] : null;
}
function marcarTipoNoResumo(t, sim) {
  const atual = noResumoTipos(tdConta()) || [], fora = atual.filter(x => normItem(x) !== normItem(t));
  gravarTiposDisc(tdLista(), unidadesAtuais(tdConta()), porDiscTipos(tdConta()), [], sim ? `"${t}" aparece no resumo.` : `"${t}" saiu do resumo.`, sim ? [...fora, t] : fora);
}
/** Tipos de uma disciplina (null = sem configuração: valem todos). */
function tiposDaDisc(disc) {
  const k = normItem(disc); if (!k) return null;
  const l = porDiscTipos()[k];
  return Array.isArray(l) && l.length ? l : null;
}
/**
 * A Programação só aceita tipos cadastrados em Configurações › Tipo (pedido do MARLON, 06/12/2026): os da disciplina
 * quando ela tem tipos marcados; sem marcação, qualquer tipo da lista. Tipo vazio sempre vale; sem nenhum tipo cadastrado, nada é barrado.
 * Devolve o nome como está no cadastro, ou null quando o tipo não vale.
 */
function tipoPermitido(disc, tipo) {
  const t = String(tipo || "").trim(); if (!t) return "";
  let todos = []; try { todos = listaCad("tipos"); } catch (e) {}
  const lista = tiposDaDisc(disc) || todos;
  if (!lista.length) return t;
  return lista.find(x => normItem(x) === normItem(t)) ?? null;
}
/**
 * Tipo e unidade como estão no cadastro (pedido do MARLON, 08/12/2026): o mesmo tipo escrito com espaço a mais, sem ponto,
 * minúscula ou sem acento ("TUB - MONT DE TUBULAÇÃO ", "tub. - mont. de tubulacao") vira o nome cadastrado, e a unidade
 * passa a ser a cadastrada para ele. Assim o resumo não mostra o mesmo tipo repetido com m e und. Tipo fora do cadastro
 * fica como está. Devolve { tipo, und }.
 */
const normTipoSolto = t => normItem(t).replace(/[^A-Z0-9]+/g, "");
let cacheTipoCanon = null;
function tipoUndCadastrados(tipo, und) {
  const t = String(tipo || "").trim().replace(/\s+/g, " "), u = String(und || "").trim(), k = normTipoSolto(t);
  if (!k) return { tipo: t, und: u };
  const chave = [estado.dados?.em, (estado.dados?.cadastrosWeb || []).length, estado.perfil?.id, estado.contaCad, Math.floor(Date.now() / 3000)].join("|");
  if (cacheTipoCanon?.chave !== chave) {
    const nomes = new Map(), unds = new Map();
    let lista = []; try { lista = listaCad("tipos"); } catch (e) {}
    lista.forEach(x => { const kk = normTipoSolto(x); if (kk && !nomes.has(kk)) nomes.set(kk, String(x).trim()); });
    let tu = []; try { tu = T("tipos_unidades"); } catch (e) {}
    tu.forEach(x => { const kk = normTipoSolto(x.tipo); if (kk && x.unidade && !unds.has(kk)) unds.set(kk, String(x.unidade).trim()); if (kk && !nomes.has(kk) && x.tipo) nomes.set(kk, String(x.tipo).trim()); });
    cacheTipoCanon = { chave, nomes, unds };
  }
  return { tipo: cacheTipoCanon.nomes.get(k) || t, und: cacheTipoCanon.unds.get(k) || u };
}
/** Aviso padrão do tipo recusado (false para o diálogo não fechar). */
function avisoTipoRecusado(disc, tipo) {
  aviso(`O tipo "${tipo}" não está cadastrado${disc ? " para " + disc : ""}. Escolha um da lista ou cadastre em Configurações › Tipo.`);
  return false;
}
// Aba Tipo (pedido do MARLON, 06/12/2026): as disciplinas cadastradas uma a uma, como um fluxograma
// (disciplina → tipos dela); em cada uma se cadastra o tipo. O quadro "Tipos de atividade" saiu da aba Cadastros.
const tdConta = () => contaGravar();
const tdLista = () => listaCad("tipos", tdConta(), true);
/** Grava a lista de tipos, as unidades e o mapa disciplina → tipos num registro só. */
function gravarTiposDisc(itens, unidades, porDisc, novos, msg, noResumo = noResumoTipos(tdConta())) {
  const u = tdConta(), limpo = [], vistos = new Set();
  itens.map(x => String(x).trim().replace(/\s+/g, " ")).filter(Boolean).forEach(x => { if (!vistos.has(x.toLowerCase())) { vistos.add(x.toLowerCase()); limpo.push(x); } });
  limpo.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const reg = cadastrosDe(u, "listas").find(x => x.lista === "tipos") || {};
  const prop = new Set([...(reg.proprios || []), ...(novos || [])].map(normItem));
  const un = Object.fromEntries(Object.entries(unidades || {}).filter(([t, x]) => x && vistos.has(t)));
  const pd = {}; Object.entries(porDisc || {}).forEach(([k, l]) => { const v = (l || []).filter(t => vistos.has(String(t).trim().toLowerCase())); if (v.length) pd[k] = v; });
  const dados = { itens: limpo, proprios: limpo.filter(x => prop.has(normItem(x))), unidades: un, porDisc: pd };
  if (noResumo) dados.noResumo = noResumo.filter(t => vistos.has(String(t).trim().toLowerCase()));
  return salvarCadastro("listas", "tipos", dados, msg, u);
}
function telaTiposDisc() {
  const ds = discsCadastradas(), ed = podeCad(), tipos = tdLista(), pd = porDiscTipos(tdConta()), un = unidadesAtuais(tdConta());
  estado.tdDiscs = ds;
  const uTxt = t => un[String(t).trim().toLowerCase()] ? `<small>${esc(un[String(t).trim().toLowerCase()])}</small>` : "";
  const ligados = new Set(Object.values(pd).flat().map(normItem));
  const soltos = tipos.filter(t => !ligados.has(normItem(t)));
  const nr = noResumoTipos(tdConta()), noRes = t => (nr || []).some(x => normItem(x) === normItem(t));
  const ckRes = t => `<label class="fx-res" title="Visualizar no resumo da Programação"><input type="checkbox" data-t="${esc(t)}" ${noRes(t) ? "checked" : ""} ${ed ? "" : "disabled"} onchange="marcarTipoNoResumo(this.dataset.t, this.checked)">Visualizar no resumo</label>`;
  const no = (t, di) => `<div class="fx-tipo"><span class="fx-t-nome">${esc(t)}</span>${uTxt(t)}${di != null ? ckRes(t) : ""}${ed ? `<span class="fx-t-acoes"><button class="link" title="Editar nome e unidade" data-t="${esc(t)}" onclick="editarTipoDisc(this.dataset.t)">✎</button>${di != null ? `<button class="link" title="Tirar desta disciplina" style="color:var(--danger)" data-t="${esc(t)}" onclick="tirarTipoDisc(${di},this.dataset.t)">✕</button>` : `<button class="link" title="Excluir o tipo" style="color:var(--danger)" data-t="${esc(t)}" onclick="excluirTipoSolto(this.dataset.t)">✕</button>`}</span>` : ""}</div>`;
  const ramo = (d, di) => { const l = (pd[normItem(d)] || []).filter(t => tipos.some(x => normItem(x) === normItem(t)));
    const disp = tipos.filter(t => !l.some(x => normItem(x) === normItem(t)));
    return `<div class="fx-ramo"><div class="fx-disc"><b>${esc(d)}</b><small>${l.length} tipo(s)</small></div><div class="fx-liga"></div>
      <div class="fx-tipos">${l.map(t => no(t, di)).join("")}
        ${ed ? `<div class="fx-tipo fx-novo"><input id="tdN${di}" placeholder="Novo tipo (vários: use ;)" list="dl-td-${di}" onkeydown="if(event.key==='Enter')incluirTipoDisc(${di})"><datalist id="dl-td-${di}">${disp.map(t => `<option value="${esc(t)}">`).join("")}</datalist>
          <input id="tdU${di}" class="fx-und" placeholder="Unid."><button class="primario" onclick="incluirTipoDisc(${di})">Incluir</button></div>` : ""}
        ${!l.length && !ed ? `<div class="fx-tipo mudo">Nenhum tipo: aparecem todos</div>` : ""}</div></div>`; };
  const f = ds.findIndex(d => normItem(d) === normItem(estado.tdFiltro || "")), filtro = `<div class="barra-filtro td-filtro"><label class="pilula-sem pil-disc">Disciplina: <select onchange="estado.tdFiltro=this.value;desenhar()"><option value="">Todas</option>${ds.map(d => `<option value="${esc(d)}" ${normItem(d) === normItem(estado.tdFiltro || "") ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label></div>`;
  const ramos = ds.map((d, di) => f < 0 || di === f ? ramo(d, di) : "").join("");
  return `${filtro}<div class="cartao bloco"><h3>Tipos de atividade por disciplina</h3>
    <p class="mudo" style="margin-top:0">Cada disciplina cadastrada e, ligados a ela, os tipos de atividade dela. Escreva o tipo no fim da disciplina e toque em Incluir (pode escolher um tipo que já existe). Nas atividades de uma disciplina, a lista de Tipo mostra só os tipos dela; disciplina sem tipo mostra todos. Marque <b>Visualizar no resumo</b> nos tipos que aparecem por padrão na aba Resumo da Programação (sem nenhum marcado, aparecem todos).</p>
    ${ds.length ? `<div class="fx-arvore">${ramos}</div>` : `<p class="mudo">Nenhuma disciplina cadastrada. Cadastre em Configurações › Cadastros › Disciplinas.</p>`}
    ${soltos.length && f < 0 ? `<div class="fx-ramo fx-soltos"><div class="fx-disc"><b>Sem disciplina</b><small>${soltos.length} tipo(s)</small></div><div class="fx-liga"></div>
      <div class="fx-tipos">${soltos.map(t => `<div class="fx-tipo"><span class="fx-t-nome">${esc(t)}</span>${uTxt(t)}${ed && ds.length ? `<select class="fx-ligar" data-t="${esc(t)}" onchange="ligarTipoSolto(this.dataset.t, this.value)"><option value="">Ligar à disciplina…</option>${ds.map((d, k) => `<option value="${k}">${esc(d)}</option>`).join("")}</select>` : ""}${ed ? `<span class="fx-t-acoes"><button class="link" title="Editar" data-t="${esc(t)}" onclick="editarTipoDisc(this.dataset.t)">✎</button><button class="link" title="Excluir o tipo" style="color:var(--danger)" data-t="${esc(t)}" onclick="excluirTipoSolto(this.dataset.t)">✕</button></span>` : ""}</div>`).join("")}</div></div>` : ""}</div>`;
}
function incluirTipoDisc(di) {
  const d = estado.tdDiscs?.[di]; if (!d) return;
  const novos = val("tdN" + di).split(/[;\n]/).map(x => x.trim().replace(/\s+/g, " ")).filter(Boolean), und = val("tdU" + di).trim();
  if (!novos.length) return aviso("Escreva o nome do tipo.");
  const itens = tdLista(), un = unidadesAtuais(tdConta()), pd = { ...porDiscTipos(tdConta()) }, k = normItem(d);
  const nomes = novos.map(n => itens.find(x => normItem(x) === normItem(n)) || n);
  if (und) nomes.forEach(t => { un[t.toLowerCase()] = und; });
  pd[k] = [...(pd[k] || []).filter(t => !nomes.some(n => normItem(n) === normItem(t))), ...nomes];
  const criados = nomes.filter(n => !itens.some(x => normItem(x) === normItem(n)));
  gravarTiposDisc([...itens, ...criados], un, pd, criados, `${nomes.length} tipo(s) em ${d}.`);
}
function tirarTipoDisc(di, t, ok) {
  const d = estado.tdDiscs?.[di]; if (!d) return;
  // Confirmação antes de apagar (pedido do MARLON, 06/12/2026).
  if (!ok) return dialogo("Tirar tipo da disciplina", `<p style="margin-top:0">Tirar o tipo <b>${esc(t)}</b> da disciplina <b>${esc(d)}</b>?</p><p class="mudo" style="margin:0">O tipo continua cadastrado e vai para "Sem disciplina" se não estiver em outra.</p>`,
    [{ texto: "Cancelar" }, { texto: "Tirar", classe: "perigo", acao: () => { tirarTipoDisc(di, t, true); } }]);
  const pd = { ...porDiscTipos(tdConta()) }, k = normItem(d);
  pd[k] = (pd[k] || []).filter(x => normItem(x) !== normItem(t));
  gravarTiposDisc(tdLista(), unidadesAtuais(tdConta()), pd, [], `"${t}" saiu de ${d}.`);
}
function ligarTipoSolto(t, di) {
  const d = estado.tdDiscs?.[Number(di)]; if (di === "" || !d) return;
  const pd = { ...porDiscTipos(tdConta()) }, k = normItem(d);
  pd[k] = [...(pd[k] || []), t];
  gravarTiposDisc(tdLista(), unidadesAtuais(tdConta()), pd, [], `"${t}" ligado a ${d}.`);
}
function excluirTipoSolto(t, ok) {
  if (!ok) return dialogo("Excluir tipo de atividade", `<p style="margin-top:0">Excluir o tipo <b>${esc(t)}</b>? Ele sai da lista e de todas as disciplinas.</p>`,
    [{ texto: "Cancelar" }, { texto: "Excluir", classe: "perigo", acao: () => { excluirTipoSolto(t, true); } }]);
  const pd = {}; Object.entries(porDiscTipos(tdConta())).forEach(([k, l]) => { pd[k] = l.filter(x => normItem(x) !== normItem(t)); });
  gravarTiposDisc(tdLista().filter(x => normItem(x) !== normItem(t)), unidadesAtuais(tdConta()), pd, [], `Tipo "${t}" excluído.`);
}
function editarTipoDisc(t) {
  const un = unidadesAtuais(tdConta());
  dialogo("Editar tipo de atividade", `<label>Nome<input id="tdEdN" value="${esc(t)}"></label><label>Unidade<input id="tdEdU" value="${esc(un[t.trim().toLowerCase()] || "")}" list="dl-und"></label>${opcoesDe("und")}`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const n = val("tdEdN").trim().replace(/\s+/g, " "), u2 = val("tdEdU").trim(); if (!n) { aviso("Escreva o nome."); return false; }
      const troca = x => normItem(x) === normItem(t) ? n : x, un2 = { ...un }; delete un2[t.trim().toLowerCase()]; if (u2) un2[n.toLowerCase()] = u2;
      const pd = {}; Object.entries(porDiscTipos(tdConta())).forEach(([k, l]) => { pd[k] = l.map(troca); });
      const nr = noResumoTipos(tdConta());
      gravarTiposDisc(tdLista().map(troca), un2, pd, normItem(n) !== normItem(t) ? [n] : [], "Tipo salvo.", nr ? nr.map(troca) : nr);
    } }
  ]);
}
