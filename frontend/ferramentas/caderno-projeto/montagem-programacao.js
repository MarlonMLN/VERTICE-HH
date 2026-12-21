// ------------------------------------------------------------------ Caderno de Projeto: Montagem da programação (pedido do MARLON, 04/12/2026)
// "Antes de exportar para o Excel quero enviar para um campo com o nome Montagem da programação; lá eu poderei exportar
// depois de pronta a montagem da semana, no modelo padrão da programação, e um botão para jogar direto para a Programação
// do VÉRTICE escolhendo a semana."
// O "Programar" (Lista de cabos, Lista de infra e Marcados no desenho) não gera mais o Excel na hora: cada item + serviço
// vai para a montagem da semana, guardado no próprio item (dados.serv[serviço].mont = semana, dias, quantidade, elevação,
// eixo, fila, supervisor e encarregado). Nada de tabela nova. Nesta aba a semana é revisada e depois:
//  - Exportar Excel: no mesmo modelo da exportação da Programação (abaProgramacaoExcel), pronto para importar;
//  - Enviar para a Programação: as atividades entram no bloco ELÉTRICA da semana escolhida (ou o bloco é criado no
//    lugar dele na ordem das disciplinas), sem mexer no resto da semana.

/** Coloca os itens escolhidos na montagem da semana (e marca o serviço como programado). */
async function cdpParaMontagem(tipo, escolhas, sem, dias, sup, enc) {
  const em = cdpAgora(), diasIso = CDP_DIAS.map((_, i) => addDias(sem, i)), primeiro = diasIso[dias.findIndex(Boolean)];
  // O mesmo item pode vir mais de uma vez (serviço + fabricação e montagem de suporte): junta num registro só.
  const porId = new Map();
  escolhas.forEach(({ r, k, q, el, eixo, fila, diam, grupo, tags, tipoItem, ativo }) => {
    const qs = cdpQtdServ(r, k), atual = porId.get(r.id) || { ...r, atualizado_em: em, dados: { ...r.dados, serv: { ...(r.dados.serv || {}) }, pedidos: [...(r.dados.pedidos || [])] } };
    const mont = { sem, dias, q: q ?? qs.q ?? 1, und: qs.und, el: el || "", eixo: eixo || "", fila: fila || "", ativo: ativo || "", sup: sup || "", enc: enc || "", em, por: cdpEu(),
      ...(grupo ? { grupo: grupo + ":" + k, tags } : {}) };
    const d = atual.dados;
    if (diam) d.dim = diam; // diâmetro do eletroduto (Programar) fica na dimensão do item
    if (tipoItem) d.tipo = tipoItem; // tipo escolhido à mão no Programar (eletroduto, eletrocalha...)
    if (ativo != null) d.ativo = ativo;
    d.el = el || d.el || ""; d.eixo = eixo || d.eixo || ""; d.fila = fila || d.fila || "";
    d.serv[k] = { ...(d.serv[k] || {}), prog: primeiro, semana: sem, progPor: cdpEu(), mont };
    if (tipo === "infra" && !d.pedidos.includes(k)) d.pedidos.push(k);
    porId.set(r.id, atual);
  });
  const regs = [...porId.values()];
  if (!(await gravarCb(regs, true))) return;
  estado.cdpSel?.[tipo]?.clear(); estado.cdpMontSem = sem;
  if (document.getElementById("medv")?.open && typeof cdpPainelTags === "function") { CDPB.sel.clear(); cdpPainelTags(); }
  desenhar();
  aviso(`${escolhas.length} atividade(s) na Montagem da programação da ${nomeSemana(sem).replace("_", " ")} (Caderno de Projeto › Montagem da programação).`);
}

/** Linhas da montagem de uma semana: um por item + serviço. */
function cdpMontLinhas(sem) {
  const out = [];
  cdpTodos().forEach(r => Object.entries(r.dados.serv || {}).forEach(([k, s]) => {
    if (s?.mont?.sem !== sem) return;
    const sv = CDP_LISTAS[r.tipo]?.serv.find(x => x.k === k); if (sv) out.push({ r, k, sv, m: s.mont, feito: !!s.feito });
  }));
  const ordem = x => [x.m.sup, x.r.tipo === "cabo" ? 0 : 1, CDP_LISTAS[x.r.tipo].serv.indexOf(x.sv), x.m.enc, x.r.dados.tag].join("|");
  // Linhas unidas no Programar (mesmo grupo): uma linha só, com os tags juntos e as quantidades somadas.
  const junto = [], porG = new Map();
  out.sort((a, b) => ordem(a).localeCompare(ordem(b), "pt-BR", { numeric: true })).forEach(x => {
    if (!x.m.grupo) { junto.push({ ...x, rs: [x.r] }); return; }
    const g = porG.get(x.m.grupo);
    if (!g) { const y = { ...x, rs: [x.r], m: { ...x.m } }; porG.set(x.m.grupo, y); junto.push(y); return; }
    g.rs.push(x.r); g.feito = g.feito && x.feito;
    if (x.m.q != null && x.m.q !== "") g.m.q = Math.round(((Number(g.m.q) || 0) + Number(x.m.q)) * 100) / 100;
  });
  junto.forEach(x => { if (x.rs.length > 1) x.m.tags = x.rs.map(r => r.dados.tag).join(", "); });
  return junto;
}
/** Dados do item para a descrição: na linha unida, os tags juntos (e a descrição só se for igual em todos). */
function cdpMontDados(x) {
  const d = x.r.dados; if (!x.rs || x.rs.length < 2) return d;
  const igual = k => x.rs.every(r => (r.dados[k] || "") === (d[k] || "")) ? d[k] : "";
  return { ...d, tag: x.rs.map(r => r.dados.tag).join(", "), desc: igual("desc"), dim: igual("dim"), formacao: igual("formacao"), origem: igual("origem"), destino: igual("destino") };
}
/** Descrição da atividade na programação. */
function cdpMontAtividade(x) {
  const d = cdpMontDados(x), m = x.m;
  if (x.r.tipo !== "cabo") return cdpAtvInfra(x.sv, d, m).toUpperCase();
  const loc = [m.el ? `EL. ${m.el}` : "", m.eixo ? `EIXO ${m.eixo}` : "", m.fila ? `FILA ${m.fila}` : ""].filter(Boolean).join(" ");
  return `${x.sv.nome} DO CABO ${d.tag}${d.formacao ? " (" + d.formacao + ")" : ""}${d.origem || d.destino ? ` - ${d.origem || "?"} → ${d.destino || "?"}` : ""}${loc ? " " + loc : ""}`.toUpperCase();
}
/** Quantidade de cada dia: metros dividem igual entre os dias; peças e unidades vão inteiras. */
function cdpMontDias(m) {
  const n = m.dias.filter(Boolean).length || 1, qt = Number(m.q) || 0, inteiro = m.und !== "M" && Number.isInteger(qt);
  const base = Math.floor(qt / n), sobra = qt - base * n; let k = 0;
  return m.dias.map(on => { if (!on) return null; const i = k++; const v = inteiro ? base + (i < sobra ? 1 : 0) : Math.round(qt / n * 100) / 100; return v || null; });
}
/** Nome do bloco da elétrica na ordem das disciplinas da Programação (ex.: "ELÉTRICA"). */
function cdpNomeEletrica() { try { const i = casaBloco("ELÉTRICA"); if (i >= 0) return ordemBlocos()[i].nome; } catch (e) {} return "ELÉTRICA"; }
/**
 * Itens no formato da importação da Programação: N1 ELÉTRICA, N2 por grupo (infra / cabos) com o supervisor, N3 por
 * serviço com o encarregado e as atividades com o PROG. de cada dia.
 */
function cdpMontItens(lista) {
  const N1 = cdpNomeEletrica(), itens = [{ t: "r", nivel: 1, titulo: N1 }];
  let g2 = null, g3 = null;
  lista.forEach(x => {
    const sup = String(x.m.sup || "").toUpperCase(), enc = String(x.m.enc || "").toUpperCase();
    const t2 = `${x.r.tipo === "cabo" ? "LANÇAMENTO E INTERLIGAÇÃO DE CABOS" : "INFRA ELÉTRICA, SUPORTES E EQUIPAMENTOS"}${sup ? " | SUP: " + sup : ""}`;
    if (t2 !== g2) { itens.push({ t: "r", nivel: 2, titulo: t2 }); g2 = t2; g3 = null; }
    const t3 = `${x.sv.n3}${enc ? " | ENC: " + enc : ""}`;
    if (t3 !== g3) { itens.push({ t: "r", nivel: 3, titulo: t3 }); g3 = t3; }
    const d = x.r.dados, tipoProg = x.sv.k === "mont_infra" && /calha|leito|perfil/i.test(d.tipo || d.desc || "") ? "ELET. - MONT. DE LEITO DE CABO" : x.sv.tipoProg;
    itens.push({ t: "a", edt: "", desenho: [...new Set((x.rs || [x.r]).map(r => r.dados.desenho).filter(Boolean))].join(", "), ativo: x.m.ativo || x.r.dados.ativo || cdpMontDados(x).tag || "", disciplina: N1, tipo: tipoProg, atividade: cdpMontAtividade(x), und: x.m.und || "",
      supervisor: sup, encarregado: enc, prog: cdpMontDias(x.m), real: vazio7() });
  });
  return itens;
}

// ---- Tela
function cdpMontSemana() {
  if (estado.cdpMontSem) return estado.cdpMontSem;
  // Abre na semana com montagem mais próxima (desta semana em diante); sem nenhuma, na próxima semana.
  const ini = segundaDe(hoje()), sems = [...new Set(cdpTodos().flatMap(r => Object.values(r.dados.serv || {}).map(s => s?.mont?.sem).filter(Boolean)))].filter(s => s >= ini).sort();
  return (estado.cdpMontSem = sems[0] || segundaDe(addDias(hoje(), 7)));
}
function cdpMontIr(passo) { estado.cdpMontSem = addDias(cdpMontSemana(), 7 * passo); desenhar(); }
function telaCdpMont() {
  const sem = cdpMontSemana(), l = cdpMontLinhas(sem), pode = cdpPodeLancar();
  const outras = [...new Set(cdpTodos().flatMap(r => Object.values(r.dados.serv || {}).map(s => s?.mont?.sem).filter(Boolean)))].filter(s => s !== sem).sort();
  const nav = `<div class="cartao cdp-mont-nav"><button class="bt-ic" title="Semana anterior" onclick="cdpMontIr(-1)">‹</button>
      <b>${esc(nomeSemana(sem).replace("_", " "))}</b><span class="mudo">${dataBR(sem)} a ${dataBR(addDias(sem, 6))}</span><button class="bt-ic" title="Próxima semana" onclick="cdpMontIr(1)">›</button>
      ${outras.length ? `<label class="cdp-mont-outras">Outras semanas com montagem<select onchange="if(this.value){estado.cdpMontSem=this.value;desenhar()}"><option value="">—</option>${outras.map(s => `<option value="${s}">${esc(nomeSemana(s).replace("_", " "))} · ${dataBR(s)}</option>`).join("")}</select></label>` : ""}
      <span class="espaco"></span><span class="mudo">${l.length} atividade(s)</span></div>`;
  let g = "";
  const linhas = l.map((x, i) => {
    const d = x.r.dados, m = x.m, q = cdpMontDias(m), cab = m.sup !== (l[i - 1]?.m.sup) ? `<tr class="cdp-mont-g"><td colspan="${12 + 7}"><b>SUP: ${esc(String(m.sup || "—").toUpperCase())}</b></td></tr>` : "";
    return cab + `<tr class="${x.feito ? "cdp-mont-feito" : ""}"><td class="cdp-tag"><b>${esc(cdpMontDados(x).tag || "")}</b>${x.rs?.length > 1 ? ` <small class="mudo" title="Linhas unidas">🔗</small>` : ""}${m.ativo || d.ativo ? `<br><small class="mudo" title="Ativo">${esc(m.ativo || d.ativo)}</small>` : ""}</td><td><span class="cdp-st cdp-prog" style="--c:${x.sv.cor}">${esc(x.sv.curto)}</span> ${esc(x.sv.nome)}</td>
      <td class="cdp-mont-atv">${esc(cdpMontAtividade(x))}</td><td class="num">${m.q != null ? num(m.q, Number.isInteger(Number(m.q)) ? 0 : 2) : ""}</td><td>${esc(m.und || "")}</td>
      ${q.map(v => `<td class="num cdp-mont-dia">${v ?? ""}</td>`).join("")}
      <td>${esc(m.el || "")}</td><td>${esc(m.eixo || "")}</td><td>${esc(m.fila || "")}</td><td>${esc(m.enc || "")}</td><td>${esc(d.desenho || "")}</td>
      <td class="mudo">${m.enviado ? `✓ na Programação (${esc(nomeSemana(m.enviado.sem).replace("_", " "))})` : x.feito ? "✔ com baixa" : ""}</td>
      <td class="wla-bts">${pode ? `<button class="bt-ic" title="Alterar" onclick="cdpMontEditar('${esc(x.r.id)}','${x.k}')">✏️</button><button class="bt-ic" title="Tirar da montagem" onclick="cdpMontTirar('${esc(x.r.id)}','${x.k}')">✕</button>` : ""}</td></tr>`;
  }).join("");
  const tabela = `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab cdp-tab cdp-mont-tab"><thead><tr>
      <th>TAG</th><th>Serviço</th><th>Atividade</th><th>Quant.</th><th>Und</th>${CDP_DIAS.map((dd, i) => `<th class="cdp-mont-dia">${dd}<br><small>${dataBR(addDias(sem, i)).slice(0, 5)}</small></th>`).join("")}
      <th>Elevação</th><th>Eixo</th><th>Fila</th><th>Encarregado</th><th>Desenho</th><th>Situação</th><th></th></tr></thead>
    <tbody>${linhas || `<tr><td colspan="${12 + 7}" class="mudo">Nada na montagem desta semana. Abra um desenho em <b>Projetos</b> ou <b>Caderno</b>, marque os tags e use <b>📅 Programar selecionados</b>; ou marque itens na <b>Lista de cabos</b> / <b>Lista de infra</b> e use <b>📅 Programar</b>.</td></tr>`}</tbody></table></div></div>`;
  const acoes = l.length ? `<button class="bt-sec" onclick="cdpMontExcel()">📤 Exportar Excel (modelo da Programação)</button>${pode ? `<button class="primario" onclick="cdpMontDialogoEnviar()">🚀 Enviar para a Programação</button>` : ""}` : "";
  return { titulo: "Montagem da programação", sub: "Junte aqui o que vai programar na semana. Quando estiver pronta, exporte em Excel no modelo da Programação ou envie direto para a Programação do VÉRTICE.",
    acoes, html: cdpAvisoBanco() + nav + tabela };
}
function cdpMontAchar(id, k) { const r = cdpTodos().find(x => x.id === id); return r && r.dados.serv?.[k]?.mont ? r : null; }
/** Os outros itens unidos com este na montagem (mesmo grupo e semana). */
function cdpMontDoGrupo(r, k) {
  const m = r.dados.serv[k].mont; if (!m.grupo) return [];
  return cdpTodos().filter(x => x.id !== r.id && x.dados.serv?.[k]?.mont?.grupo === m.grupo && x.dados.serv[k].mont.sem === m.sem);
}
async function cdpMontTirar(id, k) {
  const r = cdpMontAchar(id, k); if (!r) return;
  const tirar = x => { const s = { ...x.dados.serv[k] }; delete s.mont; if (!s.feito) { delete s.prog; delete s.semana; delete s.progPor; } return { ...x, atualizado_em: cdpAgora(), dados: { ...x.dados, serv: { ...x.dados.serv, [k]: s } } }; };
  const todos = [r, ...cdpMontDoGrupo(r, k)];
  if (await gravarCb(todos.map(tirar), true)) { desenhar(); aviso(`${todos.map(x => x.dados.tag).join(", ")} saiu da montagem.`); }
}
function cdpMontEditar(id, k) {
  const r = cdpMontAchar(id, k); if (!r) return; const L = CDP_LISTAS[r.tipo], outros = cdpMontDoGrupo(r, k);
  // Linha unida: a quantidade mostrada é a soma; ao salvar, a diferença fica no primeiro item.
  const qOut = outros.reduce((t, x) => t + (Number(x.dados.serv[k].mont.q) || 0), 0), m0 = r.dados.serv[k].mont;
  const m = outros.length ? { ...m0, q: Math.round(((Number(m0.q) || 0) + qOut) * 100) / 100 } : m0;
  dialogo(`${esc(r.dados.tag)} · ${esc(L.serv.find(s => s.k === k)?.nome || "")}`, `<fieldset class="cdp-paleta"><legend>Na montagem</legend><div class="cdp-form">
      <label>Serviço<select id="cdpm_s">${L.serv.map(s => `<option value="${s.k}" ${s.k === k ? "selected" : ""}>${esc(s.nome)}</option>`).join("")}</select></label>
      <label>Quantidade<input id="cdpm_q" inputmode="decimal" autocomplete="off" value="${esc(String(m.q ?? ""))}"></label>
      <label>Unidade<input id="cdpm_u" autocomplete="off" value="${esc(m.und || "")}"></label>
      <label>Ativo<input id="cdpm_at" autocomplete="off" value="${esc(m.ativo || r.dados.ativo || "")}" placeholder="${esc(r.dados.tag || "")}"></label>
      <label>Elevação<input id="cdpm_el" autocomplete="off" value="${esc(m.el || "")}"></label><label>Eixo<input id="cdpm_ei" autocomplete="off" value="${esc(m.eixo || "")}"></label><label>Fila<input id="cdpm_fi" autocomplete="off" value="${esc(m.fila || "")}"></label>
      <label>Supervisor (N2)<input id="cdpm_sup" autocomplete="off" value="${esc(m.sup || "")}"></label><label>Encarregado (N3)<input id="cdpm_enc" autocomplete="off" value="${esc(m.enc || "")}"></label>
      <label>Semana (segunda-feira)<input type="date" id="cdpm_sem" value="${m.sem}"></label>
      <div class="cdp-dias"><span>Dias</span>${CDP_DIAS.map((d, i) => `<label class="cdp-chk-l"><input type="checkbox" id="cdpm_d${i}" ${m.dias[i] ? "checked" : ""}> ${d}</label>`).join("")}</div></div></fieldset>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const dias = CDP_DIAS.map((_, i) => !!document.getElementById("cdpm_d" + i)?.checked); if (!dias.some(Boolean)) { aviso("Marque pelo menos um dia."); return false; }
      const sem = segundaDe(val("cdpm_sem") || m.sem), k2 = val("cdpm_s"), serv = { ...r.dados.serv };
      const nm = { ...m0, sem, dias, q: cdpNum(val("cdpm_q")), und: val("cdpm_u").trim().toUpperCase(), el: val("cdpm_el").trim(), eixo: val("cdpm_ei").trim(), fila: val("cdpm_fi").trim(), ativo: val("cdpm_at").trim(),
        sup: val("cdpm_sup").trim(), enc: val("cdpm_enc").trim(), em: cdpAgora(), por: cdpEu() };
      if (outros.length && nm.q != null) nm.q = Math.max(0, Math.round((nm.q - qOut) * 100) / 100);
      // Os itens unidos acompanham (semana, dias, local, supervisor e encarregado); trocar o serviço separa o grupo.
      if (outros.length) {
        const comum = { sem, dias, und: nm.und, ativo: nm.ativo, el: nm.el, eixo: nm.eixo, fila: nm.fila, sup: nm.sup, enc: nm.enc, em: nm.em, por: nm.por };
        gravarCb(outros.map(x => { const sv = { ...x.dados.serv }, mm = { ...sv[k].mont, ...comum };
          if (k2 !== k) { delete mm.grupo; delete mm.tags; } sv[k] = { ...sv[k], prog: addDias(sem, dias.findIndex(Boolean)), semana: sem, mont: mm };
          return { ...x, atualizado_em: cdpAgora(), dados: { ...x.dados, serv: sv } }; }), true);
        if (k2 !== k) { delete nm.grupo; delete nm.tags; }
      }
      if (k2 !== k) { const s = { ...serv[k] }; delete s.mont; if (!s.feito) { delete s.prog; delete s.semana; delete s.progPor; } serv[k] = s; }
      serv[k2] = { ...(serv[k2] || {}), prog: addDias(sem, dias.findIndex(Boolean)), semana: sem, progPor: cdpEu(), mont: nm };
      const pedidos = r.tipo === "infra" ? [...new Set([...(r.dados.pedidos || []), k2])] : r.dados.pedidos;
      gravarCb([{ ...r, atualizado_em: cdpAgora(), dados: { ...r.dados, serv, pedidos } }]);
    } }]);
}

// ---- Exportar no modelo da Programação
/** Semana montada como uma programação da tela (para usar a mesma exportação e a mesma gravação da Programação). */
function cdpMontSemanaProg(sem, lista) {
  const { novas } = linhasDaPlanilha(cdpMontItens(lista), [], { linhas: [] });
  return { id: sem, inicio: sem, semana: nomeSemana(sem), tecnico: "", dados: { linhas: novas } };
}
function cdpMontExcel() {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda está carregando. Tente de novo em alguns segundos.");
  const sem = cdpMontSemana(), lista = cdpMontLinhas(sem); if (!lista.length) return aviso("Nada na montagem desta semana.");
  const p = cdpMontSemanaProg(sem, lista), linhas = linhasExportacao(p);
  const borda = { top: { style: "thin", color: { rgb: "9E9E9E" } }, bottom: { style: "thin", color: { rgb: "9E9E9E" } }, left: { style: "thin", color: { rgb: "9E9E9E" } }, right: { style: "thin", color: { rgb: "9E9E9E" } } };
  const st = (o = {}) => ({ border: borda, alignment: { vertical: "center", horizontal: o.h || "center", wrapText: true }, font: { bold: !!o.b, color: { rgb: o.c || "000000" }, sz: 10 }, ...(o.f ? { fill: { fgColor: { rgb: o.f } } } : {}), ...(o.z ? { numFmt: o.z } : {}) });
  const novaAba = () => { const ws = {}, merges = []; return { ws, merges, put: (r, c, v, s) => { ws[XLSX.utils.encode_cell({ r, c })] = { v: v ?? "", t: typeof v === "number" ? "n" : "s", s }; } }; };
  const corSt = s => ({ "st-pendente": "FBE0DE", "st-tratativa": "FFF1D6", "st-resolvida": "DFF3E1" })[classeStatus(s)];
  const wb = XLSX.utils.book_new(), nome = nomeAbaSemana(p), ws = abaProgramacaoExcel(p, linhas, st, novaAba, corSt);
  XLSX.utils.book_append_sheet(wb, ws, nome);
  // Mesmo acabamento da exportação da Programação (logotipo, painéis congelados e SUP/ENC coloridos); sem a aba Prog. x Real.
  const dados = posProcessarXlsx(XLSX.write(wb, { type: "array", bookType: "xlsx" }), 99, [nome], logoRelatorio(), [{ freeze: ws["!freeze"], ricos: ws["!ricos"] || [] }]);
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([dados], { type: XLSX_MIME }));
  a.href = url; a.download = `Montagem da programação - Elétrica ${nomeSemana(sem)}.xlsx`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---- Enviar direto para a Programação do VÉRTICE
function cdpMontPodeEnviar() {
  if (typeof ehGerente === "function" && ehGerente()) return true;
  try { const i = casaBloco(cdpNomeEletrica()); return minhasDiscs().some(d => casaBloco(d) === i); } catch (e) { return false; }
}
function cdpMontDialogoEnviar() {
  const sem = cdpMontSemana(), lista = cdpMontLinhas(sem); if (!lista.length) return aviso("Nada na montagem desta semana.");
  if (!cdpMontPodeEnviar()) return aviso("Só o administrador ou o técnico da Elétrica envia para a Programação. Exporte o Excel e mande para ele.");
  const ja = lista.filter(x => x.m.enviado).length;
  // Técnico só envia para semana futura (pedido do MARLON, 04/12/2026); o administrador continua livre.
  const fechadaTec = semanaFechadaTec(sem), minTec = addDias(semanaVigente(), 7);
  dialogo("Enviar para a Programação", `<fieldset class="cdp-paleta"><legend>Semana da Programação</legend><div class="cdp-form">
      <label>Semana (segunda-feira)<input type="date" id="cdpe_sem" value="${fechadaTec ? minTec : sem}" ${ehGerente() ? "" : `min="${minTec}"`} onchange="document.getElementById('cdpe_nome').textContent=nomeSemana(segundaDe(this.value||'${sem}')).replace('_',' ')"></label>
      <div><span class="mudo">Vai para a</span> <b id="cdpe_nome">${esc(nomeSemana(fechadaTec ? minTec : sem).replace("_", " "))}</b></div></div></fieldset>
    <p style="margin:0 0 6px">${lista.length} atividade(s) entram no bloco <b>${esc(cdpNomeEletrica())}</b> da semana, no fim do bloco (ou o bloco é criado no lugar dele). O resto da semana não muda.</p>
    ${ja ? `<p class="erro" style="font-size:13px;margin:0">${ja} atividade(s) já foram enviadas antes: enviar de novo duplica essas linhas na Programação.</p>` : ""}
    <p class="mudo" style="font-size:12.5px">Os dias de cada atividade seguem a posição (SEG, TER…) na semana escolhida.</p>
    ${fechadaTec ? `<p class="erro" style="font-size:13px;margin:0">A semana vigente e as passadas não podem ser alteradas: escolha uma semana futura (a partir de ${dataBR(minTec)}).</p>` : ""}`,
    [{ texto: "Cancelar" }, { texto: "🚀 Enviar", classe: "primario", acao: () => {
      const destino = segundaDe(val("cdpe_sem") || sem);
      if (semanaFechadaTec(destino)) { aviso("A programação da semana vigente e das semanas passadas não pode ser alterada. Escolha uma semana futura."); return false; }
      cdpMontEnviar(destino, lista);
    } }]);
}
async function cdpMontEnviar(destino, lista) {
  if (semanaFechadaTec(destino)) return aviso("A programação da semana vigente e das semanas passadas não pode ser alterada. Escolha uma semana futura.");
  const itens = cdpMontItens(lista), l = { inicio: destino, itens };
  try { limparTiposImportacao(l); } catch (e) {}
  await garantirSemanaDe(destino);
  const prog = (estado.dados?.programacoes || []).find(x => x.inicio === destino), N1 = cdpNomeEletrica(), pos = casaBloco(N1);
  const temBloco = !!prog && blocosN1(prog.dados?.linhas || []).some(b => b.pos === pos && b.r);
  const aba = estado.aba;
  try {
    if (!temBloco) await importarPorDisciplina(l, destino, false);
    else {
      const P = await abrirSemanaImportacao(destino, "antes de receber a Montagem da programação (Caderno de Projeto)"); if (!P) return;
      const { novas } = linhasDaPlanilha(itens.slice(1), [], P); // sem o N1: entra dentro do bloco que já existe
      const blocos = blocosN1(P.linhas), b = blocos.filter(x => x.pos === pos && x.r).pop();
      const fim = P.linhas.indexOf(b.linhas[b.linhas.length - 1]) + 1;
      P.linhas.splice(fim, 0, ...novas); estado.ordem = "manual";
      alterou(false); await gravarSemana();
    }
  } catch (e) { console.warn(e); return aviso("Não foi possível enviar para a Programação: " + (e.message || e)); }
  finally { estado.aba = aba; }
  const em = cdpAgora(), porId = new Map();
  lista.forEach(x => (x.rs || [x.r]).forEach(r0 => { const r = porId.get(r0.id) || { ...r0, dados: { ...r0.dados, serv: { ...r0.dados.serv } } }; porId.set(r0.id, r);
    r.dados.serv[x.k] = { ...r.dados.serv[x.k], mont: { ...r.dados.serv[x.k].mont, enviado: { sem: destino, em, por: cdpEu() } } }; r.atualizado_em = em; }));
  await gravarCb([...porId.values()], true);
  desenhar();
  aviso(`${lista.length} atividade(s) enviadas para a Programação, ${nomeSemana(destino).replace("_", " ")} (bloco ${N1}).`);
}

// ---- Registro (aba do Caderno de Projeto)
ICONES.cdpmont = `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M7 13h4M7 17h7"/></svg>`;
MENU.splice(MENU.findIndex(m => m[0] === "infra") + 1, 0, ["cdpmont", "Montagem da programação"]);
ROTULO_CURTO["Montagem da programação"] = "Montagem";
TELAS.cdpmont = () => telaCdpMont();
SEM_CLIENTE.add("cdpmont");
{ const f = FERRAMENTAS.find(x => x.k === "programacao"); if (f && !f.telas.includes("cdpmont")) f.telas.splice(f.telas.indexOf("infra") + 1, 0, "cdpmont"); }
