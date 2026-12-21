// ------------------------------------------------------------------ Treinamentos em vídeo no Início (pedido do MARLON, 10/12/2026)
/**
 * Vídeos do canal do VÉRTICE no YouTube para a equipe aprender a operar o sistema. Aparecem no Início, para todas as
 * contas, em cartões com a miniatura do YouTube, o título e a ferramenta; o cartão abre o vídeo numa janela do VÉRTICE.
 * Só o administrador adiciona, edita, muda a ordem e remove, colando o link do vídeo.
 * Fica na tabela config_obra (backend/supabase/config-obra.sql, que todas as contas leem e só o administrador grava), chave
 * "treinamentosVideos": cada gravação é uma linha nova com a lista inteira e vale a mais nova. Sem SQL novo.
 */
const CHAVE_TREIN = "treinamentosVideos";
/** Assuntos dos vídeos: visão geral, as ferramentas da barra lateral, as que ficam dentro da Programação e o app do tablet. */
const ASSUNTOS_TREIN = ["Visão geral", "Programação", "Dashboard", "6WLA", "Cronograma", "Milestones", "Pull Planning", "Suprimentos",
  "Mapa de Efetivo", "Medição", "Take Off", "Projetos", "Caderno de Projeto", "Índices de Produtividade", "Memória da Obra",
  "Relatórios", "Compromissos", "Ações Sala de Guerra", "Configurações e contas", "App do tablet"];

function treinamentos() {
  const l = (estado.dados?.cfgObra || []).filter(x => x.chave === CHAVE_TREIN);
  const r = l.reduce((m, x) => !m || String(x.atualizado_em || "") >= String(m.atualizado_em || "") ? x : m, null);
  return Array.isArray(r?.dados?.itens) ? r.dados.itens : [];
}
/** Código do vídeo (11 caracteres) a partir do link do YouTube: watch?v=, youtu.be/, shorts/, embed/, live/ ou só o código. */
function idYoutube(txt) {
  const s = String(txt || "").trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  let u; try { u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s); } catch (e) { return ""; }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  let id = "";
  if (host === "youtu.be") id = u.pathname.split("/")[1] || "";
  else if (/(^|\.)youtube(-nocookie)?\.com$/.test(host)) {
    id = u.searchParams.get("v") || "";
    const p = u.pathname.split("/").filter(Boolean);
    if (!id && ["shorts", "embed", "live", "v"].includes(p[0])) id = p[1] || "";
  }
  return /^[\w-]{11}$/.test(id) ? id : "";
}
const miniaturaYt = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const linkYt = id => `https://www.youtube.com/watch?v=${id}`;

let filtroTrein = "";
/** Seção do Início. Sem vídeos: só o administrador vê, com o aviso para adicionar. */
function secaoTreinamentos() {
  const adm = ehGerente() && !document.body.classList.contains("apresentando"), l = treinamentos();
  if (!l.length && !adm) return "";
  const assuntos = [...new Set(l.map(x => x.ferr || "Visão geral"))];
  if (filtroTrein && !assuntos.includes(filtroTrein)) filtroTrein = "";
  const vis = l.filter(x => !filtroTrein || (x.ferr || "Visão geral") === filtroTrein);
  const cartao = x => {
    const i = l.indexOf(x);
    return `<article class="trein-card">
      <button class="trein-mini" onclick="abrirTreinamento('${esc(x.id)}')" title="Assistir: ${esc(x.titulo)}">
        <img src="${miniaturaYt(x.yt)}" alt="" loading="lazy" draggable="false"><span class="trein-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span></button>
      <div class="trein-txt"><span class="trein-ferr">${esc(x.ferr || "Visão geral")}</span>
        <button class="trein-tit" onclick="abrirTreinamento('${esc(x.id)}')">${esc(x.titulo)}</button></div>
      ${adm ? `<div class="trein-acoes">
        <button class="bt-ic" title="Mover para a esquerda" ${i ? "" : "disabled"} onclick="moverTreinamento('${esc(x.id)}',-1)">←</button>
        <button class="bt-ic" title="Mover para a direita" ${i < l.length - 1 ? "" : "disabled"} onclick="moverTreinamento('${esc(x.id)}',1)">→</button>
        <button class="bt-ic" title="Editar" onclick="dialogoTreinamento('${esc(x.id)}')">✏️</button>
        <button class="bt-ic" title="Remover" onclick="removerTreinamento('${esc(x.id)}')">🗑️</button></div>` : ""}
    </article>`;
  };
  return `<section class="trein">
    <div class="trein-cab"><div><h2>Treinamentos</h2><p>Vídeos curtos para aprender a operar o VÉRTICE. Clique num vídeo para assistir.</p></div>
      ${adm ? `<button class="primario" onclick="dialogoTreinamento()">＋ Adicionar vídeo</button>` : ""}</div>
    ${assuntos.length > 1 ? `<div class="trein-filtro">${["", ...assuntos].map(a => `<button class="${a === filtroTrein ? "ativo" : ""}" onclick="filtroTrein='${esc(a)}';desenhar()">${esc(a || "Todos")}</button>`).join("")}</div>` : ""}
    ${l.length ? `<div class="trein-grade">${vis.map(cartao).join("")}</div>`
      : `<div class="trein-vazio"><b>Nenhum vídeo de treinamento ainda.</b><span>Grave os vídeos no canal do VÉRTICE no YouTube (pode ser "Não listado") e clique em <b>＋ Adicionar vídeo</b> para colar o link. Todas as contas passam a ver aqui no Início. Este aviso só aparece para o administrador.</span></div>`}
  </section>`;
}

function dialogoTreinamento(id) {
  if (!ehGerente()) return aviso("Só o administrador adiciona os vídeos de treinamento.");
  const x = treinamentos().find(v => v.id === id) || { ferr: "Visão geral" };
  const ops = ASSUNTOS_TREIN.includes(x.ferr) ? ASSUNTOS_TREIN : [x.ferr, ...ASSUNTOS_TREIN];
  dialogo(id ? "Editar vídeo de treinamento" : "Adicionar vídeo de treinamento", `
    <label>Link do vídeo no YouTube<input id="trLink" value="${x.yt ? linkYt(x.yt) : ""}" placeholder="https://youtu.be/…" oninput="previaTreinamento()"></label>
    <div id="trPrevia" class="trein-previa"></div>
    <label>Título<input id="trTit" value="${esc(x.titulo || "")}" placeholder="Ex.: Como lançar o avanço do dia"></label>
    <label>Ferramenta<select id="trFerr">${ops.map(o => `<option ${o === x.ferr ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const yt = idYoutube(val("trLink")), titulo = val("trTit").trim();
      if (!yt) { aviso("Cole o link de um vídeo do YouTube (ex.: https://youtu.be/… ou https://www.youtube.com/watch?v=…)."); return false; }
      if (!titulo) { aviso("Coloque um título."); return false; }
      const l = treinamentos().slice(), reg = { id: x.id || novoId(), yt, titulo, ferr: val("trFerr") || "Visão geral" };
      const i = l.findIndex(v => v.id === reg.id); if (i >= 0) l[i] = reg; else l.push(reg);
      gravarTreinamentos(l, id ? "Vídeo atualizado." : "Vídeo adicionado. Todas as contas veem no Início.");
    } }
  ]);
  previaTreinamento();
}
function previaTreinamento() {
  const el = document.getElementById("trPrevia"); if (!el) return;
  const txt = val("trLink").trim(), yt = idYoutube(txt);
  el.innerHTML = yt ? `<img src="${miniaturaYt(yt)}" alt=""><span class="mudo">Vídeo encontrado.</span>`
    : txt ? `<span class="erro">Esse link não é de um vídeo do YouTube.</span>` : "";
}
async function gravarTreinamentos(itens, msg) {
  if (!ehGerente()) return aviso("Só o administrador altera os vídeos de treinamento.");
  const reg = { id: CHAVE_TREIN + ":" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), chave: CHAVE_TREIN, dados: { itens }, atualizado_em: new Date().toISOString() };
  const { error } = await sb.from("config_obra").insert(reg);
  if (error) {
    const falta = /config_obra|does not exist|schema cache/i.test(error.message || "");
    return aviso(falta ? "Falta atualizar o banco: rode o arquivo config-obra.sql no SQL Editor do Supabase e depois o multi-empresa.sql de novo." : traduzir(error.message));
  }
  (estado.dados.cfgObra = estado.dados.cfgObra || []).push(reg);
  desenhar(); if (msg) aviso(msg);
}
function moverTreinamento(id, d) {
  const l = treinamentos().slice(), i = l.findIndex(v => v.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]]; gravarTreinamentos(l);
}
function removerTreinamento(id) {
  const x = treinamentos().find(v => v.id === id); if (!x) return;
  if (!confirm(`Remover o vídeo "${x.titulo}" dos treinamentos?\n(O vídeo continua no YouTube.)`)) return;
  gravarTreinamentos(treinamentos().filter(v => v.id !== id), "Vídeo removido.");
}

/** Assiste dentro do VÉRTICE (player do YouTube sem cookies), com atalho para abrir no YouTube. Fechar para o vídeo. */
function abrirTreinamento(id) {
  const x = treinamentos().find(v => v.id === id); if (!x) return;
  let dlg = document.getElementById("dlgTrein");
  if (!dlg) {
    dlg = document.createElement("dialog"); dlg.id = "dlgTrein"; dlg.className = "trein-dlg"; document.body.appendChild(dlg);
    dlg.addEventListener("close", () => { dlg.innerHTML = ""; });
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  }
  dlg.innerHTML = `<div class="trein-dlg-cab"><div><span class="trein-ferr">${esc(x.ferr || "Visão geral")}</span><h3>${esc(x.titulo)}</h3></div>
      <a class="trein-yt" href="${linkYt(x.yt)}" target="_blank" rel="noopener">Abrir no YouTube ↗</a>
      <button class="bt-ic" title="Fechar" aria-label="Fechar" onclick="document.getElementById('dlgTrein').close()">✕</button></div>
    <div class="trein-video"><iframe src="https://www.youtube-nocookie.com/embed/${x.yt}?autoplay=1&rel=0" title="${esc(x.titulo)}"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
  dlg.showModal();
}
