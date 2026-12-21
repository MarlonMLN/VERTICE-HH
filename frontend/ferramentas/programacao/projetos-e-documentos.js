// ------------------------------------------------------------------ PDFs de projeto (usados pelo Caderno de Projeto)
// A aba "Projetos" (documentos por disciplina, pastas do tablet, sobrepor/comparar revisões e anotações) foi retirada
// a pedido do MARLON (16/12/2026): fica só o Caderno. Aqui ficam as funções que o Caderno, o visor de marcação e a
// Programação ainda usam: lista de PDFs do tablet e do web, disciplina pela sigla do código, envio e abertura de PDF.
const DISC_DOC_PADRAO = [
  { cod: "ARQ", nome: "Arquitetura", cor: "#8E24AA" }, { cod: "CIV", nome: "Civil", cor: "#8D6E63" },
  { cod: "FUN", nome: "Fundações", cor: "#EF6C00" }, { cod: "EST", nome: "Estrutura", cor: "#C62828" },
  { cod: "CAL", nome: "Caldeiraria", cor: "#6D4C41" }, { cod: "EQP", nome: "Equipamentos", cor: "#D84315" },
  { cod: "MEC", nome: "Mecânica", cor: "#2E7D32" }, { cod: "TUB", nome: "Tubulação", cor: "#00897B" },
  { cod: "HID", nome: "Hidráulica", cor: "#1565C0" }, { cod: "ELE", nome: "Elétrica", cor: "#F9A825" },
  { cod: "INS", nome: "Instrumentação", cor: "#5E35B1" }, { cod: "INC", nome: "Incêndio", cor: "#D32F2F" },
  { cod: "TAP", nome: "Tapamento e cobertura", cor: "#546E7A" }, { cod: "TOP", nome: "Topografia", cor: "#00838F" },
  { cod: "GER", nome: "Geral", cor: "#455A64" }
];
/** Siglas comuns nos códigos de desenho que pertencem a uma das disciplinas. */
const SIGLAS_DOC = { EL: "ELE", ELET: "ELE", ES: "EST", ESTR: "EST", MET: "EST", ME: "MEC", MC: "MEC", TB: "TUB", TU: "TUB", HD: "HID", HI: "HID",
  IN: "INS", INST: "INS", AR: "ARQ", CV: "CIV", FD: "FUN", EQ: "EQP", EQUIP: "EQP", CA: "CAL", PCI: "INC", SPCI: "INC" };

function discsDoc() { const c = cfgConta().docDisciplinas; return Array.isArray(c) && c.length ? c : DISC_DOC_PADRAO; }
const discDocInfo = cod => discsDoc().find(d => d.cod === cod) || { cod: "", nome: "Sem disciplina", cor: "#9A9A9A" };
/** Disciplina do documento: a escolhida pela conta; senão a sigla no código (EST, ELE, EQP1…); senão a disciplina do projeto no tablet. */
function discDoDoc(codigo, discTexto) {
  const ds = discsDoc(), cods = new Set(ds.map(d => d.cod));
  const fixo = (cfgConta().docDisc || {})[normItem(codigo)];
  if (fixo && cods.has(fixo)) return fixo;
  const toks = normItem(codigo).split(/[^A-Z0-9]+/).filter(Boolean);
  for (const t of toks) { const l = t.replace(/\d+$/, ""); if (cods.has(t)) return t; if (l && cods.has(l)) return l; }
  for (const t of toks) { const s = SIGLAS_DOC[t] || SIGLAS_DOC[t.replace(/\d+$/, "")]; if (s && cods.has(s)) return s; }
  const n = normItem(discTexto);
  if (n) { const d = ds.find(d => n === d.cod || n.startsWith(normItem(d.nome).slice(0, 5))); if (d) return d.cod; }
  return "";
}
/** Ordem das revisões: letras (preliminares A, B…) antes dos números (0, 1, 2…). */
function cmpRev(a, b) {
  a = String(a ?? ""); b = String(b ?? "");
  const na = /^\d+$/.test(a), nb = /^\d+$/.test(b);
  if (na && nb) return Number(a) - Number(b);
  if (na !== nb) return na ? 1 : -1;
  return a.localeCompare(b);
}
const rotRev = r => "R" + (/^\d+$/.test(String(r)) ? String(r).padStart(2, "0") : String(r || "0"));
const nomeDocRev = f => `${f.codigo}_${rotRev(f.rev)}`;

/** Todos os PDFs de projeto que a conta enxerga: as revisões importadas no tablet e os enviados pelo web ainda não importados. */
function arquivosDoc() {
  const projs = mapa(T("projetos")), docs = mapa(T("documentos")), dono = ehAdmin() ? estado.tablet : meuId(), l = [];
  T("revisoes").forEach(r => {
    const d = docs[r.documentoId], p = d && projs[d.projetoId]; if (!p) return;
    l.push({ id: "t:" + r.id, chave: "d:" + d.id, codigo: String(p.codigo || "").trim().toUpperCase(), titulo: p.titulo || "", doc: d.titulo || "", discTexto: p.disciplina || "",
      rev: String(r.revisao ?? "0").trim() || "0", nome: r.nomeOriginal || "", data: Number(r.importadoEm) || 0, paginas: r.paginas, sha: r.sha256,
      tamanho: r.tamanhoBytes, fonte: "tablet", dono, arquivado: !!p.arquivado });
  });
  pdfsWebPendentes().forEach(x => l.push({ id: "w:" + x.id, chave: "c:" + codigoDoArquivo(x.nome), codigo: codigoDoArquivo(x.nome), titulo: "", doc: "", discTexto: "", rev: revisaoDoArquivo(x.nome),
    nome: x.nome, data: Date.parse(x.criado_em) || 0, arquivo: x.arquivo, tamanho: x.tamanho, fonte: "web", dono: x.usuario_id }));
  return l;
}
/** Documentos (um por documento do tablet ou por código enviado pelo web) com as revisões da mais nova para a mais antiga. */
function documentosAgrupados() {
  const m = new Map(), docsPorCod = {};
  T("documentos").forEach(d => docsPorCod[d.projetoId] = (docsPorCod[d.projetoId] || 0) + 1);
  const projDoc = mapa(T("documentos"));
  arquivosDoc().forEach(f => {
    const g = m.get(f.chave) || { chave: f.chave, codigo: f.codigo, titulo: "", discTexto: "", revs: [] };
    g.revs.push(f); if (!g.titulo && f.titulo) g.titulo = f.titulo; if (!g.discTexto && f.discTexto) g.discTexto = f.discTexto;
    // Projeto com mais de um documento (desenho, lista de materiais…): o nome do documento vai junto do título.
    const d = projDoc[f.chave.slice(2)]; if (d && docsPorCod[d.projetoId] > 1 && f.doc && !g.doc) { g.doc = f.doc; g.titulo = [g.titulo, f.doc].filter(Boolean).join(" · "); }
    m.set(f.chave, g);
  });
  return [...m.values()].map(g => {
    g.revs.sort((a, b) => cmpRev(b.rev, a.rev) || b.data - a.data);
    g.atual = g.revs[0]; g.disc = discDoDoc(g.codigo, g.discTexto); g.arquivado = g.revs.every(f => f.arquivado);
    return g;
  }).sort((a, b) => a.codigo.localeCompare(b.codigo) || a.titulo.localeCompare(b.titulo));
}

let pdfjsPronto = null;
function carregarPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return pdfjsPronto ||= new Promise((ok, erro) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; ok(pdfjsLib); };
    s.onerror = () => { pdfjsPronto = null; erro(new Error("Não foi possível carregar o leitor de PDF. Confira a internet.")); };
    document.head.appendChild(s);
  });
}
/** Endereço temporário do PDF no servidor: a cópia que o tablet enviou ou o arquivo enviado pelo web. */
async function urlDoArquivo(f) {
  if (DEMO) return pdfDemo(f);
  const tentar = async c => (await sb.storage.from("projetos").createSignedUrl(c, 3600)).data?.signedUrl;
  if (f.fonte === "web") return tentar(f.arquivo);
  const web = (estado.dados?.pdfsWeb || []).find(x => (f.sha && x.sha256 === f.sha) || String(x.nome).toLowerCase() === String(f.nome).toLowerCase());
  return (f.sha && await tentar(`tablet/${f.sha}.pdf`)) || (web ? await tentar(web.arquivo) : null);
}
/** Modo demonstração: desenho de exemplo (planta A3) que muda um pouco a cada revisão, para testar sobrepor e comparar. */
function pdfDemo(f) {
  const k = Math.max(0, "ABCDEFG".indexOf(String(f.rev).toUpperCase())), J = window.jspdf?.jsPDF; if (!J) return null;
  const doc = new J({ orientation: "landscape", unit: "mm", format: "a3" }), W = 420, H = 297;
  const pags = Math.max(1, Math.min(3, f.paginas || 1));
  for (let pg = 1; pg <= pags; pg++) {
    if (pg > 1) doc.addPage();
    doc.setDrawColor(20); doc.setLineWidth(0.7); doc.rect(10, 10, W - 20, H - 20); doc.rect(W - 130, H - 50, 120, 40);
    doc.setFontSize(9); doc.text(`${f.codigo}  REV. ${f.rev}  ·  FOLHA ${pg}/${pags}`, W - 126, H - 40);
    doc.setFontSize(7); doc.text("VÉRTICE · DESENHO DE DEMONSTRAÇÃO", W - 126, H - 33); doc.text((f.titulo || "").slice(0, 60), W - 126, H - 27);
    // Eixos e pilares
    doc.setLineWidth(0.2); doc.setLineDashPattern([4, 2, 1, 2], 0); doc.setDrawColor(120);
    const xs = [40, 110, 180, 250 + (k >= 2 ? 20 : 0), 320 + (k >= 2 ? 20 : 0)], ys = [40, 110, 180];
    xs.forEach(x => doc.line(x, 25, x, 220)); ys.forEach(y => doc.line(25, y, 370, y)); doc.setLineDashPattern([], 0);
    doc.setDrawColor(20); doc.setFillColor(40, 40, 40);
    xs.forEach((x, i) => ys.forEach(y => { const dx = i === 2 && k >= 2 ? 12 : 0; doc.rect(x - 3 + dx, y - 3, 6, 6, "F"); }));
    // Paredes / vigas
    doc.setLineWidth(1.2); doc.rect(40, 40, xs[4] - 40, 140);
    doc.line(110, 40, 110, 180); doc.line(180, 110, xs[4], 110);
    if (k >= 1) { doc.setLineWidth(0.8); doc.line(40, 150, 110, 150); doc.setFontSize(8); doc.text("ESCADA DE ACESSO", 55, 166); for (let i = 0; i < 8; i++) doc.line(45 + i * 8, 152, 45 + i * 8, 178); }
    if (k >= 2) { doc.setLineWidth(1); doc.rect(xs[3] + 10, 45, 50, 40); doc.setFontSize(8); doc.text("SALA TÉCNICA", xs[3] + 18, 67); }
    // Cotas
    doc.setLineWidth(0.2); doc.setFontSize(8); doc.line(40, 200, xs[4], 200); doc.text(k >= 2 ? "26,00 m" : "24,00 m", (40 + xs[4]) / 2 - 8, 197);
    doc.setFontSize(7); ["V1", "V2", "V3"].forEach((v, i) => doc.text(v, 60 + i * 70, 37));
    doc.text(k >= 1 ? "PLACA DE BASE PB-2 (REV.)" : "PLACA DE BASE PB-1", 120, 120);
  }
  return URL.createObjectURL(doc.output("blob"));
}
/** PDFs enviados pelo web que o tablet ainda não importou (não há revisão com o mesmo arquivo nem projeto com o mesmo código). */
function pdfsWebPendentes() {
  const codigos = new Set(T("projetos").map(p => String(p.codigo || "").toUpperCase()));
  const nomes = new Set(T("revisoes").map(r => String(r.nomeOriginal || "").toLowerCase()));
  return (estado.dados?.pdfsWeb || []).filter(x => !nomes.has(String(x.nome).toLowerCase()) && !codigos.has(codigoDoArquivo(x.nome)));
}
function revisaoDoArquivo(nome) {
  const base = String(nome || "").trim().replace(/\.pdf$/i, "").trim(), m = base.match(/[\s_.-]+(?:REV|R)[\s_.-]?([0-9]{1,2}|[A-Z])$/i);
  return m && m.index > 0 ? m[1].toUpperCase() : "0";
}
/** Código do projeto pelo nome do arquivo, como NomeArquivo.codigoERevisao do app (sem extensão e sem _R2/_REV2 no fim). */
function codigoDoArquivo(nome) {
  const base = String(nome || "").trim().replace(/\.pdf$/i, "").trim(), m = base.match(/[\s_.-]+(?:REV|R)[\s_.-]?([0-9]{1,2}|[A-Z])$/i);
  return (m && m.index > 0 ? base.slice(0, m.index).trim() : base).toUpperCase();
}
function dialogoEnviarPdf() {
  const pastas = T("pastas"), pm = mapa(pastas);
  const nomePasta = p => { const c = []; for (let x = p; x; x = pm[x.parentId]) c.unshift(x.nome); return c.join(" › "); };
  dialogo("Adicionar projetos em PDF", `
    <p class="mudo" style="margin-top:0">Escolha um ou mais PDFs do computador. O código do projeto sai do nome do arquivo (ex.: DE-3010-EL-0012_R2.pdf vira o projeto DE-3010-EL-0012, revisão 2), igual à importação do tablet.</p>
    <label>Arquivos PDF<input id="pdfArq" type="file" accept="application/pdf,.pdf" multiple></label>
    <label>Pasta no tablet<select id="pdfPasta"><option value="">Início</option>${pastas.map(p => [p, nomePasta(p)]).sort((a, b) => a[1].localeCompare(b[1])).map(([p, n]) => `<option value="${esc(p.id)}" ${p.id === estado.pasta ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
    <div id="pdfStatus" class="mudo"></div>`, [
    { texto: "Cancelar" },
    { texto: "Enviar", classe: "primario", acao: () => { enviarPdfs(); return false; } }
  ]);
}
async function enviarPdfs() {
  const arqs = [...(document.getElementById("pdfArq")?.files || [])], pasta = val("pdfPasta") || null, st = document.getElementById("pdfStatus");
  if (!arqs.length) { aviso("Escolha pelo menos um PDF."); return; }
  const ruins = arqs.filter(f => !/\.pdf$/i.test(f.name));
  if (ruins.length) { aviso("Só arquivos PDF: " + ruins.map(f => f.name).join(", ")); return; }
  const grandes = arqs.filter(f => f.size > 50 * 1048576);
  if (grandes.length) { aviso("Arquivo acima de 50 MB: " + grandes.map(f => f.name).join(", ")); return; }
  const botoes = document.querySelectorAll("#dlg .dlg-botoes button"); botoes.forEach(b => b.disabled = true);
  let ok = 0;
  try {
    for (const [k, f] of arqs.entries()) {
      st.textContent = `Enviando ${k + 1} de ${arqs.length}: ${f.name}…`;
      const caminho = `${novoId()}.pdf`;
      const up = await sb.storage.from("projetos").upload(caminho, f, { contentType: "application/pdf", upsert: false });
      if (up.error) throw up.error;
      const { error } = await sb.from("projetos_web").insert({ arquivo: caminho, nome: f.name, pasta_id: pasta, tamanho: f.size, usuario_id: estado.perfil?.id });
      if (error) throw error;
      (estado.dados.pdfsWeb = estado.dados.pdfsWeb || []).unshift({ id: novoId(), arquivo: caminho, nome: f.name, pasta_id: pasta, tamanho: f.size, usuario_id: estado.perfil?.id, criado_em: new Date().toISOString() });
      ok++;
    }
    document.getElementById("dlg").close();
    aviso(`${ok} PDF(s) enviado(s). Já aparecem no Caderno de Projeto; o tablet recebe em até 1 minuto com o app aberto.`);
    carregar(true);
  } catch (e) {
    const m = e.message || String(e), falta = /projetos_web|bucket|not found|does not exist|schema cache/i.test(m);
    st.textContent = "";
    aviso(falta ? "Falta atualizar o banco: rode o arquivo projetos-web.sql no SQL Editor do Supabase (projeto mfjfitzmjfvqwqsiglmw)." : (ok ? `${ok} enviado(s); depois deu erro: ` : "") + traduzir(m));
    botoes.forEach(b => b.disabled = false);
    if (ok) desenhar();
  }
}
/** PDF importado no tablet: ele envia uma cópia para o servidor (pasta tablet/, nome = sha256 do arquivo). */
async function abrirPdfTablet(sha) {
  const web = (estado.dados?.pdfsWeb || []).find(x => x.sha256 === sha);
  const janela = window.open("", "_blank");
  const tentar = async c => (await sb.storage.from("projetos").createSignedUrl(c, 3600)).data?.signedUrl;
  const url = await tentar(`tablet/${sha}.pdf`) || (web ? await tentar(web.arquivo) : null);
  if (!url) { janela?.close(); aviso("O tablet ainda não enviou este PDF ao servidor. Ele envia na próxima sincronização (a cada minuto com o app aberto)."); return; }
  if (janela) janela.location = url; else window.location = url;
}
async function excluirPdfWeb(id) {
  const x = (estado.dados?.pdfsWeb || []).find(p => p.id === id); if (!x) return;
  if (!confirm(`Excluir ${x.nome}? Tablets que ainda não baixaram não vão receber.`)) return;
  const { error } = await sb.from("projetos_web").delete().eq("id", id);
  if (error) { aviso(traduzir(error.message)); return; }
  await sb.storage.from("projetos").remove([x.arquivo]);
  estado.dados.pdfsWeb = estado.dados.pdfsWeb.filter(p => p.id !== id);
  desenhar(); aviso("PDF excluído.");
}
function dialogoProjeto(id) {
  const p = mapa(T("projetos"))[id]; if (!p) return;
  const docs = T("documentos").filter(d => d.projetoId === id).sort((a, b) => (b.principal || 0) - (a.principal || 0) || a.titulo.localeCompare(b.titulo));
  const revs = T("revisoes"), pags = paginasDoProjeto(p.codigo);
  const atv = atividadesTablet().filter(a => a.projetoId === id);
  leitura(`${p.codigo} · ${p.titulo}`, `
    <div class="mudo" style="margin-bottom:8px">${esc([p.disciplina, p.area, p.contrato && "Contrato " + p.contrato, "Revisão atual " + (p.revisaoAtual || "—")].filter(Boolean).join("  •  "))}</div>
    ${p.descricao ? `<p>${esc(p.descricao)}</p>` : ""}
    <div class="secao">Documentos e revisões</div>
    ${docs.length ? docs.map(d => `<div class="doc-l"><b>${esc(d.titulo)}</b>${d.principal ? ` <span class="etiqueta">Principal</span>` : ""}
      ${revs.filter(r => r.documentoId === d.id).sort((a, b) => b.importadoEm - a.importadoEm).map(r => `<div class="rev-l"><span class="etiqueta ${r.vigente ? "ok" : ""}">Rev. ${esc(r.revisao)}${r.vigente ? " · vigente" : ""}</span>
        <span>${esc(r.nomeOriginal)}</span><span class="mudo">${r.paginas} pág. · ${num((r.tamanhoBytes || 0) / 1048576, 1)} MB · ${dataHoraMs(r.importadoEm)}</span>${r.sha256 ? ` <button class="link" onclick="abrirPdfTablet('${esc(r.sha256)}')">Abrir PDF</button>` : ""}</div>`).join("") || `<div class="mudo">Sem PDF importado.</div>`}</div>`).join("") : `<p class="mudo">Nenhum documento neste projeto.</p>`}
    <div class="secao">Atividades deste projeto (${atv.length})</div>
    ${atv.length ? atv.map(a => `<div class="rev-l"><b>${esc(a.codigo)}</b><span>${esc(a.descricao)}</span>${chipStatus(a.status)}</div>`).join("") : `<p class="mudo">Nenhuma.</p>`}
    ${pags.length ? `<div class="secao">Páginas (${pags.length}) · toque para abrir com zoom</div><div class="miniaturas">${pags.map((x, k) => `<button onclick="abrirVisor(paginasDoProjeto('${esc(p.codigo)}'), ${k})"><img loading="lazy" src="${estado.dados.urls[x.imagem]}" alt=""><span>${esc(x.documento || "")} · Rev. ${esc(x.revisao)} · pág. ${x.pagina}</span></button>`).join("")}</div>` : ""}
    <p class="mudo" style="margin-top:12px">${pags.length ? "" : "Nenhuma página deste projeto no servidor ainda. "}No web aparecem as páginas que foram abertas e anotadas no tablet e sincronizadas.</p>`,
    [["Fechar", "primario", () => true]]);
}

/** Janela só de leitura (projeto, nota, relatório). */
function leitura(titulo, corpo, largo = false) {
  const dlg = document.getElementById("dlg");
  dlg.classList.toggle("largo", largo);
  dlg.addEventListener("close", () => dlg.classList.remove("largo"), { once: true });
  dialogo(esc(titulo), corpo, [{ texto: "Fechar", classe: "primario" }]);
}
