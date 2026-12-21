// ------------------------------------------------------------------ Menus, avisos e diálogos
function alternarMenu(b) {
  const m = b.parentElement, aberto = m.classList.contains("aberto"); fecharMenus();
  if (aberto) return;
  m.classList.add("aberto");
  // Lista "flutuante" posicionada sob o botão (a barra rola na horizontal e cortaria um menu comum).
  const r = b.getBoundingClientRect(), l = m.querySelector(".menu-lista");
  l.style.top = (r.bottom + 4) + "px";
  l.style.left = Math.max(8, Math.min(r.left, innerWidth - l.offsetWidth - 8)) + "px";
}
function fecharMenus() { document.querySelectorAll(".menu.aberto").forEach(m => m.classList.remove("aberto")); }
document.addEventListener("click", e => { if (!e.target.closest(".menu")) fecharMenus(); });

function aviso(texto) {
  let el = document.getElementById("aviso");
  if (!el) { el = document.createElement("div"); el.id = "aviso"; }
  // Com o visualizador de documentos aberto (camada de cima), o aviso vai dentro dele para aparecer.
  const host = document.querySelector("dialog#medv[open]") || document.body; if (el.parentElement !== host) host.appendChild(el);
  el.textContent = texto; el.className = "mostrar";
  clearTimeout(window._aviso); window._aviso = setTimeout(() => { el.className = ""; }, 5000);
}

/** Diálogo genérico no estilo do app: título, conteúdo e botões. [aoConfirmar] devolve false para manter aberto. */
function dialogo(titulo, corpo, botoes) {
  const dlg = document.getElementById("dlg");
  // Semana aberta quando a janela abriu: o que a janela salvar ou apagar vale só para ela (ver linhaViva).
  estado.semDialogo = estado.prog?.id || null;
  dlg.classList.remove("largo");
  dlg.innerHTML = `<div class="dlg-cab"><h3>${titulo}</h3></div><div class="dlg-corpo">${corpo}</div><div class="dlg-botoes">${botoes.map((b, k) => `<button class="${b.classe || ""}" data-k="${k}">${b.texto}</button>`).join("")}</div>`;
  dlg.querySelectorAll(".dlg-botoes button").forEach(el => el.onclick = () => { const b = botoes[el.dataset.k]; if (!b.acao || b.acao() !== false) dlg.close(); });
  dlg.showModal();
  dlg.querySelector("input:not([type=checkbox]), textarea")?.focus();
}
const val = id => document.getElementById(id)?.value ?? "";

/**
 * Campo com lista (datalist): ao tocar, o valor vira só a dica e a lista aparece inteira (o navegador
 * filtra a lista pelo texto do campo); saindo sem escolher, o valor volta.
 */
const LISTA_TODA = `onfocus="listaToda(this)" onblur="listaVolta(this)"`;
function listaToda(el) { if (!el.value) return; el.dataset.antes = el.value; el.placeholder = el.value; el.value = ""; }
function listaVolta(el) { if (!el.value && el.dataset.antes) el.value = el.dataset.antes; delete el.dataset.antes; el.placeholder = ""; }

/**
 * Campos com lista (Disciplina, Tipo, Ativo, Unidade...): setinha ▾ que abre a lista INTEIRA, sem precisar apagar o que
 * já está escrito (a lista do navegador só mostra o que combina com o texto). Digitar continua filtrando como antes.
 */
function comboListas() {
  document.querySelectorAll("dialog input[list]:not([data-combo]), label input[list]:not([data-combo])").forEach(inp => {
    inp.dataset.combo = "1";
    const w = document.createElement("span"); w.className = "combo";
    inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    const b = document.createElement("button"); b.type = "button"; b.className = "combo-seta"; b.tabIndex = -1; b.title = "Mostrar a lista";
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg>`;
    b.addEventListener("mousedown", e => e.preventDefault());
    b.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); document.querySelector(".combo-menu")?.dataset.de === inp.id && inp.id ? fecharCombo() : abrirCombo(inp); });
    w.appendChild(b);
  });
}
function fecharCombo() { document.querySelectorAll(".combo-menu").forEach(m => m.remove()); }
function abrirCombo(inp) {
  fecharCombo();
  const dl = document.getElementById(inp.getAttribute("list"));
  const ops = [...new Set([...(dl?.options || [])].map(o => o.value).filter(Boolean))];
  const m = document.createElement("div"); m.className = "combo-menu"; m.dataset.de = inp.id || "";
  if (!ops.length) m.innerHTML = `<div class="combo-vazio">Nenhuma opção cadastrada</div>`;
  ops.forEach(v => {
    const o = document.createElement("div"); o.className = "combo-op" + (v === inp.value ? " sel" : ""); o.textContent = v;
    o.addEventListener("mousedown", e => {
      e.preventDefault(); delete inp.dataset.antes; inp.value = v;
      inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true }));
      fecharCombo(); inp.focus();
    });
    m.appendChild(o);
  });
  (inp.closest("dialog") || document.body).appendChild(m);
  const r = inp.getBoundingClientRect(), alto = Math.min(300, m.scrollHeight + 2), baixo = window.innerHeight - r.bottom - 8;
  m.style.left = Math.max(8, r.left) + "px"; m.style.width = r.width + "px";
  m.style.top = (baixo >= alto || baixo >= r.top ? r.bottom + 4 : Math.max(8, r.top - alto - 4)) + "px";
  m.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
}
document.addEventListener("mousedown", e => { if (!e.target.closest?.(".combo-menu, .combo-seta")) fecharCombo(); }, true);
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.querySelector(".combo-menu")) { e.stopPropagation(); fecharCombo(); } }, true);
document.addEventListener("input", e => { if (e.target.matches?.("input[list]")) fecharCombo(); }, true);
window.addEventListener("resize", fecharCombo);
new MutationObserver(() => { cancelAnimationFrame(comboListas.q); comboListas.q = requestAnimationFrame(comboListas); }).observe(document.documentElement, { childList: true, subtree: true });
function opcoesDe(campo) {
  const v = new Set();
  // Tipo de atividade: só os cadastrados em Configurações (pedido do MARLON, 22/11/2026). Os tipos que vieram das
  // planilhas importadas ou de outras semanas não aparecem na lista.
  if (campo === "tipo") return datalistOpcoes(campo, listaCad("tipos"));
  // Disciplina: só as cadastradas em Configurações › Disciplinas (pedido do MARLON, 09/12/2026: apareciam "EQUIP | TR-126",
  // "EST - ANDAIME", "HH - ANDAIME" vindas de planilhas antigas). Conta sem nenhuma cadastrada: segue o que ela já usou.
  if (campo === "disciplina" && listaCad("disciplinas").length) return datalistOpcoes(campo, listaCad("disciplinas"));
  // Só o que esta conta já usou (sugestões de outras contas não aparecem).
  (estado.dados?.programacoes || []).forEach(p => (p.dados?.linhas || []).forEach(l => { if (l.t === "a" && l[campo] && linhaMinha(l)) v.add(l[campo]); }));
  (estado.prog?.linhas || []).forEach(l => { if (l.t === "a" && l[campo] && linhaMinha(l)) v.add(l[campo]); });
  const lc = { disciplina: "disciplinas", ativo: "ativos", tipo: "tipos" }[campo];
  if (lc) listaCad(lc).forEach(x => v.add(x));
  const cad = { encarregado: "encarregados", supervisor: "supervisores" }[campo];
  if (cad) { // todos os cadastrados da conta e os já escritos nas programações dela, sem repetir o mesmo nome
    const m = new Map();
    nomesCadastro(cad).forEach(x => m.set(normEf(x), x));
    [...(estado.dados?.programacoes || []).flatMap(p => p.dados?.linhas || []), ...(estado.prog?.linhas || [])]
      .forEach(l => { if (l.t === "a" && l[campo] && linhaMinha(l) && !m.has(normEf(l[campo]))) m.set(normEf(l[campo]), String(l[campo]).trim()); });
    v.clear(); m.forEach(x => v.add(x));
  }
  return datalistOpcoes(campo, [...v]);
}
/**
 * Lista de Tipo segue a disciplina da atividade (Configurações › Cadastros › Tipos por disciplina, 06/12/2026):
 * ao tocar no campo Tipo (ou na seta dele), a lista dl-tipo mostra só os tipos daquela disciplina, se ela tiver.
 */
function tiposDoDialogo(alvo) {
  const box = alvo?.closest?.("dialog, .cartao, body"); if (!box || typeof tiposDaDisc !== "function") return;
  const dl = document.getElementById("dl-tipo"), disc = box.querySelector("#fDis, #eDis")?.value || "";
  if (!dl) return;
  const l = tiposDaDisc(disc) || listaCad("tipos"), chave = normItem(disc) + "|" + l.length;
  if (dl.dataset.disc === chave) return;
  dl.outerHTML = datalistOpcoes("tipo", l).replace("<datalist ", `<datalist data-disc="${esc(chave)}" `);
}
["focusin", "pointerdown"].forEach(ev => document.addEventListener(ev, e => {
  const t = e.target; if (!t?.closest) return;
  const inp = t.matches?.('input[list="dl-tipo"]') ? t : t.closest(".combo, label")?.querySelector?.('input[list="dl-tipo"]');
  if (inp) tiposDoDialogo(inp);
}, true));
function datalistOpcoes(campo, v) {
  const m = new Map(); v.forEach(x => { const k = normItem(x); if (k && !m.has(k)) m.set(k, String(x).trim().replace(/\s+/g, " ")); });
  return `<datalist id="dl-${campo}">${[...m.values()].sort((a, b) => a.localeCompare(b)).map(x => `<option value="${esc(x)}">`).join("")}</datalist>`;
}

/**
 * Observações da atividade na Semanal (pedido do MARLON, 21/11/2026): só texto livre, sem causa, responsável ou status.
 * Fica no mesmo campo da antiga "pendência geral" (l.pendencia), então o que já foi escrito aparece aqui sem mudança.
 * Pendências são só as do dia (colunas SEG–DOM).
 */
function camposPendencia(l, titulo = "Observações") {
  return `<div class="secao">${titulo}</div>
    <label><textarea id="fPend" aria-label="${titulo}" rows="4" placeholder="Pontos de observação desta atividade">${esc(l.pendencia || "")}</textarea></label>`;
}
function escolherChip(b) {
  const g = b.parentElement, sel = b.classList.contains("sel");
  g.querySelectorAll(".chip").forEach(c => c.classList.remove("sel"));
  if (!sel) b.classList.add("sel");
  g.dataset.v = sel ? "" : b.textContent;
}
/** Grava só o texto das observações; responsável, data e status antigos ficam guardados como estavam. */
function lerPendencia(l) {
  l.pendencia = val("fPend").trim();
}

/**
 * A programação pode ser recarregada com um diálogo aberto (salvamento automático, sincronização com o tablet):
 * devolve a linha da mesma atividade (ou resumo) na programação de agora e a posição dela.
 */
function linhaViva(l0) {
  const P = semanaDeTrabalho(); if (!P) return { l: l0, i: -1, P: null };
  // A janela foi aberta em outra semana: não procura a linha "igual" nesta (resumos têm o mesmo título e código em
  // todas as semanas, e apagar na Sem 48 apagava na Sem 47 — MARLON, 23/11/2026).
  if (estado.semDialogo && P.id !== estado.semDialogo && P.linhas.indexOf(l0) < 0) {
    aviso("A semana mudou enquanto a janela estava aberta. Nada foi alterado: abra de novo na semana certa.");
    return { l: l0, i: -1, P: null };
  }
  let i = P.linhas.indexOf(l0);
  if (i < 0 && l0.t === "a" && l0.id) i = P.linhas.findIndex(x => x.t === "a" && x.id === l0.id);
  if (i < 0 && l0.t === "r") i = P.linhas.findIndex(x => x.t === "r" && x.titulo === l0.titulo && (x.nivel || 1) === (l0.nivel || 1));
  return { l: i >= 0 ? P.linhas[i] : l0, i, P };
}

function dialogoPendencia(i) {
  const l = estado.prog.linhas[i];
  if (soVisualizaLinha(l)) return;
  dialogo(`Observações • ${esc(l.atividade)}`, camposPendencia(l), [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const v = linhaViva(l);
      if (v.i < 0) { aviso("Esta atividade saiu da programação enquanto a janela estava aberta. Nada foi salvo."); return; }
      lerPendencia(v.l); alterou();
    } }
  ]);
}

/** Dias da semana em que a atividade será feita e a quantidade de cada dia (vai para a linha PROG. da Semanal). */
function camposDias(l) {
  const P = estado.prog;
  return `<div class="secao">Programação da semana ${P?.inicio ? `(${esc(rotuloSemana(P))})` : ""}</div>
    <p class="mudo" style="margin:0 0 8px;font-size:13px">Toque nos dias em que a atividade será feita e informe a quantidade de cada dia${l.und ? ` (${esc(l.und)})` : ""}.</p>
    <div class="dias-prog">${DIAS.map((n, d) => { const v = l.prog?.[d], on = v != null && v !== "" && Number(v) !== 0, iso = P?.inicio ? addDias(P.inicio, d) : "";
      return `<div class="dia-prog ${on ? "sel" : ""}" data-d="${d}"><button type="button" class="chip ${on ? "sel" : ""}" onclick="alternarDiaProg(this)">${n}${iso ? `<small>${iso.slice(8, 10)}/${iso.slice(5, 7)}</small>` : ""}</button>
        <input id="fDia${d}" inputmode="decimal" placeholder="Qtd" value="${on ? String(v).replace(".", ",") : ""}" oninput="digitouDiaProg(this)"></div>`; }).join("")}</div>`;
}
function alternarDiaProg(b) {
  const c = b.parentElement, on = !c.classList.contains("sel"), i = c.querySelector("input");
  c.classList.toggle("sel", on); b.classList.toggle("sel", on);
  if (on) i.focus(); else i.value = "";
  atualizarPrazoForm();
}
// Digitar a quantidade já marca o dia; apagar desmarca.
function digitouDiaProg(i) {
  const c = i.parentElement, on = Number(i.value.replace(",", ".")) > 0;
  c.classList.toggle("sel", on); c.querySelector(".chip").classList.toggle("sel", on);
  atualizarPrazoForm();
}
function lerDias(l) {
  const p = vazio7();
  for (let d = 0; d < 7; d++) {
    const c = document.querySelector(`.dia-prog[data-d="${d}"]`), v = Number(val("fDia" + d).replace(",", "."));
    p[d] = c?.classList.contains("sel") && v > 0 ? v : null;
  }
  l.prog = p;
}

/** Formulário da atividade (nova ou da linha [i]), como o do tablet. */
/**
 * Nova atividade: o mesmo formulário completo da edição, com a atividade em branco.
 * [paraSemana] = índice do resumo (-1 = fim) quando vem de "Adicionar atividades"; sem ele, fica só na Tabela.
 */
function novaAtividadeCompleta(paraSemana = null) {
  const P = semanaDeTrabalho();
  const ult = [...(P?.linhas || [])].reverse().find(l => l.t === "a") || {}, ini = P?.inicio ? diaDe(P.inicio) : hojeDia();
  const a = { _nova: true, id: "web-" + novoId(), seq: 0, codigo: "Nova", descricao: "", projetoId: null, disciplina: ult.disciplina || "", area: "", cwp: "", edt: "", tipo: "", unidade: "",
    encarregadoId: null, supervisorId: null, indiceId: null, inicioPlanejado: ini, terminoPlanejado: ini, prioridade: 2, efetivoPrevisto: 0, quantidadePrevista: 0, ponderacao: 100,
    status: "PROGRAMADA", observacoes: "", pendencia: "", responsavelTratativa: "", statusPendencia: "", dataRetirada: null, percentualConcluido: 0, _paraSemana: paraSemana };
  dialogoEditarAtividadeTablet(a);
}
function dialogoAtividade(i, aoCriar) {
  const nova = i == null || i < 0;
  if (nova) return novaAtividadeCompleta(-1);
  const ult = [...(estado.prog?.linhas || [])].reverse().find(l => l.t === "a") || {};
  let l = nova ? { t: "a", id: "web-" + novoId(), edt: "", desenho: ult.desenho || "", ativo: "", disciplina: ult.disciplina || "", tipo: "", atividade: "", und: "",
    supervisor: ult.supervisor || "", encarregado: ult.encarregado || "", pendencia: "", responsavel: "", data_retirada: "", status: "", prog: vazio7(), real: vazio7() } : estado.prog.linhas[i];
  // Técnico (pedido do MARLON, 24/11/2026): corrige as atividades da programação dele, menos a DISCIPLINA.
  const tec = !ehGerente();
  if (tec && !linhaMinha(l)) return aviso("Esta atividade é de outra disciplina: só o administrador ou o técnico dela pode editar.");
  // Semana vigente ou passada (pedido do MARLON, 04/12/2026): o técnico não muda a programação; só as observações.
  // A atividade extra que ele mesmo criou (fora da programação) continua livre.
  // Técnico com "Editar a própria programação" (15/12/2026): a semana vigente fica aberta para ele; passadas não.
  const fechada = tec && semanaTravadaEdicao(estado.prog?.inicio) && !(l.extra && l.criado_por === meuId());
  const campo = (id, rotulo, c, extra = "") => `<label>${rotulo}<input id="${id}" value="${esc(l[c])}" ${extra}></label>`;
  dialogo(nova ? "Nova atividade" : fechada ? "Atividade" : "Editar atividade", `
    ${fechada ? `<div class="aviso-agu">Programação da semana vigente ou de semana passada: não pode ser alterada. Aqui você muda só as observações; o REAL e as pendências de cada dia são lançados na Semanal.</div>` : ""}
    <fieldset ${fechada ? "disabled" : ""} style="border:0;padding:0;margin:0;min-width:0">
    <div class="secao">Identificação</div>
    <label>Atividade *<textarea id="fAtv" rows="2">${esc(l.atividade)}</textarea></label>
    <div class="duas">${campo("fEdt", "ID cronograma", "edt")}${campo("fUnd", "Unidade (UND)", "und", `list="dl-und"`)}</div>
    ${campo("fDes", "Desenho / projeto", "desenho", `list="dl-desenho" class="campo-desenho"`)}
    <div class="duas">${campo("fAti", "Ativo", "ativo", `list="dl-ativo"`)}${campo("fDis", "Disciplina", "disciplina", tec ? `readonly title="Só o administrador muda a disciplina"` : `list="dl-disciplina"`)}</div>
    <div class="duas">${campo("fTip", "Tipo", "tipo", `list="dl-tipo" onchange="tipoMudou('fTip','fUnd')"`)}</div>
    <div class="secao">Responsáveis</div>
    <div class="duas">${campo("fSup", "Supervisor", "supervisor", `list="dl-supervisor" ${LISTA_TODA}`)}${campo("fEnc", "Encarregado", "encarregado", `list="dl-encarregado" ${LISTA_TODA} oninput="encarregadoMudou('fEnc','fSup',true)" onchange="encarregadoMudou('fEnc','fSup',true)"`)}</div>
    ${tec && l.extra && l.criado_por === meuId() ? diasLivres(camposDias(l)) : camposDias(l)}
    </fieldset>
    ${camposPendencia(l)}
    ${["und", "desenho", "ativo", "disciplina", "tipo", "supervisor", "encarregado"].map(opcoesDe).join("")}`, [
    // Técnico tira só a atividade extra que ele mesmo criou (fora da programação).
    ...(nova || ehTecnico() || (tec && !(l.extra && l.criado_por === meuId())) ? [] : [{ texto: "Tirar desta programação", classe: "perigo", acao: () => { const v = linhaViva(l); if (v.i >= 0) removerLinha(v.i, v.P.id); } }]),
    { texto: "Cancelar" },
    { texto: nova ? "Adicionar" : "Salvar", classe: "primario", acao: () => {
      const atv = val("fAtv").trim();
      if (!atv) { aviso("Informe a descrição da atividade."); return false; }
      if (!nova) { const v = linhaViva(l); if (v.i < 0) { aviso("Esta atividade saiu da programação enquanto a janela estava aberta. Nada foi salvo."); return; } l = v.l; }
      if (fechada) { lerPendencia(l); alterou(); return; }
      { const dTip = tec ? l.disciplina : val("fDis").trim(), ok = tipoPermitido(dTip, val("fTip")); if (ok === null) return avisoTipoRecusado(dTip, val("fTip").trim()); document.getElementById("fTip").value = ok; }
      Object.assign(l, { atividade: atv, edt: val("fEdt").trim().toUpperCase(), und: val("fUnd").trim(), desenho: val("fDes").trim(), ativo: val("fAti").trim(),
        disciplina: tec ? l.disciplina : val("fDis").trim(), tipo: val("fTip").trim(), supervisor: val("fSup").trim(), encarregado: val("fEnc").trim() });
      lerPendencia(l); lerDias(l);
      if (nova) { const P = semanaDeTrabalho(); P.linhas.push(l); estado.ordem = "manual"; numerarNovas(P.linhas); }
      alterou();
      if (nova) aoCriar?.();
    } }
  ]);
}

/**
 * Atividades que ainda não estão nesta semana, na ordem de criação: primeiro as da Tabela pelo número (ATV-0001, 0002…),
 * depois as criadas no web e ainda não sincronizadas, na ordem em que entraram nas programações (semana mais antiga primeiro).
 */
function atividadesDisponiveis() {
  const P = estado.prog, ja = new Set(P.linhas.filter(l => l.t === "a").map(l => l.id)), vistas = new Map();
  atividadesTablet().filter(a => !ja.has(a.id) && !encerrada(a.status))
    .sort((x, y) => (x.seq || Infinity) - (y.seq || Infinity) || (Number(x.createdAt) || 0) - (Number(y.createdAt) || 0))
    .forEach(a => vistas.set(a.id, linhaDeAtividade(a)));
  const fora = cadastroWeb().excluidas;
  programacoes().slice().reverse().forEach(p => (p.dados?.linhas || []).forEach(l => { if (l.t === "a" && l.id && !ja.has(l.id) && !vistas.has(l.id) && !fora.has(l.id)) vistas.set(l.id, l); }));
  const donos = donosDasAtividades();
  return [...vistas.values()].filter(l => atvMinha({ id: l.id, disciplina: l.disciplina }, donos));
}

/** Posição logo depois do bloco do resumo [i] (antes do próximo resumo de nível igual ou menor). */
function fimDoGrupo(linhas, i) {
  const nv = l => Number(l.nivel) || 1, n = nv(linhas[i]);
  let k = i + 1;
  while (k < linhas.length && !(linhas[k].t === "r" && nv(linhas[k]) <= n)) k++;
  return k;
}

/** Escolhe atividades da Tabela para entrar embaixo de um resumo (ou no fim). [abaixo] = índice do resumo. */
function dialogoAdicionar(abaixo) {
  const P = estado.prog, lista = atividadesDisponiveis();
  const dentro = escopoDisc(P.linhas, true), resumos = P.linhas.map((l, k) => ({ l, k })).filter(x => x.l.t === "r" && dentro.has(x.k));
  if (abaixo == null && resumos.length) abaixo = resumos[resumos.length - 1].k;
  const item = (l, k) => `<label class="item-atv" data-busca="${esc(semAcento([l.atividade, l.ativo, l.edt, l.tipo, l.desenho, l.encarregado, l.supervisor, l.disciplina].join(" ")))}">
      <input type="checkbox" data-k="${k}"><span><b>${esc(l.atividade)}</b><br><span class="mudo">${esc([l.edt, l.desenho, l.ativo, l.disciplina, l.encarregado, l.avanco ? pc2(l.avanco) : ""].filter(Boolean).join(" • "))}</span></span></label>`;
  dialogo("Adicionar atividades", `
    <label>Entram embaixo de<select id="fAbaixo"><option value="-1">Fim da programação</option>${resumos.map(({ l, k }) => `<option value="${k}" ${k === abaixo ? "selected" : ""}>${esc(l.wbs + " • " + l.titulo)}</option>`).join("")}</select></label>
    <input id="fBuscaAtv" placeholder="Buscar por atividade, ativo, ID, desenho, encarregado" oninput="filtrarItens(this.value)">
    <div class="lista-atv">${lista.length ? lista.map(item).join("") : `<div class="mudo" style="padding:16px">Todas as atividades da Tabela já estão nesta programação. Cadastre novas na Tabela ou use "Nova atividade".</div>`}</div>`, [
    { texto: "＋ Nova atividade", acao: () => { const r = Number(val("fAbaixo")); setTimeout(() => novaAtividadeCompleta(Number.isFinite(r) ? r : -1), 0); } },
    { texto: "Cancelar" },
    { texto: "Adicionar marcadas", classe: "primario", acao: () => {
      const marcadas = [...document.querySelectorAll(".lista-atv input:checked")].map(c => lista[c.dataset.k]);
      if (!marcadas.length) return;
      const novas = marcadas.map(l => ({ ...JSON.parse(JSON.stringify(l)), prog: progGuardado(l.id, P) || vazio7(), real: vazio7() }));
      const r = Number(val("fAbaixo"));
      if (r >= 0 && P.linhas[r]?.t === "r") P.linhas.splice(fimDoGrupo(P.linhas, r), 0, ...novas); else P.linhas.push(...novas);
      estado.ordem = "manual";
      alterou();
      aviso(`${marcadas.length} atividade(s) adicionada(s) à ${P.semana.replace("_", " ")}.`);
    } }
  ]);
}
function adicionarExtraTecnico(i) {
  const P0 = semanaDeTrabalho(), r0 = P0?.linhas?.[i];
  if (!r0 || r0.t !== "r") return;
  if (!escopoDisc(P0.linhas, true).has(i)) return aviso("Este grupo é de outra disciplina.");
  // Disciplina da nova atividade: uma das do perfil; começa pela do grupo (atividade dele ou bloco do N1 acima).
  const minhas = String(estado.perfil?.disciplina || "").split(/[,;]/).map(s => s.trim()).filter(Boolean);
  const fim = fimDoGrupo(P0.linhas, i), doGrupo = P0.linhas.slice(i + 1, fim).find(l => l.t === "a" && minhas.some(m => normDisc(m) === normDisc(l.disciplina)));
  let n1 = null; for (let k = i; k >= 0; k--) if (P0.linhas[k].t === "r" && (P0.linhas[k].nivel || 1) === 1) { n1 = P0.linhas[k]; break; }
  const bN1 = n1 ? casaBloco(n1.disc || n1.titulo) : -1;
  const padrao = doGrupo?.disciplina || minhas.find(m => bN1 >= 0 && casaBloco(m) === bN1) || minhas[0] || "";
  const l = { t: "a", id: "web-" + novoId(), edt: "", desenho: "", ativo: "", disciplina: padrao, tipo: "", atividade: "", und: "", supervisor: doGrupo?.supervisor || "", encarregado: doGrupo?.encarregado || "",
    pendencia: "", responsavel: "", data_retirada: "", status: "", prog: vazio7(), real: vazio7(), extra: true, criado_por: meuId() };
  const campo = (id, rotulo, c, extra = "") => `<label>${rotulo}<input id="${id}" value="${esc(l[c])}" ${extra}></label>`;
  const disc = minhas.length > 1
    ? `<label>Disciplina<select id="fDis">${minhas.map(m => `<option ${normDisc(m) === normDisc(padrao) ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></label>`
    : campo("fDis", "Disciplina", "disciplina", `readonly title="Disciplina da sua conta"`);
  dialogo("Nova atividade fora da programação", `
    <p class="mudo" style="margin:0 0 8px;font-size:13px">Entra na última linha de <b>${esc(r0.titulo)}</b>, marcada como <b>extra</b>. Conta só no IPC (não entra no PPC).</p>
    <div class="secao">Identificação</div>
    <label>Atividade *<textarea id="fAtv" rows="2"></textarea></label>
    <div class="duas">${campo("fEdt", "ID cronograma", "edt")}${campo("fUnd", "Unidade (UND)", "und", `list="dl-und"`)}</div>
    ${campo("fDes", "Desenho / projeto", "desenho", `list="dl-desenho" class="campo-desenho"`)}
    <div class="duas">${campo("fAti", "Ativo", "ativo", `list="dl-ativo"`)}${disc}</div>
    <div class="duas">${campo("fTip", "Tipo", "tipo", `list="dl-tipo" onchange="tipoMudou('fTip','fUnd')"`)}</div>
    <div class="secao">Responsáveis</div>
    <div class="duas">${campo("fSup", "Supervisor", "supervisor", `list="dl-supervisor" ${LISTA_TODA}`)}${campo("fEnc", "Encarregado", "encarregado", `list="dl-encarregado" ${LISTA_TODA} oninput="encarregadoMudou('fEnc','fSup',true)" onchange="encarregadoMudou('fEnc','fSup',true)"`)}</div>
    ${diasLivres(camposDias(l))}
    ${camposPendencia(l)}
    ${["und", "desenho", "ativo", "tipo", "supervisor", "encarregado"].map(opcoesDe).join("")}`, [
    { texto: "Cancelar" },
    { texto: "Adicionar", classe: "primario", acao: () => {
      const atv = val("fAtv").trim();
      if (!atv) { aviso("Informe a descrição da atividade."); return false; }
      const v = linhaViva(r0); if (v.i < 0) { aviso("Este grupo saiu da programação enquanto a janela estava aberta. Nada foi salvo."); return; }
      { const dTip = val("fDis").trim() || padrao, ok = tipoPermitido(dTip, val("fTip")); if (ok === null) return avisoTipoRecusado(dTip, val("fTip").trim()); document.getElementById("fTip").value = ok; }
      Object.assign(l, { atividade: atv, edt: val("fEdt").trim().toUpperCase(), und: val("fUnd").trim(), desenho: val("fDes").trim(), ativo: val("fAti").trim(),
        disciplina: val("fDis").trim() || padrao, tipo: val("fTip").trim(), supervisor: val("fSup").trim(), encarregado: val("fEnc").trim() });
      lerPendencia(l); lerDias(l);
      const ls = v.P.linhas, ri = v.i, fimG = fimDoGrupo(ls, ri);
      // Última linha do resumo clicado: depois das atividades dele, antes do primeiro sub-resumo (se tiver).
      let onde = ri + 1;
      while (onde < fimG && ls[onde].t !== "r") onde++;
      ls.splice(onde, 0, l);
      estado.ordem = "manual"; numerarNovas(ls);
      alterou();
      aviso("Atividade fora da programação adicionada. Ela conta só no IPC.");
    } }
  ]);
}
// No formulário do técnico, os dias da PROG. usam outros nomes de função (os de sempre ficam travados para ele).
const diasLivres = h => h.replace(/alternarDiaProg\(/g, "marcarDiaExtra(").replace(/digitouDiaProg\(/g, "qtdDiaExtra(");
function marcarDiaExtra(b) { alternarDiaProg(b); }
function qtdDiaExtra(i) { digitouDiaProg(i); }
// Cada palavra digitada precisa aparecer (sem diferenciar acento nem maiúscula). A lista usa display !important, por isso a classe.
const semAcento = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function filtrarItens(t) {
  const p = semAcento(t).split(/\s+/).filter(Boolean);
  document.querySelectorAll(".item-atv").forEach(el => el.classList.toggle("oculto", !p.every(x => el.dataset.busca.includes(x))));
}

/** Cria (i = -1) ou edita uma tarefa resumo: título, nível e onde entra. */
function dialogoResumo(i) {
  const P = estado.prog, nova = i < 0, r = nova ? { t: "r", titulo: "", nivel: 1 } : P.linhas[i];
  const rot = l => l.t === "r" ? `N${l.nivel} • ${l.titulo}` : [l.edt, l.atividade].filter(Boolean).join(" • ");
  dialogo(nova ? "Nova tarefa resumo" : "Editar tarefa resumo", `
    <label>Título<input id="fTit" value="${esc(r.titulo)}" placeholder="Ex.: ELÉTRICA, LANÇAMENTO DE CABOS | SUP: …"></label>
    <div class="rotulo">Nível</div>
    <div class="chips" id="fNivel" data-v="${r.nivel}">${[1, 2, 3].map(n => `<button type="button" class="chip ${n === r.nivel ? "sel" : ""}" onclick="this.parentElement.querySelectorAll('.chip').forEach(c=>c.classList.remove('sel'));this.classList.add('sel');this.parentElement.dataset.v=${n};document.getElementById('fDiscVazio').textContent=${n}===1?'Escolha a disciplina':'Mesma do resumo acima'">Nível ${n}</button>`).join("")}</div>
    <label id="fDiscL">Disciplina (define a sigla do código, conforme a ordem do administrador)<select id="fDisc">${(() => {
      // Pedido do MARLON (23/11/2026): a disciplina também nos níveis 2 e 3. Vazio no N2/N3 = a do resumo acima.
      const ob = ordemBlocos(), n1 = (Number(r.nivel) || 1) === 1;
      const atual = n1 ? [r.disc, r.titulo, ...String(estado.perfil?.disciplina || "").split(/[,;]/)].map(casaBloco).find(x => x >= 0) ?? -1 : discDoResumo(r);
      return `<option value="" id="fDiscVazio">${n1 ? "Escolha a disciplina" : "Mesma do resumo acima"}</option>` + ob.map((o, k) => `<option value="${esc(o.nome)}" ${k === atual ? "selected" : ""}>${esc(o.sigla)} · ${esc(tituloDisc(o.nome))}</option>`).join(""); })()}</select></label>
    <p class="mudo" style="font-size:13px">O resumo soma as atividades abaixo dele até o próximo resumo de nível igual ou menor.</p>
    ${nova ? `<label>Entra antes de<select id="fAntes"><option value="-1">No fim da programação</option>${(d => P.linhas.map((l, k) => d.has(k) ? `<option value="${k}">${esc(rot(l))}</option>` : "").join(""))(escopoDisc(P.linhas, true))}</select></label>` : ""}`, [
    ...(nova ? [] : [{ texto: "Excluir resumo", classe: "perigo", acao: () => { const v = linhaViva(r); if (v.i >= 0) removerLinha(v.i, v.P.id); } }]),
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const t = val("fTit").trim(); if (!t) { aviso("Informe o título."); return false; }
      const alvo = nova ? r : linhaViva(r).l;
      alvo.titulo = t; alvo.nivel = Number(document.getElementById("fNivel").dataset.v) || 1;
      const dsel = val("fDisc");
      if (alvo.nivel === 1 && !dsel) { aviso("Escolha a disciplina do resumo: ela define a sigla do código (ex.: ELE-001)."); return false; }
      if (alvo.nivel === 1 || dsel) alvo.disc = dsel;
      else if (!nova) delete alvo.disc; // "Mesma do resumo acima"
      else if (minhaDisc()) r.disc = estado.perfil.disciplina;
      if (nova) {
        const k = Number(val("fAntes")), PP = semanaDeTrabalho(), antes = k >= 0 ? linhaViva(P.linhas[k]).i : -1;
        if (antes >= 0) PP.linhas.splice(antes, 0, r); else PP.linhas.push(r); estado.ordem = "manual";
      }
      alterou();
    } }
  ]);
}

function abrirNovaSemana() {
  const ultima = semanasOrdenadas().pop();
  dialogo("Nova programação", `
    <label>Semana (qualquer dia; vale a segunda-feira)<input id="fSeg" type="date" value="${ultima ? addDias(ultima.inicio, 7) : segundaDe(hoje())}"></label>
    ${ultima ? `<label class="linha-check"><input type="checkbox" id="fTrazer"> Trazer as atividades não concluídas e as tarefas resumo da semana anterior (sem o programado)</label>` : ""}`, [
    { texto: "Cancelar" },
    { texto: "Criar", classe: "primario", acao: () => { criarSemana(val("fSeg"), document.getElementById("fTrazer")?.checked); } }
  ]);
}

async function criarSemana(data, trazer) {
  if (!data) return;
  if (estado.prog?.sujo) await gravarSemana();
  const inicio = segundaDe(data);
  const existe = (estado.dados?.programacoes || []).find(x => x.inicio === inicio);
  if (existe) { estado.semana = existe.id; estado.prog = null; desenhar(); return aviso("A programação dessa semana já existe e foi aberta."); }
  let linhas = [];
  let anterior = programacoes().find(x => x.inicio < inicio);
  if (trazer && anterior && !await garantirSemanas([anterior.id], false))
    return aviso("Não foi possível baixar a programação anterior para trazer as atividades. Confira a internet e tente de novo.");
  if (anterior) anterior = programacoes().find(x => x.id === anterior.id); // a semana baixada entra na lista no lugar do cabeçalho
  if (trazer && anterior) {
    linhas = (anterior.dados?.linhas || []).filter(l => l.t === "r" || (Number(l.avanco) || 0) < 100)
      .map(l => ({ ...JSON.parse(JSON.stringify(l)), prog: vazio7(), real: vazio7(), ...(l.t === "a" ? { pendencia: "", responsavel: "", data_retirada: "", status: "", pend_dias: [] } : {}) }));
    // Resumo trazido vira um resumo novo desta semana, com código próprio: apagar ou mudar aqui não mexe na semana anterior.
    linhas.forEach(l => { if (l.t === "r") delete l.cod; });
  }
  const trazidas = linhas.filter(l => l.t === "a").length;
  estado.prog = { id: inicio, inicio, semana: nomeSemana(inicio), revisao: "", linhas: normalizarLinhas(linhas), sujo: false, salvando: false, nova: true, quem: "" };
  estado.semana = inicio; estado.ordem = "manual";
  await gravarSemana();
  desenhar();
  aviso(`Programação ${nomeSemana(inicio).replace("_", " ")} criada` + (trazidas ? ` com ${trazidas} atividade(s) pendente(s) da semana anterior.` : "."));
}

/**
 * Comentários, observações, pendências e justificativas da Programação: só texto DIGITADO (pedido do MARLON, 25/11/2026).
 * Colar (Ctrl+V, menu "Colar", teclado do celular) e arrastar texto ficam bloqueados nesses campos, para não entrar
 * texto pronto de robô / IA. Digitar, ditar por voz e a correção do teclado continuam valendo.
 */
// Pendências do dia (#fPendD) aceitam colar qualquer texto: os técnicos colam as pendências de fora (pedido do MARLON, 08/12/2026).
const CAMPOS_SO_DIGITADO = "#fComent, #fPend, #fJust, #assistTexto, #assistTxt, .so-digitado";
// Exceção (pedido do MARLON, 25/11/2026): Ctrl+C / Ctrl+V de um texto que já está no sistema é aceito: comentários e, desde
// 26/11/2026, pendências de qualquer dia ou semana, observações e justificativas (os técnicos copiam a pendência de um dia
// para o outro). Texto de fora (IA, outro programa) continua bloqueado.
const normColado = t => String(t || "").replace(/\s+/g, " ").trim();
/** Textos do sistema que podem ser colados, sem o "[Causa]" da frente (a célula mostra a causa como etiqueta). */
function textosDoSistema() {
  const out = new Set(), add = t => { t = normColado(t); if (t) out.add(t); const sem = normColado(String(t).replace(/^\[[^\]]*\]\s*/, "")); if (sem) out.add(sem); };
  (estado.dados?.comentarios || []).forEach(c => add(c.texto));
  (estado.dados?.justificativas || []).forEach(j => add(j.texto));
  const linhas = [...(estado.prog?.linhas || []), ...(estado.dados?.programacoes || []).flatMap(p => p.dados?.linhas || [])];
  linhas.forEach(l => {
    add(l.pendencia); add(l.responsavel);
    (Array.isArray(l.pend_dias) ? l.pend_dias : []).forEach(x => { if (x) { add(x.t); add(x.r); add(x.s); } });
  });
  try { Object.keys(COR_CAUSA).forEach(add); } catch (e) {}
  ["Resp.:", "Tratativa:", "Causa", "Status"].forEach(add);
  return [...out].sort((a, b) => b.length - a.length);
}
/** O texto colado tem de ser feito só de textos do sistema (mais datas e pontuação): aceita a célula da pendência inteira. */
function textoDeComentario(t) {
  let x = normColado(t); if (!x) return false;
  const lista = textosDoSistema();
  if (lista.some(c => c.includes(x))) return true;
  for (const c of lista) if (c.length >= 2 && x.includes(c)) x = x.split(c).join(" ");
  return !x.replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?/g, "").replace(/[\s.,;:•·\-–—|()]+/g, "");
}
function bloquearTextoColado(e) {
  const el = e.target?.closest?.(CAMPOS_SO_DIGITADO); if (!el) return;
  // Resposta de comentário aceita colar texto pronto (pedido do MARLON, 21/12/2026: os técnicos colam a resposta de fora).
  if (el.classList.contains("colar-livre")) return;
  if (e.type === "paste" && textoDeComentario(e.clipboardData?.getData("text/plain"))) { bloquearTextoColado.liberado = Date.now(); return; }
  if (e.type === "beforeinput" && !/^insertFrom(Paste|Drop|Yank|PasteAsQuotation)$/.test(e.inputType || "")) return;
  if (e.type === "beforeinput" && /Paste/.test(e.inputType) && (Date.now() - (bloquearTextoColado.liberado || 0) < 1000
    || textoDeComentario(e.dataTransfer?.getData("text/plain")))) return;
  e.preventDefault();
  if (!bloquearTextoColado.avisou || Date.now() - bloquearTextoColado.avisou > 3000) {
    bloquearTextoColado.avisou = Date.now();
    aviso("Neste campo só vale texto digitado. Colar só é aceito com texto copiado do próprio sistema (comentário, pendência, observação ou justificativa).");
  }
}
["paste", "drop", "beforeinput"].forEach(t => document.addEventListener(t, bloquearTextoColado, true));
