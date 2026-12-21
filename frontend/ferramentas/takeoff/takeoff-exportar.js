// ------------------------------------------------------------------ Take Off: Excel completo no modelo de controle (pedido do MARLON, 09/12/2026)
/**
 * O botão "⭳ Excel" do Take Off gera UM arquivo com tudo, no modelo da planilha
 * "CONTROLE DE QUANTIDADES ELÉTRICA E INSTRUMENTAÇÃO":
 *   CONTROLE ELÉTRICO  – uma linha por item de montagem (todas as PQs, menos as de fornecimento), colunas A–AA iguais às da planilha,
 *                        com as mesmas fórmulas (HH, % avanço, duração, semana do último avanço) e os totais com SUBTOTAL (respeitam o filtro).
 *   RESUMO SEMANAL     – semana atual × semana de referência (última fechada antes da atual), por sub-área/atividade e por área.
 *   AVANÇO DETALHADO   – Área > Localização > Sub-área > Atividade, com ACM/executado/HH atuais e da semana de referência,
 *                        e a "foto" da semana à direita (R:AB), como na planilha.
 *   HISTÓRICO AVANÇO   – as semanas fechadas no sistema (Take Off › Painel › Fechar semana) e as que vieram da planilha.
 *   BASE CRON.         – Área > Localização > Sub-área > Atividade com quantidades, HH e % (base do cronograma).
 *   QUANTIDADES        – por grupo, semana anterior × atual (o importador lê de volta).
 *   Uma aba por PQ com o MESMO nome, as MESMAS colunas e a mesma ordem da planilha original (LANÇ. CABOS, INFRA, EQUIP. - 1...),
 *   pesos do critério na linha 5, executado/data de cada etapa e o controle de avanço; e a aba ITENS FORA ESCOPO (20/12/2026).
 * As fórmulas vão com o valor já calculado (abre certo em qualquer leitor) e o Excel recalcula se algo for mudado.
 * toMontarExcelControle não depende da tela: o teste em Node usa a mesma função.
 */

/** PQs que entram no CONTROLE ELÉTRICO e o texto da coluna FONTE DE DADOS (igual à planilha). */
const TO_FONTE = { bot: "ELÉTRICA - BOTOEIRAS", cabos: "ELÉTRICA - CABOS", eq1: "ELÉTRICA - EQUIP-1", eq2: "ELÉTRICA - EQUIP-2", eq3: "ELÉTRICA - EQUIP-3",
  eq4: "ELÉTRICA - EQUIP-4", ilum: "ELÉTRICA - ILUM. E FORÇA", infra: "ELÉTRICA - INFRA", spci: "SPCI - EQUIPAMENTOS" };
const toTit = s => String(s || "").toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|E)\b/g, x => x.toLowerCase());
const toEsp = s => String(s ?? "").replace(/\s+/g, " ").trim();

/** Sub-área e atividade do item: as da aba CONTROLE ELÉTRICO quando vieram da planilha; senão, pela PQ (mesmos nomes da planilha). */
function toSubAtv(it) {
  const c = it.ctl || {};
  if (c.sarea && c.atv) return [c.sarea, c.atv];
  const t = String([it.tipo, it.tipo1, it.desc].join(" ")).toUpperCase();
  const d = {
    cabos: ["Cabos", /CABO DE /.test(String(it.tipo1 || "").toUpperCase()) ? "Lançar " + toTit(it.tipo1) : "Lançar Cabo de Força"],
    infra: ["Infraestrutura", /LEITO/.test(t) ? "Montar Leito" : "Montar Eletroduto"],
    ilum: ["Iluminação", /PROJETOR/.test(t) ? "Montar Projetor" : /TOMADA/.test(t) ? "Montar Tomada" : /POSTE/.test(t) ? "Montar Poste" : "Montar Luminária"],
    spci: ["Equipamentos SPCI", "Montar SPCI"], bot: ["Botoeiras", "Montar Botoeira"]
  }[it.pq] || ["Equipamentos Elétricos", /PAINEL/.test(t) ? "Montar Painel" : "Montar Equipamentos Elétricos"];
  return [c.sarea || d[0], c.atv || d[1]];
}
/** Linha do CONTROLE ELÉTRICO de um item (valores; as fórmulas são postas na montagem da aba). */
function toLinhaControle(it, ctx) {
  const c = ctx.calc(it), k = it.ctl || {}, [sarea, atv] = toSubAtv(it);
  return { id: it.id, grp: ctx.grupo(it), fonte: k.fonte || TO_FONTE[it.pq] || "", proj: k.proj ?? it.des ?? "", lm: k.lm ?? it.lm ?? "",
    area: toEsp(k.area || it.area) || "(SEM ÁREA)", tipo: k.tipo || it.tipo || it.tipo1 || it.desc || "", de: k.de ?? it.c?.DE ?? "", para: k.para ?? it.c?.PARA ?? "",
    sarea, atv, tag: k.tag || it.tag || it.desc || "", loc: toEsp(k.loc || it.localiz || it.local) || "(SEM LOCAL)",
    // Quantidade real = PESO TOTAL (TAKEOFF) em todas as PQs, inclusive cabos (pedido do MARLON, 20/12/2026).
    n: c.base, ic: Number(k.ic ?? it.ih) || 0, eq: Number(k.eq) || 1, w: c.exe, x: c.acm, ult: c.ult || "" };
}
/** Soma por Área > Localização > Sub-área > Atividade (o que a aba AVANÇO DETALHADO mostra e o que "Fechar semana" guarda). */
function toDetalhe(itens, ctx) {
  const m = new Map();
  for (const it of itens) {
    if (!TO_FONTE[it.pq]) continue;
    const l = toLinhaControle(it, ctx), ch = [l.area, l.loc, l.sarea, l.atv].join("\u0001");
    const y = l.n ? l.x / l.n : 0, hh = l.n * l.ic;
    const d = m.get(ch) || { a: l.area, l: l.loc, s: l.sarea, t: l.atv, mat: 0, acm: 0, exe: 0, hh: 0 };
    d.mat += l.n; d.acm += l.x; d.exe += l.w; d.hh += hh * y; m.set(ch, d);
  }
  const r4 = v => Math.round(v * 1e4) / 1e4;
  return [...m.values()].map(d => ({ ...d, mat: r4(d.mat), acm: r4(d.acm), exe: r4(d.exe), hh: r4(d.hh) }))
    .sort((p, q) => p.a.localeCompare(q.a, "pt-BR") || p.l.localeCompare(q.l, "pt-BR") || p.s.localeCompare(q.s, "pt-BR") || p.t.localeCompare(q.t, "pt-BR"));
}

/**
 * Monta o arquivo. d = { itens, fora, semanas, hoje: "AAAA-MM-DD" }; ctx = { calc, grupo, pctEtapa, alertas, tac, pqs, semana(iso) }.
 * Devolve o workbook do SheetJS (X = XLSX / xlsx-js-style).
 */
function toMontarExcelControle(X, d, ctx) {
  const enc = (r, c) => X.utils.encode_cell({ r, c }), col = c => X.utils.encode_col(c);
  const AZ = "1F3864", VERDE = "375623", LAR = "FC4B04", AZ2 = "1F4E78", CLARO = "DDEBF7", VCL = "E2EFDA";
  const bordaFina = { style: "thin", color: { rgb: "BFBFBF" } }, borda = { top: bordaFina, bottom: bordaFina, left: bordaFina, right: bordaFina };
  const NUM = "#,##0.00", NUMT = '#,##0.00;\\-#,##0.00;"-"', PCT = "0.00%", PCT1 = "0.0%", DATA = "dd/mm/yyyy;;";
  const sCab = (cor, fonte = "FFFFFF") => ({ font: { bold: true, sz: 10, color: { rgb: fonte } }, fill: { fgColor: { rgb: cor } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: borda });
  const sTit = cor => ({ font: { bold: true, sz: 14, color: { rgb: cor } } });
  const sCel = (fmt, fundo, neg) => { const s = { font: { sz: 10, bold: !!neg }, border: borda, alignment: { vertical: "top" } }; if (fmt) s.numFmt = fmt; if (fundo) s.fill = { fgColor: { rgb: fundo } }; return s; };
  const serial = iso => { if (!iso) return ""; const [a, m, dd] = iso.split("-").map(Number); return (Date.UTC(a, m - 1, dd) - Date.UTC(1899, 11, 30)) / 864e5; };
  const put = (ws, r, c, v, s, f) => {
    const vazio = v === "" || v == null; if (vazio && !f && !s) return;
    const cel = vazio ? { t: "s", v: "" } : { t: typeof v === "number" ? "n" : "s", v };
    if (f) cel.f = f; if (s) cel.s = s; ws[enc(r, c)] = cel;
  };
  const fim = (ws, nr, nc) => { ws["!ref"] = X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, nr - 1), c: nc - 1 } }); };
  const r4 = v => Math.round((Number(v) || 0) * 1e4) / 1e4;
  const ano = d.ano || Number(d.hoje.slice(0, 4)), sem = d.sem || ctx.semana(d.hoje), cod = ano * 100 + sem, txtSem = `SEM ${String(sem).padStart(2, "0")}/${ano}`;
  const wb = X.utils.book_new();
  const CE = "'CONTROLE ELÉTRICO'", RS = "'RESUMO SEMANAL'", AD = "'AVANÇO DETALHADO'", HA = "'HISTÓRICO AVANÇO'";

  // ---------- CONTROLE ELÉTRICO
  const linhas = d.itens.filter(it => TO_FONTE[it.pq]).map(it => toLinhaControle(it, ctx))
    .sort((p, q) => p.area.localeCompare(q.area, "pt-BR") || p.loc.localeCompare(q.loc, "pt-BR") || p.sarea.localeCompare(q.sarea, "pt-BR") || p.atv.localeCompare(q.atv, "pt-BR") || p.id.localeCompare(q.id, "pt-BR"));
  const ce = {}, L0 = 5, LN = Math.max(L0, L0 + linhas.length - 1);
  put(ce, 0, 0, "CONTROLE ELÉTRICO – AVANÇO FÍSICO ACUMULADO PONDERADO", sTit(AZ));
  put(ce, 1, 0, `Gerado pelo VÉRTICE (Take Off) em ${d.hoje.split("-").reverse().join("/")} · ${txtSem}`, { font: { italic: true, sz: 9, color: { rgb: "595959" } } });
  put(ce, 1, 23, "Ponderado", { font: { bold: true, sz: 11 }, alignment: { horizontal: "center" } });
  const cabCE = [["ID ÚNICO", VERDE], ["TIPO EQUIP.", AZ], ["FONTE DE DADOS", AZ], ["Nº PROJETO ", AZ], ["Nº LM/LB", AZ], ["ÁREA", AZ], ["TIPO", AZ], ["DE", AZ], ["PARA ", AZ], ["SUB-ÁREA", AZ],
    ["ATIVIDADE", AZ], ["TAG", AZ], ["Localização", AZ], ["QUANTIDADE TOTAL (TAKEOFF)", VERDE], ["ÍNDICE (Hh/t)", AZ], ["HH TOTAL", AZ], ["HH Atividade", AZ], ["HH Real", AZ], ["% Avanço", AZ],
    ["Equipe", AZ], ["Duração", AZ], ["Qauntidade Material", AZ], ["Qtde Executada", VERDE], ["QTDE ACM", LAR], ["% CONCLUIDO", VERDE], ["Semana do último avanço", VERDE], ["Data do ultimo avanço", VERDE]];
  cabCE.forEach(([t, cor], c) => put(ce, 3, c, t, sCab(cor)));
  const tot = { n: 0, p: 0, r: 0, w: 0, x: 0 };
  linhas.forEach((l, i) => {
    const r = L0 - 1 + i, R = r + 1, p = l.n * l.ic, y = l.n ? l.x / l.n : 0, rr = p * y;
    tot.n += l.n; tot.p += p; tot.r += rr; tot.w += l.w; tot.x += l.x;
    [l.id, l.grp, l.fonte, l.proj, l.lm, l.area, l.tipo, l.de, l.para, l.sarea, l.atv, l.tag, l.loc].forEach((v, c) => put(ce, r, c, v, sCel(null, c === 1 ? "FFF2CC" : null)));
    put(ce, r, 13, r4(l.n), sCel(NUM, VCL));
    put(ce, r, 14, l.ic, sCel(NUM));
    put(ce, r, 15, r4(p), sCel(NUM), `N${R}*O${R}`);
    put(ce, r, 16, r4(p), sCel(NUM), `P${R}`);
    put(ce, r, 17, r4(rr), sCel(NUM), `Q${R}*Y${R}`);
    put(ce, r, 18, p ? r4(y) : 0, sCel(PCT), `IFERROR(R${R}/Q${R},0)`);
    put(ce, r, 19, l.eq, sCel(NUM));
    put(ce, r, 20, r4(p / (l.eq * 10 * 8.33)), sCel(NUM), `IFERROR(Q${R}/(T${R}*10*8.33),0)`);
    put(ce, r, 21, r4(l.n), sCel(NUM), `N${R}`);
    put(ce, r, 22, r4(l.w), sCel(NUM, VCL));
    put(ce, r, 23, r4(l.x), sCel(NUM, VCL));
    put(ce, r, 24, r4(y), sCel(PCT), `IFERROR(X${R}/N${R},0)`);
    put(ce, r, 25, l.ult ? "SEM_" + ctx.semana(l.ult) : "", sCel(), `IF(N(AA${R})=0,"","SEM_"&WEEKNUM(AA${R}))`);
    put(ce, r, 26, l.ult ? serial(l.ult) : "", sCel(DATA, VCL));
  });
  const sTot = fmt => ({ font: { bold: true, sz: 10, color: { rgb: AZ } }, fill: { fgColor: { rgb: "D9E1F2" } }, numFmt: fmt, border: borda });
  put(ce, 2, 12, "TOTAIS", { ...sTot(), alignment: { horizontal: "right" } });
  [[13, "N", tot.n], [15, "P", tot.p], [16, "Q", tot.p], [17, "R", tot.r], [21, "V", tot.n], [22, "W", tot.w], [23, "X", tot.x]]
    .forEach(([c, L, v]) => put(ce, 2, c, r4(v), sTot(NUM), `SUBTOTAL(9,${L}${L0}:${L}${LN})`));
  put(ce, 2, 18, tot.p ? r4(tot.r / tot.p) : 0, sTot(PCT), "IFERROR(R3/Q3,0)");
  fim(ce, LN, 27);
  ce["!merges"] = [{ s: { r: 1, c: 23 }, e: { r: 1, c: 24 } }];
  ce["!autofilter"] = { ref: `A4:AA${LN}` };
  // Visíveis só ID ÚNICO, TIPO EQUIP., TAG, Localização e de QUANTIDADE TOTAL até Data do último avanço (MARLON, 20/12/2026); C–K ficam ocultas.
  ce["!cols"] = [12, 22, 21, 30, 26, 20, 24, 26, 26, 20, 28, 30, 22, 13, 10, 12, 12, 12, 10, 8, 10, 12, 12, 12, 11, 14, 14].map((w, c) => c >= 2 && c <= 10 ? { wch: w, hidden: true } : { wch: w });
  ce["!rows"] = [{ hpt: 20 }, {}, {}, { hpt: 42 }];
  X.utils.book_append_sheet(wb, ce, "CONTROLE ELÉTRICO");

  // ---------- Histórico (semanas fechadas com o detalhe) e semana de referência
  const hist = [];
  (d.semanas || []).forEach(s => { if (!s.det?.length || !s.ano || !s.sem) return; const c = s.ano * 100 + s.sem;
    s.det.forEach(x => hist.push({ cod: c, sem: `SEM ${String(s.sem).padStart(2, "0")}/${s.ano}`, data: s.data || "", ...x })); });
  hist.sort((a, b) => a.cod - b.cod);
  const ref = hist.reduce((m, h) => h.cod < cod && h.cod > m ? h.cod : m, 0);
  const ant = new Map(); hist.filter(h => h.cod === ref).forEach(h => { const k = [h.a, h.l, h.s, h.t].join("\u0001"), o = ant.get(k) || { acm: 0, exe: 0, hh: 0 }; o.acm += +h.acm || 0; o.exe += +h.exe || 0; o.hh += +h.hh || 0; ant.set(k, o); });

  // ---------- AVANÇO DETALHADO
  const det = toDetalhe(d.itens, ctx), ad = {}, D0 = 5, DN = Math.max(D0, D0 + det.length - 1), H1 = Math.max(2, hist.length + 1);
  put(ad, 0, 0, "AVANÇO DETALHADO POR ATIVIDADE – mesma estrutura da BASE CRON (Área > Localização > Sub-área > Atividade)", sTit(AZ2));
  put(ad, 1, 17, "FECHAMENTO DA SEMANA → no VÉRTICE: Take Off › Painel › Fechar semana (guarda esta foto no HISTÓRICO AVANÇO)", { font: { bold: true, sz: 10 } });
  put(ad, 2, 0, "TOTAL (respeita o filtro)", { font: { bold: true, sz: 10 }, fill: { fgColor: { rgb: CLARO } } });
  const cabAD = ["ÁREA", "LOCALIZAÇÃO", "SUB-ÁREA", "ATIVIDADE", "QTDE MATERIAL", "QTDE ACM ANTERIOR", "QTDE ACM ATUAL", "AVANÇO SEMANA (ACM)", "QTDE EXEC. ANTERIOR", "QTDE EXEC. ATUAL",
    "AVANÇO SEMANA (EXEC.)", "HH REAL ANTERIOR", "HH REAL ATUAL", "AVANÇO SEMANA (HH)", "% CONCLUÍDO ATUAL", "% AVANÇO NA SEMANA"];
  cabAD.forEach((t, c) => put(ad, 3, c, t, sCab(AZ2)));
  ["COD_SEMANA", "SEMANA", "DATA SNAPSHOT", "ÁREA", "LOCALIZAÇÃO", "SUB-ÁREA", "ATIVIDADE", "QTDE MATERIAL", "QTDE ACM", "QTDE EXECUTADA", "HH REAL"].forEach((t, i) => put(ad, 3, 17 + i, t, sCab("D9D9D9", "000000")));
  const crit = R => `${CE}!$F$${L0}:$F$${LN},$A${R},${CE}!$M$${L0}:$M$${LN},$B${R},${CE}!$J$${L0}:$J$${LN},$C${R},${CE}!$K$${L0}:$K$${LN},$D${R}`;
  const critH = R => `${HA}!$A$2:$A$${H1},${RS}!$C$3,${HA}!$D$2:$D$${H1},$A${R},${HA}!$E$2:$E$${H1},$B${R},${HA}!$F$2:$F$${H1},$C${R},${HA}!$G$2:$G$${H1},$D${R}`;
  const semRef = `${RS}!$C$3=0`, sAD = sCel(NUMT);
  const somaAD = { e: 0, f: 0, g: 0, h: 0, i: 0, j: 0, k: 0, l: 0, m: 0, n: 0 };
  det.forEach((x, i) => {
    const r = D0 - 1 + i, R = r + 1, a = ant.get([x.a, x.l, x.s, x.t].join("\u0001")) || { acm: 0, exe: 0, hh: 0 }, tem = !!ref;
    [x.a, x.l, x.s, x.t].forEach((v, c) => put(ad, r, c, v, sCel()));
    const v = { e: x.mat, f: a.acm, g: x.acm, h: x.acm - a.acm, i: a.exe, j: x.exe, k: x.exe - a.exe, l: a.hh, m: x.hh, n: x.hh - a.hh };
    Object.keys(somaAD).forEach(k => somaAD[k] += v[k]);
    put(ad, r, 4, r4(v.e), sAD, `SUMIFS(${CE}!$V$${L0}:$V$${LN},${crit(R)})`);
    put(ad, r, 5, tem ? r4(v.f) : "", sAD, `IF(${semRef},"",SUMIFS(${HA}!$I$2:$I$${H1},${critH(R)}))`);
    put(ad, r, 6, r4(v.g), sAD, `SUMIFS(${CE}!$X$${L0}:$X$${LN},${crit(R)})`);
    put(ad, r, 7, tem ? r4(v.h) : "", sAD, `IF(${semRef},"",G${R}-F${R})`);
    put(ad, r, 8, tem ? r4(v.i) : "", sAD, `IF(${semRef},"",SUMIFS(${HA}!$J$2:$J$${H1},${critH(R)}))`);
    put(ad, r, 9, r4(v.j), sAD, `SUMIFS(${CE}!$W$${L0}:$W$${LN},${crit(R)})`);
    put(ad, r, 10, tem ? r4(v.k) : "", sAD, `IF(${semRef},"",J${R}-I${R})`);
    put(ad, r, 11, tem ? r4(v.l) : "", sAD, `IF(${semRef},"",SUMIFS(${HA}!$K$2:$K$${H1},${critH(R)}))`);
    put(ad, r, 12, r4(v.m), sAD, `SUMIFS(${CE}!$R$${L0}:$R$${LN},${crit(R)})`);
    put(ad, r, 13, tem ? r4(v.n) : "", sAD, `IF(${semRef},"",M${R}-L${R})`);
    put(ad, r, 14, x.mat ? r4(x.acm / x.mat) : 0, sCel(PCT1), `IF(E${R}=0,0,G${R}/E${R})`);
    put(ad, r, 15, tem && x.mat ? r4(v.h / x.mat) : "", sCel(PCT1), `IF(OR(${semRef},E${R}=0),"",H${R}/E${R})`);
    // Foto da semana (R:AB), como na planilha
    put(ad, r, 17, cod, sCel("0"), `${RS}!$C$2`); put(ad, r, 18, txtSem, sCel(), `${RS}!$D$1`); put(ad, r, 19, serial(d.hoje), sCel("dd/mm/yyyy"), "TODAY()");
    [["A", x.a], ["B", x.l], ["C", x.s], ["D", x.t]].forEach(([L, val], j) => put(ad, r, 20 + j, val, sCel(), `${L}${R}`));
    [["E", x.mat], ["G", x.acm], ["J", x.exe], ["M", x.hh]].forEach(([L, val], j) => put(ad, r, 24 + j, r4(val), sAD, `${L}${R}`));
  });
  const sTotAD = fmt => ({ font: { bold: true, sz: 10 }, fill: { fgColor: { rgb: CLARO } }, numFmt: fmt, border: borda });
  "EFGHIJKLMN".split("").forEach((L, j) => { const k = L.toLowerCase(), ehAnt = "fhikln".includes(k); put(ad, 2, 4 + j, ehAnt && !ref ? "" : r4(somaAD[k]), sTotAD(NUMT), `SUBTOTAL(9,${L}${D0}:${L}${DN})`); });
  put(ad, 2, 14, somaAD.e ? r4(somaAD.g / somaAD.e) : 0, sTotAD(PCT1), "IF(E3=0,0,G3/E3)");
  put(ad, 2, 15, ref && somaAD.e ? r4(somaAD.h / somaAD.e) : "", sTotAD(PCT1), `IF(OR(${semRef},E3=0),"",H3/E3)`);
  fim(ad, DN, 28);
  ad["!autofilter"] = { ref: `A4:P${DN}` };
  ad["!cols"] = [22, 24, 20, 30, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 11, 11, 3, 12, 13, 12, 18, 18, 18, 26, 13, 13, 13, 13].map(w => ({ wch: w }));
  ad["!rows"] = [{ hpt: 20 }, {}, {}, { hpt: 42 }];

  // ---------- RESUMO SEMANAL
  // Layout e cores iguais à planilha original (print do MARLON, 20/12/2026): semana em C1 (amarelo), código C2, referência C3,
  // conferências C5/C6, bloco por sub-área/atividade a partir da linha 8; coluna H (avanço em HH) oculta.
  const rs = {}, sLbl = { font: { bold: true, sz: 11 } }, sCx = fmt => ({ font: { sz: 11 }, border: borda, alignment: { horizontal: "right" }, numFmt: fmt });
  put(rs, 0, 0, "Semana atual", sLbl); put(rs, 0, 2, sem, { font: { bold: true, sz: 11, color: { rgb: "0000FF" } }, fill: { fgColor: { rgb: "FFFF00" } }, border: borda, alignment: { horizontal: "center" } });
  put(rs, 0, 3, txtSem, sLbl, `"SEM "&TEXT(C1,"00")&"/${ano}"`);
  put(rs, 1, 0, "Código da semana atual", sLbl); put(rs, 1, 2, cod, sCx("0"), `${ano}*100+C1`);
  put(rs, 2, 0, "Semana de referência (última salva antes da atual)", sLbl);
  put(rs, 2, 2, ref, sCx("0"), `SUMPRODUCT(MAX((${HA}!$A$2:$A$${H1}<C2)*${HA}!$A$2:$A$${H1}))`);
  put(rs, 2, 3, ref ? `SEM ${String(ref % 100).padStart(2, "0")}/${Math.floor(ref / 100)}` : "Sem histórico anterior – a semana atual é a BASE (avanço será calculado a partir da próxima semana)",
    { font: { bold: true, sz: 11, color: { rgb: ref ? "000000" : "C00000" } } }, `IF(C3=0,"Sem histórico anterior – a semana atual é a BASE (avanço será calculado a partir da próxima semana)","SEM "&TEXT(MOD(C3,100),"00")&"/"&INT(C3/100))`);
  put(rs, 4, 0, "Conferência: QTDE ACM total na CONTROLE ELÉTRICO", sLbl); put(rs, 4, 2, r4(tot.x), sCx(NUMT), `SUM(${CE}!$X$${L0}:$X$${LN})`);
  put(rs, 5, 0, "Conferência: QTDE ACM total listada no detalhe", sLbl); put(rs, 5, 2, r4(somaAD.g), sCx(NUMT), `SUM(${AD}!G${D0}:G${DN})`);
  const fecha = Math.abs(tot.x - somaAD.g) <= 0.001;
  put(rs, 5, 3, fecha ? "OK – todas as atividades da base estão no resumo" : "ATENÇÃO: o detalhe não fecha com a base – exporte de novo pelo VÉRTICE", { font: { bold: true, sz: 11, color: { rgb: fecha ? "000000" : "C00000" } } },
    `IF(ABS(C5-C6)>0.001,"ATENÇÃO: o detalhe não fecha com a base – exporte de novo pelo VÉRTICE","OK – todas as atividades da base estão no resumo")`);
  // Por sub-área / atividade
  const altura = [], sRs = fmt => { const s = { font: { sz: 11 }, border: borda, alignment: { vertical: "center" } }; if (fmt) s.numFmt = fmt; return s; };
  const sAv = { font: { bold: true, sz: 11, color: { rgb: VERDE } }, fill: { fgColor: { rgb: VCL } }, border: borda, numFmt: NUMT };
  const cabRS = ["QTDE MATERIAL", "QTDE ACM ANTERIOR", "QTDE ACM ATUAL", "AVANÇO SEMANA (ACM)", "AVANÇO SEMANA (EXEC.)", "AVANÇO SEMANA (HH)", "% CONCLUÍDO ATUAL", "% AVANÇO NA SEMANA"];
  /** Escreve um bloco (por sub-área/atividade ou por área). chaves = colunas de critério no detalhe; c0 = 1ª coluna de valores. */
  const bloco = (r0, titulo, rotulos, grupos, chaves) => {
    put(rs, r0, 0, titulo, { font: { bold: true, sz: 14, color: { rgb: AZ2 } } });
    rotulos.concat(cabRS).forEach((t, c) => put(rs, r0 + 1, c, t, { ...sCab(AZ2), font: { bold: true, sz: 11, color: { rgb: "FFFFFF" } } }));
    altura[r0 + 1] = { hpt: 46 };
    const c0 = rotulos.length, ini = r0 + 2, s = { e: 0, f: 0, g: 0, h: 0, k: 0, n: 0 };
    grupos.forEach((gk, i) => {
      const r = ini + i, R = r + 1, its = det.filter(x => chaves.every((ch, j) => x[ch] === gk[j]));
      const v = { e: 0, f: 0, g: 0, h: 0, k: 0, n: 0 };
      its.forEach(x => { const a = ant.get([x.a, x.l, x.s, x.t].join("\u0001")) || { acm: 0, exe: 0, hh: 0 }; v.e += x.mat; v.f += a.acm; v.g += x.acm; v.k += x.exe - a.exe; v.n += x.hh - a.hh; });
      v.h = v.g - v.f; Object.keys(s).forEach(k => s[k] += v[k]);
      gk.forEach((t, j) => put(rs, r, j, t, sRs()));
      const cr = chaves.map((ch, j) => `${AD}!$${"ABCD"[["a", "l", "s", "t"].indexOf(ch)]}$${D0}:$${"ABCD"[["a", "l", "s", "t"].indexOf(ch)]}$${DN},$${col(j)}${R}`).join(",");
      const C = j => col(c0 + j);
      put(rs, r, c0, r4(v.e), sRs(NUMT), `SUMIFS(${AD}!$E$${D0}:$E$${DN},${cr})`);
      put(rs, r, c0 + 1, ref ? r4(v.f) : "", sRs(NUMT), `IF($C$3=0,"",SUMIFS(${AD}!$F$${D0}:$F$${DN},${cr}))`);
      put(rs, r, c0 + 2, r4(v.g), sRs(NUMT), `SUMIFS(${AD}!$G$${D0}:$G$${DN},${cr})`);
      put(rs, r, c0 + 3, ref ? r4(v.h) : "", sAv, `IF($C$3=0,"",${C(2)}${R}-${C(1)}${R})`);
      put(rs, r, c0 + 4, ref ? r4(v.k) : "", sAv, `IF($C$3=0,"",SUMIFS(${AD}!$K$${D0}:$K$${DN},${cr}))`);
      put(rs, r, c0 + 5, ref ? r4(v.n) : "", sRs(NUMT), `IF($C$3=0,"",SUMIFS(${AD}!$N$${D0}:$N$${DN},${cr}))`);
      put(rs, r, c0 + 6, v.e ? r4(v.g / v.e) : 0, sRs(PCT1), `IF(${C(0)}${R}=0,0,${C(2)}${R}/${C(0)}${R})`);
      put(rs, r, c0 + 7, ref && v.e ? r4(v.h / v.e) : "", sRs(PCT1), `IF(OR($C$3=0,${C(0)}${R}=0),"",${C(3)}${R}/${C(0)}${R})`);
    });
    const rt = ini + grupos.length, R = rt + 1, sT = fmt => ({ font: { bold: true, sz: 11 }, fill: { fgColor: { rgb: CLARO } }, numFmt: fmt, border: borda }), C = j => col(c0 + j);
    for (let j = 0; j < c0; j++) put(rs, rt, j, j ? "" : "TOTAL", sT());
    [s.e, s.f, s.g, s.h, s.k, s.n].forEach((v, j) => put(rs, rt, c0 + j, j && j !== 2 && !ref ? "" : r4(v), sT(NUMT), `SUM(${C(j)}${ini + 1}:${C(j)}${rt})`));
    put(rs, rt, c0 + 6, s.e ? r4(s.g / s.e) : 0, sT(PCT1), `IF(${C(0)}${R}=0,0,${C(2)}${R}/${C(0)}${R})`);
    put(rs, rt, c0 + 7, ref && s.e ? r4(s.h / s.e) : "", sT(PCT1), `IF(OR($C$3=0,${C(0)}${R}=0),"",${C(3)}${R}/${C(0)}${R})`);
    return rt;
  };
  const uniq = (arr, f) => { const m = new Map(); arr.forEach(x => { const k = f(x); m.set(k.join("\u0001"), k); }); return [...m.values()]; };
  const porAtv = uniq(det, x => [x.s, x.t]).sort((a, b) => a[0].localeCompare(b[0], "pt-BR") || a[1].localeCompare(b[1], "pt-BR"));
  const fimAtv = bloco(7, "AVANÇO POR SUB-ÁREA / ATIVIDADE", ["SUB-ÁREA", "ATIVIDADE"], porAtv, ["s", "t"]);
  const porArea = uniq(det, x => [x.a]).sort((a, b) => (a[0] === "(SEM ÁREA)") - (b[0] === "(SEM ÁREA)") || a[0].localeCompare(b[0], "pt-BR"));
  const fimArea = bloco(fimAtv + 3, "AVANÇO POR ÁREA", ["ÁREA", ""], porArea.map(a => [a[0], ""]), ["a"]);
  fim(rs, fimArea + 1, 10);
  rs["!cols"] = [30, 34, 18, 18, 18, 18, 18, 18, 18, 18].map((w, c) => c === 7 ? { wch: w, hidden: true } : { wch: w });
  rs["!rows"] = altura;
  X.utils.book_append_sheet(wb, rs, "RESUMO SEMANAL");
  X.utils.book_append_sheet(wb, ad, "AVANÇO DETALHADO");

  // ---------- HISTÓRICO AVANÇO
  const ha = {};
  ["COD_SEMANA", "SEMANA", "DATA SNAPSHOT", "ÁREA", "LOCALIZAÇÃO", "SUB-ÁREA", "ATIVIDADE", "QTDE MATERIAL", "QTDE ACM", "QTDE EXECUTADA", "HH REAL"].forEach((t, c) => put(ha, 0, c, t, sCab("D9D9D9", "000000")));
  hist.forEach((h, i) => { const r = i + 1;
    [h.cod, h.sem, h.data ? serial(h.data) : "", h.a, h.l, h.s, h.t, r4(h.mat), r4(h.acm), r4(h.exe), r4(h.hh)]
      .forEach((v, c) => put(ha, r, c, v, sCel(c === 0 ? "0" : c === 2 ? "dd/mm/yyyy" : c >= 7 ? NUMT : null))); });
  fim(ha, Math.max(2, hist.length + 1), 11);
  ha["!autofilter"] = { ref: `A1:K${Math.max(2, hist.length + 1)}` };
  ha["!cols"] = [12, 13, 13, 22, 24, 20, 30, 14, 14, 14, 14].map(w => ({ wch: w }));

  // ---------- BASE CRON. (Área > Localização > Sub-área > Atividade, como a aba da planilha: quantidades, HH e % para o cronograma)
  const bc = {}, B0 = 5, grpBC = new Map();
  linhas.forEach(l => { const ch = [l.area, l.loc, l.sarea, l.atv].join("\u0001"), p = l.n * l.ic, y = l.n ? l.x / l.n : 0, g = grpBC.get(ch) || { a: l.area, l: l.loc, s: l.sarea, t: l.atv, n: 0, x: 0, w: 0, hh: 0, hr: 0, dur: 0, ult: "" };
    g.n += l.n; g.x += l.x; g.w += l.w; g.hh += p; g.hr += p * y; g.dur += p / (l.eq * 10 * 8.33); if (l.ult > g.ult) g.ult = l.ult; grpBC.set(ch, g); });
  const lbc = [...grpBC.values()].sort((p, q) => p.a.localeCompare(q.a, "pt-BR") || p.l.localeCompare(q.l, "pt-BR") || p.s.localeCompare(q.s, "pt-BR") || p.t.localeCompare(q.t, "pt-BR"));
  const BN = Math.max(B0, B0 + lbc.length - 1);
  put(bc, 0, 0, "BASE CRON. – AVANÇO POR ÁREA > LOCALIZAÇÃO > SUB-ÁREA > ATIVIDADE (base do cronograma)", sTit(AZ2));
  put(bc, 1, 0, `${txtSem} · HH ponderado pelo índice de cada item (CONTROLE ELÉTRICO)`, { font: { italic: true, sz: 9, color: { rgb: "595959" } } });
  ["ÁREA", "LOCALIZAÇÃO", "SUB-ÁREA", "ATIVIDADE", "QTDE MATERIAL", "QTDE ACM", "QTDE EXECUTADA", "% AVANÇO (QTDE)", "HH TOTAL", "HH REAL", "% AVANÇO (HH)", "DURAÇÃO (DIAS)", "DATA DO ÚLTIMO AVANÇO"]
    .forEach((t, c) => put(bc, 3, c, t, sCab(c < 4 ? AZ2 : c === 9 || c === 10 ? VERDE : AZ)));
  const critBC = R => `${CE}!$F$${L0}:$F$${LN},$A${R},${CE}!$M$${L0}:$M$${LN},$B${R},${CE}!$J$${L0}:$J$${LN},$C${R},${CE}!$K$${L0}:$K$${LN},$D${R}`;
  const sbc = { n: 0, x: 0, w: 0, hh: 0, hr: 0, dur: 0 };
  lbc.forEach((g, i) => {
    const r = B0 - 1 + i, R = r + 1; Object.keys(sbc).forEach(k => sbc[k] += g[k]);
    [g.a, g.l, g.s, g.t].forEach((v, c) => put(bc, r, c, v, sCel()));
    put(bc, r, 4, r4(g.n), sCel(NUMT), `SUMIFS(${CE}!$N$${L0}:$N$${LN},${critBC(R)})`);
    put(bc, r, 5, r4(g.x), sCel(NUMT), `SUMIFS(${CE}!$X$${L0}:$X$${LN},${critBC(R)})`);
    put(bc, r, 6, r4(g.w), sCel(NUMT), `SUMIFS(${CE}!$W$${L0}:$W$${LN},${critBC(R)})`);
    put(bc, r, 7, g.n ? r4(g.x / g.n) : 0, sCel(PCT), `IFERROR(F${R}/E${R},0)`);
    put(bc, r, 8, r4(g.hh), sCel(NUMT), `SUMIFS(${CE}!$Q$${L0}:$Q$${LN},${critBC(R)})`);
    put(bc, r, 9, r4(g.hr), sCel(NUMT), `SUMIFS(${CE}!$R$${L0}:$R$${LN},${critBC(R)})`);
    put(bc, r, 10, g.hh ? r4(g.hr / g.hh) : 0, sCel(PCT), `IFERROR(J${R}/I${R},0)`);
    put(bc, r, 11, r4(g.dur), sCel(NUMT), `SUMIFS(${CE}!$U$${L0}:$U$${LN},${critBC(R)})`);
    put(bc, r, 12, g.ult ? serial(g.ult) : "", sCel(DATA));
  });
  put(bc, 2, 3, "TOTAIS", { ...sTot(), alignment: { horizontal: "right" } });
  [[4, "E", sbc.n], [5, "F", sbc.x], [6, "G", sbc.w], [8, "I", sbc.hh], [9, "J", sbc.hr], [11, "L", sbc.dur]].forEach(([c, L, v]) => put(bc, 2, c, r4(v), sTot(NUMT), `SUBTOTAL(9,${L}${B0}:${L}${BN})`));
  put(bc, 2, 7, sbc.n ? r4(sbc.x / sbc.n) : 0, sTot(PCT), "IFERROR(F3/E3,0)"); put(bc, 2, 10, sbc.hh ? r4(sbc.hr / sbc.hh) : 0, sTot(PCT), "IFERROR(J3/I3,0)");
  fim(bc, BN, 13);
  bc["!autofilter"] = { ref: `A4:M${BN}` };
  bc["!cols"] = [22, 26, 20, 30, 14, 14, 14, 12, 14, 14, 12, 12, 14].map(w => ({ wch: w }));
  bc["!rows"] = [{ hpt: 20 }, {}, {}, { hpt: 42 }];
  X.utils.book_append_sheet(wb, bc, "BASE CRON.");

  // ---------- QUANTIDADES (por grupo: semana anterior × semana atual, como a aba da planilha; o importador lê de volta)
  const qd = {}, gAtu = {};
  d.itens.forEach(it => { const g = ctx.grupo(it) || "(sem grupo)", c = ctx.calc(it), x = gAtu[g] = gAtu[g] || { tot: 0, acm: 0, exe: 0, und: new Set() }; x.tot += c.base; x.acm += c.acm; x.exe += c.exe; if (it.und) x.und.add(it.und); });
  const semAnt = (d.semanas || []).filter(s2 => s2.grupos && ((s2.ano || ano) * 100 + s2.sem) < cod).sort((a, b) => ((a.ano || ano) * 100 + a.sem) - ((b.ano || ano) * 100 + b.sem)).pop();
  const gAnt = semAnt?.grupos || {}, nomesG = Object.keys(gAtu).sort((a, b) => a.localeCompare(b, "pt-BR"));
  put(qd, 0, 0, "QUANTIDADES POR GRUPO", sTit(AZ2));
  put(qd, 0, 8, semAnt ? `SEM ${String(semAnt.sem).padStart(2, "0")}` : "SEMANA ANTERIOR (sem semana fechada)", { font: { bold: true, sz: 11, color: { rgb: AZ2 } } });
  put(qd, 0, 13, `SEM ${String(sem).padStart(2, "0")}`, { font: { bold: true, sz: 11, color: { rgb: AZ2 } } });
  put(qd, 0, 18, `SEM ${String(sem).padStart(2, "0")} – REALIZADO NA SEMANA`, { font: { bold: true, sz: 11, color: { rgb: VERDE } } });
  [[1, "GRUPO"], [2, "UND"], [8, "QTDE TOTAL"], [9, "QTDE ACM (PONDERADA)"], [10, "QTDE EXECUTADA"], [11, "% PONDERADO"], [13, "QTDE TOTAL"], [14, "QTDE ACM (PONDERADA)"], [15, "QTDE EXECUTADA"], [16, "% PONDERADO"],
    [18, "AVANÇO PONDERADO"], [19, "AVANÇO EXECUTADO"]].forEach(([c, t]) => put(qd, 1, c, t, sCab(c >= 18 ? VERDE : c >= 13 ? AZ : c >= 8 ? "808080" : AZ2)));
  const sq = { at: 0, aa: 0, ae: 0, t: 0, a: 0, e: 0 };
  nomesG.forEach((g, i) => {
    const r = 2 + i, R = r + 1, x = gAtu[g], a = gAnt[g];
    put(qd, r, 1, g, sCel()); put(qd, r, 2, x.und.size === 1 ? [...x.und][0] : "", sCel());
    if (a) { put(qd, r, 8, r4(a.tot), sCel(NUMT)); put(qd, r, 9, r4(a.acm), sCel(NUMT)); put(qd, r, 10, r4(a.exe), sCel(NUMT)); put(qd, r, 11, a.tot ? r4(a.acm / a.tot) : 0, sCel(PCT), `IFERROR(J${R}/I${R},0)`); sq.at += a.tot; sq.aa += a.acm; sq.ae += a.exe; }
    else [8, 9, 10, 11].forEach(c => put(qd, r, c, "", sCel()));
    put(qd, r, 13, r4(x.tot), sCel(NUMT)); put(qd, r, 14, r4(x.acm), sCel(NUMT)); put(qd, r, 15, r4(x.exe), sCel(NUMT)); put(qd, r, 16, x.tot ? r4(x.acm / x.tot) : 0, sCel(PCT), `IFERROR(O${R}/N${R},0)`);
    put(qd, r, 18, a ? r4(x.acm - a.acm) : "", sCel(NUMT), a ? `O${R}-J${R}` : undefined); put(qd, r, 19, a ? r4(x.exe - a.exe) : "", sCel(NUMT), a ? `P${R}-K${R}` : undefined);
    sq.t += x.tot; sq.a += x.acm; sq.e += x.exe;
  });
  const rq = 2 + nomesG.length, RQ = rq + 1, sTq = fmt => ({ font: { bold: true, sz: 10 }, fill: { fgColor: { rgb: CLARO } }, numFmt: fmt, border: borda });
  put(qd, rq, 1, "TOTAL", sTq()); put(qd, rq, 2, "", sTq());
  [[8, "I", sq.at], [9, "J", sq.aa], [10, "K", sq.ae], [13, "N", sq.t], [14, "O", sq.a], [15, "P", sq.e]].forEach(([c, L, v]) => put(qd, rq, c, semAnt || c >= 13 ? r4(v) : "", sTq(NUMT), `SUM(${L}3:${L}${rq})`));
  put(qd, rq, 11, semAnt && sq.at ? r4(sq.aa / sq.at) : "", sTq(PCT), `IFERROR(J${RQ}/I${RQ},"")`); put(qd, rq, 16, sq.t ? r4(sq.a / sq.t) : 0, sTq(PCT), `IFERROR(O${RQ}/N${RQ},0)`);
  put(qd, rq, 18, semAnt ? r4(sq.a - sq.aa) : "", sTq(NUMT), semAnt ? `SUM(S3:S${rq})` : undefined); put(qd, rq, 19, semAnt ? r4(sq.e - sq.ae) : "", sTq(NUMT), semAnt ? `SUM(T3:T${rq})` : undefined);
  fim(qd, rq + 1, 20);
  qd["!cols"] = [3, 30, 8, 3, 3, 3, 3, 3, 14, 14, 14, 12, 3, 14, 14, 14, 12, 3, 14, 14].map(w => ({ wch: w }));
  qd["!rows"] = [{ hpt: 22 }, { hpt: 36 }];
  X.utils.book_append_sheet(wb, qd, "QUANTIDADES");
  X.utils.book_append_sheet(wb, ha, "HISTÓRICO AVANÇO");

  // ---------- Uma aba por PQ, igual à aba da planilha original (mesmo nome, mesmas colunas e na mesma ordem, critério com os pesos
  // na linha 5, executado e data de cada etapa, controle de avanço). Pedido do MARLON, 20/12/2026. O "Importar planilha" lê de volta.
  for (const pq of ctx.pqs) {
    const its = d.itens.filter(i => i.pq === pq.k); if (!its.length) continue;
    X.utils.book_append_sheet(wb, toAbaPqOriginal(X, pq, its, ctx, { put, fim, sCab, sCel, sTit, serial, borda, NUM, PCT, DATA, AZ, VERDE, LAR, VCL, txtSem }), pq.aba.slice(0, 31));
  }
  // ---------- ITENS FORA ESCOPO (mesmas colunas da aba da planilha)
  const fe = {}, cabFe = ["LOCAL", "LM", "REV", "DESENHO", "TIPO", "ELEVAÇÃO", "DESCRIÇÃO", "QTDE EXECUTADA", "DATA EXECUÇÃO"];
  cabFe.forEach((t, c) => put(fe, 0, c, t, sCab(AZ)));
  (d.fora || []).forEach((f, i) => [f.local || "", f.lm || "", f.rev ?? "", f.des || "", f.tipo || "", f.elev || "", f.desc || "", Number(f.q) || 0, f.d ? serial(f.d) : ""]
    .forEach((v, c) => put(fe, i + 1, c, v, sCel(c === 7 ? NUM : c === 8 ? DATA : null))));
  fim(fe, Math.max(2, (d.fora || []).length + 1), 9);
  fe["!cols"] = [22, 24, 6, 28, 14, 12, 50, 14, 14].map(w => ({ wch: w }));
  fe["!autofilter"] = { ref: `A1:I${Math.max(2, (d.fora || []).length + 1)}` };
  X.utils.book_append_sheet(wb, fe, "ITENS FORA ESCOPO");
  // Ordem das abas da planilha original; só CONTROLE ELÉTRICO, RESUMO SEMANAL, AVANÇO DETALHADO, BASE CRON. e QUANTIDADES ficam
  // visíveis (MARLON, 20/12/2026); as outras ficam ocultas (o "Importar planilha" continua lendo todas).
  const visiveis = ["BASE CRON.", "QUANTIDADES", "CONTROLE ELÉTRICO", "RESUMO SEMANAL", "AVANÇO DETALHADO"];
  const pqs = wb.SheetNames.filter(n => !visiveis.includes(n) && !["HISTÓRICO AVANÇO", "ITENS FORA ESCOPO"].includes(n));
  wb.SheetNames = [...pqs, "ITENS FORA ESCOPO", ...visiveis, "HISTÓRICO AVANÇO"];
  wb.Workbook = { Sheets: wb.SheetNames.map(n => ({ name: n, Hidden: visiveis.includes(n) ? 0 : 1 })) };
  wb.toCores = Object.fromEntries(wb.SheetNames.map(n => [n, n === "CONTROLE ELÉTRICO" ? VERDE : n === "AVANÇO DETALHADO" ? AZ2 : visiveis.includes(n) || n === "HISTÓRICO AVANÇO" ? null : "00B050"]).filter(x => x[1]));
  wb.toAtiva = "CONTROLE ELÉTRICO";
  return wb;
}

/**
 * Grava o .xlsx com o que a biblioteca não escreve: cor das abas (tabColor) e a aba que abre (CONTROLE ELÉTRICO).
 * Devolve os bytes do arquivo (Uint8Array).
 */
function toBytesXlsx(X, wb) {
  const dados = X.write(wb, { type: "array", bookType: "xlsx", compression: true });
  if (!X.CFB || (!wb.toCores && !wb.toAtiva)) return new Uint8Array(dados);
  const z = X.CFB.read(new Uint8Array(dados), { type: "array" }), dec = new TextDecoder(), enc = new TextEncoder();
  const ler = p => { const e = X.CFB.find(z, p); return e ? dec.decode(e.content) : null; };
  const gravar = (p, txt) => { const e = X.CFB.find(z, p); if (e) { e.content = enc.encode(txt); e.size = e.content.length; } };
  const ativa = wb.SheetNames.indexOf(wb.toAtiva);
  wb.SheetNames.forEach((n, i) => {
    const p = `/xl/worksheets/sheet${i + 1}.xml`; let x = ler(p); if (x == null) return;
    const cor = wb.toCores?.[n];
    if (cor) {
      const tab = `<tabColor rgb="FF${cor}"/>`;
      if (/<sheetPr\b[^>]*\/>/.test(x)) x = x.replace(/<sheetPr\b([^>]*)\/>/, `<sheetPr$1>${tab}</sheetPr>`);
      else if (/<sheetPr\b[^>]*>/.test(x)) x = x.replace(/<sheetPr\b([^>]*)>/, `<sheetPr$1>${tab}`);
      else x = x.replace(/(<worksheet\b[^>]*>)/, `$1<sheetPr>${tab}</sheetPr>`);
    }
    x = x.replace(/<sheetView\b([^>]*?)(\/?)>/, (m, a, f) => `<sheetView${a.replace(/\s*tabSelected="[^"]*"/, "")}${i === ativa ? ' tabSelected="1"' : ""}${f}>`);
    gravar(p, x);
  });
  if (ativa >= 0) {
    let w = ler("/xl/workbook.xml");
    if (w != null) {
      const primeira = (wb.Workbook?.Sheets || []).findIndex(s => !s.Hidden);
      const vista = `<bookViews><workbookView firstSheet="${Math.max(0, primeira)}" activeTab="${ativa}"/></bookViews>`;
      w = /<bookViews>[\s\S]*?<\/bookViews>/.test(w) ? w.replace(/<bookViews>[\s\S]*?<\/bookViews>/, vista) : w.replace(/(<sheets>)/, `${vista}$1`);
      gravar("/xl/workbook.xml", w);
    }
  }
  return new Uint8Array(X.CFB.write(z, { fileType: "zip", type: "array", compression: true }));
}

/**
 * Aba de uma PQ no formato da planilha original (FERRAMENTA TAKE OFF):
 *   linha 3 = totais (SUBTOTAL, respeitam o filtro); linha 5 = peso de cada etapa em cima da coluna dela;
 *   linha 6 = grupos (DADOS DO TAKE-OFF | AVANÇO FÍSICO POR CRITÉRIO | CONTROLE DE AVANÇO FÍSICO (RESUMO));
 *   linha 7 = cabeçalho com os nomes da planilha; dados a partir da linha 8.
 * Colunas de dados = as da aba importada (ctx.colunas), na mesma ordem; cada etapa = coluna do % (fórmula) + QTDE EXECUTADA
 * (ou INTER. 1 / INTER. 2, ou TESTES) + DATA EXECUÇÃO + relatórios; o controle tem QTDE ACM com a fórmula do critério.
 */
function toAbaPqOriginal(X, pq, its, ctx, k) {
  const { put, fim, sCab, sCel, sTit, serial, NUM, PCT, DATA, AZ, VERDE, LAR, VCL, txtSem } = k;
  const col = c => X.utils.encode_col(c), H = 6, D0 = 7, r4 = v => Math.round((Number(v) || 0) * 1e4) / 1e4;
  const cols = ctx.colunas(pq).slice();
  // Colunas que algum item tem e a lista da aba não (criadas no VÉRTICE ou coladas do Excel): entram antes do critério, nada se perde.
  const temCol = new Set(cols.map(c => ctx.norm(c.rot))), ultA = () => { let i = cols.length; while (i > 0 && cols[i - 1].lado === "d") i--; return i; };
  its.forEach(it => {
    Object.keys(it.c || {}).forEach(rot => { const n = ctx.norm(rot), nc = ctx.norm(ctx.rotCabo ? ctx.rotCabo(rot) : rot); if (ctx.retiradas?.includes(n.replace(/[^A-Z0-9]/g, "")) || temCol.has(nc)) return; if (!temCol.has(n)) { temCol.add(n); cols.splice(ultA(), 0, { rot, lado: "a" }); } });
    if (it.elev && ![...temCol].some(n => /^ELEV|^EL\.?$/.test(n))) { temCol.add("ELEVACAO"); cols.splice(ultA(), 0, { rot: "ELEVAÇÃO", lado: "a" }); }
  });
  const antes = cols.filter(c => c.lado !== "d"), depoisCols = cols.filter(c => c.lado === "d");
  const ws = {}, cab = [];   // cab[c] = { t, cor, w }
  const add = (t, cor, w) => { cab.push({ t, cor, w }); return cab.length - 1; };
  // Dados do take-off
  const cA = antes.map(c => ({ rot: c.rot, i: add(c.rot, /PESO TOTAL/.test(ctx.norm(c.rot)) ? VERDE : AZ, Math.min(40, Math.max(10, c.rot.length + 2))) }));
  const achar = re => cA.find(c => re.test(ctx.norm(c.rot)));
  const cBase = achar(/^PESO TOTAL \(TAKEOFF\)$/), cPc = pq.regra === "pecas" ? achar(/^QTD\. PC\/UNID\.$/) : null;
  // Critério: etapa (% com peso na linha 5) + subcolunas
  const c0 = cab.length, et = pq.etapas.map(e => {
    const x = { e, pc: add(e.nome.toUpperCase(), "548235", 12) };
    if (e.tipo === "pontas") { x.p1 = add("INTER. 1", VERDE, 9); x.p2 = add("INTER. 2", VERDE, 9); }
    else x.q = add(e.tipo === "ok" ? "TESTES" : "QTDE EXECUTADA", VERDE, 12);
    x.d = add("DATA EXECUÇÃO", VERDE, 12);
    const rels = []; its.forEach(it => Object.keys(it.e?.[e.k]?.rel || {}).forEach(r => { if (!rels.includes(r)) rels.push(r); }));
    if (!rels.length && pq.regra === "cabos" && e.k === "teste") rels.push("RCF – Relatório de Força", "RCC – Relatório de Continuidade");
    x.rel = rels.map(r => [r, add(r, VERDE, 16)]);
    return x;
  });
  // Controle de avanço
  const c1 = cab.length, ctl = {};
  [["acm", "QTDE ACM"], ["pacm", "% QTD ACM"], ["ant", "QTDE ANTERIOR"], ["atual", "QTD ATUAL"], ["pant", "% QTD ANTERIOR"], ["patual", "% QTD ATUAL"], ["unit", `VALOR UNITÁRIO (${ctx.tac})`],
    ["vt", "VALOR TOTAL ITEM"], ["va", "VALOR ACUMULADO (R$)"], ["med", "VALOR MEDIDO"], ["matual", "MEDIÇÃO ATUAL"], ["saldo", "SALDO (R$)"], ["hh", "HH TOTAL"], ["ult", "DATA ULT. AVANÇO"]]
    .forEach(([kk, t]) => { ctl[kk] = add(t, kk === "acm" ? LAR : "C65911", kk === "unit" || kk === "vt" || kk === "va" ? 15 : 12); });
  const cD = depoisCols.filter(c => !["QTDE ANTERIOR", "VALOR MEDIDO"].includes(ctx.norm(c.rot))).map(c => ({ rot: c.rot, i: add(c.rot, AZ, Math.min(40, Math.max(10, c.rot.length + 2))) }));
  if (!cols.some(c => ctx.norm(c.rot) === "ID UNICO")) cD.push({ rot: "ID ÚNICO", i: add("ID ÚNICO", AZ, 12), id: true });
  const nc = cab.length, L = i => col(i);
  // Títulos, pesos, grupos e cabeçalho
  put(ws, 0, 0, "CONTROLE DE QUANTIDADES ELÉTRICA E INSTRUMENTAÇÃO – TAKE OFF", sTit(AZ));
  put(ws, 1, 0, `${pq.aba} · ${pq.nome} · ${txtSem} · gerado pelo VÉRTICE`, { font: { italic: true, sz: 9, color: { rgb: "595959" } } });
  put(ws, 4, Math.max(0, c0 - 1), "PESO DA ETAPA →", { font: { bold: true, sz: 9 }, alignment: { horizontal: "right" } });
  et.forEach(x => put(ws, 4, x.pc, x.e.peso, { font: { bold: true, sz: 10 }, fill: { fgColor: { rgb: "FFFF00" } }, numFmt: "0.00%", alignment: { horizontal: "center" }, border: k.borda }));
  const grupo = (c, t, ate, cor) => { put(ws, H - 1, c, t, sCab(cor)); for (let z = c + 1; z <= ate; z++) put(ws, H - 1, z, "", sCab(cor)); return { s: { r: H - 1, c }, e: { r: H - 1, c: ate } }; };
  const merges = [grupo(0, "DADOS DO TAKE-OFF", c0 - 1, AZ), grupo(c0, "AVANÇO FÍSICO POR CRITÉRIO", c1 - 1, VERDE), grupo(c1, "CONTROLE DE AVANÇO FÍSICO (RESUMO)", nc - 1, "C65911")];
  cab.forEach((h, c) => put(ws, H, c, h.t, sCab(h.cor)));
  // Linhas
  const B = cBase ? L(cBase.i) : null, tot = { base: 0, acm: 0, vt: 0, va: 0, hh: 0 };
  its.forEach((it, n) => {
    const r = D0 + n, R = r + 1, c = ctx.calc(it), lim = q => B ? `IF($${B}${R}>0,MIN(N(${q}${R}),$${B}${R}),N(${q}${R}))` : `N(${q}${R})`;
    tot.base += c.base; tot.acm += c.acm; tot.vt += c.vt; tot.va += c.va; tot.hh += c.hh;
    cA.forEach(({ rot, i }) => {
      let v = ctx.norm(rot) === "ID UNICO" ? it.id : ctx.valor(it, rot); if (v == null) v = "";
      if (cBase && i === cBase.i) v = c.base;
      put(ws, r, i, v, sCel(typeof v === "number" ? NUM : null, cBase && i === cBase.i ? VCL : null));
    });
    et.forEach(x => {
      const ex = it.e?.[x.e.k] || {}, pct = ctx.pctEtapa(pq, it, x.e);
      let f;
      if (x.e.tipo === "pontas") f = `IF(AND(N(${L(x.p1)}${R})=1,N(${L(x.p2)}${R})=1),1,IF(N(${L(x.p1)}${R})=1,0.5,0))`;
      else if (x.e.tipo === "ok") f = `IF(N(${L(x.q)}${R})=1,1,0)`;
      else { const T = pq.regra === "pecas" && cPc ? L(cPc.i) : B; f = T ? `IFERROR(N(${L(x.q)}${R})/${T}${R},0)` : undefined; }
      put(ws, r, x.pc, r4(pct), sCel(PCT), f);
      if (x.e.tipo === "pontas") { put(ws, r, x.p1, Number(ex.p1) === 1 ? 1 : "", sCel("0", VCL)); put(ws, r, x.p2, Number(ex.p2) === 1 ? 1 : "", sCel("0", VCL)); }
      else put(ws, r, x.q, ex.q ? Number(ex.q) : "", sCel(x.e.tipo === "ok" ? "0" : NUM, VCL));
      put(ws, r, x.d, ex.d ? serial(ex.d) : "", sCel(DATA, VCL));
      x.rel.forEach(([rot, i]) => put(ws, r, i, ex.rel?.[rot] ?? "", sCel()));
    });
    // QTDE ACM pelo critério da PQ (igual a toAcm)
    let fAcm;
    if (pq.regra === "cabos") {
      const [lc, ic, tc] = ["lanc", "inter", "teste"].map(kk => et.find(x => x.e.k === kk));
      const Lm = lim(L(lc.q));
      fAcm = `${Lm}*0.8+IF(N(${L(tc.q)}${R})=1,${Lm},0)*0.1+IF(AND(N(${L(ic.p1)}${R})=1,N(${L(ic.p2)}${R})=1),${Lm},0)*0.1`;
    } else if (pq.regra === "pecas" && cPc) fAcm = `IF(N(${L(cPc.i)}${R})>0,MIN(N(${L(et[0].q)}${R}),${L(cPc.i)}${R})/${L(cPc.i)}${R}*${B || 0}${B ? R : ""},0)`;
    else fAcm = et.map(x => `${lim(L(x.q))}*${x.e.peso}`).join("+");
    const A = L(ctl.acm), BB = B ? `${B}${R}` : "0";
    put(ws, r, ctl.acm, c.acm, sCel(NUM, "FCE4D6"), fAcm);
    put(ws, r, ctl.pacm, r4(c.pct), sCel(PCT), `IFERROR(${A}${R}/${BB},0)`);
    put(ws, r, ctl.ant, c.ant || 0, sCel(NUM));
    put(ws, r, ctl.atual, r4(c.acm - c.ant), sCel(NUM), `${A}${R}-${L(ctl.ant)}${R}`);
    put(ws, r, ctl.pant, c.base ? r4(c.ant / c.base) : 0, sCel(PCT), `IFERROR(${L(ctl.ant)}${R}/${BB},0)`);
    put(ws, r, ctl.patual, c.base ? r4((c.acm - c.ant) / c.base) : 0, sCel(PCT), `IFERROR(${L(ctl.atual)}${R}/${BB},0)`);
    put(ws, r, ctl.unit, c.unit || 0, sCel(NUM));
    put(ws, r, ctl.vt, Math.round(c.vt * 100) / 100, sCel(NUM), `${L(ctl.unit)}${R}*${BB}`);
    put(ws, r, ctl.va, Math.round(c.va * 100) / 100, sCel(NUM), `${L(ctl.vt)}${R}*${L(ctl.pacm)}${R}`);
    put(ws, r, ctl.med, c.med || 0, sCel(NUM));
    put(ws, r, ctl.matual, Math.round(c.atual * 100) / 100, sCel(NUM), `${L(ctl.va)}${R}-${L(ctl.med)}${R}`);
    put(ws, r, ctl.saldo, Math.round((c.vt - c.va) * 100) / 100, sCel(NUM), `${L(ctl.vt)}${R}-${L(ctl.va)}${R}`);
    put(ws, r, ctl.hh, Math.round(c.hh * 100) / 100, sCel(NUM));
    put(ws, r, ctl.ult, c.ult ? serial(c.ult) : "", sCel(DATA));
    cD.forEach(({ rot, i, id }) => { const v = id || ctx.norm(rot) === "ID UNICO" ? it.id : ctx.valor(it, rot); put(ws, r, i, v ?? "", sCel(typeof v === "number" ? NUM : null)); });
  });
  // Totais (linha 3)
  const DN = D0 + Math.max(1, its.length), sT = fmt => ({ font: { bold: true, sz: 10, color: { rgb: AZ } }, fill: { fgColor: { rgb: "D9E1F2" } }, numFmt: fmt, border: k.borda });
  put(ws, 2, Math.max(0, (cBase ? cBase.i : c0) - 1), "TOTAIS", { ...sT(), alignment: { horizontal: "right" } });
  const subt = (c, v) => put(ws, 2, c, r4(v), sT(NUM), `SUBTOTAL(9,${L(c)}${D0 + 1}:${L(c)}${DN})`);
  if (cBase) subt(cBase.i, tot.base);
  subt(ctl.acm, tot.acm); subt(ctl.vt, tot.vt); subt(ctl.va, tot.va); subt(ctl.hh, tot.hh);
  put(ws, 2, ctl.pacm, tot.base ? r4(tot.acm / tot.base) : 0, sT(PCT), cBase ? `IFERROR(${L(ctl.acm)}3/${L(cBase.i)}3,0)` : undefined);
  fim(ws, DN, nc);
  ws["!merges"] = merges.filter(m => m.e.c >= m.s.c);
  ws["!autofilter"] = { ref: `A${H + 1}:${L(nc - 1)}${DN}` };
  ws["!cols"] = cab.map(h => ({ wch: h.w }));
  ws["!rows"] = [{ hpt: 20 }, {}, {}, {}, {}, { hpt: 18 }, { hpt: 44 }];
  return ws;
}

/**
 * Semana sugerida (a numeração da obra não é a WEEKNUM do Excel: a planilha SEM 49 é de 09/12/2026):
 * última semana fechada com detalhe + 1; se ela foi fechada nesta mesma semana do calendário, ela mesma.
 */
function toSemSugerida(semanas, hojeIso, semanaExcel) {
  const l = (semanas || []).filter(s => s.det?.length && s.ano && s.sem).sort((a, b) => (a.ano * 100 + a.sem) - (b.ano * 100 + b.sem)).pop();
  if (!l) return { ano: Number(hojeIso.slice(0, 4)), sem: semanaExcel(hojeIso) };
  const seg = iso => { const t = new Date(iso + "T12:00:00"); t.setDate(t.getDate() - (t.getDay() + 6) % 7); return t.toISOString().slice(0, 10); };
  if (l.data && seg(l.data) === seg(hojeIso)) return { ano: l.ano, sem: l.sem };
  return l.sem >= 53 ? { ano: l.ano + 1, sem: 1 } : { ano: l.ano, sem: l.sem + 1 };
}
/** Botão "⭳ Excel" do Take Off: pergunta a semana e gera o arquivo completo no modelo de controle. */
function toExportar() {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda não carregou. Tente de novo em instantes.");
  const t = toDados(); if (!t.itens.length) return aviso("O Take Off ainda não tem itens.");
  const sg = toSemSugerida(t.semanas, hoje(), toSemana), ref = (t.semanas || []).filter(s => s.det?.length).map(s => `SEM ${String(s.sem).padStart(2, "0")}/${s.ano}`);
  dialogo("Exportar Excel completo", `<p>Um arquivo só, no modelo da planilha original: <b>CONTROLE ELÉTRICO</b>, <b>RESUMO SEMANAL</b>, <b>AVANÇO DETALHADO</b>, <b>BASE CRON.</b>, <b>QUANTIDADES</b>, <b>HISTÓRICO AVANÇO</b>
      e as abas das PQs com os mesmos nomes e colunas da planilha (${TO_PQS.filter(p => t.itens.some(i => i.pq === p.k)).map(p => esc(p.aba)).join(", ")}) + ITENS FORA ESCOPO.</p>
    <div class="linha-campos"><label>Ano<input type="number" id="toXAno" value="${sg.ano}"></label><label>Semana atual<input type="number" id="toXSem" min="1" max="53" value="${sg.sem}"></label></div>
    <p class="mudo">${ref.length ? `O RESUMO SEMANAL compara com a última semana fechada antes desta (fechadas: ${esc(ref.slice(-6).join(", "))}).` : "Nenhuma semana fechada ainda: o avanço da semana aparece depois do primeiro “Fechar semana” (Painel)."}</p>`,
    [{ texto: "Cancelar" }, { texto: "Exportar", classe: "primario", acao: () => {
      const ano = Number(val("toXAno")) || sg.ano, sem = Number(val("toXSem")) || sg.sem;
      aviso("Montando o Excel completo do Take Off…");
      setTimeout(() => {
        try {
          const wb = toMontarExcelControle(XLSX, { itens: t.itens, fora: t.fora, semanas: t.semanas, hoje: hoje(), ano, sem }, toCtxExcel());
          const blob = new Blob([toBytesXlsx(XLSX, wb)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), a = document.createElement("a");
          a.href = URL.createObjectURL(blob); a.download = `CONTROLE DE QUANTIDADES ELETRICA E INSTRUMENTACAO - SEM ${String(sem).padStart(2, "0")}.xlsx`;
          document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        } catch (e) { console.error(e); aviso("Não consegui gerar o Excel: " + (e.message || e)); }
      }, 30);
    } }]);
}
const toCtxExcel = () => ({ calc: toCalc, grupo: toGrupo, pctEtapa: toPctEtapa, alertas: toAlertas, tac: toTac(), pqs: TO_PQS, semana: toSemana,
  colunas: pq => toColunasPq(pq, toDados().cfg), valor: toValorCol, norm: toNorm, rotCabo: toRotCabo, retiradas: TO_COLS_RETIRADAS.map(toSoAlnum) });

if (typeof module !== "undefined") module.exports = { toMontarExcelControle, toBytesXlsx, toAbaPqOriginal, toSemSugerida, toDetalhe, toLinhaControle, TO_FONTE };
