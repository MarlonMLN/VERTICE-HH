// ------------------------------------------------------------------ Modo apresentação da reunião FMDS (pedido do MARLON, 15/12/2026)
/**
 * Reunião diária FMDS em lâminas, como um slide, mas com tudo clicável. A ordem é a da reunião e abre SEMPRE pela Segurança:
 *   Segurança  – Cruz de segurança do mês (cada dia verde/amarelo/vermelho), contador de dias sem acidente e pontos do dia
 *   Qualidade  – Cruz da qualidade, dias sem RNC e pontos de qualidade
 *   Resumos    – uma lâmina por disciplina com o Resumo da programação dela (igual à aba Resumo) e, embaixo, os ofensores
 *                (pendências) do dia anterior daquela disciplina; clicar numa pendência abre a mesma janela da Semanal
 *   PPC, IPC e Prog. x Real – o mesmo painel da aba da Programação
 *   Gráficos   – a mesma aba Gráficos da Programação (curva da semana, histórico PPC/IPC, Paretos, curvas por disciplina)
 * Ajuste do MARLON (15/12/2026): resumo de cada disciplina em lâmina própria com os ofensores do dia anterior embaixo e,
 * depois dos resumos, uma lâmina para PPC/IPC/Prog. x Real e uma para os gráficos.
 * Setas ← →, PageUp/PageDown, teclas 1 a 5 (etapas), deslizar o dedo no tablet ou clicar nas etapas do topo. Esc sai.
 *
 * Segurança e Qualidade foram retiradas como ferramentas (PR #226): aqui os pontos são cadastrados na própria lâmina, só
 * pelo administrador, e ficam na tabela config_obra (chave "fmds", vale a gravação mais nova, como os Treinamentos). Sem SQL.
 */
const CHAVE_FMDS = "fmds";
/** Etapas da reunião (o topo). A etapa "Resumos" tem uma lâmina por disciplina. */
const FMDS_LAMINAS = [
  { k: "seg", nome: "Segurança", cor: "#0FA968", ic: "escudo" },
  { k: "qual", nome: "Qualidade", cor: "#7B2FF7", ic: "ok" },
  { k: "disc", nome: "Resumos", cor: "#0000FF", ic: "barras" },
  { k: "ind", nome: "PPC, IPC e Prog. x Real", cor: "#0AA5C0", ic: "alvo" },
  { k: "graf", nome: "Gráficos", cor: "#ED145B", ic: "barras" }
];
/**
 * Nomes editáveis pelo administrador em Configurações › Modo apresentação (pedido do MARLON, 15/12/2026): a sigla do topo
 * da apresentação (FMDS), o selo e o título do cartão do Início, a frase do cartão e o nome de cada etapa.
 * Ficam junto dos pontos (config_obra, chave "fmds", campo cfg).
 */
const FMDS_CFG_PADRAO = { sigla: "FMDS", selo: "Reunião diária", titulo: "Apresentação FMDS",
  desc: "Segurança, Qualidade, Resumo de cada disciplina com os ofensores, PPC/IPC e Gráficos em lâminas clicáveis." };
function fmdsCfg() {
  const c = fmdsDados().cfg || {}, o = { ...FMDS_CFG_PADRAO };
  for (const k of Object.keys(o)) if (String(c[k] || "").trim()) o[k] = String(c[k]).trim();
  o.etapas = FMDS_LAMINAS.map((x, i) => String(c.etapas?.[i] || "").trim() || x.nome);
  return o;
}
/** Etapas com os nomes da configuração. */
const fmdsEtapas = () => { const n = fmdsCfg().etapas; return FMDS_LAMINAS.map((x, i) => ({ ...x, nome: n[i] })); };
function areaConfigApresentacao() {
  const c = fmdsCfg(), campo = (id, rot, v, ph, dica = "") => `<label class="fm-cfg-campo">${rot}<input id="${id}" value="${esc(v)}" placeholder="${esc(ph)}" maxlength="80">${dica ? `<small class="mudo">${dica}</small>` : ""}</label>`;
  return `<div class="cartao"><h3>Nome da reunião</h3><div class="fm-cfg-grade">
      ${campo("fmcSigla", "Sigla no topo da apresentação", c.sigla, FMDS_CFG_PADRAO.sigla, "Aparece no canto de cima, à esquerda, durante a apresentação.")}
      ${campo("fmcSelo", "Selo do cartão no Início", c.selo, FMDS_CFG_PADRAO.selo, "Texto pequeno colorido acima do título.")}
      ${campo("fmcTitulo", "Título do cartão no Início", c.titulo, FMDS_CFG_PADRAO.titulo)}
      ${campo("fmcDesc", "Frase do cartão no Início", c.desc, FMDS_CFG_PADRAO.desc)}</div></div>
    <div class="cartao"><h3>Nomes das etapas</h3><div class="fm-cfg-grade">
      ${FMDS_LAMINAS.map((x, i) => campo("fmcEt" + i, `${i + 1}. Etapa`, c.etapas[i], x.nome)).join("")}</div>
      <p class="mudo" style="margin:10px 0 0">Os nomes aparecem no cartão do Início e no topo da apresentação. A ordem das etapas não muda.</p></div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="bt-sec" onclick="salvarConfigApresentacao(true)">Voltar ao padrão</button><button class="primario" onclick="salvarConfigApresentacao()">Salvar</button></div>`;
}
function salvarConfigApresentacao(padrao = false) {
  if (padrao && !confirm("Voltar todos os nomes ao padrão?")) return;
  const d = fmdsDados();
  d.cfg = padrao ? {} : { sigla: val("fmcSigla").trim(), selo: val("fmcSelo").trim(), titulo: val("fmcTitulo").trim(), desc: val("fmcDesc").trim(), etapas: FMDS_LAMINAS.map((x, i) => val("fmcEt" + i).trim()) };
  fmdsGravar(d, padrao ? "Nomes voltaram ao padrão." : "Nomes do modo apresentação salvos.").then(() => desenhar());
}
/** Disciplinas da semana que aparecem no Resumo (com algum tipo visível), na ordem da estrutura. */
function fmdsGrupos() {
  const P = semanaDeTrabalho(); if (!P) return { P: null, grupos: [] };
  const guarda = estado.verDisc; estado.verDisc = ""; let g;
  try { g = gruposResumo(P); } finally { estado.verDisc = guarda; }
  return { P, grupos: g.filter(x => [...x.tipos.values()].some(t => tipoVisivelNoResumo(t.tipo))) };
}
/** Lista das lâminas: Segurança, Qualidade, uma por disciplina, Indicadores e Gráficos. */
function fmdsSlides() {
  const { grupos } = fmdsGrupos(), [seg, qual, disc, ind, graf] = fmdsEtapas();
  const discs = grupos.length ? grupos.map((g, n) => ({ ...disc, etapa: 2, g, n, tot: grupos.length, nome: tituloDisc(g.nome) })) : [{ ...disc, etapa: 2 }];
  return [{ ...seg, etapa: 0 }, { ...qual, etapa: 1 }, ...discs, { ...ind, etapa: 3 }, { ...graf, etapa: 4 }];
}
/** Segurança e Qualidade: estados do dia na cruz, contador e tipos de ponto. */
const FMDS_AREAS = {
  seg: { titulo: "Pontos de segurança", sub: "Segurança em primeiro lugar: o que a equipe precisa saber antes de começar o dia",
    cruz: "Cruz de segurança", contador: "dias sem acidente", marco: "Último acidente com afastamento",
    dias: [["ok", "Sem ocorrência", "#0FA968"], ["quase", "Quase acidente / incidente", "#F2A900"], ["acid", "Acidente", "#E5243B"]],
    tipos: [["Alerta", "#E5243B"], ["Atenção", "#F27A00"], ["Boa prática", "#0FA968"], ["Informativo", "#0000FF"]] },
  qual: { titulo: "Pontos de qualidade", sub: "Desvios, liberações e boas práticas da qualidade",
    cruz: "Cruz da qualidade", contador: "dias sem RNC", marco: "Última RNC aberta",
    dias: [["ok", "Sem desvio", "#0FA968"], ["quase", "Desvio tratado em campo", "#F2A900"], ["acid", "RNC aberta", "#E5243B"]],
    tipos: [["RNC", "#E5243B"], ["Desvio", "#F27A00"], ["Inspeção / liberação", "#0000FF"], ["Boa prática", "#0FA968"]] }
};

function fmdsDados() {
  const l = (estado.dados?.cfgObra || []).filter(x => x.chave === CHAVE_FMDS);
  const r = l.reduce((m, x) => !m || String(x.atualizado_em || "") >= String(m.atualizado_em || "") ? x : m, null);
  const d = JSON.parse(JSON.stringify(r?.dados || {}));
  for (const a of ["seg", "qual"]) { d[a] = d[a] || {}; d[a].pontos = Array.isArray(d[a].pontos) ? d[a].pontos : []; d[a].cruz = d[a].cruz || {}; }
  return d;
}
const fmdsPodeEditar = () => typeof ehGerente === "function" && ehGerente();
async function fmdsGravar(d, msg) {
  if (!fmdsPodeEditar()) return aviso("Só o administrador altera os pontos de Segurança e Qualidade.");
  const reg = { id: CHAVE_FMDS + ":" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), chave: CHAVE_FMDS, dados: d, atualizado_em: new Date().toISOString() };
  // Mostra na hora; se o servidor recusar, volta como estava.
  const lista = (estado.dados.cfgObra = estado.dados.cfgObra || []); lista.push(reg); fmdsDesenhar();
  const { error } = await sb.from("config_obra").insert(reg);
  if (error) {
    lista.splice(lista.indexOf(reg), 1); fmdsDesenhar();
    const falta = /config_obra|does not exist|schema cache/i.test(error.message || "");
    return aviso(falta ? "Falta atualizar o banco: rode o arquivo config-obra.sql no SQL Editor do Supabase e depois o multi-empresa.sql de novo." : traduzir(error.message));
  }
  if (msg) aviso(msg);
}

// ------------------------------------------------------------------ Cartão no Início, acima dos Treinamentos (pedido do MARLON, 15/12/2026)
function secaoFMDS() {
  const c = fmdsCfg();
  if (document.body.classList.contains("apresentando") || (typeof podeFerramenta === "function" && !podeFerramenta("programacao"))) return "";
  // Só o botão Iniciar é clicável e tem efeito (pedido do MARLON, 15/12/2026): ao passar o mouse fica rosa, a cor de "Reunião diária".
  return `<section class="ini-fmds"><div class="ini-fmds-card">
      <span class="ini-fmds-txt"><span class="ini-fmds-selo">${esc(c.selo)}</span><b>${esc(c.titulo)}</b>
        <span>${esc(c.desc)}</span></span>
      <span class="ini-fmds-etapas">${fmdsEtapas().map((x, k) => `<span style="--c:${x.cor}"><i>${k + 1}</i>${esc(x.nome)}</span>`).join("")}</span>
      <button class="ini-fmds-bt" onclick="abrirFMDS()" title="Abrir a apresentação da reunião FMDS (começa pela Segurança)">▶ Iniciar</button></div></section>`;
}

// ------------------------------------------------------------------ Abrir, fechar e navegar
function abrirFMDS() {
  // Apresenta a semana que está selecionada na Programação (MARLON, 21/12/2026: "quero que ele apresente a semana
  // escolhida"), de qualquer botão (Programação ou Início). Sem semana escolhida, programacaoAtual() cai na vigente.
  // Dentro da apresentação a semana também troca pela caixa do topo (fmdsSemana).
  programacaoAtual();
  if (document.body.classList.contains("apres-prog")) document.body.classList.remove("apres-prog");
  estado.fmds = { i: 0, ini: Date.now(), iniLam: Date.now(), dir: 1, foco: null, ofDia: "", ofSem: null, mes: {} };
  let el = document.getElementById("fmds");
  if (!el) { el = document.createElement("div"); el.id = "fmds"; document.body.appendChild(el); fmdsToque(el); }
  document.body.classList.add("fmds-on");
  fmdsDesenhar();
  document.documentElement.requestFullscreen?.().catch(() => {});
  clearInterval(fmdsDesenhar.rel); fmdsDesenhar.rel = setInterval(fmdsRelogio, 1000);
}
function fecharFMDS() {
  if (!document.body.classList.contains("fmds-on")) return;
  document.body.classList.remove("fmds-on"); clearInterval(fmdsDesenhar.rel);
  const el = document.getElementById("fmds"); if (el) el.innerHTML = "";
  estado.fmds = null;
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  desenhar();
}
function fmdsIr(i) {
  const F = estado.fmds; if (!F) return;
  i = Math.max(0, Math.min(fmdsSlides().length - 1, i)); if (i === F.i) return;
  F.dir = i > F.i ? 1 : -1; F.i = i; F.foco = null; F.iniLam = Date.now();
  fmdsDesenhar(true);
}
/** Vai para a primeira lâmina da etapa (topo ou teclas 1 a 5). */
function fmdsEtapa(e) { const i = fmdsSlides().findIndex(x => x.etapa === e); if (i >= 0) fmdsIr(i); }
function fmdsRelogio() {
  const F = estado.fmds; if (!F) return;
  const mmss = ms => { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
  const a = document.getElementById("fmdsRel"), b = document.getElementById("fmdsRelLam");
  if (a) a.textContent = mmss(Date.now() - F.ini);
  if (b) b.textContent = mmss(Date.now() - F.iniLam);
}
document.addEventListener("keydown", e => {
  if (!estado.fmds || document.querySelector("dialog[open]")) return;
  if (/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || "")) return;
  if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); fmdsIr(estado.fmds.i + 1); }
  else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); fmdsIr(estado.fmds.i - 1); }
  else if (/^[1-5]$/.test(e.key)) fmdsEtapa(Number(e.key) - 1);
  else if (e.key === "Escape") { if (estado.fmds.foco) { estado.fmds.foco = null; fmdsDesenhar(); } else fecharFMDS(); }
});
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && estado.fmds) fmdsDesenhar(); });
/** Deslizar o dedo para os lados no tablet troca de lâmina. */
function fmdsToque(el) {
  let x0 = null, y0 = 0;
  el.addEventListener("touchstart", e => { if (e.touches.length === 1 && !e.target.closest(".fmds-rola")) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } else x0 = null; }, { passive: true });
  el.addEventListener("touchend", e => {
    if (x0 == null || !estado.fmds) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) fmdsIr(estado.fmds.i + (dx < 0 ? 1 : -1));
  }, { passive: true });
}

// ------------------------------------------------------------------ Moldura: topo com as etapas, lâmina, rodapé
function fmdsDesenhar(animar = false) {
  const F = estado.fmds, el = document.getElementById("fmds"); if (!F || !el) return;
  const S = fmdsSlides(); if (F.i >= S.length) F.i = S.length - 1;
  const L = S[F.i], h = hoje();
  const dataLonga = new Date(h + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
  const p = programacaoAtual();
  const cfg = fmdsCfg(), etapas = fmdsEtapas().map((x, k) => `<button class="fm-etapa ${k === L.etapa ? "atual" : k < L.etapa ? "feita" : ""}" style="--c:${x.cor}" onclick="fmdsEtapa(${k})" title="${k + 1}. ${esc(x.nome)}">
      <span class="fm-etapa-n">${k < L.etapa ? "✓" : k + 1}</span><span class="fm-etapa-t">${esc(x.nome)}${k === 2 && L.etapa === 2 && L.tot ? ` <small>${L.n + 1}/${L.tot}</small>` : ""}</span></button>`).join(`<span class="fm-etapa-liga"></span>`);
  let corpo = "";
  try { corpo = ({ seg: () => fmdsLamArea("seg"), qual: () => fmdsLamArea("qual"), disc: () => fmdsLamDisc(L), ind: fmdsLamInd, graf: fmdsLamGraf })[L.k](); }
  catch (e) { console.error(e); corpo = `<div class="fm-vazio">Não foi possível montar esta lâmina.<br><small>${esc(e.message)}</small></div>`; }
  const rolagem = !animar ? [...el.querySelectorAll(".fmds-rola")].map(x => [x.scrollTop, x.scrollLeft]) : [];
  const num = L.k === "disc" && L.g ? `${String(F.i + 1).padStart(2, "0")}` : String(F.i + 1).padStart(2, "0");
  const titulo = L.k === "disc" ? (L.g ? `Resumo • ${esc(L.nome)}` : "Resumos") : esc(L.nome);
  const icone = L.k === "disc" && L.g ? pprIc(pprIcDisc(L.g.nome)[0]) : pprIc(L.ic);
  const ref = fmdsReferencia(L);
  el.innerHTML = `<div class="fm-palco" style="--tema:${L.cor}">
    <div class="fm-topo">
      <div class="fm-marca"><span class="fm-logo">${esc(cfg.sigla)}</span><span class="fm-data">${esc(dataLonga)}${p ? ` • <select class="fm-sem" onchange="fmdsSemana(this.value)" title="Semana apresentada">${programacoes().map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? "selected" : ""}>${esc(rotuloSemana(x))}</option>`).join("")}</select>` : ""}</span></div>
      <nav class="fm-etapas">${etapas}</nav>
      <div class="fm-dir"><span class="fm-rel" title="Tempo de reunião"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8-6.6 1.4-1.4-1.4-1.4L17.6 6A9 9 0 1 0 21 13a9 9 0 0 0-2-5.6zM12 20a7 7 0 1 1 0-14 7 7 0 0 1 0 14z"/></svg><b id="fmdsRel">00:00</b></span>
        <button class="fm-fechar" onclick="fecharFMDS()" title="Sair do modo apresentação (Esc)" aria-label="Sair">✕</button></div>
    </div>
    <div class="fm-lamina ${animar ? (F.dir > 0 ? "entra-dir" : "entra-esq") : ""}">
      <div class="fm-tit"><span class="fm-num">${num}</span><div><h1>${titulo}</h1><div class="fm-sub" id="fmdsSub"></div></div>
        ${ref}<span class="fm-tit-ic">${icone}</span></div>
      ${corpo}
    </div>
    <div class="fm-rod">
      <button class="fm-nav" onclick="fmdsIr(${F.i - 1})" ${F.i ? "" : "disabled"} aria-label="Lâmina anterior">‹</button>
      <div class="fm-prog">${S.map((x, k) => `<i class="${k <= F.i ? "on" : ""}" style="--c:${x.cor}" onclick="fmdsIr(${k})" title="${esc(x.nome)}"></i>`).join("")}</div>
      <span class="fm-rod-t">Lâmina ${F.i + 1} de ${S.length} • nesta lâmina <b id="fmdsRelLam">00:00</b></span>
      <span class="fm-rod-dica">← → para trocar • 1 a 5 para pular de etapa • Esc para sair</span>
      <button class="fm-nav" onclick="fmdsIr(${F.i + 1})" ${F.i < S.length - 1 ? "" : "disabled"} aria-label="Próxima lâmina">›</button>
    </div></div>`;
  const sub = el.querySelector(".fm-lamina [data-sub]"); if (sub) el.querySelector("#fmdsSub").textContent = sub.dataset.sub;
  // Coluna do dia de referência destacada no Resumo.
  if (L.k === "disc" && F.refCol) el.querySelectorAll(".fm-res-tab th.rs-dia").forEach(th => { if (th.firstElementChild?.textContent.trim() === F.refCol) th.classList.add("fm-ref-th"); });
  if (rolagem.length) el.querySelectorAll(".fmds-rola").forEach((x, k) => { if (rolagem[k]) [x.scrollTop, x.scrollLeft] = rolagem[k]; });
  fmdsRelogio();
}
/**
 * De que dia são as informações da lâmina (pedido do MARLON, 15/12/2026): selo grande no título. Nos Resumos é o dia dos
 * ofensores (padrão: ontem), que também fica destacado na coluna da tabela; nos indicadores, o dia escolhido no painel.
 */
function fmdsReferencia(L) {
  const F = estado.fmds, h = hoje(); F.refCol = null;
  const rel = iso => iso === h ? "hoje" : iso === addDias(h, -1) ? "ontem" : iso === addDias(h, 1) ? "amanhã" : "";
  const pilula = (rot, iso, extra = "") => { const r = rel(iso), d = new Date(iso + "T12:00:00").getDay();
    return `<span class="fm-ref" title="Data das informações desta lâmina"><small>${rot}</small><b>${DIAS[(d + 6) % 7]}, ${dataBR(iso)}</b>${r ? `<em>${r}</em>` : ""}${extra ? `<i>${extra}</i>` : ""}</span>`; };
  if (L.k === "seg" || L.k === "qual") return pilula("Informações de", h);
  const P = programacaoAtual(); if (!P) return "";
  if (L.k === "disc") {
    const d = fmdsDiaOf(P);
    if (d === "") return `<span class="fm-ref"><small>Informações da</small><b>${esc(rotuloSemana(P))}</b><i>ofensores da semana inteira</i></span>`;
    const iso = addDias(P.inicio, d); F.refCol = dataBR(iso).slice(0, 5);
    return pilula("Informações de", iso, `Resumo acumulado até ${dataBR(h < addDias(P.inicio, 6) ? h : addDias(P.inicio, 6)).slice(0, 5)}`);
  }
  if (L.k === "ind") { const d = estado.dia == null ? diaPadrao(P) : estado.dia; return pilula("Dia em análise", addDias(P.inicio, d), "PPC e IPC da semana até hoje"); }
  return `<span class="fm-ref"><small>Semana</small><b>${esc(rotuloSemana(P))}</b></span>`;
}
/** Troca a semana apresentada (vale também para a Programação de baixo); semana ainda não baixada vem e redesenha. */
function fmdsSemana(id) {
  if (!id || id === estado.semana) return;
  estado.semana = id; estado.prog = null; if (estado.fmds) { estado.fmds.ofSem = null; }
  desenhar(); fmdsDesenhar();
}
/** Dados novos chegaram (desenhar() da tela de baixo): redesenha a lâmina aberta sem animação. */
function fmdsAtualizar() { if (estado.fmds) fmdsDesenhar(); }

// ------------------------------------------------------------------ Lâminas 1 e 2: Segurança e Qualidade
function fmdsLamArea(a) {
  const A = FMDS_AREAS[a], D = fmdsDados()[a], F = estado.fmds, adm = fmdsPodeEditar(), h = hoje();
  // Contador: dias desde o último dia vermelho da cruz ou da data informada (a mais recente das duas).
  const vermelhos = Object.entries(D.cruz).filter(([, v]) => v === "acid").map(([k]) => k).sort();
  const ult = [D.marco || "", vermelhos[vermelhos.length - 1] || ""].filter(Boolean).sort().pop() || "";
  const dias = ult ? Math.max(0, Math.round((new Date(h + "T12:00:00") - new Date(ult + "T12:00:00")) / 864e5)) : null;
  const recorde = Math.max(Number(D.recorde) || 0, dias || 0);
  const pontos = D.pontos.filter(x => F.verEnc ? x.status === "encerrado" : x.status !== "encerrado");
  const nEnc = D.pontos.filter(x => x.status === "encerrado").length;
  const ordemT = t => { const i = A.tipos.findIndex(([n]) => n === t); return i < 0 ? 9 : i; };
  pontos.sort((x, y) => ordemT(x.tipo) - ordemT(y.tipo) || String(y.criado || "").localeCompare(String(x.criado || "")));
  const corT = t => (A.tipos.find(([n]) => n === t) || [, "#0000FF"])[1];
  const prazoTxt = x => { if (!x.prazo) return ""; const atr = x.status !== "encerrado" && x.prazo < h; return `<span class="fm-prazo ${atr ? "atrasado" : ""}">${atr ? "Atrasado • " : "Prazo "}${dataBR(x.prazo)}</span>`; };
  const cartao = x => `<button class="fm-ponto ${x.status === "encerrado" ? "enc" : ""}" style="--c:${corT(x.tipo)}" onclick="fmdsFoco('${a}','${esc(x.id)}')">
      <span class="fm-ponto-tipo"><i></i>${esc(x.tipo || "Ponto")}${x.criado === h ? `<em>novo hoje</em>` : ""}</span>
      <b class="fm-ponto-t">${esc(x.titulo || "(sem título)")}</b>
      ${x.texto ? `<span class="fm-ponto-x">${esc(x.texto)}</span>` : ""}
      <span class="fm-ponto-rod">${x.resp ? `<span>👤 ${esc(x.resp)}</span>` : ""}${prazoTxt(x)}</span></button>`;
  const vazio = `<div class="fm-vazio fm-vazio-pontos">${pprIc(a === "seg" ? "escudo" : "ok")}<b>${F.verEnc ? "Nenhum ponto encerrado." : "Nenhum ponto em aberto."}</b>
    ${adm && !F.verEnc ? `<span>Toque em <b>＋ Novo ponto</b> para registrar o que a equipe precisa saber hoje.</span>` : ""}</div>`;
  // Foco: o ponto clicado em destaque, grande, para a equipe ler junto.
  const f = F.foco && F.foco.a === a ? D.pontos.find(x => x.id === F.foco.id) : null;
  const foco = f ? `<div class="fm-foco-veu" onclick="if(event.target===this)fmdsFoco()"><article class="fm-foco" style="--c:${corT(f.tipo)}">
      <span class="fm-ponto-tipo"><i></i>${esc(f.tipo || "Ponto")}</span><h2>${esc(f.titulo || "")}</h2>
      ${f.texto ? `<p>${esc(f.texto).replace(/\n/g, "<br>")}</p>` : ""}
      <div class="fm-foco-info">${f.resp ? `<span><small>Responsável</small>${esc(f.resp)}</span>` : ""}${f.prazo ? `<span><small>Prazo</small>${dataBR(f.prazo)}</span>` : ""}
        ${f.criado ? `<span><small>Registrado em</small>${dataBR(f.criado)}</span>` : ""}<span><small>Situação</small>${f.status === "encerrado" ? "Encerrado" + (f.encerrado ? " em " + dataBR(f.encerrado) : "") : "Em aberto"}</span></div>
      <div class="fm-foco-bt">${adm ? `<button onclick="fmdsPontoDialogo('${a}','${esc(f.id)}')">Editar</button>
        ${f.status === "encerrado" ? `<button onclick="fmdsEncerrar('${a}','${esc(f.id)}',false)">Reabrir</button>` : `<button class="fm-bt-ok" onclick="fmdsEncerrar('${a}','${esc(f.id)}',true)">✓ Encerrar ponto</button>`}
        <button class="fm-bt-perigo" onclick="fmdsExcluir('${a}','${esc(f.id)}')">Excluir</button>` : ""}
        <button class="fm-bt-pri" onclick="fmdsFoco()">Voltar</button></div></article></div>` : "";
  return `<div class="fm-area" data-sub="${esc(A.sub)}">
    <section class="fm-painel fm-cruz-p">
      <button class="fm-contador" ${adm ? `onclick="fmdsMarcoDialogo('${a}')" title="Definir ${esc(A.marco.toLowerCase())} e o recorde"` : "disabled"}>
        <span class="fm-cont-n">${dias == null ? "—" : dias}</span><span class="fm-cont-t">${A.contador}</span>
        <span class="fm-cont-r">${recorde ? `Recorde: ${recorde} dias` : adm ? "Toque para informar a data" : ""}</span></button>
      ${fmdsCruz(a, A, D)}
    </section>
    <section class="fm-painel fm-pontos-p">
      <div class="fm-pontos-cab"><h2>${A.titulo}</h2><span class="fm-n">${pontos.length}</span><span class="espaco" style="flex:1"></span>
        <button class="fm-chip ${F.verEnc ? "" : "sel"}" onclick="estado.fmds.verEnc=false;fmdsDesenhar()">Em aberto</button>
        <button class="fm-chip ${F.verEnc ? "sel" : ""}" onclick="estado.fmds.verEnc=true;fmdsDesenhar()">Encerrados${nEnc ? ` (${nEnc})` : ""}</button>
        ${adm ? `<button class="fm-bt-pri" onclick="fmdsPontoDialogo('${a}')">＋ Novo ponto</button>` : ""}</div>
      <div class="fm-pontos fmds-rola">${pontos.length ? pontos.map(cartao).join("") : vazio}</div>
    </section>${foco}</div>`;
}
/** Cruz do mês no formato clássico do FMDS: 31 dias num desenho de cruz (3 colunas no meio, braços de 7). */
function fmdsCruz(a, A, D) {
  const F = estado.fmds, h = hoje(), mes = F.mes[a] || h.slice(0, 7), adm = fmdsPodeEditar();
  const [ano, m] = mes.split("-").map(Number), nDias = new Date(ano, m, 0).getDate();
  const nomeMes = new Date(ano, m - 1, 15).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const celulas = []; // [linha, coluna] de cada dia, em ordem
  for (let r = 1; r <= 7; r++) for (let c = 1; c <= 7; c++) if ((c >= 3 && c <= 5) || (r >= 3 && r <= 5)) celulas.push([r, c]);
  const cor = Object.fromEntries(A.dias.map(([k, , c]) => [k, c]));
  const cont = { ok: 0, quase: 0, acid: 0 };
  const dias = celulas.slice(0, nDias).map(([r, c], i) => {
    const iso = `${mes}-${String(i + 1).padStart(2, "0")}`, v = D.cruz[iso] || "", fut = iso > h;
    if (v) cont[v]++;
    const tit = (A.dias.find(([k]) => k === v) || [, "Sem registro"])[1];
    return `<button class="fm-dia ${v ? "marcado" : ""} ${fut ? "futuro" : ""} ${iso === h ? "hoje" : ""}" style="grid-area:${r}/${c};${v ? `--d:${cor[v]}` : ""}"
      ${adm && !fut ? `onclick="fmdsMarcarDia('${a}','${iso}')"` : "disabled"} title="${dataBR(iso)} • ${esc(tit)}${adm && !fut ? " (toque para trocar)" : ""}">${i + 1}</button>`;
  }).join("");
  const navMes = d => { const x = new Date(ano, m - 1 + d, 15); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`; };
  return `<div class="fm-cruz-cab"><button class="fm-seta" onclick="estado.fmds.mes.${a}='${navMes(-1)}';fmdsDesenhar()" aria-label="Mês anterior">‹</button>
      <b>${A.cruz} • ${esc(nomeMes)}</b>
      <button class="fm-seta" onclick="estado.fmds.mes.${a}='${navMes(1)}';fmdsDesenhar()" ${navMes(1) > h.slice(0, 7) ? "disabled" : ""} aria-label="Próximo mês">›</button></div>
    <div class="fm-cruz">${dias}</div>
    <div class="fm-cruz-leg">${A.dias.map(([k, t, c]) => `<span><i style="background:${c}"></i>${t}<b>${cont[k]}</b></span>`).join("")}</div>
    ${adm ? `<div class="fm-cruz-dica">Toque no dia para marcar: sem registro → ${A.dias.map(([, t]) => t.toLowerCase()).join(" → ")}.</div>` : ""}`;
}
function fmdsMarcarDia(a, iso) {
  const d = fmdsDados(), ordem = ["", ...FMDS_AREAS[a].dias.map(([k]) => k)], v = d[a].cruz[iso] || "";
  const n = ordem[(ordem.indexOf(v) + 1) % ordem.length];
  if (n) d[a].cruz[iso] = n; else delete d[a].cruz[iso];
  fmdsGravar(d);
}
function fmdsFoco(a, id) { estado.fmds.foco = a ? { a, id } : null; fmdsDesenhar(); }
function fmdsPontoDialogo(a, id) {
  const A = FMDS_AREAS[a], d = fmdsDados(), x = id ? d[a].pontos.find(p => p.id === id) : null;
  dialogo(`${x ? "Editar" : "Novo"} ponto de ${a === "seg" ? "segurança" : "qualidade"}`, `<div class="fm-form">
    <label>Tipo<select id="fmTipo">${A.tipos.map(([t]) => `<option ${x?.tipo === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
    <label>Título<input id="fmTit" maxlength="120" value="${esc(x?.titulo || "")}" placeholder="Ex.: Içamento na fila C — isolar a área"></label>
    <label>Descrição<textarea id="fmTxt" rows="4" placeholder="O que aconteceu ou o que a equipe precisa fazer">${esc(x?.texto || "")}</textarea></label>
    <div class="fm-form-2"><label>Responsável<input id="fmResp" value="${esc(x?.resp || "")}"></label><label>Prazo<input id="fmPrazo" type="date" value="${esc(x?.prazo || "")}"></label></div></div>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const tit = val("fmTit").trim(); if (!tit) { aviso("Escreva o título do ponto."); return false; }
      const dd = fmdsDados(), l = dd[a].pontos, novo = { tipo: val("fmTipo"), titulo: tit, texto: val("fmTxt").trim(), resp: val("fmResp").trim(), prazo: val("fmPrazo") };
      const i = id ? l.findIndex(p => p.id === id) : -1;
      if (i >= 0) l[i] = { ...l[i], ...novo }; else l.push({ id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), criado: hoje(), status: "aberto", ...novo });
      fmdsGravar(dd, i >= 0 ? "Ponto atualizado." : "Ponto registrado.");
    } }]);
}
function fmdsEncerrar(a, id, sim) {
  const d = fmdsDados(), x = d[a].pontos.find(p => p.id === id); if (!x) return;
  x.status = sim ? "encerrado" : "aberto"; x.encerrado = sim ? hoje() : "";
  estado.fmds.foco = null; fmdsGravar(d, sim ? "Ponto encerrado." : "Ponto reaberto.");
}
function fmdsExcluir(a, id) {
  if (!confirm("Excluir este ponto? Ele some da reunião.")) return;
  const d = fmdsDados(); d[a].pontos = d[a].pontos.filter(p => p.id !== id);
  estado.fmds.foco = null; fmdsGravar(d, "Ponto excluído.");
}
function fmdsMarcoDialogo(a) {
  const A = FMDS_AREAS[a], d = fmdsDados()[a];
  dialogo(`Contador de ${A.contador}`, `<div class="fm-form"><p class="mudo" style="margin-top:0">O contador conta os dias desde esta data ou desde o último dia vermelho da ${A.cruz.toLowerCase()} (o mais recente).</p>
    <label>${A.marco} (ou início da contagem)<input id="fmMarco" type="date" value="${esc(d.marco || "")}" max="${hoje()}"></label>
    <label>Recorde (dias)<input id="fmRec" type="number" min="0" step="1" value="${esc(d.recorde || "")}"></label></div>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const dd = fmdsDados(); dd[a].marco = val("fmMarco"); dd[a].recorde = Math.max(0, Math.round(Number(val("fmRec")) || 0));
      fmdsGravar(dd, "Contador atualizado.");
    } }]);
}


// ------------------------------------------------------------------ Resumos: uma lâmina por disciplina, com os ofensores do dia anterior
/** Dia dos ofensores: o escolhido na lâmina ou, por padrão, ontem (a reunião trata o dia anterior); fora da semana, o 1º dia. */
function fmdsDiaOf(P) {
  const F = estado.fmds;
  if (F.ofSem !== P.id) { F.ofSem = P.id; const d = [0, 1, 2, 3, 4, 5, 6].find(k => addDias(P.inicio, k) === addDias(hoje(), -1)); F.ofDia = d == null ? (hoje() > addDias(P.inicio, 6) ? 5 : 0) : d; }
  return F.ofDia;
}
function fmdsLamDisc(L) {
  const P = semanaDeTrabalho();
  if (!P) return fmdsSemSemana();
  if (!L.g) return `<div class="fm-vazio" data-sub="Resumo da programação">Nenhuma disciplina com resumo visível nesta semana.</div>`;
  const F = estado.fmds, g = L.g, iso = d => addDias(P.inicio, d), dia = fmdsDiaOf(P);
  // Resumo da disciplina: a mesma tabela da aba Resumo, filtrada nela e sempre aberta.
  const gv = estado.verDisc; estado.verDisc = String(g.b); estado.prImprimindo = true; let tabela;
  try { tabela = tabelaProgReal(P); } finally { estado.verDisc = gv; estado.prImprimindo = false; }
  // Ofensores (pendências) da disciplina no dia escolhido.
  const p = programacaoAtual(), ids = new Set(g.ativ.map(a => a.id));
  const todas = p && !semanaParcial(p) ? pendenciasParaPareto(p, filtrarLinhas(p)).filter(x => ids.has(x.a.id)) : [];
  const lista = todas.filter(x => dia === "" || x.dia === Number(dia)).sort((a, b) => (a.st === "RESOLVIDA") - (b.st === "RESOLVIDA") || a.dia - b.dia);
  estado.ofLista = lista.map(x => ({ id: x.a.id, atividade: x.a.atividade, dia: x.dia, t: (pendDoDia(x.a, x.dia, iso(x.dia)) || {}).t || "", causa: x.causa !== SEM_CAUSA ? x.causa : "", sem: p.id }));
  const corSt = s => (COR_ST_PEND.find(([n]) => n === s) || [, "#808080"])[1], corC = c => c !== SEM_CAUSA && typeof corCausa === "function" ? corCausa(c) : "#8A8FA3";
  const cartoes = lista.map((x, k) => `<button class="fm-pend" onclick="dialogoPendenciaOfensor(${k})" title="Toque para tratar a pendência">
      <span class="fm-pend-top"><span class="fm-pend-dia">${DIAS[x.dia]} ${dataBR(iso(x.dia)).slice(0, 5)}</span>
        <span class="fm-pend-st" style="--s:${corSt(x.st)}">${esc(x.st.charAt(0) + x.st.slice(1).toLowerCase())}</span></span>
      <b>${esc(x.a.atividade || x.a.tipo || "Atividade")}</b>
      <span class="fm-pend-txt">${x.causa !== SEM_CAUSA ? `<span class="fm-causa" style="--k:${corC(x.causa)}">${esc(x.causa)}</span>` : ""}${esc(x.texto || "")}</span>
      ${x.resp || x.data ? `<span class="fm-pend-resp">${x.resp ? "👤 " + esc(x.resp) : ""}${x.data ? ` • até ${dataBR(x.data)}` : ""}</span>` : ""}</button>`).join("");
  const nDia = d => todas.filter(x => x.dia === d).length;
  const usaDom = todas.some(x => x.dia === 6) || g.ativ.some(a => Number(a.prog?.[6]) || Number(a.real?.[6]));
  const chips = (usaDom ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5]).map(d => `<button class="fm-chip ${String(d) === String(dia) ? "sel" : ""} ${iso(d) > hoje() ? "fm-chip-fut" : ""}" onclick="estado.fmds.ofDia=${d};fmdsDesenhar()">${DIAS[d]} ${dataBR(iso(d)).slice(0, 5)}${nDia(d) ? ` <b>${nDia(d)}</b>` : ""}</button>`).join("")
    + `<button class="fm-chip ${dia === "" ? "sel" : ""}" onclick="estado.fmds.ofDia='';fmdsDesenhar()">Semana <b>${todas.length}</b></button>`;
  const quando = dia === "" ? "da semana" : `de ${DIAS[dia]} ${dataBR(iso(dia))}${iso(dia) === addDias(hoje(), -1) ? " (ontem)" : iso(dia) === hoje() ? " (hoje)" : ""}`;
  return `<div class="fm-disc-l" data-sub="${esc(rotuloSemana(P))} • ${g.natv} atividade(s) • disciplina ${L.n + 1} de ${L.tot}">
    <section class="fm-painel fm-res"><div class="fm-res-tab fmds-rola">${tabela}</div></section>
    <section class="fm-painel fm-of-d"><div class="fm-pontos-cab"><h2>Ofensores ${quando}</h2><span class="fm-n">${lista.length}</span><span class="espaco" style="flex:1"></span><div class="fm-filtros">${chips}</div></div>
      <div class="fm-pends fmds-rola">${cartoes || `<div class="fm-vazio fm-vazio-pontos">${pprIc("ok", "verde")}<b>Nenhuma pendência ${quando} nesta disciplina.</b></div>`}</div></section></div>`;
}
function fmdsSemSemana() {
  return semanaAbertaCarregando() ? `<div class="fm-vazio" data-sub="Carregando">Carregando a programação da semana…</div>`
    : `<div class="fm-vazio" data-sub="Sem programação">Nenhuma programação semanal para mostrar.</div>`;
}

// ------------------------------------------------------------------ PPC, IPC e Prog. x Real / Gráficos: os mesmos da Programação
function fmdsDashBase() {
  const p = programacaoAtual(); if (!p || semanaParcial(p)) { if (p) garantirSemanas([p.id]); return null; }
  if (estado.dia == null || estado.diaSemana !== p.id) { estado.dia = diaPadrao(p); estado.diaSemana = p.id; }
  const gd = estado.dashDisc; estado.dashDisc = "";
  return { p, linhas: filtrarLinhas(p), dia: estado.dia, volta: () => { estado.dashDisc = gd; } };
}
function fmdsLamInd() {
  const b = fmdsDashBase(); if (!b) return fmdsSemSemana();
  let html; try { html = `<div class="kpis">${kpisProg(b.p, b.linhas, b.dia)}</div>${painelProgReal(b.p, b.linhas, b.dia)}`; } finally { b.volta(); }
  return `<div class="fm-dash fmds-rola" data-sub="${esc(rotuloSemana(b.p))} • ${DIAS[b.dia]} ${dataBR(addDias(b.p.inicio, b.dia))}">${html}</div>`;
}
function fmdsLamGraf() {
  const b = fmdsDashBase(); if (!b) return fmdsSemSemana();
  if (typeof historicoCompleto === "function" && !historicoCompleto()) garantirHistorico(); // histórico do PPC/IPC e Paretos
  const lado = (...h) => { const v = h.filter(Boolean); return v.length ? `<div class="dash-lado">${v.join("")}</div>` : ""; };
  let html; try { html = lado(curvasS(b.p, b.linhas, "geral"), cartaoHistorico(b.p)) + lado(cartaoOfensores(b.p), cartaoParetoPendencias(b.p)) + curvasS(b.p, b.linhas, "disc"); } finally { b.volta(); }
  return `<div class="fm-dash fmds-rola" data-sub="Curva da semana, histórico do PPC e do IPC, Paretos e curvas por disciplina • ${esc(rotuloSemana(b.p))}">${html}</div>`;
}
