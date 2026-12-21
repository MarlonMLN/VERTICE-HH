/**
 * Memória da Obra — editor visual das notas (pedido do MARLON, 03/12/2026: "o modo de criação igual ao Obsidian,
 * pois em MD os técnicos podem ter dificuldade; parecido com o OneNote para colocar caixas, marcadores e textos").
 *
 * O técnico escreve direto na nota já formatada (como o "Live Preview" do Obsidian / o OneNote) e usa os botões
 * para títulos, negrito, listas, caixas de seleção, caixas de destaque, tabelas, ligações e anexos.
 * Por trás a nota continua guardada em Markdown (moMdDe converte de volta), então importar/baixar .md, versões,
 * ligações [[ ]] e #etiquetas seguem iguais. O modo "Markdown" (texto puro, lado a lado) fica para quem prefere.
 *
 * Atalhos ao digitar (como no Obsidian): "- " lista, "1. " numerada, "[] " caixa de seleção, "# " título,
 * "## " subtítulo, "> " citação, "---" linha, "[[" escolhe outra nota para ligar.
 */

const MO_CAIXAS = [["info", "ℹ️", "Informação"], ["aviso", "⚠️", "Atenção"], ["dica", "💡", "Dica"], ["perigo", "⛔", "Perigo"], ["ok", "✅", "Feito"]];

/** Markdown → HTML editável (o mesmo desenho da leitura, com ligações, etiquetas e anexos como peças inteiras). */
function moParaEditor(md) {
  const t = document.createElement("template");
  t.innerHTML = moMd(md, false);
  t.content.querySelectorAll("[onclick]").forEach(el => el.removeAttribute("onclick"));
  t.content.querySelectorAll("[data-md]").forEach(el => el.setAttribute("contenteditable", "false"));
  t.content.querySelectorAll("li.mo-tarefa > input").forEach(cx => cx.removeAttribute("disabled"));
  t.content.querySelectorAll(".mo-tab-box").forEach(b => b.replaceWith(b.querySelector("table")));
  const d = document.createElement("div"); d.appendChild(t.content);
  return d.innerHTML + "<p><br></p>";
}

// ---- HTML do editor → Markdown
const MO_BLOCOS = new Set(["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "BLOCKQUOTE", "PRE", "HR", "TABLE", "SECTION", "ARTICLE"]);
function moMdDe(raiz) {
  const inl = (no) => {
    if (no.nodeType === 3) return no.nodeValue.replace(/ /g, " ").replace(/​/g, "");
    if (no.nodeType !== 1) return "";
    const el = no, tag = el.tagName;
    if (el.dataset && el.dataset.md != null) return el.dataset.md;
    if (tag === "BR") return "\n";
    if (tag === "INPUT" || el.classList.contains("mo-co-ic")) return "";
    if (tag === "IMG") return el.src && moUrlOk(el.src) && !/^blob:/.test(el.src) ? `![${el.alt || ""}](${el.src})` : "";
    const dentro = [...el.childNodes].map(inl).join("");
    const envolve = m => { const x = dentro.match(/^(\s*)([\s\S]*?)(\s*)$/); return x[2] ? `${x[1]}${m}${x[2]}${m}${x[3]}` : dentro; };
    if (tag === "B" || tag === "STRONG") return envolve("**");
    if (tag === "I" || tag === "EM") return envolve("*");
    if (tag === "S" || tag === "DEL" || tag === "STRIKE") return envolve("~~");
    if (tag === "MARK") return envolve("==");
    if (tag === "CODE") return dentro ? "`" + dentro + "`" : "";
    if (tag === "A" && el.getAttribute("href") && moUrlOk(el.getAttribute("href")) && el.getAttribute("href") !== "#") { const h = el.getAttribute("href"); return dentro.trim() === h ? h : `[${dentro}](${h})`; }
    if (MO_BLOCOS.has(tag)) return "\n" + dentro + "\n";
    return dentro;
  };
  const limpa = t => t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
  const lista = (el, rec) => {
    const linhas = []; let k = 1;
    [...el.children].forEach(li => {
      if (li.tagName !== "LI") return;
      const cx = li.querySelector(":scope > input[type=checkbox]");
      const marca = el.tagName === "OL" ? `${k++}. ` : cx || li.classList.contains("mo-tarefa") ? `- [${cx && cx.checked ? "x" : " "}] ` : "- ";
      const txt = [], sub = [];
      [...li.childNodes].forEach(c => { if (c.nodeType === 1 && (c.tagName === "UL" || c.tagName === "OL")) sub.push(...lista(c, rec + "  ")); else txt.push(inl(c)); });
      const corpo = limpa(txt.join("")).replace(/\n+/g, " ").trim();
      linhas.push(rec + marca + corpo, ...sub);
    });
    return linhas;
  };
  const blocos = (pai) => {
    const out = []; let solto = "";
    const fecha = () => { const t = limpa(solto); if (t.trim()) out.push(t); solto = ""; };
    [...pai.childNodes].forEach(no => {
      if (no.nodeType !== 1 || (!MO_BLOCOS.has(no.tagName) && !(no.dataset && no.dataset.md != null && no.classList.contains("mo-embed")))) { solto += inl(no); return; }
      fecha();
      const el = no, tag = el.tagName;
      if (el.dataset.md != null) { out.push(el.dataset.md); return; }
      if (/^H[1-6]$/.test(tag)) { const t = limpa(inl(el)).replace(/\n+/g, " ").trim(); if (t) out.push("#".repeat(+tag[1]) + " " + t); return; }
      if (tag === "UL" || tag === "OL") { const l = lista(el, ""); if (l.length) out.push(l.join("\n")); return; }
      if (tag === "HR") { out.push("---"); return; }
      if (tag === "PRE") { out.push("```\n" + el.textContent.replace(/\n$/, "") + "\n```"); return; }
      if (tag === "TABLE") {
        const rows = [...el.querySelectorAll("tr")].map(tr => [...tr.children].map(c => limpa(inl(c)).replace(/\n+/g, " ").replace(/\|/g, "\\|").trim()));
        if (!rows.length) return; const n = Math.max(...rows.map(r => r.length));
        const fmt = r => "| " + Array.from({ length: n }, (_, j) => r[j] || " ").join(" | ") + " |";
        out.push([fmt(rows[0]), "| " + Array(n).fill("---").join(" | ") + " |", ...rows.slice(1).map(fmt)].join("\n")); return;
      }
      if (tag === "BLOCKQUOTE") { const t = blocos(el); if (t) out.push(t.split("\n").map(x => "> " + x).join("\n").replace(/> $/gm, ">")); return; }
      if (el.classList.contains("mo-callout")) {
        const tipo = el.dataset.tipo || [...el.classList].find(c => c !== "mo-callout") || "nota";
        const tit = el.querySelector(":scope > b .mo-co-t"), titulo = tit ? limpa(inl(tit)).replace(/\n+/g, " ").trim() : "";
        const copia = el.cloneNode(true); copia.querySelector(":scope > b")?.remove();
        const corpo = blocos(copia);
        out.push([`> [!${tipo}]${titulo ? " " + titulo : ""}`, ...(corpo ? corpo.split("\n").map(x => x ? "> " + x : ">") : [])].join("\n")); return;
      }
      if (el.classList.contains("mo-tab-box")) { const t = el.querySelector("table"); if (t) { const c = blocos({ childNodes: [t] }); if (c) out.push(c); } return; }
      // P / DIV: se tiver blocos dentro, desce; senão é um parágrafo
      if ([...el.children].some(c => MO_BLOCOS.has(c.tagName))) { const t = blocos(el); if (t) out.push(t); return; }
      const t = limpa(inl(el)); if (t.trim()) out.push(t);
    });
    fecha();
    return out.join("\n\n");
  };
  return blocos(raiz).replace(/\n{3,}/g, "\n\n").trim();
}

// ---- Tela do editor visual
function moEditorVisualHtml() {
  moVisSinc(); // se a tela for redesenhada no meio da edição, nada do que foi digitado se perde
  const bt = (ic, tit, acao, cls = "") => `<button type="button" class="mo-fb ${cls}" title="${tit}" aria-label="${tit}" onmousedown="event.preventDefault()" onclick="${acao}">${ic}</button>`;
  const caixas = MO_CAIXAS.map(([k, ic, t]) => `<button type="button" onmousedown="event.preventDefault()" onclick="moVisCaixa('${k}')"><span>${ic}</span> ${t}</button>`).join("");
  return `<div class="mo-ferr mo-ferr-vis" role="toolbar" aria-label="Formatação">
      <select class="mo-fsel" title="Estilo do parágrafo" onmousedown="moVisGuardar()" onchange="moVisBloco(this.value);this.value=''"><option value="">Estilo…</option><option value="p">Texto normal</option><option value="h1">Título</option><option value="h2">Subtítulo</option><option value="h3">Título pequeno</option><option value="blockquote">Citação</option></select>
      <span class="mo-sep"></span>${bt("<b>B</b>", "Negrito (Ctrl+B)", "moVisCmd('bold')")}${bt("<i>I</i>", "Itálico (Ctrl+I)", "moVisCmd('italic')")}${bt("<s>S</s>", "Riscado", "moVisCmd('strikeThrough')")}${bt("<mark>M</mark>", "Marca-texto", "moVisMarca()")}
      <span class="mo-sep"></span>${bt("•", "Marcadores", "moVisCmd('insertUnorderedList')")}${bt("1.", "Lista numerada", "moVisCmd('insertOrderedList')")}${bt("☑", "Caixa de seleção (tarefa)", "moVisTarefa()")}
      <span class="mo-sep"></span><span class="mo-fmenu"><button type="button" class="mo-fb" title="Caixa de destaque" aria-label="Caixa de destaque" aria-haspopup="true" onmousedown="event.preventDefault()" onclick="this.parentElement.classList.toggle('aberto')">▭ Caixa ▾</button><div class="mo-fmenu-l">${caixas}</div></span>
      ${bt("▦", "Tabela", "moVisTabela()")}${bt("＋▤", "Linha na tabela", "moVisTabLinha()", "mo-fb-tab")}${bt("＋▥", "Coluna na tabela", "moVisTabColuna()", "mo-fb-tab")}${bt("―", "Linha separadora", "moVisCmd('insertHorizontalRule')")}
      <span class="mo-sep"></span>${bt("🔗 Nota", "Ligar a outra nota ([[ ]])", "moVisLigar()")}${bt("#", "Etiqueta", "moVisTexto('#')")}${bt("📎", "Anexar foto ou arquivo", "moAnexar()")}${bt("📅", "Data de hoje", "moVisTexto(dataBR(hoje()))")}
      <span class="mo-sep"></span>${bt("↶", "Desfazer (Ctrl+Z)", "moVisCmd('undo')")}${bt("↷", "Refazer (Ctrl+Y)", "moVisCmd('redo')")}</div>
    <div class="mo-ed mo-ed-visual"><div class="mo-ed-txt"><div id="moVis" class="mo-vis mo-md" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Texto da nota"
        oninput="moVisDigitou()" onkeydown="moVisTecla(event)" onkeyup="moVisSugerir()" onmouseup="moVisSugerir()" onpaste="moVisColar(event)" ondrop="moVisSoltar(event)" onclick="moVisClique(event)" onfocus="moVisGuardar()" onblur="moVisGuardar()">${moParaEditor(estado.moEd?.texto || "")}</div>
      <div id="moSug" class="mo-sug" hidden></div></div></div>
    <p class="mudo mo-dica-ed">Escreva direto na nota. Atalhos: <b>-</b> e espaço = marcador, <b>[]</b> e espaço = caixa de seleção, <b>#</b> e espaço = título, <b>[[</b> = ligar outra nota. Ctrl+S salva.</p>`;
}
function moVis() { return document.getElementById("moVis"); }
function moPrepararVisual() {
  const v = moVis(); if (!v) return;
  try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) {}
  if (document.activeElement !== v) { v.focus(); const r = document.createRange(); const ult = v.lastElementChild || v; r.selectNodeContents(ult); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  moResolverAnexos(); moVisGuardar();
}
let moVisTimer = 0;
/** Guarda o texto em Markdown (com um pequeno atraso para não pesar enquanto digita). */
function moVisDigitou() {
  const ed = estado.moEd; if (!ed) return; ed.sujo = true;
  moVisArrumar();
  clearTimeout(moVisTimer); moVisTimer = setTimeout(moVisSinc, 300);
  moVisGuardar();
}
function moVisSinc() { const v = moVis(), ed = estado.moEd; if (v && ed) ed.texto = moMdDe(v); }
/** Mantém as caixas de seleção nas tarefas e um parágrafo vazio no fim (para sair de caixas e tabelas). */
function moVisArrumar() {
  const v = moVis(); if (!v) return;
  v.querySelectorAll("li.mo-tarefa").forEach(li => { if (!li.querySelector(":scope > input[type=checkbox]")) li.insertBefore(moVisCx(false), li.firstChild); });
  const ult = v.lastElementChild;
  if (!ult || ult.tagName !== "P" || ult.textContent.trim()) { const p = document.createElement("p"); p.innerHTML = "<br>"; v.appendChild(p); }
}
function moVisCx(marcada) { const cx = document.createElement("input"); cx.type = "checkbox"; cx.checked = !!marcada; if (marcada) cx.setAttribute("checked", ""); cx.setAttribute("aria-label", "Tarefa"); return cx; }
// Seleção guardada: os botões e o anexo voltam a escrever onde o cursor estava.
function moVisGuardar() { const s = getSelection(), v = moVis(); if (v && s.rangeCount && v.contains(s.getRangeAt(0).startContainer)) estado.moVisSel = s.getRangeAt(0).cloneRange(); }
function moVisVoltar() {
  const v = moVis(); if (!v) return false;
  v.focus(); const r = estado.moVisSel;
  if (r && v.contains(r.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  return true;
}
function moVisCmd(c, arg) { if (!moVisVoltar()) return; document.execCommand(c, false, arg ?? null); moVisDigitou(); }
function moVisTexto(t) { if (!moVisVoltar()) return; document.execCommand("insertText", false, t); moVisDigitou(); moVisSugerir(); }
function moVisHtml(h) {
  if (!moVisVoltar()) return; document.execCommand("insertHTML", false, h);
  // data-foco marca onde o cursor deve ficar depois de inserir (dentro da caixa ou na 1ª célula da tabela)
  const f = moVis().querySelector("[data-foco]"); if (f) { f.removeAttribute("data-foco"); const r = document.createRange(); r.selectNodeContents(f); if (!f.textContent.trim()) r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  moVisDigitou(); moResolverAnexos();
}
function moVisBloco(tag) { if (!tag) return; moVisCmd("formatBlock", tag === "p" ? "P" : tag.toUpperCase()); }
function moVisMarca() {
  if (!moVisVoltar()) return; const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return aviso("Selecione o texto para marcar.");
  const r = s.getRangeAt(0), dentro = r.commonAncestorContainer.parentElement?.closest("mark");
  if (dentro) { dentro.replaceWith(...dentro.childNodes); } else { const m = document.createElement("mark"); m.appendChild(r.extractContents()); r.insertNode(m); }
  moVisDigitou();
}
/** Bloco (p, li, h…) onde está o cursor. */
function moVisBlocoAtual() {
  const s = getSelection(), v = moVis(); if (!s.rangeCount || !v) return null;
  let n = s.getRangeAt(0).startContainer; if (n.nodeType === 3) n = n.parentElement;
  const b = n.closest("li, p, h1, h2, h3, h4, h5, h6, div:not(.mo-vis), blockquote, td, th");
  return b && v.contains(b) ? b : null;
}
function moVisTarefa() {
  if (!moVisVoltar()) return;
  let b = moVisBlocoAtual();
  if (!b || b.tagName !== "LI") { document.execCommand("insertUnorderedList"); b = moVisBlocoAtual(); }
  if (b && b.tagName === "LI") {
    const lista = b.parentElement, lis = lista ? [...lista.children] : [b], todas = lis.every(li => li.classList.contains("mo-tarefa"));
    if (b.classList.contains("mo-tarefa") && todas) { b.classList.remove("mo-tarefa", "feita"); b.querySelector(":scope > input")?.remove(); }
    else { b.classList.add("mo-tarefa"); if (!b.querySelector(":scope > input")) b.insertBefore(moVisCx(false), b.firstChild); }
  }
  moVisDigitou();
}
function moVisCaixa(k) {
  document.querySelectorAll(".mo-fmenu.aberto").forEach(m => m.classList.remove("aberto"));
  const [tipo, ic, tit] = MO_CAIXAS.find(c => c[0] === k) || MO_CAIXAS[0];
  const cls = (MO_CALLOUT[tipo] || ["", "nota"])[1];
  const sel = getSelection(), txt = estado.moVisSel && !estado.moVisSel.collapsed ? esc(estado.moVisSel.toString()) : "";
  moVisHtml(`<div class="mo-callout ${cls}" data-tipo="${tipo}"><b><span class="mo-co-ic" contenteditable="false">${ic}</span> <span class="mo-co-t">${tit}</span></b><p data-foco="1">${txt || "<br>"}</p></div><p><br></p>`);
  void sel;
}
function moVisTabela() { moVisHtml(`<table class="mo-tab"><thead><tr><th data-foco="1">Coluna 1</th><th>Coluna 2</th><th>Coluna 3</th></tr></thead><tbody><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table><p><br></p>`); }
function moVisCelula() { moVisVoltar(); const b = moVisBlocoAtual(); const c = b && b.closest("td, th"); return c && moVis().contains(c) ? c : null; }
function moVisTabLinha() {
  const c = moVisCelula(); if (!c) return aviso("Clique numa célula da tabela primeiro.");
  const tr = c.parentElement, nova = document.createElement("tr");
  [...tr.children].forEach(() => { const td = document.createElement("td"); td.innerHTML = "<br>"; nova.appendChild(td); });
  if (tr.parentElement.tagName === "THEAD") { const tb = tr.closest("table").querySelector("tbody") || tr.closest("table").appendChild(document.createElement("tbody")); tb.insertBefore(nova, tb.firstChild); } else tr.after(nova);
  moVisDigitou();
}
function moVisTabColuna() {
  const c = moVisCelula(); if (!c) return aviso("Clique numa célula da tabela primeiro.");
  const i = [...c.parentElement.children].indexOf(c);
  c.closest("table").querySelectorAll("tr").forEach(tr => { const cab = tr.parentElement.tagName === "THEAD", x = document.createElement(cab ? "th" : "td"); x.innerHTML = cab ? "Coluna" : "<br>"; const ref = tr.children[i]; ref ? ref.after(x) : tr.appendChild(x); });
  moVisDigitou();
}
function moVisLigar() { moVisTexto("[["); }
function moVisClique(e) {
  const cx = e.target.closest("li.mo-tarefa > input[type=checkbox]");
  if (cx) { cx.toggleAttribute("checked", cx.checked); cx.parentElement.classList.toggle("feita", cx.checked); moVisDigitou(); return; }
  const a = e.target.closest("a"); if (a) { e.preventDefault(); if ((e.ctrlKey || e.metaKey) && a.classList.contains("mo-wl")) moClicarLink(a); }
  const img = e.target.closest("img.mo-img"); if (img && e.detail === 2) moVerImagem(img);
  moVisGuardar(); moVisSugerir();
}
/** Atalhos ao digitar (como no Obsidian) e teclas especiais em listas, caixas e tabelas. */
function moVisTecla(e) {
  const sug = document.getElementById("moSug");
  if (sug && !sug.hidden) {
    const itens = [...sug.querySelectorAll("button")], at = itens.findIndex(b => b.classList.contains("sel"));
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const k = (at + (e.key === "ArrowDown" ? 1 : -1) + itens.length) % itens.length; itens.forEach((b, j) => b.classList.toggle("sel", j === k)); return; }
    if ((e.key === "Enter" || e.key === "Tab") && itens.length) { e.preventDefault(); (itens[at] || itens[0]).click(); return; }
    if (e.key === "Escape") { sug.hidden = true; return; }
  }
  const b = moVisBlocoAtual();
  if (e.key === "Tab") {
    const cel = b && b.closest("td, th");
    if (cel) { e.preventDefault(); const todas = [...cel.closest("table").querySelectorAll("th, td")], k = todas.indexOf(cel) + (e.shiftKey ? -1 : 1); const alvo = todas[k]; if (alvo) { const r = document.createRange(); r.selectNodeContents(alvo); if (!/^Coluna( \d+)?$/.test(alvo.textContent.trim())) r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } else if (!e.shiftKey) { estado.moVisSel = null; moVisTabLinha(); } return; }
    if (b && b.tagName === "LI") { e.preventDefault(); document.execCommand(e.shiftKey ? "outdent" : "indent"); moVisDigitou(); return; }
  }
  if (e.key === "Enter" && !e.shiftKey && b) {
    const vazio = !b.textContent.replace(/​/g, "").trim() && !b.querySelector("img");
    // Tarefa vazia + Enter: sai da lista (como no Obsidian)
    if (b.tagName === "LI" && b.classList.contains("mo-tarefa") && vazio) { e.preventDefault(); const lista = b.parentElement, p = document.createElement("p"); p.innerHTML = "<br>"; lista.after(p); b.remove(); if (!lista.children.length) lista.remove(); moVisCursor(p); moVisDigitou(); return; }
    // Parágrafo vazio no fim de uma caixa de destaque: sai da caixa
    const caixa = b.closest(".mo-callout");
    if (caixa && b.tagName === "P" && vazio && b === caixa.lastElementChild && caixa.children.length > 2) { e.preventDefault(); const p = document.createElement("p"); p.innerHTML = "<br>"; caixa.after(p); b.remove(); moVisCursor(p); moVisDigitou(); return; }
    if (b.tagName === "LI" && b.classList.contains("mo-tarefa")) { setTimeout(() => { const n = moVisBlocoAtual(); if (n && n.tagName === "LI") { n.classList.add("mo-tarefa"); n.classList.remove("feita"); n.querySelectorAll(":scope > input").forEach(x => x.remove()); n.insertBefore(moVisCx(false), n.firstChild); moVisCursor(n, true); } moVisDigitou(); }, 0); }
    if (/^H[1-6]$/.test(b.tagName)) { setTimeout(() => { const n = moVisBlocoAtual(); if (n && /^H[1-6]$/.test(n.tagName) && !n.textContent.trim()) document.execCommand("formatBlock", false, "P"); }, 0); }
  }
  if (e.key === " " && b) {
    // Atalhos de Markdown no começo da linha
    const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
    const r = s.getRangeAt(0), antes = document.createRange(); antes.selectNodeContents(b); antes.setEnd(r.startContainer, r.startOffset);
    const t = antes.toString().replace(/​/g, "");
    const regras = [[/^[-*+]$/, () => document.execCommand("insertUnorderedList")], [/^1[.)]$/, () => document.execCommand("insertOrderedList")],
      [/^\[ ?\]$/, () => { moVisTarefaAqui(); }], [/^\[[xX]\]$/, () => { moVisTarefaAqui(true); }],
      [/^#$/, () => document.execCommand("formatBlock", false, "H1")], [/^##$/, () => document.execCommand("formatBlock", false, "H2")], [/^###$/, () => document.execCommand("formatBlock", false, "H3")],
      [/^>$/, () => document.execCommand("formatBlock", false, "BLOCKQUOTE")]];
    const regra = b.tagName !== "TD" && b.tagName !== "TH" && regras.find(([re]) => re.test(t));
    if (regra && (b.tagName !== "LI" || /^\[/.test(t))) { e.preventDefault(); antes.deleteContents(); regra[1](); moVisDigitou(); }
  }
}
function moVisTarefaAqui(marcada) {
  let b = moVisBlocoAtual();
  if (!b || b.tagName !== "LI") { document.execCommand("insertUnorderedList"); b = moVisBlocoAtual(); }
  if (b && b.tagName === "LI") { b.classList.add("mo-tarefa"); b.classList.toggle("feita", !!marcada); b.querySelectorAll(":scope > input").forEach(x => x.remove()); b.insertBefore(moVisCx(marcada), b.firstChild); moVisCursor(b, true); }
}
function moVisCursor(el, fim) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(!fim ? true : false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
/** "---" + Enter vira linha; "[[" abre a lista de notas para ligar. */
function moVisSugerir() {
  const sug = document.getElementById("moSug"), v = moVis(); if (!sug || !v) return;
  const s = getSelection(); if (!s.rangeCount || !s.isCollapsed || !v.contains(s.anchorNode)) { sug.hidden = true; return; }
  const no = s.anchorNode; if (no.nodeType !== 3) { sug.hidden = true; return; }
  const antes = no.nodeValue.slice(0, s.anchorOffset), m = /\[\[([^\]\[\n|#]*)$/.exec(antes);
  if (!m) { sug.hidden = true; return; }
  const q = moNorm(m[1]), atual = estado.moEd?.id;
  const l = moNotas().filter(n => n.id !== atual && (!q || moNorm(n.dados.titulo).includes(q)))
    .sort((a, b) => (moNorm(b.dados.titulo).startsWith(q) - moNorm(a.dados.titulo).startsWith(q)) || String(a.dados.titulo).localeCompare(String(b.dados.titulo), "pt-BR")).slice(0, 8);
  const nova = m[1].trim() && !moAcharTitulo(m[1]) ? `<button type="button" data-t="${esc(m[1].trim())}" onmousedown="event.preventDefault()" onclick="moVisEscolher(this.dataset.t)">＋ Ligar a uma nota nova “${esc(m[1].trim())}”</button>` : "";
  sug.innerHTML = l.map((n, j) => `<button type="button" class="${j === 0 ? "sel" : ""}" data-t="${esc(n.dados.titulo)}" onmousedown="event.preventDefault()" onclick="moVisEscolher(this.dataset.t)"><b>${esc(n.dados.titulo)}</b><small>${esc(n.dados.pasta || "")}</small></button>`).join("") + nova;
  sug.hidden = !sug.innerHTML;
  if (!sug.hidden) { const r = s.getRangeAt(0).getBoundingClientRect(), box = sug.parentElement.getBoundingClientRect(); sug.style.top = (r.bottom - box.top + 6) + "px"; }
}
/** Troca o "[[texto" digitado pela ligação à nota escolhida. */
function moVisEscolher(t) {
  const sug = document.getElementById("moSug"), s = getSelection(); if (sug) sug.hidden = true;
  if (!s.rangeCount) return;
  const no = s.anchorNode, pos = s.anchorOffset; if (!no || no.nodeType !== 3) return;
  const ini = no.nodeValue.lastIndexOf("[[", pos); if (ini < 0) return;
  let fim = pos; if (no.nodeValue.slice(pos, pos + 2) === "]]") fim += 2;
  const r = document.createRange(); r.setStart(no, ini); r.setEnd(no, fim); r.deleteContents();
  const a = document.createElement("a"); a.href = "#"; a.className = "mo-wl" + (moAcharTitulo(t) ? "" : " nova");
  a.dataset.md = `[[${t}]]`; a.dataset.alvo = t; a.contentEditable = "false"; a.textContent = t;
  const esp = document.createTextNode("\u00a0"); r.insertNode(esp); r.insertNode(a);
  const c = document.createRange(); c.setStart(esp, 1); c.collapse(true); s.removeAllRanges(); s.addRange(c);
  moVisDigitou();
}
async function moVisColar(e) {
  const fs = [...(e.clipboardData?.files || [])];
  if (fs.length) { e.preventDefault(); moVisGuardar(); const t = await moEnviarArquivos(fs); if (t) moVisHtml(moParaEditor(t).replace(/<p><br><\/p>$/, "")); return; }
  // Texto colado: entra limpo (sem a formatação do Word/site); se vier em Markdown, já entra formatado.
  const txt = e.clipboardData?.getData("text/plain"); if (txt == null) return;
  e.preventDefault();
  if (/\n/.test(txt) || /(\*\*|\[\[|^#{1,3} |^[-*] |^\d+\. |^> )/m.test(txt)) document.execCommand("insertHTML", false, moParaEditor(txt).replace(/<p><br><\/p>$/, ""));
  else document.execCommand("insertText", false, txt);
  moVisDigitou(); moResolverAnexos();
}
async function moVisSoltar(e) {
  const fs = [...(e.dataTransfer?.files || [])]; if (!fs.length) return;
  e.preventDefault(); const t = await moEnviarArquivos(fs); if (t) moVisHtml(moParaEditor(t).replace(/<p><br><\/p>$/, ""));
}
document.addEventListener("mousedown", e => { if (!e.target.closest(".mo-fmenu")) document.querySelectorAll(".mo-fmenu.aberto").forEach(m => m.classList.remove("aberto")); });
