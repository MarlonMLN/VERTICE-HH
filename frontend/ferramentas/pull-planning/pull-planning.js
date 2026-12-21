// ------------------------------------------------------------------ Pull Planning (pedido do MARLON, 23/11/2026)
/**
 * Quadro de Pull Planning (Lean Construction): linhas por disciplina/frente e colunas por dia corrido, agrupadas em
 * semanas. Cada equipe cola os seus cartões (o quê, duração em dias, responsável), liga as entregas com setas
 * (quem entrega para quem), levanta as restrições e marca os marcos no topo do quadro. O planejamento é puxado:
 * começa do marco e volta no tempo.
 * Telas: Quadro, Restrições e Painel. As Instruções do Pull Planning são uma ferramenta à parte (cartão próprio no
 * Início), na tela ppinstr deste arquivo.
 * Banco: tabela pull_itens (backend/supabase/pull-planning.sql), um registro por quadro, frente, cartão, restrição ou
 * marco, com os campos em "dados". Todas as contas leem; o cliente só olha. Alterações de outros aparelhos chegam
 * na hora (Supabase Realtime) e, sem ele, na atualização automática de 1 minuto.
 */
const PP_CORES = [
  { k: "amarelo", t: "Amarelo", c: "#FFF1A6" }, { k: "azul", t: "Azul", c: "#A9DDF6" }, { k: "verde", t: "Verde", c: "#D3F3A9" },
  { k: "laranja", t: "Laranja", c: "#F8B878" }, { k: "rosa", t: "Rosa", c: "#F5AEBB" }, { k: "turquesa", t: "Turquesa", c: "#86D1CA" },
  { k: "lilas", t: "Lilás", c: "#D8C8F2" }, { k: "cinza", t: "Cinza", c: "#E1E3E6" }];
const ppCor = k => (PP_CORES.find(c => c.k === k) || PP_CORES[0]).c;
const PP_STATUS = [
  { k: "planejado", t: "Planejado", ic: "", c: "#5B6B82" }, { k: "comprometido", t: "Comprometido", ic: "🤝", c: "#1762FD" },
  { k: "concluido", t: "Concluído", ic: "✔", c: "#2E7D32" }, { k: "nao", t: "Não cumprido", ic: "✖", c: "#C62828" }];
const ppSt = k => PP_STATUS.find(s => s.k === k) || PP_STATUS[0];
const PP_SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const PP_LARG = 100; // largura de um dia no quadro (px)

// ---- Registro das ferramentas no Início e no menu (fica neste arquivo para não mexer nos outros)
ICONES_FERR.pullinstr = `<svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7M8 11h5"/><path d="M19 19v2H6"/></svg>`;
ICONES.ppquadro = ICONES_FERR.pull;
ICONES.pprest = `<svg viewBox="0 0 24 24"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/></svg>`;
ICONES.pppainel = `<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`;
ICONES.ppinstr = ICONES_FERR.pullinstr;
(() => {
  const i = FERRAMENTAS.findIndex(f => f.k === "pull");
  // As Instruções ficam dentro do Pull Planning, como mais um item do menu (pedido do MARLON, 23/11/2026).
  const pull = { k: "pull", nome: "Pull Planning", desc: "Quadro Lean por disciplina e dia: cartões, entregas ligadas, restrições e marcos.", cor: "#0097A7", fundo: "#E0F5F7", telas: ["ppquadro", "pprest", "pppainel", "ppinstr"] };
  if (i >= 0) FERRAMENTAS.splice(i, 1, pull);
  else FERRAMENTAS.splice(Math.max(0, FERRAMENTAS.findIndex(f => f.breve)), 0, pull);
})();
FERR_PAPEIS.pull = ["admin", "gerente", "tecnico", "apropriador", "cliente", "producao", "qualidade", "medicao"];
FERR_CLIENTE.add("pull");
MENU.push(["ppquadro", "Quadro de Pull Planning"], ["pprest", "Restrições do Pull"], ["pppainel", "Painel do Pull"], ["ppinstr", "Instruções"]);
Object.assign(ROTULO_CURTO, { "Quadro de Pull Planning": "Quadro", "Restrições do Pull": "Restrições", "Painel do Pull": "Painel" });
Object.assign(TELAS, { ppquadro: () => telaPpQuadro(), pprest: () => telaPpRestricoes(), pppainel: () => telaPpPainel(), ppinstr: () => telaPpInstrucoes() });
// Situação no cartão do Início
situacaoFerr = (orig => k => {
  if (k === "pull") { try { const q = ppQuadro(); if (!q) return "Nenhum quadro ainda"; const n = ppCartoes(q.id).length, r = ppRestricoes(q.id).filter(ppRestAberta).length;
    return `<em>${n} ${n === 1 ? "cartão" : "cartões"}</em> · ${r ? `${r} restriç${r === 1 ? "ão" : "ões"}` : "sem restrições"}`; } catch (e) { return ""; } }
  return orig(k);
})(situacaoFerr);

// ---- Dados
const ppTodos = () => estado.dados?.pp || [];
const ppItem = id => ppTodos().find(x => x.id === id);
const ppDoTipo = (tipo, q) => ppTodos().filter(x => x.tipo === tipo && (!q || x.quadro === q));
const ppQuadros = () => ppDoTipo("quadro").sort((a, b) => String(b.dados.inicio || "").localeCompare(String(a.dados.inicio || "")));
function ppQuadro() { const l = ppQuadros(); return l.find(q => q.id === estado.ppQ) || l[0] || null; }
const ppFrentes = q => ppDoTipo("frente", q).sort((a, b) => (a.dados.ordem ?? 0) - (b.dados.ordem ?? 0) || String(a.dados.nome).localeCompare(String(b.dados.nome), "pt-BR"));
const ppCartoes = q => ppDoTipo("cartao", q);
const ppRestricoes = q => ppDoTipo("restricao", q);
const ppMarcos = q => ppDoTipo("marco", q).sort((a, b) => String(a.dados.data).localeCompare(String(b.dados.data)));
const ppRestAberta = r => r.dados.status !== "removida";
const ppRestAtrasada = r => ppRestAberta(r) && !!r.dados.prazo && r.dados.prazo < hoje();
const ppPodeEditar = () => podeEditarFerr("pull");
const ppPodeApagar = x => ehGerente() || (!!x?.autor && x.autor === meuId());
const ppDiasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const ppDur = c => Math.max(1, Math.round(Number(c.dados.dur) || 1));
const ppFim = c => addDias(c.dados.dia, ppDur(c) - 1);
const ppNDias = q => Math.max(1, Number(q.dados.semanas) || 1) * 7;
const ppAgora = () => new Date().toISOString();
/** Conflito de sequência: o cartão começa antes de terminar um cartão que entrega para ele. */
function ppConflitos(q) {
  const C = ppCartoes(q), por = Object.fromEntries(C.map(c => [c.id, c])), out = [];
  C.forEach(c => (c.dados.pred || []).forEach(p => { const a = por[p]; if (a && c.dados.dia <= ppFim(a)) out.push([a.id, c.id]); }));
  return out;
}
function ppAvisoBanco() {
  return estado.dados?.faltaPp ? `<div class="cartao aviso-banco">Falta criar a tabela do Pull Planning: rode <b>backend/supabase/pull-planning.sql</b> no SQL Editor do Supabase.</div>` : "";
}
async function gravarPp(regs) {
  if (!regs.length) return true;
  const { error } = await sb.from("pull_itens").upsert(regs);
  if (error) {
    const falta = /pull_itens|does not exist|schema cache|relation/i.test(error.message || "");
    aviso(falta ? "Falta criar a tabela: rode backend/supabase/pull-planning.sql no SQL Editor do Supabase." : traduzir(error.message));
    if (falta) { estado.dados.faltaPp = true; desenhar(); }
    return false;
  }
  const ids = new Set(regs.map(r => r.id)), velhos = Object.fromEntries(ppTodos().filter(x => ids.has(x.id)).map(x => [x.id, x]));
  estado.dados.pp = ppTodos().filter(x => !ids.has(x.id)).concat(regs.map(r => ({ ...velhos[r.id], ...r })));
  estado.dados.faltaPp = false; desenhar();
  return true;
}
async function apagarPp(ids) {
  if (!ids.length) return true;
  const { error } = await sb.from("pull_itens").delete().in("id", ids);
  if (error) { aviso(traduzir(error.message)); return false; }
  const s = new Set(ids); estado.dados.pp = ppTodos().filter(x => !s.has(x.id)); desenhar();
  return true;
}
const ppReg = (x, dados) => ({ id: x.id, tipo: x.tipo, quadro: x.quadro, dados, ...(x.autor ? { autor: x.autor } : {}), atualizado_em: ppAgora() });
const ppNovo = (tipo, quadro, dados) => ({ id: novoId(), tipo, quadro, dados, atualizado_em: ppAgora() });

// ---- Tempo real: mudanças feitas em outro aparelho entram sem recarregar a página.
function ppTempoReal() {
  if (ppTempoReal.ok || typeof sb === "undefined" || !sb || typeof sb.channel !== "function" || !estado.perfil) return;
  try {
    ppTempoReal.ok = true;
    sb.channel("pull_itens").on("postgres_changes", { event: "*", schema: "public", table: "pull_itens" }, ev => {
      if (!estado.dados) return;
      const novo = ev.new && ev.new.id ? ev.new : null, velho = ev.old && ev.old.id ? ev.old : null;
      let l = ppTodos();
      if (ev.eventType === "DELETE" && velho) l = l.filter(x => x.id !== velho.id);
      else if (novo) l = l.filter(x => x.id !== novo.id).concat(novo);
      estado.dados.pp = l;
      clearTimeout(ppTempoReal.t);
      ppTempoReal.t = setTimeout(() => { if (!ppArrasto.id && !document.getElementById("dlg").open && ["ppquadro", "pprest", "pppainel"].includes(estado.aba)) desenhar(); }, 300);
    }).subscribe();
  } catch (e) { console.warn("Pull Planning sem tempo real:", e); }
}

// ---- Barra do topo (quadro, data de início, botões)
function ppAcoesTopo(q) {
  const Q = ppQuadros(), ed = ppPodeEditar();
  const sel = Q.length ? `<label class="pp-sel">Quadro<select onchange="estado.ppQ=this.value;desenhar()">${Q.map(x => `<option value="${esc(x.id)}" ${q && x.id === q.id ? "selected" : ""}>${esc(x.dados.nome || "Quadro")}</option>`).join("")}</select></label>` : "";
  if (!q) return sel + (ed ? `<button class="primario" onclick="editarQuadroPp()">＋ Novo quadro</button>` : "");
  return sel + (ed ? `<label class="pp-sel">Início<input type="date" value="${esc(q.dados.inicio || "")}" onchange="mudarInicioPp(this.value)"></label>
    <button class="bt-sec" onclick="editarRestricaoPp()">⚠ Restrição</button>
    <button class="primario" onclick="editarCartaoPp()">＋ Cartão</button>
    <button class="bt-sec" onclick="editarFrentePp()">＋ Disciplina</button>
    <button class="bt-sec" onclick="editarMarcoPp()">＋ Marco</button>
    <button class="bt-sec" onclick="mudarSemanasPp(1)">＋ Semana</button>
    <button class="bt-sec" onclick="mudarSemanasPp(-1)">− Semana</button>
    <button class="bt-sec" title="Nome, início, semanas" onclick="editarQuadroPp('${esc(q.id)}')">⚙ Quadro</button>
    <button class="bt-sec" onclick="editarQuadroPp()">＋ Novo quadro</button>` : "") +
    `<button class="bt-sec" onclick="exportarPpExcel()">⭳ Excel</button><button class="bt-sec" onclick="trocarAba('ppinstr')">❓ Como usar</button>`;
}
function ppFaixaInfo(q) {
  const C = ppCartoes(q.id), R = ppRestricoes(q.id).filter(ppRestAberta), conf = ppConflitos(q.id).length;
  const ligar = estado.ppLigar && ppItem(estado.ppLigar);
  return `<div class="pp-info">${ligar ? `<span class="pp-ligando">🔗 Ligando "${esc(ligar.dados.txt || "")}": clique no cartão que recebe a entrega <button class="bt-ic" onclick="estado.ppLigar=null;desenhar()">Cancelar</button></span>` :
    `<span class="mudo">Dias corridos (7 d) · Arraste os cartões entre dias e disciplinas ou use as setas · 🔗 liga a entrega ao próximo cartão</span>`}
    <span class="espaco"></span>
    <button class="pp-chip ${R.length ? "ruim" : "bom"}" onclick="trocarAba('pprest')">⚠ ${R.length} restriç${R.length === 1 ? "ão ativa" : "ões ativas"}</button>
    <span class="pp-chip azul">${C.length} ${C.length === 1 ? "atividade planejada" : "atividades planejadas"}</span>
    ${conf ? `<span class="pp-chip ruim" title="Cartão que começa antes de receber a entrega do anterior">⛔ ${conf} conflito${conf > 1 ? "s" : ""} de sequência</span>` : ""}
    <span class="pp-chip">${Number(q.dados.semanas) || 1} semana(s)</span></div>`;
}

// ---- Tela 1: Quadro
function telaPpQuadro() {
  ppTempoReal();
  const q = ppQuadro();
  if (!q) return { titulo: "Pull Planning · Quadro", sub: "Quadro colaborativo Lean: disciplinas × dias corridos.", acoes: ppAcoesTopo(null),
    html: ppAvisoBanco() + `<div class="cartao pp-vazio"><h3>Nenhum quadro de Pull Planning ainda</h3>
      <p>Comece pelo marco que a obra precisa cumprir e planeje de trás para frente com as equipes.</p>
      ${ppPodeEditar() ? `<button class="primario" onclick="editarQuadroPp()">＋ Criar o primeiro quadro</button>` : ""}
      <button class="bt-sec" onclick="trocarAba('ppinstr')">❓ Ver as instruções</button></div>` };
  const ini = q.dados.inicio || hoje(), N = ppNDias(q), dias = Array.from({ length: N }, (_, i) => addDias(ini, i)), ed = ppPodeEditar();
  const fimSem = dias[N - 1], hj = hoje();
  // Cabeçalho: semanas e dias
  const semanas = Array.from({ length: N / 7 }, (_, s) => `<div class="pp-sem" style="grid-column:${s * 7 + 2}/span 7">Semana ${s + 1} (${dataBR(dias[s * 7]).slice(0, 5)} a ${dataBR(dias[s * 7 + 6]).slice(0, 5)})</div>`).join("");
  const fds = d => { const w = new Date(d + "T12:00:00").getDay(); return w === 0 || w === 6; };
  const cabDias = dias.map((d, i) => `<div class="pp-dia-cab ${fds(d) ? "fds" : ""} ${d === hj ? "hoje" : ""}" style="grid-column:${i + 2}"><b>${PP_SEM[new Date(d + "T12:00:00").getDay()]}.${dataBR(d).slice(0, 6)}${d.slice(2, 4)}</b><small>D${i + 1}</small></div>`).join("");
  // Marcos (bandeiras no topo)
  const marcos = ppMarcos(q.id).filter(m => m.dados.data >= ini && m.dados.data <= fimSem).map(m => {
    const i = ppDiasEntre(ini, m.dados.data);
    return `<button class="pp-marco" style="left:calc(var(--ppl) + ${i * PP_LARG + PP_LARG / 2}px)" ${ed ? `onclick="editarMarcoPp('${esc(m.id)}')"` : ""} title="${esc(m.dados.nome)} · ${dataBR(m.dados.data)}"><span>${esc(m.dados.nome)}</span></button>`;
  }).join("");
  // Linhas (frentes)
  const R = ppRestricoes(q.id), C = ppCartoes(q.id), conflito = new Set(ppConflitos(q.id).flat());
  const linhas = ppFrentes(q.id).map((f, fi, F) => {
    const fid = esc(f.id), rf = R.filter(r => r.dados.frente === f.id && ppRestAberta(r)).length;
    const cs = C.filter(c => c.dados.frente === f.id).sort((a, b) => (a.dados.ordem ?? 0) - (b.dados.ordem ?? 0) || String(a.dados.dia).localeCompare(String(b.dados.dia)));
    // Empilha os cartões: cada um vai para a primeira fileira livre nos dias que ocupa.
    const filas = [], fora = [], pos = [];
    cs.forEach(c => {
      const a = ppDiasEntre(ini, c.dados.dia), b = a + ppDur(c), s = Math.max(0, a), e = Math.min(N, b);
      if (e <= s) { fora.push(c); return; }
      let r = filas.findIndex(fl => fl.every(([x, y]) => e <= x || s >= y)); if (r < 0) { r = filas.length; filas.push([]); }
      filas[r].push([s, e]); pos.push({ c, s, e, r, cortaI: a < 0, cortaF: b > N });
    });
    const nF = Math.max(1, filas.length + (ed ? 1 : 0));
    const fundo = dias.map((d, i) => `<div class="pp-cel ${fds(d) ? "fds" : ""} ${d === hj ? "hoje" : ""}" style="grid-column:${i + 1};grid-row:1/span ${nF}" data-f="${fid}" data-d="${d}"
      ${ed ? `ondragover="ppSobre(event)" ondragleave="this.classList.remove('alvo')" ondrop="ppSoltar(event,'${fid}','${d}')" ondblclick="editarCartaoPp(null,'${fid}','${d}')"` : ""}></div>`).join("");
    const cartoes = pos.map(({ c, s, e, r, cortaI, cortaF }) => ppCartaoHtml(c, s, e, r, cortaI, cortaF, conflito.has(c.id), R)).join("");
    return `<div class="pp-linha" style="--nf:${nF}">
      <div class="pp-frente">
        <div class="pp-f-topo"><b>${esc(f.dados.nome || "")}</b>${ed ? `<button class="bt-ic" title="Editar disciplina / frente" onclick="editarFrentePp('${fid}')">✏️</button>` : ""}</div>
        <div class="pp-f-tags">${f.dados.tag ? `<span class="pp-tag">${esc(f.dados.tag)}</span>` : ""}
          <button class="pp-tag ${rf ? "ruim" : "bom"}" onclick="estado.ppRestF='${fid}';trocarAba('pprest')">${rf ? `⚠ ${rf} restriç${rf === 1 ? "ão" : "ões"}` : "✓ 0 restrições"}</button>
          ${fora.length ? `<span class="pp-tag" title="${esc(fora.map(c => c.dados.txt).join(" · "))}">+${fora.length} fora do período</span>` : ""}</div>
        ${ed ? `<div class="pp-f-bts"><button onclick="editarCartaoPp(null,'${fid}')">＋ Cartão</button><button class="ruim" onclick="editarRestricaoPp(null,'${fid}')">＋ Restrição</button>
          ${fi > 0 ? `<button title="Subir a linha" onclick="moverFrentePp('${fid}',-1)">▲</button>` : ""}${fi < F.length - 1 ? `<button title="Descer a linha" onclick="moverFrentePp('${fid}',1)">▼</button>` : ""}
          ${ehGerente() || ppPodeApagar(f) ? `<button class="ruim" title="Excluir a linha e os cartões dela" onclick="excluirFrentePp('${fid}')">Excluir</button>` : ""}</div>` : ""}
      </div>
      <div class="pp-corpo" style="grid-template-columns:repeat(${N},${PP_LARG}px);grid-template-rows:repeat(${nF},minmax(78px,auto))">${fundo}${cartoes}</div></div>`;
  }).join("");
  const vazio = !ppFrentes(q.id).length ? `<div class="pp-sem-linhas">${ed ? `Crie as linhas do quadro: <button class="primario" onclick="editarFrentePp()">＋ Disciplina / frente</button>` : "Este quadro ainda não tem disciplinas."}</div>` : "";
  const html = ppAvisoBanco() + ppFaixaInfo(q) + `<div class="pp-quadro wla-rolagem" id="ppQuadro" style="--ppl:210px;--ppw:${PP_LARG}px">
    <div class="pp-tabela" style="width:calc(var(--ppl) + ${N * PP_LARG}px)">
      <div class="pp-marcos">${marcos}</div>
      <div class="pp-cab" style="grid-template-columns:var(--ppl) repeat(${N},${PP_LARG}px)"><div class="pp-canto">DISCIPLINA / FRENTE</div>${semanas}${cabDias}</div>
      ${linhas}${vazio}
    </div>
    <svg class="pp-setas" id="ppSetas"></svg></div>`;
  setTimeout(ppDesenharSetas, 0); setTimeout(ppDesenharSetas, 120);
  return { titulo: "Pull Planning · Quadro", sub: `${esc(q.dados.nome || "")} · ${dataBR(ini)} a ${dataBR(fimSem)}${q.dados.meta ? ` · Meta: ${q.dados.meta}` : ""}`, acoes: ppAcoesTopo(q), html };
}
function ppCartaoHtml(c, s, e, r, cortaI, cortaF, conf, R) {
  const d = c.dados, id = esc(c.id), ed = ppPodeEditar(), st = ppSt(d.status), dur = ppDur(c);
  const rc = R.filter(x => x.dados.cartao === c.id && ppRestAberta(x)).length, lig = estado.ppLigar;
  return `<div class="pp-cartao ${d.status || ""} ${conf ? "conflito" : ""} ${lig === c.id ? "ligando" : ""} ${cortaI ? "corta-i" : ""} ${cortaF ? "corta-f" : ""}" id="ppc-${id}" data-id="${id}"
    style="grid-column:${s + 1}/${e + 1};grid-row:${r + 1};--pc:${ppCor(d.cor)}" ${ed ? `draggable="true" ondragstart="ppPegar(event,'${id}')" ondragend="ppLargar()"` : ""}
    onclick="ppCliqueCartao(event,'${id}')" ${ed ? `ondblclick="editarCartaoPp('${id}')"` : ""} title="${esc(d.txt || "")}${d.resp ? " · " + esc(d.resp) : ""} · ${dataBR(d.dia)} a ${dataBR(ppFim(c))}">
    <div class="pp-c-topo"><b>${dur} D</b>${st.ic ? `<span class="pp-c-st" style="color:${st.c}" title="${st.t}">${st.ic}</span>` : ""}${rc ? `<span class="pp-c-rest" title="${rc} restrição(ões) aberta(s)">⚠${rc}</span>` : ""}
      <span class="espaco"></span>${ed ? `<button class="pp-b" title="Ligar a entrega a outro cartão" onclick="ppIniciarLigar(event,'${id}')">🔗</button><button class="pp-b" title="Editar" onclick="event.stopPropagation();editarCartaoPp('${id}')">✎</button>${ppPodeApagar(c) ? `<button class="pp-b" title="Excluir" onclick="event.stopPropagation();excluirCartaoPp('${id}')">✕</button>` : ""}` : ""}</div>
    <div class="pp-c-txt">${esc(d.txt || "")}</div>
    ${d.resp ? `<small class="pp-c-resp">👤 ${esc(d.resp)}</small>` : ""}
    ${ed ? `<div class="pp-c-setas"><button class="pp-b" title="Um dia antes" onclick="ppMover(event,'${id}',-1,0)">◀</button><button class="pp-b" title="Um dia depois" onclick="ppMover(event,'${id}',1,0)">▶</button><button class="pp-b" title="Subir na pilha" onclick="ppMover(event,'${id}',0,-1)">▲</button><button class="pp-b" title="Descer na pilha" onclick="ppMover(event,'${id}',0,1)">▼</button></div>` : ""}
  </div>`;
}

// ---- Setas de entrega (SVG por cima do quadro) e linhas dos marcos
function ppDesenharSetas() {
  const box = document.getElementById("ppQuadro"), svg = document.getElementById("ppSetas"); if (!box || !svg) return;
  const q = ppQuadro(); if (!q) return;
  const tab = box.querySelector(".pp-tabela"), W = tab.scrollWidth, H = tab.scrollHeight, B = box.getBoundingClientRect();
  svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const rel = el => { const r = el.getBoundingClientRect(); return { x: r.left - B.left + box.scrollLeft, y: r.top - B.top + box.scrollTop, w: r.width, h: r.height }; };
  const conf = new Set(ppConflitos(q.id).map(([a, b]) => a + ">" + b));
  let out = `<defs><marker id="ppPonta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#1F2A44"/></marker>
    <marker id="ppPontaR" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#C62828"/></marker></defs>`;
  // Linha vertical de cada marco, do topo até o fim do quadro
  const cab = box.querySelector(".pp-cab"), yCab = cab ? rel(cab).y + cab.offsetHeight : 0;
  box.querySelectorAll(".pp-marco").forEach(m => { const r = rel(m), x = r.x + r.w / 2; out += `<line class="pp-marco-linha" x1="${x}" y1="${r.y + r.h}" x2="${x}" y2="${H}"/>`; });
  ppCartoes(q.id).forEach(c => (c.dados.pred || []).forEach(p => {
    const a = document.getElementById("ppc-" + p), b = document.getElementById("ppc-" + c.id); if (!a || !b) return;
    const A = rel(a), Bc = rel(b), x1 = A.x + A.w, y1 = A.y + A.h / 2, x2 = Bc.x, y2 = Bc.y + Bc.h / 2, ruim = conf.has(p + ">" + c.id);
    const dx = Math.max(30, Math.abs(x2 - x1) / 2);
    out += `<path class="pp-seta ${ruim ? "ruim" : ""}" d="M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}" marker-end="url(#${ruim ? "ppPontaR" : "ppPonta"})"/>`;
  }));
  svg.innerHTML = out;
  if (yCab) svg.style.setProperty("--ycab", yCab + "px");
}
window.addEventListener("resize", () => { clearTimeout(ppDesenharSetas.t); ppDesenharSetas.t = setTimeout(ppDesenharSetas, 150); });

// ---- Arrastar e soltar, setas e ligação
const ppArrasto = { id: null };
function ppPegar(ev, id) { ppArrasto.id = id; ev.dataTransfer.effectAllowed = "move"; try { ev.dataTransfer.setData("text/plain", id); } catch (e) {} ev.target.classList.add("arrastando"); }
function ppLargar() { ppArrasto.id = null; document.querySelectorAll(".pp-cel.alvo,.pp-cartao.arrastando").forEach(e => e.classList.remove("alvo", "arrastando")); }
function ppSobre(ev) { if (!ppArrasto.id) return; ev.preventDefault(); ev.dataTransfer.dropEffect = "move"; ev.currentTarget.classList.add("alvo"); }
function ppSoltar(ev, frente, dia) {
  ev.preventDefault(); const c = ppItem(ppArrasto.id); ppLargar(); if (!c || !ppPodeEditar()) return;
  if (c.dados.frente === frente && c.dados.dia === dia) return;
  gravarPp([ppReg(c, { ...c.dados, frente, dia })]);
}
function ppMover(ev, id, dDia, dPilha) {
  ev.stopPropagation(); const c = ppItem(id); if (!c || !ppPodeEditar()) return;
  if (dDia) return gravarPp([ppReg(c, { ...c.dados, dia: addDias(c.dados.dia, dDia) })]);
  // ▲▼: troca de lugar com o cartão de cima/baixo que ocupa algum dos mesmos dias, na mesma linha.
  const ini = c.dados.dia, fim = ppFim(c);
  const viz = ppCartoes(c.quadro).filter(x => x.dados.frente === c.dados.frente && x.dados.dia <= fim && ppFim(x) >= ini)
    .sort((a, b) => (a.dados.ordem ?? 0) - (b.dados.ordem ?? 0) || String(a.dados.dia).localeCompare(String(b.dados.dia)));
  const i = viz.findIndex(x => x.id === id), o = viz[i + dPilha]; if (!o) return;
  // Renumera a pilha para não haver empates e troca os dois.
  const ord = viz.map((x, k) => k); [ord[i], ord[i + dPilha]] = [ord[i + dPilha], ord[i]];
  const base = Math.min(...viz.map(x => Number(x.dados.ordem) || 0));
  gravarPp(viz.map((x, k) => ppReg(x, { ...x.dados, ordem: base + ord[k] })));
}
function ppIniciarLigar(ev, id) {
  if (estado.ppLigar && estado.ppLigar !== id) return ppCliqueCartao(ev, id); // 🔗 do cartão que recebe também serve para ligar
  ev.stopPropagation(); estado.ppLigar = estado.ppLigar === id ? null : id; desenhar();
}
function ppCliqueCartao(ev, id) {
  const de = estado.ppLigar; if (!de || de === id) return;
  ev.stopPropagation(); estado.ppLigar = null;
  const c = ppItem(id); if (!c) return desenhar();
  const pred = c.dados.pred || [];
  if (pred.includes(de)) { gravarPp([ppReg(c, { ...c.dados, pred: pred.filter(p => p !== de) })]).then(ok => ok && aviso("Ligação removida.")); return; }
  // Evita ciclo (A → B → A)
  const antes = new Set(), pilha = [de];
  while (pilha.length) { const x = ppItem(pilha.pop()); if (!x || antes.has(x.id)) continue; antes.add(x.id); (x.dados.pred || []).forEach(p => pilha.push(p)); }
  if (antes.has(id)) { aviso("Essa ligação fecharia um ciclo (um cartão dependeria dele mesmo)."); return desenhar(); }
  gravarPp([ppReg(c, { ...c.dados, pred: pred.concat(de) })]).then(ok => ok && aviso("Entrega ligada. Clique de novo em 🔗 e no mesmo cartão para desfazer."));
}

// ---- Quadro: criar / editar / semanas / início
function editarQuadroPp(id) {
  if (!ppPodeEditar()) return;
  const x = id ? ppItem(id) : null, d = x?.dados || { inicio: hoje(), semanas: 5 };
  dialogo(id ? "Quadro de Pull Planning" : "Novo quadro de Pull Planning", `
    <label>Nome do quadro *<input id="ppNome" value="${esc(d.nome || "")}" placeholder="Ex.: Pull Planning TR-01 · Montagem até o comissionamento"></label>
    <label>Meta / marco final<input id="ppMeta" value="${esc(d.meta || "")}" placeholder="Ex.: TR-01 liberado para comissionamento em 21/12"></label>
    <div class="linha-campos"><label>Início (D1)<input type="date" id="ppIni" value="${esc(d.inicio || hoje())}"></label><label>Semanas<input type="number" id="ppSems" min="1" max="26" value="${esc(d.semanas || 5)}"></label></div>
    ${id ? "" : `<label class="linha-check"><input type="checkbox" id="ppPadrao" checked> Criar as linhas padrão (Metálica, Mecânica, Elétrica, Tubulação, Civil, Andaime)</label>`}
    <label>Observação<textarea id="ppObs" rows="2">${esc(d.obs || "")}</textarea></label>`, [
    ...(id && ehGerente() ? [{ texto: "Excluir quadro", classe: "perigo", acao: () => { excluirQuadroPp(id); } }] : []),
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const nome = val("ppNome").trim(); if (!nome) { aviso("Dê um nome ao quadro."); return false; }
      const dados = { ...d, nome, meta: val("ppMeta").trim(), inicio: val("ppIni") || hoje(), semanas: Math.min(26, Math.max(1, Number(val("ppSems")) || 1)), obs: val("ppObs").trim() };
      if (x) return void gravarPp([ppReg(x, dados)]);
      const q = ppNovo("quadro", null, dados); q.quadro = q.id;
      const regs = [q];
      if (document.getElementById("ppPadrao")?.checked)
        ["METÁLICA", "MECÂNICA", "ELÉTRICA", "TUBULAÇÃO", "CIVIL", "ANDAIME"].forEach((n, i) => regs.push(ppNovo("frente", q.id, { nome: n, tag: "Geral", ordem: i, cor: PP_CORES[i % PP_CORES.length].k })));
      estado.ppQ = q.id;
      gravarPp(regs).then(ok => ok && aviso("Quadro criado."));
    } }]);
}
async function excluirQuadroPp(id) {
  const q = ppItem(id); if (!q || !ehGerente()) return;
  if (!confirm(`Excluir o quadro "${q.dados.nome}" com todas as linhas, cartões, restrições e marcos?`)) return;
  const ids = ppTodos().filter(x => x.quadro === id).map(x => x.id).concat(id);
  if (await apagarPp([...new Set(ids)])) { estado.ppQ = null; aviso("Quadro excluído."); }
}
function mudarSemanasPp(n) {
  const q = ppQuadro(); if (!q || !ppPodeEditar()) return;
  const s = Math.min(26, Math.max(1, (Number(q.dados.semanas) || 1) + n)); if (s === Number(q.dados.semanas)) return;
  gravarPp([ppReg(q, { ...q.dados, semanas: s })]);
}
function mudarInicioPp(v) {
  const q = ppQuadro(); if (!q || !v || !ppPodeEditar()) return;
  const passo = ppDiasEntre(q.dados.inicio || v, v);
  if (!passo) return;
  const C = ppCartoes(q.id), M = ppMarcos(q.id);
  const levar = (C.length || M.length) && confirm(`Mover também os ${C.length} cartões e ${M.length} marcos ${Math.abs(passo)} dia(s) para ${passo > 0 ? "frente" : "trás"}?\n\nOK = mover tudo junto · Cancelar = só mudar a data de início do quadro`);
  gravarPp([ppReg(q, { ...q.dados, inicio: v }), ...(levar ? C.map(c => ppReg(c, { ...c.dados, dia: addDias(c.dados.dia, passo) })).concat(M.map(m => ppReg(m, { ...m.dados, data: addDias(m.dados.data, passo) }))) : [])]);
}

// ---- Linhas (disciplina / frente)
function editarFrentePp(id) {
  const q = ppQuadro(); if (!q || !ppPodeEditar()) return;
  const x = id ? ppItem(id) : null, d = x?.dados || { tag: "Geral" };
  const discs = typeof sgDisciplinas === "function" ? sgDisciplinas() : [];
  dialogo(id ? "Disciplina / frente" : "Nova disciplina / frente", `
    <label>Disciplina / frente *<input id="ppFn" list="ppFns" value="${esc(d.nome || "")}" placeholder="Ex.: METÁLICA"></label><datalist id="ppFns">${discs.map(o => `<option value="${esc(o)}">`).join("")}</datalist>
    <div class="linha-campos"><label>Etiqueta (área, ativo, empresa)<input id="ppFt" value="${esc(d.tag || "")}" placeholder="Geral"></label>
      <label>Cor padrão dos cartões<select id="ppFc">${PP_CORES.map(c => `<option value="${c.k}" ${d.cor === c.k ? "selected" : ""}>${c.t}</option>`).join("")}</select></label></div>
    <label>Responsável da linha<input id="ppFr" value="${esc(d.resp || "")}" placeholder="Ex.: encarregado ou técnico da disciplina"></label>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const nome = val("ppFn").trim().toUpperCase(); if (!nome) { aviso("Informe a disciplina ou frente."); return false; }
      const dados = { ...d, nome, tag: val("ppFt").trim(), cor: val("ppFc"), resp: val("ppFr").trim() };
      if (!x) dados.ordem = Math.max(-1, ...ppFrentes(q.id).map(f => Number(f.dados.ordem) || 0)) + 1;
      gravarPp([x ? ppReg(x, dados) : ppNovo("frente", q.id, dados)]);
    } }]);
}
function moverFrentePp(id, passo) {
  const q = ppQuadro(), F = ppFrentes(q?.id), i = F.findIndex(f => f.id === id), j = i + passo; if (i < 0 || !F[j]) return;
  [F[i], F[j]] = [F[j], F[i]];
  gravarPp(F.map((f, k) => (f.dados.ordem === k ? null : ppReg(f, { ...f.dados, ordem: k }))).filter(Boolean));
}
async function excluirFrentePp(id) {
  const f = ppItem(id); if (!f) return;
  const filhos = ppTodos().filter(x => x.quadro === f.quadro && (x.tipo === "cartao" || x.tipo === "restricao") && x.dados.frente === id);
  if (!confirm(`Excluir a linha "${f.dados.nome}"${filhos.length ? ` e os ${filhos.length} cartões/restrições dela` : ""}?`)) return;
  if (await apagarPp(filhos.map(x => x.id).concat(id))) aviso("Linha excluída.");
}

// ---- Cartões
function editarCartaoPp(id, frente, dia) {
  const q = ppQuadro(); if (!q || !ppPodeEditar()) return;
  const F = ppFrentes(q.id); if (!F.length) { aviso("Crie antes uma disciplina / frente."); return editarFrentePp(); }
  const x = id ? ppItem(id) : null, f0 = ppItem(frente || x?.dados.frente) || F[0];
  const d = x?.dados || { frente: f0.id, dia: dia || q.dados.inicio || hoje(), dur: 1, cor: f0.dados.cor || "amarelo", status: "planejado", resp: f0.dados.resp || "" };
  const outros = ppCartoes(q.id).filter(c => c.id !== id).sort((a, b) => String(a.dados.dia).localeCompare(String(b.dados.dia)));
  const nomeF = fid => ppItem(fid)?.dados.nome || "";
  const nomes = [...new Set((estado.dados?.perfis || []).map(p => p.nome || p.email).concat(ppCartoes(q.id).map(c => c.dados.resp)).filter(Boolean))];
  const R = x ? ppRestricoes(q.id).filter(r => r.dados.cartao === x.id) : [];
  dialogo(id ? "Cartão do Pull Planning" : "Novo cartão", `
    <label>Atividade / entrega *<textarea id="ppTxt" rows="2" placeholder="Ex.: Início TRT 01 – montagem das colunas">${esc(d.txt || "")}</textarea></label>
    <div class="linha-campos"><label>Disciplina / frente<select id="ppFr2">${F.map(f => `<option value="${esc(f.id)}" ${f.id === d.frente ? "selected" : ""}>${esc(f.dados.nome)}</option>`).join("")}</select></label>
      <label>Início<input type="date" id="ppDia" value="${esc(d.dia || "")}"></label><label>Duração (dias)<input type="number" id="ppDur" min="1" max="120" value="${esc(d.dur || 1)}"></label></div>
    <div class="linha-campos"><label>Responsável<input id="ppResp" list="ppResps" value="${esc(d.resp || "")}"></label><datalist id="ppResps">${nomes.map(n => `<option value="${esc(n)}">`).join("")}</datalist>
      <label>Entrega para (quem recebe)<input id="ppPara" value="${esc(d.para || "")}" placeholder="Ex.: Mecânica / Sub #3"></label></div>
    <div class="linha-campos"><label>Status<select id="ppSt">${PP_STATUS.map(s => `<option value="${s.k}" ${d.status === s.k ? "selected" : ""}>${s.ic ? s.ic + " " : ""}${s.t}</option>`).join("")}</select></label>
      <label>Cor<select id="ppCor">${PP_CORES.map(c => `<option value="${c.k}" ${d.cor === c.k ? "selected" : ""}>${c.t}</option>`).join("")}</select></label></div>
    <label>Depende de (entregas que precisam terminar antes)<select id="ppPred" multiple size="${Math.min(6, Math.max(3, outros.length))}">${outros.map(c => `<option value="${esc(c.id)}" ${(d.pred || []).includes(c.id) ? "selected" : ""}>${dataBR(c.dados.dia).slice(0, 5)} · ${esc(nomeF(c.dados.frente))} · ${esc((c.dados.txt || "").slice(0, 60))}</option>`).join("")}</select></label>
    <small class="mudo">Segure Ctrl (ou toque) para marcar mais de uma. No quadro, o botão 🔗 faz a mesma ligação.</small>
    ${d.status === "nao" || x ? `<label>Motivo do não cumprimento / observação<textarea id="ppObs2" rows="2">${esc(d.obs || "")}</textarea></label>` : `<input type="hidden" id="ppObs2" value="">`}
    ${R.length ? `<div class="pp-rest-lista"><b>Restrições deste cartão</b><ul>${R.map(r => `<li class="${ppRestAberta(r) ? "" : "mudo"}">${ppRestAberta(r) ? "⚠" : "✓"} ${esc(r.dados.txt)} · ${esc(r.dados.resp || "")}${r.dados.prazo ? " · " + dataBR(r.dados.prazo) : ""}</li>`).join("")}</ul></div>` : ""}`, [
    ...(x ? [{ texto: "＋ Restrição", acao: () => { setTimeout(() => editarRestricaoPp(null, x.dados.frente, x.id), 0); } }] : []),
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const txt = val("ppTxt").trim(); if (!txt) { aviso("Descreva a atividade do cartão."); return false; }
      const pred = [...document.getElementById("ppPred").selectedOptions].map(o => o.value);
      const fr = val("ppFr2"), dados = { ...d, txt, frente: fr, dia: val("ppDia") || d.dia, dur: Math.max(1, Math.round(Number(val("ppDur")) || 1)), resp: val("ppResp").trim(),
        para: val("ppPara").trim(), status: val("ppSt"), cor: val("ppCor"), pred, obs: val("ppObs2").trim() };
      if (dados.status === "concluido" && !dados.concluido) dados.concluido = hoje();
      if (dados.status !== "concluido") delete dados.concluido;
      if (!x || x.dados.frente !== fr) dados.ordem = Math.max(-1, ...ppCartoes(q.id).filter(c => c.dados.frente === fr).map(c => Number(c.dados.ordem) || 0)) + 1;
      if (!x) dados.criado_por = estado.perfil?.nome || estado.perfil?.email || "";
      gravarPp([x ? ppReg(x, dados) : ppNovo("cartao", q.id, dados)]);
    } }]);
  document.getElementById("dlg").classList.add("largo");
}
async function excluirCartaoPp(id) {
  const c = ppItem(id); if (!c || !ppPodeApagar(c) || !confirm(`Excluir o cartão "${(c.dados.txt || "").slice(0, 60)}"?`)) return;
  // Tira a ligação dos cartões que dependiam dele.
  const dep = ppCartoes(c.quadro).filter(x => (x.dados.pred || []).includes(id));
  if (await apagarPp([id])) { if (dep.length) gravarPp(dep.map(x => ppReg(x, { ...x.dados, pred: x.dados.pred.filter(p => p !== id) }))); aviso("Cartão excluído."); }
}

// ---- Marcos
function editarMarcoPp(id) {
  const q = ppQuadro(); if (!q || !ppPodeEditar()) return;
  const x = id ? ppItem(id) : null, d = x?.dados || { data: addDias(q.dados.inicio || hoje(), ppNDias(q) - 1) };
  dialogo(id ? "Marco" : "Novo marco", `<p class="mudo" style="margin-top:0">O marco é o ponto de onde o planejamento é puxado: as equipes planejam de trás para frente a partir dele.</p>
    <label>Marco *<input id="ppMn" value="${esc(d.nome || "")}" placeholder="Ex.: Comissionamento do TR-01"></label>
    <label>Data<input type="date" id="ppMd" value="${esc(d.data || "")}"></label>`, [
    ...(x && ppPodeApagar(x) ? [{ texto: "Excluir", classe: "perigo", acao: () => { apagarPp([x.id]); } }] : []),
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const nome = val("ppMn").trim(), data = val("ppMd"); if (!nome || !data) { aviso("Informe o marco e a data."); return false; }
      gravarPp([x ? ppReg(x, { ...d, nome, data }) : ppNovo("marco", q.id, { nome, data })]);
    } }]);
}

// ---- Restrições
function editarRestricaoPp(id, frente, cartao) {
  const q = ppQuadro(); if (!q || !ppPodeEditar()) return;
  const F = ppFrentes(q.id); if (!F.length) { aviso("Crie antes uma disciplina / frente."); return; }
  const x = id ? ppItem(id) : null, d = x?.dados || { frente: frente || F[0].id, cartao: cartao || "", status: "aberta", tipo: "Material" };
  const C = ppCartoes(q.id).sort((a, b) => String(a.dados.dia).localeCompare(String(b.dados.dia)));
  const TIPOS = ["Material", "Mão de obra", "Equipamento", "Projeto / engenharia", "Liberação de frente", "Segurança", "Qualidade", "Método", "Cliente", "Outro"];
  dialogo(id ? "Restrição" : "Nova restrição", `
    <label>Restrição (o que impede) *<textarea id="ppRt" rows="2" placeholder="Ex.: Parafusos das ligações ainda não chegaram">${esc(d.txt || "")}</textarea></label>
    <div class="linha-campos"><label>Disciplina / frente<select id="ppRf">${F.map(f => `<option value="${esc(f.id)}" ${f.id === d.frente ? "selected" : ""}>${esc(f.dados.nome)}</option>`).join("")}</select></label>
      <label>Tipo<select id="ppRty">${TIPOS.map(t => `<option ${d.tipo === t ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>
    <label>Cartão afetado (opcional)<select id="ppRc"><option value="">— nenhum (restrição da linha) —</option>${C.map(c => `<option value="${esc(c.id)}" ${c.id === d.cartao ? "selected" : ""}>${dataBR(c.dados.dia).slice(0, 5)} · ${esc(ppItem(c.dados.frente)?.dados.nome || "")} · ${esc((c.dados.txt || "").slice(0, 60))}</option>`).join("")}</select></label>
    <div class="linha-campos"><label>Responsável pela remoção *<input id="ppRr" value="${esc(d.resp || "")}"></label><label>Prazo<input type="date" id="ppRp" value="${esc(d.prazo || "")}"></label>
      <label>Status<select id="ppRs"><option value="aberta" ${d.status !== "removida" ? "selected" : ""}>Aberta</option><option value="removida" ${d.status === "removida" ? "selected" : ""}>Removida</option></select></label></div>
    <label>Observação<textarea id="ppRo" rows="2">${esc(d.obs || "")}</textarea></label>`, [
    ...(x && ppPodeApagar(x) ? [{ texto: "Excluir", classe: "perigo", acao: () => { apagarPp([x.id]); } }] : []),
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const txt = val("ppRt").trim(), resp = val("ppRr").trim();
      if (!txt) { aviso("Descreva a restrição."); return false; }
      if (!resp) { aviso("Toda restrição precisa de um responsável."); return false; }
      const status = val("ppRs"), dados = { ...d, txt, resp, frente: val("ppRf"), tipo: val("ppRty"), cartao: val("ppRc"), prazo: val("ppRp"), status, obs: val("ppRo").trim(),
        removida_em: status === "removida" ? (d.removida_em || hoje()) : "" };
      if (!x) { dados.criada = hoje(); dados.num = Math.max(0, ...ppRestricoes(q.id).map(r => Number(r.dados.num) || 0)) + 1; }
      gravarPp([x ? ppReg(x, dados) : ppNovo("restricao", q.id, dados)]);
    } }]);
  document.getElementById("dlg").classList.add("largo");
}
function removerRestricaoPp(id) {
  const r = ppItem(id); if (!r || !ppPodeEditar()) return;
  const aberta = ppRestAberta(r);
  gravarPp([ppReg(r, { ...r.dados, status: aberta ? "removida" : "aberta", removida_em: aberta ? hoje() : "" })]).then(ok => ok && aviso(aberta ? "Restrição removida." : "Restrição reaberta."));
}

// ---- Tela 2: Restrições
function telaPpRestricoes() {
  ppTempoReal();
  const q = ppQuadro();
  if (!q) return telaPpQuadro();
  const f = estado.ppRF || "abertas", fr = estado.ppRestF || "";
  const l = ppRestricoes(q.id).filter(r => ({ abertas: ppRestAberta(r), atrasadas: ppRestAtrasada(r), removidas: !ppRestAberta(r), todas: true })[f])
    .filter(r => !fr || r.dados.frente === fr)
    .sort((a, b) => String(a.dados.prazo || "9999").localeCompare(String(b.dados.prazo || "9999")));
  const ed = ppPodeEditar();
  const linha = r => { const d = r.dados, id = esc(r.id), c = ppItem(d.cartao);
    return `<tr><td class="mono">R-${String(d.num || "").padStart(3, "0")}</td><td>${esc(ppItem(d.frente)?.dados.nome || "")}</td><td class="wla-col-oq">${esc(d.txt || "")}${d.obs ? `<small>${esc(d.obs)}</small>` : ""}</td>
      <td>${c ? esc(c.dados.txt || "") + `<small>${dataBR(c.dados.dia)}</small>` : `<span class="mudo">linha</span>`}</td><td>${esc(d.tipo || "")}</td><td>${esc(d.resp || "")}</td>
      <td class="${ppRestAtrasada(r) ? "ruim" : ""}">${d.prazo ? dataBR(d.prazo) : `<span class="mudo">sem prazo</span>`}</td>
      <td>${ppRestAberta(r) ? `<span class="wla-st ${ppRestAtrasada(r) ? "atr" : ""}">${ppRestAtrasada(r) ? "Atrasada" : "Aberta"}</span>` : `<span class="pp-ok">Removida ${d.removida_em ? dataBR(d.removida_em) : ""}</span>`}</td>
      <td class="wla-bts">${ed ? `<button class="bt-ic" title="${ppRestAberta(r) ? "Marcar como removida" : "Reabrir"}" onclick="removerRestricaoPp('${id}')">${ppRestAberta(r) ? "✔️" : "↺"}</button><button class="bt-ic" title="Editar" onclick="editarRestricaoPp('${id}')">✏️</button>` : ""}</td></tr>`; };
  const filtros = `<div class="wla-filtros cartao"><label>Situação<select onchange="estado.ppRF=this.value;desenhar()">${[["abertas", "Abertas"], ["atrasadas", "Atrasadas"], ["removidas", "Removidas"], ["todas", "Todas"]].map(([k, t]) => `<option value="${k}" ${f === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <label>Disciplina / frente<select onchange="estado.ppRestF=this.value;desenhar()"><option value="">Todas</option>${ppFrentes(q.id).map(x => `<option value="${esc(x.id)}" ${fr === x.id ? "selected" : ""}>${esc(x.dados.nome)}</option>`).join("")}</select></label>
    <span class="mudo">${l.length} restrição(ões)</span></div>`;
  const html = ppAvisoBanco() + filtros + `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab"><thead><tr><th>Nº</th><th>Disciplina / frente</th><th class="wla-col-oq">Restrição</th><th>Cartão afetado</th><th>Tipo</th><th>Responsável</th><th>Prazo</th><th>Status</th><th></th></tr></thead>
    <tbody>${l.map(linha).join("") || `<tr><td colspan="9" class="mudo">Nenhuma restrição com esses filtros.</td></tr>`}</tbody></table></div></div>`;
  return { titulo: `Pull Planning · Restrições`, sub: `${q.dados.nome || ""} · cada restrição tem um responsável e um prazo para ser removida antes do cartão começar.`,
    acoes: ppAcoesTopoCurto(q, ed ? `<button class="primario" onclick="editarRestricaoPp(null,'${esc(fr)}')">＋ Restrição</button>` : ""), html };
}
function ppAcoesTopoCurto(q, extra) {
  const Q = ppQuadros();
  return (Q.length > 1 ? `<label class="pp-sel">Quadro<select onchange="estado.ppQ=this.value;desenhar()">${Q.map(x => `<option value="${esc(x.id)}" ${x.id === q.id ? "selected" : ""}>${esc(x.dados.nome || "Quadro")}</option>`).join("")}</select></label>` : "") + extra +
    `<button class="bt-sec" onclick="trocarAba('ppinstr')">❓ Como usar</button>`;
}

// ---- Tela 3: Painel
function telaPpPainel() {
  ppTempoReal();
  const q = ppQuadro();
  if (!q) return telaPpQuadro();
  const C = ppCartoes(q.id), R = ppRestricoes(q.id), hj = hoje();
  const vencidos = C.filter(c => ppFim(c) < hj), concl = vencidos.filter(c => c.dados.status === "concluido").length;
  const ppc = vencidos.length ? concl / vencidos.length : null;
  const ab = R.filter(ppRestAberta), atr = ab.filter(ppRestAtrasada), conf = ppConflitos(q.id).length;
  const comp = C.filter(c => ["comprometido", "concluido"].includes(c.dados.status)).length;
  const kpis = `<div class="wla-kpis">${kpiWla("Cartões no quadro", C.length, `${comp} comprometidos ou concluídos`, "#0097A7")}
    ${kpiWla("PPC do Pull", ppc == null ? "—" : pctWla(ppc), `${concl} de ${vencidos.length} cartões que já deviam ter terminado`, "#2E7D32")}
    ${kpiWla("Restrições abertas", ab.length, `${atr.length} com prazo vencido`, "#C62828")}
    ${kpiWla("Restrições removidas", R.length - ab.length, `de ${R.length} levantadas`, "#00A86B")}
    ${kpiWla("Conflitos de sequência", conf, "cartão começa antes de receber a entrega", "#EF8F00")}</div>`;
  const nomeF = id => ppItem(id)?.dados.nome || "(sem linha)";
  const conta = (lista, fn) => { const m = {}; lista.forEach(x => { const k = fn(x) || "(sem responsável)"; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).map(([t, n]) => ({ t, n })).sort((a, b) => b.n - a.n); };
  const naoMot = conta(vencidos.filter(c => c.dados.status === "nao"), c => (c.dados.obs || "Sem motivo informado").slice(0, 50));
  const html = ppAvisoBanco() + kpis + `<div class="sg-graf">
    ${cartaoGraf("Como estão os cartões?", "", barraPartes(PP_STATUS.map(s => ({ t: s.t, n: C.filter(c => (c.dados.status || "planejado") === s.k).length, cor: s.c }))))}
    ${cartaoGraf("Cartões por disciplina / frente", "", barrasGL(conta(C, c => nomeF(c.dados.frente)), { cor: "#0097A7", vazio: "Nenhum cartão ainda." }))}
    ${cartaoGraf("Restrições abertas por responsável", ab.length ? "" : "Nenhuma restrição aberta.", ab.length ? barrasGL(conta(ab, r => r.dados.resp), { cor: "#C62828" }) : "")}
    ${cartaoGraf("Restrições abertas por tipo", "", barrasGL(conta(ab, r => r.dados.tipo), { cor: "#5B6B82", vazio: "Nenhuma restrição aberta." }))}
    ${cartaoGraf("Por que não foi cumprido?", naoMot.length ? "" : "Nenhum cartão não cumprido.", naoMot.length ? barrasGL(naoMot, { cor: "#EF8F00" }) : "")}
  </div>`;
  return { titulo: "Pull Planning · Painel", sub: `${q.dados.nome || ""} · PPC do Pull = cartões concluídos ÷ cartões que já deviam ter terminado.`, acoes: ppAcoesTopoCurto(q, ""), html };
}

// ---- Excel
function exportarPpExcel() {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda não carregou. Tente de novo em instantes.");
  const q = ppQuadro(); if (!q) return;
  const nomeF = id => ppItem(id)?.dados.nome || "", txt = id => ppItem(id)?.dados.txt || "";
  const C = ppCartoes(q.id).sort((a, b) => String(a.dados.dia).localeCompare(String(b.dados.dia))).map(c => { const d = c.dados; return {
    "Disciplina / frente": nomeF(d.frente), "Atividade / entrega": d.txt || "", "Início": dataBR(d.dia), "Término": dataBR(ppFim(c)), "Dias": ppDur(c), "Responsável": d.resp || "",
    "Entrega para": d.para || "", "Status": ppSt(d.status).t, "Depende de": (d.pred || []).map(txt).join(" | "),
    "Restrições abertas": ppRestricoes(q.id).filter(r => r.dados.cartao === c.id && ppRestAberta(r)).map(r => r.dados.txt).join(" | "), "Observação": d.obs || "" }; });
  const R = ppRestricoes(q.id).map(r => { const d = r.dados; return { "Nº": "R-" + String(d.num || "").padStart(3, "0"), "Disciplina / frente": nomeF(d.frente), "Restrição": d.txt || "", "Cartão": txt(d.cartao), "Tipo": d.tipo || "",
    "Responsável": d.resp || "", "Prazo": dataBR(d.prazo), "Status": ppRestAberta(r) ? (ppRestAtrasada(r) ? "Atrasada" : "Aberta") : "Removida", "Removida em": dataBR(d.removida_em), "Observação": d.obs || "" }; });
  const M = ppMarcos(q.id).map(m => ({ "Marco": m.dados.nome, "Data": dataBR(m.dados.data) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(C.length ? C : [{ "Atividade / entrega": "" }]), "Cartões");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(R.length ? R : [{ "Restrição": "" }]), "Restrições");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(M.length ? M : [{ "Marco": "" }]), "Marcos");
  XLSX.writeFile(wb, `Pull_Planning_${String(q.dados.nome || "quadro").replace(/[^\w\-]+/g, "_").slice(0, 40)}_${hoje()}.xlsx`);
}

// ---- Ferramenta: Instruções do Pull Planning
function telaPpInstrucoes() {
  const passo = (n, t, txt, onde) => `<div class="pp-passo"><span class="pp-n">${n}</span><div><b>${t}</b><p>${txt}</p>${onde ? `<small class="pp-onde">No VÉRTICE: ${onde}</small>` : ""}</div></div>`;
  const regra = (t, txt) => `<li><b>${t}</b> ${txt}</li>`;
  const html = `<div class="pp-instr">
    <div class="cartao pp-instr-topo"><div>
      <h3>O que é o Pull Planning</h3>
      <p>É o planejamento <b>puxado</b> do Last Planner System (Lean Construction). Em vez de empurrar o cronograma do começo para o fim, as equipes partem do <b>marco</b> que precisa ser cumprido e caminham <b>de trás para frente</b>: cada equipe pergunta “o que eu preciso receber, e de quem, para fazer a minha parte?”. Assim o plano nasce das conversas entre quem executa, com as entregas entre as equipes (handoffs) e as restrições à vista de todos.</p>
      <p class="mudo">Resultado esperado: uma sequência combinada e comprometida pelas equipes, com folgas onde há risco e com cada restrição tendo um dono e uma data.</p></div>
      ${ppPodeEditar() ? `<div class="pp-instr-bts"><button class="primario" onclick="abrirFerramenta('pull')">Abrir o quadro</button>${ppQuadros().length ? "" : `<button class="bt-sec" onclick="abrirFerramenta('pull');setTimeout(()=>editarQuadroPp(),50)">＋ Criar quadro</button>`}</div>` : `<div class="pp-instr-bts"><button class="primario" onclick="abrirFerramenta('pull')">Abrir o quadro</button></div>`}
    </div>

    <div class="cartao"><h3>Antes da sessão</h3><ul class="pp-lista">
      ${regra("Defina o marco e a meta.", "Ex.: “Estrutura do TR-01 liberada para a mecânica em 18/12”. Use os marcos do Cronograma e do Milestones.")}
      ${regra("Convide os últimos planejadores.", "Quem executa e decide: encarregados, supervisores e técnicos de cada disciplina, mais suprimentos, segurança, qualidade, engenharia e, se possível, o cliente.")}
      ${regra("Leve as informações.", "Cronograma, projetos e revisões, situação de materiais (Mapa de Suprimentos), efetivo disponível (Mapa de Efetivo) e as restrições já conhecidas do 6WLA.")}
      ${regra("Combine o tempo.", "Uma sessão de 1h30 a 3h por fase. O facilitador (planejamento) conduz; quem coloca os cartões são as equipes.")}
    </ul></div>

    <div class="cartao"><h3>Passo a passo da sessão</h3><div class="pp-passos">
      ${passo(1, "Crie o quadro", "Dê um nome, a data de início (D1) e quantas semanas o quadro cobre. Os dias são corridos, de 7 em 7, e o fim de semana aparece em cinza.", "Pull Planning › Quadro › ＋ Novo quadro (ou ⚙ Quadro para mudar).")}
      ${passo(2, "Coloque os marcos", "Marque o marco final e os intermediários. Eles aparecem como bandeiras amarelas no topo, com uma linha descendo pelo quadro.", "＋ Marco. Clique na bandeira para mudar ou excluir.")}
      ${passo(3, "Crie as linhas", "Uma linha por disciplina ou frente de trabalho (Metálica, Mecânica, Elétrica, Andaime, Civil…). Use a etiqueta para a área, o ativo ou a empresa e escolha a cor padrão dos cartões.", "＋ Disciplina. ▲▼ na linha mudam a ordem.")}
      ${passo(4, "Comece pelo marco e volte no tempo", "A equipe que entrega o marco coloca primeiro os seus cartões, colados no marco. Depois cada equipe anterior coloca o que precisa entregar para ela. Pergunta-chave: “o que você precisa de mim, e quando, para começar?”.", "")}
      ${passo(5, "Preencha cada cartão", "Uma entrega por cartão: o que será feito, quantos dias leva (duração realista, de quem executa), o responsável e para quem entrega.", "＋ Cartão (ou dois cliques num dia vazio da linha). ✎ edita, ✕ exclui.")}
      ${passo(6, "Ligue as entregas", "Ligue cada cartão ao cartão que depende dele. A seta mostra o fluxo de trabalho entre as equipes. Seta vermelha = o cartão seguinte começa antes de o anterior terminar: ajuste as datas.", "🔗 no cartão que entrega e depois clique no cartão que recebe. Repetir desfaz a ligação.")}
      ${passo(7, "Levante as restrições", "Tudo o que pode impedir o cartão de começar: material, projeto, liberação de frente, equipamento, PT/segurança, mão de obra. Cada restrição tem responsável e prazo, antes do início do cartão.", "＋ Restrição na linha ou no cartão; a aba Restrições lista todas.")}
      ${passo(8, "Revise o plano de frente para trás", "Leia o quadro do início ao marco: a sequência fecha? Há equipes sobrepostas na mesma área? Onde há risco, deixe folga (buffer) antes do marco em vez de esticar cada cartão.", "Arraste os cartões ou use ◀ ▶ (um dia) e ▲ ▼ (ordem na pilha).")}
      ${passo(9, "Feche os compromissos", "Cada responsável confirma em voz alta que consegue cumprir o seu cartão com o que vai receber. Só aí o cartão passa para Comprometido.", "Status do cartão: 🤝 Comprometido.")}
      ${passo(10, "Acompanhe toda semana", "Na reunião semanal, marque o que foi Concluído e o que Não foi cumprido (com o motivo), remova as restrições e replaneje o que mudou. Leve as próximas semanas para o 6WLA e a semana seguinte para a Programação.", "Status ✔ Concluído / ✖ Não cumprido; Painel mostra o PPC do Pull e as restrições.")}
    </div></div>

    <div class="pp-instr-2">
      <div class="cartao"><h3>Regras de ouro</h3><ul class="pp-lista">
        ${regra("Quem faz, planeja.", "O cartão é escrito e posicionado pela equipe que executa, não pelo planejamento.")}
        ${regra("Um cartão, uma entrega.", "Se não dá para dizer quando está pronto e para quem vai, divida o cartão.")}
        ${regra("Só comprometa o que pode cumprir.", "Comprometido é promessa feita às outras equipes. Se há restrição aberta sem solução até o início, não comprometa.")}
        ${regra("Restrição tem dono e data.", "Sem responsável e prazo, a restrição não sai do lugar.")}
        ${regra("Folga no fim, não espalhada.", "Uma folga antes do marco protege o plano melhor que dias a mais em cada cartão.")}
        ${regra("O quadro é vivo.", "Atualize na reunião semanal; o que mudou é replanejado com as equipes, não por uma pessoa só.")}
      </ul></div>
      <div class="cartao"><h3>Legenda do quadro</h3><ul class="pp-lista pp-legenda">
        <li><span class="pp-mini" style="--pc:${ppCor("amarelo")}"><b>1 D</b></span> Duração do cartão em dias corridos; cartões de vários dias ocupam várias colunas.</li>
        <li><span class="pp-ic-leg">🔗</span> Liga a entrega ao próximo cartão (seta). <span class="ruim">Seta vermelha</span> = conflito de sequência.</li>
        <li><span class="pp-ic-leg">◀ ▶ ▲ ▼</span> Um dia antes/depois; sobe/desce na pilha do dia.</li>
        <li><span class="pp-ic-leg">🤝 ✔ ✖</span> Comprometido, Concluído, Não cumprido. Sem ícone = Planejado.</li>
        <li><span class="pp-ic-leg ruim">⚠ 2</span> Restrições abertas da linha ou do cartão.</li>
        <li><span class="pp-ic-leg">🟨</span> Bandeira amarela no topo = marco.</li>
        <li><span class="pp-ic-leg">▒</span> Colunas cinza = sábado e domingo; coluna azul = hoje.</li>
      </ul>
      <h3 style="margin-top:14px">Cores sugeridas dos cartões</h3><div class="pp-cores">${PP_CORES.map(c => `<span class="pp-mini" style="--pc:${c.c}">${c.t}</span>`).join("")}</div>
      <p class="mudo">Use uma cor por disciplina ou por empresa e mantenha a mesma em todos os quadros. A cor padrão é escolhida na linha e pode ser trocada em cada cartão.</p></div>
    </div>

    <div class="pp-instr-2">
      <div class="cartao"><h3>Como o Pull Planning conversa com as outras ferramentas</h3><ul class="pp-lista">
        ${regra("Cronograma e Milestones →", "dão os marcos e as datas que o Pull Planning precisa cumprir.")}
        ${regra("Pull Planning →", "define a sequência das fases com as equipes (semanas a meses).")}
        ${regra("6WLA →", "olha as próximas 6 semanas do plano e remove as restrições antes de a atividade chegar.")}
        ${regra("Programação semanal →", "recebe só o que está liberado; o PPC mede se os compromissos foram cumpridos.")}
        ${regra("Ações Sala de Guerra →", "acompanha as ações que destravam as restrições críticas.")}
      </ul></div>
      <div class="cartao"><h3>Perguntas frequentes</h3><ul class="pp-lista">
        ${regra("Quem pode mexer no quadro?", "Administrador, técnicos e apropriadores criam e movem cartões. O cliente só visualiza. Excluir um cartão: quem criou ou o administrador; excluir linhas e quadros: só o administrador.")}
        ${regra("Duas pessoas ao mesmo tempo?", "Sim. As mudanças de um aparelho aparecem nos outros na hora (ou em até 1 minuto).")}
        ${regra("Mudei a data de início, e os cartões?", "O sistema pergunta se leva os cartões e marcos junto ou se só muda a janela do quadro.")}
        ${regra("Cartão fora do período?", "Fica guardado e aparece como “+N fora do período” na linha; aumente as semanas ou mude o início para vê-lo.")}
        ${regra("Como levo para a reunião?", "⭳ Excel exporta cartões, restrições e marcos em abas separadas.")}
      </ul></div>
    </div>
  </div>`;
  return { titulo: "Instruções do Pull Planning", sub: "Como conduzir a sessão com as equipes e como usar o quadro no VÉRTICE.", html };
}

// ---- Dados de exemplo (modo demonstração)
function ppDemo(dia, seg, agora) {
  const q = "demo-pp-q", r = (id, tipo, dados) => ({ id, tipo, quadro: q, dados, autor: "demo-admin", atualizado_em: agora });
  const ini = dia(seg, -4);
  return [
    { id: q, tipo: "quadro", quadro: q, autor: "demo-admin", atualizado_em: agora, dados: { nome: "Pull Planning TR-01 · Montagem", meta: "TR-01 liberado para comissionamento", inicio: ini, semanas: 4 } },
    r("demo-pp-f1", "frente", { nome: "METÁLICA", tag: "Geral", ordem: 0, cor: "amarelo", resp: "Thiago Martins" }),
    r("demo-pp-f2", "frente", { nome: "MECÂNICA", tag: "TR-01", ordem: 1, cor: "turquesa" }),
    r("demo-pp-f3", "frente", { nome: "ELÉTRICA", tag: "Geral", ordem: 2, cor: "verde" }),
    r("demo-pp-f4", "frente", { nome: "ANDAIME", tag: "Geral", ordem: 3, cor: "laranja" }),
    r("demo-pp-f5", "frente", { nome: "SUPRIMENTOS", tag: "PAREX", ordem: 4, cor: "rosa" }),
    r("demo-pp-c1", "cartao", { frente: "demo-pp-f5", dia: dia(ini, 0), dur: 2, txt: "Entrega dos parafusos das ligações", resp: "Maicon", status: "concluido", cor: "rosa", ordem: 0 }),
    r("demo-pp-c2", "cartao", { frente: "demo-pp-f4", dia: dia(ini, 1), dur: 1, txt: "Montar andaime do eixo 3", resp: "Carlos", status: "concluido", cor: "laranja", ordem: 0 }),
    r("demo-pp-c3", "cartao", { frente: "demo-pp-f1", dia: dia(ini, 2), dur: 3, txt: "Início TRT 01 – colunas e vigas", resp: "Thiago Martins", status: "comprometido", cor: "amarelo", ordem: 0, pred: ["demo-pp-c1", "demo-pp-c2"] }),
    r("demo-pp-c4", "cartao", { frente: "demo-pp-f1", dia: dia(ini, 2), dur: 1, txt: "Início de preparação logística", resp: "Thiago Martins", status: "nao", obs: "Guindaste em manutenção", cor: "azul", ordem: 1 }),
    r("demo-pp-c5", "cartao", { frente: "demo-pp-f1", dia: dia(ini, 9), dur: 2, txt: "Término TRT 02", resp: "Thiago Martins", status: "planejado", cor: "amarelo", ordem: 0, pred: ["demo-pp-c3"] }),
    r("demo-pp-c6", "cartao", { frente: "demo-pp-f2", dia: dia(ini, 11), dur: 4, txt: "Instalar equipamento – parte 1", resp: "Marcos Pereira", status: "planejado", cor: "turquesa", ordem: 0, pred: ["demo-pp-c5"] }),
    r("demo-pp-c7", "cartao", { frente: "demo-pp-f3", dia: dia(ini, 15), dur: 2, txt: "Lançamento de cabos e ligação", resp: "Ana Souza", status: "planejado", cor: "verde", ordem: 0, pred: ["demo-pp-c6"] }),
    r("demo-pp-c8", "cartao", { frente: "demo-pp-f2", dia: dia(ini, 17), dur: 3, txt: "Comissionamento do equipamento", resp: "Marcos Pereira", status: "planejado", cor: "turquesa", ordem: 0, pred: ["demo-pp-c7"] }),
    r("demo-pp-c9", "cartao", { frente: "demo-pp-f4", dia: dia(ini, 21), dur: 2, txt: "Desmobilizar andaime", resp: "Carlos", status: "planejado", cor: "laranja", ordem: 0 }),
    r("demo-pp-r1", "restricao", { num: 1, frente: "demo-pp-f1", cartao: "demo-pp-c5", txt: "Plano de rigging do guindaste de 160 t em revisão", tipo: "Projeto / engenharia", resp: "Engenharia", prazo: dia(ini, 6), status: "aberta", criada: dia(ini, 0) }),
    r("demo-pp-r2", "restricao", { num: 2, frente: "demo-pp-f1", cartao: "", txt: "PT de trabalho em altura da frente norte", tipo: "Segurança", resp: "Segurança", prazo: dia(ini, 2), status: "aberta", criada: dia(ini, 0) }),
    r("demo-pp-r3", "restricao", { num: 3, frente: "demo-pp-f2", cartao: "demo-pp-c6", txt: "Equipamento chegar e passar na inspeção de recebimento", tipo: "Material", resp: "Suprimentos", prazo: dia(ini, 8), status: "removida", removida_em: dia(ini, 3), criada: dia(ini, 0) }),
    r("demo-pp-m1", "marco", { nome: "Kick-off da montagem", data: dia(ini, 2) }),
    r("demo-pp-m2", "marco", { nome: "Comissionamento TR-01", data: dia(ini, 17) }),
    r("demo-pp-m3", "marco", { nome: "Fechamento", data: dia(ini, 25) })
  ];
}
