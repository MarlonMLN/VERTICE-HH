// ------------------------------------------------------------------ Caderno de Projeto: tags no PDF (pedido do MARLON, 04/12/2026)
// Duas ferramentas novas no visor de marcação (o mesmo de Projetos, Caderno e Medição):
//  1) "Achar tag": digita um tag que existe no desenho (ex.: M-101, ED-25). O sistema procura o texto no PDF, marca o tag
//     e segue a linha de chamada que sai dele até o que ela indica: o equipamento (contorno fechado) fica pintado e o
//     eletroduto/eletrocalha (linha) fica com marca-texto ao longo do trecho.
//  2) "Tipo de serviço" (S): escolhe o serviço (fabricação de suporte, montagem de suporte, montagem da infra, montagem do
//     equipamento) e vai clicando nos tags do desenho. Cada tag clicado ganha um selo colorido com o serviço e entra na
//     Lista de infra (lista-cabos.js), de onde sai a programação em Excel.
// Funciona com PDF gerado pelo CAD (texto pesquisável e linhas em vetor). PDF escaneado (imagem) não tem texto para achar.
// O visor fica em ferramentas/medicao/medicao.js; aqui só acrescentamos (as funções dele são embrulhadas, sem mudar o arquivo).

const CDP_COR_TAG = "#E53935";
/** Normaliza para comparar tags: sem acento, maiúsculas, só letras e números (M-101 = m 101 = M101). */
const cdpK = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const cdpCache = doc => { if (cdpCache.doc !== doc) { cdpCache.doc = doc; cdpCache.txt = new Map(); cdpCache.vet = new Map(); } return cdpCache; };
/**
 * De onde vêm o texto e as linhas: o próprio PDF aberto ou, na página do Caderno (imagem que o tablet enviou, sem texto),
 * o PDF do mesmo desenho em Projetos (mesma revisão e página), na escala da imagem para as marcas caírem no lugar certo.
 */
async function cdpFonte(pg) {
  if (MV.doc) return { doc: MV.doc, pag: pg, s: 1 };
  const f = MV.fonte; if (!MV.img || !f) return null;
  if ("_cdpFonte" in f) return f._cdpFonte;
  f._cdpFonte = null;
  const cod = f.codigoDoc || f.codigo; if (!cod || typeof acharDocDoDesenho !== "function") return null;
  const g = acharDocDoDesenho(cod); if (!g) return null;
  const rev = g.revs.find(x => String(x.rev ?? "") === String(f.revisao ?? "").trim()) || g.atual; if (!rev) return null;
  const url = await urlDoArquivo(rev); if (!url) return null;
  const doc = await (await carregarPdfJs()).getDocument({ url }).promise;
  const pag = Math.min(doc.numPages, Math.max(1, Number(f.paginaPdf) || 1)), vp = (await doc.getPage(pag)).getViewport({ scale: 1 });
  // A imagem do tablet é a página inteira; proporção diferente = outra folha (as posições não casariam).
  if (Math.abs(vp.width / vp.height - MV.W / MV.H) > 0.03) return null;
  return (f._cdpFonte = { doc, pag, s: MV.W / vp.width });
}
const CDP_SEM_PDF = "Esta página do Caderno é a imagem do tablet e não achei o PDF dela. Envie o PDF do desenho (botão Adicionar PDF do Caderno) para usar Achar tag e Tipo de serviço aqui.";

/** Textos de uma página com a caixa de cada um em coordenadas da folha (as mesmas das marcações). */
async function cdpTextos(pg) {
  const F = await cdpFonte(pg); if (!F) return [];
  const c = cdpCache(F.doc); if (c.txt.has(F.pag)) return c.txt.get(F.pag);
  const p = await F.doc.getPage(F.pag), vp = p.getViewport({ scale: F.s }), tc = await p.getTextContent(), U = pdfjsLib.Util;
  const l = [];
  tc.items.forEach(it => {
    if (!it.str || !it.str.trim()) return;
    const m = U.transform(vp.transform, it.transform), h = Math.hypot(m[2], m[3]) || Math.hypot(m[0], m[1]) || 8;
    const ang = Math.atan2(m[1], m[0]), dx = Math.cos(ang), dy = Math.sin(ang), ux = m[2] / h, uy = m[3] / h;
    const w = Math.max((it.width || 0) * F.s, h * 0.4), o = [m[4] - ux * h * 0.22, m[5] - uy * h * 0.22], hh = h * 1.12;
    const cs = [o, [o[0] + dx * w, o[1] + dy * w], [o[0] + ux * hh, o[1] + uy * hh], [o[0] + dx * w + ux * hh, o[1] + dy * w + uy * hh]];
    const xs = cs.map(q => q[0]), ys = cs.map(q => q[1]);
    l.push({ str: it.str, h, ang, dx, dy, ux, uy, w, o, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  });
  // AutoCAD pode gravar o texto SHX como comentário invisível do PDF: entra como texto também.
  try { (await p.getAnnotations()).forEach(a => {
    const t = String(a.contentsObj?.str || a.contents || "").trim(); if (!t || !a.rect || t.length > 200) return;
    const [x0, y0, x1, y1] = vp.convertToViewportRectangle(a.rect), b = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
    const hz = b[2] - b[0] >= b[3] - b[1], h = (hz ? b[3] - b[1] : b[2] - b[0]) / 1.12 || 8;
    l.push(hz ? { str: t, h, ang: 0, dx: 1, dy: 0, ux: 0, uy: -1, w: b[2] - b[0], o: [b[0], b[3]], b } : { str: t, h, ang: -Math.PI / 2, dx: 0, dy: -1, ux: -1, uy: 0, w: b[3] - b[1], o: [b[2], b[3]], b });
  }); } catch (e) {}
  c.txt.set(F.pag, l); return l;
}
/** Linhas e contornos do desenho (vetores do PDF) em coordenadas da folha, com a espessura e a cor de cada traço. */
async function cdpVetores(pg) {
  const F = await cdpFonte(pg); if (!F) return { segs: [], caixas: [], W: MV.W, H: MV.H };
  const c = cdpCache(F.doc); if (c.vet.has(F.pag)) return c.vet.get(F.pag);
  const p = await F.doc.getPage(F.pag), vp = p.getViewport({ scale: F.s }), ol = await p.getOperatorList(), O = pdfjsLib.OPS, U = pdfjsLib.Util;
  const segs = [], caixas = [], esc0 = Math.hypot(vp.transform[0], vp.transform[1]) || 1;
  let gs = { m: vp.transform.slice(), lw: 1, cor: "" }; const pilha = [];
  const LIM = 400000;
  for (let i = 0; i < ol.fnArray.length && segs.length < LIM; i++) {
    const fn = ol.fnArray[i], a = ol.argsArray[i];
    if (fn === O.save) pilha.push({ ...gs });
    else if (fn === O.restore) gs = pilha.pop() || gs;
    else if (fn === O.transform) gs = { ...gs, m: U.transform(gs.m, a) };
    else if (fn === O.paintFormXObjectBegin) { pilha.push({ ...gs }); if (Array.isArray(a?.[0]) || a?.[0]?.length === 6) gs = { ...gs, m: U.transform(gs.m, a[0]) }; }
    else if (fn === O.paintFormXObjectEnd) gs = pilha.pop() || gs;
    else if (fn === O.setLineWidth) gs = { ...gs, lw: Number(a[0]) || 0 };
    else if (fn === O.setStrokeRGBColor || fn === O.setStrokeColor || fn === O.setStrokeGray || fn === O.setStrokeCMYKColor) gs = { ...gs, cor: String(a) };
    else if (fn === O.constructPath) {
      const ops = a[0], co = a[1], M = gs.m, T = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
      const lw = Math.max(0.1, gs.lw * Math.hypot(M[0], M[1])) || 1, est = Math.round(lw * 20) + "|" + gs.cor;
      let k = 0, cur = null, ini = null, pts = [];
      const sub = fechado => { if (pts.length > 2) { const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
          const f = fechado || Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.5;
          if (f) caixas.push({ b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], est }); }
        pts = []; };
      const seg = q => { if (cur && Math.hypot(q[0] - cur[0], q[1] - cur[1]) > 0.05) segs.push({ a: cur, b: q, lw, est }); cur = q; pts.push(q); };
      for (const op of ops) {
        if (op === O.moveTo) { sub(false); cur = T(co[k], co[k + 1]); k += 2; ini = cur; pts = [cur]; }
        else if (op === O.lineTo) { seg(T(co[k], co[k + 1])); k += 2; }
        else if (op === O.curveTo) { seg(T(co[k + 4], co[k + 5])); k += 6; }
        else if (op === O.curveTo2 || op === O.curveTo3) { seg(T(co[k + 2], co[k + 3])); k += 4; }
        else if (op === O.closePath) { if (ini) seg(ini); sub(true); cur = ini; pts = ini ? [ini] : []; }
        else if (op === O.rectangle) {
          const x = co[k], y = co[k + 1], w = co[k + 2], h = co[k + 3]; k += 4; sub(false);
          const q = [T(x, y), T(x + w, y), T(x + w, y + h), T(x, y + h)];
          q.forEach((pt, j) => segs.push({ a: pt, b: q[(j + 1) % 4], lw, est }));
          const xs = q.map(v => v[0]), ys = q.map(v => v[1]); caixas.push({ b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], est });
          cur = ini = q[0]; pts = [];
        }
      }
      sub(false);
    }
  }
  const v = { segs, caixas, W: vp.width, H: vp.height, cortado: segs.length >= LIM };
  c.vet.set(F.pag, v); return v;
}

// ---- Geometria
const cdpDist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const cdpLen = s => cdpDist(s.a, s.b);
const cdpDentro = (p, b, m = 0) => p[0] >= b[0] - m && p[0] <= b[2] + m && p[1] >= b[1] - m && p[1] <= b[3] + m;
const cdpDistCaixa = (p, b) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3]));
function cdpDistSeg(p, s) {
  const vx = s.b[0] - s.a[0], vy = s.b[1] - s.a[1], L2 = vx * vx + vy * vy || 1e-9;
  const t = Math.max(0, Math.min(1, ((p[0] - s.a[0]) * vx + (p[1] - s.a[1]) * vy) / L2));
  return Math.hypot(p[0] - s.a[0] - t * vx, p[1] - s.a[1] - t * vy);
}
const cdpAng = s => Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
/** Diferença de direção entre dois traços (0 = paralelos), em radianos, sem olhar o sentido. */
const cdpDifAng = (s, t) => { let d = Math.abs(cdpAng(s) - cdpAng(t)) % Math.PI; return Math.min(d, Math.PI - d); };
const cdpArea = b => (b[2] - b[0]) * (b[3] - b[1]);

// ---- Procurar o tag
/**
 * Onde o tag aparece na página: junta os textos na ordem do PDF (o CAD às vezes grava letra por letra) e procura o tag
 * ignorando espaços e traços. "exato" = o tag não é pedaço de outro maior (CB-0001 não pega CB-00010).
 */
const CDP_OCR_TROCA = { O: "0", Q: "0", D: "0", I: "1", L: "1", J: "1", S: "5", Z: "2", B: "8", G: "6" };
const cdpOcrNorm = t => t.replace(/[OQDILJSZBG]/g, ch => CDP_OCR_TROCA[ch]);
function cdpAcharNaPagina(itens, tag, ocr) {
  let k = cdpK(tag); if (!k) return []; if (ocr) k = cdpOcrNorm(k);
  let S = "", mapa = [];
  itens.forEach((it, i) => { let t = it.str.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase(); if (ocr) t = cdpOcrNorm(t); for (const ch of t) { S += ch; mapa.push(i); } S += "\u0001"; mapa.push(-1); });
  const re = new RegExp(k.split("").join("[^A-Z0-9]{0,3}"), "g"), out = [];
  let m;
  while ((m = re.exec(S))) {
    const ids = [...new Set(mapa.slice(m.index, m.index + m[0].length).filter(x => x >= 0))], its = ids.map(i => itens[i]);
    const h = Math.max(...its.map(x => x.h));
    const b = [Math.min(...its.map(x => x.b[0])), Math.min(...its.map(x => x.b[1])), Math.max(...its.map(x => x.b[2])), Math.max(...its.map(x => x.b[3]))];
    // Pedaços muito longe um do outro não são o mesmo tag.
    if (Math.max(b[2] - b[0], b[3] - b[1]) > h * (k.length + 4) * 1.2) { re.lastIndex = m.index + 1; continue; }
    // Caixa só do trecho do tag dentro de um texto maior ("ED-25 1\" GALV." → só "ED-25").
    let bb = b;
    if (its.length === 1) { const it = its[0], ini = m.index - mapa.indexOf(ids[0]), n = it.str.length || 1, f0 = Math.max(0, ini / n), f1 = Math.min(1, (ini + m[0].length) / n);
      if (f0 > 0 || f1 < 1) { const p0 = [it.o[0] + it.dx * it.w * f0, it.o[1] + it.dy * it.w * f0], p1 = [it.o[0] + it.dx * it.w * f1, it.o[1] + it.dy * it.w * f1];
        const cs = [p0, p1, [p0[0] + it.ux * it.h * 1.12, p0[1] + it.uy * it.h * 1.12], [p1[0] + it.ux * it.h * 1.12, p1[1] + it.uy * it.h * 1.12]];
        bb = [Math.min(...cs.map(q => q[0])), Math.min(...cs.map(q => q[1])), Math.max(...cs.map(q => q[0])), Math.max(...cs.map(q => q[1]))]; } }
    // Vizinho do trecho (pulando a separação entre textos colados): letra ou número = é pedaço de outro tag.
    const viz = (j, passo) => { while (j >= 0 && j < S.length && S[j] === "\u0001") {
        const a = mapa[j - passo] ?? -1, c = mapa[j + passo] ?? -1; if (a < 0 || c < 0 || cdpDistCaixa([(itens[c].b[0] + itens[c].b[2]) / 2, (itens[c].b[1] + itens[c].b[3]) / 2], itens[a].b) > itens[a].h * 0.8) return ""; j += passo; }
      return S[j] || ""; };
    const exato = !/[A-Z0-9]/.test(viz(m.index - 1, -1)) && !/[A-Z0-9]/.test(viz(m.index + m[0].length, 1));
    out.push({ b: bb, h, exato, txt: its.map(x => x.str).join("").trim(), trecho: ocr ? String(tag).trim().toUpperCase() : m[0].replace(/\u0001/g, "").trim(), ocr: !!ocr });
    re.lastIndex = m.index + Math.max(1, m[0].length);
  }
  return out;
}

/** Caixa fechada pequena em volta do tag (quadro ou balão do tag), se houver. */
function cdpQuadroDoTag(B, h, V) {
  const mx = Math.max(h * 3, (B[2] - B[0]) * 0.6);
  return V.caixas.filter(c => c.b[0] <= B[0] + 0.5 && c.b[1] <= B[1] + 0.5 && c.b[2] >= B[2] - 0.5 && c.b[3] >= B[3] - 0.5
    && B[0] - c.b[0] < mx && B[1] - c.b[1] < mx && c.b[2] - B[2] < mx && c.b[3] - B[3] < mx).sort((x, y) => cdpArea(x.b) - cdpArea(y.b))[0] || null;
}
/**
 * Linha de chamada: traço que começa encostado no tag (ou no quadro dele) e sai para longe. Segue os traços do mesmo
 * estilo (espessura e cor) emendados ponta com ponta (chamada com dobra) até chegar no que ela indica.
 */
function cdpChamada(B, h, V) {
  const tol = Math.max(1.2, h * 0.3), quadro = cdpQuadroDoTag(B, h, V), Z = quadro ? quadro.b : [B[0] - h * 1.2, B[1] - h * 1.2, B[2] + h * 1.2, B[3] + h * 1.2];
  const Zm = [Z[0] - tol, Z[1] - tol, Z[2] + tol, Z[3] + tol], diag = Math.hypot(V.W, V.H);
  const ehQuadro = s => quadro && cdpDentro(s.a, quadro.b, tol) && cdpDentro(s.b, quadro.b, tol) && [s.a, s.b].every(p => Math.min(Math.abs(p[0] - quadro.b[0]), Math.abs(p[0] - quadro.b[2]), Math.abs(p[1] - quadro.b[1]), Math.abs(p[1] - quadro.b[3])) < tol);
  const cands = [];
  for (const s of V.segs) {
    const L = cdpLen(s); if (L < h * 1.2 || L > diag * 0.45 || ehQuadro(s)) continue;
    const ia = cdpDentro(s.a, Zm), ib = cdpDentro(s.b, Zm); if (ia === ib) continue;
    const dentro = ia ? s.a : s.b, fora = ia ? s.b : s.a;
    cands.push({ s, ini: dentro, fim: fora, nota: cdpDistCaixa(dentro, B) + (s.lw > h * 0.12 ? h : 0) });
  }
  if (!cands.length) return null;
  cands.sort((x, y) => x.nota - y.nota);
  const c0 = cands[0], usados = new Set([c0.s]), pts = [c0.ini, c0.fim];
  let P = c0.fim, ult = c0.s;
  for (let passo = 0; passo < 8; passo++) {
    const perto = V.segs.filter(s => !usados.has(s) && (cdpDist(s.a, P) < tol || cdpDist(s.b, P) < tol));
    const mesmo = perto.filter(s => s.est === c0.s.est && cdpLen(s) >= h * 0.8 && cdpDifAng(s, ult) > 0.05);
    const curtos = perto.filter(s => cdpLen(s) < h * 0.8); // ponta de seta ou ponto
    if (mesmo.length !== 1 || curtos.length > 1) break;
    const s = mesmo[0]; usados.add(s); P = cdpDist(s.a, P) < tol ? s.b : s.a; pts.push(P); ult = s;
  }
  return { pts, alvo: P, usados, quadro, ultimo: ult };
}
/** O que a chamada indica: equipamento (contorno fechado em volta da ponta) ou eletroduto/eletrocalha (linhas). */
function cdpAlvo(ch, B, h, V) {
  const T = ch.alvo, tol = Math.max(1.5, h * 0.45);
  const caixa = V.caixas.filter(c => c !== ch.quadro && cdpDentro(T, c.b, tol) && !cdpDentro([(B[0] + B[2]) / 2, (B[1] + B[3]) / 2], c.b)
      && (c.b[2] - c.b[0]) > h * 1.5 && (c.b[3] - c.b[1]) > h * 1.5 && (c.b[2] - c.b[0]) < V.W * 0.5 && (c.b[3] - c.b[1]) < V.H * 0.5)
    .sort((x, y) => cdpArea(x.b) - cdpArea(y.b))[0];
  // Linhas encostadas na ponta (fora a própria chamada).
  const toca = V.segs.filter(s => !ch.usados.has(s) && cdpLen(s) >= h * 3 && cdpDistSeg(T, s) < tol).sort((x, y) => cdpLen(y) - cdpLen(x));
  const linha = toca[0];
  // Ponta dentro de um contorno e sem linha comprida passando: equipamento.
  if (caixa && (!linha || cdpLen(linha) < Math.max(caixa.b[2] - caixa.b[0], caixa.b[3] - caixa.b[1]) * 1.2)) return { tipo: "equip", b: caixa.b };
  if (!linha) return caixa ? { tipo: "equip", b: caixa.b } : { tipo: "ponto", p: T };
  // Trecho: segue as linhas do mesmo estilo emendadas ponta com ponta (curvas e desvios do eletroduto).
  const usados = new Set([linha]), cadeia = [linha.a, linha.b];
  const seguir = (ponta, frente) => {
    let P = ponta, ult = linha;
    for (let k = 0; k < 60; k++) {
      const prox = V.segs.filter(s => !usados.has(s) && s.est === linha.est && !ch.usados.has(s) && (cdpDist(s.a, P) < tol * 0.6 || cdpDist(s.b, P) < tol * 0.6));
      if (prox.length !== 1) break; // fim do trecho ou derivação
      const s = prox[0]; usados.add(s); P = cdpDist(s.a, P) < tol * 0.6 ? s.b : s.a; if (frente) cadeia.push(P); else cadeia.unshift(P); ult = s;
    }
  };
  seguir(linha.b, true); seguir(linha.a, false);
  // Linha dupla (eletroduto/eletrocalha desenhado com duas linhas): acha a paralela para pintar o meio.
  const ang = cdpAng(linha), nx = -Math.sin(ang), ny = Math.cos(ang);
  const par = V.segs.filter(s => s !== linha && !usados.has(s) && !ch.usados.has(s) && cdpDifAng(s, linha) < 0.06 && cdpLen(s) > h * 2)
    .map(s => { const mid = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], d = (mid[0] - linha.a[0]) * nx + (mid[1] - linha.a[1]) * ny; return { s, d }; })
    .filter(x => Math.abs(x.d) > h * 0.15 && Math.abs(x.d) < h * 4 && cdpDistSeg([(x.s.a[0] + x.s.b[0]) / 2, (x.s.a[1] + x.s.b[1]) / 2], { a: linha.a, b: linha.b }) < h * 4)
    .sort((x, y) => Math.abs(x.d) - Math.abs(y.d))[0];
  const sep = par ? par.d : 0;
  // Desloca o trecho para o meio das duas linhas (cada vértice pela média das normais dos lados).
  const meio = cadeia.map((p, i) => {
    if (!sep) return p;
    const a = cadeia[Math.max(0, i - 1)], b = cadeia[Math.min(cadeia.length - 1, i + 1)], an = Math.atan2(b[1] - a[1], b[0] - a[0]);
    // A cadeia vai sempre no sentido a → b da 1ª linha: o lado da paralela é o mesmo em toda a volta (normal girada +90°).
    return [p[0] - Math.sin(an) * sep / 2, p[1] + Math.cos(an) * sep / 2];
  });
  return { tipo: "linha", pts: meio, larg: Math.max(Math.abs(sep) + h * 0.5, h * 0.9) };
}

/** Tag + linhas de texto coladas em cima/embaixo dele (nome do equipamento, bitola…), até 3 linhas para cada lado. Nulo se não houver. */
function cdpBlocoDoTag(r, itens) {
  const h = r.h; let B = r.b.slice(), cresceu = false;
  for (let volta = 0; volta < 3; volta++) {
    let mudou = false;
    for (const it of itens) {
      if (it.h < h * 0.5 || it.h > h * 2) continue;
      const b = it.b; if (b[0] >= B[0] && b[1] >= B[1] && b[2] <= B[2] && b[3] <= B[3]) continue;
      const gapY = Math.max(B[1] - b[3], b[1] - B[3]), gapX = Math.max(B[0] - b[2], b[0] - B[2]);
      if (gapY > h * 2 || gapX > h * 1.5) continue;
      if (gapY < -h * 0.4 && gapX > h * 0.8) continue; // mesma linha, mas separado: é outro texto
      B = [Math.min(B[0], b[0]), Math.min(B[1], b[1]), Math.max(B[2], b[2]), Math.max(B[3], b[3])]; mudou = cresceu = true;
    }
    if (!mudou) break;
  }
  return cresceu ? B : null;
}
/** Formas que marcam um tag achado: o tag, a linha de chamada e o que ela indica. */
async function cdpFormasDoTag(pg, r, tag, comAlvo) {
  const m = r.h * 0.35, gid = "tg" + Math.random().toString(36).slice(2, 8), base = { tag: String(tag).toUpperCase(), grupo: gid };
  const formas = [mvNova({ ...base, t: "ret", pts: [[r.b[0] - m, r.b[1] - m], [r.b[2] + m, r.b[3] + m]], cor: CDP_COR_TAG, esp: Math.max(1, r.h * 0.16) })];
  let resumo = "o tag";
  if (comAlvo) {
    const V = await cdpVetores(pg);
    // A chamada pode sair do tag ou do bloco de texto dele (ex.: "PAINEL DO RESISTOR DE FRENAGEM" em cima de "EF-1310KN-11").
    let ch = cdpChamada(r.b, r.h, V);
    if (!ch) { const bl = cdpBlocoDoTag(r, r.ocr ? cdpOcrEstado(await cdpFonte(pg)).itens : await cdpTextos(pg)); if (bl) ch = cdpChamada(bl, r.h, V); }
    if (ch) {
      formas.push(mvNova({ ...base, t: "caneta", pts: ch.pts, cor: CDP_COR_TAG, esp: Math.max(1, r.h * 0.18) }));
      const A = cdpAlvo(ch, r.b, r.h, V);
      if (A.tipo === "equip") { const k = r.h * 0.3; formas.push(mvNova({ ...base, t: "pintura", pts: [[A.b[0] - k, A.b[1] - k], [A.b[2] + k, A.b[3] + k]], cor: "#FF4FD8", esp: 1 })); resumo = "o tag, a linha de chamada e o equipamento"; }
      else if (A.tipo === "linha") { formas.push(mvNova({ ...base, t: "marca", pts: A.pts, cor: "#00E5FF", esp: A.larg / 6 })); resumo = "o tag, a linha de chamada e o eletroduto/eletrocalha"; }
      else { const k = r.h * 1.2; formas.push(mvNova({ ...base, t: "elipse", pts: [[A.p[0] - k, A.p[1] - k], [A.p[0] + k, A.p[1] + k]], cor: CDP_COR_TAG, esp: Math.max(1, r.h * 0.16) })); resumo = "o tag e a ponta da linha de chamada (não achei o desenho que ela indica)"; }
    } else resumo = "o tag (não achei linha de chamada saindo dele)";
  }
  return { formas, resumo };
}

// ---- Tela: barra "Achar tag" no topo do visor e resultados no painel da direita
const CDPB = { tag: "", res: [], alvo: true, busy: false, manual: "" };
async function cdpAcharTag(tagDigitado) {
  const tag = String(tagDigitado ?? document.getElementById("cdpTag")?.value ?? "").trim();
  if (!tag) return aviso("Digite o tag (ex.: M-101, ED-25, CB-0001).");
  if (CDPB.busy) return; CDPB.busy = true; CDPB.tag = tag; CDPB.res = [];
  const bt = document.getElementById("cdpTagBt"); if (bt) bt.textContent = "Procurando…";
  try {
    if (!MV.doc) { if (bt) bt.textContent = "Abrindo o PDF…"; if (!(await cdpFonte(1))) { aviso(CDP_SEM_PDF); return; } if (bt) bt.textContent = "Procurando…"; }
    let semTexto = true;
    for (let pg = 1; pg <= MV.N; pg++) {
      const itens = await cdpTextos(pg); if (itens.length) semTexto = false;
      cdpAcharNaPagina(itens, tag).forEach(r => CDPB.res.push({ pg, ...r }));
    }
    // Não achou no texto do PDF: o CAD pode ter gravado os textos como linhas. Lê a imagem do desenho (OCR).
    if (!CDPB.res.some(r => r.exato)) {
      const antes = CDPB.res; CDPB.res = [];
      const ordem = [MV.pag, ...Array.from({ length: MV.N }, (_, i) => i + 1).filter(p => p !== MV.pag)];
      for (const pg of ordem) {
        (await cdpOcrAchar(pg, tag, (i, n) => { if (bt) bt.textContent = `Lendo o desenho ${i}/${n}${MV.N > 1 ? ` · pág. ${pg}` : ""}…`; })).forEach(r => CDPB.res.push({ pg, ...r }));
        if (CDPB.res.some(r => r.exato)) break;
      }
      if (!CDPB.res.length) CDPB.res = antes;
    }
    const exatos = CDPB.res.filter(r => r.exato); if (exatos.length) CDPB.res = exatos.concat(CDPB.res.filter(r => !r.exato).map(r => ({ ...r, parecido: true })));
    if (!CDPB.res.length) {
      cdpPainelTags();
      // Pedido do MARLON (04/12/2026, EC-3346 não foi achado): quando não acha, ele mesmo marca o tag no desenho.
      if (!MV.pode) return aviso(`Não achei "${tag}" neste desenho.`);
      dialogo("Tag não encontrado", `<p>Não achei <b>${esc(tag)}</b> neste desenho (nem no texto do PDF nem lendo a imagem).</p>
        <p class="mudo">Marque à mão: arraste um retângulo em volta do tag no desenho. O sistema marca o tag e segue a linha de chamada como no Achar.</p>`,
        [{ texto: "Cancelar" }, { texto: "Marcar à mão", classe: "primario", acao: () => { cdpManual(tag); } }]);
      return;
    }
    // Um só lugar com o tag exato: já marca. Vários: mostra a lista para escolher.
    if (exatos.length === 1) await cdpMarcarResultado(0);
    else { MV.lado = true; mvPainel(); aviso(`${exatos.length || CDPB.res.length} lugares com "${tag}". Escolha na lista da direita.`); }
  } catch (e) { console.warn(e); aviso("Não foi possível ler o PDF: " + (e.message || e)); }
  finally { CDPB.busy = false; if (bt) bt.textContent = "Achar"; }
}
async function cdpMarcarResultado(i) {
  const r = CDPB.res[i]; if (!r) return;
  if (r.pg !== MV.pag) await mvIrPagina(r.pg, false);
  if (!MV.pode) { cdpFocarCaixa(r.b, r.h); return aviso("Só visualização: achei o tag, mas esta conta não marca este desenho."); }
  const { formas, resumo } = await cdpFormasDoTag(r.pg, r, r.trecho || CDPB.tag, CDPB.alvo);
  mvAntes(); formas.forEach(f => mvLista().push(f)); r.marcado = true; MV.sel = formas[0].id;
  mvMudou(); cdpFocarCaixa(r.b, r.h, true);
  aviso(`Marquei ${resumo}.`);
}
// ---- Marcar à mão (pedido do MARLON, 04/12/2026): quando o Achar não acha o tag, ele arrasta um retângulo em volta
// do texto no desenho. Vira o mesmo resultado do Achar (tag, chamada e o que ela indica) e entra em "Marcados no desenho".
function cdpManual(tagDigitado) {
  const tag = String(tagDigitado ?? document.getElementById("cdpTag")?.value ?? "").trim().toUpperCase();
  if (!tag) { aviso("Digite o tag no campo Achar tag e clique em ✋ para marcar à mão."); document.getElementById("cdpTag")?.focus(); return; }
  if (!MV.pode) return aviso("Só visualização: esta conta não marca este desenho.");
  CDPB.manual = tag; document.getElementById("cdpManBt")?.classList.add("ativo");
  aviso(`Arraste um retângulo em volta de ${tag} no desenho. Esc cancela.`);
}
function cdpManualFim() { CDPB.manual = ""; document.getElementById("cdpManBt")?.classList.remove("ativo"); document.getElementById("cdpManRet")?.remove(); }
function cdpManualDown(e) {
  e.preventDefault();
  const p0 = mvXY(e), f = document.getElementById("mvFolha"); let p1 = p0;
  const ret = document.createElement("div"); ret.id = "cdpManRet"; ret.className = "cdp-man-ret"; f.appendChild(ret);
  const pos = () => { const x = Math.min(p0[0], p1[0]), y = Math.min(p0[1], p1[1]);
    Object.assign(ret.style, { left: x * MV.z + "px", top: y * MV.z + "px", width: Math.abs(p1[0] - p0[0]) * MV.z + "px", height: Math.abs(p1[1] - p0[1]) * MV.z + "px" }); };
  pos();
  const mover = ev => { p1 = mvXY(ev); pos(); };
  const soltar = async ev => {
    removeEventListener("pointermove", mover); removeEventListener("pointerup", soltar);
    p1 = mvXY(ev); const tag = CDPB.manual; cdpManualFim();
    let b = [Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])];
    // Só um clique: tenta ler o tag nesse ponto; sem texto, uma caixa pequena em volta do clique.
    if ((b[2] - b[0]) * MV.z < 6 || (b[3] - b[1]) * MV.z < 4) {
      let r = null; try { r = cdpTagNoPonto(await cdpTextos(MV.pag), p0); } catch (er) {}
      const hh = r ? r.h : 8 / Math.max(MV.z, 0.05);
      b = r ? r.b : [p0[0] - hh * 2, p0[1] - hh / 2, p0[0] + hh * 2, p0[1] + hh / 2];
      CDPB.tag = tag; CDPB.res.push({ pg: MV.pag, b, h: hh, txt: tag, trecho: tag, exato: true, manual: true });
      await cdpMarcarResultado(CDPB.res.length - 1); MV.lado = true; mvPainel(); return;
    }
    // Retângulo desenhado em volta do texto: a altura do texto é ~70% da caixa.
    const h = Math.max(1, (b[3] - b[1]) * 0.7), m = (b[3] - b[1] - h) / 2;
    CDPB.tag = tag; CDPB.res = CDPB.res.filter(r => cdpK(r.txt || CDPB.tag) === cdpK(tag));
    // Desenho sem texto no PDF (CAD com SHX): lê a imagem em volta para achar o bloco de texto e a linha de chamada.
    let ocr = false;
    try { if (CDPB.alvo && !(await cdpTextos(MV.pag)).length) { aviso("Lendo o desenho em volta do tag…"); await cdpOcrNoPonto(MV.pag, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); ocr = true; } } catch (er) {}
    CDPB.res.push({ pg: MV.pag, b: [b[0] + m, b[1] + m, b[2] - m, b[3] - m], h, txt: tag, trecho: tag, exato: true, manual: true, ocr });
    await cdpMarcarResultado(CDPB.res.length - 1);
    MV.lado = true; mvPainel();
  };
  addEventListener("pointermove", mover); addEventListener("pointerup", soltar);
}
async function cdpMarcarTodosTags() { for (let i = 0; i < CDPB.res.length; i++) if (!CDPB.res[i].parecido && !CDPB.res[i].marcado) await cdpMarcarResultado(i); }
/** Leva a tela até o tag (com zoom para ler, se estiver longe). */
function cdpFocarCaixa(b, h, zoom) {
  if (zoom && h * MV.z < 9) { MV.z = Math.min(6, 14 / h); mvTamanho(); mvRender(); mvDesenharFormas(); }
  const a = document.getElementById("mvArea"), f = document.getElementById("mvFolha"); if (!a || !f) return;
  a.scrollLeft = f.offsetLeft + (b[0] + b[2]) / 2 * MV.z - a.clientWidth / 2; a.scrollTop = f.offsetTop + (b[1] + b[3]) / 2 * MV.z - a.clientHeight / 2;
}
function cdpPainelTags() {
  const el = document.getElementById("mvLado"); if (!el || el.hidden) return;
  let box = document.getElementById("cdpRes");
  const html = `${CDPB.res.length ? `<div class="cdp-res"><div class="mv-lado-cab"><b>Tag "${esc(CDPB.tag)}"</b><span class="mudo">${CDPB.res.filter(r => !r.parecido).length}</span><span class="espaco"></span>
      ${MV.pode && CDPB.res.filter(r => !r.parecido).length > 1 ? `<button class="bt-sec cdp-bt-mini" onclick="cdpMarcarTodosTags()">Marcar todos</button>` : ""}<button class="bt-ic" title="Limpar" onclick="CDPB.res=[];cdpPainelTags()">✕</button></div>
      ${CDPB.res.map((r, i) => `<button class="mv-item cdp-item" onclick="${r.marcado ? `cdpFocarCaixa([${r.b.map(v => mvR(v))}],${mvR(r.h)},true)` : `cdpMarcarResultado(${i})`}">
        <span class="med-tipo" style="--c:${r.parecido ? "#9AA3B2" : CDP_COR_TAG}">Pág. ${r.pg}</span><span class="mv-item-t">${esc(r.txt || CDPB.tag)}${r.parecido ? ` <small class="mudo">(parecido)</small>` : ""}</span>
        <small class="mudo">${r.marcado ? "✓ marcado" : MV.pode ? "clique para marcar" : "clique para ver"}</small></button>`).join("")}</div>` : ""}
    ${cdpPainelMarcados()}`;
  if (!html.trim()) { box?.remove(); return; }
  if (!box) { box = document.createElement("div"); box.id = "cdpRes"; el.insertBefore(box, el.children[1] || null); }
  box.innerHTML = html;
}

// ---- Quadro "Marcados no desenho": tudo que tem tag marcado na tela, para escolher e programar (04/12/2026)
// "Cadê o botão para programar os itens selecionados? Nesse menu lateral pode aparecer tudo que estiver marcado na tela e
// eu seleciono a partir dele somente o que vou programar de imediato" (MARLON).
CDPB.sel = new Set();
/** Tags marcados em todas as páginas do desenho (Achar tag e Tipo de serviço), um por tag. */
function cdpMarcadosNoDesenho() {
  const m = new Map();
  Object.entries(MV.marcas).forEach(([pg, l]) => (l || []).forEach(s => {
    if (!s.tag) return; const k = cdpK(s.tag); if (!k) return;
    const x = m.get(k) || { k, tag: s.tag, pg: Number(pg), id: s.id, serv: new Set(), alvo: "" }; m.set(k, x);
    (s.serv || []).forEach(v => x.serv.add(v));
    if (s.t === "pintura") x.alvo = "equip"; else if (s.t === "marca" && !x.alvo) x.alvo = "linha";
    if (s.t === "ret" || s.t === "serv") x.id = s.id;
  }));
  return [...m.values()].sort((a, b) => a.tag.localeCompare(b.tag, "pt-BR", { numeric: true }));
}
/** Cabo da Lista de cabos ou item da Lista de infra com esse tag (o que já existir). */
const cdpItemDoTag = tag => cdpPorTag("cabo", tag) || cdpPorTag("infra", tag);
function cdpSituacaoTag(x) {
  const r = cdpItemDoTag(x.tag); if (!r) return "";
  const L = CDP_LISTAS[r.tipo], sv = L.serv.filter(s => r.dados.serv?.[s.k]);
  const feito = sv.filter(s => r.dados.serv[s.k].feito), prog = sv.filter(s => r.dados.serv[s.k].prog && !r.dados.serv[s.k].feito);
  return feito.length ? `✓ ${feito.map(s => s.curto).join(" ")}` : prog.length ? `programado ${prog.map(s => s.curto).join(" ")}` : r.tipo === "cabo" ? "na Lista de cabos" : "na Lista de infra";
}
function cdpPainelMarcados() {
  const l = cdpMarcadosNoDesenho(); if (!l.length) return "";
  cdpPintarMontados();
  [...CDPB.sel].forEach(k => { if (!l.some(x => x.k === k)) CDPB.sel.delete(k); });
  const n = l.filter(x => CDPB.sel.has(x.k)).length, pode = cdpPodeLancar();
  return `<div class="cdp-res cdp-marcados"><div class="mv-lado-cab">${pode ? `<input type="checkbox" title="Selecionar todos" ${n === l.length ? "checked" : ""} onchange="cdpSelTodosTags(this.checked)">` : ""}<b>Marcados no desenho</b><span class="mudo">${l.length}</span></div>
    <div class="cdp-marc-lista">${l.map(x => `<div class="cdp-item cdp-marc ${CDPB.sel.has(x.k) ? "cdp-sel" : ""} ${cdpTagMontado(cdpItemDoTag(x.tag)) ? "cdp-montado" : ""}">
      ${pode ? `<input type="checkbox" ${CDPB.sel.has(x.k) ? "checked" : ""} onchange="cdpSelTag('${esc(x.k)}', this.checked)">` : ""}
      <button class="cdp-marc-t" onclick="mvIrMarca(${x.pg},'${esc(x.id)}')" title="Ir até o tag"><b>${esc(x.tag)}</b>
        <small class="mudo">${x.alvo === "equip" ? "equipamento" : x.alvo === "linha" ? "eletroduto / eletrocalha" : ""}${MV.N > 1 ? ` · pág. ${x.pg}` : ""}${cdpSituacaoTag(x) ? ` · ${esc(cdpSituacaoTag(x))}` : ""}</small></button>
      <span class="cdp-selos">${[...x.serv].map(k => { const sv = cdpServ(k); return sv ? `<i style="--c:${sv.cor}" title="${esc(sv.nome)}">${sv.curto}</i>` : ""; }).join("")}</span></div>`).join("")}</div>
    ${pode ? `<div class="cdp-marc-bts"><button class="primario" ${n ? "" : "disabled"} onclick="cdpProgramarMarcados()">📅 Programar selecionados${n ? ` (${n})` : ""}</button><button class="bt-sec" ${n ? "" : "disabled"} onclick="cdpBaixaMarcados()">✔ Dar baixa</button></div>` : ""}
    <p class="mudo mv-lado-rod">Marque o que vai programar agora: vai para a <b>Montagem da programação</b> da semana. Com a baixa de 100%, o tag fica verde.</p></div>`;
}
function cdpSelTag(k, on) { on ? CDPB.sel.add(k) : CDPB.sel.delete(k); cdpPainelTags(); }
function cdpSelTodosTags(on) { CDPB.sel.clear(); if (on) cdpMarcadosNoDesenho().forEach(x => CDPB.sel.add(x.k)); cdpPainelTags(); }
/** Garante cada tag selecionado na Lista de infra (ou usa o cabo/item que já existe) e abre o "Programar" com eles. */
/** Cabo ou item de infra de cada tag escolhido; o tag que ainda não está em nenhuma lista entra na Lista de infra. */
async function cdpGarantirItens(l) {
  const desenho = MV.fonte?.codigo || String(MV.fonte?.nome || "").split(" · ")[0], novos = [];
  const ids = { cabo: new Set(), infra: new Set() };
  for (const x of l) {
    const r = cdpItemDoTag(x.tag);
    if (r) { ids[r.tipo].add(r.id); continue; }
    const tipoG = x.alvo === "equip" ? "Equipamento" : /^(EC|ELC)\b|CALHA/i.test(x.tag) ? "Eletrocalha" : /^(LT|LE|LC)\b|LEITO/i.test(x.tag) ? "Leito" : /^(SP|SU|SUP)\b/i.test(x.tag) ? "Suporte" : x.alvo === "linha" || /^(ED|EL|ELD|EE|EF|EI|ER)\b/i.test(x.tag) ? "Eletroduto" : "Equipamento";
    const pedidos = x.serv.size ? [...x.serv] : [tipoG === "Equipamento" ? "mont_equip" : "mont_infra"];
    const reg = { id: cdpNovoId("infra"), tipo: "infra", atualizado_em: cdpAgora(), dados: { tag: x.tag, tipo: tipoG, desenho, origem: "desenho", por: cdpEu(), em: cdpAgora(), serv: {}, pedidos,
      und: tipoG === "Equipamento" ? "UN" : "M" } };
    novos.push(reg); ids.infra.add(reg.id);
  }
  if (novos.length && !(await gravarCb(novos, true))) return null;
  return ids;
}
async function cdpProgramarMarcados() {
  if (estado.dados?.faltaCb) return aviso("Falta rodar backend/supabase/cabos.sql no Supabase para programar pelos tags.");
  const l = cdpMarcadosNoDesenho().filter(x => CDPB.sel.has(x.k)); if (!l.length) return aviso("Marque os tags que vai programar.");
  const ids = await cdpGarantirItens(l); if (!ids) return;
  const tipo = ids.infra.size ? "infra" : "cabo";
  (estado.cdpSel ||= {}).infra = ids.infra; estado.cdpSel.cabo = ids.cabo;
  if (ids.infra.size && ids.cabo.size) aviso(`Primeiro a infra (${ids.infra.size}); os ${ids.cabo.size} cabo(s) ficam marcados na Lista de cabos para programar em seguida.`);
  cdpDialogoProgramar(tipo);
}

/**
 * Baixa pelo desenho: para cada tag escolhido, o serviço e quanto foi montado (%). Com 100% em todos os serviços do tag,
 * a marcação dele no desenho fica verde (#04FF00, o verde da paleta).
 */
async function cdpBaixaMarcados() {
  if (estado.dados?.faltaCb) return aviso("Falta rodar backend/supabase/cabos.sql no Supabase para dar baixa pelos tags.");
  const l = cdpMarcadosNoDesenho().filter(x => CDPB.sel.has(x.k)); if (!l.length) return aviso("Marque os tags que vai dar baixa.");
  if (!(await cdpGarantirItens(l))) return;
  const itens = l.map(x => cdpItemDoTag(x.tag)).filter(Boolean);
  const sug = r => { const L = CDP_LISTAS[r.tipo]; return (L.serv.find(s => r.dados.serv?.[s.k]?.prog && !r.dados.serv[s.k].feito) || L.serv.find(s => cdpTemServ(r, s.k) && !r.dados.serv?.[s.k]?.feito) || L.serv.find(s => cdpTemServ(r, s.k)) || L.serv[0]).k; };
  const pct = (r, k) => r.dados.serv?.[k]?.feito ? 100 : (r.dados.serv?.[k]?.pct ?? 100);
  dialogo(`Dar baixa em ${itens.length} tag(s)`, `<fieldset class="cdp-paleta"><legend>O que foi montado</legend>
      <div class="cdp-prog-lista"><table class="wla-tab"><thead><tr><th>TAG</th><th>Serviço</th><th>% montado</th></tr></thead><tbody>${itens.map((r, i) => `<tr><td><b>${esc(r.dados.tag)}</b></td>
        <td><select id="cdpk_s${i}" onchange="document.getElementById('cdpk_p${i}').value=${esc(JSON.stringify(Object.fromEntries(CDP_LISTAS[r.tipo].serv.map(s => [s.k, pct(r, s.k)]))))}[this.value]">${CDP_LISTAS[r.tipo].serv.map(s => `<option value="${s.k}" ${s.k === sug(r) ? "selected" : ""}>${esc(s.nome)}</option>`).join("")}</select></td>
        <td><input id="cdpk_p${i}" type="number" min="0" max="100" step="5" autocomplete="off" value="${pct(r, sug(r))}" style="width:80px"> %</td></tr>`).join("")}</tbody></table></div></fieldset>
    <fieldset class="cdp-paleta"><legend>Quando</legend><div class="cdp-form"><label>Data<input type="date" id="cdpk_d" value="${hoje()}"></label></div>
      <p class="mudo" style="font-size:12.5px;margin:6px 0 0">Com 100% em todos os serviços do tag, a marcação dele fica verde no desenho.</p></fieldset>`,
    [{ texto: "Cancelar" }, { texto: "✔ Dar baixa", classe: "primario", acao: () => {
      const dia = val("cdpk_d") || hoje(), em = cdpAgora();
      const regs = itens.map((r, i) => { const k = val("cdpk_s" + i), p = Math.max(0, Math.min(100, Number(val("cdpk_p" + i)) || 0)), s = { ...(r.dados.serv?.[k] || {}), pct: p };
        if (p >= 100) { s.feito = dia; s.por = cdpEu(); } else { delete s.feito; delete s.por; }
        return { ...r, atualizado_em: em, dados: { ...r.dados, serv: { ...(r.dados.serv || {}), [k]: s }, pedidos: r.tipo === "infra" ? [...new Set([...(r.dados.pedidos || []), k])] : r.dados.pedidos } }; });
      gravarCb(regs, true).then(ok => { if (!ok) return; CDPB.sel.clear(); cdpPintarMontados(); cdpPainelTags(); desenhar();
        const cheios = regs.filter(cdpTagMontado).length; aviso(`Baixa em ${regs.length} tag(s)${cheios ? `; ${cheios} 100% montado(s) ficaram verdes no desenho` : ""}.`); });
    } }]);
}
/** Tag 100% montado: todos os serviços pedidos ou programados do item têm baixa (e pelo menos um). */
function cdpTagMontado(r) {
  if (!r) return false; const L = CDP_LISTAS[r.tipo], com = L.serv.filter(s => r.tipo === "cabo" ? r.dados.serv?.[s.k]?.prog || r.dados.serv?.[s.k]?.feito : cdpTemServ(r, s.k));
  return com.length > 0 && com.every(s => r.dados.serv?.[s.k]?.feito);
}
const CDP_VERDE = "#04FF00";
/** Pinta de verde as marcações dos tags 100% montados (e volta a cor de quem deixou de estar). Grava se mudar. */
function cdpPintarMontados() {
  if (!MV.pode || cdpPintarMontados.ocupado) return;
  let mudou = false;
  Object.values(MV.marcas).forEach(l => (l || []).forEach(s => {
    if (!s.tag) return; const ok = cdpTagMontado(cdpItemDoTag(s.tag));
    if (ok && s.cor !== CDP_VERDE) { s.corAntes = s.cor; s.cor = CDP_VERDE; mudou = true; }
    else if (!ok && s.corAntes && s.cor === CDP_VERDE) { s.cor = s.corAntes; delete s.corAntes; mudou = true; }
  }));
  if (mudou) { cdpPintarMontados.ocupado = true; try { mvMudou(); } finally { cdpPintarMontados.ocupado = false; } }
}

// ---- Tipo de serviço por tag (ferramenta S)
const cdpServ = k => CDP_SERV_INFRA.find(x => x.k === k);
MV.servico = "mont_sup";
/** Palavra (tag) debaixo do clique: junta os textos vizinhos na mesma linha (CAD letra por letra) e pega o trecho clicado. */
function cdpTagNoPonto(itens, p) {
  const alvo = itens.filter(it => cdpDentro(p, it.b, it.h * 0.35)).sort((x, y) => cdpDistCaixa(p, x.b) - cdpDistCaixa(p, y.b) || x.h - y.h)[0];
  if (!alvo) return null;
  // Vizinhos na mesma linha, encostados (até meia letra de distância).
  const mesma = it => Math.abs(it.ang - alvo.ang) < 0.05 && Math.abs(it.h - alvo.h) < alvo.h * 0.25
    && Math.abs((it.o[0] - alvo.o[0]) * alvo.ux + (it.o[1] - alvo.o[1]) * alvo.uy) < alvo.h * 0.3;
  const pos = it => (it.o[0] - alvo.o[0]) * alvo.dx + (it.o[1] - alvo.o[1]) * alvo.dy;
  const linha = itens.filter(mesma).sort((x, y) => pos(x) - pos(y)), i0 = linha.indexOf(alvo);
  let ini = i0, fim = i0;
  while (ini > 0 && pos(linha[ini]) - (pos(linha[ini - 1]) + linha[ini - 1].w) < alvo.h * 0.5 && !/\s$/.test(linha[ini - 1].str) && !/^\s/.test(linha[ini].str)) ini--;
  while (fim < linha.length - 1 && pos(linha[fim + 1]) - (pos(linha[fim]) + linha[fim].w) < alvo.h * 0.5 && !/\s$/.test(linha[fim].str) && !/^\s/.test(linha[fim + 1].str)) fim++;
  const partes = linha.slice(ini, fim + 1);
  // Letras com a posição de cada uma ao longo da linha.
  const letras = [];
  partes.forEach(it => { const n = it.str.length || 1; [...it.str].forEach((ch, j) => letras.push({ ch, a: pos(it) + it.w * j / n, b: pos(it) + it.w * (j + 1) / n })); });
  const px = (p[0] - alvo.o[0]) * alvo.dx + (p[1] - alvo.o[1]) * alvo.dy;
  // Palavras separadas por espaço; fica a mais perto do clique.
  const pals = []; let cur = null;
  letras.forEach(l => { if (/\s/.test(l.ch)) { cur = null; return; } if (!cur) pals.push(cur = { txt: "", a: l.a, b: l.b }); cur.txt += l.ch; cur.b = l.b; });
  const pal = pals.sort((x, y) => (px < x.a ? x.a - px : px > x.b ? px - x.b : 0) - (px < y.a ? y.a - px : px > y.b ? px - y.b : 0))[0];
  if (!pal || !cdpK(pal.txt)) return null;
  const P = t => [alvo.o[0] + alvo.dx * t, alvo.o[1] + alvo.dy * t], hh = alvo.h * 1.12;
  const cs = [P(pal.a), P(pal.b)].flatMap(q => [q, [q[0] + alvo.ux * hh, q[1] + alvo.uy * hh]]);
  return { tag: pal.txt.replace(/[.,;:"]+$/, ""), h: alvo.h, b: [Math.min(...cs.map(q => q[0])), Math.min(...cs.map(q => q[1])), Math.max(...cs.map(q => q[0])), Math.max(...cs.map(q => q[1]))] };
}
async function cdpCliqueServico(p) {
  if (!MV.doc && !(await cdpFonte(MV.pag))) return aviso(CDP_SEM_PDF);
  // Clique num tag que já tem selo: liga/desliga o serviço escolhido nele.
  const ja = mvLista().find(s => s.t === "serv" && cdpDentro(p, s.pts ? [Math.min(s.pts[0][0], s.pts[1][0]), Math.min(s.pts[0][1], s.pts[1][1]) - (s.fs || 8) * 1.6, Math.max(s.pts[0][0], s.pts[1][0]), Math.max(s.pts[0][1], s.pts[1][1])] : [0, 0, 0, 0], 1));
  if (ja) return cdpAlternarServ(ja, MV.servico);
  let r = cdpTagNoPonto(await cdpTextos(MV.pag), p);
  if (!r) { aviso("Lendo o texto do desenho…"); r = cdpTagNoPonto(await cdpOcrNoPonto(MV.pag, p), p); }
  if (!r) return aviso("Não consegui ler o tag nesse ponto. Clique em cima do texto do tag (ex.: M-101), com o desenho mais aproximado.");
  const igual = mvLista().find(s => s.t === "serv" && cdpK(s.tag) === cdpK(r.tag) && cdpDistCaixa([(r.b[0] + r.b[2]) / 2, (r.b[1] + r.b[3]) / 2], [s.pts[0][0], s.pts[0][1], s.pts[1][0], s.pts[1][1]]) < r.h);
  if (igual) return cdpAlternarServ(igual, MV.servico);
  const m = r.h * 0.3;
  mvAntes();
  const s = mvNova({ t: "serv", pts: [[r.b[0] - m, r.b[1] - m], [r.b[2] + m, r.b[3] + m]], tag: r.tag.toUpperCase(), serv: [MV.servico], fs: r.h, cor: cdpServ(MV.servico)?.cor });
  mvLista().push(s); MV.sel = null; mvMudou();
  cdpInfraDoDesenho(s, true);
}
function cdpAlternarServ(s, k) {
  mvAntes();
  const l = new Set(s.serv || []); if (l.has(k)) l.delete(k); else l.add(k);
  if (!l.size) { MV.marcas[MV.pag] = mvLista().filter(x => x.id !== s.id); cdpInfraDoDesenho({ ...s, serv: [] }, false, k); mvMudou(); return; }
  const tirou = !l.has(k);
  s.serv = CDP_SERV_INFRA.map(x => x.k).filter(x => l.has(x)); s.cor = cdpServ(s.serv[0])?.cor; mvMudou();
  cdpInfraDoDesenho(s, !tirou, tirou ? k : null);
}
/** Selo do serviço: contorno do tag na cor do 1º serviço e as siglas em cima (FS, MS, MI, ME). */
function cdpFormaServ(s, semHit) {
  const [a, b] = s.pts, x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
  const fs = Math.max(4, (s.fs || 8) * 0.85), sv = (s.serv || []).map(cdpServ).filter(Boolean), cor = sv[0]?.cor || "#1762FD", r = mvR;
  const sw = Math.max(0.6, (s.fs || 8) * 0.14);
  let g = `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="${r(fs * 0.25)}" fill="${cor}" fill-opacity=".14" stroke="${cor}" stroke-width="${r(sw)}"/>`;
  let cx = x; const bw = fs * 2.1, bh = fs * 1.35, by = y - bh - fs * 0.15;
  sv.forEach(v => { g += `<rect x="${r(cx)}" y="${r(by)}" width="${r(bw)}" height="${r(bh)}" rx="${r(fs * 0.3)}" fill="${v.cor}"/><text x="${r(cx + bw / 2)}" y="${r(by + bh * 0.74)}" font-size="${r(fs)}" fill="#fff" text-anchor="middle" font-family="'IBM Plex Sans', Inter, Arial, sans-serif" font-weight="700">${v.curto}</text>`; cx += bw + fs * 0.2; });
  if (!semHit) g += `<rect x="${r(x)}" y="${r(by)}" width="${r(Math.max(w, cx - x))}" height="${r(y + h - by)}" class="mv-hitbox"/>`;
  return semHit ? g : `<g data-id="${esc(s.id || "")}" class="mv-f ${MV.sel && s.id === MV.sel ? "sel" : ""}">${g}</g>`;
}

// ---- Embrulhos no visor (medicao.js)
MV_FERR.push(["servico", "Tipo de serviço (S): escolha o serviço embaixo e clique nos tags dos equipamentos e da infra",
  `<svg viewBox="0 0 24 24"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>`, "s"]);
Object.assign(MV_ROT, { serv: "Serviço" });
{
  const formaOrig = mvForma;
  mvForma = function (s, semHit) { return s?.t === "serv" ? cdpFormaServ(s, semHit) : formaOrig(s, semHit); };
  const downOrig = mvDown;
  mvDown = function (e) {
    if (CDPB.manual && MV.pode && e.button === 0 && MV.ptrs.size === 0) return cdpManualDown(e);
    if (MV.pode && MV.ferr === "servico" && e.button === 0 && MV.ptrs.size === 0 && !e.target?.closest?.("[data-alca]")) {
      e.preventDefault(); const p = mvXY(e); cdpCliqueServico(p); return;
    }
    return downOrig(e);
  };
  const barraOrig = mvBarra;
  mvBarra = function () {
    barraOrig();
    const b = document.getElementById("mvFerr"); if (!b || !MV.pode || MV.ferr !== "servico") return;
    // No modo serviço a cor e a espessura não valem (cada serviço tem a cor dele): no lugar delas, os 4 serviços.
    b.querySelectorAll(".mv-cores, .mv-esp, .mv-fs").forEach(e => e.remove());
    b.querySelectorAll(".mv-sep").forEach((e, i) => { if (i) e.remove(); });
    b.insertAdjacentHTML("beforeend", `${CDP_SERV_INFRA.map(v => `<button class="mv-bt cdp-serv ${MV.servico === v.k ? "ativo" : ""}" style="--c:${v.cor}" title="${esc(v.nome)}" aria-label="${esc(v.nome)}" onclick="MV.servico='${v.k}';mvBarra()">${v.curto}</button>`).join("")}`);
  };
  const painelOrig = mvPainel;
  mvPainel = function () { painelOrig(); cdpPainelTags(); };
  const montarOrig = montarMV;
  montarMV = function () {
    const novo = !document.getElementById("medv"); montarOrig(); if (!novo) return;
    const st = document.getElementById("mvSt");
    st?.insertAdjacentHTML("afterend", `<span class="mv-grupo cdp-busca" title="Digite um tag do desenho: o sistema acha, marca o tag e o que a linha de chamada indica">
      <input id="cdpTag" placeholder="Achar tag (ex.: M-101)" onkeydown="if(event.key==='Enter'){event.preventDefault();cdpAcharTag()}" autocomplete="off">
      <label class="cdp-chk" title="Marcar também o equipamento ou o eletroduto que a linha de chamada indica"><input type="checkbox" checked onchange="CDPB.alvo=this.checked"> + chamada</label>
      <button class="bt-sec" id="cdpTagBt" onclick="cdpAcharTag()">Achar</button>
      <button class="bt-sec cdp-man-bt" id="cdpManBt" title="Marcar à mão: arraste um retângulo em volta do tag no desenho (quando o Achar não acha)" onclick="CDPB.manual ? cdpManualFim() : cdpManual()">✋</button></span>`);
    document.addEventListener("keydown", e => { if (CDPB.manual && e.key === "Escape") { cdpManualFim(); aviso("Marcação à mão cancelada."); } }, true);
    document.addEventListener("keydown", e => { if (document.getElementById("medv")?.open && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") { e.preventDefault(); document.getElementById("cdpTag")?.focus(); } });
  };
  const abrirOrig = mvAbrir;
  mvAbrir = async function (o) { cdpManualFim(); CDPB.res = []; CDPB.tag = ""; const i = document.getElementById("cdpTag"); if (i) i.value = ""; return abrirOrig(o); };
}
