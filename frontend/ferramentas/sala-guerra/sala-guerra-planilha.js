// ------------------------------------------------------------------ Ações Sala de Guerra em modo planilha (pedido do MARLON, 14/12/2026)
/**
 * "Quero esse mesmo estilo de tabela no Take Off, nas Ações de Sala de Guerra": terceira visão "Planilha" ao lado de
 * Kanban e Lista. Usa a grade genérica (nucleo/planilha-grade.js): editar na célula, copiar e colar com o Excel,
 * Ctrl+D, Ctrl+Z, linhas em branco no fim para incluir ações (a ação é criada quando ganha o texto da AÇÃO).
 * Regras iguais às da janela da ação: concluída com data → status Concluída; status Concluída sem data → hoje;
 * status aberto apaga a data de conclusão. Nº e "Atrasada" são calculados.
 */
const SG_PLAN_COLS = [["num", "Nº"], ["oque", "Ação (o quê)"], ["disc", "Disciplina"], ["area", "Área / ativo"], ["setor", "Setor"], ["resp", "Responsável"], ["empresa", "Empresa"],
  ["origem", "Origem"], ["prior", "Prioridade"], ["criado", "Criada em"], ["prazo", "Prazo"], ["reprog", "Reprogramada"], ["concluida", "Concluída"], ["status", "Status"], ["atraso", "Atrasada"], ["obs", "Observação"]];
const SG_PLAN_DATAS = ["criado", "prazo", "reprog", "concluida"];
const SG_PLAN_CALC = ["num", "atraso"];

function sgPlanTexto(a, k) {
  const d = a?.dados || {};
  if (k === "num") return sgNumero(a);
  if (k === "atraso") { if (!sgAtrasada(a)) return ""; const dias = Math.round((new Date(hoje() + "T12:00") - new Date(sgPrazo(a) + "T12:00")) / 864e5); return `${dias} dia${dias > 1 ? "s" : ""}`; }
  if (SG_PLAN_DATAS.includes(k)) return dataBR(d[k] || "");
  return String(d[k] ?? "");
}
function sgPlanCelulas(a, rasc) {
  return SG_PLAN_COLS.map(([k]) => {
    const calc = SG_PLAN_CALC.includes(k), v = a ? sgPlanTexto(a, k) : (rasc?.[k] || "");
    let cls = calc ? "pg-calc" : ""; if (["num", "prior", "criado", "prazo", "reprog", "concluida", "status", "atraso"].includes(k)) cls += " c";
    if (k === "oque") cls += " sg-plan-oque";
    if (a && k === "atraso" && v) cls += " ruim";
    if (a && k === "prazo" && sgAtrasada(a)) cls += " ruim";
    return `<td class="${cls.trim()}" data-k="${k}"${k === "oque" && v ? ` title="${esc(v)}"` : ""}>${esc(v)}</td>`;
  }).join("");
}
function telaSgPlanilha() {
  const l = sgItensLista().sort((a, b) => (a.dados.num || 0) - (b.dados.num || 0)), ed = sgPodeEditar();
  const linhas = l.map(a => `<tr data-pg-id="${esc(a.id)}">${sgPlanCelulas(a)}</tr>`).join("")
    + (ed ? Array.from({ length: pgQtdNovas() }, (_, i) => `<tr class="pg-novo" data-pg-novo="${i}">${sgPlanCelulas(null, pgRasc(i))}</tr>`).join("")
      + pgRodapeNovas(SG_PLAN_COLS.length, "Digite ou cole (Ctrl+V) do Excel. A ação é criada quando a coluna AÇÃO é preenchida.") : "");
  const html = sgAvisoBanco() + `<div class="wla-filtros cartao sg-barra-lista"><div class="sg-linha-st">${sgChipsStatus(SG_STATUS)}</div></div>`
    + `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab pg-grade sg-plan" style="zoom:${zoomSg()}"><thead><tr>${SG_PLAN_COLS.map(([k, t]) => `<th data-k="${k}">${esc(t)}</th>`).join("")}</tr></thead>
    <tbody>${linhas || `<tr><td colspan="${SG_PLAN_COLS.length}" class="mudo">Nenhuma ação com esses filtros.</td></tr>`}</tbody></table></div></div>` + sgRodapeZoom();
  return { titulo: "Ações Sala de Guerra · Planilha", sub: "Edite direto nas células como no Excel: digite, copie e cole (Ctrl+C / Ctrl+V), Ctrl+D copia para baixo, Ctrl+Z desfaz. Botão direito: abrir ou excluir.",
    acoes: sgBotoesVisao() + sgAcoesTopo() + `<button class="bt-sec" onclick="exportarSgExcel()">⭳ Excel</button>`, html };
}

/** Acha o valor da lista sem ligar para maiúsculas e acentos ("alta" → "Alta"); não achou → null. */
const sgPlanDaLista = (v, lista) => { const n = normItem(v); return n ? (lista.find(o => normItem(o) === n) ?? null) : ""; };
/** Aplica as regras da janela da ação nos dados (status × data de conclusão). */
function sgPlanRegras(d, mudou) {
  if (mudou.has("concluida") && d.concluida && sgAbertaSt(d.status)) d.status = "Concluída";
  if (d.status === "Concluída" && !d.concluida) d.concluida = hoje();
  if (d.status !== "Concluída") d.concluida = "";
  return d;
}
/** Converte o texto digitado/colado para o campo; devolve undefined quando não vale (e junta o motivo em erros). */
function sgPlanValor(k, v, erros) {
  if (SG_PLAN_DATAS.includes(k)) { const x = pgData(v); if (x === null) { erros.add(`"${v}" não é data (use dd/mm/aaaa)`); return undefined; } return x; }
  if (k === "status") { const x = sgPlanDaLista(v, SG_STATUS); if (x === null || x === "") { erros.add(`Status "${v}" não existe (${SG_STATUS.join(", ")})`); return undefined; } return x; }
  if (k === "prior") { const x = sgPlanDaLista(v, SG_PRIORIDADE); if (x === null) { erros.add(`Prioridade "${v}" não existe (${SG_PRIORIDADE.join(", ")})`); return undefined; } return x; }
  if (k === "origem") { const x = sgPlanDaLista(v, SG_ORIGENS); return x === null ? v : x; }
  if (k === "setor") { const x = sgPlanDaLista(v, sgSetores().map(s => s.nome)); return x === null ? v : x; }
  if (k === "disc") return v.toUpperCase();
  return v;
}

PG_ADAPT.sgacoes = {
  nome: "ação",
  obrigatorio: ["oque"],
  ativo: () => sgVisao() === "planilha",
  pode: () => sgPodeEditar(),
  editavel: k => !SG_PLAN_CALC.includes(k),
  ler: (id, k) => sgPlanTexto(sgItem(id), k),
  sugestoes(k) {
    if (k === "status") return SG_STATUS; if (k === "prior") return SG_PRIORIDADE; if (k === "origem") return SG_ORIGENS;
    if (k === "setor") return sgSetores().map(s => s.nome); if (k === "disc") return sgDisciplinas();
    if (["resp", "empresa", "area"].includes(k)) return [...new Set(sgAcoes().map(a => a.dados[k]).concat(k === "resp" ? (estado.dados?.perfis || []).map(p => p.nome || p.email) : []).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    return [];
  },
  async gravar(mud) {
    const erros = new Set(), porId = new Map();
    mud.forEach(({ id, k, v }) => { const x = sgPlanValor(k, v, erros); if (x === undefined) return; if (!porId.has(id)) porId.set(id, {}); porId.get(id)[k] = x; });
    if (sgPlanOqueVazio(porId)) erros.add("A AÇÃO não pode ficar em branco (para tirar a ação, use o botão direito › Excluir linha)");
    const agora = new Date().toISOString(), regs = [];
    porId.forEach((campos, id) => {
      const it = sgItem(id); if (!it) return;
      if ("oque" in campos && !campos.oque) delete campos.oque;
      if (!Object.keys(campos).length) return;
      regs.push({ ...it, dados: sgPlanRegras({ ...it.dados, ...campos }, new Set(Object.keys(campos))), atualizado_em: agora });
    });
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    if (!regs.length) return !erros.size;
    return (await gravarSg(regs)) === true;
  },
  linhaHtml: id => { const a = sgItem(id); return a ? sgPlanCelulas(a) : null; },
  async criar(d) {
    if (!String(d.oque || "").trim()) return null;
    const erros = new Set(), dados = { status: "A fazer", prior: "Média", origem: "Sala de guerra", criado: hoje() };
    Object.entries(d).forEach(([k, v]) => { if (SG_PLAN_CALC.includes(k) || v === "") return; const x = sgPlanValor(k, v, erros); if (x !== undefined && x !== "") dados[k] = x; });
    if (erros.size) aviso([...erros].slice(0, 3).join(". ") + ".");
    const eu = estado.perfil?.nome || estado.perfil?.email || "";
    dados.num = Math.max(0, ...sgAcoes().map(a => Number(a.dados.num) || 0)) + 1; dados.criado_por = eu; dados.hist = [];
    const id = novoId();
    const ok = await gravarSg([{ id, tipo: "acao", dados: sgPlanRegras(dados, new Set(Object.keys(d))), atualizado_em: new Date().toISOString() }]);
    return ok === true ? id : null;
  },
  async excluir(ids) {
    const pode = ids.filter(id => { const a = sgItem(id); return a && sgPodeApagar(a); });
    if (pode.length < ids.length) aviso(`${ids.length - pode.length} ação(ões) não foram excluídas: só quem criou ou o administrador apaga.`);
    if (!pode.length) return false;
    const { error } = await sb.from("sala_guerra").delete().in("id", pode);
    if (error) { aviso(traduzir(error.message)); return false; }
    estado.dados.sg = estado.dados.sg.filter(i => !pode.includes(i.id));
    return true;
  },
  abrir: id => editarAcaoSg(id),
};
/** A coluna AÇÃO foi apagada em alguma linha? */
function sgPlanOqueVazio(porId) { for (const c of porId.values()) if ("oque" in c && !c.oque) return true; return false; }
