// ------------------------------------------------------------------ Mapa de Suprimentos › Notas fiscais (pedido do MARLON, 19/11/2026)
// Pastas criadas pelo usuário (com subpastas) para guardar os arquivos das NFs (PDF, XML ou imagem). O nº da NF é lido
// do XML (<nNF>), da chave de 44 dígitos ou do nome do arquivo, e pode ser corrigido. No Mapa e em Recebimentos, clicar
// no número da NF abre o arquivo para consulta.
// Registros no sup_itens: "nfp" (pasta: nome, pai) e "nfa" (arquivo: pasta, nf, arquivo, nome, mime, tam, em, por,
// fornecedor, emissao). O arquivo fica no bucket privado "suprimentos", em nf/<id>.<ext>.
const NF_BUCKET = "suprimentos";
const NF_DEMO_URL = new Map(); // modo demonstração: arquivos enviados ficam só na memória do navegador
const nfNorm = n => String(n ?? "").replace(/\D/g, "").replace(/^0+/, "");
const nfPastas = () => supTipo("nfp").sort((a, b) => String(a.dados.nome).localeCompare(String(b.dados.nome), "pt-BR", { numeric: true }));
const nfArquivos = () => supTipo("nfa");
const nfsDoNumero = n => { const k = nfNorm(n); return k ? nfArquivos().filter(a => nfNorm(a.dados.nf) === k) : []; };
const nfTam = b => b >= 1048576 ? num(b / 1048576, 1) + " MB" : num(Math.max(1, b / 1024), 0) + " KB";
const nfTipoTxt = a => /xml/i.test(a.dados.mime || a.dados.nome) ? "XML" : /pdf/i.test(a.dados.mime || a.dados.nome) ? "PDF" : "Imagem";
/** Caminho da pasta (Raiz › Elétrica › Novembro). */
function nfCaminho(id) {
  const l = []; let p = supReg(id), g = 0;
  while (p && g++ < 20) { l.unshift(p); p = supReg(p.dados.pai); }
  return l;
}
/** Pasta e todas as de dentro dela. */
function nfDescendentes(id) {
  const fil = nfPastas(), out = new Set([id]); let mudou = true;
  while (mudou) { mudou = false; fil.forEach(p => { if (out.has(p.dados.pai) && !out.has(p.id)) { out.add(p.id); mudou = true; } }); }
  return out;
}

function telaSupNf() {
  const ed = supEscreve(), f = estado.nfF || {}, q = normItem(f.q || ""), atual = estado.nfPasta && supReg(estado.nfPasta) ? estado.nfPasta : "";
  if (estado.nfPasta && !atual) estado.nfPasta = "";
  const pastas = nfPastas(), arqs = nfArquivos(), dentro = atual ? nfDescendentes(atual) : null;
  const conta = id => { const s = nfDescendentes(id); return arqs.filter(a => s.has(a.dados.pasta)).length; };
  const arvore = (pai, nv) => pastas.filter(p => (p.dados.pai || "") === pai).map(p => `<button class="nf-pasta ${p.id === atual ? "ativa" : ""}" style="padding-left:${10 + nv * 16}px" onclick="estado.nfPasta='${esc(p.id)}';desenhar()">📁 <span>${esc(p.dados.nome)}</span><small>${conta(p.id)}</small></button>${arvore(p.id, nv + 1)}`).join("");
  const lado = `<div class="cartao nf-lado"><b class="nf-lado-tit">Pastas</b>
    <button class="nf-pasta ${!atual ? "ativa" : ""}" onclick="estado.nfPasta='';desenhar()">🗂️ <span>Todas as notas</span><small>${arqs.length}</small></button>
    ${arvore("", 0) || `<p class="mudo" style="font-size:13px;margin:8px 4px">Nenhuma pasta ainda. Crie com <b>＋ Nova pasta</b> (ex.: por fornecedor, por mês ou por disciplina).</p>`}</div>`;
  let l = arqs.filter(a => !dentro || dentro.has(a.dados.pasta))
    .filter(a => !q || normItem([a.dados.nf, a.dados.nome, a.dados.desc, a.dados.fornecedor, supReg(a.dados.pasta)?.dados.nome].join(" ")).includes(q));
  l.sort((a, b) => String(b.dados.em || "").localeCompare(String(a.dados.em || "")));
  const recs = new Map(); supTipo("rc").forEach(r => { const k = nfNorm(r.dados.nf); if (k && !recs.has(k)) recs.set(k, r); });
  const caminho = atual ? nfCaminho(atual).map(p => `<button class="link" onclick="estado.nfPasta='${esc(p.id)}';desenhar()">${esc(p.dados.nome)}</button>`).join(" › ") : "Todas as notas";
  const bts = ed && atual ? `<button class="bt-sec" onclick="dialogoNfPasta('${esc(atual)}')">✏️ Renomear pasta</button><button class="bt-sec" onclick="excluirNfPasta('${esc(atual)}')">🗑️ Excluir pasta</button>` : "";
  const linha = a => { const d = a.dados, ij = esc(a.id), rc = recs.get(nfNorm(d.nf)), pasta = supReg(d.pasta);
    return `<tr><td class="mono"><button class="link" onclick="abrirArquivoNf('${ij}')"><b>${esc(d.nf || "—")}</b></button></td>
      <td class="sup-desc"><button class="link nf-arq" onclick="abrirArquivoNf('${ij}')" title="Abrir para consulta">${nfTipoTxt(a) === "PDF" ? "📄" : nfTipoTxt(a) === "XML" ? "🧾" : "🖼️"} ${esc(d.nome || "")}</button></td>
      <td class="nf-desc">${d.desc ? esc(d.desc) : ed ? `<button class="link mudo" onclick="dialogoNfArquivo('${ij}')">＋ descrição</button>` : ""}</td>
      <td>${nfTipoTxt(a)}</td><td>${esc(d.fornecedor || "")}</td><td>${d.emissao ? dataBR(d.emissao) : ""}</td><td>${esc(pasta?.dados.nome || "")}</td>
      <td>${rc ? `${rc.dados.data ? dataBR(rc.dados.data) : ""} ${esc(supReg(rc.dados.sc)?.dados.num || "")}` : `<span class="mudo">sem baixa</span>`}</td>
      <td class="num">${d.tam ? nfTam(d.tam) : ""}</td><td>${d.em ? dataBR(String(d.em).slice(0, 10)) : ""}${d.por ? `<br><small class="mudo">${esc(d.por)}</small>` : ""}</td>
      <td class="wla-bts"><button class="bt-ic" title="Abrir" onclick="abrirArquivoNf('${ij}')">👁️</button>${ed ? `<button class="bt-ic" title="Nº da NF, descrição, fornecedor e pasta" onclick="dialogoNfArquivo('${ij}')">✏️</button><button class="bt-ic" title="Excluir" onclick="excluirNfArquivo('${ij}')">🗑️</button>` : ""}</td></tr>`; };
  const corpo = `<div class="nf-corpo"><div class="wla-filtros cartao"><span class="nf-cam">${caminho}</span>${supBusca("nfF", "Nº da NF, arquivo, descrição, fornecedor")}<span class="mudo">${l.length} arquivo(s)</span>${bts}</div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab"><thead><tr><th>Nº NF</th><th class="sup-desc">Arquivo</th><th class="nf-desc">Descrição</th><th>Tipo</th><th>Fornecedor</th><th>Emissão</th><th>Pasta</th><th>Recebimento</th><th>Tamanho</th><th>Enviado</th><th></th></tr></thead>
    <tbody>${l.map(linha).join("") || `<tr><td colspan="11" class="mudo">${atual ? "Pasta vazia." : "Nenhuma nota ainda."}${ed ? " Clique em <b>📥 Importar NFs</b> e escolha os arquivos (PDF, XML ou foto)." : ""}</td></tr>`}</tbody></table></div></div></div>`;
  const acoes = (ed ? `<button class="bt-sec" onclick="dialogoNfPasta()">＋ Nova pasta</button><button class="primario" onclick="importarNfs()">📥 Importar NFs</button>` : "") + supTopo();
  return { titulo: "Mapa de Suprimentos · Notas fiscais", sub: "Pastas com os arquivos das notas fiscais. No Mapa e em Recebimentos, clique no número da NF para abrir.", acoes,
    html: supAvisoBanco() + `<div class="nf-grade">${lado}${corpo}</div>` };
}

function dialogoNfPasta(id) {
  const x = id ? supReg(id) : null, pai = x ? x.dados.pai || "" : estado.nfPasta || "";
  const ondeTxt = pai ? `dentro de <b>${esc(nfCaminho(pai).map(p => p.dados.nome).join(" › "))}</b>` : "na raiz";
  dialogo(x ? "Renomear pasta" : "Nova pasta", `<label>Nome da pasta<input id="nfp_nome" value="${esc(x?.dados.nome || "")}" placeholder="Ex.: PRYSMIAN, Novembro/2026, Elétrica"></label>
    ${x ? "" : `<p class="mudo" style="font-size:13px">A pasta será criada ${ondeTxt}.</p>`}`, [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const nome = val("nfp_nome").trim(); if (!nome) { aviso("Dê um nome para a pasta."); return false; }
      const novo = x ? { ...x, dados: { ...x.dados, nome }, atualizado_em: supAgora() } : { id: "nfp:" + crypto.randomUUID(), tipo: "nfp", atualizado_em: supAgora(), dados: { nome, pai, em: supAgora() } };
      gravarSup([novo]).then(ok => { if (ok && !x) { estado.nfPasta = novo.id; desenhar(); } });
    } }]);
}
async function excluirNfPasta(id) {
  const x = supReg(id); if (!x) return;
  const s = nfDescendentes(id), arqs = nfArquivos().filter(a => s.has(a.dados.pasta)), subs = s.size - 1, pai = x.dados.pai || "";
  if (!confirm(`Excluir a pasta "${x.dados.nome}"?${arqs.length || subs ? `\nO que está dentro (${arqs.length} arquivo(s)${subs ? `, ${subs} subpasta(s)` : ""}) vai para a pasta de cima; nenhuma nota é apagada.` : ""}`)) return;
  const mover = [...nfPastas().filter(p => p.dados.pai === id).map(p => ({ ...p, dados: { ...p.dados, pai }, atualizado_em: supAgora() })),
    ...nfArquivos().filter(a => a.dados.pasta === id).map(a => ({ ...a, dados: { ...a.dados, pasta: pai }, atualizado_em: supAgora() }))];
  if (mover.length && !(await gravarSup(mover, true))) return;
  if (!(await apagarSup([id]))) return;
  estado.nfPasta = pai; desenhar(); aviso("Pasta excluída.");
}

/** Lê o nº da NF, fornecedor e emissão do XML; do PDF/imagem, pelo nome do arquivo (chave de 44 dígitos ou o maior número). */
async function lerDadosNf(arq) {
  const r = { nf: "", fornecedor: "", emissao: "" }, nome = arq.name || "";
  if (/xml/i.test(arq.type) || /\.xml$/i.test(nome)) {
    try { const t = await arq.text(), tag = k => (new RegExp(`<(?:\\w+:)?${k}>([^<]*)<`, "i").exec(t) || [])[1] || "";
      r.nf = nfNorm(tag("nNF")); r.emissao = (tag("dhEmi") || tag("dEmi")).slice(0, 10);
      const emit = /<(?:\w+:)?emit>([\s\S]*?)<\/(?:\w+:)?emit>/i.exec(t)?.[1] || ""; r.fornecedor = ((/<(?:\w+:)?xNome>([^<]*)</i.exec(emit) || [])[1] || "").trim().toUpperCase();
    } catch (e) {}
  }
  if (!r.nf) { const chave = /\d{44}/.exec(nome.replace(/[\s.\-]/g, ""));
    if (chave) r.nf = nfNorm(chave[0].slice(25, 34));
    else { const g = (nome.replace(/\.[^.]+$/, "").match(/\d{3,9}/g) || []).sort((a, b) => b.length - a.length)[0]; r.nf = nfNorm(g || ""); } }
  return r;
}
function importarNfs() {
  const inp = document.createElement("input"); inp.type = "file"; inp.multiple = true; inp.accept = ".pdf,.xml,.jpg,.jpeg,.png,application/pdf,text/xml,image/*";
  inp.onchange = async () => {
    const fs = [...inp.files]; if (!fs.length) return;
    const grandes = fs.filter(f => f.size > 25 * 1048576); if (grandes.length) aviso(`${grandes.length} arquivo(s) acima de 25 MB ficaram de fora.`);
    const l = []; for (const f of fs.filter(f => f.size <= 25 * 1048576)) l.push({ f, ...(await lerDadosNf(f)) });
    if (l.length) previaNfs(l);
  };
  inp.click();
}
function previaNfs(l) {
  const pastas = nfPastas(), atual = estado.nfPasta || "";
  const opPastas = `<option value="">(sem pasta)</option>` + pastas.map(p => `<option value="${esc(p.id)}" ${p.id === atual ? "selected" : ""}>${esc(nfCaminho(p.id).map(x => x.dados.nome).join(" › "))}</option>`).join("");
  dialogo(`Importar ${l.length} nota(s) fiscal(is)`, `<label>Pasta<select id="nfi_pasta">${opPastas}</select></label>
    <p class="mudo" style="font-size:13px">Confira o número de cada NF (lido do XML ou do nome do arquivo); é por ele que o Mapa e os Recebimentos abrem a nota. Emissão, fornecedor e descrição já podem ser preenchidos aqui.</p>
    <div class="nf-previa">${l.map((x, i) => `<section class="nf-pv"><b class="nf-pv-arq" title="${esc(x.f.name)}">${esc(x.f.name)}</b>
      <div class="nf-pv-lin"><label>Nº da NF<input id="nfi_n${i}" value="${esc(x.nf)}" inputmode="numeric"></label><label>Emissão<input type="date" id="nfi_e${i}" value="${esc(x.emissao || "")}"></label>
      <label class="nf-pv-for">Fornecedor<input id="nfi_f${i}" value="${esc(x.fornecedor || "")}"></label></div>
      <label>Descrição<textarea id="nfi_d${i}" rows="2" placeholder="Ex.: cabos EPR 4 mm² para o leito do TR-126"></textarea></label></section>`).join("")}</div>`,
    [{ texto: "Cancelar" }, { texto: "Enviar", classe: "primario", acao: () => { enviarNfs(l.map((x, i) => ({ ...x, nf: val("nfi_n" + i).trim(), emissao: val("nfi_e" + i), fornecedor: val("nfi_f" + i).trim().toUpperCase(), desc: val("nfi_d" + i).trim() })), val("nfi_pasta")); } }]);
}
async function enviarNfs(l, pasta) {
  const regs = [], por = estado.perfil?.nome || estado.perfil?.email || "";
  for (const [k, x] of l.entries()) {
    aviso(`Enviando ${k + 1} de ${l.length}…`);
    const id = "nfa:" + crypto.randomUUID(), ext = (/\.([a-z0-9]{2,5})$/i.exec(x.f.name)?.[1] || "pdf").toLowerCase(), caminho = `nf/${id.slice(4)}.${ext}`;
    const mime = x.f.type || (ext === "xml" ? "text/xml" : ext === "pdf" ? "application/pdf" : "image/" + (ext === "jpg" ? "jpeg" : ext));
    const { error } = await sb.storage.from(NF_BUCKET).upload(caminho, x.f, { contentType: mime, upsert: false });
    if (error) { const falta = /bucket|not found|does not exist/i.test(error.message || ""); aviso(falta ? "Falta criar a pasta de arquivos das NFs: rode de novo o backend/supabase/suprimentos.sql no SQL Editor do Supabase." : traduzir(error.message)); break; }
    if (DEMO) NF_DEMO_URL.set(id, URL.createObjectURL(x.f));
    regs.push({ id, tipo: "nfa", atualizado_em: supAgora(), dados: { pasta, nf: nfNorm(x.nf) || x.nf, arquivo: caminho, nome: x.f.name, mime, tam: x.f.size, em: supAgora(), por, fornecedor: x.fornecedor, emissao: x.emissao, desc: x.desc || "" } });
  }
  if (regs.length && await gravarSup(regs)) aviso(`${regs.length} nota(s) fiscal(is) importada(s).`);
}
function dialogoNfArquivo(id) {
  const x = supReg(id); if (!x) return; const d = x.dados;
  const op = `<option value="">(sem pasta)</option>` + nfPastas().map(p => `<option value="${esc(p.id)}" ${p.id === d.pasta ? "selected" : ""}>${esc(nfCaminho(p.id).map(y => y.dados.nome).join(" › "))}</option>`).join("");
  dialogo("Nota fiscal", `<p class="mudo" style="margin-top:0">${esc(d.nome || "")}</p><div class="linha-campos"><label>Nº da NF<input id="nfa_nf" value="${esc(d.nf || "")}" inputmode="numeric"></label>
    <label>Emissão<input type="date" id="nfa_em" value="${esc(d.emissao || "")}"></label></div><label>Fornecedor<input id="nfa_for" value="${esc(d.fornecedor || "")}"></label><label>Descrição<textarea id="nfa_desc" rows="3" placeholder="Ex.: cabos EPR 4 mm² para o leito do TR-126">${esc(d.desc || "")}</textarea></label><label>Pasta<select id="nfa_pasta">${op}</select></label>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => { gravarSup([{ ...x, atualizado_em: supAgora(), dados: { ...d, nf: nfNorm(val("nfa_nf")) || val("nfa_nf").trim(), emissao: val("nfa_em"), fornecedor: val("nfa_for").trim().toUpperCase(), desc: val("nfa_desc").trim(), pasta: val("nfa_pasta") } }]); } }]);
}
async function excluirNfArquivo(id) {
  const x = supReg(id); if (!x || !confirm(`Excluir o arquivo da NF ${x.dados.nf || ""} (${x.dados.nome})?`)) return;
  if (x.dados.arquivo) await sb.storage.from(NF_BUCKET).remove([x.dados.arquivo]);
  if (await apagarSup([id])) { desenhar(); aviso("Arquivo excluído."); }
}
/** Abre o arquivo numa aba nova (a aba é aberta já no clique, para o navegador não bloquear). */
async function abrirArquivoNf(id) {
  const x = supReg(id); if (!x) return;
  if (DEMO) { const u = NF_DEMO_URL.get(id); if (u) window.open(u, "_blank"); else aviso("Demonstração: este é um arquivo de exemplo, sem conteúdo. Importe uma NF para ver ela abrir."); return; }
  const w = window.open("", "_blank");
  const { data, error } = await sb.storage.from(NF_BUCKET).createSignedUrl(x.dados.arquivo, 3600);
  if (error || !data?.signedUrl) { w?.close(); aviso("Não foi possível abrir o arquivo: " + traduzir(error?.message || "não encontrado")); return; }
  if (w) w.location.href = data.signedUrl; else window.open(data.signedUrl, "_blank");
}
/** Clique no número da NF (Mapa, Recebimentos, rastreio): abre o arquivo; com mais de um arquivo, deixa escolher. */
function abrirNf(n) {
  const l = nfsDoNumero(n);
  if (!l.length) { aviso(`A NF ${n} ainda não tem arquivo. Importe em Notas fiscais.`); return; }
  if (l.length === 1) return abrirArquivoNf(l[0].id);
  dialogo(`NF ${esc(n)}`, `<p class="mudo" style="margin-top:0">${l.length} arquivos com esse número:</p>${l.map(a => `<button class="link nf-arq" style="display:block;margin:6px 0" onclick="document.getElementById('dlg').close();abrirArquivoNf('${esc(a.id)}')">${nfTipoTxt(a) === "XML" ? "🧾" : "📄"} ${esc(a.dados.nome)} <span class="mudo">${esc(supReg(a.dados.pasta)?.dados.nome || "")}</span></button>`).join("")}`, [{ texto: "Fechar" }]);
}
/** Número da NF clicável quando há arquivo dela; senão só o texto. */
function linkNf(n) {
  if (!n) return "";
  const tem = nfsDoNumero(n).length, nj = esc(String(n)).replace(/'/g, "\\'");
  return tem ? `<button class="link nf-num" title="Abrir a nota fiscal" onclick="abrirNf('${nj}')">📄 ${esc(n)}</button>` : `<span title="Sem arquivo importado">${esc(n)}</span>`;
}
