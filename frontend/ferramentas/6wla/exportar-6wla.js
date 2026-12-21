// VÉRTICE · Exportar o 6WLA em Excel no modelo da planilha 6WLA:
// abas DASHBOARD (indicadores, tabelas e gráficos nativos do Excel), CONT. DE RESTRIÇÕES (lookahead com o checklist 6M+S),
// PLANO DE AÇÃO e CARTILHA. O .xlsx é montado aqui (XML do Office + zip), sem biblioteca: a SheetJS gratuita não grava gráficos nem cores.

// ---- Zip (deflate pelo navegador quando houver CompressionStream; senão, sem compressão)
const XW_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function xwCrc(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = XW_CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function xwDeflate(b) {
  if (typeof CompressionStream === "undefined") return null;
  try { const s = new Blob([b]).stream().pipeThrough(new CompressionStream("deflate-raw")); return new Uint8Array(await new Response(s).arrayBuffer()); } catch (e) { return null; }
}
async function xwZip(arquivos) {
  const enc = new TextEncoder(), partes = [], central = []; let pos = 0;
  const agora = new Date(), hora = (agora.getHours() << 11) | (agora.getMinutes() << 5) | (agora.getSeconds() >> 1), dia = ((agora.getFullYear() - 1980) << 9) | ((agora.getMonth() + 1) << 5) | agora.getDate();
  for (const [nome, txt] of arquivos) {
    const dados = typeof txt === "string" ? enc.encode(txt) : txt, nm = enc.encode(nome), crc = xwCrc(dados), z = await xwDeflate(dados), comp = z && z.length < dados.length ? z : dados, met = comp === dados ? 0 : 8;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, met, true); h.setUint16(10, hora, true); h.setUint16(12, dia, true);
    h.setUint32(14, crc, true); h.setUint32(18, comp.length, true); h.setUint32(22, dados.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
    partes.push(new Uint8Array(h.buffer), nm, comp);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, met, true); c.setUint16(12, hora, true); c.setUint16(14, dia, true);
    c.setUint32(16, crc, true); c.setUint32(20, comp.length, true); c.setUint32(24, dados.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, pos, true);
    central.push(new Uint8Array(c.buffer), nm);
    pos += 30 + nm.length + comp.length;
  }
  const tamC = central.reduce((s, x) => s + x.length, 0), fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true); fim.setUint32(12, tamC, true); fim.setUint32(16, pos, true);
  return new Blob([...partes, ...central, new Uint8Array(fim.buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

// ---- Planilha (células, estilos, mesclas, congelar, filtro, larguras)
const xwEsc = s => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const xwCol = n => { let s = ""; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const xwRef = (r, c) => xwCol(c) + (r + 1);
const xwData = d => d == null || d === "" ? null : { d: typeof d === "number" ? d : diaDe(d) };
// Estilos (índice em cellXfs): ver xwEstilos().
const XS = { tit: 1, cab: 2, txt: 3, data: 4, pct: 5, int: 6, rTxt: 7, rData: 8, rPct: 9, v0: 10, v1: 11, v2: 12, v3: 13, prog: 14, bar: 15, kRot: 16, kVal: 17, sub: 18, fImp: 19, fNao: 20, fOk: 21, wrap: 22, pct1: 23, grupo: 24, blTit: 25, np: 26, kPct: 27 };
// Estilos montados na hora (cores configuradas no 6WLA): índice a partir do fim dos fixos.
const XW_BASE = 28; let XW_DIN = [];
const xwHex = c => { let h = String(c || "").replace("#", "").toUpperCase(); if (h.length === 3) h = h.split("").map(x => x + x).join(""); return /^[0-9A-F]{6}$/.test(h) ? h : "000000"; };
/** o = { fill, font, b (negrito), fmt: "data" | "pct", al: "c" | "l", wrap } */
function xwSt(o) { const k = JSON.stringify(o); let i = XW_DIN.findIndex(x => x.k === k); if (i < 0) { XW_DIN.push({ k, o }); i = XW_DIN.length - 1; } return XW_BASE + i; }
function xwPlanilha() {
  return { cel: new Map(), merges: [], larg: [], altura: {}, nivel: {}, set(r, c, v, s) { if (!this.cel.has(r)) this.cel.set(r, new Map()); this.cel.get(r).set(c, { v, s }); },
    linha(r, c0, vals, s) { vals.forEach((v, i) => this.set(r, c0 + i, v, Array.isArray(s) ? s[i] : s)); } };
}
function xwSheetXml(p, { congelar, filtro, grade = true, desenho, aba, ajustar } = {}) {
  const linhas = [...p.cel.keys()].sort((a, b) => a - b).map(r => {
    const cs = [...p.cel.get(r).entries()].sort((a, b) => a[0] - b[0]).map(([c, { v, s }]) => {
      const ref = xwRef(r, c), st = s ? ` s="${s}"` : "";
      if (v == null || v === "") return `<c r="${ref}"${st}/>`;
      if (typeof v === "object" && v.d != null) return `<c r="${ref}"${st}><v>${v.d + 25569}</v></c>`;
      if (typeof v === "number" && isFinite(v)) return `<c r="${ref}"${st}><v>${v}</v></c>`;
      return `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${xwEsc(v)}</t></is></c>`;
    }).join("");
    const h = p.altura[r], nv = Math.min(7, p.nivel[r] || 0); return `<row r="${r + 1}"${h ? ` ht="${h}" customHeight="1"` : ""}${nv ? ` outlineLevel="${nv}"` : ""}>${cs}</row>`;
  }).join("");
  let pane = "";
  if (congelar) {
    const [lin, col] = congelar, ap = lin && col ? "bottomRight" : lin ? "bottomLeft" : "topRight";
    pane = `<pane${col ? ` xSplit="${col}"` : ""}${lin ? ` ySplit="${lin}"` : ""} topLeftCell="${xwRef(lin, col)}" activePane="${ap}" state="frozen"/><selection pane="${ap}"/>`;
  }
  const cols = p.larg.length ? `<cols>${p.larg.map((w, i) => w ? `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>` : "").join("")}</cols>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${aba || ajustar ? `<sheetPr>${aba ? `<tabColor rgb="FF${aba}"/>` : ""}${Object.keys(p.nivel).length ? `<outlinePr summaryBelow="0"/>` : ""}${ajustar ? `<pageSetUpPr fitToPage="1"/>` : ""}</sheetPr>` : ""}<sheetViews><sheetView workbookViewId="0"${grade ? "" : ` showGridLines="0"`}>${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"${Object.keys(p.nivel).length ? ` outlineLevelRow="${Math.min(7, Math.max(...Object.values(p.nivel)))}"` : ""}/>${cols}<sheetData>${linhas}</sheetData>${filtro ? `<autoFilter ref="${filtro}"/>` : ""}${p.merges.length ? `<mergeCells count="${p.merges.length}">${p.merges.map(m => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape"${ajustar ? ` fitToWidth="1" fitToHeight="0"` : ""}/>${desenho ? `<drawing r:id="rId1"/>` : ""}</worksheet>`;
}
function xwEstilos() {
  const fonts = [`<font><sz val="10"/><name val="Calibri"/></font>`, `<font><b/><sz val="10"/><name val="Calibri"/></font>`, `<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>`,
    `<font><b/><sz val="16"/><color rgb="FF1F2A44"/><name val="Calibri"/></font>`, `<font><b/><sz val="10"/><color rgb="FFE0413A"/><name val="Calibri"/></font>`, `<font><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>`,
    `<font><b/><sz val="20"/><color rgb="FF1F2A44"/><name val="Calibri"/></font>`, `<font><i/><sz val="10"/><color rgb="FF6B7280"/><name val="Calibri"/></font>`, `<font><b/><sz val="10"/><color rgb="FFC62828"/><name val="Calibri"/></font>`,
    `<font><b/><sz val="10"/><color rgb="FFE65100"/><name val="Calibri"/></font>`, `<font><b/><sz val="10"/><color rgb="FF2E7D32"/><name val="Calibri"/></font>`, `<font><b/><sz val="12"/><color rgb="FF1F2A44"/><name val="Calibri"/></font>`,
    `<font><sz val="10"/><color rgb="FF8A94A6"/><name val="Calibri"/></font>`];
  const cor = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const fills = [`<fill><patternFill patternType="none"/></fill>`, `<fill><patternFill patternType="gray125"/></fill>`, cor("1F2A44"), cor("E9ECF1"), cor("1E88E5"), cor("2EAA4F"), cor("F5A800"), cor("E53935"), cor("2E9E5B"), cor("FDE8E8"), cor("FFF1E0"), cor("E6F4EA"), cor("F3F5F9"), cor("404040")];
  const borders = [`<border><left/><right/><top/><bottom/><diagonal/></border>`, `<border><left style="thin"><color rgb="FFD0D5DD"/></left><right style="thin"><color rgb="FFD0D5DD"/></right><top style="thin"><color rgb="FFD0D5DD"/></top><bottom style="thin"><color rgb="FFD0D5DD"/></bottom><diagonal/></border>`];
  // [numFmt, font, fill, border, alinhamento]
  const x = (n, f, fi, b, al = "") => `<xf numFmtId="${n}" fontId="${f}" fillId="${fi}" borderId="${b}" xfId="0"${n ? ` applyNumberFormat="1"` : ""}${f ? ` applyFont="1"` : ""}${fi ? ` applyFill="1"` : ""}${b ? ` applyBorder="1"` : ""}${al ? ` applyAlignment="1"><alignment ${al}/></xf>` : "/>"}`;
  const C = `horizontal="center" vertical="center"`, V = `vertical="center"`;
  const xfs = [x(0, 0, 0, 0), x(0, 3, 0, 0), x(0, 2, 2, 1, `${C} wrapText="1"`), x(0, 0, 0, 1, V), x(164, 0, 0, 1, C), x(9, 0, 0, 1, C), x(0, 0, 0, 1, C),
    x(0, 1, 3, 1, V), x(164, 1, 3, 1, C), x(9, 1, 3, 1, C), x(0, 2, 4, 1, C), x(0, 2, 5, 1, C), x(0, 2, 6, 1, C), x(0, 2, 7, 1, C), x(0, 4, 0, 1, C), x(0, 0, 8, 1, C),
    x(0, 7, 12, 1, `${C} wrapText="1"`), x(0, 6, 12, 1, C), x(0, 7, 0, 0), x(0, 8, 9, 1, C), x(0, 9, 10, 1, C), x(0, 10, 11, 1, C), x(0, 0, 0, 1, `vertical="top" wrapText="1"`),
    x(165, 0, 0, 1, C), x(0, 2, 13, 1, C), x(0, 11, 0, 0), x(0, 12, 0, 1, C), x(165, 6, 12, 1, C)];
  if (xfs.length !== XW_BASE) throw new Error("estilos fixos mudaram: ajuste XW_BASE");
  XW_DIN.forEach(({ o }) => {
    fonts.push(`<font>${o.b ? "<b/>" : ""}<sz val="10"/><color rgb="FF${xwHex(o.font || "1B1B1B")}"/><name val="Calibri"/></font>`);
    let fi = 0; if (o.fill) { fills.push(cor(xwHex(o.fill))); fi = fills.length - 1; }
    // bl/br = linha vermelha traço-ponto da janela de blindagem (S1 à esquerda, S2 à direita); bb = borda de baixo grossa.
    let bo = 1; if (o.bb || o.bl || o.br) { const fino = `style="thin"><color rgb="FFD0D5DD"/>`;
      borders.push(`<border>${o.bl ? `<left style="mediumDashDot"><color rgb="FF${xwHex(o.bl)}"/></left>` : `<left ${fino}</left>`}${o.br ? `<right style="mediumDashDot"><color rgb="FF${xwHex(o.br)}"/></right>` : `<right ${fino}</right>`}<top ${fino}</top>${o.bb ? `<bottom style="thick"><color rgb="FF${xwHex(o.bb)}"/></bottom>` : `<bottom ${fino}</bottom>`}<diagonal/></border>`); bo = borders.length - 1; }
    xfs.push(x(o.fmt === "data" ? 164 : o.fmt === "pct" ? 9 : 0, fonts.length - 1, fi, bo, `${o.al === "c" ? C : V}${o.wrap ? ` wrapText="1"` : ""}`));
  });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts><fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}

// ---- Gráficos nativos (rosca e barras), lendo as células do DASHBOARD
const xwTxPr = (sz, cor, b) => `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}"${b ? ` b="1"` : ""}><a:solidFill><a:srgbClr val="${cor}"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>`;
const xwStr = (f, vals) => `<c:strRef><c:f>${xwEsc(f)}</c:f><c:strCache><c:ptCount val="${vals.length}"/>${vals.map((v, i) => `<c:pt idx="${i}"><c:v>${xwEsc(v)}</c:v></c:pt>`).join("")}</c:strCache></c:strRef>`;
const xwNum = (f, vals) => `<c:numRef><c:f>${xwEsc(f)}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${vals.length}"/>${vals.map((v, i) => `<c:pt idx="${i}"><c:v>${Number(v) || 0}</c:v></c:pt>`).join("")}</c:numCache></c:numRef>`;
const xwFill = c => `<c:spPr><a:solidFill><a:srgbClr val="${c}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr>`;
const xwLbls = (cor, pos) => `<c:dLbls><c:numFmt formatCode="0;;;" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${xwTxPr(900, cor, true)}${pos ? `<c:dLblPos val="${pos}"/>` : ""}<c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/>${pos === undefined ? `<c:showLeaderLines val="0"/>` : ""}</c:dLbls>`;
function xwGrafico(g) {
  const tit = `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1100" b="1"><a:solidFill><a:srgbClr val="1F2A44"/></a:solidFill></a:defRPr></a:pPr><a:r><a:rPr lang="pt-BR" sz="1100" b="1"><a:solidFill><a:srgbClr val="1F2A44"/></a:solidFill></a:rPr><a:t>${xwEsc(g.titulo)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>`;
  let plot, legenda = "";
  if (g.tipo === "rosca") {
    const s = g.series[0];
    plot = `<c:doughnutChart><c:varyColors val="1"/><c:ser><c:idx val="0"/><c:order val="0"/>${g.cores.map((c, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/>${xwFill(c)}</c:dPt>`).join("")}
      ${xwLbls("FFFFFF")}<c:cat>${xwStr(g.cat.f, g.cat.v)}</c:cat><c:val>${xwNum(s.f, s.v)}</c:val></c:ser><c:firstSliceAng val="0"/><c:holeSize val="55"/></c:doughnutChart>`;
    legenda = `<c:legend><c:legendPos val="r"/><c:overlay val="0"/>${xwTxPr(900, "404040")}</c:legend>`;
  } else {
    const deitado = g.tipo === "barra", emp = !!g.empilhado;
    plot = `<c:barChart><c:barDir val="${deitado ? "bar" : "col"}"/><c:grouping val="${emp ? "stacked" : "clustered"}"/><c:varyColors val="0"/>${g.series.map((s, i) => `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx>${xwStr(s.nomeF, [s.nome])}</c:tx>${xwFill(s.cor)}<c:invertIfNegative val="0"/>${xwLbls(emp ? "FFFFFF" : "404040", emp ? "ctr" : "outEnd")}<c:cat>${xwStr(g.cat.f, g.cat.v)}</c:cat><c:val>${xwNum(s.f, s.v)}</c:val></c:ser>`).join("")}
      <c:gapWidth val="${deitado ? 50 : 70}"/>${emp ? `<c:overlap val="100"/>` : ""}<c:axId val="101"/><c:axId val="102"/></c:barChart>
      <c:catAx><c:axId val="101"/><c:scaling><c:orientation val="${deitado ? "maxMin" : "minMax"}"/></c:scaling><c:delete val="0"/><c:axPos val="${deitado ? "l" : "b"}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:solidFill><a:srgbClr val="D0D5DD"/></a:solidFill></a:ln></c:spPr>${xwTxPr(900, "404040")}<c:crossAx val="102"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>
      <c:valAx><c:axId val="102"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="1"/><c:axPos val="${deitado ? "t" : "l"}"/><c:numFmt formatCode="General" sourceLinked="1"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="101"/><c:crosses val="${deitado ? "max" : "autoZero"}"/><c:crossBetween val="between"/></c:valAx>`;
    if (g.series.length > 1) legenda = `<c:legend><c:legendPos val="t"/><c:overlay val="0"/>${xwTxPr(900, "404040")}</c:legend>`;
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart>${tit}<c:plotArea><c:layout/>${plot}</c:plotArea>${legenda}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="E1E6F2"/></a:solidFill></a:ln></c:spPr></c:chartSpace>`;
}
function xwDesenho(ancoras) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${ancoras.map((g, i) => `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${g.c0}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${g.r0}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${g.c1}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${g.r1}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Gráfico ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`).join("")}</xdr:wsDr>`;
}

// ---- Montagem do 6WLA
function xwContar(lista, chave, ordem) {
  const m = new Map(); lista.forEach(x => { const k = chave(x) || "(sem)"; m.set(k, (m.get(k) || 0) + 1); });
  const l = [...m.entries()]; if (ordem) l.sort((a, b) => b[1] - a[1]); return l;
}
async function exportarWla() {
  aviso("Gerando o Excel do 6WLA…");
  XW_DIN = [];
  try {
    // O Excel inteiro obedece aos filtros do Lookahead (pedido do MARLON, 01/12/2026): filtrou Elétrica, sai só Elétrica,
    // inclusive no Dashboard e no Plano de ação (ações da disciplina filtrada).
    const fl0 = estado.wlaF || {};
    const S = wlaSemanas(), fonte = wlaFonte(), jan = wlaFiltrar(wlaJanela()), tudo = wlaJanela(true);
    const ind = wlaIndicadores(wlaItens("acao").filter(a => !fl0.disc || wlaDisc(a.dados.disc || "") === fl0.disc)), A = ind.A;
    const abertas = A.filter(acaoAberta), conc = A.filter(a => !acaoAberta(a)), status = wlaStatus();
    const nomeObra = (estado.dados?.obra?.nome || estado.dados?.config?.obra || "").toString();
    const graf = [], D = xwPlanilha(), DN = "DASHBOARD";
    // ---------- DASHBOARD
    D.larg = [2, 36, 12, 12, 3, ...Array(14).fill(8.5)];
    D.set(0, 1, "Dashboard — Análise de Restrições 6WLA", XS.tit); D.altura[0] = 26;
    D.set(1, 1, `${nomeObra ? nomeObra + " · " : ""}Data de status ${dataBR(status)} · S1 = ${S[0].txt} · janela até ${dataBR(isoDia(S[5].fim))} · fonte: ${fonte.de === "planilha" ? "planilha " + (fonte.arquivo || "") : "Cronograma"}${fl0.disc ? " · Disciplina " + fl0.disc : ""} · gerado em ${new Date().toLocaleString("pt-BR")}`, XS.sub);
    const n = k => jan.filter(a => a.sit === k).length;
    const kpis = [["Atividades programadas (PROG.)", jan.length], ["Liberadas", n("liberada")], ["Com ponto de atenção", n("atencao")], ["Não liberadas", n("travada")],
      ["Restrições abertas", abertas.length], ["Impeditivas abertas", ind.imp], ["Restrições atrasadas", ind.atrasadas], ["PCR (removidas no prazo)", ind.pcr == null ? "—" : ind.pcr]];
    // KPIs em 2 linhas de 4 cartões (B:D é um cartão; depois F:H, I:K, L:N)
    const kc = [[1, 3], [5, 7], [8, 10], [11, 13]];
    kpis.forEach(([t, v], i) => {
      const lr = 3 + Math.floor(i / 4) * 3, [c0, c1] = kc[i % 4];
      for (let c = c0; c <= c1; c++) { D.set(lr, c, c === c0 ? t : "", XS.kRot); D.set(lr + 1, c, c === c0 ? v : "", t.startsWith("PCR") && typeof v === "number" ? XS.kPct : XS.kVal); }
      D.merges.push(`${xwRef(lr, c0)}:${xwRef(lr, c1)}`, `${xwRef(lr + 1, c0)}:${xwRef(lr + 1, c1)}`); D.altura[lr + 1] = 30;
    });
    let r = 10;
    const bloco = (titulo, frase, cab, linhas, g) => {
      D.set(r, 1, titulo, XS.blTit); D.set(r + 1, 1, frase, XS.sub);
      D.linha(r + 2, 1, cab, XS.cab);
      linhas.forEach((l, i) => D.linha(r + 3 + i, 1, l, l.map((_, j) => j ? XS.int : XS.txt)));
      const r0 = r + 3, r1 = r + 2 + Math.max(1, linhas.length), col = j => `${DN}!$${xwCol(1 + j)}$${r0 + 1}:$${xwCol(1 + j)}$${r1 + 1}`;
      graf.push({ ...g, cat: { f: col(0), v: linhas.map(l => String(l[0])) }, series: g.series.map(s => ({ ...s, f: col(s.col), v: linhas.map(l => l[s.col]), nomeF: `${DN}!$${xwCol(1 + s.col)}$${r + 3}`, nome: cab[s.col] })),
        c0: 5, c1: 19, r0: r, r1: r + Math.max(16, linhas.length + 4) });
      r += Math.max(17, linhas.length + 5);
    };
    bloco("As próximas 6 semanas estão liberadas?", `${n("liberada")} de ${jan.length} atividades programadas estão liberadas para execução.`, ["Situação", "Atividades"],
      [["Liberadas", n("liberada")], ["Com ponto de atenção", n("atencao")], ["Não liberadas", n("travada")]], { tipo: "rosca", titulo: "Situação das atividades programadas", cores: ["2E9E5B", "F08C1A", "E0413A"], series: [{ col: 1 }] });
    const semL = S.map(s => [`${s.rot} (${s.txt})`, jan.filter(a => a.sem[s.i] && a.sit === "liberada").length, jan.filter(a => a.sem[s.i] && a.sit !== "liberada").length]);
    bloco("Semana a semana: o que está liberado?", "Atividades de cada semana da janela, liberadas e com restrição (atenção ou não liberada).", ["Semana", "Liberadas", "Com restrição"], semL,
      { tipo: "coluna", empilhado: true, titulo: "Atividades por semana", series: [{ col: 1, cor: "2E9E5B" }, { col: 2, cor: "E0413A" }] });
    const prazo = [["Atrasadas", ind.atrasadas], ["No prazo", abertas.length - ind.atrasadas], ["Concluídas", conc.length]];
    bloco("As restrições estão sendo removidas no prazo?", `PCR ${ind.pcr == null ? "—" : num(ind.pcr * 100, 1) + "%"}: ${ind.noPrazo} de ${ind.vencidas} com data vencida foram removidas até a data prometida.`, ["Prazo", "Restrições"], prazo,
      { tipo: "rosca", titulo: "Prazo das restrições", cores: ["E0413A", "1762FD", "2E9E5B"], series: [{ col: 1 }] });
    bloco("Restrições por farol", "Abertas impeditivas param a frente; não impeditivas pedem atenção.", ["Farol", "Restrições"],
      [["Impeditivo", abertas.filter(a => a.dados.farol === "Impeditivo").length], ["Não impeditivo", abertas.filter(a => a.dados.farol !== "Impeditivo").length], ["Concluído", conc.length]],
      { tipo: "rosca", titulo: "Restrições por farol", cores: ["E0413A", "F08C1A", "2E9E5B"], series: [{ col: 1 }] });
    const quem = xwContar(abertas, a => (a.dados.quem || "").toUpperCase(), true).slice(0, 10).map(([k, v]) => [k, v, A.filter(a => ((a.dados.quem || "").toUpperCase() || "(sem)") === k).length]);
    bloco("Quem tem mais restrições para resolver?", "Top 10 responsáveis por restrições abertas.", ["Responsável", "Abertas", "Total"], quem,
      { tipo: "barra", titulo: "Restrições abertas por responsável", series: [{ col: 1, cor: "1762FD" }] });
    const setores = [...new Set([...WLA_SETORES, ...A.map(a => a.dados.setor).filter(Boolean)])].map(s => [s, abertas.filter(a => a.dados.setor === s).length, conc.filter(a => a.dados.setor === s).length]).filter(x => x[1] || x[2]);
    bloco("Abertas x concluídas por setor", "Onde estão as restrições e quanto cada setor já removeu.", ["Setor", "Abertas", "Concluídas"], setores,
      { tipo: "barra", titulo: "Abertas x concluídas por setor", series: [{ col: 1, cor: "E0413A" }, { col: 2, cor: "2E9E5B" }] });
    bloco("Top 8 tipos de restrição (abertas)", "Os tipos que mais travam as frentes hoje.", ["Tipo de restrição", "Abertas"], xwContar(abertas, a => a.dados.tipo, true).slice(0, 8),
      { tipo: "barra", titulo: "Top 8 tipos de restrição", series: [{ col: 1, cor: "F08C1A" }] });
    bloco("Restrições abertas por 6M+S", "Método, Medida, Material, Máquina, Mão de obra, Meio ambiente e Segurança.", ["6M+S", "Abertas"], WLA_M6_ACAO.map(m => [m, abertas.filter(a => a.dados.m6 === m).length]),
      { tipo: "barra", titulo: "Restrições abertas por 6M+S", series: [{ col: 1, cor: "1F2A44" }] });
    bloco("Restrições por empresa", "Quem precisa agir para remover as restrições abertas.", ["Empresa", "Abertas"], xwContar(abertas, a => (a.dados.empresa || "").toUpperCase(), true).slice(0, 8),
      { tipo: "rosca", titulo: "Restrições abertas por empresa", cores: ["1762FD", "54C2D9", "F08C1A", "8E44AD", "2E9E5B", "E0413A", "B8C2CC", "404040"], series: [{ col: 1 }] });

    // ---------- LOOKAHEAD: o que está na tela (filtros, colunas visíveis, hierarquia) com as cores configuradas no 6WLA (pedido do MARLON, 26/11/2026)
    const R = xwPlanilha(), fl = estado.wlaF || {}, pf = wlaProgF();
    const todasL = wlaJanela(pf !== "PROG").filter(a => pf === "TODOS" || (pf === "NP" ? !a.prog : a.prog)), filt = wlaFiltrar(todasL);
    const oc = wlaColsOcultas(), CV = COLS_WLA.filter(c => c.fixa || !oc.has(c.k)), ML = wlaMontarLinhas(filt, fonte, oc), arvE = ML.arv;
    const lin = ML.lin, nv0 = lin.length ? Math.min(...lin.map(a => nvWla(a))) : 0;
    const rn = x => Math.min(5, Math.max(0, nvWla(x) - nv0)), prof = arvE ? Math.max(1, ...lin.map(a => (a._anc || []).length + (a._res ? 1 : 0))) : 0;
    const CW = coresWla(), FW = fontesWla(), CAB = "1F2A44";
    const cols = CV.flatMap(c => c.k === "sem" ? S.map(sm => ({ k: "sem", i: sm.i, t: `${sm.rot}\n${String(sm.n).padStart(2, "0")}\n${dataBR(isoDia(sm.ini)).slice(0, 5)}`, w: 6.5 }))
      : c.k === "m6" ? WLA_CRIT.map(k => ({ k: "crit", c: k, t: k.rot, w: 6.5 }))
      : [{ k: c.k, t: c.t, w: { item: 6, edt: 13, id: 11, alerta: 15, nome: 62, disc: 18, tag: 16, prio: 14, pctT: 12, pct: 11, iniLB: 11, fimLB: 11, ini: 11, fim: 11, status: 15, sit: 14, acoes: 8, obs: 44, prog: 10 }[c.k] || 12 }]);
    const cT = prof, cFim = cT + cols.length - 1;
    R.larg = [...Array(prof).fill(2.2), ...cols.map(c => c.w)];
    const descF = [pf === "TODOS" ? "Todos" : pf === "NP" ? "NP" : "PROG.", fl.disc, fl.sem != null && fl.sem !== "" ? S[+fl.sem]?.rot : "", fl.sit ? WLA_SIT[fl.sit]?.t : "", fl.prio === "_vazio" ? "sem prioridade" : fl.prio,
      fl.pct ? "% trabalho concluído: " + (FAIXAS_PCT_WLA.find(x => x.k === fl.pct)?.t || "") : "", fl.q ? `busca "${fl.q}"` : "", wlaGrupo() !== "edt" ? "agrupado por " + (WLA_GRUPOS.find(x => x[0] === wlaGrupo())?.[1] || "").toLowerCase() : ""].filter(Boolean).join(" · ");
    R.set(0, 0, "6WLA · Lookahead de 6 semanas", XS.tit); R.altura[0] = 24;
    R.set(1, 0, `Data de status ${dataBR(status)} · S1 = ${S[0].txt} · janela até ${dataBR(isoDia(S[5].fim))} · Filtros: ${descF} · ${filt.length} de ${todasL.length} atividades · S1 e S2 = janela de blindagem`, XS.sub);
    const stCab = xwSt({ fill: CAB, font: "FFFFFF", b: true, al: "c", wrap: true }), stCabB = xwSt({ fill: "2D5BD7", font: "FFFFFF", b: true, al: "c", wrap: true });
    for (let c = 0; c < prof; c++) R.set(3, c, "", stCab);
    cols.forEach((c, j) => R.set(3, cT + j, c.t, c.k === "sem" && c.i < 2 ? stCabB : stCab)); R.altura[3] = 46;
    // Linha de grupos acima: semanas e 6M+S, quando visíveis.
    const grupo = (k, rot) => { const js = cols.map((c, j) => c.k === k ? j : -1).filter(j => j >= 0); if (!js.length) return; js.forEach(j => R.set(2, cT + j, j === js[0] ? rot : "", XS.grupo)); if (js.length > 1) R.merges.push(`${xwRef(2, cT + js[0])}:${xwRef(2, cT + js[js.length - 1])}`); };
    grupo("sem", "SEMANAS (janela de 6 semanas)");
    const sty = {}; const st = o => sty[JSON.stringify(o)] ??= xwSt(o);
    lin.forEach((a, i) => {
      const rr = 4 + i, ind = "   ".repeat(Math.max(0, nvWla(a, nv0) - nv0));
      R.nivel[rr] = (a._anc || []).length;
      // Faixas da hierarquia à esquerda, uma por nível acima da linha (como na tela).
      const fx = [...(a._anc || []).map(rn), ...(a._res ? [rn(a)] : [])];
      for (let c = 0; c < prof; c++) { const n = c < fx.length ? fx[c] : a._res ? rn(a) : null; R.set(rr, c, "", n == null ? st({}) : st({ fill: CW[n] })); }
      if (a._res) {
        const n = rn(a), base = { fill: CW[n], font: FW[n], b: true };
        cols.forEach((c, j) => {
          const cc = cT + j;
          if (c.k === "sem") return R.set(rr, cc, "", c.i === 0 ? st({ ...base, bl: "E0413A" }) : c.i === 1 ? st({ ...base, br: "E0413A" }) : st(base));
          const v = { item: i + 1, edt: a.edt || "", id: a._grp ? "" : a.id || "", nome: ind + (a.nome || ""), disc: wlaDisc(a.disc), tag: a.tag || "", prio: a.prio || "", pctT: a.pctT == null ? "" : a.pctT / 100, pct: (a.pct || 0) / 100,
            iniLB: xwData(a.iniLB), fimLB: xwData(a.fimLB), ini: xwData(a.ini), fim: xwData(a.fim), status: wlaStatusAtv(a) }[c.k] ?? "";
          R.set(rr, cc, v, st({ ...base, fmt: ["pctT", "pct"].includes(c.k) ? "pct" : ["iniLB", "fimLB", "ini", "fim"].includes(c.k) ? "data" : undefined, al: ["nome", "disc", "tag", "prio", "status"].includes(c.k) ? "l" : "c" }));
        });
        return;
      }
      const sit = WLA_SIT[a.sit], abertas2 = wlaAcoesDe(a.id).filter(acaoAberta), stN = wlaStatusAtv(a), nS = normItem(stN);
      cols.forEach((c, j) => {
        const cc = cT + j;
        if (c.k === "sem") { const lado = c.i === 0 ? { bl: "E0413A" } : c.i === 1 ? { br: "E0413A" } : {}; return R.set(rr, cc, "", st({ ...(a.sem[c.i] ? { fill: xwHex(sit.c) } : {}), ...lado })); }
        if (c.k === "crit") { const v = a.v[c.c.k] ?? 1; return R.set(rr, cc, v, XS["v" + v]); }
        if (c.k === "sit") return R.set(rr, cc, sit.t, st({ fill: xwHex(sit.f), font: xwHex(sit.c), b: true, al: "c" }));
        if (c.k === "status") return R.set(rr, cc, stN, st({ font: /ATRAS/.test(nS) ? "C62828" : /CONCLU/.test(nS) ? "2E7D32" : /PRAZO|ANDAMENT/.test(nS) ? "1762FD" : "1B1B1B", b: true, al: "c" }));
        if (c.k === "alerta") { const t = wlaAlerta(a); return R.set(rr, cc, t, t ? (a.sit === "travada" ? XS.fImp : XS.fNao) : st({ al: "c" })); }
        if (c.k === "prog") return R.set(rr, cc, a.prog ? "PROG." : "NP", a.prog ? XS.prog : XS.np);
        if (c.k === "fim") return R.set(rr, cc, xwData(a.fim), st({ fmt: "data", al: "c", font: a.atrasada ? "C62828" : undefined, b: a.atrasada || undefined }));
        if (c.k === "acoes") return R.set(rr, cc, abertas2.length || "", st({ al: "c", b: true, font: abertas2.some(x => x.dados.farol === "Impeditivo") ? "C62828" : "E65100" }));
        const v = { item: i + 1, edt: a.edt || "", id: a.id || "", nome: ind + (a.nome || ""), disc: a.dsc, tag: a.tag || "", prio: a.prio || "", pctT: a.pctT == null ? "" : a.pctT / 100, pct: (a.pct || 0) / 100,
          iniLB: xwData(a.iniLB), fimLB: xwData(a.fimLB), ini: xwData(a.ini), obs: wlaItem("c:" + a.id)?.dados?.obs || "" }[c.k] ?? "";
        R.set(rr, cc, v, st({ fmt: ["pctT", "pct"].includes(c.k) ? "pct" : ["iniLB", "fimLB", "ini"].includes(c.k) ? "data" : undefined, al: ["nome", "disc", "tag", "obs"].includes(c.k) ? "l" : "c", wrap: c.k === "obs" || undefined }));
      });
    });
    if (!lin.length) R.set(4, cT, "Nenhuma atividade com os filtros da tela.", XS.sub);
    const cO = cFim, jNome = cols.findIndex(c => c.k === "nome");
    const fimR = 4 + Math.max(1, lin.length) - 1;

    // ---------- PLANO DE AÇÃO
    const P = xwPlanilha(), cabP = ["ID Exclusiva", "Ativo", "Atividade", "Início Tend. Cronograma", "Término Tend. Cronograma", "O quê", "Quem", "Empresa", "Data Criação", "Quando", "Reprogramada", "Data Concluída", "Onde", "6M+S", "Setor", "Tipo Restrição", "Disciplina", "Farol", "Situação", "Ação / Observação"];
    P.larg = [12, 18, 46, 13, 13, 56, 18, 14, 12, 12, 13, 13, 18, 14, 16, 34, 22, 15, 12, 40];
    P.set(0, 0, "6WLA — Plano de ação (remoção das restrições)", XS.tit); P.altura[0] = 24;
    P.set(1, 0, `${fl0.disc ? "Disciplina " + fl0.disc + " · " : ""}${abertas.length} abertas (${ind.imp} impeditivas, ${ind.atrasadas} atrasadas) · ${conc.length} concluídas · PCR ${ind.pcr == null ? "—" : num(ind.pcr * 100, 1) + "%"}`, XS.sub);
    P.linha(3, 0, cabP, XS.cab); P.altura[3] = 32;
    const AA = [...A].sort((a, b) => Number(!acaoAberta(a)) - Number(!acaoAberta(b)) || String(prazoAcao(a) || "9999").localeCompare(String(prazoAcao(b) || "9999")));
    AA.forEach((a, i) => {
      const d = a.dados, sit = !acaoAberta(a) ? "Concluída" : acaoAtrasada(a) ? "Atrasada" : "No prazo";
      P.linha(4 + i, 0, [d.id_ativ || "", d.ativo || "", d.atividade || "", xwData(d.ini), xwData(d.fim), d.oque || "", d.quem || "", d.empresa || "", xwData(d.criado), xwData(d.quando), xwData(d.reprog), xwData(d.concluida), d.onde || "", d.m6 || "", d.setor || "", d.tipo || "", wlaDisc(d.disc), d.farol || "", sit, d.obs || ""],
        [XS.txt, XS.txt, XS.wrap, XS.data, XS.data, XS.wrap, XS.txt, XS.txt, XS.data, XS.data, XS.data, XS.data, XS.txt, XS.txt, XS.txt, XS.txt, XS.txt,
          d.farol === "Impeditivo" ? XS.fImp : d.farol === "Concluído" ? XS.fOk : XS.fNao, sit === "Atrasada" ? XS.fImp : sit === "Concluída" ? XS.fOk : XS.int, XS.wrap]);
    });
    const fimP = 4 + Math.max(1, AA.length) - 1;

    // ---------- CARTILHA
    const K = xwPlanilha();
    K.larg = [16, 18, 48, 34, 44, 90];
    K.set(0, 0, "Cartilha de restrições 6M+S", XS.tit); K.altura[0] = 24;
    K.linha(2, 0, ["6M+S", "Setor", "Pergunta", "Remoção (responsável)", "Se não remover", "Perguntas da cartilha"], XS.cab);
    WLA_CRIT.forEach((c, i) => K.linha(3 + i, 0, [c.m6, c.setor, c.perg, c.resp, c.imp, c.cart || ""], [XS.txt, XS.txt, XS.wrap, XS.wrap, XS.wrap, XS.wrap]));

    // ---------- Pacote
    const abas = [["DASHBOARD", xwSheetXml(D, { grade: false, desenho: true, aba: "1F2A44", ajustar: true })],
      ["LOOKAHEAD", xwSheetXml(R, { congelar: [4, cT + jNome + 1], filtro: `A4:${xwRef(fimR, cO)}`, aba: "E0413A" })],
      ["PLANO DE AÇÃO", xwSheetXml(P, { congelar: [4, 0], filtro: `A4:${xwRef(fimP, cabP.length - 1)}`, aba: "F08C1A" })],
      ["CARTILHA", xwSheetXml(K, { congelar: [3, 0], aba: "2E9E5B" })]];
    const ns = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", ct = "application/vnd.openxmlformats-officedocument";
    const arq = [
      ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.spreadsheetml.styles+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/drawings/drawing1.xml" ContentType="${ct}.drawing+xml"/>${graf.map((_, i) => `<Override PartName="/xl/charts/chart${i + 1}.xml" ContentType="${ct}.drawingml.chart+xml"/>`).join("")}</Types>`],
      ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${ns}"><bookViews><workbookView activeTab="1"/></bookViews><sheets>${abas.map(([n], i) => `<sheet name="${xwEsc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="1" hidden="1">LOOKAHEAD!$A$4:$${xwCol(cO)}$${fimR + 1}</definedName><definedName name="_xlnm._FilterDatabase" localSheetId="2" hidden="1">'PLANO DE AÇÃO'!$A$4:$${xwCol(cabP.length - 1)}$${fimP + 1}</definedName></definedNames><calcPr calcId="191029"/></workbook>`],
      ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${abas.length + 1}" Type="${ns}/styles" Target="styles.xml"/></Relationships>`],
      ["xl/styles.xml", xwEstilos()],
      ...abas.map(([, x], i) => [`xl/worksheets/sheet${i + 1}.xml`, x]),
      ["xl/worksheets/_rels/sheet1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/drawing" Target="../drawings/drawing1.xml"/></Relationships>`],
      ["xl/drawings/drawing1.xml", xwDesenho(graf)],
      ["xl/drawings/_rels/drawing1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${graf.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/chart" Target="../charts/chart${i + 1}.xml"/>`).join("")}</Relationships>`],
      ...graf.map((g, i) => [`xl/charts/chart${i + 1}.xml`, xwGrafico(g)])];
    const blob = await xwZip(arq), url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = `6WLA_${fl0.disc ? normItem(fl0.disc).replace(/[^A-Z0-9]+/g, "-") + "_" : ""}${status}.xlsx`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    aviso("Excel do 6WLA gerado: o Lookahead sai como está na tela (filtros, colunas e cores do 6WLA), mais Dashboard, plano de ação e cartilha.");
  } catch (e) { console.error(e); aviso("Não foi possível gerar o Excel: " + (e.message || e)); }
}
