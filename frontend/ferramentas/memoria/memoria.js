// ------------------------------------------------------------------ Memória da Obra (pedido do MARLON, 02/12/2026)
/**
 * Caderno de conhecimento da obra, no estilo do Obsidian: cada nota é um texto em Markdown que pode citar outras notas
 * com [[Nome da nota]], levar #etiquetas, imagens e arquivos anexados e ficar numa pasta.
 * - Notas: lista de pastas e notas à esquerda, a nota no meio (ver ou editar, com prévia ao lado) e, à direita, quem cita a
 *   nota (ligações de entrada), o que ela cita (saída), menções sem ligação e as etiquetas.
 * - Grafo: todas as notas e as ligações entre elas; clicar numa bolinha abre a nota.
 * - Nota do dia (diário de obra), modelos prontos (lição aprendida, decisão técnica, ata, contato, procedimento, ocorrência),
 *   histórico de versões, importar arquivos .md (dá para trazer um cofre do Obsidian) e baixar tudo em .zip.
 * Banco: tabela memoria_itens (backend/supabase/memoria.sql), um registro por nota (tipo "nota") ou pasta vazia (tipo "pasta").
 * Anexos no bucket privado "memoria". Quem vê e quem escreve: Configurações › Permissões (ferramenta "Memória da Obra").
 * Nota "Particular" só quem criou vê. Qualquer conta com acesso total edita as notas compartilhadas; exclui quem criou ou o administrador.
 */
const MO_BUCKET = "memoria";
const MO_CORES = ["#0149D1", "#00A86B", "#EF8F00", "#8E44AD", "#C62828", "#0097A7", "#D81B60", "#6D4C41", "#3949AB", "#5B6B82"];
const MO_DEMO_ARQ = new Map();
const MO_MODELOS = [
  { k: "", nome: "Em branco", pasta: "", texto: "" },
  { k: "licao", nome: "Lição aprendida", pasta: "Lições aprendidas", texto: "#licao-aprendida\n\n**Disciplina:** \n**Área / equipamento:** \n**Data:** {data}\n\n## O que aconteceu\n\n\n## Causa\n\n\n## O que aprendemos\n\n\n## Como evitar da próxima vez\n- [ ] \n\n## Ligações\n- " },
  { k: "decisao", nome: "Decisão técnica", pasta: "Decisões técnicas", texto: "#decisao\n\n**Data:** {data}\n**Quem decidiu:** \n**Disciplina:** \n\n## Situação\n\n\n## Opções avaliadas\n1. \n2. \n\n## Decisão\n\n\n## Impacto (prazo, custo, segurança)\n\n" },
  { k: "ata", nome: "Ata de reunião", pasta: "Reuniões", texto: "#reuniao\n\n**Data:** {data}\n**Participantes:** \n**Local:** \n\n## Pauta\n- \n\n## Discussão\n\n\n## Ações\n| O quê | Quem | Prazo |\n| --- | --- | --- |\n|  |  |  |\n" },
  { k: "contato", nome: "Contato / fornecedor", pasta: "Contatos e fornecedores", texto: "#contato\n\n**Empresa:** \n**Pessoa:** \n**Telefone:** \n**E-mail:** \n**O que fornece:** \n\n## Observações\n\n" },
  { k: "proc", nome: "Procedimento / como fazer", pasta: "Procedimentos", texto: "#procedimento\n\n## Objetivo\n\n\n## Passo a passo\n1. \n2. \n3. \n\n## Cuidados\n> [!aviso] Atenção\n> \n\n## Referências\n- " },
  { k: "ocor", nome: "Ocorrência", pasta: "Ocorrências", texto: "#ocorrencia\n\n**Data:** {data}\n**Local:** \n**Envolvidos:** \n\n## O que houve\n\n\n## Providências\n- [ ] \n\n## Fotos\n" }
];

// ---- Registro da ferramenta no Início e no menu (fica neste arquivo para não mexer nos outros)
ICONES_FERR.memoria = `<svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="7" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8.3 7l7.3.3M7.2 8.2l3.6 7.6M16.9 9.2l-3.8 6.7"/></svg>`;
ICONES.monotas = `<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h5"/></svg>`;
ICONES.mografo = ICONES_FERR.memoria;
FERRAMENTAS.splice(Math.max(0, FERRAMENTAS.findIndex(f => f.breve)), 0,
  integrarNaProgramacao({ k: "memoria", nome: "Memória da Obra", desc: "Notas ligadas entre si: lições aprendidas, decisões, contatos e o diário da obra, com [[ligações]], #etiquetas e grafo.", cor: "#0149D1", fundo: "#E8F0FF", telas: ["monotas", "mografo"] }));
FERR_PAPEIS.memoria = ["admin", "gerente", "tecnico", "apropriador", "producao", "qualidade", "medicao"];
MENU.push(["monotas", "Memória da Obra"], ["mografo", "Grafo da Memória"]); // dentro da Programação desde 08/12/2026
Object.assign(TELAS, { monotas: () => telaMemoria(), mografo: () => telaMoGrafo() });
try { // padrão das permissões (igual a nivel_padrao() do memoria.sql)
  Object.assign(PERM_PADRAO.tecnico, { memoria: 4 }); Object.assign(PERM_PADRAO.apropriador, { memoria: 4 }); Object.assign(PERM_PADRAO.producao, { memoria: 4 });
  Object.assign(PERM_PADRAO.qualidade, { memoria: 2 }); Object.assign(PERM_PADRAO.medicao, { memoria: 2 });
  PERM_TABELAS.memoria_itens = ["memoria", 4];
} catch (e) {}

// ---- Dados
const moTodos = () => estado.dados?.mo || [];
const moNotas = () => moTodos().filter(x => x.tipo === "nota");
const moItem = id => moTodos().find(x => x.id === id);
const moNorm = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().replace(/\s+/g, " ").toLowerCase();
const moPodeCriar = () => podeEditarFerr("memoria");
const moPodeEditar = n => podeEditarFerr("memoria") && (!n?.dados?.privado || !n.autor || n.autor === meuId());
const moPodeApagar = n => podeEditarFerr("memoria") && (ehGerente() || !n?.autor || n.autor === meuId());
const moEu = () => estado.perfil?.nome || estado.perfil?.email || "";
const moAgora = () => new Date().toISOString();
const moDataHora = iso => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : `${dataBR(iso.slice(0, 10) === iso ? iso : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
/** Índice das notas pelo título (sem acento e sem maiúsculas), para achar a nota de um [[link]]. */
function moIndice() {
  const m = new Map();
  moNotas().slice().sort((a, b) => String(a.dados.criado_em || "").localeCompare(String(b.dados.criado_em || ""))).forEach(n => { const k = moNorm(n.dados.titulo); if (k && !m.has(k)) m.set(k, n); });
  return m;
}
const moAcharTitulo = t => moIndice().get(moNorm(t)) || null;
/** Texto sem os blocos de código (links e etiquetas dentro de código não contam). */
const moSemCodigo = t => String(t || "").replace(/```[\s\S]*?(```|$)/g, " ").replace(/`[^`\n]*`/g, " ");
const MO_RE_LINK = /(!?)\[\[([^\]\|#\n]+)(#[^\]\|\n]*)?(?:\|([^\]\n]+))?\]\]/g;
const MO_RE_TAG = /(^|[\s(,;>])#([\p{L}\p{N}_\-\/]*\p{L}[\p{L}\p{N}_\-\/]*)/gu;
/** Títulos citados com [[...]] no texto (sem repetir). */
function moLinksDe(texto) {
  const out = new Map();
  for (const m of moSemCodigo(texto).matchAll(MO_RE_LINK)) { const t = m[2].trim(); if (t && !out.has(moNorm(t))) out.set(moNorm(t), t); }
  return [...out.values()];
}
function moTagsDe(texto) {
  const out = new Set();
  for (const m of moSemCodigo(texto).matchAll(MO_RE_TAG)) out.add(m[2].toLowerCase());
  return [...out];
}
/** Ligações de entrada: notas que citam [n]. */
function moEntradas(n) {
  const k = moNorm(n.dados.titulo);
  return moNotas().filter(x => x.id !== n.id && moLinksDe(x.dados.texto).some(t => moNorm(t) === k));
}
/** Pastas: as das notas e as criadas vazias, com as pastas-mãe. */
function moPastas() {
  const s = new Set();
  const add = p => { const partes = String(p || "").split("/").map(x => x.trim()).filter(Boolean); for (let i = 1; i <= partes.length; i++) s.add(partes.slice(0, i).join("/")); };
  moNotas().forEach(n => add(n.dados.pasta)); moTodos().filter(x => x.tipo === "pasta").forEach(x => add(x.dados.caminho));
  return [...s].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
const moLimpaPasta = p => String(p || "").split("/").map(x => x.trim()).filter(Boolean).join("/");
/** Pasta já existente com o mesmo nome (sem diferenciar maiúsculas/acentos) — evita "Lições aprendidas" e "LIÇÕES APRENDIDAS" lado a lado. */
function moPastaCasada(p) {
  const partes = moLimpaPasta(p).split("/").filter(Boolean); if (!partes.length) return "";
  const qtd = x => moNotas().filter(n => String(n.dados.pasta || "") === x || String(n.dados.pasta || "").startsWith(x + "/")).length, mapa = new Map();
  moPastas().forEach(x => { const k = moNorm(x), j = mapa.get(k); if (!j || qtd(x) > qtd(j)) mapa.set(k, x); }); // fica a que tem mais notas
  let atual = "";
  for (const parte of partes) { const c = atual ? atual + "/" + parte : parte; atual = mapa.get(moNorm(c)) || c; }
  return atual;
}
function moCorPasta(p) {
  const raiz = String(p || "").split("/")[0]; if (!raiz) return "#8A8D91";
  let h = 0; for (const c of raiz) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return MO_CORES[h % MO_CORES.length];
}

function moAvisoBanco() {
  return estado.dados?.faltaMo ? `<div class="cartao aviso-banco">Falta criar a tabela da Memória da Obra: rode <b>backend/supabase/memoria.sql</b> no SQL Editor do Supabase.</div>` : "";
}
function moErroTexto(error) {
  const m = String(error?.message || error || ""), cod = String(error?.code || "");
  if (/PGRST205|42P01/.test(cod) || /does not exist|schema cache|could not find the table/i.test(m))
    return "A tabela da Memória da Obra não existe no banco. Rode backend/supabase/memoria.sql no SQL Editor do Supabase.";
  if (cod === "42501" || /row-level security|permission denied/i.test(m))
    return `O banco recusou a gravação para a sua conta. Rode de novo backend/supabase/memoria.sql no SQL Editor do Supabase. Detalhe: ${m}`;
  return "Não foi possível salvar: " + (traduzir(m) || m) + (cod ? ` (código ${cod})` : "");
}
async function gravarMo(regs, redesenhar = true) {
  let error;
  try { ({ error } = await sb.from("memoria_itens").upsert(regs)); } catch (e) { error = e; }
  if (error) {
    const t = moErroTexto(error); console.warn("Memória da Obra:", error); aviso(t);
    if (/não existe no banco/.test(t)) { estado.dados.faltaMo = true; desenhar(); }
    return false;
  }
  const ids = new Set(regs.map(r => r.id));
  estado.dados.mo = moTodos().filter(x => !ids.has(x.id)).concat(regs);
  estado.dados.faltaMo = false; if (redesenhar) desenhar();
  return true;
}
async function apagarMo(ids) {
  let error;
  try { ({ error } = await sb.from("memoria_itens").delete().in("id", ids)); } catch (e) { error = e; }
  if (error) { aviso(moErroTexto(error)); return false; }
  estado.dados.mo = moTodos().filter(x => !ids.includes(x.id));
  return true;
}

// ---- Markdown (o texto da nota vira HTML; tudo é escapado antes, só as marcações conhecidas viram tags)
function moUrlOk(u) { return /^(https?:|mailto:|tel:|anexo:)/i.test(String(u || "").trim()); }
function moInline(s) {
  const guarda = [], g = h => { guarda.push(h); return `\u0000${guarda.length - 1}\u0000`; };
  let t = String(s);
  t = t.replace(/`([^`]+)`/g, (_, c) => g(`<code>${esc(c)}</code>`));
  // [[Nota]], [[Nota|texto]], ![[imagem]] (embutir)
  t = t.replace(MO_RE_LINK, (_, emb, alvo, sec, rot) => {
    alvo = alvo.trim(); const n = moAcharTitulo(alvo), txt = (rot || alvo + (sec ? " › " + sec.slice(1) : "")).trim();
    const md = esc(_);
    if (emb && n) return g(`<div class="mo-embed" data-md="${md}"><button type="button" class="mo-wl" data-alvo="${esc(alvo)}" onclick="moClicarLink(this)">${esc(n.dados.titulo)}</button><div class="mo-md">${moMdSimples(n.dados.texto)}</div></div>`);
    return g(`<a href="#" class="mo-wl ${n ? "" : "nova"}" data-md="${md}" data-alvo="${esc(alvo)}" onclick="moClicarLink(this);return false" title="${n ? esc(n.dados.pasta ? n.dados.pasta + " / " + n.dados.titulo : n.dados.titulo) : "Nota ainda não existe: clique para criar"}">${esc(txt)}</a>`);
  });
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, alt, src) => {
    if (/^anexo:/i.test(src)) return g(`<img class="mo-img" data-md="${esc(_)}" data-anexo="${esc(src.slice(6))}" alt="${esc(alt)}" loading="lazy" onclick="moVerImagem(this)">`);
    return moUrlOk(src) ? g(`<img class="mo-img" data-md="${esc(_)}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" onclick="moVerImagem(this)">`) : g(esc(_));
  });
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, url) => {
    if (/^anexo:/i.test(url)) return g(`<a href="#" class="mo-anexo" data-md="${esc(_)}" data-anexo="${esc(url.slice(6))}" onclick="moAbrirAnexo(this.dataset.anexo, this.textContent);return false">📎 ${esc(txt)}</a>`);
    return moUrlOk(url) ? g(`<a href="${esc(url)}" data-md="${esc(_)}" target="_blank" rel="noopener noreferrer">${esc(txt)}</a>`) : g(esc(_));
  });
  t = t.replace(/\bhttps?:\/\/[^\s<>"')\]]+/g, u => g(`<a href="${esc(u)}" data-md="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>`));
  t = esc(t);
  t = t.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/__([^_]+)__/g, "<b>$1</b>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<i>$2</i>").replace(/(^|[^_\w])_([^_\s][^_]*?)_(?!\w)/g, "$1<i>$2</i>")
    .replace(/~~([^~]+)~~/g, "<s>$1</s>").replace(/==([^=]+)==/g, "<mark>$1</mark>");
  t = t.replace(MO_RE_TAG, (_, a, tag) => `${a}<a href="#" class="mo-tag" data-md="#${tag}" data-tag="${esc(tag.toLowerCase())}" onclick="moFiltrarTag(this.dataset.tag);return false">#${tag}</a>`);
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => guarda[Number(i)]);
}
const MO_CALLOUT = { aviso: ["⚠️", "aviso"], atencao: ["⚠️", "aviso"], warning: ["⚠️", "aviso"], perigo: ["⛔", "perigo"], danger: ["⛔", "perigo"], erro: ["⛔", "perigo"],
  dica: ["💡", "dica"], tip: ["💡", "dica"], nota: ["📝", "nota"], note: ["📝", "nota"], info: ["ℹ️", "nota"], ok: ["✅", "ok"], sucesso: ["✅", "ok"], success: ["✅", "ok"], licao: ["🎓", "dica"] };
/**
 * Markdown da nota: títulos, listas (com tarefas [ ] que dá para marcar na leitura), citações e avisos (> [!aviso]),
 * tabelas, código, linhas, negrito, itálico, ==marca-texto==, ~~riscado~~, links, imagens, [[ligações]] e #etiquetas.
 * [tarefas] = true deixa as caixinhas clicáveis (data-l = linha do texto).
 */
function moMd(texto, tarefas) {
  const L = String(texto || "").replace(/\r\n?/g, "\n").split("\n"), out = [];
  let i = 0;
  const ehEspecial = l => /^\s*(#{1,6}\s|```|>|[-*+]\s|\d+[.)]\s|\|)/.test(l) || /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l);
  while (i < L.length) {
    const l = L[i];
    if (/^\s*```/.test(l)) { const cod = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) cod.push(L[i++]); i++; out.push(`<pre><code>${esc(cod.join("\n"))}</code></pre>`); continue; }
    if (!l.trim()) { i++; continue; }
    let m = /^(#{1,6})\s+(.*)$/.exec(l);
    if (m) { const n = m[1].length; out.push(`<h${n} class="mo-h">${moInline(m[2])}</h${n}>`); i++; continue; }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
    if (/^\s*>/.test(l)) {
      const q = []; while (i < L.length && /^\s*>/.test(L[i])) q.push(L[i++].replace(/^\s*>\s?/, ""));
      const c = /^\[!(\w+)\]\s*(.*)$/.exec(q[0] || "");
      if (c) { const [ic, cls] = MO_CALLOUT[moNorm(c[1])] || ["📝", "nota"]; out.push(`<div class="mo-callout ${cls}" data-tipo="${esc(c[1])}"><b><span class="mo-co-ic" contenteditable="false">${ic}</span> <span class="mo-co-t">${moInline(c[2] || c[1])}</span></b>${q.length > 1 ? moMd(q.slice(1).join("\n")) : ""}</div>`); }
      else out.push(`<blockquote>${moMd(q.join("\n"))}</blockquote>`);
      continue;
    }
    if (/^\s*\|/.test(l) && i + 1 < L.length && /^\s*\|?\s*:?-{2,}/.test(L[i + 1])) {
      const cel = x => x.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());
      const cab = cel(l); i += 2; const lin = [];
      while (i < L.length && /^\s*\|/.test(L[i])) lin.push(cel(L[i++]));
      out.push(`<div class="mo-tab-box"><table class="mo-tab"><thead><tr>${cab.map(c => `<th>${moInline(c)}</th>`).join("")}</tr></thead><tbody>${lin.map(r => `<tr>${cab.map((_, k) => `<td>${moInline(r[k] || "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      // Lista (com níveis pelo recuo)
      const pilha = []; let html = "";
      while (i < L.length && (/^\s*([-*+]|\d+[.)])\s+/.test(L[i]) || (/^\s{2,}\S/.test(L[i]) && pilha.length))) {
        const li = L[i], mm = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(li);
        if (!mm) { html += "<br>" + moInline(li.trim()); i++; continue; }
        const rec = mm[1].replace(/\t/g, "    ").length, tipo = /\d/.test(mm[2]) ? "ol" : "ul";
        while (pilha.length && rec < pilha[pilha.length - 1].rec) html += `</li></${pilha.pop().tipo}>`;
        if (!pilha.length || rec > pilha[pilha.length - 1].rec) { pilha.push({ rec, tipo }); html += `<${tipo}>`; } else html += "</li>";
        const tk = /^\[( |x|X)\]\s?(.*)$/.exec(mm[3]);
        if (tk) { const feito = tk[1] !== " "; html += `<li class="mo-tarefa ${feito ? "feita" : ""}"><input type="checkbox" ${feito ? "checked" : ""} ${tarefas ? `data-l="${i}" onclick="moMarcarTarefa(this)"` : "disabled"} aria-label="Tarefa"> <span>${moInline(tk[2])}</span>`; }
        else html += `<li>${moInline(mm[3])}`;
        i++;
      }
      while (pilha.length) html += `</li></${pilha.pop().tipo}>`;
      out.push(html); continue;
    }
    const p = []; while (i < L.length && L[i].trim() && !ehEspecial(L[i])) p.push(L[i++]);
    if (!p.length) { out.push(`<p>${moInline(L[i++])}</p>`); continue; }
    out.push(`<p>${p.map(moInline).join("<br>")}</p>`);
  }
  return out.join("");
}
/** Nota embutida (![[nota]]): só o texto, sem embutir de novo. */
function moMdSimples(t) { return esc(String(t || "").slice(0, 600)).replace(/\n/g, "<br>") + (String(t || "").length > 600 ? "…" : ""); }

// ---- Anexos (bucket "memoria")
const moUrls = new Map();
async function moUrlAnexo(caminho) {
  if (DEMO) return MO_DEMO_ARQ.get(caminho) || "";
  const c = moUrls.get(caminho); if (c && c.ate > Date.now()) return c.url;
  const { data } = await sb.storage.from(MO_BUCKET).createSignedUrl(caminho, 3600);
  const url = data?.signedUrl || ""; if (url) moUrls.set(caminho, { url, ate: Date.now() + 50 * 60000 });
  return url;
}
function moResolverAnexos() {
  document.querySelectorAll("img.mo-img[data-anexo]:not([src])").forEach(async img => {
    try { const u = await moUrlAnexo(img.dataset.anexo); if (u) img.src = u; else img.alt = "(imagem não encontrada) " + img.alt; } catch (e) {}
  });
}
async function moAbrirAnexo(caminho, nome) {
  const w = DEMO ? null : window.open("", "_blank");
  const u = await moUrlAnexo(caminho).catch(() => "");
  if (!u) { w?.close(); return aviso(DEMO ? "Demonstração: anexe um arquivo para ver ele abrir." : "Não foi possível abrir o anexo."); }
  if (w) w.location.href = u; else window.open(u, "_blank");
}
function moVerImagem(img) {
  if (!img.src) return;
  dialogo(esc(img.alt || "Imagem"), `<img src="${esc(img.src)}" alt="${esc(img.alt || "")}" style="max-width:100%;max-height:75vh;display:block;margin:auto">`, [{ texto: "Fechar" }]);
}
/** Envia arquivos e devolve o texto Markdown para pôr na nota. */
async function moEnviarArquivos(files) {
  const partes = [];
  for (const [k, f] of [...files].entries()) {
    if (f.size > 50 * 1048576) { aviso(`${f.name}: arquivo maior que 50 MB.`); continue; }
    aviso(`Enviando ${k + 1} de ${files.length}…`);
    const ext = (/\.([a-z0-9]{2,5})$/i.exec(f.name || "")?.[1] || (f.type.split("/")[1] || "bin")).toLowerCase().replace("jpeg", "jpg");
    const caminho = `anexos/${crypto.randomUUID()}.${ext}`, mime = f.type || "application/octet-stream";
    const { error } = await sb.storage.from(MO_BUCKET).upload(caminho, f, { contentType: mime, upsert: false });
    if (error) { aviso(/bucket|not found|does not exist/i.test(error.message || "") ? "Falta criar a pasta dos anexos: rode backend/supabase/memoria.sql no SQL Editor do Supabase." : traduzir(error.message)); break; }
    if (DEMO) MO_DEMO_ARQ.set(caminho, URL.createObjectURL(f));
    const nome = (f.name || "imagem." + ext).replace(/[\[\]()]/g, "");
    partes.push(/^image\//.test(mime) ? `![${nome}](anexo:${caminho})` : `[${nome}](anexo:${caminho})`);
  }
  if (partes.length) aviso(`${partes.length} anexo(s) enviado(s).`);
  return partes.join("\n");
}

// ---- Estado da tela
const moSel = () => { const n = moItem(estado.moSel); return n && n.tipo === "nota" ? n : null; };
function moAbrir(id) {
  if (estado.moEd && estado.moEd.id !== id && estado.moEd.sujo && !confirm("Sair da edição sem salvar as mudanças?")) return;
  if (estado.moEd?.id !== id) estado.moEd = null;
  estado.moSel = id; const n = moItem(id);
  if (n) { const ab = estado.moAbertas || (estado.moAbertas = new Set()); String(n.dados.pasta || "").split("/").reduce((a, p) => { const c = a ? a + "/" + p : p; ab.add(c); return c; }, ""); }
  if (estado.aba !== "monotas") trocarAba("monotas"); else desenhar();
}
function moClicarLink(el) {
  const alvo = el.dataset.alvo, n = moAcharTitulo(alvo);
  if (n) return moAbrir(n.id);
  if (!moPodeCriar()) return aviso(`A nota “${alvo}” ainda não existe.`);
  moCriar(alvo, moSel()?.dados.pasta || "", "", true);
}
function moFiltrarTag(t) { estado.moTag = estado.moTag === t ? "" : t; estado.moQ = ""; if (estado.aba !== "monotas") trocarAba("monotas"); else desenhar(); }
function moBuscar(v) { estado.moQ = v; const el = document.getElementById("moLista"); if (el) el.innerHTML = moListaHtml(); }
function moAlternarPasta(p) { const ab = estado.moAbertas || (estado.moAbertas = new Set()); ab.has(p) ? ab.delete(p) : ab.add(p); const el = document.getElementById("moLista"); if (el) el.innerHTML = moListaHtml(); }

// ---- Tela Notas
function telaMemoria() {
  const n = moSel(), ed = estado.moEd && estado.moEd.id === n?.id ? estado.moEd : null;
  setTimeout(moResolverAnexos, 0); setTimeout(moAjustarTela, 0);
  if (ed) setTimeout(moPrepararEditor, 0); else if (n) setTimeout(moPrepararLeitura, 0);
  return { titulo: "Memória da Obra", sub: "Notas ligadas entre si: escreva [[nome de outra nota]] para ligar, #etiqueta para classificar. Tudo que a equipe aprendeu na obra fica num lugar só.",
    acoes: (moPodeCriar() ? `<button class="bt-sec" onclick="moNotaDoDia()" title="Abre (ou cria) a nota do diário de obra de hoje">📅 Nota de hoje</button><button class="primario" onclick="moNovaDialogo()">＋ Nova nota</button>` : "")
      + `<button class="bt-sec" onclick="moMaisMenu(event)" aria-label="Mais opções" title="Importar, baixar tudo">⋯</button>`,
    html: moAvisoBanco() + `<div class="mo-layout ${n ? "com-nota" : ""}" style="${moLargurasCss()}">
      <div class="mo-divisa mo-divisa-esq" role="separator" aria-orientation="vertical" title="Arraste para ajustar a largura (dois cliques voltam ao padrão)" onpointerdown="moArrastarDivisa(event,'esq')" ondblclick="moLarguraPadrao('esq')"></div>
      ${n ? `<div class="mo-divisa mo-divisa-dir" role="separator" aria-orientation="vertical" title="Arraste para ajustar a largura (dois cliques voltam ao padrão)" onpointerdown="moArrastarDivisa(event,'dir')" ondblclick="moLarguraPadrao('dir')"></div>` : ""}
      <aside class="cartao mo-lado"><label class="mo-busca"><span class="sr">Buscar</span><input type="search" value="${esc(estado.moQ || "")}" placeholder="🔍 Buscar nas notas" oninput="moBuscar(this.value)"></label>
        ${estado.moTag ? `<div class="mo-filtro">Etiqueta <a href="#" class="mo-tag" onclick="moFiltrarTag('');return false">#${esc(estado.moTag)} ✕</a></div>` : ""}
        <div id="moLista" class="mo-lista">${moListaHtml()}</div>${moEtiquetasHtml()}</aside>
      <section class="cartao mo-centro">${n ? (ed ? moEditorHtml(n, ed) : moLeituraHtml(n)) : moBoasVindas()}</section>
      ${n ? `<aside class="cartao mo-info">${moInfoHtml(n)}</aside>` : ""}</div>` };
}
/** Larguras da lista (esq) e do quadro da direita (dir), escolhidas arrastando as divisas; ficam salvas neste navegador. */
function moLarguras() { try { return JSON.parse(localStorage.getItem("vertice_mo_larguras") || "{}") || {}; } catch (e) { return {}; } }
function moLargurasCss() { const l = moLarguras(); return (l.esq ? `--mo-esq:${l.esq}px;` : "") + (l.dir ? `--mo-dir:${l.dir}px;` : ""); }
function moSalvarLarguras(l) { try { localStorage.setItem("vertice_mo_larguras", JSON.stringify(l)); } catch (e) {} }
function moLarguraPadrao(lado) {
  const l = moLarguras(); delete l[lado]; moSalvarLarguras(l);
  const lay = document.querySelector("#conteudo .mo-layout"); if (lay) lay.style.removeProperty(lado === "esq" ? "--mo-esq" : "--mo-dir");
}
function moArrastarDivisa(ev, lado) {
  if (ev.button !== 0) return;
  const lay = ev.currentTarget.closest(".mo-layout"), col = lay && lay.querySelector(lado === "esq" ? ":scope > .mo-lado" : ":scope > .mo-info");
  if (!col) return;
  ev.preventDefault();
  const div = ev.currentTarget, x0 = ev.clientX, w0 = col.getBoundingClientRect().width, total = lay.getBoundingClientRect().width;
  const outra = lay.querySelector(lado === "esq" ? ":scope > .mo-info" : ":scope > .mo-lado");
  const wOutra = outra && getComputedStyle(outra).gridColumnStart !== "2" ? outra.getBoundingClientRect().width : 0;
  const max = Math.max(180, total - wOutra - 360); // a nota central nunca fica com menos de ~360px
  const prop = lado === "esq" ? "--mo-esq" : "--mo-dir";
  let w = w0;
  div.classList.add("ativa"); document.body.classList.add("mo-arrastando");
  try { div.setPointerCapture(ev.pointerId); } catch (e) {}
  const mover = e => { const dx = e.clientX - x0; w = Math.round(Math.min(max, Math.max(180, w0 + (lado === "esq" ? dx : -dx)))); lay.style.setProperty(prop, w + "px"); };
  const soltar = () => {
    div.removeEventListener("pointermove", mover); div.removeEventListener("pointerup", soltar); div.removeEventListener("pointercancel", soltar);
    div.classList.remove("ativa"); document.body.classList.remove("mo-arrastando");
    if (w !== w0) { const l = moLarguras(); l[lado] = w; moSalvarLarguras(l); }
  };
  div.addEventListener("pointermove", mover); div.addEventListener("pointerup", soltar); div.addEventListener("pointercancel", soltar);
}
function moLinhaNota(n, extra = "") {
  const sel = n.id === estado.moSel;
  return `<button type="button" class="mo-li ${sel ? "sel" : ""}" onclick="moAbrir('${esc(n.id)}')" title="${esc(n.dados.titulo)}">${n.dados.privado || n.dados.fixada ? `<span class="mo-li-ic" aria-hidden="true">${n.dados.privado ? "🔒" : "📌"}</span>` : ""}<span class="mo-li-t">${esc(n.dados.titulo || "(sem título)")}${extra}</span></button>`;
}
function moListaHtml() {
  const q = moNorm(estado.moQ || ""), tag = estado.moTag || "", todas = moNotas();
  if (!todas.length) return `<p class="mudo mo-vazio">Nenhuma nota ainda.${moPodeCriar() ? " Clique em <b>＋ Nova nota</b> ou em <b>📅 Nota de hoje</b>." : ""}</p>`;
  if (q || tag) {
    const l = todas.filter(n => (!tag || moTagsDe(n.dados.texto).some(t => t === tag || t.startsWith(tag + "/")))
      && (!q || moNorm(n.dados.titulo + " " + n.dados.texto + " " + (n.dados.pasta || "")).includes(q)))
      .sort((a, b) => (moNorm(b.dados.titulo).includes(q) - moNorm(a.dados.titulo).includes(q)) || String(b.dados.editado_em || "").localeCompare(String(a.dados.editado_em || "")));
    const trecho = n => { if (!q) return ""; const t = String(n.dados.texto || ""), i = moNorm(t).indexOf(q); if (i < 0) return ""; const ini = Math.max(0, i - 30); return `<small class="mo-trecho">${ini ? "…" : ""}${esc(t.slice(ini, i))}<mark>${esc(t.slice(i, i + q.length))}</mark>${esc(t.slice(i + q.length, i + q.length + 50))}…</small>`; };
    return `<p class="mudo mo-qtd">${l.length} nota(s)</p>` + (l.map(n => moLinhaNota(n, trecho(n))).join("") || `<p class="mudo mo-vazio">Nada encontrado.</p>`);
  }
  const fix = todas.filter(n => n.dados.fixada).sort((a, b) => String(a.dados.titulo).localeCompare(String(b.dados.titulo), "pt-BR"));
  const ab = estado.moAbertas || (estado.moAbertas = new Set()), pastas = moPastas();
  const porTit = (a, b) => String(a.dados.titulo).localeCompare(String(b.dados.titulo), "pt-BR", { numeric: true });
  const ramo = (pai, nivel) => {
    const filhas = pastas.filter(p => p.split("/").length === nivel + 1 && (pai ? p.startsWith(pai + "/") : true));
    let h = filhas.map(p => {
      const aberta = ab.has(p), nome = p.split("/").pop(), qtd = todas.filter(n => (n.dados.pasta || "") === p || String(n.dados.pasta || "").startsWith(p + "/")).length;
      return `<div class="mo-pasta"><button type="button" class="mo-pa ${aberta ? "aberta" : ""}" onclick="moAlternarPasta(this.dataset.p)" data-p="${esc(p)}" oncontextmenu="moMenuPasta(event,this.dataset.p)" aria-expanded="${aberta}"><span class="mo-seta" aria-hidden="true">›</span><i class="mo-pa-cor" style="background:${moCorPasta(p)}"></i><span class="mo-li-t">${esc(nome)}</span><small>${qtd}</small></button>
        ${aberta ? `<div class="mo-sub">${ramo(p, nivel + 1)}</div>` : ""}</div>`;
    }).join("");
    h += todas.filter(n => moLimpaPasta(n.dados.pasta) === pai).sort(porTit).map(n => moLinhaNota(n)).join("");
    return h;
  };
  return (fix.length ? `<div class="mo-grupo-t">📌 Fixadas</div>${fix.map(n => moLinhaNota(n)).join("")}<div class="mo-grupo-t">Todas as notas</div>` : "") + ramo("", 0);
}
function moEtiquetasHtml() {
  const cont = {}; moNotas().forEach(n => moTagsDe(n.dados.texto).forEach(t => cont[t] = (cont[t] || 0) + 1));
  const l = Object.entries(cont).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR")).slice(0, 40);
  if (!l.length) return "";
  return `<div class="mo-etqs"><div class="mo-grupo-t">Etiquetas</div><div class="mo-etq-l">${l.map(([t, n]) => `<a href="#" class="mo-tag ${estado.moTag === t ? "sel" : ""}" data-tag="${esc(t)}" onclick="moFiltrarTag(this.dataset.tag);return false">#${esc(t)} <small>${n}</small></a>`).join("")}</div></div>`;
}
function moBoasVindas() {
  const rec = moNotas().slice().sort((a, b) => String(b.dados.editado_em || "").localeCompare(String(a.dados.editado_em || ""))).slice(0, 8);
  return `<div class="mo-bv"><h2>Memória da Obra</h2>
    <p>O caderno da equipe: o que deu certo, o que deu errado, decisões, contatos, procedimentos e o diário da obra. Cada nota pode citar outra e o VÉRTICE mostra todas as ligações.</p>
    <div class="mo-bv-dicas">
      <div><b>[[ ]] Ligar notas</b><span>Escreva <code>[[Içamento do TR-126]]</code>. Se a nota não existir, um clique cria ela.</span></div>
      <div><b># Etiquetas</b><span>Escreva <code>#licao-aprendida</code> ou <code>#eletrica</code> em qualquer lugar do texto para achar depois.</span></div>
      <div><b>📎 Fotos e arquivos</b><span>Cole uma foto (Ctrl+V) ou arraste um PDF para dentro da nota.</span></div>
      <div><b>🕸️ Grafo</b><span>Veja no menu <b>Grafo</b> como os assuntos da obra se ligam.</span></div></div>
    ${rec.length ? `<h3>Editadas por último</h3><div class="mo-rec">${rec.map(n => `<button type="button" class="mo-rec-i" onclick="moAbrir('${esc(n.id)}')"><b>${esc(n.dados.titulo)}</b><small>${esc(n.dados.pasta || "Sem pasta")} · ${esc(moDataHora(n.dados.editado_em || n.atualizado_em))}</small></button>`).join("")}</div>` : ""}</div>`;
}
function moCaminhoHtml(n) {
  const p = moLimpaPasta(n.dados.pasta);
  return `<div class="mo-caminho">${p ? p.split("/").map(x => `<span>${esc(x)}</span>`).join(`<i>›</i>`) : `<span>Sem pasta</span>`}</div>`;
}
function moLeituraHtml(n) {
  const d = n.dados, pode = moPodeEditar(n), idj = esc(n.id);
  return `<div class="mo-nota-cab">${moCaminhoHtml(n)}<span class="espaco"></span>
      ${pode ? `<button class="primario" onclick="moEditar('${idj}')">✏️ Editar</button>` : ""}
      <button class="bt-sec mo-bt-ic" onclick="moMenuNota(event,'${idj}')" aria-label="Mais opções da nota" title="Mais opções">⋯</button></div>
    <h1 class="mo-titulo">${esc(d.titulo || "(sem título)")}</h1>
    <p class="mudo mo-meta">${d.privado ? "🔒 Particular (só você vê) · " : ""}Criada por ${esc(d.criado_por || "—")}${d.criado_em ? " em " + esc(moDataHora(d.criado_em)) : ""}${d.editado_por ? ` · editada por ${esc(d.editado_por)} em ${esc(moDataHora(d.editado_em))}` : ""}</p>
    <article class="mo-md" ${pode ? `ondblclick="if(!event.target.closest('a,button,input,img'))moEditar('${idj}')"` : ""}>${moMd(d.texto, pode) || `<p class="mudo">Nota vazia.${pode ? " Clique em Editar para escrever." : ""}</p>`}</article>`;
}
function moInfoHtml(n) {
  const ent = moEntradas(n), sai = moLinksDe(n.dados.texto), tags = moTagsDe(n.dados.texto), tit = n.dados.titulo || "";
  const kt = moNorm(tit), idj = esc(n.id);
  const ctx = x => { const t = String(x.dados.texto || ""), i = moNorm(t).indexOf("[[" + kt); if (i < 0) return ""; const a = Math.max(0, t.lastIndexOf("\n", i) + 1), b = t.indexOf("\n", i); return `<small class="mo-trecho">${esc(t.slice(a, b < 0 ? undefined : b).slice(0, 140))}</small>`; };
  // Menções sem ligação: notas que escrevem o título sem [[ ]]
  const sem = kt.length >= 4 ? moNotas().filter(x => x.id !== n.id && !ent.includes(x) && moNorm(moSemCodigo(x.dados.texto).replace(MO_RE_LINK, " ")).includes(kt)) : [];
  return `${moMiniGrafoHtml(n)}
    <div class="mo-info-g mo-toc-g" id="moTocG" hidden><div class="mo-grupo-t">Nesta página</div><nav id="moToc" class="mo-toc"></nav></div>
    <div class="mo-info-g"><div class="mo-grupo-t">⬅ Citada em (${ent.length})</div>${ent.map(x => moLinhaNota(x, ctx(x))).join("") || `<p class="mudo mo-vazio">Nenhuma nota cita esta ainda.</p>`}</div>
    <div class="mo-info-g"><div class="mo-grupo-t">➡ Cita (${sai.length})</div>${sai.map(t => { const x = moAcharTitulo(t); return x ? moLinhaNota(x) : `<button type="button" class="mo-li nova" data-alvo="${esc(t)}" onclick="moClicarLink(this)" title="Ainda não existe: clique para criar"><span class="mo-li-ic">＋</span><span class="mo-li-t">${esc(t)}</span></button>`; }).join("") || `<p class="mudo mo-vazio">Escreva [[nome]] para ligar a outra nota.</p>`}</div>
    ${sem.length ? `<div class="mo-info-g"><div class="mo-grupo-t">Menções sem ligação (${sem.length})</div>${sem.slice(0, 15).map(x => `<div class="mo-sem">${moLinhaNota(x)}${moPodeEditar(x) ? `<button class="link" onclick="moLigarMencao('${esc(x.id)}','${idj}')" title="Troca o nome por [[${esc(tit)}]] nesta nota">Ligar</button>` : ""}</div>`).join("")}</div>` : ""}
    ${tags.length ? `<div class="mo-info-g"><div class="mo-grupo-t">Etiquetas</div><div class="mo-etq-l">${tags.map(t => `<a href="#" class="mo-tag" data-tag="${esc(t)}" onclick="moFiltrarTag(this.dataset.tag);return false">#${esc(t)}</a>`).join("")}</div></div>` : ""}
    <button class="link mo-ver-grafo" onclick="estado.moGrafoFoco='${idj}';estado.moGSel='${idj}';trocarAba('mografo')">🕸️ Ver no grafo completo</button>`;
}

/** Leitura no estilo das páginas do Obsidian: "Nesta página" com os títulos da nota (clique rola até a seção). */
function moPrepararLeitura() {
  const art = document.querySelector(".mo-centro article.mo-md"), toc = document.getElementById("moToc"), g = document.getElementById("moTocG");
  if (!art || !toc || !g) return;
  const hs = [...art.querySelectorAll(":scope > .mo-h")].filter(h => /^H[1-4]$/.test(h.tagName));
  hs.forEach((h, i) => h.id = "mo-sec-" + i);
  const min = Math.min(...hs.map(h => +h.tagName[1]));
  toc.innerHTML = hs.map((h, i) => `<a href="#" class="mo-toc-i n${+h.tagName[1] - min}" onclick="document.getElementById('mo-sec-${i}')?.scrollIntoView({behavior:'smooth',block:'start'});return false">${esc(h.textContent)}</a>`).join("");
  g.hidden = hs.length < 2;
}
/** Grafo pequeno da nota (ela, quem ela cita e quem cita ela), como o "Interactive graph" do Obsidian. */
function moMiniGrafoHtml(n) {
  const W = 260, H = 180, cx = W / 2, cy = H / 2, viz = new Map();
  const add = (nota, t) => { const k = nota ? nota.id : "?" + moNorm(t); if (k !== n.id && !viz.has(k)) viz.set(k, { nota, t: nota ? nota.dados.titulo : t }); };
  moLinksDe(n.dados.texto).forEach(t => add(moAcharTitulo(t), t));
  moEntradas(n).forEach(x => add(x, x.dados.titulo));
  const l = [...viz.values()].slice(0, 24), N = l.length;
  l.forEach((v, i) => { const a = -Math.PI / 2 + (i + .5) / Math.max(1, N) * Math.PI * 2, r = N > 9 && i % 2 ? .62 : 1; v.px = cx + Math.cos(a) * 92 * r; v.py = cy + Math.sin(a) * 58 * r; });
  const entre = [];
  l.forEach(a => { if (!a.nota) return; const cit = moLinksDe(a.nota.dados.texto).map(moNorm); l.forEach(b => { if (b !== a && cit.includes(moNorm(b.t))) entre.push([a, b]); }); });
  const corte = t => t.length > 20 ? t.slice(0, 18) + "…" : t;
  const linha = (a, b, c) => `<line class="${c}" x1="${a.px.toFixed(1)}" y1="${a.py.toFixed(1)}" x2="${b.px.toFixed(1)}" y2="${b.py.toFixed(1)}"/>`;
  const no = (v, cls, r) => `<g class="mo-mg-no ${cls}" ${v.nota ? `data-id="${esc(v.nota.id)}" onclick="moAbrir(this.dataset.id)"` : `data-alvo="${esc(v.t)}" onclick="moClicarLink(this)"`} tabindex="0" role="button"><title>${esc(v.t)}</title>
    <circle class="mo-mg-hit" cx="${v.px.toFixed(1)}" cy="${v.py.toFixed(1)}" r="${r + 6}"/><circle cx="${v.px.toFixed(1)}" cy="${v.py.toFixed(1)}" r="${r}" style="fill:${v.nota ? moCorPasta(v.nota.dados.pasta) : "var(--surface)"};stroke:${v.nota ? moCorPasta(v.nota.dados.pasta) : "var(--border)"}"/>
    <text x="${v.px.toFixed(1)}" y="${(v.py + r + 9).toFixed(1)}" text-anchor="middle">${esc(corte(v.t))}</text></g>`;
  const eu = { nota: null, t: n.dados.titulo || "", px: cx, py: cy };
  return `<div class="mo-info-g"><div class="mo-mg-cab"><span class="mo-grupo-t">Grafo da nota</span><button class="mo-mg-bt" onclick="estado.moGrafoFoco='${esc(n.id)}';estado.moGSel='${esc(n.id)}';trocarAba('mografo')" title="Abrir no grafo completo" aria-label="Abrir no grafo completo">⤢</button></div>
    <svg class="mo-mg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Notas ligadas a ${esc(n.dados.titulo)}">
      ${l.map(v => linha(eu, v, "")).join("")}${entre.map(([a, b]) => linha(a, b, "fraca")).join("")}
      ${l.map(v => no(v, v.nota ? "" : "nova", 3.5)).join("")}
      <g class="mo-mg-no eu"><circle cx="${cx}" cy="${cy}" r="6.5"/><text x="${cx}" y="${cy + 17}" text-anchor="middle">${esc(corte(eu.t))}</text></g>
      ${N ? "" : `<text x="${cx}" y="${cy + 40}" text-anchor="middle" class="mo-mg-vazio">Sem ligações ainda</text>`}
    </svg></div>`;
}

// ---- Editor
function moEditorHtml(n, ed) {
  const pastas = moPastas(), modo = ed.modo || "visual", vis = modo === "visual";
  const bt = (ic, tit, acao) => `<button type="button" class="mo-fb" title="${tit}" aria-label="${tit}" onmousedown="event.preventDefault()" onclick="${acao}">${ic}</button>`;
  return `<div class="mo-nota-cab">${moCaminhoHtml(n)}<span class="espaco"></span>
      <div class="sg-visao" role="group" aria-label="Modo do editor">${[["visual", "✍️ Visual"], ["editar", "Markdown"], ["dividir", "Lado a lado"]].map(([k, t]) => `<button class="${modo === k ? "ativo" : ""}" onclick="moModoEditor('${k}')" aria-pressed="${modo === k}">${t}</button>`).join("")}</div>
      <button class="bt-sec" onclick="moCancelar()">Cancelar</button><button class="primario" onclick="moSalvar()" title="Ctrl+S">💾 Salvar</button></div>
    <div class="mo-ed-campos"><label>Título<input id="moTit" value="${esc(ed.titulo)}" oninput="estado.moEd.titulo=this.value;estado.moEd.sujo=true" placeholder="Nome da nota"></label>
      <label>Pasta<input id="moPasta" list="moPastasL" value="${esc(ed.pasta)}" oninput="estado.moEd.pasta=this.value;estado.moEd.sujo=true" placeholder="Ex.: Lições aprendidas/Elétrica"></label>
      <datalist id="moPastasL">${pastas.map(p => `<option value="${esc(p)}">`).join("")}</datalist>
      <label class="cp-chk mo-priv"><input type="checkbox" id="moPriv" ${ed.privado ? "checked" : ""} onchange="estado.moEd.privado=this.checked;estado.moEd.sujo=true"> 🔒 Particular (só eu vejo)</label></div>
    ${vis ? moEditorVisualHtml() : `<div class="mo-ferr" role="toolbar" aria-label="Formatação">
      ${bt("<b>B</b>", "Negrito (Ctrl+B)", "moEnvolver('**','**')")}${bt("<i>I</i>", "Itálico (Ctrl+I)", "moEnvolver('*','*')")}${bt("<s>S</s>", "Riscado", "moEnvolver('~~','~~')")}${bt("<mark>M</mark>", "Marca-texto", "moEnvolver('==','==')")}
      <span class="mo-sep"></span>${bt("H1", "Título", "moPrefixo('# ')")}${bt("H2", "Subtítulo", "moPrefixo('## ')")}${bt("•", "Lista", "moPrefixo('- ')")}${bt("1.", "Lista numerada", "moPrefixo('1. ')")}${bt("☑", "Tarefa", "moPrefixo('- [ ] ')")}${bt("❝", "Citação", "moPrefixo('> ')")}
      <span class="mo-sep"></span>${bt("[[ ]]", "Ligar a outra nota", "moEnvolver('[[',']]')")}${bt("#", "Etiqueta", "moEnvolver('#','')")}${bt("⚠️", "Aviso em destaque", "moInserir('\\n> [!aviso] Atenção\\n> ')")}${bt("▦", "Tabela", "moInserir('\\n| Coluna 1 | Coluna 2 |\\n| --- | --- |\\n|  |  |\\n')")}
      <span class="mo-sep"></span>${bt("📎", "Anexar foto ou arquivo", "moAnexar()")}${bt("📅", "Data de hoje", "moInserir(dataBR(hoje()))")}</div>
    <div class="mo-ed mo-ed-${modo}">
      <div class="mo-ed-txt"><textarea id="moTexto" spellcheck="true" placeholder="Escreva aqui. Use [[nome]] para ligar outra nota e #etiqueta para classificar. Cole fotos com Ctrl+V."
        oninput="moDigitou(this)" onkeydown="moTecla(event)" onkeyup="moSugerir(this)" onclick="moSugerir(this)" onpaste="moColar(event)" ondrop="moSoltar(event)" ondragover="event.preventDefault()">${esc(ed.texto)}</textarea>
        <div id="moSug" class="mo-sug" hidden></div></div>
      <div class="mo-ed-prev mo-md" id="moPrev">${moMd(ed.texto)}</div></div>
    <p class="mudo mo-dica-ed">Dica: digite <b>[[</b> para escolher outra nota. Ctrl+S salva. Toda gravação guarda a versão anterior (⋯ › Versões).</p>`}`;
}
function moPrepararEditor() {
  if (estado.moEd?.modo === "visual") return moPrepararVisual();
  const ta = document.getElementById("moTexto"); if (!ta || !estado.moEd) return;
  if (estado.moEd.cursor != null && document.activeElement !== ta) { ta.focus(); try { ta.setSelectionRange(estado.moEd.cursor, estado.moEd.cursor); } catch (e) {} }
  moAjustarAltura(ta); moResolverAnexos();
}
function moAjustarAltura(ta) { ta.style.height = "auto"; ta.style.height = Math.max(320, ta.scrollHeight + 4) + "px"; }
let moTimerPrev = 0;
function moDigitou(ta) {
  const ed = estado.moEd; if (!ed) return;
  ed.texto = ta.value; ed.cursor = ta.selectionStart; ed.sujo = true; moAjustarAltura(ta);
  clearTimeout(moTimerPrev); moTimerPrev = setTimeout(() => { const p = document.getElementById("moPrev"); if (p) { p.innerHTML = moMd(ed.texto); moResolverAnexos(); } }, 250);
  moSugerir(ta);
}
function moModoEditor(m) { if (estado.moEd) { if (estado.moEd.modo === "visual") moVisSinc(); estado.moEd.modo = m; try { localStorage.setItem("vertice_mo_modo2", m); } catch (e) {} desenhar(); } }
function moEditar(id) {
  const n = moItem(id); if (!n || !moPodeEditar(n)) return;
  let modo = "visual"; try { modo = localStorage.getItem("vertice_mo_modo2") || "visual"; } catch (e) {}
  estado.moSel = id; estado.moEd = { id, titulo: n.dados.titulo || "", pasta: n.dados.pasta || "", texto: n.dados.texto || "", privado: !!n.dados.privado, base: n.atualizado_em, modo, cursor: (n.dados.texto || "").length, sujo: false };
  desenhar();
}
function moCancelar() { if (estado.moEd?.sujo && !confirm("Descartar as mudanças desta nota?")) return; estado.moEd = null; desenhar(); }
/** Envolve a seleção (ou insere no cursor) com [a] e [b]. */
function moEnvolver(a, b) {
  const ta = document.getElementById("moTexto"); if (!ta) return;
  const i = ta.selectionStart, f = ta.selectionEnd, sel = ta.value.slice(i, f);
  ta.setRangeText(a + sel + b, i, f, "end"); if (!sel) ta.setSelectionRange(i + a.length, i + a.length);
  ta.focus(); moDigitou(ta);
}
function moPrefixo(p) {
  const ta = document.getElementById("moTexto"); if (!ta) return;
  const i = ta.value.lastIndexOf("\n", ta.selectionStart - 1) + 1;
  ta.setRangeText(p, i, i, "end"); ta.focus(); moDigitou(ta);
}
function moInserir(t) { const ta = document.getElementById("moTexto"); if (!ta) return; ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, "end"); ta.focus(); moDigitou(ta); }
function moTecla(e) {
  const sug = document.getElementById("moSug");
  if (sug && !sug.hidden) {
    const itens = [...sug.querySelectorAll("button")], at = itens.findIndex(b => b.classList.contains("sel"));
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const k = (at + (e.key === "ArrowDown" ? 1 : -1) + itens.length) % itens.length; itens.forEach((b, j) => b.classList.toggle("sel", j === k)); return; }
    if ((e.key === "Enter" || e.key === "Tab") && itens.length) { e.preventDefault(); (itens[at] || itens[0]).click(); return; }
    if (e.key === "Escape") { sug.hidden = true; return; }
  }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
    const k = e.key.toLowerCase();
    if (k === "b") { e.preventDefault(); moEnvolver("**", "**"); } else if (k === "i") { e.preventDefault(); moEnvolver("*", "*"); }
    return;
  }
  if (e.key === "Enter" && !e.shiftKey) { // continua a lista na linha de baixo
    const ta = e.target, ini = ta.value.lastIndexOf("\n", ta.selectionStart - 1) + 1, lin = ta.value.slice(ini, ta.selectionStart);
    const m = /^(\s*)([-*+] \[[ xX]\] |[-*+] |(\d+)([.)]) )(.*)$/.exec(lin);
    if (m) {
      e.preventDefault();
      if (!m[5].trim()) { ta.setRangeText("", ini, ta.selectionStart, "end"); moDigitou(ta); return; }
      const prox = m[3] ? `${Number(m[3]) + 1}${m[4]} ` : m[2].replace(/\[[xX]\]/, "[ ]");
      ta.setRangeText("\n" + m[1] + prox, ta.selectionStart, ta.selectionEnd, "end"); moDigitou(ta);
    }
  }
}
// Ctrl+S salva a nota em edição (em qualquer campo do editor).
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "s" && estado.moEd && estado.aba === "monotas" && !document.getElementById("dlg")?.open) { e.preventDefault(); moSalvar(); }
});
/** Sugestão de notas ao digitar [[ */
function moSugerir(ta) {
  const sug = document.getElementById("moSug"); if (!sug) return;
  const antes = ta.value.slice(0, ta.selectionStart), m = /\[\[([^\]\[\n|#]*)$/.exec(antes);
  if (!m) { sug.hidden = true; return; }
  const q = moNorm(m[1]), atual = estado.moEd?.id;
  const l = moNotas().filter(n => n.id !== atual && (!q || moNorm(n.dados.titulo).includes(q)))
    .sort((a, b) => (moNorm(b.dados.titulo).startsWith(q) - moNorm(a.dados.titulo).startsWith(q)) || String(a.dados.titulo).localeCompare(String(b.dados.titulo), "pt-BR")).slice(0, 8);
  const nova = m[1].trim() && !moAcharTitulo(m[1]) ? `<button type="button" data-t="${esc(m[1].trim())}" onmousedown="event.preventDefault()" onclick="moEscolherSug(this.dataset.t)">＋ Criar ligação para “${esc(m[1].trim())}”</button>` : "";
  sug.innerHTML = l.map((n, j) => `<button type="button" class="${j === 0 ? "sel" : ""}" data-t="${esc(n.dados.titulo)}" onmousedown="event.preventDefault()" onclick="moEscolherSug(this.dataset.t)"><b>${esc(n.dados.titulo)}</b><small>${esc(n.dados.pasta || "")}</small></button>`).join("") + nova;
  sug.hidden = !sug.innerHTML;
  if (!sug.hidden) { const y = moTopoCursor(ta); sug.style.top = (ta.offsetTop + y + 26) + "px"; }
}
/** Altura (em px, dentro do campo) da linha onde está o cursor: copia o texto num div invisível com o mesmo estilo. */
function moTopoCursor(ta) {
  const d = document.createElement("div"), cs = getComputedStyle(ta);
  ["font", "lineHeight", "padding", "border", "boxSizing", "letterSpacing", "wordSpacing", "tabSize"].forEach(k => d.style[k] = cs[k]);
  Object.assign(d.style, { position: "absolute", visibility: "hidden", whiteSpace: "pre-wrap", overflowWrap: "break-word", width: ta.clientWidth + "px", top: "0", left: "-9999px" });
  d.textContent = ta.value.slice(0, ta.selectionStart); const sp = document.createElement("span"); sp.textContent = "\u200b"; d.appendChild(sp);
  document.body.appendChild(d); const y = sp.offsetTop; d.remove();
  return y - ta.scrollTop;
}
function moEscolherSug(t) {
  const ta = document.getElementById("moTexto"), sug = document.getElementById("moSug"); if (!ta) return;
  const c = ta.selectionStart, ini = ta.value.lastIndexOf("[[", c), fecha = ta.value.slice(c, c + 2) === "]]";
  ta.setRangeText(`[[${t}]]`, ini, fecha ? c + 2 : c, "end"); if (sug) sug.hidden = true; ta.focus(); moDigitou(ta);
}
async function moColar(e) {
  const fs = [...(e.clipboardData?.files || [])]; if (!fs.length) return;
  e.preventDefault(); const t = await moEnviarArquivos(fs); if (t) moInserir(t);
}
async function moSoltar(e) {
  const fs = [...(e.dataTransfer?.files || [])]; if (!fs.length) return;
  e.preventDefault(); const t = await moEnviarArquivos(fs); if (t) moInserir(t);
}
async function moAnexar() {
  if (estado.moEd?.modo === "visual") {
    moVisGuardar(); const fs = await escolherArquivos("image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.dwg,.zip,.txt,.csv", true); if (!fs.length) return;
    const t = await moEnviarArquivos(fs); if (t) moVisHtml(moParaEditor(t).replace(/<p><br><\/p>$/, "")); return;
  }
  const ta = document.getElementById("moTexto"); const pos = ta ? [ta.selectionStart, ta.selectionEnd] : null;
  const fs = await escolherArquivos("image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.dwg,.zip,.txt,.csv", true); if (!fs.length) return;
  const t = await moEnviarArquivos(fs); if (!t) return;
  const ta2 = document.getElementById("moTexto"); if (ta2 && pos) ta2.setSelectionRange(...pos); moInserir(t);
}
/** Grava a nota editada. Muda o título: as [[ligações]] das outras notas passam a usar o nome novo. */
async function moSalvar() {
  const ed = estado.moEd; if (!ed) return; if (ed.modo === "visual") moVisSinc(); const n = moItem(ed.id); if (!n) return;
  const titulo = String(ed.titulo || "").trim().replace(/[\[\]|#]/g, ""), pasta = moPastaCasada(ed.pasta);
  if (!titulo) return aviso("Escreva o título da nota.");
  const igual = moAcharTitulo(titulo); if (igual && igual.id !== n.id) return aviso(`Já existe uma nota chamada “${igual.dados.titulo}”${igual.dados.pasta ? " na pasta " + igual.dados.pasta : ""}. Escolha outro título.`);
  const ant = n.dados, eu = moEu(), agora = moAgora();
  const versoes = (ant.texto !== ed.texto || ant.titulo !== titulo) && (ant.texto || "").trim() ? [{ titulo: ant.titulo, texto: ant.texto, em: ant.editado_em || ant.criado_em || n.atualizado_em, por: ant.editado_por || ant.criado_por || "" }, ...(ant.versoes || [])].slice(0, 20) : (ant.versoes || []);
  const regs = [{ ...n, atualizado_em: agora, dados: { ...ant, titulo, pasta, texto: ed.texto, privado: !!ed.privado, editado_por: eu, editado_em: agora, versoes } }];
  let trocadas = 0;
  if (ant.titulo && moNorm(ant.titulo) !== moNorm(titulo)) {
    const velho = moNorm(ant.titulo);
    moNotas().filter(x => x.id !== n.id && moPodeEditar(x)).forEach(x => {
      const t = String(x.dados.texto || "").replace(MO_RE_LINK, (all, emb, alvo, sec, rot) => moNorm(alvo) === velho ? `${emb}[[${titulo}${sec || ""}${rot ? "|" + rot : ""}]]` : all);
      if (t !== x.dados.texto) { trocadas++; regs.push({ ...x, atualizado_em: agora, dados: { ...x.dados, texto: t } }); }
    });
  }
  if (n.atualizado_em && ed.base && n.atualizado_em !== ed.base) aviso("Outra pessoa salvou esta nota enquanto você editava. A versão dela ficou guardada em Versões.");
  if (!await gravarMo(regs, false)) return;
  estado.moEd = null; desenhar();
  aviso(trocadas ? `Nota salva. ${trocadas} ligação(ões) em outras notas passaram para o nome novo.` : "Nota salva.");
}
/** Marca ou desmarca uma tarefa [ ] direto na leitura. */
async function moMarcarTarefa(cx) {
  const n = moSel(); if (!n || !moPodeEditar(n)) return;
  const L = String(n.dados.texto || "").replace(/\r\n?/g, "\n").split("\n"), k = Number(cx.dataset.l);
  if (!L[k]) return;
  L[k] = L[k].replace(/\[( |x|X)\]/, cx.checked ? "[x]" : "[ ]");
  await gravarMo([{ ...n, atualizado_em: moAgora(), dados: { ...n.dados, texto: L.join("\n"), editado_por: moEu(), editado_em: moAgora() } }]);
}
async function moLigarMencao(idNota, idAlvo) {
  const x = moItem(idNota), alvo = moItem(idAlvo); if (!x || !alvo) return;
  const tit = alvo.dados.titulo, re = new RegExp(tit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  let feito = false;
  const partes = String(x.dados.texto || "").split(/(\[\[[^\]]*\]\]|```[\s\S]*?```|`[^`\n]*`)/);
  for (let i = 0; i < partes.length && !feito; i += 2) if (re.test(partes[i])) { partes[i] = partes[i].replace(re, m => `[[${tit}${m === tit ? "" : "|" + m}]]`); feito = true; }
  if (!feito) return aviso("Não achei o nome para ligar.");
  if (await gravarMo([{ ...x, atualizado_em: moAgora(), dados: { ...x.dados, texto: partes.join(""), editado_por: moEu(), editado_em: moAgora() } }])) aviso(`Ligação criada em “${x.dados.titulo}”.`);
}

// ---- Criar
function moNovaDialogo(pasta) {
  if (!moPodeCriar()) return;
  const pastas = moPastas(), atual = pasta ?? (moSel()?.dados.pasta || "");
  dialogo("Nova nota", `<fieldset class="paleta"><legend>Nota</legend>
    <label>Título *<input id="moNT" placeholder="Ex.: Içamento do TR-126 com guindaste de 220 t"></label>
    <label>Modelo<select id="moNM" onchange="const m=MO_MODELOS.find(x=>x.k===this.value);if(m&&m.pasta&&!moNP.dataset.mexeu)moNP.value=m.pasta">${MO_MODELOS.map(m => `<option value="${m.k}">${m.nome}</option>`).join("")}</select></label>
    <label>Pasta<input id="moNP" list="moNPL" value="${esc(atual)}" oninput="this.dataset.mexeu=1" placeholder="Ex.: Lições aprendidas/Elétrica (vazio = sem pasta)"></label>
    <datalist id="moNPL">${pastas.map(p => `<option value="${esc(p)}">`).join("")}</datalist></fieldset><p id="moNErro" class="sg-erro" role="alert"></p>`,
    [{ texto: "Cancelar" }, { texto: "Criar", classe: "primario", acao: () => {
      const t = val("moNT").trim(); const er = document.getElementById("moNErro");
      if (!t) { if (er) er.textContent = "Escreva o título."; return false; }
      if (moAcharTitulo(t)) { if (er) er.textContent = "Já existe uma nota com esse título."; return false; }
      setTimeout(() => moCriar(t, val("moNP"), val("moNM"), true), 0);
    } }]);
  setTimeout(() => document.getElementById("moNT")?.focus(), 50);
}
async function moCriar(titulo, pasta, modelo, editar) {
  titulo = String(titulo || "").trim().replace(/[\[\]|#]/g, ""); if (!titulo) return;
  const ja = moAcharTitulo(titulo); if (ja) return moAbrir(ja.id);
  const m = MO_MODELOS.find(x => x.k === modelo), agora = moAgora(), eu = moEu();
  const reg = { id: "n:" + crypto.randomUUID(), tipo: "nota", autor: meuId() || null, atualizado_em: agora,
    dados: { titulo, pasta: moPastaCasada(pasta), texto: (m?.texto || "").replace(/\{data\}/g, dataBR(hoje())), criado_por: eu, criado_em: agora, editado_por: eu, editado_em: agora } };
  if (!await gravarMo([reg], false)) return;
  estado.moSel = reg.id; estado.moEd = null;
  if (estado.aba !== "monotas") estado.aba = "monotas";
  if (editar) moEditar(reg.id); else trocarAba("monotas");
}
/** Nota do diário de obra de hoje (abre a que já existe). */
function moNotaDoDia() {
  const t = "Diário " + dataBR(hoje()), ja = moAcharTitulo(t);
  if (ja) return moAbrir(ja.id);
  const ontem = moAcharTitulo("Diário " + dataBR(addDias(hoje(), -1)));
  MO_MODELOS.find(x => x.k === "diario") || MO_MODELOS.push({ k: "diario", nome: "Diário de obra", pasta: "Diário de obra", texto: "" });
  MO_MODELOS.find(x => x.k === "diario").texto = `#diario\n\n${ontem ? `← [[${ontem.dados.titulo}]]\n\n` : ""}**Clima:** \n**Efetivo:** \n\n## Frentes de serviço\n- \n\n## Ocorrências\n- \n\n## Decisões do dia\n- \n\n## Pendências\n- [ ] \n`;
  moCriar(t, "Diário de obra/" + hoje().slice(0, 7), "diario", true);
}

// ---- Menus (⋯)
function moMenuNota(ev, id) {
  ev.stopPropagation(); const n = moItem(id); if (!n) return;
  const itens = [];
  if (moPodeEditar(n)) itens.push([n.dados.fixada ? "📌 Desafixar" : "📌 Fixar no topo", () => moFixar(id)], ["📁 Mover para pasta…", () => moMover(id)]);
  itens.push(["🕘 Versões anteriores", () => moVersoes(id)], ["🔗 Copiar ligação [[ ]]", () => { try { navigator.clipboard.writeText(`[[${n.dados.titulo}]]`).then(() => aviso("Ligação copiada. Cole em outra nota.")); } catch (e) {} }],
    ["⬇️ Baixar nota (.md)", () => baixarBlob(new Blob([n.dados.texto || ""], { type: "text/markdown" }), moNomeArq(n.dados.titulo) + ".md")]);
  if (moPodeCriar()) itens.push(["⧉ Duplicar", () => moDuplicar(id)]);
  if (moPodeApagar(n)) itens.push(["🗑️ Excluir", () => moExcluir(id), "perigo"]);
  moMenu(ev, itens);
}
function moMaisMenu(ev) {
  ev.stopPropagation(); const itens = [];
  if (moPodeCriar()) itens.push(["📥 Importar arquivos .md (Obsidian)", () => moImportar(false)], ["📂 Importar uma pasta inteira (cofre do Obsidian)", () => moImportar(true)], ["📄 Baixar notas de exemplo da obra (.md)", () => { const x = document.createElement("a"); x.href = "modelos/memoria-da-obra-exemplos.md"; x.download = "Memoria-da-Obra-exemplos.md"; document.body.appendChild(x); x.click(); x.remove(); }], ["📁 Nova pasta…", () => moNovaPasta()]);
  if (nivelFerr("memoria") >= 2) itens.push(["⬇️ Baixar todas as notas (.zip)", () => moBaixarTudo()]);
  moMenu(ev, itens.length ? itens : [["Sem opções para a sua conta", () => {}]]);
}
function moMenuPasta(ev, p) {
  ev.preventDefault(); if (!moPodeCriar()) return;
  moMenu(ev, [["＋ Nova nota nesta pasta", () => moNovaDialogo(p)], ["📁 Nova subpasta…", () => moNovaPasta(p)], ["✏️ Renomear pasta…", () => moRenomearPasta(p)]]);
}
/** Menu flutuante simples (fecha ao clicar fora). */
function moMenu(ev, itens) {
  document.getElementById("moMenuF")?.remove();
  const m = document.createElement("div"); m.id = "moMenuF"; m.className = "mo-menu"; m.setAttribute("role", "menu");
  itens.forEach(([t, f, cls]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.setAttribute("role", "menuitem"); if (cls) b.className = cls; b.onclick = () => { m.remove(); f(); }; m.appendChild(b); });
  document.body.appendChild(m);
  const r = (ev.currentTarget || ev.target).getBoundingClientRect?.() || { left: ev.clientX, bottom: ev.clientY, right: ev.clientX };
  const x = ev.type === "contextmenu" ? ev.clientX : r.right - m.offsetWidth, y = ev.type === "contextmenu" ? ev.clientY : r.bottom + 4;
  m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, x)) + "px"; m.style.top = Math.max(8, Math.min(innerHeight - m.offsetHeight - 8, y)) + "px";
  setTimeout(() => { const fechar = e => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("pointerdown", fechar, true); } }; document.addEventListener("pointerdown", fechar, true); }, 0);
  m.querySelector("button")?.focus();
}
const moNomeArq = t => String(t || "nota").replace(/[\\/:*?"<>|]/g, "-").trim().slice(0, 80) || "nota";
async function moFixar(id) { const n = moItem(id); if (n) await gravarMo([{ ...n, atualizado_em: moAgora(), dados: { ...n.dados, fixada: !n.dados.fixada } }]); }
function moMover(id) {
  const n = moItem(id); if (!n) return;
  dialogo("Mover para pasta", `<label>Pasta<input id="moMv" list="moMvL" value="${esc(n.dados.pasta || "")}" placeholder="Vazio = sem pasta"></label><datalist id="moMvL">${moPastas().map(p => `<option value="${esc(p)}">`).join("")}</datalist>`,
    [{ texto: "Cancelar" }, { texto: "Mover", classe: "primario", acao: () => { gravarMo([{ ...n, atualizado_em: moAgora(), dados: { ...n.dados, pasta: moPastaCasada(val("moMv")) } }]); } }]);
}
async function moDuplicar(id) {
  const n = moItem(id); if (!n) return; let t = n.dados.titulo + " (cópia)", k = 2;
  while (moAcharTitulo(t)) t = `${n.dados.titulo} (cópia ${k++})`;
  const agora = moAgora(), eu = moEu(), reg = { id: "n:" + crypto.randomUUID(), tipo: "nota", autor: meuId() || null, atualizado_em: agora, dados: { titulo: t, pasta: n.dados.pasta || "", texto: n.dados.texto || "", criado_por: eu, criado_em: agora, editado_por: eu, editado_em: agora } };
  if (await gravarMo([reg], false)) moAbrir(reg.id);
}
async function moExcluir(id) {
  const n = moItem(id); if (!n) return;
  const ent = moEntradas(n).length;
  if (!confirm(`Excluir a nota “${n.dados.titulo}”?${ent ? `\n\n${ent} nota(s) citam esta; as ligações ficam como “nota que ainda não existe”.` : ""}\n\nNão dá para desfazer.`)) return;
  const anexos = [...String(n.dados.texto || "").matchAll(/\(anexo:([^)\s]+)\)/g)].map(m => m[1]);
  if (!await apagarMo([id])) return;
  // Anexos que nenhuma outra nota usa saem do armazenamento.
  const soltos = anexos.filter(c => !moNotas().some(x => String(x.dados.texto || "").includes("anexo:" + c)));
  if (soltos.length && !DEMO) sb.storage.from(MO_BUCKET).remove(soltos).catch?.(() => {});
  if (estado.moSel === id) { estado.moSel = null; estado.moEd = null; }
  desenhar(); aviso("Nota excluída.");
}
function moVersoes(id) {
  const n = moItem(id); if (!n) return; const v = n.dados.versoes || [];
  if (!v.length) return aviso("Esta nota ainda não tem versões anteriores.");
  estado.moVerSel = 0;
  dialogo(`Versões de “${esc(n.dados.titulo)}”`, `<div class="mo-versoes"><div class="mo-ver-l">${v.map((x, i) => `<button type="button" class="mo-li ${i === 0 ? "sel" : ""}" onclick="moVerVersao('${esc(id)}',${i},this)"><span class="mo-li-t">${esc(moDataHora(x.em) || "—")}<small> · ${esc(x.por || "")}</small></span></button>`).join("")}</div>
    <div class="mo-ver-t mo-md" id="moVerT">${moMd(v[0].texto)}</div></div>`,
    [{ texto: "Fechar" }, ...(moPodeEditar(n) ? [{ texto: "Restaurar esta versão", classe: "primario", acao: () => { moRestaurar(id, estado.moVerSel); } }] : [])]);
}
function moVerVersao(id, i, b) {
  const v = moItem(id)?.dados.versoes?.[i]; if (!v) return; estado.moVerSel = i;
  b.parentElement.querySelectorAll(".mo-li").forEach(x => x.classList.toggle("sel", x === b));
  const t = document.getElementById("moVerT"); if (t) t.innerHTML = moMd(v.texto);
}
async function moRestaurar(id, i) {
  const n = moItem(id), v = n?.dados.versoes?.[i]; if (!v) return;
  const agora = moAgora(), ant = n.dados;
  const versoes = [{ titulo: ant.titulo, texto: ant.texto, em: ant.editado_em || n.atualizado_em, por: ant.editado_por || "" }, ...(ant.versoes || [])].slice(0, 20);
  if (await gravarMo([{ ...n, atualizado_em: agora, dados: { ...ant, texto: v.texto, versoes, editado_por: moEu(), editado_em: agora } }])) aviso("Versão restaurada (a atual ficou guardada nas versões).");
}
function moNovaPasta(pai) {
  dialogo("Nova pasta", `<label>Nome da pasta<input id="moNPa" placeholder="Ex.: Elétrica"></label>${pai ? `<p class="mudo">Dentro de: ${esc(pai)}</p>` : ""}`,
    [{ texto: "Cancelar" }, { texto: "Criar", classe: "primario", acao: () => {
      const c = moPastaCasada((pai ? pai + "/" : "") + val("moNPa").replace(/\//g, "-")); if (!c) return;
      (estado.moAbertas || (estado.moAbertas = new Set())).add(c); if (pai) estado.moAbertas.add(pai);
      gravarMo([{ id: "p:" + crypto.randomUUID(), tipo: "pasta", autor: meuId() || null, atualizado_em: moAgora(), dados: { caminho: c, criado_por: moEu() } }]);
    } }]);
}
function moRenomearPasta(p) {
  dialogo("Renomear pasta", `<label>Novo nome<input id="moRP" value="${esc(p.split("/").pop())}"></label>`, [{ texto: "Cancelar" }, { texto: "Renomear", classe: "primario", acao: () => {
    const novo = moLimpaPasta(p.split("/").slice(0, -1).concat(val("moRP").replace(/\//g, "-")).join("/")); if (!novo || novo === p) return;
    const troca = c => c === p ? novo : c.startsWith(p + "/") ? novo + c.slice(p.length) : c, agora = moAgora();
    const regs = moTodos().filter(x => x.tipo === "nota" ? (x.dados.pasta === p || String(x.dados.pasta || "").startsWith(p + "/")) && moPodeEditar(x) : x.tipo === "pasta" && (x.dados.caminho === p || String(x.dados.caminho || "").startsWith(p + "/")))
      .map(x => ({ ...x, atualizado_em: agora, dados: x.tipo === "nota" ? { ...x.dados, pasta: troca(x.dados.pasta) } : { ...x.dados, caminho: troca(x.dados.caminho) } }));
    if (!regs.length) return aviso("Nada para renomear nesta pasta.");
    (estado.moAbertas || (estado.moAbertas = new Set())).add(novo);
    gravarMo(regs).then(ok => ok && aviso(`Pasta renomeada (${regs.length} item(ns)).`));
  } }]);
}

// ---- Importar e baixar
function moImportar(pasta) {
  const inp = document.createElement("input"); inp.type = "file"; inp.multiple = true;
  if (pasta) inp.webkitdirectory = true; else inp.accept = ".md,.markdown,.txt";
  inp.onchange = async () => {
    const fs = [...inp.files].filter(f => /\.(md|markdown|txt)$/i.test(f.name)); if (!fs.length) return aviso("Nenhum arquivo .md encontrado.");
    const agora = moAgora(), eu = moEu(), regs = [], usados = new Set(moNotas().map(n => moNorm(n.dados.titulo)));
    let pulou = 0;
    // Um arquivo pode trazer várias notas (pacote): cada uma começa com um cabeçalho --- titulo: ... ---
    const partes = [];
    for (const f of fs) {
      const rel = (f.webkitRelativePath || f.name).split("/"); if (rel.some(p => p.startsWith("."))) continue; // .obsidian, .trash
      const tudo = (await f.text()).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
      const ini = [...tudo.matchAll(/^---\n(?:(?!---\n)[^\n]*\n){0,30}?(?:titulo|título|title):[^\n]*\n(?:(?!---\n)[^\n]*\n){0,30}?---\n/gim)].map(m => m.index);
      if (ini.length > 1) ini.forEach((a, i) => partes.push({ f, rel, texto: tudo.slice(a, ini[i + 1] ?? tudo.length).replace(/\s+$/, "\n") }));
      else partes.push({ f, rel, texto: tudo });
    }
    for (const { f, rel, texto: bruto } of partes) {
      let texto = bruto;
      // Cabeçalho (frontmatter) do Obsidian: tags viram #etiquetas; "pasta:" e "titulo:" escolhem onde a nota entra.
      const cab = {}, campo = (m, k) => { const r = new RegExp("^" + k + ":[ \\t]*(.*)$", "im").exec(m); return r ? r[1].trim().replace(/^["']|["']$/g, "") : ""; };
      texto = texto.replace(/^---\n[\s\S]*?\n---\n?/, m => {
        cab.pasta = campo(m, "pasta") || campo(m, "folder"); cab.titulo = campo(m, "titulo") || campo(m, "título") || campo(m, "title");
        let tags = /^tags:[ \t]*\[?([^\]\n]*)\]?/im.exec(m)?.[1] || "";
        if (!tags.trim()) { const l = /^tags:[ \t]*\n((?:[ \t]*-[^\n]*\n?)+)/im.exec(m)?.[1]; if (l) tags = l.replace(/^[ \t]*-[ \t]*/gm, " "); }
        tags = tags.split(/[,\s]+/).map(t => t.replace(/^["'#]+|["']+$/g, "")).filter(Boolean);
        return tags.length ? tags.map(t => "#" + t).join(" ") + "\n\n" : "";
      });
      let titulo = (cab.titulo || f.name.replace(/\.(md|markdown|txt)$/i, "")).replace(/[\[\]|#]/g, "").trim();
      if (!titulo || usados.has(moNorm(titulo))) { pulou++; continue; }
      usados.add(moNorm(titulo));
      const pastaArq = cab.pasta || rel.slice(pasta ? 1 : 0, -1).join("/");
      regs.push({ id: "n:" + crypto.randomUUID(), tipo: "nota", autor: meuId() || null, atualizado_em: agora,
        dados: { titulo, pasta: moPastaCasada(pastaArq), texto, criado_por: eu, criado_em: agora, editado_por: eu, editado_em: agora, importada: f.name } });
    }
    if (!regs.length) return aviso(pulou ? `Nada importado: ${pulou} nota(s) já existiam com o mesmo título.` : "Nada para importar.");
    for (let i = 0; i < regs.length; i += 200) if (!await gravarMo(regs.slice(i, i + 200), false)) return desenhar();
    desenhar(); aviso(`${regs.length} nota(s) importada(s).${pulou ? ` ${pulou} pulada(s) porque já existia nota com o mesmo título.` : ""}`);
  };
  inp.click();
}
async function moBaixarTudo() {
  const l = moNotas(); if (!l.length) return aviso("Nenhuma nota para baixar.");
  try {
    const Z = await carregarLib("jszip"), zip = new Z();
    l.forEach(n => zip.file(((n.dados.pasta ? n.dados.pasta + "/" : "") + moNomeArq(n.dados.titulo) + ".md"), n.dados.texto || ""));
    baixarBlob(await zip.generateAsync({ type: "blob" }), `Memoria-da-Obra-${hoje()}.zip`);
  } catch (e) { aviso("Não foi possível montar o .zip: " + (e.message || e)); }
}

/** A Memória da Obra cabe na janela (sem barra de rolagem da página, regra do VÉRTICE): no grafo, a área dos pontos e o
 * quadro lateral ficam da mesma altura e vão até o fim da janela; nas notas, cada coluna rola por dentro.
 * No celular (tela estreita) as colunas ficam uma embaixo da outra e a página rola normalmente. */
function moAjustarTela() {
  const larga = window.innerWidth > 1100;
  const caber = (els, alvo, extra = 0) => {
    const topo = alvo.getBoundingClientRect().top + window.scrollY;
    let h = Math.max(300, Math.floor(window.innerHeight - topo - 12));
    els.forEach(([el, prop, menos]) => el.style[prop] = Math.max(200, h - (menos || 0)) + "px");
    const sobra = document.scrollingElement.scrollHeight - window.innerHeight;
    if (sobra > 0) { h = Math.max(300, h - sobra); els.forEach(([el, prop, menos]) => el.style[prop] = Math.max(200, h - (menos || 0)) + "px"); }
  };
  const box = document.querySelector("#conteudo .mo-grafo-box");
  if (box) {
    const svg = document.getElementById("moGrafo"), pn = document.getElementById("moGPainel");
    if (window.innerWidth <= 860) { box.style.height = svg.style.height = svg.style.flex = ""; if (pn) pn.style.height = pn.style.maxHeight = ""; return; }
    svg.style.flex = "1 1 0"; svg.style.height = "0"; // a área dos pontos ocupa o que sobra do quadro (a legenda fica embaixo)
    caber([[box, "height"], ...(pn ? [[pn, "height"], [pn, "maxHeight"]] : [])], box);
    return;
  }
  const lay = document.querySelector("#conteudo .mo-layout");
  if (lay) {
    const cols = [...lay.querySelectorAll(":scope > .mo-lado, :scope > .mo-centro, :scope > .mo-info")];
    cols.forEach(c => { c.style.height = c.style.maxHeight = ""; c.classList.toggle("mo-rola", window.innerWidth > 860); });
    lay.style.height = ""; lay.classList.remove("mo-lay-fixo");
    if (window.innerWidth <= 860) return;
    if (!larga) { lay.classList.add("mo-lay-fixo"); caber([[lay, "height"]], lay); return; } // tablet: lista à esquerda; nota e ligações dividem a coluna da direita
    caber(cols.map(c => [c, "height"]).concat(cols.map(c => [c, "maxHeight"])), lay);
  }
}
window.addEventListener("resize", () => { clearTimeout(moAjustarTela.t); moAjustarTela.t = setTimeout(() => { if (document.querySelector("#conteudo .mo-grafo-box, #conteudo .mo-layout")) moAjustarTela(); }, 100); });

// ---- Grafo
function telaMoGrafo() {
  const f = estado.moGF || (estado.moGF = { etq: false, orf: true, pasta: "" });
  setTimeout(moDesenharGrafo, 0);
  return { titulo: "Grafo da Memória da Obra", sub: "Cada bolinha é uma nota; as linhas são as [[ligações]]. Clique num ponto para ver a nota e as conexões dele; dois cliques abrem a nota. Role a rodinha (ou faça pinça no tablet) para aproximar; o texto e os pontos ficam do mesmo tamanho. Arraste o fundo para mover. Para achar uma nota pelo nome: 🔍 ou Ctrl+K.",
    acoes: `<button class="bt-sec" onclick="moPesquisar()" title="Pesquisar nota pelo nome (Ctrl+K)">🔍 Pesquisar <kbd>Ctrl K</kbd></button><button class="bt-sec" onclick="trocarAba('monotas')">📄 Ver notas</button>`,
    html: moAvisoBanco() + `<div class="cartao cp-barra mo-gbarra">
      <label>Pasta<select onchange="estado.moGF.pasta=this.value;desenhar()"><option value="">Todas</option>${moPastas().filter(p => !p.includes("/")).map(p => `<option ${f.pasta === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select></label>
      <label class="cp-chk"><input type="checkbox" ${f.etq ? "checked" : ""} onchange="estado.moGF.etq=this.checked;desenhar()"> Mostrar etiquetas</label>
      <label class="cp-chk"><input type="checkbox" ${f.orf ? "checked" : ""} onchange="estado.moGF.orf=this.checked;desenhar()"> Notas sem ligação</label>
      <label class="cp-chk"><input type="checkbox" ${f.novas ? "checked" : ""} onchange="estado.moGF.novas=this.checked;desenhar()"> Notas que ainda não existem</label>
      <span class="espaco"></span><button class="bt-sec" onclick="estado.moGV=null;moDesenharGrafo()">Centralizar</button></div>
      <div class="mo-grafo-wrap"><div class="cartao mo-grafo-box"><svg id="moGrafo" class="mo-grafo" role="img" aria-label="Grafo das notas"></svg>
        <svg id="moGLinha" class="mo-glinha" aria-hidden="true"></svg><div id="moGCard" class="mo-gcard" hidden></div><div id="moGLeg" class="mo-gleg"></div></div>
        <aside class="cartao mo-gpainel" id="moGPainel">${moPainelGrafo()}</aside></div>` };
}
/** Monta nós e ligações e espalha com uma simulação de forças simples (posições guardadas para não pular a cada redesenho). */
function moDadosGrafo() {
  const f = estado.moGF || {}, nos = new Map(), lig = [];
  const notas = moNotas().filter(n => !f.pasta || String(n.dados.pasta || "").split("/")[0] === f.pasta);
  notas.forEach(n => nos.set(n.id, { id: n.id, t: n.dados.titulo, cor: moCorPasta(n.dados.pasta), tipo: "nota", grau: 0 }));
  notas.forEach(n => {
    moLinksDe(n.dados.texto).forEach(t => {
      const x = moAcharTitulo(t);
      if (x && nos.has(x.id)) { if (x.id !== n.id) lig.push([n.id, x.id]); }
      else if (!x && f.novas) { const k = "?" + moNorm(t); if (!nos.has(k)) nos.set(k, { id: k, t, cor: "#9AA0A6", tipo: "nova", grau: 0 }); lig.push([n.id, k]); }
    });
    if (f.etq) moTagsDe(n.dados.texto).forEach(t => { const k = "#" + t; if (!nos.has(k)) nos.set(k, { id: k, t: "#" + t, cor: "#00A86B", tipo: "tag", grau: 0 }); lig.push([n.id, k]); });
  });
  lig.forEach(([a, b]) => { nos.get(a).grau++; nos.get(b).grau++; });
  let l = [...nos.values()]; if (!f.orf) l = l.filter(n => n.grau > 0);
  return { nos: l, lig: lig.filter(([a, b]) => l.some(n => n.id === a) && l.some(n => n.id === b)) };
}
function moSimular(nos, lig) {
  const pos = estado.moPos || (estado.moPos = {}), P = {};
  const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
  nos.forEach(n => { const p = pos[n.id] || { x: Math.cos(hash(n.id)) * 300, y: Math.sin(hash(n.id) * 1.7) * 300 }; P[n.id] = { x: p.x, y: p.y, vx: 0, vy: 0 }; });
  const novos = nos.some(n => !pos[n.id]), it = novos ? 260 : 40, N = nos.length;
  for (let k = 0; k < it; k++) {
    const temp = 1 - k / it;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = P[nos[i].id], b = P[nos[j].id]; let dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + .01;
      if (d2 > 360000) continue; const f = 6500 / d2, d = Math.sqrt(d2); dx /= d; dy /= d;
      a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
    }
    lig.forEach(([x, y]) => { const a = P[x], b = P[y]; const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) + .01, f = (d - 120) * .02; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f; });
    nos.forEach(n => { const p = P[n.id]; p.vx -= p.x * .003; p.vy -= p.y * .003; const v = Math.min(30 * temp + 2, Math.hypot(p.vx, p.vy)), m = Math.hypot(p.vx, p.vy) || 1; p.x += p.vx / m * v; p.y += p.vy / m * v; p.vx *= .5; p.vy *= .5; });
  }
  nos.forEach(n => pos[n.id] = { x: P[n.id].x, y: P[n.id].y });
  return P;
}
function moDesenharGrafo() {
  const svg = document.getElementById("moGrafo"); if (!svg) return;
  moAjustarTela();
  const { nos, lig } = moDadosGrafo(), leg = document.getElementById("moGLeg");
  if (!nos.length) { svg.innerHTML = `<text x="50%" y="50%" text-anchor="middle" class="mo-g-vazio">Nenhuma nota para mostrar.</text>`; svg.removeAttribute("viewBox"); if (leg) leg.innerHTML = ""; return; }
  const P = moSimular(nos, lig), foco = estado.moGrafoFoco;
  const xs = nos.map(n => P[n.id].x), ys = nos.map(n => P[n.id].y), pad = 60;
  // Enquadra tudo ocupando a tela (bolinhas e texto têm tamanho fixo na tela, então pode aproximar).
  const R = svg.getBoundingClientRect(), sw = R.width || 900, sh = R.height || 500;
  const cw = Math.max(...xs) - Math.min(...xs) + pad * 2, ch = Math.max(...ys) - Math.min(...ys) + pad * 2, esc1 = Math.max(0.3, cw / sw, ch / sh);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const vb = estado.moGV || (estado.moGV = { x: cx - sw * esc1 / 2, y: cy - sh * esc1 / 2, w: sw * esc1, h: sh * esc1 });
  const raio = n => n.tipo === "tag" ? 3.5 : 4 + Math.min(8, Math.sqrt(n.grau) * 1.8);
  const viz = {}; lig.forEach(([a, b]) => { (viz[a] = viz[a] || new Set()).add(b); (viz[b] = viz[b] || new Set()).add(a); });
  estado.moGViz = viz;
  svg.innerHTML = `<g class="mo-g-lig">${lig.map(([a, b]) => `<line data-a="${esc(a)}" data-b="${esc(b)}" x1="${P[a].x.toFixed(1)}" y1="${P[a].y.toFixed(1)}" x2="${P[b].x.toFixed(1)}" y2="${P[b].y.toFixed(1)}"/>`).join("")}</g>
    <g class="mo-g-nos">${nos.map(n => `<g class="mo-g-no ${n.tipo} ${n.id === foco ? "foco" : ""} ${n.grau >= 5 ? "hub" : ""}" data-id="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.t)}">
      <circle class="mo-g-hit" r="${raio(n) + 9}"/><circle class="mo-g-pt" r="${raio(n)}" style="fill:${n.tipo === "nova" ? "var(--surface)" : n.cor};stroke:${n.cor}"/><text y="${raio(n) + 14}" text-anchor="middle">${esc(n.t.length > 34 ? n.t.slice(0, 32) + "…" : n.t)}</text></g>`).join("")}</g>`;
  const pastas = [...new Set(moNotas().map(n => String(n.dados.pasta || "").split("/")[0]))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (leg) leg.innerHTML = pastas.map(p => `<span><i style="background:${moCorPasta(p)}"></i>${esc(p || "Sem pasta")}</span>`).join("") + `<span class="mudo">${nos.filter(n => n.tipo === "nota").length} notas · ${lig.length} ligações</span>`;
  moVista();
  moEventosGrafo(svg);
  if (estado.moGSel && !nos.some(n => n.id === estado.moGSel)) estado.moGSel = "";
  moMostrarSel();
}
/** Aplica o zoom/posição (estado.moGV). Como no Obsidian, o zoom só afasta ou aproxima as posições: bolinhas, texto e
 * linhas ficam sempre do mesmo tamanho na tela (cada nó recebe scale = unidades por pixel). Os nomes aparecem aos poucos
 * conforme se aproxima; os pontos mais ligados, o escolhido e os vizinhos mostram o nome sempre. */
function moVista() {
  const svg = document.getElementById("moGrafo"), v = estado.moGV; if (!svg || !v) return;
  const r = svg.getBoundingClientRect(), k = v.w / (r.width || 900);
  svg.setAttribute("viewBox", `${v.x} ${v.y} ${v.w} ${v.h}`);
  svg.querySelectorAll(".mo-g-no").forEach(g => { const p = estado.moPos?.[g.dataset.id]; if (p) g.setAttribute("transform", `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) scale(${k.toFixed(4)})`); });
  svg.style.setProperty("--rot", Math.max(0, Math.min(1, (1 / k - 0.55) / 0.4)).toFixed(2));
  moPosCard();
}
/** Leva o grafo até o ponto da nota (centraliza e escolhe). Se ela estiver escondida pelos filtros, limpa os filtros. */
function moFocarNo(id) {
  if (estado.aba !== "mografo") { estado.moGSel = id; estado.moGrafoFoco = id; return trocarAba("mografo"); }
  if (!document.querySelector(`.mo-g-no[data-id="${CSS.escape(id)}"]`)) { Object.assign(estado.moGF, { pasta: "", orf: true }); estado.moGSel = id; desenhar(); setTimeout(() => moFocarNo(id), 60); return; }
  const svg = document.getElementById("moGrafo"), p = estado.moPos?.[id], v = estado.moGV;
  if (svg && p && v) { const r = svg.getBoundingClientRect(), k = Math.min(v.w / (r.width || 900), 1.1), w = (r.width || 900) * k, h = (r.height || 500) * k; Object.assign(v, { w, h, x: p.x - w / 2, y: p.y - h / 2 }); moVista(); }
  moSelGrafo(id);
}
/** Janela de pesquisa por nome (lupa ou Ctrl+K / Ctrl+O, como o "abrir rápido" do Obsidian). No grafo leva até o ponto; nas notas abre a nota. */
function moPesquisar() {
  if (document.getElementById("moPesq")) return document.getElementById("moPesqQ")?.focus();
  const d = document.createElement("div"); d.id = "moPesq"; d.className = "mo-pesq-fundo";
  d.innerHTML = `<div class="mo-pesq" role="dialog" aria-label="Pesquisar nota"><input id="moPesqQ" type="search" placeholder="🔍 Digite o nome da nota…" autocomplete="off">
    <div id="moPesqL" class="mo-pesq-l" role="listbox"></div><div class="mo-pesq-pe"><span><kbd>↑</kbd><kbd>↓</kbd> escolher</span><span><kbd>Enter</kbd> ${estado.aba === "mografo" ? "ir ao ponto" : "abrir"}</span><span><kbd>Esc</kbd> fechar</span></div></div>`;
  document.body.appendChild(d);
  const inp = d.querySelector("input"), lista = d.querySelector("#moPesqL"); let res = [], i = 0;
  const fechar = () => d.remove();
  const ir = j => { const n = res[j]; if (!n) return; fechar(); estado.aba === "mografo" ? moFocarNo(n.id) : moAbrir(n.id); };
  const pinta = () => { lista.innerHTML = res.map((n, j) => `<button type="button" class="mo-pesq-i ${j === i ? "sel" : ""}" data-j="${j}" role="option" aria-selected="${j === i}"><i class="mo-pa-cor" style="background:${moCorPasta(n.dados.pasta)}"></i><span><b>${moRealce(n.dados.titulo, inp.value)}</b><small>${esc(n.dados.pasta || "Sem pasta")}</small></span></button>`).join("") || `<p class="mudo mo-vazio">Nenhuma nota com esse nome.</p>`; lista.querySelector(".sel")?.scrollIntoView({ block: "nearest" }); };
  const busca = () => {
    const q = moNorm(inp.value), pal = q.split(" ").filter(Boolean);
    res = moNotas().filter(n => { const t = moNorm(n.dados.titulo + " " + (n.dados.pasta || "")); return pal.every(w => t.includes(w)); })
      .sort((a, b) => (moNorm(b.dados.titulo).startsWith(q) - moNorm(a.dados.titulo).startsWith(q)) || String(a.dados.titulo).localeCompare(String(b.dados.titulo), "pt-BR", { numeric: true })).slice(0, 50);
    i = 0; pinta();
  };
  inp.addEventListener("input", busca);
  inp.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); i = Math.min(res.length - 1, i + 1); pinta(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); i = Math.max(0, i - 1); pinta(); }
    else if (e.key === "Enter") { e.preventDefault(); ir(i); }
    else if (e.key === "Escape") { e.preventDefault(); fechar(); }
  });
  lista.addEventListener("click", e => { const b = e.target.closest(".mo-pesq-i"); if (b) ir(+b.dataset.j); });
  d.addEventListener("mousedown", e => { if (e.target === d) fechar(); });
  busca(); inp.focus();
}
function moRealce(t, q) {
  const s = String(t || ""), k = moNorm(q).trim(); if (!k) return esc(s);
  const i = moNorm(s).indexOf(k); return i < 0 || moNorm(s).length !== s.length ? esc(s) : esc(s.slice(0, i)) + "<mark>" + esc(s.slice(i, i + k.length)) + "</mark>" + esc(s.slice(i + k.length));
}
// Atalhos da Memória da Obra: Ctrl+K ou Ctrl+O abrem a pesquisa de notas; no grafo, "/" também.
// (Captura antes do Ctrl+K geral do Início, que dentro da Memória da Obra fica para a pesquisa de notas.)
window.addEventListener("keydown", e => {
  if (estado.ferramenta !== "memoria" || (estado.aba !== "mografo" && estado.aba !== "monotas")) return;
  if (document.getElementById("dlg")?.open) return;
  const k = e.key.toLowerCase(), campo = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (k === "k" || k === "o")) { e.preventDefault(); e.stopImmediatePropagation(); moPesquisar(); }
  else if (k === "/" && !campo && estado.aba === "mografo") { e.preventDefault(); moPesquisar(); }
}, true);
/** Nó escolhido no grafo (pedido do MARLON, 03/12/2026): a nota inteira num retângulo de cantos arredondados ao lado do
 * ponto, ligado a ele por uma linha, e o menu lateral com todas as conexões do ponto. */
function moSelGrafo(id) { estado.moGSel = id || ""; moMostrarSel(); }
function moMostrarSel() {
  const svg = document.getElementById("moGrafo"), card = document.getElementById("moGCard"), pn = document.getElementById("moGPainel");
  if (!svg || !card) return;
  const id = estado.moGSel || "";
  svg.classList.toggle("realce", !!id); svg.classList.toggle("com-sel", !!id);
  const v = estado.moGViz?.[id] || new Set();
  svg.querySelectorAll(".mo-g-no").forEach(g => { g.classList.toggle("viz", !!id && (g.dataset.id === id || v.has(g.dataset.id))); g.classList.toggle("sel", g.dataset.id === id); });
  svg.querySelectorAll("line").forEach(l => l.classList.toggle("viz", !!id && (l.dataset.a === id || l.dataset.b === id)));
  card.hidden = true; document.getElementById("moGLinha").innerHTML = ""; // sem janela flutuante: a nota aparece no quadro lateral (pedido do MARLON, 03/12/2026)
  if (!id) { if (pn) pn.innerHTML = moPainelGrafo(); return; }
  const n = moItem(id), idj = esc(id);
  let cab = "", corpo = "", bts = "";
  if (n) {
    cab = `<small>${esc(n.dados.pasta || "Sem pasta")}</small><b>${esc(n.dados.titulo)}</b>`;
    corpo = `<div class="mo-md">${moMd(n.dados.texto) || `<p class="mudo">Nota vazia.</p>`}</div>`;
    bts = `<button class="primario" onclick="moAbrir('${idj}')">Abrir nota</button>${moPodeEditar(n) ? `<button class="bt-sec" onclick="moAbrir('${idj}');moEditar('${idj}')">✏️ Editar</button>` : ""}`;
  } else if (id.startsWith("#")) {
    const l = moNotas().filter(x => moTagsDe(x.dados.texto).includes(id.slice(1)));
    cab = `<small>Etiqueta</small><b>${esc(id)}</b>`; corpo = `<p>${l.length} nota(s) com esta etiqueta. Elas aparecem no menu ao lado.</p>`;
    bts = `<button class="primario" data-tag="${esc(id.slice(1))}" onclick="moFiltrarTag(this.dataset.tag)">Ver as notas</button>`;
  } else {
    const t = svg.querySelector(`.mo-g-no[data-id="${CSS.escape(id)}"]`)?.getAttribute("aria-label") || "";
    cab = `<small>Nota que ainda não existe</small><b>${esc(t)}</b>`; corpo = `<p>Outras notas citam “${esc(t)}”, mas ela ainda não foi escrita.</p>`;
    bts = moPodeCriar() ? `<button class="primario" data-t="${esc(t)}" onclick="moCriar(this.dataset.t,'','',true)">＋ Criar esta nota</button>` : "";
  }
  if (pn) { pn.innerHTML = `<div class="mo-gp-nota"><div class="mo-gcard-cab"><div>${cab}</div><button class="mo-gx" onclick="moSelGrafo('')" aria-label="Fechar" title="Fechar (Esc)">✕</button></div>
      ${bts ? `<div class="mo-gp-bts">${bts}</div>` : ""}<div class="mo-gp-corpo">${corpo}</div></div>${moPainelGrafo(true)}`; pn.scrollTop = 0; }
  moResolverAnexos();
}
/** Coloca o retângulo ao lado do ponto (direita; sem espaço, esquerda) e desenha a linha do ponto até ele. */
function moPosCard() {
  const svg = document.getElementById("moGrafo"), card = document.getElementById("moGCard"), lin = document.getElementById("moGLinha");
  const id = estado.moGSel, p = estado.moPos?.[id], v = estado.moGV;
  if (!svg || !card || card.hidden || !p || !v) return;
  const box = svg.parentElement.getBoundingClientRect(), r = svg.getBoundingClientRect();
  const x = r.left - box.left + (p.x - v.x) / v.w * r.width, y = r.top - box.top + (p.y - v.y) / v.h * r.height;
  const cw = card.offsetWidth, ch = card.offsetHeight, gap = 70, W = r.width, H = r.height;
  let cx = x + gap; const esq = cx + cw > W - 8 && x - gap - cw > 8; if (esq) cx = x - gap - cw; cx = Math.max(8, Math.min(W - cw - 8, cx));
  const cy = Math.max(8, Math.min(H - ch - 8, y - ch / 2));
  card.style.left = cx + "px"; card.style.top = cy + "px";
  const ax = esq ? cx + cw : cx, ay = Math.max(cy + 16, Math.min(cy + ch - 16, y));
  lin.setAttribute("width", W); lin.setAttribute("height", H);
  lin.innerHTML = `<line x1="${x}" y1="${y}" x2="${ax}" y2="${ay}"/><circle cx="${ax}" cy="${ay}" r="4"/>`;
}
/** Menu lateral do grafo: todas as conexões do ponto escolhido (cita, citada em, etiquetas), ou a ajuda. */
function moPainelGrafo(semTitulo) {
  const id = estado.moGSel || "";
  if (!id) return `<div class="mo-grupo-t">Conexões</div><p class="mudo mo-vazio">Clique num ponto do grafo para ver a nota e tudo o que está ligado a ela.</p>`;
  const item = x => `<button type="button" class="mo-li" onclick="moSelGrafo('${esc(x.id)}')" ondblclick="moAbrir('${esc(x.id)}')" title="Clique: mostra no grafo · dois cliques: abre"><span class="mo-li-ic"><i class="mo-pa-cor" style="background:${moCorPasta(x.dados.pasta)}"></i></span><span class="mo-li-t">${esc(x.dados.titulo)}<small class="mo-trecho">${esc(x.dados.pasta || "Sem pasta")}</small></span></button>`;
  if (id.startsWith("#")) {
    const l = moNotas().filter(x => moTagsDe(x.dados.texto).includes(id.slice(1)));
    return `<div class="mo-grupo-t">Notas com ${esc(id)} (${l.length})</div>${l.map(item).join("")}`;
  }
  const n = moItem(id);
  if (!n) { const k = id.slice(1), l = moNotas().filter(x => moLinksDe(x.dados.texto).some(t => moNorm(t) === k)); return `<div class="mo-grupo-t">Citada em (${l.length})</div>${l.map(item).join("")}`; }
  const ent = moEntradas(n), sai = moLinksDe(n.dados.texto), tags = moTagsDe(n.dados.texto);
  const saiH = sai.map(t => { const x = moAcharTitulo(t); return x ? item(x) : `<button type="button" class="mo-li nova" data-id="?${esc(moNorm(t))}" onclick="moSelGrafo(this.dataset.id)"><span class="mo-li-ic">＋</span><span class="mo-li-t">${esc(t)}<small class="mo-trecho">ainda não existe</small></span></button>`; }).join("");
  const total = new Set([...ent.map(x => x.id), ...sai.map(t => moAcharTitulo(t)?.id || "?" + moNorm(t))]).size;
  return `<div class="mo-gp-tit">${semTitulo ? `<div class="mo-grupo-t">Conexões</div>` : `<b>${esc(n.dados.titulo)}</b>`}<small>${total} conexão(ões)${tags.length ? ` · ${tags.length} etiqueta(s)` : ""}</small></div>
    <div class="mo-grupo-t">➡ Cita (${sai.length})</div>${saiH || `<p class="mudo mo-vazio">Não cita nenhuma nota.</p>`}
    <div class="mo-grupo-t">⬅ Citada em (${ent.length})</div>${ent.map(item).join("") || `<p class="mudo mo-vazio">Nenhuma nota cita esta.</p>`}
    ${tags.length ? `<div class="mo-grupo-t">Etiquetas</div><div class="mo-etq-l">${tags.map(t => `<a href="#" class="mo-tag" data-id="#${esc(t)}" onclick="moSelGrafo(this.dataset.id);return false">#${esc(t)}</a>`).join("")}</div>` : ""}
    <button class="link mo-ver-grafo" onclick="moAbrir('${esc(id)}')">📄 Abrir a nota</button>`;
}
function moEventosGrafo(svg) {
  if (svg.dataset.ev) return; svg.dataset.ev = "1";
  if (window.ResizeObserver) new ResizeObserver(() => moVista()).observe(svg); // tamanho da tela mudou: mantém bolinhas e texto iguais
  const realce = id => {
    if (estado.moGSel) return moMostrarSel();
    const v = estado.moGViz?.[id] || new Set();
    svg.classList.toggle("realce", !!id);
    svg.querySelectorAll(".mo-g-no").forEach(g => g.classList.toggle("viz", !!id && (g.dataset.id === id || v.has(g.dataset.id))));
    svg.querySelectorAll("line").forEach(l => l.classList.toggle("viz", !!id && (l.dataset.a === id || l.dataset.b === id)));
  };
  svg.addEventListener("pointerover", e => { const g = e.target.closest(".mo-g-no"); realce(g ? g.dataset.id : ""); });
  svg.addEventListener("pointerleave", () => realce(""));
  const abrir = g => {
    const id = g.dataset.id;
    if (id.startsWith("#")) return moFiltrarTag(id.slice(1));
    if (id.startsWith("?")) { const t = g.getAttribute("aria-label"); return moPodeCriar() ? moCriar(t, "", "", true) : aviso(`A nota “${t}” ainda não existe.`); }
    moAbrir(id);
  };
  svg.addEventListener("keydown", e => { const g = e.target.closest(".mo-g-no"); if (g && e.key === "Enter") moSelGrafo(g.dataset.id); if (e.key === "Escape") moSelGrafo(""); });
  svg.addEventListener("dblclick", e => { const g = e.target.closest(".mo-g-no"); if (g) abrir(g); });
  let arr = null; const dedos = new Map(); let pinca = null;
  const zoom = (cx, cy, f) => { // f > 1 afasta; mantém o ponto (cx, cy) da tela parado
    const r = svg.getBoundingClientRect(), v = estado.moGV, nw = Math.max(80, Math.min(20000, v.w * f)); f = nw / v.w;
    const mx = v.x + (cx - r.left) / r.width * v.w, my = v.y + (cy - r.top) / r.height * v.h;
    v.w *= f; v.h *= f; v.x = mx - (mx - v.x) * f; v.y = my - (my - v.y) * f; moVista();
  };
  svg.addEventListener("pointerdown", e => {
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = Math.hypot(a.x - b.x, a.y - b.y); arr = null; return; } // pinça no tablet
    if (dedos.size > 2) return;
    const g = e.target.closest(".mo-g-no"); arr = { x: e.clientX, y: e.clientY, g, mexeu: false, vb: { ...estado.moGV } }; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener("pointermove", e => {
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinca && dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 0) zoom((a.x + b.x) / 2, (a.y + b.y) / 2, pinca / d); pinca = d; return; }
    if (!arr) return; const dx = e.clientX - arr.x, dy = e.clientY - arr.y; if (Math.abs(dx) + Math.abs(dy) > 4) arr.mexeu = true; if (!arr.mexeu) return;
    const r = svg.getBoundingClientRect(), k = estado.moGV.w / r.width;
    if (arr.g) { // arrasta a nota
      const id = arr.g.dataset.id, p = estado.moPos[id], pt = { x: arr.vb.x + (e.clientX - r.left) * k, y: arr.vb.y + (e.clientY - r.top) * (estado.moGV.h / r.height) };
      p.x = pt.x; p.y = pt.y; arr.g.setAttribute("transform", `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) scale(${k.toFixed(4)})`);
      svg.querySelectorAll("line").forEach(l => { if (l.dataset.a === id) { l.setAttribute("x1", p.x); l.setAttribute("y1", p.y); } if (l.dataset.b === id) { l.setAttribute("x2", p.x); l.setAttribute("y2", p.y); } });
      moPosCard(); return;
    }
    estado.moGV.x = arr.vb.x - dx * k; estado.moGV.y = arr.vb.y - dy * k; svg.setAttribute("viewBox", `${estado.moGV.x} ${estado.moGV.y} ${estado.moGV.w} ${estado.moGV.h}`); moPosCard();
  });
  const solta = e => { dedos.delete(e.pointerId); if (dedos.size < 2) pinca = null; };
  svg.addEventListener("pointercancel", e => { solta(e); arr = null; });
  svg.addEventListener("pointerup", e => { const eraPinca = !!pinca || dedos.size > 1; solta(e); const a = arr; arr = null; if (a && !a.mexeu && !eraPinca) moSelGrafo(a.g ? a.g.dataset.id : ""); });
  svg.addEventListener("wheel", e => {
    e.preventDefault(); zoom(e.clientX, e.clientY, Math.exp(Math.max(-1, Math.min(1, e.deltaY / 100)) * 0.18));
  }, { passive: false });
}

// ---- Situação no cartão do Início
function moSituacao() {
  const l = moNotas(); if (!l.length) return "Nenhuma nota ainda";
  const sem = l.filter(n => String(n.dados.editado_em || "") >= addDias(hoje(), -7)).length;
  return `<em>${l.length} ${l.length === 1 ? "nota" : "notas"}</em>${sem ? ` · ${sem} mexida${sem > 1 ? "s" : ""} na semana` : ""}`;
}

// ---- Exemplo do modo demonstração
function moDemo(agora) {
  const n = (id, titulo, pasta, texto, extra = {}) => ({ id, tipo: "nota", autor: "demo-admin", atualizado_em: agora, dados: { titulo, pasta, texto, criado_por: "Usuário Teste (demonstração)", criado_em: agora, editado_por: "Usuário Teste (demonstração)", editado_em: agora, ...extra } });
  return [
    n("demo-mo1", "Como usar a Memória da Obra", "", "Bem-vindo! Esta é a **memória viva da obra**.\n\n- Escreva [[Içamento do TR-126]] para ligar uma nota a outra.\n- Use etiquetas como #licao-aprendida ou #eletrica.\n- Cole fotos com Ctrl+V dentro da nota.\n- [x] Criar a primeira nota\n- [ ] Registrar uma lição aprendida\n\n> [!dica] Nota de hoje\n> O botão **📅 Nota de hoje** abre o diário de obra do dia.", { fixada: true }),
    n("demo-mo2", "Içamento do TR-126", "Lições aprendidas/Estruturas", "#licao-aprendida #estrutura\n\n**Disciplina:** Estruturas metálicas\n\n## O que aconteceu\nO içamento atrasou 2 dias porque o [[Plano de rigging]] não considerava o vento da tarde.\n\n## O que aprendemos\nIçamentos acima de 50 t só pela manhã. Ver também [[Contato - Guindastes Sul]].\n\n## Como evitar\n- [x] Revisar o plano de rigging\n- [ ] Incluir medição de vento no checklist"),
    n("demo-mo3", "Plano de rigging", "Procedimentos", "#procedimento #estrutura\n\n1. Conferir capacidade do guindaste\n2. Medir o vento (máx. 35 km/h)\n3. Isolar a área\n\n> [!aviso] Atenção\n> Nunca içar com chuva."),
    n("demo-mo4", "Contato - Guindastes Sul", "Contatos e fornecedores", "#contato\n\n**Empresa:** Guindastes Sul\n**Telefone:** (11) 0000-0000\n**O que fornece:** guindastes de 90 t a 220 t\n\nUsado no [[Içamento do TR-126]]."),
    n("demo-mo5", "Cabos EPR: emenda na eletrocalha", "Lições aprendidas/Elétrica", "#licao-aprendida #eletrica\n\nEmendas dentro da eletrocalha foram reprovadas pela Qualidade. Fazer sempre em caixa de passagem.\n\n| Item | Situação |\n| --- | --- |\n| LP-330 | Refeito |\n| LP-331 | OK |"),
    n("demo-mo6", "Reunião semanal com o cliente", "Reuniões", "#reuniao\n\n**Participantes:** Cliente, Planejamento\n\n## Ações\n- [ ] Enviar o 6WLA atualizado\n- [ ] Apresentar o [[Içamento do TR-126]]\n- [ ] Discutir [[Parada geral da usina]]")
  ];
}
