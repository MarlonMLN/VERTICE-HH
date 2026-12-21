// ------------------------------------------------------------------ Mapa de Suprimentos (pedido do MARLON, 19/11/2026)
/**
 * Feito a partir da planilha "Mapa_Eletrica_Controle_Solicitacoes_Suprimentos" do MARLON (abas PQ e MAPA).
 * - PQ: a planilha de quantidades do contrato. Ele importa a PQ atualizada a cada revisão; o sistema compara com a anterior
 *   (itens novos, retirados e com quantidade alterada) e guarda o histórico das revisões.
 * - Mapa: os itens de fornecimento da PQ, com as quantidades das LMs, o que já foi solicitado, entregue e o saldo.
 * - Compras: solicitações de compra (SC) com vários itens, comprador, fornecedor, pedido, previsão e o caminho do status
 *   (SC em elaboração → aprovação → cotação → compra → comprado → em trânsito → entregue).
 * - Recebimentos: a baixa do material com nota fiscal, romaneio, transportadora, quem recebeu e onde ficou guardado.
 *   A entrega parcial é aceita; o status da SC muda sozinho para parcial/entregue.
 * - Rastrear: a linha do tempo de cada item (SCs, mudanças de status, notas e romaneios).
 * Tabela "sup_itens" (backend/supabase/suprimentos.sql): todas as contas leem; quem não é cliente grava.
 */
// Fluxo de compra (pedido do MARLON, 02/12/2026): enviada ao suprimentos, postada no Fluig e as aprovações da gerência,
// diretoria e presidência entraram no caminho. "AGUARDANDO APROVAÇÃO" ficou para as SCs antigas.
const SUP_ST = ["SC EM ELABORAÇÃO", "AGUARDANDO DE ACORDO DO FISCAL", "DE ACORDO DO FISCAL", "SEM DE ACORDO DO FISCAL", "ENVIADA AO SUPRIMENTOS", "POSTADA NO FLUIG", "EM APROVAÇÃO PELA GERÊNCIA", "EM APROVAÇÃO PELA DIRETORIA",
  "EM APROVAÇÃO PELA PRESIDÊNCIA", "AGUARDANDO APROVAÇÃO", "AGUARDANDO COTAÇÃO", "EM PROCESSO DE COMPRA", "COMPRADO", "EM TRÂNSITO",
  "PARCIALMENTE ENTREGUE", "ENTREGUE NA OBRA", "CONCLUÍDO", "REPROVADO", "CANCELADO"];
/** Cor de cada status (texto, fundo). */
const SUP_COR = {
  "SC EM ELABORAÇÃO": ["#5F6B7A", "#EEF1F5"], "AGUARDANDO DE ACORDO DO FISCAL": ["#B45309", "#FFF1E0"], "DE ACORDO DO FISCAL": ["#1E7A44", "#E3F5EA"], "SEM DE ACORDO DO FISCAL": ["#B3261E", "#FDE8E8"], "ENVIADA AO SUPRIMENTOS": ["#0E7490", "#E0F4F8"], "POSTADA NO FLUIG": ["#0000CC", "#E5E5FA"],
  "EM APROVAÇÃO PELA GERÊNCIA": ["#8E5A00", "#FFF3D6"], "EM APROVAÇÃO PELA DIRETORIA": ["#9A4D00", "#FFE9D1"], "EM APROVAÇÃO PELA PRESIDÊNCIA": ["#8E2F7A", "#F8E6F4"],
  "AGUARDANDO APROVAÇÃO": ["#8E5A00", "#FFF3D6"], "AGUARDANDO COTAÇÃO": ["#A15C00", "#FFEBD2"],
  "EM PROCESSO DE COMPRA": ["#1F4FC4", "#E6EEFF"], "COMPRADO": ["#1762FD", "#E3ECFF"], "EM TRÂNSITO": ["#6A3FB5", "#EFE7FB"],
  "PARCIALMENTE ENTREGUE": ["#B45309", "#FFF1E0"], "ENTREGUE NA OBRA": ["#1E7A44", "#E3F5EA"], "CONCLUÍDO": ["#1E7A44", "#E3F5EA"],
  "REPROVADO": ["#B3261E", "#FDE8E8"], "CANCELADO": ["#6B6B6B", "#EFEFEF"]
};
/** SC que não conta mais como pedido de material. */
/** "SC-PAR-CAR-EL-2026-001 — Compra de leitos de cabos…": número + descrição/referência da SC (pedido MARLON 27/11/2026). */
const supScRotulo = d => [d?.num || "s/ nº", d?.descricao].filter(Boolean).join(" — ");
/** Nº SC Fluig, Nº LM e Nº Projeto de um item do mapa (os do item + o Fluig das SCs dele). */
const supFluigs = l => [...new Set([...String(l.m.fluig || "").split(/[,;]\s*/), ...l.scs.filter(o => !supScMorta(o.s)).map(o => o.s.dados.fluig)].map(x => String(x || "").trim()).filter(Boolean))];
const supLmNums = l => Object.keys(l.lms || {});
const supScMorta = s => ["REPROVADO", "CANCELADO"].includes(s.dados.status);
const supStatus = st => { const [c, f] = SUP_COR[st] || ["#5F6B7A", "#EEF1F5"]; return `<span class="sup-st" style="color:${c};background:${f}">${esc(st || "—")}</span>`; };
const supNum = v => { if (typeof v === "number") return v; const s = String(v ?? "").trim(); if (!s || s === "-") return 0; const n = Number(s.replace(/\./g, "").replace(",", ".")); return Number.isFinite(n) ? n : Number(s) || 0; };
const supQ = v => num(v, 2);

// ---- Dados (tabela sup_itens: "pq", "pqh:<rev>" histórico, "m:<item>" item do mapa, "sc" solicitação, "rc" recebimento, "cfg")
// Cada técnico monta o seu mapa (pedido do MARLON, 19/11/2026): itens do mapa, SCs, recebimentos e notas fiscais têm
// dono (dados.dono; registro antigo sem dono = quem gravou, coluna autor). O técnico vê e muda só os dele; o administrador
// e o cliente veem todos, e o administrador pode escolher um técnico. PQ, revisões e configuração são comuns.
// O banco confere a mesma regra (backend/supabase/suprimentos.sql), então um técnico não consegue gravar no item de outro.
const SUP_COMUM = new Set(["pq", "pqh", "cfg"]);
const supTudo = () => estado.dados?.sup || [];
const supDono = r => r?.dados?.dono || r?.autor || "";
const supRestrito = () => !ehAdmin() || !!estado.supTec;
// A equipe de suprimentos vê o mapa inteiro e só as SCs que os técnicos já enviaram (fluxo-compras.sql faz o mesmo no banco).
const supVisivel = r => SUP_COMUM.has(r.tipo) || (ehSupEquipe() ? r.tipo !== "sc" || !!r.dados?.envio_em : !ehAdmin() ? supDono(r) === meuId() : !estado.supTec || supDono(r) === estado.supTec);
const supTodos = () => supTudo().filter(supVisivel);
const supNomeConta = id => { const p = (estado.dados?.perfis || []).find(x => x.id === id); return p ? (p.nome || p.email || "") : ""; };
const supTecnicos = () => (estado.dados?.perfis || []).filter(p => ["tecnico", "apropriador"].includes(p.papel) && p.ativo !== false)
  .sort((a, b) => String(a.nome || a.email).localeCompare(String(b.nome || b.email), "pt-BR"));
/** Dono de um registro que vai ser gravado: o que já tinha; o técnico grava sempre como dele; o administrador grava para o
 * técnico escolhido no topo, ou para o dono da SC (recebimento), ou para o técnico da disciplina; sem nenhum, fica dele. */
function supDonoPara(r, lote = []) {
  if (r.dados?.dono) return r.dados.dono;
  const ant = supTudo().find(x => x.id === r.id);
  if (ant?.dados?.dono) return ant.dados.dono;
  if (!ehGerente()) return meuId();
  if (estado.supTec) return estado.supTec;
  if (r.tipo === "rc") { const sc = (r.dados?.itens || []).map(i => scDoRec(r, i)).concat(r.dados?.sc || "").find(Boolean), s = sc && (lote.find(x => x.id === sc) || supTudo().find(x => x.id === sc)); if (s) return supDonoPara(s, lote); }
  const disc = r.dados?.disc || (r.tipo === "sc" && typeof SC_DISC !== "undefined" ? (SC_DISC.find(([k]) => k === r.dados?.discCod) || [, ""])[1] : "");
  return (disc && tecnicoDaDisciplina(disc)) || ant?.autor || meuId();
}
/** Item do mapa que já é de outro técnico (o técnico não pode pegar nem mexer). */
const supItemAlheio = it => { const r = supTudo().find(x => x.id === "m:" + it); return !!r && !ehGerente() && !!supDono(r) && supDono(r) !== meuId(); };
const supTipo = tipo => supTodos().filter(x => x.tipo === tipo);
const supReg = id => supTodos().find(x => x.id === id);
const supPQ = () => supReg("pq")?.dados || null;
const supCfg = () => supReg("cfg")?.dados || {};
// A equipe de suprimentos não mexe no mapa, nas baixas, nas NFs nem na PQ: trabalha só no fluxo das SCs (fluxo-compras.js).
const supEscreve = () => podeEditarFerr("suprimentos") && !ehSupEquipe();
/** Abas do Mapa de Suprimentos (pedido do MARLON, 02/12/2026): o Mapa e as telas dele ficam numa página só, com as abas no topo fixo. */
// Compras OIN (itens fora da PQ, pedido do MARLON, 09/12/2026) ficam numa aba própria, ver oin.js.
const SUP_ABAS_MAPA = [["supmapa", "Mapa"], ["supcompras", "Compras"], ["supoin", "Compras OIN (fora da PQ)"], ["suprec", "Recebimentos"], ["supnf", "Notas fiscais"], ["suppq", "PQ"]];
const supComAbas = t => ({ ...t, html: abasPagina(SUP_ABAS_MAPA, estado.aba, "trocarAba") + t.html });

/** Junta PQ + mapa + SCs + recebimentos: uma linha por item do mapa com tudo calculado. */
function supCalc() {
  const pq = supPQ(), cfg = supCfg(), autoFor = cfg.autoFor !== false;
  const mapa = new Map(supTipo("mapa").map(x => [x.dados.item, x.dados]));
  const scs = supTipo("sc"), recs = supTipo("rc"), porItem = new Map();
  const de = it => { let o = porItem.get(it); if (!o) porItem.set(it, o = { sol: 0, ent: 0, scs: [], recs: [] }); return o; };
  scs.forEach(s => (s.dados.itens || []).forEach(i => { const o = de(i.item); o.scs.push({ s, qtd: supNum(i.qtd) }); if (!supScMorta(s)) o.sol += supNum(i.qtd); }));
  recs.forEach(r => (r.dados.itens || []).forEach(i => { const o = de(i.item); o.recs.push({ r, qtd: supNum(i.qtd), sc: scDoRec(r, i) }); o.ent += supNum(i.qtd); }));
  const linhas = [], vistos = new Set();
  const montar = (p, m) => {
    const it = p?.item || m?.item, o = porItem.get(it) || { sol: 0, ent: 0, scs: [], recs: [] };
    const lms = m?.lms || {}, qLm = Object.values(lms).reduce((s, v) => s + supNum(v), 0), qPq = supNum(p?.qtd);
    const nec = qLm > 0 ? qLm : qPq, falSol = Math.max(0, nec - o.sol), falEnt = Math.max(0, nec - o.ent), pct = nec > 0 ? Math.min(1, o.ent / nec) : 0;
    const vivas = o.scs.filter(x => !supScMorta(x.s)), ult = vivas.slice().sort((a, b) => String(b.s.dados.data || "").localeCompare(String(a.s.dados.data || "")))[0];
    const atrasada = vivas.some(x => x.s.dados.previsao && x.s.dados.previsao < hoje() && !["ENTREGUE NA OBRA", "CONCLUÍDO"].includes(x.s.dados.status));
    let sit;
    if (nec > 0 && o.ent >= nec) sit = "entregue"; else if (o.ent > 0) sit = "parcial"; else if (o.sol > 0) sit = "solicitado"; else if (nec > 0) sit = "sem"; else sit = "semlm";
    const nfs = [...new Set(o.recs.map(x => x.r.dados.nf).filter(Boolean))];
    return { item: it, p, m: m || {}, desc: p?.desc || m?.desc || "", un: p?.un || m?.un || "", disc: m?.disc || "", sec: p?.sec || "", pri: p?.pri || "", qPq, lms, qLm, nec, sol: o.sol, ent: o.ent,
      falSol, falEnt, pct, sit, atrasada, scs: o.scs, recs: o.recs, ult: ult?.s, nfs, foraPq: !!pq && !p, acimaPq: qLm > qPq + 1e-9 && qPq > 0 };
  };
  (pq?.itens || []).forEach(p => {
    if (!p.un) return; const m = mapa.get(p.item);
    const no = m ? !m.fora : !supRestrito() && autoFor && p.pri === "FOR";
    if (no || porItem.has(p.item)) { linhas.push(montar(p, m)); vistos.add(p.item); }
  });
  // Itens com dados no mapa/SC que não estão na PQ atual (retirados numa revisão) continuam visíveis.
  mapa.forEach((m, it) => { if (!vistos.has(it) && !m.fora) { linhas.push(montar(null, m)); vistos.add(it); } });
  porItem.forEach((o, it) => { if (!vistos.has(it)) { linhas.push(montar(null, mapa.get(it) || { item: it })); vistos.add(it); } });
  const ord = it => String(it || "").split(".").map(x => String(x).padStart(5, "0")).join(".");
  linhas.sort((a, b) => ord(a.item).localeCompare(ord(b.item)));
  return linhas;
}
/** SCs do item no Mapa, a mais recente primeiro, cada uma com o status do fluxo de compra (pedido do MARLON, 02/12/2026):
 * ao salvar a SC com o Item PQ o mapa já mostra "SC em elaboração"; depois acompanha enviada, postada no Fluig… entregue. */
function supScsDoItem(x) {
  const vivas = x.scs.filter(o => !supScMorta(o.s)), l = (vivas.length ? vivas : x.scs).slice().sort((a, b) => String(b.s.dados.data || "").localeCompare(String(a.s.dados.data || "")));
  return [...new Map(l.map(o => [o.s.id, o.s])).values()].map(s => `<div class="sup-sc-it">${esc(s.dados.num || "s/ nº")}${s.dados.descricao ? `<small class="mudo">${esc(s.dados.descricao)}</small>` : ""}${supStatus(s.dados.status)}</div>`).join("");
}
// Cores da situação iguais às do mapa em Excel do MARLON (01/12/2026): Entregue na obra verde, Solicitado azul, A solicitar vermelho.
const SUP_SIT = { sem: ["Sem solicitação", "#FF0000", "#FFE5E5"], solicitado: ["Solicitado", "#0000CC", "#E5E5FA"], parcial: ["Parcial", "#B45309", "#FFF1E0"],
  entregue: ["Entregue", "#008000", "#E0F2E0"], semlm: ["Sem quantidade", "#6B6B6B", "#EFEFEF"] };
const supSitHtml = l => { const [t, c, f] = SUP_SIT[l.sit]; return `<span class="sup-st" style="color:${c};background:${f}">${t}</span>${l.atrasada ? `<span class="sup-st" style="color:#B3261E;background:#FDE8E8" title="Previsão de entrega vencida">Atrasado</span>` : ""}`; };

async function gravarSup(regs, silencioso) {
  regs = regs.map(r => SUP_COMUM.has(r.tipo) ? r : { ...r, dados: { ...r.dados, dono: supDonoPara(r, regs) } });
  if (!ehGerente() && regs.some(r => !SUP_COMUM.has(r.tipo) && r.dados.dono !== meuId())) { aviso("Este registro é de outro técnico: só ele ou o administrador podem mudar."); return false; }
  for (let i = 0; i < regs.length; i += 200) {
    const { error } = await sb.from("sup_itens").upsert(regs.slice(i, i + 200));
    if (error && /row-level security|violates row/i.test(error.message || "")) { aviso("O banco recusou: este registro é de outro técnico (ou é da PQ, que só o administrador muda)."); return false; }
    if (error) { const falta = /sup_itens|does not exist|schema cache|relation/i.test(error.message || ""); aviso(falta ? "Falta criar a tabela do Mapa de Suprimentos: rode backend/supabase/suprimentos.sql no SQL Editor do Supabase." : traduzir(error.message)); if (falta) { estado.dados.faltaSup = true; desenhar(); } return false; }
  }
  const ids = new Set(regs.map(r => r.id));
  estado.dados.sup = supTudo().filter(x => !ids.has(x.id)).concat(regs);
  estado.dados.faltaSup = false;
  if (!silencioso) desenhar();
  return true;
}
async function apagarSup(ids) {
  for (let i = 0; i < ids.length; i += 200) { const { error } = await sb.from("sup_itens").delete().in("id", ids.slice(i, i + 200)); if (error) { aviso(traduzir(error.message)); return false; } }
  const s = new Set(ids); estado.dados.sup = supTudo().filter(x => !s.has(x.id)); return true;
}
const supAgora = () => new Date().toISOString();
const supAvisoBanco = () => estado.dados?.faltaSup ? `<p class="erro cartao">Falta criar a tabela do Mapa de Suprimentos no banco: rode o arquivo <b>backend/supabase/suprimentos.sql</b> no SQL Editor do Supabase.</p>` : "";
/** Escolha do técnico no topo (só o administrador). */
const supSelTec = () => ehAdmin() ? `<label class="chip-filtro" title="Ver o mapa de um técnico. O que o administrador cria com um técnico escolhido fica no mapa dele.">Técnico<select onchange="estado.supTec=this.value;estado.supMarc=new Set();desenhar()"><option value="">Todos</option>${supTecnicos().map(p => `<option value="${esc(p.id)}" ${estado.supTec === p.id ? "selected" : ""}>${esc(p.nome || p.email)}</option>`).join("")}</select></label>` : "";
function supTopo(extra = "") {
  const tec = supSelTec();
  const dist = ehGerente() ? `<button class="bt-sec" onclick="supDistribuir()" title="Passa cada item, SC e recebimento sem dono para o técnico da disciplina">👥 Distribuir por disciplina</button>` : "";
  return `${tec}${extra}${dist}${ehGerente() ? `<button class="bt-sec" onclick="importarSup()">📥 Importar PQ / Mapa</button>` : ""}<button class="bt-sec" onclick="exportarSup()">📤 Exportar Excel</button>`;
}
function supFiltro(chave, k, v) { (estado[chave] = estado[chave] || {})[k] = v; desenhar(); }
const supSel = (chave, k, rot, ops, todos = "Todos") => { const f = estado[chave] || {};
  return `<label>${rot}<select onchange="supFiltro('${chave}','${k}',this.value)"><option value="">${todos}</option>${ops.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(f[k] ?? "") === String(v) ? "selected" : ""}>${esc(t)}</option>`; }).join("")}</select></label>`; };
const supBusca = (chave, ph) => `<label class="wla-busca">Buscar<input value="${esc((estado[chave] || {}).q || "")}" placeholder="${ph}" onchange="supFiltro('${chave}','q',this.value)"></label>`;
const supMais = (chave, n) => n > 300 && !estado[chave] ? `<button class="bt-sec" style="margin-top:8px" onclick="estado.${chave}=true;desenhar()">Mostrar todos (${n})</button>` : "";

// ---- Tela 1: Mapa
function telaSupMapa() {
  const L = supCalc(), f = {}, q = "", ed = supEscreve(); // filtros no menu de cada coluna (26/11/2026)
  const discs = [...new Set(L.map(l => l.disc).filter(Boolean))].sort();
  let l = L.filter(x => (!f.disc || x.disc === f.disc) && (!f.sit || (f.sit === "atrasado" ? x.atrasada : f.sit === "acima" ? x.acimaPq : x.sit === f.sit)))
    .filter(x => !q || normItem([x.item, x.desc, x.disc, x.sec, ...x.scs.map(s => s.s.dados.num), ...x.nfs, ...supFluigs(x), ...supLmNums(x), x.m.projeto].join(" ")).includes(q));
  const pq = supPQ();
  const sub = pq ? `PQ ${esc(pq.doc || "")} rev. <b>${esc(pq.rev ?? "—")}</b> importada em ${dataBR(String(pq.em || "").slice(0, 10))} · ${L.length} itens no mapa` : "Importe a PQ para montar o mapa.";
  if (!L.length) return { titulo: "Mapa de Suprimentos", sub, acoes: supTopo(), html: supAvisoBanco() + vazio("Nenhum item no mapa ainda", ehGerente() ? "Clique em <b>Importar PQ / Mapa</b> e escolha a planilha: a aba PQ monta o mapa com os itens de fornecimento e a aba MAPA traz as LMs, solicitações e entregas." : "O administrador ainda não importou a PQ.") };
  const sel = estado.supMarc || (estado.supMarc = new Set());
  const filtros = ed ? `<div class="wla-filtros cartao"><span class="mudo">Marque os itens e clique em Solicitar compra.</span><span class="espaco"></span>
    <button class="primario" onclick="scDoMapa([...(estado.supMarc||[])])" ${sel.size ? "" : "disabled"} title="Abre uma SC nova com os itens marcados">🛒 Solicitar compra${sel.size ? ` (${sel.size})` : ""}</button></div>` : "";
  const bar = p => `<span class="sup-barra" title="${num(p * 100, 0)}% fornecido"><i style="width:${Math.round(p * 100)}%"></i><b>${num(p * 100, 0)}%</b></span>`;
  const linha = x => { const ij = esc(x.item).replace(/'/g, "\\'");
    return `<tr class="${x.foraPq ? "sup-fora" : ""}">${ed ? `<td>${x.sit === "entregue" ? `<span title="100% entregue: não pode ser solicitado de novo">🔒</span>` : `<input type="checkbox" ${sel.has(x.item) ? "checked" : ""} onchange="supMarcar('${ij}',this.checked)">`}</td>` : ""}
    <td class="mono">${esc(x.item)}</td><td class="sup-desc" title="${esc(x.desc)}"><span class="sup-txt">${esc(x.desc)}</span>${x.foraPq ? `<small>Fora da PQ atual</small>` : ""}${x.m.obs ? `<small>${esc(x.m.obs)}</small>` : ""}</td><td>${esc(x.un)}</td><td>${esc(x.disc || "")}${ehAdmin() && !estado.supTec ? (n => n ? `<small class="mudo" style="display:block">${esc(n)}</small>` : "")(supNomeConta(supDono(supReg("m:" + x.item)))) : ""}</td>
    <td class="num">${supQ(x.qPq)}</td><td class="num ${x.acimaPq ? "sup-alerta" : ""}" title="${Object.entries(x.lms).map(([k, v]) => `${k}: ${v === "" ? "sem quantidade" : supQ(supNum(v))}`).join("\n")}">${x.qLm ? supQ(x.qLm) : "—"}</td>
    <td class="num"><b>${supQ(x.nec)}</b></td><td class="num">${supQ(x.sol)}</td><td class="num">${supQ(x.ent)}</td><td class="num ${x.falSol > 0 ? "sup-falta" : ""}">${supQ(x.falSol)}</td><td class="num">${supQ(x.falEnt)}</td>
    <td>${bar(x.pct)}</td><td class="sup-sits">${supSitHtml(x)}</td><td class="sup-scs">${supScsDoItem(x)}</td>
    <td class="mono">${supFluigs(x).map(esc).join("<br>")}</td><td class="mono">${supLmNums(x).map(esc).join("<br>")}</td><td class="mono">${esc(x.m.projeto || "")}</td><td class="nf-cel">${x.nfs.map(linkNf).join(" ")}</td><td class="sup-arm">${supArmazenagem(x)}</td>
    <td class="wla-bts"><button class="bt-ic" title="Rastrear o material" onclick="dialogoSupRastro('${ij}')">🔍</button>${ed ? `<button class="bt-ic" title="Dar baixa (entrega) deste item, em uma ou várias compras" onclick="dialogoSupBaixaItem('${ij}')">📦</button><button class="bt-ic" title="Disciplina, LMs e observação" onclick="dialogoSupItem('${ij}')">✏️</button>` : ""}</td></tr>`; };
  const html = supAvisoBanco() + filtros + `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab sup-mapa"><thead><tr>${ed ? `<th class="sxp"><input type="checkbox" title="Marcar os itens com falta de solicitação" onchange="supMarcarTodos(this.checked)"></th>` : ""}
    <th class="sxp">Item</th><th class="sup-desc sxp">Descrição</th><th class="sxp">Un.</th><th class="sxl">Disciplina</th><th class="sxp" title="Quantidade total da PQ (contrato + TACs)">Qtd. PQ</th><th class="sxl" title="Soma das listas de material (LMs)">Qtd. LMs</th>
    <th class="sxl" title="Quantidade a fornecer: LMs; sem LM, a PQ">A fornecer</th><th class="sxs">Solicitado</th><th class="sxe">Entregue</th><th class="sxs" title="A fornecer − solicitado">Falta solicitar</th><th class="sxe" title="A fornecer − entregue">Saldo a entregar</th><th class="sxt">% fornecido</th><th class="sxe">Situação</th><th class="sxs" title="Cada SC do item com o status da compra (em elaboração, enviada ao suprimentos, postada no Fluig, aprovações… entregue)">SC · status da compra</th><th class="sxs" title="Número da SC no Fluig">Nº SC Fluig</th><th class="sxl" title="Listas de material">Nº LM</th><th class="sxl" title="Número do projeto / desenho">Nº Projeto</th><th class="sxe">Notas fiscais</th><th class="sxe sup-arm" title="Onde o material ficou, quem recebeu e quem é o responsável (das baixas)">Armazenamento</th><th class="sxp"></th></tr></thead>
    <tbody>${supComResumos(l.slice(0, estado.supMaisM ? l.length : 300), pq, linha, (ed ? 1 : 0) + 20) || `<tr><td colspan="21" class="mudo">Nenhum item com esses filtros.</td></tr>`}</tbody></table></div>${supMais("supMaisM", l.length)}</div>`;
  return { titulo: "Mapa de Suprimentos", sub, acoes: supTopo(), html };
}
/** Linhas do mapa com as linhas de resumo da PQ (itens-pai sem unidade) acima, coloridas pelo nível como no mapa em Excel
 * do MARLON (01/12/2026): nível 1 laranja, 2 amarelo-ouro, 3 amarelo-claro, 4 creme; os itens ficam em branco. */
function supComResumos(l, pq, linha, nCols) {
  const res = new Map((pq?.itens || []).filter(p => !p.un && p.item).map(p => [String(p.item), p])), feitos = new Set();
  return l.map(x => {
    const seg = String(x.item || "").split("."); let cab = "";
    for (let k = 1; k < seg.length; k++) {
      const it = seg.slice(0, k).join("."), p = res.get(it); if (!p || feitos.has(it)) continue; feitos.add(it);
      const nv = Math.min(k, 4), vazias = nCols - (nCols > 20 ? 3 : 2);
      cab += `<tr class="mc-sec sup-res sup-n${nv}" data-nivel="${k}">${nCols > 20 ? "<td></td>" : ""}<td class="mono">${esc(it)}</td><td class="sup-desc">${esc(p.desc || "")}</td>${"<td></td>".repeat(vazias)}</tr>`;
    }
    return cab + linha(x);
  }).join("");
}
/** Armazenamento do item no Mapa (pedido do MARLON, 01/12/2026): onde ficou, quem recebeu e o responsável, de cada baixa
 * (sem repetir o mesmo local/pessoas), a mais recente primeiro. */
function supArmazenagem(x) {
  const vistos = new Set();
  return [...(x.recs || [])].sort((a, b) => String(b.r.dados.data || "").localeCompare(String(a.r.dados.data || ""))).map(({ r }) => {
    const d = r.dados, k = [d.local, d.recebido, d.resp].map(v => normItem(v || "")).join("|");
    if (k === "||" || vistos.has(k)) return ""; vistos.add(k);
    return `<div class="sup-arm-it">${d.local ? `<b>📍 ${esc(d.local)}</b>` : `<b class="mudo">📍 local não informado</b>`}${d.recebido ? `<small>Recebido por ${esc(d.recebido)}</small>` : ""}${d.resp ? `<small>Responsável: ${esc(d.resp)}</small>` : ""}</div>`;
  }).join("");
}
function supMarcar(it, on) { const s = estado.supMarc || (estado.supMarc = new Set()); on ? s.add(it) : s.delete(it); desenhar(); }
function supMarcarTodos(on) { const s = estado.supMarc = new Set(); if (on) supCalc().filter(x => x.falSol > 0).forEach(x => s.add(x.item)); desenhar(); }

/** Disciplina, LMs (nome e quantidade) e observação de um item do mapa. */
function dialogoSupItem(it) {
  const x = supCalc().find(l => l.item === it); if (!x) return;
  const reg = supReg("m:" + it), d = reg?.dados || { item: it }, lms = Object.entries(d.lms || {});
  const todasLm = [...new Set(supTipo("mapa").flatMap(m => Object.keys(m.dados.lms || {})))].sort();
  const discs = [...new Set(supTipo("mapa").map(m => m.dados.disc).filter(Boolean).concat(["ELÉTRICA", "MECÂNICA", "TUBULAÇÃO", "ESTRUTURAS METÁLICAS", "CALDEIRARIA", "CIVIL", "INSTRUMENTAÇÃO"]))].sort();
  const lmLinha = (n = "", v = "") => `<div class="linha-campos sup-lm"><label>Nº da LM (lista de material)<input class="supLmN" list="supLms" value="${esc(n)}" placeholder="LM-1310KN-E-500054_Rev_0"></label><label>Quantidade<input class="supLmQ" type="number" step="any" value="${esc(String(v))}"></label></div>`;
  dialogo(`Item ${esc(it)}`, `<p class="mudo" style="margin:0 0 8px">${esc(x.desc)} · ${esc(x.un)} · PQ ${supQ(x.qPq)}</p>
    <div class="linha-campos"><label>Disciplina<input id="supDisc" list="supDiscs" value="${esc(d.disc || "")}"></label><label class="wla-colck" style="align-self:end"><input type="checkbox" id="supNoMapa" ${d.fora ? "" : "checked"}> Mostrar no mapa</label></div>
    <datalist id="supDiscs">${discs.map(o => `<option value="${esc(o)}">`).join("")}</datalist><datalist id="supLms">${todasLm.map(o => `<option value="${esc(o)}">`).join("")}</datalist>
    <div class="linha-campos"><label>Nº SC Fluig<input id="supFluig" value="${esc(d.fluig || "")}" placeholder="Ex.: 123456 (separe vários por vírgula)"></label><label>Nº Projeto<input id="supProjeto" value="${esc(d.projeto || "")}" placeholder="Ex.: 1310KN-E-500054"></label></div>
    <div id="supLmsBox">${(lms.length ? lms : [["", ""]]).map(([n, v]) => lmLinha(n, v)).join("")}</div>
    <button class="bt-sec" type="button" onclick="document.getElementById('supLmsBox').insertAdjacentHTML('beforeend', ${esc(JSON.stringify(lmLinha()))})">＋ Outra LM</button>
    <label>Observação<textarea id="supObs" rows="2">${esc(d.obs || "")}</textarea></label>
    ${ehGerente() ? `<label>Técnico responsável (só ele mexe neste item)<select id="supDono"><option value="">Pela disciplina</option>${supTecnicos().map(p => `<option value="${esc(p.id)}" ${reg && supDono(reg) === p.id ? "selected" : ""}>${esc(p.nome || p.email)}</option>`).join("")}<option value="${esc(meuId())}" ${reg && supDono(reg) === meuId() ? "selected" : ""}>Administrador (só eu)</option></select></label>` : ""}`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const l = {}; document.querySelectorAll("#supLmsBox .sup-lm").forEach(r => { const n = r.querySelector(".supLmN").value.trim(), v = r.querySelector(".supLmQ").value; if (n) l[n] = v === "" ? "" : supNum(v); });
      gravarSup([{ id: "m:" + it, tipo: "mapa", atualizado_em: supAgora(), dados: { ...d, item: it, desc: x.desc, un: x.un, disc: val("supDisc").trim().toUpperCase(), lms: l, fluig: val("supFluig").trim(), projeto: val("supProjeto").trim().toUpperCase(), obs: val("supObs").trim(), fora: !document.getElementById("supNoMapa").checked, ...(ehGerente() ? { dono: val("supDono") || (tecnicoDaDisciplina(val("supDisc")) || reg?.autor || meuId()) } : {}) } }]).then(ok => ok && aviso("Item salvo."));
    } }]);
}

/** Linha do tempo de um item: solicitações, mudanças de status e recebimentos (nota fiscal / romaneio). */
function dialogoSupRastro(it) {
  const x = supCalc().find(l => l.item === it); if (!x) return;
  const ev = [], un = esc(x.un), ent = supEntreguePorSc();
  x.scs.forEach(({ s, qtd }) => {
    const d = s.dados; (d.hist || [{ em: d.data, status: d.status, por: d.solicitante }]).filter(h => !h.rc).forEach(h => ev.push({ em: String(h.em || "").slice(0, 10), t: `<b>SC ${esc(d.num || "s/ nº")}</b> ${supStatus(h.status)} ${h.txt ? esc(h.txt) : ""}`, sub: `Solicitado ${supQ(qtd)} ${un} · ${esc(h.por || "")}` }));
    if (d.previsao) ev.push({ em: d.previsao, t: `Previsão de entrega da SC ${esc(d.num || "")}${d.fornecedor ? ` · ${esc(d.fornecedor)}` : ""}${d.pedido ? ` · pedido ${esc(d.pedido)}` : ""}`, sub: d.previsao < hoje() && !["ENTREGUE NA OBRA", "CONCLUÍDO"].includes(d.status) ? "Vencida" : "", prev: true });
  });
  // Cada entrega com a sua NF e o seu romaneio, a SC que ela baixou e quanto já tinha chegado até ali.
  let acum = 0;
  x.recs.slice().sort((a, b) => String(a.r.dados.data || "").localeCompare(String(b.r.dados.data || ""))).forEach(({ r, qtd, sc }, k) => { const d = r.dados; acum += qtd;
    const scNum = supReg(sc)?.dados.num;
    ev.push({ em: d.data || "", ok: true, t: `<b>Entrega ${k + 1}: ${supQ(qtd)} ${un}</b>${scNum ? ` · SC ${esc(scNum)}` : ""}
      <span class="sup-docs"><span>NF ${d.nf ? linkNf(d.nf) : `<i>sem NF</i>`}</span><span>Romaneio ${d.romaneio ? `<b>${esc(d.romaneio)}</b>` : `<i>sem romaneio</i>`}</span></span>`,
      sub: [`Entregue até aqui: ${supQ(acum)} de ${supQ(x.nec)} ${x.un}`, d.fornecedor, d.transportadora, d.recebido ? "recebido por " + d.recebido : "", d.local, d.origem === "planilha" ? "importado da planilha" : ""].filter(Boolean).map(esc).join(" · ") });
  });
  ev.sort((a, b) => String(a.em).localeCompare(String(b.em)));
  const porSc = x.scs.filter(o => !supScMorta(o.s)).map(({ s, qtd }) => { const e = ent.get(s.id + "|" + it) || 0;
    return `<tr><td class="mono">${esc(s.dados.num || "s/ nº")}${s.dados.descricao ? `<small class="mudo" style="display:block;font-family:inherit">${esc(s.dados.descricao)}</small>` : ""}${s.dados.fluig ? `<small class="mudo" style="display:block">Fluig ${esc(s.dados.fluig)}</small>` : ""}</td><td>${supStatus(s.dados.status)}</td><td class="num">${supQ(qtd)}</td><td class="num">${supQ(e)}</td><td class="num ${qtd - e > 1e-9 ? "sup-falta" : ""}">${supQ(Math.max(0, qtd - e))}</td></tr>`; }).join("");
  const rodape = x.nec > 0 && x.falEnt <= 1e-9 ? `<div class="sup-fim ok">✅ Fornecimento completo: todo o material foi entregue. Saldo de fornecimento = 0 ${un}.</div>`
    : x.nec > 0 ? `<div class="sup-fim">Saldo de fornecimento: <b>${supQ(x.falEnt)} ${un}</b> a entregar (${num(x.pct * 100, 0)}% entregue).${x.falSol > 1e-9 ? ` Falta solicitar ${supQ(x.falSol)} ${un}.` : ""}</div>` : "";
  dialogo(`Rastrear item ${esc(it)}`, `<p style="margin:0 0 6px"><b>${esc(x.desc)}</b></p>${supFluigs(x).length || supLmNums(x).length || x.m.projeto ? `<p class="mudo" style="margin:0 0 6px;font-size:12.5px">${[supFluigs(x).length ? "SC Fluig " + supFluigs(x).join(", ") : "", supLmNums(x).length ? "LM " + supLmNums(x).join(", ") : "", x.m.projeto ? "Projeto " + x.m.projeto : ""].filter(Boolean).map(esc).join(" · ")}</p>` : ""}
    <div class="sup-resumo"><div><small>A fornecer</small><b>${supQ(x.nec)} ${un}</b></div><div><small>Solicitado</small><b>${supQ(x.sol)}</b></div><div><small>Entregue</small><b>${supQ(x.ent)}</b></div><div><small>Saldo</small><b>${supQ(x.falEnt)}</b></div><div><small>Entregas</small><b>${x.recs.length}</b></div><div><small>Situação</small>${supSitHtml(x)}</div></div>
    ${porSc ? `<table class="wla-tab sup-tab sup-mini"><thead><tr><th>SC</th><th>Status</th><th>Solicitado</th><th>Entregue</th><th>Saldo</th></tr></thead><tbody>${porSc}</tbody></table>` : ""}
    ${ev.length ? `<ol class="sup-tempo">${ev.map(e => `<li class="${e.ok ? "ok" : e.prev ? "prev" : ""}"><span>${e.em ? dataBR(e.em) : "sem data"}</span><div>${e.t}${e.sub ? `<small>${e.sub}</small>` : ""}</div></li>`).join("")}</ol>` : `<p class="mudo">Nenhuma solicitação ou entrega deste item ainda.</p>`}
    ${rodape}`, [{ texto: "Fechar" }]);
  document.getElementById("dlg").classList.add("largo");
}

// ---- Tela 2: Compras (solicitações de compra)
function telaSupCompras() {
  const f = {}, q = "", ed = supEscreve(), L = supCalc(), porIt = new Map(L.map(l => [l.item, l]));
  const todas = supTipo("sc"), entregue = supEntreguePorSc();
  const uniq = k => [...new Set(todas.map(s => s.dados[k]).filter(Boolean))].sort();
  let l = todas.filter(s => (!f.st || (f.st === "abertas" ? !["ENTREGUE NA OBRA", "CONCLUÍDO", "REPROVADO", "CANCELADO"].includes(s.dados.status) : f.st === "atrasadas" ? supScAtrasada(s) : s.dados.status === f.st))
    && (!f.comprador || s.dados.comprador === f.comprador) && (!f.disc || s.dados.disc === f.disc))
    .filter(s => !q || normItem([s.dados.num, s.dados.descricao, s.dados.fluig, s.dados.solicitante, s.dados.comprador, s.dados.fornecedor, s.dados.pedido, s.dados.obs, ...(s.dados.itens || []).map(i => i.item + " " + (porIt.get(i.item)?.desc || ""))].join(" ")).includes(q));
  l.sort((a, b) => String(b.dados.data || "").localeCompare(String(a.dados.data || "")));
  const filtros = ""; // filtros no menu de cada coluna (26/11/2026)
  const linha = s => { const d = s.dados, idj = esc(s.id), it = d.itens || [], tot = it.reduce((a, i) => a + supNum(i.qtd), 0), ent = it.reduce((a, i) => a + Math.min(supNum(i.qtd), entregue.get(s.id + "|" + i.item) || 0), 0);
    const nomes = it.slice(0, 3).map(i => `${esc(i.item)} ${esc((porIt.get(i.item)?.desc || "").slice(0, 40))}`).join("<br>") + (it.length > 3 ? `<br><span class="mudo">+${it.length - 3} itens</span>` : "");
    return `<tr><td class="mono"><b>${esc(d.num || "s/ nº")}</b>${d.descricao ? `<small style="display:block;font-family:inherit;font-weight:400">${esc(d.descricao)}</small>` : ""}${d.prioridade === "Urgente" ? `<br><span class="sup-st" style="color:#B3261E;background:#FDE8E8">Urgente</span>` : ""}</td><td>${d.data ? dataBR(d.data) : ""}</td><td>${esc(d.solicitante || "")}</td><td>${esc(d.comprador || "")}</td><td>${esc(d.disc || "")}</td>
      <td class="sup-desc">${nomes}</td><td>${supStatus(d.status)}${supScAtrasada(s) ? `<br><span class="sup-st" style="color:#B3261E;background:#FDE8E8">Atrasada</span>` : ""}</td><td class="mono">${esc(d.fluig || "")}</td><td>${esc(d.fornecedor || "")}</td><td>${esc(d.pedido || "")}</td>
      <td>${d.necessidade ? dataBR(d.necessidade) : ""}</td><td>${d.previsao ? dataBR(d.previsao) : ""}</td><td><span class="sup-barra"><i style="width:${tot ? Math.round(ent / tot * 100) : 0}%"></i><b>${tot ? num(ent / tot * 100, 0) : 0}%</b></span></td>
      <td class="wla-bts">${scEhDoc(s) ? `<button class="bt-ic" title="Abrir a solicitação (abas e itens)" onclick="estado.ferramenta='suprimentos';abrirSc('${idj}');trocarAba('supsol')">📄</button>` : ""}${ed ? `<button class="bt-ic" title="Dar baixa: receber com nota fiscal / romaneio" onclick="dialogoSupRec(null,'${idj}')">📦</button><button class="bt-ic" title="Editar / mudar status" onclick="dialogoSupSc('${idj}')">✏️</button><button class="bt-ic" title="Excluir" onclick="excluirSup('${idj}')">🗑️</button>` : `<button class="bt-ic" title="Ver" onclick="dialogoSupSc('${idj}')">👁️</button>`}</td></tr>`; };
  const html = supAvisoBanco() + filtros + `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab"><thead><tr><th>Nº SC</th><th>Data</th><th>Solicitado por</th><th>Comprador</th><th>Disciplina</th><th class="sup-desc">Itens</th><th>Status</th><th>Nº SC Fluig</th><th>Fornecedor</th><th>Nº pedido</th><th>Necessário em</th><th>Previsão de entrega</th><th>Entregue</th><th></th></tr></thead>
    <tbody>${l.slice(0, estado.supMaisC ? l.length : 300).map(linha).join("") || `<tr><td colspan="14" class="mudo">Nenhuma solicitação com esses filtros.</td></tr>`}</tbody></table></div>${supMais("supMaisC", l.length)}</div>`;
  return { titulo: "Mapa de Suprimentos · Compras", sub: "Solicitações de compra (SC): do pedido do campo até a entrega na obra.", acoes: (ed ? `<button class="primario" onclick="novaSc();trocarAba('supsol')">＋ Nova SC</button>` : "") + supTopo(), html };
}
/** Quanto já foi recebido de cada item em cada SC ("idSC|item" → quantidade). */
/** SC de cada item recebido: a do item (baixa de várias compras do mesmo item) ou a do recebimento. */
const scDoRec = (r, i) => i.sc || r.dados.sc || "";
function supEntreguePorSc() { const m = new Map(); supTipo("rc").forEach(r => (r.dados.itens || []).forEach(i => { const k = scDoRec(r, i) + "|" + i.item; m.set(k, (m.get(k) || 0) + supNum(i.qtd)); })); return m; }
const supScAtrasada = s => !!s.dados.previsao && s.dados.previsao < hoje() && !["ENTREGUE NA OBRA", "CONCLUÍDO", "REPROVADO", "CANCELADO"].includes(s.dados.status);
function supProxNum() { const a = hoje().slice(0, 4), n = supTipo("sc").map(s => (/^SC-(\d{4})-(\d+)$/.exec(s.dados.num || "") || [])).filter(m => m[1] === a).map(m => +m[2]); return `SC-${a}-${String((n.length ? Math.max(...n) : 0) + 1).padStart(3, "0")}`; }

/** Nova / editar solicitação de compra. itensIni = itens marcados no mapa (com a falta de solicitação). */
function dialogoSupSc(id, itensIni = []) {
  const reg = id ? supReg(id) : null, ed = supEscreve(), L = supCalc(), porIt = new Map(L.map(l => [l.item, l]));
  const d = reg?.dados || { data: hoje(), solicitante: estado.perfil?.nome || "", status: "SC EM ELABORAÇÃO", prioridade: "Normal",
    disc: [...new Set(itensIni.map(i => porIt.get(i)?.disc).filter(Boolean))][0] || "", itens: itensIni.map(i => ({ item: i, qtd: porIt.get(i)?.falSol || "" })) };
  const pessoas = k => [...new Set(supTipo("sc").map(s => s.dados[k]).filter(Boolean))].sort();
  const dl = (idl, ops) => `<datalist id="${idl}">${[...new Set(ops.filter(Boolean))].sort().map(o => `<option value="${esc(o)}">`).join("")}</datalist>`;
  const itLinha = (i = {}) => `<div class="linha-campos sup-it"><label>Item da PQ<input class="supItI" list="supItens" value="${esc(i.item || "")}" placeholder="Nº do item ou descrição" onchange="supItemDigitado(this)"><small class="mudo">${esc(porIt.get(i.item)?.desc || "")}</small></label><label>Quantidade<input class="supItQ" type="number" step="any" value="${esc(String(i.qtd ?? ""))}"></label><button type="button" class="bt-ic" title="Tirar" onclick="this.parentElement.remove()">✕</button></div>`;
  const d0 = (k, rot, tipo = "text", extra = "") => `<label>${rot}<input id="sc_${k}" type="${tipo}" value="${esc(d[k] || "")}" ${extra} ${ed ? "" : "disabled"}></label>`;
  dialogo(id ? `Solicitação ${esc(d.num || "")}` : "Nova solicitação de compra", `
    <div class="linha-campos">${d0("descricao", "Descrição / referência da SC", "text", `placeholder="Ex.: Compra de leitos de cabos e acessórios para a EL. 544,00" style="min-width:min(100%,420px)"`)}${d0("fluig", "Nº SC Fluig")}</div>
    <div class="linha-campos">${d0("num", "Nº SC", "text", `placeholder="${supProxNum()} (automático)"`)}${d0("data", "Data da solicitação", "date")}<label>Prioridade<select id="sc_prioridade" ${ed ? "" : "disabled"}>${["Normal", "Urgente"].map(o => `<option ${d.prioridade === o ? "selected" : ""}>${o}</option>`).join("")}</select></label></div>
    <div class="linha-campos">${d0("solicitante", "Solicitado por", "text", `list="scPess"`)}${d0("comprador", "Responsável pela compra", "text", `list="scComp"`)}${d0("disc", "Disciplina", "text", `list="supDiscs2"`)}</div>
    ${dl("scPess", pessoas("solicitante").concat(estado.perfil?.nome || ""))}${dl("scComp", pessoas("comprador"))}${dl("supDiscs2", L.map(l => l.disc))}
    <div class="linha-campos"><label>Status<select id="sc_status" ${ed ? "" : "disabled"}>${SUP_ST.map(o => `<option ${d.status === o ? "selected" : ""}>${o}</option>`).join("")}</select></label>${d0("necessidade", "Necessário na obra em", "date")}${d0("previsao", "Previsão de entrega", "date")}</div>
    <div class="linha-campos">${d0("fornecedor", "Fornecedor", "text", `list="scForn"`)}${d0("pedido", "Nº pedido de compra (PC)")}${d0("valor", "Valor do pedido (R$)", "number", `step="any"`)}</div>${dl("scForn", pessoas("fornecedor"))}
    ${scEhDoc(reg) ? `<p class="mudo" style="margin:10px 0 4px">Os itens desta SC são editados em <b>Solicitação de Compras</b> (📄). ${(d.itens || []).length} item(ns) ligados à PQ.</p><div id="supItsBox" hidden></div>` : `<h4 style="margin:10px 0 4px">Itens</h4><div id="supItsBox">${(d.itens?.length ? d.itens : [{}]).map(itLinha).join("")}</div>`}
    ${ed && !scEhDoc(reg) ? `<button class="bt-sec" type="button" onclick="document.getElementById('supItsBox').insertAdjacentHTML('beforeend', ${esc(JSON.stringify(itLinha()))})">＋ Outro item</button>` : ""}
    <datalist id="supItens">${L.map(l => `<option value="${esc(l.item)}">${esc(l.desc.slice(0, 80))} · falta solicitar ${supQ(l.falSol)} ${esc(l.un)}</option>`).join("")}</datalist>
    <label>Observação<textarea id="sc_obs" rows="2" ${ed ? "" : "disabled"}>${esc(d.obs || "")}</textarea></label>
    ${id ? supEntregasDaSc(id, porIt) : ""}
    ${(d.hist || []).length ? `<details class="sup-hist"><summary>Histórico (${d.hist.length})</summary><ol class="sup-tempo">${d.hist.map(h => `<li class="${h.rc ? "ok" : ""}"><span>${dataBR(String(h.em || "").slice(0, 10))}</span><div>${supStatus(h.status)} ${esc(h.txt || "")}<small>${esc(h.por || "")}</small></div></li>`).join("")}</ol></details>` : ""}`,
  ed ? [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
    const itens = []; document.querySelectorAll("#supItsBox .sup-it").forEach(r => { const it = supItemCod(r.querySelector(".supItI").value), q = r.querySelector(".supItQ").value; if (it && q !== "") itens.push({ item: it, qtd: supNum(q) }); });
    if (scEhDoc(reg)) itens.push(...(d.itens || []));
    else if (!itens.length) { aviso("Coloque pelo menos um item com quantidade."); return false; }
    const n = { ...d, num: val("sc_num").trim() || d.num || supProxNum(), descricao: val("sc_descricao").trim(), fluig: val("sc_fluig").trim(), data: val("sc_data"), prioridade: val("sc_prioridade"), solicitante: val("sc_solicitante").trim(), comprador: val("sc_comprador").trim().toUpperCase(),
      disc: val("sc_disc").trim().toUpperCase(), status: val("sc_status"), necessidade: val("sc_necessidade"), previsao: val("sc_previsao"), fornecedor: val("sc_fornecedor").trim().toUpperCase(), pedido: val("sc_pedido").trim(), valor: val("sc_valor"), obs: val("sc_obs").trim(), itens };
    const hist = (d.hist || []).slice(), quem = estado.perfil?.nome || "";
    if (!id) hist.push({ em: supAgora(), status: n.status, por: quem, txt: "Solicitação criada" });
    else if (d.status !== n.status) hist.push({ em: supAgora(), status: n.status, por: quem, txt: `Status: ${d.status || "—"} → ${n.status}` });
    if (id && d.previsao !== n.previsao && n.previsao) hist.push({ em: supAgora(), status: n.status, por: quem, txt: `Previsão de entrega: ${d.previsao ? dataBR(d.previsao) + " → " : ""}${dataBR(n.previsao)}` });
    n.hist = hist; n.criado = d.criado || hoje();
    gravarSup([{ id: id || "sc:" + novoId(), tipo: "sc", atualizado_em: supAgora(), dados: n }]).then(ok => { if (ok) { if (!id) estado.supMarc = new Set(); aviso("Solicitação salva."); } });
  } }] : [{ texto: "Fechar" }]);
  document.getElementById("dlg").classList.add("largo");
}
/** Entregas da SC: por item, solicitado × entregue × saldo; e cada entrega com a quantidade, a NF e o romaneio. */
function supEntregasDaSc(id, porIt) {
  const sc = supReg(id); if (!sc) return "";
  const recs = supTipo("rc").flatMap(r => (r.dados.itens || []).filter(i => scDoRec(r, i) === id).map(i => ({ r, i }))).sort((a, b) => String(a.r.dados.data || "").localeCompare(String(b.r.dados.data || "")));
  const ent = new Map(); recs.forEach(({ i }) => ent.set(i.item, (ent.get(i.item) || 0) + supNum(i.qtd)));
  const its = sc.dados.itens || []; if (!its.length && !recs.length) return "";
  const tudo = its.length && its.every(i => (ent.get(i.item) || 0) >= supNum(i.qtd) - 1e-9);
  const tab = its.map(i => { const q = supNum(i.qtd), e = ent.get(i.item) || 0, un = esc(porIt.get(i.item)?.un || "");
    return `<tr><td class="mono">${esc(i.item)}</td><td class="sup-desc">${esc((porIt.get(i.item)?.desc || "").slice(0, 70))}</td><td class="num">${supQ(q)} ${un}</td><td class="num">${supQ(e)}</td><td class="num ${q - e > 1e-9 ? "sup-falta" : ""}">${supQ(Math.max(0, q - e))}</td></tr>`; }).join("");
  const lista = recs.map(({ r, i }) => { const d = r.dados;
    return `<li class="ok"><span>${d.data ? dataBR(d.data) : "sem data"}</span><div><b>${supQ(supNum(i.qtd))} ${esc(porIt.get(i.item)?.un || "")}</b> do item ${esc(i.item)} <span class="sup-docs"><span>NF ${d.nf ? linkNf(d.nf) : "<i>sem NF</i>"}</span><span>Romaneio ${d.romaneio ? `<b>${esc(d.romaneio)}</b>` : "<i>sem romaneio</i>"}</span></span><small>${[d.recebido ? "recebido por " + d.recebido : "", d.local].filter(Boolean).map(esc).join(" · ")}</small></div></li>`; }).join("");
  return `<details class="sup-hist" open><summary>Entregas (${new Set(recs.map(x => x.r.id)).size})</summary>
    <table class="wla-tab sup-tab sup-mini"><thead><tr><th>Item</th><th class="sup-desc">Descrição</th><th>Solicitado</th><th>Entregue</th><th>Saldo</th></tr></thead><tbody>${tab}</tbody></table>
    ${lista ? `<ol class="sup-tempo">${lista}</ol>` : `<p class="mudo" style="font-size:13px">Nada entregue ainda.</p>`}
    ${tudo ? `<div class="sup-fim ok">✅ SC entregue por completo: saldo de fornecimento = 0.</div>` : ""}</details>`;
}
/** Aceita "3.4.1.2.1", "3.4.1.2.1 — descrição" ou parte da descrição. */
function supItemCod(t) {
  const s = String(t || "").trim(); if (!s) return ""; const L = supCalc(), cod = s.split(/\s+[—-]\s+|\s+/)[0];
  if (L.some(l => l.item === cod)) return cod; if ((supPQ()?.itens || []).some(p => p.item === cod)) return cod;
  const q = normItem(s), achou = L.filter(l => normItem(l.desc).includes(q)); return achou.length === 1 ? achou[0].item : cod;
}
function supItemDigitado(el) { const it = supItemCod(el.value), x = supCalc().find(l => l.item === it) || (supPQ()?.itens || []).find(p => p.item === it); el.value = it; const sm = el.parentElement.querySelector("small"); if (sm) sm.textContent = x?.desc || "Item não encontrado na PQ"; const q = el.closest(".sup-it").querySelector(".supItQ"); if (q && !q.value && x?.falSol) q.value = x.falSol; }

// ---- Tela 3: Recebimentos (baixa com nota fiscal e romaneio)
function telaSupRec() {
  const f = {}, q = "", ed = supEscreve(), porIt = new Map(supCalc().map(l => [l.item, l]));
  const todas = supTipo("rc"), scDe = id => supReg(id)?.dados || {};
  let l = todas.filter(r => !q || normItem([r.dados.nf, r.dados.romaneio, r.dados.fornecedor, r.dados.transportadora, r.dados.recebido, r.dados.local, scDe(r.dados.sc).num, ...(r.dados.itens || []).map(i => scDe(i.sc).num), ...(r.dados.itens || []).map(i => i.item + " " + (porIt.get(i.item)?.desc || ""))].join(" ")).includes(q))
    .filter(r => !f.mes || String(r.dados.data || "").slice(0, 7) === f.mes);
  l.sort((a, b) => String(b.dados.data || "").localeCompare(String(a.dados.data || "")));
  const meses = [...new Set(todas.map(r => String(r.dados.data || "").slice(0, 7)).filter(Boolean))].sort().reverse().map(m => [m, m.slice(5) + "/" + m.slice(0, 4)]);
  const filtros = ""; // filtros no menu de cada coluna (26/11/2026)
  const linha = r => { const d = r.dados, idj = esc(r.id), it = d.itens || [];
    return `<tr><td>${d.data ? dataBR(d.data) : "sem data"}</td><td class="mono"><b>${d.nf ? linkNf(d.nf) : "—"}</b></td><td class="mono">${esc(d.romaneio || "")}</td><td class="mono">${[...new Set((it.length ? it.map(i => scDoRec(r, i)) : [d.sc]).map(x => scDe(x).num).filter(Boolean))].map(esc).join("<br>")}</td><td>${esc(d.fornecedor || "")}</td><td>${esc(d.transportadora || "")}</td>
      <td class="sup-desc">${it.slice(0, 3).map(i => `${supQ(supNum(i.qtd))} ${esc(porIt.get(i.item)?.un || "")} · ${esc(i.item)} ${esc((porIt.get(i.item)?.desc || "").slice(0, 36))}`).join("<br>")}${it.length > 3 ? `<br><span class="mudo">+${it.length - 3} itens</span>` : ""}</td>
      <td>${esc(d.recebido || "")}</td><td>${esc(d.resp || "")}</td><td>${esc(d.local || "")}</td><td class="wla-bts">${ed ? `<button class="bt-ic" title="Editar" onclick="dialogoSupRec('${idj}')">✏️</button><button class="bt-ic" title="Excluir" onclick="excluirSup('${idj}')">🗑️</button>` : ""}</td></tr>`; };
  const html = supAvisoBanco() + filtros + `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab"><thead><tr><th>Data</th><th>Nota fiscal</th><th>Romaneio</th><th>Nº SC</th><th>Fornecedor</th><th>Transportadora</th><th class="sup-desc">Itens recebidos</th><th>Recebido por</th><th>Responsável</th><th>Armazenado em</th><th></th></tr></thead>
    <tbody>${l.slice(0, estado.supMaisR ? l.length : 300).map(linha).join("") || `<tr><td colspan="11" class="mudo">Nenhum recebimento ainda. Dê baixa pelo botão 📦 da solicitação em Compras.</td></tr>`}</tbody></table></div>${supMais("supMaisR", l.length)}</div>`;
  return { titulo: "Mapa de Suprimentos · Recebimentos", sub: "Baixa do material na obra: nota fiscal, romaneio, quem recebeu e onde ficou.", acoes: (ed ? `<button class="primario" onclick="dialogoSupRec()">＋ Receber material</button>` : "") + supTopo(), html };
}
/** Baixa (recebimento). scId = a SC que chegou; itemIni = item do Mapa (uma linha por SC aberta dele, para dar baixa
 * em compras diferentes do mesmo item). Cada linha tem a sua SC: um romaneio/NF pode trazer itens de várias SCs. */
function dialogoSupRec(id, scId, itemIni) {
  const reg = id ? supReg(id) : null, porIt = new Map(supCalc().map(l => [l.item, l])), ent = supEntreguePorSc();
  const sc0 = supReg(reg?.dados.sc || scId)?.dados;
  const falta = (sid, it, q) => Math.max(0, supNum(q) - (ent.get(sid + "|" + it) || 0));
  const doItem = it => supTipo("sc").filter(s => !supScMorta(s)).flatMap(s => (s.dados.itens || []).filter(i => i.item === it).map(i => ({ item: it, sc: s.id, qtd: falta(s.id, it, i.qtd) }))).filter(i => i.qtd > 0);
  const ini = itemIni ? doItem(itemIni) : (sc0?.itens || []).map(i => ({ item: i.item, sc: scId, qtd: falta(scId, i.item, i.qtd) })).filter(i => i.qtd > 0);
  const d = reg ? { ...reg.dados, itens: (reg.dados.itens || []).map(i => ({ ...i, sc: scDoRec(reg, i) })) }
    : { data: hoje(), sc: scId || "", recebido: estado.perfil?.nome || "", fornecedor: sc0?.fornecedor || (ini[0] ? supReg(ini[0].sc)?.dados.fornecedor || "" : ""), itens: ini.length ? ini : itemIni ? [{ item: itemIni }] : [] };
  const scs = supTipo("sc").filter(s => !supScMorta(s)).sort((a, b) => String(b.dados.data || "").localeCompare(String(a.dados.data || "")));
  const c = (k, rot, tipo = "text", extra = "") => `<label>${rot}<input id="rc_${k}" type="${tipo}" value="${esc(d[k] || "")}" ${extra}></label>`;
  dialogo(id ? "Editar recebimento" : "Receber material (dar baixa)", `
    <label>Solicitação de compra (carrega os itens que faltam receber)<select id="rc_sc" onchange="supRecTrocarSc(this.value)"><option value="">${itemIni ? `Item ${esc(itemIni)}: todas as SCs abertas` : "Escolha a SC ou adicione os itens abaixo"}</option>${scs.map(s => `<option value="${esc(s.id)}" ${s.id === d.sc && !itemIni ? "selected" : ""}>${esc(supScRotulo(s.dados))} · ${esc(s.dados.status)} · ${esc(s.dados.fornecedor || s.dados.comprador || "")}</option>`).join("")}</select></label>
    <div class="linha-campos">${c("data", "Data do recebimento", "date")}${c("nf", "Nota fiscal")}${c("romaneio", "Romaneio")}</div>
    <div class="linha-campos">${c("fornecedor", "Fornecedor")}${c("transportadora", "Transportadora")}</div>
    <div class="linha-campos">${c("local", "Armazenado em (local / almoxarifado)", "text", `placeholder="Almoxarifado, pátio, frente…"`)}</div>
    <div class="linha-campos">${c("recebido", "Recebido por")}${c("resp", "Responsável pelo material")}</div>
    <h4 style="margin:10px 0 4px">Itens recebidos nesta entrega</h4><p class="mudo" style="margin:0 0 6px;font-size:12.5px">Cada linha baixa uma compra (SC). O mesmo item comprado em várias SCs vai em linhas separadas, cada uma com a quantidade que chegou dela.</p>
    <div id="supItsBox">${(d.itens?.length ? d.itens : [{}]).map(supRecLinha).join("")}</div>
    <button class="bt-sec" type="button" onclick="document.getElementById('supItsBox').insertAdjacentHTML('beforeend', supRecLinha({}))">＋ Outro item / outra SC</button>
    <datalist id="supItens3">${[...porIt.values()].map(l => `<option value="${esc(l.item)}">${esc(l.desc.slice(0, 80))}</option>`).join("")}</datalist>
    <label>Observação (avaria, divergência, pendência do fornecedor)<textarea id="rc_obs" rows="2">${esc(d.obs || "")}</textarea></label>`, [
    { texto: "Cancelar" },
    { texto: "Dar baixa", classe: "primario", acao: () => {
      const itens = []; document.querySelectorAll("#supItsBox .sup-it").forEach(r => { const it = supItemCod(r.querySelector(".supItI").value), q = supNum(r.querySelector(".supItQ").value), sc = r.querySelector(".supItS")?.value || ""; if (it && q > 0) itens.push({ item: it, qtd: q, sc }); });
      if (!itens.length) { aviso("Coloque pelo menos um item com a quantidade recebida."); return false; }
      if (!val("rc_nf").trim() && !val("rc_romaneio").trim()) { aviso("Informe a nota fiscal ou o romaneio."); return false; }
      const n = { ...d, sc: itens[0].sc || val("rc_sc"), data: val("rc_data"), nf: val("rc_nf").trim(), romaneio: val("rc_romaneio").trim(), fornecedor: val("rc_fornecedor").trim().toUpperCase(), transportadora: val("rc_transportadora").trim().toUpperCase(),
        recebido: val("rc_recebido").trim(), resp: val("rc_resp").trim(), local: val("rc_local").trim(), obs: val("rc_obs").trim(), itens, criado: d.criado || hoje() };
      const rid = id || "rc:" + novoId(), regs = [{ id: rid, tipo: "rc", atualizado_em: supAgora(), dados: n }];
      // Status de cada SC baixada muda sozinho: tudo recebido → ENTREGUE NA OBRA; parte → PARCIALMENTE ENTREGUE.
      const outrosRecs = supTipo("rc").filter(r => r.id !== rid).concat(regs);
      const scIds = new Set([...itens.map(i => i.sc), ...(reg?.dados.itens || []).map(i => scDoRec(reg, i))].filter(Boolean));
      scIds.forEach(sid => {
        const sc = supReg(sid); if (!sc) return; const rec = new Map();
        outrosRecs.forEach(r => (r.dados.itens || []).forEach(i => { if (scDoRec(r, i) === sid) rec.set(i.item, (rec.get(i.item) || 0) + supNum(i.qtd)); }));
        const tudo = (sc.dados.itens || []).every(i => (rec.get(i.item) || 0) >= supNum(i.qtd) - 1e-9), algum = rec.size > 0;
        const st = tudo ? "ENTREGUE NA OBRA" : algum ? "PARCIALMENTE ENTREGUE" : sc.dados.status;
        const aqui = itens.filter(i => i.sc === sid), un = it => porIt.get(it)?.un || "";
        const txt = aqui.length ? `Entrega: ${aqui.map(i => `${supQ(i.qtd)} ${un(i.item)} do item ${i.item}`).join(", ")}${n.nf ? " · NF " + n.nf : ""}${n.romaneio ? " · romaneio " + n.romaneio : ""}` : "Recebimento alterado";
        const hist = (sc.dados.hist || []).concat([{ em: supAgora(), status: st, por: estado.perfil?.nome || "", txt, rc: rid }]);
        regs.push({ ...sc, atualizado_em: supAgora(), dados: { ...sc.dados, status: st, hist } });
      });
      gravarSup(regs).then(ok => ok && aviso("Baixa registrada."));
    } }]);
  document.getElementById("dlg").classList.add("largo");
}
/**
 * Baixa do item pelo Mapa. Pedido do MARLON (08/12/2026, substitui o quadro de campos por SC de 19/11/2026):
 * o histórico de todas as compras (Compra 1, Compra 2, …) fica um abaixo do outro, só para leitura, e embaixo há
 * UM único conjunto de campos para a nova baixa, com a escolha da compra. Cada baixa salva vira uma entrega nova
 * na lista da compra escolhida (o recebimento continua ligado à sua SC em itens[].sc).
 */
function dialogoSupBaixaItem(it) {
  const x = supCalc().find(l => l.item === it); if (!x) return;
  const ent = supEntreguePorSc(), un = esc(x.un), quem = estado.perfil?.nome || "";
  const compras = supTipo("sc").filter(s => !supScMorta(s) && (s.dados.itens || []).some(i => i.item === it))
    .sort((a, b) => String(a.dados.data || "").localeCompare(String(b.dados.data || "")))
    .map((s, n) => { const q = (s.dados.itens || []).filter(i => i.item === it).reduce((t, i) => t + supNum(i.qtd), 0), e = ent.get(s.id + "|" + it) || 0; return { s, n, q, e, f: Math.max(0, q - e) }; });
  const antes = sid => supTipo("rc").flatMap(r => (r.dados.itens || []).filter(i => i.item === it && (scDoRec(r, i) || "") === sid).map(i => ({ r, qtd: supNum(i.qtd) })))
    .sort((a, b) => String(a.r.dados.data || "").localeCompare(String(b.r.dados.data || "")));
  const listaEnt = ant => ant.length ? `<ul class="bx-antes">${ant.map(({ r, qtd }, k) => `<li>Entrega ${k + 1} · ${r.dados.data ? dataBR(r.dados.data) : "sem data"} · <b>${supQ(qtd)} ${un}</b> · NF ${r.dados.nf ? linkNf(r.dados.nf) : "<i>sem NF</i>"} · Romaneio ${r.dados.romaneio ? esc(r.dados.romaneio) : "<i>sem romaneio</i>"}${r.dados.local ? " · " + esc(r.dados.local) : ""}</li>`).join("")}</ul>` : `<p class="mudo bx-info">Nenhuma entrega ainda.</p>`;
  const quadro = c => { const d = c.s.dados, ok = c.f <= 1e-9;
    return `<section class="bx-compra ${ok ? "completa" : ""}">
      <header><b>Compra ${c.n + 1} · SC ${esc(d.num || "s/ nº")}</b>${supStatus(d.status)}
        <span class="bx-nums"><span>Solicitado <b>${supQ(c.q)} ${un}</b></span><span>Entregue <b>${supQ(c.e)}</b></span><span class="${ok ? "bom" : "ruim"}">Saldo <b>${supQ(c.f)}</b></span></span></header>
      <p class="mudo bx-info">${[d.fornecedor && "Fornecedor " + d.fornecedor, d.pedido && "Pedido " + d.pedido, d.comprador && "Comprador " + d.comprador, d.previsao && "Previsão " + dataBR(d.previsao)].filter(Boolean).map(esc).join(" · ") || "Sem fornecedor/pedido na SC"}</p>
      ${listaEnt(antes(c.s.id))}</section>`; };
  const avulsas = antes("");
  const abertas = compras.filter(c => c.f > 1e-9), padrao = abertas[0] || null;
  const campo = (k, rot, v = "", tipo = "text", extra = "") => `<label>${rot}<input id="bx_${k}" type="${tipo}" value="${esc(v)}" ${extra}></label>`;
  const opc = compras.map(c => `<option value="${esc(c.s.id)}" data-saldo="${c.f}" data-for="${esc(c.s.dados.fornecedor || "")}" ${c === padrao ? "selected" : ""}>Compra ${c.n + 1} · SC ${esc(c.s.dados.num || "s/ nº")} · saldo ${supQ(c.f)} ${un}</option>`).join("")
    + `<option value="" data-saldo="" data-for="" ${padrao ? "" : "selected"}>Entrega sem SC (avulsa)</option>`;
  const resumo = `<div class="sup-resumo"><div><small>A fornecer</small><b>${supQ(x.nec)} ${un}</b></div><div><small>Solicitado</small><b>${supQ(x.sol)}</b></div><div><small>Entregue</small><b>${supQ(x.ent)}</b></div><div><small>Saldo de fornecimento</small><b>${supQ(x.falEnt)}</b></div><div><small>Compras</small><b>${compras.length}</b></div></div>`;
  dialogo(`Dar baixa · item ${esc(it)}`, `<p style="margin:0 0 4px"><b>${esc(x.desc)}</b></p>${resumo}
    <h4 style="margin:10px 0 6px">Histórico de entregas</h4>
    ${compras.map(quadro).join("") || `<p class="mudo">Nenhuma SC aberta para este item.</p>`}
    ${avulsas.length ? `<section class="bx-compra"><header><b>Entregas sem SC (avulsas)</b></header>${listaEnt(avulsas)}</section>` : ""}
    <section class="bx-compra bx-nova"><header><b>Nova baixa</b></header>
      <div class="bx-campos"><label class="bx-larga">Compra que chegou<select id="bx_sc" onchange="supBxTrocarSc()">${opc}</select></label>
        ${campo("qtd", `Qtd. recebida agora (${un})`, "", "number", `step="any" min="0" placeholder="${padrao ? supQ(padrao.f) : "0"}"`)}${campo("data", "Data da entrega", hoje(), "date")}
        ${campo("nf", "Nota fiscal")}${campo("rom", "Romaneio")}${campo("for", "Fornecedor", padrao?.s.dados.fornecedor || "")}${campo("tra", "Transportadora")}
        ${campo("loc", "Armazenado em (local)", "", "text", `placeholder="Almoxarifado, pátio…"`)}${campo("rec", "Recebido por", quem)}${campo("resp", "Responsável pelo material")}</div>
      <button type="button" class="link" id="bx_saldo" onclick="supBxSaldo()"${padrao ? "" : " hidden"}>Recebi o saldo todo desta compra</button></section>`, [
    { texto: "Cancelar" },
    { texto: "Dar baixa", classe: "primario", acao: () => {
      const v = k => document.getElementById("bx_" + k)?.value.trim() || "", qtd = supNum(v("qtd")), sc = document.getElementById("bx_sc").value;
      if (!(qtd > 0)) { aviso("Coloque a quantidade recebida."); return false; }
      if (!v("nf") && !v("rom")) { aviso("Informe a nota fiscal ou o romaneio."); return false; }
      const regs = [{ id: "rc:" + novoId(), tipo: "rc", atualizado_em: supAgora(), dados: { sc, data: v("data"), nf: v("nf"), romaneio: v("rom"), fornecedor: v("for").toUpperCase(), transportadora: v("tra").toUpperCase(),
        recebido: v("rec"), resp: v("resp"), local: v("loc"), obs: "", itens: [{ item: it, qtd, sc }], criado: hoje() } }];
      supAtualizarScs(regs, new Set([sc].filter(Boolean)), new Map([[it, x]]));
      gravarSup(regs).then(ok => ok && aviso("Baixa registrada."));
    } }]);
  document.getElementById("dlg").classList.add("largo");
}
/** Ao trocar a compra na nova baixa: sugere o saldo e o fornecedor dela. */
function supBxTrocarSc() {
  const o = document.getElementById("bx_sc")?.selectedOptions[0]; if (!o) return;
  const q = document.getElementById("bx_qtd"), f = document.getElementById("bx_for"), b = document.getElementById("bx_saldo");
  q.placeholder = o.dataset.saldo ? supQ(supNum(o.dataset.saldo)) : "0"; if (f) f.value = o.dataset.for || f.value;
  if (b) b.hidden = !o.dataset.saldo || !(supNum(o.dataset.saldo) > 0);
}
function supBxSaldo() { const o = document.getElementById("bx_sc")?.selectedOptions[0]; if (o?.dataset.saldo) document.getElementById("bx_qtd").value = o.dataset.saldo; }
/** Status das SCs baixadas muda sozinho (tudo recebido → ENTREGUE NA OBRA; parte → PARCIALMENTE ENTREGUE) e o histórico ganha a entrega. */
function supAtualizarScs(regs, scIds, porIt) {
  const novos = regs.filter(r => r.tipo === "rc"), ids = new Set(novos.map(r => r.id)), todos = supTipo("rc").filter(r => !ids.has(r.id)).concat(novos);
  scIds.forEach(sid => {
    const sc = supReg(sid); if (!sc) return; const rec = new Map();
    todos.forEach(r => (r.dados.itens || []).forEach(i => { if (scDoRec(r, i) === sid) rec.set(i.item, (rec.get(i.item) || 0) + supNum(i.qtd)); }));
    const tudo = (sc.dados.itens || []).every(i => (rec.get(i.item) || 0) >= supNum(i.qtd) - 1e-9), st = tudo ? "ENTREGUE NA OBRA" : rec.size ? "PARCIALMENTE ENTREGUE" : sc.dados.status;
    const hist = (sc.dados.hist || []).slice();
    novos.forEach(r => { const aqui = (r.dados.itens || []).filter(i => scDoRec(r, i) === sid); if (!aqui.length) return;
      hist.push({ em: supAgora(), status: st, por: estado.perfil?.nome || "", rc: r.id, txt: `Entrega: ${aqui.map(i => `${supQ(i.qtd)} ${porIt.get(i.item)?.un || ""} do item ${i.item}`).join(", ")}${r.dados.nf ? " · NF " + r.dados.nf : ""}${r.dados.romaneio ? " · romaneio " + r.dados.romaneio : ""}` }); });
    regs.push({ ...sc, atualizado_em: supAgora(), dados: { ...sc.dados, status: st, hist } });
  });
}
/** SCs (abertas) que têm o item, com o que falta receber de cada uma. */
function scOpcoesItem(it, sel) {
  const ent = supEntreguePorSc(), l = supTipo("sc").filter(s => s.id === sel || (!supScMorta(s) && (s.dados.itens || []).some(i => i.item === it)));
  return `<option value="">Sem SC (avulso)</option>` + l.map(s => { const q = (s.dados.itens || []).filter(i => i.item === it).reduce((t, i) => t + supNum(i.qtd), 0), f = Math.max(0, q - (ent.get(s.id + "|" + it) || 0));
    return `<option value="${esc(s.id)}" ${s.id === sel ? "selected" : ""}>${esc(s.dados.num || "s/ nº")}${it && q ? ` · falta ${supQ(f)}` : ""}</option>`; }).join("");
}
function supRecLinha(i = {}) {
  const x = supCalc().find(l => l.item === i.item);
  return `<div class="linha-campos sup-it sup-it-rc"><label>Item<input class="supItI" list="supItens3" value="${esc(i.item || "")}" onchange="supItemDigitado(this);const s=this.closest('.sup-it').querySelector('.supItS');s.innerHTML=scOpcoesItem(this.value,s.value)"><small class="mudo">${esc(x?.desc || "")}</small></label>
    <label>Compra (SC)<select class="supItS">${scOpcoesItem(i.item || "", i.sc || "")}</select></label><label>Qtd. recebida${x ? ` (${esc(x.un)})` : ""}<input class="supItQ" type="number" step="any" value="${esc(String(i.qtd ?? ""))}"></label><button type="button" class="bt-ic" title="Tirar" onclick="this.parentElement.remove()">✕</button></div>`;
}
function supRecTrocarSc(scId) {
  const sc = supReg(scId)?.dados, box = document.getElementById("supItsBox"); if (!sc || !box) return;
  const ent = supEntreguePorSc();
  const f = document.getElementById("rc_fornecedor"); if (f && !f.value) f.value = sc.fornecedor || "";
  box.innerHTML = (sc.itens || []).map(i => ({ item: i.item, sc: scId, qtd: Math.max(0, supNum(i.qtd) - (ent.get(scId + "|" + i.item) || 0)) })).filter(i => i.qtd > 0)
    .map(supRecLinha).join("") || `<p class="mudo">Tudo desta SC já foi recebido.</p>`;
}
async function excluirSup(id) {
  const x = supReg(id); if (!x) return;
  const rot = x.tipo === "sc" ? `a solicitação ${x.dados.num || ""}` : `o recebimento ${x.dados.nf ? "NF " + x.dados.nf : x.dados.romaneio || ""}`;
  const recs = x.tipo === "sc" ? supTipo("rc").filter(r => r.dados.sc === id) : [];
  if (!confirm(`Excluir ${rot}?${x.tipo === "sc" && x.dados.num ? `\nO número ${x.dados.num} não será usado de novo.` : ""}${recs.length ? `\nOs ${recs.length} recebimento(s) dela continuam, sem SC.` : ""}`)) return;
  if (!(await apagarSup([id]))) return;
  if (recs.length) await gravarSup(recs.map(r => ({ ...r, dados: { ...r.dados, sc: "" }, atualizado_em: supAgora() })), true);
  desenhar(); aviso("Excluído.");
}

// ---- Tela 4: PQ (planilha de quantidades) e revisões
function telaSupPQ() {
  const pq = supPQ(), f = {}, q = "", ed = supEscreve(), cfg = supCfg(), autoFor = cfg.autoFor !== false;
  const mapa = new Map(supTipo("mapa").map(x => [x.dados.item, x.dados]));
  const hist = supTipo("pqh").sort((a, b) => String(b.dados.em).localeCompare(String(a.dados.em)));
  if (!pq) return { titulo: "Mapa de Suprimentos · PQ", sub: "Planilha de quantidades do contrato", acoes: supTopo(), html: supAvisoBanco() + vazio("Nenhuma PQ importada", ehGerente() ? "Clique em <b>Importar PQ / Mapa</b> e escolha a planilha com a aba PQ. Sempre que a PQ for revisada, importe de novo: o sistema mostra o que mudou." : "O administrador ainda não importou a PQ.") };
  const noMapa = p => { const m = mapa.get(p.item); return m ? !m.fora : !supRestrito() && autoFor && p.pri === "FOR"; };
  const pris = [...new Set(pq.itens.map(p => p.pri).filter(Boolean))].sort();
  let l = pq.itens.filter(p => (!f.pri || p.pri === f.pri) && (!f.mapa || (f.mapa === "sim" ? p.un && noMapa(p) : p.un && !noMapa(p))) && (!q || normItem([p.item, p.desc, p.cm, p.sec, p.ativo].join(" ")).includes(q)));
  if (f.pri || f.mapa || q) l = l.filter(p => p.un);
  const filtros = ""; // filtros no menu de cada coluna (26/11/2026)
  const linha = p => { const ij = esc(p.item).replace(/'/g, "\\'"), nv = p.item.split(".").length;
    if (!p.un) return `<tr class="wla-res"><td class="mono">${esc(p.item)}</td><td class="sup-desc" style="padding-left:${8 + (nv - 1) * 10}px">${esc(p.desc)}</td><td colspan="9"></td></tr>`;
    return `<tr><td class="mono">${esc(p.item)}</td><td class="sup-desc" style="padding-left:${8 + (nv - 1) * 10}px">${esc(p.desc)}${p.novo ? ` <span class="sup-st" style="color:#1F4FC4;background:#E6EEFF">Novo na rev. ${esc(pq.rev)}</span>` : ""}${p.mudou != null ? ` <span class="sup-st" style="color:#B45309;background:#FFF1E0" title="Quantidade na revisão anterior: ${supQ(p.mudou)}">Qtd. alterada</span>` : ""}</td>
      <td>${esc(p.un)}</td><td class="num">${supQ(p.qtdC)}</td><td class="num">${p.qtdT ? supQ(p.qtdT) : ""}</td><td class="num"><b>${supQ(p.qtd)}</b></td><td class="num">${p.unit ? num(p.unit, 2) : ""}</td><td class="num">${p.total ? num(p.total, 2) : ""}</td><td>${esc(p.cm || "")}</td><td>${esc([p.pri, p.sec].filter(Boolean).join(" · "))}</td>
      <td style="text-align:center"><input type="checkbox" ${noMapa(p) ? "checked" : ""} ${ed && !supItemAlheio(p.item) ? `onchange="supNoMapa('${ij}',this.checked)"` : "disabled"} title="${supItemAlheio(p.item) ? "No mapa de outro técnico" : "Mostrar no Mapa"}"></td></tr>`; };
  const hh = hist.length ? `<details class="cartao sup-revs"><summary><b>Revisões importadas (${hist.length})</b></summary>${hist.map(h => { const d = h.dados;
    return `<div class="sup-rev"><b>Rev. ${esc(d.rev ?? "—")}</b> · ${dataBR(String(d.em).slice(0, 10))} · ${esc(d.arquivo || "")} · ${esc(d.por || "")}<br><span class="mudo">${d.novos?.length || 0} novos · ${d.removidos?.length || 0} retirados · ${d.alterados?.length || 0} com quantidade alterada</span>
      ${[["Novos", d.novos], ["Retirados", d.removidos], ["Alterados", d.alterados]].filter(([, x]) => x?.length).map(([t, x]) => `<details><summary>${t} (${x.length})</summary><ul>${x.slice(0, 200).map(i => `<li>${esc(i.item)} · ${esc((i.desc || "").slice(0, 70))}${i.de != null ? ` · ${supQ(i.de)} → ${supQ(i.para)}` : ""}</li>`).join("")}</ul></details>`).join("")}</div>`; }).join("")}</details>` : "";
  const html = supAvisoBanco() + filtros + hh + `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab"><thead><tr><th>Item</th><th class="sup-desc">Descrição</th><th>Un.</th><th>Qtd. contrato</th><th>TAC</th><th title="Contrato + TACs">Qtd. total</th><th>Unitário (R$)</th><th>Total (R$)</th><th>CM</th><th>Classificação</th><th>No mapa</th></tr></thead>
    <tbody>${l.slice(0, estado.supMaisP ? l.length : 300).map(linha).join("")}</tbody></table></div>${supMais("supMaisP", l.length)}</div>`;
  return { titulo: "Mapa de Suprimentos · PQ", sub: `${esc(pq.doc || "")} · revisão <b>${esc(pq.rev ?? "—")}</b> · ${esc(pq.arquivo || "")} · importada em ${dataBR(String(pq.em || "").slice(0, 10))} · ${pq.itens.filter(p => p.un).length} itens`,
    acoes: (ehGerente() ? `<button class="bt-sec" onclick="supIncluirFor()">Incluir todo fornecimento (FOR) no mapa</button>` : "") + supTopo(), html };
}
function supNoMapa(it, on) {
  if (supItemAlheio(it)) return aviso("Este item já está no mapa de outro técnico.");
  const p = (supPQ()?.itens || []).find(x => x.item === it), r = supReg("m:" + it);
  gravarSup([{ id: "m:" + it, tipo: "mapa", atualizado_em: supAgora(), dados: { ...(r?.dados || {}), item: it, desc: p?.desc || "", un: p?.un || "", fora: !on } }]);
}
function supIncluirFor() {
  const regs = (supPQ()?.itens || []).filter(p => p.un && p.pri === "FOR").map(p => supReg("m:" + p.item)).filter(r => r?.dados.fora).map(r => ({ ...r, atualizado_em: supAgora(), dados: { ...r.dados, fora: false } }));
  regs.push({ id: "cfg", tipo: "cfg", atualizado_em: supAgora(), dados: { ...supCfg(), autoFor: true } });
  gravarSup(regs).then(ok => ok && aviso("Todos os itens de fornecimento (FOR) estão no mapa."));
}

/** Administrador: passa para o técnico da disciplina cada item do mapa, SC e recebimento que ainda não tem dono. */
async function supDistribuir() {
  const tec = estado.supTec; estado.supTec = "";
  const sem = supTudo().filter(r => !SUP_COMUM.has(r.tipo) && ["mapa", "sc", "rc"].includes(r.tipo) && !r.dados?.dono);
  const ordem = ["mapa", "sc", "rc"], regs = [];
  ordem.forEach(t => sem.filter(r => r.tipo === t).forEach(r => { const n = { ...r, dados: { ...r.dados } }; n.dados.dono = supDonoPara(n, regs); regs.push(n); }));
  estado.supTec = tec;
  if (!regs.length) return aviso("Tudo já tem técnico responsável.");
  const cont = {}; regs.forEach(r => { const n = supNomeConta(r.dados.dono) || "Administrador"; cont[n] = (cont[n] || 0) + 1; });
  dialogo("Distribuir por disciplina", `<p>${regs.length} registros sem técnico responsável vão ficar assim:</p><ul>${Object.entries(cont).map(([n, q]) => `<li><b>${esc(n)}</b>: ${q}</li>`).join("")}</ul>
    <p class="mudo" style="font-size:13px">Item sem disciplina, ou disciplina sem técnico, fica com o administrador. Depois você troca o técnico de um item pelo ✏️ do Mapa.</p>`,
    [{ texto: "Cancelar" }, { texto: "Distribuir", classe: "primario", acao: () => gravarSup(regs).then(ok => ok && aviso("Registros distribuídos aos técnicos.")) }]);
}

// ---- Importar a planilha (aba PQ e/ou aba MAPA)
function importarSup() {
  if (!ehGerente()) return aviso("Só o administrador importa a PQ.");
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o leitor de Excel (sem internet?).");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xlsm,.xls";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    aviso("Lendo a planilha…");
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
      let pq = null, mapa = null;
      const nomes = wb.SheetNames.slice().sort((a, b) => (/^pq$/i.test(b.trim()) ? 1 : 0) - (/^pq$/i.test(a.trim()) ? 1 : 0));
      for (const n of nomes) {
        const pl = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" }), x = lerSupPQ(pl); if (!x) continue;
        if (x.mapa && !mapa) mapa = { ...x, aba: n };
        if (!x.mapa && !pq) pq = { ...x, aba: n };
      }
      if (!pq && mapa) pq = { ...mapa };          // planilha só com a aba MAPA: a PQ vem dela
      if (!pq) return aviso("Não encontrei a aba PQ (cabeçalho ITEM / DESCRIÇÃO DAS ATIVIDADES / UNID.).");
      previaImportSup(f.name, pq, mapa);
    } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}
/** Lê uma aba no modelo da PQ. Na aba MAPA também lê disciplina, LMs, solicitações 01/02… e entregas. */
function lerSupPQ(pl) {
  let h = -1;
  for (let r = 0; r < Math.min(pl.length, 25); r++) { const t = (pl[r] || []).map(normCabWla); if (t.includes("item") && t.some(x => x.startsWith("descricao das atividades"))) { h = r; break; } }
  if (h < 0) return null;
  const T = pl[h].map(normCabWla), T1 = (pl[h + 1] || []).map(normCabWla), T2 = (pl[h + 2] || []).map(normCabWla);
  const col = (A, f) => A.findIndex(f), cT = n => col(T, x => x === n || x.startsWith(n));
  const c = { item: cT("item"), ativo: cT("n do ativo"), cod: cT("cod atividade"), desc: cT("descricao das atividades"), un: cT("unid"), crit: cT("criterio de medicao"), qtdC: cT("quantidade"),
    tac3: cT("tac 03"), tot: cT("contrato tac01"), cm: col(T1, x => x === "cm"), pri: col(T1, x => x === "classificacao") };
  if (c.item < 0 || c.desc < 0 || c.un < 0) return null;
  // Documento e revisão do cabeçalho (célula embaixo de "REV.").
  let rev = "", doc = "";
  for (let r = 0; r < h; r++) (pl[r] || []).forEach((v, k) => { const n = normCabWla(v); if (n === "rev" && pl[r + 1]) rev = String(pl[r + 1][k] ?? "").trim() || rev; if (/^pq\s?\d|^pq-/i.test(String(v).trim())) doc = String(v).trim(); });
  const disc = col(T1, x => x === "disciplina"), mapa = disc >= 0 || T.some(x => x.startsWith("solicitacao 01") || x.startsWith("quantidade a fornecer"));
  const lmCols = mapa ? T1.map((x, k) => [x, k]).filter(([x, k]) => k > disc && (x.startsWith("qtd lm") || x.startsWith("outras lm"))).map(([, k]) => [String(pl[h + 1][k]).replace(/^QTD\.?\s*/i, "").trim(), k]) : [];
  const blocos = mapa ? T1.map((x, k) => [x, k]).filter(([x]) => x.startsWith("data da solicitacao")).map(([, k]) => k) : [];
  const obs = mapa ? [T, T1, T2].map(A => A.findIndex(x => x === "obs")).find(k => k >= 0) ?? -1 : -1;
  const g = (l, k) => k >= 0 ? l[k] : "", tx = (l, k) => String(g(l, k) ?? "").trim(), n = (l, k) => supNum(g(l, k));
  const dt = (l, k) => { const v = g(l, k); if (v === "" || v == null) return ""; const d = diaCron(v); return d == null ? "" : isoDia(d); };
  const itens = [], linhasMapa = [], vezes = new Map();
  for (let r = h + 1; r < pl.length; r++) {
    const l = pl[r] || [], it0 = tx(l, c.item); if (!/^\d+(\.\d+)*$/.test(it0)) continue;
    // A PQ tem números de item repetidos (ex.: 3.3.1.6.1 duas vezes): o segundo vira "3.3.1.6.1/2" para não misturar os materiais.
    const vz = (vezes.get(it0) || 0) + 1; vezes.set(it0, vz); const item = vz > 1 ? `${it0}/${vz}` : it0;
    const un = tx(l, c.un), qtdC = n(l, c.qtdC), qtdT = n(l, c.tac3), tot = c.tot >= 0 ? n(l, c.tot) : 0;
    const p = { item, desc: tx(l, c.desc).replace(/\s+/g, " "), un, cod: c.cod >= 0 ? [0, 1, 2, 3, 4].map(i => tx(l, c.cod + i)).filter(Boolean).join(".") : "", ativo: tx(l, c.ativo) };
    if (un) Object.assign(p, { crit: tx(l, c.crit), qtdC, qtdT, qtd: tot || qtdC + qtdT, unit: c.tot >= 0 ? n(l, c.tot + 2) || n(l, c.tot + 1) : 0, total: c.tot >= 0 ? n(l, c.tot + 3) : 0, cm: tx(l, c.cm), pri: tx(l, c.pri), sec: tx(l, c.pri + 1) });
    Object.keys(p).forEach(k => { if (p[k] === "" || p[k] === 0) delete p[k]; });
    p.item = item; p.desc = p.desc || ""; itens.push(p);
    if (!mapa || !un) continue;
    const o = tx(l, obs), oDisc = !tx(l, disc) && /^[A-ZÀ-Ú]{4,}$/.test(o) ? o : "";   // disciplina escrita só na coluna obs
    const d = (tx(l, disc) || oDisc).toUpperCase(), lms = {}; lmCols.forEach(([nm, k]) => { const v = g(l, k); if (v !== "" && v !== "-" && v != null && supNum(v)) lms[nm] = supNum(v); });
    const sols = blocos.map(b => ({ data: dt(l, b), por: tx(l, b + 1).toUpperCase(), comprador: tx(l, b + 2).toUpperCase(), num: tx(l, b + 3), qtd: n(l, b + 4), status: tx(l, b + 5).toUpperCase(), entrega: dt(l, b + 6), nf: tx(l, b + 7), qtdEnt: n(l, b + 8) }))
      .filter(s => s.qtd || s.num || s.data || s.qtdEnt || s.nf);
    if (d || Object.keys(lms).length || sols.length) linhasMapa.push({ item, desc: p.desc, un, disc: d, lms, sols, obs: o && normItem(o) !== normItem(d) ? o : "" });
  }
  return itens.some(p => p.un) ? { itens, rev, doc, mapa, linhasMapa, lmCols: lmCols.map(x => x[0]) } : null;
}
function previaImportSup(arquivo, pq, mapa) {
  const ant = supPQ(), velho = new Map((ant?.itens || []).filter(p => p.un).map(p => [p.item, p])), novo = new Map(pq.itens.filter(p => p.un).map(p => [p.item, p]));
  const novos = [...novo.values()].filter(p => !velho.has(p.item)), removidos = [...velho.values()].filter(p => !novo.has(p.item));
  const alterados = [...novo.values()].filter(p => velho.has(p.item) && Math.abs(supNum(velho.get(p.item).qtd) - supNum(p.qtd)) > 1e-9);
  const nSol = mapa ? mapa.linhasMapa.reduce((s, l) => s + l.sols.length, 0) : 0, temPl = supTipo("sc").some(s => s.dados.origem === "planilha");
  dialogo("Importar PQ / Mapa", `<p>Arquivo <b>${esc(arquivo)}</b></p>
    <p>Aba <b>${esc(pq.aba)}</b>: PQ ${esc(pq.doc || "")} revisão <b>${esc(pq.rev || "—")}</b> com <b>${pq.itens.filter(p => p.un).length}</b> itens (${pq.itens.filter(p => p.un && p.pri === "FOR").length} de fornecimento).</p>
    ${ant ? `<p>Comparando com a revisão <b>${esc(ant.rev || "—")}</b> que está no sistema: <b>${novos.length}</b> itens novos, <b>${removidos.length}</b> retirados e <b>${alterados.length}</b> com quantidade alterada.${removidos.length ? " Os itens retirados que já têm compra continuam no mapa, marcados como fora da PQ." : ""}</p>` : ""}
    ${mapa ? `<label class="wla-colck"><input type="checkbox" id="supImpMapa" checked> Trazer da aba <b>${esc(mapa.aba)}</b>: ${mapa.linhasMapa.length} itens com disciplina/LMs (${mapa.lmCols.length} LMs) e ${nSol} solicitações com as entregas</label>
      <p class="mudo" style="font-size:13px">O mapa passa a mostrar só os itens que têm disciplina na aba MAPA (os outros você inclui pela tela PQ).${temPl ? " As solicitações e entregas importadas antes desta planilha são trocadas; as cadastradas no sistema continuam." : ""}</p>` : `<p class="mudo">Sem aba MAPA: o mapa mostra os itens de fornecimento (classificação FOR) da PQ.</p>`}`, [
    { texto: "Cancelar" },
    { texto: "Importar", classe: "primario", acao: () => { gravarImportSup(arquivo, pq, mapa && document.getElementById("supImpMapa")?.checked ? mapa : null, { novos, removidos, alterados, velho }); } }]);
}
async function gravarImportSup(arquivo, pq, mapa, dif) {
  estado.supTec = "";   // a importação mexe no mapa de todos os técnicos; cada item vai para o técnico da disciplina
  const agora = supAgora(), quem = estado.perfil?.nome || "", regs = [];
  const nv = new Set(dif.novos.map(p => p.item)), alt = new Map(dif.alterados.map(p => [p.item, supNum(dif.velho.get(p.item).qtd)]));
  const itens = pq.itens.map(p => ({ ...p, ...(supPQ() && nv.has(p.item) ? { novo: true } : {}), ...(alt.has(p.item) ? { mudou: alt.get(p.item) } : {}) }));
  regs.push({ id: "pq", tipo: "pq", atualizado_em: agora, dados: { arquivo, rev: pq.rev, doc: pq.doc, em: agora, por: quem, itens } });
  const lis = (l, f) => l.map(p => ({ item: p.item, desc: p.desc, ...(f ? f(p) : {}) }));
  regs.push({ id: "pqh:" + (pq.rev || "") + ":" + agora.slice(0, 19), tipo: "pqh", atualizado_em: agora, dados: { rev: pq.rev, arquivo, em: agora, por: quem, itens: pq.itens.filter(p => p.un).length,
    novos: supPQ() ? lis(dif.novos) : [], removidos: lis(dif.removidos), alterados: lis(dif.alterados, p => ({ de: alt.get(p.item), para: supNum(p.qtd) })) } });
  let apagar = [];
  if (mapa) {
    regs.push({ id: "cfg", tipo: "cfg", atualizado_em: agora, dados: { ...supCfg(), autoFor: false } });
    apagar = supTodos().filter(x => (x.tipo === "sc" || x.tipo === "rc") && x.dados.origem === "planilha").map(x => x.id);
    const scs = new Map(), recs = new Map();
    mapa.linhasMapa.forEach(l => {
      const ant = supReg("m:" + l.item)?.dados || {};
      regs.push({ id: "m:" + l.item, tipo: "mapa", atualizado_em: agora, dados: { ...ant, item: l.item, desc: l.desc, un: l.un, disc: l.disc || ant.disc || "", lms: l.lms, obs: l.obs || ant.obs || "", fora: !l.disc && !Object.keys(l.lms).length && !l.sols.length, origem: "planilha" } });
      l.sols.forEach(s => {
        const k = [s.num, s.data, s.por, s.comprador].join("|"), id = "sc:pl:" + k;
        let sc = scs.get(k); if (!sc) scs.set(k, sc = { id, tipo: "sc", atualizado_em: agora, dados: { num: s.num, data: s.data, solicitante: s.por, comprador: s.comprador, disc: l.disc, status: s.status || "SC EM ELABORAÇÃO", itens: [], origem: "planilha", hist: [{ em: s.data || agora, status: s.status || "SC EM ELABORAÇÃO", por: s.por, txt: "Importada da planilha" }] } });
        if (s.qtd) sc.dados.itens.push({ item: l.item, qtd: s.qtd, status: s.status, _ent: s.qtdEnt });
        // Status da SC = o menos avançado entre os itens dela (a planilha guarda o status por linha).
        if (s.status && SUP_ST.indexOf(s.status) >= 0 && SUP_ST.indexOf(s.status) < SUP_ST.indexOf(sc.dados.status)) sc.dados.status = s.status;
        if (s.qtdEnt || s.nf) {
          const kr = [k, s.nf, s.entrega].join("|"); let rc = recs.get(kr);
          if (!rc) recs.set(kr, rc = { id: "rc:pl:" + kr, tipo: "rc", atualizado_em: agora, dados: { sc: id, data: s.entrega, nf: s.nf, origem: "planilha", obs: s.nf ? "" : "Importado da planilha sem nota fiscal", itens: [] } });
          if (s.qtdEnt) rc.dados.itens.push({ item: l.item, qtd: s.qtdEnt });
        }
      });
    });
    // Tudo entregue → ENTREGUE NA OBRA; parte → PARCIALMENTE ENTREGUE; nada → o status menos avançado das linhas.
    scs.forEach(s => { const it = s.dados.itens, ok = it.filter(i => (i._ent || 0) >= i.qtd - 1e-9).length, algum = it.some(i => i._ent > 0);
      if (it.length && ok === it.length && !["CONCLUÍDO"].includes(s.dados.status)) s.dados.status = "ENTREGUE NA OBRA"; else if (algum) s.dados.status = "PARCIALMENTE ENTREGUE";
      it.forEach(i => delete i._ent); s.dados.hist[0].status = s.dados.status; regs.push(s); });
    recs.forEach(r => r.dados.itens.length && regs.push(r));
    apagar = apagar.filter(id => !regs.some(r => r.id === id));
  }
  if (apagar.length && !(await apagarSup(apagar))) return;
  if (await gravarSup(regs)) aviso(`PQ rev. ${pq.rev || "—"} importada: ${pq.itens.filter(p => p.un).length} itens${mapa ? `, ${mapa.linhasMapa.length} itens do mapa e ${regs.filter(r => r.tipo === "sc").length} solicitações` : ""}.`);
}

// ---- Exportar Excel (MAPA no modelo da planilha + Compras + Recebimentos + PQ)
function exportarSup() {
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o gerador de Excel (sem internet?).");
  const L = supCalc(), lms = [...new Set(L.flatMap(l => Object.keys(l.lms)))].sort(), porIt = new Map(L.map(l => [l.item, l])), scDe = id => supReg(id)?.dados || {};
  const wb = XLSX.utils.book_new(), d = v => v ? dataBR(v) : "";
  const ws = (aoa, larg) => { const s = XLSX.utils.aoa_to_sheet(aoa); s["!cols"] = larg.map(w => ({ wch: w })); s["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(1, aoa.length - 1), c: aoa[0].length - 1 } }) }; return s; };
  const m = [["ITEM", "DESCRIÇÃO", "UNID.", "DISCIPLINA", "QTD. PQ", ...lms.map(x => "QTD. " + x), "QTD. TOTAL LMs", "A FORNECER", "SOLICITADO", "ENTREGUE", "FALTA SOLICITAR", "SALDO A ENTREGAR", "% FORNECIDO", "SITUAÇÃO", "Nº SC FLUIG", "Nº LM", "Nº PROJETO", "SCs (Nº — DESCRIÇÃO)", "NOTAS FISCAIS", "OBS"]];
  L.forEach(l => m.push([l.item, l.desc, l.un, l.disc, l.qPq, ...lms.map(x => l.lms[x] ?? ""), l.qLm, l.nec, l.sol, l.ent, l.falSol, l.falEnt, Math.round(l.pct * 1000) / 10, SUP_SIT[l.sit][0] + (l.atrasada ? " (atrasado)" : ""),
    supFluigs(l).join(", "), supLmNums(l).join(", "), l.m.projeto || "", [...new Set(l.scs.map(s => supScRotulo(s.s.dados)))].join("; "), l.nfs.join(", "), l.m.obs || ""]));
  XLSX.utils.book_append_sheet(wb, ws(m, [12, 60, 6, 14, 10, ...lms.map(() => 14), 12, 12, 12, 12, 12, 12, 10, 18, 16, 30, 20, 60, 24, 30]), "MAPA");
  const c = [["Nº SC", "DESCRIÇÃO DA SC", "Nº SC FLUIG", "DATA", "SOLICITADO POR", "COMPRADOR", "DISCIPLINA", "PRIORIDADE", "STATUS", "FORNECEDOR", "Nº PEDIDO", "VALOR (R$)", "NECESSÁRIO EM", "PREVISÃO", "ITEM", "DESCRIÇÃO", "UNID.", "QTD. SOLICITADA", "QTD. ENTREGUE", "OBS"]], ent = supEntreguePorSc();
  supTipo("sc").sort((a, b) => String(a.dados.data || "").localeCompare(String(b.dados.data || ""))).forEach(s => (s.dados.itens || []).forEach(i => { const x = s.dados;
    c.push([x.num || "", x.descricao || "", x.fluig || "", d(x.data), x.solicitante || "", x.comprador || "", x.disc || "", x.prioridade || "", x.status || "", x.fornecedor || "", x.pedido || "", supNum(x.valor) || "", d(x.necessidade), d(x.previsao), i.item, porIt.get(i.item)?.desc || "", porIt.get(i.item)?.un || "", supNum(i.qtd), ent.get(s.id + "|" + i.item) || 0, x.obs || ""]); }));
  // Uma linha por SC: número, descrição/referência, Fluig e andamento (pedido MARLON 27/11/2026).
  const sl = [["Nº SC", "DESCRIÇÃO DA SC", "Nº SC FLUIG", "DATA", "DISCIPLINA", "SOLICITADO POR", "COMPRADOR", "STATUS", "FORNECEDOR", "Nº PEDIDO", "VALOR (R$)", "PREVISÃO", "ITENS", "Nº LM", "Nº PROJETO", "QTD. SOLICITADA", "QTD. ENTREGUE", "% ENTREGUE"]];
  supTipo("sc").sort((a, b) => String(a.dados.num || "").localeCompare(String(b.dados.num || ""))).forEach(s => { const x = s.dados, its = x.itens || [];
    const tot = its.reduce((t, i) => t + supNum(i.qtd), 0), e = its.reduce((t, i) => t + Math.min(supNum(i.qtd), ent.get(s.id + "|" + i.item) || 0), 0), uniq = f => [...new Set(its.flatMap(i => { const l = porIt.get(i.item); return l ? f(l) : []; }).filter(Boolean))].join(", ");
    sl.push([x.num || "", x.descricao || "", x.fluig || "", d(x.data), x.disc || x.discCod || "", x.solicitante || "", x.comprador || "", x.status || "", x.fornecedor || "", x.pedido || "", supNum(x.valor) || "", d(x.previsao),
      its.map(i => i.item).join(", "), uniq(supLmNums), uniq(l => [l.m.projeto]), tot, e, tot ? Math.round(e / tot * 1000) / 10 : ""]); });
  XLSX.utils.book_append_sheet(wb, ws(sl, [26, 50, 14, 11, 14, 18, 18, 22, 22, 14, 12, 11, 30, 30, 20, 12, 12, 10]), "SCs");
  XLSX.utils.book_append_sheet(wb, ws(c, [16, 50, 14, 11, 18, 18, 14, 10, 22, 22, 14, 12, 12, 12, 12, 50, 6, 12, 12, 30]), "COMPRAS");
  const r = [["DATA", "NOTA FISCAL", "ROMANEIO", "Nº SC", "DESCRIÇÃO DA SC", "FORNECEDOR", "TRANSPORTADORA", "RECEBIDO POR", "RESPONSÁVEL", "ARMAZENADO EM", "ITEM", "DESCRIÇÃO", "UNID.", "QTD. RECEBIDA", "OBS"]];
  supTipo("rc").sort((a, b) => String(a.dados.data || "").localeCompare(String(b.dados.data || ""))).forEach(x => (x.dados.itens || []).forEach(i => { const y = x.dados;
    r.push([d(y.data), y.nf || "", y.romaneio || "", scDe(scDoRec(x, i)).num || "", scDe(scDoRec(x, i)).descricao || "", y.fornecedor || "", y.transportadora || "", y.recebido || "", y.resp || "", y.local || "", i.item, porIt.get(i.item)?.desc || "", porIt.get(i.item)?.un || "", supNum(i.qtd), y.obs || ""]); }));
  XLSX.utils.book_append_sheet(wb, ws(r, [11, 14, 14, 16, 40, 22, 20, 18, 18, 18, 12, 50, 6, 12, 30]), "RECEBIMENTOS");
  if (supTipo("oin").length && typeof oinPlanilha === "function") { XLSX.utils.book_append_sheet(wb, oinPlanilha(), "OIN"); XLSX.utils.book_append_sheet(wb, oinPlanilhaEntregas(), "OIN ENTREGAS"); }
  const pq = supPQ();
  if (pq) { const p = [["ITEM", "DESCRIÇÃO", "UNID.", "QTD. CONTRATO", "TAC", "QTD. TOTAL", "UNITÁRIO (R$)", "TOTAL (R$)", "CM", "CLASSIFICAÇÃO", "SEC"]];
    pq.itens.forEach(x => p.push([x.item, x.desc, x.un || "", x.qtdC ?? "", x.qtdT ?? "", x.qtd ?? "", x.unit ?? "", x.total ?? "", x.cm || "", x.pri || "", x.sec || ""]));
    XLSX.utils.book_append_sheet(wb, ws(p, [12, 70, 6, 12, 10, 12, 12, 14, 16, 12, 8]), "PQ"); }
  XLSX.writeFile(wb, `Mapa_Suprimentos_${hoje()}.xlsx`);
}

/** Exemplo do modo demonstração. */
function supDemo(dia, seg) {
  const ag = new Date().toISOString(), P = (item, desc, un, qtd, pri = "FOR", sec = "FCAB") => ({ item, desc, un, qtdC: qtd, qtd, unit: 12.5, total: qtd * 12.5, cm: "CMS F.0.0.000", pri, sec });
  const itens = [{ item: "3", desc: "FORNECIMENTO DE MATERIAIS" }, { item: "3.2", desc: "INSTRUMENTAÇÃO E AUTOMAÇÃO" }, { item: "3.2.1", desc: "REDE DE COMUNICAÇÃO" }, { item: "3.2.1.1", desc: "CONECTORES" },
    { item: "3.4", desc: "CABOS E ACESSÓRIOS" }, { item: "3.4.1", desc: "CABOS DE FORÇA" }, { item: "3.4.1.1", desc: "CABOS EM PVC" }, { item: "3.4.1.2", desc: "CABOS EM EPR" },
    { item: "3.4.2", desc: "ELETRODUTOS" }, { item: "3.4.2.1", desc: "ELETRODUTOS DE AÇO" }, { item: "3.4.3", desc: "ACESSÓRIOS" }, { item: "3.4.3.1", desc: "PRENSA-CABOS" },
    P("3.4.1.1.1", "Cabo com isolação extrudada de PVC - 1x6 mm²", "m", 19148), P("3.4.1.2.1", "Cabo com isolação em EPR - 3x16 mm² 0,6/1 kV", "m", 26050),
    P("3.4.1.2.2", "Cabo com isolação em EPR - 3x25 mm² 0,6/1 kV", "m", 1090), P("3.2.1.1.1", "Conector para cabo Ethernet, macho, RJ45", "un", 440, "FOR", "FINS"),
    P("3.4.2.1.1", "Eletroduto de aço galvanizado 1\"", "br", 320, "FOR", "FELP"), P("3.4.3.1.1", "Prensa-cabo de latão 3/4\"", "un", 180, "FOR", "FMIE"),
    { item: "4", desc: "MONTAGEM ELÉTRICA" }, P("4.1.1.1.1", "Lançamento de cabos de força", "m", 40000, "ELE", "ECAB")];
  const m = (item, disc, lms) => ({ id: "m:" + item, tipo: "mapa", atualizado_em: ag, dados: { item, disc, lms } });
  const scF = (id, num, descricao, status, data, its, extra = {}) => ({ id, tipo: "sc", atualizado_em: ag, dados: { num, descricao, status, data, criado: data, discCod: "EL", disc: "ELÉTRICA", solicitante: "Técnica Bruna", conta: "demo-tecnico",
    abas: [{ nome: "Materiais", itens: its.map(([desc, itemPq, qtd, un]) => ({ desc, ref: "", qtd: String(qtd), un, itemPq, prazo: "", similar: "" })), info: "" }],
    itens: its.map(([, item, qtd]) => ({ item, qtd })), hist: [{ em: data, status: "SC EM ELABORAÇÃO", por: "Técnica Bruna", txt: `SC ${num} criada` }], ...extra } });
  // Dados da Elétrica são da técnica de demonstração (o técnico vê só o dele); o item 3.4.3.1.1 fica com o administrador.
  return [
    { id: "pq", tipo: "pq", atualizado_em: ag, dados: { arquivo: "PQ-1000KN-M-500006.xlsx", rev: "18", doc: "PQ-1000KN-M-500006", em: ag, por: "Administrador", itens } },
    { id: "pqh:18", tipo: "pqh", atualizado_em: ag, dados: { rev: "18", arquivo: "PQ-1000KN-M-500006.xlsx", em: ag, por: "Administrador", itens: 7, novos: [], removidos: [], alterados: [] } },
    m("3.4.1.1.1", "ELETRICA", { "LM-1310KN-E-500054_Rev_0": 18500 }), { ...m("3.4.1.2.1", "ELETRICA", { "LM-1310KN-E-500054_Rev_0": 24000, "LM-1310KN-E-500228_Rev_0": 220 }), dados: { item: "3.4.1.2.1", disc: "ELETRICA", lms: { "LM-1310KN-E-500054_Rev_0": 24000, "LM-1310KN-E-500228_Rev_0": 220 }, projeto: "1310KN-E-500054" } },
    m("3.4.1.2.2", "ELETRICA", { "LM-1310KN-E-500054_Rev_0": 500, "LM-1310KN-E-500228_Rev_0": 580 }), m("3.2.1.1.1", "ELETRICA", { "LM-1310KN-J-500009_Rev_1": 292 }),
    m("3.4.2.1.1", "ELETRICA", { "LM-1310KN-E-500228_Rev_0": 300 }), m("3.4.3.1.1", "ELETRICA", {}),
    { id: "sc:d1", tipo: "sc", atualizado_em: ag, dados: { num: "02", data: dia(seg, -60), solicitante: "MARLON", comprador: "ROMARIO", disc: "ELETRICA", status: "ENTREGUE NA OBRA", fornecedor: "PRYSMIAN", pedido: "PC-4510", previsao: dia(seg, -20),
      itens: [{ item: "3.4.1.2.2", qtd: 1080 }, { item: "3.4.1.1.1", qtd: 18500 }], hist: [{ em: dia(seg, -60), status: "SC EM ELABORAÇÃO", por: "MARLON", txt: "Solicitação criada" }, { em: dia(seg, -45), status: "COMPRADO", por: "ROMARIO", txt: "Status: AGUARDANDO COTAÇÃO → COMPRADO" }, { em: dia(seg, -20), status: "ENTREGUE NA OBRA", por: "MARLON", txt: "Recebido NF 535" }] } },
    { id: "sc:d2", tipo: "sc", atualizado_em: ag, dados: { num: "03", descricao: "Compra de cabos EPR e eletrodutos para a EL. 544,00", fluig: "104578", data: dia(seg, -30), solicitante: "MARLON", comprador: "FELIPE FLORESTA", disc: "ELETRICA", status: "PARCIALMENTE ENTREGUE", fornecedor: "PRYSMIAN", pedido: "PC-4622", previsao: dia(seg, -2),
      itens: [{ item: "3.4.1.2.1", qtd: 24220 }, { item: "3.4.2.1.1", qtd: 300 }], hist: [{ em: dia(seg, -30), status: "SC EM ELABORAÇÃO", por: "MARLON", txt: "Solicitação criada" }, { em: dia(seg, -5), status: "PARCIALMENTE ENTREGUE", por: "MARLON", txt: "Recebido NF 554969" }] } },
    { id: "sc:d3", tipo: "sc", atualizado_em: ag, dados: { num: "EL-2026-0318-001", data: dia(seg, -3), solicitante: "MARLON", comprador: "ROMARIO", disc: "ELETRICA", status: "AGUARDANDO COTAÇÃO", prioridade: "Urgente", necessidade: dia(seg, 10),
      itens: [{ item: "3.2.1.1.1", qtd: 222 }], hist: [{ em: dia(seg, -3), status: "AGUARDANDO COTAÇÃO", por: "MARLON", txt: "Solicitação criada" }] } },
    { id: "rc:d1", tipo: "rc", atualizado_em: ag, dados: { sc: "sc:d1", data: dia(seg, -20), nf: "535", romaneio: "R-0091", fornecedor: "PRYSMIAN", transportadora: "TRANSLOG", recebido: "Almoxarife Pedro", resp: "Enc. Carlos (Elétrica)", local: "Almoxarifado central", itens: [{ item: "3.4.1.2.2", qtd: 1080 }, { item: "3.4.1.1.1", qtd: 18500 }] } },
    { id: "rc:d2", tipo: "rc", atualizado_em: ag, dados: { sc: "sc:d2", data: dia(seg, -5), nf: "554969", romaneio: "R-0133", fornecedor: "PRYSMIAN", recebido: "Almoxarife Pedro", resp: "Enc. Carlos (Elétrica)", local: "Pátio de bobinas", itens: [{ item: "3.4.1.2.1", qtd: 23470 }] } },
    // Fluxo de compra (02/12/2026): uma SC em elaboração, uma enviada esperando a supervisão e uma com o comprador, já no Fluig.
    scF("sc:f1", "SC-PAR-CAR-EL-2026-004", "Conectores RJ45 para a rede da subestação", "SC EM ELABORAÇÃO", dia(seg, -1), [["Conector RJ45 macho cat. 6", "3.2.1.1.1", 70, "un"]]),
    scF("sc:f2", "SC-PAR-CAR-EL-2026-005", "Prensa-cabos de latão para os painéis da CCM-32", "ENVIADA AO SUPRIMENTOS", dia(seg, -2), [["Prensa-cabo de latão 3/4\"", "3.4.2.1.1", 20, "br"]], { envio_em: dia(seg, -1) + "T10:00:00.000Z", envio_por: "Técnica Bruna (demonstração)", obs_envio: "Urgente para a frente da CCM-32" }),
    scF("sc:f3", "SC-PAR-CAR-EL-2026-003", "Cabos EPR 3x25 mm² para a EL. 544,00", "EM APROVAÇÃO PELA DIRETORIA", dia(seg, -9), [["Cabo EPR 3x25 mm² 0,6/1 kV", "3.4.1.2.2", 500, "m"]],
      { envio_em: dia(seg, -8) + "T09:00:00.000Z", envio_por: "Técnica Bruna (demonstração)", comprador_id: "demo-comprador", comprador: "COMPRADOR FELIPE (DEMONSTRAÇÃO)", atribuido_em: dia(seg, -7) + "T08:00:00.000Z", fluig: "118204", previsao: dia(seg, 12) }),
    // Compras OIN (fora da PQ, 09/12/2026): uma parcialmente entregue e uma esperando aprovação.
    { id: "oin:d1", tipo: "oin", atualizado_em: ag, dados: { num: "OIN-2026-014", data: dia(seg, -12), disc: "ELETRICA", solicitante: "Técnica Bruna", descricao: "Abraçadeiras e chumbadores para o rack da CCM-32",
      motivo: "Rack da CCM-32 mudou de posição na revisão 2 do projeto; suportes não previstos na PQ.", status: "PARCIALMENTE ENTREGUE", prioridade: "Urgente", fluig: "119022", comprador: "ROMARIO", fornecedor: "CASA DO PARAFUSO", pedido: "PC-4890", valor: 3840.5, necessidade: dia(seg, -2), previsao: dia(seg, -1),
      itens: [{ k: "a", desc: "Abraçadeira tipo D 1\" galvanizada a fogo", un: "pç", qtd: 400 }, { k: "b", desc: "Chumbador CBA 3/8\" x 3\"", ref: "Aço inox 304", un: "pç", qtd: 250 }],
      entregas: [{ k: "e1", data: dia(seg, -3), nf: "88412", romaneio: "R-0151", fornecedor: "CASA DO PARAFUSO", recebido: "Almoxarife Pedro", local: "Almoxarifado central", itens: { a: 400, b: 120 } }],
      hist: [{ em: dia(seg, -12), status: "OIN EM ELABORAÇÃO", por: "Técnica Bruna", txt: "OIN OIN-2026-014 cadastrada" }, { em: dia(seg, -3), status: "PARCIALMENTE ENTREGUE", por: "Almoxarife Pedro", rc: true, txt: "Entrega 1 · NF 88412" }] } },
    { id: "oin:d2", tipo: "oin", atualizado_em: ag, dados: { num: "OIN-2026-015", data: dia(seg, -4), disc: "ELETRICA", solicitante: "Técnica Bruna", descricao: "Fita isolante e etiquetas para identificação de cabos",
      motivo: "Material de consumo da montagem, não consta na PQ.", status: "EM APROVAÇÃO PELA GERÊNCIA", prioridade: "Normal", fluig: "119307", necessidade: dia(seg, 7), previsao: dia(seg, 9),
      itens: [{ k: "a", desc: "Fita isolante 19 mm x 20 m antichama", un: "rl", qtd: 120 }, { k: "b", desc: "Etiqueta anilha para cabo 6 mm²", un: "cx", qtd: 15 }], entregas: [],
      hist: [{ em: dia(seg, -4), status: "OIN EM ELABORAÇÃO", por: "Técnica Bruna", txt: "OIN OIN-2026-015 cadastrada" }, { em: dia(seg, -2), status: "EM APROVAÇÃO PELA GERÊNCIA", por: "Técnica Bruna", txt: "Status: OIN EM ELABORAÇÃO → EM APROVAÇÃO PELA GERÊNCIA" }] } },
    { id: "nfp:d1", tipo: "nfp", atualizado_em: ag, dados: { nome: "PRYSMIAN", pai: "" } },
    { id: "nfp:d2", tipo: "nfp", atualizado_em: ag, dados: { nome: "Novembro/2026", pai: "nfp:d1" } },
    { id: "nfa:d1", tipo: "nfa", atualizado_em: ag, dados: { pasta: "nfp:d2", nf: "554969", arquivo: "nf/d1.pdf", nome: "NF 554969 - PRYSMIAN.pdf", mime: "application/pdf", tam: 182000, em: ag, por: "Almoxarife Pedro", fornecedor: "PRYSMIAN", desc: "Cabos EPR 4 mm² e 10 mm² para o leito da EL. 544,00", emissao: dia(seg, -6) } }
  ].map(r => SUP_COMUM.has(r.tipo) ? r : { ...r, dados: { ...r.dados, dono: r.id === "m:3.4.3.1.1" ? "demo-admin" : "demo-tecnico" } });
}
