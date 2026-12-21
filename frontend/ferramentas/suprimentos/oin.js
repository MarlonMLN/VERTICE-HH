// ------------------------------------------------------------------ Suprimentos › Compras OIN (pedido do MARLON, 09/12/2026)
/**
 * Área só para cadastrar e acompanhar os itens comprados via OIN, que são compras de itens FORA DA PQ.
 * Não mexe no Mapa nem na PQ: a OIN tem os próprios itens (descrição, unidade, quantidade), o motivo da compra fora da PQ,
 * o andamento da compra (Fluig, aprovações, cotação, compra, trânsito) e as entregas na obra (NF, romaneio, quem recebeu
 * e onde ficou guardado). O status passa sozinho a PARCIALMENTE ENTREGUE / ENTREGUE NA OBRA conforme as entregas.
 * Registro "oin" no sup_itens (rodar backend/supabase/oin.sql e depois multi-empresa.sql):
 *   dados: num, data, disc, solicitante, descricao, motivo, status, prioridade, fluig, comprador, fornecedor, pedido, valor,
 *          necessidade, previsao, obs, itens[{k, desc, ref, un, qtd}], entregas[{k, data, nf, romaneio, fornecedor,
 *          transportadora, recebido, resp, local, obs, itens{<k do item>: qtd}}], hist[], dono.
 * Como o resto do Suprimentos: cada técnico vê e muda só as OINs dele (da disciplina dele); o administrador vê todas.
 */
const OIN_ST = ["OIN EM ELABORAÇÃO", "POSTADA NO FLUIG", "EM APROVAÇÃO PELA GERÊNCIA", "EM APROVAÇÃO PELA DIRETORIA", "EM APROVAÇÃO PELA PRESIDÊNCIA",
  "AGUARDANDO COTAÇÃO", "EM PROCESSO DE COMPRA", "COMPRADO", "EM TRÂNSITO", "PARCIALMENTE ENTREGUE", "ENTREGUE NA OBRA", "CONCLUÍDO", "REPROVADO", "CANCELADO"];
SUP_COR["OIN EM ELABORAÇÃO"] = SUP_COR["SC EM ELABORAÇÃO"];
const OIN_FIM = ["ENTREGUE NA OBRA", "CONCLUÍDO", "REPROVADO", "CANCELADO"];
const oinTodas = () => supTipo("oin");
const oinMorta = o => ["REPROVADO", "CANCELADO"].includes(o.dados.status);
const oinAtrasada = o => !!o.dados.previsao && o.dados.previsao < hoje() && !OIN_FIM.includes(o.dados.status);
/** Quanto já chegou de cada item da OIN (k do item → quantidade). */
function oinEntregue(o) { const m = new Map(); (o.dados.entregas || []).forEach(e => Object.entries(e.itens || {}).forEach(([k, q]) => m.set(k, (m.get(k) || 0) + supNum(q)))); return m; }
/** Status pelas entregas: tudo chegou → ENTREGUE NA OBRA; parte → PARCIALMENTE ENTREGUE (CONCLUÍDO, reprovada e cancelada ficam). */
function oinStatusPelasEntregas(d) {
  if (["CONCLUÍDO", "REPROVADO", "CANCELADO"].includes(d.status)) return d.status;
  const ent = oinEntregue({ dados: d }), its = d.itens || [];
  const algum = [...ent.values()].some(q => q > 0), tudo = its.length && its.every(i => (ent.get(i.k) || 0) >= supNum(i.qtd) - 1e-9);
  if (tudo) return "ENTREGUE NA OBRA";
  if (algum) return "PARCIALMENTE ENTREGUE";
  return ["PARCIALMENTE ENTREGUE", "ENTREGUE NA OBRA"].includes(d.status) ? "COMPRADO" : d.status;
}
/** Disciplinas que a conta pode usar: o técnico só as dele; o administrador as cadastradas em Configurações › Disciplinas. */
function oinDiscs() {
  let l = []; try { l = ehAdmin() ? discsCadastradas() : minhasDiscs(); } catch (e) {}
  if (!l.length) try { l = discsCadastradas(); } catch (e) {}
  return [...new Set(l.filter(Boolean))];
}
const oinCelData = v => v ? dataBR(v) : "";

function telaSupOin() {
  const ed = supEscreve(), L = oinTodas().slice().sort((a, b) => String(b.dados.data || "").localeCompare(String(a.dados.data || "")) || String(b.dados.num || "").localeCompare(String(a.dados.num || "")));
  const abertas = L.filter(o => !OIN_FIM.includes(o.dados.status)).length, atrasadas = L.filter(oinAtrasada).length;
  const linhas = L.flatMap(o => { const d = o.dados, ent = oinEntregue(o), idj = esc(o.id), its = (d.itens || []).length ? d.itens : [{ k: "", desc: "", un: "", qtd: 0 }];
    const nfs = [...new Set((d.entregas || []).map(e => e.nf).filter(Boolean))], locais = [...new Set((d.entregas || []).map(e => e.local).filter(Boolean))];
    return its.map((i, n) => { const q = supNum(i.qtd), e = ent.get(i.k) || 0, pct = q > 0 ? Math.min(1, e / q) : 0;
      return `<tr class="${n ? "oin-cont" : ""}"><td class="mono"><b>${esc(d.num || "s/ nº")}</b>${d.prioridade === "Urgente" ? `<br><span class="sup-st" style="color:#B3261E;background:#FDE8E8">Urgente</span>` : ""}</td>
        <td>${oinCelData(d.data)}</td><td>${esc(d.disc || "")}</td><td>${esc(d.solicitante || "")}</td>
        <td class="sup-desc"><span class="sup-txt">${esc(i.desc || "")}</span>${i.ref ? `<small>${esc(i.ref)}</small>` : ""}</td><td>${esc(i.un || "")}</td>
        <td class="num">${supQ(q)}</td><td class="num">${supQ(e)}</td><td class="num ${q - e > 1e-9 && !oinMorta(o) ? "sup-falta" : ""}">${supQ(Math.max(0, q - e))}</td>
        <td><span class="sup-barra"><i style="width:${Math.round(pct * 100)}%"></i><b>${num(pct * 100, 0)}%</b></span></td>
        <td>${supStatus(d.status)}${oinAtrasada(o) ? `<br><span class="sup-st" style="color:#B3261E;background:#FDE8E8" title="Previsão de entrega vencida">Atrasada</span>` : ""}</td>
        <td class="sup-desc oin-mot"><span class="sup-txt">${esc(d.motivo || "")}</span></td>
        <td class="mono">${esc(d.fluig || "")}</td><td>${esc(d.comprador || "")}</td><td>${esc(d.fornecedor || "")}</td><td>${esc(d.pedido || "")}</td>
        <td class="num">${supNum(d.valor) ? num(supNum(d.valor), 2) : ""}</td><td>${oinCelData(d.necessidade)}</td><td>${oinCelData(d.previsao)}</td>
        <td class="nf-cel">${nfs.map(linkNf).join(" ")}</td><td>${locais.map(esc).join("<br>")}</td>
        <td class="wla-bts"><button class="bt-ic" title="Ver a OIN, as entregas e o histórico" onclick="dialogoOin('${idj}',true)">👁️</button>${ed ? `<button class="bt-ic" title="Dar baixa (entrega na obra)" onclick="dialogoOinBaixa('${idj}')">📦</button><button class="bt-ic" title="Editar / mudar status" onclick="dialogoOin('${idj}')">✏️</button><button class="bt-ic" title="Excluir" onclick="excluirOin('${idj}')">🗑️</button>` : ""}</td></tr>`; });
  });
  const sub = `Compras de itens FORA DA PQ, do cadastro até a entrega na obra · ${L.length} OIN(s), ${abertas} em aberto${atrasadas ? `, <b style="color:#B3261E">${atrasadas} atrasada(s)</b>` : ""}`;
  const acoes = (ed ? `<button class="primario" onclick="dialogoOin()">＋ Nova OIN</button>` : "") + `<button class="bt-sec" onclick="exportarOin()">📤 Exportar Excel</button>` + supSelTec();
  if (!L.length) return { titulo: "Suprimentos · Compras OIN", sub, acoes, html: supAvisoBanco() + vazio("Nenhuma compra OIN ainda", ed ? "Clique em <b>＋ Nova OIN</b> para cadastrar uma compra de itens que não estão na PQ: os itens, o motivo e o andamento até a entrega na obra." : "Nenhuma OIN cadastrada.") };
  const html = supAvisoBanco() + `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab oin-tab"><thead><tr><th>Nº OIN</th><th>Data</th><th>Disciplina</th><th>Solicitado por</th><th class="sup-desc">Item (fora da PQ)</th><th>Un.</th><th>Qtd.</th><th>Entregue</th><th title="Quantidade − entregue">Saldo</th><th>% entregue</th><th>Status</th><th class="sup-desc">Motivo da compra fora da PQ</th><th>Nº Fluig</th><th>Comprador</th><th>Fornecedor</th><th>Nº pedido</th><th>Valor (R$)</th><th>Necessário em</th><th>Previsão de entrega</th><th>Notas fiscais</th><th>Armazenamento</th><th></th></tr></thead>
    <tbody>${linhas.slice(0, estado.supMaisO ? linhas.length : 300).join("")}</tbody></table></div>${supMais("supMaisO", linhas.length)}</div>`;
  return { titulo: "Suprimentos · Compras OIN", sub, acoes, html };
}

/** Nova / editar / ver OIN. */
function dialogoOin(id, soVer) {
  const reg = id ? supReg(id) : null, ed = supEscreve() && !soVer, discs = oinDiscs();
  const d = reg?.dados || { data: hoje(), solicitante: estado.perfil?.nome || "", status: "OIN EM ELABORAÇÃO", prioridade: "Normal", disc: discs.length === 1 ? discs[0] : "", itens: [] };
  const ops = k => [...new Set(oinTodas().map(o => o.dados[k]).concat(supTipo("sc").map(s => s.dados[k])).filter(Boolean))].sort();
  const dl = (idl, l) => `<datalist id="${idl}">${[...new Set(l.filter(Boolean))].map(o => `<option value="${esc(o)}">`).join("")}</datalist>`;
  const dis = ed ? "" : "disabled";
  const c = (k, rot, tipo = "text", extra = "") => `<label>${rot}<input id="oin_${k}" type="${tipo}" value="${esc(d[k] ?? "")}" ${extra} ${dis}></label>`;
  const unis = ["un", "pç", "m", "m²", "m³", "kg", "t", "cj", "vb", "l", "rl", "cx", "br", "jg", "par"];
  const itLinha = (i = {}) => `<div class="linha-campos oin-it" data-k="${esc(i.k || "")}"><label class="oin-it-desc">Descrição do item<input class="oinD" value="${esc(i.desc || "")}" placeholder="Ex.: Abraçadeira tipo D 1&quot; galvanizada" ${dis}></label><label>Especificação / ref.<input class="oinR" value="${esc(i.ref || "")}" ${dis}></label><label class="oin-it-un">Un.<input class="oinU" list="oinUns" value="${esc(i.un || "")}" ${dis}></label><label class="oin-it-q">Quantidade<input class="oinQ" type="number" step="any" value="${esc(String(i.qtd ?? ""))}" ${dis}></label>${ed ? `<button type="button" class="bt-ic" title="Tirar" onclick="this.parentElement.remove()">✕</button>` : ""}</div>`;
  const discSel = `<label>Disciplina<select id="oin_disc" ${dis}><option value="">—</option>${discs.concat(d.disc && !discs.some(x => normItem(x) === normItem(d.disc)) ? [d.disc] : []).map(o => `<option ${normItem(o) === normItem(d.disc || "") ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
  dialogo(id ? `OIN ${esc(d.num || "")}` : "Nova compra OIN (fora da PQ)", `
    <div class="linha-campos">${c("num", "Nº OIN", "text", `placeholder="Automático se vazio"`)}${c("data", "Data", "date")}${discSel}<label>Prioridade<select id="oin_prioridade" ${dis}>${["Normal", "Urgente"].map(o => `<option ${d.prioridade === o ? "selected" : ""}>${o}</option>`).join("")}</select></label></div>
    <div class="linha-campos">${c("descricao", "Descrição / referência da compra", "text", `placeholder="Ex.: Abraçadeiras e chumbadores para o rack da CCM-32" style="min-width:min(100%,420px)"`)}${c("solicitante", "Solicitado por", "text", `list="oinPess"`)}</div>
    <label>Motivo da compra fora da PQ<textarea id="oin_motivo" rows="2" ${dis} placeholder="Por que o item não está na PQ (mudança de projeto, item esquecido, consumo, apoio à montagem...)">${esc(d.motivo || "")}</textarea></label>
    <h4 style="margin:10px 0 4px">Itens</h4><div id="oinItsBox">${(d.itens?.length ? d.itens : [{}]).map(itLinha).join("")}</div>
    ${ed ? `<button class="bt-sec" type="button" onclick="document.getElementById('oinItsBox').insertAdjacentHTML('beforeend', ${esc(JSON.stringify(itLinha()))})">＋ Outro item</button>` : ""}
    <h4 style="margin:12px 0 4px">Compra</h4>
    <div class="linha-campos"><label>Status<select id="oin_status" ${dis}>${OIN_ST.concat(OIN_ST.includes(d.status) ? [] : [d.status]).map(o => `<option ${d.status === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>${c("fluig", "Nº Fluig")}${c("comprador", "Comprador", "text", `list="oinComp"`)}</div>
    <div class="linha-campos">${c("fornecedor", "Fornecedor", "text", `list="oinForn"`)}${c("pedido", "Nº pedido de compra (PC)")}${c("valor", "Valor (R$)", "number", `step="any"`)}</div>
    <div class="linha-campos">${c("necessidade", "Necessário na obra em", "date")}${c("previsao", "Previsão de entrega", "date")}</div>
    <label>Observação<textarea id="oin_obs" rows="2" ${dis}>${esc(d.obs || "")}</textarea></label>
    ${dl("oinPess", ops("solicitante").concat(estado.perfil?.nome || ""))}${dl("oinComp", ops("comprador"))}${dl("oinForn", ops("fornecedor"))}${dl("oinUns", unis)}
    ${reg ? oinEntregasHtml(reg) : ""}
    ${(d.hist || []).length ? `<details class="sup-hist"><summary>Histórico (${d.hist.length})</summary><ol class="sup-tempo">${d.hist.map(h => `<li class="${h.rc ? "ok" : ""}"><span>${dataBR(String(h.em || "").slice(0, 10))}</span><div>${supStatus(h.status)} ${esc(h.txt || "")}<small>${esc(h.por || "")}</small></div></li>`).join("")}</ol></details>` : ""}`,
  ed ? [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => { salvarOin(id, d); return false; } }]
    : [...(supEscreve() && reg ? [{ texto: "📦 Dar baixa", acao: () => setTimeout(() => dialogoOinBaixa(id)) }, { texto: "✏️ Editar", acao: () => setTimeout(() => dialogoOin(id)) }] : []), { texto: "Fechar", classe: "primario" }]);
  document.getElementById("dlg").classList.add("largo");
}
async function salvarOin(id, d) {
  const itens = []; let k = Date.now();
  document.querySelectorAll("#oinItsBox .oin-it").forEach(r => { const desc = r.querySelector(".oinD").value.trim(), q = r.querySelector(".oinQ").value;
    if (desc) itens.push({ k: r.dataset.k || "i" + (k++).toString(36), desc, ref: r.querySelector(".oinR").value.trim(), un: r.querySelector(".oinU").value.trim(), qtd: q === "" ? 0 : supNum(q) }); });
  if (!itens.length) return aviso("Coloque pelo menos um item com a descrição.");
  if (!val("oin_disc")) return aviso("Escolha a disciplina.");
  if (!val("oin_motivo").trim()) return aviso("Escreva o motivo da compra fora da PQ.");
  const n = { ...d, num: val("oin_num").trim(), data: val("oin_data"), disc: val("oin_disc"), prioridade: val("oin_prioridade"), descricao: val("oin_descricao").trim(), solicitante: val("oin_solicitante").trim(),
    motivo: val("oin_motivo").trim(), status: val("oin_status"), fluig: val("oin_fluig").trim(), comprador: val("oin_comprador").trim().toUpperCase(), fornecedor: val("oin_fornecedor").trim().toUpperCase(),
    pedido: val("oin_pedido").trim(), valor: val("oin_valor"), necessidade: val("oin_necessidade"), previsao: val("oin_previsao"), obs: val("oin_obs").trim(), itens, entregas: d.entregas || [] };
  if (!n.num) { n.num = await oinProximoNumero(); if (!n.num) return; }
  if (oinTodas().some(o => o.id !== id && normItem(o.dados.num) === normItem(n.num))) return aviso(`Já existe a OIN ${n.num}.`);
  n.status = oinStatusPelasEntregas(n);
  const hist = (d.hist || []).slice(), quem = estado.perfil?.nome || "";
  if (!id) hist.push({ em: supAgora(), status: n.status, por: quem, txt: `OIN ${n.num} cadastrada` });
  else if (d.status !== n.status) hist.push({ em: supAgora(), status: n.status, por: quem, txt: `Status: ${d.status || "—"} → ${n.status}` });
  if (id && d.previsao !== n.previsao && n.previsao) hist.push({ em: supAgora(), status: n.status, por: quem, txt: `Previsão de entrega: ${d.previsao ? dataBR(d.previsao) + " → " : ""}${dataBR(n.previsao)}` });
  n.hist = hist;
  if (await gravarSup([{ id: id || "oin:" + novoId(), tipo: "oin", atualizado_em: supAgora(), dados: n }])) { try { document.getElementById("dlg").close(); } catch (e) {} aviso("OIN salva."); }
}
/** Nº interno quando a OIN ainda não tem número: OIN-2026-001 (único entre todas as contas, pela numeração do banco). */
async function oinProximoNumero() {
  const pre = "OIN-" + hoje().slice(0, 4), usados = oinTodas().map(o => o.dados.num || "").filter(x => x.startsWith(pre + "-")).map(x => Number(x.slice(pre.length + 1)) || 0);
  let n = null;
  try { const { data, error } = await sb.rpc("sup_proximo_numero", { p_chave: pre, p_minimo: usados.length ? Math.max(...usados) : 0 }); if (!error && Number(data) > 0) n = Number(data); } catch (e) {}
  if (n == null) {
    if (!DEMO) { aviso("Falta a numeração automática no banco: digite o Nº OIN ou rode backend/supabase/suprimentos.sql de novo."); return null; }
    n = (usados.length ? Math.max(...usados) : 0) + 1;
  }
  return `${pre}-${String(n).padStart(3, "0")}`;
}
/** Itens da OIN com quantidade × entregue × saldo, e cada entrega com NF, romaneio e local (só leitura). */
function oinEntregasHtml(o, semTabela) {
  const d = o.dados, ent = oinEntregue(o), its = d.itens || [], es = (d.entregas || []).slice().sort((a, b) => String(a.data || "").localeCompare(String(b.data || "")));
  const tab = its.map(i => { const q = supNum(i.qtd), e = ent.get(i.k) || 0; return `<tr><td class="sup-desc">${esc(i.desc)}</td><td class="num">${supQ(q)} ${esc(i.un || "")}</td><td class="num">${supQ(e)}</td><td class="num ${q - e > 1e-9 ? "sup-falta" : ""}">${supQ(Math.max(0, q - e))}</td></tr>`; }).join("");
  const nomeIt = k => its.find(i => i.k === k)?.desc || "item retirado";
  const lista = es.map((e, n) => `<li class="ok"><span>${e.data ? dataBR(e.data) : "sem data"}</span><div><b>Entrega ${n + 1}</b> <span class="sup-docs"><span>NF ${e.nf ? linkNf(e.nf) : `<i>sem NF</i>`}</span><span>Romaneio ${e.romaneio ? `<b>${esc(e.romaneio)}</b>` : `<i>sem romaneio</i>`}</span></span>
    <small>${Object.entries(e.itens || {}).filter(([, q]) => supNum(q)).map(([k, q]) => `${supQ(supNum(q))} ${esc(its.find(i => i.k === k)?.un || "")} · ${esc(nomeIt(k))}`).join("<br>")}</small>
    <small>${[e.fornecedor, e.transportadora, e.recebido ? "recebido por " + e.recebido : "", e.resp ? "responsável " + e.resp : "", e.local ? "📍 " + e.local : "", e.obs].filter(Boolean).map(esc).join(" · ")}</small></div></li>`).join("");
  if (!its.length && !es.length) return "";
  if (semTabela) return lista ? `<h4 style="margin:4px 0 4px">Entregas anteriores</h4><ol class="sup-tempo">${lista}</ol>` : "";
  return `<h4 style="margin:12px 0 4px">Entregas</h4><table class="wla-tab sup-tab sup-mini"><thead><tr><th>Item</th><th>Quantidade</th><th>Entregue</th><th>Saldo</th></tr></thead><tbody>${tab}</tbody></table>
    ${lista ? `<ol class="sup-tempo">${lista}</ol>` : `<p class="mudo" style="margin:6px 0 0">Nenhuma entrega ainda.</p>`}`;
}
/** Baixa da OIN: histórico das entregas (só leitura) e uma nova entrega com a quantidade de cada item, NF, romaneio e local. */
function dialogoOinBaixa(id) {
  const o = supReg(id); if (!o) return; const d = o.dados, ent = oinEntregue(o), its = d.itens || [];
  if (!its.length) return aviso("Cadastre os itens da OIN antes de dar baixa.");
  const lin = its.map(i => { const q = supNum(i.qtd), e = ent.get(i.k) || 0, s = Math.max(0, q - e);
    return `<tr><td class="sup-desc">${esc(i.desc)}</td><td class="num">${supQ(q)} ${esc(i.un || "")}</td><td class="num">${supQ(e)}</td><td class="num ${s > 1e-9 ? "sup-falta" : ""}">${supQ(s)}</td><td><input class="oinBq" data-k="${esc(i.k)}" type="number" step="any" min="0" placeholder="${s > 1e-9 ? supQ(s) : "0"}" style="width:110px"></td></tr>`; }).join("");
  const ops = k => [...new Set(oinTodas().flatMap(x => (x.dados.entregas || []).map(e => e[k])).concat(supTipo("rc").map(r => r.dados[k])).filter(Boolean))].sort();
  const dl = (idl, l) => `<datalist id="${idl}">${l.map(v => `<option value="${esc(v)}">`).join("")}</datalist>`;
  dialogo(`Dar baixa · OIN ${esc(d.num || "")}`, `${oinEntregasHtml(o, true)}
    <h4 style="margin:10px 0 4px">Nova entrega</h4>
    <table class="wla-tab sup-tab sup-mini"><thead><tr><th>Item</th><th>Quantidade</th><th>Já entregue</th><th>Saldo</th><th>Chegou agora</th></tr></thead><tbody>${lin}</tbody></table>
    <p style="margin:4px 0 8px"><button class="link" type="button" onclick="document.querySelectorAll('.oinBq').forEach(x=>{x.value=x.placeholder==='0'?'':String(supNum(x.placeholder))})">Chegou todo o saldo</button></p>
    <div class="linha-campos"><label>Data<input id="oinb_data" type="date" value="${hoje()}"></label><label>Nota fiscal<input id="oinb_nf" list="oinNfs"></label><label>Romaneio<input id="oinb_romaneio"></label></div>
    <div class="linha-campos"><label>Fornecedor<input id="oinb_fornecedor" value="${esc(d.fornecedor || "")}"></label><label>Transportadora<input id="oinb_transportadora" list="oinTransp"></label></div>
    <div class="linha-campos"><label>Recebido por<input id="oinb_recebido" list="oinReceb"></label><label>Responsável<input id="oinb_resp" list="oinResp"></label><label>Armazenado em<input id="oinb_local" list="oinLocais" placeholder="Ex.: Almoxarifado central"></label></div>
    <label>Observação<textarea id="oinb_obs" rows="2"></textarea></label>
    <label class="wla-colck"><input type="checkbox" id="oinb_fim"> Encerrar a OIN (CONCLUÍDO)</label>
    <datalist id="oinNfs">${nfArquivos().map(a => `<option value="${esc(a.dados.nf || "")}">${esc(a.dados.fornecedor || "")}</option>`).join("")}</datalist>${dl("oinTransp", ops("transportadora"))}${dl("oinReceb", ops("recebido"))}${dl("oinResp", ops("resp"))}${dl("oinLocais", ops("local"))}`,
  [{ texto: "Cancelar" }, { texto: "Dar baixa", classe: "primario", acao: () => {
    const q = {}; document.querySelectorAll(".oinBq").forEach(x => { const v = supNum(x.value); if (v > 0) q[x.dataset.k] = v; });
    const fim = document.getElementById("oinb_fim").checked;
    if (!Object.keys(q).length && !fim) { aviso("Coloque a quantidade que chegou de pelo menos um item."); return false; }
    if (Object.keys(q).length && !val("oinb_nf").trim() && !val("oinb_romaneio").trim()) { aviso("Coloque a nota fiscal ou o romaneio da entrega."); return false; }
    const n = { ...d, entregas: (d.entregas || []).slice() }, quem = estado.perfil?.nome || "", hist = (d.hist || []).slice();
    if (Object.keys(q).length) {
      const e = { k: "e" + Date.now().toString(36), data: val("oinb_data"), nf: val("oinb_nf").trim(), romaneio: val("oinb_romaneio").trim(), fornecedor: val("oinb_fornecedor").trim().toUpperCase(), transportadora: val("oinb_transportadora").trim().toUpperCase(),
        recebido: val("oinb_recebido").trim(), resp: val("oinb_resp").trim(), local: val("oinb_local").trim(), obs: val("oinb_obs").trim(), itens: q, em: supAgora(), por: quem };
      n.entregas.push(e);
      n.status = oinStatusPelasEntregas(n);
      hist.push({ em: supAgora(), status: n.status, por: quem, rc: true, txt: `Entrega ${n.entregas.length}${e.nf ? " · NF " + e.nf : ""}${e.romaneio ? " · romaneio " + e.romaneio : ""}` });
    }
    if (fim) { n.status = "CONCLUÍDO"; hist.push({ em: supAgora(), status: n.status, por: quem, txt: "OIN encerrada" }); }
    n.hist = hist;
    gravarSup([{ id, tipo: "oin", atualizado_em: supAgora(), dados: n }]).then(ok => ok && aviso("Baixa registrada."));
  } }]);
  document.getElementById("dlg").classList.add("largo");
}
async function excluirOin(id) {
  const o = supReg(id); if (!o) return;
  if (!confirm(`Excluir a OIN ${o.dados.num || ""}${(o.dados.entregas || []).length ? ` e as ${o.dados.entregas.length} entrega(s) dela` : ""}?`)) return;
  if (await apagarSup([id])) { desenhar(); aviso("OIN excluída."); }
}
/** Excel das OINs: uma linha por item, com o andamento da compra e o que já chegou; e uma aba com as entregas. */
function exportarOin() {
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o gerador de Excel (sem internet?).");
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, oinPlanilha(), "OIN");
  XLSX.utils.book_append_sheet(wb, oinPlanilhaEntregas(), "OIN ENTREGAS");
  XLSX.writeFile(wb, `Compras_OIN_${hoje()}.xlsx`);
}
function oinFolha(aoa, larg) { const s = XLSX.utils.aoa_to_sheet(aoa); s["!cols"] = larg.map(w => ({ wch: w })); s["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(1, aoa.length - 1), c: aoa[0].length - 1 } }) }; return s; }
function oinPlanilha() {
  const a = [["Nº OIN", "DATA", "DISCIPLINA", "SOLICITADO POR", "DESCRIÇÃO DA COMPRA", "MOTIVO (FORA DA PQ)", "PRIORIDADE", "ITEM", "ESPECIFICAÇÃO", "UNID.", "QTD.", "QTD. ENTREGUE", "SALDO", "% ENTREGUE", "STATUS", "Nº FLUIG", "COMPRADOR", "FORNECEDOR", "Nº PEDIDO", "VALOR (R$)", "NECESSÁRIO EM", "PREVISÃO", "NOTAS FISCAIS", "ARMAZENADO EM", "OBS"]];
  oinTodas().sort((x, y) => String(x.dados.num || "").localeCompare(String(y.dados.num || ""), "pt-BR", { numeric: true })).forEach(o => { const d = o.dados, ent = oinEntregue(o), es = d.entregas || [];
    (d.itens || []).forEach(i => { const q = supNum(i.qtd), e = ent.get(i.k) || 0;
      a.push([d.num || "", oinCelData(d.data), d.disc || "", d.solicitante || "", d.descricao || "", d.motivo || "", d.prioridade || "", i.desc || "", i.ref || "", i.un || "", q, e, Math.max(0, q - e), q ? Math.round(Math.min(1, e / q) * 1000) / 10 : "", (d.status || "") + (oinAtrasada(o) ? " (atrasada)" : ""),
        d.fluig || "", d.comprador || "", d.fornecedor || "", d.pedido || "", supNum(d.valor) || "", oinCelData(d.necessidade), oinCelData(d.previsao), [...new Set(es.map(x => x.nf).filter(Boolean))].join(", "), [...new Set(es.map(x => x.local).filter(Boolean))].join(", "), d.obs || ""]); }); });
  return oinFolha(a, [18, 11, 14, 18, 40, 40, 10, 50, 24, 6, 10, 12, 10, 10, 26, 12, 18, 22, 14, 12, 12, 12, 18, 20, 30]);
}
function oinPlanilhaEntregas() {
  const a = [["Nº OIN", "DATA", "NOTA FISCAL", "ROMANEIO", "ITEM", "UNID.", "QTD. RECEBIDA", "FORNECEDOR", "TRANSPORTADORA", "RECEBIDO POR", "RESPONSÁVEL", "ARMAZENADO EM", "OBS"]];
  oinTodas().forEach(o => (o.dados.entregas || []).forEach(e => Object.entries(e.itens || {}).forEach(([k, q]) => { const i = (o.dados.itens || []).find(x => x.k === k) || {};
    a.push([o.dados.num || "", oinCelData(e.data), e.nf || "", e.romaneio || "", i.desc || "item retirado", i.un || "", supNum(q), e.fornecedor || "", e.transportadora || "", e.recebido || "", e.resp || "", e.local || "", e.obs || ""]); })));
  return oinFolha(a, [18, 11, 14, 14, 50, 6, 12, 22, 20, 18, 18, 20, 30]);
}
