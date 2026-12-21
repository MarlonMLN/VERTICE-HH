// ------------------------------------------------------------------ Central de Relatórios: modelos da empresa
/**
 * Modelo = identidade visual aplicada às lâminas: cores (principal, destaque e texto), fonte, logotipo, cabeçalho
 * (faixa colorida ou linha), rodapé, numeração e orientação padrão. Registro "mod:<uuid>" em rel_itens.
 * Importar: lê do PPTX/POTX ou DOCX/DOTX da empresa as cores e fontes do tema, a orientação da folha, o logotipo
 * (primeira imagem do slide mestre ou do cabeçalho do Word) e os textos do cabeçalho e do rodapé do Word. O arquivo
 * original fica guardado no modelo, para consulta e para ajustes finos quando o modelo oficial chegar.
 * O "Padrão VÉRTICE" é o modelo embutido (não se apaga). Um modelo pode ser marcado como padrão da empresa.
 */
function telaRlModelos() {
  rlCarregar();
  const t = { titulo: "Modelos de relatório", sub: "Identidade visual da empresa aplicada às lâminas, à apresentação e às exportações" };
  if (!estado.rl) return { ...t, html: `<div class="vazio">Carregando…</div>` };
  const pode = rlPode(), lix = !!estado.rlModLixeira, mods = lix ? rlItens().filter(x => x.tipo === "modelo" && x.excluido_em) : rlTipo("modelo");
  const temPadrao = mods.some(m => m.dados.padrao);
  const cartao = (id, md, embutido) => { const ij = esc(id || ""), dd = { titulo: "Título do relatório", orient: md.orient || "l", modeloId: id || "", laminas: [] };
    const L = rlNovaLamina("titulo-texto", dd); dd.laminas = [L];
    return `<div class="rl-card ${md.orient === "p" ? "retrato" : ""}">
      <div class="rl-card-mini rl-mod-mini">${rlMiniaturaModelo(md, dd, L, md.orient === "p" ? 116 : 232)}</div>
      <div class="rl-card-info"><b>${esc(md.nome || "(sem nome)")}</b>
        <small>${md.orient === "p" ? "Retrato" : "Paisagem"} · ${esc(md.fonte || "Arial")} · ${md.cabEstilo === "linha" ? "cabeçalho em linha" : "cabeçalho em faixa"}</small>
        <small>${embutido ? "Modelo embutido do sistema" : md.importadoDe ? "Importado de " + esc(md.importadoDe) : "Criado no sistema"}${md.criadoPor ? " · " + esc(md.criadoPor) : ""}</small>
        <span class="rl-cores">${["primaria", "secundaria", "texto"].map(k => `<i style="background:${esc(md[k])}" title="${esc(md[k])}"></i>`).join("")}</span>
        ${(embutido ? !temPadrao : md.padrao) ? `<span class="rl-card-st ok">Padrão da empresa</span>` : ""}</div>
      <div class="rl-card-bts">${lix ? `${pode ? `<button class="bt-sec" onclick="rlRestaurar('${ij}')">↩️ Restaurar</button>` : ""}${ehGerente() ? `<button class="bt-sec perigo" onclick="rlApagarDeVez('${ij}')">Apagar de vez</button>` : ""}`
        : `${pode ? `<button class="bt-sec" onclick="dialogoRlNovo('geral',null,'','${ij}')">＋ Relatório</button>` : ""}
        ${pode && !embutido ? `<button class="bt-ic" title="Editar" onclick="dialogoRlModelo('${ij}')">✏️</button>` : ""}
        ${pode ? `<button class="bt-ic" title="Duplicar" onclick="rlDuplicarModelo('${ij}')">⧉</button>` : ""}
        ${pode && !(embutido ? !temPadrao : md.padrao) ? `<button class="bt-ic" title="Usar como padrão da empresa" onclick="rlModeloPadrao('${ij}')">★</button>` : ""}
        ${md.arquivo ? `<button class="bt-ic" title="Baixar o arquivo original (${esc(md.arquivo.nome)})" onclick="rlBaixarOriginal('${ij}')">⬇️</button>` : ""}
        ${pode && !embutido ? `<button class="bt-ic" title="Histórico" onclick="rlHistorico('${ij}')">🕘</button><button class="bt-ic" title="Mandar para a lixeira" onclick="rlParaLixeira('${ij}')">🗑️</button>` : ""}`}</div></div>`; };
  const aviso_ = !rlTipo("modelo").length && !lix ? `<div class="cartao rl-mod-aviso"><b>Modelo da empresa</b><span>Ainda não há modelo da empresa. Os relatórios usam o Padrão VÉRTICE até você importar o arquivo
    da empresa (PowerPoint .pptx/.potx ou Word .docx/.dotx): o sistema lê as cores, as fontes, o logotipo e a orientação, e guarda o arquivo original junto do modelo.</span>
    ${pode ? `<button class="primario" onclick="rlImportarModelo()">⬆️ Importar modelo da empresa</button>` : ""}</div>` : "";
  const filtros = `<div class="wla-filtros cartao"><button class="bt-sec ${lix ? "ativo" : ""}" onclick="estado.rlModLixeira=!estado.rlModLixeira;desenhar()">🗑️ Lixeira (${rlItens().filter(x => x.tipo === "modelo" && x.excluido_em).length})</button>
    <span class="mudo">${mods.length + (lix ? 0 : 1)} modelo(s). Trocar o modelo de um relatório muda todas as lâminas dele na hora.</span></div>`;
  return { ...t, acoes: pode ? `<button class="bt-sec" onclick="dialogoRlModelo()">＋ Novo modelo</button><button class="primario" onclick="rlImportarModelo()">⬆️ Importar PPTX ou DOCX</button>` : "",
    html: rlAvisoBanco() + aviso_ + filtros + `<div class="rl-galeria">${lix ? "" : cartao("", RL_PADRAO, true)}${mods.map(m => cartao(m.id, { ...RL_PADRAO, ...m.dados })).join("")}</div>` };
}
/** Miniatura de um modelo ainda não salvo (ou salvo): desenha com as cores passadas. */
function rlMiniaturaModelo(md, dd, L, larg = 232) {
  return rlMiniatura(dd, L, 0, larg, { ...RL_PADRAO, ...md }, true);
}
async function rlModeloPadrao(id) {
  const regs = rlTipo("modelo").filter(m => m.dados.padrao || m.id === id).map(m => ({ ...m, dados: { ...m.dados, padrao: m.id === id } }));
  if (!regs.length && !id) return aviso("O Padrão VÉRTICE já é o padrão.");
  if (await gravarRl(regs)) aviso(id ? "Modelo definido como padrão da empresa. Relatórios novos já começam com ele." : "O Padrão VÉRTICE voltou a ser o padrão.");
}
async function rlDuplicarModelo(id) {
  const md = id ? { ...rlReg(id).dados } : { ...RL_PADRAO };
  md.nome = (md.nome || "Modelo") + " (cópia)"; md.padrao = false; md.criadoPor = quemSou(); md.criadoEm = agoraIso();
  if (await gravarRl([{ id: "mod:" + crypto.randomUUID(), tipo: "modelo", dados: md }])) aviso("Cópia do modelo criada.");
}
async function rlBaixarOriginal(id) {
  const a = rlReg(id)?.dados.arquivo; if (!a) return;
  try { baixarBlob(await rlBaixarArquivo(a.arquivo), a.nome); } catch (e) { aviso(e.message); }
}

// ---- Criar e editar
function dialogoRlModelo(id, pre) {
  if (!rlPode()) return;
  const x = id ? rlReg(id) : null, md = estado.rlModEd = { ...RL_PADRAO, nome: "", padrao: false, ...(x?.dados || {}), ...(pre || {}), _id: id };
  const fontes = [...new Set([...RL_FONTES, md.fonte].filter(Boolean))];
  const cor = (k, rot) => `<label>${rot}<input type="color" value="${esc(md[k])}" oninput="estado.rlModEd.${k}=this.value;rlModPrevia()"></label>`;
  dialogo(x ? "Editar modelo" : "Novo modelo", `<div class="rl-mod-form"><div>
      <label>Nome *<input id="rlm_nome" value="${esc(md.nome)}" placeholder="Ex.: Modelo oficial da empresa" oninput="estado.rlModEd.nome=this.value"></label>
      <div class="tres">${cor("primaria", "Cor principal")}${cor("secundaria", "Cor de destaque")}${cor("texto", "Cor do texto")}</div>
      <div class="duas"><label>Fonte<select onchange="estado.rlModEd.fonte=this.value;rlModPrevia()">${fontes.map(f => `<option ${f === md.fonte ? "selected" : ""}>${esc(f)}</option>`).join("")}</select></label>
      <label>Orientação padrão<select onchange="estado.rlModEd.orient=this.value;rlModPrevia()"><option value="l" ${md.orient !== "p" ? "selected" : ""}>Paisagem</option><option value="p" ${md.orient === "p" ? "selected" : ""}>Retrato</option></select></label></div>
      <div class="duas"><label>Cabeçalho<select onchange="estado.rlModEd.cabEstilo=this.value;rlModPrevia()"><option value="faixa" ${md.cabEstilo !== "linha" ? "selected" : ""}>Faixa na cor principal</option><option value="linha" ${md.cabEstilo === "linha" ? "selected" : ""}>Fundo branco com linha</option></select></label>
      <label class="rl-p-ch"><input type="checkbox" ${md.numeracao ? "checked" : ""} onchange="estado.rlModEd.numeracao=this.checked;rlModPrevia()"> Numerar as lâminas</label></div>
      <label>Texto do cabeçalho<input value="${esc(md.cabecalho || "")}" placeholder="Vazio = título do relatório" oninput="estado.rlModEd.cabecalho=this.value;rlModPrevia()"></label>
      <label>Texto do rodapé<input value="${esc(md.rodape || "")}" placeholder="${esc(rlObra() ? "Vazio = " + rlObra() : "Ex.: nome da empresa · obra")}" oninput="estado.rlModEd.rodape=this.value;rlModPrevia()"></label>
      <div class="rl-p-linha"><button class="bt-sec" onclick="rlModLogo()">🏷️ ${md.logo ? "Trocar logotipo" : "Enviar logotipo"}</button>${md.logo ? `<button class="bt-sec" onclick="estado.rlModEd.logo='';rlModPrevia()">Tirar logotipo</button>` : ""}</div>
      ${md.arquivo ? `<p class="mudo">Arquivo original guardado: ${esc(md.arquivo.nome)} (${tamArquivo(md.arquivo.tam)}).</p>` : ""}
      <p class="erro-campo" id="rlm_erro"></p></div>
    <div><b class="mudo">Prévia</b><div id="rlmPrev"></div></div></div>`,
    [{ texto: "Cancelar" }, { texto: "Salvar modelo", classe: "primario", acao: () => { rlSalvarModelo(id); return false; } }]);
  document.getElementById("dlg").classList.add("largo"); rlModPrevia();
}
function rlModPrevia() {
  const box = document.getElementById("rlmPrev"), md = estado.rlModEd; if (!box || !md) return;
  const dd = { titulo: "Título do relatório", orient: md.orient || "l", laminas: [] }, L1 = rlNovaLamina("titulo-texto", dd), L0 = rlNovaLamina("capa", dd);
  dd.laminas = [L0, L1];
  box.innerHTML = rlMiniaturaModelo(md, dd, L0, 300) + rlMiniaturaModelo(md, dd, L1, 300);
}
async function rlModLogo() {
  const [f] = await escolherArquivos("image/png,image/jpeg,image/webp,image/svg+xml"); if (!f) return;
  try { Object.assign(estado.rlModEd, await rlLogoPng(f)); dialogoRlModeloRedesenhar(); } catch (e) { aviso("Não foi possível ler a imagem."); }
}
function dialogoRlModeloRedesenhar() { const md = estado.rlModEd, id = md._id; dialogoRlModelo(id, md); }
/** Logotipo como PNG de no máximo 600 px (fica dentro do registro do modelo, sem depender da pasta de arquivos). */
async function rlLogoPng(blob) {
  const u = URL.createObjectURL(blob); try {
    const img = await rlCarregarImagem(u), w = img.naturalWidth || 300, h = img.naturalHeight || 150, k = Math.min(1, 600 / Math.max(w, h));
    const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return { logo: c.toDataURL("image/png"), logoW: c.width, logoH: c.height };
  } finally { URL.revokeObjectURL(u); }
}
async function rlSalvarModelo(id) {
  const md = { ...estado.rlModEd }, e = document.getElementById("rlm_erro"); delete md._id;
  md.nome = (md.nome || "").trim(); if (!md.nome) { e.textContent = "Dê um nome ao modelo."; return; }
  if (rlTipo("modelo").some(m => m.id !== id && normItem(m.dados.nome) === normItem(md.nome)) || normItem(md.nome) === normItem(RL_PADRAO.nome)) { e.textContent = "Já existe um modelo com este nome."; return; }
  const x = id ? rlReg(id) : null;
  if (!x) { md.criadoPor = quemSou(); md.criadoEm = agoraIso(); } else md.editadoPor = quemSou();
  if (await gravarRl([{ id: x?.id || "mod:" + crypto.randomUUID(), tipo: "modelo", dados: md, ...(x ? { excluido_em: x.excluido_em } : {}) }])) { document.getElementById("dlg").close(); aviso("Modelo salvo."); }
}

// ---- Importar PPTX / DOCX da empresa
async function rlImportarModelo() {
  if (!rlPode()) return;
  const [f] = await escolherArquivos(".pptx,.potx,.docx,.dotx"); if (!f) return;
  const ext = extArquivo(f.name); if (!["pptx", "potx", "docx", "dotx"].includes(ext)) return aviso("Envie um arquivo do PowerPoint (.pptx, .potx) ou do Word (.docx, .dotx).");
  aviso("Lendo o modelo…");
  try {
    const lido = await rlLerModelo(f, ext);
    const arq = await rlEnviarArquivo(f, "modelos");
    const md = { ...RL_PADRAO, ...lido, nome: f.name.replace(/\.[^.]+$/, ""), importadoDe: f.name, arquivo: arq };
    dialogoRlModelo(null, md);
    aviso(`Lido: cores ${[lido.primaria, lido.secundaria].filter(Boolean).join(" e ") || "do tema"}, fonte ${lido.fonte || "padrão"}${lido.logo ? ", logotipo" : ""}. Confira e salve.`);
  } catch (e) { console.error(e); aviso("Não foi possível ler o modelo: " + (e.message || e)); }
}
async function rlLerModelo(f, ext) {
  const Z = await carregarLib("jszip"), zip = await Z.loadAsync(f), word = ext === "docx" || ext === "dotx", out = {};
  const ler = async n => { const a = zip.file(n); return a ? new DOMParser().parseFromString(await a.async("string"), "application/xml") : null; };
  const tag = (doc, n) => doc ? [...doc.getElementsByTagName(n)] : [];
  // Tema: cores e fontes
  const temaNome = Object.keys(zip.files).find(n => /(ppt|word)\/theme\/theme1\.xml$/.test(n)) || Object.keys(zip.files).find(n => /theme\/theme\d*\.xml$/.test(n));
  const tema = temaNome ? await ler(temaNome) : null;
  const cor = n => { const el = tag(tema, "a:" + n)[0]; if (!el) return ""; const s = tag(el, "a:srgbClr")[0]; if (s) return "#" + s.getAttribute("val"); const y = tag(el, "a:sysClr")[0]; return y ? "#" + (y.getAttribute("lastClr") || "000000") : ""; };
  const dk2 = cor("dk2"), a1 = cor("accent1"), dk1 = cor("dk1");
  // Escuro do tema como cor principal; se for quase branco, usa o destaque 1.
  if (dk2 && !rlClaro(dk2)) { out.primaria = dk2; if (a1) out.secundaria = a1; } else if (a1) { out.primaria = a1; const a2 = cor("accent2"); if (a2) out.secundaria = a2; }
  if (dk1 && !rlClaro(dk1)) out.texto = dk1;
  const fonte = n => tag(tag(tema, "a:" + n)[0], "a:latin")[0]?.getAttribute("typeface") || "";
  out.fonte = fonte("minorFont") || fonte("majorFont") || undefined;
  if (!out.fonte || /^\+/.test(out.fonte)) delete out.fonte;
  // Orientação
  if (word) { const doc = await ler("word/document.xml"), pg = tag(doc, "w:pgSz").pop();
    if (pg) out.orient = pg.getAttribute("w:orient") === "landscape" || Number(pg.getAttribute("w:w")) > Number(pg.getAttribute("w:h")) ? "l" : "p"; }
  else { const pr = await ler("ppt/presentation.xml"), sz = tag(pr, "p:sldSz")[0]; if (sz) out.orient = Number(sz.getAttribute("cy")) > Number(sz.getAttribute("cx")) ? "p" : "l"; }
  // Logotipo: primeira imagem do mestre/layouts (PowerPoint) ou do cabeçalho (Word)
  const pastas = word ? Object.keys(zip.files).filter(n => /^word\/_rels\/header\d*\.xml\.rels$/.test(n)).sort().concat(["word/_rels/document.xml.rels"])
    : ["ppt/slideMasters/_rels/slideMaster1.xml.rels", ...Object.keys(zip.files).filter(n => /^ppt\/slideLayouts\/_rels\/slideLayout\d+\.xml\.rels$/.test(n)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/))), "ppt/slides/_rels/slide1.xml.rels"];
  for (const r of pastas) {
    const rel = await ler(r); if (!rel) continue;
    const alvo = tag(rel, "Relationship").map(x => ({ tipo: x.getAttribute("Type") || "", t: x.getAttribute("Target") || "" })).find(x => /\/image$/.test(x.tipo) && /\.(png|jpe?g|gif|webp)$/i.test(x.t));
    if (!alvo) continue;
    const base = r.replace(/_rels\/[^/]+$/, ""), caminho = alvo.t.startsWith("/") ? alvo.t.slice(1) : new URL(alvo.t, "http://x/" + base).pathname.slice(1);
    const a = zip.file(caminho); if (!a) continue;
    try { Object.assign(out, await rlLogoPng(new Blob([await a.async("uint8array")], { type: mimeDe(caminho) }))); break; } catch (e) {}
  }
  // Word: textos do cabeçalho e do rodapé
  if (word) {
    const texto = async n => { const d = await ler(n); return tag(d, "w:p").map(p => tag(p, "w:t").map(t => t.textContent).join("")).filter(s => s.trim()).join(" · ").trim(); };
    const cab = Object.keys(zip.files).filter(n => /^word\/header\d*\.xml$/.test(n)).sort(), rod = Object.keys(zip.files).filter(n => /^word\/footer\d*\.xml$/.test(n)).sort();
    for (const n of cab) { const t = await texto(n); if (t) { out.cabecalho = t.slice(0, 120); break; } }
    for (const n of rod) { const t = (await texto(n)).replace(/\b(PAGE|NUMPAGES)\b/g, "").replace(/(Página|Page)\s*(de|of)?\s*$/i, "").trim(); if (t) { out.rodape = t.slice(0, 160); break; } }
  }
  Object.keys(out).forEach(k => out[k] === undefined && delete out[k]);
  return out;
}
