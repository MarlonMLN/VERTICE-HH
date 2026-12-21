// ------------------------------------------------------------------ Estilo Primavera P6 (pedido do MARLON, 16/12/2026)
/**
 * O VÉRTICE ganha o visual do modelo "estilo P6" (imagens em /mnt/project-files/estilo-p6/): faixa escura no topo com as
 * abas, área cinza com janelas brancas, botões retos, grades compactas e barra de status no rodapé. Por enquanto vale
 * SÓ na conta do administrador (papel admin); as outras contas seguem com o visual de hoje.
 * A barra lateral continua a do VÉRTICE (recolhível, com submenus); só os ícones das ferramentas viram os do modelo P6.
 * O CSS fica em nucleo/tema-p6.css, todo dentro de body.tema-p6.
 */
const ICONES_P6 = {
  inicio: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  programacao: '<rect x="3" y="4" width="18" height="17" rx="1"/><path d="M3 9h18M8 2v4M16 2v4M7 13h4M7 17h7"/>',
  wla: '<path d="M3 6h7M6 11h9M10 16h10M3 21h18"/><path d="M3 3v18"/>',
  cronograma: '<path d="M4 5h8M7 10h10M11 15h9"/><path d="M12 5l-5 5M17 10l-6 5"/>',
  salaguerra: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  compromissos: '<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15" r="2"/>',
  suprimentos: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  mapaefetivo: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M15 14c3 0 6 2 6 5"/>',
  medicao: '<path d="M4 20L20 4M7 17l2 2M10 14l2 2M13 11l2 2M16 8l2 2"/>',
  takeoff: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 12h8M8 16h8"/>',
  quantidades: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 12h8M8 16h8"/>',
  indices: '<path d="M3 20h18"/><path d="M6 16l4-5 3 3 5-7"/>',
  memoria: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M9 8h6M9 12h6"/>',
  relatorios: '<path d="M6 3h12v18H6z"/><path d="M9 15v3M12 11v7M15 8v10"/>',
  materiais: '<rect x="3" y="7" width="18" height="13" rx="1"/><path d="M8 7V4h8v3M3 12h18"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'
};
const svgP6 = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
/** Só a conta do administrador usa o estilo P6 por enquanto. */
const temaP6Ativo = () => estado.perfil?.papel === "admin";
let iconesAntesP6 = null;
function aplicarTemaP6() {
  const on = temaP6Ativo();
  document.body.classList.toggle("tema-p6", on);
  if (on && !iconesAntesP6) {
    iconesAntesP6 = { ferr: { ...ICONES_FERR }, config: ICONES.config };
    Object.entries(ICONES_P6).forEach(([k, d]) => { if (k !== "config") ICONES_FERR[k] = svgP6(d); });
    ICONES.config = svgP6(ICONES_P6.config);
  } else if (!on && iconesAntesP6) {
    Object.assign(ICONES_FERR, iconesAntesP6.ferr); ICONES.config = iconesAntesP6.config; iconesAntesP6 = null;
  }
  barraStatusP6(on);
  // A grade da Semanal volta a ser a de antes (pedido do MARLON, 17/12/2026): as colunas que o estilo P6 escondeu na 1ª vez
  // (Índice, Ponderação, HH, Alterado por, Supervisor) aparecem de novo, uma vez só; depois vale o que ele escolher em Exibir.
  try {
    if (on && typeof colsOcultas !== "undefined" && localStorage.getItem("vertice_cols_p6") && !localStorage.getItem("vertice_cols_p6_volta")) {
      ["ÍNDICE", "PONDERAÇÃO DO ÍNDICE", "HH PROG.", "ALTERADO POR", "SUPERVISOR"].forEach(c => colsOcultas.delete(c));
      localStorage.setItem("vertice_cols_ocultas", JSON.stringify([...colsOcultas])); localStorage.setItem("vertice_cols_p6_volta", "1");
    }
  } catch (e) {}
}
/** Barra de status no rodapé, como a do P6: obra, semana atual, data de corte (hoje) e a conta. */
function barraStatusP6(on) {
  let b = document.getElementById("barraP6");
  if (!on) { b?.remove(); return; }
  if (!b) { b = document.createElement("div"); b.id = "barraP6"; document.body.appendChild(b); }
  const d = new Date(), seg = new Date(d); seg.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const dom = new Date(seg); dom.setDate(seg.getDate() + 6);
  const t = new Date(Date.UTC(seg.getFullYear(), seg.getMonth(), seg.getDate() + 3)), a = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const sem = 1 + Math.round(((t - a) / 864e5 - 3 + ((a.getUTCDay() + 6) % 7)) / 7);
  const dm = x => x.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const obra = estado.obra?.nome || "—";
  const ferr = estado.ferramenta === "inicio" ? "Início" : (typeof ferramentaAtual === "function" && ferramentaAtual()?.nome) || "";
  b.innerHTML = `<span>Obra: <b>${esc(obra)}</b></span><span>Semana: <b>S${String(sem).padStart(2, "0")} · ${dm(seg)} a ${dm(dom)}/${dom.getFullYear()}</b></span>`
    + `<span>Data de corte: <b>${d.toLocaleDateString("pt-BR")}</b></span>${ferr ? `<span>Ferramenta: <b>${esc(ferr)}</b></span>` : ""}`
    + `<span>Conta: <b>${esc(estado.perfil?.nome || estado.perfil?.email || "")}</b> · Administrador</span><span><i></i>Conectado</span>`;
}
// Liga o tema a cada desenho da barra lateral (login, troca de conta, troca de ferramenta).
const desenharLateralSemP6 = desenharLateral;
desenharLateral = function () { aplicarTemaP6(); return desenharLateralSemP6.apply(this, arguments); };
// As grades que cabem na janela descontam a barra de status do rodapé.
const ajustarGradesSemP6 = ajustarGrades;
ajustarGrades = function () {
  const r = ajustarGradesSemP6.apply(this, arguments);
  if (document.body.classList.contains("tema-p6") && window.innerWidth > 899)
    document.querySelectorAll("#conteudo [style*='max-height']").forEach(el => { const h = parseInt(el.style.maxHeight, 10); if (h > 264) el.style.maxHeight = (h - 24) + "px"; });
  return r;
};

// ------------------------------------------------------------------ Telas no modelo aprovado (pedido do MARLON, 16/12/2026)
/*
 * O MARLON comparou o modelo de teste com a tela real e pediu o mesmo estilo. Cada tela fica, de cima para baixo:
 * 1) barra de título escura do VÉRTICE (logo, obra e conta); 2) barra de ferramentas com botões pequenos (ícones de Início,
 * desfazer/refazer e zoom, depois os botões da tela); 3) faixa escura da janela com o nome da tela; 4) faixa cinza de abas
 * com a aba atual branca; 5) a grade compacta; 6) na Programação semanal, o painel de detalhes da linha selecionada
 * (Geral, Avanço da semana, Pendências, Observações); 7) a barra de status. Só na conta do administrador.
 */
const ICO_P6 = {
  inicio: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  voltar: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
  avancar: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
  zmais: '<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20M7 10h6M10 7v6"/>',
  zmenos: '<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20M7 10h6"/>',
  janela: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18"/>'
};
const icoP6 = (k, w = 16) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO_P6[k] || k}</svg>`;

/** Barra de título do topo: logo V, VÉRTICE, "Planejamento e Controle de Obra — obra" e a conta à direita. */
function tituloP6(on) {
  const topo = document.getElementById("topoFixo"); if (!topo) return;
  let t = document.getElementById("tituloP6");
  if (!on) { t?.remove(); return; }
  if (!t) { t = document.createElement("div"); t.id = "tituloP6"; topo.prepend(t); }
  const obra = estado.obra?.nome ? " — " + estado.obra.nome : "";
  t.innerHTML = `<button class="p6-logo" onclick="irInicio()" title="Início">V</button><b>VÉRTICE${MARCA_SUFIXO}</b><span class="p6-tit-sub">Planejamento e Controle de Obra${esc(obra)}</span>`
    + `<span class="p6-tit-conta">${esc(estado.perfil?.nome || estado.perfil?.email || "")} · Administrador</span>`;
}

/** Botões de ícone da barra de ferramentas, conforme a tela (lado esquerdo). A casinha do Início saiu de todas as
 *  ferramentas (pedido do MARLON, 20/12/2026: repetia o Início da barra lateral e o logo V do topo). */
function botoesIconeP6() {
  const b = (k, tit, acao, off) => `<button class="p6-ico" title="${tit}" onclick="${acao}" ${off ? "disabled" : ""}>${icoP6(k)}</button>`;
  let h = "";
  const prog = estado.ferramenta === "programacao" && estado.aba === "programacao" && (estado.sub || "semanal") === "semanal";
  if (prog && typeof baixarExcel === "function") h += b('<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 11l5 6M13 11l-5 6"/>', "Programação em Excel", "baixarExcel()") + b('<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 17v-5h2a1.5 1.5 0 010 3H8"/>', "Programação em PDF", "baixarPdf()")
    + (typeof pdfProgReal === "function" ? b('<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 18v-3M11 18v-6M14 18v-4"/>', "Resumo em PDF", "pdfProgReal()") : "");
  // Só o ícone de apresentação (o botão "Apresentação" com texto saiu, pedido do MARLON, 20/12/2026), em todas as abas da Programação.
  if (estado.ferramenta === "programacao" && estado.aba === "programacao" && typeof abrirFMDS === "function") h += b('<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M12 16v4M8 20h8"/>', "Modo apresentação (FMDS)", "abrirFMDS()");
  return h ? h + `<i class="p6-sep"></i>` : "";
}
/** Desfazer, refazer e zoom ficam no lado direito da barra (pedido do MARLON, 20/12/2026). */
function botoesDireitaP6() {
  const b = (k, tit, acao, off) => `<button class="p6-ico" title="${tit}" onclick="${acao}" ${off ? "disabled" : ""}>${icoP6(k)}</button>`;
  const prog = estado.ferramenta === "programacao" && estado.aba === "programacao" && (estado.sub || "semanal") === "semanal";
  const partes = [];
  if (prog && typeof podePassos === "function" && !(typeof leituraTecnico === "function" && leituraTecnico(estado.prog))) { const p = podePassos(); partes.push(b("voltar", "Desfazer (Ctrl+Z)", "desfazer(-1)", !p.voltar) + b("avancar", "Refazer (Ctrl+Y)", "desfazer(1)", !p.avancar)); }
  // Zoom só aqui em cima (o − 100% + de baixo saiu, pedido do MARLON, 17/12/2026).
  const fz = prog ? ["mudarZoomProg", typeof zoomProg === "function" ? zoomProg() : 1]
    : ["wla", "wlainterf"].includes(estado.aba) ? ["mudarZoomWla", typeof zoomWla === "function" ? zoomWla() : null]
    : estado.aba === "sgacoes" ? ["mudarZoomSg", typeof zoomSg === "function" ? zoomSg() : null] : null;
  if (fz && typeof window[fz[0]] === "function") partes.push(b("zmenos", "Diminuir o zoom", fz[0] + "(-1)")
    + `<button class="p6-ico p6-zpct" title="Voltar a 100%" onclick="${fz[0]}(0)">${fz[1] ? Math.round(fz[1] * 100) + "%" : "100%"}</button>` + b("zmais", "Aumentar o zoom", fz[0] + "(1)"));
  return partes.join(`<i class="p6-sep"></i>`);
}

/** Monta a barra de ferramentas e a faixa da janela dentro do #cab com o que a tela desenhou. */
function montarJanelaP6() {
  const cab = document.getElementById("cab"), c = document.getElementById("conteudo");
  if (!cab || !c || estado.ferramenta === "inicio") return;
  let titulo = "", sub = "", acoes = [];
  const barra = c.querySelector(".barra-sem");
  if (barra) {
    // Programação semanal, Resumo e Prog. de materiais: o topo da tela vem dentro do conteúdo.
    const h = barra.querySelector(".tit-sem"); titulo = h ? h.textContent : ""; h?.remove();
    const sem = barra.querySelector(".pilula-sem .pil-txt")?.textContent.replace("▾", "").trim(), disc = barra.querySelector(".pil-disc select");
    sub = esc([sem, disc ? (disc.value ? disc.selectedOptions[0]?.textContent : "Todas as disciplinas") : ""].filter(Boolean).join(" · "));
    // Semana, Disciplina e avisos vão para a faixa de layout embaixo das abas, como no modelo.
    const ly = document.createElement("div"); ly.className = "p6-layout";
    const nomeLy = estado.aba === "materiais" ? "Materiais — PROG./REAL. por dia" : (estado.sub || "semanal") === "resumo" ? "Resumo — N1 e tipos por dia" : "Semanal — PROG./REAL. por dia";
    ly.innerHTML = `<span>Layout: <b>${nomeLy}</b></span>`;
    const pil = barra.querySelector(".pilula-sem:not(.pil-disc)"), dsc = barra.querySelector(".pil-disc"), av = barra.querySelector(".avisos-sem");
    if (pil) { const s = document.createElement("span"); s.className = "p6-ly-campo"; s.append("Semana: ", pil); ly.appendChild(s); }
    if (dsc) ly.appendChild(dsc);
    const esp = document.createElement("span"); esp.className = "espaco"; ly.appendChild(esp);
    if (av) ly.appendChild(av);
    const tela = barra.parentElement; barra.remove(); tela.prepend(ly);
    acoes = [...barra.childNodes].filter(n => !(n.classList && n.classList.contains("espaco")));
  } else {
    const app = cab.querySelector(".cab-app"); if (!app && !document.getElementById("abasTopo")?.innerHTML) { cab.innerHTML = ""; }
    if (app) {
      titulo = app.querySelector(".cab-txt h2")?.textContent || ""; sub = app.querySelector(".cab-sub")?.innerHTML || "";
      const a = app.querySelector(".cab-acoes"); acoes = a ? [...a.childNodes] : [];
    }
  }
  const k = ferramentaDaTela(estado.aba), f = (typeof ferramentaAtual === "function" && ferramentaAtual()) || null;
  if (!titulo) titulo = f?.nome || "";
  const ferr = document.createElement("div"); ferr.className = "p6-ferr"; ferr.innerHTML = botoesIconeP6();
  const grupo = document.createElement("div"); grupo.className = "p6-acoes"; acoes.forEach(n => grupo.appendChild(n)); ferr.appendChild(grupo);
  const dir = botoesDireitaP6(); if (dir) { const d = document.createElement("div"); d.className = "p6-dir"; d.innerHTML = `<i class="p6-sep"></i>` + dir; ferr.appendChild(d); }
  const jan = document.createElement("div"); jan.className = "p6-janela";
  jan.innerHTML = `<span class="p6-jan-ico">${ICONES_FERR[k] || icoP6("janela")}</span><b>${esc(titulo)}</b>${sub ? `<span class="p6-jan-sub">· ${sub}</span>` : ""}<span class="espaco"></span><button class="p6-jan-x" title="Fechar (volta ao Início)" onclick="irInicio()">✕</button>`;
  cab.replaceChildren(ferr, jan);
}

/** Painel de detalhes embaixo da Programação semanal: dados da linha selecionada, como no P6. */
// Pedido do MARLON (17/12/2026): clicar numa atividade abre a EDIÇÃO dela aqui embaixo (sem a janela por cima).
const ABAS_DET_P6 = [["editar", "Editar atividade"], ["avanco", "Avanço da semana"], ["pend", "Pendências"]];
let edP6 = null; // formulário de edição aberto no painel: { i, botoes, sujo, el }
function painelDetalhesP6() {
  const grade = document.querySelector("#conteudo .tela-prog .grade-prog"), P = estado.prog;
  document.getElementById("detP6")?.remove(); document.getElementById("p6EdIcos")?.remove();
  if (!grade || !P || !document.querySelector("#conteudo table.prog.sem2")) return;
  const rows = [...document.querySelectorAll("#conteudo table.prog.sem2 tr.atv[data-i], #conteudo table.prog.sem2 tr.res[data-i]")];
  if (!rows.length) return;
  let i = estado.selP6;
  if (i == null || !rows.some(r => +r.dataset.i === i)) i = estado.selP6 = +(rows.find(r => r.classList.contains("atv")) || rows[0]).dataset.i;
  const ehRes = P.linhas[i]?.t === "r";
  if (estado._pendDiaDe !== i) { estado._pendDiaDe = i; if (!estado._pendDiaFixo) estado.pendDiaP6 = null; } estado._pendDiaFixo = false;
  if (ehRes) estado.abaDetP6 = "resumo"; else if (estado.abaDetP6 === "resumo") estado.abaDetP6 = "editar";
  rows.forEach(r => r.classList.toggle("p6-sel", +r.dataset.i === i));
  const fechado = localStorage.getItem("vertice_p6_det") === "0";
  // A tela redesenhou (salvamento automático, atualização) com o formulário mexido: devolve o mesmo formulário, sem perder o que foi digitado.
  if (edP6?.sujo && edP6.i === i && edP6.el && (edP6.aba || "editar") === (estado.abaDetP6 || "editar") && !fechado) {
    (document.querySelector("#conteudo .tela-prog .prog-rodape") || grade).after(edP6.el); iconesEdicaoP6(edP6.el.querySelector(".p6-det-corpo")); return;
  }
  const d = document.createElement("div"); d.id = "detP6"; d.className = "p6-det" + (fechado ? " fechado" : "");
  d.innerHTML = conteudoDetP6(P, i, fechado);
  (document.querySelector("#conteudo .tela-prog .prog-rodape") || grade).after(d);
  if ((estado.abaDetP6 || "editar") === "editar" && !fechado) {
    // A grade aparece primeiro; o formulário de edição monta logo depois (com muitas semanas na memória ele pesava na abertura).
    const corpo = d.querySelector(".p6-det-corpo"); if (corpo) corpo.innerHTML = `<span class="p6-vazio">Abrindo a atividade…</span>`;
    requestAnimationFrame(() => setTimeout(() => { if (d.isConnected && estado.selP6 === i) { montarEdicaoP6(d, i); ajustarGrades(); } }, 0));
  } else if (estado.abaDetP6 === "pend" && !fechado) montarPendP6(d, i);
  else if (estado.abaDetP6 === "resumo" && !fechado) montarResumoP6(d, i);
}

// ---- Pendências do dia e tarefas resumo editadas no painel de baixo (pedido do MARLON, 17/12/2026)
let capturandoP6 = false;
/** Roda a função que abriria uma janela e devolve o conteúdo dela (título, campos e botões) sem abrir nada. */
function capturarDialogoP6(fn) {
  const orig = dialogo; let cap = null; capturandoP6 = true;
  dialogo = (titulo, html, botoes) => { cap = { titulo, html, botoes }; };
  try { fn(); } finally { dialogo = orig; capturandoP6 = false; }
  return cap;
}
/** Põe o formulário capturado no lugar [alvo] do painel; Salvar/Apagar/Desfazer viram ícones na barra de cima. */
function formNoPainelP6(d, alvo, cap, aba, i, msg) {
  const bts = cap.botoes.filter(b => b.texto !== "Cancelar" && b.texto !== "Fechar");
  alvo.innerHTML = `<div class="p6-form-cap p6-cap-${aba}">${cap.html}</div><div class="p6-edit-bts">${bts.map((b, k) => `<button type="button" class="${b.classe || ""}" data-k="${k}">${b.texto}</button>`).join("")}<button type="button" data-desf="1">Desfazer alterações</button></div>`;
  edP6 = { i, sujo: false, el: d, aba };
  alvo.addEventListener("input", () => { if (edP6) edP6.sujo = true; });
  alvo.addEventListener("click", e => { if (e.target.closest(".chip, .dia-pend") && edP6) edP6.sujo = true; });
  alvo.querySelectorAll(".p6-edit-bts button").forEach(el => el.onclick = () => {
    if (el.dataset.desf) { edP6 = null; painelDetalhesP6(); return; }
    const b = bts[el.dataset.k]; const r = b.acao ? b.acao() : undefined;
    if (r !== false) { edP6 = null; painelDetalhesP6(); ajustarGrades(); if (msg) aviso(msg); }
  });
  iconesEdicaoP6(alvo);
  if (typeof comboListas === "function") comboListas();
}
/** Aba Pendências: os 7 dias à esquerda (clicar escolhe o dia) e o formulário do dia à direita, sem janela. */
function montarPendP6(d, i) {
  const P = estado.prog, l = P.linhas[i], corpo = d.querySelector(".p6-det-corpo"); if (!corpo || !l) return;
  const pode = !progSoLe() && linhaMinha(l) && !soVisualizaLinha(l), hj = hoje(), falta = new Set(typeof diasSemJust === "function" ? diasSemJust(l, P, hj) : []);
  const tem = k => pendDoDia(l, k, addDias(P.inicio, k));
  let sel = estado.pendDiaP6;
  if (sel == null || (typeof sel === "number" && (sel < 0 || sel > 6))) { const k = [0, 1, 2, 3, 4, 5, 6].find(x => falta.has(x)) ?? [0, 1, 2, 3, 4, 5, 6].find(x => tem(x)) ?? Math.max(0, Math.min(6, [0, 1, 2, 3, 4, 5, 6].find(x => addDias(P.inicio, x) === hj) ?? 0)); sel = estado.pendDiaP6 = k; }
  const linhaDia = k => { const iso = addDias(P.inicio, k), p = tem(k), c = p ? causaDoTexto(p.t) : null;
    return `<button type="button" class="p6-pd ${sel === k ? "sel" : ""} ${falta.has(k) ? "falta" : ""}" onclick="estado.pendDiaP6=${k};montarPendP6(document.getElementById('detP6'),${i})"><b>${DIAS[k]}</b><small>${curta(iso)}</small>
      ${p ? `<span class="et-pend ${/RESOLV|CONCLU/i.test(p.s || "") ? "res" : ""}" style="--c:${corCausa(c.causa)}">${esc(c.causa || "Pendência")} <span class="st">${ICONE_ST(p.s)}</span></span><span class="p6-pd-t">${esc(c.texto || "")}</span>`
        : falta.has(k) ? `<span class="p6-pd-falta">falta justificar</span>` : `<span class="p6-vazio">—</span>`}</button>`; };
  corpo.classList.add("p6-pend-corpo");
  corpo.innerHTML = `<div class="p6-pend-dias">${[0, 1, 2, 3, 4, 5, 6].map(linhaDia).join("")}${pode ? `<button type="button" class="p6-pd p6-pd-varios ${typeof sel === "string" ? "sel" : ""}" onclick="estado.pendDiaP6='novo';montarPendP6(document.getElementById('detP6'),${i})">＋ Lançar em vários dias</button>` : ""}</div><div class="p6-pend-form"></div>`;
  const alvo = corpo.querySelector(".p6-pend-form");
  if (!pode) { alvo.innerHTML = `<span class="p6-vazio">Esta conta só visualiza as pendências desta atividade.</span>`; document.getElementById("p6EdIcos")?.remove(); return; }
  const dias = typeof sel === "string" ? sel.replace(/^novo:?/, "").split(",").filter(x => x !== "").map(Number) : null;
  const cap = capturarDialogoP6(() => dias ? dialogoNovaPendencia(i, dias) : tem(sel) ? dialogoPendenciaDia(i, sel) : dialogoNovaPendencia(i, [sel]));
  if (!cap) { alvo.innerHTML = ""; return; }
  formNoPainelP6(d, alvo, { ...cap, html: `<div class="p6-pend-tit">${esc(cap.titulo.replace(/•.*$/, "").trim())}${dias ? "" : ` · ${DIAS[sel]} ${curta(addDias(P.inicio, sel))}`}</div>` + cap.html }, "pend", i, "Pendência salva.");
}
/** Tarefa resumo (N1/N2/N3) editada no painel, igual às atividades. */
function montarResumoP6(d, i) {
  const corpo = d.querySelector(".p6-det-corpo"); if (!corpo) return;
  const cap = capturarDialogoP6(() => dialogoResumoSemP6(i));
  if (!cap) { corpo.innerHTML = `<span class="p6-vazio">Este resumo não pode ser editado por esta conta.</span>`; return; }
  corpo.classList.add("p6-edit");
  formNoPainelP6(d, corpo, cap, "resumo", i, "Resumo salvo.");
}
// Na Semanal do P6, o que abria janela de pendência ou de resumo abre no painel de baixo.
const naSemanalP6 = () => document.body.classList.contains("tema-p6") && !capturandoP6 && !!document.querySelector("#conteudo table.prog.sem2");
function abrirNoPainelP6(i, aba, diaSel) {
  if (edP6?.sujo && (i !== estado.selP6 || (edP6.aba || "editar") !== aba) && !confirm("O que está aberto embaixo tem alterações não salvas. Descartar?")) return;
  estado.selP6 = i; estado.abaDetP6 = aba; if (diaSel !== undefined) { estado.pendDiaP6 = diaSel; estado._pendDiaFixo = true; } edP6 = null;
  localStorage.setItem("vertice_p6_det", "1"); painelDetalhesP6(); ajustarGrades();
}
const dialogoResumoSemP6 = dialogoResumo;
dialogoResumo = function (i) { if (naSemanalP6() && i != null && i >= 0) return abrirNoPainelP6(i, "resumo"); return dialogoResumoSemP6.apply(this, arguments); };
const dialogoNovaPendenciaSemP6 = dialogoNovaPendencia;
dialogoNovaPendencia = function (i, dias = []) { if (naSemanalP6()) return abrirNoPainelP6(i, "pend", dias.length === 1 ? dias[0] : dias.length ? "novo:" + dias.join(",") : "novo"); return dialogoNovaPendenciaSemP6.apply(this, arguments); };
const dialogoPendenciaDiaSemP6 = dialogoPendenciaDia;
dialogoPendenciaDia = function (i, d) { if (naSemanalP6()) return abrirNoPainelP6(i, "pend", d); return dialogoPendenciaDiaSemP6.apply(this, arguments); };
const dialogoPendenciasSemanaSemP6 = dialogoPendenciasSemana;
dialogoPendenciasSemana = function (i) { if (naSemanalP6()) return abrirNoPainelP6(i, "pend"); return dialogoPendenciasSemanaSemP6.apply(this, arguments); };
/**
 * Listas dos campos (Unidade, Desenho, Ativo, Disciplina, Tipo, Supervisor, Encarregado) do painel de edição: montadas uma vez
 * num bloco escondido e reaproveitadas; só refaz quando alguma semana muda. Antes eram varridas todas as semanas a cada clique.
 */
const CAMPOS_LISTA_P6 = ["und", "desenho", "ativo", "disciplina", "tipo", "supervisor", "encarregado"];
function chaveListasP6() {
  const ps = estado.dados?.programacoes || [];
  return [meuId(), ps.length, ps.map(p => (p.id || "") + (p.atualizado_em || "") + (p.dados?.linhas?.length || 0)).join(","),
    estado.prog?.id || "", estado.prog?.linhas?.length || 0, String(estado.dados?.em?.getTime?.() || ""),
    (estado.dados?.cadastrosWeb || []).map(c => (c.id || "") + (c.editado_em || "") + JSON.stringify(c.itens || c.dados || "").length).join(",")].join("|");
}
function garantirListasP6() {
  const k = chaveListasP6(); let box = document.getElementById("dlP6");
  if (box && box.dataset.k === k) return;
  if (!box) { box = document.createElement("div"); box.id = "dlP6"; box.hidden = true; document.body.appendChild(box); }
  box.innerHTML = CAMPOS_LISTA_P6.map(opcoesDe).join(""); box.dataset.k = k;
}
/** Monta o formulário de edição da atividade [i] dentro do painel: é o mesmo formulário da janela "Editar atividade". */
function montarEdicaoP6(d, i) {
  const corpo = d.querySelector(".p6-det-corpo"); if (!corpo) return;
  const orig = dialogo; let cap = null;
  const origOp = opcoesDe;
  dialogo = (titulo, html, botoes) => { cap = { titulo, html, botoes }; };
  opcoesDe = campo => CAMPOS_LISTA_P6.includes(campo) ? "" : origOp(campo); // listas vêm prontas do bloco #dlP6
  try { dialogoAtividadeSemP6(i); } finally { dialogo = orig; opcoesDe = origOp; }
  try { garantirListasP6(); } catch (e) { console.warn(e); }
  if (!cap) { corpo.innerHTML = `<span class="p6-vazio">Esta atividade não pode ser editada por esta conta.</span>`; edP6 = null; return; }
  estado.semDialogo = estado.prog?.id || null;
  const bts = cap.botoes.filter(b => b.texto !== "Cancelar");
  corpo.classList.add("p6-edit");
  corpo.innerHTML = `<div class="p6-edit-form">${cap.html}</div><div class="p6-edit-bts">${bts.map((b, k) => `<button type="button" class="${b.classe || ""}" data-k="${k}">${b.texto}</button>`).join("")}<button type="button" data-desf="1">Desfazer alterações</button></div>`;
  try { agruparEdicaoP6(corpo.querySelector(".p6-edit-form")); } catch (e) { console.warn(e); }
  edP6 = { i, sujo: false, el: d };
  corpo.addEventListener("input", () => { if (edP6) edP6.sujo = true; });
  corpo.addEventListener("click", e => { if (e.target.closest(".dia-prog .chip, .chip") && edP6) edP6.sujo = true; });
  iconesEdicaoP6(corpo);
  corpo.querySelectorAll(".p6-edit-bts button").forEach(el => el.onclick = () => {
    if (el.dataset.desf) { edP6 = null; painelDetalhesP6(); return; }
    const b = bts[el.dataset.k]; const r = b.acao ? b.acao() : undefined;
    if (r !== false) { edP6 = null; painelDetalhesP6(); aviso("Atividade salva."); }
  });
  if (typeof comboListas === "function") comboListas();
}
/**
 * Painel de edição em colunas lado a lado (pedido do MARLON, 17/12/2026: "todo espaço aproveitado"): Identificação,
 * Responsáveis, Programação da semana e Observações viram blocos na mesma linha. Os campos continuam dentro do mesmo
 * fieldset (semana travada continua travada).
 */
function agruparEdicaoP6(form) {
  if (!form) return;
  const cls = t => /^identifica/i.test(t) ? "p6-g-id" : /^respons/i.test(t) ? "p6-g-resp" : /^programa/i.test(t) ? "p6-g-dias" : /^observa/i.test(t) ? "p6-g-obs" : "p6-g-outro";
  [form.querySelector(":scope > fieldset"), form].forEach(box => {
    if (!box) return; let g = null;
    [...box.children].forEach(el => {
      if (el.tagName === "FIELDSET" || el.tagName === "DATALIST") { g = null; return; }
      if (el.classList.contains("secao")) { g = document.createElement("div"); g.className = "p6-grp " + cls(el.textContent.trim()); el.before(g); }
      if (g) g.appendChild(el);
    });
  });
  form.classList.add("p6-em-colunas");
}
function conteudoDetP6(P, i, fechado) {
  const l0 = P.linhas[i]; if (!l0) return "";
  const l = typeof comTabela === "function" ? comTabela(l0, estado.tabelaSem || mapaTabela()) : l0;
  const aba = estado.abaDetP6 || "editar", abas = l.t === "r" ? [["resumo", `Editar resumo N${Number(l.nivel) || 1}`]] : ABAS_DET_P6;
  const cab = `<div class="p6-det-abas">${abas.map(([k, t]) => `<button class="${k === aba && !fechado ? "sel" : ""}" onclick="estado.abaDetP6='${k}';localStorage.setItem('vertice_p6_det','1');painelDetalhesP6()">${t}</button>`).join("")}`
    + `<span class="p6-det-linha">${esc(l.t === "r" ? [l.cod || l.edt, l.titulo].filter(Boolean).join(" · ") : [l.edt, l.atividade].filter(Boolean).join(" · "))}</span>`
    + `<button class="p6-det-rec" title="${fechado ? "Mostrar" : "Recolher"} o painel de detalhes" onclick="localStorage.setItem('vertice_p6_det','${fechado ? 1 : 0}');painelDetalhesP6();ajustarGrades()">${fechado ? "▴" : "▾"}</button></div>`;
  if (fechado) return cab;
  const campo = (r, v) => `<label>${r}</label><span class="p6-fx">${esc(v == null || v === "" ? "—" : v)}</span>`;
  let corpo = "";
  if (aba === "editar") {
    corpo = ""; // preenchido por montarEdicaoP6
  } else if (aba === "avanco") {
    const tp = somar(l.prog), tr = somar(l.real);
    corpo = `<fieldset class="larga"><legend>PROG. e REAL. por dia</legend><table class="p6-mini"><thead><tr><th></th>${DIAS.map((x, d) => `<th>${x} ${curta(addDias(P.inicio, d))}</th>`).join("")}<th>Total</th><th>% real.</th></tr></thead><tbody>`
      + `<tr><td><b class="p6-p">PROG.</b></td>${l.prog.map(v => `<td>${fmt(Number(v))}</td>`).join("")}<td><b>${dec2(tp)}</b></td><td rowspan="2"><b>${tp ? dec2(Math.min(100, tr / tp * 100)) + "%" : "—"}</b></td></tr>`
      + `<tr><td><b class="p6-r">REAL.</b></td>${l.real.map((v, d) => `<td class="${v !== "" && v != null && Number(v) < (Number(l.prog[d]) || 0) ? "baixo" : ""}">${fmt(Number(v))}</td>`).join("")}<td><b>${dec2(tr)}</b></td></tr></tbody></table></fieldset>`;
  } else if (aba === "pend") {
    const gs = typeof gruposPend === "function" ? gruposPend(l, P) : [];
    corpo = `<fieldset class="larga"><legend>Pendências por dia</legend>${gs.length ? `<table class="p6-mini esq"><thead><tr><th>Dia</th><th>Causa</th><th>Descrição</th><th>Responsável</th><th>Prazo</th><th>Status</th></tr></thead><tbody>${gs.map(g => {
      const c = typeof causaDoTexto === "function" ? causaDoTexto(g.p.t) : null, dia = DIAS[g.d0] + (g.d1 > g.d0 ? "–" + DIAS[g.d1] : "");
      return `<tr><td>${dia}</td><td>${esc(c?.causa || "—")}</td><td>${esc(g.p.t || "")}</td><td>${esc(g.p.r || "—")}</td><td>${esc(g.p.d ? String(g.p.d).split("-").reverse().join("/") : "—")}</td><td>${esc(g.p.s || "Aberta")}</td></tr>`; }).join("")}</tbody></table>` : `<span class="p6-vazio">Nenhuma pendência nesta semana.</span>`}`
      + `<div class="p6-det-bt"><button onclick="dialogoPendencia(${i})">Abrir pendências e observações</button></div></fieldset>`;
  } else {
    corpo = `<fieldset class="larga"><legend>Observações</legend><div class="p6-obs">${esc(l.pendencia || "") || `<span class="p6-vazio">Sem observações.</span>`}</div><div class="p6-det-bt"><button onclick="dialogoPendencia(${i})">Escrever observações</button></div></fieldset>`;
  }
  return cab + `<div class="p6-det-corpo">${corpo}</div>`;
}
// Clicar numa atividade da Semanal seleciona a linha (verde) e mostra os dados dela no painel de detalhes.
document.addEventListener("click", e => {
  if (!document.body.classList.contains("tema-p6")) return;
  const tr = e.target.closest?.("#conteudo table.prog.sem2 tr.atv[data-i]"); if (!tr) return;
  if (e.target.closest("input, button, select, textarea, a, .link-des")) { const i0 = +tr.dataset.i; if (i0 !== estado.selP6) { estado.selP6 = i0; edP6 = null; painelDetalhesP6(); } return; }
  const i = +tr.dataset.i; if (i === estado.selP6 && edP6) return;
  if (edP6?.sujo && i !== estado.selP6 && !confirm("A atividade aberta embaixo tem alterações não salvas. Descartar?")) return;
  estado.selP6 = i; estado.abaDetP6 = "editar"; edP6 = null; localStorage.setItem("vertice_p6_det", "1"); painelDetalhesP6(); ajustarGrades();
});

// Depois de cada desenho, a tela do administrador ganha a barra de ferramentas, a faixa da janela e o painel de detalhes.
const desenharSemP6 = desenhar;
desenhar = function () {
  const r = desenharSemP6.apply(this, arguments);
  const on = document.body.classList.contains("tema-p6");
  tituloP6(on);
  if (on && estado.perfil && estado.dados && estado.ferramenta !== "inicio" && !estado.erro) { montarJanelaP6(); painelDetalhesP6(); ajustarGrades(); }
  return r;
};

// Barra de menus Arquivo/Editar/Exibir/Ferramentas/Janela/Ajuda RETIRADA (pedido do MARLON, 17/12/2026).

// Clicar na atividade (que abria a janela "Editar atividade") agora abre a edição no painel de baixo, no estilo P6.
const dialogoAtividadeSemP6 = dialogoAtividade;
dialogoAtividade = function (i, aoCriar) {
  if (document.body.classList.contains("tema-p6") && i != null && i >= 0 && !aoCriar && document.querySelector("#conteudo table.prog.sem2")) {
    if (edP6?.sujo && i !== estado.selP6 && !confirm("A atividade aberta embaixo tem alterações não salvas. Descartar?")) return;
    estado.selP6 = i; estado.abaDetP6 = "editar"; edP6 = null; localStorage.setItem("vertice_p6_det", "1"); painelDetalhesP6(); ajustarGrades();
    document.getElementById("detP6")?.querySelector("textarea, input:not([type=checkbox])")?.focus({ preventScroll: true });
    return;
  }
  return dialogoAtividadeSemP6.apply(this, arguments);
};

// ------------------------------------------------------------------ Contas e acessos no modelo P6 (pedido do MARLON, 17/12/2026)
/*
 * Tela do modelo aprovado (20-configuracoes-contas.png): à esquerda as contas agrupadas por tipo (faixas escuras), com as
 * caixinhas "Editar a própria programação" e "Apresentador" e o status; à direita as permissões da conta selecionada por
 * ferramenta (nível e se foi ajustado na conta); embaixo os dados da conta e as opções. Só na conta do administrador.
 */
const GRUPOS_CONTA_P6 = [["Administração", ["admin", "gerente"]], ["Técnicos", ["tecnico", "apropriador"]],
  ["Produção, qualidade e medição", ["producao", "qualidade", "medicao"]], ["Suprimentos e cliente", ["sup_supervisor", "sup_comprador", "cliente"]]];
const NIVEL_TAG_P6 = { 0: ["Sem acesso", "n0"], 1: ["Ver", "n1"], 2: ["Ver e baixar", "n2"], 3: ["Avanço", "n3"], 4: ["Editar", "n4"] };
function contasP6(perfis) {
  const lista = (perfis || []).slice(), conhec = new Set(GRUPOS_CONTA_P6.flatMap(g => g[1]));
  let sel = lista.find(p => p.id === estado.selContaP6) || lista.find(p => p.id !== estado.perfil?.id) || lista[0];
  if (sel) estado.selContaP6 = sel.id;
  const grupos = GRUPOS_CONTA_P6.map(([n, ps]) => [n, lista.filter(p => ps.includes(p.papel))]);
  const outros = lista.filter(p => !conhec.has(p.papel)); if (outros.length) grupos.push(["Outras contas", outros]);
  const caixa = (p, k) => {
    const adm = ehAdminPerm(p), ok = k === "editar_prog" ? p.papel === "tecnico" : !adm && !["cliente", "medicao"].includes(p.papel);
    const on = extraConta(p, k);
    return `<input type="checkbox" ${on ? "checked" : ""} ${ok && !estado.faltaPerm ? "" : "disabled"} title="${ok ? "" : "Não vale para este tipo de conta"}" onclick="event.stopPropagation()" onchange="mudarExtraP6('${p.id}','${k}',this.checked)">`;
  };
  const linha = p => `<tr class="${p.id === sel?.id ? "sel" : ""}" onclick="estado.selContaP6='${p.id}';desenhar()">
      <td>${esc(p.nome || p.email)}${p.id === estado.perfil?.id ? ` <span class="mudo">(você)</span>` : ""}</td><td>${esc(nomeTipoConta(p))}</td><td>${esc(ehAdminPerm(p) ? "Todas" : p.disciplina || "Todas")}</td>
      <td class="c">${caixa(p, "editar_prog")}</td><td class="c">${caixa(p, "apresentador")}</td><td class="c">${dataBR(p.criado_em)}</td>
      <td class="c"><span class="p6-st ${p.ativo ? "ok" : "off"}">${p.ativo ? "Ativa" : "Bloqueada"}</span></td></tr>`;
  const tab = `<table class="p6-grade"><thead><tr><th>Usuário</th><th>Papel</th><th>Disciplinas</th><th class="c">Edita a própria<br>programação</th><th class="c">Apresen-<br>tador</th><th class="c">Desde</th><th class="c">Status</th></tr></thead><tbody>
    ${grupos.filter(g => g[1].length).map(([n, ps]) => `<tr class="p6-banda"><td colspan="7">▾ ${esc(n)}</td></tr>${ps.sort((a, b) => String(a.nome).localeCompare(String(b.nome))).map(linha).join("")}`).join("")}</tbody></table>`;
  const ajust = k => { const v = permLinha("conta:" + sel?.id)?.niveis?.[k]; return v != null && v !== ""; };
  const perms = sel ? `<table class="p6-grade"><thead><tr><th>Ferramenta</th><th>Acesso</th><th class="c">Ajustado</th></tr></thead><tbody>${permFerramentas().map(f => {
      const n = nivelConta(sel, f.k), [t, c] = NIVEL_TAG_P6[n] || NIVEL_TAG_P6[0];
      return `<tr><td>${esc(f.nome)}</td><td><span class="p6-nv ${c}">${t}</span></td><td class="c">${ajust(f.k) ? "●" : ""}</td></tr>`; }).join("")}
      <tr><td>Comentar na Programação</td><td><span class="p6-nv ${extraConta(sel, "comentar") && nivelConta(sel, "programacao") >= 1 ? "n4\">Sim" : "n0\">Não"}</span></td><td class="c"></td></tr></tbody></table>` : "";
  const ativas = lista.filter(p => p.ativo).length;
  const fx = (r, v) => `<label>${r}</label><span class="p6-fx">${esc(v || "—")}</span>`;
  const det = sel ? `<div class="p6-det"><div class="p6-det-abas"><button class="sel">Conta</button><span class="p6-det-linha">${esc(sel.nome || sel.email)}</span></div>
    <div class="p6-det-corpo"><fieldset><legend>Conta</legend><div class="p6-form">${fx("Nome", sel.nome)}${fx("E-mail", sel.email)}${fx("Papel", nomeTipoConta(sel))}${fx("Disciplinas", ehAdminPerm(sel) ? "Todas" : sel.disciplina || "Todas")}</div></fieldset>
      <fieldset><legend>Opções</legend><div class="p6-ops"><label>${caixa(sel, "editar_prog")} Editar a própria programação (inclusive semana vigente)</label>
        <label>${caixa(sel, "apresentador")} Apresentador da reunião FMDS</label><label><input type="checkbox" disabled ${ehAdminPerm(sel) ? "checked" : ""}> Excluir atividades (só administrador)</label></div></fieldset>
      <fieldset><legend>Ações</legend><div class="p6-ops bts">${ehDono() ? `<button onclick="dialogoEditarConta('${sel.id}')">Editar conta…</button>` : ""}
        ${ehDono() && sel.id !== estado.perfil?.id ? `<button class="perigo" onclick="excluirConta('${sel.id}')">Excluir conta</button>` : ""}
        <button onclick="abrirConfigInicio('permissoes')">Permissões por tipo…</button></div></fieldset></div></div>` : "";
  return `<div class="p6-contas">
    <div class="p6-layout"><span>Agrupar: <b>Papel</b></span><span>Contas ativas: <b>${ativas}</b> de ${lista.length}</span>${estado.obra?.nome ? `<span>Obra: <b>${esc(estado.obra.nome)}</b></span>` : ""}</div>
    <div class="p6-contas-meio"><div class="p6-contas-lista">${tab}</div>
      <div class="p6-contas-perm"><div class="p6-perm-cab">Permissões — ${esc(sel ? (sel.nome || sel.email) + " (" + nomeTipoConta(sel) + ")" : "")} <span>· modelo do tipo + ajustes da conta</span></div>${perms}</div></div>
    ${det}</div>`;
}
/** Caixinhas da grade: grava o extra da conta (mesma regra dos diálogos Criar/Editar conta). */
async function mudarExtraP6(id, k, on) {
  const p = (estado.dados?.perfis || []).find(x => x.id === id); if (!p) return;
  const lp = permLinha("conta:" + id), tipo = setorDaConta(id) || p.papel;
  const err = await gravarPermConta(id, p.papel, { niveis: { ...(lp?.niveis || {}) }, extras: extrasApresentador(lp?.extras, tipo, on, k) }, setorDaConta(id));
  if (err) { aviso("Não foi possível salvar: " + (err.message || err)); desenhar(); return; }
  await carregar(true); aviso("Conta atualizada.");
}
const abaEquipeSemP6 = abaEquipe;
abaEquipe = function (perfis) { return document.body.classList.contains("tema-p6") && ehGerente() ? contasP6(perfis) : abaEquipeSemP6.apply(this, arguments); };

/** Salvar, Tirar desta programação e Desfazer alterações viram ícones (disquete, lixeira e seta de desfazer, 17/12/2026) na
 *  barra de cima do painel de edição, ao lado das abas (20/12/2026). Os botões do painel continuam lá (escondidos) e fazem o trabalho. */
const ICO_ED_P6 = { salvar: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>', lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>', desf: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>' };
function iconesEdicaoP6(corpo) {
  document.getElementById("p6EdIcos")?.remove();
  // Ficam na barra de cima do painel de edição, ao lado das abas (pedido do MARLON, 20/12/2026, desenho na imagem).
  const cab = corpo?.closest(".p6-det")?.querySelector(":scope > .p6-det-abas"), bts = corpo && [...corpo.querySelectorAll(".p6-edit-bts button")];
  if (!cab || !bts?.length) return;
  const g = document.createElement("span"); g.id = "p6EdIcos"; g.className = "p6-ed-icos";
  const tipo = b => b.dataset.desf ? ["desf", "Desfazer alterações"] : /salvar/i.test(b.textContent) ? ["salvar", "Salvar"] : /tirar|excluir|apagar/i.test(b.textContent) ? ["lixo", b.textContent.trim()] : [null, b.textContent.trim()];
  const ordem = { salvar: 0, lixo: 1, desf: 2 };
  bts.map(b => [b, ...tipo(b)]).sort((a, b) => (ordem[a[1]] ?? 3) - (ordem[b[1]] ?? 3)).forEach(([b, k, t]) => {
    const n = document.createElement("button"); n.type = "button"; n.className = "p6-ico" + (k === "lixo" ? " p6-ico-perigo" : k === "salvar" ? " p6-ico-salvar" : ""); n.title = t; n.setAttribute("aria-label", t);
    n.innerHTML = k ? icoP6(ICO_ED_P6[k]) : esc(t); n.onclick = () => b.click(); g.appendChild(n); });
  cab.insertBefore(g, cab.querySelector(":scope > .p6-det-linha"));
}
/** A Semanal com o painel de edição ocupa a tela até embaixo: o que sobra da janela vai para o corpo do painel. */
function ajustarDetP6() {
  const d = document.getElementById("detP6"), c = d?.querySelector(".p6-det-corpo"); if (!c || !document.body.classList.contains("tema-p6")) return;
  if (alturaDetP6()) return; // altura escolhida à mão: a grade é que se ajusta
  c.style.height = ""; const base = c.getBoundingClientRect().height, sobra = Math.floor(window.innerHeight - 24 - d.getBoundingClientRect().bottom - 12);
  if (sobra > 0) c.style.height = (base + sobra) + "px";
}

// ---- Altura do painel de baixo ajustável à mão em todo o sistema (pedido do MARLON, 17/12/2026)
// Arrastar a borda de cima do painel (alça ═) muda a altura; vale para todas as telas e fica guardada neste navegador
// (vertice_p6_det_h). Dois cliques na alça voltam à altura automática.
const alturaDetP6 = () => { const v = Number(localStorage.getItem("vertice_p6_det_h")); return v >= 60 ? v : 0; };
const paineisDetP6 = () => [...document.querySelectorAll("#conteudo .p6-det:not(.fechado)")].filter(d => !d.closest(".p6-contas") && d.querySelector(":scope > .p6-det-corpo"));
function aplicarAlturaDetP6() {
  const H = alturaDetP6();
  paineisDetP6().forEach(d => {
    const c = d.querySelector(":scope > .p6-det-corpo");
    if (!d.querySelector(":scope > .p6-det-alca")) { const a = document.createElement("div"); a.className = "p6-det-alca"; a.title = "Arraste para mudar a altura do painel · dois cliques: altura automática"; d.prepend(a); }
    if (H) c.style.height = H + "px"; else if (d.id !== "detP6") c.style.height = "";
  });
}
// Telas P6 com área do meio de altura fixa (Medição, SCs, Compromissos, Gráficos, Painel): o meio ocupa o que sobra.
function meioP6CabeNaTela() {
  const H = alturaDetP6();
  document.querySelectorAll("#conteudo .p6-tela > .p6-tela-meio").forEach(m => {
    if (!H) { m.style.height = ""; return; }
    const t = m.closest(".p6-tela"), rm = m.getBoundingClientRect(), abaixo = t.getBoundingClientRect().bottom - rm.bottom;
    m.style.height = Math.max(200, Math.floor(window.innerHeight - rm.top - abaixo - 12)) + "px";
  });
}
// Com o painel de baixo, a página não pode rolar (o rodapé cobria o fim do painel): a grade de cima encolhe o que sobrar.
function semRolagemP6() {
  if (!document.querySelector("#conteudo .p6-det")) return;
  const base = 0; // a página nunca rola (a faixa de status cabe na janela)
  for (let k = 0; k < 3; k++) {
    const sobra = document.scrollingElement.scrollHeight - window.innerHeight - base; if (sobra <= 0) return;
    const g = document.querySelector("#conteudo .p6-tela > .p6-tela-meio, #conteudo .grade-prog, #conteudo .g6, #conteudo .wla-rolagem");
    if (!g) return;
    const prop = g.classList.contains("p6-tela-meio") ? "height" : "maxHeight", atual = g.getBoundingClientRect().height, novo = Math.max(160, Math.floor(atual - sobra));
    if (novo >= atual) break; g.style[prop] = novo + "px";
  }
  // A grade chegou no mínimo e ainda sobra: o painel (altura escolhida em outra tela maior) encolhe nesta tela.
  const sobra = document.scrollingElement.scrollHeight - window.innerHeight - base; if (sobra <= 0) return;
  paineisDetP6().forEach(d => { const c = d.querySelector(":scope > .p6-det-corpo"), h = c.getBoundingClientRect().height; c.style.height = Math.max(60, Math.floor(h - sobra)) + "px"; });
}
const ajustarGradesSemDetP6 = ajustarGrades;
ajustarGrades = function () {
  if (document.body.classList.contains("tema-p6")) try { aplicarAlturaDetP6(); } catch (e) {}
  const r = ajustarGradesSemDetP6.apply(this, arguments);
  if (document.body.classList.contains("tema-p6")) { try { meioP6CabeNaTela(); } catch (e) {} try { ajustarDetP6(); } catch (e) {} try { semRolagemP6(); } catch (e) {} }
  return r;
};
document.addEventListener("pointerdown", e => {
  const alca = e.target.closest?.(".p6-det-alca"); if (!alca || e.button !== 0) return;
  const c = alca.parentElement.querySelector(":scope > .p6-det-corpo"); if (!c) return;
  e.preventDefault(); try { alca.setPointerCapture(e.pointerId); } catch (x) {} document.body.classList.add("p6-arrastando");
  const y0 = e.clientY, h0 = c.getBoundingClientRect().height;
  // A grade de cima fica com pelo menos 240 px (o mínimo do ajuste das grades): o painel não empurra a página para rolar.
  const gr = document.querySelector("#conteudo .grade-prog, #conteudo .g6, #conteudo .p6-tela-meio, #conteudo .tabela, #conteudo .wla-rolagem");
  const max = gr ? Math.max(80, Math.floor(h0 + alca.parentElement.getBoundingClientRect().top - gr.getBoundingClientRect().top - 250)) : Math.max(160, window.innerHeight - 260); let pend = false, hN = h0;
  const mover = ev => {
    hN = Math.round(Math.min(max, Math.max(60, h0 + (y0 - ev.clientY))));
    c.style.height = hN + "px"; localStorage.setItem("vertice_p6_det_h", String(hN));
    if (!pend) { pend = true; requestAnimationFrame(() => { pend = false; ajustarGrades(); }); }
  };
  const soltar = () => { alca.removeEventListener("pointermove", mover); document.body.classList.remove("p6-arrastando"); localStorage.setItem("vertice_p6_det_h", String(hN)); ajustarGrades(); };
  alca.addEventListener("pointermove", mover); alca.addEventListener("pointerup", soltar, { once: true }); alca.addEventListener("pointercancel", soltar, { once: true });
});
document.addEventListener("dblclick", e => {
  if (!e.target.closest?.(".p6-det-alca")) return;
  localStorage.removeItem("vertice_p6_det_h"); paineisDetP6().forEach(d => { d.querySelector(":scope > .p6-det-corpo").style.height = ""; }); ajustarGrades();
});

// ---- Aproveitamento TOTAL da tela (REGRA FORTE do MARLON, 17 e 18/12/2026)
/*
 * Depois de todos os ajustes de altura, mede o que ainda sobra entre o fim do conteúdo e o fim da moldura da tela
 * (que vai até a faixa de status, ver tema-p6.css) e entrega a sobra a quem é o "corpo" da tela:
 *  1) o painel de baixo da Semanal (altura automática), senão
 *  2) a grade/tabela principal (quando a tela tem uma só), senão
 *  3) o último bloco do conteúdo (cartão, quadro), que estica até embaixo.
 * Assim nenhuma ferramenta, aba ou subferramenta fica com faixa vazia embaixo, e a página continua sem rolar.
 */
function encherTelaP6() {
  const c = document.getElementById("conteudo");
  if (!c || !document.body.classList.contains("tema-p6") || document.body.classList.contains("em-inicio") || window.innerWidth < 900 || estado.ferramenta === "inicio") return;
  const visivel = e => { if (!e || !e.offsetParent && getComputedStyle(e).position !== "fixed") return false; const s = getComputedStyle(e); return s.position !== "fixed" && s.position !== "absolute" && s.display !== "none"; };
  const filhos = [...c.children].filter(visivel);
  if (!filhos.length) return;
  const cs = getComputedStyle(c), ca = c.parentElement ? parseFloat(getComputedStyle(c.parentElement).paddingBottom) || 0 : 0;
  const base = Math.min(c.getBoundingClientRect().bottom, window.innerHeight - 24 - ca); // nunca passa da faixa de status
  const lim = base - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth);
  const fundo = () => Math.max(...filhos.map(e => e.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(e).marginBottom) || 0)));
  let sobra = Math.floor(lim - fundo());
  // 0) passou da janela (página rolaria): o bloco mais alto rola por dentro e a página fica parada
  if (sobra < -2 && !document.getElementById("detP6")) {
    const alto = filhos.reduce((a, e) => e.getBoundingClientRect().height > (a ? a.getBoundingClientRect().height : 0) ? e : a, null);
    const h = alto && alto.getBoundingClientRect().height;
    if (h > 200) { alto.dataset.p6Enche = "1"; alto.style.maxHeight = Math.max(200, Math.floor(h + sobra)) + "px"; alto.style.overflowY = "auto"; sobra = Math.floor(lim - fundo()); }
  }
  // ainda passa (vários blocos altos): a moldura inteira rola por dentro, a página continua parada
  if (sobra < -2 && !document.getElementById("detP6")) {
    c.dataset.p6Enche = "1"; c.style.maxHeight = Math.max(240, Math.floor(window.innerHeight - 24 - ca - c.getBoundingClientRect().top)) + "px"; c.style.overflowY = "auto";
    return;
  }
  if (sobra < 3) return;
  // 1) painel de baixo da Semanal com altura automática
  const det = document.getElementById("detP6"), corpo = det && !det.classList.contains("fechado") && det.querySelector(":scope > .p6-det-corpo");
  if (corpo && !alturaDetP6()) { corpo.style.height = Math.floor(corpo.getBoundingClientRect().height + sobra) + "px"; return; }
  // 2) a grade principal (uma só na tela)
  const grades = [...c.querySelectorAll(".grade-prog, .tab-app, .pr-rolagem:not(.pr-dash), .wla-rolagem, .g6, .eap-rolagem, .mc-quadro, .p6-tela > .p6-tela-meio, .tabela")]
    .filter(g => visivel(g) && g.getBoundingClientRect().height > 40 && !g.parentElement.closest(".grade-prog, .tab-app, .wla-rolagem, .g6, .eap-rolagem, .tabela, .p6-tela-meio"));
  if (grades.length === 1) {
    const g = grades[0], h = g.getBoundingClientRect().height, novo = Math.floor(h + sobra);
    g.style.maxHeight = novo + "px"; g.style.height = novo + "px";
    sobra = Math.floor(lim - fundo()); if (sobra < 3) return;
  }
  // 3) o último bloco estica até embaixo (cartão, quadro, formulário)
  const ult = filhos[filhos.length - 1];
  ult.style.minHeight = Math.floor(ult.getBoundingClientRect().height + sobra) + "px"; ult.dataset.p6Enche = "1";
}
const ajustarGradesSemEncher = ajustarGrades;
ajustarGrades = function () {
  // As alturas dadas na passada anterior saem antes de medir de novo (a tela pode ter mudado de tamanho ou de conteúdo).
  document.querySelectorAll("#conteudo[data-p6-enche], #conteudo > [data-p6-enche]").forEach(e => { e.style.minHeight = e.style.maxHeight = e.style.overflowY = ""; delete e.dataset.p6Enche; });
  const r = ajustarGradesSemEncher.apply(this, arguments);
  try { encherTelaP6(); } catch (e) {}
  try { vigiarTelaP6(); } catch (e) {}
  return r;
};
// O conteúdo muda sem redesenhar a tela (troca de aba do painel de baixo, lista que carrega depois, filtro): ajusta de novo.
let vigiaP6T = 0, vigiaP6 = null;
function vigiarTelaP6() {
  const c = document.getElementById("conteudo"); if (!c) return;
  if (vigiaP6 && vigiaP6.alvo === c) { vigiaP6.takeRecords(); return; } // o que este ajuste mexeu não pede outro ajuste
  vigiaP6?.disconnect();
  const pedir = () => { if (document.body.classList.contains("p6-arrastando")) return; clearTimeout(vigiaP6T); vigiaP6T = setTimeout(ajustarGrades, 120); };
  vigiaP6 = new MutationObserver(ms => { if (ms.some(m => m.type === "childList")) pedir(); }); vigiaP6.alvo = c;
  vigiaP6.observe(c, { childList: true, subtree: true });
  const cab = document.getElementById("cab"); if (cab && window.ResizeObserver) new ResizeObserver(pedir).observe(cab);
}
