// ------------------------------------------------------------------ VÉRTICE HH › Programação e apropriação de HH (pedido do MARLON, 21/12/2026)
/**
 * Igual à planilha "Controle de HH - Horas trabalhadas semana": cada semana tem as equipes (nome, local, descrição do
 * serviço, líder, atividades do Take Off) com os membros e as horas por dia. A coluna de cada dia mostra as horas
 * realizadas da pessoa: sem lançamento vale o programado da equipe (jornada) até hoje; falta = digitar 0.
 * HH programado = horas programadas × membros; HH realizado = soma das horas de cada pessoa. O HH realizado de cada equipe
 * é dividido entre as atividades ligadas a ela (HH GASTO do Take Off).
 * Registro: "s:<segunda-feira>" (tipo semana) com { equipes: [{ id, nome, local, desc, lider, membros, prog[7], real{pid:[7]}, ativs }] }.
 */
const hhSemanaAtual = () => estado.hhSem || segundaDe(hoje());
function hhSemReg(seg = hhSemanaAtual()) { return hhDados().semanas.get(seg) || null; }
function hhSemEquipes(seg = hhSemanaAtual()) { return (hhSemReg(seg)?.dados.equipes || []).map(e => ({ ...e })); }
async function hhSemGravar(seg, equipes, msg) {
  const r = hhSemReg(seg); const ok = await hhGravar([{ id: "s:" + seg, tipo: "semana", dados: { ...(r?.dados || {}), equipes } }]);
  if (ok && msg) aviso(msg); return ok;
}
function hhSemIr(d) { estado.hhSem = d === 0 ? segundaDe(hoje()) : addDias(hhSemanaAtual(), d * 7); desenhar(); }

function telaHhProg() {
  const t = { titulo: "Programação HH", sub: "Equipes da semana, horas por dia de cada pessoa (apropriação) e HH programado × realizado" };
  const b = hhAvisoBanco(); if (b && !hhDados().regs.size) return { ...t, html: b };
  const seg = hhSemanaAtual(), C = hhCalc(), E = hhSemEquipes(seg), pode = hhPode(), S = C.porSemana.get(seg), mapa = C.mapa;
  // Pessoas em mais de uma equipe na mesma semana
  const vezes = {}; E.forEach(e => (e.membros || []).forEach(p => { vezes[p] = (vezes[p] || 0) + 1; }));
  const nav = `<div class="wla-filtros cartao hh-sem-nav"><button class="bt-sec" onclick="hhSemIr(-1)">‹</button><b>${hhSemRot(seg)}</b><span class="mudo">${dataBR(seg)} a ${dataBR(addDias(seg, 6))}</span><button class="bt-sec" onclick="hhSemIr(1)">›</button>
    ${seg !== segundaDe(hoje()) ? `<button class="bt-txt" onclick="hhSemIr(0)">Semana atual</button>` : ""}<span class="espaco"></span>
    ${pode ? `<button class="bt-sec" onclick="hhSemCopiar()">Copiar equipes da semana anterior</button><button class="primario" onclick="hhEquipeEditar()">＋ Equipe</button>` : ""}</div>`;
  const kpis = `<div class="kpis">${hhKpi("Equipes", numInt(E.length), `${numInt(new Set(E.flatMap(e => e.membros || [])).size)} pessoas programadas`)}${hhKpi("HH programado", hhH(S?.prog || 0), `jornada de ${num(C.horasSem)} h por pessoa`)}
    ${hhKpi("HH realizado", hhH(S?.real || 0), S?.prog ? `${hhPct(S.real / S.prog)} do programado` : "", "#0C9388")}${hhKpi("Diferença até hoje", hhH((S?.real || 0) - (S?.progHoje || 0)), `realizado − programado até ${dataBR(hoje() < addDias(seg, 6) ? hoje() : addDias(seg, 6))}`, (S?.real || 0) < (S?.progHoje || 0) ? "#C62828" : "")}</div>`;
  const cards = E.map((e, i) => hhEquipeCard(seg, e, i, C, vezes, mapa, pode)).join("");
  return { ...t, acoes: `<button class="bt-sec" onclick="hhExportarSem()">⭳ Excel da semana</button>`,
    html: b + nav + kpis + (cards || vazio("Nenhuma equipe nesta semana", pode ? "Clique em <b>＋ Equipe</b> ou copie as equipes da semana anterior." : "")) };
}
function hhEquipeCard(seg, e, i, C, vezes, mapa, pode) {
  const prog = Array.isArray(e.prog) ? e.prog : C.jor, hj = hoje(), membros = e.membros || [];
  const ativs = (e.ativs || []).map(a => hhReg(a)).filter(Boolean);
  let tp = 0, tr = 0; const totDia = Array(7).fill(0);
  const linhas = membros.map(pid => { const p = C.pessoa.get(pid), nome = p?.dados.nome || "(pessoa excluída)";
    let sp = 0, sr = 0;
    const dias = HH_DIAS.map((_, d) => { const hp = Number(prog[d]) || 0, lanc = e.real?.[pid]?.[d], hr = hhRealDia(e, pid, d, seg, hp, hj); sp += hp; sr += hr; totDia[d] += hr;
      const fut = addDias(seg, d) > hj, cls = lanc !== undefined && lanc !== null && lanc !== "" ? (Number(lanc) < hp ? "hh-falta" : "hh-lanc") : fut ? "hh-fut" : "";
      return `<td class="c ${cls}">${pode ? `<input class="hh-h" inputmode="decimal" value="${lanc !== undefined && lanc !== null && lanc !== "" ? esc(String(lanc).replace(".", ",")) : ""}" placeholder="${fut ? "" : hhHr(hp)}" data-e="${i}" data-p="${esc(pid)}" data-d="${d}" onchange="hhHoraMudou(this)" title="Programado ${hhHr(hp)} h${fut ? " (dia ainda não chegou)" : ""}">` : hhHr(hr)}</td>`; }).join("");
    tp += sp; tr += sr;
    return `<tr><td>${esc(p?.dados.mat || "")}</td><td>${esc(nome)}${vezes[pid] > 1 ? ` <span class="hh-dup" title="Esta pessoa está em ${vezes[pid]} equipes nesta semana">⚠</span>` : ""}</td><td>${esc(hhFuncNome(p?.dados.funcao, mapa))}</td>${dias}<td class="n"><b>${num(sr)}</b></td>
      ${pode ? `<td><button class="bt-txt" title="Tirar da equipe" onclick="hhMembroTirar(${i},'${esc(pid)}')">✕</button></td>` : ""}</tr>`; }).join("");
  return `<div class="cartao hh-equipe"><div class="hh-equipe-cab"><div><b>${esc(e.nome || "Equipe")}</b><span class="mudo">${esc([e.local, e.lider ? "Líder: " + e.lider : ""].filter(Boolean).join(" · "))}</span>
      ${e.desc ? `<p>${esc(e.desc)}</p>` : ""}${ativs.length ? `<p class="hh-equipe-at">Take off: ${ativs.map(a => `<span>${esc([a.dados.edt, a.dados.nome].filter(Boolean).join(" "))}</span>`).join("")}</p>` : ""}</div>
      <div class="hh-equipe-tot"><span>Programado <b>${hhH(tp)}</b></span><span>Realizado <b>${hhH(tr)}</b></span>${pode ? `<span class="hh-equipe-bt"><button class="bt-sec" onclick="hhEquipeEditar(${i})">Editar</button><button class="bt-sec" onclick="hhMembroIncluir(${i})">＋ Pessoas</button></span>` : ""}</div></div>
    <div class="wla-rolagem"><table class="wla-tab hh-apr"><thead><tr><th>MAT.</th><th>NOME</th><th>FUNÇÃO</th>${HH_DIAS.map((dn, d) => `<th class="c">${dn}<small>${dataBR(addDias(seg, d)).slice(0, 5)} · ${hhHr(prog[d])} h</small></th>`).join("")}<th class="n">TOTAL</th>${pode ? "<th></th>" : ""}</tr></thead>
    <tbody>${linhas || `<tr><td colspan="${11 + (pode ? 1 : 0)}" class="mudo">Nenhuma pessoa na equipe.</td></tr>`}</tbody>
    <tfoot><tr class="hh-total"><td colspan="3">${numInt(membros.length)} pessoa(s)</td>${totDia.map(x => `<td class="c">${hhHr(x)}</td>`).join("")}<td class="n">${num(tr)}</td>${pode ? "<td></td>" : ""}</tr></tfoot></table></div></div>`;
}
/** Horas digitadas numa célula: grava na hora (vazio = volta a valer o programado). */
async function hhHoraMudou(inp) {
  const seg = hhSemanaAtual(), E = hhSemEquipes(seg), e = E[inp.dataset.e]; if (!e) return;
  const pid = inp.dataset.p, d = Number(inp.dataset.d), t = inp.value.trim(), n = t === "" ? "" : pgNum(t);
  if (t !== "" && !(Number.isFinite(n) && n >= 0 && n <= 24)) { aviso("Digite as horas do dia (0 a 24) ou deixe vazio para valer o programado."); inp.value = ""; return; }
  const real = { ...(e.real || {}) }, linha = (real[pid] || Array(7).fill("")).slice(); linha[d] = n; real[pid] = linha.every(x => x === "" || x == null) ? undefined : linha;
  if (!real[pid]) delete real[pid];
  E[inp.dataset.e] = { ...e, real }; await hhSemGravar(seg, E);
}
function hhEquipeEditar(i) {
  if (!hhPode()) return;
  const seg = hhSemanaAtual(), E = hhSemEquipes(seg), novo = i == null, e = novo ? { id: novoId(), nome: `EQUIPE ${String(E.length + 1).padStart(2, "0")}`, membros: [], prog: hhJornada().slice(), ativs: [], real: {} } : E[i];
  const prog = Array.isArray(e.prog) ? e.prog : hhJornada(), lideres = [...new Set(hhDados().pessoas.map(p => p.dados.lider).filter(Boolean))].sort();
  const A = hhDados().ativs;
  dialogo(novo ? "Nova equipe" : "Editar equipe", `<label>Nome da equipe *<input id="hheNome" value="${esc(e.nome || "")}"></label>
    <div class="hh-2col"><label>Local<input id="hheLocal" value="${esc(e.local || "")}" placeholder="Ex.: ED-1310KN-01, EL+ 537.800"></label>
    <label>Líder<input id="hheLider" list="hheLiderL" value="${esc(e.lider || "")}"><datalist id="hheLiderL">${lideres.map(l => `<option value="${esc(l)}">`).join("")}</datalist></label></div>
    <label>Descrição do serviço<textarea id="hheDesc" rows="2">${esc(e.desc || "")}</textarea></label>
    <label>Horas programadas por pessoa em cada dia</label><div class="hh-jornada">${HH_DIAS.map((d, k) => `<label>${d}<input type="number" min="0" max="24" step="0.5" id="hhep${k}" value="${Number(prog[k]) || 0}"></label>`).join("")}</div>
    <label>Atividades do Take Off (o HH realizado da equipe vira HH gasto delas)</label>
    <div class="hh-ativ-lista">${A.length ? A.map(a => `<label class="hh-check"><input type="checkbox" class="hheAt" value="${esc(a.id)}" ${(e.ativs || []).includes(a.id) ? "checked" : ""}> ${esc([a.dados.cod, a.dados.edt, a.dados.nome].filter(Boolean).join(" · "))}</label>`).join("") : `<span class="mudo">Nenhuma atividade no Take Off.</span>`}</div>`,
    [...(novo ? [] : [{ texto: "Excluir equipe", classe: "perigo", acao: () => { E.splice(i, 1); hhSemGravar(seg, E, "Equipe excluída."); } }]), { texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const nome = val("hheNome").trim().toUpperCase(); if (!nome) { aviso("Dê um nome à equipe."); return false; }
      const x = { ...e, nome, local: val("hheLocal").trim(), lider: val("hheLider").trim().toUpperCase(), desc: val("hheDesc").trim(), prog: HH_DIAS.map((_, k) => Math.max(0, Math.min(24, Number(val("hhep" + k)) || 0))),
        ativs: [...document.querySelectorAll(".hheAt:checked")].map(c => c.value) };
      if (novo) E.push(x); else E[i] = x; hhSemGravar(seg, E, novo ? "Equipe criada. Inclua as pessoas." : "Equipe salva.");
    } }]);
  document.getElementById("dlg").classList.add("largo");
}
function hhMembroIncluir(i) {
  const seg = hhSemanaAtual(), E = hhSemEquipes(seg), e = E[i]; if (!e) return;
  const ja = new Set(e.membros || []), outras = new Set(E.filter((_, k) => k !== i).flatMap(x => x.membros || []));
  const P = hhDados().pessoas.filter(p => !ja.has(p.id) && !hhNorm(p.dados.status).startsWith("desmob"));
  const doLider = e.lider ? P.filter(p => hhNorm(p.dados.lider) === hhNorm(e.lider)) : [];
  dialogo(`Pessoas da ${esc(e.nome)}`, `<label>Buscar<input id="hhmBusca" placeholder="Nome, matrícula, função ou líder" oninput="hhMembroFiltrar(this.value)"></label>
    ${doLider.length ? `<button class="bt-sec" onclick="document.querySelectorAll('.hhmChk[data-lider=&quot;1&quot;]').forEach(c=>c.checked=true)">Marcar a equipe do líder ${esc(e.lider)} (${doLider.length})</button>` : ""}
    <div class="hh-ativ-lista hh-membros">${P.map(p => `<label class="hh-check" data-busca="${esc(hhNorm([p.dados.nome, p.dados.mat, p.dados.funcao, p.dados.lider].join(" ")))}"><input type="checkbox" class="hhmChk" value="${esc(p.id)}" data-lider="${doLider.includes(p) ? 1 : 0}">
      <b>${esc(p.dados.nome)}</b> <span class="mudo">${esc([p.dados.mat, p.dados.funcao, p.dados.lider].filter(Boolean).join(" · "))}${outras.has(p.id) ? " · já está em outra equipe" : ""}${!hhEmCampo(p) ? " · " + esc(p.dados.status || "") : ""}</span></label>`).join("") || `<span class="mudo">Todas as pessoas já estão na equipe.</span>`}</div>`,
    [{ texto: "Cancelar" }, { texto: "Incluir", classe: "primario", acao: () => { const ids = [...document.querySelectorAll(".hhmChk:checked")].map(c => c.value); if (!ids.length) return;
      E[i] = { ...e, membros: [...(e.membros || []), ...ids] }; hhSemGravar(seg, E, `${ids.length} pessoa(s) incluída(s).`); } }]);
  document.getElementById("dlg").classList.add("largo");
}
function hhMembroFiltrar(t) { const q = hhNorm(t); document.querySelectorAll(".hh-membros [data-busca]").forEach(el => { el.style.display = !q || el.dataset.busca.includes(q) ? "" : "none"; }); }
function hhMembroTirar(i, pid) {
  const seg = hhSemanaAtual(), E = hhSemEquipes(seg), e = E[i]; if (!e) return;
  const real = { ...(e.real || {}) }; delete real[pid];
  E[i] = { ...e, membros: (e.membros || []).filter(x => x !== pid), real }; hhSemGravar(seg, E);
}
function hhSemCopiar() {
  const seg = hhSemanaAtual(), ant = addDias(seg, -7), A = hhSemEquipes(ant), atual = hhSemEquipes(seg);
  if (!A.length) return aviso(`A ${hhSemRot(ant)} não tem equipes para copiar.`);
  const fazer = () => hhSemGravar(seg, A.map(e => ({ ...e, id: novoId(), real: {}, membros: (e.membros || []).filter(pid => { const p = hhReg(pid); return p && !hhNorm(p.dados.status).startsWith("desmob"); }) })), `${A.length} equipe(s) copiada(s) da ${hhSemRot(ant)}.`);
  if (!atual.length) return fazer();
  dialogo("Copiar equipes", `A ${hhSemRot(seg)} já tem ${atual.length} equipe(s). Trocar pelas ${A.length} equipe(s) da ${hhSemRot(ant)}? As horas lançadas nesta semana serão perdidas.`, [{ texto: "Cancelar" }, { texto: "Trocar", classe: "primario", acao: fazer }]);
}
function hhExportarSem() {
  const seg = hhSemanaAtual(), C = hhCalc(), E = hhSemEquipes(seg), hj = hoje();
  const L = [["EQUIPE", "LOCAL", "DESCRIÇÃO", "LÍDER", "MAT.", "NOME", "FUNÇÃO", ...HH_DIAS.map((d, k) => `${d} ${dataBR(addDias(seg, k))}`), "TOTAL REALIZADO", "TOTAL PROGRAMADO"]];
  E.forEach(e => { const prog = Array.isArray(e.prog) ? e.prog : C.jor; (e.membros || []).forEach((pid, j) => { const p = C.pessoa.get(pid), hr = HH_DIAS.map((_, d) => hhRealDia(e, pid, d, seg, Number(prog[d]) || 0, hj));
    L.push([j ? "" : e.nome, j ? "" : e.local || "", j ? "" : e.desc || "", j ? "" : e.lider || "", p?.dados.mat || "", p?.dados.nome || "", hhFuncNome(p?.dados.funcao, C.mapa), ...hr, hr.reduce((s, x) => s + x, 0), prog.reduce((s, x) => s + (Number(x) || 0), 0)]); }); });
  const F = [["FUNÇÃO", "PESSOAS", "HH PROGRAMADO", "HH REALIZADO"]], S = C.porSemana.get(seg);
  if (S) Object.keys({ ...S.progF, ...S.realF }).sort().forEach(f => F.push([f, E.flatMap(e => e.membros || []).filter(pid => C.funcDe(pid) === f).length, Math.round((S.progF[f] || 0) * 100) / 100, Math.round((S.realF[f] || 0) * 100) / 100]));
  hhBaixarExcel(`Controle de HH - ${hhSemRot(seg)}.xlsx`, { "EFETIVO HH": L, "Soma de horas": F });
}
