// ------------------------------------------------------------------ Mobilização do efetivo (pedido do MARLON, 09/12/2026)
/**
 * Tela "Mobilização" do Mapa de Efetivo, montada pela planilha de mobilização da obra (a "MOBILIZAÇÃO PROJETO …" .xlsm/.xlsx).
 * A planilha é lida direto, sem mudar nada nela:
 *  - aba de resumo (colunas FUNÇÃO, TIPO MO, os status, QTDE APROV PU/HH, EFETIVO REAL PU/HH, QTDE GERAL REAL):
 *    previsto (aprovado) × real por função, igual ao DASHBOARD EXECUTIVO da planilha;
 *  - abas MOD e MOI (VAGA, FUNÇÃO, CHAPA, NOME, STATUS): fase de cada pessoa (mobilizado, treinamento, aguardando
 *    crachá, prospecção) e as vagas A CONTRATAR (linhas sem nome);
 *  - aba EFETIVO_CONSOLIDADO (MATR., NOME, FUNÇÃO, STATUS, ALOCAÇÃO): o efetivo real com a situação no site e PU/HH;
 *  - aba RESUMO MOB: previsão de mobilização por disciplina e data.
 * O resumo vai para a tabela ef_itens (id "mob", tipo "config") e as pessoas entram no efetivo do mapa (tipo "pessoa"),
 * guardando supervisor, encarregado, engenheiro e área de quem já estava lá. CPF e salário NÃO são gravados.
 */
const MOB_ID = "mob", MOB_SO_LISTA = "Só na lista MOD/MOI";
const mobCfg = () => (estado.dados?.ef || []).find(x => x.id === MOB_ID)?.dados || null;
const mobN = x => String(x ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
const mobNum = x => { const n = Number(String(x ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const mobMat = x => { const s = String(x ?? "").trim().replace(/\.0+$/, ""); return /^\d+$/.test(s) ? String(Number(s)) : s; };
/** Fases da mobilização (status das abas MOD/MOI), na ordem do funil. */
const MOB_FASES = [["A CONTRATAR", "A contratar", "#B8C2CC"], ["PROSPECCAO", "Prospecção", "#8D6E63"], ["EM PROCESSO", "Em processo", "#7B3FC4"],
  ["AGUARDANDO CRACHA", "Aguardando crachá", "#F08C1A"], ["TREINAMENTO", "Treinamento", "#00A3B4"], ["MOBILIZADO", "Mobilizado", "#2E9E5B"]];

/** Disciplina pela função (a planilha não tem a coluna): agrupa o efetivo do mapa e o organograma por setor. */
function mobDisciplina(funcao, tipoMo) {
  const f = mobN(funcao);
  if (!f) return "";
  if (/SEGURANCA|ENFERM|MEIO AMBIENTE|SESMT|BOMBEIRO/.test(f)) return "SESMT";
  if (/QUALIDADE|INSPETOR/.test(f)) return "QUALIDADE";
  if (/PLANEJ|APROPRIADOR|APONTADOR|MEDICO|MEDICAO|PROJETISTA|ARQUIVISTA|TOPOGRA|NIVELADOR|CADISTA|DESENHISTA/.test(f)) return "PLANEJAMENTO";
  if (/GUINDAST|GUINDAUTO|RIGGER|SINALEIRO|MUNCK/.test(f)) return "MOVIMENTAÇÃO DE CARGAS";
  if (/MOTORISTA|CARRETEIRO|MASTER DRIVE|TRANSPORT|COMBOIO|AUTOMOTIVO|RETROESCAV|OPERADOR (DE )?(EMPILH|TRATOR|ESCAV|PA |MAQUINA)/.test(f)) return "TRANSPORTE";
  if (/ALMOX|LOGISTICA|MATERIAIS|RECEBIMENTO|COMPRA|COMPRADOR|FERRAMENT|PRESERVACAO|LUBRIFICADOR|MANUTENCAO DE EQUIP/.test(f)) return "LOGÍSTICA";
  if (/ADMINISTR|CONTRATO|SISTEMA|RH\b|RECURSOS HUMANOS|PESSOAL|ZELADOR|VIGIA|SERVICOS GERAIS|COPEIR|LIMPEZA/.test(f)) return "ADMINISTRATIVO";
  if (/GERENTE/.test(f)) return "GERÊNCIA";
  if (/ANDAIME/.test(f)) return "ANDAIME";
  if (/ELETRIC|INSTRUMENT/.test(f)) return "ELÉTRICA";
  if (/ENCANADOR|TUBULAC/.test(f)) return "TUBULAÇÃO";
  if (/CALDEIR/.test(f)) return "CALDEIRARIA";
  if (/ESTRUTURA/.test(f)) return "ESTRUTURAS METÁLICAS";
  if (/SOLDA|LIXADOR/.test(f)) return "SOLDA";
  if (/PINT|JATISTA|LETRISTA/.test(f)) return "PINTURA";
  if (/PEDREIRO|CARPINT|CIVIL|ARMADOR|SERVENTE/.test(f)) return "CIVIL";
  if (/MECANIC|MONTADOR|AJUSTADOR/.test(f)) return "MECÂNICA";
  if (/AJUDANTE/.test(f)) return "APOIO (AJUDANTES)";
  return /MOI/.test(mobN(tipoMo)) ? "ADMINISTRATIVO" : "";
}

/** Linhas de uma aba (no máximo 45 colunas: a aba MOD vai até a coluna XFC). */
function mobLinhas(ws) {
  if (!ws || !ws["!ref"]) return [];
  const r = XLSX.utils.decode_range(ws["!ref"]); r.e.c = Math.min(r.e.c, r.s.c + 45);
  return XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", range: r, blankrows: false });
}
/** Acha a linha de cabeçalho (nas 15 primeiras) que tem todas as colunas pedidas; devolve o índice e o mapa coluna → posição. */
function mobCab(linhas, precisa) {
  for (let i = 0; i < Math.min(15, linhas.length); i++) {
    const col = {}; (linhas[i] || []).forEach((t, j) => { const k = mobN(t); if (k && !(k in col)) col[k] = j; });
    if (precisa.every(p => p in col)) return { i, col };
  }
  return null;
}
const mobCol = (col, ...nomes) => { for (const n of nomes) if (n in col) return col[n]; return -1; };

/** Lê a planilha de mobilização inteira. Devolve null quando não é uma planilha de mobilização. */
function lerMobilizacao(wb, arquivo) {
  const abas = wb.SheetNames.map(nome => ({ nome, l: mobLinhas(wb.Sheets[nome]) }));
  // 1) Resumo por função: previsto × real.
  const funcoes = []; let total = null, status = [];
  for (const a of abas) {
    const c = mobCab(a.l, ["FUNCAO", "TIPO MO", "QTDE APROV PU", "QTDE APROV HH"]); if (!c) continue;
    const C = c.col, iF = C.FUNCAO, iT = C["TIPO MO"], cab = a.l[c.i];
    // Colunas de status: entre TIPO MO e a primeira coluna vazia (AGUARDANDO CRACHA, NO SITE, FÉRIAS…).
    const sts = []; for (let j = iT + 1; j < cab.length && String(cab[j]).trim(); j++) sts.push([j, String(cab[j]).trim()]);
    status = sts.map(s => s[1]);
    for (const l of a.l.slice(c.i + 1)) {
      const f = String(l[iF] ?? "").trim(); if (!f) continue;
      const x = { funcao: f, tipoMo: mobN(l[iT]), st: Object.fromEntries(sts.map(([j, n]) => [n, mobNum(l[j])])),
        aprovPU: mobNum(l[C["QTDE APROV PU"]]), realPU: mobNum(l[mobCol(C, "EFETIVO REAL PU")]),
        aprovHH: mobNum(l[C["QTDE APROV HH"]]), realHH: mobNum(l[mobCol(C, "EFETIVO REAL HH")]), real: mobNum(l[mobCol(C, "QTDE GERAL REAL")]) };
      if (!x.real && !Object.values(x.st).some(Boolean)) x.real = x.realPU + x.realHH;
      if (/^TOTAL/.test(mobN(f))) total = x; else funcoes.push(x);
    }
    break;
  }
  // 2) Abas MOD / MOI: fase de cada pessoa e vagas a contratar.
  const lista = [], vagas = [];
  for (const a of abas) {
    const c = mobCab(a.l, ["VAGA", "FUNCAO", "NOME", "STATUS"]); if (!c) continue;
    const C = c.col, iD = mobCol(C, "DISCIPLINA"), iM = mobCol(C, "CHAPA", "MATRICULA", "MATR."), iP = mobCol(C, "STATUS POSTAGEM");
    for (const l of a.l.slice(c.i + 1)) {
      const f = String(l[C.FUNCAO] ?? "").trim(), nome = String(l[C.NOME] ?? "").trim().replace(/\s+/g, " "), st = mobN(l[C.STATUS]);
      const tipoMo = /MOI/.test(mobN(iD >= 0 ? l[iD] : "") || mobN(a.nome)) ? "MOI" : "MOD";
      if (!nome) { if (f && st) vagas.push({ funcao: f, tipoMo, status: st }); continue; }
      lista.push({ nome, matricula: iM >= 0 ? mobMat(l[iM]) : "", funcao: f, tipoMo, fase: st, site: iP >= 0 ? String(l[iP] ?? "").trim() : "" });
    }
  }
  // 3) Efetivo real (consolidado; sem ele, as abas do RM somadas).
  const rosters = abas.map(a => ({ a, c: mobCab(a.l, ["NOME", "STATUS", "ALOCACAO"]) })).filter(x => x.c && (mobCol(x.c.col, "FUNCAO", "FUNCAO HISTOGRAMA") >= 0));
  const usar = rosters.filter(x => /CONSOLIDADO/.test(mobN(x.a.nome))).length ? rosters.filter(x => /CONSOLIDADO/.test(mobN(x.a.nome))) : rosters;
  const real = [];
  for (const { a, c } of usar) {
    const C = c.col, iM = mobCol(C, "MATR.", "MATR", "CHAPA", "MATRICULA"), iF = mobCol(C, "FUNCAO", "FUNCAO HISTOGRAMA");
    for (const l of a.l.slice(c.i + 1)) {
      const nome = String(l[C.NOME] ?? "").trim().replace(/\s+/g, " "); if (!nome) continue;
      real.push({ nome, matricula: iM >= 0 ? mobMat(l[iM]) : "", funcao: String(l[iF] ?? "").trim(), site: String(l[C.STATUS] ?? "").trim(),
        alocacao: mobN(l[C.ALOCACAO]), modalidade: String(l[mobCol(C, "MODALIDADE")] ?? "").trim() });
    }
  }
  if (!funcoes.length && !lista.length && !real.length) return null;
  // 4) Previsão de mobilização (DISCIPLINA × datas).
  let previsao = null;
  for (const a of abas) {
    const c = mobCab(a.l, ["DISCIPLINA"]); if (!c || !/MOB/.test(mobN(a.nome))) continue;
    const cab = a.l[c.i], iD = c.col.DISCIPLINA, cols = [];
    for (let j = iD + 1; j < cab.length; j++) { const t = String(cab[j] ?? "").trim(); if (t && !/^TOTAL/.test(mobN(t))) cols.push([j, t.replace(/^(\d\d\/\d\d\/\d{4})\d+$/, "$1")]); }
    const linhas = a.l.slice(c.i + 1).filter(l => String(l[iD] ?? "").trim() && !/^TOTAL/.test(mobN(l[iD])))
      .map(l => ({ disc: String(l[iD]).trim(), n: cols.map(([j]) => mobNum(l[j])) }));
    if (cols.length && linhas.length) previsao = { datas: cols.map(x => x[1]), linhas };
    break;
  }
  // 5) Data da atualização escrita no painel da planilha ("Atualização: 08/12/2026 09:54").
  let atualizada = "";
  for (const a of abas.slice(0, 4)) for (const l of a.l.slice(0, 8)) for (const v of l) { const m = /ATUALIZA\w*\s*:?\s*(.+)/i.exec(mobN(v)); if (m && !atualizada) atualizada = m[1].trim(); }
  // Pessoas: o efetivo real, com a fase da lista MOD/MOI; quem só está na lista MOD/MOI entra também.
  const tipoDaFuncao = new Map(funcoes.map(x => [mobN(x.funcao), x.tipoMo]));
  const chave = p => p.matricula ? "m:" + p.matricula : "n:" + mobN(p.nome);
  const porChave = new Map(), porNome = new Map();
  const juntar = p => {
    const ant = porChave.get(chave(p)) || porNome.get(mobN(p.nome));
    if (!ant) { const x = { ...p }; porChave.set(chave(p), x); porNome.set(mobN(p.nome), x); return; }
    for (const [c, v] of Object.entries(p)) if (v && !ant[c]) ant[c] = v; // repetido: vale a primeira linha, completando o que estiver vazio
  };
  real.forEach(p => { p.noReal = true; juntar(p); });
  lista.forEach(p => { const ant = porChave.get(chave(p)) || porNome.get(mobN(p.nome));
    if (ant) { ant.fase = p.fase; ant.tipoMo = p.tipoMo; if (!ant.matricula && p.matricula) ant.matricula = p.matricula; if (!ant.funcao) ant.funcao = p.funcao; if (!ant.site && p.site) ant.site = p.site; }
    else juntar(p); });
  const pessoas = [...new Set(porChave.values())].map(p => {
    const tipoMo = p.tipoMo || tipoDaFuncao.get(mobN(p.funcao)) || "";
    const site = /^NAO LOCALIZADO$/.test(mobN(p.site)) ? "" : p.site;
    // Quem está só nas listas MOD/MOI (fora do efetivo real) entra no mapa, mas fora do efetivo ativo.
    const soLista = real.length > 0 && !p.noReal;
    return { nome: p.nome, matricula: p.matricula, funcao: p.funcao, tipo: tipoMo, disciplina: mobDisciplina(p.funcao, tipoMo), statusRh: soLista ? MOB_SO_LISTA : site,
      mobilizacao: p.fase ? (MOB_FASES.find(f => f[0] === mobN(p.fase))?.[1] || p.fase) : (site ? "Mobilizado" : ""), alocacao: p.alocacao || "", observacoes: p.modalidade || "",
      ativo: /DESLIG|DEMIT|DEMISS/.test(mobN(site)) ? 0 : 1 };
  });
  return { arquivo, atualizada, importada: new Date().toISOString(), status, funcoes, total, vagas, previsao,
    fases: Object.fromEntries(MOB_FASES.map(([k]) => [k, lista.filter(p => mobN(p.fase) === k).length + vagas.filter(v => v.status === k).length])),
    nLista: lista.length, nReal: real.length, pessoas };
}

function importarMobilizacao() {
  if (!efmPode()) return aviso("Sua conta só visualiza o Mapa de Efetivo.");
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o leitor de Excel (sem internet?).");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsm,.xlsx,.xls,.xlsb";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    aviso("Lendo a planilha de mobilização…");
    try {
      await new Promise(r => setTimeout(r, 30));
      const M = lerMobilizacao(XLSX.read(await f.arrayBuffer(), { type: "array", dense: true }), f.name);
      if (!M) return aviso("Não achei as abas da mobilização (FUNÇÃO / TIPO MO / QTDE APROV PU, ou VAGA / FUNÇÃO / NOME / STATUS).");
      mobConfirmar(M);
    } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}
function mobConfirmar(M) {
  const tem = efmPessoas().length, prev = M.total ? M.total.aprovPU + M.total.aprovHH : M.funcoes.reduce((s, x) => s + x.aprovPU + x.aprovHH, 0);
  const realT = M.total?.real || M.funcoes.reduce((s, x) => s + x.real, 0);
  dialogo("Importar a planilha de mobilização", `<p style="margin-top:0">Arquivo <b>${esc(M.arquivo)}</b>${M.atualizada ? ` (atualizada em ${esc(M.atualizada)})` : ""}:</p>
    <ul style="margin:0 0 10px 18px;padding:0;line-height:1.6"><li><b>${M.funcoes.length}</b> funções · previsto <b>${numInt(prev)}</b> · real <b>${numInt(realT)}</b></li>
    <li><b>${M.pessoas.length}</b> pessoas para o efetivo do mapa (${M.nReal} no efetivo real, ${M.nLista} nas listas MOD/MOI)</li><li><b>${M.vagas.length}</b> vagas a contratar</li></ul>
    ${tem ? `<label class="chip-filtro"><input type="radio" name="mobModo" value="igual" checked> Deixar o efetivo do mapa igual à planilha: quem continua guarda supervisor, encarregado, engenheiro e área; quem não está mais na planilha sai do mapa</label>
    <label class="chip-filtro"><input type="radio" name="mobModo" value="somar"> Só somar: atualiza quem já está e inclui os novos (ninguém sai)</label>` : ""}
    <p class="mudo" style="font-size:13px">CPF e salários da planilha não são gravados no sistema.</p>`, [
    { texto: "Cancelar" },
    { texto: "Importar", classe: "primario", acao: () => { mobGravar(M, document.querySelector("input[name=mobModo]:checked")?.value || "igual"); } }]);
}
async function mobGravar(M, modo) {
  const P = efmPessoas(), porMat = new Map(P.filter(c => c.matricula).map(c => [mobMat(c.matricula), c])), porNome = new Map(P.map(c => [mobN(c.nome), c]));
  const usados = new Set(); let novos = 0;
  const regs = M.pessoas.map(r => {
    const ant = (r.matricula && porMat.get(r.matricula)) || porNome.get(mobN(r.nome));
    if (ant) usados.add(ant.id); else novos++;
    const d = Object.fromEntries(EFM_CAMPOS.map(([k]) => [k, String(r[k] ?? "").trim()]));
    // Quem já estava guarda a estrutura montada no sistema (supervisor, encarregado, engenheiro, área, turno, observações).
    if (ant) for (const k of ["engenheiro", "coordenador", "supervisor", "encarregado", "area", "turno", "observacoes", "disciplina"]) if (ant[k]) d[k] = ant[k];
    d.ativo = Number(r.ativo ?? 1) !== 0 ? 1 : 0;
    return efmReg(ant?.id || efmId(), d);
  });
  const sair = modo === "igual" ? P.filter(c => !usados.has(c.id)).map(c => c.id) : [];
  const { pessoas, ...resumo } = M;
  if (!(await gravarEfItens([{ id: MOB_ID, tipo: "config", dados: { ...resumo, por: estado.perfil?.nome || estado.perfil?.email || "" }, atualizado_em: new Date().toISOString() }], true))) return;
  if (!(await gravarEfItens(regs, true))) return;
  if (sair.length && !(await efmApagar(sair))) return;
  trocarAba("efmob");
  aviso(`Mobilização importada: ${novos} pessoa(s) nova(s), ${regs.length - novos} atualizada(s)${sair.length ? `, ${sair.length} saíram do mapa` : ""}.`);
}

/** Linhas da tabela por função (filtro MOD/MOI), com as vagas a contratar de cada função. */
function mobTabela(M) {
  const t = estado.mobTipo || "", vag = new Map();
  (M.vagas || []).filter(v => v.status === "A CONTRATAR").forEach(v => vag.set(mobN(v.funcao), (vag.get(mobN(v.funcao)) || 0) + 1));
  return (M.funcoes || []).filter(x => !t || x.tipoMo === t).map(x => ({ ...x, prev: x.aprovPU + x.aprovHH, desvio: x.real - (x.aprovPU + x.aprovHH), contratar: vag.get(mobN(x.funcao)) || 0 }));
}
function telaEfMob() {
  const M = mobCfg(), ed = efmPode();
  const t = { titulo: "Mobilização do efetivo", sub: "Previsto (aprovado) × real por função, fases da mobilização e vagas a contratar, pela planilha de mobilização" };
  const btImp = ed ? `<button class="primario" onclick="importarMobilizacao()">${ic("importar")}Importar planilha de mobilização</button>` : "";
  if (!M) return { ...t, html: avisoFaltaEf() + `<div class="wla-filtros cartao"><span class="espaco"></span>${btImp}</div>` + vazio("Nenhuma planilha de mobilização importada",
    "Clique em <b>Importar planilha de mobilização</b> e escolha o arquivo .xlsm da mobilização (com as abas RESUMO GERAL, MOD, MOI e EFETIVO_CONSOLIDADO). O mapa, o efetivo e o histograma se montam com ele.") };
  const L = mobTabela(M), tipo = estado.mobTipo || "";
  const S = k => L.reduce((s, x) => s + (x[k] || 0), 0);
  const prev = S("prev"), real = S("real"), desv = real - prev, atend = prev ? real / prev : 0;
  const stTot = {}; L.forEach(x => Object.entries(x.st || {}).forEach(([k, v]) => stTot[k] = (stTot[k] || 0) + v));
  const noSite = Object.entries(stTot).filter(([k]) => /NO SITE/.test(mobN(k))).reduce((s, [, v]) => s + v, 0);
  const vagas = (M.vagas || []).filter(v => (!tipo || v.tipoMo === tipo) && v.status === "A CONTRATAR").length;
  const P = efmPessoas().filter(c => !tipo || mobN(c.tipo) === tipo);
  const quando = M.atualizada ? `planilha atualizada em <b>${esc(M.atualizada)}</b>` : "";
  const topo = `<div class="wla-filtros cartao ef-topo"><label>Mão de obra<select onchange="estado.mobTipo=this.value;desenhar()"><option value="">MOD + MOI</option>
      <option value="MOD" ${tipo === "MOD" ? "selected" : ""}>MOD (direta)</option><option value="MOI" ${tipo === "MOI" ? "selected" : ""}>MOI (indireta)</option></select></label>
    <span class="mudo">${esc(M.arquivo || "")}${quando ? " · " + quando : ""} · importada em ${dataBR(String(M.importada || "").slice(0, 10))}${M.por ? " por " + esc(M.por) : ""}</span>
    <span class="espaco"></span><button class="bt-sec" onclick="mobExcel()">${ic("exportar")}Excel</button>${btImp}</div>`;
  const kpis = `<div class="wla-kpis">
    ${kpiWla("Efetivo previsto", numInt(prev), "aprovado (PU + HH)", "#1762FD")}
    ${kpiWla("Efetivo real", numInt(real), `${numInt(S("realPU"))} PU · ${numInt(S("realHH"))} HH`, "#2E9E5B")}
    ${kpiWla("Desvio", (desv > 0 ? "+" : "") + numInt(desv), desv > 0 ? "acima do aprovado" : desv < 0 ? "abaixo do aprovado" : "igual ao aprovado", desv > 0 ? "#E65100" : desv < 0 ? "#C62828" : "#2E9E5B")}
    ${kpiWla("Atendimento", num(atend * 100, 0) + "%", "real ÷ previsto", atend >= 1 ? "#2E9E5B" : "#E65100")}
    ${kpiWla("No site", numInt(noSite), real ? `${num(noSite / real * 100, 0)}% do efetivo real` : "", "#00A3B4")}
    ${kpiWla("A contratar", numInt(vagas), "vagas abertas nas listas MOD/MOI", vagas ? "#C62828" : "#2E9E5B")}</div>`;
  // Fases da mobilização (listas MOD/MOI): conta as pessoas do efetivo do mapa + as vagas.
  const fases = MOB_FASES.map(([k, n, cor]) => ({ t: n, cor, n: k === "A CONTRATAR" ? vagas : (tipo ? P.filter(c => mobN(c.mobilizacao) === mobN(n)).length : (M.fases?.[k] || 0)) }));
  const totF = fases.reduce((s, x) => s + x.n, 0), mob = fases.find(x => x.t === "Mobilizado").n;
  const g1 = cartaoGraf("Em que fase está a mobilização?", totF ? `<b>${numInt(mob)}</b> de ${numInt(totF)} vagas das listas MOD/MOI já estão mobilizadas (${num(mob / totF * 100, 0)}%).` : "", barraPartes(fases),
    "Pela coluna STATUS das abas MOD e MOI; A contratar = linhas sem nome.");
  const sts = Object.entries(stTot).map(([t, n]) => ({ t, n })).sort((a, b) => b.n - a.n);
  const g2 = cartaoGraf("Onde está o efetivo real?", sts[0] ? `<b>${numInt(noSite)}</b> pessoas no site; ${numInt(real - noSite)} em férias, INSS, postagem, treinamento ou filial.` : "", barrasGL(sts, { cor: "#00A3B4", total: real }));
  const faltam = L.filter(x => x.desvio < 0).map(x => ({ t: x.funcao, n: -x.desvio })).sort((a, b) => b.n - a.n);
  const sobram = L.filter(x => x.desvio > 0).map(x => ({ t: x.funcao, n: x.desvio })).sort((a, b) => b.n - a.n);
  const g3 = cartaoGraf("Quais funções estão faltando?", faltam.length ? `Faltam <b>${numInt(faltam.reduce((s, x) => s + x.n, 0))}</b> pessoas em ${faltam.length} funções; a maior falta é <b>${esc(faltam[0].t)}</b> (${faltam[0].n}).` : "Nenhuma função abaixo do aprovado.",
    barrasGL(faltam.slice(0, 10), { cor: "#E0413A", vazio: "Nenhuma função abaixo do aprovado." }));
  const g4 = cartaoGraf("Quais funções passaram do aprovado?", sobram.length ? `<b>${numInt(sobram.reduce((s, x) => s + x.n, 0))}</b> pessoas acima do aprovado em ${sobram.length} funções; a maior é <b>${esc(sobram[0].t)}</b> (+${sobram[0].n}).` : "Nenhuma função acima do aprovado.",
    barrasGL(sobram.slice(0, 10), { cor: "#F08C1A", vazio: "Nenhuma função acima do aprovado." }));
  const pu = [{ t: "PU previsto", n: S("aprovPU"), cor: "#9DB8F5" }, { t: "PU real", n: S("realPU"), cor: "#1762FD" }, { t: "HH previsto", n: S("aprovHH"), cor: "#F5C99B" }, { t: "HH real", n: S("realHH"), cor: "#F08C1A" }];
  const g5 = cartaoGraf("PU ou HH?", `PU: <b>${numInt(S("realPU"))}</b> reais para ${numInt(S("aprovPU"))} aprovados. HH: <b>${numInt(S("realHH"))}</b> reais para ${numInt(S("aprovHH"))} aprovados.`, barrasGL(pu, { total: 0 }));
  let g6 = "";
  if (M.previsao && !tipo) {
    const cores = ["#1762FD", "#2E9E5B", "#F08C1A", "#7B3FC4", "#00A3B4", "#D81B60"];
    const series = M.previsao.linhas.map((l, i) => ({ t: l.disc, cor: cores[i % cores.length] }));
    const cols = M.previsao.datas.map((d, j) => ({ t: d.slice(0, 5), v: M.previsao.linhas.map(l => l.n[j] || 0) }));
    const tt = cols.reduce((s, c) => s + c.v.reduce((a, b) => a + b, 0), 0);
    g6 = cartaoGraf("Quem chega e quando?", `Previsão de mobilização: <b>${numInt(tt)}</b> pessoas em ${cols.length} datas.`, colunasGL(cols, series));
  }
  // Tabela por função, como o RESUMO GERAL da planilha.
  const dif = v => `<td class="c ${v < 0 ? "mob-falta" : v > 0 ? "mob-sobra" : ""}">${v > 0 ? "+" : ""}${numInt(v)}</td>`;
  const farol = x => x.desvio < 0 ? `<span class="ef-selo ruim">Falta ${-x.desvio}</span>` : x.desvio > 0 ? `<span class="ef-selo medio">Acima +${x.desvio}</span>` : `<span class="ef-selo bom">No aprovado</span>`;
  const ord = [...L].sort((a, b) => a.desvio - b.desvio || a.funcao.localeCompare(b.funcao, "pt-BR"));
  const linhas = ord.map(x => `<tr><td><b>${esc(x.funcao)}</b></td><td class="c">${esc(x.tipoMo)}</td><td class="c">${esc(mobDisciplina(x.funcao, x.tipoMo))}</td>
    <td class="c">${num(x.aprovPU, 0)}</td><td class="c">${num(x.realPU, 0)}</td>${dif(x.realPU - x.aprovPU)}<td class="c">${num(x.aprovHH, 0)}</td><td class="c">${num(x.realHH, 0)}</td>${dif(x.realHH - x.aprovHH)}
    <td class="c"><b>${num(x.prev, 0)}</b></td><td class="c"><b>${num(x.real, 0)}</b></td>${dif(x.desvio)}<td class="c">${x.contratar || ""}</td><td class="c">${farol(x)}</td></tr>`).join("");
  const tot = `<tr class="mob-total"><td>TOTAL</td><td></td><td></td><td class="c">${numInt(S("aprovPU"))}</td><td class="c">${numInt(S("realPU"))}</td>${dif(S("realPU") - S("aprovPU"))}<td class="c">${numInt(S("aprovHH"))}</td><td class="c">${numInt(S("realHH"))}</td>${dif(S("realHH") - S("aprovHH"))}
    <td class="c">${numInt(prev)}</td><td class="c">${numInt(real)}</td>${dif(desv)}<td class="c">${vagas || ""}</td><td></td></tr>`;
  const tabela = `<div class="cartao mob-tab-cartao"><h3 style="margin-top:0">Previsto × real por função (${L.length})</h3><div class="mob-rolagem"><table class="wla-tab mob-tab"><thead><tr><th>FUNÇÃO</th><th>TIPO MO</th><th>DISCIPLINA</th>
    <th>APROV. PU</th><th>REAL PU</th><th>DIF. PU</th><th>APROV. HH</th><th>REAL HH</th><th>DIF. HH</th><th>PREVISTO</th><th>REAL</th><th>DESVIO</th><th>A CONTRATAR</th><th>SITUAÇÃO</th></tr></thead>
    <tbody>${linhas}</tbody><tfoot>${tot}</tfoot></table></div></div>`;
  return { ...t, html: avisoFaltaEf() + topo + kpis + `<div class="gl-grade">${g1}${g2}${g3}${g4}${g5}${g6}</div>` + tabela };
}
function mobExcel() {
  const M = mobCfg(); if (!M || typeof XLSX === "undefined") return;
  const L = mobTabela(M);
  const aoa = [["FUNÇÃO", "TIPO MO", "DISCIPLINA", "APROV. PU", "REAL PU", "DIF. PU", "APROV. HH", "REAL HH", "DIF. HH", "PREVISTO", "REAL", "DESVIO", "A CONTRATAR"],
    ...L.map(x => [x.funcao, x.tipoMo, mobDisciplina(x.funcao, x.tipoMo), x.aprovPU, x.realPU, x.realPU - x.aprovPU, x.aprovHH, x.realHH, x.realHH - x.aprovHH, x.prev, x.real, x.desvio, x.contratar])];
  const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = [{ wch: 42 }, { wch: 8 }, { wch: 22 }, ...Array(10).fill({ wch: 11 })];
  XLSX.utils.book_append_sheet(wb, ws, "Mobilização");
  XLSX.writeFile(wb, `Mobilizacao_efetivo${estado.mobTipo ? "_" + estado.mobTipo : ""}.xlsx`);
}
