/**
 * 6WLA › Reunião de interferências (pedido do MARLON, 09/12/2026) — só a conta administrativa.
 *
 * Lista o que o Lookahead diz que está LIBERADO para programar (PROG. dentro das 6 semanas e situação Liberada),
 * com a descrição editável e, em cada linha, Fila, Eixo e Equipamento. Filtros por disciplina e por semana do 6WLA.
 * Base para a reunião de interferência entre as equipes: linhas de disciplinas diferentes no mesmo local (fila + eixo)
 * ou no mesmo equipamento, na mesma semana, ganham o aviso ⚠ na coluna Interferências.
 *
 * Dados: tabela wla_itens, um item por atividade com id "if:<ID Exclusiva>" e tipo "config" (a importação do 6WLA
 * não apaga esse tipo, então as edições ficam). Sem SQL novo.
 */
const ifDados = id => wlaItem("if:" + id)?.dados || {};
const ifNorm = s => normItem(String(s ?? "")).replace(/\s+/g, " ").trim();
/** Lê "FILA A", "FILA A-C", "EIXO 12 A 15"... de um texto (nome da atividade ou das tarefas resumo acima dela). */
function ifAchar(txt, chave) {
  const t = String(txt || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase(), tk = "(?!EIXO|FILA)[A-Z0-9]{1,4}";
  const m = t.match(new RegExp(`\\b${chave}S?\\s*[:.\\-–]?\\s*(${tk}(?:\\s*(?:-|–|/|\\bA\\b|\\bATE\\b|\\bAO\\b|\\bE\\b)\\s*${tk})?)(?![A-Z0-9])`));
  return m ? m[1].replace(/\s+/g, " ").trim() : "";
}
/** Sugestão de fila/eixo: o nome da atividade e, se não tiver, o da tarefa resumo mais próxima que tiver. */
function ifSugerir(a, chave) {
  for (const t of [a.nome, ...(a._anc || []).slice().reverse().map(p => p.nome)]) { const v = ifAchar(t, chave); if (v) return v; }
  return "";
}
/** Atividades liberadas do lookahead, com o que foi editado na reunião (ou a sugestão, enquanto ninguém editou). */
function ifLinhas() {
  // SÓ atividades sem restrição (pedido do MARLON, 09/12/2026): nada marcado 2/3 nem ação aberta na atividade,
  // nas tarefas resumo acima dela, nem nos valores vindos da planilha importada.
  const f = wlaFonte(), j = wlaJanela(false);
  wlaArvore(j, f.l); // põe em cada atividade as tarefas resumo acima dela (_anc)
  const base = new Map(f.l.map(x => [String(x.id), x.v || {}]));
  const temRest = x => { const ck = wlaItem("c:" + x.id), v = ck ? ck.dados?.v || {} : base.get(String(x.id)) || {}; /* a análise feita no sistema vale mais que a planilha */ return Object.values(v).some(n => Number(n) === 2 || Number(n) === 3) || wlaAcoesDe(x.id).some(acaoAberta); };
  const lib = j.filter(a => a.sit === "liberada" && !temRest(a) && !(a._anc || []).some(temRest));
  const l = lib.map(a => {
    const d = ifDados(a.id), sf = ifSugerir(a, "FILA"), se = ifSugerir(a, "EIXO");
    return { ...a, desc: d.desc || a.nome || "", fila: d.fila ?? sf, eixo: d.eixo ?? se, equip: d.equip ?? (a.tag || ""), obs: d.obs || "",
      sugF: d.fila == null && !!sf, sugE: d.eixo == null && !!se, sugQ: d.equip == null && !!a.tag, editada: !!d.desc && d.desc !== a.nome };
  });
  return { l, total: j.length, fora: j.length - lib.length };
}
/** Interferências: disciplinas diferentes no mesmo local (fila + eixo) ou no mesmo equipamento, em alguma semana em comum. */
function ifConflitos(l, sem) {
  const por = new Map(), add = (k, a, tipo) => { if (!por.has(k)) por.set(k, []); por.get(k).push({ a, tipo }); };
  l.forEach(a => {
    if (ifNorm(a.fila) && ifNorm(a.eixo)) add("L|" + ifNorm(a.fila) + "|" + ifNorm(a.eixo), a, "local");
    if (ifNorm(a.equip)) add("E|" + ifNorm(a.equip), a, "equip");
  });
  const out = new Map();
  por.forEach(g => g.forEach(x => g.forEach(y => {
    if (x.a === y.a || x.a.dsc === y.a.dsc) return;
    const comum = x.a.sem.map((v, i) => v && y.a.sem[i] && (sem == null || sem === i) ? i : -1).filter(i => i >= 0);
    if (!comum.length) return;
    const lista = out.get(x.a.id) || []; if (!out.has(x.a.id)) out.set(x.a.id, lista);
    const ja = lista.find(z => z.a === y.a);
    if (ja) { if (!ja.tipos.includes(x.tipo)) ja.tipos.push(x.tipo); } else lista.push({ a: y.a, tipos: [x.tipo], sem: comum });
  })));
  return out;
}
const ifF = () => (estado.ifF = estado.ifF || { ord: "local" });
function ifFiltro(k, v) { ifF()[k] = v; desenhar(); }
function ifFiltrar(l, conf) {
  const f = ifF(), q = normItem(f.q || ""), s = f.sem === "" || f.sem == null ? null : +f.sem;
  return l.filter(a => (!f.disc || a.dsc === f.disc) && (s == null || a.sem[s]) && (!f.so || conf.has(a.id))
    && (!q || normItem([a.id, a.edt, a.nome, a.desc, a.tag, a.equip, a.fila, a.eixo, a.dsc, a.obs].join(" ")).includes(q)));
}
const ifCmp = (x, y) => String(x || "￿").localeCompare(String(y || "￿"), "pt", { numeric: true });
function ifOrdenar(l) {
  const o = ifF().ord, ini = (a, b) => (a.ini ?? a.fim ?? 0) - (b.ini ?? b.fim ?? 0);
  return l.slice().sort(o === "disc" ? (a, b) => ordemDiscWla(a.dsc) - ordemDiscWla(b.dsc) || ifCmp(a.dsc, b.dsc) || ini(a, b)
    : o === "equip" ? (a, b) => ifCmp(ifNorm(a.equip), ifNorm(b.equip)) || ini(a, b)
    : o === "ini" ? ini
    : (a, b) => ifCmp(ifNorm(a.fila), ifNorm(b.fila)) || ifCmp(ifNorm(a.eixo), ifNorm(b.eixo)) || ordemDiscWla(a.dsc) - ordemDiscWla(b.dsc) || ini(a, b));
}
const ifTxtConf = (c, S) => c.map(x => `${x.a.dsc} · ${x.a.desc}${x.a.equip ? ` [${x.a.equip}]` : ""} — ${x.tipos.map(t => t === "local" ? "mesmo local" : "mesmo equipamento").join(" e ")} (${x.sem.map(i => S[i].rot).join(", ")})`);

function telaWlaInterf() {
  const t = { titulo: "Reunião de interferências" };
  if (!ehGerente()) return { ...t, html: vazio("Só a conta administrativa", "Esta tela é usada pelo administrador na reunião de interferências entre as equipes.") };
  const S = wlaSemanas(), fonte = wlaFonte(), f = ifF();
  t.sub = `Data de status <b>${dataBR(wlaStatus())}</b> · S1 = ${S[0].txt} · só atividades <b>sem restrição</b> (liberadas no Lookahead) para programar`;
  if (!fonte.l.length) return { ...t, html: wlaAvisoBanco() + vazio("Sem atividades no 6WLA", "Importe o cronograma no Lookahead do 6WLA. O que estiver liberado nas próximas 6 semanas aparece aqui.") };
  const { l: todas, total, fora } = ifLinhas(), sem = f.sem === "" || f.sem == null ? null : +f.sem;
  const conf = ifConflitos(todas, sem), l = ifOrdenar(ifFiltrar(todas, conf)), nConf = l.filter(a => conf.has(a.id)).length;
  const discs = [...new Set(todas.map(a => a.dsc).filter(Boolean))].sort((a, b) => ordemDiscWla(a) - ordemDiscWla(b));
  const filtros = `<div class="wla-filtros cartao">
    <label>Disciplina<select onchange="ifFiltro('disc',this.value)"><option value="">Todas</option>${discs.map(d => `<option ${f.disc === d ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>
    <label>Semana do 6WLA<select onchange="ifFiltro('sem',this.value)"><option value="">Todas (S1 a S6)</option>${S.map(s => `<option value="${s.i}" ${String(f.sem) === String(s.i) ? "selected" : ""}>${s.rot} · sem ${String(s.n).padStart(2, "0")} · ${s.txt}</option>`).join("")}</select></label>
    <label>Ordenar por<select onchange="ifFiltro('ord',this.value)">${[["local", "Local (fila e eixo)"], ["disc", "Disciplina"], ["equip", "Equipamento"], ["ini", "Início"]].map(([k, x]) => `<option value="${k}" ${f.ord === k ? "selected" : ""}>${x}</option>`).join("")}</select></label>
    <label class="if-so"><input type="checkbox" ${f.so ? "checked" : ""} onchange="ifFiltro('so',this.checked)"> Só com interferência</label>
    <label class="wla-busca">Buscar<input value="${esc(f.q || "")}" placeholder="ID, descrição, fila, eixo, equipamento" onchange="ifFiltro('q',this.value)"></label>
    <span class="mudo">${l.length} de ${todas.length} liberadas${nConf ? ` · <b class="laranja">${nConf} com interferência</b>` : ""}${fora ? ` · ${fora} de ${total} no lookahead com restrição (ficam de fora)` : ""}</span></div>`;
  const cam = a => { const p = (a._anc || []).filter(r => r.nome && nvWla(r) > 0).map(r => r.nome); return p.length ? `<div class="if-cam" title="${esc(p.join(" › "))}">${esc(p.slice(-2).join(" › "))}</div>` : ""; };
  const inp = (a, k, v, sug, ph, cl = "") => `<input class="if-ed ${cl} ${sug ? "sug" : ""}" data-id="${esc(a.id)}" data-k="${k}" value="${esc(v || "")}" placeholder="${ph}" ${sug ? `title="Sugestão tirada do cronograma; edite para confirmar"` : ""} onchange="ifSalvar(this)">`;
  const linha = (a, i) => {
    const c = conf.get(a.id), tc = c ? ifTxtConf(c, S) : [];
    return `<tr class="${c ? "if-conf" : ""}"><td class="num mudo">${i + 1}</td><td class="mono">${esc(a.id)}</td><td>${esc(a.dsc || "")}</td>
      <td>${inp(a, "equip", a.equip, a.sugQ, "–", "if-eq")}</td><td>${inp(a, "fila", a.fila, a.sugF, "–", "if-curto")}</td><td>${inp(a, "eixo", a.eixo, a.sugE, "–", "if-curto")}</td>
      <td class="if-desc">${cam(a)}<input class="if-ed if-d ${a.editada ? "ed" : ""}" data-id="${esc(a.id)}" data-k="desc" value="${esc(a.desc)}" title="Cronograma: ${esc(a.nome || "")}${a.editada ? " · descrição editada (apague o texto para voltar à do cronograma)" : ""}" onchange="ifSalvar(this)"></td>
      <td>${dtWla(a.ini)}</td><td>${dtWla(a.fim)}</td>
      ${a.sem.map((x, j) => `<td class="wla-s ${sem === j ? "if-semsel" : ""}">${x ? `<i class="wla-bar" style="--c:${c && c.some(z => z.sem.includes(j)) ? "#F08C1A" : "#2E7D32"}"></i>` : ""}</td>`).join("")}
      <td class="if-ic">${c ? `<span class="if-badge" title="${esc(tc.join("\n"))}">⚠ ${c.length}</span>` : ""}</td>
      <td>${inp(a, "obs", a.obs, false, "Combinado na reunião", "if-obs")}</td></tr>`;
  };
  const cab = `<tr><th>Item</th><th>ID</th><th>Disciplina</th><th>Equipamento</th><th>Fila</th><th>Eixo</th><th class="if-desc">Descrição</th><th>Início</th><th>Término</th>
    ${S.map(s => `<th class="wla-s ${sem === s.i ? "if-semsel" : ""}" title="${s.txt}">${s.rot}<small>${String(s.n).padStart(2, "0")}</small></th>`).join("")}<th title="Outras disciplinas no mesmo local (fila + eixo) ou no mesmo equipamento, na mesma semana">Interf.</th><th>Observações da reunião</th></tr>`;
  const html = wlaAvisoBanco() + filtros + `<div class="cartao wla-tab-box"><div class="wla-legenda"><span class="mudo">Fila, eixo e equipamento em cinza são sugestões tiradas do cronograma (nome da atividade e tarefas resumo); ao editar, ficam gravados. ⚠ laranja = outra disciplina no mesmo local ou equipamento na mesma semana (não é restrição).</span></div>
    <div class="wla-rolagem"><table class="wla-tab if-tab" style="zoom:${zoomWla()}"><thead>${cab}</thead><tbody>${l.map(linha).join("") || `<tr><td colspan="20" class="mudo">Nenhuma atividade liberada com esses filtros.</td></tr>`}</tbody></table></div>
    <div class="wla-rodape"><span class="wla-zoom-mini" title="Zoom da tabela"><button onclick="mudarZoomWla(-1)" aria-label="Diminuir zoom">−</button><button class="pct" onclick="mudarZoomWla(0)" title="Voltar a 100%">${Math.round(zoomWla() * 100)}%</button><button onclick="mudarZoomWla(1)" aria-label="Aumentar zoom">+</button></span></div></div>`;
  return { ...t, acoes: `<button class="bt-sec" onclick="exportarInterf()">📤 Exportar Excel</button>`, html };
}
/** Grava a edição da linha (descrição, fila, eixo, equipamento ou observação) e redesenha mantendo o cursor no campo seguinte. */
async function ifSalvar(el) {
  if (!ehGerente()) return aviso("Só a conta administrativa edita a reunião de interferências.");
  const id = el.dataset.id, k = el.dataset.k, v = el.value.trim(), a = wlaFonte().l.find(x => String(x.id) === String(id)) || {};
  const d = { ...ifDados(id), id_ativ: String(id), nome: a.nome || "", disc: a.disc || "", por: estado.perfil?.nome || "" };
  if (k === "desc" && (!v || v === a.nome)) delete d.desc; else d[k] = k === "desc" || k === "obs" ? v : v.toUpperCase();
  const foco = document.activeElement?.classList?.contains("if-ed") ? { id: document.activeElement.dataset.id, k: document.activeElement.dataset.k } : null;
  const ok = await gravarWlaItens([{ id: "if:" + id, tipo: "config", dados: d, atualizado_em: new Date().toISOString() }], true);
  if (!ok) return;
  const rol = document.querySelector("#conteudo .wla-rolagem"), top = rol?.scrollTop, esq = rol?.scrollLeft;
  desenhar();
  const r2 = document.querySelector("#conteudo .wla-rolagem"); if (r2) { r2.scrollTop = top || 0; r2.scrollLeft = esq || 0; }
  if (foco) document.querySelector(`#conteudo .if-ed[data-id="${CSS.escape(foco.id)}"][data-k="${foco.k}"]`)?.focus();
}
/** Excel da reunião: o que está na tela (mesmos filtros e ordem). */
function exportarInterf() {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda não carregou. Tente de novo em instantes.");
  const S = wlaSemanas(), f = ifF(), sem = f.sem === "" || f.sem == null ? null : +f.sem, { l: todas } = ifLinhas(), conf = ifConflitos(todas, sem), l = ifOrdenar(ifFiltrar(todas, conf));
  const cab = ["Item", "ID", "Disciplina", "Equipamento", "Fila", "Eixo", "Descrição", "Atividade no cronograma", "Início", "Término", ...S.map(s => `${s.rot} (sem ${String(s.n).padStart(2, "0")})`), "Interferências", "Observações da reunião"];
  const linhas = l.map((a, i) => [i + 1, a.id, a.dsc || "", a.equip || "", a.fila || "", a.eixo || "", a.desc || "", a.nome || "", dtWla(a.ini), dtWla(a.fim), ...a.sem.map(x => x ? "X" : ""),
    conf.has(a.id) ? ifTxtConf(conf.get(a.id), S).join("\n") : "", a.obs || ""]);
  const tit = [[`REUNIÃO DE INTERFERÊNCIAS — 6WLA · data de status ${dataBR(wlaStatus())}`], [`Disciplina: ${f.disc || "Todas"} · Semana: ${sem == null ? "S1 a S6" : `${S[sem].rot} (${S[sem].txt})`} · ${l.length} atividades liberadas`], []];
  const ws = XLSX.utils.aoa_to_sheet([...tit, cab, ...linhas]);
  ws["!cols"] = [6, 12, 22, 18, 10, 10, 60, 50, 11, 11, ...S.map(() => 10), 60, 40].map(w => ({ wch: w }));
  ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 3, c: 0 }, e: { r: 3 + linhas.length, c: cab.length - 1 } }) };
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Interferências");
  XLSX.writeFile(wb, `Reuniao_Interferencias_${sem == null ? "S1-S6" : S[sem].rot}_${hoje()}.xlsx`);
}
