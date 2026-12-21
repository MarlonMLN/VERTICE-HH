// ------------------------------------------------------------------ Arquivos, bibliotecas e histórico (Qualidade e Relatórios)
/**
 * Peças comuns aos módulos integrados (pedido do MARLON, 22/11/2026):
 * - carregarLib(): bibliotecas grandes (Word, PowerPoint, leitura de DOCX) só são baixadas quando alguém usa.
 * - abrirArquivo(): visualizador de PDF, DOCX e imagens dentro do sistema (DOC antigo: só baixar).
 * - historicoDe(): versões anteriores de um registro, guardadas pelo banco (tabela historico_registros).
 * - baixarBlob(), tamArquivo(), extArquivo(), lerDataUrl(): utilidades de arquivo.
 */
const LIBS_EXTRAS = {
  jszip: { url: "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js", pronta: () => window.JSZip },
  // A biblioteca de Word e a de visualizar DOCX usam o mesmo nome global (docx): cada uma é guardada num nome próprio.
  docx: { url: "https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js", pronta: () => window.DOCXLIB, guardar: () => { window.DOCXLIB = window.docx; } },
  docxPreview: { url: "https://cdn.jsdelivr.net/npm/docx-preview@0.3.2/dist/docx-preview.min.js", antes: ["jszip"], pronta: () => window.DOCXPREVIEW,
    guardar: () => { window.DOCXPREVIEW = window.docx; if (window.DOCXLIB) window.docx = window.DOCXLIB; } },
  mammoth: { url: "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js", pronta: () => window.mammoth },
  pptx: { url: "https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js", pronta: () => window.PptxGenJS }
};
const LIBS_CARREGANDO = {};
function carregarLib(k) {
  const L = LIBS_EXTRAS[k];
  if (L.pronta()) return Promise.resolve(L.pronta());
  return LIBS_CARREGANDO[k] ||= (async () => {
    for (const a of L.antes || []) await carregarLib(a);
    await new Promise((ok, erro) => {
      const s = document.createElement("script"); s.src = L.url;
      s.onload = () => { try { L.guardar?.(); } catch (e) {} ok(); };
      s.onerror = () => { delete LIBS_CARREGANDO[k]; erro(new Error("Não foi possível carregar um componente do sistema. Confira a internet e tente de novo.")); };
      document.head.appendChild(s);
    });
    if (!L.pronta()) { delete LIBS_CARREGANDO[k]; throw new Error("Componente do sistema não carregou. Tente de novo."); }
    return L.pronta();
  })();
}

const extArquivo = nome => (/\.([a-z0-9]{2,5})$/i.exec(String(nome || ""))?.[1] || "").toLowerCase();
const tamArquivo = n => !n ? "" : n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(0) + " KB" : (n / 1048576).toFixed(1).replace(".", ",") + " MB";
const MIME_EXT = { pdf: "application/pdf", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
const mimeDe = (nome, tipo) => tipo || MIME_EXT[extArquivo(nome)] || "application/octet-stream";
function baixarBlob(blob, nome) {
  const u = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}
function lerDataUrl(arquivo) {
  return new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => erro(r.error); r.readAsDataURL(arquivo); });
}
/** Escolher arquivos do computador (devolve a lista, vazia se a pessoa cancelar). */
function escolherArquivos(aceita, varios = false) {
  return new Promise(ok => {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = aceita; inp.multiple = varios;
    inp.onchange = () => ok([...inp.files]); inp.click();
  });
}
const agoraIso = () => new Date().toISOString();
const quemSou = () => estado.perfil?.nome || estado.perfil?.email || "";

/**
 * Visualizador de arquivos: PDF (leitor do navegador), DOCX (desenhado na tela), imagens. DOC antigo e outros formatos
 * não abrem no navegador: aparece o botão de baixar.
 * [obter] devolve o Blob do arquivo (só é chamado quando precisa).
 */
async function abrirArquivo(titulo, nome, mime, obter) {
  let dlg = document.getElementById("arqv");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "arqv"; dlg.className = "arqv"; document.body.appendChild(dlg); dlg.addEventListener("close", () => { if (dlg.dataset.url) URL.revokeObjectURL(dlg.dataset.url); dlg.dataset.url = ""; }); }
  const ext = extArquivo(nome);
  dlg.innerHTML = `<div class="arqv-topo"><b class="arqv-nome" title="${esc(titulo)}">${esc(titulo)}</b><span class="espaco"></span>
    <button class="bt-sec" id="arqvBaixar">⬇️ Baixar</button><button class="primario" onclick="document.getElementById('arqv').close()">Fechar</button></div>
    <div class="arqv-area" id="arqvArea"><div class="vazio">Abrindo…</div></div>`;
  if (!dlg.open) dlg.showModal();
  const area = dlg.querySelector("#arqvArea");
  let blob = null;
  const pegar = async () => blob ||= await obter();
  dlg.querySelector("#arqvBaixar").onclick = async () => { try { baixarBlob(await pegar(), nome); } catch (e) { aviso(e.message || String(e)); } };
  try {
    if (ext === "doc") { area.innerHTML = `<div class="estado-vazio"><b>Arquivo do Word antigo (.doc)</b><span>O navegador não mostra arquivos .doc. Baixe para abrir no Word, ou envie uma versão em DOCX ou PDF para visualizar aqui.</span></div>`; return; }
    const b = await pegar();
    if (ext === "pdf" || /pdf/.test(mime)) { const u = URL.createObjectURL(new Blob([b], { type: "application/pdf" })); dlg.dataset.url = u; area.innerHTML = `<iframe class="arqv-pdf" src="${u}" title="${esc(nome)}"></iframe>`; }
    else if (/^image\//.test(mime) || ["png", "jpg", "jpeg", "webp"].includes(ext)) { const u = URL.createObjectURL(b); dlg.dataset.url = u; area.innerHTML = `<img class="arqv-img" src="${u}" alt="${esc(nome)}">`; }
    else if (ext === "docx") { const lib = await carregarLib("docxPreview"); area.innerHTML = `<div class="arqv-docx"></div>`; await lib.renderAsync(b, area.firstChild, null, { inWrapper: true, ignoreLastRenderedPageBreak: true }); }
    else area.innerHTML = `<div class="estado-vazio"><b>Formato sem visualização</b><span>Use o botão Baixar para abrir o arquivo.</span></div>`;
  } catch (e) { area.innerHTML = `<div class="cartao erro">${esc(e.message || String(e))}</div>`; }
}

/** Alterações guardadas pelo banco para um registro (mais nova primeiro). Sem a tabela, devolve lista vazia. */
async function historicoDe(tabela, id) {
  if (DEMO) return [];
  try {
    const { data, error } = await sb.from("historico_registros").select("*").eq("tabela", tabela).eq("registro_id", id).order("em", { ascending: false }).limit(200);
    if (error) throw error; return data || [];
  } catch (e) { return null; }
}
