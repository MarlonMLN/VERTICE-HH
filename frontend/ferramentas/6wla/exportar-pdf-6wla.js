// VÉRTICE · 6WLA › Lookahead: Exportar PDF (pedido do MARLON, 09/12/2026).
// Mesmo conteúdo do Excel do Lookahead (exportar-6wla.js): filtros da tela, colunas visíveis, hierarquia com as cores
// dos níveis do 6WLA, semanas S1–S6 com barras na cor da situação e a linha tracejada vermelha da janela de blindagem (S1–S2).
// Cada folha repete o título, a linha de status e o cabeçalho da tabela; as colunas se ajustam à largura da folha.

const PDF_WLA_PAPEL = [["a3l", "A3 paisagem (recomendado)"], ["a4l", "A4 paisagem"], ["a3p", "A3 retrato"], ["a4p", "A4 retrato"]];
// Cabeçalhos quebrados em palavras inteiras (o PDF não corta no meio da palavra).
const CAB_PDF_WLA = { edt: "ID", id: "ID\nExclusiva", alerta: "Alerta\nRestrição", pctT: "% trabalho\nconcluído", pct: "%\nConcluído", iniLB: "Início\nLB", fimLB: "Término\nLB", status: "Status da\nAtividade", prio: "Prioridades" };
const PDF_WLA_CRIT = [0, 1, 2, 3].map(n => WLA_VAL[n].c); // 0 resolvido, 1 sem restrição, 2 atenção, 3 restrição
/** Ícone de status no PDF, igual ao da tela: círculo cheio com bandeira / ✓ / ! / ✕ em branco. */
function pdfWlaIco(doc, v, cx, cy, r) {
  if (!PDF_WLA_CRIT[v]) v = 1;
  doc.setFillColor(PDF_WLA_CRIT[v]); doc.circle(cx, cy, r, "F");
  const u = r / 12, P = (x, y) => [cx + (x - 12) * u, cy + (y - 12) * u];
  doc.setDrawColor("#FFFFFF"); doc.setFillColor("#FFFFFF"); doc.setLineCap("round"); doc.setLineJoin("round");
  const linha = (w, ...pts) => { doc.setLineWidth(w * u); for (let i = 0; i < pts.length - 1; i++) doc.line(...P(...pts[i]), ...P(...pts[i + 1])); };
  if (v === 1) linha(2.4, [7.2, 12.4], [10.4, 15.6], [16.8, 9]);
  else if (v === 3) { linha(2.4, [8.4, 8.4], [15.6, 15.6]); linha(2.4, [15.6, 8.4], [8.4, 15.6]); }
  else if (v === 2) { linha(2.6, [12, 6.6], [12, 13.6]); doc.circle(...P(12, 17.2), 1.5 * u, "F"); }
  else { linha(2, [8.5, 18], [8.5, 6.2]); const [ax, ay] = P(9.3, 6.4), [bx, by] = P(16.9, 6.4), [mx, my] = P(14.9, 9.5), [ex, ey] = P(16.9, 12.6), [fx, fy] = P(9.3, 12.6);
    doc.setLineWidth(0.1 * u); doc.lines([[bx - ax, by - ay], [mx - bx, my - by], [ex - mx, ey - my], [fx - ex, fy - ey]], ax, ay, [1, 1], "F", true); }
  doc.setLineCap("butt"); doc.setLineJoin("miter");
}

function exportarWlaPdf() {
  const pad = lerPrefWla("vertice_wla_pdf", "a3l");
  dialogo("Exportar Lookahead em PDF", `<p class="mudo" style="margin-top:0">Sai o que está na tela: filtros, colunas visíveis e agrupamento. Cada folha repete o cabeçalho.</p>
    <label>Folha<select id="wlaPdfPapel">${PDF_WLA_PAPEL.map(([k, t]) => `<option value="${k}"${k === pad ? " selected" : ""}>${t}</option>`).join("")}</select></label>`,
    [{ texto: "Cancelar" }, { texto: "📄 Gerar PDF", classe: "primario", acao: () => { const p = val("wlaPdfPapel") || "a3l"; try { localStorage.setItem("vertice_wla_pdf", p); } catch (e) {} gerarWlaPdf(p); } }]);
}

function gerarWlaPdf(papel = "a3l") {
  if (!window.jspdf?.jsPDF || !jspdf.jsPDF.API?.autoTable) return aviso("O gerador de PDF ainda está carregando. Tente de novo em alguns segundos.");
  aviso("Gerando o PDF do Lookahead…");
  try {
    const S = wlaSemanas(), fonte = wlaFonte(), fl = estado.wlaF || {}, pf = wlaProgF(), status = wlaStatus();
    const todasL = wlaJanela(pf !== "PROG").filter(a => pf === "TODOS" || (pf === "NP" ? !a.prog : a.prog)), filt = wlaFiltrar(todasL);
    const oc = wlaColsOcultas(), CV = COLS_WLA.filter(c => c.fixa || !oc.has(c.k)), ML = wlaMontarLinhas(filt, fonte, oc), arv = ML.arv, lin = ML.lin;
    const nv0 = lin.length ? Math.min(...lin.map(a => nvWla(a))) : 0, rn = x => Math.min(5, Math.max(0, nvWla(x) - nv0));
    const prof = arv ? Math.max(1, ...lin.map(a => (a._anc || []).length + (a._res ? 1 : 0))) : 0;
    const CW = coresWla(), FW = fontesWla(), CAB = "#1F2A44", CAB_BLIND = "#2D5BD7", VERM = "#E0413A";
    // Colunas visíveis na tela, na mesma ordem.
    const cols = [...Array(prof).fill(0).map((_, i) => ({ k: "arv", i, t: "" })),
      ...CV.flatMap(c => c.k === "sem" ? S.map(sm => ({ k: "sem", i: sm.i, t: `${sm.rot}\n${String(sm.n).padStart(2, "0")}\n${dataBR(isoDia(sm.ini)).slice(0, 5)}`, }))
        : c.k === "m6" ? WLA_CRIT.map(k => ({ k: "crit", c: k, t: "" }))
        : [{ k: c.k, t: CAB_PDF_WLA[c.k] || c.t }])];
    const [fmt, ori] = [papel.slice(0, 2), papel[2] === "p" ? "portrait" : "landscape"];
    const doc = new jspdf.jsPDF({ orientation: ori, unit: "mm", format: fmt }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const M = 7, larg = W - 2 * M;
    // Fonte só é definida depois das larguras (ver ajuste abaixo).
    const hex = c => /^#[0-9a-f]{6}$/i.test(c || "") ? c : "#000000";
    const nomeObra = (estado.dados?.obra?.nome || estado.dados?.config?.obra || "").toString();
    const descF = [pf === "TODOS" ? "Todos" : pf === "NP" ? "NP" : "PROG.", fl.disc, fl.sem != null && fl.sem !== "" ? S[+fl.sem]?.rot : "", fl.sit ? WLA_SIT[fl.sit]?.t : "", fl.prio === "_vazio" ? "sem prioridade" : fl.prio,
      fl.pct ? "% trabalho concluído: " + (FAIXAS_PCT_WLA.find(x => x.k === fl.pct)?.t || "") : "", fl.q ? `busca "${fl.q}"` : "", wlaGrupo() !== "edt" ? "agrupado por " + (WLA_GRUPOS.find(x => x[0] === wlaGrupo())?.[1] || "").toLowerCase() : ""].filter(Boolean).join(" · ");
    const sub = `Data de status ${dataBR(status)} · S1 = ${S[0].txt} · janela até ${dataBR(isoDia(S[5].fim))} · Filtros: ${descF} · ${filt.length} de ${todasL.length} atividades · S1 e S2 = janela de blindagem`;
    const gerado = new Date().toLocaleString("pt-BR");

    // Linhas: texto + estilo de cada célula.
    const corpo = lin.map((a, i) => {
      const ind = "   ".repeat(Math.max(0, nvWla(a, nv0) - nv0)), fx = [...(a._anc || []).map(rn), ...(a._res ? [rn(a)] : [])];
      if (a._res) {
        const n = rn(a), base = { fillColor: hex(CW[n]), textColor: hex(FW[n]), fontStyle: "bold" };
        return cols.map(c => {
          if (c.k === "arv") { const nn = c.i < fx.length ? fx[c.i] : n; return { content: "", styles: { fillColor: hex(CW[nn]) } }; }
          const v = { item: i + 1, edt: a.edt || "", id: a._grp ? "" : a.id || "", nome: ind + (a.nome || ""), disc: wlaDisc(a.disc), tag: a.tag || "", prio: a.prio || "",
            pctT: a.pctT == null ? "" : num(a.pctT, 0) + "%", pct: num(a.pct || 0, 0) + "%", iniLB: dtW(a.iniLB), fimLB: dtW(a.fimLB), ini: dtW(a.ini), fim: dtW(a.fim), status: a._grp ? "" : wlaStatusAtv(a) }[c.k] ?? "";
          return { content: String(v), styles: { ...base, halign: ["nome", "disc", "tag", "prio", "status"].includes(c.k) ? "left" : "center" }, _c: c };
        });
      }
      const sit = WLA_SIT[a.sit] || WLA_SIT.liberada, ab = wlaAcoesDe(a.id).filter(acaoAberta), stN = wlaStatusAtv(a), nS = normItem(stN);
      return cols.map(c => {
        if (c.k === "arv") return { content: "", styles: c.i < fx.length ? { fillColor: hex(CW[fx[c.i]]) } : {} };
        if (c.k === "sem") return { content: "", _barra: a.sem[c.i] ? sit.c : null };
        if (c.k === "crit") { const v = a.v[c.c.k] ?? 1; return { content: "", _crit: v }; }
        if (c.k === "sit") return { content: sit.t, styles: { fillColor: sit.f, textColor: sit.c, fontStyle: "bold", halign: "center" } };
        if (c.k === "status") return { content: stN, styles: { textColor: /ATRAS/.test(nS) ? "#C62828" : /CONCLU/.test(nS) ? "#2E7D32" : /PRAZO|ANDAMENT/.test(nS) ? "#1762FD" : "#1B1B1B", fontStyle: "bold", halign: "center" } };
        if (c.k === "alerta") { const t = wlaAlerta(a); return { content: t || "", styles: t ? { textColor: a.sit === "travada" ? "#C62828" : "#E65100", fontStyle: "bold" } : {} }; }
        if (c.k === "prog") return { content: a.prog ? "PROG." : "NP", styles: { textColor: a.prog ? "#C62828" : "#7A808A", fontStyle: "bold", halign: "center" } };
        if (c.k === "fim") return { content: dtW(a.fim), styles: a.atrasada ? { textColor: "#C62828", fontStyle: "bold", halign: "center" } : { halign: "center" } };
        if (c.k === "acoes") return { content: ab.length ? String(ab.length) : "", styles: { halign: "center", fontStyle: "bold", textColor: ab.some(x => x.dados.farol === "Impeditivo") ? "#C62828" : "#E65100" } };
        const v = { item: i + 1, edt: a.edt || "", id: a.id || "", nome: ind + (a.nome || ""), disc: a.dsc || "", tag: a.tag || "", prio: a.prio || "",
          pctT: a.pctT == null ? "" : num(a.pctT, 0) + "%", pct: num(a.pct || 0, 0) + "%", iniLB: dtW(a.iniLB), fimLB: dtW(a.fimLB), ini: dtW(a.ini), obs: wlaItem("c:" + a.id)?.dados?.obs || "" }[c.k] ?? "";
        return { content: String(v), styles: { halign: ["nome", "disc", "tag", "obs", "prio"].includes(c.k) ? "left" : "center" } };
      });
    });
    if (!corpo.length) corpo.push(cols.map((c, j) => ({ content: j === cols.findIndex(x => x.k === "nome") ? "Nenhuma atividade com os filtros da tela." : "" })));

    // Larguras pelo conteúdo: mede o texto de cada coluna e escolhe a maior fonte em que tudo cabe na largura da folha
    // (bom aproveitamento: sobra vai para Atividade e Observação; falta reduz a fonte até 4,2 pt e depois corta o nome com …).
    const PAD = 1.6, fixa = c => c.k === "arv" ? 2.2 : c.k === "crit" ? 2.8 : null;
    const medir = f => {
      doc.setFontSize(f); doc.setFont("helvetica", "bold");
      return cols.map((c, j) => {
        const fx = fixa(c); if (fx) return fx;
        let w = Math.max(...String(c.t).split("\n").map(t => doc.getTextWidth(t))) + PAD;
        for (const r of corpo) { const t = r[j]?.content; if (t) w = Math.max(w, doc.getTextWidth(String(t)) + PAD); }
        if (c.k === "sem") w = Math.max(w, f * 1.05);
        return Math.min(w, (c.k === "nome" ? 0.34 : c.k === "obs" ? 0.2 : 0.12) * larg);
      });
    };
    let fs = 7.5, ws = medir(fs);
    for (let n = 0; n < 8; n++) { const t = ws.reduce((a, b) => a + b, 0); if (t <= larg || fs <= 4.2) break; fs = Math.max(4.2, fs * larg / t * 0.995); ws = medir(fs); }
    const tot = ws.reduce((a, b) => a + b, 0), jN = cols.findIndex(c => c.k === "nome"), jO = cols.findIndex(c => c.k === "obs");
    if (tot < larg) { const sobra = larg - tot; if (jO >= 0) { ws[jN] += sobra * 0.6; ws[jO] += sobra * 0.4; } else ws[jN] += sobra; }
    else if (tot > larg) ws[jN] = Math.max(15, ws[jN] - (tot - larg));
    const alt = fs * 0.62;
    const iS1 = cols.findIndex(c => c.k === "sem" && c.i === 0), iS2 = cols.findIndex(c => c.k === "sem" && c.i === 1);
    const blind = {}; // por página: x da borda esquerda da S1, direita da S2 e topo/base das linhas
    const topo = M + 10;
    // Com o 6M+S visível, uma linha acima do cabeçalho junta as bolinhas (37 critérios) sob "6M+S".
    const grupoCab = []; for (let j = 0; j < cols.length;) { const kk = cols[j].k; let n = 1; if (kk === "crit") while (cols[j + n]?.k === "crit") n++;
      grupoCab.push({ content: kk === "crit" ? "6M+S (análise de restrições)" : "", colSpan: n, styles: { fillColor: CAB, minCellHeight: 0 } }); j += n; }
    doc.autoTable({
      head: [...(cols.some(c => c.k === "crit") ? [grupoCab] : []), cols.map(c => ({ content: c.t, styles: { fillColor: c.k === "sem" && c.i < 2 ? CAB_BLIND : CAB } }))],
      body: corpo,
      startY: topo, margin: { top: topo, left: M, right: M, bottom: M + 4 },
      theme: "grid", showHead: "everyPage", rowPageBreak: "avoid", tableWidth: larg,
      styles: { font: "helvetica", fontSize: fs, cellPadding: { top: 0.45, bottom: 0.45, left: 0.7, right: 0.7 }, minCellHeight: alt, lineColor: "#C9CDD3", lineWidth: 0.12,
        textColor: "#1B1B1B", overflow: "ellipsize", valign: "middle" },
      headStyles: { textColor: "#FFFFFF", fontStyle: "bold", halign: "center", valign: "middle", fontSize: fs, lineColor: "#3A4560", lineWidth: 0.12, overflow: "linebreak", cellPadding: 0.6 },
      columnStyles: Object.fromEntries(cols.map((c, j) => [j, { cellWidth: ws[j], ...(c.k === "obs" ? { overflow: "linebreak" } : {}) }])),
      didDrawCell: d => {
        if (d.section === "body") {
          const r = d.cell.raw || {}, { x, y, width: w, height: h } = d.cell;
          if (r._barra) { doc.setFillColor(r._barra); doc.rect(x + 0.25, y + 0.35, w - 0.5, h - 0.7, "F"); }
          if (r._crit != null) pdfWlaIco(doc, r._crit, x + w / 2, y + h / 2, Math.min(w, h) * 0.36);
        }
        if (iS1 >= 0 && (d.column.index === iS1 || d.column.index === iS2)) {
          if (d.section === "body") {
            const p = d.pageNumber, b = blind[p] || (blind[p] = { y0: Infinity, y1: 0 });
            if (d.column.index === iS1) b.xA = d.cell.x; else b.xB = d.cell.x + d.cell.width;
            b.y0 = Math.min(b.y0, d.cell.y); b.y1 = Math.max(b.y1, d.cell.y + d.cell.height);
          }
        }
      }
    });
    // Cabeçalho, linha da blindagem e rodapé em todas as folhas.
    const total = doc.internal.getNumberOfPages();
    for (let p = 1; p <= total; p++) {
      doc.setPage(p);
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(31, 42, 68);
      doc.text("6WLA · Lookahead de 6 semanas" + (nomeObra ? " · " + nomeObra : ""), M, M + 3.5);
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(90, 96, 106);
      doc.text(doc.splitTextToSize(sub, larg)[0], M, M + 7.5);
      // Legenda da situação à direita do título.
      let lx = W - M; doc.setFontSize(7);
      [...Object.values(WLA_SIT)].reverse().forEach(s => { const tw = doc.getTextWidth(s.t); lx -= tw; doc.setTextColor(60, 64, 72); doc.text(s.t, lx, M + 3.5); lx -= 3.2; doc.setFillColor(s.c); doc.rect(lx, M + 1.2, 2.4, 2.4, "F"); lx -= 3; });
      const b = blind[p];
      if (b && b.y1 > b.y0) {
        doc.setDrawColor(VERM); doc.setLineWidth(0.35); doc.setLineDashPattern([1.6, 0.6, 0.3, 0.6], 0);
        if (b.xA != null) doc.line(b.xA, b.y0, b.xA, b.y1);
        if (b.xB != null) doc.line(b.xB, b.y0, b.xB, b.y1);
        doc.setLineDashPattern([], 0);
      }
      doc.setFontSize(6.5); doc.setTextColor(120, 126, 136);
      doc.text(`VÉRTICE · gerado em ${gerado}`, M, H - M + 1);
      doc.text(`Folha ${p} de ${total}`, W - M, H - M + 1, { align: "right" });
    }
    const nomeArq = `6WLA-Lookahead-${status}${fl.disc ? "-" + String(fl.disc).replace(/[^\wÀ-ÿ]+/g, "_") : ""}.pdf`;
    doc.save(nomeArq);
    aviso(`PDF gerado: ${nomeArq} (${total} folha${total > 1 ? "s" : ""}).`);
  } catch (e) { console.error(e); aviso("Não foi possível gerar o PDF: " + (e.message || e)); }
}
const dtW = d => d == null || d === "" ? "" : dataBR(typeof d === "number" ? isoDia(d) : d);
