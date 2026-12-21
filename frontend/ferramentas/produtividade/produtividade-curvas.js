// ------------------------------------------------------------------ Produtividade: curvas de efetivo e de quantidade
/**
 * Importação das curvas a partir das planilhas originais, sem estimar nada: o que não existe fica em branco e vira
 * alerta na prévia, para validar antes de confirmar.
 *  - Histograma de mão de obra (aba HIST_MO): por grupo de MOD, a linha PREV. REPLAN (efetivo previsto), REAL
 *    (efetivo disponível/mobilizado) e PREVISTO LB (linha de base). Semanas pelas datas da linha de cabeçalho.
 *  - Curva_Plan (abas "Curva de quantidade Mecânica", "Curva de quantidade Elétrica", "Curva de Tubulação"): por
 *    categoria, o previsto e o real semanais, com o acumulado anterior a 2026 (colunas dos anos) e conferência com as
 *    linhas "Acum.".
 * Cada importação vira uma versão nova (prod_itens, tipo "curva"); a versão em uso fica na configuração (cfg).
 */
const PD_MAPA_HIST = [
  [/PRE.?MONTAGEM/, "ESTRUTURA METÁLICA"], [/ESTRUTURA/, "ESTRUTURA METÁLICA"], [/EQUIPAMENTO/, "EQUIPAMENTOS"], [/CALDEIR/, "CALDEIRARIA"],
  [/ELETRIC/, "ELÉTRICA"], [/TUBULA/, "TUBULAÇÃO"], [/CIVIL/, "CIVIL"]];
const PD_MAPA_QTD = [
  [/ESTRUTURA/, "ESTRUTURA METÁLICA", "Estrutura metálica", "ESTR", true], [/CALDEIR/, "CALDEIRARIA", "Caldeiraria", "CAL", true], [/EQUIPAMENTO/, "EQUIPAMENTOS", "Equipamentos", "EQUP,EQP,EQUIP", true],
  [/CABO/, "ELÉTRICA", "Cabos", "LANC. DE CABO,LANCAMENTO DE CABO,LANC DE CABO", true], [/LEITO/, "ELÉTRICA", "Leitos", "LEITO,ELETROCALHA", true], [/ELETRODUTO/, "ELÉTRICA", "Eletrodutos", "ELETRODUTO", true],
  [/FABRICA/, "TUBULAÇÃO", "Fabricação", "FAB", true], [/MONTAGEM TUB|MONTAGEM$/, "TUBULAÇÃO", "Montagem", "MONT", true], [/CONSOLIDADO/, "", "Consolidado", "", false]];

const pdIsoDe = d => { if (!(d instanceof Date) || isNaN(d)) return ""; const x = new Date(d.getTime() + 12 * 3600e3); return x.toISOString().slice(0, 10); };
const pdValor = v => typeof v === "number" && isFinite(v) ? v : (typeof v === "string" && /^\s*-?[\d.,]+\s*$/.test(v) ? pdLerNum(v) : null);

// ---- Histograma de mão de obra
function pdLerHistograma(wb, nome) {
  const aba = wb.SheetNames.find(n => /HIST.?MO/i.test(n)) || wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[aba], { header: 1, raw: true, defval: null });
  // Linha das datas (muitas células de data) e, logo abaixo, o número da semana: só as colunas com número de semana valem
  // (as colunas de média do mês, sem número, ficam de fora).
  const di = rows.findIndex((r, i) => i < 30 && r.filter(c => c instanceof Date).length >= 10);
  if (di < 0) return null;
  const cols = [];
  rows[di].forEach((c, j) => { const w = rows[di + 1]?.[j]; if (c instanceof Date && w != null && w !== "") cols.push({ j, iso: segundaDe(addDias(pdIsoDe(c), 1)), rot: String(w) }); });
  const hi = rows.findIndex((r, i) => i < 30 && r.some(c => pdCab(c) === "STATUS") && r.some(c => pdCab(c) === "DESCRICAO"));
  const cab = (rows[hi] || []).map(pdCab), cTipo = cab.indexOf("TIPO"), cDiv = cab.indexOf("DIVISAO"), cDesc = cab.indexOf("DESCRICAO"), cSt = cab.indexOf("STATUS"), cNiv = cDesc >= 0 ? Math.max(0, cTipo - 1) : 1;
  if (cSt < 0 || cDesc < 0) return null;
  // Cada grupo = linhas seguidas com o mesmo tipo, divisão e descrição (PREVISTO LB, PREV. REPLAN, REAL, TENDÊNCIA).
  const grupos = new Map(); let bloco = null;
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i], tipo = pdCab(r[cTipo]), desc = String(r[cDesc] ?? "").trim(), st = pdCab(r[cSt]), niv = String(r[cNiv] ?? "").trim();
    const k = tipo + "|" + pdCab(r[cDiv]) + "|" + pdCab(desc);
    if (!bloco || bloco.k !== k) { bloco = { k, i, tipo, div: String(r[cDiv] ?? "").trim(), desc, niv: "", linhas: {}, fonte: [] }; grupos.set(k + "#" + i, bloco); }
    if (["1", "2"].includes(niv)) bloco.niv = niv;
    const kind = /REPLAN/.test(st) ? "p" : /^REAL/.test(st) ? "d" : /PREVISTO LB/.test(st) ? "lb" : null;
    if (!kind || bloco.linhas[kind]) continue;
    bloco.linhas[kind] = cols.map(c => pdValor(r[c.j])); bloco.fonte.push(`${st.toLowerCase()} linha ${i + 1}`);
  }
  [...grupos.keys()].forEach(k => { const g = grupos.get(k); if (g.tipo !== "MOD" || !g.niv || !g.desc) grupos.delete(k); });
  const alertas = [];
  // Semana de referência: a última com REAL diferente de zero em algum grupo. Depois dela o REAL é futuro (fica em branco).
  let ultReal = -1; grupos.forEach(g => (g.linhas.d || []).forEach((v, k) => { if (v) ultReal = Math.max(ultReal, k); }));
  const out = [];
  grupos.forEach(g => {
    if (!g.linhas.p) return;
    const nd = pdCab(g.desc), m = PD_MAPA_HIST.find(([re]) => re.test(nd));
    let disc = m ? m[1] : g.desc.toUpperCase(), incluir = g.niv === "2" && !!m, agregado = false;
    if (g.niv === "1") { incluir = /MECANICA/.test(nd); agregado = true; disc = /MECANICA/.test(nd) ? "MECÂNICA" : g.desc.toUpperCase(); }
    const d = (g.linhas.d || []).map((v, k) => k > ultReal ? null : v);
    // REAL que zera de vez antes da semana de referência com previsto > 0: lacuna (fica em branco e vai para validação).
    let ultNz = -1; d.forEach((v, k) => { if (v) ultNz = k; });
    const zerou = [];
    d.forEach((v, k) => { if (k > ultNz && k <= ultReal && v === 0 && (g.linhas.p[k] || 0) > 0) { zerou.push(cols[k].rot); d[k] = null; } });
    if (zerou.length && incluir) alertas.push(`${g.desc}: REAL zerado a partir da S${zerou[0]} com previsto maior que zero (${zerou.length} semana(s)). Ficou em branco (sem dado), não zero: confirme.`);
    if (!g.linhas.d && incluir) alertas.push(`${g.desc}: sem linha REAL no histograma; efetivo disponível em branco.`);
    out.push({ grupo: `${g.div} · ${g.desc}`, desc: g.desc, disc, incluir, agregado, fonte: `${aba}: ${g.fonte.join(", ")}`,
      sem: Object.fromEntries(cols.map((c, k) => [c.iso, { p: g.linhas.p[k], d: d[k], lb: g.linhas.lb?.[k] ?? null }])) });
  });
  if (out.some(s => s.agregado && s.incluir)) alertas.push("MECÂNICA (total da MOD mecânica) já inclui Estrutura, Equipamentos, Caldeiraria, Pintura e Andaimes: entra só como referência e não soma no consolidado.");
  const somam = {}; out.filter(s => s.incluir && !s.agregado).forEach(s => { (somam[s.disc] = somam[s.disc] || []).push(s.desc); });
  Object.entries(somam).forEach(([d, l]) => { if (l.length > 1) alertas.push(`${d} = soma de ${l.join(" + ")}.`); });
  if (ultReal >= 0) alertas.push(`Efetivo REAL lido até a semana ${cols[ultReal].rot} (${dataBR(cols[ultReal].iso)}); depois dela o disponível fica em branco.`);
  return { tipoCurva: "efetivo", arquivo: nome, aba, semanas: cols.map(c => c.iso), grupos: out, alertas };
}
/** Junta os grupos marcados por disciplina (soma semana a semana; vazio só quando todos os grupos estão vazios). */
function pdSeriesEfetivo(lido) {
  const m = new Map();
  lido.grupos.filter(g => g.incluir).forEach(g => {
    const k = (g.agregado ? "A|" : "") + pdNorm(g.disc);
    const s = m.get(k) || { disc: g.disc, agregado: g.agregado, composicao: [], fonte: [], sem: {} };
    s.composicao.push(g.desc); s.fonte.push(g.fonte);
    Object.entries(g.sem).forEach(([w, v]) => {
      const a = s.sem[w] || { p: null, d: null, lb: null };
      ["p", "d", "lb"].forEach(c => { if (v[c] != null) a[c] = (a[c] || 0) + v[c]; });
      s.sem[w] = a;
    });
    m.set(k, s);
  });
  return [...m.values()];
}

// ---- Curva_Plan (quantidades)
function pdSemanaDoRotulo(t) { const m = /^S ?(\d{1,2})-(\d{2})$/.exec(String(t || "").trim()); return m ? pdSegundaIso(2000 + Number(m[2]), Number(m[1])) : ""; }
function pdLerCurvaPlan(wb, nome) {
  const series = [], alertas = [];
  wb.SheetNames.filter(n => /CURVA DE (QUANTIDADE|TUBULA)/i.test(pdNorm(n))).forEach(aba => {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[aba], { header: 1, raw: true, defval: null });
    const hi = rows.findIndex(r => r.filter(c => pdSemanaDoRotulo(c)).length >= 10); if (hi < 0) return;
    const cols = []; rows[hi].forEach((c, j) => { const iso = pdSemanaDoRotulo(c); if (iso) cols.push({ j, iso, rot: String(c).trim() }); });
    // Coluna do rótulo: a primeira com texto nas linhas de baixo; colunas antes da primeira semana = anos anteriores (acumulado anterior).
    const cRot = 1, preCols = []; for (let j = cRot + 1; j < cols[0].j; j++) preCols.push(j);
    const nAba = pdNorm(aba), und = /MECANICA/.test(nAba) ? "t" : /ELETRICA/.test(nAba) ? "m" : "";
    const undNota = /MECANICA/.test(nAba) ? "unidade t: as abas de Extratificação da mesma planilha estão em ton" : /ELETRICA/.test(nAba) ? "unidade m (metragem)" : "a planilha não informa a unidade";
    let cat = null;
    for (let i = hi + 1; i < rows.length; i++) {
      const r = rows[i], rot = String(r[cRot] ?? "").trim(), n = pdNorm(rot); if (!rot) continue;
      const acum = /ACUM/.test(n), kind = /^PREV/.test(n) ? "p" : /^REAL/.test(n) ? "r" : null; if (!kind) continue;
      const vals = cols.map(c => pdValor(r[c.j])), pre = preCols.reduce((t, j) => t + (pdValor(r[j]) || 0), 0);
      if (kind === "p" && !acum) {
        const nomeCat = n.replace(/^PREV(ISTO)?\.?\s*-?\s*/, "").replace(/^MONT(AGEM)?\.?\s*(DE\s*)?/, "");
        const m = PD_MAPA_QTD.find(([re]) => re.test(nomeCat) || re.test(n));
        cat = { aba, rotulo: rot, cat: m ? m[2] : rot.replace(/^Prev\.?\s*/i, ""), disc: m ? m[1] : "", palavras: m ? m[3] : "", incluir: m ? m[4] : false, und, undNota,
          ini: { p: pre, r: null }, p: vals, r: null, acP: null, acR: null, fonte: [`${aba}: previsto linha ${i + 1}`] };
        series.push(cat); continue;
      }
      if (!cat) continue;
      if (kind === "p" && acum && !cat.acP) cat.acP = vals;
      else if (kind === "r" && !acum && !cat.r) { cat.r = vals; cat.ini.r = pre; cat.fonte.push(`real linha ${i + 1}`); }
      else if (kind === "r" && acum && !cat.acR) { cat.acR = vals; cat.acRi = i + 1; }
    }
    series.filter(s => s.aba === aba).forEach(s => {
      // Real: depois da última semana com real lançado é futuro (em branco). Antes dela, célula vazia = 0 no semanal.
      let ult = -1; (s.r || []).forEach((v, k) => { if (v != null && v !== 0) ult = k; });
      s.sem = Object.fromEntries(cols.map((c, k) => [c.iso, { p: s.p[k] ?? 0, r: s.r && k <= ult ? (s.r[k] ?? 0) : null }]));
      s.ultReal = ult >= 0 ? cols[ult].rot : "";
      // Conferência: acumulado anterior + soma semanal = linha "Acum." da planilha.
      const confere = (base, sem, acum, rot) => { if (!acum) return; let t = base, dif = [];
        cols.forEach((c, k) => { t += sem[k] || 0; const a = acum[k]; if (a != null && a !== 0 && Math.abs(a - t) > Math.max(0.05, Math.abs(a) * 1e-4)) dif.push(`${c.rot} (planilha ${num(a, 2)} × soma ${num(t, 2)})`); });
        if (dif.length && s.incluir) alertas.push(`${s.cat} (${s.aba}) — ${rot}: o acumulado da planilha não bate com a soma semanal em ${dif.length} semana(s): ${dif.slice(0, 3).join("; ")}${dif.length > 3 ? "…" : ""}.`); };
      confere(s.ini.p, s.p, s.acP, "previsto");
      if (s.r) { const realAte = s.r.map((v, k) => k <= ult ? v : 0); confere(s.ini.r || 0, realAte, s.acR?.map((v, k) => k <= ult ? v : null), "real"); }
      // Acumulado real com valor depois da última semana de real semanal (ex.: S44 sem o semanal).
      if (s.acR && s.incluir) { const depois = s.acR.map((v, k) => k > ult && v ? cols[k].rot : "").filter(Boolean); if (depois.length) alertas.push(`${s.cat}: a linha "Real Acum." tem valor em ${depois.join(", ")} sem o real semanal; não foi usado.`); }
      if (!s.und && s.incluir) alertas.push(`${s.cat} (${s.aba}): a planilha não informa a unidade. Informe na coluna Unidade antes de importar.`);
      delete s.p; delete s.r; delete s.acP; delete s.acR;
    });
  });
  if (!series.length) return null;
  return { tipoCurva: "quantidade", arquivo: nome, series, alertas };
}

// ---- Prévia e confirmação
function pdImportarCurvas() {
  if (!ehGerente()) return aviso("Só o administrador importa as curvas.");
  pdEscolherXlsx((wb, nome) => {
    const h = wb.SheetNames.some(n => /HIST.?MO/i.test(n)) ? pdLerHistograma(wb, nome) : null;
    const q = !h ? pdLerCurvaPlan(wb, nome) : null;
    if (!h && !q) return aviso("Não reconheci a planilha. Use o histograma de mão de obra (aba HIST_MO) ou a Curva_Plan (abas Curva de quantidade…).");
    estado.pdPrevia = h || q; pdDialogoPrevia();
  });
}
function pdDialogoPrevia() {
  const L = estado.pdPrevia, ef = L.tipoCurva === "efetivo";
  const linhas = ef ? L.grupos.map((g, k) => { const ws = Object.values(g.sem), sp = ws.reduce((t, v) => t + (v.p || 0), 0), nd = ws.filter(v => v.d != null).length;
      return `<tr><td><input type="checkbox" data-k="${k}" ${g.incluir ? "checked" : ""} onchange="estado.pdPrevia.grupos[${k}].incluir=this.checked"></td><td>${esc(g.grupo)}${g.agregado ? ` <span class="pd-tag">total</span>` : ""}<div class="mudo">${esc(g.fonte)}</div></td>
      <td><input value="${esc(g.disc)}" onchange="estado.pdPrevia.grupos[${k}].disc=this.value.toUpperCase()" list="pdDlDisc" style="width:170px"></td><td class="n">${num(sp / Math.max(1, ws.filter(v => v.p).length), 1)}</td><td class="n">${nd}</td></tr>`; }).join("")
    : L.series.map((s, k) => { const ws = Object.values(s.sem), tp = ws.reduce((t, v) => t + (v.p || 0), 0) + (s.ini.p || 0);
      return `<tr><td><input type="checkbox" data-k="${k}" ${s.incluir ? "checked" : ""} onchange="estado.pdPrevia.series[${k}].incluir=this.checked"></td><td><b>${esc(s.cat)}</b><div class="mudo">${esc(s.fonte.join(", "))}</div></td>
      <td><input value="${esc(s.disc)}" onchange="estado.pdPrevia.series[${k}].disc=this.value.toUpperCase()" list="pdDlDisc" style="width:150px"></td>
      <td><input value="${esc(s.und)}" onchange="estado.pdPrevia.series[${k}].und=this.value.trim()" style="width:60px" placeholder="?" title="${esc(s.undNota)}"></td>
      <td><input value="${esc(s.palavras)}" onchange="estado.pdPrevia.series[${k}].palavras=this.value" style="width:170px" title="Palavras do TIPO das atividades da Programação que entram nesta categoria"></td>
      <td class="n">${num(tp, 1)}</td><td class="n">${num(s.ini.p || 0, 1)}</td><td>${esc(s.ultReal || "—")}</td></tr>`; }).join("");
  const cab = ef ? `<th>Usar</th><th>Grupo do histograma</th><th>Disciplina</th><th class="n">Prev. médio</th><th class="n">Semanas c/ REAL</th>`
    : `<th>Usar</th><th>Categoria</th><th>Disciplina</th><th>Unidade</th><th>Palavras do TIPO</th><th class="n">Total previsto</th><th class="n">Acum. antes de 2026</th><th>Real até</th>`;
  dialogo(`Importar curva de ${ef ? "efetivo" : "quantidade"} — conferir antes`, `<p class="mudo" style="margin-top:0">${esc(L.arquivo)}${L.aba ? " · aba " + esc(L.aba) : ""}. Os valores vêm da planilha sem estimativa: o que não existe fica em branco. Marque o que entra e ajuste a disciplina${ef ? "" : ", a unidade e as palavras que ligam a categoria às atividades da Programação"}.</p>
    ${L.alertas.length ? `<div class="pd-alertas"><b>Para validar antes de importar:</b><ul>${L.alertas.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
    <label>Nome desta versão<input id="pdVerNome" value="${esc((ef ? "Histograma " : "Curva de quantidade ") + L.arquivo.replace(/\.xlsx?$/i, "").slice(0, 70))}"></label>
    <div class="tabela" style="max-height:42vh;margin-top:8px"><table class="pd-tab"><thead><tr>${cab}</tr></thead><tbody>${linhas}</tbody></table></div>
    <datalist id="pdDlDisc">${PD_DISCS.map(d => `<option value="${esc(d)}">`).join("")}</datalist>`, [
    { texto: "Cancelar" },
    { texto: "Importar como nova versão (em uso)", classe: "primario", acao: () => { pdConfirmarPrevia(document.getElementById("pdVerNome").value.trim()); } }]);
  document.getElementById("dlg").classList.add("largo");
}
function pdConfirmarPrevia(nomeV) {
  const L = estado.pdPrevia, ef = L.tipoCurva === "efetivo";
  const series = ef ? pdSeriesEfetivo(L) : L.series.filter(s => s.incluir).map(s => ({ disc: s.disc, cat: s.cat, und: s.und, palavras: s.palavras, ini: s.ini, sem: s.sem, fonte: s.fonte.join(", "), ultReal: s.ultReal }));
  if (!series.length) return aviso("Nada marcado para importar.");
  if (!ef && series.some(s => !s.disc)) return aviso("Informe a disciplina de todas as categorias marcadas.");
  const id = "c:" + novoId();
  const dados = { tipoCurva: L.tipoCurva, nome: nomeV || L.arquivo, arquivo: L.arquivo, criado_em: new Date().toISOString(), por: estado.perfil?.nome || estado.perfil?.email || "", alertas: L.alertas, series };
  pdGravar([{ id, tipo: "curva", disciplina: "", dados }, { id: "cfg", tipo: "cfg", disciplina: "", dados: { ...(pdItem("cfg")?.dados || {}), [L.tipoCurva]: id } }])
    .then(ok => ok && aviso(`Curva importada (${series.length} ${ef ? "disciplina(s)" : "categoria(s)"}) e posta em uso. As versões anteriores continuam guardadas.`));
}

// ---- Telas das curvas
function pdAbaCurvas(tipo) {
  const ef = tipo === "efetivo", vers = pdCurvas(tipo), at = pdCurvaAtiva(tipo), adm = ehGerente();
  const barra = `<div class="barra-filtro pd-barra">
    ${vers.length ? `<label class="sel-tec">Versão <select onchange="pdUsarVersao('${tipo}', this.value)" ${adm ? "" : "disabled"}>${vers.map(v => `<option value="${v.id}" ${v.id === at?.id ? "selected" : ""}>${esc(v.dados.nome)} · ${esc(dataBR(String(v.dados.criado_em).slice(0, 10)))}${v.id === at?.id ? " (em uso)" : ""}</option>`).join("")}</select></label>` : ""}
    <span style="flex:1"></span>
    ${at ? `<button class="bt-sec" onclick="pdExportarCurva('${tipo}')">${ic("salvar")}Exportar Excel</button><button class="bt-sec" onclick="pdVerHistorico('${at.id}')">🕘 Histórico</button>` : ""}
    ${adm && at ? `<button class="bt-sec" onclick="pdExcluirVersao('${at.id}')">${ic("lixo")}Excluir versão</button>` : ""}
    ${adm && ef ? `<button class="bt-sec" onclick="pdNovaCurvaManual()">${ic("mais")}Cadastrar disciplina</button>` : ""}
    ${adm ? `<button class="bt-pri" onclick="pdImportarCurvas()">${ic("importar")}Importar planilha…</button>` : ""}</div>`;
  if (!at) return barra + vazio(`Nenhuma curva de ${ef ? "efetivo" : "quantidade"}`, adm ? `Importe ${ef ? "o histograma de mão de obra (aba HIST_MO)" : "a Curva_Plan (abas Curva de quantidade Mecânica, Elétrica e Tubulação)"} em Importar planilha. A prévia mostra o que foi lido e o que precisa validar.` : "O administrador ainda não importou as curvas.");
  const D = at.dados, alertas = D.alertas?.length ? `<details class="pd-alertas"><summary>${D.alertas.length} ponto(s) sinalizados na importação</summary><ul>${D.alertas.map(a => `<li>${esc(a)}</li>`).join("")}</ul></details>` : "";
  const info = `<p class="mudo pd-nota">Versão <b>${esc(D.nome)}</b> · ${esc(D.arquivo || "cadastro manual")} · importada por ${esc(D.por || "—")} em ${esc(dataBR(String(D.criado_em).slice(0, 10)))}. ${vers.length} versão(ões) guardada(s).</p>`;
  return barra + info + alertas + (ef ? pdGradeEfetivo(at) : pdGradeQuantidade(at));
}
/** Semana × disciplina, como a planilha do MARLON: previsto, disponível, diferença e % de atendimento. */
function pdGradeEfetivo(at) {
  const S = at.dados.series, ws = [...new Set(S.flatMap(s => Object.keys(s.sem)))].sort(), adm = ehGerente(), atual = segundaDe(hoje());
  const f = estado.pdCurF = estado.pdCurF || { de: "", ate: "" };
  const sem = ws.filter(w => (!f.de || w >= f.de) && (!f.ate || w <= f.ate));
  const cel = (s, k, w, c) => { const v = s.sem[w]?.[c]; return `<td class="n ${adm ? "clicavel" : ""}" ${adm ? `onclick="pdEditarCelula('${at.id}',${k},'${w}','${c}')"` : ""}>${v == null ? `<span class="pd-vazio">—</span>` : num(v, 1)}</td>`; };
  return `<div class="barra-filtro"><label>De <select onchange="estado.pdCurF.de=this.value;desenhar()"><option value="">início</option>${ws.map(w => `<option value="${w}" ${f.de === w ? "selected" : ""}>${pdRotSem(w)}</option>`).join("")}</select></label>
      <label>Até <select onchange="estado.pdCurF.ate=this.value;desenhar()"><option value="">fim</option>${ws.map(w => `<option value="${w}" ${f.ate === w ? "selected" : ""}>${pdRotSem(w)}</option>`).join("")}</select></label>
      <span class="mudo">Toque num número para editar (administrador). Em branco = sem dado.</span></div>
    <div class="cartao sem-pad"><div class="tabela"><table class="pd-tab pd-curva"><thead><tr><th rowspan="2">Semana</th>${S.map(s => `<th colspan="4" title="${esc((s.composicao || []).join(" + "))}">${esc(s.disc)}${s.agregado ? " <small>(total)</small>" : ""}</th>`).join("")}</tr>
      <tr>${S.map(() => `<th class="n">Previsto</th><th class="n">Disponível</th><th class="n">Diferença</th><th class="n">% atend.</th>`).join("")}</tr></thead><tbody>
      ${sem.map(w => `<tr class="${w === atual ? "pd-atual" : ""}"><td><b>${pdRotSem(w)}</b><small class="mudo"> ${dataBR(w)}</small></td>${S.map((s, k) => { const v = s.sem[w] || {}, dif = v.p != null && v.d != null ? v.d - v.p : null, at2 = v.p && v.d != null ? v.d / v.p : null;
        return cel(s, k, w, "p") + cel(s, k, w, "d") + `<td class="n ${dif != null && dif < 0 ? "ruim" : ""}">${dif == null ? "" : num(dif, 1)}</td><td class="n">${at2 == null ? "" : pdPct(at2)}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div></div>`;
}
function pdGradeQuantidade(at) {
  const S = at.dados.series, adm = ehGerente(), atual = segundaDe(hoje());
  const k0 = Math.min(Number(estado.pdCatSel) || 0, S.length - 1), s = S[k0], ws = Object.keys(s.sem).sort();
  let ap = Number(s.ini?.p) || 0, ar = Number(s.ini?.r) || 0;
  const linhas = ws.map(w => { const v = s.sem[w]; ap += Number(v.p) || 0; if (v.r != null) ar += Number(v.r); return { w, v, ap, ar: v.r != null ? ar : null }; });
  return `<div class="barra-filtro"><label class="sel-tec">Categoria <select onchange="estado.pdCatSel=this.value;desenhar()">${S.map((x, k) => `<option value="${k}" ${k === k0 ? "selected" : ""}>${esc(x.disc)} · ${esc(x.cat)} (${esc(x.und || "sem unidade")})</option>`).join("")}</select></label>
      ${adm ? `<button class="bt-sec" onclick="pdEditarCategoria('${at.id}',${k0})">Unidade, palavras e índice de referência…</button>` : ""}<span class="mudo">Palavras do TIPO: ${esc(s.palavras || "—")} · Índice de referência: ${esc((p => p ? `${p.cod || ""} ${pdTxtIdx(p)} (${pdPct(p.pond ?? 1)}, ${p.origem})` : "não definido")(pdIndiceCategoria(s)))}</span></div>
    <div class="pd-duas"><div class="cartao">${pdGrafLinhas(linhas.map(x => pdRotSem(x.w)), [{ t: "Previsto acumulado", cor: "#1762FD", v: linhas.map(x => x.ap) }, { t: "Realizado acumulado (planilha)", cor: "#54C2D9", v: linhas.map(x => x.ar) }], { unidade: s.und })}</div>
    <div class="cartao sem-pad"><div class="tabela" style="max-height:360px"><table class="pd-tab"><thead><tr><th>Semana</th><th class="n">Previsto</th><th class="n">Prev. acum.</th><th class="n">Real</th><th class="n">Real acum.</th></tr></thead><tbody>
      <tr><td class="mudo">Antes de 2026</td><td class="n">${num(s.ini?.p || 0, 2)}</td><td></td><td class="n">${s.ini?.r != null ? num(s.ini.r, 2) : ""}</td><td></td></tr>
      ${linhas.map(x => `<tr class="${x.w === atual ? "pd-atual" : ""}"><td>${pdRotSem(x.w)}</td><td class="n ${adm ? "clicavel" : ""}" ${adm ? `onclick="pdEditarCelula('${at.id}',${k0},'${x.w}','p')"` : ""}>${num(x.v.p || 0, 2)}</td><td class="n">${num(x.ap, 2)}</td>
        <td class="n ${adm ? "clicavel" : ""}" ${adm ? `onclick="pdEditarCelula('${at.id}',${k0},'${x.w}','r')"` : ""}>${x.v.r == null ? `<span class="pd-vazio">—</span>` : num(x.v.r, 2)}</td><td class="n">${x.ar == null ? "" : num(x.ar, 2)}</td></tr>`).join("")}</tbody></table></div></div></div>
    <p class="mudo pd-nota">Fonte: ${esc(s.fonte || "")}. O realizado depois da última semana da planilha vem do REAL da Programação (ver Atraso e necessidade).</p>`;
}
function pdUsarVersao(tipo, id) { if (!ehGerente()) return; pdGravar({ id: "cfg", tipo: "cfg", disciplina: "", dados: { ...(pdItem("cfg")?.dados || {}), [tipo]: id } }).then(ok => ok && aviso("Versão em uso alterada.")); }
function pdExcluirVersao(id) {
  const v = pdItem(id); if (!v) return;
  dialogo("Excluir versão da curva", `<p>Excluir a versão <b>${esc(v.dados.nome)}</b>? Ela sai da lista (o banco guarda uma cópia no histórico). A versão mais nova que sobrar passa a ser usada.</p>`,
    [{ texto: "Cancelar" }, { texto: "Excluir", classe: "perigo", acao: () => { pdApagar(id); } }]);
}
function pdEditarCelula(id, k, w, c) {
  const v = pdItem(id); if (!v || !ehGerente()) return; const s = v.dados.series[k], atual = s.sem[w]?.[c];
  const nomes = { p: "Previsto", d: "Efetivo disponível", r: "Realizado" };
  dialogo(`${nomes[c]} — ${s.disc}${s.cat ? " · " + s.cat : ""} · ${pdRotSem(w)}`, `<label>${nomes[c]}<input id="pdCelV" inputmode="decimal" value="${atual == null ? "" : String(atual).replace(".", ",")}" placeholder="em branco = sem dado"></label>
    <p class="mudo">A versão anterior fica no histórico.</p>`, [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const t = document.getElementById("pdCelV").value.trim(), n = t === "" ? null : pdLerNum(t);
      if (t !== "" && n == null) { aviso("Número inválido."); return false; }
      const dados = JSON.parse(JSON.stringify(v.dados)); const sw = dados.series[k].sem[w] = dados.series[k].sem[w] || {}; sw[c] = n;
      (dados.edicoes = dados.edicoes || []).push({ s: k, w, c, de: atual ?? null, para: n, por: estado.perfil?.nome || "", em: new Date().toISOString() });
      pdGravar({ ...v, dados });
    } }]);
}
function pdEditarCategoria(id, k) {
  const v = pdItem(id); if (!v || !ehGerente()) return; const s = v.dados.series[k];
  const ixs = pdIdxDados().filter(x => x.ativo !== false && pdMesmaDisc(x.disc, s.disc));
  dialogo(`Categoria ${s.cat}`, `<div class="duas"><label>Disciplina<input id="pdCatD" value="${esc(s.disc)}"></label><label>Unidade<input id="pdCatU" value="${esc(s.und || "")}"></label>
    <label style="grid-column:1/-1">Palavras do TIPO das atividades (separadas por vírgula)<input id="pdCatP" value="${esc(s.palavras || "")}"></label>
    <label style="grid-column:1/-1">Índice de referência (converte quantidade em HH)<select id="pdCatI"><option value="">Automático (índice único da biblioteca com a mesma disciplina, palavra e unidade)</option>${ixs.map(x => `<option value="${x.id}" ${s.idx?.id === x.id ? "selected" : ""}>${esc(x.cod)} · ${esc(x.tipoAtv)} · ${esc(pdTxtIdx(x))} · ${pdPct(x.pond ?? 1)}</option>`).join("")}</select></label></div>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const dados = JSON.parse(JSON.stringify(v.dados)), x = dados.series[k], ii = pdIdxDados().find(i => i.id === document.getElementById("pdCatI").value);
      x.disc = document.getElementById("pdCatD").value.trim().toUpperCase(); x.und = document.getElementById("pdCatU").value.trim(); x.palavras = document.getElementById("pdCatP").value;
      x.idx = ii ? { id: ii.id, cod: ii.cod, valor: Number(ii.valor), forma: ii.forma, und: ii.und, pond: ii.pond ?? 1 } : null;
      pdGravar({ ...v, dados });
    } }]);
}
function pdNovaCurvaManual() {
  if (!ehGerente()) return;
  dialogo("Cadastrar curva de efetivo de uma disciplina", `<div class="duas"><label>Disciplina<input id="pdNcD" list="pdDlDisc2"></label><label>Efetivo previsto por semana<input id="pdNcP" inputmode="decimal" placeholder="opcional"></label>
    <label>Da semana<input id="pdNcDe" type="date" value="${segundaDe(hoje())}"></label><label>Até a semana<input id="pdNcAte" type="date" value="${addDias(segundaDe(hoje()), 7 * 11)}"></label></div>
    <p class="mudo">Cria a disciplina na versão em uso (ou uma versão nova). Depois edite semana a semana tocando nos números.</p><datalist id="pdDlDisc2">${PD_DISCS.map(d => `<option value="${esc(d)}">`).join("")}</datalist>`,
    [{ texto: "Cancelar" }, { texto: "Criar", classe: "primario", acao: () => {
      const d = document.getElementById("pdNcD").value.trim().toUpperCase(), p = pdLerNum(document.getElementById("pdNcP").value), de = segundaDe(document.getElementById("pdNcDe").value || hoje()), ate = segundaDe(document.getElementById("pdNcAte").value || hoje());
      if (!d) { aviso("Informe a disciplina."); return false; }
      const sem = Object.fromEntries(pdIntervalo(de, ate).map(w => [w, { p: p ?? null, d: null, lb: null }]));
      const at = pdCurvaAtiva("efetivo");
      if (at) { const dados = JSON.parse(JSON.stringify(at.dados)); dados.series.push({ disc: d, composicao: ["cadastro manual"], fonte: ["cadastro manual"], sem }); pdGravar({ ...at, dados }); }
      else { const id = "c:" + novoId(); pdGravar([{ id, tipo: "curva", disciplina: "", dados: { tipoCurva: "efetivo", nome: "Cadastro manual", arquivo: "", criado_em: new Date().toISOString(), por: estado.perfil?.nome || "", alertas: [], series: [{ disc: d, composicao: ["cadastro manual"], fonte: ["cadastro manual"], sem }] } },
        { id: "cfg", tipo: "cfg", disciplina: "", dados: { ...(pdItem("cfg")?.dados || {}), efetivo: id } }]); }
    } }]);
}
function pdExportarCurva(tipo) {
  const at = pdCurvaAtiva(tipo); if (!at) return;
  if (tipo === "efetivo") {
    const S = at.dados.series, ws = [...new Set(S.flatMap(s => Object.keys(s.sem)))].sort();
    const cab = ["SEMANA", "SEGUNDA-FEIRA", ...S.flatMap(s => [`${s.disc} PREVISTO`, `${s.disc} DISPONÍVEL`, `${s.disc} DIFERENÇA`, `${s.disc} % ATENDIMENTO`])];
    pdSalvarXlsx([cab, ...ws.map(w => [pdRotSem(w), w, ...S.flatMap(s => { const v = s.sem[w] || {}; return [v.p ?? "", v.d ?? "", v.p != null && v.d != null ? v.d - v.p : "", v.p && v.d != null ? v.d / v.p : ""]; })])], "Curvas de efetivo", `Curvas_Efetivo_${hoje()}.xlsx`);
  } else {
    const l = [["DISCIPLINA", "CATEGORIA", "UNIDADE", "SEMANA", "SEGUNDA-FEIRA", "PREVISTO", "REAL (planilha)"]];
    at.dados.series.forEach(s => { l.push([s.disc, s.cat, s.und, "ANTES DE 2026", "", s.ini?.p ?? "", s.ini?.r ?? ""]); Object.keys(s.sem).sort().forEach(w => l.push([s.disc, s.cat, s.und, pdRotSem(w), w, s.sem[w].p ?? "", s.sem[w].r ?? ""])); });
    pdSalvarXlsx(l, "Curvas de quantidade", `Curvas_Quantidade_${hoje()}.xlsx`);
  }
}
