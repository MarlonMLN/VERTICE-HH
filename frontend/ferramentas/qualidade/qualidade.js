// ------------------------------------------------------------------ Qualidade (pedido do MARLON, 22/11/2026)
/**
 * Gestão da qualidade da obra, seguindo o "Controlar a Qualidade" do PMBOK: cada inspeção (SIT) e cada não
 * conformidade (RNC) tem responsável, prazo, status, evidências e histórico; a RNC só encerra com causa, ação
 * corretiva, evidência de conclusão e verificação de eficácia. Telas:
 *   Controle de SIT: Solicitações de Inspeção (SIT).
 *   Controle de RNC: Relatórios de Não Conformidade (podem nascer de uma SIT reprovada).
 *   Relatórios da Qualidade: relatório fotográfico em PDF a partir das SITs e RNCs escolhidas.
 * Banco: tabela qual_itens e pasta de arquivos "qualidade" (backend/supabase/qualidade.sql). Excluir manda para a
 * lixeira; o banco guarda a versão anterior de cada alteração (historico_registros). Os dados só são buscados quando
 * a ferramenta abre.
 */
/** Texto JS seguro dentro de um atributo onclick (aspas e caracteres especiais). Veio do antigo SESMT. */
const attrJs = s => esc(JSON.stringify(String(s)));
const QL_STATUS_SIT = ["Aberta", "Em andamento", "Aguardando inspeção", "Aguardando correção", "Aprovada", "Reprovada", "Encerrada"];
const QL_STATUS_RNC = ["Aberta", "Em análise", "Em tratativa", "Aguardando verificação", "Reprovada na verificação", "Encerrada"];
const QL_COR = { "Aberta": "#5B6B82", "Em andamento": "#1762FD", "Aguardando inspeção": "#EF8F00", "Aguardando correção": "#E65100", "Aprovada": "#2E7D32", "Reprovada": "#C62828",
  "Encerrada": "#1F2A44", "Em análise": "#1762FD", "Em tratativa": "#6A1B9A", "Aguardando verificação": "#EF8F00", "Reprovada na verificação": "#C62828" };
ICONES_FERR.qualidade = `<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="6"/><path d="M9.5 9l1.8 1.8L14.8 7.3"/><path d="M8.5 14l-1.5 7 5-2.5 5 2.5-1.5-7"/></svg>`;
ICONES.qlsit = `<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M8.5 12l2.2 2.2 4.8-4.7M8.5 17.5h7"/></svg>`;
ICONES.qlrnc = `<svg viewBox="0 0 24 24"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5v.5"/></svg>`;
ICONES.qlrel = `<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 17v-3M12 17v-6M15 17v-4"/></svg>`;
FERRAMENTAS.splice(Math.max(0, FERRAMENTAS.findIndex(f => f.breve)), 0,
  { k: "qualidade", nome: "Qualidade", desc: "Controle de SITs e RNCs com fotos, anexos e histórico, e relatórios técnicos da qualidade.", cor: "#00838F", fundo: "#E0F2F1",
    telas: ["qlsit", "qlrnc", "qlrel"] });
FERR_PAPEIS.qualidade = ["admin", "gerente", "tecnico", "qualidade"];
MENU.push(["qlsit", "Controle de SIT"], ["qlrnc", "Controle de RNC"], ["qlrel", "Relatórios da Qualidade"]);
Object.assign(ROTULO_CURTO, { "Controle de SIT": "SIT", "Controle de RNC": "RNC", "Relatórios da Qualidade": "Relat." });
Object.assign(TELAS, { qlsit: () => telaQl("sit"), qlrnc: () => telaQl("rnc"), qlrel: () => telaQlRel() });

// ---- Definição dos formulários (o que cada registro tem)
const QL_ORIGENS = ["Inspeção de campo", "SIT reprovada", "Auditoria interna", "Cliente / fiscalização", "Fornecedor / recebimento", "Outro"];
const QL_SEVERIDADE = ["Baixa", "Média", "Alta", "Crítica"];
const QL_DEF = {
  sit: { nome: "SIT", prefixo: "SIT", status: QL_STATUS_SIT, fechados: ["Aprovada", "Encerrada"], desc: "atividade", data: "abertura", fim: "conclusao",
    campos: [["num", "Número *", "txt"], ["disciplina", "Disciplina *", "disc"], ["local", "Equipamento ou local *", "txt"], ["atividade", "Atividade ou serviço *", "area"],
      ["responsavel", "Responsável *", "pessoa"], ["inspetor", "Inspetor / fiscalização", "pessoa"], ["abertura", "Data de abertura *", "data"], ["prazo", "Prazo previsto *", "data"],
      ["status", "Status *", "status"], ["conclusao", "Data de conclusão", "data"], ["observacoes", "Observações", "area"]],
    anexos: [["evid", "Documentos e evidências fotográficas"]] },
  rnc: { nome: "RNC", prefixo: "RNC", status: QL_STATUS_RNC, fechados: ["Encerrada"], desc: "descricao", data: "abertura", fim: "encerramento",
    campos: [["num", "Número da RNC *", "txt"], ["abertura", "Data de abertura *", "data"], ["disciplina", "Disciplina *", "disc"], ["local", "Local ou equipamento *", "txt"],
      ["origem", "Origem", "sel", QL_ORIGENS], ["sitRef", "SIT relacionada", "sit"], ["severidade", "Severidade", "sel", QL_SEVERIDADE], ["descricao", "Descrição da não conformidade *", "area"],
      ["responsavel", "Responsável pela tratativa *", "pessoa"], ["prazo", "Prazo de resolução *", "data"], ["causa", "Causa identificada", "area"], ["acaoCorretiva", "Ação corretiva", "area"],
      ["acaoPreventiva", "Ação preventiva", "area"], ["status", "Status *", "status"], ["eficacia", "Verificação de eficácia", "sel", ["Eficaz", "Não eficaz"]], ["verificadoPor", "Verificado por", "pessoa"],
      ["encerramento", "Data de encerramento", "data"], ["observacoes", "Observações", "area"]],
    anexos: [["nc", "Evidências da não conformidade"], ["conclusao", "Evidências de conclusão"]] }
};

// ---- Dados
const QL_BUCKET = "qualidade", QL_DEMO_ARQ = new Map(), QL_URLS = new Map();
const qlItens = () => estado.ql?.itens || [];
const qlReg = id => qlItens().find(x => x.id === id);
const qlTipo = t => qlItens().filter(x => x.tipo === t && !x.excluido_em);
const qlPode = () => !FERR_RETIRADAS.has("qualidade") && !ehCliente() && FERR_PAPEIS.qualidade.includes(estado.perfil?.papel);
const qlAberto = x => !QL_DEF[x.tipo].fechados.includes(x.dados.status);
const qlAtrasado = x => qlAberto(x) && !!x.dados.prazo && x.dados.prazo < hoje();
async function qlCarregar(forcar) {
  if (estado.qlLendo) return;
  if (!forcar && estado.ql && estado.ql.em >= (estado.dados?.em || 0)) return;
  estado.qlLendo = true;
  try { estado.ql = { itens: await tudo(() => sb.from("qual_itens").select("*").order("id")), em: new Date() }; }
  catch (e) { estado.ql = { itens: [], em: new Date(), falta: /qual_itens|does not exist|schema cache|relation/i.test(e.message || ""), erro: traduzir(e.message || String(e)) }; }
  estado.qlLendo = false; desenhar();
}
function qlAvisoBanco() {
  if (estado.ql?.falta) return `<div class="cartao aviso-banco">Falta criar as tabelas da Qualidade: rode <b>backend/supabase/qualidade.sql</b> no SQL Editor do Supabase.</div>`;
  if (estado.ql?.erro) return `<div class="cartao erro">${esc(estado.ql.erro)}</div>`;
  return "";
}
async function gravarQl(regs) {
  regs.forEach(r => { r.atualizado_em = agoraIso(); if (r.excluido_em === undefined) r.excluido_em = null; });
  const { error } = await sb.from("qual_itens").upsert(regs);
  if (error) {
    const falta = /qual_itens|does not exist|schema cache|relation/i.test(error.message || "");
    const tipo = /qual_itens_tipo_check|check constraint/i.test(error.message || ""); // Biblioteca: tipos "pasta" e "doc"
    aviso(falta ? "Falta criar as tabelas da Qualidade: rode backend/supabase/qualidade.sql no SQL Editor do Supabase."
      : tipo ? "Falta liberar a Biblioteca da Qualidade no banco: rode backend/supabase/qualidade-biblioteca.sql no SQL Editor do Supabase." : traduzir(error.message));
    if (falta && estado.ql) { estado.ql.falta = true; desenhar(); }
    return false;
  }
  const ids = new Set(regs.map(r => r.id));
  estado.ql.itens = qlItens().filter(x => !ids.has(x.id)).concat(regs.map(r => JSON.parse(JSON.stringify(r))));
  desenhar(); return true;
}
async function qlEnviarArquivo(f, pasta) {
  const ext = extArquivo(f.name) || "bin", caminho = `${pasta}/${crypto.randomUUID()}.${ext}`, mime = mimeDe(f.name, f.type);
  if (DEMO) QL_DEMO_ARQ.set(caminho, f);
  else {
    const { error } = await sb.storage.from(QL_BUCKET).upload(caminho, f, { contentType: mime, upsert: false });
    if (error) throw new Error(/bucket|not found|does not exist/i.test(error.message || "") ? "Falta criar a pasta de arquivos da Qualidade: rode backend/supabase/qualidade.sql no SQL Editor do Supabase." : traduzir(error.message));
  }
  return { arquivo: caminho, nome: f.name, mime, tam: f.size, em: agoraIso(), por: quemSou() };
}
async function qlBaixarArquivo(caminho) {
  if (DEMO) { const b = QL_DEMO_ARQ.get(caminho); if (!b) throw new Error("No modo demonstração o arquivo só existe enquanto a página está aberta."); return b; }
  const { data, error } = await sb.storage.from(QL_BUCKET).download(caminho);
  if (error || !data) throw new Error("Arquivo não encontrado no servidor."); return data;
}
/** Endereço temporário de uma foto para a miniatura (guardado por 50 minutos). */
async function qlUrl(caminho) {
  const c = QL_URLS.get(caminho); if (c && c.ate > Date.now()) return c.url;
  let url = "";
  if (DEMO) { const b = QL_DEMO_ARQ.get(caminho); url = b ? URL.createObjectURL(b) : ""; }
  else { const { data } = await sb.storage.from(QL_BUCKET).createSignedUrl(caminho, 3600); url = data?.signedUrl || ""; }
  if (url) QL_URLS.set(caminho, { url, ate: Date.now() + 50 * 60000 }); return url;
}
function qlMiniaturas(raiz = document) {
  raiz.querySelectorAll("img[data-qlarq]:not([src])").forEach(async img => { const u = await qlUrl(img.dataset.qlarq); if (u) img.src = u; else img.alt = "Sem imagem"; });
}
const qlEhFoto = a => /^image\//.test(a.mime || "") || ["png", "jpg", "jpeg", "webp"].includes(extArquivo(a.nome));
function qlProxNumero(tipo) {
  const P = QL_DEF[tipo].prefixo, re = new RegExp(`^${P}-(\\d+)$`, "i");
  const n = qlItens().filter(x => x.tipo === tipo).map(x => Number(re.exec(x.dados.num || "")?.[1] || 0));
  return `${P}-${String(Math.max(0, ...n) + 1).padStart(4, "0")}`;
}
function qlDisciplinas() {
  const s = new Set();
  try { (typeof sgDisciplinas === "function" ? sgDisciplinas() : []).forEach(d => s.add(d)); } catch (e) {}
  qlItens().forEach(x => x.dados.disciplina && s.add(x.dados.disciplina));
  return [...s].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
function qlPessoas() {
  const s = new Set();
  (estado.dados?.perfis || []).forEach(p => p.ativo !== false && (p.nome || p.email) && s.add(p.nome || p.email));
  qlItens().forEach(x => ["responsavel", "inspetor", "verificadoPor"].forEach(k => x.dados[k] && s.add(x.dados[k])));
  return [...s].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

// ---- Telas Controle de SIT / Controle de RNC
function qlFiltro(tipo) { const f = (estado.qlF = estado.qlF || {}); return f[tipo] = f[tipo] || { disc: "", status: "", resp: "", de: "", ate: "", q: "", lixeira: false }; }
function qlFiltrados(tipo) {
  const f = qlFiltro(tipo), D = QL_DEF[tipo], q = normItem(f.q);
  const base = f.lixeira ? qlItens().filter(x => x.tipo === tipo && x.excluido_em) : qlTipo(tipo);
  return base.filter(x => { const d = x.dados;
    if (f.disc && d.disciplina !== f.disc) return false;
    if (f.status === "__atrasadas" ? !qlAtrasado(x) : f.status === "__abertas" ? !qlAberto(x) : f.status && d.status !== f.status) return false;
    if (f.resp && d.responsavel !== f.resp) return false;
    if (f.de && (d[D.data] || "") < f.de) return false;
    if (f.ate && (d[D.data] || "") > f.ate) return false;
    if (q && !normItem([d.num, d.local, d[D.desc], d.responsavel, d.disciplina, d.observacoes, d.causa].join(" ")).includes(q)) return false;
    return true; })
    .sort((a, b) => String(b.dados.num || "").localeCompare(String(a.dados.num || ""), "pt-BR", { numeric: true }));
}
function telaQl(tipo) {
  qlCarregar();
  const D = QL_DEF[tipo], t = { titulo: tipo === "sit" ? "Controle de SIT" : "Controle de RNC", sub: tipo === "sit" ? "Solicitações de Inspeção (SIT)" : "Relatórios de Não Conformidade" };
  if (!estado.ql) return { ...t, html: `<div class="vazio">Carregando…</div>` };
  const f = qlFiltro(tipo), todos = qlTipo(tipo), l = qlFiltrados(tipo), pode = qlPode();
  const kp = (ic, cor, n, rot, sub, st) => `<button class="wla-kpi ql-kpi ${f.status === st ? "sel" : ""}" style="--kc:${cor}" onclick="qlFiltro('${tipo}').status=${attrJs(f.status === st ? "" : st)};desenhar()"><span class="wla-kpi-ic">${ic}</span><div><b>${n}</b><span>${rot}</span>${sub ? `<small>${sub}</small>` : ""}</div></button>`;
  const ab = todos.filter(qlAberto), atr = todos.filter(qlAtrasado);
  const kpis = tipo === "sit" ? `<div class="wla-kpis">${kp("Σ", "#1F2A44", todos.length, "SITs", "", "")}${kp("○", "#1762FD", ab.length, "Em aberto", "", "__abertas")}
      ${kp("⏳", "#EF8F00", todos.filter(x => x.dados.status === "Aguardando inspeção").length, "Aguardando inspeção", "", "Aguardando inspeção")}${kp("!", "#C62828", atr.length, "Atrasadas", "prazo vencido", "__atrasadas")}
      ${kp("✓", "#2E7D32", todos.filter(x => ["Aprovada", "Encerrada"].includes(x.dados.status)).length, "Aprovadas / encerradas", "", "Aprovada")}</div>`
    : `<div class="wla-kpis">${kp("Σ", "#1F2A44", todos.length, "RNCs", "", "")}${kp("○", "#1762FD", ab.length, "Em aberto", "", "__abertas")}
      ${kp("⚙", "#6A1B9A", todos.filter(x => x.dados.status === "Em tratativa").length, "Em tratativa", "", "Em tratativa")}${kp("!", "#C62828", atr.length, "Atrasadas", "prazo vencido", "__atrasadas")}
      ${kp("✓", "#2E7D32", todos.filter(x => x.dados.status === "Encerrada").length, "Encerradas", "", "Encerrada")}</div>`;
  const sel = (k, rot, ops) => `<label>${rot}<select onchange="qlFiltro('${tipo}').${k}=this.value;desenhar()"><option value="">Todos</option>${ops.map(o => `<option ${f[k] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
  const filtros = `<div class="wla-filtros cartao ql-filtros">
    <label class="wla-busca">Pesquisar<input value="${esc(f.q)}" placeholder="Número, local, descrição…" oninput="qlFiltro('${tipo}').q=this.value;qlRedesenhar()" id="qlBusca"></label>
    ${sel("disc", "Disciplina", qlDisciplinas())}
    <label>Status<select onchange="qlFiltro('${tipo}').status=this.value;desenhar()"><option value="">Todos</option><option value="__abertas" ${f.status === "__abertas" ? "selected" : ""}>Em aberto</option><option value="__atrasadas" ${f.status === "__atrasadas" ? "selected" : ""}>Atrasadas</option>${D.status.map(o => `<option ${f.status === o ? "selected" : ""}>${o}</option>`).join("")}</select></label>
    ${sel("resp", "Responsável", [...new Set(todos.map(x => x.dados.responsavel).filter(Boolean))].sort())}
    <label>Abertura de<input type="date" value="${f.de}" onchange="qlFiltro('${tipo}').de=this.value;desenhar()"></label><label>até<input type="date" value="${f.ate}" onchange="qlFiltro('${tipo}').ate=this.value;desenhar()"></label>
    <button class="bt-sec ${f.lixeira ? "ativo" : ""}" onclick="qlFiltro('${tipo}').lixeira=!qlFiltro('${tipo}').lixeira;desenhar()">🗑️ Lixeira (${qlItens().filter(x => x.tipo === tipo && x.excluido_em).length})</button>
    ${f.disc || f.status || f.resp || f.de || f.ate || f.q ? `<button class="link" onclick="estado.qlF['${tipo}']=null;desenhar()">Limpar filtros</button>` : ""}<span class="mudo">${l.length} de ${todos.length}</span></div>`;
  const rncDe = id => qlTipo("rnc").filter(r => r.dados.sitRef === id).map(r => r.dados.num).join(", ");
  const linha = x => { const d = x.dados, ij = esc(x.id), na = (d.anexos || []).length, fotos = (d.anexos || []).filter(qlEhFoto);
    return `<tr class="${f.lixeira ? "" : "ql-lin"}" ${f.lixeira ? "" : `onclick="if(!event.target.closest('button'))dialogoQl('${tipo}','${ij}')"`}><td class="mono"><b>${esc(d.num || "")}</b></td><td>${esc(d.disciplina || "")}</td><td>${esc(d.local || "")}</td>
      <td class="ql-desc">${esc(d[D.desc] || "")}${tipo === "sit" && rncDe(x.id) ? `<small>RNC: ${esc(rncDe(x.id))}</small>` : ""}${tipo === "rnc" && d.sitRef && qlReg(d.sitRef) ? `<small>SIT: ${esc(qlReg(d.sitRef).dados.num)}</small>` : ""}</td>
      <td>${esc(d.responsavel || "")}</td><td>${dataBR(d.abertura)}</td><td>${dataBR(d.prazo)}</td>
      <td><span class="sg-st" style="--sc:${QL_COR[d.status] || "#5B6B82"}">${esc(d.status || "")}</span>${qlAtrasado(x) ? ` <span class="wla-st atr">Atrasada</span>` : ""}</td>
      <td>${dataBR(d[D.fim])}</td>
      <td class="ql-fotos">${fotos.slice(0, 3).map(a => `<img data-qlarq="${esc(a.arquivo)}" alt="">`).join("")}${na ? `<small>📎 ${na}</small>` : ""}</td>
      <td class="wla-bts">${f.lixeira ? `${pode ? `<button class="bt-sec" onclick="qlRestaurar('${ij}')">↩️ Restaurar</button>` : ""}${ehGerente() ? `<button class="bt-sec perigo" onclick="qlApagarDeVez('${ij}')">Apagar de vez</button>` : ""}`
        : `<button class="bt-ic" title="Abrir" onclick="dialogoQl('${tipo}','${ij}')">✏️</button><button class="bt-ic" title="Histórico" onclick="dialogoQlHistorico('${ij}')">🕘</button>${pode ? `<button class="bt-ic" title="Mandar para a lixeira" onclick="qlParaLixeira('${ij}')">🗑️</button>` : ""}`}</td></tr>`; };
  const tab = `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab ql-tab"><thead><tr><th>Nº</th><th>Disciplina</th><th>${tipo === "sit" ? "Equipamento / local" : "Local / equipamento"}</th><th class="ql-desc">${tipo === "sit" ? "Atividade / serviço" : "Não conformidade"}</th>
    <th>Responsável</th><th>Abertura</th><th>Prazo</th><th>Status</th><th>${tipo === "sit" ? "Conclusão" : "Encerramento"}</th><th>Anexos</th><th></th></tr></thead>
    <tbody>${l.map(linha).join("") || `<tr><td colspan="11" class="mudo">${f.lixeira ? "A lixeira está vazia." : todos.length ? "Nada com esses filtros." : pode ? `Nenhuma ${D.nome} ainda. Clique em <b>＋ Nova ${D.nome}</b>.` : `Nenhuma ${D.nome} ainda.`}</td></tr>`}</tbody></table></div></div>`;
  setTimeout(() => qlMiniaturas(document.getElementById("conteudo") || document), 0);
  return { ...t, acoes: (pode ? `<button class="primario" onclick="dialogoQl('${tipo}')">＋ Nova ${D.nome}</button>` : "") + `<button class="bt-sec" onclick="exportarQlExcel('${tipo}')">⭳ Excel</button>`,
    html: qlAvisoBanco() + kpis + filtros + tab };
}
function qlRedesenhar() {
  clearTimeout(qlRedesenhar.t);
  qlRedesenhar.t = setTimeout(() => { const pos = document.getElementById("qlBusca")?.selectionStart; desenhar(); const n = document.getElementById("qlBusca"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }, 200);
}

// ---- Formulário (nova / editar), com anexos ligados ao registro
function dialogoQl(tipo, id, pre = {}) {
  const D = QL_DEF[tipo], x = id ? qlReg(id) : null, pode = qlPode();
  const d = x ? JSON.parse(JSON.stringify(x.dados)) : { num: qlProxNumero(tipo), abertura: hoje(), status: "Aberta", ...pre };
  estado.qlForm = { tipo, id: x?.id || `${tipo}:${crypto.randomUUID()}`, novo: !x, anexos: d.anexos || [], enviados: [] };
  const dis = pode ? "" : "disabled";
  const campo = ([k, rot, tp, ops]) => {
    const v = d[k] ?? "", idc = "qf_" + k, larga = tp === "area" ? "ql-larga" : "";
    let inp;
    if (tp === "area") inp = `<textarea id="${idc}" rows="${k === "observacoes" ? 2 : 3}" ${dis}>${esc(v)}</textarea>`;
    else if (tp === "data") inp = `<input type="date" id="${idc}" value="${esc(v)}" ${dis}>`;
    else if (tp === "status") inp = `<select id="${idc}" ${dis}>${D.status.map(s => `<option ${s === v ? "selected" : ""}>${s}</option>`).join("")}</select>`;
    else if (tp === "sel") inp = `<select id="${idc}" ${dis}><option value=""></option>${ops.map(s => `<option ${s === v ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>`;
    else if (tp === "sit") inp = `<select id="${idc}" ${dis}><option value=""></option>${qlTipo("sit").map(s => `<option value="${esc(s.id)}" ${s.id === v ? "selected" : ""}>${esc(s.dados.num)} · ${esc(String(s.dados.atividade || "").slice(0, 60))}</option>`).join("")}</select>`;
    else if (tp === "disc") inp = `<input id="${idc}" list="qlDiscs" value="${esc(v)}" ${dis}>`;
    else if (tp === "pessoa") inp = `<input id="${idc}" list="qlPessoas" value="${esc(v)}" ${dis}>`;
    else inp = `<input id="${idc}" value="${esc(v)}" ${dis}>`;
    return `<label class="${larga}">${rot}${inp}</label>`;
  };
  const anexos = D.anexos.map(([g, rot]) => `<div class="ql-anx-grupo"><div class="ql-anx-cab"><b>${rot}</b><span class="espaco"></span>
    ${pode ? `<button class="bt-sec" onclick="qlAnexar('${g}','image/*')">📷 Fotos</button><button class="bt-sec" onclick="qlAnexar('${g}','.pdf,.doc,.docx,.xls,.xlsx,image/*')">📎 Documentos</button>` : ""}</div>
    <div class="ql-anx" id="qlAnx_${g}" ${pode ? `ondragover="event.preventDefault();this.classList.add('sobre')" ondragleave="this.classList.remove('sobre')" ondrop="this.classList.remove('sobre');qlSoltar(event,'${g}')"` : ""}>${qlAnexosHtml(g)}</div></div>`).join("");
  const dlg = document.getElementById("dlg");
  dialogo(`${x ? "" : "Nova "}${D.nome}${x ? " " + esc(d.num || "") : ""}`, `<datalist id="qlDiscs">${qlDisciplinas().map(s => `<option value="${esc(s)}">`).join("")}</datalist>
    <datalist id="qlPessoas">${qlPessoas().map(s => `<option value="${esc(s)}">`).join("")}</datalist>
    <div class="ql-form">${D.campos.map(campo).join("")}</div>
    ${tipo === "rnc" ? `<p class="mudo ql-dica">Boa prática (PMBOK, Controlar a Qualidade): para encerrar, registre a causa, a ação corretiva, a evidência de conclusão e a verificação de eficácia.</p>` : ""}
    <div class="secao">Anexos</div>${anexos}
    ${x ? `<div class="ql-rodape-form"><button class="link" onclick="dialogoQlHistorico('${esc(x.id)}')">🕘 Ver histórico de alterações</button>
      ${tipo === "sit" && pode ? `<button class="link" onclick="qlAbrirRncDaSit('${esc(x.id)}')">⚠️ Abrir RNC a partir desta SIT</button>` : ""}</div>` : ""}
    <p class="erro-campo" id="qf_erro"></p>`,
    pode ? [{ texto: "Cancelar", acao: () => { qlCancelarForm(); } }, { texto: "Salvar", classe: "primario", acao: () => { salvarQl(); return false; } }] : [{ texto: "Fechar", classe: "primario" }]);
  dlg.classList.add("largo"); dlg.addEventListener("close", () => dlg.classList.remove("largo"), { once: true });
  qlMiniaturas(dlg);
}
function qlAnexosHtml(g) {
  const F = estado.qlForm, l = F.anexos.map((a, i) => ({ a, i })).filter(o => (o.a.grupo || "evid") === g), pode = qlPode();
  if (!l.length) return `<span class="mudo">${pode ? "Nenhum anexo. Use os botões ou arraste os arquivos para cá." : "Nenhum anexo."}</span>`;
  return l.map(({ a, i }) => `<div class="ql-anx-it">
      <button class="ql-anx-mini" onclick="qlVerAnexo(${i})" title="Abrir">${qlEhFoto(a) ? `<img data-qlarq="${esc(a.arquivo)}" alt="">` : `<span>${extArquivo(a.nome).toUpperCase() || "ARQ"}</span>`}</button>
      <input value="${esc(a.legenda || "")}" placeholder="${qlEhFoto(a) ? "Legenda da foto" : esc(a.nome)}" oninput="estado.qlForm.anexos[${i}].legenda=this.value" ${pode ? "" : "disabled"} title="${esc(a.nome)}">
      <small class="mudo">${esc(a.por || "")} · ${a.em ? dataBR(a.em.slice(0, 10)) : ""}</small>
      ${pode ? `<button class="bt-ic" title="Tirar do registro" onclick="qlTirarAnexo(${i})">✕</button>` : ""}</div>`).join("");
}
function qlRedesenharAnexos(g) { const el = document.getElementById("qlAnx_" + g); if (el) { el.innerHTML = qlAnexosHtml(g); qlMiniaturas(el); } }
async function qlAnexar(g, aceita) { const fs = await escolherArquivos(aceita, true); if (fs.length) qlEnviarAnexos(fs, g); }
function qlSoltar(ev, g) { ev.preventDefault(); const fs = [...(ev.dataTransfer?.files || [])]; if (fs.length) qlEnviarAnexos(fs, g); }
async function qlEnviarAnexos(fs, g) {
  const F = estado.qlForm, ok = fs.filter(f => f.size && f.size <= 50 * 1048576), e = document.getElementById("qf_erro");
  if (ok.length < fs.length) aviso("Arquivos vazios ou acima de 50 MB ficaram de fora.");
  for (const [k, f] of ok.entries()) {
    if (e) e.textContent = `Enviando ${k + 1} de ${ok.length}…`;
    try { const a = await qlEnviarArquivo(await qlReduzirFoto(f), `${F.tipo}/${F.id.split(":")[1]}`); a.grupo = g; a.legenda = ""; F.anexos.push(a); F.enviados.push(a.arquivo); }
    catch (x) { if (e) e.textContent = x.message || String(x); return; }
  }
  if (e) e.textContent = ""; qlRedesenharAnexos(g);
}
/** Foto grande do celular (mais de 2,5 MB) é reduzida para 2400 px antes de enviar: abre rápido e ocupa menos espaço. */
async function qlReduzirFoto(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 2.5 * 1048576) return f;
  try {
    const img = new Image(), u = URL.createObjectURL(f); img.src = u; await img.decode(); URL.revokeObjectURL(u);
    const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight)); if (k >= 1) return f;
    const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.85));
    return b ? new File([b], f.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch (e) { return f; }
}
function qlTirarAnexo(i) {
  const F = estado.qlForm, a = F.anexos[i]; if (!a || !confirm(`Tirar "${a.legenda || a.nome}" deste registro?`)) return;
  F.anexos.splice(i, 1); qlRedesenharAnexos(a.grupo || "evid");
}
function qlVerAnexo(i) { const a = estado.qlForm.anexos[i]; if (a) abrirArquivo(a.legenda || a.nome, a.nome, a.mime, () => qlBaixarArquivo(a.arquivo)); }
/** Cancelar um registro: os arquivos enviados agora e não salvos são apagados (não ficam soltos no servidor). */
function qlCancelarForm() {
  const F = estado.qlForm; if (!F) return;
  const soltos = F.enviados.filter(c => !(qlReg(F.id)?.dados.anexos || []).some(a => a.arquivo === c));
  if (soltos.length) { if (DEMO) soltos.forEach(c => QL_DEMO_ARQ.delete(c)); else sb.storage.from(QL_BUCKET).remove(soltos); }
  estado.qlForm = null;
}
function qlValidar(tipo, d) {
  const D = QL_DEF[tipo], obrig = D.campos.filter(c => c[1].endsWith("*")).find(c => !String(d[c[0]] ?? "").trim());
  if (obrig) return `Preencha: ${obrig[1].replace(" *", "")}.`;
  if (qlItens().some(x => x.tipo === tipo && x.id !== estado.qlForm.id && !x.excluido_em && normItem(x.dados.num) === normItem(d.num))) return `O número ${d.num} já existe.`;
  if (d.prazo && d.abertura && d.prazo < d.abertura) return "O prazo não pode ser antes da abertura.";
  const fim = d[D.fim]; if (fim && d.abertura && fim < d.abertura) return `A data de ${tipo === "sit" ? "conclusão" : "encerramento"} não pode ser antes da abertura.`;
  if (tipo === "sit" && ["Aprovada", "Encerrada"].includes(d.status) && !d.conclusao) return "Para aprovar ou encerrar a SIT, informe a data de conclusão.";
  if (tipo === "rnc" && d.status === "Encerrada") {
    if (!d.causa || !d.acaoCorretiva) return "Para encerrar a RNC, registre a causa e a ação corretiva.";
    if (!d.encerramento) return "Para encerrar a RNC, informe a data de encerramento.";
    if (d.eficacia !== "Eficaz") return "Para encerrar a RNC, a verificação de eficácia precisa estar como Eficaz.";
    if (!(d.anexos || []).some(a => a.grupo === "conclusao")) return "Para encerrar a RNC, anexe ao menos uma evidência de conclusão.";
  }
  if (tipo === "rnc" && d.status === "Reprovada na verificação" && d.eficacia === "Eficaz") return "Reprovada na verificação não combina com eficácia Eficaz.";
  return "";
}
async function salvarQl() {
  const F = estado.qlForm, tipo = F.tipo, D = QL_DEF[tipo], x = qlReg(F.id), e = document.getElementById("qf_erro");
  const d = { ...(x?.dados || {}) };
  D.campos.forEach(([k]) => { const el = document.getElementById("qf_" + k); if (el) d[k] = el.value.trim(); });
  d.anexos = F.anexos;
  const ruim = qlValidar(tipo, d); if (ruim) { e.textContent = ruim; return; }
  const ev = d.eventos = (d.eventos || []).slice();
  if (!x) { d.criadoEm = agoraIso(); d.criadoPor = quemSou(); ev.push({ em: agoraIso(), por: quemSou(), txt: `Aberta com status ${d.status}` }); }
  else if (x.dados.status !== d.status) ev.push({ em: agoraIso(), por: quemSou(), txt: `Status: ${x.dados.status} → ${d.status}` });
  d.editadoEm = agoraIso(); d.editadoPor = quemSou();
  if (await gravarQl([{ id: F.id, tipo, dados: d, excluido_em: x?.excluido_em ?? null }])) { estado.qlForm = null; document.getElementById("dlg").close(); aviso(`${D.nome} ${d.num} salva.`); }
}
function qlAbrirRncDaSit(id) {
  const s = qlReg(id); if (!s) return;
  document.getElementById("dlg").close(); qlCancelarForm();
  estado.ferramenta = "qualidade"; trocarAba("qlrnc");
  setTimeout(() => dialogoQl("rnc", null, { sitRef: id, disciplina: s.dados.disciplina || "", local: s.dados.local || "", origem: "SIT reprovada" }), 50);
}
async function dialogoQlHistorico(id) {
  const x = qlReg(id); if (!x) return;
  const ev = (x.dados.eventos || []).slice().reverse();
  leitura(`Histórico · ${x.dados.num || ""}`, `<div class="secao">Status</div><ul class="sm-hist">${ev.map(h => `<li><b>${dataHora(h.em)}</b> · ${esc(h.por || "")}: ${esc(h.txt)}</li>`).join("") || "<li>Sem mudanças de status.</li>"}</ul>
    <div class="secao">Alterações do registro</div><div id="qlHist" class="mudo">Buscando…</div>`, true);
  const h = await historicoDe("qual_itens", id), box = document.getElementById("qlHist"); if (!box) return;
  if (h === null) { box.textContent = "O histórico completo aparece depois que o qualidade.sql for rodado no Supabase."; return; }
  const rot = Object.fromEntries(QL_DEF[x.tipo].campos.map(c => [c[0], c[1].replace(" *", "")]));
  const linhas = h.slice().reverse().map((r, i, arr) => {
    const a = r.dados?.dados || {}, dep = arr[i + 1]?.dados?.dados || x.dados, mud = [];
    Object.keys(rot).forEach(k => { if ((a[k] ?? "") !== (dep[k] ?? "")) mud.push(`${rot[k]}: ${esc(String(a[k] || "—")).slice(0, 80)} → ${esc(String(dep[k] || "—")).slice(0, 80)}`); });
    if ((a.anexos || []).length !== (dep.anexos || []).length) mud.push(`anexos: ${(a.anexos || []).length} → ${(dep.anexos || []).length}`);
    if (r.acao === "delete") mud.push("apagado de vez");
    return `<li><b>${dataHora(r.em)}</b> · ${esc(nomeDe(r.por))}: ${mud.join("; ") || "lixeira ou ajuste interno"}</li>`;
  }).reverse();
  box.innerHTML = linhas.length ? `<ul class="sm-hist">${linhas.join("")}</ul>` : "Nenhuma alteração registrada ainda.";
}
async function qlParaLixeira(id) {
  const x = qlReg(id); if (!x || !qlPode() || !confirm(`Mandar ${x.dados.num} para a lixeira? Dá para restaurar depois.`)) return;
  if (await gravarQl([{ ...x, excluido_em: agoraIso(), dados: { ...x.dados, excluidoPor: quemSou() } }])) aviso("Enviado para a lixeira.");
}
async function qlRestaurar(id) { const x = qlReg(id); if (x && await gravarQl([{ ...x, excluido_em: null }])) aviso("Restaurado."); }
async function qlApagarDeVez(id) {
  const x = qlReg(id); if (!x || !ehGerente()) return;
  const arqs = (x.dados.anexos || []).map(a => a.arquivo);
  if (!confirm(`Apagar de vez ${x.dados.num}${arqs.length ? ` e os ${arqs.length} anexo(s)` : ""}? Isso não pode ser desfeito.`)) return;
  const { error } = await sb.from("qual_itens").delete().eq("id", id); if (error) return aviso(traduzir(error.message));
  if (arqs.length && !DEMO) await sb.storage.from(QL_BUCKET).remove(arqs);
  estado.ql.itens = qlItens().filter(q => q.id !== id); desenhar(); aviso("Apagado de vez.");
}
function exportarQlExcel(tipo) {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda não carregou. Tente de novo em instantes.");
  const D = QL_DEF[tipo], l = qlFiltrados(tipo).map(x => { const o = {};
    D.campos.forEach(([k, rot, tp]) => { const v = x.dados[k] || ""; o[rot.replace(" *", "")] = tp === "data" ? dataBR(v) : tp === "sit" ? (qlReg(v)?.dados.num || "") : v; });
    o["Atrasada"] = qlAtrasado(x) ? "SIM" : ""; o["Anexos"] = (x.dados.anexos || []).length; return o; });
  const ws = XLSX.utils.json_to_sheet(l), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, D.nome + "s");
  XLSX.writeFile(wb, `Controle_${D.nome}_${hoje()}.xlsx`);
}

// ---- Relatórios da Qualidade: relatório fotográfico em PDF das SITs e RNCs escolhidas (ou em lâminas, na Central de Relatórios)
async function qlRelLaminas() {
  const R = estado.qlRel; if (!R?.sel.length) return aviso("Marque pelo menos uma SIT ou RNC na lista.");
  if (!estado.rl) await rlCarregar();
  dialogoRlNovo("qualidade", R.sel.slice(), R.titulo);
}
function telaQlRel() {
  qlCarregar();
  const t = { titulo: "Relatórios da Qualidade", sub: "Relatório fotográfico a partir das SITs e RNCs cadastradas" };
  if (!estado.ql) return { ...t, html: `<div class="vazio">Carregando…</div>` };
  const R = estado.qlRel = estado.qlRel || { sel: [], tipo: "", fotos: 2, desc: "abaixo", orient: "p", titulo: "Relatório de Qualidade", resp: quemSou() };
  const l = [...qlTipo("sit"), ...qlTipo("rnc")].filter(x => !R.tipo || x.tipo === R.tipo).sort((a, b) => String(b.dados.abertura || "").localeCompare(String(a.dados.abertura || "")));
  estado.qlRelVis = l.map(x => x.id);
  const linha = x => `<tr><td><input type="checkbox" ${R.sel.includes(x.id) ? "checked" : ""} onchange="qlRelSel('${esc(x.id)}',this.checked)"></td><td class="mono"><b>${esc(x.dados.num)}</b></td><td>${x.tipo.toUpperCase()}</td><td>${esc(x.dados.disciplina || "")}</td>
    <td class="ql-desc">${esc(x.dados[QL_DEF[x.tipo].desc] || "")}</td><td><span class="sg-st" style="--sc:${QL_COR[x.dados.status] || "#5B6B82"}">${esc(x.dados.status || "")}</span></td><td class="c">${(x.dados.anexos || []).filter(qlEhFoto).length}</td></tr>`;
  const html = qlAvisoBanco() + `<div class="ql-rel">
    <div class="cartao ql-rel-op"><b>Configuração</b>
      <label>Título<input value="${esc(R.titulo)}" oninput="estado.qlRel.titulo=this.value"></label>
      <label>Responsável<input value="${esc(R.resp)}" oninput="estado.qlRel.resp=this.value" list="qlPessoas"></label>
      <label>Fotos por registro em cada linha<select onchange="estado.qlRel.fotos=Number(this.value)">${[1, 2, 3].map(n => `<option ${R.fotos === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label>Descrição da foto<select onchange="estado.qlRel.desc=this.value"><option value="abaixo" ${R.desc === "abaixo" ? "selected" : ""}>Abaixo da foto</option><option value="lado" ${R.desc === "lado" ? "selected" : ""}>Ao lado da foto</option></select></label>
      <label>Orientação<select onchange="estado.qlRel.orient=this.value"><option value="p" ${R.orient === "p" ? "selected" : ""}>Retrato</option><option value="l" ${R.orient === "l" ? "selected" : ""}>Paisagem</option></select></label>
      <button class="primario" onclick="gerarQlRelatorio()">📕 Gerar PDF (${R.sel.length})</button>
      ${typeof dialogoRlNovo === "function" && podeFerramenta("relatorios") ? `<button class="bt-sec" onclick="qlRelLaminas()">🖼️ Montar em lâminas (${R.sel.length})</button>
      <p class="mudo">Montar em lâminas abre os registros marcados no editor da Central de Relatórios, com apresentação e exportação em PDF, PowerPoint e Word.</p>` : ""}</div>
    <div class="cartao wla-tab-box"><div class="wla-filtros"><label>Mostrar<select onchange="estado.qlRel.tipo=this.value;desenhar()"><option value="">SITs e RNCs</option><option value="sit" ${R.tipo === "sit" ? "selected" : ""}>Só SITs</option><option value="rnc" ${R.tipo === "rnc" ? "selected" : ""}>Só RNCs</option></select></label>
      <button class="bt-sec" onclick="estado.qlRel.sel=estado.qlRelVis.slice();desenhar()">Marcar todos</button><button class="bt-sec" onclick="estado.qlRel.sel=[];desenhar()">Desmarcar</button><span class="mudo">${R.sel.length} escolhido(s)</span></div>
      <div class="wla-rolagem"><table class="wla-tab ql-tab"><thead><tr><th></th><th>Nº</th><th>Tipo</th><th>Disciplina</th><th class="ql-desc">Descrição</th><th>Status</th><th>Fotos</th></tr></thead>
      <tbody>${l.map(linha).join("") || `<tr><td colspan="7" class="mudo">Nenhuma SIT ou RNC cadastrada ainda.</td></tr>`}</tbody></table></div></div></div>
    <datalist id="qlPessoas">${qlPessoas().map(s => `<option value="${esc(s)}">`).join("")}</datalist>`;
  return { ...t, html };
}
function qlRelSel(id, on) { const s = estado.qlRel.sel; const i = s.indexOf(id); if (on && i < 0) s.push(id); if (!on && i >= 0) s.splice(i, 1); desenhar(); }
async function qlDataUrl(caminho) {
  const b = await qlBaixarArquivo(caminho), u = await lerDataUrl(b), img = new Image(); img.src = u; await img.decode();
  // Reduz para no máximo 1600 px (o PDF fica leve) e converte para JPEG.
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return { url: c.toDataURL("image/jpeg", 0.85), w: c.width, h: c.height };
}
async function gerarQlRelatorio() {
  const R = estado.qlRel, regs = R.sel.map(qlReg).filter(x => x && !x.excluido_em);
  if (!regs.length) return aviso("Marque ao menos uma SIT ou RNC.");
  aviso("Montando o relatório…");
  try {
    const doc = new jspdf.jsPDF({ unit: "mm", format: "a4", orientation: R.orient }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 14, larg = W - 2 * M, AZUL = [31, 42, 68];
    let obra = ""; try { obra = cfgTablet().obra || ""; } catch (e) {}
    let y = 30; const nova = () => { doc.addPage(); y = 30; }, cabe = h => { if (y + h > H - 16) nova(); };
    doc.setFont("helvetica", "bold"); doc.setFontSize(17); doc.setTextColor(...AZUL); doc.text(R.titulo || "Relatório de Qualidade", M, y); y += 7;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(60, 60, 60);
    doc.text([obra && `Obra: ${obra}`, `Data: ${dataBR(hoje())}`, R.resp && `Responsável: ${R.resp}`, `${regs.length} registro(s)`].filter(Boolean).join("   ·   "), M, y); y += 6;
    for (const x of regs) {
      const D = QL_DEF[x.tipo], d = x.dados;
      cabe(40);
      doc.setFillColor(...AZUL); doc.rect(M, y, larg, 8, "F"); doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(10.5);
      doc.text(`${D.nome} ${d.num || ""}  ·  ${d.status || ""}`, M + 3, y + 5.5); y += 10;
      const campos = D.campos.filter(([k, , tp]) => k !== "num" && k !== "status" && d[k]).map(([k, rot, tp]) => [rot.replace(" *", ""), tp === "data" ? dataBR(d[k]) : tp === "sit" ? (qlReg(d[k])?.dados.num || "") : d[k]]);
      doc.autoTable({ startY: y, body: campos, theme: "grid", margin: { left: M, right: M, top: 20, bottom: 16 }, styles: { fontSize: 8.8, cellPadding: 1.6, textColor: [20, 20, 20], lineColor: [190, 196, 206], lineWidth: 0.2 },
        columnStyles: { 0: { fontStyle: "bold", fillColor: [238, 241, 246], cellWidth: 46 } } });
      y = doc.lastAutoTable.finalY + 4;
      const fotos = (d.anexos || []).filter(qlEhFoto), n = R.fotos, gap = 4;
      for (let i = 0; i < fotos.length; i += n) {
        const linha = fotos.slice(i, i + n), cw = (larg - gap * (n - 1)) / n;
        const imgs = await Promise.all(linha.map(a => qlDataUrl(a.arquivo).catch(() => null)));
        const lado = R.desc === "lado", fw = lado ? cw * 0.58 : cw, fh = Math.min(fw * 0.75, R.orient === "l" ? 80 : 95);
        cabe(fh + (lado ? 2 : 12));
        imgs.forEach((im, j) => {
          const x0 = M + j * (cw + gap), a = linha[j], leg = [a.legenda, a.grupo === "conclusao" ? "(conclusão)" : a.grupo === "nc" ? "(não conformidade)" : ""].filter(Boolean).join(" ") || a.nome;
          doc.setDrawColor(200, 205, 214); doc.rect(x0, y, fw, fh);
          if (im) { const k = Math.min(fw / im.w, fh / im.h), w = im.w * k, h = im.h * k; doc.addImage(im.url, "JPEG", x0 + (fw - w) / 2, y + (fh - h) / 2, w, h); }
          doc.setFontSize(8.5); doc.setTextColor(40, 40, 40); doc.setFont("helvetica", "normal");
          if (lado) doc.text(doc.splitTextToSize(leg, cw - fw - 3), x0 + fw + 3, y + 4);
          else doc.text(doc.splitTextToSize(leg, cw).slice(0, 2), x0, y + fh + 4);
        });
        y += fh + (lado ? 4 : 12);
      }
      y += 4;
    }
    const n = doc.getNumberOfPages();
    for (let p = 1; p <= n; p++) { doc.setPage(p); doc.setFontSize(8); doc.setTextColor(91, 107, 130); doc.setFont("helvetica", "bold"); doc.text("VÉRTICE · Qualidade", M, 12);
      doc.setFont("helvetica", "normal"); doc.text(R.titulo || "", W - M, 12, { align: "right" }); doc.setDrawColor(...AZUL); doc.line(M, 15, W - M, 15);
      doc.text(`Página ${p} de ${n}`, W - M, H - 8, { align: "right" }); }
    baixarBlob(doc.output("blob"), `${(R.titulo || "Relatorio de Qualidade").replace(/[\\/:*?"<>|]+/g, " ")} ${hoje()}.pdf`);
  } catch (e) { console.error(e); aviso("Não foi possível gerar o relatório: " + (e.message || e)); }
}
