// ------------------------------------------------------------------ Caderno de Projeto: ler o texto da imagem do desenho (OCR), 04/12/2026
// Muitos PDFs do AutoCAD gravam os textos com fonte SHX como linhas (não como texto): o "Achar tag" não acha nada no texto
// do PDF (caso do MARLON com EF-1310KN-11). Aqui o desenho é lido como imagem com o Tesseract (tesseract.js 5.1.1, do
// jsDelivr, carregado só quando precisa): a página é desenhada em blocos, cada bloco é lido e as palavras viram "textos"
// com a caixa em coordenadas da folha, como os do PDF. Começa pelo pedaço que está na tela e para quando acha o tag.
// O que já foi lido fica guardado enquanto o desenho estiver aberto.
const CDP_OCR_ESC = 3.5;   // pixels por ponto do PDF (texto de 2,5 mm do CAD fica com ~25 px)
const CDP_OCR_BLOCO = 1800, CDP_OCR_SOBRA = 220;
let cdpOcrWorker = null;
async function cdpOcrPronto() {
  if (cdpOcrWorker) return cdpOcrWorker;
  if (!window.Tesseract) await new Promise((ok, erro) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
    s.onload = ok; s.onerror = () => erro(new Error("Não foi possível carregar o leitor de texto da imagem (confira a internet).")); document.head.appendChild(s); });
  const w = await Tesseract.createWorker("eng");
  // Modo "texto espalhado" (desenho técnico) e só os caracteres que aparecem em tags.
  await w.setParameters({ tessedit_pageseg_mode: "11", tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-./\"()_ " });
  return (cdpOcrWorker = w);
}
/** Estado da leitura de uma página: blocos já lidos e as palavras achadas. */
function cdpOcrEstado(F) { const c = cdpCache(F.doc); c.ocr ||= new Map(); if (!c.ocr.has(F.pag)) c.ocr.set(F.pag, { feitos: new Set(), itens: [] }); return c.ocr.get(F.pag); }
/** Lê um bloco da página (x, y em pixels da imagem do OCR) e junta as palavras. */
async function cdpOcrBloco(F, E, page, tx, ty, w, h) {
  const k = tx + "," + ty + "," + w + "," + h; if (E.feitos.has(k)) return; E.feitos.add(k);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  await page.render({ canvasContext: ctx, viewport: page.getViewport({ scale: CDP_OCR_ESC, offsetX: -tx, offsetY: -ty }) }).promise;
  const W = await cdpOcrPronto(), { data } = await W.recognize(c), f = F.s / CDP_OCR_ESC;
  (data.words || []).forEach(p => {
    const t = String(p.text || "").trim(); if (!t || !/[A-Z0-9]/i.test(t) || p.confidence < 30) return;
    const b = [(p.bbox.x0 + tx) * f, (p.bbox.y0 + ty) * f, (p.bbox.x1 + tx) * f, (p.bbox.y1 + ty) * f], hh = Math.max(1, b[3] - b[1]);
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    if (E.itens.some(x => x.str === t && Math.abs((x.b[0] + x.b[2]) / 2 - cx) < hh && Math.abs((x.b[1] + x.b[3]) / 2 - cy) < hh)) return; // mesmo texto em dois blocos
    E.itens.push({ str: t, h: hh, ang: 0, dx: 1, dy: 0, ux: 0, uy: -1, w: b[2] - b[0], o: [b[0], b[3]], b, ocr: true });
  });
}
/** Blocos da página, do mais perto do ponto (folha) para o mais longe. */
async function cdpOcrBlocos(F, perto) {
  const page = await F.doc.getPage(F.pag), vp = page.getViewport({ scale: CDP_OCR_ESC }), L = [];
  for (let y = 0; y < vp.height; y += CDP_OCR_BLOCO - CDP_OCR_SOBRA) for (let x = 0; x < vp.width; x += CDP_OCR_BLOCO - CDP_OCR_SOBRA)
    L.push([Math.round(x), Math.round(y), Math.round(Math.min(CDP_OCR_BLOCO, vp.width - x)), Math.round(Math.min(CDP_OCR_BLOCO, vp.height - y))]);
  const px = perto[0] / F.s * CDP_OCR_ESC, py = perto[1] / F.s * CDP_OCR_ESC;
  return { page, blocos: L.sort((a, b) => Math.hypot(a[0] + a[2] / 2 - px, a[1] + a[3] / 2 - py) - Math.hypot(b[0] + b[2] / 2 - px, b[1] + b[3] / 2 - py)) };
}
/** Centro do que está na tela, em coordenadas da folha. */
function cdpCentroTela() {
  const a = document.getElementById("mvArea"), f = document.getElementById("mvFolha"); if (!a || !f) return [MV.W / 2, MV.H / 2];
  return [(a.scrollLeft + a.clientWidth / 2 - f.offsetLeft) / MV.z, (a.scrollTop + a.clientHeight / 2 - f.offsetTop) / MV.z];
}
/** Procura o tag lendo a imagem da página, bloco por bloco; para no primeiro bloco em que achar o tag exato. */
async function cdpOcrAchar(pg, tag, aoAndar) {
  const F = await cdpFonte(pg); if (!F) return [];
  const E = cdpOcrEstado(F), { page, blocos } = await cdpOcrBlocos(F, pg === MV.pag ? cdpCentroTela() : [MV.W / 2, MV.H / 2]);
  let res = cdpAcharNaPagina(E.itens, tag, true);
  for (let i = 0; i < blocos.length && !res.some(r => r.exato); i++) {
    aoAndar?.(i + 1, blocos.length);
    await cdpOcrBloco(F, E, page, ...blocos[i]);
    res = cdpAcharNaPagina(E.itens, tag, true);
  }
  return res;
}
/** Texto debaixo do clique (ferramenta Tipo de serviço) lendo só um pedaço da imagem em volta do ponto. */
async function cdpOcrNoPonto(pg, p) {
  const F = await cdpFonte(pg); if (!F) return [];
  const E = cdpOcrEstado(F), page = await F.doc.getPage(F.pag), vp = page.getViewport({ scale: CDP_OCR_ESC });
  const px = p[0] / F.s * CDP_OCR_ESC, py = p[1] / F.s * CDP_OCR_ESC, w = 900, h = 360;
  const tx = Math.max(0, Math.min(vp.width - w, Math.round(px - w / 2))), ty = Math.max(0, Math.min(vp.height - h, Math.round(py - h / 2)));
  await cdpOcrBloco(F, E, page, tx, ty, Math.min(w, Math.round(vp.width)), Math.min(h, Math.round(vp.height)));
  return E.itens;
}
