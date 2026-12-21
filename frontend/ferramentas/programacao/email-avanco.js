// ------------------------------------------------------------------ E-mail do avanço do dia (pedido do MARLON, 17/11/2026)
/**
 * Ao fechar a reunião, o administrador escolhe "Enviar avanço do dia" no menu Exportar e enviar da Programação: o sistema monta
 * o e-mail (assunto com a semana e o dia, "Bom dia"/"Boa tarde"/"Boa noite" pela hora, resumo do dia por disciplina e as
 * pendências do dia) e abre no Outlook dele, já com os destinatários, as cópias, o Excel e a assinatura configurada (com cores e imagens).
 * Os destinatários, as cópias e os textos ficam em Configurações › E-mail do avanço do dia (config.email, só do web).
 */
const EMAIL_PADRAO = {
  para: "", cc: "",
  assunto: "AVANÇO DO DIA {data} ({dia}) - PROGRAMAÇÃO {semana} - {obra}",
  abertura: "Segue o avanço do dia {data} ({dia}) da programação semanal {semana}.",
  fechamento: "Fico à disposição.",
  assinatura: "", assinaturaHtml: "", destino: "outlook", anexarExcel: true
};
function emailCfg() { return { ...EMAIL_PADRAO, ...(cfgConta().email || {}) }; }
const saudacao = (h = new Date().getHours()) => h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
/** Troca {data} {dia} {semana} {obra} {contrato}; tira separadores que sobraram de um campo vazio. */
function preencherModelo(t, v) {
  return String(t || "").replace(/\{(\w+)\}/g, (m, k) => v[k] ?? "").replace(/(\s*-\s*)+$/, "").replace(/\s+-\s+-\s+/g, " - ").replace(/\(\s*\)/g, "").trim();
}
const listaEmails = t => String(t || "").split(/[;,\s]+/).map(x => x.trim()).filter(x => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(x));

/** Números do dia d da semana p: geral, por disciplina (ordem da estrutura) e pendências do dia. */
function avancoDoDia(p, linhas, d) {
  const n = v => Number(v) || 0, ativ = linhas.filter(l => l.t === "a" && !discOculta(String(l.disciplina || "").trim().toUpperCase()));
  const conta = lista => {
    const prog = lista.filter(a => n(a.prog?.[d]) > 0), cumpridas = prog.filter(a => n(a.real?.[d]) >= n(a.prog[d]));
    const qp = prog.reduce((s, a) => s + n(a.prog[d]), 0), qr = prog.reduce((s, a) => s + Math.min(n(a.real?.[d]), n(a.prog[d])), 0);
    let ap = 0, ar = 0; lista.forEach(a => { for (let k = 0; k <= d; k++) { ap += n(a.prog?.[k]); ar += Math.min(n(a.real?.[k]), n(a.prog?.[k])); } });
    return { prog: prog.length, cumpridas: cumpridas.length, abaixo: prog.length - cumpridas.length, pctQ: qp ? qr / qp : null, pctAcum: ap ? ar / ap : null,
      foraProg: lista.filter(a => !(n(a.prog?.[d]) > 0) && n(a.real?.[d]) > 0).length };
  };
  const discs = [...new Set(ativ.map(a => String(a.disciplina || "").trim().toUpperCase() || "SEM DISCIPLINA"))]
    .sort((a, b) => { const pa = casaBloco(a), pb = casaBloco(b); return (pa < 0 ? 999 : pa) - (pb < 0 ? 999 : pb) || a.localeCompare(b, "pt-BR"); });
  const porDisc = discs.map(k => ({ disc: k, ...conta(ativ.filter(a => (String(a.disciplina || "").trim().toUpperCase() || "SEM DISCIPLINA") === k)) })).filter(x => x.prog || x.foraProg);
  const pend = pendenciasParaPareto(p, ativ, false).filter(x => x.dia === d);
  return { geral: conta(ativ), porDisc, pend };
}
const pctTxt = x => x == null ? "–" : (x * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";

/** Monta o e-mail (texto e HTML) do dia d. */
function montarEmailAvanco(d, hora) {
  const p = semanaExportada(); if (!p) return null;
  const linhas = linhasExportacao(p), cf = cfgConta(), e = emailCfg(), iso = addDias(p.inicio, d);
  const v = { data: dataBR(iso), dia: DIAS[d], semana: String(p.semana || nomeSemana(p.inicio)).replace("_", " ").toUpperCase(), obra: cf.obra || cf.empresa || "", contrato: cf.contrato || "" };
  const a = avancoDoDia(p, linhas, d), g = a.geral, oi = saudacao(hora);
  const assunto = preencherModelo(e.assunto, v), abertura = preencherModelo(e.abertura, v);
  const L = [`${oi},`, "", abertura, "", "RESUMO DO DIA",
    `• Atividades programadas: ${g.prog}`,
    `• Cumpridas: ${g.cumpridas} (${pctTxt(g.prog ? g.cumpridas / g.prog : null)})`,
    `• Abaixo do programado: ${g.abaixo}`,
    `• Realizado x programado no dia: ${pctTxt(g.pctQ)}`,
    `• Acumulado da semana até ${v.dia}: ${pctTxt(g.pctAcum)}`];
  if (g.foraProg) L.push(`• Atividades realizadas fora da programação do dia: ${g.foraProg}`);
  if (a.porDisc.length) { L.push("", "POR DISCIPLINA"); a.porDisc.forEach(x => L.push(`• ${x.disc}: ${x.cumpridas} de ${x.prog} cumpridas • ${pctTxt(x.pctQ)} do programado no dia • ${pctTxt(x.pctAcum)} acumulado`)); }
  L.push("", a.pend.length ? `PENDÊNCIAS / IMPACTOS DO DIA (${a.pend.length})` : "PENDÊNCIAS / IMPACTOS DO DIA: nenhuma registrada.");
  a.pend.forEach(q => L.push(`• ${[q.a.wbs, q.a.atividade].filter(Boolean).join(" - ")}: [${q.causa}] ${q.texto}${q.resp ? ` • Resp.: ${q.resp}` : ""}${q.data ? ` • Tratativa: ${dataBR(q.data)}` : ""}${q.st ? ` • ${q.st}` : ""}`));
  if (e.fechamento) L.push("", preencherModelo(e.fechamento, v));
  // HTML (para colar formatado no Outlook)
  const th = t => `<th style="background:#1F2A44;color:#fff;padding:4px 8px;border:1px solid #9E9E9E;font:bold 12px Calibri,Arial">${t}</th>`;
  const td = (t, s = "") => `<td style="padding:4px 8px;border:1px solid #9E9E9E;font:12px Calibri,Arial;${s}">${esc(String(t))}</td>`;
  const cor = x => x == null ? "" : x >= 1 ? "color:#00804A;font-weight:bold" : x >= 0.85 ? "color:#BF8F00;font-weight:bold" : "color:#C00000;font-weight:bold";
  const html = `<div style="font:14px Calibri,Arial">
<p>${esc(oi)},</p><p>${esc(abertura)}</p>
<div id="emGraficos" data-dia="${d}">${GRAF_EMAIL.dia === d && GRAF_EMAIL.sem === p.id && GRAF_EMAIL.html ? GRAF_EMAIL.html : `<p style="color:#666">Gerando os gráficos…</p>`}</div>
<p style="margin-top:12px"><b>Pendências / impactos do dia${a.pend.length ? ` (${a.pend.length})` : ": nenhuma registrada"}</b></p>
${a.pend.length ? `<table style="border-collapse:collapse">${["WBS", "Atividade", "Causa", "Pendência / impacto", "Responsável", "Tratativa", "Status"].map(th).join("")}
${a.pend.map(q => `<tr>${td(q.a.wbs || "")}${td(q.a.atividade || "")}${td(q.causa)}${td(q.texto)}${td(q.resp)}${td(q.data ? dataBR(q.data) : "")}${td(q.st, "font-weight:bold")}</tr>`).join("\n")}</table>` : ""}
${e.fechamento ? `<p>${esc(preencherModelo(e.fechamento, v))}</p>` : ""}</div>`;
  return { assunto, texto: L.join("\n"), html, v };
}

/** Dia padrão: ontem, se estiver na semana aberta; senão o último dia com REAL lançado (ou a segunda-feira). */
function diaPadraoEmail(p) {
  // O e-mail sai hoje com o avanço de ONTEM (pedido do MARLON, 19/11/2026).
  const k = Math.round((new Date(hoje() + "T12:00:00") - new Date(p.inicio + "T12:00:00")) / 864e5);
  if (k >= 1 && k <= 7) return k - 1;
  for (let d = 6; d >= 0; d--) if ((p.linhas || p.dados?.linhas || []).some(l => l.t === "a" && l.real?.[d] != null && l.real[d] !== "")) return d;
  return 0;
}
/**
 * Enviar avanço do dia. Padrão (MARLON, 17/11/2026: "a exportação em Excel enviada da mesma forma que no meu note"):
 * o sistema gera o e-mail pronto (.eml) com o Excel completo anexado (3 semanas, Prog. x Real, Pendências e Base) e
 * a assinatura configurada; ao abrir o arquivo, o Outlook do computador mostra a mensagem pronta para Enviar.
 * Alternativa (sem anexo): link mailto / Outlook na web, que põe a assinatura do próprio Outlook.
 */
function dialogoEnviarAvanco() {
  fecharMenus();
  if (!ehGerente()) return aviso("Só o administrador envia o avanço do dia.");
  const P = semanaDeTrabalho(); if (!P) return aviso("Abra uma programação primeiro.");
  const e = emailCfg(), d0 = diaPadraoEmail(P), m = montarEmailAvanco(d0); if (!m) return;
  const semCfg = !listaEmails(e.para).length;
  dialogo("✉️ Enviar avanço do dia", `
    ${semCfg ? `<p class="erro" style="margin-top:0">Nenhum destinatário configurado. Preencha abaixo ou em Configurações › E-mail do avanço do dia.</p>` : ""}
    <label>Dia<select id="emDia" onchange="atualizarEmailAvanco()">${DIAS.map((x, k) => `<option value="${k}" ${k === d0 ? "selected" : ""}>${x} • ${dataBR(addDias(P.inicio, k))}</option>`).join("")}</select></label>
    <label>Para<input id="emPara" value="${esc(e.para)}" placeholder="email1@empresa.com; email2@empresa.com"></label>
    <label>Cc (cópia)<input id="emCc" value="${esc(e.cc)}" placeholder="opcional"></label>
    <label>Assunto<input id="emAss" value="${esc(m.assunto)}"></label>
    <div class="mudo" style="font-size:13px;margin:6px 0 4px">Mensagem (pode editar aqui)</div>
    <div id="emCorpo" contenteditable="true" style="max-height:300px;overflow:auto;border:1px solid var(--outline,#c4c6d0);border-radius:8px;padding:8px 12px;background:#fff;color:#000">${m.html}${assinaturaHtml(e)}</div>
    <p class="mudo" style="margin:8px 0 0">📎 Anexo: <b>${esc(nomeAnexoAvanco())}</b> (o mesmo Excel do botão Exportar: 3 semanas, Prog. x Real, Pendências e Base).<br>
      Ao clicar em <b>Gerar e-mail com o Excel</b>, o e-mail pronto (gráficos, anexo e assinatura) abre no Outlook. Na primeira vez, o navegador só baixa o arquivo: clique na seta do download e marque <b>Sempre abrir arquivos deste tipo</b>; dali em diante ele abre direto.</p>`, [
    { texto: "Cancelar" },
    { texto: "Abrir sem anexo", acao: () => abrirEmailSemAnexo() },
    { texto: "Gerar e-mail com o Excel", classe: "primario", acao: () => gerarEmailComAnexo() }
  ]);
  document.getElementById("dlg")?.classList.add("largo");
  prepararGraficosEmail(d0);
}
function nomeAnexoAvanco() { const p = semanaExportada(); return p ? nomeArquivoExcel(p) : "Programacao.xlsx"; }
function atualizarEmailAvanco() {
  const m = montarEmailAvanco(Number(val("emDia"))); if (!m) return;
  document.getElementById("emAss").value = m.assunto;
  document.getElementById("emCorpo").innerHTML = m.html + assinaturaHtml(emailCfg());
  prepararGraficosEmail(Number(val("emDia")));
}

// ---- Gráficos no corpo do e-mail (pedido do MARLON, 19/11/2026): Geral da obra, Curva S geral e Pareto das pendências,
// iguais aos do Dashboard, viram imagens PNG (no .eml vão como partes cid:, que o Outlook mostra).
const GRAF_EMAIL = { dia: null, sem: null, html: "", gerando: null };
function carregarHtml2canvas() {
  if (window.html2canvas) return Promise.resolve(true);
  return new Promise(ok => { const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"; sc.onload = () => ok(!!window.html2canvas); sc.onerror = () => ok(false); document.head.appendChild(sc); });
}
/** O SVG vira imagem sem as folhas de estilo: copia as cores e fontes calculadas para cada elemento. */
function fixarEstilosSvg(raiz) {
  raiz.querySelectorAll("svg").forEach(svg => {
    const r = svg.getBoundingClientRect(); if (r.width) { svg.setAttribute("width", Math.round(r.width)); svg.setAttribute("height", Math.round(r.height)); }
    [svg, ...svg.querySelectorAll("*")].forEach(el => { const c = getComputedStyle(el);
      ["fill", "stroke", "stroke-width", "stroke-dasharray", "opacity", "fill-opacity", "stroke-opacity", "font-size", "font-weight", "font-family", "color"].forEach(k => { const v = c.getPropertyValue(k); if (v) el.style.setProperty(k, v); }); });
  });
}
async function imagensGraficosEmail(p, d) {
  if (!(await carregarHtml2canvas())) return null;
  const raiz = document.documentElement, tema = raiz.getAttribute("data-theme"); raiz.setAttribute("data-theme", "light");
  const guard = { pendDisc: estado.pendDisc, pendStatus: estado.pendStatus, pendSemanas: estado.pendSemanas };
  Object.assign(estado, { pendDisc: "", pendStatus: "", pendSemanas: 1 });
  const caixa = document.createElement("div"); caixa.className = "email-graficos";
  caixa.style.cssText = "position:fixed;left:-12000px;top:0;width:1180px;background:#fff;padding:8px;z-index:-1";
  try {
    const linhas = filtrarLinhas(p);
    // O "Geral da obra" só sai com o painel agrupado: liga só para desenhar o e-mail.
    let agr = null; try { agr = localStorage.getItem("vertice_ppr_agrupar"); localStorage.setItem("vertice_ppr_agrupar", "1"); } catch (e) {}
    try { caixa.innerHTML = `<div class="eg">${painelProgReal(p, linhas, d)}</div><div class="eg">${curvasS(p, linhas)}</div><div class="eg">${cartaoParetoPendencias(p)}</div>`;
    } finally { try { if (agr == null) localStorage.removeItem("vertice_ppr_agrupar"); else localStorage.setItem("vertice_ppr_agrupar", agr); } catch (e) {} }
    document.body.appendChild(caixa);
    const pegar = [caixa.querySelector(".ppr-geral"), caixa.querySelector(".curva-linha .cartao"), caixa.querySelectorAll(".eg")[2]?.firstElementChild].filter(Boolean);
    // Pareto: só o gráfico e a legenda (sem os filtros e a tabela).
    const par = caixa.querySelectorAll(".eg")[2]; par?.querySelectorAll("label, .tabela, p.mudo, .botao-curvas").forEach(x => x.remove());
    await new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 50)));
    fixarEstilosSvg(caixa);
    const out = [];
    for (const el of pegar) {
      const cv = await html2canvas(el, { scale: 1.5, backgroundColor: "#FFFFFF", logging: false });
      out.push({ url: cv.toDataURL("image/png"), w: Math.round(cv.width / 1.5) });
    }
    return out;
  } catch (e) { console.warn("gráficos do e-mail", e); return null; }
  finally { caixa.remove(); Object.assign(estado, guard); if (tema == null) raiz.removeAttribute("data-theme"); else raiz.setAttribute("data-theme", tema); }
}
function prepararGraficosEmail(d) {
  const p = semanaExportada(); if (!p) return;
  if (GRAF_EMAIL.dia === d && GRAF_EMAIL.sem === p.id && GRAF_EMAIL.html) return;
  const tarefa = GRAF_EMAIL.gerando = imagensGraficosEmail(p, d).then(imgs => {
    if (GRAF_EMAIL.gerando !== tarefa) return;
    GRAF_EMAIL.gerando = null;
    const html = imgs?.length ? imgs.map(i => `<p style="margin:10px 0"><img src="${i.url}" width="${Math.min(900, i.w)}" style="width:${Math.min(900, i.w)}px;max-width:100%;height:auto;border:0" alt="Gráfico"></p>`).join("")
      : `<p style="color:#C00000">Não foi possível gerar os gráficos (sem internet?). O resumo está no Excel anexado.</p>`;
    Object.assign(GRAF_EMAIL, { dia: d, sem: p.id, html: imgs?.length ? html : "" });
    const alvo = document.getElementById("emGraficos"); if (alvo && Number(alvo.dataset.dia) === d) alvo.innerHTML = html;
  });
}
/**
 * Assinatura configurada, igual à do Outlook: cores, negrito, tamanhos e imagens (logo, QR code). Vale o HTML do editor;
 * a de texto puro (versões antigas) vira linhas. Só no e-mail com anexo: no link (mailto) o Outlook põe a dele.
 */
function assinaturaHtml(e) {
  const h = limparAssinaturaHtml(e.assinaturaHtml);
  if (h.replace(/<(?!img)[^>]*>|&nbsp;|\s/gi, "")) return `<div class="vt-assinatura" style="margin-top:14px">${h}</div>`;
  const t = String(e.assinatura || "").trim(); if (!t) return "";
  return `<div class="vt-assinatura" style="font:13px Calibri,Arial;margin-top:14px">${esc(t).replace(/\n/g, "<br>")}</div>`;
}
const temAssinatura = e => !!(String(e.assinatura || "").trim() || limparAssinaturaHtml(e.assinaturaHtml).replace(/<(?!img)[^>]*>|&nbsp;|\s/gi, ""));
/**
 * Limpa o HTML colado do Outlook/Word: tira scripts, estilos de página, eventos (on…), classes do Office e imagens que o
 * navegador não consegue ler (file:///…\AppData\…, cid:); mantém o estilo de cada trecho (cor, fonte, tamanho, negrito).
 */
function limparAssinaturaHtml(html) {
  if (!html) return "";
  const t = document.createElement("template"); t.innerHTML = String(html);
  t.content.querySelectorAll("script,style,meta,link,title,iframe,frame,object,embed,form,input,button,textarea,select,xml,base").forEach(n => n.remove());
  const fora = [], w = document.createTreeWalker(t.content, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 8) { fora.push(n); continue; }
    [...n.attributes].forEach(a => {
      const nm = a.name.toLowerCase();
      if (nm.startsWith("on") || /^(class|id|contenteditable|srcset|lang)$/.test(nm) || (/^(href|src|xlink:href)$/.test(nm) && /^\s*(javascript|vbscript):/i.test(a.value)))
        n.removeAttribute(a.name);
    });
    // Parágrafos do Outlook (MsoNormal) não têm espaço entre linhas; sem a classe, o espaço volta: fixa margin:0.
    if (n.tagName === "P" && !/margin/i.test(n.getAttribute("style") || "")) n.style.margin = "0";
    if (n.tagName === "IMG" && !/^(data:image\/(png|jpe?g|gif|bmp|webp);base64,|https:\/\/)/i.test(n.getAttribute("src") || "")) fora.push(n);
  }
  fora.forEach(n => n.remove());
  return t.innerHTML.trim();
}
/** Imagem (arquivo ou colada) → data URL reduzida (no máximo `max` px de largura), para caber na configuração. */
function imagemAssinatura(arq, max = 420) {
  return new Promise((ok, falha) => {
    const r = new FileReader(); r.onerror = falha;
    r.onload = () => {
      const im = new Image(); im.onerror = falha;
      im.onload = () => {
        const k = Math.min(1, max / im.naturalWidth), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        const g = c.getContext("2d"); g.drawImage(im, 0, 0, c.width, c.height);
        let src = c.toDataURL("image/png");
        if (src.length > 250000) { g.globalCompositeOperation = "destination-over"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); src = c.toDataURL("image/jpeg", 0.85); }
        ok(`<img src="${src}" width="${c.width}" height="${c.height}" alt="" style="border:0">`);
      };
      im.src = r.result;
    };
    r.readAsDataURL(arq);
  });
}
function inserirNoEditor(ed, html) {
  ed.focus();
  if (!document.execCommand("insertHTML", false, html)) ed.insertAdjacentHTML("beforeend", html);
}
/** Editor da assinatura: colar do Outlook mantém a formatação; imagens coladas ou escolhidas entram no lugar do cursor. */
function ligarEditorAssinatura() {
  const ed = document.getElementById("ecAssEd"); if (!ed) return;
  ed.addEventListener("paste", ev => {
    const cd = ev.clipboardData; if (!cd) return;
    const imgs = [...cd.files || []].filter(f => /^image\//.test(f.type)), html = cd.getData("text/html");
    if (html && limparAssinaturaHtml(html).replace(/<[^>]*>|&nbsp;|\s/g, "")) { ev.preventDefault(); inserirNoEditor(ed, limparAssinaturaHtml(html.replace(/^[\s\S]*<!--StartFragment-->|<!--EndFragment-->[\s\S]*$/g, ""))); return; }
    if (imgs.length) { ev.preventDefault(); Promise.all(imgs.map(f => imagemAssinatura(f))).then(h => inserirNoEditor(ed, h.join(" "))).catch(() => aviso("Não consegui ler a imagem colada.")); }
  });
  const arq = document.getElementById("ecAssImg");
  arq.addEventListener("change", () => {
    const fs = [...arq.files]; arq.value = ""; if (!fs.length) return;
    Promise.all(fs.map(f => imagemAssinatura(f))).then(h => inserirNoEditor(ed, h.join(" "))).catch(() => aviso("Não consegui ler a imagem."));
  });
}
function formatarAssinatura(cmd, v) {
  const ed = document.getElementById("ecAssEd"); if (!ed) return; ed.focus();
  document.execCommand("styleWithCSS", false, cmd !== "fontSize");
  document.execCommand(cmd, false, v);
}
const destinatariosOk = () => {
  const para = listaEmails(val("emPara")), cc = listaEmails(val("emCc"));
  if (!para.length) { aviso("Coloque pelo menos um destinatário em Para."); return null; }
  return { para, cc };
};
function guardarDestinatarios(para, cc) {
  const e = emailCfg();
  if (para.join("; ") !== listaEmails(e.para).join("; ") || cc.join("; ") !== listaEmails(e.cc).join("; "))
    salvarCadastro("config", "config", { email: { ...e, para: para.join("; "), cc: cc.join("; ") } }, "Destinatários guardados para os próximos envios.");
}
// ---- .eml (MIME) com o Excel anexado
const b64Bytes = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/.{76}/g, "$&\r\n"); };
/** Cabeçalho com acento (RFC 2047), em pedaços de até ~45 bytes para não passar de 75 caracteres por palavra. */
function cabecalhoMime(t) {
  if (/^[\x20-\x7e]*$/.test(t)) return t;
  const te = new TextEncoder(), partes = []; let atual = "";
  for (const ch of t) { if (te.encode(atual + ch).length > 45) { partes.push(atual); atual = ""; } atual += ch; }
  if (atual) partes.push(atual);
  return partes.map(p => `=?UTF-8?B?${b64Bytes(te.encode(p)).replace(/\r\n/g, "")}?=`).join("\r\n ");
}
/** Nome com acento numa palavra só (=?UTF-8?B?…?=), como o Outlook grava os anexos. */
const palavraMime = t => /^[\x20-\x7e]*$/.test(t) ? t : `=?UTF-8?B?${b64Bytes(new TextEncoder().encode(t)).replace(/\r\n/g, "")}?=`;
function montarEml({ para, cc, assunto, html, anexo, anexos }) {
  const lista = [anexo, ...(anexos || [])].filter(Boolean);
  const sufixo = Math.random().toString(36).slice(2), B = "----=_VERTICE_" + sufixo, R = "----=_VERTICE_R_" + sufixo, te = new TextEncoder();
  // O Outlook clássico não mostra <img src="data:…">: cada imagem vira uma parte do e-mail referida por cid:.
  const imgs = [];
  html = html.replace(/(<img\b[^>]*?\ssrc=")data:(image\/[\w.+-]+);base64,([^"]+)"/gi, (m, ini, tipo, b64) => {
    const id = `imagem${imgs.length + 1}.${sufixo}@vertice`; imgs.push({ id, tipo, b64: b64.replace(/\s+/g, "") }); return `${ini}cid:${id}"`;
  });
  const corpo = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font:14px Calibri,Arial">${html}</body></html>`;
  const parteHtml = [`Content-Type: text/html; charset="utf-8"`, "Content-Transfer-Encoding: base64", "", b64Bytes(te.encode(corpo)), ""];
  const ext = t => ({ "image/jpeg": "jpg", "image/svg+xml": "svg" })[t] || t.split("/")[1];
  const corpoComImagens = imgs.length ? [`Content-Type: multipart/related; boundary="${R}"; type="text/html"`, "",
    `--${R}`, ...parteHtml,
    ...imgs.flatMap((im, k) => [`--${R}`, `Content-Type: ${im.tipo}; name="imagem${k + 1}.${ext(im.tipo)}"`, "Content-Transfer-Encoding: base64",
      `Content-ID: <${im.id}>`, `Content-Disposition: inline; filename="imagem${k + 1}.${ext(im.tipo)}"`, "", im.b64.replace(/.{76}/g, "$&\r\n"), ""]),
    `--${R}--`, ""] : parteHtml;
  return [
    `To: ${para.join(", ")}`, ...(cc.length ? [`Cc: ${cc.join(", ")}`] : []), `Subject: ${cabecalhoMime(assunto)}`,
    "X-Unsent: 1", "MIME-Version: 1.0", `Content-Type: multipart/mixed; boundary="${B}"`, "",
    `--${B}`, ...corpoComImagens,
    ...lista.flatMap(ax => [`--${B}`, `Content-Type: ${ax.mime || XLSX_MIME}; name="${palavraMime(ax.nome)}"`,
      `Content-Disposition: attachment; filename="${palavraMime(ax.nome)}"; filename*=UTF-8''${encodeURIComponent(ax.nome)}`,
      "Content-Transfer-Encoding: base64", "", b64Bytes(new Uint8Array(ax.dados)), ""]),
    `--${B}--`, ""].join("\r\n");
}
function gerarEmailComAnexo() {
  if (GRAF_EMAIL.gerando) { aviso("Aguarde: os gráficos do e-mail ainda estão sendo gerados."); return false; }
  const d = destinatariosOk(); if (!d) return false;
  const x = gerarExcelProgramacao(); if (!x) return false;
  const html = document.getElementById("emCorpo").innerHTML, assunto = val("emAss");
  const eml = montarEml({ ...d, assunto, html, anexo: x });
  const dia = DIAS[Number(val("emDia"))] || "", p = semanaExportada();
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([eml], { type: "message/rfc822" }));
  a.href = url; a.download = `Avanco_do_dia_${dataBR(addDias(p.inicio, Number(val("emDia")))).replace(/\//g, "-")}_${dia.normalize("NFD").replace(/[̀-ͯ]/g, "")}.eml`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 8000);
  guardarDestinatarios(d.para, d.cc);
  aviso("E-mail gerado com os gráficos e o Excel anexado: ele abre no Outlook pronto para Enviar.");
  return true;
}
/** Sem anexo: mailto (Outlook do computador) ou Outlook na web, com a assinatura do Outlook; o Excel é baixado à parte. */
function abrirEmailSemAnexo() {
  const d = destinatariosOk(); if (!d) return false;
  const e = emailCfg(), ass = val("emAss"), corpo = document.getElementById("emCorpo");
  const sem = corpo.cloneNode(true); sem.querySelector(".vt-assinatura")?.remove();
  const txt = sem.innerText.replace(/\n{3,}/g, "\n\n").trim();
  const LIM = 7000, enc = encodeURIComponent, { para, cc } = d;
  const montar = t => e.destino === "web"
    ? `https://outlook.office.com/mail/deeplink/compose?to=${enc(para.join(";"))}${cc.length ? `&cc=${enc(cc.join(";"))}` : ""}&subject=${enc(ass)}&body=${enc(t)}`
    : `mailto:${para.join(";")}?${cc.length ? `cc=${cc.join(";")}&` : ""}subject=${enc(ass)}&body=${enc(t)}`;
  let url = montar(txt);
  if (url.length > LIM) { const ls = txt.split("\n"); while (ls.length > 5 && montar(ls.join("\n") + "\n(… lista completa no Excel)").length > LIM) ls.splice(ls.length - 3, 1); url = montar(ls.join("\n") + "\n(… lista completa no Excel)"); }
  try { navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([sem.innerHTML], { type: "text/html" }), "text/plain": new Blob([txt], { type: "text/plain" }) })]); } catch (er) {}
  if (e.anexarExcel) baixarExcel();
  if (e.destino === "web") window.open(url, "_blank", "noopener"); else { const a = document.createElement("a"); a.href = url; document.body.appendChild(a); a.click(); a.remove(); }
  guardarDestinatarios(para, cc);
  return true;
}

/** Configurações › E-mail do avanço do dia (só administrador). */
function cartaoEmailCfg() {
  if (!ehGerente()) return "";
  const e = emailCfg(), n = listaEmails(e.para).length, c = listaEmails(e.cc).length;
  return `<div class="cartao bloco"><h3>✉️ E-mail do avanço do dia</h3>
    <p class="mudo" style="margin-top:0">Usado em Programação › Exportar e enviar › Enviar avanço do dia. O e-mail sai pronto para o Outlook, com o Excel completo anexado e a sua assinatura.</p>
    <p style="margin:4px 0">${n ? `<b>${n}</b> destinatário(s)${c ? ` e <b>${c}</b> em cópia` : ""}: ${esc(listaEmails(e.para).join("; "))}${c ? ` <span class="mudo">• Cc: ${esc(listaEmails(e.cc).join("; "))}</span>` : ""}` : `<span class="erro">Nenhum destinatário configurado.</span>`}</p>
    <p class="mudo" style="margin:4px 0">Assunto: ${esc(e.assunto)}${temAssinatura(e) ? "" : " • <b>sem assinatura configurada</b>"}</p>
    <div style="margin-top:12px"><button class="primario" onclick="dialogoEmailCfg()">Configurar e-mail</button></div></div>`;
}
function dialogoEmailCfg() {
  fecharMenus();
  if (!ehGerente()) return aviso("Só o administrador configura o e-mail.");
  const e = emailCfg();
  dialogo("Configurar e-mail do avanço do dia", `
    <label>Para (destinatários, separados por ;)<textarea id="ecPara" rows="2" placeholder="fulano@empresa.com; ciclano@cliente.com">${esc(e.para)}</textarea></label>
    <label>Cc (em cópia, separados por ;)<textarea id="ecCc" rows="2">${esc(e.cc)}</textarea></label>
    <label>Assunto<input id="ecAss" value="${esc(e.assunto)}"></label>
    <label>Primeira frase (depois do "Bom dia" / "Boa tarde")<textarea id="ecAbe" rows="2">${esc(e.abertura)}</textarea></label>
    <label>Frase final<input id="ecFim" value="${esc(e.fechamento)}"></label>
    ${editorAssinaturaHtml(e)}
    <p class="mudo" style="margin:2px 0 8px">Campos automáticos: {data} {dia} {semana} {obra} {contrato}. A saudação sai sozinha: Bom dia até 12h, Boa tarde até 18h, depois Boa noite.</p>
    <label>"Abrir sem anexo" usa<select id="ecDest"><option value="outlook" ${e.destino !== "web" ? "selected" : ""}>Outlook do computador (programa instalado)</option><option value="web" ${e.destino === "web" ? "selected" : ""}>Outlook na web (Office 365 no navegador)</option></select></label>
    <label class="op-imp"><input type="checkbox" id="ecXls" ${e.anexarExcel ? "checked" : ""}> <span>No "Abrir sem anexo", baixar o Excel junto</span></label>
    <p class="mudo" style="margin:8px 0 0">Para abrir sempre no <b>Outlook clássico</b>: no Windows, Configurações › Aplicativos › Aplicativos padrão › procure <b>.eml</b> e escolha Outlook (clássico); faça o mesmo em <b>MAILTO</b>.</p>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const para = listaEmails(val("ecPara")), cc = listaEmails(val("ecCc"));
      const ruins = [...val("ecPara").split(/[;,\s]+/), ...val("ecCc").split(/[;,\s]+/)].filter(x => x.trim() && !listaEmails(x).length);
      if (ruins.length) { aviso("E-mail inválido: " + ruins.join(", ")); return false; }
      salvarCadastro("config", "config", { email: { para: para.join("; "), cc: cc.join("; "), assunto: val("ecAss").trim() || EMAIL_PADRAO.assunto,
        abertura: val("ecAbe").trim(), fechamento: val("ecFim").trim(), ...lerAssinaturaEditor(), destino: val("ecDest"),
        anexarExcel: !!document.getElementById("ecXls")?.checked } }, "E-mail configurado.")
        .then(() => desenhar());
    } }
  ]);
  document.getElementById("dlg")?.classList.add("largo");
  ligarEditorAssinatura();
}
/** Editor da assinatura (barra + área editável), usado no e-mail do avanço e no e-mail da SC. */
function editorAssinaturaHtml(e) {
  return `<div style="font-size:13px;margin:8px 0 4px">Assinatura (igual à do Outlook: copie a sua assinatura no Outlook e cole aqui, ou digite e formate)</div>
    <div class="barra-assinatura" style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-bottom:4px">
      <button type="button" title="Negrito" onmousedown="event.preventDefault()" onclick="formatarAssinatura('bold')"><b>B</b></button>
      <button type="button" title="Itálico" onmousedown="event.preventDefault()" onclick="formatarAssinatura('italic')"><i>I</i></button>
      <label title="Cor do texto selecionado" style="display:inline-flex;align-items:center;gap:4px;margin:0">Cor <input type="color" value="#E87722" style="width:34px;height:26px;padding:0" onchange="formatarAssinatura('foreColor', this.value)"></label>
      ${[["#000000", "Preto"], ["#E87722", "Laranja"], ["#1F3864", "Azul-marinho"], ["#0000FF", "Azul"]].map(([c, n]) => `<button type="button" title="${n}" onmousedown="event.preventDefault()" onclick="formatarAssinatura('foreColor','${c}')" style="width:26px;height:26px;padding:0;background:${c};border-radius:50%;border:1px solid #999"></button>`).join("")}
      <select title="Tamanho do texto selecionado" style="width:auto;margin:0;padding:4px 8px" onchange="formatarAssinatura('fontSize', this.value); this.value=''"><option value="">Tamanho</option><option value="1">Bem pequeno</option><option value="2">Pequeno</option><option value="3">Normal</option><option value="4">Grande</option></select>
      <button type="button" onclick="document.getElementById('ecAssImg').click()">🖼️ Inserir imagem</button>
      <input type="file" id="ecAssImg" accept="image/*" multiple style="display:none">
      <button type="button" title="Tirar a formatação do texto selecionado" onmousedown="event.preventDefault()" onclick="formatarAssinatura('removeFormat')">Limpar formatação</button>
    </div>
    <div id="ecAssEd" contenteditable="true" style="min-height:110px;max-height:260px;overflow:auto;border:1px solid var(--outline,#c4c6d0);border-radius:8px;padding:8px 12px;background:#fff;color:#000;font:13px Calibri,Arial">${limparAssinaturaHtml(e.assinaturaHtml) || esc(e.assinatura || "").replace(/\n/g, "<br>")}</div>
    <p class="mudo" style="margin:4px 0 8px">Logo e QR code: use <b>Inserir imagem</b> (ou cole a imagem com Ctrl+V). Selecione um trecho para mudar cor, negrito ou tamanho.</p>`;
}
/** Lê o editor: HTML limpo (com as imagens) e uma versão em texto, para o cartão e para quem ainda usa a de texto. */
function lerAssinaturaEditor() {
  const ed = document.getElementById("ecAssEd"); if (!ed) return {};
  const html = limparAssinaturaHtml(ed.innerHTML), vazio = !html.replace(/<(?!img)[^>]*>|&nbsp;|\s/gi, "");
  if (html.length > 900000) aviso("A assinatura ficou grande por causa das imagens; prefira imagens menores.");
  return { assinaturaHtml: vazio ? "" : html, assinatura: vazio ? "" : ed.innerText.replace(/\n{2,}/g, "\n").trim() };
}
