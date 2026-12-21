// VÉRTICE · Take Off › Itens e avanço: Exportar PDF do que está na tela (pedido do MARLON, 10/12/2026).
// Sai exatamente a tabela da tela: filtros, pesquisa, ordem, agrupamento, colunas ocultas e totais do menu ⌄ de cada coluna.
// Cada folha repete o título, a linha dos filtros e o cabeçalho da tabela; as colunas se ajustam à largura da folha.

const TO_PDF_PAPEL = [["a3l", "A3 paisagem (recomendado)"], ["a4l", "A4 paisagem"], ["a3p", "A3 retrato"], ["a4p", "A4 retrato"]];

function toExportarPdf() {
  let pad = "a3l"; try { pad = localStorage.getItem("vertice_to_pdf") || "a3l"; } catch (e) {}
  dialogo("Exportar em PDF", `<p class="mudo" style="margin-top:0">Sai o que está na tela: filtros, pesquisa, ordem, agrupamento e colunas visíveis. Cada folha repete o cabeçalho.</p>
    <label>Folha<select id="toPdfPapel">${TO_PDF_PAPEL.map(([k, t]) => `<option value="${k}"${k === pad ? " selected" : ""}>${t}</option>`).join("")}</select></label>`,
    [{ texto: "Cancelar" }, { texto: "📄 Gerar PDF", classe: "primario", acao: () => { const p = val("toPdfPapel") || "a3l"; try { localStorage.setItem("vertice_to_pdf", p); } catch (e) {} toGerarPdf(p); } }]);
}

/** Texto de uma célula para o PDF (sem emojis e símbolos que a fonte do PDF não tem). */
function toPdfTxt(el) {
  if (!el) return "";
  const c = el.cloneNode(true);
  c.querySelectorAll("input, button, select, .to-selo, .alca-col, .mc-bt").forEach(x => x.remove());
  c.querySelectorAll(".to-al").forEach(x => x.remove()); // o alerta vira o ID em vermelho
  // Bloco <small>: na etapa a data fica na mesma linha (linhas mais baixas); no resto vai para a linha de baixo.
  const et = el.classList?.contains("to-et-cel");
  c.querySelectorAll("small").forEach(x => { if (x.textContent.trim()) x.textContent = (et ? "  " : "\n") + x.textContent.trim(); });
  let t = c.textContent.replace(/[ \t ]+/g, " ").replace(/ *\n */g, "\n").trim();
  // Pontas da interligação: ● ligada, ○ não ligada.
  t = t.replace(/^([●○])([●○])/, (_, a, b) => a === "●" && b === "●" ? "P1 + P2" : a === "●" ? "P1" : b === "●" ? "P2" : "—");
  return t.replace(/[^\x20-\x7E\n -ÿ–—’“”•…€²³]/g, "").trim();
}

async function toGerarPdf(papel = "a3l") {
  if (!window.jspdf?.jsPDF || !jspdf.jsPDF.API?.autoTable) return aviso("O gerador de PDF ainda está carregando. Tente de novo em alguns segundos.");
  aviso("Gerando o PDF…");
  // A tela mostra só as primeiras linhas: sem filtro, carrega todas antes de ler a tabela (com filtro o menu já carregou tudo).
  if (document.querySelector("#conteudo .to-mais")) { if (estado.aba === "toitens") toF().lim = 1e9; else if (estado.toPqF) estado.toPqF.lim = 1e9; desenhar(); await new Promise(r => setTimeout(r, 400)); }
  try {
    const t = document.querySelector("#conteudo table.to-tab"); if (!t) return aviso("Nenhuma tabela na tela.");
    const ths = [...t.tHead.rows[t.tHead.rows.length - 1].cells];
    const vivo = el => !el.classList.contains("mc-oculta") && getComputedStyle(el).display !== "none";
    // Colunas: as visíveis, menos a das caixas de marcar.
    const idx = ths.map((th, i) => i).filter(i => vivo(ths[i]) && !ths[i].querySelector("input[type=checkbox]") && ths[i].textContent.trim());
    const cols = idx.map(i => ({ i, t: toPdfTxt(ths[i]), et: ths[i].classList.contains("to-et-th") }));
    const CAB = "#1F2A44", CAB_ET = "#283593";
    const corpo = [];
    [...t.tBodies[0].rows].forEach(r => {
      if (getComputedStyle(r).display === "none") return;
      if (r.classList.contains("mc-grp")) { corpo.push([{ content: toPdfTxt(r.cells[0]).replace(/\n/g, "  "), colSpan: cols.length, styles: { fillColor: "#E8EAF0", fontStyle: "bold", textColor: "#1F2A44" } }]); return; }
      if (r.cells.length !== ths.length) return; // "Nenhum item…"
      corpo.push(cols.map(c => {
        const td = r.cells[c.i], txt = toPdfTxt(td), st = {};
        if (td.classList.contains("num") || td.classList.contains("to-et-cel")) st.halign = td.classList.contains("to-et-cel") ? "center" : "right";
        if (td.classList.contains("to-et-cel")) { if (td.classList.contains("c")) st.fillColor = "#E3EFE4"; else if (td.classList.contains("a")) st.fillColor = "#E4ECFE"; if (txt && txt !== "—") st.fontStyle = "bold"; }
        if (td.querySelector(".to-pct")) { st.fontStyle = "bold"; st.textColor = "#1762FD"; }
        if (td.querySelector(".to-al")) st.textColor = "#C62828";
        return { content: txt, styles: st };
      }));
    });
    const tf = t.tFoot?.rows[0];
    const pe = tf && [...tf.cells].some(c => c.textContent.trim()) ? [cols.map(c => ({ content: toPdfTxt(tf.cells[c.i]), styles: { halign: "right", fontStyle: "bold" } }))] : null;
    if (!corpo.length) corpo.push([{ content: "Nenhum item com os filtros da tela.", colSpan: cols.length }]);

    const [fmt, ori] = [papel.slice(0, 2), papel[2] === "p" ? "portrait" : "landscape"];
    const doc = new jspdf.jsPDF({ orientation: ori, unit: "mm", format: fmt }), W = doc.internal.pageSize.getWidth(), M = 7, larg = W - 2 * M;
    const titulo = (document.querySelector(".cab-app h2")?.textContent || "Take Off").replace(/\s+/g, " ").trim();
    const nomeObra = (estado.dados?.obra?.nome || estado.dados?.config?.obra || "").toString();
    const faixa = document.querySelector("#conteudo .mc-info"), chips = faixa ? [...faixa.querySelectorAll(".mc-chip")].map(x => x.textContent.replace(/✕/g, "").trim()) : [];
    const busca = document.querySelector("#conteudo .mc-pesq input")?.value.trim();
    const nLin = corpo.filter(r => r.length === cols.length).length;
    const resumo = document.querySelector("#conteudo .wla-filtros .mudo")?.textContent.trim() || "";
    const sub = [`Filtros: ${[...chips, busca ? `pesquisa "${busca}"` : ""].filter(Boolean).join(" · ") || "nenhum"}`, `${numInt(nLin)} linha(s) no PDF`, resumo ? "PQ: " + resumo : "",
      "Gerado em " + new Date().toLocaleString("pt-BR")].filter(Boolean).join("  ·  ");

    // Larguras pelo conteúdo, com a maior fonte em que tudo cabe na folha (mínimo 4,5 pt; depois quebra linha).
    const PAD = 1.8, larga = c => /DESCRI|PARA|^DE$|LOCAL|DESENHO/i.test(c.t);
    const medir = f => { doc.setFont("helvetica", "normal"); doc.setFontSize(f);
      return cols.map((c, j) => {
        let w = Math.max(...c.t.split("\n").map(x => doc.getTextWidth(x) * 1.08)) + PAD;
        for (const r of corpo) { const v = r.length === cols.length ? r[j]?.content : ""; if (v) w = Math.max(w, ...String(v).split("\n").map(x => doc.getTextWidth(x) + PAD)); }
        return Math.min(w, (larga(c) ? 0.28 : 0.14) * larg);
      }); };
    let fs = 8, ws = medir(fs);
    for (let n = 0; n < 8; n++) { const s = ws.reduce((a, b) => a + b, 0); if (s <= larg || fs <= 4.5) break; fs = Math.max(4.5, fs * larg / s * 0.99); ws = medir(fs); }
    let s = ws.reduce((a, b) => a + b, 0);
    if (s < larg) { const lg = cols.map((c, j) => larga(c) ? j : -1).filter(j => j >= 0), alvo = lg.length ? lg : cols.map((c, j) => j); alvo.forEach(j => { ws[j] += (larg - s) / alvo.length; }); }
    else if (s > larg) ws = ws.map(w => w * larg / s);
    const topo = M + 11;
    doc.autoTable({
      head: [cols.map(c => ({ content: c.t, styles: { fillColor: c.et ? CAB_ET : CAB } }))], body: corpo, ...(pe ? { foot: pe } : {}),
      startY: topo, margin: { top: topo, left: M, right: M, bottom: M + 4 }, theme: "grid", showHead: "everyPage", showFoot: "lastPage", rowPageBreak: "avoid", tableWidth: larg,
      styles: { font: "helvetica", fontSize: fs, cellPadding: { top: 0.6, bottom: 0.6, left: 0.8, right: 0.8 }, lineColor: "#C9CDD3", lineWidth: 0.12, textColor: "#1B1B1B", overflow: "linebreak", valign: "middle" },
      headStyles: { textColor: "#FFFFFF", fontStyle: "bold", halign: "center", valign: "middle", lineColor: "#3A4560", lineWidth: 0.12 },
      footStyles: { fillColor: "#F1F3F7", textColor: "#1F2A44" },
      columnStyles: Object.fromEntries(ws.map((w, j) => [j, { cellWidth: w }]))
    });
    const total = doc.internal.getNumberOfPages();
    for (let p = 1; p <= total; p++) {
      doc.setPage(p);
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(31, 42, 68);
      doc.text(titulo + (nomeObra ? " · " + nomeObra : ""), M, M + 3.5);
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(90, 96, 106);
      doc.text(doc.splitTextToSize(sub, larg).slice(0, 2), M, M + 7.5);
      doc.setFontSize(7); doc.text(`Folha ${p} de ${total}`, W - M, doc.internal.pageSize.getHeight() - M + 1, { align: "right" });
      doc.text("VÉRTICE", M, doc.internal.pageSize.getHeight() - M + 1);
    }
    const nome = "TakeOff_" + titulo.replace(/^Take Off\s*·\s*/i, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "_").replace(/^_|_$/g, "") + "_" + new Date().toISOString().slice(0, 10) + ".pdf";
    doc.save(nome);
    aviso("PDF gerado: " + nome);
  } catch (e) { console.error(e); aviso("Não consegui gerar o PDF: " + e.message); }
}
