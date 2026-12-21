// ------------------------------------------------------------------ Take Off: programar a semana pelo ID único (pedido do MARLON, 08/12/2026)
/**
 * "Programar a semana usando o meu take off (coluna ID ÚNICO): ir selecionando e programando com base na minha seleção,
 * depois enviar para a Programação de modo que fique interligado e qualquer avanço que eu der na Programação seja dado
 * automaticamente no take off."
 *
 * Como funciona (mesmo caminho da Montagem da programação do Caderno de Projeto):
 *   1) Itens e avanço: marcar itens (caixa de seleção) e "📅 Programar na semana": escolhe a semana (técnico: só semanas
 *      futuras), a etapa do critério (só etapas medidas em quantidade), o tipo (só os cadastrados na aba Tipo da
 *      disciplina), os dias e a quantidade de cada item (padrão = saldo da etapa). Fica guardado no próprio item:
 *      it.mont[etapa] = { sem, q, dias[7], tipo, sup, enc, em, por }.
 *   2) Tela "Programar semana": revisa, altera, tira e "🚀 Enviar para a Programação" (entra no fim do bloco da
 *      disciplina; o resto da semana não muda). Cada linha da Programação leva linha.to = { id: ID ÚNICO, k: etapa }.
 *   3) Vínculo guardado no item: it.pl["<semana>|<id da linha>"] = { k, sem, r } (r = REAL já levado ao take-off).
 *      Sempre que a Programação é gravada ou o Take Off abre, o REAL de cada linha ligada é somado e a diferença entra
 *      na quantidade executada da etapa (com a data do último dia com REAL e o histórico "Programação SEM xx").
 *      O lançamento manual no Take Off continua valendo: só a diferença do REAL é somada ou tirada.
 * Sem SQL novo: usa takeoff_itens e programacoes_campo como já estão.
 */

const TO_DIAS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
/** Etapas que dá para programar: todas (MARLON, 08/12/2026). Interligação conta em pontas (0 a 2) e teste em unidade (0 ou 1). */
const toEtapasProg = pq => pq?.etapas || [];
const toEtapa = (pq, k) => (pq?.etapas || []).find(e => e.k === k);
/** Quanto a etapa já tem e o máximo dela, na unidade programada (pontas: 2; teste: 1; demais: a quantidade). */
function toValEtapa(pq, it, k) {
  const et = toEtapa(pq, k), x = it.e?.[k] || {};
  if (et?.tipo === "pontas") return { v: (Number(x.p1) === 1 ? 1 : 0) + (Number(x.p2) === 1 ? 1 : 0), max: 2 };
  if (et?.tipo === "ok") return { v: Number(x.q) === 1 ? 1 : 0, max: 1 };
  return { v: Number(x.q) || 0, max: toTotEtapa(pq, it) };
}
const toNomeDisc = () => { try { return typeof cdpNomeEletrica === "function" ? cdpNomeEletrica() : "ELÉTRICA"; } catch (e) { return "ELÉTRICA"; } };
function toPodeEnviar() {
  if (ehGerente()) return true;
  try { const i = casaBloco(toNomeDisc()); return minhasDiscs().some(d => casaBloco(d) === i); } catch (e) { return false; }
}
/** Tipos que a Programação aceita para a disciplina (aba Tipo); sem cadastro, a lista geral. */
function toTiposProg() {
  let l = null; try { l = tiposDaDisc(toNomeDisc()); } catch (e) {}
  if (!l) try { l = listaCad("tipos"); } catch (e) { l = []; }
  return l || [];
}
/** Tipo sugerido para a etapa, entre os cadastrados (pelo nome da PQ e da etapa). */
function toTipoSugerido(pq, et, it) {
  const l = toTiposProg(), n = s => normItem(s);
  const chaves = { cabos: ["CABO"], cabosforn: ["CABO"], infra: [/LEITO/.test(n(it?.tipo || it?.desc)) ? "LEITO" : "ELETRODUTO", "INFRA"], infraforn: ["INFRA", "ELETRODUTO"],
    ilum: ["ILUMIN"], bot: ["BOTOEIRA"], spci: ["SPCI"], eq1: ["PAINE", "EQUIP"], eq2: ["SUBESTA", "EQUIP"], eq3: ["LUBRIF", "HIDRAUL", "EQUIP"], eq4: ["REMOTA", "PAINE", "EQUIP"] }[pq.k] || [];
  const et1 = n(et?.nome).split(" ")[0].slice(0, 5);
  for (const c of chaves) { const a = l.filter(t => n(t).includes(c)); if (a.length) return a.find(t => et1 && n(t).includes(et1)) || a[0]; }
  return "";
}
/** Quanto falta da etapa (quantidade da etapa menos o executado). */
const toSaldoEtapa = (pq, it, k) => { const { v, max } = toValEtapa(pq, it, k); return Math.max(0, Math.round((max - v) * 100) / 100); };
const toUndProg = (pq, it, k) => { const t = toEtapa(pq, k)?.tipo; return t === "pontas" ? "PT" : t === "ok" ? "UN" : (pq.regra === "pecas" ? "PÇ" : String(it.und || "")).toUpperCase(); };

/**
 * Encarregado escolhido na lista do Efetivo (organograma); o supervisor dele entra sozinho (pedido do MARLON, 08/12/2026).
 * Sem encarregado cadastrado, o campo fica livre para digitar.
 */
function toCampoEnc(idEnc, idSup, atual) {
  let nomes = []; try { nomes = nomesCadastro("encarregados"); } catch (e) {}
  const a = String(atual || "").trim(); if (a && !nomes.some(n => normItem(n) === normItem(a))) nomes = [a, ...nomes];
  const ev = `onchange="try{encarregadoMudou('${idEnc}','${idSup}',true)}catch(e){}"`;
  return nomes.length ? `<label>Encarregado (N3)<select id="${idEnc}" ${ev}><option value="">—</option>${nomes.map(n => `<option ${normItem(n) === normItem(a) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`
    : `<label>Encarregado (N3)<input id="${idEnc}" autocomplete="off" value="${esc(a)}" ${ev}></label>`;
}

// ---- Textos prontos da descrição e suportes (pedido do MARLON, 08/12/2026)
/** Suportes: atividades extras do item (não entram no avanço do take-off, que segue o critério da PQ). */
const TO_SUP = { fab_sup: { k: "fab_sup", nome: "Fabricação de suporte", tipoProg: "ELET. - FABR. SUPORTE", sup: true },
  mont_sup: { k: "mont_sup", nome: "Montagem de suporte", tipoProg: "ELET. - SUPORTE", sup: true } };
/** PQs de equipamentos e infra: têm a opção de fabricação e de montagem de suporte. */
const TO_COM_SUP = new Set(["infra", "infraforn", "ilum", "eq1", "eq2", "eq3", "eq4", "spci", "bot"]);
const toEtapaX = (pq, k) => TO_SUP[k] || toEtapa(pq, k);
/** Texto padrão de cada etapa (o usuário troca em ⚙ Textos da descrição). */
function toTextoPadrao(pq, k) {
  const fixo = { "cabos|lanc": "LANÇAMENTO DE CABO", "cabos|inter": "INTERLIGAÇÃO DE CABO", "cabos|teste": "TESTE DE CABO", "cabosforn|lanc": "LANÇAMENTO DE CABO",
    "infra|mont": "MONTAGEM DE ELETRODUTO", "infra|comp": "COMPLEMENTAÇÃO DE ELETRODUTO", "infraforn|mont": "MONTAGEM DE ELETRODUTO" }[pq.k + "|" + k];
  if (fixo) return fixo;
  if (k === "fab_sup") return "FABRICAÇÃO DE SUPORTE PARA";
  if (k === "mont_sup") return "MONTAGEM DE SUPORTE PARA";
  const et = toEtapa(pq, k); return `${et?.nome || k} DE ${pq.grupo || pq.nome}`.toUpperCase();
}
const toTextosCfg = () => toDados().cfg.textos || {};
const toTexto = (pq, k) => toTextosCfg()[pq.k + "|" + k] || toTextoPadrao(pq, k);
/** Todos os textos prontos (para escolher na janela Programar). */
function toTodosTextos() {
  const l = []; TO_PQS.forEach(pq => [...pq.etapas.map(e => e.k), ...(TO_COM_SUP.has(pq.k) ? ["fab_sup", "mont_sup"] : [])].forEach(k => l.push(toTexto(pq, k))));
  (toTextosCfg()._extras || []).forEach(t => l.push(t));
  return [...new Set(l.filter(Boolean))];
}
/** Quantidade de suportes: 1 por equipamento; infra 1 a cada 2 m, no mínimo 2 (mesma regra do Caderno de Projeto). */
function toQtdSuportes(pq, it) {
  if (pq.k === "infra" || pq.k === "infraforn") { const m = Number(it.base) || Number(it.qtd) || 0; return Math.max(2, Math.ceil(m / 2)); }
  return 1;
}
function toDialogoTextos() {
  const pqs = TO_PQS.filter(p => toDados().itens.some(i => i.pq === p.k)), cfg = toTextosCfg();
  const campo = (pq, k, nome) => `<label>${esc(nome)}<input class="to-txt" data-k="${pq.k}|${k}" value="${esc(cfg[pq.k + "|" + k] || "")}" placeholder="${esc(toTextoPadrao(pq, k))}"></label>`;
  dialogo("⚙ Textos da descrição", `<p class="mudo" style="margin:0 0 8px">Texto pronto que abre a descrição da atividade na Programação (depois vem a descrição do item e o TAG). Em branco = o texto cinza.</p>
    ${pqs.map(pq => `<fieldset class="cdp-paleta"><legend>${esc(pq.sigla)} · ${esc(pq.nome)}</legend><div class="linha-campos">${pq.etapas.map(e => campo(pq, e.k, e.nome)).join("")}
      ${TO_COM_SUP.has(pq.k) ? campo(pq, "fab_sup", "Fabricação de suporte") + campo(pq, "mont_sup", "Montagem de suporte") : ""}</div></fieldset>`).join("")}
    <fieldset class="cdp-paleta"><legend>Outros textos para escolher</legend><label>Um por linha<textarea id="to_txt_extra" rows="3">${esc((cfg._extras || []).join("\n"))}</textarea></label></fieldset>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const textos = {}; document.querySelectorAll(".to-txt").forEach(el => { const v = el.value.trim().toUpperCase(); if (v) textos[el.dataset.k] = v; });
      const ex = val("to_txt_extra").split("\n").map(x => x.trim().toUpperCase()).filter(Boolean); if (ex.length) textos._extras = ex;
      const c = { ...toDados().cfg, textos };
      gravarTo([{ id: "cfg", tipo: "cfg", pq: "cfg", dados: c, atualizado_em: new Date().toISOString() }]).then(ok => { if (ok) { toDados().cfg = c; desenhar(); aviso("Textos salvos."); } });
    } }]);
  document.getElementById("dlg")?.classList.add("largo");
}

// ---- 1) Programar os itens marcados
function toDialogoProgramar() {
  const sel = [...(estado.toSel || [])].map(id => toDados().idx.get(id)).filter(Boolean); if (!sel.length) return aviso("Marque os itens que vai programar.");
  const pq = toPq(sel[0].pq), ets = toEtapasProg(pq); if (!ets.length) return aviso("Esta PQ não tem etapa para programar.");
  const tec = !ehGerente(), vig = semanaVigente(), prox = addDias(vig, 7);
  const semIni = estado.toProgSem && !(tec && estado.toProgSem <= vig) ? estado.toProgSem : prox;
  const campoSem = tec ? `<select id="tpg_sem">${semanasFuturasTec(semIni).map(s => `<option value="${s}" ${s === semIni ? "selected" : ""}>${esc(nomeSemana(s).replace("_", " "))} · ${dataBR(s)}</option>`).join("")}</select>`
    : `<input type="date" id="tpg_sem" value="${semIni}">`;
  const tipos = toTiposProg(), tipo0 = toTipoSugerido(pq, ets[0], sel[0]);
  const linhas = sel.map((it, j) => `<tr><td class="mono">${esc(it.id)}</td><td class="mono">${esc(it.tag || "")}</td><td class="to-desc">${esc(it.desc || it.tipo2 || it.tipo1 || it.tipo || "")}</td>
      <td class="num" id="tpg_sd${j}"></td><td><input type="number" step="any" min="0" id="tpg_q${j}" style="width:90px"></td><td id="tpg_u${j}">${esc(toUndProg(pq, it, ets[0].k))}</td></tr>`).join("");
  dialogo(`Programar ${sel.length} item(ns) · ${esc(pq.sigla)}`, `<fieldset class="cdp-paleta"><legend>Semana e etapa</legend><div class="linha-campos">
      <label>Semana${campoSem}</label>
      <label>Etapa do critério<select id="tpg_et">${ets.map(e => `<option value="${e.k}">${esc(e.nome)} (${num(e.peso * 100, 0)}%)</option>`).join("")}</select></label>
      <label title="Automático pela etapa e PQ; para mudar o texto use ⚙ Textos da descrição (tela Programar semana)">Texto da descrição <small class="mudo">automático</small><input id="tpg_txt" readonly tabindex="-1" class="to-auto" value="${esc(toTexto(pq, ets[0].k))}"></label>
      <label>Tipo (aba Tipo)<select id="tpg_tp"><option value="">—</option>${tipos.map(t => `<option ${normItem(t) === normItem(tipo0) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label></div>
      <div class="linha-campos">${toCampoEnc("tpg_enc", "tpg_sup", estado.toUltEnc)}<label>Supervisor (N2) <small class="mudo">vem do encarregado</small><input id="tpg_sup" autocomplete="off" placeholder="Ex.: EDMILSON" value="${esc(estado.toUltSup || "")}"></label></div>
      <div class="to-dias-prog"><span class="mudo">Dias:</span>${TO_DIAS.map((d, k) => `<label class="to-chk"><input type="checkbox" id="tpg_d${k}" ${k < 5 ? "checked" : ""}> ${d}</label>`).join("")}</div>
      ${TO_COM_SUP.has(pq.k) ? `<div class="to-dias-prog"><span class="mudo">Suportes:</span><label class="to-chk"><input type="checkbox" id="tpg_fs"> Fabricação de suporte</label><label class="to-chk"><input type="checkbox" id="tpg_ms"> Montagem de suporte</label>
        <small class="mudo">${pq.k.startsWith("infra") ? "1 suporte a cada 2 m (mínimo 2)" : "1 suporte por equipamento"}; entram como atividades a mais, nos mesmos dias</small></div>` : ""}</fieldset>
    ${tec ? `<p class="mudo" style="font-size:12.5px;margin:4px 0">A semana vigente e as passadas não podem ser programadas: só aparecem semanas futuras.</p>` : ""}
    <div class="wla-rolagem" style="max-height:44vh"><table class="wla-tab to-tab"><thead><tr><th>ID único</th><th>TAG</th><th>Descrição</th><th>Saldo da etapa</th><th>Programar</th><th>Und</th></tr></thead><tbody>${linhas}</tbody></table></div>
    <p class="mudo" style="font-size:12.5px">A quantidade vem com o saldo da etapa; mude se for programar só uma parte. Ela é dividida entre os dias marcados.</p>`,
    [{ texto: "Cancelar" }, { texto: "➕ Colocar na montagem da semana", classe: "primario", acao: () => toGuardarProgramar(sel, pq) }]);
  document.getElementById("dlg")?.classList.add("largo");
  const preencher = () => { const k = val("tpg_et"); sel.forEach((it, j) => { const s = toSaldoEtapa(pq, it, k), m = it.mont?.[k];
    const sd = document.getElementById("tpg_sd" + j); if (sd) sd.textContent = toQ(s); const u = document.getElementById("tpg_u" + j); if (u) u.textContent = toUndProg(pq, it, k); const q = document.getElementById("tpg_q" + j); if (q) { const v = m && !m.enviado ? m.q : s; q.value = v ? Number(v).toFixed(2) : ""; } }); };
  const et = document.getElementById("tpg_et"); if (et) et.onchange = () => { preencher(); const tp = document.getElementById("tpg_tp"), s = toTipoSugerido(pq, pq.etapas.find(e => e.k === et.value), sel[0]); if (tp && s) tp.value = s; const tx = document.getElementById("tpg_txt"); if (tx) tx.value = toTexto(pq, et.value); };
  preencher();
}
function toGuardarProgramar(sel, pq) {
  const sem = segundaDe(val("tpg_sem") || addDias(semanaVigente(), 7));
  if (semanaFechadaTec(sem)) { aviso("A programação da semana vigente e das semanas passadas não pode ser alterada. Escolha uma semana futura."); return false; }
  const k = val("tpg_et"), dias = TO_DIAS.map((_, d) => !!document.getElementById("tpg_d" + d)?.checked);
  if (!dias.some(Boolean)) { aviso("Marque pelo menos um dia."); return false; }
  const tipo = val("tpg_tp"), sup = val("tpg_sup").trim(), enc = val("tpg_enc").trim(), em = new Date().toISOString();
  if (tipo && tipoPermitido(toNomeDisc(), tipo) === null) return avisoTipoRecusado(toNomeDisc(), tipo);
  estado.toUltSup = sup; estado.toUltEnc = enc; estado.toProgSem = sem;
  const novos = [];
  sel.forEach((it, j) => {
    const q = Number(String(val("tpg_q" + j)).replace(",", ".")) || 0; if (!(q > 0)) return;
    const mont = { ...(it.mont || {}), [k]: { sem, q, dias, tipo, sup, enc, txt: val("tpg_txt"), und: toUndProg(pq, it, k), em, por: toEu() } };
    // Suportes marcados: uma atividade a mais para cada (quantidade pela regra, tipo de suporte se estiver cadastrado).
    [["tpg_fs", "fab_sup"], ["tpg_ms", "mont_sup"]].forEach(([id, ks]) => { if (!document.getElementById(id)?.checked) return;
      const tp = tipoPermitido(toNomeDisc(), TO_SUP[ks].tipoProg);
      mont[ks] = { sem, q: toQtdSuportes(pq, it), dias, tipo: tp || "", sup, enc, txt: toTexto(pq, ks), und: "PÇ", em, por: toEu() }; });
    novos.push({ ...it, mont });
  });
  if (!novos.length) { aviso("Nenhum item com quantidade para programar."); return false; }
  gravarTo(novos.map(toReg)).then(ok => { if (!ok) return; toTrocar(novos); estado.toSel = new Set(); estado.toMontSem = sem;
    aviso(`${novos.length} item(ns) na montagem da ${nomeSemana(sem).replace("_", " ")}. Revise em Take Off › Programar semana e envie para a Programação.`); desenhar(); });
}

// ---- 2) Tela "Programar semana"
/** Itens na montagem de uma semana: um por item + etapa. */
function toMontLinhas(sem) {
  const out = [];
  toDados().itens.forEach(it => Object.entries(it.mont || {}).forEach(([k, m]) => { if (m?.sem === sem) { const pq = toPq(it.pq), et = toEtapaX(pq, k); if (et) out.push({ it, k, pq, et, m }); } }));
  const ordem = x => [x.m.sup, TO_PQS.indexOf(x.pq), x.et.sup ? 90 + Object.keys(TO_SUP).indexOf(x.k) : x.pq.etapas.indexOf(x.et), x.m.enc, x.it.n || 0].join("|");
  return out.sort((a, b) => ordem(a).localeCompare(ordem(b), "pt-BR", { numeric: true }));
}
/** Semanas com montagem (para o seletor). */
const toMontSemanas = () => [...new Set(toDados().itens.flatMap(it => Object.values(it.mont || {}).map(m => m.sem)).filter(Boolean))].sort();
function toMontSemana() {
  if (estado.toMontSem) return estado.toMontSem;
  const vig = semanaVigente(), l = toMontSemanas();
  return l.find(s => s >= vig) || addDias(vig, 7);
}
/** Cabo é das PQs de cabos (lançamento/interligação/teste). */
const toEhCabo = x => x.pq.k === "cabos" || x.pq.k === "cabosforn";
/**
 * Descrição do cabo no padrão do MARLON (14/12/2026), mudando só LANÇAMENTO / INTERLIGAÇÃO:
 * "LANÇAMENTO DE CABO DE FORÇA - 3 x 2,5 – EPR (1.105) – GA1310KN44F01 – DO PB-1310KN-51 (ED-1310KN-10 - EL. 505,800) PARA GA-1310KN-44 (...)".
 * Cada parte só entra se existir no Take Off (tipo do cabo, formação, isolação, nº do cabo, TAG, DE e PARA).
 */
function toAtividadeCabo(x) {
  const it = x.it, txt = [it.c?.ATIVIDADE, it.ctl?.atv, it.tipo, it.tipo1, it.tipo2, it.tipo3, it.desc].filter(Boolean).join(" ");
  const verbo = { lanc: "LANÇAMENTO", inter: "INTERLIGAÇÃO", teste: "TESTE" }[x.k] || String(x.et.nome || "").toUpperCase();
  const tn = toNorm(txt), tipo = /CONTROLE/.test(tn) ? "CONTROLE" : /INSTRUMENT/.test(tn) ? "INSTRUMENTAÇÃO" : /ATERRAMENTO/.test(tn) ? "ATERRAMENTO" : /FIBRA/.test(tn) ? "FIBRA ÓPTICA" : /FORCA/.test(tn) ? "FORÇA" : "";
  // Formação "1x5x#1,5mm²" → "1 x 5 x 1,5"
  const form = String(it.desc || it.tipo2 || it.tipo1 || "").replace(/#/g, "").replace(/\s*mm[²2]?/gi, "").replace(/\s*[xX×]\s*/g, " x ").replace(/\s+/g, " ").trim();
  const iso = (txt.toUpperCase().match(/\b(HEPR|EPR|XLPE|PVC|LSHF|LSZH)\b/) || [])[1] || "";
  const isoNum = [iso, it.idcabo ? `(${it.idcabo})` : ""].filter(Boolean).join(" ");
  const de = toPonta(it, "de"), para = toPonta(it, "para");
  const ponta = de || para ? [de ? `DO ${de}` : "", para ? `PARA ${para}` : ""].filter(Boolean).join(" ") : "";
  // Tudo em maiúsculas, menos o "x" da formação (3 x 2,5), como na planilha do MARLON.
  const cab = `${verbo} DE CABO${tipo ? " DE " + tipo : ""}`.toUpperCase() + (form ? " - " + form.toUpperCase().replace(/ X /g, " x ") : "");
  return [cab, isoNum.toUpperCase(), String(it.tag || "").toUpperCase(), ponta.toUpperCase()].filter(Boolean).join(" – ").replace(/\s+/g, " ").trim();
}
/** Descrição da atividade na Programação: cabo no padrão acima; o resto = texto pronto (⚙ Textos da descrição) + descrição do item + tag. */
function toAtividadeProg(x) {
  if (toEhCabo(x)) return toAtividadeCabo(x);
  const it = x.it, d = it.desc || it.tipo2 || it.tipo1 || it.tipo || "";
  return `${x.m.txt || toTexto(x.pq, x.k)} ${d}${it.tag ? " - " + it.tag : ""}`.replace(/\s+/g, " ").trim().toUpperCase();
}
/** DESENHO e ATIVO da linha (iguais aos da Programação). Cabo: ativo = local do cabo (ex. ED-1310KN-01), o TAG vai na descrição. */
const toDesenhoProg = x => x.it.lm || x.it.des || "";
const toAtivoProg = x => toEhCabo(x) ? (x.it.local || x.it.localiz || x.it.tag || "") : (x.it.tag || x.it.local || x.it.localiz || "");
/** Quantidade de cada dia: metros dividem igual; peças e unidades inteiras vão inteiras (como no Caderno de Projeto). */
function toDiasQtd(m) {
  const n = m.dias.filter(Boolean).length || 1, qt = Number(m.q) || 0, inteiro = !/^M/.test(m.und || "") && Number.isInteger(qt);
  const base = Math.floor(qt / n), sobra = qt - base * n; let k = 0;
  return m.dias.map(on => { if (!on) return null; const i = k++; const v = inteiro ? base + (i < sobra ? 1 : 0) : Math.round(qt / n * 100) / 100; return v || null; });
}
/** Itens no formato da importação da Programação: N1 da disciplina, N2 por grupo da PQ com o supervisor, N3 por etapa com o encarregado. */
function toMontItens(lista) {
  const N1 = toNomeDisc(), itens = [{ t: "r", nivel: 1, titulo: N1 }]; let g2 = null, g3 = null;
  lista.forEach(x => {
    const sup = String(x.m.sup || "").toUpperCase(), enc = String(x.m.enc || "").toUpperCase();
    const t2 = `${String(x.pq.grupo || x.pq.nome).toUpperCase()}${sup ? " | SUP: " + sup : ""}`;
    if (t2 !== g2) { itens.push({ t: "r", nivel: 2, titulo: t2 }); g2 = t2; g3 = null; }
    const t3 = `${x.et.nome.toUpperCase()} - ${x.pq.sigla}${enc ? " | ENC: " + enc : ""}`;
    if (t3 !== g3) { itens.push({ t: "r", nivel: 3, titulo: t3 }); g3 = t3; }
    const it = x.it;
    itens.push({ t: "a", edt: "", desenho: toDesenhoProg(x), ativo: toAtivoProg(x), disciplina: N1, tipo: x.m.tipo || "", atividade: toAtividadeProg(x),
      und: x.m.und || toUndProg(x.pq, it, x.k), supervisor: sup, encarregado: enc, prog: toDiasQtd(x.m), real: vazio7(), to: { id: it.id, k: x.k, pq: it.pq } });
  });
  return itens;
}
function telaToMont() {
  const t = toDados();
  if (!t.itens.length) return { titulo: "Take Off · Programar semana", sub: "", acoes: toBtsTopo(), html: toAvisoBanco() + toSemDados() };
  const sem = toMontSemana(), lista = toMontLinhas(sem), outras = toMontSemanas().filter(s => s !== sem), pode = toPodeLancar();
  const disc = toNomeDisc();
  const linhas = lista.map(x => { const p = toDiasQtd(x.m), env = x.m.enviado, idj = esc(x.it.id);
    return `<tr${env ? ' class="to-enviado"' : ""}><td class="mono" title="${esc(x.pq.sigla)} · ${esc(x.et.nome)}">${idj}</td><td class="mono">${esc(toDesenhoProg(x))}</td><td class="mono">${esc(toAtivoProg(x))}</td><td>${esc(disc)}</td>
      <td>${esc(x.m.tipo || "")}</td><td class="to-desc">${esc(toAtividadeProg(x))}</td><td>${esc(x.m.und || "")}</td><td class="num"><b>${toQ(x.m.q)}</b></td><td>${esc(x.m.sup || "")}</td><td>${esc(x.m.enc || "")}</td>
      ${p.map(v => `<td class="num">${v ? toQ(v) : ""}</td>`).join("")}
      <td>${env ? `<span class="to-pct concl" title="Enviada em ${dataBR(String(env.em).slice(0, 10))} por ${esc(env.por || "")}">🔗 ${esc(nomeSemana(env.sem).replace("_", " "))}</span>` : `<span class="mudo">na montagem</span>`}</td>
      <td class="wla-bts">${pode && !env ? `<button class="bt-ic" title="Alterar" onclick="toMontEditar('${idj}','${x.k}')">✏️</button><button class="bt-ic" title="Tirar da montagem" onclick="toMontTirar('${idj}','${x.k}')">✕</button>` : ""}</td></tr>`; }).join("");
  const falta = lista.filter(x => !x.m.enviado).length;
  const html = toAvisoBanco() + `<div class="cartao wla-filtros"><label>Semana<input type="date" value="${sem}" onchange="estado.toMontSem=segundaDe(this.value||'${sem}');desenhar()"></label>
      <b>${esc(nomeSemana(sem).replace("_", " "))}</b><span class="mudo">${lista.length} atividade(s) · ${falta} para enviar</span>
      ${outras.length ? `<label>Outras semanas com montagem<select onchange="if(this.value){estado.toMontSem=this.value;desenhar()}"><option value="">—</option>${outras.map(s => `<option value="${s}">${esc(nomeSemana(s).replace("_", " "))} · ${dataBR(s)}</option>`).join("")}</select></label>` : ""}</div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab to-tab"><thead><tr><th>ID único</th><th>Desenho</th><th>Ativo</th><th>Disciplina</th><th>Tipo</th><th style="min-width:440px">Atividade</th><th>Und</th><th>Quant.</th><th>Supervisor</th><th>Encarregado</th>${TO_DIAS.map(d => `<th>${d}</th>`).join("")}<th>Programação</th><th></th></tr></thead>
    <tbody>${linhas || `<tr><td colspan="${12 + 7}" class="mudo">Nada na montagem desta semana. Em <b>Itens e avanço</b>, marque os itens e use <b>📅 Programar na semana</b>.</td></tr>`}</tbody></table></div></div>
    <p class="mudo" style="font-size:12.5px">Depois de enviada, a linha fica ligada ao item pelo ID único: o REAL lançado na Programação (web ou tablet) entra sozinho na etapa do item no Take Off.</p>`;
  return { titulo: "Take Off · Programar semana", sub: "Junte aqui os itens do take-off que vão para a semana e envie para a Programação. O avanço volta sozinho para o Take Off.",
    acoes: toBtsTopo() + `<button class="bt-sec" onclick="toMontExportarExcel()" title="Baixar a grade desta semana em Excel">📤 Exportar Excel</button>` + (pode ? `<button class="bt-sec" onclick="toDialogoTextos()" title="Textos prontos para as descrições">⚙ Textos da descrição</button>` : "") + (falta && toPodeEnviar() ? `<button class="primario" onclick="toMontDialogoEnviar()">🚀 Enviar para a Programação</button>` : ""), html };
}
/** Excel da grade "Programar semana" como está na tela, para a semana escolhida (pedido do MARLON, 13/12/2026). */
function toMontExportarExcel() {
  if (!window.XLSX) return aviso("A biblioteca do Excel ainda está carregando. Tente de novo em alguns segundos.");
  const sem = toMontSemana(), lista = toMontLinhas(sem);
  if (!lista.length) return aviso("Nada na montagem desta semana para exportar.");
  const disc = toNomeDisc();
  const cab = ["ID ÚNICO", "DESENHO", "ATIVO", "DISCIPLINA", "TIPO", "ATIVIDADE", "UND", "QUANT.", "SUPERVISOR", "ENCARREGADO", ...TO_DIAS, "PROGRAMAÇÃO"];
  const linhas = lista.map(x => { const env = x.m.enviado;
    return [x.it.id, toDesenhoProg(x), toAtivoProg(x), disc, x.m.tipo || "", toAtividadeProg(x), x.m.und || "", Number(x.m.q) || 0, x.m.sup || "", x.m.enc || "",
      ...toDiasQtd(x.m).map(v => v || ""), env ? `Enviada · ${nomeSemana(env.sem).replace("_", " ")}` : "na montagem"]; });
  const titulo = `TAKE OFF · PROGRAMAR SEMANA — ${nomeSemana(sem).replace("_", " ").toUpperCase()} (${dataBR(sem)} a ${dataBR(addDias(sem, 6))})`;
  const ws = XLSX.utils.aoa_to_sheet([[titulo], cab, ...linhas]);
  ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: cab.length - 1 } }];
  ws["!cols"] = cab.map((c, i) => ({ wch: [12, 26, 16, 12, 26, 80, 6, 10, 26, 26][i] || (i === cab.length - 1 ? 18 : 8) }));
  ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 1, c: 0 }, e: { r: linhas.length + 1, c: cab.length - 1 } }) };
  const B = { style: "thin", color: { rgb: "BFC5D2" } }, borda = { top: B, bottom: B, left: B, right: B };
  const t0 = ws["A1"]; if (t0) t0.s = { font: { bold: true, sz: 13, color: { rgb: "1F2A44" } } };
  cab.forEach((c, i) => { const cel = ws[XLSX.utils.encode_cell({ r: 1, c: i })]; if (cel) cel.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "1F2A44" } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: borda }; });
  linhas.forEach((l, r) => l.forEach((v, c) => { const cel = ws[XLSX.utils.encode_cell({ r: r + 2, c })]; if (!cel) return;
    const num = c === 7 || (c >= 10 && c < 17);
    if (num && typeof v === "number") cel.z = "#,##0.00";
    cel.s = { border: borda, alignment: { vertical: "center", wrapText: c === 5 || c === 8 || c === 9, horizontal: num ? "right" : [1, 2, 3, 4, 6].includes(c) ? "center" : "left" }, font: c === 7 ? { bold: true } : {} }; }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Programar semana");
  XLSX.writeFile(wb, `TakeOff-Programar-${nomeSemana(sem).replace(/[^\w]+/g, "-")}-${sem}.xlsx`);
}
function toMontTirar(id, k) {
  const it = toDados().idx.get(id); if (!it?.mont?.[k]) return;
  const mont = { ...it.mont }; delete mont[k]; const n = { ...it, mont };
  gravarTo([toReg(n)]).then(ok => { if (ok) { toTrocar([n]); desenhar(); aviso(`${id} saiu da montagem.`); } });
}
function toMontEditar(id, k) {
  const it = toDados().idx.get(id), m = it?.mont?.[k]; if (!m) return; const pq = toPq(it.pq), et = toEtapaX(pq, k);
  const tipos = toTiposProg(), tec = !ehGerente();
  dialogo(`${esc(id)} · ${esc(et.nome)}`, `<div class="linha-campos">
      <label>Semana${tec ? `<select id="tpm_sem">${semanasFuturasTec(m.sem).map(s => `<option value="${s}" ${s === m.sem ? "selected" : ""}>${esc(nomeSemana(s).replace("_", " "))} · ${dataBR(s)}</option>`).join("")}</select>` : `<input type="date" id="tpm_sem" value="${m.sem}">`}</label>
      <label>Quantidade ${et.sup ? "" : `<small>(saldo ${toQ(toSaldoEtapa(pq, it, k))})</small>`}<input type="number" step="any" min="0" id="tpm_q" value="${Number(m.q || 0).toFixed(2)}"></label>
      <label>Tipo<select id="tpm_tp"><option value="">—</option>${tipos.map(t => `<option ${normItem(t) === normItem(m.tipo) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label></div>
    <label>Texto da descrição<select id="tpm_txt">${[...new Set([m.txt || toTexto(pq, k), ...toTodosTextos()])].map(t => `<option ${t === (m.txt || toTexto(pq, k)) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
    <div class="linha-campos">${toCampoEnc("tpm_enc", "tpm_sup", m.enc)}<label>Supervisor <small class="mudo">vem do encarregado</small><input id="tpm_sup" value="${esc(m.sup || "")}"></label></div>
    <div class="to-dias-prog"><span class="mudo">Dias:</span>${TO_DIAS.map((d, j) => `<label class="to-chk"><input type="checkbox" id="tpm_d${j}" ${m.dias[j] ? "checked" : ""}> ${d}</label>`).join("")}</div>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const sem = segundaDe(val("tpm_sem") || m.sem); if (semanaFechadaTec(sem)) { aviso("Escolha uma semana futura."); return false; }
      const dias = TO_DIAS.map((_, j) => !!document.getElementById("tpm_d" + j)?.checked); if (!dias.some(Boolean)) { aviso("Marque pelo menos um dia."); return false; }
      const q = Number(String(val("tpm_q")).replace(",", ".")) || 0; if (!(q > 0)) { aviso("Informe a quantidade."); return false; }
      const tipo = val("tpm_tp"); if (tipo && tipoPermitido(toNomeDisc(), tipo) === null) return avisoTipoRecusado(toNomeDisc(), tipo);
      const n = { ...it, mont: { ...it.mont, [k]: { ...m, sem, q, dias, tipo, txt: val("tpm_txt"), sup: val("tpm_sup").trim(), enc: val("tpm_enc").trim(), em: new Date().toISOString(), por: toEu() } } };
      gravarTo([toReg(n)]).then(ok => { if (ok) { toTrocar([n]); desenhar(); } });
    } }]);
}

// ---- Enviar para a Programação
function toMontDialogoEnviar() {
  const sem = toMontSemana(), lista = toMontLinhas(sem).filter(x => !x.m.enviado); if (!lista.length) return aviso("Nada para enviar nesta semana.");
  if (!toPodeEnviar()) return aviso(`Só o administrador ou o técnico da ${toNomeDisc()} envia para a Programação.`);
  const tec = !ehGerente(), minTec = addDias(semanaVigente(), 7), fechada = semanaFechadaTec(sem), ini = fechada ? minTec : sem;
  const campo = tec ? `<select id="tpe_sem">${semanasFuturasTec(ini).map(s => `<option value="${s}" ${s === ini ? "selected" : ""}>${esc(nomeSemana(s).replace("_", " "))} · ${dataBR(s)}</option>`).join("")}</select>`
    : `<input type="date" id="tpe_sem" value="${ini}">`;
  dialogo("Enviar para a Programação", `<fieldset class="cdp-paleta"><legend>Semana da Programação</legend><div class="cdp-form"><label>Semana${campo}</label></div></fieldset>
    <p style="margin:0 0 6px">${lista.length} atividade(s) entram no bloco <b>${esc(toNomeDisc())}</b> da semana, no fim do bloco (ou o bloco é criado no lugar dele). O resto da semana não muda.</p>
    <p class="mudo" style="font-size:12.5px">Cada atividade fica ligada ao item do take-off pelo ID único: o REAL lançado nela entra sozinho na etapa do item.</p>
    ${fechada ? `<p class="erro" style="font-size:13px;margin:0">A semana vigente e as passadas não podem ser alteradas: escolha uma semana futura.</p>` : ""}`,
    [{ texto: "Cancelar" }, { texto: "🚀 Enviar", classe: "primario", acao: () => {
      const destino = segundaDe(val("tpe_sem") || sem);
      if (semanaFechadaTec(destino)) { aviso("A programação da semana vigente e das semanas passadas não pode ser alterada. Escolha uma semana futura."); return false; }
      toMontEnviar(destino, lista);
    } }]);
}
async function toMontEnviar(destino, lista) {
  if (semanaFechadaTec(destino)) return aviso("A programação da semana vigente e das semanas passadas não pode ser alterada. Escolha uma semana futura.");
  const itens = toMontItens(lista), l = { inicio: destino, itens };
  let semTipo = 0; try { semTipo = limparTiposImportacao(l); } catch (e) {}
  await garantirSemanaDe(destino);
  const prog = programacoes().find(x => x.inicio === destino), N1 = toNomeDisc(), pos = casaBloco(N1);
  const temBloco = !!prog && blocosN1(prog.dados?.linhas || []).some(b => b.pos === pos && b.r);
  const aba = estado.aba;
  let P = null;
  try {
    if (!temBloco) { await importarPorDisciplina(l, destino, false); P = estado.prog; }
    else {
      P = await abrirSemanaImportacao(destino, "antes de receber a programação do Take Off"); if (!P) return;
      const { novas } = linhasDaPlanilha(itens.slice(1), [], P); // sem o N1: entra no fim do bloco que já existe
      const b = blocosN1(P.linhas).filter(x => x.pos === pos && x.r).pop();
      const fim = P.linhas.indexOf(b.linhas[b.linhas.length - 1]) + 1;
      P.linhas.splice(fim, 0, ...novas); estado.ordem = "manual";
      alterou(false); await gravarSemana();
    }
  } catch (e) { console.warn(e); return aviso("Não foi possível enviar para a Programação: " + (e.message || e)); }
  finally { estado.aba = aba; }
  // Vínculo pelo ID único: guarda no item o id da linha que entrou na semana.
  const ligadas = new Map(); (P?.inicio === destino ? P.linhas : []).forEach(x => { if (x.t === "a" && x.to?.id) ligadas.set(x.to.id + "|" + x.to.k, x.id); });
  const em = new Date().toISOString(), novos = [];
  lista.forEach(x => {
    const lid = ligadas.get(x.it.id + "|" + x.k); if (!lid) return;
    const base = novos.find(n => n.id === x.it.id) || { ...x.it, mont: { ...x.it.mont }, pl: { ...(x.it.pl || {}) } };
    base.mont[x.k] = { ...base.mont[x.k], enviado: { sem: destino, linha: lid, em, por: toEu() } };
    if (!TO_SUP[x.k]) base.pl[destino + "|" + lid] = { k: x.k, sem: destino, r: 0 }; // suporte não entra no avanço do take-off
    if (!novos.includes(base)) novos.push(base);
  });
  if (novos.length) { await gravarTo(novos.map(toReg), true); toTrocar(novos); }
  desenhar();
  aviso(`${novos.length} atividade(s) enviadas para a Programação, ${nomeSemana(destino).replace("_", " ")} (bloco ${N1}), ligadas ao Take Off pelo ID único.${semTipo ? ` ${semTipo} tipo(s) não cadastrado(s) entraram em branco.` : ""}${novos.length < lista.length ? ` ${lista.length - novos.length} não entraram na semana.` : ""}`);
}

// ---- 3) Avanço da Programação → Take Off
/** REAL total de uma linha da Programação (o REAL gravado e o lançado pelo web ainda não aplicado) e o último dia com REAL. */
function toRealDaLinha(p, id) {
  const l = (p.dados?.linhas || []).find(x => x.t === "a" && x.id === id); if (!l) return null;
  const real = (l.real || []).slice(0, 7);
  (p.dados?.real_web || []).forEach(e => { if (e.id === id) real[e.d] = e.v; });
  let tot = 0, ult = -1; real.forEach((v, d) => { const n = Number(v) || 0; if (n) { tot += n; ult = d; } });
  return { tot: Math.round(tot * 1000) / 1000, data: ult >= 0 ? addDias(p.inicio, ult) : "" };
}
/** Leva ao Take Off a diferença do REAL das linhas ligadas. Roda ao abrir o Take Off e sempre que a Programação é gravada. */
async function toSincronizarProg() {
  if (toSincronizarProg.rodando || !estado.to?.itens?.length || estado.toFalta || !toPodeLancar()) return 0;
  toSincronizarProg.rodando = true;
  try {
    // Só as semanas ligadas a algum item do Take Off (semana não baixada seria lida como "linha saiu da semana").
    const sems = new Set(); estado.to.itens.forEach(it => Object.values(it.pl || {}).forEach(v => { if (v?.sem) sems.add(v.sem); }));
    await garantirSemanas((estado.dados?.programacoes || []).filter(p => sems.has(p.inicio)).map(p => p.id), false);
    const progs = new Map(); (programacoes() || []).forEach(p => { if (!progs.has(p.inicio) || p.id === p.inicio) progs.set(p.inicio, p); });
    const novos = [];
    estado.to.itens.forEach(it => {
      if (!it.pl) return; let n = null;
      Object.entries(it.pl).forEach(([chave, v]) => {
        const p = progs.get(v.sem); if (!p) return;
        const r = toRealDaLinha(p, chave.slice(chave.indexOf("|") + 1)); if (!r) return; // linha saiu da semana: fica o que já foi levado
        const delta = Math.round((r.tot - (Number(v.r) || 0)) * 1000) / 1000; if (!delta) return;
        n = n || { ...it, e: { ...(it.e || {}) }, pl: { ...it.pl } };
        const x = { ...(n.e[v.k] || {}) }, et0 = toEtapa(toPq(it.pq), v.k), { v: atual, max } = toValEtapa(toPq(it.pq), { e: n.e }, v.k);
        if (et0?.tipo === "pontas") { const c = Math.min(2, Math.max(0, Math.round(atual + delta))); delete x.p1; delete x.p2; if (c >= 1) x.p1 = 1; if (c >= 2) x.p2 = 1; }
        else if (et0?.tipo === "ok") { if (Math.min(max, Math.max(0, atual + delta)) >= 1) x.q = 1; else delete x.q; }
        else { const q = Math.max(0, Math.round((atual + delta) * 1000) / 1000); if (q) x.q = q; else delete x.q; }
        if (r.data && (!x.d || r.data > x.d || delta < 0)) x.d = r.data;
        n.e[v.k] = x; n.pl[chave] = { ...v, r: r.tot };
        const et = toPq(it.pq)?.etapas.find(e => e.k === v.k);
        n.hist = (n.hist || it.hist || []).concat([{ em: hoje(), por: "Programação " + nomeSemana(v.sem).replace("_", " "), txt: `${et?.nome || v.k}: ${delta > 0 ? "+" : ""}${toQ(delta)} (REAL da Programação)` }]).slice(-40);
      });
      if (n) novos.push(n);
    });
    if (novos.length && await gravarTo(novos.map(toReg), true)) { toTrocar(novos); if (estado.ferramenta === "takeoff") desenhar(); }
    return novos.length;
  } finally { toSincronizarProg.rodando = false; }
}
// Depois de carregar o Take Off e depois de cada gravação da Programação.
{ const carregar = toCarregar; toCarregar = async function (...a) { const r = await carregar.apply(this, a); try { await toSincronizarProg(); } catch (e) { console.warn(e); } return r; }; }
{ const gravar = gravarSemana; let t = null; gravarSemana = async function (...a) { const r = await gravar.apply(this, a);
  clearTimeout(t); t = setTimeout(() => toSincronizarProg().catch(e => console.warn(e)), 800); return r; }; }

/** Selo do item na lista: programado / ligado à Programação. */
function toSeloProg(it) {
  const m = Object.values(it.mont || {}), pl = Object.values(it.pl || {});
  if (pl.length) return ` <span class="to-selo" title="Ligado à Programação (${[...new Set(pl.map(v => nomeSemana(v.sem).replace("_", " ")))].join(", ")}): o REAL de lá entra aqui sozinho">🔗</span>`;
  if (m.length) return ` <span class="to-selo" title="Na montagem da ${[...new Set(m.map(v => nomeSemana(v.sem).replace("_", " ")))].join(", ")}">📅</span>`;
  return "";
}

// ---- Registro da tela
ICONES.tomont = `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M7 13h4M7 17h7"/></svg>`;
MENU.push(["tomont", "Programar semana"]);
ROTULO_CURTO["Programar semana"] = "Programar";
TELAS.tomont = () => telaToMont();
{ const f = FERRAMENTAS.find(x => x.k === "takeoff"); if (f && !f.telas.includes("tomont")) f.telas.splice(f.telas.indexOf("toitens") + 1, 0, "tomont"); }
