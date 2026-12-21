// ------------------------------------------------------------------ Central de Relatórios: exportação PDF, PPTX e DOCX
/**
 * Só as lâminas visíveis, na ordem do editor, na orientação do relatório (A4 paisagem ou retrato), com o cabeçalho,
 * o rodapé, as cores, a fonte e a numeração do modelo.
 *   PDF (jsPDF): mesmo desenho da tela, com texto selecionável; tabelas pelo autoTable; gráficos como imagem.
 *   PPTX (PptxGenJS): uma lâmina por lâmina, textos, tabelas e gráficos nativos (editáveis no PowerPoint) e anotações.
 *   DOCX (docx): uma página por lâmina, com os elementos em sequência (o que fica lado a lado vira tabela sem bordas);
 *     cabeçalho com logotipo e rodapé com "Página x de y". Formas decorativas ficam de fora do Word.
 * 1 unidade da lâmina = 0,297 mm (A4 com 1000 unidades na largura em paisagem).
 */
const RL_PT = 0.8417; // pontos por unidade
const rlBytes = dataUrl => Uint8Array.from(atob(String(dataUrl).split(",")[1] || ""), c => c.charCodeAt(0));
const rlHex = c => String(c || "#000000").replace("#", "").toUpperCase().padEnd(6, "0").slice(0, 6);
const rlRgb = c => { const h = rlHex(c); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const rlClaro = c => { const [r, g, b] = rlRgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.85; };
const rlNomeArquivo = (d, ext) => (String(d.titulo || "relatorio").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 70) || "relatorio") + "." + ext;
const rlPdfFonte = f => /times|georgia/i.test(f || "") ? "times" : "helvetica";

async function rlExportar(id, fmt) {
  if (!id) rlEdTerminarTexto();
  const d = id ? rlReg(id)?.dados : estado.rlEd?.d; if (!d) return;
  if (!rlVisiveis(d).length) return aviso("Todas as lâminas estão ocultas: não há o que exportar.");
  aviso(`Gerando o ${fmt.toUpperCase()}…`);
  try {
    const blob = await (fmt === "pdf" ? rlPdf : fmt === "pptx" ? rlPptx : rlDocx)(d);
    baixarBlob(blob, rlNomeArquivo(d, fmt)); aviso(`${fmt.toUpperCase()} pronto: ${rlVisiveis(d).length} lâmina(s).`);
  } catch (e) { console.error(e); aviso("Não foi possível gerar o arquivo. " + (e.message || e)); }
}

// ---- Imagens prontas para os arquivos (fotos recortadas como na tela, logotipo e gráficos em PNG)
async function rlCarregarImagem(src) { const img = new Image(); img.src = src; await img.decode(); return img; }
async function rlFotoDe(arquivo, cache) {
  if (!cache.has(arquivo)) cache.set(arquivo, (async () => { const b = await rlBaixarArquivo(arquivo), u = URL.createObjectURL(b); try { return await rlCarregarImagem(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } })());
  return cache.get(arquivo);
}
/** Recorte de [img] para a caixa do elemento: "conter" devolve a área da foto dentro da caixa; "cobrir" corta as sobras. */
function rlRecorte(img, e, png) {
  const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height; if (!nw || !nh) return null;
  let x = e.x, y = e.y, w = e.w, h = e.h, sx = 0, sy = 0, sw = nw, sh = nh;
  if (e.ajuste === "cobrir") { const r = w / h; if (nw / nh > r) { sw = nh * r; sx = (nw - sw) / 2; } else { sh = nw / r; sy = (nh - sh) / 2; } }
  else { const k = Math.min(w / nw, h / nh); const dw = nw * k, dh = nh * k; x += (w - dw) / 2; y += (h - dh) / 2; w = dw; h = dh; }
  const px = Math.min(sw, Math.max(400, w * 2.4)), c = document.createElement("canvas"); c.width = Math.round(px); c.height = Math.round(px * h / w);
  const g = c.getContext("2d"); if (!png) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return { data: c.toDataURL(png ? "image/png" : "image/jpeg", 0.88), fmt: png ? "PNG" : "JPEG", x, y, w, h, pxw: c.width, pxh: c.height };
}
async function rlSvgPng(svg, w, h, esc_ = 3) {
  const s = svg.replace(/width="100%" height="100%"/, `width="${w}" height="${h}"`);
  const img = await rlCarregarImagem("data:image/svg+xml;charset=utf-8," + encodeURIComponent(s));
  const c = document.createElement("canvas"); c.width = Math.round(w * esc_); c.height = Math.round(h * esc_);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c.toDataURL("image/png");
}
/** Para cada elemento de imagem, logotipo e gráfico das lâminas visíveis: { data, fmt, x, y, w, h }. */
async function rlPrepararImagens(d, m, graficosPng = true) {
  const cache = new Map(), out = new Map(), logo = m.logo ? await rlCarregarImagem(m.logo).catch(() => null) : null;
  for (const L of rlVisiveis(d)) for (const e of L.elementos || []) {
    try {
      if (e.t === "imagem" && e.arquivo) { const r = rlRecorte(await rlFotoDe(e.arquivo, cache), e); if (r) out.set(e.id, r); }
      else if (e.t === "logo" && logo) { const r = rlRecorte(logo, { ...e, ajuste: "conter" }, true); if (r) out.set(e.id, r); }
      else if (e.t === "grafico" && graficosPng && (e.dados || []).length) out.set(e.id, { data: await rlSvgPng(rlGraficoSvg(e, m, false), e.w, e.h, 2.5), fmt: "PNG", x: e.x, y: e.y, w: e.w, h: e.h });
    } catch (x) { console.warn("Imagem do relatório", e, x); }
  }
  const lg = logo ? rlRecorte(logo, { x: 0, y: 0, w: 180, h: m.cabEstilo !== "linha" ? 30 : 36, ajuste: "conter" }, true) : null;
  return { el: out, logo: lg };
}
const rlTam = e => e.tam || 16;
/** Medidas do cabeçalho (iguais ao CSS .rl-cab): logotipo à esquerda, texto à direita. */
function rlCabGeo(m, lg) {
  const faixa = m.cabEstilo !== "linha", lw = lg ? lg.w : 0, lh = lg ? lg.h : 0, lx = faixa ? 28 : 20;
  return { faixa, lx, ly: 26 - lh / 2, lw, lh, caixa: faixa && lg ? { x: lx - 8, y: 26 - lh / 2 - 4, w: lw + 16, h: lh + 8 } : null };
}

// ---- PDF
async function rlPdf(d) {
  if (!window.jspdf?.jsPDF) throw new Error("O gerador de PDF não carregou. Recarregue a página.");
  const m = rlModelo(d.modeloId), o = d.orient === "p" ? "p" : "l", [W, H] = RL_TAM[o], vis = rlVisiveis(d), pw = o === "l" ? 297 : 210, k = pw / W;
  const img = await rlPrepararImagens(d, m), doc = new jspdf.jsPDF({ orientation: o === "l" ? "landscape" : "portrait", unit: "mm", format: "a4" });
  doc.setProperties({ title: d.titulo || "Relatório", creator: "VÉRTICE" });
  vis.forEach((L, n) => {
    if (n) doc.addPage();
    if (L.fundo && rlHex(L.fundo) !== "FFFFFF") { doc.setFillColor(L.fundo); doc.rect(0, 0, W * k, H * k, "F"); }
    for (const e of L.elementos || []) rlPdfElemento(doc, e, m, k, img.el.get(e.id));
    if (!L.semCab) rlPdfChrome(doc, d, m, k, W, H, n + 1, vis.length, img.logo);
  });
  return doc.output("blob");
}
function rlPdfChrome(doc, d, m, k, W, H, n, tot, lg) {
  const g = rlCabGeo(m, lg), fonte = rlPdfFonte(m.fonte);
  if (g.faixa) { doc.setFillColor(m.primaria); doc.rect(0, 0, W * k, 52 * k, "F"); }
  else { doc.setDrawColor(m.primaria); doc.setLineWidth(2 * k); doc.line(0, 51 * k, W * k, 51 * k); }
  if (lg) { if (g.caixa) { doc.setFillColor("#FFFFFF"); doc.roundedRect(g.caixa.x * k, g.caixa.y * k, g.caixa.w * k, g.caixa.h * k, 4 * k, 4 * k, "F"); }
    doc.addImage(lg.data, "PNG", g.lx * k, g.ly * k, g.lw * k, g.lh * k, "rl-logo-cab", "FAST"); }
  const txt = m.cabecalho || d.titulo || "";
  if (txt) { doc.setFont(fonte, "bold"); doc.setFontSize(15 * RL_PT); doc.setTextColor(g.faixa ? "#FFFFFF" : m.primaria);
    const maxw = (W - 48 - (lg ? g.lw + 40 : 0)) * k; doc.text(doc.splitTextToSize(txt, maxw)[0] || "", (W - 24) * k, 26 * k, { align: "right", baseline: "middle" }); }
  doc.setDrawColor(m.secundaria); doc.setLineWidth(1.5 * k); doc.line(24 * k, (H - 32) * k, (W - 24) * k, (H - 32) * k);
  doc.setFont(fonte, "normal"); doc.setFontSize(11 * RL_PT); doc.setTextColor(m.texto);
  const rod = m.rodape || rlObra(); if (rod) doc.text(doc.splitTextToSize(rod, (W - 160) * k)[0] || "", 24 * k, (H - 16) * k, { baseline: "middle" });
  if (m.numeracao) doc.text(`${n} / ${tot}`, (W - 24) * k, (H - 16) * k, { align: "right", baseline: "middle" });
}
function rlPdfElemento(doc, e, m, k, im) {
  const X = e.x * k, Y = e.y * k, Wd = e.w * k, Hd = e.h * k;
  if (e.t === "texto") {
    if (e.fundo) { doc.setFillColor(rlCor(e.fundo, m)); doc.rect(X, Y, Wd, Hd, "F"); }
    if (!e.texto) return;
    const st = e.negrito && e.italico ? "bolditalic" : e.negrito ? "bold" : e.italico ? "italic" : "normal", tam = rlTam(e);
    doc.setFont(rlPdfFonte(e.fonte || m.fonte), st); doc.setFontSize(tam * RL_PT); doc.setTextColor(rlCor(e.cor, m));
    const px = 6 * k, py = 4 * k, larg = Wd - 2 * px, lh = tam * 1.25 * k, linhas = [];
    rlLinhas(e).forEach(l => { if (!l.trim()) return linhas.push({ t: "", fim: true });
      const ps = doc.splitTextToSize(e.marcadores ? "• " + l : l, larg); ps.forEach((t, i) => linhas.push({ t: i && e.marcadores ? "   " + t : t, fim: i === ps.length - 1 })); });
    const alt = linhas.length * lh, sobra = Hd - 2 * py - alt, y0 = Y + py + (e.valinhar === "meio" ? sobra / 2 : e.valinhar === "base" ? sobra : 0) + (lh - tam * k) / 2;
    const al = { centro: "center", direita: "right", justificado: "justify" }[e.alinhar] || "left", x = al === "center" ? X + Wd / 2 : al === "right" ? X + Wd - px : X + px;
    linhas.forEach((l, i) => { if (!l.t) return; const just = al === "justify" && !l.fim;
      doc.text(l.t, x, y0 + i * lh, { baseline: "top", align: just ? "justify" : al === "justify" ? "left" : al, maxWidth: just ? larg : undefined }); });
  } else if ((e.t === "imagem" || e.t === "logo" || e.t === "grafico") && im) {
    doc.addImage(im.data, im.fmt, im.x * k, im.y * k, im.w * k, im.h * k, undefined, "FAST");
    if (e.t === "imagem" && e.borda) { doc.setDrawColor(m.primaria); doc.setLineWidth(2 * k); doc.rect(X, Y, Wd, Hd); }
  } else if (e.t === "forma") {
    const temF = !!e.fundo && e.forma !== "linha" && e.forma !== "seta", temC = !!e.cor || e.forma === "linha" || e.forma === "seta", esp = (e.esp ?? 2) * k;
    if (temF) doc.setFillColor(rlCor(e.fundo, m)); if (temC) { doc.setDrawColor(rlCor(e.cor || "primaria", m)); doc.setLineWidth(Math.max(0.1, esp)); }
    const modo = temF && temC && esp ? "FD" : temF ? "F" : "S";
    if (e.forma === "linha" || e.forma === "seta") {
      const ym = Y + Hd / 2, p = e.forma === "seta" ? Math.max(8, (e.esp ?? 2) * 4) * k : 0;
      doc.line(X, ym, X + Wd - p, ym);
      if (p) { doc.setFillColor(rlCor(e.cor || "primaria", m)); doc.triangle(X + Wd, ym, X + Wd - p, ym - p / 2, X + Wd - p, ym + p / 2, "F"); }
    } else if (!temF && !(temC && esp)) return;
    else if (e.forma === "elipse") doc.ellipse(X + Wd / 2, Y + Hd / 2, Wd / 2, Hd / 2, modo);
    else if (e.raio) doc.roundedRect(X, Y, Wd, Hd, e.raio * k, e.raio * k, modo);
    else doc.rect(X, Y, Wd, Hd, modo);
  } else if (e.t === "tabela" && (e.linhas || []).length) {
    const L = e.linhas, cab = e.cab && L.length > 1, nl = L.length, fs = (e.tam || 12) * RL_PT;
    doc.autoTable({ startY: Y, margin: { left: X, right: 0, top: 0, bottom: 0 }, tableWidth: Wd, theme: "grid", pageBreak: "avoid", rowPageBreak: "avoid",
      head: cab ? [L[0]] : undefined, body: cab ? L.slice(1) : L,
      styles: { font: rlPdfFonte(e.fonte || m.fonte), fontSize: fs, textColor: rlRgb(m.texto), lineColor: [200, 205, 214], lineWidth: 0.2, cellPadding: 1.2, valign: "middle", minCellHeight: Math.max(4, Hd / nl), overflow: "linebreak" },
      headStyles: { fillColor: rlRgb(m.primaria), textColor: [255, 255, 255], fontStyle: "bold" } });
  }
}

// ---- PowerPoint
async function rlPptx(d) {
  const P = await carregarLib("pptx"), m = rlModelo(d.modeloId), o = d.orient === "p" ? "p" : "l", [W, H] = RL_TAM[o], vis = rlVisiveis(d);
  const pw = o === "l" ? 11.69 : 8.27, ph = o === "l" ? 8.27 : 11.69, k = pw / W, img = await rlPrepararImagens(d, m, false), pptx = new P();
  pptx.defineLayout({ name: "VERTICE_A4", width: pw, height: ph }); pptx.layout = "VERTICE_A4";
  pptx.title = d.titulo || "Relatório"; pptx.company = "VÉRTICE"; pptx.author = d.criadoPor || "";
  const dataPp = s => String(s).replace(/^data:/, ""), fonte = f => f || m.fonte, cor = (c, p) => rlHex(rlCor(c, m, p));
  const box = e => ({ x: e.x * k, y: e.y * k, w: Math.max(0.01, e.w * k), h: Math.max(0.01, e.h * k) });
  vis.forEach((L, n) => {
    const s = pptx.addSlide(); s.background = { color: rlHex(L.fundo || "#FFFFFF") };
    for (const e of L.elementos || []) {
      const im = img.el.get(e.id);
      if (e.t === "texto") {
        if (!e.texto && !e.fundo) continue;
        const ls = rlLinhas(e), runs = ls.map((t, i) => ({ text: t, options: { breakLine: i < ls.length - 1, bullet: e.marcadores && t.trim() ? { indent: 14 } : false } }));
        s.addText(e.texto ? runs : "", { ...box(e), fontFace: fonte(e.fonte), fontSize: Math.max(4, rlTam(e) * RL_PT), color: cor(e.cor), bold: !!e.negrito, italic: !!e.italico,
          align: { centro: "center", direita: "right", justificado: "justify" }[e.alinhar] || "left", valign: { meio: "middle", base: "bottom" }[e.valinhar] || "top",
          fill: e.fundo ? { color: cor(e.fundo) } : undefined, margin: 3, lineSpacingMultiple: 1.05, fit: "none" });
      } else if ((e.t === "imagem" || e.t === "logo") && im) {
        s.addImage({ data: dataPp(im.data), x: im.x * k, y: im.y * k, w: im.w * k, h: im.h * k });
        if (e.t === "imagem" && e.borda) s.addShape(pptx.ShapeType.rect, { ...box(e), fill: { color: "FFFFFF", transparency: 100 }, line: { color: cor("primaria"), width: 1.5 } });
      } else if (e.t === "grafico" && (e.dados || []).length) {
        const tipo = e.tipo === "pizza" ? pptx.ChartType.pie : e.tipo === "linhas" ? pptx.ChartType.line : pptx.ChartType.bar;
        const fmt = (e.sufixo || "").trim() === "%" ? '0"%"' : e.sufixo ? `#,##0.#" ${String(e.sufixo).replace(/"/g, "")}"` : "#,##0.#";
        s.addChart(tipo, [{ name: e.serie || e.titulo || "Valores", labels: e.dados.map(x => String(x.rot || "")), values: e.dados.map(x => Number(x.val) || 0) }], {
          ...box(e), barDir: e.tipo === "barras" ? "bar" : "col", chartColors: e.tipo === "pizza" ? [cor(e.cor || "secundaria"), ...RL_PALETA.map(rlHex)] : [cor(e.cor || "secundaria")],
          showValue: !!e.valores && e.tipo !== "pizza", showPercent: !!e.valores && e.tipo === "pizza", dataLabelFormatCode: fmt, showLegend: e.tipo === "pizza", legendPos: "r",
          showTitle: !!e.titulo, title: e.titulo || "", titleFontSize: 13, titleColor: cor("texto"), catAxisLabelFontSize: 9, valAxisLabelFontSize: 9, dataLabelFontSize: 9,
          catAxisLabelColor: cor("texto"), valAxisLabelColor: cor("texto"), lineSize: 2, lineDataSymbolSize: 6 });
      } else if (e.t === "forma") {
        const linha = e.forma === "linha" || e.forma === "seta";
        if (linha) s.addShape(pptx.ShapeType.line, { x: e.x * k, y: (e.y + e.h / 2) * k, w: e.w * k, h: 0, line: { color: cor(e.cor || "primaria"), width: Math.max(0.5, (e.esp ?? 2) * RL_PT), endArrowType: e.forma === "seta" ? "triangle" : undefined } });
        else s.addShape(e.forma === "elipse" ? pptx.ShapeType.ellipse : e.raio ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, { ...box(e),
          fill: e.fundo ? { color: cor(e.fundo) } : { color: "FFFFFF", transparency: 100 }, line: e.cor && (e.esp ?? 2) ? { color: cor(e.cor), width: (e.esp ?? 2) * RL_PT } : { type: "none" },
          rectRadius: e.raio ? Math.min(0.5, e.raio / Math.min(e.w, e.h)) : undefined });
      } else if (e.t === "tabela" && (e.linhas || []).length) {
        const Ls = e.linhas, nc = Math.max(...Ls.map(l => l.length));
        s.addTable(Ls.map((l, r) => Array.from({ length: nc }, (_, c) => ({ text: String(l[c] ?? ""), options: r === 0 && e.cab ? { bold: true, color: "FFFFFF", fill: { color: cor("primaria") } } : {} }))),
          { x: e.x * k, y: e.y * k, w: e.w * k, colW: Array(nc).fill(e.w * k / nc), rowH: e.h * k / Ls.length, fontFace: fonte(e.fonte), fontSize: Math.max(4, (e.tam || 12) * RL_PT),
            color: cor("texto"), border: { type: "solid", pt: 0.5, color: "C8CDD6" }, valign: "middle", autoPage: false });
      }
    }
    if (!L.semCab) {
      const g = rlCabGeo(m, img.logo);
      if (g.faixa) s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: pw, h: 52 * k, fill: { color: cor("primaria") }, line: { type: "none" } });
      else s.addShape(pptx.ShapeType.line, { x: 0, y: 51 * k, w: pw, h: 0, line: { color: cor("primaria"), width: 1.7 } });
      if (img.logo) { if (g.caixa) s.addShape(pptx.ShapeType.roundRect, { x: g.caixa.x * k, y: g.caixa.y * k, w: g.caixa.w * k, h: g.caixa.h * k, fill: { color: "FFFFFF" }, line: { type: "none" }, rectRadius: 0.1 });
        s.addImage({ data: dataPp(img.logo.data), x: g.lx * k, y: g.ly * k, w: g.lw * k, h: g.lh * k }); }
      const txt = m.cabecalho || d.titulo || "";
      if (txt) s.addText(txt, { x: (img.logo ? g.lx + g.lw + 20 : 24) * k, y: 0, w: (W - 24 - (img.logo ? g.lx + g.lw + 20 : 24)) * k, h: 52 * k, align: "right", valign: "middle", fontFace: m.fonte, fontSize: 15 * RL_PT, bold: true, color: g.faixa ? "FFFFFF" : cor("primaria"), margin: 0 });
      s.addShape(pptx.ShapeType.line, { x: 24 * k, y: (H - 32) * k, w: (W - 48) * k, h: 0, line: { color: cor("secundaria"), width: 1.2 } });
      const rod = m.rodape || rlObra();
      if (rod) s.addText(rod, { x: 24 * k, y: (H - 31) * k, w: (W - 160) * k, h: 30 * k, valign: "middle", fontFace: m.fonte, fontSize: 11 * RL_PT, color: cor("texto"), margin: 0 });
      if (m.numeracao) s.addText(`${n + 1} / ${vis.length}`, { x: (W - 144) * k, y: (H - 31) * k, w: 120 * k, h: 30 * k, align: "right", valign: "middle", fontFace: m.fonte, fontSize: 11 * RL_PT, color: cor("texto"), margin: 0 });
    }
    if (L.notas) s.addNotes(L.notas);
  });
  return pptx.write({ outputType: "blob" });
}

// ---- Word
async function rlDocx(d) {
  const D = await carregarLib("docx"), m = rlModelo(d.modeloId), o = d.orient === "p" ? "p" : "l", [W, H] = RL_TAM[o], vis = rlVisiveis(d);
  const { Document, Packer, Paragraph, TextRun, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle, ImageRun, Header, Footer, PageNumber, ShadingType, PageBreak, TabStopType, PageOrientation, VerticalAlign } = D;
  const pagW = o === "l" ? 16838 : 11906, pagH = o === "l" ? 11906 : 16838, ML = 850, MT = 1300, MB = 1000, LARG = pagW - 2 * ML;
  const s = Math.min(LARG / 15 / W, (pagH - MT - MB) / 15 / (H - 84)), r = s / (LARG / 15 / W) || 1; // px por unidade
  const img = await rlPrepararImagens(d, m);
  const nada = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, semBorda = { top: nada, bottom: nada, left: nada, right: nada, insideHorizontal: nada, insideVertical: nada };
  const linhaB = { style: BorderStyle.SINGLE, size: 4, color: "C8CDD6" }, comBorda = { top: linhaB, bottom: linhaB, left: linhaB, right: linhaB, insideHorizontal: linhaB, insideVertical: linhaB };
  const AL = { centro: AlignmentType.CENTER, direita: AlignmentType.RIGHT, justificado: AlignmentType.JUSTIFIED };
  const corTx = c => { const v = rlCor(c, m); return rlHex(rlClaro(v) ? m.primaria : v); }; // texto branco (sobre faixa) vira a cor principal na folha branca
  const imgRun = im => new ImageRun({ data: rlBytes(im.data), transformation: { width: Math.max(4, Math.round(im.w * s)), height: Math.max(4, Math.round(im.h * s)) } });
  const blocos = e => {
    const im = img.el.get(e.id);
    if (e.t === "texto") return e.texto ? rlLinhas(e).map(l => new Paragraph({ alignment: AL[e.alinhar] || AlignmentType.LEFT, spacing: { after: 40 },
      children: [new TextRun({ text: (e.marcadores && l.trim() ? "•  " : "") + l, font: e.fonte || m.fonte, size: Math.max(8, Math.round(rlTam(e) * RL_PT * r * 2)), color: corTx(e.cor), bold: !!e.negrito, italics: !!e.italico })] })) : [];
    if ((e.t === "imagem" || e.t === "logo" || e.t === "grafico") && im) return [new Paragraph({ alignment: e.t === "logo" ? AlignmentType.LEFT : AlignmentType.CENTER, children: [imgRun(im)] })];
    if (e.t === "tabela" && (e.linhas || []).length) {
      const Ls = e.linhas, nc = Math.max(...Ls.map(l => l.length)), tw = Math.min(LARG, Math.round(e.w * s * 15)), cw = Math.floor(tw / nc), fs = Math.max(8, Math.round((e.tam || 12) * RL_PT * r * 2));
      return [new Table({ width: { size: tw, type: WidthType.DXA }, columnWidths: Array(nc).fill(cw), borders: comBorda,
        rows: Ls.map((l, ri) => new TableRow({ tableHeader: ri === 0 && e.cab, children: Array.from({ length: nc }, (_, c) => { const h = ri === 0 && e.cab;
          return new TableCell({ width: { size: cw, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER, shading: h ? { type: ShadingType.CLEAR, fill: rlHex(m.primaria), color: "auto" } : undefined,
            margins: { top: 50, bottom: 50, left: 90, right: 90 }, children: [new Paragraph({ children: [new TextRun({ text: String(l[c] ?? ""), bold: h, color: h ? "FFFFFF" : rlHex(m.texto), size: fs, font: e.fonte || m.fonte })] })] }); }) })) }),
        new Paragraph({ spacing: { after: 60 }, children: [] })];
    }
    return [];
  };
  const filhos = [];
  vis.forEach((L, n) => {
    if (n) filhos.push(new Paragraph({ children: [new PageBreak()] }));
    // Elementos em linhas (o que se sobrepõe na altura fica lado a lado), de cima para baixo.
    const els = (L.elementos || []).filter(e => e.t !== "forma" && (e.t !== "texto" || e.texto) && (e.t !== "imagem" || img.el.has(e.id)) && (e.t !== "logo" || img.el.has(e.id)) && (e.t !== "grafico" || img.el.has(e.id)))
      .sort((a, b) => a.y - b.y || a.x - b.x), linhas = [];
    els.forEach(e => { const u = linhas[linhas.length - 1]; if (u && e.y < u.fim - 6) { u.els.push(e); u.fim = Math.max(u.fim, e.y + e.h); } else linhas.push({ ini: e.y, fim: e.y + e.h, els: [e] }); });
    let ult = L.semCab ? 0 : 60;
    linhas.forEach(li => {
      const gap = Math.max(0, li.ini - ult); if (gap > 12) filhos.push(new Paragraph({ spacing: { before: Math.min(1400, Math.round(gap * s * 15 * 0.6)) }, children: [] }));
      ult = li.fim;
      if (li.els.length === 1) { filhos.push(...blocos(li.els[0])); return; }
      const lsrt = li.els.sort((a, b) => a.x - b.x), tot = lsrt.reduce((a, e) => a + e.w, 0) || 1;
      const ws = lsrt.map(e => Math.floor(LARG * e.w / tot));
      filhos.push(new Table({ width: { size: LARG, type: WidthType.DXA }, columnWidths: ws, borders: semBorda, rows: [new TableRow({ children: lsrt.map((e, i) => new TableCell({ width: { size: ws[i], type: WidthType.DXA }, borders: semBorda,
        margins: { left: 60, right: 60 }, children: (() => { const b = blocos(e); return b.length ? b : [new Paragraph("")]; })() })) })] }), new Paragraph({ spacing: { after: 60 }, children: [] }));
    });
    if (L.notas) filhos.push(new Paragraph({ spacing: { before: 200 }, children: [new TextRun({ text: "Anotações: " + L.notas, italics: true, size: 18, color: "5B6B82" })] }));
  });
  const lg = img.logo ? new ImageRun({ data: rlBytes(img.logo.data), transformation: { width: Math.round(img.logo.w * 1.1), height: Math.round(img.logo.h * 1.1) } }) : null;
  const linhaCab = { style: BorderStyle.SINGLE, size: 10, color: rlHex(m.primaria) };
  const cab = new Header({ children: [new Table({ width: { size: LARG, type: WidthType.DXA }, columnWidths: [3400, LARG - 3400], borders: { ...semBorda, bottom: linhaCab },
    rows: [new TableRow({ children: [
      new TableCell({ borders: { ...semBorda, bottom: linhaCab }, width: { size: 3400, type: WidthType.DXA }, children: [new Paragraph({ children: lg ? [lg] : [] })] }),
      new TableCell({ borders: { ...semBorda, bottom: linhaCab }, width: { size: LARG - 3400, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER, children: [
        new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: m.cabecalho || d.titulo || "", bold: true, size: 22, color: rlHex(m.primaria), font: m.fonte })] })] })] })] })] });
  const rod = new Footer({ children: [new Paragraph({ border: { top: { style: BorderStyle.SINGLE, size: 6, color: rlHex(m.secundaria), space: 4 } }, tabStops: [{ type: TabStopType.RIGHT, position: LARG }],
    children: [new TextRun({ text: m.rodape || rlObra(), size: 16, color: rlHex(m.texto), font: m.fonte }), ...(m.numeracao ? [new TextRun({ children: ["\tPágina ", PageNumber.CURRENT, " de ", PageNumber.TOTAL_PAGES], size: 16, color: rlHex(m.texto), font: m.fonte })] : [])] })] });
  const doc = new Document({ creator: "VÉRTICE", title: d.titulo || "Relatório", styles: { default: { document: { run: { font: m.fonte, size: 22 } } } },
    sections: [{ properties: { titlePage: !!vis[0]?.semCab, page: { size: { width: 11906, height: 16838, orientation: o === "l" ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT }, margin: { top: MT, bottom: MB, left: ML, right: ML, header: 450, footer: 450 } } },
      headers: { default: cab, first: new Header({ children: [new Paragraph("")] }) }, footers: { default: rod, first: new Footer({ children: [new Paragraph("")] }) }, children: filhos }] });
  return Packer.toBlob(doc);
}
