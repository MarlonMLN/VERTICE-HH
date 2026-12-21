/**
 * Teste do Take Off (pedido do MARLON, 20/12/2026), em modo demonstração:
 *  1. Excel exportado no modelo da planilha original: abas CONTROLE ELÉTRICO, RESUMO SEMANAL, AVANÇO DETALHADO, BASE CRON.,
 *     QUANTIDADES, HISTÓRICO AVANÇO, uma aba por PQ com o nome da planilha (LANÇ. CABOS, INFRA...) e ITENS FORA ESCOPO;
 *     o "Importar planilha" lê o arquivo de volta com as mesmas quantidades, etapas, datas e QTDE ACM (ida e volta).
 *  2. Quantidade = PESO TOTAL (TAKEOFF), inclusive nos cabos.
 *  3. Tela Itens: colunas Área, LM, Desenho, Elevação e Índice; data do avanço editável; modo planilha com datas por etapa,
 *     linhas em branco e colagem de várias linhas do Excel (com e sem cabeçalho); item novo de cabo sem descrição.
 * Uso: node testes/web/teste-takeoff-excel.js [pasta-com-bibliotecas]
 */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const raiz = path.resolve(__dirname, "../../frontend/index.html");
const libs = process.argv[2] ? path.resolve(process.argv[2]) : null;

(async () => {
  const nav = await chromium.launch();
  const pg = await nav.newPage({ viewport: { width: 1600, height: 900 } });
  const erros = [], falhas = [];
  pg.on("pageerror", e => erros.push(e.message));
  if (libs) {
    const arq = fs.readdirSync(libs).map(String);
    await pg.route("**/*", r => {
      const url = r.request().url(); if (url.startsWith("file:")) return r.continue();
      const nome = url.split("?")[0].split("/").pop(), a = arq.find(x => x === nome);
      return a ? r.fulfill({ path: path.join(libs, a), contentType: "application/javascript" }) : r.fulfill({ status: 404, body: "" });
    });
  }
  await pg.addInitScript(() => sessionStorage.setItem("vertice_demo", "admin"));
  await pg.goto("file://" + raiz);
  await pg.waitForTimeout(2500);
  const ok = (cond, msg) => { console.log(`${cond ? "✓" : "✗"} ${msg}`); if (!cond) falhas.push(msg); };

  // Dados de exemplo: itens de todas as PQs, com colunas da planilha (cabos com COMP. CIRC., Nº DE CABOS...) e avanços.
  await pg.evaluate(() => {
    const linhas = [], cfg = { colunas: {}, lados: {} };
    TO_PQS.forEach((p, pi) => {
      const cols = toColunasPq(p, {}).map(c => c.rot);
      cfg.colunas[p.k] = ["ID ÚNICO", ...cols]; cfg.lados[p.k] = cfg.colunas[p.k].map(r => r === "OBS" ? "d" : "a");
      for (let i = 1; i <= 6; i++) {
        const id = `${p.sigla}-T${i}`, base = 10 * i + pi, it = { pq: p.k, n: i, e: {}, pq3: "Fora da PQ", pq1: "Fora da PQ", area: "PENEIR. II", local: `TR-1310KN-12${i % 3}`,
          lm: `LM-1310KN-E-5000${i}`, des: `DF-1000KN-M-88148-E-5002${i}`, tag: `TAG-${p.sigla}-${i}`, und: p.regra === "cabos" ? "m" : "unid", qtd: base - 1, base, ih: 0.25 * i, obs: i === 2 ? "obs teste" : undefined,
          c: { "ELEVAÇÃO": `EL. ${100 + i}` } };
        if (p.regra === "cabos") Object.assign(it.c, { DE: `PN-${i}`, PARA: `MT-${i}`, "COMP. CIRC. (m)": base - 2, "QTD. CABOS  (m) À BOBINA": base + 5, "TENSÃO (V)": 1000, "Nº DE CABOS": 1, "Nº DE COND.": 3, "SEÇÃO (mm²)": "2,5", "ISOL. TIPO": "EPR", "ISOL. kV": 1 });
        else it.desc = `Item ${i} da ${p.sigla}`;
        if (p.regra === "pecas") it.pecas = i * 2;
        if (i % 2) p.etapas.forEach((e, j) => { if (j > 1) return; it.e[e.k] = e.tipo === "pontas" ? { p1: 1, p2: i % 3 ? 1 : 0, d: "2026-12-1" + j } : e.tipo === "ok" ? { q: 1, d: "2026-12-15" } : { q: p.regra === "pecas" ? i : base / (j + 1), d: "2026-12-1" + (j + 2), rel: j === 0 ? { "Nº RELATÓRIO": "R-" + i } : undefined }; });
        if (it.obs == null) delete it.obs;
        linhas.push({ id: "i:" + id, tipo: "item", pq: p.k, dados: it });
      }
    });
    linhas.push({ id: "cfg", tipo: "cfg", pq: "cfg", dados: cfg });
    linhas.push({ id: "fe:FE-1", tipo: "fora", pq: "fora", dados: { local: "SE-10", lm: "LM-1", rev: "0", des: "DES-1", tipo: "LEITO", elev: "EL. 5", desc: "Leito extra", q: 12, d: "2026-12-10" } });
    linhas.push({ id: "sem:2026-48", tipo: "semana", pq: "sem", dados: { sem: 48, ano: 2026, data: "2026-12-04", grupos: { "CABOS": { tot: 100, acm: 20, exe: 25 } }, det: [{ a: "PENEIR. II", l: "TR-1310KN-121", s: "Cabos", t: "Lançar Cabo de Força", mat: 10, acm: 2, exe: 2, hh: 1 }] } });
    estado.toCarr = true; toMontar(linhas);
  });

  // 1. Quantidade real = PESO TOTAL (TAKEOFF) também nos cabos
  const q = await pg.evaluate(() => { const it = toDados().idx.get("CAB-T1"); return { base: it.base, qtd: it.qtd, qcab: toCaboVal(it, "qcab"), tot: toTotEtapa(toPq("cabos"), it), acm: toCalc(it).acm }; });
  ok(q.base === q.qcab, `PESO TOTAL do cabo = QTD. CABOS (m) automático (${q.base} = ${q.qcab})`);
  ok(q.tot === q.base && q.base !== q.qtd, `cabo usa PESO TOTAL (${q.base}) e não QTDE TOTAL (${q.qtd})`);

  // 2. Exportar e importar de volta
  const r = await pg.evaluate(() => {
    const t = toDados(), wb = toMontarExcelControle(XLSX, { itens: t.itens, fora: t.fora, semanas: t.semanas, hoje: "2026-12-20", ano: 2026, sem: 51 }, toCtxExcel());
    const bin = toBytesXlsx(XLSX, wb);
    const wb2 = XLSX.read(bin, { type: "array", cellFormula: true, cellDates: true });
    const lido = toLerPlanilha(XLSX, wb2), dif = [];
    for (const it of t.itens) {
      const x = lido.itens.find(i => i.id === it.id);
      if (!x) { dif.push(`${it.id} não voltou`); continue; }
      const pq = toPq(it.pq);
      if (Math.abs((x.base || 0) - (it.base || 0)) > 1e-9) dif.push(`${it.id} base ${x.base} ≠ ${it.base}`);
      if (Math.abs(toAcm(pq, x) - toAcm(pq, it)) > 1e-9) dif.push(`${it.id} acm ${toAcm(pq, x)} ≠ ${toAcm(pq, it)}`);
      if (x.xa) dif.push(`${it.id} QTDE ACM da aba difere do critério (${x.xa.v} ${x.xa.f})`);
      pq.etapas.forEach(e => { const a = it.e[e.k] || {}, b = x.e[e.k] || {}; ["q", "p1", "p2", "d"].forEach(k => { if ((a[k] || "") !== (b[k] || "") && !(k === "p2" && !a[k] && !b[k])) dif.push(`${it.id} ${e.k}.${k} ${b[k]} ≠ ${a[k]}`); });
        Object.entries(a.rel || {}).forEach(([rk, rv]) => { if (b.rel?.[rk] !== rv) dif.push(`${it.id} rel ${rk}`); }); });
      ["tag", "lm", "des", "area", "local", "pq3", "und"].forEach(k => { if (String(x[k] ?? "") !== String(it[k] ?? "")) dif.push(`${it.id} ${k} "${x[k]}" ≠ "${it[k]}"`); });
      if (toElev(x) !== toElev(it)) dif.push(`${it.id} elevação "${toElev(x)}" ≠ "${toElev(it)}"`);
      if (Math.abs((x.ih || 0) - (it.ih || 0)) > 1e-9) dif.push(`${it.id} índice ${x.ih} ≠ ${it.ih}`);
      if (it.pq === "cabos") ["COMP. CIRC. (m)", "Nº DE CABOS", "Nº DE COND.", "SEÇÃO (mm²)", "DE", "PARA"].forEach(k => { if (String(x.c?.[k] ?? "") !== String(it.c?.[k] ?? "")) dif.push(`${it.id} ${k} "${x.c?.[k]}" ≠ "${it.c?.[k]}"`); });
      if ((x.obs || "") !== (it.obs || "")) dif.push(`${it.id} obs`);
    }
    const cabCab = XLSX.utils.sheet_to_json(wb2.Sheets["LANÇ. CABOS"], { header: 1 })[6];
    const z = XLSX.CFB.read(bin, { type: "array" }), txt = p => new TextDecoder().decode(XLSX.CFB.find(z, p).content);
    const wb3 = XLSX.read(bin, { type: "array", cellStyles: true });
    const iCE = wb2.SheetNames.indexOf("CONTROLE ELÉTRICO"), iPQ = wb2.SheetNames.indexOf("LANÇ. CABOS");
    const forma = { ocultas: (wb2.Workbook?.Sheets || []).filter(x => x.Hidden).map(x => x.name), visiveis: (wb2.Workbook?.Sheets || []).filter(x => !x.Hidden).map(x => x.name),
      corCE: /tabColor rgb="FF375623"/.test(txt(`/xl/worksheets/sheet${iCE + 1}.xml`)), corPQ: /tabColor rgb="FF00B050"/.test(txt(`/xl/worksheets/sheet${iPQ + 1}.xml`)),
      ativa: (txt("/xl/workbook.xml").match(/activeTab="(\d+)"/) || [])[1] == iCE,
      colsCE: (wb3.Sheets["CONTROLE ELÉTRICO"]["!cols"] || []).map((c, i) => c?.hidden ? null : XLSX.utils.sheet_to_json(wb2.Sheets["CONTROLE ELÉTRICO"], { header: 1 })[3][i]).filter(Boolean),
      rs: ["A1", "C1", "A2", "A3", "A5", "A6", "D6", "A8", "A9", "F9"].map(c => wb2.Sheets["RESUMO SEMANAL"][c]?.v), rsH: !!wb3.Sheets["RESUMO SEMANAL"]["!cols"]?.[7]?.hidden };
    return { forma, abas: wb2.SheetNames, dif, avisos: lido.avisos, n: lido.itens.length, total: t.itens.length, fora: lido.fora.length, sem: lido.semanas.map(s => s.sem), cabCab };
  });
  ["CONTROLE ELÉTRICO", "RESUMO SEMANAL", "AVANÇO DETALHADO", "BASE CRON.", "QUANTIDADES", "HISTÓRICO AVANÇO", "LANÇ. CABOS", "INFRA", "EQUIP. - 1", "INFRA FORN.", "ITENS FORA ESCOPO"]
    .forEach(a => ok(r.abas.includes(a), `aba "${a}" no Excel`));
  ok(r.n === r.total, `importação de volta leu ${r.n} de ${r.total} itens`);
  ok(!r.dif.length, `ida e volta sem diferença${r.dif.length ? ": " + r.dif.slice(0, 8).join("; ") : ""}`);
  ok(!r.avisos.filter(a => !/PQ TAC3/.test(a)).length, `sem avisos de leitura${r.avisos.length ? ": " + r.avisos.slice(0, 4).join("; ") : ""}`);
  ok(r.fora === 1 && r.sem.includes(51), `fora do escopo e QUANTIDADES lidos (${r.fora}, semanas ${r.sem})`);
  ok(!r.cabCab.includes("DESCRIÇÃO") && r.cabCab.includes("COMP. CIRC. (m)") && r.cabCab.includes("Nº DE CABOS"), "aba LANÇ. CABOS com as colunas de cabo e sem DESCRIÇÃO");
  ok(r.abas.every(a => a !== "CAB" && a !== "FORA DO ESCOPO"), "abas antigas (CAB, FORA DO ESCOPO) não aparecem mais");
  const f = r.forma;
  ok(f.visiveis.join("|") === "BASE CRON.|QUANTIDADES|CONTROLE ELÉTRICO|RESUMO SEMANAL|AVANÇO DETALHADO", `só as 5 abas visíveis, na ordem da planilha (${f.visiveis.join(", ")})`);
  ok(f.ocultas.includes("LANÇ. CABOS") && f.ocultas.includes("ITENS FORA ESCOPO") && f.ocultas.includes("HISTÓRICO AVANÇO"), "PQs, ITENS FORA ESCOPO e HISTÓRICO AVANÇO ocultas");
  ok(f.corCE && f.corPQ && f.ativa, `cor das abas e abre na CONTROLE ELÉTRICO (${f.corCE}, ${f.corPQ}, ${f.ativa})`);
  ok(f.colsCE.join("|") === "ID ÚNICO|TIPO EQUIP.|TAG|Localização|QUANTIDADE TOTAL (TAKEOFF)|ÍNDICE (Hh/t)|HH TOTAL|HH Atividade|HH Real|% Avanço|Equipe|Duração|Qauntidade Material|Qtde Executada|QTDE ACM|% CONCLUIDO|Semana do último avanço|Data do ultimo avanço", `CONTROLE ELÉTRICO só com as colunas pedidas visíveis (${f.colsCE.join(", ")})`);
  ok(f.rs[0] === "Semana atual" && f.rs[1] === 51 && f.rs[2] === "Código da semana atual" && /referência/.test(f.rs[3]) && /^Conferência/.test(f.rs[4]) && /^Conferência/.test(f.rs[5]) && /^OK/.test(f.rs[6]) && f.rs[7] === "AVANÇO POR SUB-ÁREA / ATIVIDADE" && f.rs[8] === "SUB-ÁREA" && f.rs[9] === "AVANÇO SEMANA (ACM)" && f.rsH, `RESUMO SEMANAL no layout da planilha (${f.rs.join(" | ")})`);

  // 3. Tela Itens: modo tabela
  // Importação antiga: ID ÚNICO depois de OBS, sem posição gravada e com rótulo vazio (a tela não pode quebrar)
  const antiga = await pg.evaluate(() => { const t = toDados(), cfg0 = t.cfg; t.cfg = { ...cfg0, colunas: { ...cfg0.colunas, cabos: ["ITEM PQ (TAC1)", "TAG", null, 7, "PESO TOTAL (TAKEOFF)", "OBS", "ID ÚNICO"] }, lados: {} };
    let ok = true; try { pgTrocarModo("toitens", "tabela"); toF().pq = "cabos"; trocarAba("toitens"); pgTrocarModo("toitens", "planilha"); } catch (e) { ok = e.message; }
    if (ok === true && toPlanCols(toPq("cabos"))[0][1] !== "ID ÚNICO") ok = "ID ÚNICO não é a 1ª coluna: " + toPlanCols(toPq("cabos"))[0][1];
    t.cfg = cfg0; return ok; });
  ok(antiga === true, `Itens abre com colunas de importação antiga (${antiga})`);
  // Nomes curtos do cabeçalho em duas linhas viram os do Excel; PERCURSO sai (MARLON, 20/12/2026)
  const curtos = await pg.evaluate(() => { const t = toDados(), cfg0 = t.cfg;
    t.cfg = { ...cfg0, colunas: { ...cfg0.colunas, cabos: ["ITEM PQ (TAC1)", "ITEM SGC", "TAG", "ID ESCL. CABOS", "PERCURSO", "(V)", "Nº DE CABOS", "COND.", "SEÇÃO (MM2)", "COMP.", "QTDE TOTAL (M)", "REAL LEVANTADO\nNA PROG.", "PESO TOTAL (TAKEOFF)", "OBS"] }, lados: {} };
    const it = { pq: "cabos", qtd: 105, c: { "COND.": 3, "COMP.": 50, PERCURSO: "X" } };
    const rots = toColunasPq(toPq("cabos"), t.cfg).map(c => c.rot), v = [toValorCol(it, "Nº DE COND."), toValorCol(it, "COMP. CIRC. (m)"), toValorCol(it, "QTD. CABOS (m)")];
    t.cfg = cfg0; return { rots, v }; });
  ["Nº DE COND.", "COMP. CIRC. (m)", "QTD. CABOS (m)", "SEÇÃO (mm²)"].forEach(r => ok(curtos.rots.includes(r), `coluna com o nome do Excel: ${r}`));
  ok(!curtos.rots.some(r => ["COND.", "COMP.", "QTDE TOTAL (M)", "PERCURSO"].includes(r) || /LEVANTADO|SGC|ESCL/.test(r)), `sem COND./COMP./QTDE TOTAL (M)/PERCURSO (${curtos.rots.join(", ")})`);
  ok(curtos.rots.indexOf("TENSÃO (V)") === curtos.rots.indexOf("Nº DE CABOS") - 1, "TENSÃO (V) logo antes de Nº DE CABOS");
  const tipos = await pg.evaluate(() => { const it = { pq: "cabos", c: { "Nº DE CABOS": 1, "Nº DE COND.": 3, "SEÇÃO (mm²)": 1.5, "ISOL. TIPO": "PVC", "ISOL. kV": "0,6/1", "TIPO II": "velho" } };
    return [toValorCol(it, "TIPO II"), toValorCol(it, "TIPO III"), toValorCol({ pq: "cabos", c: { "TIPO II": "gravado" } }, "TIPO II")]; });
  ok(tipos.join("|") === "1x3x#1,5mm²|PVC 0,6/1|gravado", `TIPO II e TIPO III automáticos (${tipos.join(" | ")})`);
  ok(curtos.v.join() === "3,50,105", `valores seguem nas colunas renomeadas (${curtos.v})`);
  await pg.evaluate(() => { pgTrocarModo("toitens", "tabela"); toF().pq = "cabos"; trocarAba("toitens"); });
  await pg.waitForTimeout(600);
  const tab = await pg.evaluate(() => ({ th: [...document.querySelectorAll("#conteudo table.to-tab thead th")].map(t => t.textContent.trim()), datas: document.querySelectorAll("#conteudo td.to-ult input[type=date]").length }));
  ["ÁREA", "LISTA DE MATERIAL", "DESENHO", "ELEVAÇÃO", "ÍNDICE (HH/M)"].forEach(c => ok(tab.th.some(t => t.startsWith(c)), `coluna ${c} na tabela`));
  // Ordem das colunas de cadastro = ordem da aba do Excel (cfg.colunas)
  const ordem = await pg.evaluate(() => { const cfg = toDados().cfg.colunas.cabos.filter(r => r !== "OBS"), th = [...document.querySelectorAll("#conteudo table.to-tab thead th")].map(t => t.textContent.trim());
    const pos = cfg.map(r => th.findIndex(t => r === "PESO TOTAL (TAKEOFF)" ? t.startsWith("PESO TOTAL") : t.replace(/[\s⌄▾]+$/, "") === r));
    return { pos, cfg }; });
  ok(ordem.pos.every((p, i) => p >= 0 && (i === 0 || p > ordem.pos[i - 1])), `colunas na ordem da aba do Excel (${ordem.pos})`);
  ok(!tab.th.some(t => t.startsWith("DESCRIÇÃO")), "cabos sem coluna DESCRIÇÃO (como no Excel)");
  ["COMP. CIRC. (m)", "QTD. CABOS (m)", "TENSÃO (V)", "Nº DE CABOS", "Nº DE COND.", "SEÇÃO (mm²)", "ISOL. TIPO", "ISOL. kV"].forEach(c => ok(tab.th.some(t => t.startsWith(c)), `coluna de cabo ${c} na tabela`));
  const qcab = await pg.evaluate(() => [toCaboVal(toDados().idx.get("CAB-T1"), "qcab"), toCaboVal(toDados().idx.get("CAB-T1"), "tensao")]);
  ok(qcab[0] === 15 && qcab[1] === 1000, `QTD. CABOS lê a coluna da planilha mesmo com "À BOBINA" no nome (${qcab})`);
  ok(tab.datas > 0, "data do avanço editável na tabela");
  await pg.evaluate(() => { const i = document.querySelector("#conteudo td.to-ult input"); i.value = "2026-12-01"; i.dispatchEvent(new Event("change")); });
  await pg.waitForTimeout(300);
  const d1 = await pg.evaluate(() => { const id = document.querySelector("#conteudo td.to-ult input").closest("tr").dataset.id; return toDados().idx.get(id).e.lanc.d; });
  ok(d1 === "2026-12-01", `data do avanço trocada na tabela (${d1})`);

  // Importar avanços de cabos (Mapa de Controle de Cabos): regras de data do MARLON (20/12/2026)
  const acb = await pg.evaluate(() => {
    const cab = ["ITEM", "TAG", "TENSÃO", "N° DE CABOS", "DE", "PARA", "N°RELATORIO", "DATA DE EMISSÃO", "STATUS DO DOCUMENTO", "N°RELATORIO4", "DATA DE EMISSÃO5", "STATUS DO DOCUMENTO...."];
    const ws = XLSX.utils.aoa_to_sheet([["Data de Atualização:"], [46376], [], cab,
      [1, "TAG-CAB-1", 480, 1, "A", "B", "RCFB-1", 46000, "APROVADO", "", "", ""],
      [2, "TAG-CAB-3", 480, 1, "A", "B", "", "", "", "RCCI-9", 46370, "PENDENTE FISCALIZAÇÃO"],
      [3, "NAO-EXISTE", 480, 1, "A", "B", "R-X", 46000, "APROVADO", "", "", ""]]);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Planilha1");
    const mapa = acbLerMapa(XLSX, XLSX.read(XLSX.write(wb, { type: "array", bookType: "xlsx" }), { type: "array" }));
    const its = [{ id: "A", pq: "cabos", tag: "TAG-CAB-1", base: 10, e: {} }, { id: "B", pq: "cabos", tag: "TAG CAB 3", base: 5, e: { inter: { p1: 1, p2: 0, d: "2026-11-02" } } },
      { id: "C", pq: "cabos", tag: "TAG-CAB-1", base: 7, e: { lanc: { q: 7, d: "2025-11-01" }, inter: { p1: 0, p2: 1, d: "2025-11-02" } } }];
    const p = acbPlano(its, mapa, "t", "2026-12-21", "m.xlsx"), A = p.novos.find(n => n.id === "A"), C = p.novos.find(n => n.id === "C");
    pgTrocarModo("toitens", "tabela"); toF().pq = "cabos"; trocarAba("toitens");
    return { A: A.e, C: C.e, B: p.novos.some(n => n.id === "B"), semRel: p.semRel, semTag: p.semTag, bt: [...document.querySelectorAll("#conteudo button")].some(b => /Importar avanços de cabos/.test(b.textContent)) };
  });
  ok(acb.A.inter.d === "2025-12-08" && acb.A.lanc.d === "2025-12-07" && acb.A.lanc.q === 10 && acb.A.teste.q === 1 && acb.A.teste.d === "2025-12-09", `cabo sem avanço: interligação 1 dia antes da emissão, lançamento 1 dia antes, teste aprovado (${JSON.stringify(acb.A)})`);
  ok(acb.C.lanc.d === "2025-11-01" && acb.C.inter.p1 === 1 && acb.C.inter.d === "2025-12-08", `lançamento com data mantido e interligação 50% → 100% com data nova (${JSON.stringify(acb.C)})`);
  ok(!acb.B && acb.semRel.includes("TAG-CAB-3"), "relatório não APROVADO não dá avanço nenhum");
  ok(acb.semTag.join() === "NAO-EXISTE", `TAG fora do Take Off listado (${acb.semTag})`);
  await pg.waitForTimeout(400);
  const btAcb = await pg.evaluate(() => [...document.querySelectorAll("button")].map(b => b.textContent).filter(t => /avanços de cabos/.test(t)).length);
  ok(btAcb > 0, "botão Importar avanços de cabos na tela de cabos");

  // Item novo de cabo: sem Descrição, com os campos de cabo
  await pg.evaluate(() => toNovoItem());
  await pg.waitForTimeout(300);
  const dlg = await pg.evaluate(() => [...document.querySelectorAll("#dlg .to-nv-grade label")].map(l => l.firstChild.textContent.replace(/\s*\*$/, "").trim()));
  ok(!dlg.includes("DESCRIÇÃO") && ["COMP. CIRC. (m)", "QTD. CABOS (m)", "TENSÃO (V)", "Nº DE CABOS", "Nº DE COND.", "SEÇÃO (mm²)", "DE", "PARA"].every(c => dlg.includes(c)), `novo cabo sem descrição e com campos de cabo (${dlg.join(" | ")})`);
  await pg.evaluate(() => { const lab = [...document.querySelectorAll("#dlg .to-nv-grade label")];
    const set = (t, v) => { const l = lab.find(x => x.firstChild.textContent.trim().replace(/ \*$/, "") === t); l.querySelector("input,textarea").value = v; };
    set("TAG", "W-NOVO"); set("COMP. CIRC. (m)", "40"); set("Nº DE CABOS", "2"); set("SEÇÃO (mm²)", "4"); set("PESO TOTAL (TAKEOFF)", "85");
    [...document.querySelectorAll("#dlg button")].find(b => b.textContent.trim() === "Criar").click(); });
  await pg.waitForTimeout(400);
  const novo = await pg.evaluate(() => toDados().itens.find(i => i.tag === "W-NOVO"));
  ok(novo && novo.base === 85 && novo.c["COMP. CIRC. (m)"] === 40 && novo.c["Nº DE CABOS"] === 2 && !novo.desc, "cabo novo criado com PESO TOTAL 85 e campos de cabo");

  // Modo planilha: datas por etapa, colagem de várias linhas
  await pg.evaluate(() => { pgTrocarModo("toitens", "planilha"); toF().pq = "eq1"; toF().lim = 1e9; desenhar(); });
  await pg.waitForTimeout(600);
  const pl = await pg.evaluate(() => ({ th: [...document.querySelectorAll("#conteudo table.pg-grade thead th[data-k]")].map(t => t.dataset.k), novas: document.querySelectorAll("#conteudo tr.pg-novo").length }));
  ok(["area", "lm", "des", "elev", "ih", "d:mont", "ult"].every(k => pl.th.includes(k)), `planilha com Área, LM, Desenho, Elevação, Índice e datas (${pl.th.join(",")})`);
  ok(pl.novas > 0, "planilha com linhas em branco para itens novos");
  // Data de uma etapa pela planilha
  await pg.evaluate(async () => { await PG_ADAPT.toitens.gravar([{ id: "EQ1-T1", k: "d:mont", v: "05/12/2026" }]); });
  ok(await pg.evaluate(() => toDados().idx.get("EQ1-T1").e.mont.d === "2026-12-05"), "data da etapa mudada na planilha");
  await pg.evaluate(async () => { toF().pq = "cabos"; desenhar(); await PG_ADAPT.toitens.gravar([{ id: "CAB-T2", k: "cb:tensao", v: "440" }, { id: "CAB-T2", k: "cb:secao", v: "4" }]); toF().pq = "eq1"; desenhar(); });
  ok(await pg.evaluate(() => { const c = toDados().idx.get("CAB-T2").c; return c["TENSÃO (V)"] === 440 && c["SEÇÃO (mm²)"] === 4; }), "colunas de cabo editáveis na planilha");
  // Colar 3 linhas sem cabeçalho na 1ª linha em branco, a partir da coluna TAG
  const antes = await pg.evaluate(() => toDados().itens.filter(i => i.pq === "eq1").length);
  await pg.evaluate(async () => {
    const g = pgGrade(), r = g.rows.findIndex(tr => tr.dataset.pgNovo != null), c = g.cols.indexOf("tag");
    pgMarcar(g, { r, c }, { r, c });
    await pgColar("TAG-A\tDesc A\tPAINEL\tEL. 1\tunid\t1\t\t2\r\nTAG-B\tDesc B\tPAINEL\tEL. 2\tunid\t1\t\t3\r\nTAG-C\tDesc C\tPAINEL\tEL. 3\tunid\t1\t\t4");
  });
  await pg.waitForTimeout(500);
  const col1 = await pg.evaluate(() => toDados().itens.filter(i => i.pq === "eq1" && /^TAG-[ABC]$/.test(i.tag)).map(i => [i.tag, i.desc, toElev(i), i.base]));
  ok(col1.length === 3 && col1.every(x => x[3] > 0 && x[2].startsWith("EL.")), `3 linhas coladas viraram itens novos (${JSON.stringify(col1)})`);
  // Colar com o cabeçalho da planilha (casado pelo nome)
  await pg.evaluate(async () => {
    const g = pgGrade(), r = g.rows.findIndex(tr => tr.dataset.pgNovo != null), c = g.cols.indexOf("pq3");
    pgMarcar(g, { r, c }, { r, c });
    await pgColar("TAG\tDESCRIÇÃO\tPESO TOTAL (TAKEOFF)\tLISTA DE MATERIAL\tFABRICANTE\r\nTAG-H1\tPainel H1\t7\tLM-H\tWEG\r\nTAG-H2\tPainel H2\t8\tLM-H\tABB");
  });
  await pg.waitForTimeout(500);
  const col2 = await pg.evaluate(() => toDados().itens.filter(i => /^TAG-H/.test(i.tag)).map(i => [i.tag, i.base, i.lm, i.c?.FABRICANTE]));
  ok(col2.length === 2 && col2[0][1] === 7 && col2[0][2] === "LM-H" && col2[0][3] === "WEG", `colagem com cabeçalho casou as colunas (${JSON.stringify(col2)})`);
  ok(await pg.evaluate(() => toDados().itens.filter(i => i.pq === "eq1").length) === antes + 5, "5 itens novos na EQUIP. - 1");
  // Tela inteira sem rolagem vertical da página
  const rol = await pg.evaluate(() => document.scrollingElement.scrollHeight <= window.innerHeight + 1);
  ok(rol, "sem barra de rolagem vertical da página");
  await pg.screenshot({ path: "/tmp/takeoff-planilha.png" });
  await pg.evaluate(() => { pgTrocarModo("toitens", "tabela"); toF().pq = "cabos"; toF().lim = 150; desenhar(); });
  await pg.waitForTimeout(400);
  await pg.screenshot({ path: "/tmp/takeoff-tabela.png" });
  await pg.evaluate(() => { toF().pq = "cabos"; toNovoItem(); });
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: "/tmp/takeoff-novo-cabo.png" });

  await nav.close();
  if (erros.length) falhas.push(...erros.map(e => "erro JS: " + e));
  if (falhas.length) { console.error("\nFalhas:\n- " + falhas.join("\n- ")); process.exit(1); }
  console.log("\nOK: Take Off (colunas, Excel no modelo original, data do avanço, colar do Excel, item novo por tipo).");
})();
