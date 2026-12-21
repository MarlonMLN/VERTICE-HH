// ------------------------------------------------------------------ Editar, incluir e excluir no Efetivo do mapa (pedido do MARLON, 17/12/2026)
/**
 * "Quero poder editar, adicionar e excluir colaboradores e supervisores, engenheiro do efetivo."
 *  - Aba Efetivo: clicar numa pessoa abre a edição no painel de baixo (estilo P6, como a Semanal); ＋ abre uma pessoa nova.
 *  - Aba Supervisores: clicar num supervisor edita nome, engenheiro e coordenador (vale para todas as pessoas dele);
 *    ＋ Supervisor cadastra um supervisor novo (ainda sem equipe); excluir tira o supervisor das pessoas (ou passa para outro).
 *  - Aba Engenheiros (nova): engenheiros e coordenadores, com a mesma edição; ＋ Engenheiro e excluir.
 * No P6 (conta admin, tela larga) a edição fica no painel de baixo e Salvar / Excluir / Desfazer viram os ícones da barra de cima.
 * Nas outras contas (e no celular) a mesma edição abre na janela de sempre. Excluir sempre pede confirmação.
 * Supervisores e engenheiros novos, sem ninguém ligado ainda, ficam na configuração do organograma (ef_itens id "org": cadSups/cadEngs).
 */
const efmEdPainelOk = () => typeof p6Ligado === "function" && p6Ligado() && window.innerWidth > 899;
const efmN = s => String(s || "").trim().replace(/\s+/g, " ");
const efmIgual = (a, b) => !!efmN(a) && normItem(efmN(a)) === normItem(efmN(b));
const efmPorNome = (l, n) => l.filter(c => efmIgual(c.nome, n));
const efmOpcoes = (lista, atual) => [...new Set(lista.map(efmN).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")).map(x => `<option value="${esc(x)}"${efmIgual(x, atual) ? " selected" : ""}>${esc(x)}</option>`).join("");
const efmDl = (id, l) => `<datalist id="${id}">${[...new Set(l.map(efmN).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")).map(x => `<option value="${esc(x)}">`).join("")}</datalist>`;

/** Grava na configuração do organograma sem perder o que já está lá (gerentes, engenheiros, cadastros novos). */
function efmGravarCfg(patch, silencioso) {
  return gravarEfItens([{ id: "org", tipo: "config", dados: { ...orgCfg(), ...patch }, atualizado_em: new Date().toISOString() }], silencioso);
}

// ---- Engenheiros e coordenadores (aba nova)
/** Lista dos engenheiros/coordenadores: os do organograma, os cadastrados aqui e os escritos nas colunas ENGENHEIRO e COORDENADOR. */
function efmEngenheiros() {
  const P = efmPessoas(), cfg = orgCfg(), m = new Map();
  const por = (nome, cargo, coord, disc) => { nome = efmN(nome); if (!nome) return; const k = normItem(nome);
    if (!m.has(k)) m.set(k, { nome, cargo: cargo || "eng", coord: efmN(coord), disc: efmN(disc) });
    const e = m.get(k); if (!e.coord && coord) e.coord = efmN(coord); if (!e.disc && disc) e.disc = efmN(disc); };
  (cfg.engenheiros || []).forEach(x => por(x.nome, x.cargo === "coord" ? "coord" : x.cargo === "ger" ? "ger" : "eng", x.coord, x.disc));
  (cfg.cadEngs || []).forEach(x => por(x.nome, x.cargo, x.coord, x.disc));
  P.forEach(c => por(c.coordenador, "coord"));
  P.forEach(c => por(c.engenheiro, "eng"));
  return [...m.values()].map(e => {
    const l = P.filter(c => efmIgual(c.engenheiro, e.nome) || efmIgual(c.coordenador, e.nome));
    const coord = e.cargo === "eng" ? (efmMaisComum(P.filter(c => efmIgual(c.engenheiro, e.nome)).map(c => c.coordenador)) || e.coord) : "";
    const discs = new Map(); l.forEach(c => { const d = efmN(c.disciplina); if (d) discs.set(d, (discs.get(d) || 0) + 1); });
    return { ...e, coord, disc: [...discs].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]).join(", ") || e.disc,
      sups: new Set(l.map(c => normItem(c.supervisor || "")).filter(Boolean)).size, pessoas: l.length };
  }).sort((a, b) => (a.cargo === "eng") - (b.cargo === "eng") || a.nome.localeCompare(b.nome, "pt-BR"));
}
const EFM_CARGO = { eng: "Engenheiro", coord: "Coordenador", ger: "Gerente" };

/** Faixa de cima das abas Supervisores e Engenheiros: o botão ＋ (mesma altura dos outros) e a contagem. */
const efmBarraAba = (txt, bt) => `<div class="wla-filtros cartao efm-barra">${efmPode() ? bt : ""}<span class="mudo">${txt}</span></div>`;
function efmAbaEngenheiros() {
  const E = efmEngenheiros(), ed = efmPode(), sel = estado.efmEd?.t === "eng" ? estado.efmEd.k : null;
  const linhas = E.map(e => { const k = normItem(e.nome);
    return `<tr class="${sel === k ? "efm-lin-sel" : ""}" ${ed ? `data-k="${esc(k)}" title="Editar" onclick="efmAbrirEd('eng',this.dataset.k)"` : ""}><td><b>${esc(e.nome)}</b></td><td>${esc(EFM_CARGO[e.cargo] || "Engenheiro")}</td><td>${esc(e.coord)}</td><td>${esc(e.disc)}</td>
      <td class="c">${e.sups}</td><td class="c">${e.pessoas}</td></tr>`; }).join("")
    || `<tr><td colspan="6" class="c mudo" style="padding:24px">Nenhum engenheiro ou coordenador. Cadastre em ＋ Novo engenheiro ou preencha a coluna ENGENHEIRO do efetivo.</td></tr>`;
  return efmBarraAba(`${E.filter(e => e.cargo === "eng").length} engenheiro(s) · ${E.filter(e => e.cargo !== "eng").length} coordenador(es)`, `<button class="primario" onclick="efmAbrirEd('eng','')">＋ Novo engenheiro</button>`)
    + efmTab("engenheiros", [["NOME", "efm-w-nome"], ["CARGO", "efm-w-disc"], ["COORDENADOR", "efm-w-nome"], ["DISCIPLINAS", "efm-w-disc"], ["SUPERVISORES", "c efm-w-n"], ["PESSOAS", "c efm-w-n"]], linhas);
}

// ---- Abrir a edição (painel de baixo no P6, janela nas outras contas)
function efmAbrirEd(t, k) {
  if (!efmPode()) return aviso("Esta conta só visualiza o efetivo.");
  if (efmEdPainelOk()) {
    const ed = estado.efmEd;
    if (efmEdSujo && ed && (ed.t !== t || ed.k !== k) && !confirm("A edição aberta embaixo tem alterações não salvas. Descartar?")) return;
    estado.efmEd = { t, k }; efmEdSujo = false; efmEdEl = null; localStorage.setItem("vertice_efm_det", "1"); desenhar();
    document.querySelector("#efmDet .p6-det-corpo input:not([type=checkbox]):not([disabled])")?.focus({ preventScroll: true });
    return;
  }
  const f = efmFormEd(t, k); if (!f) return;
  dialogo(f.titulo, f.html, [{ texto: "Cancelar" }, ...f.botoes.slice().reverse()]);
}
// Pessoa: o que abria a janela (clique na linha, ＋ da árvore, "Abrir ficha" da planilha) abre no painel no P6.
dialogoEfm = function (id) { if (efmEdPainelOk()) return efmAbrirEd("pessoa", id || ""); return efmDialogoPessoa(id); };
function efmDialogoPessoa(id) { const f = efmFormEd("pessoa", id || ""); if (!f) return; dialogo(f.titulo, f.html, [{ texto: "Cancelar" }, ...f.botoes.slice().reverse()]); }

/** Formulário de edição [t] = pessoa | sup | eng; [k] = id da pessoa ou nome normalizado ("" = novo). Devolve { titulo, linha, html, botoes }. */
function efmFormEd(t, k) {
  if (t === "pessoa") return efmFormPessoa(k);
  if (t === "sup") return efmFormSup(k);
  if (t === "eng") return efmFormEng(k);
  return null;
}
const efmCampo = (id, rot, v, extra = "") => `<label class="efm-ed-c"><span>${rot}</span><input id="${id}" value="${esc(v || "")}" ${extra}></label>`;
const efmCx = (id, rot, on) => `<label class="efm-ed-c efm-ed-cx"><span>&nbsp;</span><span><input type="checkbox" id="${id}" ${on ? "checked" : ""}> ${rot}</span></label>`;
const efmInfo = (rot, v) => `<label class="efm-ed-c"><span>${rot}</span><b class="efm-ed-fx">${esc(v == null || v === "" ? "—" : String(v))}</b></label>`;

// ---- Pessoa
function efmFormPessoa(id) {
  const P = efmPessoas(), c = id ? P.find(x => x.id === id) : { ativo: 1 };
  if (!c) return null;
  const listas = ["funcao", "tipo", "disciplina", "engenheiro", "coordenador", "supervisor", "encarregado", "codigoEquipe", "area", "turno", "statusRh", "mobilizacao", "alocacao"];
  const campos = EFM_CAMPOS.map(([k, r]) => efmCampo("efe_" + k, r, c[k], listas.includes(k) ? `list="efeL_${k}" ${LISTA_TODA}` : "")).join("");
  const dls = listas.map(k => k === "tipo" ? `<datalist id="efeL_tipo"><option value="Direto"><option value="Indireto"></datalist>` : efmDl("efeL_" + k, P.map(x => x[k]))).join("");
  const botoes = [{ texto: "Salvar", classe: "primario", acao: () => efmSalvarPessoa(id) }];
  if (id) botoes.push({ texto: "Excluir pessoa", classe: "perigo", acao: () => { setTimeout(() => efmConfirmarExcluirPessoa(id), 0); return false; } });
  return { titulo: id ? "Editar pessoa" : "Nova pessoa", linha: id ? [c.nome, c.funcao].filter(Boolean).join(" · ") : "Nova pessoa no efetivo do mapa",
    html: `<div class="efm-ed-grade">${campos}${efmCx("efe_ativo", "Ativo", Number(c.ativo ?? 1) !== 0)}</div>${dls}`, botoes };
}
function efmSalvarPessoa(id) {
  const d = Object.fromEntries(EFM_CAMPOS.map(([k]) => [k, efmN(val("efe_" + k))]));
  if (!d.nome) { aviso("Informe o nome."); return false; }
  const ant = id ? efmPessoas().find(x => x.id === id) : null;
  if (!id && efmPorNome(efmPessoas(), d.nome).length && !confirm(`Já existe "${d.nome}" no efetivo do mapa. Incluir mesmo assim?`)) return false;
  const { id: _i, ...resto } = ant || {};
  d.ativo = document.getElementById("efe_ativo")?.checked ? 1 : 0;
  const nid = id || efmId();
  gravarEfItens([efmReg(nid, { ...resto, ...d })]).then(ok => { if (!ok) return; efmEdSujo = false; efmEdEl = null;
    if (efmEdPainelOk()) { estado.efmEd = { t: "pessoa", k: nid }; desenhar(); } aviso(id ? "Pessoa atualizada." : "Pessoa incluída."); });
}
function efmConfirmarExcluirPessoa(id) {
  const c = efmPessoas().find(x => x.id === id); if (!c) return;
  dialogo("Excluir pessoa", `<p style="margin-top:0">Excluir <b>${esc(c.nome)}</b> do efetivo do mapa?</p><p class="mudo">O efetivo da Programação não muda.</p>`, [
    { texto: "Cancelar" },
    { texto: "Excluir", classe: "perigo", acao: () => { efmApagar([id]).then(ok => { if (!ok) return; estado.efmEd = null; efmEdSujo = false; efmEdEl = null; desenhar(); aviso("Pessoa excluída do efetivo do mapa."); }); } }]);
}

// ---- Supervisor
function efmFormSup(k) {
  const P = efmPessoas(), A = efmAnalise(), s = k ? A.supervisores.find(x => normItem(x.nome) === k) : null;
  if (k && !s) return null;
  const doSup = s ? P.filter(c => efmIgual(c.supervisor, s.nome)) : [];
  const eng = s ? (efmMaisComum(doSup.map(c => c.engenheiro)) || s.eng) : "", coord = s ? efmMaisComum(doSup.map(c => c.coordenador)) : "";
  const E = efmEngenheiros();
  const dls = efmDl("efeL_eng", E.filter(e => e.cargo === "eng").map(e => e.nome)) + efmDl("efeL_coord", E.filter(e => e.cargo !== "eng").map(e => e.nome)) + efmDl("efeL_disc", P.map(c => c.disciplina));
  const html = `<div class="efm-ed-grade">${efmCampo("efe_nome", "Nome do supervisor *", s?.nome || "")}${efmCampo("efe_disc", "Disciplina", s?.disc || "", `list="efeL_disc" ${LISTA_TODA}`)}
    ${efmCampo("efe_eng", "Engenheiro", eng, `list="efeL_eng" ${LISTA_TODA}`)}${efmCampo("efe_coord", "Coordenador", coord, `list="efeL_coord" ${LISTA_TODA}`)}
    ${s ? efmInfo("Equipes", s.n) + efmInfo("Pessoas", s.pessoas) + efmInfo("Situação", s.sit) : ""}</div>
    <p class="mudo efm-ed-nota">${s ? "Nome, engenheiro e coordenador mudam em todas as pessoas deste supervisor." : "O supervisor novo aparece na lista; ligue as pessoas a ele na coluna SUPERVISOR do efetivo."}</p>${dls}`;
  const botoes = [{ texto: "Salvar", classe: "primario", acao: () => efmSalvarSup(s, { eng, coord }) }];
  if (s) botoes.push({ texto: "Excluir supervisor", classe: "perigo", acao: () => { setTimeout(() => efmConfirmarExcluirSup(s), 0); return false; } });
  return { titulo: s ? "Editar supervisor" : "Novo supervisor", linha: s ? `${s.nome}${s.disc ? " · " + s.disc : ""}` : "Novo supervisor", html, botoes };
}
function efmSalvarSup(s, antes) {
  const nome = efmN(val("efe_nome")), disc = efmN(val("efe_disc")), eng = efmN(val("efe_eng")), coord = efmN(val("efe_coord"));
  if (!nome) { aviso("Informe o nome do supervisor."); return false; }
  const P = efmPessoas(), cfg = orgCfg();
  if ((!s || !efmIgual(nome, s.nome)) && efmAnalise().supervisores.some(x => efmIgual(x.nome, nome)) && !confirm(`Já existe o supervisor "${nome}". Juntar com ele?`)) return false;
  const regs = [];
  if (s) {
    const mEng = eng !== efmN(antes.eng), mCoord = coord !== efmN(antes.coord), mNome = nome !== s.nome;
    P.forEach(c => {
      const { id, ...d } = c; let mud = false;
      if (efmIgual(c.supervisor, s.nome)) { if (mNome) { d.supervisor = nome; mud = true; } if (mEng) { d.engenheiro = eng; mud = true; } if (mCoord) { d.coordenador = coord; mud = true; } }
      if (mNome && efmIgual(c.nome, s.nome)) { d.nome = nome; mud = true; } // o próprio supervisor na lista
      if (mud) regs.push(efmReg(id, d));
    });
  }
  // Configuração do organograma: troca o nome onde ele aparece e guarda o supervisor cadastrado aqui.
  const kAnt = s ? normItem(s.nome) : "", kNovo = normItem(nome);
  const engenheiros = (cfg.engenheiros || []).map(e => ({ ...e, sups: (e.sups || []).map(x => normItem(x) === kAnt ? kNovo : x) }));
  if (eng && engenheiros.length) { const alvo = engenheiros.find(e => efmIgual(e.nome, eng));
    if (alvo) { engenheiros.forEach(e => { e.sups = (e.sups || []).filter(x => normItem(x) !== kNovo); }); alvo.sups = [...(alvo.sups || []), kNovo]; } }
  const cadSups = (cfg.cadSups || []).filter(x => !efmIgual(x.nome, s?.nome || nome) && !efmIgual(x.nome, nome));
  if (!s || (cfg.cadSups || []).some(x => efmIgual(x.nome, s.nome))) cadSups.push({ nome, disc, eng, coord });
  (async () => {
    if (regs.length && !(await gravarEfItens(regs, true))) return;
    if (!(await efmGravarCfg({ engenheiros: cfg.engenheiros ? engenheiros : undefined, cadSups }, true))) return;
    efmEdSujo = false; efmEdEl = null; estado.efmEd = efmEdPainelOk() ? { t: "sup", k: kNovo } : null; desenhar();
    aviso(s ? `Supervisor atualizado${regs.length ? ` (${regs.length} pessoa(s))` : ""}.` : "Supervisor incluído.");
  })();
}
function efmConfirmarExcluirSup(s) {
  const P = efmPessoas(), doSup = P.filter(c => efmIgual(c.supervisor, s.nome)), proprio = efmPorNome(P, s.nome);
  const outros = efmAnalise().supervisores.filter(x => !efmIgual(x.nome, s.nome)).map(x => x.nome);
  dialogo("Excluir supervisor", `<p style="margin-top:0">Excluir o supervisor <b>${esc(s.nome)}</b>?</p>
    ${doSup.length ? `<label>As ${doSup.length} pessoa(s) dele passam para<select id="efeDest"><option value="">(ficar sem supervisor)</option>${efmOpcoes(outros)}</select></label>` : ""}
    ${proprio.length ? `<label class="chip-filtro" style="margin-top:10px"><input type="checkbox" id="efeTiraPessoa"> Excluir também ${esc(s.nome)} da lista de pessoas</label>` : ""}
    <p class="mudo">O efetivo da Programação não muda.</p>`, [
    { texto: "Cancelar" },
    { texto: "Excluir", classe: "perigo", acao: () => {
      const dest = efmN(val("efeDest")), tira = !!document.getElementById("efeTiraPessoa")?.checked;
      const regs = doSup.filter(c => !tira || !proprio.includes(c)).map(c => { const { id, ...d } = c; d.supervisor = dest; return efmReg(id, d); });
      const cfg = orgCfg(), k = normItem(s.nome);
      (async () => {
        if (regs.length && !(await gravarEfItens(regs, true))) return;
        if (tira && !(await efmApagar(proprio.map(c => c.id)))) return;
        if (!(await efmGravarCfg({ engenheiros: cfg.engenheiros ? cfg.engenheiros.map(e => ({ ...e, sups: (e.sups || []).filter(x => normItem(x) !== k) })) : undefined,
          cadSups: (cfg.cadSups || []).filter(x => !efmIgual(x.nome, s.nome)) }, true))) return;
        estado.efmEd = null; efmEdSujo = false; efmEdEl = null; desenhar(); aviso("Supervisor excluído.");
      })();
    } }]);
}

// ---- Engenheiro / coordenador
function efmFormEng(k) {
  const E = efmEngenheiros(), e = k ? E.find(x => normItem(x.nome) === k) : null, P = efmPessoas();
  if (k && !e) return null;
  const coords = E.filter(x => x.cargo !== "eng" && (!e || !efmIgual(x.nome, e.nome))).map(x => x.nome);
  const cargo = e?.cargo || "eng";
  const html = `<div class="efm-ed-grade">${efmCampo("efe_nome", "Nome *", e?.nome || "")}
    <label class="efm-ed-c"><span>Cargo</span><select id="efe_cargo" ${e ? "disabled title=\"O cargo vem da coluna em que o nome está (ENGENHEIRO ou COORDENADOR)\"" : ""}>${Object.entries(EFM_CARGO).map(([v, t]) => `<option value="${v}" ${v === cargo ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    ${efmCampo("efe_coord", "Coordenador (do engenheiro)", e?.coord || "", `list="efeL_coord" ${LISTA_TODA}`)}${efmCampo("efe_disc", "Disciplina", e?.disc || "", `list="efeL_disc" ${LISTA_TODA}`)}
    ${e ? efmInfo("Supervisores", e.sups) + efmInfo("Pessoas", e.pessoas) : ""}</div>
    <p class="mudo efm-ed-nota">${e ? "Nome e coordenador mudam em todas as pessoas ligadas a ele (colunas ENGENHEIRO e COORDENADOR) e no organograma." : "O engenheiro novo aparece na lista e no organograma; ligue as pessoas a ele na coluna ENGENHEIRO do efetivo."}</p>
    ${efmDl("efeL_coord", coords)}${efmDl("efeL_disc", P.map(c => c.disciplina))}`;
  const botoes = [{ texto: "Salvar", classe: "primario", acao: () => efmSalvarEng(e) }];
  if (e) botoes.push({ texto: "Excluir engenheiro", classe: "perigo", acao: () => { setTimeout(() => efmConfirmarExcluirEng(e), 0); return false; } });
  return { titulo: e ? `Editar ${(EFM_CARGO[e.cargo] || "engenheiro").toLowerCase()}` : "Novo engenheiro", linha: e ? `${e.nome} · ${EFM_CARGO[e.cargo] || "Engenheiro"}` : "Novo engenheiro ou coordenador", html, botoes };
}
function efmSalvarEng(e) {
  const nome = efmN(val("efe_nome")), coord = efmN(val("efe_coord")), disc = efmN(val("efe_disc")), cargo = e?.cargo || val("efe_cargo") || "eng";
  if (!nome) { aviso("Informe o nome."); return false; }
  if ((!e || !efmIgual(nome, e.nome)) && efmEngenheiros().some(x => efmIgual(x.nome, nome)) && !confirm(`Já existe "${nome}" na lista. Juntar com ele?`)) return false;
  const P = efmPessoas(), cfg = orgCfg(), regs = [];
  if (e) {
    const mNome = nome !== e.nome, mCoord = cargo === "eng" && coord !== efmN(e.coord);
    P.forEach(c => {
      const { id, ...d } = c; let mud = false;
      if (mNome && efmIgual(c.coordenador, e.nome)) { d.coordenador = nome; mud = true; }
      if (efmIgual(c.engenheiro, e.nome)) { if (mNome) { d.engenheiro = nome; mud = true; } if (mCoord) { d.coordenador = coord; mud = true; } }
      if (mNome && efmIgual(c.nome, e.nome)) { d.nome = nome; mud = true; }
      if (mud) regs.push(efmReg(id, d));
    });
  }
  // Organograma: troca o nome (e o coordenador) na configuração; engenheiro novo entra nela, ou em cadEngs quando o organograma é automático.
  const anti = e?.nome || nome;
  let engenheiros = cfg.engenheiros ? cfg.engenheiros.map(x => ({ ...x, nome: efmIgual(x.nome, anti) ? nome : x.nome, coord: efmIgual(x.coord, anti) ? nome : x.coord })) : undefined;
  if (engenheiros) { const x = engenheiros.find(y => efmIgual(y.nome, nome));
    if (x) { if (cargo === "eng") x.coord = coord; if (disc && !e) x.disc = disc; }
    else if (!e && engenheiros.length) engenheiros.push({ nome, disc, setor: "", sups: [], cargo, coord: cargo === "eng" ? coord : "" }); }
  let cadEngs = (cfg.cadEngs || []).map(x => ({ ...x, nome: efmIgual(x.nome, anti) ? nome : x.nome, coord: efmIgual(x.coord, anti) ? nome : x.coord }));
  const emCfg = (engenheiros || []).some(y => efmIgual(y.nome, nome));
  if (!emCfg) { const x = cadEngs.find(y => efmIgual(y.nome, nome)); if (x) { if (cargo === "eng") x.coord = coord; if (disc) x.disc = disc; } else if (!e) cadEngs.push({ nome, cargo, coord: cargo === "eng" ? coord : "", disc }); }
  (async () => {
    if (regs.length && !(await gravarEfItens(regs, true))) return;
    if (!(await efmGravarCfg({ engenheiros, cadEngs }, true))) return;
    efmEdSujo = false; efmEdEl = null; estado.efmEd = efmEdPainelOk() ? { t: "eng", k: normItem(nome) } : null; desenhar();
    aviso(e ? `${EFM_CARGO[cargo] || "Engenheiro"} atualizado${regs.length ? ` (${regs.length} pessoa(s))` : ""}.` : `${EFM_CARGO[cargo] || "Engenheiro"} incluído.`);
  })();
}
function efmConfirmarExcluirEng(e) {
  const P = efmPessoas(), lig = P.filter(c => efmIgual(c.engenheiro, e.nome) || efmIgual(c.coordenador, e.nome)), proprio = efmPorNome(P, e.nome);
  const outros = efmEngenheiros().filter(x => !efmIgual(x.nome, e.nome) && (x.cargo === "eng") === (e.cargo === "eng")).map(x => x.nome);
  const qual = (EFM_CARGO[e.cargo] || "Engenheiro").toLowerCase();
  dialogo(`Excluir ${qual}`, `<p style="margin-top:0">Excluir o ${qual} <b>${esc(e.nome)}</b>?</p>
    ${lig.length ? `<label>As ${lig.length} pessoa(s) ligadas a ele passam para<select id="efeDest"><option value="">(ficar em branco)</option>${efmOpcoes(outros)}</select></label>` : ""}
    ${proprio.length ? `<label class="chip-filtro" style="margin-top:10px"><input type="checkbox" id="efeTiraPessoa"> Excluir também ${esc(e.nome)} da lista de pessoas</label>` : ""}
    <p class="mudo">O efetivo da Programação não muda.</p>`, [
    { texto: "Cancelar" },
    { texto: "Excluir", classe: "perigo", acao: () => {
      const dest = efmN(val("efeDest")), tira = !!document.getElementById("efeTiraPessoa")?.checked;
      const regs = lig.filter(c => !tira || !proprio.includes(c)).map(c => { const { id, ...d } = c;
        if (efmIgual(d.engenheiro, e.nome)) d.engenheiro = dest; if (efmIgual(d.coordenador, e.nome)) d.coordenador = dest; return efmReg(id, d); });
      const cfg = orgCfg();
      (async () => {
        if (regs.length && !(await gravarEfItens(regs, true))) return;
        if (tira && !(await efmApagar(proprio.map(c => c.id)))) return;
        if (!(await efmGravarCfg({ engenheiros: cfg.engenheiros ? cfg.engenheiros.filter(x => !efmIgual(x.nome, e.nome)).map(x => ({ ...x, coord: efmIgual(x.coord, e.nome) ? dest : x.coord })) : undefined,
          cadEngs: (cfg.cadEngs || []).filter(x => !efmIgual(x.nome, e.nome)) }, true))) return;
        estado.efmEd = null; efmEdSujo = false; efmEdEl = null; desenhar(); aviso(`${EFM_CARGO[e.cargo] || "Engenheiro"} excluído.`);
      })();
    } }]);
}

// ---- Painel de baixo (P6)
let efmEdSujo = false, efmEdEl = null;
const EFM_ED_ABA = { efetivo: "pessoa", supervisores: "sup", engenheiros: "eng" };
const EFM_ED_NOME = { pessoa: "Editar pessoa", sup: "Editar supervisor", eng: "Editar engenheiro" };
function efmPainelDepois() {
  document.getElementById("efmDet")?.remove();
  if (estado.aba !== "efcad" || !efmEdPainelOk() || !efmPode()) return;
  const aba = efmAba(), t = EFM_ED_ABA[aba];
  if (!t || (aba === "efetivo" && (efmModoPlan() || !efmPessoas().length))) return;
  const box = document.querySelector("#conteudo .efm-corpo, #conteudo .efm-aba")?.parentElement; if (!box) return;
  if (estado.efmEd && estado.efmEd.t !== t) estado.efmEd = null;
  const ed = estado.efmEd, fechado = localStorage.getItem("vertice_efm_det") === "0";
  // A tela redesenhou (atualização automática) com o formulário mexido: devolve o mesmo formulário, sem perder o que foi digitado.
  if (efmEdSujo && efmEdEl && ed && efmEdEl.dataset.k === ed.t + ":" + ed.k && !fechado) { box.appendChild(efmEdEl); efmMarcarLinha(); iconesEdicaoP6(efmEdEl.querySelector(".p6-det-corpo")); efmAjustarAltura(); return; }
  const f = ed ? efmFormEd(ed.t, ed.k) : null;
  if (ed && !f) estado.efmEd = null;
  const d = document.createElement("div"); d.id = "efmDet"; d.className = "p6-det efm-det" + (fechado ? " fechado" : ""); d.dataset.k = ed ? ed.t + ":" + ed.k : "";
  d.innerHTML = `<div class="p6-det-abas"><button class="${fechado ? "" : "sel"}" onclick="localStorage.setItem('vertice_efm_det','1');desenhar()">${f ? esc(f.titulo) : EFM_ED_NOME[t]}</button>`
    + (t === "pessoa" ? `<button class="efm-det-novo" onclick="efmAbrirEd('pessoa','')">＋ Nova pessoa</button>` : t === "sup" ? `<button class="efm-det-novo" onclick="efmAbrirEd('sup','')">＋ Novo supervisor</button>` : `<button class="efm-det-novo" onclick="efmAbrirEd('eng','')">＋ Novo engenheiro</button>`)
    + `<span class="p6-det-linha">${esc(f?.linha || "")}</span><button class="p6-det-rec" title="${fechado ? "Mostrar" : "Recolher"} o painel de edição" onclick="localStorage.setItem('vertice_efm_det','${fechado ? 1 : 0}');desenhar()">${fechado ? "▴" : "▾"}</button></div>`
    + (fechado ? "" : `<div class="p6-det-corpo ${f ? "p6-edit" : "efm-det-curto"}">${f ? `<div class="p6-edit-form efm-ed-form">${f.html}</div><div class="p6-edit-bts">${f.botoes.map((b, i) => `<button type="button" class="${b.classe || ""}" data-k="${i}">${b.texto}</button>`).join("")}<button type="button" data-desf="1">Desfazer alterações</button></div>`
      : `<span class="p6-vazio efm-det-vazio">Clique numa linha da tabela para editar${t === "pessoa" ? " a pessoa" : t === "sup" ? " o supervisor" : " o engenheiro"}, ou use ${t === "pessoa" ? "＋ Nova pessoa" : t === "sup" ? "＋ Novo supervisor" : "＋ Novo engenheiro"} para incluir.</span>`}</div>`);
  box.appendChild(d); efmEdEl = d;
  const corpo = d.querySelector(".p6-det-corpo");
  if (f && corpo) {
    corpo.addEventListener("input", () => { efmEdSujo = true; });
    corpo.addEventListener("change", () => { efmEdSujo = true; });
    corpo.querySelectorAll(".p6-edit-bts button").forEach(el => el.onclick = () => {
      if (el.dataset.desf) { efmEdSujo = false; efmEdEl = null; desenhar(); return; }
      const b = f.botoes[el.dataset.k]; b.acao && b.acao();
    });
    iconesEdicaoP6(corpo);
    if (typeof comboListas === "function") comboListas();
  }
  efmMarcarLinha(); efmAjustarAltura();
  // Outras rotinas de altura (painel P6, grades) rodam depois: confere de novo e volta a página para o topo.
  requestAnimationFrame(() => setTimeout(() => { efmAjustarAltura(); if (window.scrollY) window.scrollTo(0, 0); }, 60));
}
/** Linha aberta embaixo fica marcada na tabela. */
function efmMarcarLinha() {
  const ed = estado.efmEd;
  document.querySelectorAll("#conteudo .efm-lin-sel").forEach(r => r.classList.remove("efm-lin-sel"));
  if (!ed?.k) return;
  const sel = ed.t === "pessoa" ? `tr[data-id="${CSS.escape(ed.k)}"]` : `tr[data-k="${CSS.escape(ed.k)}"]`;
  document.querySelectorAll("#conteudo .efm-plan " + sel + ", #conteudo .efm-aba " + sel).forEach(r => r.classList.add("efm-lin-sel"));
}
/** Tabela + painel cabem na janela até o rodapé (sem rolagem da página): a tabela encolhe o que o painel ocupa. */
function efmAjustarAltura() {
  const d = document.getElementById("efmDet"); if (!d) return;
  const alvo = document.querySelector("#conteudo .efm-corpo") || document.querySelector("#conteudo .efm-aba .tab-app"); if (!alvo) return;
  const prop = alvo.classList.contains("efm-corpo") ? "height" : "maxHeight";
  alvo.style[prop] = ""; if (prop === "height") alvo.style.minHeight = "0";
  const limite = window.innerHeight - 24 - 6, sobra = d.getBoundingClientRect().bottom - limite;
  if (sobra > 0) alvo.style[prop] = Math.max(200, Math.floor(alvo.getBoundingClientRect().height - sobra)) + "px";
  // Margens de baixo da página também contam: nada de rolagem vertical.
  const resto = document.scrollingElement.scrollHeight - window.innerHeight;
  if (resto > 0) alvo.style[prop] = Math.max(200, Math.floor(alvo.getBoundingClientRect().height - resto)) + "px";
}
// Depois de cada desenho (por fora do P6, que refaz a barra de ferramentas), o painel de edição do Efetivo.
const desenharSemEfmEd = desenhar;
desenhar = function () { const r = desenharSemEfmEd.apply(this, arguments); try { efmPainelDepois(); } catch (e) { console.warn(e); } return r; };
window.addEventListener("resize", () => { if (document.getElementById("efmDet")) efmAjustarAltura(); });
// Clique na pessoa do Efetivo (modo tabela): no P6 abre embaixo.
efmCliqueLinha = function (ev, tr) { if (efmEdPainelOk()) return efmAbrirEd("pessoa", tr.dataset.id); return efmDialogoPessoa(tr.dataset.id); };
