// ------------------------------------------------------------------ Medição (pedido do MARLON, 19/11/2026)
// Ferramenta só dos técnicos (o administrador vê todas). Cada técnico tem as pastas e os desenhos dele: anexa PDFs (ou
// fotos), guarda em pastas e marca por cima do desenho: caneta, marca-texto, linha, seta, retângulo, elipse, nuvem de
// revisão, texto, balão de comentário com seta e cota no estilo do AutoCAD (a medida é digitada à mão).
// Tabela med_itens (backend/supabase/medicao.sql): "pasta" {nome, pai, dono} e "desenho" {nome, pasta, arquivo, mime,
// tam, paginas, em, por, dono, marcas: {"1": [forma, …]}, nMarcas}. O arquivo fica no bucket privado "medicao" (des/<id>.<ext>).
// As marcações ficam no próprio registro do desenho, em coordenadas da folha (pontos do PDF), e não mexem no arquivo:
// "Exportar PDF" gera um PDF novo com as marcações por cima.
const MED_BUCKET = "medicao";
const MED_DEMO_URL = new Map(); // modo demonstração: arquivos enviados ficam só na memória do navegador
const medTudo = () => estado.dados?.med || [];
const medDono = r => r?.dados?.dono || r?.autor || "";
/** O técnico só vê os dele; o administrador vê todos, ou só os do técnico escolhido no topo. */
const medVisiveis = () => { const l = medTudo(); if (!ehGerente()) return l.filter(x => medDono(x) === meuId()); return estado.medTec ? l.filter(x => medDono(x) === estado.medTec) : l; };
const medTipo = t => medVisiveis().filter(x => x.tipo === t);
const medReg = id => medTudo().find(x => x.id === id);
const medPastas = () => medTipo("pasta").sort((a, b) => String(a.dados.nome).localeCompare(String(b.dados.nome), "pt-BR", { numeric: true }));
const medDesenhos = () => medTipo("desenho");
const medAgora = () => new Date().toISOString();
const medPode = r => !!r && (ehGerente() || medDono(r) === meuId());
const medTecnicos = () => (estado.dados?.perfis || []).filter(p => ["tecnico", "medicao"].includes(p.papel) && p.ativo !== false).sort((a, b) => String(a.nome || a.email).localeCompare(String(b.nome || b.email), "pt-BR"));
const medEhPdf = d => /pdf/i.test(d.mime || "") || /\.pdf$/i.test(d.nome || "");
const medTam = b => b >= 1048576 ? num(b / 1048576, 1) + " MB" : num(Math.max(1, b / 1024), 0) + " KB";
const medAvisoBanco = () => estado.dados?.faltaMed ? `<p class="erro cartao">Falta criar a tabela da Medição no banco: rode o arquivo <b>backend/supabase/medicao.sql</b> no SQL Editor do Supabase.</p>` : "";

async function gravarMed(regs, silencioso) {
  regs = regs.map(r => ({ ...r, dados: { ...r.dados, dono: r.dados?.dono || medDono(medReg(r.id)) || (ehGerente() && estado.medTec) || meuId() } }));
  for (let i = 0; i < regs.length; i += 100) {
    const { error } = await sb.from("med_itens").upsert(regs.slice(i, i + 100));
    if (error && /row-level security|violates row/i.test(error.message || "")) { aviso("O banco recusou: este desenho é de outro técnico."); return false; }
    if (error) { const falta = /med_itens|does not exist|schema cache|relation/i.test(error.message || ""); aviso(falta ? "Falta criar a tabela da Medição: rode backend/supabase/medicao.sql no SQL Editor do Supabase." : traduzir(error.message)); if (falta) { estado.dados.faltaMed = true; if (!silencioso) desenhar(); } return false; }
  }
  const ids = new Set(regs.map(r => r.id));
  estado.dados.med = medTudo().filter(x => !ids.has(x.id)).concat(regs);
  estado.dados.faltaMed = false;
  if (!silencioso) desenhar();
  return true;
}
async function apagarMed(ids) {
  for (let i = 0; i < ids.length; i += 100) { const { error } = await sb.from("med_itens").delete().in("id", ids.slice(i, i + 100)); if (error) { aviso(traduzir(error.message)); return false; } }
  const s = new Set(ids); estado.dados.med = medTudo().filter(x => !s.has(x.id)); return true;
}
function medCaminho(id) { const l = []; let p = medReg(id), g = 0; while (p && g++ < 20) { l.unshift(p); p = medReg(p.dados.pai); } return l; }
function medDescendentes(id) {
  const fil = medPastas(), out = new Set([id]); let mudou = true;
  while (mudou) { mudou = false; fil.forEach(p => { if (out.has(p.dados.pai) && !out.has(p.id)) { out.add(p.id); mudou = true; } }); }
  return out;
}
const medNomePasta = id => medCaminho(id).map(p => p.dados.nome).join(" › ");
const medOpcoesPasta = sel => `<option value="">(sem pasta)</option>` + medPastas().map(p => `<option value="${esc(p.id)}" ${p.id === sel ? "selected" : ""}>${esc(medNomePasta(p.id))}</option>`).join("");
function medTopoTec() {
  if (!ehGerente()) return "";
  return `<label class="chip-filtro" title="Ver as pastas e desenhos de um técnico. O que o administrador anexa com um técnico escolhido fica com ele.">Técnico<select onchange="estado.medTec=this.value;estado.medPasta='';desenhar()"><option value="">Todos</option>${medTecnicos().map(p => `<option value="${esc(p.id)}" ${estado.medTec === p.id ? "selected" : ""}>${esc(p.nome || p.email)}</option>`).join("")}</select></label>`;
}

// ---------------------------------------------------- Tela Desenhos (pastas + lista)
function telaMedDes() {
  const atual = estado.medPasta && medReg(estado.medPasta) ? estado.medPasta : "";
  if (estado.medPasta && !atual) estado.medPasta = "";
  const q = normItem(estado.medBusca || ""), pastas = medPastas(), des = medDesenhos(), dentro = atual ? medDescendentes(atual) : null;
  const conta = id => { const s = medDescendentes(id); return des.filter(a => s.has(a.dados.pasta)).length; };
  const arvore = (pai, nv) => pastas.filter(p => (p.dados.pai || "") === pai).map(p => `<button class="nf-pasta ${p.id === atual ? "ativa" : ""}" style="padding-left:${10 + nv * 16}px" onclick="estado.medPasta='${esc(p.id)}';desenhar()" ondragover="event.preventDefault()" ondrop="medSoltar(event,'${esc(p.id)}')">📁 <span>${esc(p.dados.nome)}</span><small>${conta(p.id)}</small></button>${arvore(p.id, nv + 1)}`).join("");
  const lado = `<div class="cartao nf-lado"><b class="nf-lado-tit">Pastas</b>
    <button class="nf-pasta ${!atual ? "ativa" : ""}" onclick="estado.medPasta='';desenhar()">🗂️ <span>Todos os desenhos</span><small>${des.length}</small></button>
    ${arvore("", 0) || `<p class="mudo" style="font-size:13px;margin:8px 4px">Nenhuma pasta ainda. Crie com <b>＋ Nova pasta</b> (ex.: por área, por disciplina ou por boletim de medição).</p>`}</div>`;
  const l = des.filter(a => !dentro || dentro.has(a.dados.pasta))
    .filter(a => !q || normItem([a.dados.nome, medReg(a.dados.pasta)?.dados.nome, nomeDe(medDono(a))].join(" ")).includes(q))
    .sort((a, b) => String(b.dados.em || "").localeCompare(String(a.dados.em || "")));
  const adm = ehGerente() && !estado.medTec;
  const caminho = atual ? medCaminho(atual).map(p => `<button class="link" onclick="estado.medPasta='${esc(p.id)}';desenhar()">${esc(p.dados.nome)}</button>`).join(" › ") : "Todos os desenhos";
  const pAtual = atual && medReg(atual), bts = pAtual && medPode(pAtual) ? `<button class="bt-sec" onclick="dialogoMedPasta('${esc(atual)}')">✏️ Renomear pasta</button><button class="bt-sec" onclick="excluirMedPasta('${esc(atual)}')">🗑️ Excluir pasta</button>` : "";
  const linha = a => { const d = a.dados, ij = esc(a.id), n = d.nMarcas || 0;
    return `<tr><td class="sup-desc"><button class="link nf-arq" onclick="abrirMedicao('${ij}')" title="Abrir para marcar">${medEhPdf(d) ? "📄" : "🖼️"} ${esc(d.nome || "")}</button></td>
      <td class="num">${d.paginas || ""}</td><td class="num">${n ? `<b>${n}</b>` : `<span class="mudo">0</span>`}</td><td>${esc(medReg(d.pasta)?.dados.nome || "")}</td>
      ${adm ? `<td>${esc(nomeDe(medDono(a)))}</td>` : ""}
      <td title="${d.tam ? medTam(d.tam) : ""}">${d.em ? dataBR(String(d.em).slice(0, 10)) : ""}${d.por ? `<br><small class="mudo">${esc(d.por)}</small>` : ""}</td><td>${a.atualizado_em ? dataBR(String(a.atualizado_em).slice(0, 10)) : ""}</td>
      <td class="wla-bts"><button class="bt-ic" title="Abrir e marcar" onclick="abrirMedicao('${ij}')">✏️</button><button class="bt-ic" title="Baixar o arquivo original" onclick="baixarMedOriginal('${ij}')">⬇️</button>${medPode(a) ? `<button class="bt-ic" title="Renomear ou mudar de pasta" onclick="dialogoMedDesenho('${ij}')">📝</button><button class="bt-ic" title="Excluir" onclick="excluirMedDesenho('${ij}')">🗑️</button>` : ""}</td></tr>`; };
  const corpo = `<div class="nf-corpo" ondragover="event.preventDefault();this.classList.add('med-sobre')" ondragleave="this.classList.remove('med-sobre')" ondrop="this.classList.remove('med-sobre');medSoltar(event)">
    <div class="wla-filtros cartao"><span class="nf-cam">${caminho}</span><label class="wla-busca">Buscar<input value="${esc(estado.medBusca || "")}" placeholder="Nome do desenho, pasta" onchange="estado.medBusca=this.value;desenhar()"></label><span class="mudo">${l.length} desenho(s)</span>${bts}</div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab"><thead><tr><th class="sup-desc">Desenho</th><th>Págs.</th><th>Marcações</th><th>Pasta</th>${adm ? "<th>Técnico</th>" : ""}<th>Anexado</th><th>Alterado</th><th></th></tr></thead>
    <tbody>${l.map(linha).join("") || `<tr><td colspan="${adm ? 8 : 7}" class="mudo">${atual ? "Pasta vazia." : "Nenhum desenho ainda."} Clique em <b>📥 Anexar desenhos</b> ou arraste os PDFs para cá.</td></tr>`}</tbody></table></div></div>
    <p class="mudo med-dica">Dica: arraste PDFs (ou fotos) do computador para esta área ou para uma pasta da esquerda. Clique no desenho para pintar, marcar, colocar balões de comentário e cotas.</p></div>`;
  const acoes = `${medTopoTec()}<button class="bt-sec" onclick="dialogoMedPasta()">＋ Nova pasta</button><button class="primario" onclick="anexarMedDesenhos()">📥 Anexar desenhos</button>`;
  return { titulo: "Medição · Desenhos", sub: "Pastas com os desenhos em PDF. Abra um desenho para pintar, marcar com marca-texto, formas, balões de comentário e cotas.", acoes,
    html: medAvisoBanco() + `<div class="nf-grade">${lado}${corpo}</div>` };
}

function dialogoMedPasta(id) {
  const x = id ? medReg(id) : null, pai = x ? x.dados.pai || "" : estado.medPasta || "";
  const ondeTxt = pai ? `dentro de <b>${esc(medNomePasta(pai))}</b>` : "na raiz";
  dialogo(x ? "Renomear pasta" : "Nova pasta", `<label>Nome da pasta<input id="medp_nome" value="${esc(x?.dados.nome || "")}" placeholder="Ex.: Área 310, Elétrica, Boletim 05"></label>
    ${x ? "" : `<p class="mudo" style="font-size:13px">A pasta será criada ${ondeTxt}.</p>`}`, [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const nome = val("medp_nome").trim(); if (!nome) { aviso("Dê um nome para a pasta."); return false; }
      const novo = x ? { ...x, dados: { ...x.dados, nome }, atualizado_em: medAgora() } : { id: "medp:" + crypto.randomUUID(), tipo: "pasta", atualizado_em: medAgora(), dados: { nome, pai, em: medAgora(), dono: pai ? medDono(medReg(pai)) : "" } };
      gravarMed([novo]).then(ok => { if (ok && !x) { estado.medPasta = novo.id; desenhar(); } });
    } }]);
}
async function excluirMedPasta(id) {
  const x = medReg(id); if (!x) return;
  const s = medDescendentes(id), arqs = medDesenhos().filter(a => s.has(a.dados.pasta)), subs = s.size - 1, pai = x.dados.pai || "";
  if (!confirm(`Excluir a pasta "${x.dados.nome}"?${arqs.length || subs ? `\nO que está dentro (${arqs.length} desenho(s)${subs ? `, ${subs} subpasta(s)` : ""}) vai para a pasta de cima; nenhum desenho é apagado.` : ""}`)) return;
  const mover = [...medPastas().filter(p => p.dados.pai === id).map(p => ({ ...p, dados: { ...p.dados, pai }, atualizado_em: medAgora() })),
    ...medDesenhos().filter(a => a.dados.pasta === id).map(a => ({ ...a, dados: { ...a.dados, pasta: pai }, atualizado_em: medAgora() }))];
  if (mover.length && !(await gravarMed(mover, true))) return;
  if (!(await apagarMed([id]))) return;
  estado.medPasta = pai; desenhar(); aviso("Pasta excluída.");
}
function anexarMedDesenhos(pasta) {
  const inp = document.createElement("input"); inp.type = "file"; inp.multiple = true; inp.accept = ".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*";
  inp.onchange = () => enviarMedDesenhos([...inp.files], pasta ?? estado.medPasta ?? "");
  inp.click();
}
/** Arquivos arrastados do computador para a lista ou para uma pasta. Arrastar um desenho da lista para uma pasta muda a pasta dele. */
function medSoltar(ev, pasta) {
  ev.preventDefault(); ev.stopPropagation();
  const fs = [...(ev.dataTransfer?.files || [])];
  if (fs.length) enviarMedDesenhos(fs, pasta ?? estado.medPasta ?? "");
}
async function enviarMedDesenhos(fs, pasta) {
  const ok = fs.filter(f => /pdf|image\//i.test(f.type) || /\.(pdf|png|jpe?g|webp)$/i.test(f.name));
  if (ok.length < fs.length) aviso("Só PDF e imagens (PNG, JPG) entram na Medição.");
  const grandes = ok.filter(f => f.size > 50 * 1048576); if (grandes.length) aviso(`${grandes.length} arquivo(s) acima de 50 MB ficaram de fora.`);
  const l = ok.filter(f => f.size <= 50 * 1048576); if (!l.length) return;
  const regs = [], por = estado.perfil?.nome || estado.perfil?.email || "", dono = (pasta && medDono(medReg(pasta))) || "";
  for (const [k, f] of l.entries()) {
    aviso(`Enviando ${k + 1} de ${l.length}…`);
    const id = "medd:" + crypto.randomUUID(), ext = (/\.([a-z0-9]{2,5})$/i.exec(f.name)?.[1] || "pdf").toLowerCase(), caminho = `des/${id.slice(5)}.${ext}`;
    const mime = f.type || (ext === "pdf" ? "application/pdf" : "image/" + (ext === "jpg" ? "jpeg" : ext));
    const { error } = await sb.storage.from(MED_BUCKET).upload(caminho, f, { contentType: mime, upsert: false });
    if (error) { const falta = /bucket|not found|does not exist/i.test(error.message || ""); aviso(falta ? "Falta criar a pasta de arquivos da Medição: rode backend/supabase/medicao.sql no SQL Editor do Supabase." : traduzir(error.message)); break; }
    if (DEMO) MED_DEMO_URL.set(id, URL.createObjectURL(f));
    let paginas = /pdf/i.test(mime) ? 0 : 1;
    if (!paginas) try { const lib = await carregarPdfJs(), doc = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise; paginas = doc.numPages; doc.destroy(); } catch (e) {}
    regs.push({ id, tipo: "desenho", atualizado_em: medAgora(), dados: { nome: f.name, pasta, arquivo: caminho, mime, tam: f.size, paginas, em: medAgora(), por, marcas: {}, nMarcas: 0, dono } });
  }
  if (regs.length && await gravarMed(regs)) aviso(`${regs.length} desenho(s) anexado(s).${regs.length === 1 ? " Clique nele para marcar." : ""}`);
}
function dialogoMedDesenho(id) {
  const x = medReg(id); if (!x) return; const d = x.dados;
  dialogo("Desenho", `<label>Nome<input id="medd_nome" value="${esc(d.nome || "")}"></label><label>Pasta<select id="medd_pasta">${medOpcoesPasta(d.pasta)}</select></label>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => { const nome = val("medd_nome").trim() || d.nome; gravarMed([{ ...x, atualizado_em: medAgora(), dados: { ...d, nome, pasta: val("medd_pasta") } }]); } }]);
}
async function excluirMedDesenho(id) {
  const x = medReg(id); if (!x) return;
  if (!confirm(`Excluir o desenho "${x.dados.nome}"${x.dados.nMarcas ? ` e as ${x.dados.nMarcas} marcações dele` : ""}?`)) return;
  if (x.dados.arquivo) await sb.storage.from(MED_BUCKET).remove([x.dados.arquivo]);
  if (await apagarMed([id])) { desenhar(); aviso("Desenho excluído."); }
}
/** Endereço temporário do arquivo no servidor (no modo demonstração, o arquivo enviado ou um desenho de exemplo). */
async function urlMed(r) {
  if (DEMO) return MED_DEMO_URL.get(r.id) || (typeof pdfDemo === "function" ? pdfDemo({ codigo: "DE-3010", rev: "A", titulo: r.dados.nome, paginas: r.dados.paginas || 1 }) : null);
  const { data } = await sb.storage.from(MED_BUCKET).createSignedUrl(r.dados.arquivo, 3600);
  return data?.signedUrl || null;
}
async function baixarMedOriginal(id) {
  const x = medReg(id); if (!x) return;
  const u = await urlMed(x); if (!u) return aviso("Arquivo não encontrado no servidor.");
  const a = document.createElement("a"); a.href = u; a.download = x.dados.nome || "desenho"; a.target = "_blank"; document.body.appendChild(a); a.click(); a.remove();
}

// ---------------------------------------------------- Tela Cotas e comentários (tudo o que foi marcado, para a medição)
const MED_TIPOS_LISTA = { cota: "Cota", bolha: "Comentário", texto: "Texto" };
function medLinhasLista() {
  const out = [];
  medDesenhos().forEach(r => Object.entries(r.dados.marcas || {}).forEach(([pg, l]) => (l || []).forEach(s => {
    if (MED_TIPOS_LISTA[s.t]) out.push({ r, pg: Number(pg), s });
  })));
  return out.sort((a, b) => String(a.r.dados.nome).localeCompare(String(b.r.dados.nome), "pt-BR", { numeric: true }) || a.pg - b.pg || String(a.s.em || "").localeCompare(String(b.s.em || "")));
}
function telaMedLista() {
  const f = estado.medLF || {}, q = normItem(f.q || ""), adm = ehGerente() && !estado.medTec;
  const l = medLinhasLista().filter(x => (!f.tipo || x.s.t === f.tipo) && (!f.des || x.r.id === f.des) && (!q || normItem([x.s.txt, x.r.dados.nome, x.s.por].join(" ")).includes(q)));
  const desOp = medDesenhos().filter(r => r.dados.nMarcas).sort((a, b) => String(a.dados.nome).localeCompare(String(b.dados.nome), "pt-BR"));
  const sel = (k, rot, ops) => `<label>${rot}<select onchange="(estado.medLF=estado.medLF||{})['${k}']=this.value;desenhar()"><option value="">Todos</option>${ops.map(([v, t]) => `<option value="${esc(v)}" ${f[k] === v ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  const linha = x => `<tr><td class="sup-desc"><button class="link" onclick="abrirMedicao('${esc(x.r.id)}',${x.pg},'${esc(x.s.id)}')">${medEhPdf(x.r.dados) ? "📄" : "🖼️"} ${esc(x.r.dados.nome)}</button></td><td class="num">${x.pg}</td>
    <td><span class="med-tipo" style="--c:${esc(x.s.cor || "#E53935")}">${MED_TIPOS_LISTA[x.s.t]}</span></td><td class="sup-desc">${x.s.t === "cota" ? `<b>${esc(x.s.txt || "—")}</b>` : esc(x.s.txt || "").replace(/\n/g, "<br>")}</td>
    <td>${esc(medReg(x.r.dados.pasta)?.dados.nome || "")}</td>${adm ? `<td>${esc(nomeDe(medDono(x.r)))}</td>` : ""}<td>${esc(x.s.por || "")}${x.s.em ? `<br><small class="mudo">${dataBR(String(x.s.em).slice(0, 10))}</small>` : ""}</td>
    <td class="wla-bts"><button class="bt-ic" title="Abrir no desenho" onclick="abrirMedicao('${esc(x.r.id)}',${x.pg},'${esc(x.s.id)}')">👁️</button></td></tr>`;
  const html = medAvisoBanco() + `<div class="wla-filtros cartao"><label class="wla-busca">Buscar<input value="${esc(f.q || "")}" placeholder="Texto, medida, desenho" onchange="(estado.medLF=estado.medLF||{}).q=this.value;desenhar()"></label>
    ${sel("tipo", "Tipo", Object.entries(MED_TIPOS_LISTA))}${sel("des", "Desenho", desOp.map(r => [r.id, r.dados.nome]))}<span class="mudo">${l.length} item(ns)</span></div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab"><thead><tr><th class="sup-desc">Desenho</th><th>Pág.</th><th>Tipo</th><th class="sup-desc">Medida / comentário</th><th>Pasta</th>${adm ? "<th>Técnico</th>" : ""}<th>Por</th><th></th></tr></thead>
    <tbody>${l.map(linha).join("") || `<tr><td colspan="${adm ? 8 : 7}" class="mudo">Nenhuma cota ou comentário ainda. Abra um desenho em <b>Desenhos</b> e use o balão 💬 ou a cota ↔.</td></tr>`}</tbody></table></div></div>`;
  return { titulo: "Medição · Cotas e comentários", sub: "Todas as cotas, balões de comentário e textos dos desenhos. Clique para abrir no ponto marcado.",
    acoes: `${medTopoTec()}<button class="bt-sec" onclick="exportarMedLista()">📤 Exportar Excel</button>`, html };
}
function exportarMedLista() {
  if (!window.XLSX) return aviso("A biblioteca do Excel ainda está carregando. Tente de novo em alguns segundos.");
  const adm = ehGerente() && !estado.medTec;
  const cab = ["Desenho", "Página", "Tipo", "Medida / comentário", "Pasta", ...(adm ? ["Técnico"] : []), "Por", "Data"];
  const linhas = medLinhasLista().map(x => [x.r.dados.nome, x.pg, MED_TIPOS_LISTA[x.s.t], x.s.txt || "", medNomePasta(x.r.dados.pasta), ...(adm ? [nomeDe(medDono(x.r))] : []), x.s.por || "", x.s.em ? dataBR(String(x.s.em).slice(0, 10)) : ""]);
  const ws = XLSX.utils.aoa_to_sheet([cab, ...linhas]);
  ws["!cols"] = cab.map((c, i) => ({ wch: [40, 7, 12, 50, 24, 22, 22, 12][i] || 16 }));
  cab.forEach((c, i) => { const cel = ws[XLSX.utils.encode_cell({ r: 0, c: i })]; if (cel) cel.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "1F2A44" } } }; });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Medição");
  XLSX.writeFile(wb, `Medicao-cotas-comentarios-${hoje()}.xlsx`);
}

// ---------------------------------------------------- Visor de marcação
const MV_FERR = [
  ["sel", "Selecionar e mover (V)", `<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.5L10 19z"/></svg>`, "v"],
  ["mao", "Mover a folha (H)", `<svg viewBox="0 0 24 24"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11.5V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3 13.5a1.5 1.5 0 0 1 2.5-1.6L8 15"/></svg>`, "h"],
  ["caneta", "Caneta: pintar e desenhar à mão livre (P)", `<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>`, "p"],
  ["marca", "Marca-texto (M)", `<svg viewBox="0 0 24 24"><path d="M9 14l-4 4v2h6l2-2"/><path d="M9 14l7-10 4 3-7 10z"/><path d="M3 21h18" opacity=".5"/></svg>`, "m"],
  ["pintura", "Pintura: pinta uma área com cor transparente (G)", `<svg viewBox="0 0 24 24"><path d="M5 11l7-7 7 7-7 7z" fill="currentColor" fill-opacity=".35"/><path d="M19 15s2 2.4 2 3.6a2 2 0 0 1-4 0c0-1.2 2-3.6 2-3.6z"/></svg>`, "g"],
  ["linha", "Linha (L)", `<svg viewBox="0 0 24 24"><path d="M5 19L19 5"/></svg>`, "l"],
  ["seta", "Seta (A)", `<svg viewBox="0 0 24 24"><path d="M5 19L19 5M10 5h9v9"/></svg>`, "a"],
  ["ret", "Retângulo (R)", `<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="1"/></svg>`, "r"],
  ["elipse", "Círculo / elipse (E)", `<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="8.5" ry="7"/></svg>`, "e"],
  ["nuvem", "Nuvem de revisão (N)", `<svg viewBox="0 0 24 24"><path d="M6 8a2 2 0 0 1 4-1 2 2 0 0 1 4 0 2 2 0 0 1 4 1 2 2 0 0 1 0 4 2 2 0 0 1 0 4 2 2 0 0 1-4 1 2 2 0 0 1-4 0 2 2 0 0 1-4-1 2 2 0 0 1 0-4 2 2 0 0 1 0-4z"/></svg>`, "n"],
  ["texto", "Texto (T)", `<svg viewBox="0 0 24 24"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg>`, "t"],
  ["bolha", "Balão de comentário com seta (B): clique no ponto e arraste até onde fica o balão", `<svg viewBox="0 0 24 24"><rect x="9" y="3" width="12" height="9" rx="2"/><path d="M12 12l-8 8M4 20l1-4M4 20l4-1"/></svg>`, "b"],
  ["cota", "Cota (D): clique no 1º ponto, no 2º ponto e onde fica a linha; depois digite a medida", `<svg viewBox="0 0 24 24"><path d="M4 8v10M20 8v10M4 13h16M4 13l3-2M4 13l3 2M20 13l-3-2M20 13l-3 2"/></svg>`, "d"],
  ["borracha", "Borracha: apaga a marcação que tocar (X)", `<svg viewBox="0 0 24 24"><path d="M8 20l-5-5L14 4l7 7-9 9z"/><path d="M8 20h13M9 9l7 7"/></svg>`, "x"]];
const MV_CORES = ["#E53935", "#1762FD", "#04FF00", "#EF8F00", "#8E44AD", "#1F2A44", "#FFEB3B", "#00E5FF", "#FF4FD8"];
const MV_ESP = [[1, "Fina"], [2, "Média"], [4, "Grossa"]];
const MV_FONTE = [[9, "P"], [12, "M"], [18, "G"], [26, "GG"]];
const MV = { fonte: null, reg: null, doc: null, img: null, pag: 1, N: 1, W: 600, H: 400, z: 1, ferr: "caneta", cor: "#E53935", corMarca: "#FFEB3B", opMarca: mvOpGuardada(), esp: 2, fs: 12, orto: false,
  balao: "balao", marcas: {}, sel: null, desf: [], refaz: [], tmp: null, cota: null, arrasto: null, ptrs: new Map(), pinch: null, tk: 0, sujo: false, lado: true, pode: true };
const mvR = n => Math.round(n * 10) / 10;
/** Transparência do marca-texto (opacidade 0,1 a 0,9; padrão 0,4), lembrada neste navegador. */
function mvOpGuardada() { try { const v = Number(localStorage.getItem("vertice_mv_op_marca")); return v >= 0.1 && v <= 0.9 ? v : 0.4; } catch (e) { return 0.4; } }
function mvOpMarca(transp) {
  const op = Math.round(Math.max(0.1, Math.min(0.9, 1 - Number(transp) / 100)) * 100) / 100; MV.opMarca = op;
  try { localStorage.setItem("vertice_mv_op_marca", String(op)); } catch (e) {}
  if (mvSelTipo() === "marca") mvMudarSel({ op }); mvBarra();
}
const mvP = p => `${mvR(p[0])},${mvR(p[1])}`;
const mvLista = () => (MV.marcas[MV.pag] = MV.marcas[MV.pag] || []);
const mvLarg = (t, fs) => String(t || "").length * fs * 0.56;

function montarMV() {
  if (document.getElementById("medv")) return;
  const d = document.createElement("dialog"); d.id = "medv"; d.className = "medv";
  d.innerHTML = `<div class="mv-topo">
      <button class="bt-sec" onclick="fecharMedicao()">← Fechar</button><b class="mv-nome" id="mvNome"></b><span class="mv-st" id="mvSt"></span><span class="espaco"></span>
      <span class="mv-grupo"><button class="bt-ic" id="mvAnt" onclick="mvPagina(-1)" title="Página anterior">‹</button><span id="mvPag" class="mv-num"></span><button class="bt-ic" id="mvProx" onclick="mvPagina(1)" title="Próxima página">›</button></span>
      <span class="mv-grupo"><button class="bt-ic" onclick="mvZoomBt(1 / 1.25)" title="Diminuir">−</button><span id="mvZoom" class="mv-num">100%</span><button class="bt-ic" onclick="mvZoomBt(1.25)" title="Aumentar">+</button><button class="bt-sec" onclick="mvAjustar()">Ajustar</button></span>
      <span class="mv-grupo"><button class="bt-ic" id="mvDesf" onclick="mvDesfazer()" title="Desfazer (Ctrl+Z)">↶</button><button class="bt-ic" id="mvRefaz" onclick="mvRefazer()" title="Refazer (Ctrl+Y)">↷</button></span>
      <button class="bt-sec" onclick="mvExportarPdf()" title="Gera um PDF com as marcações por cima do desenho">🖨️ Exportar PDF</button>
      <button class="bt-ic" onclick="MV.lado=!MV.lado;mvPainel()" title="Mostrar ou esconder a lista de comentários e cotas">☰</button></div>
    <div class="mv-corpo"><div class="mv-ferr" id="mvFerr"></div>
      <div class="mv-area" id="mvArea"><div class="mv-folha" id="mvFolha"><canvas id="mvCanvas"></canvas>
        <svg id="mvSvg" xmlns="http://www.w3.org/2000/svg"><g id="mvG"></g><g id="mvT"></g></svg></div><div class="mv-carregando" id="mvCarr">Carregando o desenho…</div></div>
      <aside class="mv-lado" id="mvLado"></aside></div>`;
  document.body.appendChild(d);
  const svg = d.querySelector("#mvSvg"), area = d.querySelector("#mvArea");
  svg.addEventListener("pointerdown", mvDown); svg.addEventListener("pointermove", mvMove); svg.addEventListener("pointerup", mvUp); svg.addEventListener("pointercancel", mvUp);
  svg.addEventListener("dblclick", mvDuplo);
  area.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); mvZoom(MV.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY); }, { passive: false });
  d.addEventListener("cancel", e => { e.preventDefault(); if (MV.tmp || MV.cota) { MV.tmp = null; MV.cota = null; mvTmp(); } else if (MV.sel) { MV.sel = null; mvDesenharFormas(); } else fecharMedicao(); });
  document.addEventListener("keydown", mvTecla);
  window.addEventListener("resize", () => { if (document.getElementById("medv")?.open) mvPainel(); });
}
async function abrirMedicao(id, pag, selId) {
  const r = medReg(id); if (!r) return;
  return mvAbrir({ reg: r, nome: r.dados.nome || "Desenho", pdf: medEhPdf(r.dados), paginas: r.dados.paginas || 1, marcas: r.dados.marcas, pode: medPode(r), pag, selId,
    url: () => urlMed(r),
    aoCarregar: N => { if (MV.pode && r.dados.paginas !== N) { r.dados.paginas = N; gravarMed([{ ...r, dados: { ...r.dados, paginas: N } }], true); } },
    salvar: async (marcas, n, N) => {
      const reg = { ...MV.reg, atualizado_em: medAgora(), dados: { ...MV.reg.dados, marcas, nMarcas: n, paginas: N } };
      const ok = await gravarMed([reg], true);
      if (ok && MV.reg?.id === reg.id) MV.reg = reg;
      return ok;
    } });
}
/**
 * Abre um desenho no visor de marcação. [o] diz de onde vem e para onde vão as marcações, para o mesmo visor servir à
 * Medição e aos projetos abertos pela Programação: { nome, pdf, paginas, marcas, pode, pag, selId, url(), salvar(marcas, n, N), aoCarregar(N), reg }.
 */
async function mvAbrir(o) {
  montarMV();
  Object.assign(MV, { fonte: o, reg: o.reg || null, doc: null, img: null, pag: Math.max(1, o.pag || 1), N: o.paginas || 1, marcas: JSON.parse(JSON.stringify(o.marcas || {})), sel: o.selId || null,
    desf: [], refaz: [], tmp: null, cota: null, arrasto: null, sujo: false, pode: !!o.pode, lado: innerWidth >= 1000 });
  if (!MV.pode) MV.ferr = "sel";
  const d = document.getElementById("medv"); if (!d.open) d.showModal(); document.body.classList.add("sem-rolagem");
  document.getElementById("mvNome").textContent = o.nome || "Desenho";
  document.getElementById("mvG").innerHTML = ""; document.getElementById("mvT").innerHTML = "";
  const carr = document.getElementById("mvCarr"); carr.hidden = false; carr.textContent = "Carregando o desenho…";
  mvBarra(); mvPainel(); mvStatus(MV.pode ? "" : "so");
  try {
    const url = await o.url(); if (!url) throw new Error("Arquivo não encontrado no servidor.");
    if (o.pdf !== false) { const lib = await carregarPdfJs(); MV.doc = await lib.getDocument({ url }).promise; MV.N = MV.doc.numPages; }
    else { MV.img = await new Promise((ok, erro) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => ok(im); im.onerror = () => erro(new Error("Não foi possível abrir a imagem.")); im.src = url; }); MV.N = 1; }
    if (MV.fonte !== o) return;
    MV.pag = Math.min(MV.pag, MV.N); carr.hidden = true;
    await mvIrPagina(MV.pag, true);
    if (o.selId) mvFocar(o.selId);
    o.aoCarregar?.(MV.N);
  } catch (e) { carr.hidden = false; carr.textContent = e.message || String(e); }
}
async function fecharMedicao() {
  await mvSalvar();
  const d = document.getElementById("medv"); d?.close(); document.body.classList.remove("sem-rolagem");
  try { MV.doc?.destroy(); } catch (e) {}
  const fonte = MV.fonte;
  MV.doc = null; MV.img = null; MV.reg = null; MV.fonte = null; desenhar();
  fonte?.aoFechar?.();
}
async function mvIrPagina(n, ajustar) {
  MV.pag = Math.max(1, Math.min(MV.N, n)); MV.sel = MV.sel && mvLista().some(s => s.id === MV.sel) ? MV.sel : null; MV.tmp = null; MV.cota = null;
  if (MV.doc) { const p = await MV.doc.getPage(MV.pag), vp = p.getViewport({ scale: 1 }); MV.W = vp.width; MV.H = vp.height; }
  else if (MV.img) { MV.W = MV.img.naturalWidth; MV.H = MV.img.naturalHeight; }
  document.getElementById("mvSvg").setAttribute("viewBox", `0 0 ${MV.W} ${MV.H}`);
  if (ajustar || !MV.z) mvAjustar(true); else mvTamanho();
  mvRender(); mvDesenharFormas(); mvTmp(); mvBarra(); mvPainel();
}
function mvPagina(d) { mvIrPagina(MV.pag + d, true); }
function mvTamanho() {
  const w = MV.W * MV.z, h = MV.H * MV.z, f = document.getElementById("mvFolha"), c = document.getElementById("mvCanvas"), s = document.getElementById("mvSvg");
  f.style.width = w + "px"; f.style.height = h + "px"; c.style.width = w + "px"; c.style.height = h + "px"; s.setAttribute("width", w); s.setAttribute("height", h);
  document.getElementById("mvZoom").textContent = Math.round(MV.z * 100) + "%";
}
function mvAjustar(sem) {
  const a = document.getElementById("mvArea"); if (!a) return;
  MV.z = Math.max(0.05, Math.min((a.clientWidth - 32) / MV.W, (a.clientHeight - 32) / MV.H));
  mvTamanho(); if (!sem) { mvRender(); mvDesenharFormas(); }
}
/** Zoom mantendo parado o ponto da folha que está debaixo do mouse (ou do centro da tela). */
function mvZoom(nz, cx, cy) {
  const a = document.getElementById("mvArea"), s = document.getElementById("mvSvg"); nz = Math.max(0.05, Math.min(12, nz));
  if (cx == null) { const ra = a.getBoundingClientRect(); cx = ra.left + ra.width / 2; cy = ra.top + ra.height / 2; }
  const r0 = s.getBoundingClientRect(), px = (cx - r0.left) / MV.z, py = (cy - r0.top) / MV.z;
  MV.z = nz; mvTamanho();
  const r1 = s.getBoundingClientRect(); a.scrollLeft += r1.left + px * nz - cx; a.scrollTop += r1.top + py * nz - cy;
  clearTimeout(mvZoom.t); mvZoom.t = setTimeout(() => { mvRender(); mvDesenharFormas(); }, 120);
}
function mvZoomBt(f) { mvZoom(MV.z * f); }
/** Desenha a página num canvas fora da tela e só troca quando terminar (não pisca ao dar zoom). */
async function mvRender() {
  const tk = ++MV.tk, vis = document.getElementById("mvCanvas"); if (!vis) return;
  let s = MV.z * (window.devicePixelRatio || 1);
  if (MV.W * s * MV.H * s > 2.4e7) s = Math.sqrt(2.4e7 / (MV.W * MV.H));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(MV.W * s)); c.height = Math.max(1, Math.round(MV.H * s));
  const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  try {
    if (MV.doc) { const p = await MV.doc.getPage(MV.pag); if (tk !== MV.tk) return; try { MV.tarefa?.cancel(); } catch (e) {}
      MV.tarefa = p.render({ canvasContext: ctx, viewport: p.getViewport({ scale: s }) }); await MV.tarefa.promise; }
    else if (MV.img) ctx.drawImage(MV.img, 0, 0, c.width, c.height);
  } catch (e) { if (!/cancel/i.test(e?.name + e?.message)) console.warn(e); return; }
  if (tk !== MV.tk) return;
  vis.width = c.width; vis.height = c.height; vis.getContext("2d").drawImage(c, 0, 0);
}

// ---- Formas em SVG (coordenadas da folha)
function mvPonta(a, b, tam, cor) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return `<path d="M${mvP(b)}L${mvP([b[0] - tam * Math.cos(ang - 0.42), b[1] - tam * Math.sin(ang - 0.42)])}L${mvP([b[0] - tam * Math.cos(ang + 0.42), b[1] - tam * Math.sin(ang + 0.42)])}Z" fill="${cor}" stroke="none"/>`;
}
function mvNuvem(x, y, w, h, r) {
  const pts = [], lado = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / (2 * r))); for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); };
  lado(x, y, x + w, y); lado(x + w, y, x + w, y + h); lado(x + w, y + h, x, y + h); lado(x, y + h, x, y);
  let d = `M${mvP(pts[0])}`;
  for (let i = 1; i <= pts.length; i++) { const p = pts[i % pts.length], q = pts[i - 1], rr = mvR(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2 + 0.01); d += `A${rr},${rr} 0 0 1 ${mvP(p)}`; }
  return d + "Z";
}
const mvCaixa = P => { const x = Math.min(P[0][0], P[1][0]), y = Math.min(P[0][1], P[1][1]); return [x, y, Math.abs(P[1][0] - P[0][0]), Math.abs(P[1][1] - P[0][1])]; };
const mvTxtLinhas = (txt, fs, x, ancora = "start") => String(txt || "").split("\n").map((l, i) => `<tspan x="${mvR(x)}" dy="${i ? mvR(fs * 1.25) : 0}">${esc(l) || " "}</tspan>`).join("");
/** Geometria da cota: pontos medidos a e b, linha de cota deslocada até o ponto c (como a DIMALIGNED do AutoCAD). */
function mvGeoCota(s) {
  const [a, b] = s.pts, c = s.pts[2] || b, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux;
  const off = (c[0] - a[0]) * nx + (c[1] - a[1]) * ny, sg = off >= 0 ? 1 : -1;
  return { a, b, a2: [a[0] + nx * off, a[1] + ny * off], b2: [b[0] + nx * off, b[1] + ny * off], nx, ny, off, sg, ang: Math.atan2(uy, ux) * 180 / Math.PI, L };
}
/** 5 tipos de balão de comentário (pedido do MARLON, 20/11/2026). */
const MV_BALOES = [["balao", "Balão", `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="3"/></svg>`],
  ["nuvem", "Nuvem", `<svg viewBox="0 0 24 24"><path d="M6 8a2 2 0 0 1 4-1 2 2 0 0 1 4 0 2 2 0 0 1 4 1 2 2 0 0 1 0 4 2 2 0 0 1-4 1 2 2 0 0 1-4 0 2 2 0 0 1-4-1 2 2 0 0 1 0-4z"/></svg>`],
  ["oval", "Oval", `<svg viewBox="0 0 24 24"><ellipse cx="12" cy="11" rx="9" ry="6"/></svg>`],
  ["nota", "Post-it", `<svg viewBox="0 0 24 24"><path d="M4 4h16v11l-5 5H4z" fill="#FFF59D"/><path d="M15 20v-5h5"/></svg>`],
  ["destaque", "Destaque (cheio)", `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="2" fill="currentColor"/></svg>`]];
let mvCtxMed = null;
/** Largura real do texto (mesma fonte do desenho). */
function mvMedir(t, fs) {
  try { mvCtxMed = mvCtxMed || document.createElement("canvas").getContext("2d"); mvCtxMed.font = `500 ${fs}px 'IBM Plex Sans', Inter, Arial, sans-serif`; return mvCtxMed.measureText(t).width; } catch (e) { return mvLarg(t, fs); }
}
/** Quebra o texto em linhas que cabem na largura (palavra grande demais é cortada). */
function mvQuebrar(txt, fs, larg) {
  const out = [];
  String(txt || "").split("\n").forEach(par => {
    let lin = "";
    par.split(/\s+/).filter(Boolean).forEach(p => {
      while (mvMedir(p, fs) > larg && p.length > 1) { // palavra maior que a caixa
        if (lin) { out.push(lin); lin = ""; }
        let k = p.length; while (k > 1 && mvMedir(p.slice(0, k), fs) > larg) k--;
        out.push(p.slice(0, k)); p = p.slice(k);
      }
      const t = lin ? lin + " " + p : p;
      if (lin && mvMedir(t, fs) > larg) { out.push(lin); lin = p; } else lin = t;
    });
    out.push(lin);
  });
  return out.length ? out : [""];
}
/** Caixa do balão (centro em pts[1]; largura s.w e altura s.h quando o usuário ajustou) e o ponto da borda por onde sai
 * a seta até o alvo (pts[0]). O texto quebra sozinho na largura da caixa. */
function mvGeoBolha(s) {
  const fs = s.fs || 12, est = s.estilo || "balao", oval = est === "oval", nuv = est === "nuvem";
  const pad = fs * (nuv ? 1.1 : 0.6), fator = oval ? 0.72 : 1;
  const natural = Math.max(...String(s.txt || "").split("\n").map(l => mvMedir(l, fs)), fs * 2);
  // O balão se ajusta ao texto: a largura é a do texto (até o limite que o usuário arrastou nas alças, onde o texto quebra)
  // e a altura é sempre a das linhas.
  const justo = natural / fator + pad * 2, bw = Math.max(fs * 4, s.w ? Math.min(s.w, justo) : Math.min(natural, fs * 18) / fator + pad * 2);
  const linhas = mvQuebrar(s.txt, fs, Math.max(fs, bw * fator - pad * 2));
  const conteudo = (linhas.length * fs * 1.25 - fs * 0.25) * (oval ? 1.42 : 1) + pad * 2;
  const bh = Math.max(conteudo, fs * 2);
  const [alvo, cen] = s.pts, x = cen[0] - bw / 2, y = cen[1] - bh / 2, dx = alvo[0] - cen[0], dy = alvo[1] - cen[1];
  const t = oval ? 1 / Math.max(1e-9, Math.hypot(dx / (bw / 2), dy / (bh / 2)))
    : Math.min(Math.abs(dx) > 1e-6 ? (bw / 2) / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-6 ? (bh / 2) / Math.abs(dy) : Infinity);
  return { fs, pad, linhas, bw, bh, x, y, alvo, est, borda: [cen[0] + dx * Math.min(t, 1), cen[1] + dy * Math.min(t, 1)], fora: t < 1 };
}
function mvForma(s, semHit) {
  const c = s.cor || "#E53935", w = s.esp || 2, P = s.pts || [], z = MV.z || 1, hw = mvR(Math.max(w + 4, 14 / z));
  const hit = d => semHit ? "" : `<path d="${d}" class="mv-hit" stroke-width="${hw}"/>`;
  const hitBox = (x, y, ww, hh) => semHit ? "" : `<rect x="${mvR(x)}" y="${mvR(y)}" width="${mvR(ww)}" height="${mvR(hh)}" class="mv-hitbox"/>`;
  let g = "", d;
  if (s.t === "caneta" || s.t === "marca") {
    d = "M" + P.map(mvP).join("L"); if (P.length === 1) d += "l0.1,0";
    g = s.t === "marca" ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w * 6}" stroke-linecap="square" stroke-linejoin="round" opacity="${s.op ?? 0.4}" class="mv-marca"/>`
      : `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    g += hit(d);
  } else if (s.t === "linha" || s.t === "seta") {
    const [a, b] = P, tam = Math.max(8, w * 4), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fim = s.t === "seta" ? [b[0] - (b[0] - a[0]) / L * tam * 0.7, b[1] - (b[1] - a[1]) / L * tam * 0.7] : b;
    d = `M${mvP(a)}L${mvP(b)}`;
    g = `<path d="M${mvP(a)}L${mvP(fim)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>${s.t === "seta" ? mvPonta(a, b, tam, c) : ""}${hit(d)}`;
  } else if (s.t === "ret" || s.t === "nuvem") {
    const [x, y, ww, hh] = mvCaixa(P);
    d = s.t === "ret" ? `M${mvR(x)},${mvR(y)}h${mvR(ww)}v${mvR(hh)}h${mvR(-ww)}Z` : mvNuvem(x, y, ww, hh, Math.max(5, Math.min(18, Math.min(ww, hh) / 6, w * 5)));
    g = `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>${hit(d)}`;
  } else if (s.t === "pintura") {
    const [x, y, ww, hh] = mvCaixa(P);
    d = `M${mvR(x)},${mvR(y)}h${mvR(ww)}v${mvR(hh)}h${mvR(-ww)}Z`;
    g = `<path d="${d}" fill="${c}" fill-opacity=".35" stroke="${c}" stroke-opacity=".6" stroke-width="${Math.min(w, 1)}"/>${hitBox(x, y, ww, hh)}`;
  } else if (s.t === "elipse") {
    const [x, y, ww, hh] = mvCaixa(P), rx = ww / 2, ry = hh / 2, cx = x + rx, cy = y + ry;
    d = `M${mvR(cx - rx)},${mvR(cy)}a${mvR(rx)},${mvR(ry)} 0 1 0 ${mvR(ww)},0a${mvR(rx)},${mvR(ry)} 0 1 0 ${mvR(-ww)},0Z`;
    g = `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>${hit(d)}`;
  } else if (s.t === "texto") {
    const fs = s.fs || 12, l = String(s.txt || "").split("\n"), [x, y] = P[0];
    g = `<text x="${mvR(x)}" y="${mvR(y + fs)}" font-size="${fs}" fill="${c}" font-family="'IBM Plex Sans', Inter, Arial, sans-serif" font-weight="600">${mvTxtLinhas(s.txt, fs, x)}</text>${hitBox(x, y, Math.max(...l.map(t => mvLarg(t, fs))), l.length * fs * 1.25)}`;
  } else if (s.t === "bolha") {
    const G = mvGeoBolha(s), tam = Math.max(8, w * 4), r = mvR, X = G.x, Y = G.y, W = G.bw, H = G.bh;
    let caixa, corTxt = "#1F2A44";
    if (G.est === "nuvem") caixa = `<path d="${mvNuvem(X, Y, W, H, Math.max(5, Math.min(14, Math.min(W, H) / 7)))}" fill="#fff" fill-opacity=".96" stroke="${c}" stroke-width="${w}"/>`;
    else if (G.est === "oval") caixa = `<ellipse cx="${r(X + W / 2)}" cy="${r(Y + H / 2)}" rx="${r(W / 2)}" ry="${r(H / 2)}" fill="#fff" fill-opacity=".96" stroke="${c}" stroke-width="${w}"/>`;
    else if (G.est === "nota") { const d = Math.min(W, H) * 0.22;
      caixa = `<path d="M${r(X)},${r(Y)}h${r(W)}v${r(H - d)}l${r(-d)},${r(d)}h${r(-(W - d))}Z" fill="#FFF59D" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/><path d="M${r(X + W)},${r(Y + H - d)}h${r(-d)}v${r(d)}" fill="#F0DC5A" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`; }
    else if (G.est === "destaque") { caixa = `<rect x="${r(X)}" y="${r(Y)}" width="${r(W)}" height="${r(H)}" rx="${r(G.fs * 0.3)}" fill="${c}" stroke="${c}" stroke-width="${w}"/>`; corTxt = "#fff"; }
    else caixa = `<rect x="${r(X)}" y="${r(Y)}" width="${r(W)}" height="${r(H)}" rx="${r(G.fs * 0.5)}" fill="#fff" fill-opacity=".96" stroke="${c}" stroke-width="${w}"/>`;
    const hTxt = G.linhas.length * G.fs * 1.25 - G.fs * 0.25, y0 = Y + (H - hTxt) / 2 + G.fs * 0.85;
    const txt = G.linhas.map((l, i) => `<tspan x="${r(X + W / 2)}" dy="${i ? r(G.fs * 1.25) : 0}">${esc(l) || " "}</tspan>`).join("");
    g = (G.fora ? `<path d="M${mvP(G.borda)}L${mvP(G.alvo)}" stroke="${c}" stroke-width="${w}" fill="none"/>${mvPonta(G.borda, G.alvo, tam, c)}` : "") + caixa
      + `<text x="${r(X + W / 2)}" y="${r(y0)}" font-size="${G.fs}" fill="${corTxt}" text-anchor="middle" font-family="'IBM Plex Sans', Inter, Arial, sans-serif" font-weight="${G.est === "destaque" ? 700 : 500}">${txt}</text>`
      + (G.fora ? hit(`M${mvP(G.borda)}L${mvP(G.alvo)}`) : "") + hitBox(X, Y, W, H);
    // Selecionado: alças nos 4 cantos para ajustar o tamanho e uma na ponta da seta para mudar o ponto.
    if (!semHit && MV.sel === s.id && MV.pode) { const a = Math.max(5, 9 / z), al = (k, px, py, cur) => `<rect data-alca="${k}" x="${r(px - a / 2)}" y="${r(py - a / 2)}" width="${r(a)}" height="${r(a)}" class="mv-alca" style="cursor:${cur}" stroke-width="${r(1.2 / z)}"/>`;
      g += `<rect x="${r(X)}" y="${r(Y)}" width="${r(W)}" height="${r(H)}" class="mv-quadro" stroke-width="${r(1 / z)}" stroke-dasharray="${r(4 / z)}"/>`
        + al("no", X, Y, "nwse-resize") + al("ne", X + W, Y, "nesw-resize") + al("so", X, Y + H, "nesw-resize") + al("se", X + W, Y + H, "nwse-resize")
        + `<circle data-alca="alvo" cx="${r(G.alvo[0])}" cy="${r(G.alvo[1])}" r="${r(a * 0.6)}" class="mv-alca" style="cursor:move" stroke-width="${r(1.2 / z)}"/>`; }
  } else if (s.t === "cota") {
    const C = mvGeoCota(s), fs = s.fs || 12, gap = fs * 0.25, ext = fs * 0.4, tam = Math.max(6, fs * 0.65), ww = Math.max(0.5, w * 0.6);
    const ex = (p, p2) => Math.abs(C.off) > gap ? `M${mvP([p[0] + C.nx * C.sg * gap, p[1] + C.ny * C.sg * gap])}L${mvP([p2[0] + C.nx * C.sg * ext, p2[1] + C.ny * C.sg * ext])}` : "";
    let ang = C.ang; if (ang > 89.5) ang -= 180; else if (ang <= -90.5) ang += 180; // texto sempre de pé (vertical lê de baixo para cima, como no AutoCAD)
    const mid = [(C.a2[0] + C.b2[0]) / 2, (C.a2[1] + C.b2[1]) / 2], txt = s.txt || "?";
    d = `M${mvP(C.a2)}L${mvP(C.b2)}${ex(C.a, C.a2)}${ex(C.b, C.b2)}`;
    g = `<path d="${d}" stroke="${c}" stroke-width="${ww}" fill="none"/>${mvPonta(C.b2, C.a2, tam, c)}${mvPonta(C.a2, C.b2, tam, c)}
      <g transform="translate(${mvP(mid)}) rotate(${mvR(ang)})"><text x="0" y="${mvR(-gap * 1.4)}" font-size="${fs}" fill="${c}" text-anchor="middle" font-family="'IBM Plex Sans', Inter, Arial, sans-serif" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${mvR(fs * 0.22)}" stroke-linejoin="round">${esc(txt)}</text>${hitBox(-mvLarg(txt, fs) / 2, -gap * 1.4 - fs, mvLarg(txt, fs), fs * 1.1)}</g>${hit(d)}`;
  }
  return semHit ? g : `<g data-id="${esc(s.id || "")}" class="mv-f ${MV.sel && s.id === MV.sel ? "sel" : ""}">${g}</g>`;
}
function mvDesenharFormas() { const g = document.getElementById("mvG"); if (g) g.innerHTML = mvLista().map(s => mvForma(s)).join(""); }
/** Forma sendo desenhada (e a prévia da cota entre os cliques). */
function mvTmp() {
  const t = document.getElementById("mvT"); if (!t) return;
  let h = MV.tmp ? mvForma(MV.tmp, true) : "";
  if (MV.cota) { const k = MV.cota, cor = MV.cor;
    if (!k.b && k.m) h += `<path d="M${mvP(k.a)}L${mvP(k.m)}" stroke="${cor}" stroke-width="${1 / MV.z}" stroke-dasharray="${4 / MV.z}"/>`;
    if (k.b) h += mvForma({ t: "cota", pts: [k.a, k.b, k.m || k.b], cor, esp: MV.esp, fs: MV.fs, txt: "medida" }, true);
    h += [k.a, k.b].filter(Boolean).map(p => `<circle cx="${mvR(p[0])}" cy="${mvR(p[1])}" r="${mvR(3 / MV.z)}" fill="${cor}"/>`).join(""); }
  t.innerHTML = h;
}

// ---- Mouse, caneta e dedo
function mvXY(e) { const r = document.getElementById("mvSvg").getBoundingClientRect(); return [(e.clientX - r.left) * MV.W / r.width, (e.clientY - r.top) * MV.H / r.height]; }
function mvAlvo(e) { const el = (e.target?.closest ? e.target : null)?.closest("[data-id]"); return el ? el.dataset.id : null; }
function mvAntes() { MV.desf.push({ pag: MV.pag, l: JSON.stringify(mvLista()) }); if (MV.desf.length > 80) MV.desf.shift(); MV.refaz = []; }
function mvMudou() { MV.sujo = true; mvDesenharFormas(); mvBarra(); mvPainel(); mvSalvarDepois(); }
const mvQuem = () => estado.perfil?.nome || estado.perfil?.email || "";
function mvNova(s) { return { id: "f" + Math.random().toString(36).slice(2, 10), cor: s.t === "marca" ? MV.corMarca : MV.cor, ...(s.t === "marca" ? { op: MV.opMarca } : {}), esp: MV.esp, fs: MV.fs, por: mvQuem(), em: medAgora(), ...s, pts: s.pts.map(p => [mvR(p[0]), mvR(p[1])]) }; }
function mvApagar(id) { if (!mvLista().some(s => s.id === id)) return; mvAntes(); MV.marcas[MV.pag] = mvLista().filter(s => s.id !== id); if (MV.sel === id) MV.sel = null; mvMudou(); }

function mvDown(e) {
  const svg = e.currentTarget; MV.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (MV.ptrs.size === 2) { // dois dedos: zoom de pinça (cancela o que estava desenhando)
    const [p, q] = [...MV.ptrs.values()]; MV.tmp = null; MV.arrasto = null; mvTmp();
    MV.pinch = { d: Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, z: MV.z }; return;
  }
  if (e.button === 2) return;
  try { svg.setPointerCapture(e.pointerId); } catch (er) {}
  const alca = e.target?.closest?.("[data-alca]")?.dataset.alca;
  if (alca && MV.pode && MV.sel) { const s = mvLista().find(x => x.id === MV.sel); if (s) { const G = mvGeoBolha(s);
    MV.arrasto = { tipo: "alca", alca, s, antes: JSON.stringify(mvLista()), caixa: [G.x, G.y, G.bw, G.bh] }; return; } }
  // Dois toques/cliques seguidos no mesmo balão, texto ou cota: edita o texto (funciona também no tablet).
  { const id0 = mvAlvo(e), agora = Date.now(), ult = MV.ultToque;
    MV.ultToque = { id: id0, t: agora, x: e.clientX, y: e.clientY };
    if (id0 && MV.pode && ult && ult.id === id0 && agora - ult.t < 450 && Math.hypot(e.clientX - ult.x, e.clientY - ult.y) < 12) {
      const s0 = mvLista().find(x => x.id === id0);
      if (s0 && ["bolha", "texto", "cota"].includes(s0.t)) { MV.ultToque = null; MV.tmp = null; MV.cota = null; mvTmp(); MV.sel = id0; mvDesenharFormas(); mvPainel(); mvBarra(); mvEditarTexto(id0); return; } } }
  const p = mvXY(e), alvo = mvAlvo(e), f = e.button === 1 ? "mao" : MV.pode ? MV.ferr : (MV.ferr === "mao" ? "mao" : "sel");
  const a = document.getElementById("mvArea");
  if (f === "mao" || (f === "sel" && !alvo)) { if (f === "sel" && MV.sel) { MV.sel = null; mvDesenharFormas(); mvPainel(); } MV.arrasto = { tipo: "pan", x: e.clientX, y: e.clientY, sl: a.scrollLeft, st: a.scrollTop }; return; }
  if (f === "sel") {
    MV.sel = alvo; mvDesenharFormas(); mvPainel(); mvBarra();
    if (MV.pode) { const s = mvLista().find(x => x.id === alvo); if (s) MV.arrasto = { tipo: "mover", p, orig: JSON.stringify(s.pts), antes: JSON.stringify(mvLista()), s }; }
    return;
  }
  if (f === "borracha") { if (alvo) mvApagar(alvo); MV.arrasto = { tipo: "borracha" }; return; }
  if (f === "caneta" || f === "marca") { MV.tmp = mvNova({ t: f, pts: [p] }); MV.tmp.pts = [p]; mvTmp(); return; }
  if (["linha", "seta", "ret", "elipse", "nuvem", "pintura"].includes(f)) { MV.tmp = mvNova({ t: f, pts: [p, p] }); MV.tmp.pts = [p, p]; mvTmp(); return; }
  if (f === "bolha" && alvo && mvLista().find(x => x.id === alvo)?.t === "bolha") { // clicar num balão: seleciona para ajustar
    MV.ferr = "sel"; MV.sel = alvo; mvDesenharFormas(); mvPainel(); mvBarra(); const s = mvLista().find(x => x.id === alvo);
    MV.arrasto = { tipo: "mover", p, orig: JSON.stringify(s.pts), antes: JSON.stringify(mvLista()), s }; return; }
  if (f === "bolha") { MV.tmp = mvNova({ t: "bolha", pts: [p, p], txt: "…", estilo: MV.balao }); MV.tmp.pts = [p, p]; MV.tmp.p0 = [e.clientX, e.clientY]; mvTmp(); return; }
  if (f === "texto") { mvPedirTexto("Texto", "", t => { mvAntes(); mvLista().push(mvNova({ t: "texto", pts: [p], txt: t })); mvMudou(); }); return; }
  if (f === "cota") {
    const k = MV.cota;
    if (!k) { MV.cota = { a: p, m: p }; mvTmp(); return; }
    if (!k.b) { k.b = mvOrto(k.a, p); if (Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1]) < 2 / MV.z) { k.b = null; return; } k.m = k.b; mvTmp(); return; }
    const pts = [k.a, k.b, p]; MV.cota = null; mvTmp();
    mvPedirTexto("Medida da cota", "", t => { mvAntes(); const s = mvNova({ t: "cota", pts, txt: t, val: mvNumMedida(t) }); mvLista().push(s); MV.sel = s.id; mvMudou(); }, true);
  }
}
/** Com "Orto" ligado (como o F8 do AutoCAD), o 2º ponto da cota fica na horizontal ou na vertical do 1º. */
function mvOrto(a, p) { return !MV.orto ? p : Math.abs(p[0] - a[0]) >= Math.abs(p[1] - a[1]) ? [p[0], a[1]] : [a[0], p[1]]; }
function mvMove(e) {
  if (MV.ptrs.has(e.pointerId)) MV.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (MV.pinch && MV.ptrs.size >= 2) { const [p, q] = [...MV.ptrs.values()]; mvZoom(MV.pinch.z * Math.hypot(p[0] - q[0], p[1] - q[1]) / MV.pinch.d, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); return; }
  const p = mvXY(e), A = MV.arrasto;
  if (A?.tipo === "pan") { const a = document.getElementById("mvArea"); a.scrollLeft = A.sl - (e.clientX - A.x); a.scrollTop = A.st - (e.clientY - A.y); return; }
  if (A?.tipo === "alca") {
    const s = A.s; A.moveu = true;
    if (A.alca === "alvo") s.pts[0] = [mvR(p[0]), mvR(p[1])];
    else { const [x, y, w, h] = A.caixa, fx = A.alca.includes("o") && !A.alca.includes("e") ? x + w : x, fy = A.alca.startsWith("n") ? y + h : y; // canto oposto fica parado
      const mx = Math.max((s.fs || 12) * 3, Math.abs(p[0] - fx)), my = Math.max((s.fs || 12) * 1.5, Math.abs(p[1] - fy));
      const nx = p[0] >= fx ? fx : fx - mx, ny = p[1] >= fy ? fy : fy - my;
      s.w = mvR(mx); s.h = mvR(my); s.pts[1] = [mvR(nx + mx / 2), mvR(ny + my / 2)]; }
    mvDesenharFormas(); return;
  }
  if (A?.tipo === "mover") { const dx = p[0] - A.p[0], dy = p[1] - A.p[1]; A.s.pts = JSON.parse(A.orig).map(q => [mvR(q[0] + dx), mvR(q[1] + dy)]); A.moveu = A.moveu || Math.hypot(dx, dy) > 0.5; mvDesenharFormas(); return; }
  if (A?.tipo === "borracha") { const el = document.elementFromPoint(e.clientX, e.clientY), id = el?.closest?.("[data-id]")?.dataset.id; if (id) mvApagar(id); return; }
  if (MV.tmp) {
    if (MV.tmp.t === "caneta" || MV.tmp.t === "marca") { const u = MV.tmp.pts[MV.tmp.pts.length - 1]; if (Math.hypot(p[0] - u[0], p[1] - u[1]) * MV.z >= 1.5) MV.tmp.pts.push(p); }
    else MV.tmp.pts[1] = e.shiftKey && MV.tmp.t !== "bolha" ? mvQuadrado(MV.tmp.t, MV.tmp.pts[0], p) : p;
    mvTmp(); return;
  }
  if (MV.cota) { MV.cota.m = MV.cota.b ? p : mvOrto(MV.cota.a, p); mvTmp(); }
}
/** Shift: linha/seta em 0°, 45° ou 90°; retângulo/elipse/nuvem com lados iguais. */
function mvQuadrado(t, a, p) {
  const dx = p[0] - a[0], dy = p[1] - a[1];
  if (t === "linha" || t === "seta") { const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, L = Math.hypot(dx, dy); return [a[0] + L * Math.cos(ang), a[1] + L * Math.sin(ang)]; }
  const m = Math.max(Math.abs(dx), Math.abs(dy)); return [a[0] + Math.sign(dx || 1) * m, a[1] + Math.sign(dy || 1) * m];
}
function mvUp(e) {
  MV.ptrs.delete(e.pointerId);
  if (MV.pinch) { if (MV.ptrs.size < 2) MV.pinch = null; return; }
  const A = MV.arrasto; MV.arrasto = null;
  if ((A?.tipo === "mover" || A?.tipo === "alca") && A.moveu) { MV.desf.push({ pag: MV.pag, l: A.antes }); MV.refaz = []; mvMudou(); return; }
  const t = MV.tmp; if (!t) return; MV.tmp = null; mvTmp();
  const P = t.pts, tam = P.length > 1 ? Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) * MV.z : 0;
  if ((t.t === "caneta" || t.t === "marca") && t.pts.length < 2) return; // só um clique (ex.: duplo clique para editar) não risca
  if (t.t === "caneta" || t.t === "marca") { mvAntes(); mvLista().push(mvNova(t)); mvMudou(); return; }
  if (t.t === "bolha") {
    if (tam < 8) t.pts[1] = [P[0][0] + 60 / MV.z, P[0][1] - 45 / MV.z]; // só clicou: o balão fica em cima, à direita do ponto
    mvPedirTexto("Comentário do balão", "", txt => { mvAntes(); const s = mvNova({ ...t, txt }); mvLista().push(s); MV.sel = null; mvMudou(); });
    return;
  }
  if (tam < 4) return; // clique sem arrastar não cria forma
  mvAntes(); mvLista().push(mvNova(t)); mvMudou();
}
/** Duplo clique num balão, texto ou cota abre a edição do texto, com qualquer ferramenta. Procura pelo ponto do clique
 * (com o ponteiro capturado, o alvo do evento é a folha inteira). */
function mvDuplo(e) {
  const id = mvAlvo(e) || document.elementsFromPoint(e.clientX, e.clientY).map(el => el.closest?.("[data-id]")?.dataset.id).find(Boolean);
  const s = id && mvLista().find(x => x.id === id); if (!s || !MV.pode || document.getElementById("dlg")?.open) return;
  MV.tmp = null; MV.cota = null; mvTmp(); MV.sel = id; mvDesenharFormas(); mvPainel(); mvBarra();
  if (["texto", "bolha", "cota"].includes(s.t)) mvEditarTexto(id);
}
function mvEditarTexto(id) {
  const s = mvLista().find(x => x.id === id); if (!s) return;
  mvPedirTexto(s.t === "cota" ? "Medida da cota" : s.t === "bolha" ? "Comentário do balão" : "Texto", s.txt || "", t => { mvAntes(); s.txt = t; if (s.t === "cota") s.val = mvNumMedida(t); mvMudou(); }, s.t === "cota");
}
/** Janela para digitar o texto, o comentário do balão ou a medida da cota. */
/** Medida da cota no padrão numérico com 2 casas (0,00), pedido do MARLON 20/11/2026. Aceita "3,25", "3.25", "1.234,5" ou "3". */
function mvNumMedida(t) {
  let v = String(t || "").trim().replace(/\s/g, "");
  if (!/^-?[\d.,]+$/.test(v) || !/\d/.test(v)) return NaN;
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  else if ((v.match(/\./g) || []).length > 1) { const k = v.lastIndexOf("."); v = v.slice(0, k).replace(/\./g, "") + v.slice(k); }
  const n = Number(v); return isFinite(n) ? n : NaN;
}
const mvFmtMedida = n => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function mvPedirTexto(titulo, atual, ok, cota) {
  const campo = cota ? `<label>Medida<input id="mv_txt" value="${esc(atual)}" placeholder="0,00" inputmode="decimal"></label><p class="mudo" style="font-size:13px;margin:0">Digite só o número. A cota sai sempre com 2 casas: 3,25 · 12,50 · 1.234,00.</p>`
    : `<label>${titulo}<textarea id="mv_txt" rows="4" placeholder="Escreva aqui. Enter + Shift quebra a linha.">${esc(atual)}</textarea></label>`;
  dialogo(titulo, campo, [{ texto: "Cancelar" }, { texto: "OK", classe: "primario", acao: () => { const t = val("mv_txt").replace(/\s+$/, ""); if (!t.trim()) { aviso(cota ? "Digite a medida." : "Escreva o texto."); return false; }
    if (cota) { const n = mvNumMedida(t); if (!isFinite(n)) { aviso("Digite só o número da medida, por exemplo 3,25."); return false; } ok(mvFmtMedida(n)); return; } ok(t); } }]);
  const el = document.getElementById("mv_txt");
  el?.addEventListener("keydown", ev => { if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); document.querySelector("#dlg .dlg-botoes .primario")?.click(); } });
}
function mvTecla(e) {
  const d = document.getElementById("medv"); if (!d?.open || document.getElementById("dlg")?.open) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || "")) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); e.shiftKey ? mvRefazer() : mvDesfazer(); return; }
  if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); mvRefazer(); return; }
  if ((k === "enter" || k === "f2") && MV.sel && MV.pode && ["bolha", "texto", "cota"].includes(mvSelTipo())) { e.preventDefault(); mvEditarTexto(MV.sel); return; }
  if ((k === "delete" || k === "backspace") && MV.sel && MV.pode) { e.preventDefault(); mvApagar(MV.sel); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === "pageup") return mvPagina(-1); if (k === "pagedown") return mvPagina(1);
  if (k === "f8" || (k === "o" && MV.ferr === "cota")) { e.preventDefault(); MV.orto = !MV.orto; mvBarra(); return; }
  const f = MV_FERR.find(x => x[3] === k); if (f) mvFerr(f[0]);
}
function mvFerr(k) { if (!MV.pode && !["sel", "mao"].includes(k)) return; if (k !== MV.ferr && k !== "sel") { MV.sel = null; mvDesenharFormas(); } MV.ferr = k; MV.tmp = null; MV.cota = null; mvTmp(); mvBarra(); }
function mvCor(c) { if (MV.ferr === "marca") MV.corMarca = c; else MV.cor = c; mvMudarSel({ cor: c }); mvBarra(); }
function mvEsp(n) { MV.esp = n; mvMudarSel({ esp: n }); mvBarra(); }
function mvFonte(n) { MV.fs = n; mvMudarSel({ fs: n }); mvBarra(); }
/** Mudar cor/espessura/letra com uma marcação selecionada muda a marcação também. */
function mvMudarSel(m) { const s = MV.sel && mvLista().find(x => x.id === MV.sel); if (!s || !MV.pode) return; mvAntes(); Object.assign(s, m); mvMudou(); }
const mvSelForma = () => (MV.sel && mvLista().find(x => x.id === MV.sel)) || null;
const mvSelTipo = () => mvSelForma()?.t || "";
/** Escolhe o tipo de balão; com um balão selecionado, troca o tipo dele. */
function mvBalao(k) { if (MV.ferr === "bolha") MV.balao = k; else if (mvSelTipo() === "bolha") mvMudarSel({ estilo: k }); mvBarra(); }
function mvDesfazer() { const u = MV.desf.pop(); if (!u) return; MV.refaz.push({ pag: u.pag, l: JSON.stringify(MV.marcas[u.pag] || []) }); MV.marcas[u.pag] = JSON.parse(u.l); mvVolta(u.pag); }
function mvRefazer() { const u = MV.refaz.pop(); if (!u) return; MV.desf.push({ pag: u.pag, l: JSON.stringify(MV.marcas[u.pag] || []) }); MV.marcas[u.pag] = JSON.parse(u.l); mvVolta(u.pag); }
function mvVolta(pag) { MV.sujo = true; mvSalvarDepois(); if (pag !== MV.pag) mvIrPagina(pag, false); else { mvDesenharFormas(); mvBarra(); mvPainel(); } }

// ---- Barra de ferramentas e painel
function mvBarra() {
  const b = document.getElementById("mvFerr"); if (!b) return;
  const corAtual = MV.ferr === "marca" ? MV.corMarca : MV.cor, letra = ["texto", "bolha", "cota"].includes(MV.ferr);
  b.innerHTML = `${MV_FERR.filter(f => MV.pode || ["sel", "mao"].includes(f[0])).map(([k, t, ic]) => `<button class="mv-bt ${MV.ferr === k ? "ativo" : ""}" title="${esc(t)}" aria-label="${esc(t)}" onclick="mvFerr('${k}')">${ic}</button>`).join("")}
    ${MV.pode ? `<span class="mv-sep"></span><div class="mv-cores">${MV_CORES.map(c => `<button class="mv-cor ${c === corAtual ? "ativo" : ""}" style="--c:${c}" title="Cor" onclick="mvCor('${c}')"></button>`).join("")}<label class="mv-cor mv-cor-livre" title="Outra cor" style="--c:${corAtual}"><input type="color" value="${corAtual}" onchange="mvCor(this.value)"></label></div>
    <span class="mv-sep"></span>${MV_ESP.map(([n, t]) => `<button class="mv-esp ${MV.esp === n ? "ativo" : ""}" title="Espessura ${t}" onclick="mvEsp(${n})"><i style="height:${n + 1}px"></i></button>`).join("")}
    ${letra ? `<span class="mv-sep"></span>${MV_FONTE.map(([n, t]) => `<button class="mv-fs ${MV.fs === n ? "ativo" : ""}" title="Tamanho da letra" onclick="mvFonte(${n})">${t}</button>`).join("")}` : ""}
    ${MV.ferr === "bolha" || mvSelTipo() === "bolha" ? `<span class="mv-sep"></span>${MV_BALOES.map(([k, t, ic]) => `<button class="mv-bt mv-balao ${(MV.ferr !== "bolha" && mvSelTipo() === "bolha" ? mvSelForma().estilo || "balao" : MV.balao) === k ? "ativo" : ""}" title="Balão: ${t}" aria-label="Balão: ${t}" onclick="mvBalao('${k}')">${ic}</button>`).join("")}` : ""}
    ${MV.ferr === "marca" || mvSelTipo() === "marca" ? (() => { const op = MV.ferr !== "marca" ? (mvSelForma().op ?? 0.4) : MV.opMarca, tr = Math.round((1 - op) * 100);
      return `<span class="mv-sep"></span><label class="mv-transp" title="Transparência do marca-texto (arraste)"><small>Transp.</small><input type="range" min="10" max="90" step="5" value="${tr}" oninput="this.nextElementSibling.textContent=this.value+'%'" onchange="mvOpMarca(this.value)"><b>${tr}%</b></label>`; })() : ""}
    ${MV.ferr === "cota" ? `<button class="mv-fs mv-orto ${MV.orto ? "ativo" : ""}" title="Orto (F8): cota só na horizontal ou na vertical" onclick="MV.orto=!MV.orto;mvBarra()">ORTO</button>` : ""}
    ${MV.sel && ["bolha", "texto", "cota"].includes(mvSelTipo()) ? `<span class="mv-sep"></span><button class="mv-bt" title="Editar o texto (duplo clique ou Enter)" aria-label="Editar o texto" onclick="mvEditarTexto(MV.sel)">✏️</button>` : ""}
    ${MV.sel ? `${["bolha", "texto", "cota"].includes(mvSelTipo()) ? "" : `<span class="mv-sep"></span>`}<button class="mv-bt" title="Apagar a marcação selecionada (Delete)" onclick="mvApagar(MV.sel)">🗑️</button>` : ""}` : ""}`;
  const pg = document.getElementById("mvPag"); if (pg) pg.textContent = `${MV.pag} / ${MV.N}`;
  const ant = document.getElementById("mvAnt"), prox = document.getElementById("mvProx"); if (ant) ant.disabled = MV.pag <= 1; if (prox) prox.disabled = MV.pag >= MV.N;
  const df = document.getElementById("mvDesf"), rf = document.getElementById("mvRefaz"); if (df) df.disabled = !MV.desf.length || !MV.pode; if (rf) rf.disabled = !MV.refaz.length || !MV.pode;
  const svg = document.getElementById("mvSvg"); if (svg) svg.dataset.ferr = MV.ferr;
}
const MV_ROT = { caneta: "Caneta", marca: "Marca-texto", pintura: "Pintura", linha: "Linha", seta: "Seta", ret: "Retângulo", elipse: "Elipse", nuvem: "Nuvem", texto: "Texto", bolha: "Comentário", cota: "Cota" };
function mvPainel() {
  const el = document.getElementById("mvLado"); if (!el) return;
  el.hidden = !MV.lado; if (!MV.lado) return;
  const todas = Object.entries(MV.marcas).flatMap(([pg, l]) => (l || []).map(s => ({ pg: Number(pg), s }))).sort((a, b) => a.pg - b.pg);
  const com = todas.filter(x => MED_TIPOS_LISTA[x.s.t]), outras = todas.length - com.length;
  const item = x => `<div class="mv-item-box">${MV.pode ? `<span class="mv-item-bts"><button class="bt-ic" title="Editar o texto" onclick="mvEditarMarca(${x.pg},'${esc(x.s.id)}')">✏️</button><button class="bt-ic" title="Excluir" onclick="mvExcluirMarca(${x.pg},'${esc(x.s.id)}')">🗑️</button></span>` : ""}<button class="mv-item ${x.s.id === MV.sel ? "sel" : ""}" onclick="mvIrMarca(${x.pg},'${esc(x.s.id)}')"><span class="med-tipo" style="--c:${esc(x.s.cor || "#E53935")}">${MV_ROT[x.s.t]}</span><small class="mudo">pág. ${x.pg}</small>
    <span class="mv-item-t">${x.s.t === "cota" ? `<b>${esc(x.s.txt || "—")}</b>` : esc(x.s.txt || "")}</span>${x.s.por ? `<small class="mudo">${esc(x.s.por)}</small>` : ""}</button></div>`;
  el.innerHTML = `<div class="mv-lado-cab"><b>Comentários e cotas</b><span class="mudo">${com.length}</span><span class="espaco"></span><button class="bt-ic" onclick="MV.lado=false;mvPainel()" title="Fechar">✕</button></div>
    <div class="mv-lista">${com.map(item).join("") || `<p class="mudo" style="font-size:13px">Nenhum ainda. Use o balão 💬 (B) para comentar um ponto e a cota ↔ (D) para medir.</p>`}</div>
    ${outras ? `<p class="mudo mv-lado-rod">+ ${outras} marcação(ões) de caneta, marca-texto e formas.</p>` : ""}
    <p class="mudo mv-lado-rod">Duplo clique num texto, balão ou cota para editar. Ctrl + roda do mouse dá zoom; dois dedos no tablet também.</p>`;
}
async function mvExcluirMarca(pg, id) {
  const s = (MV.marcas[pg] || []).find(x => x.id === id); if (!s) return;
  if (!confirm(`Excluir ${s.t === "cota" ? "a cota" : s.t === "bolha" ? "o balão" : "o texto"}${s.txt ? ` "${String(s.txt).slice(0, 60)}"` : ""}?`)) return;
  if (pg !== MV.pag) await mvIrPagina(pg, false);
  mvApagar(id);
}
async function mvEditarMarca(pg, id) { await mvIrMarca(pg, id); mvEditarTexto(id); }
async function mvIrMarca(pg, id) { MV.sel = id; if (pg !== MV.pag) await mvIrPagina(pg, false); else { mvDesenharFormas(); mvPainel(); mvBarra(); } mvFocar(id); }
/** Rola a folha até a marcação. */
function mvFocar(id) {
  const s = mvLista().find(x => x.id === id); if (!s) return; MV.sel = id; mvDesenharFormas(); mvBarra();
  const xs = s.pts.map(p => p[0]), ys = s.pts.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const a = document.getElementById("mvArea"), f = document.getElementById("mvFolha");
  a.scrollLeft = f.offsetLeft + cx * MV.z - a.clientWidth / 2; a.scrollTop = f.offsetTop + cy * MV.z - a.clientHeight / 2;
}
function mvStatus(st) {
  const el = document.getElementById("mvSt"); if (!el) return;
  el.className = "mv-st " + (st || "");
  el.textContent = st === "so" ? "Só visualização" : st === "salvando" ? "Salvando…" : st === "salvo" ? "✓ Salvo" : st === "erro" ? "Não salvou: confira a internet" : "";
}
function mvSalvarDepois() { mvStatus("salvando"); clearTimeout(MV.tSalvar); MV.tSalvar = setTimeout(mvSalvar, 1200); }
async function mvSalvar() {
  clearTimeout(MV.tSalvar);
  if (!MV.sujo || !MV.fonte?.salvar || !MV.pode) return true;
  MV.sujo = false;
  const marcas = Object.fromEntries(Object.entries(MV.marcas).filter(([, l]) => l && l.length)), n = Object.values(marcas).reduce((s, l) => s + l.length, 0);
  let ok = false; try { ok = await MV.fonte.salvar(marcas, n, MV.N); } catch (e) { console.warn(e); }
  if (!ok) MV.sujo = true;
  mvStatus(ok ? "salvo" : "erro");
  return ok;
}
window.addEventListener("beforeunload", e => { if (MV.sujo) { mvSalvar(); e.preventDefault(); e.returnValue = ""; } });

/** PDF novo com cada página do desenho e as marcações por cima (o arquivo original não muda). */
async function mvExportarPdf() {
  if (!window.jspdf?.jsPDF) return aviso("O gerador de PDF ainda está carregando. Tente de novo em alguns segundos.");
  if (!MV.doc && !MV.img) return;
  aviso("Gerando o PDF…");
  let pdf = null;
  for (let pg = 1; pg <= MV.N; pg++) {
    let W, H, c;
    if (MV.doc) { const p = await MV.doc.getPage(pg), vp1 = p.getViewport({ scale: 1 }); W = vp1.width; H = vp1.height;
      const s = Math.min(2.5, Math.sqrt(1.6e7 / (W * H))); c = document.createElement("canvas"); c.width = Math.round(W * s); c.height = Math.round(H * s);
      const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: ctx, viewport: p.getViewport({ scale: s }) }).promise; }
    else { W = MV.img.naturalWidth; H = MV.img.naturalHeight; const s = Math.min(1, Math.sqrt(1.6e7 / (W * H))); c = document.createElement("canvas"); c.width = Math.round(W * s); c.height = Math.round(H * s); c.getContext("2d").drawImage(MV.img, 0, 0, c.width, c.height); }
    const formas = MV.marcas[pg] || [];
    if (formas.length) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="0 0 ${W} ${H}">${formas.map(f => mvForma(f, true)).join("")}</svg>`;
      const im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      try { await im.decode(); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); } catch (e) { console.warn(e); }
    }
    const ori = W > H ? "landscape" : "portrait";
    if (!pdf) pdf = new jspdf.jsPDF({ orientation: ori, unit: "pt", format: [W, H] }); else pdf.addPage([W, H], ori);
    pdf.addImage(c.toDataURL("image/jpeg", 0.9), "JPEG", 0, 0, W, H);
  }
  pdf.save(String(MV.fonte?.nome || "desenho").replace(/\.[^.]+$/, "") + " - marcado.pdf");
}

/** Modo demonstração: uma pasta e um desenho de exemplo já com cota, balão e nuvem. */
function medDemo(agora) {
  const f = (t, pts, x) => ({ id: "fd" + Math.random().toString(36).slice(2, 8), t, pts, cor: "#E53935", esp: 2, fs: 12, por: "Técnica Bruna (demonstração)", em: agora, ...x });
  return [
    { id: "medp:demo1", tipo: "pasta", autor: "demo-tecnico", atualizado_em: agora, dados: { nome: "Área 310 - Elétrica", pai: "", em: agora, dono: "demo-tecnico" } },
    { id: "medp:demo2", tipo: "pasta", autor: "demo-tecnico", atualizado_em: agora, dados: { nome: "Boletim de medição 05", pai: "medp:demo1", em: agora, dono: "demo-tecnico" } },
    { id: "medd:demo1", tipo: "desenho", autor: "demo-tecnico", atualizado_em: agora, dados: { nome: "DE-3010 Planta de estrutura (demonstração).pdf", pasta: "medp:demo1", arquivo: "des/demo1.pdf", mime: "application/pdf", tam: 184320, paginas: 2, em: agora, por: "Técnica Bruna (demonstração)", dono: "demo-tecnico", nMarcas: 4,
      marcas: { 1: [f("cota", [[113.4, 566.9], [1020.5, 566.9], [113.4, 620]], { txt: "24,00", val: 24, cor: "#1762FD" }), f("bolha", [[311.8, 311.8], [420, 230]], { txt: "Pilar P3: conferir prumo antes da medição", estilo: "nota" }),
        f("nuvem", [[700, 120], [880, 250]], {}), f("marca", [[140, 425], [300, 425]], { cor: "#FFEB3B", esp: 2 })] } } }];
}
