// ------------------------------------------------------------------ Fluxo de compra das SCs (pedido do MARLON, 02/12/2026)
/**
 * O caminho de cada solicitação de compra (SC) criada na tela Solicitações de compra:
 *   1. Técnico cria e salva a SC (SC EM ELABORAÇÃO). Os itens com Item PQ já aparecem no Mapa com esse status.
 *   1b. De acordo do fiscal (pedido do MARLON, 08/12/2026): o técnico gera o e-mail ao fiscal com o Excel da SC anexado e o
 *       "print" da planilha no corpo (AGUARDANDO DE ACORDO DO FISCAL). Quando o fiscal responde, ele salva o e-mail e
 *       anexa na SC (DE ACORDO DO FISCAL). Só então a SC pode ir ao suprimentos.
 *       09/12/2026: o e-mail leva o botão "Dar o de acordo no VÉRTICE" (de-acordo.html, sem login, de-acordo-fiscal.sql).
 *       A resposta do fiscal cai na SC e aparece um ALERTA para o técnico; dali ele abre a SC e envia ao suprimentos com o
 *       e-mail pedindo o cadastro no Fluig (2ª etapa), e segue o roteiro (Fluig, aprovação, cotação…).
 *   2. Técnico envia uma ou várias SCs ao suprimentos (ENVIADA AO SUPRIMENTOS). Depois de enviada, ele não muda mais os itens.
 *   3. A supervisão de suprimentos destina cada SC a um comprador.
 *   4. O comprador posta no Fluig e coloca o número na SC (POSTADA NO FLUIG); o técnico vê o número.
 *   5. O comprador vai atualizando: em aprovação pela gerência / diretoria / presidência, cotação, compra, em trânsito.
 *   6. Quando o material chega, o técnico marca ENTREGUE NA OBRA com o local e o responsável pelo material
 *      (vira uma baixa no Mapa, como as de Recebimentos).
 * Contas novas: Supervisão de suprimentos (sup_supervisor) e Comprador (sup_comprador). O banco aplica as mesmas regras
 * (backend/supabase/fluxo-compras.sql): a equipe só vê as SCs enviadas e só muda os campos da compra; o comprador só as dele.
 */
/** Status que o comprador escolhe depois de receber a SC. */
const SC_ST_COMPRA = ["ENVIADA AO SUPRIMENTOS", "POSTADA NO FLUIG", "EM APROVAÇÃO PELA GERÊNCIA", "EM APROVAÇÃO PELA DIRETORIA", "EM APROVAÇÃO PELA PRESIDÊNCIA",
  "AGUARDANDO COTAÇÃO", "EM PROCESSO DE COMPRA", "COMPRADO", "EM TRÂNSITO", "REPROVADO", "CANCELADO"];
/** Etapas mostradas na linha de cada SC (bolinhas): até onde a compra chegou. */
const SC_ETAPAS = [
  ["Elaboração", ["SC EM ELABORAÇÃO"]],
  ["De acordo", ["AGUARDANDO DE ACORDO DO FISCAL", "DE ACORDO DO FISCAL", "SEM DE ACORDO DO FISCAL"]],
  ["Suprimentos", ["ENVIADA AO SUPRIMENTOS"]],
  ["Fluig", ["POSTADA NO FLUIG"]],
  ["Aprovação", ["EM APROVAÇÃO PELA GERÊNCIA", "EM APROVAÇÃO PELA DIRETORIA", "EM APROVAÇÃO PELA PRESIDÊNCIA", "AGUARDANDO APROVAÇÃO"]],
  ["Compra", ["AGUARDANDO COTAÇÃO", "EM PROCESSO DE COMPRA", "COMPRADO", "EM TRÂNSITO", "PARCIALMENTE ENTREGUE"]],
  ["Entregue", ["ENTREGUE NA OBRA", "CONCLUÍDO"]]
];
const scEtapa = st => Math.max(0, SC_ETAPAS.findIndex(([, l]) => l.includes(st || "SC EM ELABORAÇÃO")));
const scEntregue = s => ["ENTREGUE NA OBRA", "CONCLUÍDO"].includes(s?.dados?.status);
const scNoFluxo = s => !!s?.dados?.envio_em;
const scEmElaboracao = s => !scNoFluxo(s) && !scEntregue(s) && !supScMorta(s);
const scDoTecnico = s => ehGerente() || supDono(s) === meuId() || (!supDono(s) && s.dados.conta === meuId());
/** Contas que podem comprar: compradores e a supervisão. */
const scCompradores = () => (estado.dados?.perfis || []).filter(p => ["sup_comprador", "sup_supervisor"].includes(p.papel) && p.ativo !== false)
  .sort((a, b) => (a.papel === b.papel ? 0 : a.papel === "sup_comprador" ? -1 : 1) || String(a.nome || a.email).localeCompare(String(b.nome || b.email), "pt-BR"));
/** O técnico dono da SC, ainda em elaboração e já salva (com número). */
const scDoTecnicoEmElab = s => !!s && scEhDoc(s) && scEmElaboracao(s) && !ehSupEquipe() && podeEditarFerr("suprimentos") && scDoTecnico(s) && !!s.dados.num;
const scRespostaFiscal = s => s?.dados?.deacordo?.resposta || null;
const scTemDeAcordo = s => !!s?.dados?.deacordo?.arquivo || scRespostaFiscal(s)?.ok === true;
const scPodePedirDeAcordo = s => scDoTecnicoEmElab(s) && !scTemDeAcordo(s);
const scPodeEnviar = s => scDoTecnicoEmElab(s) && scTemDeAcordo(s);
const scPodeDestinar = s => scNoFluxo(s) && ehSupSupervisao() && !scEntregue(s) && !supScMorta(s);
const scPodeAtualizar = s => scNoFluxo(s) && !scEntregue(s) && (ehSupSupervisao() || (ehSupEquipe() && s.dados.comprador_id === meuId()));
/** Fechar o ciclo (pedido do MARLON, 02/12/2026): SC com o material entregue na obra recebe baixa e fica CONCLUÍDO, travada. */
const scPodeEncerrar = s => !!s && s.dados.status === "ENTREGUE NA OBRA" && !ehSupEquipe() && podeEditarFerr("suprimentos") && scDoTecnico(s);
/**
 * Itens da SC cujo item PQ já está 100% entregue na obra (o Mapa diz entregue ≥ a fornecer). REGRA do MARLON (02/12/2026):
 * material completo não pode ser enviado ao suprimentos de novo, para não ser comprado duas vezes.
 */
function scItensCompletos(d) {
  const L = new Map(supCalc().map(l => [l.item, l]));
  return [...new Set((d.abas || []).flatMap(a => a.itens).map(i => String(i.itemPq || "").trim()).filter(Boolean))]
    .map(it => L.get(it)).filter(x => x && x.nec > 0 && x.ent >= x.nec - 1e-9);
}
const scAvisoCompletos = (l, num) => `${num ? `SC ${num}: ` : ""}${l.length === 1 ? "o item" : "os itens"} ${l.map(x => x.item).join(", ")} já ${l.length === 1 ? "está" : "estão"} 100% entregue${l.length === 1 ? "" : "s"} na obra. Tire ${l.length === 1 ? "essa linha" : "essas linhas"} da SC: material completo não pode ser comprado de novo.`;
const scPodeEntregar = s => scNoFluxo(s) && !scEntregue(s) && !supScMorta(s) && !ehSupEquipe() && podeEditarFerr("suprimentos") && scDoTecnico(s);

/** Bolinhas das etapas (a atual em destaque; reprovada/cancelada em vermelho). */
function scEtapasHtml(d) {
  const e = scEtapa(d.status), morta = ["REPROVADO", "CANCELADO"].includes(d.status);
  return `<span class="sc-etapas ${morta ? "morta" : ""}" title="${esc(SC_ETAPAS.map(([t], i) => (i < e ? "✓ " : i === e ? "● " : "○ ") + t).join("\n"))}">${SC_ETAPAS.map(([t], i) => `<i class="${i < e ? "feita" : i === e ? "atual" : ""}" aria-label="${esc(t)}"></i>`).join("")}</span>`;
}

// ---- Visões da tela Solicitações de compra (abas no topo fixo)
function scVisoes() {
  if (ehSupEquipe()) return (ehSupSupervisao() ? [["destinar", "A destinar"]] : []).concat([["minhas", ehSupSupervisao() ? "Comigo" : "Minhas compras"], ["andamento", "Em andamento"], ["entregues", "Entregues"], ["todas", "Todas"]]);
  return [["todas", "Todas"], ["elab", "Em elaboração"]].concat(ehGerente() ? [["destinar", "A destinar"]] : []).concat([["andamento", "No suprimentos"], ["entregues", "Entregues"]]);
}
function scVisaoAtual() { const v = scVisoes(), k = estado.scVisao; return v.some(([x]) => x === k) ? k : v[0][0]; }
function scTrocarVisao(k) { estado.scVisao = k; estado.scMarc = new Set(); desenhar(); }
const scNaVisao = (s, v) => v === "todas" ? true : v === "elab" ? scEmElaboracao(s) : v === "entregues" ? scEntregue(s)
  : v === "destinar" ? scNoFluxo(s) && !s.dados.comprador_id && !scEntregue(s) && !supScMorta(s)
  : v === "minhas" ? s.dados.comprador_id === meuId() && !scEntregue(s) && !supScMorta(s)
  : v === "andamento" ? scNoFluxo(s) && !scEntregue(s) && !supScMorta(s) : true;
/** Quantas SCs em cada visão (vai no nome da aba). */
const scContaVisao = (l, v) => v === "todas" ? "" : ` (${l.filter(s => scNaVisao(s, v)).length})`;

function scMarcar(id, on) { const m = estado.scMarc || (estado.scMarc = new Set()); on ? m.add(id) : m.delete(id); desenhar(); }
function scMarcarTodas(on, ids) { estado.scMarc = new Set(on ? ids : []); desenhar(); }
const scMarcadas = () => [...(estado.scMarc || [])].map(supReg).filter(Boolean);

/** Barra de ações das SCs marcadas: o técnico envia; a supervisão destina o comprador. */
function scBarraAcoes() {
  const m = scMarcadas(), env = m.filter(scPodeEnviar), dest = m.filter(scPodeDestinar);
  const bts = [];
  if (!ehSupEquipe() && podeEditarFerr("suprimentos")) bts.push(`<button class="primario" onclick="scEnviar(${esc(JSON.stringify(env.map(s => s.id)))})" ${env.length ? "" : "disabled"} title="Marque as SCs em elaboração e envie de uma vez">📤 Enviar ao suprimentos${env.length ? ` (${env.length})` : ""}</button>`);
  if (ehSupSupervisao()) bts.push(`<button class="${ehSupEquipe() ? "primario" : "bt-sec"}" onclick="scDestinar(${esc(JSON.stringify(dest.map(s => s.id)))})" ${dest.length ? "" : "disabled"} title="Marque as SCs e escolha o comprador responsável">👤 Destinar comprador${dest.length ? ` (${dest.length})` : ""}</button>`);
  return bts.join("");
}
/** A linha pode ser marcada quando tem alguma ação em lote para esta conta. */
const scMarcavel = s => scPodeEnviar(s) || scPodeDestinar(s);

// ---- Gravação das mudanças da equipe de suprimentos
/**
 * A SC é do técnico: a equipe de suprimentos só ATUALIZA a linha (nunca cria), lendo antes a versão do servidor para não
 * desfazer o que o técnico ou outro comprador gravou. O banco guarda só os campos da compra (fluxo-compras.sql).
 */
async function scGravarFluxo(ids, mudar, msg) {
  let ok = 0;
  for (const id of ids) {
    let reg = supTudo().find(x => x.id === id);
    if (!DEMO) { const { data } = await sb.from("sup_itens").select("*").eq("id", id).maybeSingle(); if (data) reg = data; }
    if (!reg) continue;
    const d = JSON.parse(JSON.stringify(reg.dados || {}));
    if (mudar(d, reg) === false) continue;
    d.atualizado_sup = supAgora();
    const agora = supAgora(), { data, error } = await sb.from("sup_itens").update({ dados: d, atualizado_em: agora }).eq("id", id).select();
    if (error) { const falta = /sup_protege|comprador_id|envio_em|does not exist|function/i.test(error.message || ""); aviso(falta ? "Falta atualizar o banco: rode backend/supabase/fluxo-compras.sql no SQL Editor do Supabase." : traduzir(error.message)); return false; }
    if (!data || !data.length) { aviso(`O banco não deixou mudar a SC ${reg.dados?.num || ""}: ela não está com você (ou falta rodar backend/supabase/fluxo-compras.sql).`); continue; }
    const novo = { ...reg, ...data[0], dados: data[0].dados || d, atualizado_em: agora };
    estado.dados.sup = supTudo().filter(x => x.id !== id).concat(novo); ok++;
  }
  desenhar();
  if (ok && msg) aviso(msg(ok));
  return ok > 0;
}
const scHist = (d, txt, status = d.status) => { d.hist = (d.hist || []).concat({ em: supAgora(), status, por: estado.perfil?.nome || "", txt }); };

// ---- 2. Técnico envia ao suprimentos
function scEnviar(ids) {
  const l = ids.map(supReg).filter(scPodeEnviar);
  if (!l.length) return aviso(ids.map(supReg).some(scPodePedirDeAcordo) ? "Antes de enviar ao suprimentos, peça o de acordo do fiscal (✉️) e anexe o e-mail com a resposta dele (📎)." : "Marque as SCs em elaboração (já salvas, com número) para enviar.");
  for (const s of l) { const c = scItensCompletos(s.dados); if (c.length) return aviso(scAvisoCompletos(c, s.dados.num)); }
  dialogo(l.length === 1 ? `Enviar a SC ${esc(l[0].dados.num)} ao suprimentos` : `Enviar ${l.length} SCs ao suprimentos`, `
    <p>Depois de enviada, a SC vai para a supervisão de suprimentos, que destina um comprador. Os itens ficam travados para você;
      você acompanha o status, o número do Fluig e marca a entrega quando o material chegar.</p>
    <ul class="sc-lista">${l.map(s => `<li><b class="mono">${esc(s.dados.num)}</b> ${esc(s.dados.descricao || "")}</li>`).join("")}</ul>
    <label>Observação para o suprimentos (opcional)<textarea id="scEnvObs" rows="2" placeholder="Ex.: urgente para a frente da CCM-32"></textarea></label>
    ${l.length === 1 ? `<label class="sc-check"><input type="checkbox" id="scEnvFluig" checked> <span>Em seguida, gerar o <b>e-mail pedindo o cadastro no Fluig</b> (2ª etapa), com a SC e o de acordo do fiscal</span></label>` : ""}`, [
    { texto: "Cancelar" },
    { texto: "📤 Enviar", classe: "primario", acao: () => {
      const obs = val("scEnvObs").trim(), quem = estado.perfil?.nome || "", regs = l.map(s => {
        const d = JSON.parse(JSON.stringify(s.dados));
        d.status = "ENVIADA AO SUPRIMENTOS"; d.envio_em = supAgora(); d.envio_por = quem; if (obs) d.obs_envio = obs;
        scHist(d, `Enviada ao suprimentos${obs ? ": " + obs : ""}`);
        return { id: s.id, tipo: "sc", atualizado_em: supAgora(), dados: d };
      });
      const pedirFluig = document.getElementById("scEnvFluig")?.checked;
      gravarSup(regs).then(ok => { if (ok) { estado.scMarc = new Set(); aviso(regs.length === 1 ? `SC ${regs[0].dados.num} enviada ao suprimentos.` : `${regs.length} SCs enviadas ao suprimentos.`);
        if (pedirFluig && regs.length === 1) setTimeout(() => dialogoScEmailFluig(regs[0].id), 300); } });
    } }]);
}

// ---- 3. Supervisão destina o comprador
function scDestinar(ids) {
  const l = ids.map(supReg).filter(scPodeDestinar);
  if (!l.length) return aviso("Marque as SCs enviadas ao suprimentos para destinar.");
  const cs = scCompradores();
  if (!cs.length) return aviso("Não há conta de Comprador. O administrador cria em Contas e acessos (tipo Comprador ou Supervisão de suprimentos).");
  const atual = l.length === 1 ? l[0].dados.comprador_id : "";
  dialogo(l.length === 1 ? `Destinar a SC ${esc(l[0].dados.num)}` : `Destinar ${l.length} SCs`, `
    <ul class="sc-lista">${l.map(s => `<li><b class="mono">${esc(s.dados.num)}</b> ${esc(s.dados.descricao || "")} <small class="mudo">· ${esc(s.dados.solicitante || "")}</small></li>`).join("")}</ul>
    <label>Comprador responsável<select id="scDestComp">${cs.map(p => `<option value="${esc(p.id)}" ${p.id === atual ? "selected" : ""}>${esc(p.nome || p.email)}${p.papel === "sup_supervisor" ? " (supervisão)" : ""}</option>`).join("")}</select></label>`, [
    { texto: "Cancelar" },
    { texto: "Destinar", classe: "primario", acao: () => {
      const id = val("scDestComp"), p = cs.find(x => x.id === id); if (!p) return false;
      const nome = String(p.nome || p.email).toUpperCase();
      scGravarFluxo(l.map(s => s.id), d => { if (d.comprador_id === id) return false; d.comprador_id = id; d.comprador = nome; d.atribuido_em = supAgora(); scHist(d, `Destinada ao comprador ${nome}`); },
        n => n === 1 ? `SC destinada a ${nome}.` : `${n} SCs destinadas a ${nome}.`).then(ok => { if (ok) estado.scMarc = new Set(); });
    } }]);
}

// ---- 4 e 5. Comprador: nº do Fluig e status da compra
function dialogoScCompra(id) {
  const s = supReg(id); if (!s || !scPodeAtualizar(s)) return dialogoScFluxo(id);
  const d = s.dados, ops = SC_ST_COMPRA.includes(d.status) ? SC_ST_COMPRA : [d.status, ...SC_ST_COMPRA];
  const cs = scCompradores(), sup = ehSupSupervisao();
  dialogo(`Compra · SC ${esc(supScRotulo(d))}`, `${scResumoFluxo(s)}
    <div class="linha-campos"><label>Nº SC Fluig<input id="scfFluig" value="${esc(d.fluig || "")}" placeholder="Número gerado no Fluig" inputmode="numeric"
        oninput="const st=document.getElementById('scfSt');if(this.value.trim()&&st.value==='ENVIADA AO SUPRIMENTOS')st.value='POSTADA NO FLUIG'"></label>
      <label>Status<select id="scfSt">${ops.map(o => `<option ${d.status === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>
      ${sup ? `<label>Comprador<select id="scfComp"><option value="">— sem comprador —</option>${cs.map(p => `<option value="${esc(p.id)}" ${p.id === d.comprador_id ? "selected" : ""}>${esc(p.nome || p.email)}</option>`).join("")}</select></label>` : ""}</div>
    <div class="linha-campos"><label>Previsão de entrega<input id="scfPrev" type="date" value="${esc(d.previsao || "")}"></label><label>Fornecedor<input id="scfForn" value="${esc(d.fornecedor || "")}"></label><label>Nº pedido de compra<input id="scfPed" value="${esc(d.pedido || "")}"></label></div>
    <label>Observação do suprimentos<textarea id="scfObs" rows="2" placeholder="Visível para o técnico">${esc(d.obs_sup || "")}</textarea></label>
    <p class="mudo" style="font-size:12px;margin:6px 0 0">Ao colocar o nº do Fluig a SC passa para <b>Postada no Fluig</b>. A entrega na obra quem marca é o técnico, com o local e o responsável.</p>
    ${scHistHtml(d)}`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const n = { fluig: val("scfFluig").trim(), status: val("scfSt"), previsao: val("scfPrev"), fornecedor: val("scfForn").trim().toUpperCase(), pedido: val("scfPed").trim(), obs_sup: val("scfObs").trim() };
      if (n.fluig && n.status === "ENVIADA AO SUPRIMENTOS") n.status = "POSTADA NO FLUIG";
      if (!n.fluig && n.status !== "ENVIADA AO SUPRIMENTOS" && !["REPROVADO", "CANCELADO"].includes(n.status)) { aviso("Coloque o nº da SC no Fluig antes de avançar o status."); return false; }
      const comp = sup ? val("scfComp") : null;
      scGravarFluxo([id], x => {
        const txt = [];
        if ((x.fluig || "") !== n.fluig) txt.push(n.fluig ? `Nº Fluig ${n.fluig}` : "Nº Fluig retirado");
        if (x.status !== n.status) txt.push(`Status: ${x.status || "—"} → ${n.status}`);
        if ((x.previsao || "") !== n.previsao && n.previsao) txt.push(`Previsão de entrega ${dataBR(n.previsao)}`);
        if (sup && comp !== (x.comprador_id || "")) { const p = cs.find(c => c.id === comp); x.comprador_id = comp || null; x.comprador = p ? String(p.nome || p.email).toUpperCase() : ""; x.atribuido_em = supAgora(); txt.push(p ? `Destinada ao comprador ${x.comprador}` : "Sem comprador"); }
        Object.assign(x, n);
        if (txt.length) scHist(x, txt.join(" · "));
      }, () => "Compra atualizada.");
    } }]);
  document.getElementById("dlg").classList.add("largo");
}

// ---- 6. Técnico marca entregue (local e responsável pelo material)
function dialogoScEntregue(id) {
  const s = supReg(id); if (!s || !scPodeEntregar(s)) return;
  const d = s.dados, ent = supEntreguePorSc(), pq = new Map((supPQ()?.itens || []).map(p => [p.item, p]));
  const its = (d.itens || []).map(i => ({ ...i, saldo: Math.max(0, supNum(i.qtd) - (ent.get(id + "|" + i.item) || 0)) })).filter(i => i.saldo > 1e-9);
  dialogo(`Material entregue · SC ${esc(supScRotulo(d))}`, `${scResumoFluxo(s)}
    <div class="linha-campos"><label>Data da entrega<input id="sceData" type="date" value="${hoje()}"></label><label>Armazenado em (local) *<input id="sceLocal" placeholder="Almoxarifado, pátio, frente de serviço…"></label><label>Responsável pelo material *<input id="sceResp"></label></div>
    <div class="linha-campos"><label>Recebido por<input id="sceRec" value="${esc(estado.perfil?.nome || "")}"></label><label>Nota fiscal<input id="sceNf"></label><label>Romaneio<input id="sceRom"></label></div>
    ${its.length ? `<p class="mudo" style="font-size:13px;margin:8px 0 4px">Entra no Mapa como entrega do saldo de cada item da PQ:</p>
      <table class="wla-tab sup-tab sup-mini"><thead><tr><th>Item PQ</th><th class="sup-desc">Descrição</th><th>Entregue agora</th></tr></thead><tbody>${its.map(i => `<tr><td class="mono">${esc(i.item)}</td><td class="sup-desc">${esc(String(pq.get(i.item)?.desc || "").slice(0, 70))}</td><td class="num">${supQ(i.saldo)} ${esc(pq.get(i.item)?.un || "")}</td></tr>`).join("")}</tbody></table>
      <p class="mudo" style="font-size:12px;margin:6px 0 0">Chegou só uma parte? Use o 📦 do item no Mapa para dar baixa parcial.</p>` : ""}
    <label class="sc-check"><input type="checkbox" id="sceEncerrar" checked> <span><b>Encerrar a SC (dar baixa)</b>: o ciclo fecha, a SC fica <b>Concluída</b> e não pode ser enviada nem comprada de novo.</span></label>`, [
    { texto: "Cancelar" },
    { texto: "✅ Marcar entregue", classe: "primario", acao: () => {
      const e = { data: val("sceData") || hoje(), local: val("sceLocal").trim(), resp: val("sceResp").trim(), recebido: val("sceRec").trim(), nf: val("sceNf").trim(), romaneio: val("sceRom").trim() };
      if (!e.local || !e.resp) { aviso("Informe onde o material ficou e quem é o responsável por ele."); return false; }
      const regs = [], n = JSON.parse(JSON.stringify(d));
      if (its.length) regs.push({ id: "rc:" + novoId(), tipo: "rc", atualizado_em: supAgora(), dados: { sc: id, data: e.data, nf: e.nf, romaneio: e.romaneio, fornecedor: d.fornecedor || "", transportadora: "",
        recebido: e.recebido, resp: e.resp, local: e.local, obs: "Entrega marcada na SC", origem: "fluxo", itens: its.map(i => ({ item: i.item, qtd: i.saldo, sc: id })), criado: hoje() } });
      const fechar = document.getElementById("sceEncerrar")?.checked;
      n.status = "ENTREGUE NA OBRA"; n.entrega = { ...e, em: supAgora(), por: estado.perfil?.nome || "" };
      scHist(n, `Entregue na obra · ${e.local} · responsável ${e.resp}${e.nf ? " · NF " + e.nf : ""}`);
      if (fechar) { n.status = "CONCLUÍDO"; n.encerrada_em = supAgora(); n.encerrada_por = estado.perfil?.nome || ""; scHist(n, "SC encerrada (baixa): ciclo de compra fechado"); }
      regs.push({ id, tipo: "sc", atualizado_em: supAgora(), dados: n });
      gravarSup(regs).then(ok => ok && aviso(`SC ${d.num} marcada como entregue.`));
    } }]);
  document.getElementById("dlg").classList.add("largo");
}

// ---- Fechar o ciclo: baixa da SC entregue
function scEncerrar(id) {
  const s = supReg(id); if (!scPodeEncerrar(s)) return;
  dialogo(`Encerrar a SC ${esc(s.dados.num)}`, `<p>O material já está <b>entregue na obra</b>. Encerrar dá baixa na SC: ela fica <b>Concluída</b>, sai das listas em andamento e não pode mais ser enviada ao suprimentos nem comprada de novo.</p>`, [
    { texto: "Cancelar" },
    { texto: "🔒 Encerrar SC", classe: "primario", acao: () => {
      const d = JSON.parse(JSON.stringify(s.dados)); d.status = "CONCLUÍDO"; d.encerrada_em = supAgora(); d.encerrada_por = estado.perfil?.nome || "";
      scHist(d, "SC encerrada (baixa): ciclo de compra fechado");
      gravarSup([{ id, tipo: "sc", atualizado_em: supAgora(), dados: d }]).then(ok => ok && aviso(`SC ${d.num} encerrada.`));
    } }]);
}

// ---- Acompanhar (todas as contas)
function scResumoFluxo(s) {
  const d = s.dados, cel = (t, v) => `<div><small>${t}</small><b>${v || "—"}</b></div>`;
  return `<div class="sc-fluxo-cab">${scEtapasHtml(d)}${supStatus(d.status)}</div>${d.deacordo ? scDeAcordoHtml(s) : ""}
    <div class="sup-resumo">${cel("Solicitante", esc(d.solicitante || ""))}${cel("Enviada em", d.envio_em ? dataBR(d.envio_em.slice(0, 10)) : "")}${cel("Comprador", esc(d.comprador || ""))}${cel("Nº SC Fluig", d.fluig ? `<span class="mono">${esc(d.fluig)}</span>` : "")}${cel("Previsão", d.previsao ? dataBR(d.previsao) : "")}</div>
    ${d.obs_envio ? `<p class="sc-obs"><b>Do técnico:</b> ${esc(d.obs_envio)}</p>` : ""}${d.obs_sup ? `<p class="sc-obs"><b>Do suprimentos:</b> ${esc(d.obs_sup)}</p>` : ""}
    ${d.encerrada_em ? `<p class="sc-obs ok">🔒 <b>SC encerrada</b> em ${dataBR(d.encerrada_em.slice(0, 10))}${d.encerrada_por ? " por " + esc(d.encerrada_por) : ""}: ciclo de compra fechado.</p>` : ""}
    ${d.entrega ? `<p class="sc-obs ok"><b>Entregue em ${dataBR(d.entrega.data)}</b> · 📍 ${esc(d.entrega.local)} · Responsável: ${esc(d.entrega.resp)}${d.entrega.recebido ? " · Recebido por " + esc(d.entrega.recebido) : ""}</p>` : ""}`;
}
const scHistHtml = d => (d.hist || []).length ? `<details class="sup-hist"><summary>Histórico (${d.hist.length})</summary><ol class="sup-tempo">${d.hist.slice().reverse().map(h => `<li class="${h.rc ? "ok" : ""}"><span>${dataBR(String(h.em || "").slice(0, 10))}</span><div>${supStatus(h.status)} ${esc(h.txt || "")}<small>${esc(h.por || "")}</small></div></li>`).join("")}</ol></details>` : "";
function dialogoScFluxo(id) {
  const s = supReg(id); if (!s) return;
  const bts = [{ texto: "Fechar" }];
  if (scPodeAtualizar(s)) bts.push({ texto: "Atualizar compra", classe: "primario", acao: () => { setTimeout(() => dialogoScCompra(id), 0); } });
  if (scPodeEntregar(s)) bts.push({ texto: "Marcar entregue", classe: "primario", acao: () => { setTimeout(() => dialogoScEntregue(id), 0); } });
  if (scPodeEncerrar(s)) bts.push({ texto: "🔒 Encerrar SC", classe: "primario", acao: () => { setTimeout(() => scEncerrar(id), 0); } });
  dialogo(`SC ${esc(supScRotulo(s.dados))}`, scResumoFluxo(s) + scHistHtml(s.dados).replace("<details", "<details open"), bts);
  document.getElementById("dlg").classList.add("largo");
}

// ---- Mapa → nova SC com os itens marcados (entra no fluxo como as outras)
function scDoMapa(its) {
  const L = new Map(supCalc().map(l => [l.item, l])), completos = its.filter(it => { const x = L.get(it); return x && x.nec > 0 && x.ent >= x.nec - 1e-9; });
  if (completos.length) { aviso(`Fora da SC: ${completos.join(", ")} já ${completos.length === 1 ? "está" : "estão"} 100% entregue${completos.length === 1 ? "" : "s"}.`); its = its.filter(it => !completos.includes(it)); }
  if (!its.length) return;
  novaSc();
  estado.scRasc.abas[0].itens = its.map(it => { const x = L.get(it) || {}; return { ...scVazia(), itemPq: it, desc: x.desc || "", un: x.un || "", qtd: x.falSol > 0 ? String(Math.round(x.falSol * 100) / 100) : "" }; });
  const disc = [...new Set(its.map(it => L.get(it)?.disc).filter(Boolean))][0];
  const cod = disc && SC_DISC.find(([, t]) => normItem(t) === normItem(disc));
  if (cod) estado.scRasc.discCod = cod[0];
  estado.scSujo = true; estado.supMarc = new Set();
  trocarAba("supsol");
}

/** Linha do cartão Suprimentos no Início para a equipe de suprimentos. */
function scSituacaoEquipe() {
  const l = supTipo("sc").filter(scNoFluxo), em = (n, t) => `<em>${n} ${t}</em>`;
  const minhas = l.filter(s => scNaVisao(s, "minhas")).length, dest = ehSupSupervisao() ? l.filter(s => scNaVisao(s, "destinar")).length : 0;
  const p = [dest ? em(dest, dest === 1 ? "SC a destinar" : "SCs a destinar") : "", minhas ? em(minhas, minhas === 1 ? "compra com você" : "compras com você") : ""].filter(Boolean);
  return p.join(" · ") || "Nenhuma SC esperando você";
}

// ---- 1b. De acordo do fiscal (pedido do MARLON, 08/12/2026)
/** Botão da próxima etapa do técnico: pedir de acordo → anexar o e-mail do de acordo → enviar ao suprimentos. */
function scBotaoProximo(s, cls) {
  if (!s) return ""; const j = esc(s.id).replace(/'/g, "\\'");
  if (scPodePedirDeAcordo(s) && scRespostaFiscal(s)?.ok === false)
    return `<button class="${cls}" onclick="event.stopPropagation();dialogoScDeAcordo('${j}')" title="O fiscal não deu o de acordo: ajuste a SC e peça de novo">✉️ Pedir de acordo de novo</button>`;
  if (scPodePedirDeAcordo(s) && s.dados.deacordo?.pedido_em)
    return `<button class="${cls}" onclick="event.stopPropagation();dialogoScAnexarDeAcordo('${j}')" title="O fiscal respondeu? Salve o e-mail dele (.msg ou .eml) e anexe aqui">📎 Anexar de acordo</button>`;
  if (scPodePedirDeAcordo(s)) return `<button class="${cls}" onclick="event.stopPropagation();dialogoScDeAcordo('${j}')" title="Gera o e-mail ao fiscal com o Excel anexado e o print da SC">✉️ Pedir de acordo do fiscal</button>`;
  if (scPodeEnviar(s)) return `<button class="${cls}" onclick="event.stopPropagation();scEnviar(['${j}'])" title="Manda esta SC para a supervisão de suprimentos e gera o e-mail pedindo o cadastro no Fluig">📤 Enviar ao suprimentos</button>`;
  if (scPodeEmailFluig(s)) return `<button class="${cls}" onclick="event.stopPropagation();dialogoScEmailFluig('${j}')" title="E-mail ao suprimentos pedindo o cadastro da SC no Fluig">✉️ Pedir cadastro no Fluig</button>`;
  return "";
}
const scProximoRotulo = s => !scTemDeAcordo(s) ? (scRespostaFiscal(s)?.ok === false ? "✉️ Pedir de acordo de novo" : s?.dados.deacordo?.pedido_em ? "📎 Anexar de acordo" : "✉️ Pedir de acordo do fiscal") : "📤 Enviar ao suprimentos";
const scFaixaTexto = s => !scTemDeAcordo(s)
  ? (scRespostaFiscal(s)?.ok === false ? "❌ <b>O fiscal não deu o de acordo.</b> Veja a observação dele, ajuste a SC e peça de novo."
    : s?.dados.deacordo?.pedido_em ? "⏳ <b>Aguardando o de acordo do fiscal.</b> Quando ele clicar no botão do e-mail, o VÉRTICE avisa você. Se ele responder só por e-mail, salve o e-mail e anexe aqui (📎)."
    : "✉️ <b>Esta SC ainda não tem o de acordo do fiscal.</b> Quando terminar, gere o e-mail ao fiscal (vai com o Excel anexado e o print da SC).")
  : "📤 <b>De acordo do fiscal recebido.</b> Agora envie ao suprimentos (vai junto o e-mail pedindo o cadastro no Fluig).";
async function scProximoDoEditor() {
  if (estado.scSujo || estado.scAberta === "novo") { await salvarSc(); if (estado.scSujo || estado.scAberta === "novo") return; }
  const s = supReg(estado.scAberta); if (!s) return;
  if (scTemDeAcordo(s)) return scEnviar([s.id]);
  return s.dados.deacordo?.pedido_em && scRespostaFiscal(s)?.ok !== false ? dialogoScAnexarDeAcordo(s.id) : dialogoScDeAcordo(s.id);
}
/** Linha do de acordo na SC: pedido a quem e quando; resposta do fiscal pelo link; e-mail anexado (clicável). */
function scDeAcordoHtml(s) {
  const a = s.dados.deacordo || {}, j = esc(s.id).replace(/'/g, "\\'"), r = a.resposta, quando = t => t ? `${dataBR(String(t).slice(0, 10))} ${String(new Date(t).toTimeString()).slice(0, 5)}` : "";
  const linhas = [];
  if (a.pedido_em) linhas.push(`<p class="sc-obs">✉️ <b>De acordo pedido</b> em ${dataBR(String(a.pedido_em).slice(0, 10))}${a.para ? " a " + esc(a.para) : ""}.${!r && !a.arquivo ? " ⏳ Aguardando a resposta." : ""}
    ${scDoTecnicoEmElab(s) && !scTemDeAcordo(s) ? ` <button class="link" onclick="event.stopPropagation();dialogoScDeAcordo('${j}')">Gerar o e-mail de novo</button>` : ""}</p>`);
  if (r) linhas.push(`<p class="sc-obs ${r.ok ? "ok" : "ruim"}">${r.ok ? "✅ <b>De acordo do fiscal</b>" : "❌ <b>Fiscal NÃO deu o de acordo</b>"} · ${esc(r.nome || "")} · ${quando(r.em)}${r.via === "link" ? " · pelo link do e-mail" : ""}${r.obs ? `<br><span class="sc-resp-obs">“${esc(r.obs)}”</span>` : ""}</p>`);
  if (a.arquivo) linhas.push(`<p class="sc-obs ok">📎 <b>E-mail do de acordo</b> anexado em ${dataBR(String(a.em || "").slice(0, 10))}${a.por ? " por " + esc(a.por) : ""}: <button class="link" onclick="event.stopPropagation();scAbrirDeAcordo('${j}')">${esc(a.nome || "e-mail")}</button>${scDoTecnicoEmElab(s) ? ` <button class="link" onclick="event.stopPropagation();dialogoScAnexarDeAcordo('${j}')">Trocar o anexo</button>` : ""}</p>`);
  if (s.dados.fluig_email_em) linhas.push(`<p class="sc-obs">✉️ <b>Cadastro no Fluig pedido</b> por e-mail em ${dataBR(String(s.dados.fluig_email_em).slice(0, 10))}${s.dados.fluig_email_para ? " a " + esc(s.dados.fluig_email_para) : ""}.${scPodeEmailFluig(s, true) ? ` <button class="link" onclick="event.stopPropagation();dialogoScEmailFluig('${j}')">Gerar o e-mail de novo</button>` : ""}</p>`);
  return linhas.join("");
}
/** A planilha da SC em HTML, com a cara do Excel FO-012-016 (vira o "print" no corpo do e-mail). */
function scPlanilhaHtml(d) {
  const c = scCfg(), dia = dataBR(hoje()), nome = d.solicitante || scMeuNome(), B = "border:1px solid #000", V = "color:#FF0000";
  const abas = (d.abas || []).filter(a => a.itens.some(i => i.desc));
  return abas.map((a, k) => `<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;font:11px Calibri,Arial,sans-serif;color:#000;background:#fff;width:1100px;margin:0 0 12px">
    <colgroup><col style="width:40px"><col style="width:430px"><col style="width:170px"><col style="width:70px"><col style="width:70px"><col style="width:90px"><col style="width:110px"><col style="width:110px"></colgroup>
    <tr><td colspan="2" rowspan="3" style="${B};padding:6px 8px;vertical-align:middle"><table cellspacing="0" cellpadding="0" style="border:0;border-collapse:collapse"><tr><td style="border:0;padding:0 12px 0 0"><img src="${esc(scLogo(c))}" style="height:40px"></td><td style="border:0;padding:0;font:bold 15px Calibri,Arial">${esc(c.titulo)}<br><span style="font-size:13px">${esc(c.subtitulo)}</span></td></tr></table></td>
      <td colspan="2" style="border-top:1px solid #000;padding:4px 6px"><b>Nº. SC:</b> <span style="${V}">${esc(d.num || "")}</span></td><td colspan="3" style="border-top:1px solid #000;border-left:1px solid #000;padding:4px 6px"><b>PROJETO:</b> <span style="${V}">${esc(String(c.projeto || "").toUpperCase())}</span></td><td style="${B};text-align:center;font-weight:bold">PMO</td></tr>
    <tr><td colspan="2" style="padding:4px 6px"><b>DATA:</b> ${dia}</td><td colspan="3" style="border-left:1px solid #000;padding:4px 6px"><b>LOCAL:</b> <span style="${V}">${esc(String(c.local || "").toUpperCase())}</span></td><td style="${B};text-align:center">${esc(c.formulario)}</td></tr>
    <tr><td colspan="2" style="border-bottom:1px solid #000;padding:4px 6px"><b>Nº DA PROPOSTA:</b> ${esc(d.proposta || "")}</td><td colspan="3" style="border-bottom:1px solid #000;border-left:1px solid #000;padding:4px 6px"><b>SOLICITANTE:</b> <span style="${V}">${esc(String(nome || "").toUpperCase())}</span></td><td style="${B};text-align:center;font-weight:bold">REV. ${esc(c.rev)}<br><span style="${V}">PÁG.: ${k + 1} de ${abas.length}</span></td></tr>
    <tr>${["ITEM", "DESCRIÇÃO", "REFERÊNCIA/ESPECIFICAÇÃO", "QTD", "UNIDADE", "ITEM PQ", "PRAZO PARA ATENDIMENTO", "SIMILAR ATENDE?"].map(t => `<td style="${B};background:#F2F2F2;font-weight:bold;text-align:center;padding:4px">${t}</td>`).join("")}</tr>
    ${a.itens.filter(i => i.desc || i.qtd).map((i, n) => `<tr><td style="${B};text-align:center;padding:4px">${n + 1}</td><td style="${B};padding:4px">${esc(i.desc || "")}</td><td style="${B};text-align:center;padding:4px">${esc(i.ref || "")}</td>
      <td style="${B};text-align:center;padding:4px">${num(supNum(i.qtd), 2)}</td><td style="${B};text-align:center;padding:4px">${esc(i.un || "")}</td><td style="${B};text-align:center;padding:4px">${esc(i.itemPq || "-")}</td><td style="${B};text-align:center;padding:4px">${esc(i.prazo || "-")}</td><td style="${B};text-align:center;padding:4px">${esc(i.similar || "-")}</td></tr>`).join("")}
    <tr><td colspan="3" rowspan="3" style="${B};vertical-align:top;padding:4px"><b>INFORMAÇÕES COMPLEMENTARES:</b>${a.info ? "<br>" + esc(a.info).replace(/\n/g, "<br>") : ""}</td>
      <td colspan="2" style="${B};padding:4px;font-weight:bold">SOLICITADO POR:</td><td colspan="2" style="${B};padding:4px">${esc(nome)}</td><td style="${B};padding:4px"><b>DATA:</b> ${dia}</td></tr>
    <tr><td colspan="2" style="${B};padding:4px;font-weight:bold">ELABORADO POR:</td><td colspan="2" style="${B};padding:4px">${esc(nome)}</td><td style="${B};padding:4px"><b>DATA:</b> ${dia}</td></tr>
    <tr><td colspan="2" style="${B};padding:4px;font-weight:bold">APROVADO POR:</td><td colspan="2" style="${B};padding:4px"></td><td style="${B};padding:4px"><b>DATA:</b></td></tr></table>`).join("");
}
/** "Print" da planilha (PNG) para o corpo do e-mail; sem a biblioteca de imagem (sem internet), vai a tabela em HTML. */
async function scPrintPlanilha(d) {
  const html = scPlanilhaHtml(d);
  if (!(await carregarHtml2canvas())) return html;
  const box = document.createElement("div"); box.style.cssText = "position:fixed;left:-12000px;top:0;background:#fff;padding:0;width:1100px"; box.innerHTML = html;
  document.body.appendChild(box);
  try { await Promise.all([...box.querySelectorAll("img")].map(im => im.complete ? 0 : new Promise(ok => { im.onload = im.onerror = ok; })));
    const cv = await html2canvas(box, { scale: 1.5, backgroundColor: "#FFFFFF", logging: false });
    return `<img src="${cv.toDataURL("image/png")}" alt="SC ${esc(d.num || "")}" width="1100" style="max-width:100%;border:0">`;
  } catch (e) { return html; } finally { box.remove(); }
}
// Configuração do e-mail do de acordo (pedido do MARLON, 08/12/2026: "parecido com o da programação semanal").
// Fica na config da conta (config.emailSc, só do web): cada técnico tem a sua; sem assinatura própria, usa a do e-mail do avanço.
const SC_EMAIL_PADRAO = { para: "", cc: "", nome: "", assunto: "DE ACORDO PARA COMPRA - SC {num} - {descricao}",
  abertura: "Solicito o de acordo do fiscal e a validação para a compra do material da SC {num} ({descricao}), conforme a planilha abaixo e o Excel em anexo.",
  fechamento: "Fico no aguardo.", assinatura: "", assinaturaHtml: "" };
/** 2ª etapa (pedido do MARLON, 09/12/2026): e-mail ao suprimentos pedindo o cadastro da SC no Fluig, depois do de acordo. */
const SC_EMAIL_FLUIG_PADRAO = { para: "", cc: "", nome: "Prezados", assunto: "CADASTRO NO FLUIG - SC {num} - {descricao}",
  abertura: "Solicito o cadastro no Fluig da SC {num} ({descricao}) para seguirmos com a cotação. O de acordo do fiscal ({fiscal}) está abaixo e a SC vai em anexo.",
  fechamento: "Fico no aguardo.", assinatura: "", assinaturaHtml: "" };
const SC_EMAILS = { sc: ["emailSc", SC_EMAIL_PADRAO, "De acordo do fiscal", "fiscais"], fluig: ["emailFluig", SC_EMAIL_FLUIG_PADRAO, "Cadastro no Fluig", "suprimentos / Fluig"] };
function scEmailCfg(tipo = "sc") {
  const [k, pad] = SC_EMAILS[tipo] || SC_EMAILS.sc, c = { ...pad, ...(cfgConta()[k] || {}) };
  if (!temAssinatura(c) && tipo === "fluig") { const e = scEmailCfg("sc"); if (temAssinatura(e)) { c.assinatura = e.assinatura; c.assinaturaHtml = e.assinaturaHtml; c.assinaturaDe = "do e-mail do de acordo"; } }
  if (!temAssinatura(c)) { const e = emailCfg(); c.assinatura = e.assinatura; c.assinaturaHtml = e.assinaturaHtml; c.assinaturaDe = "do e-mail do avanço do dia"; }
  return c;
}
const scCamposEmail = (d, nome = scEmailCfg().nome) => ({ nome: nome || "", num: d.num || "", descricao: d.descricao || "", projeto: scCfg().projeto || "", local: scCfg().local || "", solicitante: d.solicitante || scMeuNome(),
  fiscal: d.deacordo?.resposta?.nome || "", fluig: d.fluig || "" });
function dialogoScEmailCfg(tipo = "sc") {
  if (!podeCad()) return aviso("Você só pode alterar as configurações da sua conta.");
  const e = scEmailCfg(tipo), [chave, pad, titulo, quem] = SC_EMAILS[tipo] || SC_EMAILS.sc;
  dialogo(`Configurar e-mail da SC · ${titulo}`, `
    <div class="chips" style="margin:0 0 6px">${Object.entries(SC_EMAILS).map(([k, x]) => `<button type="button" class="chip ${k === tipo ? "sel" : ""}" onclick="document.getElementById('dlg').close();dialogoScEmailCfg('${k}')">${k === "sc" ? "1. " : "2. "}${x[2]}</button>`).join("")}</div>
    <label>Para (${quem}, separados por ;)<textarea id="ecPara" rows="2" placeholder="nome@empresa.com; outro@empresa.com">${esc(e.para)}</textarea></label>
    <label>Cc (em cópia, separados por ;)<textarea id="ecCc" rows="2">${esc(e.cc)}</textarea></label>
    <label>A quem o e-mail é dirigido (vai antes do "Bom dia" / "Boa tarde")<input id="ecNome" value="${esc(e.nome)}" placeholder="${tipo === "sc" ? "Ex.: Prezado Lucas" : "Ex.: Prezados"}"></label>
    <label>Assunto<input id="ecAss" value="${esc(e.assunto)}"></label>
    <label>Mensagem (depois do "Bom dia" / "Boa tarde")<textarea id="ecAbe" rows="3">${esc(scSemSaudacao(e.abertura))}</textarea></label>
    <label>Frase final<input id="ecFim" value="${esc(e.fechamento)}"></label>
    ${editorAssinaturaHtml(e)}
    ${e.assinaturaDe && temAssinatura(e) ? `<p class="mudo" style="margin:2px 0 8px">Esta é a assinatura ${e.assinaturaDe}. Se mudar aqui, este e-mail passa a ter a sua própria.</p>` : ""}
    <p class="mudo" style="margin:2px 0 8px">Campos automáticos: {nome} {num} {descricao} {projeto} {local} {solicitante}${tipo === "fluig" ? " {fiscal} (quem deu o de acordo)" : ""}. A primeira linha sai como "${tipo === "sc" ? "Prezado Lucas" : "Prezados"}, Boa tarde,". ${tipo === "sc" ? "O e-mail vai com o Excel da SC anexado, o print da planilha no corpo e o botão para o fiscal dar o de acordo no VÉRTICE." : "O e-mail vai com o Excel da SC, o print da planilha e a resposta do fiscal (e o e-mail dele, se anexado)."}</p>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const para = listaEmails(val("ecPara")), cc = listaEmails(val("ecCc"));
      const ruins = [...val("ecPara").split(/[;,\s]+/), ...val("ecCc").split(/[;,\s]+/)].filter(x => x.trim() && !listaEmails(x).length);
      if (ruins.length) { aviso("E-mail inválido: " + ruins.join(", ")); return false; }
      const ass = lerAssinaturaEditor(), mudouAss = !e.assinaturaDe || ass.assinaturaHtml !== limparAssinaturaHtml(e.assinaturaHtml);
      salvarCadastro("config", "config", { [chave]: { para: para.join("; "), cc: cc.join("; "), nome: val("ecNome").trim(), assunto: val("ecAss").trim() || pad.assunto,
        abertura: val("ecAbe").trim(), fechamento: val("ecFim").trim(), ...(mudouAss ? ass : { assinatura: "", assinaturaHtml: "" }) } }, `E-mail da SC (${titulo.toLowerCase()}) configurado.`).then(() => desenhar());
    } }]);
  document.getElementById("dlg")?.classList.add("largo");
  ligarEditorAssinatura();
}
/** Tira da mensagem uma primeira linha com a saudação ("Prezado Lucas, Boa tarde"): ela já sai sozinha. */
const scSemSaudacao = t => String(t || "").replace(/^[^\n]*(bom dia|boa tarde|boa noite)[,.!]?[ \t]*(\n+|$)/i, "");
/** "Prezado Lucas, Boa tarde," (sem nome: só "Boa tarde,"). */
const scLinhaSaudacao = nome => `${String(nome || "").trim() ? String(nome).trim().replace(/[,\s]+$/, "") + ", " : ""}${saudacao()},`;
/** Trocar o nome na janela do de acordo atualiza a primeira linha da mensagem. */
function scTrocarNomeDeAcordo(nome) {
  const inp = document.getElementById("scdaNome"), m = document.getElementById("scdaMsg"); if (!inp || !m) return;
  const antes = scLinhaSaudacao(inp.dataset.antes), linhas = m.value.split("\n");
  if (linhas[0] === antes) { linhas[0] = scLinhaSaudacao(nome); m.value = linhas.join("\n"); }
  inp.dataset.antes = nome;
}
function dialogoScDeAcordo(id) {
  const s = supReg(id); if (!scDoTecnicoEmElab(s)) return aviso("Só o técnico da SC, com ela salva e ainda não enviada ao suprimentos, pede o de acordo.");
  { const c = scItensCompletos(s.dados); if (c.length) return aviso(scAvisoCompletos(c, s.dados.num)); }
  const d = s.dados, e = scEmailCfg(), v = scCamposEmail(d);
  const msg = `${scLinhaSaudacao(e.nome)}\n\n${preencherModelo(scSemSaudacao(e.abertura), v)}${e.fechamento ? "\n\n" + preencherModelo(e.fechamento, v) : ""}`;
  dialogo(`Pedir de acordo do fiscal · SC ${esc(d.num)}`, `
    <p class="mudo" style="margin-top:0;font-size:13px">O sistema gera o e-mail (.eml) com o <b>Excel da SC anexado</b>, o <b>print da planilha</b> no corpo e a sua assinatura. Ele abre no Outlook pronto para você conferir e enviar. O e-mail leva o botão <b>✅ Dar o de acordo no VÉRTICE</b>: quando o fiscal clicar e responder, o VÉRTICE avisa você. Se ele responder só por e-mail, salve e anexe na SC (📎).
      <button class="link" onclick="document.getElementById('dlg').close();dialogoScEmailCfg()">⚙️ Configurar e-mail da SC</button></p>
    <label>Para (fiscal)<textarea id="scdaPara" rows="2" placeholder="fiscal@cliente.com.br; outro@cliente.com.br">${esc(e.para)}</textarea></label>
    <label>Cc (opcional)<textarea id="scdaCc" rows="2">${esc(e.cc)}</textarea></label>
    <label>A quem o de acordo é pedido<input id="scdaNome" value="${esc(e.nome)}" placeholder="Ex.: Prezado Lucas" oninput="scTrocarNomeDeAcordo(this.value)" data-antes="${esc(e.nome)}"></label>
    <label>Assunto<input id="scdaAss" value="${esc(preencherModelo(e.assunto, v))}"></label>
    <label>Mensagem<textarea id="scdaMsg" rows="6">${esc(msg)}</textarea></label>
    ${temAssinatura(e) ? "" : `<p class="mudo" style="font-size:12px;margin:0">Sem assinatura configurada: use ⚙️ Configurar e-mail da SC.</p>`}`, [
    { texto: "Cancelar" },
    { texto: "✉️ Gerar e-mail", classe: "primario", acao: () => {
      const para = listaEmails(val("scdaPara")), cc = listaEmails(val("scdaCc"));
      const ruins = [...val("scdaPara").split(/[;,\s]+/), ...val("scdaCc").split(/[;,\s]+/)].filter(x => x.trim() && !listaEmails(x).length);
      if (!para.length || ruins.length) { aviso(ruins.length ? "E-mail inválido: " + ruins.join(", ") : "Coloque o e-mail do fiscal (separe vários com ;)."); return false; }
      scGerarEmailDeAcordo(id, { para, cc, assunto: val("scdaAss").trim(), msg: val("scdaMsg") });
    } }]);
  document.getElementById("dlg")?.classList.add("largo");
}
async function scGerarEmailDeAcordo(id, { para, cc, assunto, msg }) {
  const s = supReg(id); if (!s) return; const d = s.dados;
  aviso("Gerando o e-mail com o Excel e o print da SC…");
  const anexo = await exportarSc(id, true); if (!anexo) return;
  const print = await scPrintPlanilha(d);
  const token = scNovoToken(), link = scLinkDeAcordo(token);
  const html = `${scParagrafos(msg)}${scBotaoLinkHtml(link)}<div style="margin:12px 0">${print}</div>${assinaturaHtml(scEmailCfg())}`;
  const eml = montarEml({ para, cc, assunto, html, anexo });
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([eml], { type: "message/rfc822" }));
  a.href = url; a.download = `De acordo - ${String(d.num || "SC").replace(/[\\/:*?"<>|]/g, "")}.eml`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 8000);
  const n = JSON.parse(JSON.stringify(d));
  n.deacordo = { ...(n.deacordo?.arquivo ? n.deacordo : {}), pedido_em: supAgora(), pedido_por: estado.perfil?.nome || "", para: para.join("; "), token };
  delete n.deacordo.resposta;
  if (!n.deacordo.arquivo) n.status = "AGUARDANDO DE ACORDO DO FISCAL";
  scHist(n, `De acordo do fiscal pedido por e-mail a ${para.join("; ")}`);
  if (await gravarSup([{ id, tipo: "sc", atualizado_em: supAgora(), dados: n }], true)) { desenhar(); aviso("E-mail gerado: abra o arquivo .eml baixado, confira e envie pelo Outlook. Quando o fiscal clicar no botão do e-mail, o VÉRTICE avisa você."); }
}
const SC_DA_DEMO = new Map();
function dialogoScAnexarDeAcordo(id) {
  const s = supReg(id); if (!scDoTecnicoEmElab(s)) return aviso("Só o técnico da SC, antes de enviar ao suprimentos, anexa o de acordo.");
  dialogo(`Anexar de acordo do fiscal · SC ${esc(s.dados.num)}`, `
    <p class="mudo" style="margin-top:0;font-size:13px">No Outlook, abra a resposta do fiscal e use <b>Arquivo › Salvar como</b> (ou arraste o e-mail para a área de trabalho). Depois escolha o arquivo aqui: .msg, .eml ou PDF.</p>
    <label>E-mail do de acordo<input id="scdaArq" type="file" accept=".msg,.eml,.pdf,.png,.jpg,.jpeg,message/rfc822,application/vnd.ms-outlook,application/pdf,image/*"></label>
    <label class="linha-check"><input type="checkbox" id="scdaEnviar" checked> Enviar ao suprimentos logo depois</label>`, [
    { texto: "Cancelar" },
    { texto: "📎 Anexar", classe: "primario", acao: () => {
      const f = document.getElementById("scdaArq").files[0]; if (!f) { aviso("Escolha o arquivo do e-mail."); return false; }
      scGravarDeAcordo(id, f, document.getElementById("scdaEnviar").checked);
    } }]);
}
async function scGravarDeAcordo(id, f, enviar) {
  const s = supReg(id); if (!s) return;
  const ext = (/\.([a-z0-9]{2,5})$/i.exec(f.name)?.[1] || "msg").toLowerCase(), caminho = `sc/${id.replace(/^sc:/, "")}/deacordo-${Date.now()}.${ext}`;
  const mime = f.type || ({ msg: "application/vnd.ms-outlook", eml: "message/rfc822", pdf: "application/pdf" })[ext] || "application/octet-stream";
  aviso("Enviando o arquivo…");
  const { error } = await sb.storage.from(NF_BUCKET).upload(caminho, f, { contentType: mime, upsert: false });
  if (error) { const falta = /bucket|not found|does not exist/i.test(error.message || ""); aviso(falta ? "Falta criar a pasta de arquivos do Suprimentos: rode de novo o backend/supabase/suprimentos.sql no SQL Editor do Supabase." : traduzir(error.message)); return; }
  if (DEMO) SC_DA_DEMO.set(caminho, URL.createObjectURL(f));
  const n = JSON.parse(JSON.stringify(s.dados)), quem = estado.perfil?.nome || "";
  n.deacordo = { ...(n.deacordo || {}), arquivo: caminho, nome: f.name, mime, tam: f.size, em: supAgora(), por: quem };
  n.status = "DE ACORDO DO FISCAL"; scHist(n, `De acordo do fiscal anexado (${f.name})`);
  if (!(await gravarSup([{ id, tipo: "sc", atualizado_em: supAgora(), dados: n }], true))) return;
  desenhar(); aviso("De acordo do fiscal anexado.");
  if (enviar) scEnviar([id]);
}
async function scAbrirDeAcordo(id) {
  const a = supReg(id)?.dados.deacordo; if (!a?.arquivo) return;
  if (DEMO) { const u = SC_DA_DEMO.get(a.arquivo); if (u) window.open(u, "_blank"); else aviso("Demonstração: arquivo de exemplo, sem conteúdo."); return; }
  const w = window.open("", "_blank");
  const { data, error } = await sb.storage.from(NF_BUCKET).createSignedUrl(a.arquivo, 3600, { download: a.nome || true });
  if (error || !data?.signedUrl) { w?.close(); aviso("Não foi possível abrir o arquivo: " + traduzir(error?.message || "não encontrado")); return; }
  if (w) w.location.href = data.signedUrl; else window.open(data.signedUrl, "_blank");
}

// ---- De acordo pelo link do e-mail, alerta e 2ª etapa (cadastro no Fluig) (pedido do MARLON, 09/12/2026)
/** Código secreto do link (32 caracteres): só quem recebeu o e-mail abre a SC na página de-acordo.html. */
const scNovoToken = () => { const b = new Uint8Array(16); crypto.getRandomValues(b); return [...b].map(x => x.toString(16).padStart(2, "0")).join(""); };
const SC_SITE = "https://vertice-obras.netlify.app/";
function scLinkDeAcordo(token) {
  const base = /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URL("de-acordo.html", location.href).href.split("?")[0] : SC_SITE + "de-acordo.html";
  return `${base}?t=${token}`;
}
const scParagrafos = msg => esc(msg).split(/\n{2,}/).map(p => `<p style="margin:0 0 10px">${p.replace(/\n/g, "<br>")}</p>`).join("");
/** Botão do e-mail (tabela, para o Outlook mostrar como botão). */
const scBotaoLinkHtml = link => `<table cellspacing="0" cellpadding="0" style="margin:14px 0 6px"><tr><td style="background:#1E7A44;border-radius:22px;padding:11px 24px">
  <a href="${esc(link)}" style="color:#FFFFFF;font:bold 15px Calibri,Arial,sans-serif;text-decoration:none">✅ Dar o de acordo no VÉRTICE</a></td></tr></table>
  <p style="margin:0 0 10px;font:12px Calibri,Arial;color:#5F6B7A">Clique no botão para ver a SC e responder "De acordo" ou "Não de acordo". Se preferir, responda este e-mail.</p>`;

/** Técnico pede o cadastro no Fluig: SC já enviada ao suprimentos, ainda sem nº Fluig. */
const scPodeEmailFluig = (s, deNovo) => !!s && scNoFluxo(s) && !s.dados.fluig && (deNovo || !s.dados.fluig_email_em) && !scEntregue(s) && !supScMorta(s) && !ehSupEquipe() && podeEditarFerr("suprimentos") && scDoTecnico(s);
function dialogoScEmailFluig(id) {
  const s = supReg(id); if (!s) return;
  const d = s.dados, e = scEmailCfg("fluig"), v = scCamposEmail(d, e.nome);
  const msg = `${scLinhaSaudacao(e.nome)}\n\n${preencherModelo(scSemSaudacao(e.abertura), v)}${e.fechamento ? "\n\n" + preencherModelo(e.fechamento, v) : ""}`;
  dialogo(`Pedir cadastro no Fluig · SC ${esc(d.num)}`, `
    <p class="mudo" style="margin-top:0;font-size:13px">Gera o e-mail (.eml) ao suprimentos com o <b>Excel da SC</b>, o <b>print da planilha</b> e a <b>resposta do fiscal</b>${d.deacordo?.arquivo ? " (o e-mail dele vai anexado)" : ""}. Ele abre no Outlook pronto para enviar.
      <button class="link" onclick="document.getElementById('dlg').close();dialogoScEmailCfg('fluig')">⚙️ Configurar este e-mail</button></p>
    <label>Para<textarea id="scflPara" rows="2" placeholder="suprimentos@empresa.com.br">${esc(e.para)}</textarea></label>
    <label>Cc (opcional)<textarea id="scflCc" rows="2">${esc(e.cc)}</textarea></label>
    <label>Assunto<input id="scflAss" value="${esc(preencherModelo(e.assunto, v))}"></label>
    <label>Mensagem<textarea id="scflMsg" rows="6">${esc(msg)}</textarea></label>`, [
    { texto: "Agora não" },
    { texto: "✉️ Gerar e-mail", classe: "primario", acao: () => {
      const para = listaEmails(val("scflPara")), cc = listaEmails(val("scflCc"));
      const ruins = [...val("scflPara").split(/[;,\s]+/), ...val("scflCc").split(/[;,\s]+/)].filter(x => x.trim() && !listaEmails(x).length);
      if (!para.length || ruins.length) { aviso(ruins.length ? "E-mail inválido: " + ruins.join(", ") : "Coloque o e-mail de quem cadastra no Fluig."); return false; }
      scGerarEmailFluig(id, { para, cc, assunto: val("scflAss").trim(), msg: val("scflMsg") });
    } }]);
  document.getElementById("dlg")?.classList.add("largo");
}
/** Bloco com a resposta do fiscal, para o e-mail do Fluig. */
function scRespostaEmailHtml(d) {
  const r = d.deacordo?.resposta; if (!r && !d.deacordo?.arquivo) return "";
  return `<div style="margin:10px 0;padding:10px 14px;border-left:4px solid #1E7A44;background:#E3F5EA;font:13px Calibri,Arial">${r ? `<b>De acordo do fiscal:</b> ${esc(r.nome || "")} · ${dataBR(String(r.em || "").slice(0, 10))}${r.obs ? `<br>“${esc(r.obs)}”` : ""}` : "<b>De acordo do fiscal:</b> e-mail do fiscal em anexo."}</div>`;
}
async function scGerarEmailFluig(id, { para, cc, assunto, msg }) {
  const s = supReg(id); if (!s) return; const d = s.dados;
  aviso("Gerando o e-mail do cadastro no Fluig…");
  const anexo = await exportarSc(id, true); if (!anexo) return;
  const anexos = [];
  if (d.deacordo?.arquivo && !DEMO) { try { const { data } = await sb.storage.from(NF_BUCKET).download(d.deacordo.arquivo); if (data) anexos.push({ nome: d.deacordo.nome || "de-acordo.msg", mime: d.deacordo.mime || "application/octet-stream", dados: await data.arrayBuffer() }); } catch (e) {} }
  const print = await scPrintPlanilha(d);
  const html = `${scParagrafos(msg)}${scRespostaEmailHtml(d)}<div style="margin:12px 0">${print}</div>${assinaturaHtml(scEmailCfg("fluig"))}`;
  const eml = montarEml({ para, cc, assunto, html, anexo, anexos });
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([eml], { type: "message/rfc822" }));
  a.href = url; a.download = `Cadastro Fluig - ${String(d.num || "SC").replace(/[\\/:*?"<>|]/g, "")}.eml`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 8000);
  await scGravarFluxo([id], x => { x.fluig_email_em = supAgora(); x.fluig_email_para = para.join("; "); scHist(x, `Cadastro no Fluig pedido por e-mail a ${para.join("; ")}`); });
  aviso("E-mail gerado: abra o .eml baixado, confira e envie pelo Outlook. O comprador coloca o nº do Fluig na SC e a compra segue para a cotação.");
}

// ---- Alerta: o fiscal respondeu pelo link (aparece para o técnico da SC enquanto o VÉRTICE está aberto)
const SC_ALERTA_CHAVE = () => "vertice_sc_alertas_" + (meuId() || "x");
function scAlertasVistos() { try { return new Set(JSON.parse(localStorage.getItem(SC_ALERTA_CHAVE()) || "[]")); } catch (e) { return new Set(); } }
function scAlertaVisto(ch) { const v = scAlertasVistos(); v.add(ch); try { localStorage.setItem(SC_ALERTA_CHAVE(), JSON.stringify([...v].slice(-300))); } catch (e) {} scVerificarAlertas(); }
const scChaveAlerta = s => `${s.id}|${s.dados.deacordo?.resposta?.em || ""}`;
function scAlertasDevidos() {
  if (!estado.perfil || !estado.dados?.sup || ehSupEquipe() || (typeof podeFerramenta === "function" && !podeFerramenta("suprimentos"))) return [];
  const vistos = scAlertasVistos();
  return supTipo("sc").filter(s => s.dados.deacordo?.resposta && !scNoFluxo(s) && (ehGerente() || supDono(s) === meuId() || (!supDono(s) && s.dados.conta === meuId())) && !vistos.has(scChaveAlerta(s)))
    .sort((a, b) => String(b.dados.deacordo.resposta.em).localeCompare(String(a.dados.deacordo.resposta.em)));
}
let scAlertasMostrados = new Set();
function scVerificarAlertas() {
  let lista; try { lista = scAlertasDevidos(); } catch (e) { lista = []; }
  let box = document.getElementById("scAlertas");
  if (!lista.length) { box?.remove(); return; }
  if (!box) { box = document.createElement("div"); box.id = "scAlertas"; box.setAttribute("role", "region"); box.setAttribute("aria-label", "Avisos de SC"); }
  const host = document.querySelector("dialog[open]") || document.body; if (box.parentElement !== host) host.appendChild(box);
  const novos = lista.filter(s => !scAlertasMostrados.has(scChaveAlerta(s)));
  if (novos.length && typeof cpAvisarNovos === "function") { try { cpAvisarNovos([]); } catch (e) {} scNotificar(novos); }
  scAlertasMostrados = new Set(lista.map(scChaveAlerta));
  const s = lista[0], r = s.dados.deacordo.resposta, ch = esc(scChaveAlerta(s)).replace(/'/g, "\\'"), j = esc(s.id).replace(/'/g, "\\'");
  const ass = lista.map(scChaveAlerta).join(","); if (box.dataset.ass === ass) return; box.dataset.ass = ass;
  box.innerHTML = `<div class="cp-lb cp-lb-frente" role="alertdialog" aria-labelledby="scAlTit">
    <div class="cp-lb-cab"><span>${typeof CP_SINO_PEQ !== "undefined" ? CP_SINO_PEQ : ""}De acordo do fiscal${lista.length > 1 ? ` <i>1 de ${lista.length}</i>` : ""}</span><button type="button" class="cp-lb-x" onclick="scAlertaVisto('${ch}')" title="Dispensar" aria-label="Dispensar">✕</button></div>
    <div class="cp-lb-corpo"><div class="cp-lb-sino" style="font-size:26px">${r.ok ? "✅" : "❌"}</div>
      <div class="cp-lb-txt"><h3 id="scAlTit"><button type="button" onclick="scAbrirDoAlerta('${j}','${ch}')">${r.ok ? "De acordo" : "Sem de acordo"} na SC ${esc(s.dados.num || "")}</button></h3>
        <p class="cp-lb-quando">${esc(r.nome || "Fiscal")} · ${dataBR(String(r.em).slice(0, 10))}${s.dados.descricao ? ` · ${esc(s.dados.descricao)}` : ""}</p>
        ${r.obs ? `<p class="cp-lb-quando">“${esc(r.obs)}”</p>` : ""}
        <div class="cp-lb-bts"><button type="button" class="primario" onclick="scAbrirDoAlerta('${j}','${ch}')">Abrir a SC</button>${r.ok && scPodeEnviar(s) ? `<button type="button" class="bt-sec" onclick="scAlertaVisto('${ch}');scEnviar(['${j}'])">📤 Enviar ao suprimentos</button>` : ""}</div></div></div></div>`;
}
function scAbrirDoAlerta(id, ch) { scAlertaVisto(ch); try { document.getElementById("dlg")?.close(); } catch (e) {} estado.scAberta = id; estado.scEditando = false; trocarAba("supsol"); }
function scNotificar(novos) {
  if (!("Notification" in window) || Notification.permission !== "granted" || !document.hidden) return;
  novos.forEach(s => { try { const r = s.dados.deacordo.resposta;
    const n = new Notification(`${r.ok ? "De acordo" : "Sem de acordo"} · SC ${s.dados.num || ""}`, { body: `${r.nome || "Fiscal"}${r.obs ? ": " + r.obs : ""}`, tag: "vertice-sc-" + s.id, icon: "img/favicon.svg" });
    n.onclick = () => { window.focus(); n.close(); scAbrirDoAlerta(s.id, scChaveAlerta(s)); }; } catch (e) {} });
}
setInterval(scVerificarAlertas, 20000);
[3500, 9000].forEach(ms => setTimeout(scVerificarAlertas, ms));
document.addEventListener("visibilitychange", () => { if (!document.hidden) scVerificarAlertas(); });
