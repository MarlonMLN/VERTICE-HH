// ------------------------------------------------------------------ Qualidade · Biblioteca da Qualidade (pedido do MARLON, 24/11/2026)
/**
 * Biblioteca de documentos da Qualidade,, organizada em pastas:
 * três pastas fixas (SIT, RNC e Relatórios) e subpastas criadas pelo usuário dentro delas, em quantos níveis precisar.
 * Cada documento tem código, versões (as anteriores ficam guardadas), histórico de alterações e lixeira; pode ficar
 * ligado a uma SIT ou RNC do controle. Arrastar arquivos do computador para uma pasta anexa nela; arrastar uma linha
 * da tabela para uma pasta da esquerda move o documento (ou a subpasta).
 * Banco: tabela qual_itens (a mesma da Qualidade) e pasta de arquivos "qualidade" (subpasta biblioteca/). Registros:
 *   "pasta:<uuid>"  subpasta (dados: nome, pai = "sit" | "rnc" | "rel" | id de outra subpasta)
 *   "doc:<uuid>"    documento (dados: codigo, nome, pasta, raiz, descricao, vinculo, versoes[], atual)
 * Excluir manda para a lixeira (uma pasta vai junto com tudo o que tem dentro e volta junto); só o administrador
 * apaga de vez. Precisa do backend/supabase/qualidade-biblioteca.sql (libera os tipos "pasta" e "doc" na tabela).
 */
ICONES.qlbib = `<svg viewBox="0 0 24 24"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><path d="M9.5 13l1.8 1.8 3.6-3.6"/></svg>`;
(f => f && !f.telas.includes("qlbib") && f.telas.push("qlbib"))(FERRAMENTAS.find(f => f.k === "qualidade"));
MENU.push(["qlbib", "Biblioteca da Qualidade"]);
ROTULO_CURTO["Biblioteca da Qualidade"] = "Biblioteca";
TELAS.qlbib = () => telaQb();

// ---- Pastas
const QB_RAIZES = [["sit", "SIT"], ["rnc", "RNC"], ["rel", "Relatórios"]];
const QB_FORMATOS = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png"];
const QB_ACEITA = QB_FORMATOS.map(f => "." + f).join(",");
const QB_MAX = 50 * 1048576;
const qbDocs = () => qlTipo("doc");
const qbPastas = () => qlTipo("pasta");
const qbEhRaiz = id => QB_RAIZES.some(r => r[0] === id);
const qbAtiva = id => qbEhRaiz(id) || !!qbCaminho(id).length;
const qbPorNome = (a, b) => String(a.dados.nome || "").localeCompare(String(b.dados.nome || ""), "pt-BR", { numeric: true });
function qbNome(id) { return QB_RAIZES.find(r => r[0] === id)?.[1] || qlReg(id)?.dados.nome || "(pasta removida)"; }
/** Ids da pasta raiz até [id]. Vazio se a pasta (ou uma acima dela) estiver na lixeira ou não existir. */
function qbCaminho(id) {
  const c = [];
  for (let k = id, n = 0; k && n < 60; n++) {
    c.unshift(k);
    if (qbEhRaiz(k)) return c;
    const p = qlReg(k); if (!p || p.tipo !== "pasta" || p.excluido_em) return [];
    k = p.dados.pai;
  }
  return [];
}
const qbTexto = id => qbCaminho(id).map(qbNome).join(" › ");
/** Pasta raiz de uma pasta, mesmo que ela esteja na lixeira (para devolver o que for restaurado). */
function qbRaizDe(id) {
  for (let k = id, n = 0; k && n < 60; n++) { if (qbEhRaiz(k)) return k; k = qlReg(k)?.dados.pai; }
  return "sit";
}
const qbFilhas = id => qbPastas().filter(p => p.dados.pai === id).sort(qbPorNome);
/** A pasta e todas as subpastas abaixo dela (só as ativas). */
function qbDescendentes(id) { const s = new Set([id]); const ir = k => qbFilhas(k).forEach(f => { if (!s.has(f.id)) { s.add(f.id); ir(f.id); } }); ir(id); return s; }
/** Pasta onde o documento aparece (se a pasta dele foi para a lixeira sozinha, ele aparece na raiz). */
const qbPastaDoc = d => qbAtiva(d.dados.pasta) ? d.dados.pasta : (d.dados.raiz || qbRaizDe(d.dados.pasta));
const qbDocsEm = ids => qbDocs().filter(d => ids.has(qbPastaDoc(d)));
const qbAbertas = () => (estado.qbAbertas = estado.qbAbertas || new Set());
const qbLixeira = () => qlItens().filter(x => ["doc", "pasta"].includes(x.tipo) && x.excluido_em && !x.dados.lixeiraCom);
const qbVersoes = d => (d.dados.versoes || []).slice().sort((a, b) => a.n - b.n);
const qbAtual = d => qbVersoes(d).find(v => v.n === d.dados.atual) || qbVersoes(d).slice(-1)[0] || null;
function qbProxCodigo() {
  const n = qlItens().filter(x => x.tipo === "doc").map(d => Number(/^QLD-(\d+)$/i.exec(d.dados.codigo || "")?.[1] || 0));
  return "QLD-" + String(Math.max(0, ...n) + 1).padStart(3, "0");
}
const qbCodigoRepetido = (cod, id) => !!cod && qbDocs().some(d => d.id !== id && normItem(d.dados.codigo) === normItem(cod));
const qbNomeVinculo = id => { const x = qlReg(id); return x && !x.excluido_em ? `${x.dados.num || QL_DEF[x.tipo]?.nome || ""}` : ""; };

// ---- Tela
function telaQb() {
  qlCarregar();
  const t = { titulo: "Biblioteca da Qualidade", sub: "Documentos da Qualidade em pastas (SIT, RNC e Relatórios) com subpastas, versões e histórico" };
  if (!estado.ql) return { ...t, html: `<div class="vazio">Carregando a biblioteca…</div>` };
  if (estado.qbPasta && estado.qbPasta !== "__lixeira" && !qbAtiva(estado.qbPasta)) estado.qbPasta = "";
  const sel = estado.qbPasta || "", lix = sel === "__lixeira", pode = qlPode();
  const docs = qbDocs(), q = normItem(estado.qbBusca || ""), fmt = estado.qbFmt || "";
  const no = (id, nivel) => {
    const filhas = qbFilhas(id), aberta = qbAbertas().has(id), ij = attrJs(id);
    return `<div class="qb-no" style="--n:${nivel}"><button class="qb-seta" ${filhas.length ? `onclick="qbAlternar(${ij})" title="${aberta ? "Recolher" : "Abrir"}"` : "tabindex=-1"}>${filhas.length ? (aberta ? "▾" : "▸") : ""}</button>
      <button class="nf-pasta ${sel === id ? "ativa" : ""}" onclick="qbAbrir(${ij})" ${pode ? `ondragover="event.preventDefault();this.classList.add('qb-sobre')" ondragleave="this.classList.remove('qb-sobre')" ondrop="this.classList.remove('qb-sobre');qbSoltar(event,${ij})"` : ""}>${sel === id || (aberta && filhas.length) ? "📂" : "📁"} <span>${esc(qbNome(id))}</span><small>${qbDocsEm(qbDescendentes(id)).length}</small></button></div>
      ${aberta ? filhas.map(f => no(f.id, nivel + 1)).join("") : ""}`;
  };
  const lado = `<div class="cartao nf-lado qb-lado"><b class="nf-lado-tit">Pastas</b>
    <button class="nf-pasta ${!sel ? "ativa" : ""}" onclick="qbAbrir('')">🗂️ <span>Todos os documentos</span><small>${docs.length}</small></button>
    ${QB_RAIZES.map(([k]) => no(k, 0)).join("")}
    <button class="nf-pasta ${lix ? "ativa" : ""}" onclick="estado.qbPasta='__lixeira';desenhar()">🗑️ <span>Lixeira</span><small>${qbLixeira().length}</small></button></div>`;
  if (lix) return { ...t, acoes: "", html: qlAvisoBanco() + `<div class="nf-grade">${lado}${qbTelaLixeira()}</div>` };

  // Conteúdo: na pasta, só o que está direto nela (com as subpastas no topo); com pesquisa, tudo abaixo dela.
  const busca = !!q || !!fmt, alvo = !sel ? null : busca ? qbDescendentes(sel) : new Set([sel]);
  const l = docs.filter(d => !alvo || alvo.has(qbPastaDoc(d)))
    .filter(d => !fmt || extArquivo(qbAtual(d)?.nome) === fmt || (fmt === "jpg" && extArquivo(qbAtual(d)?.nome) === "jpeg"))
    .filter(d => !q || normItem([d.dados.codigo, d.dados.nome, d.dados.descricao, qbAtual(d)?.nome, qbTexto(qbPastaDoc(d)), qbNomeVinculo(d.dados.vinculo)].join(" ")).includes(q))
    .sort((a, b) => String(a.dados.codigo || "").localeCompare(String(b.dados.codigo || ""), "pt-BR", { numeric: true }) || qbPorNome(a, b));
  const subs = sel && !busca ? qbFilhas(sel) : [], mostraPasta = !sel || busca;
  const linhaPasta = p => { const ij = attrJs(p.id), n = qbDocsEm(qbDescendentes(p.id)).length, ns = qbFilhas(p.id).length;
    return `<tr class="qb-lin-pasta" ${pode ? `draggable="true" ondragstart="event.dataTransfer.setData('text/qbpasta',${esc(JSON.stringify(p.id))})" ondragover="event.preventDefault()" ondrop="qbSoltar(event,${ij})"` : ""}>
      <td></td><td class="sup-desc" colspan="${mostraPasta ? 5 : 4}"><button class="link nf-arq" onclick="qbAbrir(${ij})">📁 ${esc(p.dados.nome)}</button>
<br><small class="mudo">${n} documento(s)${ns ? ` · ${ns} subpasta(s)` : ""}</small></td>
      <td class="wla-bts sm-bts">${pode ? `<button class="bt-ic" title="Renomear ou mover a pasta" onclick="dialogoQbPasta(${ij})">✏️</button><button class="bt-ic" title="Mandar a pasta para a lixeira" onclick="qbPastaParaLixeira(${ij})">🗑️</button>` : ""}</td></tr>`; };
  const linha = d => {
    const v = qbAtual(d), ij = esc(d.id), ext = extArquivo(v?.nome), D = d.dados, vin = qbNomeVinculo(D.vinculo);
    return `<tr ${pode ? `draggable="true" ondragstart="event.dataTransfer.setData('text/qbdoc','${ij}')"` : ""}><td class="c"><b>${esc(D.codigo || "")}</b></td>
      <td class="sup-desc"><button class="link nf-arq" onclick="verQbDoc('${ij}')" title="Visualizar">${qbIcone(ext)} ${esc(D.nome || "")}</button>${D.descricao ? `<br><small class="mudo">${esc(D.descricao)}</small>` : ""}${vin ? `<br><small class="mudo">Ligado a ${esc(vin)}</small>` : ""}</td>
      ${mostraPasta ? `<td><button class="link" onclick="qbAbrir(${attrJs(qbPastaDoc(d))})">${esc(qbTexto(qbPastaDoc(d)))}</button></td>` : ""}
      <td class="c">v${v?.n || 1}${v?.rev ? `<br><small class="mudo">Rev. ${esc(v.rev)}</small>` : ""}</td>
      <td class="c"><span class="etiqueta">${esc(ext.toUpperCase())}</span><br><small class="mudo">${tamArquivo(v?.tam)}</small></td>
      <td>${v?.em ? dataHora(v.em) : ""}${v?.por ? `<br><small class="mudo">${esc(v.por)}</small>` : ""}</td>
      <td class="wla-bts sm-bts"><button class="bt-ic" title="Visualizar" onclick="verQbDoc('${ij}')">👁️</button><button class="bt-ic" title="Baixar" onclick="baixarQbDoc('${ij}')">⬇️</button>
        ${pode ? `<button class="bt-ic" title="Editar informações ou mudar de pasta" onclick="dialogoQbDoc('${ij}')">✏️</button><button class="bt-ic" title="Substituir por versão atualizada" onclick="dialogoQbVersao('${ij}')">🔄</button>` : ""}
        <button class="bt-ic" title="Versões e histórico" onclick="dialogoQbHistorico('${ij}')">🕘</button>
        ${pode ? `<button class="bt-ic" title="Mandar para a lixeira" onclick="qbParaLixeira('${ij}')">🗑️</button>` : ""}</td></tr>`;
  };
  const cam = sel ? qbCaminho(sel) : [];
  const trilha = `<span class="nf-cam qb-cam"><button class="link" onclick="qbAbrir('')">Todos</button>${cam.map(k => ` › ${k === sel ? `<b>${esc(qbNome(k))}</b>` : `<button class="link" onclick="qbAbrir(${attrJs(k)})">${esc(qbNome(k))}</button>`}`).join("")}</span>`;
  const bPasta = pode && sel && !qbEhRaiz(sel) ? `<span class="qb-bts-pasta"><button class="bt-sec" onclick="dialogoQbPasta(${attrJs(sel)})">✏️ Renomear ou mover</button><button class="bt-sec perigo" onclick="qbPastaParaLixeira(${attrJs(sel)})">🗑️ Excluir pasta</button></span>` : "";
  const acoes = pode ? `${sel ? `<button class="bt-sec" onclick="dialogoQbPasta(null,${attrJs(sel)})">📁 Nova subpasta</button>` : ""}<button class="primario" onclick="dialogoQbDoc()">📥 Anexar documento</button>` : "";
  const vazio = sel && !busca && subs.length ? "" : docs.length && (busca || !sel) ? "Nenhum documento para este filtro."
    : pode ? `Nenhum documento ${sel ? "nesta pasta" : "ainda"}. Clique em <b>📥 Anexar documento</b> ou arraste arquivos para cá${sel ? "; para organizar, crie subpastas em <b>📁 Nova subpasta</b>" : ""}.` : "Nenhum documento ainda.";
  const nCol = mostraPasta ? 7 : 6;
  const corpo = `<div class="nf-corpo" ${pode ? `ondragover="event.preventDefault();this.classList.add('med-sobre')" ondragleave="this.classList.remove('med-sobre')" ondrop="this.classList.remove('med-sobre');qbSoltar(event,${attrJs(sel)})"` : ""}>
    <div class="wla-filtros cartao">${trilha}${bPasta}
      <label class="wla-busca">Pesquisar<input value="${esc(estado.qbBusca || "")}" placeholder="Nome, código, pasta ou SIT/RNC" oninput="estado.qbBusca=this.value;qbRedesenharLista()" id="qbBusca"></label>
      <label>Formato<select onchange="estado.qbFmt=this.value;desenhar()"><option value="">Todos</option>${QB_FORMATOS.filter(f => f !== "jpeg").map(f => `<option value="${f}" ${fmt === f ? "selected" : ""}>${f.toUpperCase()}</option>`).join("")}</select></label>
      <span class="mudo">${subs.length ? `${subs.length} subpasta(s) · ` : ""}${l.length} documento(s)${sel && busca ? " nesta pasta e abaixo" : ""}</span></div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab sm-tab qb-tab"><thead><tr><th>Código</th><th class="sup-desc">Documento</th>${mostraPasta ? "<th>Pasta</th>" : ""}<th>Versão</th><th>Formato</th><th>Atualizado</th><th></th></tr></thead>
    <tbody>${subs.map(linhaPasta).join("")}${l.map(linha).join("")}${!l.length && vazio ? `<tr><td colspan="${nCol}" class="mudo">${vazio}</td></tr>` : ""}</tbody></table></div></div>
    ${pode ? `<p class="mudo med-dica">Dica: arraste arquivos do computador para esta área ou para uma pasta da esquerda. Para mudar um documento de pasta, arraste a linha dele até a pasta. Ao substituir por uma versão nova, as anteriores continuam guardadas no histórico.</p>` : ""}</div>`;
  return { ...t, acoes, html: qlAvisoBanco() + `<div class="nf-grade">${lado}${corpo}</div>` };
}
const qbIcone = ext => ext === "pdf" ? "📕" : ["xls", "xlsx"].includes(ext) ? "📗" : ["jpg", "jpeg", "png"].includes(ext) ? "🖼️" : "📘";
function qbAbrir(id) {
  estado.qbPasta = id || "";
  if (id) qbCaminho(id).forEach(k => qbAbertas().add(k));
  desenhar();
}
function qbAlternar(id) { const s = qbAbertas(); s.has(id) ? s.delete(id) : s.add(id); desenhar(); }
function qbRedesenharLista() {
  clearTimeout(qbRedesenharLista.t);
  qbRedesenharLista.t = setTimeout(() => { const el = document.getElementById("qbBusca"), pos = el?.selectionStart; desenhar(); const n = document.getElementById("qbBusca"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }, 200);
}
/** Lista das pastas para escolher (com recuo por nível). [fora]: pastas que não podem ser escolhidas. */
function qbOpcoesPasta(atual, fora = new Set()) {
  const op = [], ir = (id, n) => { if (fora.has(id)) return; op.push(`<option value="${esc(id)}" ${id === atual ? "selected" : ""}>${"   ".repeat(n)}${n ? "└ " : ""}${esc(qbNome(id))}</option>`); qbFilhas(id).forEach(f => ir(f.id, n + 1)); };
  QB_RAIZES.forEach(([k]) => ir(k, 0));
  return op.join("");
}

// ---- Subpastas
/** Nova subpasta (id vazio, dentro de [pai]) ou renomear/mover uma subpasta. As três pastas principais são fixas. */
function dialogoQbPasta(id, pai) {
  if (!qlPode()) return;
  const p = id ? qlReg(id) : null; if (id && (!p || qbEhRaiz(id))) return;
  const dentro = p ? p.dados.pai : pai || "sit";
  dialogo(p ? "Renomear ou mover pasta" : "Nova subpasta", `
    <label>Nome da pasta *<input id="qbp_nome" maxlength="80" value="${esc(p?.dados.nome || "")}" placeholder="Ex.: Tubulação, Novembro 2026, Fornecedor X"></label>
    <label>Dentro de<select id="qbp_pai">${qbOpcoesPasta(dentro, p ? qbDescendentes(id) : new Set())}</select></label>
    ${p ? `<p class="mudo">Mover leva junto as subpastas e os documentos que estão dentro dela.</p>` : ""}<p class="erro-campo" id="qbp_erro"></p>`,
    [{ texto: "Cancelar" }, { texto: p ? "Salvar" : "Criar pasta", classe: "primario", acao: () => { qbSalvarPasta(id); return false; } }]);
  setTimeout(() => document.getElementById("qbp_nome")?.focus(), 50);
}
async function qbSalvarPasta(id) {
  const erro = t => { const e = document.getElementById("qbp_erro"); if (e) e.textContent = t; return false; };
  const nome = val("qbp_nome").trim().replace(/\s+/g, " "), pai = val("qbp_pai");
  if (!nome) return erro("Informe o nome da pasta.");
  if (/[\\/]/.test(nome)) return erro("O nome não pode ter barra (/ ou \\).");
  if (!qbAtiva(pai)) return erro("Escolha onde a pasta fica.");
  if (id && qbDescendentes(id).has(pai)) return erro("Uma pasta não pode ficar dentro dela mesma.");
  if (qbFilhas(pai).some(f => f.id !== id && normItem(f.dados.nome) === normItem(nome))) return erro(`Já existe a pasta "${nome}" em ${qbTexto(pai)}.`);
  const p = id ? qlReg(id) : null;
  const reg = p ? { ...p, dados: { ...p.dados, nome, pai, editadoPor: quemSou(), editadoEm: agoraIso() } }
    : { id: "pasta:" + crypto.randomUUID(), tipo: "pasta", dados: { nome, pai, criadoEm: agoraIso(), criadoPor: quemSou() } };
  const mudar = [];
  if (p && p.dados.pai !== pai) { // documentos da pasta e das de baixo passam para a nova raiz
    const raiz = qbRaizDe(pai), ids = qbDescendentes(id);
    qbDocs().filter(d => ids.has(d.dados.pasta) && d.dados.raiz !== raiz).forEach(d => mudar.push({ ...d, dados: { ...d.dados, raiz } }));
  }
  if (await gravarQl([reg, ...mudar])) { document.getElementById("dlg").close(); qbAbrir(reg.id); aviso(p ? "Pasta salva." : `Pasta "${nome}" criada.`); }
}
/** A pasta vai para a lixeira com tudo o que tem dentro; ao restaurar, volta tudo junto. */
async function qbPastaParaLixeira(id) {
  const p = qlReg(id); if (!p || qbEhRaiz(id) || !qlPode()) return;
  const ids = qbDescendentes(id), subs = [...ids].filter(k => k !== id).map(qlReg), docs = qbDocs().filter(d => ids.has(d.dados.pasta));
  if (!confirm(`Mandar a pasta "${p.dados.nome}" para a lixeira${subs.length || docs.length ? ` junto com ${subs.length ? `${subs.length} subpasta(s)` : ""}${subs.length && docs.length ? " e " : ""}${docs.length ? `${docs.length} documento(s)` : ""}` : ""}? Dá para restaurar depois.`)) return;
  const em = agoraIso(), por = quemSou();
  const regs = [{ ...p, excluido_em: em, dados: { ...p.dados, excluidoPor: por, lixeiraCom: "" } },
    ...subs.concat(docs).map(x => ({ ...x, excluido_em: em, dados: { ...x.dados, excluidoPor: por, lixeiraCom: id } }))];
  if (await gravarQl(regs)) { if (ids.has(estado.qbPasta)) estado.qbPasta = p.dados.pai; aviso("Pasta enviada para a lixeira."); desenhar(); }
}

// ---- Arrastar: arquivos do computador anexam; linhas da tabela mudam de pasta
async function qbSoltar(ev, pasta) {
  ev.preventDefault(); ev.stopPropagation();
  if (!qlPode()) return;
  const dt = ev.dataTransfer, doc = dt?.getData("text/qbdoc"), pp = dt?.getData("text/qbpasta");
  const destino = pasta && qbAtiva(pasta) ? pasta : "";
  if (doc || pp) {
    if (!destino) return aviso("Solte em uma pasta da esquerda.");
    if (doc) return qbMoverDoc(doc, destino);
    if (pp === destino || qbDescendentes(pp).has(destino)) return aviso("Uma pasta não pode ficar dentro dela mesma.");
    const p = qlReg(pp); if (!p || p.dados.pai === destino) return;
    if (qbFilhas(destino).some(f => normItem(f.dados.nome) === normItem(p.dados.nome))) return aviso(`Já existe a pasta "${p.dados.nome}" em ${qbTexto(destino)}.`);
    const raiz = qbRaizDe(destino), ids = qbDescendentes(pp);
    const docs = qbDocs().filter(d => ids.has(d.dados.pasta) && d.dados.raiz !== raiz).map(d => ({ ...d, dados: { ...d.dados, raiz } }));
    if (await gravarQl([{ ...p, dados: { ...p.dados, pai: destino, editadoPor: quemSou(), editadoEm: agoraIso() } }, ...docs])) aviso(`Pasta movida para ${qbTexto(destino)}.`);
    return;
  }
  const fs = [...(dt?.files || [])]; if (!fs.length) return;
  if (fs.length === 1) dialogoQbDoc(null, fs[0], destino);
  else dialogoQbVarios(fs, destino);
}
async function qbMoverDoc(id, pasta) {
  const d = qlReg(id); if (!d || qbPastaDoc(d) === pasta) return;
  if (await gravarQl([{ ...d, dados: { ...d.dados, pasta, raiz: qbRaizDe(pasta), editadoPor: quemSou(), editadoEm: agoraIso() } }])) aviso(`"${d.dados.nome}" foi para ${qbTexto(pasta)}.`);
}

// ---- Anexar e editar
function qbValidarArquivo(f) {
  if (!f) return "Escolha o arquivo.";
  if (!QB_FORMATOS.includes(extArquivo(f.name))) return "Só arquivos PDF, DOC, DOCX, XLS, XLSX, JPG ou PNG entram na biblioteca.";
  if (f.size > QB_MAX) return "O arquivo passa de 50 MB.";
  if (!f.size) return "O arquivo está vazio.";
  return "";
}
/** Pasta inicial do formulário: a escolhida, a aberta na tela ou a pasta SIT. */
const qbPastaInicial = p => [p, estado.qbPasta].find(k => k && k !== "__lixeira" && qbAtiva(k)) || "sit";
function qbOpcoesVinculo(atual) {
  const grupo = t => { const l = qlTipo(t).sort((a, b) => String(a.dados.num || "").localeCompare(String(b.dados.num || ""), "pt-BR", { numeric: true }));
    return l.length ? `<optgroup label="${QL_DEF[t].nome}">${l.map(x => `<option value="${esc(x.id)}" ${x.id === atual ? "selected" : ""}>${esc(x.dados.num || "")} · ${esc(String(x.dados[QL_DEF[t].desc] || "").slice(0, 60))}</option>`).join("")}</optgroup>` : ""; };
  return `<option value="">Nenhuma</option>${grupo("sit")}${grupo("rnc")}`;
}
/** Anexar um documento novo (sem id) ou editar as informações (e a pasta) de um documento. */
function dialogoQbDoc(id, arquivo, pasta) {
  if (!qlPode()) return;
  const x = id ? qlReg(id) : null, d = x?.dados || {};
  estado.qbArqPend = arquivo || null;
  const nomeIni = d.nome || (arquivo ? arquivo.name.replace(/\.[^.]+$/, "") : "");
  dialogo(x ? "Editar informações do documento" : "Anexar documento", `
    ${x ? "" : `<label>Arquivo (PDF, DOC, DOCX, XLS, XLSX, JPG ou PNG, até 50 MB) *<input type="file" id="qbd_arq" accept="${QB_ACEITA}" onchange="qbArquivoEscolhido(this)">${arquivo ? `<small class="mudo">Arquivo arrastado: <b>${esc(arquivo.name)}</b></small>` : ""}</label>`}
    <div class="duas"><label>Código<input id="qbd_cod" value="${esc(d.codigo ?? qbProxCodigo())}" placeholder="Ex.: QLD-001"></label>
      ${x ? "" : `<label>Revisão<input id="qbd_rev" placeholder="Ex.: 0, A"></label>`}</div>
    <label>Nome do documento *<input id="qbd_nome" value="${esc(nomeIni)}" placeholder="Ex.: Procedimento de inspeção de solda"></label>
    <label>Pasta *<select id="qbd_pasta">${qbOpcoesPasta(x ? qbPastaDoc(x) : qbPastaInicial(pasta))}</select></label>
    <label>SIT ou RNC relacionada<select id="qbd_vin">${qbOpcoesVinculo(d.vinculo)}</select></label>
    <label>Descrição<textarea id="qbd_desc" rows="2" placeholder="Para que serve, quem aprova, observações">${esc(d.descricao || "")}</textarea></label>
    <p class="erro-campo" id="qbd_erro"></p>`,
    [{ texto: "Cancelar" }, { texto: x ? "Salvar" : "Anexar", classe: "primario", acao: () => { qbSalvarDoc(id); return false; } }]);
}
function qbArquivoEscolhido(inp) {
  const f = inp.files[0]; if (!f) return; estado.qbArqPend = f;
  const n = document.getElementById("qbd_nome"); if (n && !n.value.trim()) n.value = f.name.replace(/\.[^.]+$/, "");
}
async function qbSalvarDoc(id) {
  const erro = t => { const e = document.getElementById("qbd_erro"); if (e) e.textContent = t; return false; };
  const x = id ? qlReg(id) : null;
  const nome = val("qbd_nome").trim(), cod = val("qbd_cod").trim(), pasta = val("qbd_pasta");
  if (!nome) return erro("Informe o nome do documento.");
  if (!qbAtiva(pasta)) return erro("Escolha a pasta.");
  if (qbCodigoRepetido(cod, id)) return erro(`O código ${cod} já está em outro documento.`);
  const base = { codigo: cod, nome, pasta, raiz: qbRaizDe(pasta), vinculo: val("qbd_vin"), descricao: val("qbd_desc").trim() };
  if (x) {
    if (await gravarQl([{ ...x, dados: { ...x.dados, ...base, editadoPor: quemSou(), editadoEm: agoraIso() } }])) { document.getElementById("dlg").close(); aviso("Informações salvas."); }
    return;
  }
  const f = estado.qbArqPend, ruim = qbValidarArquivo(f); if (ruim) return erro(ruim);
  erro("Enviando o arquivo…");
  try {
    const arq = await qlEnviarArquivo(f, "biblioteca");
    const reg = { id: "doc:" + crypto.randomUUID(), tipo: "doc", dados: { ...base, atual: 1, versoes: [{ n: 1, rev: val("qbd_rev").trim(), ...arq, obs: "Versão inicial" }], criadoEm: agoraIso(), criadoPor: quemSou() } };
    if (await gravarQl([reg])) { document.getElementById("dlg").close(); estado.qbArqPend = null; aviso(`Documento anexado em ${qbTexto(pasta)}.`); }
    else erro("Não foi possível salvar. Veja o aviso.");
  } catch (e) { erro(e.message || String(e)); }
}
/** Vários arquivos de uma vez: mesma pasta, nome tirado do arquivo e código em sequência. */
function dialogoQbVarios(fs, pasta) {
  const ok = fs.filter(f => !qbValidarArquivo(f)), fora = fs.length - ok.length;
  if (!ok.length) return aviso("Nenhum arquivo aceito: só PDF, DOC, DOCX, XLS, XLSX, JPG e PNG até 50 MB.");
  estado.qbArqsPend = ok;
  dialogo(`Anexar ${ok.length} documento(s)`, `${fora ? `<p class="laranja">${fora} arquivo(s) ficaram de fora (só PDF, DOC, DOCX, XLS, XLSX, JPG e PNG até 50 MB).</p>` : ""}
    <ul class="sm-lista-arqs">${ok.map(f => `<li>${esc(f.name)} <small class="mudo">${tamArquivo(f.size)}</small></li>`).join("")}</ul>
    <label>Pasta *<select id="qbd_pasta">${qbOpcoesPasta(qbPastaInicial(pasta))}</select></label>
    <p class="mudo">O nome de cada documento vem do nome do arquivo e o código segue a sequência (${qbProxCodigo()} em diante). Depois dá para editar.</p>
    <p class="erro-campo" id="qbd_erro"></p>`,
    [{ texto: "Cancelar" }, { texto: "Anexar", classe: "primario", acao: () => { qbSalvarVarios(); return false; } }]);
}
async function qbSalvarVarios() {
  const pasta = val("qbd_pasta"), e = document.getElementById("qbd_erro");
  if (!qbAtiva(pasta)) { e.textContent = "Escolha a pasta."; return; }
  const regs = []; let n = Number(qbProxCodigo().slice(4));
  try {
    for (const [k, f] of estado.qbArqsPend.entries()) {
      e.textContent = `Enviando ${k + 1} de ${estado.qbArqsPend.length}…`;
      const arq = await qlEnviarArquivo(f, "biblioteca");
      regs.push({ id: "doc:" + crypto.randomUUID(), tipo: "doc", dados: { codigo: "QLD-" + String(n++).padStart(3, "0"), nome: f.name.replace(/\.[^.]+$/, ""), pasta, raiz: qbRaizDe(pasta), vinculo: "", descricao: "", atual: 1,
        versoes: [{ n: 1, rev: "", ...arq, obs: "Versão inicial" }], criadoEm: agoraIso(), criadoPor: quemSou() } });
    }
  } catch (x) { e.textContent = x.message || String(x); if (!regs.length) return; }
  if (await gravarQl(regs)) { document.getElementById("dlg").close(); aviso(`${regs.length} documento(s) anexado(s) em ${qbTexto(pasta)}.`); }
}

// ---- Versões e histórico
function dialogoQbVersao(id) {
  const x = qlReg(id); if (!x || !qlPode()) return;
  const v = qbAtual(x); estado.qbArqPend = null;
  dialogo("Substituir por versão atualizada", `<p>Documento <b>${esc(x.dados.codigo || "")} ${esc(x.dados.nome)}</b>. Versão atual: v${v?.n || 1}${v?.rev ? ` (Rev. ${esc(v.rev)})` : ""}. A versão atual continua guardada no histórico.</p>
    <label>Arquivo novo *<input type="file" id="qbd_arq" accept="${QB_ACEITA}" onchange="estado.qbArqPend=this.files[0]||null"></label>
    <label>Revisão<input id="qbd_rev" placeholder="Ex.: 1, B"></label>
    <label>O que mudou<textarea id="qbd_obs" rows="2" placeholder="Ex.: revisão do critério de aceitação"></textarea></label><p class="erro-campo" id="qbd_erro"></p>`,
    [{ texto: "Cancelar" }, { texto: "Substituir", classe: "primario", acao: () => { qbSalvarVersao(id); return false; } }]);
}
async function qbSalvarVersao(id, arquivo, obs) {
  const x = qlReg(id), e = document.getElementById("qbd_erro"), f = arquivo || estado.qbArqPend, ruim = qbValidarArquivo(f);
  if (ruim) { if (e) e.textContent = ruim; else aviso(ruim); return false; }
  if (e) e.textContent = "Enviando o arquivo…";
  try {
    const arq = await qlEnviarArquivo(f, "biblioteca"), n = Math.max(0, ...qbVersoes(x).map(v => v.n)) + 1;
    const nova = { n, rev: arquivo ? "" : val("qbd_rev").trim(), ...arq, obs: obs || val("qbd_obs").trim() };
    if (await gravarQl([{ ...x, dados: { ...x.dados, atual: n, versoes: qbVersoes(x).concat(nova) } }])) { if (!arquivo) document.getElementById("dlg").close(); aviso(`Versão v${n} salva. As anteriores continuam no histórico.`); return true; }
  } catch (x2) { if (e) e.textContent = x2.message || String(x2); else aviso(x2.message || String(x2)); }
  return false;
}
async function dialogoQbHistorico(id) {
  const x = qlReg(id); if (!x) return;
  const ij = esc(id), atual = qbAtual(x)?.n;
  const vers = qbVersoes(x).reverse().map(v => `<div class="sm-ver ${v.n === atual ? "atual" : ""}"><b>v${v.n}</b>
    <span>${v.rev ? `Rev. ${esc(v.rev)} · ` : ""}${esc(v.nome)} <small class="mudo">${tamArquivo(v.tam)}</small><br><small class="mudo">${dataHora(v.em)} · ${esc(v.por || "")}${v.obs ? " · " + esc(v.obs) : ""}</small></span>
    <span class="sm-ver-bts"><button class="bt-sec" onclick="verQbDoc('${ij}',${v.n})">Ver</button><button class="bt-sec" onclick="baixarQbDoc('${ij}',${v.n})">Baixar</button>
    ${v.n === atual ? `<em class="etiqueta ok">Atual</em>` : qlPode() ? `<button class="bt-sec" onclick="qbTornarAtual('${ij}',${v.n})">Tornar atual</button>` : ""}</span></div>`).join("");
  leitura(`${x.dados.codigo || ""} ${x.dados.nome || ""}`.trim(), `<p class="mudo">Pasta: ${esc(qbTexto(qbPastaDoc(x)))}</p><div class="secao">Versões do arquivo</div><div class="sm-vers">${vers}</div>
    <div class="secao">Alterações do cadastro</div><div id="qbHist" class="mudo">Buscando…</div>`, true);
  const h = await historicoDe("qual_itens", id), box = document.getElementById("qbHist"); if (!box) return;
  box.innerHTML = qbTextoHistorico(x, h);
}
/** O que mudou em cada alteração gravada pelo banco (comparando cada versão guardada com a seguinte). */
function qbTextoHistorico(x, h) {
  if (h === null) return "O histórico de alterações aparece depois que o qualidade.sql for rodado no Supabase.";
  const linhas = [];
  if (x.dados.criadoEm) linhas.push(`<li><b>${dataHora(x.dados.criadoEm)}</b> · criado por ${esc(x.dados.criadoPor || "—")}</li>`);
  const mostra = (k, v) => k === "pasta" ? (qbCaminho(v).length ? qbTexto(v) : v ? qbNome(v) : "—") : k === "vinculo" ? (qbNomeVinculo(v) || "—") : String(v ?? "—");
  const campos = { codigo: "Código", nome: "Nome", pasta: "Pasta", descricao: "Descrição", vinculo: "SIT/RNC", atual: "Versão atual" };
  h.slice().reverse().forEach((r, i, arr) => {
    const antes = r.dados?.dados || {}, depois = (arr[i + 1]?.dados?.dados) || x.dados, mud = [];
    Object.entries(campos).forEach(([k, t]) => { if (JSON.stringify(antes[k] ?? "") !== JSON.stringify(depois[k] ?? "")) mud.push(`${t}: ${esc(mostra(k, antes[k]))} → ${esc(mostra(k, depois[k]))}`); });
    if ((antes.versoes || []).length !== (depois.versoes || []).length) mud.push("nova versão do arquivo");
    if ((r.dados?.excluido_em || null) !== ((arr[i + 1]?.dados?.excluido_em) ?? x.excluido_em ?? null)) mud.push((arr[i + 1]?.dados?.excluido_em ?? x.excluido_em) ? "enviado para a lixeira" : "restaurado da lixeira");
    linhas.push(`<li><b>${dataHora(r.em)}</b> · ${esc(nomeDe(r.por))}${mud.length ? ": " + mud.join("; ") : ": informações alteradas"}</li>`);
  });
  return linhas.length ? `<ul class="sm-hist">${linhas.reverse().join("")}</ul>` : "Nenhuma alteração registrada ainda.";
}
async function qbTornarAtual(id, n) {
  const x = qlReg(id); if (!x || !qlPode()) return;
  if (await gravarQl([{ ...x, dados: { ...x.dados, atual: n, editadoPor: quemSou(), editadoEm: agoraIso() } }])) { aviso(`A versão v${n} voltou a ser a atual.`); dialogoQbHistorico(id); }
}
function verQbDoc(id, n) {
  const x = qlReg(id); if (!x) return; const v = n ? qbVersoes(x).find(q => q.n === n) : qbAtual(x); if (!v) return aviso("Documento sem arquivo.");
  abrirArquivo(`${x.dados.codigo ? x.dados.codigo + " · " : ""}${x.dados.nome} (v${v.n})`, v.nome, v.mime, () => qlBaixarArquivo(v.arquivo));
}
async function baixarQbDoc(id, n) {
  const x = qlReg(id); if (!x) return; const v = n ? qbVersoes(x).find(q => q.n === n) : qbAtual(x); if (!v) return;
  try { baixarBlob(await qlBaixarArquivo(v.arquivo), `${[x.dados.codigo, x.dados.nome].filter(Boolean).join(" - ")}${n && n !== x.dados.atual ? ` (v${n})` : ""}.${extArquivo(v.nome)}`); }
  catch (e) { aviso(e.message || String(e)); }
}

// ---- Lixeira (nada some na hora: excluir manda para cá)
function qbTelaLixeira() {
  const l = qbLixeira().sort((a, b) => String(b.excluido_em).localeCompare(String(a.excluido_em)));
  const junto = id => qlItens().filter(x => x.excluido_em && x.dados.lixeiraCom === id).length;
  const onde = x => { const k = x.tipo === "doc" ? x.dados.pasta : x.dados.pai; return qbCaminho(k).length ? qbTexto(k) : `${qbNome(qbRaizDe(k))} (pasta excluída)`; };
  return `<div class="nf-corpo"><div class="wla-filtros cartao"><span class="nf-cam">Lixeira</span><span class="mudo">Itens excluídos ficam aqui até serem restaurados. Uma pasta volta com tudo o que tinha dentro. Só o administrador apaga de vez.</span></div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab sup-tab"><thead><tr><th>Tipo</th><th class="sup-desc">Nome</th><th>Estava em</th><th>Excluído em</th><th>Por</th><th></th></tr></thead>
    <tbody>${l.map(x => { const n = x.tipo === "pasta" ? junto(x.id) : 0;
      return `<tr><td>${x.tipo === "pasta" ? "📁 Pasta" : "Documento"}</td><td class="sup-desc"><b>${esc(x.dados.codigo ? x.dados.codigo + " · " : "")}${esc(x.dados.nome || "")}</b>${n ? `<br><small class="mudo">com ${n} item(ns) dentro</small>` : ""}</td>
      <td>${esc(onde(x))}</td><td>${dataHora(x.excluido_em)}</td><td>${esc(x.dados.excluidoPor || "")}</td>
      <td class="wla-bts">${qlPode() ? `<button class="bt-sec" onclick="qbRestaurar('${esc(x.id)}')">↩️ Restaurar</button>` : ""}${ehGerente() ? `<button class="bt-sec perigo" onclick="qbApagarDeVez('${esc(x.id)}')">Apagar de vez</button>` : ""}</td></tr>`; }).join("")
      || `<tr><td colspan="6" class="mudo">A lixeira está vazia.</td></tr>`}</tbody></table></div></div></div>`;
}
async function qbRestaurar(id) {
  const x = qlReg(id); if (!x || !qlPode()) return;
  const k = x.tipo === "doc" ? "pasta" : "pai", lugar = x.dados[k], volta = qbAtiva(lugar) ? lugar : qbRaizDe(lugar);
  const regs = [{ ...x, excluido_em: null, dados: { ...x.dados, [k]: volta, ...(x.tipo === "doc" ? { raiz: qbRaizDe(volta) } : {}), excluidoPor: "", lixeiraCom: "" } },
    ...qlItens().filter(y => y.excluido_em && y.dados.lixeiraCom === id).map(y => ({ ...y, excluido_em: null, dados: { ...y.dados, excluidoPor: "", lixeiraCom: "" } }))];
  if (x.tipo === "pasta" && qbFilhas(volta).some(f => normItem(f.dados.nome) === normItem(x.dados.nome))) regs[0].dados.nome += " (restaurada)";
  if (await gravarQl(regs)) aviso(volta === lugar ? "Restaurado." : `Restaurado em ${qbTexto(volta)} (a pasta de antes está na lixeira).`);
}
async function qbApagarDeVez(id) {
  const x = qlReg(id); if (!x || !ehGerente()) return;
  const todos = [x, ...qlItens().filter(y => y.excluido_em && y.dados.lixeiraCom === id)];
  const arqs = todos.flatMap(y => (y.dados.versoes || []).map(v => v.arquivo)).filter(Boolean);
  if (!confirm(`Apagar de vez "${x.dados.nome}"${todos.length > 1 ? ` e os ${todos.length - 1} item(ns) de dentro` : ""}${arqs.length ? ` (${arqs.length} arquivo(s))` : ""}? Isso não pode ser desfeito.`)) return;
  const ids = todos.map(y => y.id);
  const { error } = await sb.from("qual_itens").delete().in("id", ids);
  if (error) return aviso(traduzir(error.message));
  estado.ql.itens = qlItens().filter(y => !ids.includes(y.id));
  if (arqs.length && !DEMO) await sb.storage.from(QL_BUCKET).remove(arqs);
  arqs.forEach(a => QL_DEMO_ARQ.delete(a));
  desenhar(); aviso("Apagado de vez.");
}
