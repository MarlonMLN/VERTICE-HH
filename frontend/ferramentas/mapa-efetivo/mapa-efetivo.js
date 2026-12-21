// ------------------------------------------------------------------ Mapa de Efetivo (pedido do MARLON, 18/11/2026)
/**
 * Onde está cada equipe em cada dia, com base na programação da semana (encarregado × frente/ativo) e no cadastro do
 * efetivo (colaboradores por encarregado). Segue práticas de grandes montadoras:
 *  - equipe inteira na mesma frente (equipe dividida = alerta);
 *  - amplitude de controle: 1 encarregado para 8 a 12 pessoas (até 15), 1 supervisor para 3 a 6 encarregados;
 *  - pessoal sem frente no dia = ociosidade (custo sem produção);
 *  - histograma programado × disponível por dia e por semana;
 *  - proporção MOD (direto) × MOI (indireto), indireto até ~30%.
 */
const EF_LIM = { encIdeal: 12, encMax: 15, encMin: 4, supMin: 3, supMax: 6, indiretoMax: 0.3 };
const DIAS_LONGO = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
const EF_CORES = ["#1762FD", "#2E9E5B", "#F08C1A", "#7B3FC4", "#00A3B4", "#D81B60", "#8D6E63", "#546E7A"];

const ativoRh = c => Number(c.ativo ?? 1) !== 0 && !/FERIAS|FÉRIAS|AFAST|DESLIG|LICEN|DEMIT|INATIV|ADMISS|EM PROCESSO|INSS|FILIAL|AGUARDANDO|PROSPEC|TREINAMENTO|A CONTRATAR|SO NA LISTA/i.test(normItem(c.statusRh || ""));
const ehIndireto = c => /INDIRET|MOI|APOIO/.test(normItem(c.tipo || ""));
const ehDireto = c => /DIRET|MOD/.test(normItem(c.tipo || "")) && !ehIndireto(c);

/** Equipes do mapa: vêm do efetivo próprio do Mapa de Efetivo (ferramentas/mapa-efetivo/efetivo-mapa.js), não do cadastro da Programação. */
const efListaEquipes = () => efmEquipes();
const resumoFuncoes = l => {
  const m = {}; l.forEach(c => { const f = String(c.funcao || "Sem função").trim(); m[f] = (m[f] || 0) + 1; });
  return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${n} ${f.toLowerCase()}`).join(" · ");
};

/** Linhas da semana com a frente de cada uma (ativo; sem ativo, o resumo de cima). */
function efLinhasSemana(p) {
  if (!p) return [];
  let vis = null; try { vis = new Set(filtrarLinhas(p).map(l => l.id)); } catch (e) {}
  const pilha = [], out = [];
  (p.dados?.linhas || []).forEach(l => {
    if (l.t === "r") { const n = Number(l.nivel) || 1; while (pilha.length && pilha[pilha.length - 1].n >= n) pilha.pop(); pilha.push({ n, t: String(l.titulo || "").trim() }); return; }
    if (l.t !== "a" || (vis && !vis.has(l.id))) return;
    const res = pilha.length ? pilha[pilha.length - 1].t : "";
    out.push({ ...l, frente: String(l.ativo || "").trim() || res || "Frente não informada" });
  });
  return out;
}
/** Mapa de um dia: frentes com as equipes programadas, equipes sem frente e alertas. */
function efMapaDia(p, d, E = efListaEquipes()) {
  const linhas = efLinhasSemana(p).filter(l => Number(l.prog?.[d]) > 0 && (!estado.efDisc || normItem(l.disciplina) === normItem(estado.efDisc)));
  const acharEq = nome => E.eq.find(e => mesmoNome(e.nome, nome));
  const frentes = new Map(), ondeEq = new Map();
  linhas.forEach(l => {
    const enc = String(l.encarregado || "").trim(), e = enc ? acharEq(enc) : null, k = e ? "e:" + e.id : "n:" + normItem(enc || "(sem encarregado)");
    const f = frentes.get(l.frente) || { nome: l.frente, equipes: new Map(), discs: new Set() };
    f.discs.add(l.disciplina || "");
    const x = f.equipes.get(k) || { k, nome: e?.nome || enc || "Sem encarregado", e, sup: e?.sup || l.supervisor || "", atividades: [] };
    x.atividades.push(l.atividade); f.equipes.set(k, x); frentes.set(l.frente, f);
    (ondeEq.get(k) || ondeEq.set(k, new Set()).get(k)).add(l.frente);
  });
  const lista = [...frentes.values()].map(f => {
    const eqs = [...f.equipes.values()].map(x => ({ ...x, n: x.e ? x.e.pessoas.length : 0, dividida: ondeEq.get(x.k).size > 1, frentesEq: [...ondeEq.get(x.k)] }));
    return { ...f, equipes: eqs.sort((a, b) => b.n - a.n), pessoas: eqs.reduce((s, x) => s + (x.dividida ? 0 : x.n), 0), pessoasDiv: eqs.filter(x => x.dividida).reduce((s, x) => s + x.n, 0) };
  }).sort((a, b) => (b.pessoas + b.pessoasDiv) - (a.pessoas + a.pessoasDiv));
  const emFrente = new Set([...ondeEq.keys()].filter(k => k.startsWith("e:")).map(k => k.slice(2)));
  const eqFiltro = E.eq.filter(e => !estado.efDisc || normItem(e.disc).includes(normItem(estado.efDisc)));
  const sem = eqFiltro.filter(e => e.pessoas.length && !emFrente.has(e.id));
  const pessoasFrente = E.eq.filter(e => emFrente.has(e.id)).reduce((s, e) => s + e.pessoas.length, 0);
  const divididas = [...ondeEq.entries()].filter(([k, s]) => s.size > 1 && k.startsWith("e:")).map(([k, s]) => ({ e: E.eq.find(e => "e:" + e.id === k), frentes: [...s] }));
  const semCad = [...ondeEq.keys()].filter(k => k.startsWith("n:")).map(k => k.slice(2));
  return { frentes: lista, sem, pessoasFrente, pessoasSem: sem.reduce((s, e) => s + e.pessoas.length, 0), divididas, semCad, linhas };
}
function efDiaPadrao(p) {
  if (estado.efDia != null) return estado.efDia;
  const i = p ? diaDe(hoje()) - diaDe(p.inicio) : 0;
  return i >= 0 && i <= 6 ? i : 0;
}
function efTrocarDia(d) { estado.efDia = d; desenhar(); }
function efTrocarDisc(v) { estado.efDisc = v; desenhar(); }
function efSemProg() {
  return vazio("Sem programação para montar o mapa", "O Mapa de Efetivo usa a programação semanal (encarregado e ativo/frente de cada atividade) e o cadastro do efetivo (colaboradores de cada encarregado). Crie ou importe a programação da semana na ferramenta Programação.");
}
function efBarraTopo(p, d) {
  const discs = [...new Set(efLinhasSemana(p).map(l => String(l.disciplina || "").trim()).filter(Boolean))].sort();
  return `<div class="wla-filtros cartao ef-topo"><div class="segmentado">${DIAS.map((t, i) => `<button class="${i === d ? "sel" : ""}" onclick="efTrocarDia(${i})">${t}<small>${dataBR(isoDia(diaDe(p.inicio) + i)).slice(0, 5)}</small></button>`).join("")}</div>
    <label>Disciplina<select onchange="efTrocarDisc(this.value)"><option value="">Todas</option>${discs.map(x => `<option ${estado.efDisc === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
    <span class="mudo">Semana ${esc(rotuloSemana(p))}</span></div>`;
}

// ---- Tela 1: Mapa (pedido do MARLON, 20/11/2026: o mapa reflete a lista importada no Mapa de Efetivo, não a programação)
/** Frentes pela coluna ÁREA da lista do mapa: em cada área, as equipes (encarregados) com as pessoas que estão lá. */
function efMapaLista(E = efListaEquipes()) {
  const disc = estado.efDisc ? normItem(estado.efDisc) : "", ok = c => !disc || normItem(c.disciplina) === disc;
  const pessoas = E.ativos.filter(ok), areas = new Map(), ondeEnc = new Map(), semArea = [];
  pessoas.forEach(c => {
    const a = String(c.area || "").trim(); if (!a) { semArea.push(c); return; }
    const k = c.encarregadoId || "sem", f = areas.get(a) || areas.set(a, { nome: a, discs: new Set(), equipes: new Map() }).get(a);
    if (c.disciplina) f.discs.add(c.disciplina);
    const e = E.eq.find(x => x.id === c.encarregadoId);
    const x = f.equipes.get(k) || f.equipes.set(k, { k, nome: e?.nome || "Sem encarregado", e, sup: e?.sup || c.supervisor || "", pessoas: [] }).get(k);
    x.pessoas.push(c);
    if (c.encarregadoId) (ondeEnc.get(k) || ondeEnc.set(k, new Set()).get(k)).add(a);
  });
  const frentes = [...areas.values()].map(f => {
    const eqs = [...f.equipes.values()].map(x => ({ ...x, n: x.pessoas.length, frentesEq: [...(ondeEnc.get(x.k) || [])], dividida: (ondeEnc.get(x.k)?.size || 0) > 1 }));
    eqs.sort((a, b) => (a.k === "sem") - (b.k === "sem") || b.n - a.n);
    return { ...f, equipes: eqs, pessoas: eqs.reduce((s, x) => s + x.n, 0) };
  }).sort((a, b) => b.pessoas - a.pessoas);
  const divididas = [...ondeEnc].filter(([, s]) => s.size > 1).map(([k, s]) => ({ e: E.eq.find(e => e.id === k), frentes: [...s] }));
  const semPorEnc = new Map(); semArea.forEach(c => { const k = c.encarregado || "Sem encarregado"; (semPorEnc.get(k) || semPorEnc.set(k, []).get(k)).push(c); });
  return { frentes, divididas, pessoas, semArea, semPorEnc: [...semPorEnc].sort((a, b) => b[1].length - a[1].length) };
}
function efBarraLista(E) {
  const discs = [...new Set(E.ativos.map(c => String(c.disciplina || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return `<div class="wla-filtros cartao ef-topo"><label>Disciplina<select onchange="efTrocarDisc(this.value)"><option value="">Todas</option>${discs.map(x => `<option ${estado.efDisc === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
    <span class="espaco"></span><button class="bt-sec" onclick="trocarAba('efcad')">✏️ Editar efetivo</button></div>`;
}
function telaEfMapa() {
  const t = { titulo: "Mapa de Efetivo", sub: "Onde está cada pessoa: áreas, encarregados e alertas, pela lista do efetivo do mapa (coluna ÁREA)" };
  const E = efListaEquipes();
  if (!E.cols.length) return { ...t, html: avisoFaltaEf() + vazio("Nenhuma pessoa no efetivo do mapa", "Importe a planilha do efetivo em Efetivo (menu ao lado) › Planilha › Importar. O mapa se monta pela coluna ÁREA de cada pessoa.") };
  const M = efMapaLista(E), ativos = M.pessoas.length, comArea = ativos - M.semArea.length;
  const kpis = `<div class="wla-kpis">
    ${kpiWla("Efetivo ativo", ativos, `${E.fora.length} afastados, em admissão ou inativos`, "#1762FD")}
    ${kpiWla("Com área definida", comArea, ativos ? `${num(comArea / ativos * 100, 0)}% do efetivo ativo` : "", "#2E9E5B")}
    ${kpiWla("Sem área", M.semArea.length, "coluna ÁREA vazia na lista", "#E65100")}
    ${kpiWla("Áreas", M.frentes.length, `${new Set(M.frentes.flatMap(f => f.equipes.filter(x => x.e).map(x => x.k))).size} encarregados nas áreas`, "#7B3FC4")}
    ${kpiWla("Equipes divididas", M.divididas.length, "encarregado com gente em mais de uma área", M.divididas.length ? "#C62828" : "#2E9E5B")}</div>`;
  const cartaoFrente = f => `<div class="cartao ef-frente">
    <div class="ef-frente-cab"><div><h3>${esc(f.nome)}</h3><span class="mudo">${[...f.discs].map(esc).join(" · ")}</span></div>
      <div class="ef-frente-n"><b>${f.pessoas}</b><span>pessoas</span></div></div>
    ${f.equipes.map(x => `<div class="ef-eq ${x.dividida ? "div" : ""} ${!x.e ? "semcad" : ""}">
      <div class="ef-eq-cab"><b>${esc(x.nome)}</b><span class="ef-eq-n">${x.n}</span></div>
      <small>${x.sup ? `Supervisor ${esc(x.sup)} · ` : ""}${esc(resumoFuncoes(x.pessoas))}</small>
      ${x.dividida ? `<small class="ef-alerta">⚠ Equipe dividida: também em ${x.frentesEq.filter(y => y !== f.nome).map(esc).join(", ")}</small>` : ""}</div>`).join("")}</div>`;
  const alertas = [
    ...M.divididas.map(x => `<li><b>${esc(x.e?.nome || "")}</b> tem gente em ${x.frentes.length} áreas (${x.frentes.map(esc).join(", ")}). Boa prática: equipe inteira numa frente só.</li>`),
    ...E.eq.filter(e => e.pessoas.length > EF_LIM.encMax).map(e => `<li><b>${esc(e.nome)}</b> tem ${e.pessoas.length} pessoas (recomendado até ${EF_LIM.encMax} por encarregado).</li>`),
    ...(E.semEquipe.length ? [`<li><b>${E.semEquipe.length}</b> pessoas ativas sem encarregado na lista.</li>`] : [])];
  const lado = `<div class="ef-lado">
    <div class="cartao"><h3>Pessoas sem área</h3>${M.semArea.length ? `<p class="mudo" style="margin-top:0">${M.semArea.length} pessoas com a coluna ÁREA vazia: complete em Efetivo.</p>${M.semPorEnc.map(([n, l]) => `<div class="ef-sem"><b>${esc(n)}</b><span>${l.length}</span><small>${esc(resumoFuncoes(l))}</small></div>`).join("")}` : `<p class="gl-bom" style="margin:0">Todos têm área definida.</p>`}</div>
    <div class="cartao"><h3>Alertas</h3>${alertas.length ? `<ul class="ef-alertas">${alertas.join("")}</ul>` : `<p class="gl-bom" style="margin:0">Nenhum alerta.</p>`}</div></div>`;
  const html = avisoFaltaEf() + efBarraLista(E) + kpis + `<div class="ef-corpo"><div class="ef-frentes">${M.frentes.length ? M.frentes.map(cartaoFrente).join("") : vazio("Ninguém com área definida", "Preencha a coluna ÁREA na lista do efetivo.")}</div>${lado}</div>`;
  return { ...t, html };
}

// ---- Tela 2: Histograma
function telaEfHist() {
  const p = programacaoAtual(), t = { titulo: "Histograma de efetivo", sub: "Pessoas programadas × efetivo disponível, por dia e por semana" };
  if (!p) return { ...t, html: efSemProg() };
  const E = efListaEquipes(), ativos = E.ativos.length, d0 = efDiaPadrao(p);
  // Por dia, empilhado por disciplina (das equipes programadas).
  const dias = DIAS.map((_, d) => efMapaDia(p, d, E));
  const discDe = x => String(x.e?.disc || "").split(",")[0].trim() || "Outras";
  const porDisc = dias.map(M => { const m = {}; const vistos = new Set(); M.frentes.forEach(f => f.equipes.forEach(x => { if (!x.e || vistos.has(x.k)) return; vistos.add(x.k); const k = discDe(x); m[k] = (m[k] || 0) + x.n; })); return m; });
  const discs = [...new Set(porDisc.flatMap(m => Object.keys(m)))].sort((a, b) => porDisc.reduce((s, m) => s + (m[b] || 0), 0) - porDisc.reduce((s, m) => s + (m[a] || 0), 0));
  const series = discs.map((x, i) => ({ t: x, cor: EF_CORES[i % EF_CORES.length] }));
  const cols = DIAS.map((dn, d) => ({ t: dn, sub: dataBR(isoDia(diaDe(p.inicio) + d)).slice(0, 5), v: discs.map(x => porDisc[d][x] || 0), ref: ativos }));
  const tot = d => dias[d].pessoasFrente, pico = Math.max(...DIAS.map((_, d) => tot(d)));
  const g1 = cartaoGraf("Quantas pessoas trabalham em cada dia?",
    `${DIAS[d0]}: <b>${tot(d0)}</b> pessoas em frente de serviço de <b>${ativos}</b> disponíveis (${ativos ? num(tot(d0) / ativos * 100, 0) : 0}%). O pico da semana é de <b>${pico}</b>.`,
    colunasGL(cols, series, { linha: "Efetivo disponível" }), "Cada coluna é um dia; as cores são as disciplinas. Acima da linha tracejada = falta gente; muito abaixo = gente sem frente.");
  // Por semana (programações salvas, mais antigas à esquerda).
  const semanas = programacoes().slice(0, 8).reverse();
  const colsS = semanas.map(q => { const ms = DIAS.map((_, d) => efMapaDia(q, d, E).pessoasFrente); const uteis = ms.slice(0, 5); return { t: (q.semana || nomeSemana(q.inicio)).replace("_", " "), sub: dataBR(q.inicio).slice(0, 5), v: [Math.round(uteis.reduce((s, x) => s + x, 0) / 5)], ref: ativos }; });
  const ult = colsS[colsS.length - 1], ant = colsS[colsS.length - 2];
  const g2 = cartaoGraf("O efetivo em campo está subindo ou caindo?",
    ult ? `Média de <b>${ult.v[0]}</b> pessoas por dia útil nesta semana${ant ? `, ${ult.v[0] >= ant.v[0] ? `<b class="gl-bom">+${ult.v[0] - ant.v[0]}</b>` : `<b class="gl-ruim">${ult.v[0] - ant.v[0]}</b>`} em relação à semana anterior` : ""}.` : "",
    colunasGL(colsS, [{ t: "Média de pessoas em frente (seg a sex)", cor: AZUL }], { linha: "Efetivo disponível hoje" }));
  // Onde está o efetivo (dia escolhido).
  const M = dias[d0];
  const g3 = cartaoGraf(`Onde está o efetivo na ${DIAS_LONGO[d0]}?`, M.frentes[0] ? `A frente com mais gente é <b>${esc(M.frentes[0].nome)}</b>, com ${M.frentes[0].pessoas + M.frentes[0].pessoasDiv} pessoas.` : "Nenhuma frente no dia.",
    barrasGL(M.frentes.map(f => ({ t: f.nome, n: f.pessoas + f.pessoasDiv })).slice(0, 8), { cor: AZUL, total: M.pessoasFrente }));
  // Direto × indireto
  const dir = E.ativos.filter(ehDireto).length, ind = E.ativos.filter(ehIndireto).length, semT = ativos - dir - ind, pInd = (dir + ind) ? ind / (dir + ind) : 0;
  const g4 = cartaoGraf("Direto ou indireto?", `De cada 10 pessoas, <b>${num(pInd * 10, 0)}</b> são indiretas (MOI). ${pInd > EF_LIM.indiretoMax ? `<b class="gl-ruim">Acima da referência de ${EF_LIM.indiretoMax * 100}%.</b>` : `<b class="gl-bom">Dentro da referência (até ${EF_LIM.indiretoMax * 100}%).</b>`}`,
    barraPartes([{ t: "Direto (MOD)", n: dir, cor: AZUL }, { t: "Indireto (MOI)", n: ind, cor: LARANJA }, { t: "Tipo não informado", n: semT, cor: CINZA }]), "Tipo vem do cadastro do colaborador (Efetivo › Colaboradores › Tipo).");
  // Funções
  const fm = {}; E.ativos.forEach(c => { const f = String(c.funcao || "Sem função").trim(); fm[f] = (fm[f] || 0) + 1; });
  const fl = Object.entries(fm).map(([t, n]) => ({ t, n })).sort((a, b) => b.n - a.n);
  const g5 = cartaoGraf("Quais funções temos?", fl[0] ? `A função com mais gente é <b>${esc(fl[0].t)}</b>: ${fl[0].n} de ${ativos}.` : "", barrasGL(fl.slice(0, 8), { cor: "#00A3B4", total: ativos }));
  return { ...t, html: efBarraTopo(p, d0) + `<div class="gl-grade">${g1}${g2}${g3}${g4}${g5}</div>` };
}

// ---- Tela 3: Equipes (amplitude de controle)
function telaEfEquipes() {
  const E = efListaEquipes(), t = { titulo: "Equipes e liderança", sub: "Amplitude de controle: pessoas por encarregado e encarregados por supervisor" };
  if (!E.eq.length) return { ...t, html: vazio("Nenhuma equipe cadastrada", "Cadastre os encarregados e colaboradores em Efetivo, no menu ao lado, ou importe a planilha do efetivo.") };
  const nivel = n => n > EF_LIM.encMax ? ["Acima do recomendado", "ruim"] : n > EF_LIM.encIdeal ? ["Atenção", "medio"] : n < EF_LIM.encMin ? ["Equipe pequena", "medio"] : ["Bom", "bom"];
  const porSup = new Map();
  E.eq.forEach(e => { const k = e.sup || "Sem supervisor"; (porSup.get(k) || porSup.set(k, []).get(k)).push(e); });
  const blocos = [...porSup.entries()].sort((a, b) => b[1].length - a[1].length).map(([sup, l]) => {
    const n = l.length, okS = n >= EF_LIM.supMin && n <= EF_LIM.supMax || sup === "Sem supervisor";
    return `<div class="cartao ef-sup"><div class="ef-frente-cab"><div><h3>${esc(sup)}</h3><span class="mudo">${n} encarregado(s) · ${l.reduce((s, e) => s + e.pessoas.length, 0)} pessoas</span></div>
      ${sup !== "Sem supervisor" ? `<span class="ef-selo ${okS ? "bom" : "medio"}">${okS ? "Amplitude boa" : n > EF_LIM.supMax ? "Muitos encarregados" : "Poucos encarregados"}</span>` : ""}</div>
      <table class="wla-tab ef-tab"><thead><tr><th>Encarregado</th><th>Disciplina</th><th>Pessoas</th><th>Direto / indireto</th><th>Funções</th><th>Avaliação</th></tr></thead><tbody>
      ${l.sort((a, b) => b.pessoas.length - a.pessoas.length).map(e => { const [tx, cl] = nivel(e.pessoas.length), dd = e.pessoas.filter(ehDireto).length, ii = e.pessoas.filter(ehIndireto).length;
        return `<tr><td><b>${esc(e.nome)}</b></td><td>${esc(e.disc)}</td><td><div class="ef-medidor"><i style="width:${Math.min(100, e.pessoas.length / 20 * 100)}%" class="${cl}"></i><span style="left:${EF_LIM.encIdeal / 20 * 100}%"></span></div><b>${e.pessoas.length}</b></td>
          <td>${dd} / ${ii}</td><td><small>${esc(resumoFuncoes(e.pessoas))}</small></td><td><span class="ef-selo ${cl}">${tx}</span></td></tr>`; }).join("")}</tbody></table></div>`;
  }).join("");
  const boas = `<div class="cartao ef-boas"><h3>Boas práticas usadas no mapa</h3><ul>
    <li><b>1 encarregado para 8 a ${EF_LIM.encIdeal} pessoas</b> (até ${EF_LIM.encMax}). Acima disso a supervisão direta e a segurança caem.</li>
    <li><b>1 supervisor para ${EF_LIM.supMin} a ${EF_LIM.supMax} encarregados.</b></li>
    <li><b>Equipe inteira na mesma frente</b>: dividir a equipe tira o encarregado de perto de parte do pessoal.</li>
    <li><b>Ninguém sem frente</b>: equipe sem atividade no dia é custo sem produção; realocar ou registrar o motivo.</li>
    <li><b>Indireto (MOI) até ~${EF_LIM.indiretoMax * 100}%</b> do efetivo.</li></ul></div>`;
  const semEq = E.semEquipe.length ? `<div class="cartao"><h3>Colaboradores ativos sem encarregado (${E.semEquipe.length})</h3><p class="mudo" style="margin-top:0">Ligue cada um a um encarregado em Efetivo (menu ao lado) para aparecer no mapa.</p><p>${E.semEquipe.slice(0, 40).map(c => esc(c.nome)).join(" · ")}${E.semEquipe.length > 40 ? " …" : ""}</p></div>` : "";
  return { ...t, html: `<div class="ef-equipes">${boas}${blocos}${semEq}</div>` };
}
