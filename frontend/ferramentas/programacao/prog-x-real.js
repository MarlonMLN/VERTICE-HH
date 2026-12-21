// ------------------------------------------------------------------ Prog. x Real (resumo da semana por disciplina e tipo de atividade, como a aba da planilha)


function telaProgReal() {
  const P = semanaDeTrabalho();
  const l = semanasOrdenadas(), i = P ? l.findIndex(x => x.id === P.id) : -1;
  const barra = `<div class="barra-app">
      <button class="bt-ic" title="Semana anterior" onclick="irSemana(-1)" ${i > 0 ? "" : "disabled"}>${ic("esq")}</button>
      <div class="menu"><button class="bt-sec semana-bt" onclick="alternarMenu(this)" ${l.length ? "" : "disabled"}><b>${P ? esc(rotuloSemana(P)) : "Nenhuma programação salva"}</b>${ic("setaBaixo")}</button>
        <div class="menu-lista"><div class="menu-tit">Programações salvas</div>
        ${l.slice().reverse().map(x => `<button class="${x.id === P?.id ? "sel" : ""}" onclick="fecharMenus();trocarSemana('${x.id}')">${esc(rotuloSemana(x))}</button>`).join("")}</div></div>
      <button class="bt-ic" title="Próxima semana" onclick="irSemana(1)" ${i >= 0 && i < l.length - 1 ? "" : "disabled"}>${ic("dir")}</button></div>`;
  const t = { titulo: "Prog. x Real", sub: "Programado e realizado da semana por disciplina e tipo de atividade",
    acoes: P ? `<button class="bt-sec" onclick="pdfProgReal()" title="Abre a impressão: escolha Salvar como PDF para mandar por e-mail">${ic("exportar")}Exportar PDF</button>` : "" };
  if (!P) return { ...t, html: barra + vazio("Nenhuma programação", "Crie ou importe uma programação semanal para ver o resumo.") };
  return { ...t, html: barra + `<div class="pr-rolagem">${tabelaProgReal(P)}</div>` };
}

/** Disciplinas que não aparecem nas curvas S: escolha da conta ("resumoOcultas"); padrão = ANDAIME. */
const OCULTAS_PADRAO = /ANDAIME/;
function discOculta(disc) {
  const o = cfgConta().resumoOcultas || {}, k = normItem(disc);
  return k in o ? !!o[k] : OCULTAS_PADRAO.test(k);
}
// ------------------------------------------------------------------ Resumo da programação (pedido do MARLON, 13/12/2026, imagem aprovada)
// Igual à Semanal, mas no lugar das atividades fica a tarefa resumo N1 de cada disciplina e, embaixo, uma linha por TIPO de
// atividade com a soma do PROG./REAL. de cada dia. É automático: por padrão aparecem os tipos marcados em Configurações › Tipo
// como "Visualizar no resumo" (sem nenhum marcado, aparecem todos); o botão "Resumos visíveis" escolhe quais aparecem.
// Substitui o Prog. x Real antigo (subtotais por disciplina e "Tipos no resumo" por disciplina) em todo lugar: aba Resumo,
// Dashboard › Resumo, PDF e Excel.
const RV_LOCAL = "vertice_resumo_visiveis";
/** Escolha do "Resumos visíveis" (lista de tipos) ou null = padrão. Fica na config da conta; quem só lê guarda neste computador. */
function resumoVisiveisEscolha() {
  const c = cfgConta();
  if (Array.isArray(c.resumoVisiveis) && c.resumoVisiveis.length) return c.resumoVisiveis;
  if (c.resumoVisiveis === null && podeCad()) return null;
  try { const l = JSON.parse(localStorage.getItem(RV_LOCAL) || "null"); return Array.isArray(l) && l.length ? l : null; } catch (e) { return null; }
}
/** Tipos DESMARCADOS no "Resumos visíveis" (os que não aparecem nem que estejam marcados em Configurações › Tipo). */
function resumoOcultosEscolha() {
  const c = cfgConta();
  if (Array.isArray(c.resumoOcultos)) return c.resumoOcultos;
  try { const l = JSON.parse(localStorage.getItem(RV_LOCAL + "_fora") || "null"); return Array.isArray(l) ? l : []; } catch (e) { return []; }
}
function aplicarResumosVisiveis(lista, fora = []) {
  const v = Array.isArray(lista) && lista.length ? lista : null, o = v && Array.isArray(fora) ? fora : [];
  try { v ? localStorage.setItem(RV_LOCAL, JSON.stringify(v)) : localStorage.removeItem(RV_LOCAL); localStorage.setItem(RV_LOCAL + "_fora", JSON.stringify(o)); } catch (e) {}
  if (podeCad()) salvarCadastro("config", "config", { resumoVisiveis: v, resumoOcultos: o }, v ? "Resumos visíveis salvos." : "Resumo voltou ao padrão.");
  else desenhar();
}
/**
 * Tipos marcados "Visualizar no resumo" que valem para quem está vendo. O administrador vendo todas as contas vê os marcados
 * em QUALQUER conta (pedido do MARLON, 14/12/2026: EQUIPAMENTOS - PRÉDIO E CTs não aparecia porque os tipos dele foram
 * marcados na conta do técnico, e o resumo de todas as contas só olhava a lista do administrador).
 */
function marcadosNoResumo() {
  const marc = noResumoTipos();
  if (!(ehAdmin() && contaCad() === TODAS)) return marc;
  const ult = new Map(); // última lista de cada conta
  (estado.dados?.cadastrosWeb || []).forEach(x => {
    if (x.tabela !== "listas" || x.registro_id !== "tipos" || !Array.isArray(x.dados?.noResumo)) return;
    if (!ult.has(x.usuario_id) || msData(x.editado_em) >= msData(ult.get(x.usuario_id).editado_em)) ult.set(x.usuario_id, x);
  });
  if (!marc && !ult.size) return null;
  const l = new Set(marc || []); ult.forEach(x => x.dados.noResumo.forEach(t => l.add(t)));
  return [...l];
}
/**
 * O tipo aparece no resumo? Desmarcado no "Resumos visíveis" → não; marcado lá → sim; senão vale o marcado em
 * Configurações › Tipo (sem nenhuma marcação, todos). Assim um tipo marcado depois em Configurações já aparece sem precisar
 * refazer a escolha do "Resumos visíveis".
 */
function tipoVisivelNoResumo(tipo) {
  const k = normTipoSolto(tipo), esc0 = resumoVisiveisEscolha();
  if (esc0) {
    if (resumoOcultosEscolha().some(t => normTipoSolto(t) === k)) return false;
    if (esc0.some(t => normTipoSolto(t) === k)) return true;
    const marc = marcadosNoResumo();
    return !!(marc && marc.some(t => normTipoSolto(t) === k));
  }
  const marc = marcadosNoResumo();
  return !marc || !marc.length || marc.some(t => normTipoSolto(t) === k);
}
/** Tipos que entram no resumo (Dashboard, Excel): função tipo → sim/não, ou null = todos. */
function tiposNoResumo() {
  const esc0 = resumoVisiveisEscolha(), marc = marcadosNoResumo();
  return esc0 || (marc && marc.length) ? tipoVisivelNoResumo : null;
}
function cfgConta() { try { return cadastrosDe(contaCad(), "config")[0] || {}; } catch (e) { return {}; } }
/** O botão antigo "Tipos no resumo" abre a caixa nova. */
function dialogoTiposResumo() { dialogoResumosVisiveis(); }

/** Disciplina (bloco N1) → tipos (com unidade, PROG./REAL. por dia e nº de atividades) da semana. */
function gruposResumo(P) {
  const L = P.linhas || [], dentro = escopoDisc(L), bl = blocoDasLinhas(L), fd = typeof filtroDiscProg === "function" ? filtroDiscProg() : -1;
  const n = v => Number(v) || 0, blocos = new Map();
  const bloco = b => {
    if (!blocos.has(b)) {
      const o = ordemBlocos()[b], n1 = L.find((l, i) => l.t === "r" && (Number(l.nivel) || 1) === 1 && bl[i] === b);
      blocos.set(b, { b, nome: String(n1?.titulo || o?.nome || "SEM DISCIPLINA").trim().toUpperCase(), cod: n1?.cod || "", sigla: o?.sigla || "RES", tipos: new Map(), natv: 0, ativ: [] });
    }
    return blocos.get(b);
  };
  const idx = [], ls = [];
  L.forEach((l, i) => { if (l.t === "a" && dentro.has(i) && (fd < 0 || bl[i] === fd)) { idx.push(i); ls.push(l); } });
  // _extra (embaixo de resumo FORA DA PROGRAMAÇÃO / EXTRA / HH / ANDAIME) para o PPC da disciplina, igual ao PPC geral.
  const est = estruturar(L);
  refletirTabela(ls).forEach((a, k) => {
    const g = bloco(bl[idx[k]]), cad = tipoUndCadastrados(a.tipo, a.und);
    const tipo = String(cad.tipo || "").trim().toUpperCase() || "SEM TIPO", und = cad.und, key = normTipoSolto(tipo) + "|" + und;
    const x = g.tipos.get(key) || { tipo, und, prog: vazio7().map(() => 0), real: vazio7().map(() => 0), n: 0 };
    for (let d = 0; d < 7; d++) { x.prog[d] += n(a.prog?.[d]); x.real[d] += n(a.real?.[d]); }
    x.n++; g.natv++; g.tipos.set(key, x); g.ativ.push({ ...a, _extra: est[idx[k]]?._extra });
  });
  return [...blocos.values()].sort((a, c) => (a.b < 0 ? 999 : a.b) - (c.b < 0 ? 999 : c.b));
}

function tabelaProgReal(P) {
  const hojeIso = hoje(), ontem = addDias(hojeIso, -1), iso = d => addDias(P.inicio, d);
  const grupos = gruposResumo(P);
  if (!grupos.length) return vazio("Semana sem atividades", "Adicione atividades na programação semanal.");
  const usaDom = grupos.some(g => [...g.tipos.values()].some(x => x.prog[6] || x.real[6]));
  const dias = usaDom ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5];
  const conta = k => iso(dias[k]) <= hojeIso; // dia que já pode ter REAL
  // Percentuais (pedido do MARLON, 13/12/2026): duas casas, sem arredondar para cima (99,87% nunca vira 100%), no máximo 100%,
  // e o que passou num tipo não cobre o que faltou em outro (média do % de cada tipo).
  // 14/12/2026: o acumulado e o total da semana somam o REAL da semana contra o PROG. da semana (REAL ÷ PROG., limitado a
  // 100%), como o PPC 0/100 da semana inteira: fazer a mais num dia cobre o que ficou para trás em outro e nunca baixa a
  // aderência. Antes cada dia era cortado no PROG. do dia (PR #422) e EST. 7,66 prog. / 9,56 real dava 80,34%.
  // O % do dia continua sendo só daquele dia (REAL do dia ÷ PROG. do dia, no máximo 100%).
  const fP = v => v == null ? "" : dec2(Math.floor(v * 100 + 1e-6) / 100) + "%";
  const media = l => l.length ? fP(l.reduce((s, v) => s + v, 0) / l.length) : "";
  const pct = (r, p) => Math.min(r, p) / p * 100;
  const pDiaT = (x, k) => { const d = dias[k]; return x.prog[d] > 0 && (conta(k) || x.real[d] > 0) ? pct(x.real[d], x.prog[d]) : null; };
  const pAcumT = (x, k) => { if (!conta(k) && !(x.real[dias[k]] > 0)) return null; // dia futuro sem REAL: em branco
    const ds = dias.slice(0, k + 1), sp = ds.reduce((s, d) => s + x.prog[d], 0); return sp > 0 ? pct(ds.reduce((s, d) => s + x.real[d], 0), sp) : null; };
  const pSemT = x => { const sp = dias.reduce((s, d) => s + x.prog[d], 0); return sp > 0 ? pct(dias.reduce((s, d) => s + x.real[d], 0), sp) : null; };
  // PPC e IPC da disciplina (pedido do MARLON, 14/12/2026): mesma regra do PPC geral (semana inteira, atividade 0/100%,
  // sem HH, andaime e extras; IPC com tudo, até hoje), com todas as atividades do bloco, não só os tipos visíveis.
  const indDisc = g => indicadores(g.ativ, diasValidos(P, null), SEMANA_TODA);
  const celInd = (v, tit) => `<td class="rs-num rs-ind" title="${esc(tit)}"><div class="rs-iv">${isFinite(v) ? fP(v * 100) : "—"}</div></td>`;
  const recolhidas = prRecolhidas(), so = l => l.filter(v => v != null);
  // % ACUM. só na tarefa resumo N1, com a fonte do mesmo tamanho dos outros valores (pedido do MARLON, 13/12/2026).
  const rot3 = `<td class="rs-pr"><div>PROG.</div><div class="r">REAL.</div><div class="ac">% ACUM.</div></td>`, rot2 = `<td class="rs-pr"><div>PROG.</div><div class="r">REAL.</div></td>`;
  const cab = `<thead><tr><th class="rs-arv"></th><th class="rs-edt">EDT</th><th class="rs-tipo">TIPO DE ATIVIDADE</th><th class="rs-und">UND</th><th class="rs-far">FAROL</th><th class="rs-pr">DISTRIB.</th>
    ${dias.map(d => `<th class="rs-dia${iso(d) === hojeIso ? " hoje" : ""}"><div>${dataBR(iso(d)).slice(0, 5)}</div><small>${DIAS[d]}</small></th>`).join("")}
    <th class="rs-dia rs-tot"><div>TOTAL</div><small>SEMANA</small></th>
    <th class="rs-dia rs-ind" title="Atividades cumpridas ÷ programadas, semana inteira, 0 ou 100% (sem HH, andaime e extras)"><div>PPC</div><small>DISCIPLINA</small></th>
    <th class="rs-dia rs-ind" title="Soma do REAL ÷ soma do PROG. até hoje (todas as atividades)"><div>IPC</div><small>DISCIPLINA</small></th></tr></thead>`;
  const todosVis = [];
  let corpo = "", nVis = 0;
  for (const g of grupos) {
    const tipos = [...g.tipos.values()].filter(x => tipoVisivelNoResumo(x.tipo)).sort((a, c) => a.tipo.localeCompare(c.tipo, "pt-BR"));
    nVis += tipos.length;
    if (!tipos.length) continue;
    todosVis.push(...tipos);
    const fechado = recolhidas.has(g.nome);
    // % do programado (unidades diferentes não se somam): média do % de cada tipo.
    const pDia = dias.map((d, k) => so(tipos.map(x => pDiaT(x, k)))), pAc = dias.map((d, k) => so(tipos.map(x => pAcumT(x, k))));
    const temProg = dias.map(d => tipos.some(x => x.prog[d] > 0)), pSem = so(tipos.map(pSemT));
    const ind = indDisc(g);
    const pBarra = pSem.length ? pSem.reduce((s, v) => s + v, 0) / pSem.length : 0;
    corpo += `<tr class="rs-n1"><td class="rs-arv"><button class="rs-mm" data-d="${esc(g.nome)}" onclick="alternarPrDisc(this.dataset.d)" title="${fechado ? "Abrir" : "Recolher"}">${fechado ? "+" : "−"}</button></td>
      <td class="rs-edt">${esc(g.cod)}</td><td class="rs-tit" colspan="3"><div class="rs-tit-l"><span class="rs-nome">${esc(g.nome)}</span>
      <span class="rs-dir"><span class="rs-bp"><span class="rs-barra"><i style="width:${pBarra}%"></i></span><b class="rs-pc">${fP(pBarra)}</b></span>
      <span class="rs-qt">${tipos.length} tipo(s) • ${g.natv} atividade(s)</span></span></div></td>${rot3}
      ${dias.map((d, k) => `<td class="rs-num"><div>${temProg[k] ? "100,00%" : ""}</div><div>${media(pDia[k])}</div><div class="ac">${media(pAc[k])}</div></td>`).join("")}
      <td class="rs-num rs-tot"><div>${pSem.length ? "100,00%" : ""}</div><div>${media(pSem)}</div><div class="ac">${media(pSem)}</div></td>
      ${celInd(ind.ppc, ind.programadas ? `${ind.cumpridas} de ${ind.programadas} atividades cumpridas` : "Nada no PPC")}${celInd(ind.ipc, "REAL ÷ PROG. da semana até hoje")}</tr>`;
    if (fechado) continue;
    tipos.forEach((x, t) => {
      const tp = dias.reduce((s, d) => s + x.prog[d], 0), tr = dias.reduce((s, d) => s + x.real[d], 0);
      const pa = dias.filter(d => iso(d) <= ontem).reduce((s, d) => s + x.prog[d], 0), ra = dias.filter(d => iso(d) <= ontem).reduce((s, d) => s + x.real[d], 0);
      const farol = pa <= 0 ? (tp > 0 && tr >= tp ? "ok" : "cinza") : ra >= pa - 1e-9 ? "ok" : ra >= pa * 0.8 ? "atencao" : "ruim";
      const titFarol = { ok: "Em dia", atencao: "Pouco abaixo do programado até ontem", ruim: "Abaixo do programado até ontem", cinza: "Sem programação até ontem" }[farol];
      // Total em vermelho quando o REAL acumulado até hoje está abaixo do PROG. até hoje (14/12/2026).
      const tAteHoje = dias.reduce((o, d, k) => conta(k) ? { p: o.p + x.prog[d], r: o.r + x.real[d] } : o, { p: 0, r: 0 });
      corpo += `<tr class="rs-lin"><td class="rs-arv rs-faixa"></td><td class="rs-edt sub">${esc(g.sigla)}-T${String(t + 1).padStart(2, "0")}</td>
        <td class="rs-tipo"><b>${esc(x.tipo)}</b><div class="rs-mini">${x.n} atividade(s) somada(s) • <button class="link" onclick="verAtividadesResumo(${g.b})">ver atividades</button></div></td>
        <td class="rs-und">${esc(x.und)}</td><td class="rs-far"><span class="rs-dot ${farol}" title="${titFarol}"></span></td>${rot2}
        ${dias.map((d, k) => { const pv = x.prog[d], rv = x.real[d], cls = pv > 0 && rv < pv - 1e-9 && (conta(k) || rv > 0) ? "baixo" : "";
          return `<td class="rs-num"><div class="p">${dec2(pv)}</div><div class="r ${cls}">${dec2(rv)}</div></td>`; }).join("")}
        <td class="rs-num rs-tot"><div class="p">${dec2(tp)}</div><div class="r ${tAteHoje.p > 0 && tAteHoje.r < tAteHoje.p - 1e-9 ? "baixo" : ""}">${dec2(tr)}</div></td><td class="rs-ind"></td><td class="rs-ind"></td></tr>`;
    });
  }
  if (!nVis) return vazio("Nenhum resumo visível", `Nenhum tipo desta semana está marcado para aparecer. <button class="link" onclick="dialogoResumosVisiveis()">Escolher os resumos visíveis</button>`);
  const gSem = so(todosVis.map(pSemT));
  corpo += `<tr class="rs-total"><td class="rs-arv"></td><td colspan="4" class="rs-tl">TOTAL DO DIA (% do programado — unidades diferentes não se somam)</td>${rot2}
    ${dias.map((d, k) => `<td class="rs-num"><div>${todosVis.some(x => x.prog[d] > 0) ? "100,00%" : ""}</div><div>${media(so(todosVis.map(x => pDiaT(x, k))))}</div></td>`).join("")}
    <td class="rs-num rs-tot"><div>${gSem.length ? "100,00%" : ""}</div><div>${media(gSem)}</div></td><td class="rs-ind"></td><td class="rs-ind"></td></tr>`;
  return `<table class="rs-tab">${cab}<tbody>${corpo}</tbody></table>`;
}
/** "ver atividades": volta à aba Programação filtrada na disciplina do bloco. */
function verAtividadesResumo(b) { estado.verDisc = b >= 0 ? String(b) : ""; estado.aba = "programacao"; trocarSub("semanal"); }

/** Caixa "Resumos visíveis": Marcar todos + uma caixinha por tipo, separados por disciplina. */
function dialogoResumosVisiveis() {
  const P = semanaDeTrabalho(), grupos = new Map();
  const add = (disc, tipo, und) => { const d = String(disc || "SEM DISCIPLINA").trim().toUpperCase(), k = normTipoSolto(tipo); if (!k) return;
    if (!grupos.has(d)) grupos.set(d, new Map()); const g = grupos.get(d); if (!g.has(k)) g.set(k, { tipo: String(tipo).trim().toUpperCase(), und: und || "" }); };
  if (P) gruposResumo(P).forEach(g => g.tipos.forEach(x => add(g.nome, x.tipo, x.und)));
  // Tipos cadastrados das disciplinas (Configurações › Tipo) entram também, para já deixar escolhido.
  try { const un = unidadesAtuais(tdConta()); Object.entries(porDiscTipos(tdConta())).forEach(([d, l]) => (l || []).forEach(t => { const nome = [...grupos.keys()].find(x => normItem(x) === d || casaBloco(x) === casaBloco(d)) || d; add(nome, t, un[String(t).trim().toLowerCase()]); })); } catch (e) {}
  const lista = []; grupos.forEach((g, d) => g.forEach(x => lista.push({ ...x, d })));
  if (!lista.length) return aviso("Nenhum tipo de atividade nesta semana nem em Configurações › Tipo.");
  const marc = new Set(lista.filter(x => tipoVisivelNoResumo(x.tipo)).map(x => normTipoSolto(x.tipo)));
  const padrao = marcadosNoResumo(), ehPadrao = t => !padrao || !padrao.length || padrao.some(p => normTipoSolto(p) === normTipoSolto(t));
  let html = `<p class="mudo" style="margin-top:0">Por padrão aparecem os tipos marcados em Configurações › Tipo como <b>“Visualizar no resumo”</b>. Marque ou desmarque para escolher o que aparece na área de resumo.</p>
    <label class="rv-ck rv-todos"><input type="checkbox" id="rvTodos" onchange="document.querySelectorAll('.rv-t,.rv-g').forEach(c=>c.checked=this.checked);rvContar()"><b>Marcar todos</b><span id="rvConta" class="rv-cnt"></span></label><div class="rv-lista">`;
  let i = 0;
  grupos.forEach((g, d) => {
    const gi = i;
    html += `<div class="rv-gp"><label class="rv-ck"><input type="checkbox" class="rv-g" data-g="${gi}" onchange="document.querySelectorAll('.rv-t[data-g=\\'${gi}\\']').forEach(c=>c.checked=this.checked);rvContar()"><b>${esc(d)}</b><span class="rv-cnt" data-gc="${gi}"></span></label>`;
    [...g.values()].sort((a, c) => a.tipo.localeCompare(c.tipo, "pt-BR")).forEach(x => {
      html += `<label class="rv-ck rv-sub"><input type="checkbox" class="rv-t" data-g="${gi}" value="${esc(x.tipo)}" ${marc.has(normTipoSolto(x.tipo)) ? "checked" : ""} onchange="rvContar()">${esc(x.tipo)}${x.und ? `<small class="rv-un">${esc(x.und)}</small>` : ""}${ehPadrao(x.tipo) && padrao?.length ? `<span class="rv-pd">padrão</span>` : ""}</label>`;
    });
    html += `</div>`; i++;
  });
  html += `</div>`;
  dialogo("Resumos visíveis", html, [
    { texto: "↺ Voltar ao padrão", acao: () => { aplicarResumosVisiveis(null); } },
    { texto: "Cancelar" },
    { texto: "Aplicar", classe: "primario", acao: () => {
      const cs = [...document.querySelectorAll(".rv-t")], sel = cs.filter(c => c.checked).map(c => c.value), fora = cs.filter(c => !c.checked).map(c => c.value);
      if (!sel.length) { aviso("Marque pelo menos um tipo."); return false; }
      aplicarResumosVisiveis(sel.length === cs.length && !(padrao && padrao.length) ? null : sel, fora);
    } }]);
  setTimeout(rvContar, 0);
}
function rvContar() {
  const cs = [...document.querySelectorAll(".rv-t")], n = cs.filter(c => c.checked).length;
  const t = document.getElementById("rvTodos"); if (t) { t.checked = n === cs.length; t.indeterminate = n > 0 && n < cs.length; }
  const c = document.getElementById("rvConta"); if (c) c.textContent = `${n} de ${cs.length} marcados`;
  document.querySelectorAll(".rv-g").forEach(g => { const l = cs.filter(c => c.dataset.g === g.dataset.g), m = l.filter(c => c.checked).length;
    g.checked = m === l.length; g.indeterminate = m > 0 && m < l.length; const s = document.querySelector(`.rv-cnt[data-gc="${g.dataset.g}"]`); if (s) s.textContent = `${m} de ${l.length}`; });
}
/** Botão do topo: "Resumos visíveis (8 de 10)". */
function botaoResumosVisiveis(P) {
  let n = 0, v = 0; if (P) gruposResumo(P).forEach(g => g.tipos.forEach(x => { n++; if (tipoVisivelNoResumo(x.tipo)) v++; }));
  return `<button class="bt-pri" onclick="dialogoResumosVisiveis()" title="Escolher quais tipos de atividade aparecem no resumo">☰ Resumos visíveis <span class="rs-badge">${v} de ${n}</span> ▾</button>`;
}

/** Aba Resumo da Programação: mesmo topo da Semanal (semana, Disciplina) com o botão Resumos visíveis. */
function abaResumoProg() {
  const P = semanaDeTrabalho(), l = semanasOrdenadas(), i = P ? l.findIndex(x => x.id === P.id) : -1;
  const barra = `${abasProgramacao("resumo")}<div class="barra-sem">
      <h2 class="tit-sem">Resumo da programação</h2>
      <div class="pilula-sem"><button class="pil-seta" title="Programação anterior" onclick="irSemana(-1)" ${i > 0 ? "" : "disabled"}>‹</button>
        <div class="menu"><button class="pil-txt" onclick="alternarMenu(this)" ${l.length ? "" : "disabled"}>${P ? esc(rotuloSemana(P).replace(/\/\d{4}$/, "")) : "Nenhuma programação salva"} ▾</button>
          <div class="menu-lista"><div class="menu-tit">Programações salvas</div>
          ${l.slice().reverse().map(x => `<button class="${x.id === P?.id ? "sel" : ""}" onclick="fecharMenus();trocarSemana('${x.id}')">${esc(rotuloSemana(x))}</button>`).join("")}</div></div>
        <button class="pil-seta" title="Próxima programação" onclick="irSemana(1)" ${i >= 0 && i < l.length - 1 ? "" : "disabled"}>›</button></div>
      ${P ? `<label class="pilula-sem pil-disc">Disciplina: <select onchange="estado.verDisc=this.value;desenhar()"><option value="">Todas</option>${discsDaSemana(P).map(x => `<option value="${x.i}" ${String(estado.verDisc) === String(x.i) ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</select></label>` : ""}
      <span class="espaco"></span>
      ${P ? `${botaoApresProg()}${botaoResumosVisiveis(P)}<div class="menu"><button class="bt-sec" onclick="alternarMenu(this)">Exportar ▾</button><div class="menu-lista">
        <button onclick="fecharMenus();pdfProgReal()">${ic("salvar")}Resumo em PDF</button><button onclick="fecharMenus();baixarExcel()">${ic("salvar")}Programação em Excel (com a aba Prog. x Real)</button></div></div>` : ""}
    </div>`;
  if (!P) return `<div class="tela-prog">${barra}${semanaAbertaCarregando() ? `<div class="cartao vazio">Carregando a programação da semana…</div>` : vazio("Nenhuma programação", "Crie ou importe uma programação semanal para ver o resumo.")}</div>`;
  return `<div class="tela-prog">${barra}<div class="grade-prog rs-grade">${tabelaProgReal(P)}</div></div>`;
}
/** Abas do topo da Programação: Programação | Resumo. */
function abasProgramacao(atual) { return abasPagina([["semanal", "Programação"], ["resumo", "Resumo"], ...DASH_ABAS.map(([k, t]) => ["d_" + k, t])], atual, "trocarSub"); }

/** Disciplinas recolhidas no Prog. x Real (fica guardado neste computador). */
function prRecolhidas() { if (estado.prImprimindo) return new Set(); try { return new Set(JSON.parse(localStorage.getItem("vertice_pr_recolhidas") || "[]")); } catch (e) { return new Set(); } }
function alternarPrDisc(disc) {
  const s = prRecolhidas(); s.has(disc) ? s.delete(disc) : s.add(disc);
  try { localStorage.setItem("vertice_pr_recolhidas", JSON.stringify([...s])); } catch (e) {}
  desenhar();
}

// ------------------------------------------------------------------ Modo apresentação da Programação semanal (pedido do MARLON, 14/12/2026)
// Botão pequeno e discreto na barra: a grade ocupa a tela inteira (sem barra lateral, abas e botões), para reuniões.
// Sai com Esc ou no mesmo botão. Desde 15/12/2026 o botão ⛶ abre a reunião FMDS em lâminas (fmds.js), que começa pela
// Segurança; a grade em tela cheia abre pela lâmina Avanços ("Abrir a grade da programação").
// 15/12/2026 (MARLON): botão azul "Apresentação" com ícone de tela, o mesmo na Semanal, no Resumo e nas abas de indicadores.
function botaoApresProg() {
  // Estilo P6: fica só o ícone de apresentação da barra de ferramentas (pedido do MARLON, 20/12/2026).
  if (typeof temaP6Ativo === "function" && temaP6Ativo()) return "";
  return `<button class="bt-apres-prog" onclick="abrirFMDS()" title="Modo apresentação da reunião FMDS: Segurança, Qualidade, Resumos, PPC/IPC e Gráficos (começa pela Segurança)" aria-label="Modo apresentação">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8v2h3v2H8v-2h3v-2H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v9h16V6H4zm6 1.5 5 3-5 3v-6z"/></svg><span>Apresentação</span></button>`;
}
function apresentarProg() {
  document.body.classList.add("apres-prog");
  document.documentElement.requestFullscreen?.().catch(() => {});
  desenhar(); setTimeout(() => { if (typeof ajustarGrades === "function") ajustarGrades(); }, 150);
}
function sairApresProg() {
  if (!document.body.classList.contains("apres-prog")) return;
  document.body.classList.remove("apres-prog");
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  desenhar(); setTimeout(() => { if (typeof ajustarGrades === "function") ajustarGrades(); }, 150);
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("apres-prog")) sairApresProg(); });
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && document.body.classList.contains("apres-prog")) sairApresProg(); });
