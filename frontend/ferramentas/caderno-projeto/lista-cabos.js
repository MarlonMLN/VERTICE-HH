// ------------------------------------------------------------------ Caderno de Projeto: Lista de cabos e Lista de infra (pedido do MARLON, 04/12/2026)
// Duas telas novas na Programação, junto de Projetos e Caderno:
//  - Lista de cabos: os cabos que a obra tem para lançar (cadastro ou planilha). Cada cabo tem dois serviços, Lançamento e
//    Interligação: marca os cabos, escolhe numa lista o serviço de cada um, programa (gera a programação em Excel, no modelo
//    da Programação, pronta para importar) e depois dá baixa no que foi feito.
//  - Lista de infra: o mesmo para eletrodutos, eletrocalhas, leitos, suportes e equipamentos, com os serviços Fabricação de
//    suporte, Montagem de suporte, Montagem da infra e Montagem do equipamento. Os tags marcados no desenho com a ferramenta
//    "Tipo de serviço" do visor (tags-no-pdf.js) entram aqui sozinhos.
// Tabela cabos_itens (backend/supabase/cabos.sql): tipo "cabo" ou "infra", campos em "dados" e, em dados.serv, cada serviço
// com a data programada (prog), a semana e a data da baixa (feito).

const CDP_SERV_CABO = [
  { k: "lanc", nome: "Lançamento", curto: "LÇ", cor: "#1762FD", tipoProg: "ELET. - LANÇ. DE CABO", n3: "LANÇAMENTO DE CABOS" },
  { k: "interl", nome: "Interligação", curto: "IT", cor: "#00A86B", tipoProg: "ELET. - LIGAÇÃO DE CABO", n3: "INTERLIGAÇÃO DE CABOS" }];
const CDP_SERV_INFRA = [
  { k: "fab_sup", nome: "Fabricação de suporte", curto: "FS", cor: "#EF8F00", tipoProg: "ELET. - FABR. SUPORTE", n3: "FABRICAÇÃO DE SUPORTES" },
  { k: "mont_sup", nome: "Montagem de suporte", curto: "MS", cor: "#1762FD", tipoProg: "ELET. - SUPORTE", n3: "MONTAGEM DE SUPORTES" },
  { k: "mont_infra", nome: "Montagem da infra", curto: "MI", cor: "#00A86B", tipoProg: "ELET. - MONT. DE ELETRODUTO", n3: "MONTAGEM DE INFRA (ELETRODUTO / ELETROCALHA / LEITO)" },
  { k: "mont_equip", nome: "Montagem do equipamento", curto: "ME", cor: "#8E44AD", tipoProg: "ELET. - PAINEIS E INST.", n3: "MONTAGEM DE EQUIPAMENTOS" }];
const CDP_TIPOS_INFRA = ["Eletroduto", "Eletrocalha", "Leito", "Perfilado", "Suporte", "Equipamento", "Outro"];
const CDP_DIAS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];

/** Configuração de cada lista: campos, serviços e textos. */
const CDP_LISTAS = {
  cabo: { tela: "cabos", nome: "Lista de cabos", item: "cabo", serv: CDP_SERV_CABO,
    campos: [["tag", "TAG do cabo", "CB-0001"], ["formacao", "Formação / seção", "3x2,5 mm²"], ["origem", "Origem", "CCM-32"], ["destino", "Destino", "M-101"],
      ["comp", "Comprimento (m)", "120", "num"], ["rota", "Rota / infra", "EC-01, ED-25"], ["desenho", "Desenho / lista", "DE-3010"], ["area", "Área", "310"], ["obs", "Observações", ""]],
    import: { tag: ["TAG", "CABO", "N CABO", "NO CABO", "NUMERO", "CIRCUITO", "IDENTIFICACAO"], formacao: ["FORMACAO", "SECAO", "BITOLA", "TIPO", "CABO TIPO", "ESPECIFICACAO"],
      origem: ["ORIGEM", "DE"], destino: ["DESTINO", "PARA"], comp: ["COMPRIMENTO", "COMP", "METROS", "METRAGEM", "QTD", "QUANTIDADE", "COMP M"],
      rota: ["ROTA", "INFRA", "ENCAMINHAMENTO", "ELETROCALHA", "TRAJETO"], desenho: ["DESENHO", "PROJETO", "LISTA", "DOCUMENTO"], area: ["AREA", "LOCAL"], obs: ["OBS", "OBSERVACAO", "OBSERVACOES"],
      lanc: ["LANCADO", "DATA LANCAMENTO", "LANCAMENTO"], interl: ["INTERLIGADO", "DATA INTERLIGACAO", "INTERLIGACAO", "LIGADO"] } },
  infra: { tela: "infra", nome: "Lista de infra", item: "item de infra", serv: CDP_SERV_INFRA,
    campos: [["tag", "TAG", "ED-25"], ["tipo", "Tipo", "", "tipo"], ["desc", "Descrição", "Eletroduto galvanizado 1\""], ["dim", "Dimensão", "1\""],
      ["qtd", "Quantidade", "48", "num"], ["und", "Unidade", "m"], ["qtdSup", "Suportes (pç)", "12", "num"], ["desenho", "Desenho", "DE-3010"], ["area", "Área", "310"], ["obs", "Observações", ""]],
    import: { tag: ["TAG", "ITEM", "IDENTIFICACAO", "NUMERO"], tipo: ["TIPO"], desc: ["DESCRICAO", "DESCRICAO DO ITEM", "MATERIAL"], dim: ["DIMENSAO", "DIAMETRO", "BITOLA", "TAMANHO"],
      qtd: ["QTD", "QUANTIDADE", "COMPRIMENTO", "METROS", "QUANT"], und: ["UND", "UNIDADE", "UN", "UM"], qtdSup: ["SUPORTES", "QTD SUPORTES", "SUPORTE", "QTD SUPORTE"],
      desenho: ["DESENHO", "PROJETO", "DOCUMENTO"], area: ["AREA", "LOCAL"], obs: ["OBS", "OBSERVACAO", "OBSERVACOES"] } }
};

// ---- Registro no menu da Programação (depois de Caderno)
ICONES.cabos = `<svg viewBox="0 0 24 24"><path d="M4 6c4 0 4 4 8 4s4-4 8-4"/><path d="M4 12c4 0 4 4 8 4s4-4 8-4"/><circle cx="4" cy="6" r="1.4"/><circle cx="20" cy="16" r="1.4"/></svg>`;
ICONES.infra = `<svg viewBox="0 0 24 24"><path d="M3 8h18M3 13h18"/><path d="M6 8v5M12 8v5M18 8v5"/><path d="M6 13v7M18 13v7"/></svg>`;
MENU.splice(MENU.findIndex(m => m[0] === "caderno") + 1, 0, ["cabos", "Lista de cabos"], ["infra", "Lista de infra"]);
Object.assign(ROTULO_CURTO, { "Lista de cabos": "Cabos", "Lista de infra": "Infra" });
Object.assign(TELAS, { cabos: () => telaCpLista("cabo"), infra: () => telaCpLista("infra") });
SEM_CLIENTE.add("cabos"); SEM_CLIENTE.add("infra");
{ const f = FERRAMENTAS.find(x => x.k === "programacao"); if (f && !f.telas.includes("cabos")) f.telas.splice(f.telas.indexOf("caderno") + 1, 0, "cabos", "infra"); }
try { PERM_TABELAS.cabos_itens = ["programacao", 3]; } catch (e) {}

// ---- Dados
const cdpTodos = () => estado.dados?.cb || [];
const cdpItens = tipo => cdpTodos().filter(x => x.tipo === tipo);
const cdpAgora = () => new Date().toISOString();
const cdpEu = () => estado.perfil?.nome || estado.perfil?.email || "";
/** Quem cadastra, importa e exclui (acesso total na Programação) e quem programa e dá baixa (lança avanço). */
const cdpPodeEditar = () => !!estado.perfil && nivelFerr("programacao") >= 4 && !ehCliente();
const cdpPodeLancar = () => !!estado.perfil && nivelFerr("programacao") >= 3 && !ehCliente();
const cdpPodeBaixar = () => nivelFerr("programacao") >= 2;
const cdpAvisoBanco = () => estado.dados?.faltaCb ? `<p class="erro cartao">Falta criar a tabela da Lista de cabos e de infra no banco: rode <b>backend/supabase/cabos.sql</b> no SQL Editor do Supabase (e depois o <b>multi-empresa.sql</b>).</p>` : "";
const cdpNum = v => { if (typeof v === "number") return v; const n = lerNumero(String(v ?? "")); return n == null ? null : n; };

async function gravarCb(regs, silencioso) {
  for (let i = 0; i < regs.length; i += 200) {
    const { error } = await sb.from("cabos_itens").upsert(regs.slice(i, i + 200));
    if (error) {
      const falta = /cabos_itens|does not exist|schema cache|relation/i.test(error.message || "");
      aviso(falta ? "Falta criar a tabela da Lista de cabos: rode backend/supabase/cabos.sql no SQL Editor do Supabase." : /row-level security|violates row/i.test(error.message || "") ? "O banco recusou: esta conta não altera a Lista de cabos." : traduzir(error.message));
      if (falta) estado.dados.faltaCb = true;
      if (!silencioso) desenhar(); return false;
    }
  }
  const ids = new Set(regs.map(r => r.id));
  estado.dados.cb = cdpTodos().filter(x => !ids.has(x.id)).concat(regs);
  estado.dados.faltaCb = false;
  if (!silencioso) desenhar();
  return true;
}
async function apagarCb(ids) {
  for (let i = 0; i < ids.length; i += 200) { const { error } = await sb.from("cabos_itens").delete().in("id", ids.slice(i, i + 200)); if (error) { aviso(traduzir(error.message)); return false; } }
  const s = new Set(ids); estado.dados.cb = cdpTodos().filter(x => !s.has(x.id)); return true;
}
const cdpNovoId = tipo => (tipo === "cabo" ? "cb:" : "if:") + crypto.randomUUID();
const cdpPorTag = (tipo, tag) => { const k = cdpK(tag); return k ? cdpItens(tipo).find(x => cdpK(x.dados.tag) === k) : null; };

/** Situação de um serviço do item: feito (baixa), programado, pendente (pedido no desenho, na infra) ou nada. */
function cdpSit(r, k) {
  const s = r.dados.serv?.[k] || {};
  if (s.feito) return { st: "feito", txt: "✔ " + dataBR(s.feito).slice(0, 5), tit: `Baixa em ${dataBR(s.feito)}${s.por ? " por " + s.por : ""}` };
  if (s.prog) return { st: "prog", txt: "📅 " + dataBR(s.prog).slice(0, 5), tit: `Programado para ${dataBR(s.prog)}` };
  if (r.tipo === "cabo" || (r.dados.pedidos || []).includes(k)) return { st: "falta", txt: "a fazer", tit: "Ainda não programado" };
  return { st: "nada", txt: "—", tit: "Sem esse serviço" };
}
const cdpTemServ = (r, k) => r.tipo === "cabo" || (r.dados.pedidos || []).includes(k) || !!r.dados.serv?.[k]?.prog || !!r.dados.serv?.[k]?.feito;

// ---- Tela
function cdpFiltrados(tipo) {
  const f = (estado.cdpF ||= {})[tipo] || {}, q = normItem(f.q || ""), L = CDP_LISTAS[tipo];
  return cdpItens(tipo).filter(r => {
    const d = r.dados;
    if (q && !normItem([d.tag, d.formacao, d.origem, d.destino, d.rota, d.desenho, d.area, d.desc, d.tipo, d.obs].join(" ")).includes(q)) return false;
    if (f.area && normItem(d.area) !== f.area) return false;
    if (f.tipo && d.tipo !== f.tipo) return false;
    if (f.st) { const [k, st] = f.st.split(":"); const s = cdpSit(r, k).st; if (st === "falta" ? s !== "falta" : st === "prog" ? s !== "prog" : s !== "feito") return false; }
    return true;
  }).sort((a, b) => String(a.dados.tag || "").localeCompare(String(b.dados.tag || ""), "pt-BR", { numeric: true }));
}
function telaCpLista(tipo) {
  const L = CDP_LISTAS[tipo], todos = cdpItens(tipo), l = cdpFiltrados(tipo), f = estado.cdpF[tipo] || {}, sel = (estado.cdpSel ||= {})[tipo] ||= new Set();
  [...sel].forEach(id => { if (!todos.some(r => r.id === id)) sel.delete(id); });
  // Resumo: por serviço, quantos têm o serviço, quantos programados e quantos com baixa (cabos também em metros).
  const resumo = L.serv.map(s => {
    const com = todos.filter(r => cdpTemServ(r, s.k)), feitos = com.filter(r => r.dados.serv?.[s.k]?.feito), prog = com.filter(r => !r.dados.serv?.[s.k]?.feito && r.dados.serv?.[s.k]?.prog);
    const m = rs => rs.reduce((t, r) => t + (Number(r.dados.comp) || 0), 0), pct = com.length ? Math.round(feitos.length / com.length * 10000) / 100 : 0;
    return `<div class="cartao cdp-kpi" style="--c:${s.cor}"><span class="cdp-kpi-t">${esc(s.nome)}</span><b>${feitos.length}<small> / ${com.length}</small></b>
      <div class="cdp-barra"><i style="width:${pct}%"></i></div><span class="mudo">${pct}% com baixa · ${prog.length} programado(s)${tipo === "cabo" && m(com) ? ` · ${num(m(feitos), 0)} de ${num(m(com), 0)} m` : ""}</span></div>`;
  }).join("");
  const areas = [...new Set(todos.map(r => normItem(r.dados.area)).filter(Boolean))].sort();
  const opSt = L.serv.flatMap(s => [[`${s.k}:falta`, `${s.nome}: a fazer`], [`${s.k}:prog`, `${s.nome}: programado`], [`${s.k}:feito`, `${s.nome}: com baixa`]]);
  const selF = (k, rot, ops) => `<label>${rot}<select onchange="cdpFiltro('${tipo}','${k}',this.value)"><option value="">Todos</option>${ops.map(([v, t]) => `<option value="${esc(v)}" ${f[k] === v ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  const filtros = `<div class="wla-filtros cartao"><label class="wla-busca">Buscar<input value="${esc(f.q || "")}" placeholder="${tipo === "cabo" ? "TAG, origem, destino, rota" : "TAG, descrição, desenho"}" onchange="cdpFiltro('${tipo}','q',this.value)"></label>
    ${selF("st", "Situação", opSt)}${tipo === "infra" ? selF("tipo", "Tipo", CDP_TIPOS_INFRA.map(t => [t, t])) : ""}${areas.length ? selF("area", "Área", areas.map(a => [a, a])) : ""}<span class="mudo">${l.length} de ${todos.length}</span></div>`;
  const podeE = cdpPodeEditar(), podeL = cdpPodeLancar();
  const marcados = l.filter(r => sel.has(r.id)).length;
  const barraSel = sel.size ? `<div class="cartao cdp-selbar"><b>${sel.size} ${L.item}(s) marcado(s)</b>
      ${podeL ? `<button class="primario" onclick="cdpDialogoProgramar('${tipo}')">📅 Programar</button><button class="bt-sec" onclick="cdpDialogoBaixa('${tipo}')">✔ Dar baixa</button><button class="bt-sec" onclick="cdpDialogoDesfazer('${tipo}')">↶ Desfazer baixa / programação</button>` : ""}
      ${podeE ? `<button class="bt-sec" onclick="cdpExcluirSel('${tipo}')">🗑️ Excluir</button>` : ""}<button class="link" onclick="estado.cdpSel['${tipo}'].clear();desenhar()">Desmarcar</button></div>` : "";
  const cabC = tipo === "cabo" ? ["TAG", "Formação", "Origem", "Destino", "Comp. (m)", "Rota / infra", "Desenho", "Área"] : ["TAG", "Tipo", "Descrição", "Dimensão", "Qtd.", "Und", "Suportes", "Desenho", "Área"];
  const celulas = r => { const d = r.dados, des = d.desenho ? `<button class="link" title="Abrir o desenho e achar o tag" onclick="cdpAbrirDesenho('${esc(r.id)}')">${esc(d.desenho)}</button>` : "";
    return tipo === "cabo" ? [`<b>${esc(d.tag || "")}</b>`, esc(d.formacao || ""), esc(d.origem || ""), esc(d.destino || ""), `<span class="num">${d.comp != null && d.comp !== "" ? num(d.comp, 1) : ""}</span>`, esc(d.rota || ""), des, esc(d.area || "")]
      : [`<b>${esc(d.tag || "")}</b>${d.origem === "desenho" ? ` <span title="Veio do desenho (Tipo de serviço)">📄</span>` : ""}`, esc(d.tipo || ""), esc(d.desc || ""), esc(d.dim || ""), `<span class="num">${d.qtd != null && d.qtd !== "" ? num(d.qtd, 1) : ""}</span>`, esc(d.und || ""), `<span class="num">${d.qtdSup || ""}</span>`, des, esc(d.area || "")]; };
  const linha = r => `<tr class="${sel.has(r.id) ? "cdp-sel" : ""}"><td class="cdp-chk"><input type="checkbox" ${sel.has(r.id) ? "checked" : ""} onchange="cdpMarcar('${tipo}','${esc(r.id)}',this.checked)" aria-label="Marcar"></td>
    ${celulas(r).map((c, i) => `<td class="${i === 0 ? "cdp-tag" : ""}">${c}</td>`).join("")}
    ${L.serv.map(s => { const x = cdpSit(r, s.k); return `<td class="cdp-st-td"><span class="cdp-st cdp-${x.st}" style="--c:${s.cor}" title="${esc(x.tit)}">${x.txt}</span></td>`; }).join("")}
    <td class="wla-bts">${podeE ? `<button class="bt-ic" title="Editar" onclick="cdpDialogoItem('${tipo}','${esc(r.id)}')">✏️</button>` : ""}${r.dados.desenho ? `<button class="bt-ic" title="Abrir o desenho e achar o tag" onclick="cdpAbrirDesenho('${esc(r.id)}')">🔎</button>` : ""}</td></tr>`;
  const tabela = `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab cdp-tab"><thead><tr>
      <th class="cdp-chk"><input type="checkbox" ${l.length && marcados === l.length ? "checked" : ""} onchange="cdpMarcarTodos('${tipo}',this.checked)" title="Marcar todos os da lista" aria-label="Marcar todos"></th>
      ${cabC.map(c => `<th>${c}</th>`).join("")}${L.serv.map(s => `<th class="cdp-st-th" style="--c:${s.cor}" title="${esc(s.nome)}">${esc(s.nome)}</th>`).join("")}<th></th></tr></thead>
    <tbody>${l.map(linha).join("") || `<tr><td colspan="${cabC.length + L.serv.length + 2}" class="mudo">${todos.length ? "Nada com esse filtro." : tipo === "cabo"
      ? "Nenhum cabo ainda. Use <b>＋ Novo cabo</b> ou <b>📥 Importar Excel</b> (baixe o modelo em <b>⬇️ Modelo</b>)."
      : "Nenhum item ainda. Use <b>＋ Novo item</b>, <b>📥 Importar Excel</b>, ou abra um desenho no Caderno e use a ferramenta <b>Tipo de serviço</b> (S) clicando nos tags."}</td></tr>`}</tbody></table></div></div>`;
  const acoes = `${podeE ? `<button class="primario" onclick="cdpDialogoItem('${tipo}')">＋ ${tipo === "cabo" ? "Novo cabo" : "Novo item"}</button><button class="bt-sec" onclick="cdpImportar('${tipo}')">📥 Importar Excel</button>` : ""}
    <button class="bt-sec" onclick="cdpBaixarModelo('${tipo}')">⬇️ Modelo</button>${cdpPodeBaixar() ? `<button class="bt-sec" onclick="cdpExportar('${tipo}')">📤 Exportar Excel</button>` : ""}`;
  const sub = tipo === "cabo" ? "Cabos para lançar e interligar. Marque os cabos, escolha o serviço, programe (gera a programação em Excel) e dê baixa no que foi feito."
    : "Eletrodutos, eletrocalhas, suportes e equipamentos. Os tags marcados no desenho com a ferramenta Tipo de serviço (S) entram aqui.";
  return { titulo: L.nome, sub, acoes, html: cdpAvisoBanco() + `<div class="cdp-kpis">${resumo}</div>${filtros}${barraSel}${tabela}` };
}
function cdpFiltro(tipo, k, v) { ((estado.cdpF ||= {})[tipo] ||= {})[k] = k === "area" ? normItem(v) : v; desenhar(); }
function cdpMarcar(tipo, id, on) { const s = ((estado.cdpSel ||= {})[tipo] ||= new Set()); on ? s.add(id) : s.delete(id); desenhar(); }
function cdpMarcarTodos(tipo, on) { const s = ((estado.cdpSel ||= {})[tipo] ||= new Set()); cdpFiltrados(tipo).forEach(r => on ? s.add(r.id) : s.delete(r.id)); desenhar(); }
const cdpSelecionados = tipo => cdpItens(tipo).filter(r => estado.cdpSel?.[tipo]?.has(r.id)).sort((a, b) => String(a.dados.tag || "").localeCompare(String(b.dados.tag || ""), "pt-BR", { numeric: true }));

// ---- Cadastro
function cdpDialogoItem(tipo, id) {
  const L = CDP_LISTAS[tipo], r = id ? cdpTodos().find(x => x.id === id) : null, d = r?.dados || {};
  const campo = ([k, rot, ex, t]) => t === "tipo"
    ? `<label>${rot}<select id="cdpf_${k}">${CDP_TIPOS_INFRA.map(o => `<option ${d[k] === o ? "selected" : ""}>${o}</option>`).join("")}</select></label>`
    : `<label>${rot}<input id="cdpf_${k}" value="${esc(d[k] ?? "")}" placeholder="${esc(ex ? "Ex.: " + ex : "")}" ${t === "num" ? 'inputmode="decimal"' : ""}></label>`;
  const pedidos = tipo === "infra" ? `<fieldset class="cdp-paleta"><legend>Serviços deste item</legend>${CDP_SERV_INFRA.map(s => `<label class="cdp-chk-l"><input type="checkbox" id="cdpf_p_${s.k}" ${(d.pedidos || []).includes(s.k) ? "checked" : ""}> <i class="cdp-ponto" style="--c:${s.cor}"></i>${esc(s.nome)}</label>`).join("")}</fieldset>` : "";
  dialogo(r ? `${tipo === "cabo" ? "Cabo" : "Item"} ${esc(d.tag || "")}` : tipo === "cabo" ? "Novo cabo" : "Novo item de infra",
    `<fieldset class="cdp-paleta"><legend>Dados</legend><div class="cdp-form">${L.campos.map(campo).join("")}</div></fieldset>${pedidos}`,
    [...(r ? [{ texto: "🗑️ Excluir", classe: "perigo", acao: () => { cdpExcluir(tipo, [r.id]); } }] : []), { texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const nd = { ...d };
      L.campos.forEach(([k, , , t]) => { const v = val("cdpf_" + k).trim(); nd[k] = t === "num" ? (v === "" ? null : cdpNum(v)) : v; });
      if (!nd.tag) { aviso("Preencha o TAG."); return false; }
      const outro = cdpPorTag(tipo, nd.tag); if (outro && outro.id !== r?.id) { aviso(`Já existe ${nd.tag} na lista.`); return false; }
      if (tipo === "infra") nd.pedidos = CDP_SERV_INFRA.filter(s => document.getElementById("cdpf_p_" + s.k)?.checked).map(s => s.k);
      nd.serv = nd.serv || {}; nd.por = nd.por || cdpEu(); nd.em = nd.em || cdpAgora();
      gravarCb([{ id: r?.id || cdpNovoId(tipo), tipo, dados: nd, atualizado_em: cdpAgora() }]);
    } }]);
}
async function cdpExcluir(tipo, ids) {
  if (!ids.length) return;
  if (!confirm(`Excluir ${ids.length === 1 ? "este item" : ids.length + " itens"} da ${CDP_LISTAS[tipo].nome}?`)) return;
  if (await apagarCb(ids)) { ids.forEach(id => estado.cdpSel?.[tipo]?.delete(id)); desenhar(); aviso("Excluído."); }
}
const cdpExcluirSel = tipo => cdpExcluir(tipo, cdpSelecionados(tipo).map(r => r.id));

// ---- Programar (escolhe o serviço de cada item numa lista) e gerar a programação em Excel
function cdpDialogoProgramar(tipo) {
  const L = CDP_LISTAS[tipo], l = cdpSelecionados(tipo); if (!l.length) return aviso("Marque os itens na lista.");
  // Serviço sugerido de cada item: o primeiro que ainda não teve baixa (na infra, entre os pedidos do item).
  const sug = r => (L.serv.find(s => cdpTemServ(r, s.k) && !r.dados.serv?.[s.k]?.feito && !r.dados.serv?.[s.k]?.prog) || L.serv.find(s => cdpTemServ(r, s.k) && !r.dados.serv?.[s.k]?.feito) || L.serv[0]).k;
  const seg = segundaDe(addDias(hoje(), 7)), opServ = k => L.serv.map(s => `<option value="${s.k}" ${s.k === k ? "selected" : ""}>${esc(s.nome)}</option>`).join("");
  const ehDuto = r => tipo === "infra" && cdpObjetoSuporte(r.dados) === "ELETRODUTO";
  // Tipo e ativo escolhidos à mão aqui (pedido do MARLON, 04/12/2026: EC-3388-1.1/2" veio como eletrocalha e é eletroduto).
  let ativos = []; try { ativos = listaCad("ativos"); } catch (e) {}
  const linhas = l.map((r, i) => `<tr id="cdpp_tr${i}"><td class="cdp-chk"><input type="checkbox" id="cdpp_u${i}" title="Escolher para unir"></td><td><b>${esc(r.dados.tag || "")}</b><span id="cdpp_g${i}" class="cdp-grupo"></span><br><small class="mudo">${esc(tipo === "cabo" ? [r.dados.formacao, r.dados.origem && r.dados.destino ? r.dados.origem + " → " + r.dados.destino : ""].filter(Boolean).join(" · ") : r.dados.desc || "")}</small></td>
    ${tipo === "infra" ? `<td><select id="cdpp_tp${i}" title="Tipo do item">${CDP_TIPOS_INFRA.map(o => `<option ${(r.dados.tipo || "") === o ? "selected" : ""}>${o}</option>`).join("")}${r.dados.tipo && !CDP_TIPOS_INFRA.includes(r.dados.tipo) ? `<option selected>${esc(r.dados.tipo)}</option>` : ""}</select></td>` : ""}
    <td><input id="cdpp_at${i}" list="cdpp_ativos" autocomplete="off" value="${esc(r.dados.ativo || "")}" placeholder="${esc(r.dados.tag || "")}" style="width:110px" title="Ativo na programação (vazio = o tag)"></td>
    <td><select id="cdpp_s${i}">${opServ(sug(r))}</select></td><td><input id="cdpp_q${i}" inputmode="decimal" autocomplete="off" value="${esc(String(cdpQtdServ(r, sug(r)).q ?? ""))}" style="width:72px"></td>
    <td><input id="cdpp_el${i}" autocomplete="off" value="${esc(r.dados.el || "")}" placeholder="+12,500" style="width:84px"></td><td><input id="cdpp_ei${i}" autocomplete="off" value="${esc(r.dados.eixo || "")}" placeholder="P9" style="width:64px"></td><td><input id="cdpp_fi${i}" autocomplete="off" value="${esc(r.dados.fila || "")}" placeholder="C" style="width:64px"></td>
    ${tipo === "infra" ? `<td><input id="cdpp_di${i}" autocomplete="off" value="${esc(cdpDiametro(r.dados))}" placeholder='1"' style="width:70px" title="Diâmetro do eletroduto" ${ehDuto(r) ? "" : "hidden"}><span id="cdpp_dx${i}" class="mudo" ${ehDuto(r) ? "hidden" : ""}>—</span></td><td class="cdp-chk"><input type="checkbox" id="cdpp_fs${i}" title="Fabricação de suporte"></td><td class="cdp-chk"><input type="checkbox" id="cdpp_ms${i}" title="Montagem de suporte"></td>
      <td><input id="cdpp_ns${i}" inputmode="numeric" autocomplete="off" value="${cdpSuportes(r, cdpQtdServ(r, sug(r)).q)}" style="width:56px" title="Suportes: 1 por equipamento; infra 1 a cada 2 m (no mínimo 2)"></td>` : ""}</tr>`).join("");
  const todos = (pre, rot, ex) => `<label>${rot} para todos<input autocomplete="off" placeholder="${ex}" oninput="document.querySelectorAll('[id^=${pre}]').forEach(x=>x.value=this.value)"></label>`;
  dialogo(`Programar ${l.length} ${L.item}(s)`, `
    <fieldset class="cdp-paleta"><legend>Serviço de cada ${L.item}</legend>
      <div class="cdp-form"><label>Serviço para todos<select onchange="if(this.value)document.querySelectorAll('[id^=cdpp_s]').forEach(s=>{s.value=this.value;s.dispatchEvent(new Event('change'))})"><option value="">—</option>${opServ("")}</select></label>
        ${todos("cdpp_at", "Ativo", "TR-01")}${todos("cdpp_el", "Elevação", "+12,500")}${todos("cdpp_ei", "Eixo", "P9")}${todos("cdpp_fi", "Fila", "C")}</div>
      ${tipo === "infra" ? `<div class="cdp-form"><label class="cdp-chk-l"><input type="checkbox" onchange="document.querySelectorAll('[id^=cdpp_fs]').forEach(x=>x.checked=this.checked)"> Fabricação de suporte em todos</label>
        <label class="cdp-chk-l"><input type="checkbox" onchange="document.querySelectorAll('[id^=cdpp_ms]').forEach(x=>x.checked=this.checked)"> Montagem de suporte em todos</label></div>` : ""}
      <div class="cdp-unir"><button type="button" class="bt-sec" onclick="cdpUnirLinhas()">🔗 Unir selecionadas</button><button type="button" class="bt-txt" onclick="cdpSepararLinhas()">Separar selecionadas</button>
        <span class="mudo">Linhas unidas viram uma atividade só na programação, com os tags juntos (ex.: EC-3344, EC-3345) e as quantidades somadas.</span></div>
      <div class="cdp-prog-lista"><table class="wla-tab"><thead><tr><th class="cdp-chk"><input type="checkbox" title="Escolher todas" onchange="document.querySelectorAll('[id^=cdpp_u]').forEach(x=>x.checked=this.checked)"></th><th>TAG</th>${tipo === "infra" ? "<th>Tipo</th>" : ""}<th>Ativo</th><th>Serviço</th><th>Quant.</th><th>Elevação</th><th>Eixo</th><th>Fila</th>${tipo === "infra" ? `<th title="Diâmetro (eletroduto)">Diâmetro</th><th title="Fabricação de suporte">Fab. sup.</th><th title="Montagem de suporte">Mont. sup.</th><th>Suportes</th>` : ""}</tr></thead><tbody>${linhas}</tbody></table><datalist id="cdpp_ativos">${ativos.map(a => `<option value="${esc(a)}">`).join("")}</datalist></div>
      ${tipo === "infra" ? `<p class="mudo" style="font-size:12.5px;margin:6px 0 0">Suportes: 1 por equipamento; eletroduto, eletrocalha e leito, 1 a cada 2 m (menos de 2 m: sempre 2).</p>` : ""}</fieldset>
    <fieldset class="cdp-paleta"><legend>Quando</legend><div class="cdp-form">
      <label>Semana (segunda-feira)<input type="date" id="cdpp_sem" value="${seg}"></label>
      <div class="cdp-dias"><span>Dias</span>${CDP_DIAS.map((d, i) => `<label class="cdp-chk-l"><input type="checkbox" id="cdpp_d${i}" ${i === 0 ? "checked" : ""}> ${d}</label>`).join("")}</div></div>
      <p class="mudo" style="font-size:12.5px;margin:6px 0 0">A quantidade de cada ${L.item} é dividida entre os dias marcados.</p></fieldset>
    <fieldset class="cdp-paleta"><legend>Resumos da programação (N2 e N3)</legend><div class="cdp-form">
      <label>Supervisor (N2)<input id="cdpp_sup" autocomplete="off" placeholder="Ex.: EDMILSON" value="${esc(estado.cdpUltSup || "")}"></label>
      <label>Encarregado (N3)<input id="cdpp_enc" autocomplete="off" placeholder="Ex.: ISRAEL" value="${esc(estado.cdpUltEnc || "")}"></label></div></fieldset>`,
    [{ texto: "Cancelar" }, { texto: "➕ Enviar para a Montagem da programação", classe: "primario", acao: () => {
      const sem = segundaDe(val("cdpp_sem") || seg), dias = CDP_DIAS.map((_, i) => document.getElementById("cdpp_d" + i)?.checked);
      if (!dias.some(Boolean)) { aviso("Marque pelo menos um dia."); return false; }
      // Grupos (Unir selecionadas): mesmo serviço em todas as linhas do grupo; os tags vão juntos na atividade.
      const gr = CDPP.grupo, tagsDe = g => l.filter((_, j) => gr[j] === g).map(r => r.dados.tag).join(", ");
      for (const g of new Set(gr.filter(Boolean))) { const ks = new Set(l.map((_, j) => gr[j] === g ? val("cdpp_s" + j) : null).filter(Boolean)); if (ks.size > 1) { aviso(`As linhas unidas (${tagsDe(g)}) precisam ter o mesmo serviço.`); return false; } }
      const esc0 = l.flatMap((r, i) => { const loc = { el: val("cdpp_el" + i).trim(), eixo: val("cdpp_ei" + i).trim(), fila: val("cdpp_fi" + i).trim(), tipoItem: document.getElementById("cdpp_tp" + i) ? val("cdpp_tp" + i) : null, ativo: val("cdpp_at" + i).trim(),
          diam: document.getElementById("cdpp_tp" + i) && cdpObjetoSuporte({ tipo: val("cdpp_tp" + i) }) === "ELETRODUTO" ? val("cdpp_di" + i).trim() : null,
          ...(gr[i] ? { grupo: gr[i], tags: tagsDe(gr[i]) } : {}) }, k = val("cdpp_s" + i);
        const ns = Math.max(1, Math.round(cdpNum(val("cdpp_ns" + i)) || 0)) || null, chk = id => !!document.getElementById(id + i)?.checked;
        const out = [{ r, k, q: cdpNum(val("cdpp_q" + i)), ...loc }];
        // Suportes marcados entram como atividades próprias (a não ser que o serviço escolhido já seja o próprio suporte).
        if (chk("cdpp_fs") && k !== "fab_sup") out.push({ r, k: "fab_sup", q: ns, ...loc });
        if (chk("cdpp_ms") && k !== "mont_sup") out.push({ r, k: "mont_sup", q: ns, ...loc });
        return out; });
      estado.cdpUltSup = val("cdpp_sup").trim(); estado.cdpUltEnc = val("cdpp_enc").trim();
      cdpParaMontagem(tipo, esc0, sem, dias, estado.cdpUltSup, estado.cdpUltEnc);
    } }]);
  document.getElementById("dlg")?.classList.add("largo", "cdp-prog-dlg");
  CDPP.l = l; CDPP.grupo = l.map(() => null);
  // Trocar o serviço de um item atualiza a quantidade sugerida (metros no lançamento, 1 na interligação…).
  l.forEach((r, i) => { const s = document.getElementById("cdpp_s" + i), q = document.getElementById("cdpp_q" + i), ns = document.getElementById("cdpp_ns" + i);
    const sup = () => { if (ns && !["fab_sup", "mont_sup"].includes(s.value)) ns.value = cdpSuportes(r, cdpNum(q?.value)); };
    if (s) s.onchange = () => { if (q) q.value = cdpQtdServ(r, s.value).q ?? ""; sup(); };
    if (q) q.oninput = sup;
    // Trocar o tipo: mostra o diâmetro só no eletroduto e refaz a conta de suportes (equipamento = 1).
    const tp = document.getElementById("cdpp_tp" + i);
    if (tp) tp.onchange = () => { const duto = cdpObjetoSuporte({ tipo: tp.value }) === "ELETRODUTO";
      document.getElementById("cdpp_di" + i).hidden = !duto; document.getElementById("cdpp_dx" + i).hidden = duto;
      if (duto && !val("cdpp_di" + i)) document.getElementById("cdpp_di" + i).value = cdpDiametro({ tag: r.dados.tag });
      if (ns && !["fab_sup", "mont_sup"].includes(s.value)) ns.value = cdpSuportes({ ...r, dados: { ...r.dados, tipo: tp.value, desc: "" } }, cdpNum(q?.value)); };
  });
}
// ---- Unir linhas no Programar (pedido do MARLON, 04/12/2026): "unir linhas selecionadas e o sistema juntar os tags,
// tipo EC-3344, EC-3345". Cada item continua com o seu serviço programado; na montagem e na Programação viram uma linha só.
const CDPP = { l: [], grupo: [] };
const cdpLinhasEscolhidas = () => CDPP.l.map((_, i) => i).filter(i => document.getElementById("cdpp_u" + i)?.checked);
function cdpUnirLinhas() {
  const ix = cdpLinhasEscolhidas(); if (ix.length < 2) return aviso("Marque pelo menos 2 linhas (primeira coluna) para unir.");
  // Se alguma já estava num grupo, o grupo inteiro entra junto.
  const velhos = new Set(ix.map(i => CDPP.grupo[i]).filter(Boolean)), g = "g" + Math.random().toString(36).slice(2, 8);
  CDPP.grupo = CDPP.grupo.map((x, i) => ix.includes(i) || (x && velhos.has(x)) ? g : x);
  // O serviço da primeira vale para todas.
  const s0 = val("cdpp_s" + ix[0]);
  CDPP.grupo.forEach((x, i) => { if (x === g) { const s = document.getElementById("cdpp_s" + i); if (s && s.value !== s0) { s.value = s0; s.dispatchEvent(new Event("change")); } } });
  cdpMostrarGrupos(); ix.forEach(i => { document.getElementById("cdpp_u" + i).checked = false; });
}
function cdpSepararLinhas() {
  const ix = cdpLinhasEscolhidas(); if (!ix.length) return aviso("Marque as linhas (primeira coluna) que vão sair do grupo.");
  ix.forEach(i => { CDPP.grupo[i] = null; document.getElementById("cdpp_u" + i).checked = false; });
  // Grupo que ficou com uma linha só deixa de ser grupo.
  const n = {}; CDPP.grupo.forEach(x => { if (x) n[x] = (n[x] || 0) + 1; }); CDPP.grupo = CDPP.grupo.map(x => x && n[x] > 1 ? x : null);
  cdpMostrarGrupos();
}
function cdpMostrarGrupos() {
  const nums = [...new Set(CDPP.grupo.filter(Boolean))];
  CDPP.l.forEach((r, i) => {
    const g = CDPP.grupo[i], el = document.getElementById("cdpp_g" + i), tr = document.getElementById("cdpp_tr" + i);
    const tags = g ? CDPP.l.filter((_, j) => CDPP.grupo[j] === g).map(x => x.dados.tag).join(", ") : "";
    if (el) el.innerHTML = g ? ` <span class="cdp-grupo-et" title="${esc(tags)}">🔗 ${nums.indexOf(g) + 1}</span>` : "";
    if (tr) { tr.classList.toggle("cdp-unida", !!g); tr.title = g ? "Unida com: " + tags : ""; tr.style.setProperty("--g", g ? ["#1762FD", "#E53935", "#2E7D32", "#8E24AA", "#EF6C00"][nums.indexOf(g) % 5] : ""); }
  });
}
/** Diâmetro do eletroduto: a dimensão cadastrada ou o que vem no fim do tag (ex.: EC-3343-1.1/2" → 1.1/2"). */
function cdpDiametro(d) {
  if (d.dim) return String(d.dim);
  const m = String(d.tag || "").match(/-\s*(\d+(?:[.,]\d+)?(?:\/\d+)?\s*(?:"|”|''|POL)?)\s*$/i);
  return m && /["”']|\/|POL/i.test(m[1]) ? m[1].trim() : "";
}
/**
 * Descrição da atividade de infra: serviço - TAG - descrição/dimensão e, se houver, elevação, eixo e fila. O tipo do item
 * (Eletroduto, Equipamento…) não entra: "Montagem do equipamento" saía com "Eletroduto" no fim (MARLON, 04/12/2026).
 */
function cdpAtvInfra(s, d, m = {}) {
  const loc = [m.el ?? d.el ? `EL. ${m.el ?? d.el}` : "", m.eixo ?? d.eixo ? `EIXO ${m.eixo ?? d.eixo}` : "", m.fila ?? d.fila ? `FILA ${m.fila ?? d.fila}` : ""].filter(Boolean).join(" ");
  // Suportes no modelo fixo do MARLON (04/12/2026): "FABRICACAO DE SUPORTE PARA ELETRODUTO XX-XXXX EL. XXX,XXX EIXO X FILA X".
  const ob = cdpObjetoSuporte(d), sem = x => String(x || "").replace(/\s/g, "").toUpperCase();
  // Diâmetro que já está no tag (EC-3388-1.1/2") não se repete.
  const dm = ob === "ELETRODUTO" && d.dim && !sem(d.tag).endsWith(sem(d.dim)) ? ` Ø ${d.dim}` : "";
  if (s.k === "fab_sup" || s.k === "mont_sup") return `${s.k === "fab_sup" ? "FABRICACAO" : "MONTAGEM"} DE SUPORTE PARA ${ob} ${d.tag}${dm}${loc ? " " + loc : ""}`;
  if (dm) return `${s.nome.toUpperCase()} - ${d.tag}${d.desc ? " - " + d.desc : ""}${dm}${loc ? " " + loc : ""}`;
  return `${s.nome.toUpperCase()} - ${d.tag}${d.desc ? " - " + d.desc : ""}${d.dim && !sem(d.tag).endsWith(sem(d.dim)) ? " " + d.dim : ""}${loc ? " " + loc : ""}`;
}
/** O que o suporte segura: eletroduto, eletrocalha, leito ou perfilado; equipamento (e o resto) é painel. */
function cdpObjetoSuporte(d) {
  // O tipo escolhido manda; a descrição só vale quando o tipo não diz (ex.: "Outro").
  const de = t => /calha/i.test(t) ? "ELETROCALHA" : /leito/i.test(t) ? "LEITO" : /perfil/i.test(t) ? "PERFILADO" : /eletrodut/i.test(t) ? "ELETRODUTO" : /equip|painel/i.test(t) ? "PAINEL" : "";
  return de(String(d.tipo || "")) || de(String(d.desc || "")) || "PAINEL";
}
/** Quantidade de suportes: 1 por equipamento; infra, 1 a cada 2 m, e no mínimo 2 (infra menor que 2 m leva sempre 2). */
function cdpSuportes(r, metros) {
  if (cdpObjetoSuporte(r.dados) === "PAINEL") return 1;
  const m = Number(metros ?? r.dados.qtd) || 0;
  return Math.max(2, Math.ceil(m / 2));
}
/** Quantidade e unidade de um serviço do item, para a programação. */
function cdpQtdServ(r, k) {
  const d = r.dados;
  if (r.tipo === "cabo") return k === "lanc" ? { q: Number(d.comp) || null, und: "M" } : { q: 1, und: "UN" };
  if (k === "fab_sup" || k === "mont_sup") return { q: Number(d.qtdSup) || cdpSuportes(r), und: "PÇ" };
  if (k === "mont_infra") return { q: Number(d.qtd) || null, und: String(d.und || "M").toUpperCase() };
  return { q: 1, und: "UN" };
}

// ---- Baixa
function cdpDialogoBaixa(tipo) {
  const L = CDP_LISTAS[tipo], l = cdpSelecionados(tipo); if (!l.length) return aviso("Marque os itens na lista.");
  const sug = (L.serv.find(s => l.some(r => r.dados.serv?.[s.k]?.prog && !r.dados.serv?.[s.k]?.feito)) || L.serv[0]).k;
  dialogo(`Dar baixa em ${l.length} ${L.item}(s)`, `<fieldset class="cdp-paleta"><legend>Baixa</legend><div class="cdp-form">
      <label>Serviço feito<select id="cdpb_s">${L.serv.map(s => `<option value="${s.k}" ${s.k === sug ? "selected" : ""}>${esc(s.nome)}</option>`).join("")}</select></label>
      <label>Data<input type="date" id="cdpb_d" value="${hoje()}"></label></div>
      <p class="mudo" style="font-size:12.5px;margin:6px 0 0">${l.slice(0, 12).map(r => esc(r.dados.tag)).join(", ")}${l.length > 12 ? "…" : ""}</p></fieldset>`,
    [{ texto: "Cancelar" }, { texto: "✔ Dar baixa", classe: "primario", acao: () => {
      const k = val("cdpb_s"), dia = val("cdpb_d") || hoje(), em = cdpAgora();
      const regs = l.map(r => ({ ...r, atualizado_em: em, dados: { ...r.dados, serv: { ...(r.dados.serv || {}), [k]: { ...(r.dados.serv?.[k] || {}), feito: dia, por: cdpEu() } },
        pedidos: tipo === "infra" ? [...new Set([...(r.dados.pedidos || []), k])] : r.dados.pedidos } }));
      gravarCb(regs, true).then(ok => { if (ok) { estado.cdpSel[tipo].clear(); desenhar(); aviso(`Baixa de ${L.serv.find(s => s.k === k).nome} em ${regs.length} item(ns).`); } });
    } }]);
}
function cdpDialogoDesfazer(tipo) {
  const L = CDP_LISTAS[tipo], l = cdpSelecionados(tipo); if (!l.length) return;
  dialogo("Desfazer", `<fieldset class="cdp-paleta"><legend>O que desfazer nos ${l.length} item(ns) marcados</legend><div class="cdp-form">
      <label>Serviço<select id="cdpu_s">${L.serv.map(s => `<option value="${s.k}">${esc(s.nome)}</option>`).join("")}</select></label>
      <label>Desfazer<select id="cdpu_o"><option value="feito">Só a baixa</option><option value="tudo">A baixa e a programação</option></select></label></div></fieldset>`,
    [{ texto: "Cancelar" }, { texto: "↶ Desfazer", classe: "primario", acao: () => {
      const k = val("cdpu_s"), tudo = val("cdpu_o") === "tudo", em = cdpAgora();
      const regs = l.map(r => { const s = { ...(r.dados.serv?.[k] || {}) }; delete s.feito; delete s.por; if (tudo) { delete s.prog; delete s.semana; delete s.progPor; }
        return { ...r, atualizado_em: em, dados: { ...r.dados, serv: { ...(r.dados.serv || {}), [k]: s } } }; });
      gravarCb(regs, true).then(ok => { if (ok) { estado.cdpSel[tipo].clear(); desenhar(); aviso("Desfeito."); } });
    } }]);
}

// ---- Importar, modelo e exportar
function cdpBaixarModelo(tipo) {
  if (!window.XLSX) return aviso("A biblioteca do Excel ainda está carregando. Tente de novo em alguns segundos.");
  const L = CDP_LISTAS[tipo], cab = L.campos.map(c => c[1].toUpperCase());
  const ex = tipo === "cabo" ? [["CB-0001", "3x2,5 mm²", "CCM-32", "M-101", 120, "EC-01, ED-25", "DE-3010", "310", ""], ["CB-0002", "4x16 mm²", "QDF-01", "PN-32", 85, "EC-01", "DE-3010", "310", ""]]
    : [["ED-25", "Eletroduto", "Eletroduto galvanizado", "1\"", 48, "m", 12, "DE-3010", "310", ""], ["EC-01", "Eletrocalha", "Eletrocalha perfurada", "300x100", 60, "m", 20, "DE-3010", "310", ""]];
  const ws = XLSX.utils.aoa_to_sheet([cab, ...ex]); ws["!cols"] = cab.map(() => ({ wch: 18 }));
  cab.forEach((_, c) => { const cel = ws[XLSX.utils.encode_cell({ r: 0, c })]; if (cel) cel.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "1F2A44" } } }; });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, tipo === "cabo" ? "CABOS" : "INFRA");
  XLSX.writeFile(wb, `Modelo-${tipo === "cabo" ? "lista-de-cabos" : "lista-de-infra"}-VERTICE.xlsx`);
}
function cdpImportar(tipo) {
  if (!window.XLSX) return aviso("A biblioteca do Excel ainda está carregando. Tente de novo em alguns segundos.");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xls,.csv";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
      let lidos = [];
      for (const nome of wb.SheetNames) { lidos = cdpLerPlanilha(tipo, XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: "" })); if (lidos.length) break; }
      if (!lidos.length) return aviso(`Não achei a coluna TAG${tipo === "cabo" ? " (ou CABO)" : ""} na planilha. Use o modelo (⬇️ Modelo).`);
      const novos = lidos.filter(x => !cdpPorTag(tipo, x.tag)).length;
      dialogo("Importar " + CDP_LISTAS[tipo].nome, `<p style="margin-top:0"><b>${lidos.length}</b> ${CDP_LISTAS[tipo].item}(s) na planilha <b>${esc(f.name)}</b>: <b>${novos}</b> novo(s) e <b>${lidos.length - novos}</b> que já existem (os dados serão atualizados; programação e baixas ficam).</p>`,
        [{ texto: "Cancelar" }, { texto: "Importar", classe: "primario", acao: () => { cdpGravarImportados(tipo, lidos); } }]);
    } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}
function cdpLerPlanilha(tipo, pl) {
  const L = CDP_LISTAS[tipo], nc = s => normItem(String(s ?? "")).replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const iCab = pl.slice(0, 30).findIndex(l => l.some(c => L.import.tag.includes(nc(c))));
  if (iCab < 0) return [];
  const cab = pl[iCab].map(nc), col = {};
  Object.entries(L.import).forEach(([k, nomes]) => { for (const n of nomes) { const i = cab.findIndex((c, j) => c === n && !Object.values(col).includes(j)); if (i >= 0) { col[k] = i; break; } } });
  const out = [];
  for (let i = iCab + 1; i < pl.length; i++) {
    const l = pl[i], v = k => col[k] == null ? "" : l[col[k]];
    const tag = String(v("tag") ?? "").trim(); if (!tag) continue;
    const d = { tag };
    L.campos.forEach(([k, , , t]) => { if (k === "tag" || col[k] == null) return; const x = v(k); d[k] = t === "num" ? cdpNum(x) : String(x ?? "").trim(); });
    if (tipo === "infra" && d.tipo) d.tipo = CDP_TIPOS_INFRA.find(t => normItem(t) === normItem(d.tipo)) || (/ELETRODUT/.test(normItem(d.tipo)) ? "Eletroduto" : /CALHA/.test(normItem(d.tipo)) ? "Eletrocalha" : /LEITO/.test(normItem(d.tipo)) ? "Leito" : /SUPORT/.test(normItem(d.tipo)) ? "Suporte" : d.tipo);
    // Colunas com a data (ou "OK"/"X") do lançamento e da interligação: entram como baixa.
    const baixa = {}; ["lanc", "interl"].forEach(k => { const x = v(k); if (x === "" || x == null) return;
      const dt = x instanceof Date ? x.toISOString().slice(0, 10) : isoDeData(x, hoje()); if (dt || /^(OK|X|SIM|S)$/i.test(String(x).trim())) baixa[k] = { feito: dt || hoje(), por: cdpEu() }; });
    out.push({ ...d, _baixa: baixa });
  }
  return out;
}
async function cdpGravarImportados(tipo, lidos) {
  const em = cdpAgora(), regs = lidos.map(x => {
    const { _baixa, ...d } = x, ant = cdpPorTag(tipo, d.tag);
    const serv = { ...(ant?.dados.serv || {}) }; Object.entries(_baixa || {}).forEach(([k, b]) => { if (!serv[k]?.feito) serv[k] = { ...(serv[k] || {}), ...b }; });
    return { id: ant?.id || cdpNovoId(tipo), tipo, atualizado_em: em, dados: { ...(ant?.dados || { por: cdpEu(), em, pedidos: [] }), ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== "" && v != null)), serv } };
  });
  if (await gravarCb(regs)) aviso(`${regs.length} ${CDP_LISTAS[tipo].item}(s) importado(s).`);
}
function cdpExportar(tipo) {
  if (!window.XLSX) return aviso("A biblioteca do Excel ainda está carregando. Tente de novo em alguns segundos.");
  const L = CDP_LISTAS[tipo], l = cdpFiltrados(tipo);
  const cab = [...L.campos.map(c => c[1]), ...L.serv.flatMap(s => [s.nome + " - programado", s.nome + " - baixa"])];
  const linhas = l.map(r => [...L.campos.map(([k]) => r.dados[k] ?? ""), ...L.serv.flatMap(s => { const x = r.dados.serv?.[s.k] || {}; return cdpTemServ(r, s.k) ? [x.prog ? dataBR(x.prog) : "", x.feito ? dataBR(x.feito) : ""] : ["—", "—"]; })]);
  const ws = XLSX.utils.aoa_to_sheet([cab, ...linhas]); ws["!cols"] = cab.map(() => ({ wch: 16 }));
  cab.forEach((_, c) => { const cel = ws[XLSX.utils.encode_cell({ r: 0, c })]; if (cel) cel.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "1F2A44" } }, alignment: { wrapText: true } }; });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, tipo === "cabo" ? "CABOS" : "INFRA");
  XLSX.writeFile(wb, `${tipo === "cabo" ? "Lista-de-cabos" : "Lista-de-infra"}-${hoje()}.xlsx`);
}

// ---- Ligação com o desenho
/** Abre o desenho do item (Projetos, revisão mais nova) e já procura o tag nele. */
async function cdpAbrirDesenho(id) {
  const r = cdpTodos().find(x => x.id === id); if (!r?.dados.desenho) return;
  const g = acharDocDoDesenho(r.dados.desenho); if (!g) return avisoDesenhoNaoEncontrado(r.dados.desenho);
  await marcarProjeto(g);
  if (document.getElementById("medv")?.open && MV.doc) { const i = document.getElementById("cdpTag"); if (i) i.value = r.dados.tag || ""; cdpAcharTag(r.dados.tag); }
}
/** Tag com serviço marcado no desenho (ferramenta S do visor): entra ou é atualizado na Lista de infra. */
async function cdpInfraDoDesenho(s, adicionou, tirou) {
  if (!cdpPodeLancar() || estado.dados?.faltaCb) return;
  const ant = cdpPorTag("infra", s.tag), desenho = MV.fonte?.codigo || String(MV.fonte?.nome || "").split(" · ")[0];
  let pedidos = new Set(ant?.dados.pedidos || []);
  if (adicionou) (s.serv || []).forEach(k => pedidos.add(k));
  if (tirou && !ant?.dados.serv?.[tirou]?.prog && !ant?.dados.serv?.[tirou]?.feito) pedidos.delete(tirou);
  if (!ant && !adicionou) return;
  const tipoG = /^(ED|EL|ELD)\b|ELETRODUT/i.test(s.tag) ? "Eletroduto" : /^(EC|ELC)\b|CALHA/i.test(s.tag) ? "Eletrocalha" : /^(LT|LE|LC)\b|LEITO/i.test(s.tag) ? "Leito" : /^(SP|SU|SUP)\b/i.test(s.tag) ? "Suporte" : "Equipamento";
  const dados = { ...(ant?.dados || { tag: s.tag, tipo: tipoG, origem: "desenho", por: cdpEu(), em: cdpAgora(), serv: {} }), pedidos: CDP_SERV_INFRA.map(x => x.k).filter(k => pedidos.has(k)) };
  if (!dados.desenho && desenho) dados.desenho = desenho;
  const ok = await gravarCb([{ id: ant?.id || cdpNovoId("infra"), tipo: "infra", atualizado_em: cdpAgora(), dados }], true);
  if (ok && adicionou) aviso(`${s.tag}: ${(s.serv || []).map(k => cdpServ(k)?.nome).join(", ")} · na Lista de infra.`);
}

/** Modo demonstração: alguns cabos e itens de infra. */
function cbDemo(agora) {
  const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const cabo = (tag, formacao, origem, destino, comp, serv) => ({ id: "cb:demo-" + tag, tipo: "cabo", autor: "demo-tecnico", atualizado_em: agora, dados: { tag, formacao, origem, destino, comp, rota: "EC-01", desenho: "DE-3010", area: "310", serv } });
  return [cabo("CB-0001", "3x2,5 mm²", "CCM-32", "M-101", 120, { lanc: { prog: d(-3), feito: d(-2), por: "Técnica Bruna (demonstração)" } }),
    cabo("CB-0002", "4x16 mm²", "QDF-01", "PN-32", 85, { lanc: { prog: d(1) } }), cabo("CB-0003", "2x1,5 mm²", "PN-32", "BT-01", 40, {}), cabo("CB-0004", "3x6 mm²", "CCM-32", "M-102", 96, {}),
    { id: "if:demo-ED-25", tipo: "infra", autor: "demo-tecnico", atualizado_em: agora, dados: { tag: "ED-25", tipo: "Eletroduto", desc: "Eletroduto galvanizado", dim: "1\"", qtd: 48, und: "m", qtdSup: 12, desenho: "DE-3010", area: "310", pedidos: ["fab_sup", "mont_sup", "mont_infra"], serv: { fab_sup: { feito: d(-4) } } } },
    { id: "if:demo-M-101", tipo: "infra", autor: "demo-tecnico", atualizado_em: agora, dados: { tag: "M-101", tipo: "Equipamento", desc: "Motor do transportador", desenho: "DE-3010", area: "310", pedidos: ["mont_equip"], serv: {}, origem: "desenho" } }];
}
