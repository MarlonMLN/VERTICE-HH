// ------------------------------------------------------------------ Produtividade da Programação (pedido do MARLON, 02/12/2026)
/**
 * Tela dentro da Programação que cruza efetivo disponível, efetivo previsto (curvas) e a programação (índices ×
 * ponderação) para dizer, por disciplina e semana, se a programação está dentro, abaixo ou acima da capacidade; registra
 * as justificativas de baixa programação; compara as curvas de quantidade com o realizado e recomenda quanto programar.
 * Abas: Painel gerencial · Capacidade · Atraso e necessidade · Justificativas · Curvas de efetivo · Curvas de quantidade · Configuração.
 * Fórmulas: docs/PRODUTIVIDADE.md (também na aba Configuração).
 */
ICONES.produtiv = `<svg viewBox="0 0 24 24"><path d="M3 20h18"/><path d="M5 16l4-5 4 3 6-8"/><circle cx="19" cy="6" r="1.6"/></svg>`;
MENU.push(["produtiv", "Produtividade"]);
ROTULO_CURTO["Produtividade"] = "Produtiv.";
Object.assign(TELAS, { produtiv: () => telaProdutividade() });
(() => { const p = FERRAMENTAS.find(f => f.k === "programacao"); if (p && !p.telas.includes("produtiv")) p.telas.splice(Math.max(1, p.telas.indexOf("dashboard") + 1), 0, "produtiv"); })();

const PD_ABAS = [["painel", "Painel gerencial"], ["cap", "Capacidade"], ["atraso", "Atraso e necessidade"], ["just", "Justificativas"], ["cefet", "Curvas de efetivo"], ["cqtd", "Curvas de quantidade"], ["cfg", "Configuração e fórmulas"]];
function pdSemanaSel() {
  if (!estado.pdSem) estado.pdSem = segundaDe(hoje());
  return estado.pdSem;
}
function pdSeletorSemana() {
  const s = pdSemanaSel(), ws = new Set([...pdBase().sem.keys()]);
  [-8, -4, -1, 0, 1, 2, 4].forEach(k => ws.add(addDias(segundaDe(hoje()), 7 * k)));
  return `<div class="pd-semana"><button class="bt-ic" onclick="estado.pdSem=addDias(pdSemanaSel(),-7);desenhar()" title="Semana anterior">${ic("esq")}</button>
    <select onchange="estado.pdSem=this.value;desenhar()">${[...ws].sort().map(w => `<option value="${w}" ${w === s ? "selected" : ""}>${pdRotSem(w)} · ${dataBR(w)}${w === segundaDe(hoje()) ? " (atual)" : ""}${pdBase().sem.has(w) ? "" : " · sem programação"}</option>`).join("")}</select>
    <button class="bt-ic" onclick="estado.pdSem=addDias(pdSemanaSel(),7);desenhar()" title="Próxima semana">${ic("dir")}</button></div>`;
}
function telaProdutividade() {
  const a = estado.pdAba || "painel";
  const corpo = { painel: pdAbaPainel, cap: pdAbaCapacidade, atraso: pdAbaAtraso, just: pdAbaJust, cefet: () => pdAbaCurvas("efetivo"), cqtd: () => pdAbaCurvas("quantidade"), cfg: pdAbaCfg }[a] || pdAbaPainel;
  let html; try { html = corpo(); } catch (e) { console.error(e); html = `<div class="cartao erro">Erro ao montar a análise: ${esc(e.message)}</div>`; }
  return { titulo: "Produtividade da Programação", sub: "Efetivo disponível × efetivo previsto × programação (índices e ponderações)",
    html: `${pdAvisoBanco()}${abasPagina(PD_ABAS, a, "pdTrocarAba")}${html}` };
}
function pdTrocarAba(k) { estado.pdAba = k; desenhar(); }

// ---- Capacidade
function pdAbaCapacidade() {
  const s = pdSemanaSel(), ds = pdDisciplinas(), H = pdHHSemana();
  if (!ds.length) return pdSeletorSemana() + vazio("Nada para analisar", "Importe as curvas de efetivo (aba Curvas de efetivo) e programe atividades com índice.");
  const cs = ds.map(d => pdCapacidade(d, s));
  const tot = k => cs.reduce((t, c) => t + (c[k] || 0), 0), totN = k => cs.some(c => c[k] != null) ? cs.reduce((t, c) => t + (c[k] || 0), 0) : null;
  const sel = c => c.st.map(pdSelo).join("");
  const semIdx = cs.reduce((t, c) => t + c.semIdx + c.und, 0);
  const cel = (v, c = 0) => `<td class="n">${pdNum(v, c)}</td>`;
  return `${pdSeletorSemana()}
    <div class="pd-kpis">${pdKpi("Efetivo disponível", pdNum(totN("disp"), 0), "pessoas")}${pdKpi("Efetivo previsto (curva)", pdNum(totN("prev"), 0), "pessoas")}
      ${pdKpi("Efetivo necessário p/ a programação", pdNum(tot("nec"), 1), "pessoas")}${pdKpi("HH disponíveis", pdNum(totN("hhDisp"), 0), "HH")}${pdKpi("HH programadas", pdNum(tot("hhP"), 0), "HH")}
      ${pdKpi("Utilização da capacidade", totN("hhDisp") ? pdPct(tot("hhP") / totN("hhDisp")) : "—", "")}</div>
    <div class="cartao sem-pad"><div class="tabela"><table class="pd-tab"><thead><tr><th>Disciplina</th><th class="n">Efetivo disponível</th><th class="n">Efetivo previsto</th><th class="n">Efetivo necessário</th>
      <th class="n">HH disponíveis</th><th class="n">HH programadas</th><th class="n">HH restrições</th><th class="n">Capacidade produtiva (HH)</th><th class="n">Utilização</th><th class="n">Disponível − programado (HH)</th><th>Situação</th><th class="n">Atividades</th></tr></thead><tbody>
      ${cs.map(c => `<tr class="clicavel" onclick="pdDetalheCap(${ds.indexOf(c.d)})" title="Ver as atividades e a origem de cada número"><td><b>${esc(c.d.nome)}</b></td>
        <td class="n">${pdNum(c.disp, 0)}${c.origemDisp === "cadastro do Efetivo" ? `<small class="mudo" title="Sem dado na curva: colaboradores diretos ativos no cadastro do Efetivo"> cad.</small>` : ""}</td>${cel(c.prev)}${cel(c.nec, 1)}${cel(c.hhDisp)}${cel(c.hhP)}${cel(c.hhRestr || null)}${cel(c.cap)}
        <td class="n"><b>${pdPct(c.util)}</b></td><td class="n ${c.dif != null && c.dif < 0 ? "ruim" : ""}">${pdNum(c.dif, 0)}</td><td>${sel(c) || `<span class="mudo">${c.n ? "sem efetivo informado" : "sem programação"}</span>`}</td>
        <td class="n">${c.n}${c.semIdx + c.und ? `<small class="ruim" title="${c.semIdx} sem índice, ${c.und} com unidade incompatível: HH não calculada"> (${c.semIdx + c.und} s/ HH)</small>` : ""}</td></tr>`).join("")}</tbody></table></div></div>
    <p class="mudo pd-nota">HH por profissional na semana: <b>${num(H, 1)} h</b> (Configuração). HH disponível = efetivo disponível × ${num(H, 1)}; efetivo necessário = HH programadas ÷ ${num(H, 1)}; capacidade produtiva = HH disponível − HH das restrições abertas da semana.
      Dentro da capacidade: utilização entre ${pdCfg().lim.baixo}% e ${pdCfg().lim.alto}%.${semIdx ? ` <b class="ruim">${semIdx} atividade(s) programadas sem HH</b> (sem índice ou com unidade diferente): escolha o índice na coluna ÍNDICE da Programação.` : ""}</p>`;
}
const pdKpi = (rot, v, u) => `<div class="pd-kpi"><span>${esc(rot)}</span><b>${v}</b>${u ? `<small>${esc(u)}</small>` : ""}</div>`;
function pdDetalheCap(k) {
  const d = pdDisciplinas()[k], c = pdCapacidade(d, pdSemanaSel()); if (!c) return;
  const ls = c.linhas.filter(o => somar(o.l.prog) > 0 || somar(o.l.real) > 0);
  dialogo(`${d.nome} · ${pdRotSem(c.iso)}`, `<p class="mudo" style="margin-top:0">Efetivo disponível: <b>${pdNum(c.disp, 0)}</b> (${esc(c.origemDisp || "sem dado")}) · previsto: <b>${pdNum(c.prev, 0)}</b> (curva ${esc(pdCurvaAtiva("efetivo")?.dados?.nome || "—")}${d.serie?.composicao ? ": " + esc(d.serie.composicao.join(" + ")) : ""}) · blocos da Programação: ${esc(d.blocos.map(b => { try { return ordemBlocos()[b].nome; } catch (e) { return b; } }).join(", ") || "nenhum")}</p>
    ${c.restr.length ? `<p>Restrições abertas: ${c.restr.map(j => `${esc(j.dados.motivo)} (${pdNum(Number(j.dados.hh) || 0, 0)} HH)`).join("; ")}</p>` : ""}
    <div class="tabela" style="max-height:52vh"><table class="pd-tab"><thead><tr><th>Atividade</th><th>Tipo</th><th>Und</th><th class="n">Prog.</th><th class="n">Real</th><th>Índice</th><th class="n">Pond.</th><th class="n">HH prog.</th><th class="n">HH real</th></tr></thead><tbody>
    ${ls.map(o => `<tr><td>${esc(o.l.atividade)}</td><td>${esc(o.l.tipo)}</td><td>${esc(o.l.und)}</td><td class="n">${num(somar(o.l.prog), 2)}</td><td class="n">${num(somar(o.l.real), 2)}</td>
      <td>${o.c.ix ? `${esc(o.c.ix.cod)} · ${esc(pdTxtIdx(o.c.ix))}<small class="mudo"> (${esc(o.c.ix.origem)})</small>` : `<span class="ruim">sem índice</span>`}</td><td class="n">${o.c.ix ? pdPct(o.c.ix.pond) : ""}</td>
      <td class="n">${o.c.hhP == null ? (o.c.ix ? `<span class="ruim" title="${esc(o.c.msg)}">⚠ und.</span>` : "—") : num(o.c.hhP, 1)}</td><td class="n">${o.c.hhR == null ? "—" : num(o.c.hhR, 1)}</td></tr>`).join("") || `<tr><td colspan="9" class="mudo">Nenhuma atividade programada nesta semana.</td></tr>`}</tbody></table></div>`, [{ texto: "Fechar" }]);
  document.getElementById("dlg").classList.add("largo");
}

// ---- Atraso e necessidade de programação
function pdAbaAtraso() {
  const s = pdSemanaSel(), cq = pdCurvaAtiva("quantidade"), cfg = pdCfg();
  if (!cq) return pdSeletorSemana() + vazio("Sem curva de quantidade", "Importe a Curva_Plan na aba Curvas de quantidade.");
  const hz = estado.pdHz || cfg.horizonte || 4;
  const porDisc = new Map(); cq.dados.series.forEach(x => { const k = pdNorm(x.disc); (porDisc.get(k) || porDisc.set(k, []).get(k)).push(x); });
  const ds = pdDisciplinas();
  const blocos = [...porDisc.values()].map(cats => {
    const d = ds.find(x => pdMesmaDisc(x.nome, cats[0].disc)) || { nome: cats[0].disc, blocos: pdBlocosDe(cats[0].disc), serie: null };
    if (!veTudo() && !ehAdmin() && !pdPodeDisc(d.nome)) return "";
    const P = pdPlanoDisciplina(d, cats, s, hz);
    const linhasCat = P.ans.map((a, i) => `<tr><td><b>${esc(a.s.cat)}</b><div class="mudo">${esc(a.s.und || "sem unidade")}${a.ix ? ` · ${esc(pdTxtIdx(a.ix))} × ${pdPct(a.ix.pond ?? 1)}` : ` · <span class="ruim">sem índice de referência</span>`}</div></td>
      <td class="n">${num(a.pa, 1)}</td><td class="n">${num(a.ra, 1)}${a.origens.includes("programação") ? `<small class="mudo" title="Inclui o REAL da Programação depois da última semana da planilha"> +prog.</small>` : ""}</td>
      <td class="n ${a.atraso > 0 ? "ruim" : "bom"}"><b>${num(a.atraso, 1)}</b></td><td class="n">${pdPct(a.avanco)}</td><td class="n">${num(Math.max(0, a.total - a.ra), 1)}</td>
      <td class="n">${num(a.prevSem, 1)}</td><td class="n">${num(a.progS, 1)}</td><td class="n"><b>${num(P.linhas[0]?.recomendado[i] ?? a.prevSem, 1)}</b></td><td class="n">${num(P.necRec[i], 1)}</td></tr>`).join("");
    const c0 = P.c0, capQ = P.ans.map(a => a.ix && P.linhas[0]?.capHH != null ? P.linhas[0].capHH / pdHH(1, a.ix, a.s.und).hh : null);
    const frase = P.semIdx ? `Sem índice de referência em alguma categoria: a capacidade em quantidade não é calculável para ela (defina em Curvas de quantidade).`
      : P.deficitHH > 0 ? `Para recuperar o atraso em ${P.semanas.length} semana(s) faltam <b>${num(P.deficitHH, 0)} HH</b>: cerca de <b>${P.adicional} profissional(is) a mais</b> por semana (${num(P.deficitHH, 0)} ÷ (${num(P.H, 1)} h × ${P.semanas.length} semanas)).`
      : P.recuperaEm ? `Com a capacidade ${cfg.futuro === "prev" ? "do efetivo previsto" : "do efetivo disponível atual"}, o atraso é recuperado até <b>${pdRotSem(P.recuperaEm)}</b>.` : "Sem efetivo informado: não dá para dizer se recupera.";
    return `<div class="cartao pd-disc"><h3>${esc(d.nome)} <small class="mudo">capacidade ${pdRotSem(s)}: ${pdNum(P.linhas[0]?.capHH, 0)} HH (${pdNum(P.linhas[0]?.disp, 0)} pessoas)</small></h3><p class="gl-frase">${frase}</p>
      <div class="tabela"><table class="pd-tab"><thead><tr><th>Categoria</th><th class="n">Previsto acum. até ${pdRotSem(addDias(s, -7))}</th><th class="n">Realizado acum.</th><th class="n">Atraso acum.</th><th class="n">% avanço</th><th class="n">Saldo</th>
        <th class="n">Previsto na semana</th><th class="n">Programado na semana</th><th class="n">Recomendado (cabe na capacidade)</th><th class="n">Necessário p/ recuperar em ${P.semanas.length} sem.</th></tr></thead><tbody>${linhasCat}</tbody></table></div>
      <details><summary>Plano semana a semana (${P.semanas.length} semanas) e capacidade em quantidade</summary><div class="tabela"><table class="pd-tab"><thead><tr><th>Semana</th><th class="n">Efetivo</th><th class="n">Capacidade (HH)</th><th class="n">HH p/ manter a curva</th>
        ${P.ans.map(a => `<th class="n">${esc(a.s.cat)}: recomendado</th>`).join("")}</tr></thead><tbody>
        ${P.linhas.map(l => `<tr><td>${pdRotSem(l.w)}</td><td class="n">${pdNum(l.disp, 0)}</td><td class="n">${pdNum(l.capHH, 0)}</td><td class="n ${l.capHH != null && l.hhManter > l.capHH ? "ruim" : ""}">${pdNum(l.hhManter, 0)}</td>${l.recomendado.map((q, i) => `<td class="n">${num(q, 1)}${l.rec[i] ? `<small class="bom"> +${num(l.rec[i], 1)}</small>` : ""}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
        <p class="mudo">Capacidade em quantidade na semana ${pdRotSem(s)} (se toda a HH fosse para a categoria): ${P.ans.map((a, i) => `${esc(a.s.cat)} ${capQ[i] == null ? "—" : num(capQ[i], 1) + " " + esc(a.s.und)}`).join(" · ")}.</p></details></div>`;
  }).join("");
  return `<div class="barra-filtro pd-barra">${pdSeletorSemana()}<label class="sel-tec">Recuperar em <select onchange="estado.pdHz=this.value;desenhar()">${[[2, "2 semanas"], [4, "4 semanas"], [8, "8 semanas"], ["fim", "até o fim da curva"]].map(([v, t]) => `<option value="${v}" ${String(hz) === String(v) ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <span class="mudo">Capacidade futura: ${cfg.futuro === "prev" ? "efetivo previsto na curva" : "efetivo disponível atual mantido"} (Configuração)</span></div>${blocos}
    <p class="mudo pd-nota">Previsto e realizado da curva em uso (${esc(cq.dados.nome)}); depois da última semana com real na planilha, o realizado vem do REAL da Programação das atividades da categoria (disciplina + palavras do TIPO + unidade). Recomendado = previsto da semana + a parte do atraso que cabe na sobra de capacidade (HH disponíveis − HH das restrições − HH para manter a curva), repartida pelo tamanho do atraso de cada categoria.</p>`;
}

// ---- Justificativas
function pdAbaJust() {
  const s = pdSemanaSel(), f = estado.pdJF = estado.pdJF || { disc: "", st: "" }, pode = nivelFerr("programacao") >= 3 && !contaSoLeitura();
  const l = pdJustificativas().filter(j => (!f.disc || pdMesmaDisc(j.disciplina, f.disc)) && (!f.st || j.dados.status === f.st) && (veTudo() || ehAdmin() || pdPodeDisc(j.disciplina)));
  // Semanas abaixo da capacidade sem justificativa (possível falha de planejamento).
  const ds = pdDisciplinas(), faltam = [];
  [...pdBase().sem.keys()].filter(w => w <= s).sort().slice(-8).forEach(w => ds.forEach(d => { const c = pdCapacidade(d, w);
    if (c.st.includes("abaixo") && !pdJustificativas().some(j => j.dados.semana === w && pdMesmaDisc(j.disciplina, d.nome))) faltam.push(c); }));
  const nat = j => PD_NATUREZA[j.dados.natureza] || "—";
  return `<div class="barra-filtro pd-barra"><select onchange="estado.pdJF.disc=this.value;desenhar()"><option value="">Disciplina: todas</option>${ds.map(d => `<option ${f.disc === d.nome ? "selected" : ""}>${esc(d.nome)}</option>`).join("")}</select>
    <select onchange="estado.pdJF.st=this.value;desenhar()">${[["", "Status: todos"], ["Aberta", "Abertas"], ["Resolvida", "Resolvidas"]].map(([v, t]) => `<option value="${v}" ${f.st === v ? "selected" : ""}>${t}</option>`).join("")}</select>
    <span style="flex:1"></span>${pode ? `<button class="bt-pri" onclick="pdDialogoJust()">${ic("mais")}Nova justificativa</button>` : ""}</div>
    ${faltam.length ? `<div class="cartao pd-alertas"><b>Abaixo da capacidade sem justificativa (últimas 8 semanas):</b> ${faltam.map(c => `<button class="pd-chip" ${pode ? `onclick="pdDialogoJust(null,'${esc(c.d.nome)}','${c.iso}')"` : ""}>${esc(c.d.nome)} · ${pdRotSem(c.iso)} · ${pdPct(c.util)}</button>`).join(" ")}
      <p class="mudo" style="margin:6px 0 0">Sem justificativa, a baixa programação conta como possível falha de planejamento.</p></div>` : ""}
    ${l.length ? `<div class="cartao sem-pad"><div class="tabela"><table class="pd-tab"><thead><tr><th>Semana</th><th>Disciplina</th><th>Motivo</th><th>Natureza</th><th>Atividade afetada</th><th>Responsável</th><th class="n">HH impactadas</th><th>Observação</th><th>Status</th></tr></thead><tbody>
      ${l.map(j => `<tr class="${pode && pdPodeDisc(j.disciplina) ? "clicavel" : ""}" ${pode && pdPodeDisc(j.disciplina) ? `onclick="pdDialogoJust('${j.id}')"` : ""}><td>${pdRotSem(j.dados.semana)}</td><td>${esc(j.disciplina)}</td><td><b>${esc(j.dados.motivo)}</b></td><td>${esc(nat(j))}</td><td>${esc(j.dados.atividade || "")}</td>
        <td>${esc(j.dados.responsavel || "")}</td><td class="n">${j.dados.hh ? num(j.dados.hh, 0) : ""}</td><td class="pd-obs">${esc(j.dados.obs || "")}</td><td>${esc(j.dados.status || "Aberta")}</td></tr>`).join("")}</tbody></table></div></div>`
      : vazio("Nenhuma justificativa", "Registre por que uma disciplina programou abaixo da capacidade. As HH impactadas abertas saem da capacidade produtiva da semana.")}`;
}
function pdDialogoJust(id, disc0, sem0) {
  const at = id ? pdItem(id) : null, r = { semana: sem0 || pdSemanaSel(), motivo: PD_MOTIVOS[0][0], natureza: "ext", atividade: "", responsavel: "", obs: "", hh: "", status: "Aberta", ...(at?.dados || {}) };
  const disc = at?.disciplina || disc0 || (pdDisciplinas().find(d => pdPodeDisc(d.nome))?.nome || "");
  const ds = pdDisciplinas().filter(d => pdPodeDisc(d.nome)), ws = [...new Set([...pdBase().sem.keys(), r.semana])].sort();
  const atvs = d => { const dd = ds.find(x => x.nome === d); const x = pdBase().sem.get(r.semana); return dd && x ? x.linhas.filter(o => dd.blocos.includes(o.b)).map(o => o.l.atividade).filter(Boolean) : []; };
  dialogo(at ? "Editar justificativa" : "Nova justificativa", `<div class="duas">
    <label>Disciplina *<select id="pjD">${ds.map(d => `<option ${pdMesmaDisc(d.nome, disc) ? "selected" : ""}>${esc(d.nome)}</option>`).join("")}</select></label>
    <label>Semana *<select id="pjS">${ws.map(w => `<option value="${w}" ${w === r.semana ? "selected" : ""}>${pdRotSem(w)} · ${dataBR(w)}</option>`).join("")}</select></label>
    <label>Motivo *<select id="pjM" onchange="const n=(PD_MOTIVOS.find(m=>m[0]===this.value)||[])[1];if(n)document.getElementById('pjN').value=n">${PD_MOTIVOS.map(([m]) => `<option ${m === r.motivo ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></label>
    <label>Natureza<select id="pjN">${Object.entries(PD_NATUREZA).map(([k, t]) => `<option value="${k}" ${r.natureza === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <label style="grid-column:1/-1">Atividade afetada<input id="pjA" list="pjDlA" value="${esc(r.atividade)}"></label>
    <label>Responsável<input id="pjR" value="${esc(r.responsavel)}"></label><label>HH impactadas (opcional)<input id="pjH" inputmode="decimal" value="${r.hh ? String(r.hh).replace(".", ",") : ""}"></label>
    <label style="grid-column:1/-1">Observação<textarea id="pjO" rows="3">${esc(r.obs)}</textarea></label>
    <label>Status<select id="pjSt">${["Aberta", "Resolvida"].map(x => `<option ${r.status === x ? "selected" : ""}>${x}</option>`).join("")}</select></label></div>
    <datalist id="pjDlA">${[...new Set(atvs(disc))].map(a => `<option value="${esc(a)}">`).join("")}</datalist>
    <p class="mudo">HH impactadas de justificativas abertas saem da capacidade produtiva da disciplina na semana (só preencha se souber o valor).</p>`, [
    ...(at && (ehGerente() || at.autor === meuId()) ? [{ texto: "Excluir", classe: "perigo", acao: () => { pdApagar(at.id); } }] : []),
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const g = k => document.getElementById(k).value.trim(), d = g("pjD");
      if (!d) { aviso("Escolha a disciplina."); return false; }
      if (!pdPodeDisc(d)) { aviso("Essa disciplina não é da sua conta."); return false; }
      const hh = g("pjH") ? pdLerNum(g("pjH")) : null; if (g("pjH") && !(hh >= 0)) { aviso("HH inválida."); return false; }
      pdGravar({ id: at?.id || "j:" + novoId(), tipo: "just", disciplina: d, autor: at?.autor, dados: { ...r, semana: g("pjS"), motivo: g("pjM"), natureza: g("pjN"), atividade: g("pjA"), responsavel: g("pjR"), hh, obs: g("pjO"), status: g("pjSt"),
        por: r.por || estado.perfil?.nome || "", em: new Date().toISOString() } }).then(ok => ok && aviso("Justificativa salva."));
    } }]);
}

// ---- Painel gerencial
function pdAbaPainel() {
  const f = estado.pdPF = estado.pdPF || {}, s = pdSemanaSel(), ds = pdDisciplinas();
  const de = f.de || addDias(s, -7 * 8), ate = f.ate || addDias(s, 7 * 4), ws = pdIntervalo(de, ate);
  const dsel = f.disc ? ds.filter(d => d.nome === f.disc) : ds, tipo = f.tipo || "";
  const tipos = [...new Set([...pdBase().sem.values()].flatMap(x => x.linhas.map(o => o.l.tipo)).filter(Boolean))].sort();
  const caps = ws.map(w => dsel.map(d => pdCapacidade(d, w, tipo)));
  const soma = (k, i) => { const v = caps[i].filter(c => c[k] != null); return v.length ? v.reduce((t, c) => t + c[k], 0) : null; };
  const rot = ws.map(pdRotSem), iS = ws.indexOf(s), cS = iS >= 0 ? caps[iS] : dsel.map(d => pdCapacidade(d, s, tipo));
  const tHHd = cS.reduce((t, c) => t + (c.hhDisp || 0), 0), tHHp = cS.reduce((t, c) => t + c.hhP, 0);
  const just = pdJustificativas().filter(j => j.dados.semana >= de && j.dados.semana <= ate && (!f.disc || pdMesmaDisc(j.disciplina, f.disc)));
  const conta = new Map(); just.forEach(j => { const x = conta.get(j.dados.motivo) || { t: j.dados.motivo, n: 0, hh: 0 }; x.n++; x.hh += Number(j.dados.hh) || 0; conta.set(j.dados.motivo, x); });
  const cq = pdCurvaAtiva("quantidade"), cats = (cq?.dados?.series || []).filter(x => !f.disc || pdMesmaDisc(x.disc, f.disc));
  const ans = cats.map(x => pdAnaliseCategoria(x, s));
  const k0 = Math.min(Number(estado.pdCatP) || 0, Math.max(0, cats.length - 1)), cat = cats[k0];
  let gQ = "";
  if (cat) {
    const a = ans[k0], wsC = ws, ra = []; let acc = Number(cat.ini?.r) || 0;
    const base = pdBase().sem, bs = new Set(pdBlocosDe(cat.disc)), sem = cat.sem || {}, ultR = Object.keys(sem).filter(w => sem[w].r != null).sort().pop() || "";
    Object.keys(sem).concat([...base.keys()]).filter((w, i, l) => l.indexOf(w) === i).sort().forEach(w => {
      let v = sem[w]?.r != null ? Number(sem[w].r) : w <= ultR ? 0 : (w < segundaDe(hoje()) && base.get(w) ? base.get(w).linhas.filter(o => pdCasaCategoria(o, cat, bs)).reduce((t, o) => t + somar(o.l.real), 0) : null);
      if (v != null) acc += v; ra.push([w, v != null ? acc : null]); });
    const mapR = new Map(ra);
    gQ = cartaoGraf(`Quantidade prevista × realizada — ${esc(cat.cat)} (${esc(cat.und || "sem unidade")})`, a ? `Atraso acumulado até ${pdRotSem(addDias(s, -7))}: <b>${num(a.atraso, 1)} ${esc(cat.und)}</b> (${pdPct(a.avanco)} de avanço).` : "",
      `<div class="barra-filtro"><select onchange="estado.pdCatP=this.value;desenhar()">${cats.map((x, k) => `<option value="${k}" ${k === k0 ? "selected" : ""}>${esc(x.disc)} · ${esc(x.cat)}</option>`).join("")}</select></div>` +
      pdGrafLinhas(rot, [{ t: "Previsto acumulado", cor: "#1762FD", v: wsC.map(w => a.prevAte(w)) }, { t: "Realizado acumulado", cor: "#54C2D9", v: wsC.map(w => mapR.get(w) ?? null) }], { unidade: cat.und }));
  }
  const atrasoBars = ans.filter(a => a.atraso > 0).map(a => ({ t: `${a.s.disc} · ${a.s.cat} (${a.s.und})`, n: a.atraso, cor: "#E0413A" }));
  const atrasoHH = ans.filter(a => a.atraso > 0 && a.ix).map(a => ({ t: `${a.s.disc} · ${a.s.cat}`, n: a.atraso * pdHH(1, a.ix, a.s.und).hh, cor: "#E0413A" }));
  const necess = cq ? [...new Set(cats.map(x => pdNorm(x.disc)))].map(k => { const cs = cats.filter(x => pdNorm(x.disc) === k), d = ds.find(x => pdMesmaDisc(x.nome, cs[0].disc)) || { nome: cs[0].disc, blocos: pdBlocosDe(cs[0].disc) }; return pdPlanoDisciplina(d, cs, s, 4); }) : [];
  const opc = (l, v, t) => `<option value="">${t}</option>` + l.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("");
  const filtros = `<div class="barra-filtro pd-barra">${pdSeletorSemana()}<label>De<input type="date" value="${de}" onchange="estado.pdPF.de=segundaDe(this.value);desenhar()"></label><label>Até<input type="date" value="${ate}" onchange="estado.pdPF.ate=segundaDe(this.value);desenhar()"></label>
    <select onchange="estado.pdPF.disc=this.value;desenhar()">${opc(ds.map(d => d.nome), f.disc, "Disciplina: consolidado")}</select><select onchange="estado.pdPF.tipo=this.value;desenhar()">${opc(tipos, tipo, "Tipo de atividade: todos")}</select>
    <span style="flex:1"></span><button class="bt-sec" onclick="pdExportarAnalise()">${ic("salvar")}Exportar análise (Excel)</button></div>`;
  const insuf = cS.filter(c => c.st.includes("insuf")).map(c => c.d.nome), abaixo = cS.filter(c => c.st.includes("abaixo")).map(c => c.d.nome), acima = cS.filter(c => c.st.includes("acima")).map(c => c.d.nome);
  const respostas = `<div class="cartao pd-respostas"><h3>Respostas da semana ${pdRotSem(s)}</h3><ol>
    <li><b>Tenho efetivo suficiente para o que estou programando?</b> ${tHHd ? (tHHp <= tHHd ? `Sim no consolidado: ${num(tHHp, 0)} HH programadas para ${num(tHHd, 0)} HH disponíveis.` : `Não: faltam ${num(tHHp - tHHd, 0)} HH (${num((tHHp - tHHd) / pdHHSemana(), 1)} pessoas).`) : "Sem efetivo disponível informado nesta semana."}${acima.length ? ` Acima da capacidade: ${esc(acima.join(", "))}.` : ""}</li>
    <li><b>Estou programando de acordo com a capacidade?</b> Utilização consolidada ${tHHd ? pdPct(tHHp / tHHd) : "—"} (faixa adequada ${pdCfg().lim.baixo}%–${pdCfg().lim.alto}%).</li>
    <li><b>Qual disciplina está abaixo da capacidade?</b> ${abaixo.length ? esc(abaixo.join(", ")) : "Nenhuma."}</li>
    <li><b>Quanto estou atrasado em relação à curva?</b> ${ans.filter(a => a.atraso > 0).map(a => `${esc(a.s.cat)} ${num(a.atraso, 1)} ${esc(a.s.und)}`).join(" · ") || "Sem atraso nas curvas de quantidade (ou sem curva)."}</li>
    <li><b>Quanto preciso programar na próxima semana?</b> ${necess.flatMap(P => P.ans.map((a, i) => `${esc(a.s.cat)} ${num(P.linhas[0]?.recomendado[i] ?? a.prevSem, 1)} ${esc(a.s.und)}`)).join(" · ") || "—"} (aba Atraso e necessidade).</li>
    <li><b>Tenho capacidade para recuperar o atraso?</b> ${necess.map(P => `${esc(P.d.nome)}: ${P.semIdx ? "sem índice de referência" : P.deficitHH > 0 ? "não em 4 semanas" : P.recuperaEm ? "sim, até " + pdRotSem(P.recuperaEm) : "sem efetivo informado"}`).join(" · ") || "—"}.</li>
    <li><b>Se não, quantos profissionais a mais?</b> ${necess.filter(P => P.adicional > 0).map(P => `${esc(P.d.nome)}: +${P.adicional}`).join(" · ") || "Nenhum adicional calculado."}</li>
    <li><b>Quais restrições impedem a capacidade?</b> ${[...conta.values()].sort((a, b) => b.n - a.n).slice(0, 4).map(x => `${esc(x.t)} (${x.n})`).join(" · ") || "Nenhuma justificativa no período."}${insuf.length ? ` Efetivo abaixo do previsto: ${esc(insuf.join(", "))}.` : ""}</li></ol></div>`;
  return filtros + respostas + `<div class="pd-grade-graf">
    ${cartaoGraf("Efetivo previsto × disponível", f.disc ? esc(f.disc) : "Consolidado (sem os totais agregados)", pdGrafLinhas(rot, [{ t: "Efetivo previsto (curva)", cor: "#1762FD", v: ws.map((_, i) => soma("prev", i)) }, { t: "Efetivo disponível", cor: "#54C2D9", v: ws.map((_, i) => soma("disp", i)) }, { t: "Efetivo necessário p/ a programação", cor: "#F08C1A", v: ws.map((_, i) => soma("nec", i)), tracejado: true }], { unidade: "pessoas" }))}
    ${cartaoGraf("HH disponíveis × HH programadas", tipo ? "Só o tipo " + esc(tipo) : "", pdGrafLinhas(rot, [{ t: "HH disponíveis", cor: "#54C2D9", v: ws.map((_, i) => soma("hhDisp", i)) }, { t: "HH programadas", cor: "#1762FD", v: ws.map((_, i) => soma("hhP", i)) }, { t: "HH realizadas", cor: "#2E9E5B", v: ws.map((_, i) => soma("hhR", i)), tracejado: true }], { unidade: "HH" }))}
    ${cartaoGraf(`Capacidade × utilização — ${pdRotSem(s)}`, "Utilização = HH programadas ÷ HH disponíveis", barrasGL(cS.filter(c => c.util != null).map(c => ({ t: `${c.d.nome} · ${pdPct(c.util)}`, n: c.util * 100, cor: (PD_ST[c.st[0]] || {}).cor })), { total: 0, vazio: "Sem efetivo disponível nesta semana." }))}
    ${gQ || cartaoGraf("Quantidade prevista × realizada", "", `<p class="mudo">Importe a curva de quantidade.</p>`)}
    ${cartaoGraf("Atraso acumulado", atrasoHH.length ? "Em HH equivalentes (quantidade × índice de referência), para comparar disciplinas" : "Na unidade de cada categoria", barrasGL(atrasoHH.length ? atrasoHH : atrasoBars, { total: 0, vazio: "Sem atraso nas curvas." }))}
    ${cartaoGraf("Necessidade de programação — próximas 4 semanas", "Recomendado = previsto + recuperação que cabe na capacidade", necess.length ? `<div class="tabela"><table class="pd-tab"><thead><tr><th>Categoria</th>${(necess[0]?.semanas || []).map(w => `<th class="n">${pdRotSem(w)}</th>`).join("")}</tr></thead><tbody>${necess.flatMap(P => P.ans.map((a, i) => `<tr><td>${esc(a.s.cat)} <small class="mudo">${esc(a.s.und)}</small></td>${P.linhas.map(l => `<td class="n">${num(l.recomendado[i], 1)}</td>`).join("")}</tr>`)).join("")}</tbody></table></div>` : `<p class="mudo">Sem curva de quantidade.</p>`)}
    ${cartaoGraf("Restrições que impactam a produtividade", `${just.length} justificativa(s) no período`, barrasGL([...conta.values()].map(x => ({ t: x.t + (x.hh ? ` · ${num(x.hh, 0)} HH` : ""), n: x.n, cor: "#8E44AD" })), { vazio: "Nenhuma justificativa no período." }))}</div>`;
}
function pdExportarAnalise() {
  if (nivelFerr("programacao") < 2 && !ehGerente()) return aviso("Sua conta não pode baixar.");
  const s = pdSemanaSel(), ds = pdDisciplinas(), ws = pdIntervalo(addDias(s, -7 * 12), addDias(s, 7 * 4));
  const cap = [["SEMANA", "SEGUNDA", "DISCIPLINA", "EFETIVO PREVISTO", "EFETIVO DISPONÍVEL", "ORIGEM DISPONÍVEL", "EFETIVO NECESSÁRIO", "HH DISPONÍVEIS", "HH PROGRAMADAS", "HH REALIZADAS", "HH RESTRIÇÕES", "CAPACIDADE (HH)", "UTILIZAÇÃO", "DIFERENÇA (HH)", "SITUAÇÃO", "ATIVIDADES", "SEM HH"]];
  ws.forEach(w => ds.forEach(d => { const c = pdCapacidade(d, w); cap.push([pdRotSem(w), w, d.nome, c.prev ?? "", c.disp ?? "", c.origemDisp, c.nec, c.hhDisp ?? "", c.hhP, c.hhR, c.hhRestr, c.cap ?? "", c.util ?? "", c.dif ?? "", c.st.map(k => PD_ST[k].t).join(", "), c.n, c.semIdx + c.und]); }));
  const at = [["SEMANA", "DISCIPLINA", "CATEGORIA", "UNIDADE", "PREVISTO ACUM.", "REALIZADO ACUM.", "ATRASO", "% AVANÇO", "PREVISTO SEMANA", "PROGRAMADO SEMANA", "RECOMENDADO", "NECESSÁRIO P/ RECUPERAR (4 SEM.)", "ÍNDICE REF.", "ORIGEM REALIZADO"]];
  const cq = pdCurvaAtiva("quantidade");
  if (cq) [...new Set(cq.dados.series.map(x => pdNorm(x.disc)))].forEach(k => { const cs = cq.dados.series.filter(x => pdNorm(x.disc) === k), d = ds.find(x => pdMesmaDisc(x.nome, cs[0].disc)) || { nome: cs[0].disc, blocos: pdBlocosDe(cs[0].disc) }, P = pdPlanoDisciplina(d, cs, s, 4);
    P.ans.forEach((a, i) => at.push([pdRotSem(s), a.s.disc, a.s.cat, a.s.und, a.pa, a.ra, a.atraso, a.avanco ?? "", a.prevSem, a.progS, P.linhas[0]?.recomendado[i] ?? "", P.necRec[i], a.ix ? pdTxtIdx(a.ix) : "", a.origens.join(" + ")])); });
  const js = [["SEMANA", "DISCIPLINA", "MOTIVO", "NATUREZA", "ATIVIDADE", "RESPONSÁVEL", "HH IMPACTADAS", "OBSERVAÇÃO", "STATUS"], ...pdJustificativas().map(j => [pdRotSem(j.dados.semana), j.disciplina, j.dados.motivo, PD_NATUREZA[j.dados.natureza] || "", j.dados.atividade, j.dados.responsavel, j.dados.hh ?? "", j.dados.obs, j.dados.status])];
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda está carregando.");
  const wb = XLSX.utils.book_new(); [["Capacidade", cap], ["Atraso e necessidade", at], ["Justificativas", js]].forEach(([n, a]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a), n));
  XLSX.writeFile(wb, `Produtividade_Programacao_${hoje()}.xlsx`);
}

// ---- Configuração e fórmulas
function pdAbaCfg() {
  const c = pdCfg(), adm = ehGerente(), dis = adm ? "" : "disabled";
  return `<div class="tela-paleta"><div class="cartao bloco"><h3>Parâmetros da análise</h3><div class="duas">
      <label>HH por profissional na semana<input id="pdcH" inputmode="decimal" value="${c.hhSemana ? String(c.hhSemana).replace(".", ",") : ""}" placeholder="${num(pdHHSemana(), 1)} (jornada × dias)" ${dis}></label>
      <label>Capacidade das semanas futuras<select id="pdcF" ${dis}><option value="disp" ${c.futuro !== "prev" ? "selected" : ""}>Efetivo disponível atual mantido</option><option value="prev" ${c.futuro === "prev" ? "selected" : ""}>Efetivo previsto na curva</option></select></label>
      <label>Abaixo da capacidade: utilização menor que (%)<input id="pdcB" inputmode="decimal" value="${c.lim.baixo}" ${dis}></label>
      <label>Acima da capacidade: utilização maior que (%)<input id="pdcA" inputmode="decimal" value="${c.lim.alto}" ${dis}></label>
      <label>Horizonte padrão para recuperar (semanas)<input id="pdcZ" inputmode="numeric" value="${c.horizonte || 4}" ${dis}></label></div>
      ${adm ? `<div style="margin-top:10px"><button class="primario" onclick="pdSalvarCfg()">Salvar</button></div>` : `<p class="mudo">Só o administrador altera.</p>`}</div>
    <div class="cartao bloco"><h3>Fórmulas (rastreáveis)</h3><ol class="pd-formulas">
      <li><b>HH da atividade</b> = quantidade × índice × ponderação (índice em HH por unidade) · quantidade ÷ índice × ponderação (unidade por HH). Unidade da atividade diferente da do índice: não calcula. Atividade em %: não calcula.</li>
      <li><b>HH disponíveis</b> = efetivo disponível × HH por profissional na semana (${num(pdHHSemana(), 1)} h). Efetivo disponível = REAL da curva; sem dado na curva, na semana atual e nas futuras, os colaboradores diretos ativos do cadastro do Efetivo.</li>
      <li><b>HH previstas</b> = efetivo previsto na curva × HH por profissional.</li>
      <li><b>Efetivo necessário</b> = HH programadas ÷ HH por profissional.</li>
      <li><b>Capacidade produtiva</b> = HH disponíveis − HH impactadas das justificativas abertas da semana.</li>
      <li><b>Utilização</b> = HH programadas ÷ HH disponíveis. Abaixo &lt; ${c.lim.baixo}% · dentro · acima &gt; ${c.lim.alto}%. Efetivo insuficiente: disponível &lt; 95% do previsto. Efetivo ocioso: utilização abaixo da faixa. Incompatível: efetivo necessário maior que o disponível e que o previsto.</li>
      <li><b>Previsto acumulado</b> = acumulado antes de 2026 + soma do previsto semanal da curva até a semana anterior.</li>
      <li><b>Realizado acumulado</b> = acumulado anterior + real semanal da curva; depois da última semana com real na planilha, o REAL da Programação das atividades da categoria (disciplina, palavras do TIPO e unidade).</li>
      <li><b>Atraso acumulado</b> = previsto acumulado − realizado acumulado. <b>% avanço</b> = realizado acumulado ÷ total previsto.</li>
      <li><b>Necessário para recuperar</b> em N semanas = previsto da semana + atraso × (previsto da semana ÷ previsto das N semanas).</li>
      <li><b>Recomendado</b> (semana a semana) = previsto da semana + recuperação, onde a recuperação usa só a sobra de capacidade (capacidade − HH para manter a curva), repartida pelo atraso em HH de cada categoria.</li>
      <li><b>Déficit e efetivo adicional</b> = HH que faltam para recuperar tudo no horizonte (e para manter a curva); adicional = déficit ÷ (HH por profissional × semanas do horizonte), arredondado para cima.</li></ol>
      <p class="mudo">Documento completo: docs/PRODUTIVIDADE.md no repositório. Nenhum valor ausente é estimado: sem dado, a tela mostra "—".</p></div></div>`;
}
function pdSalvarCfg() {
  const n = id => pdLerNum(document.getElementById(id).value);
  const b = n("pdcB"), a = n("pdcA"); if (!(b > 0 && a > b)) return aviso("Os limites precisam ser números, com o de cima maior que o de baixo.");
  pdGravar({ id: "cfg", tipo: "cfg", disciplina: "", dados: { ...(pdItem("cfg")?.dados || {}), hhSemana: n("pdcH") || null, futuro: document.getElementById("pdcF").value, lim: { baixo: b, alto: a }, horizonte: Math.max(1, Math.round(n("pdcZ") || 4)) } })
    .then(ok => ok && aviso("Configuração salva."));
}
