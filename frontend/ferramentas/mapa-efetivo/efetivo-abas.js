// ------------------------------------------------------------------ Abas do Efetivo do mapa (pedido do MARLON, 14/12/2026)
/**
 * "Quero as mesmas abas da planilha que você gerou" (proposta de divisão das equipes): a tela Mapa de Efetivo › Efetivo
 * ganhou as abas Efetivo | Resumo | Equipes | Supervisores | Pontos de atenção, calculadas na hora a partir da lista do
 * efetivo do mapa (qualquer mudança no Efetivo aparece nas outras abas).
 *  - Equipe = CÓDIGO DA EQUIPE (ex.: TUB-S1-E03); sem código, a turma do encarregado.
 *  - Faixas: as do mapa (EF_LIM): equipe de 8 a 12 pessoas (até 15); supervisor com 3 a 6 equipes.
 *  - Equipes com código IND- são setores de apoio (SESMT, Qualidade, ADM...): ficam fora das faixas.
 *  - Vagas sem nome: "ENCARREGADO A INDICAR …" e "SUPERVISOR A INDICAR …".
 */
const EFM_ABAS = [["efetivo", "Efetivo"], ["resumo", "Resumo"], ["equipes", "Equipes"], ["supervisores", "Supervisores"], ["engenheiros", "Engenheiros"], ["pontos", "Pontos de atenção"]];
const efmAba = () => EFM_ABAS.some(([k]) => k === estado.efmAba) ? estado.efmAba : "efetivo";
function efmTrocarAba(k) { estado.efmAba = k; estado.efmSel = null; desenhar(); }
const efmAbasHtml = () => abasPagina(EFM_ABAS, efmAba(), "efmTrocarAba");
const efmAIndicar = n => /A INDICAR/i.test(String(n || ""));
const efmApoio = cod => /^IND-/i.test(String(cod || ""));
const efm2 = n => Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const efmMaisComum = l => { const m = new Map(); l.forEach(x => { x = String(x || "").trim(); if (x) m.set(x, (m.get(x) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || ""; };
/** Logística/transporte (motoristas) tem faixa maior, como na planilha da proposta. */
const efmLimEquipe = disc => /LOGIST|TRANSPORT/.test(normItem(disc)) ? 30 : EF_LIM.encMax;

/** Equipes, supervisores e disciplinas calculados da lista do efetivo do mapa. */
function efmAnalise() {
  const P = efmPessoas();
  const eqs = new Map();
  P.forEach(c => {
    const cod = String(c.codigoEquipe || "").trim(), enc = String(c.encarregado || "").trim();
    const k = cod ? "c:" + normItem(cod) : enc ? "e:" + normItem(enc) : "";
    if (!k) return;
    if (!eqs.has(k)) eqs.set(k, { cod, l: [] });
    eqs.get(k).l.push(c);
  });
  const equipes = [...eqs.values()].map(e => {
    const disc = efmMaisComum(e.l.map(c => c.disciplina)), sup = efmMaisComum(e.l.map(c => c.supervisor)), enc = efmMaisComum(e.l.map(c => c.encarregado));
    const apoio = efmApoio(e.cod), n = e.l.length, ativos = e.l.filter(ativoRh).length, lim = efmLimEquipe(disc);
    const sit = apoio ? "SETOR DE APOIO" : n > lim ? "GRANDE — DIVIDIR" : n < 5 ? "PEQUENA — JUNTAR" : !enc || efmAIndicar(enc) ? "SEM ENCARREGADO" : "OK";
    return { cod: e.cod, disc, sup, enc, area: efmMaisComum(e.l.map(c => c.area)), turno: efmMaisComum(e.l.map(c => c.turno)), eng: efmMaisComum(e.l.map(c => c.engenheiro)),
      n, ativos, lim, apoio, sit, funcoes: resumoFuncoes(e.l), l: e.l };
  }).sort((a, b) => (a.apoio - b.apoio) || a.disc.localeCompare(b.disc, "pt-BR") || (a.cod || a.enc).localeCompare(b.cod || b.enc, "pt-BR", { numeric: true }));
  const sups = new Map();
  equipes.filter(e => e.sup && !e.apoio).forEach(e => { const k = normItem(e.sup); if (!sups.has(k)) sups.set(k, { nome: e.sup, eq: [] }); sups.get(k).eq.push(e); });
  const supervisores = [...sups.values()].map(s => {
    const porDisc = new Map(); s.eq.forEach(e => porDisc.set(e.disc, (porDisc.get(e.disc) || 0) + e.n));
    const discs = [...porDisc].sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const n = s.eq.length, pessoas = s.eq.reduce((t, e) => t + e.n, 0);
    const sit = efmAIndicar(s.nome) ? "A INDICAR" : n > EF_LIM.supMax ? "ACIMA DA FAIXA" : n < EF_LIM.supMin ? "ABAIXO DA FAIXA" : "OK";
    return { nome: s.nome, disc: discs[0] || "", outras: discs.slice(1).join(", "), eng: efmMaisComum(s.eq.map(e => e.eng)), n, pessoas, sit, eq: s.eq };
  });
  // Supervisores cadastrados na aba Supervisores que ainda não têm equipe (pedido do MARLON, 17/12/2026; efetivo-editar.js).
  (orgCfg().cadSups || []).forEach(x => { const nome = String(x.nome || "").trim(); if (!nome || supervisores.some(s => normItem(s.nome) === normItem(nome))) return;
    supervisores.push({ nome, disc: String(x.disc || "").trim(), outras: "", eng: String(x.eng || "").trim(), n: 0, pessoas: 0, sit: efmAIndicar(nome) ? "A INDICAR" : "SEM EQUIPES", eq: [], novo: true }); });
  supervisores.sort((a, b) => a.disc.localeCompare(b.disc, "pt-BR") || b.pessoas - a.pessoas);
  return { P, equipes, supervisores };
}

function efmTelaAba(t) {
  const A = efmAnalise(), k = efmAba();
  const html = k === "resumo" ? efmAbaResumo(A) : k === "equipes" ? efmAbaEquipes(A) : k === "supervisores" ? efmAbaSupervisores(A) : k === "engenheiros" ? efmAbaEngenheiros() : efmAbaPontos(A);
  return { ...t, html: efmAbasHtml() + avisoFaltaEf() + html };
}
const efmSelo = s => `<span class="ef-selo ${s === "OK" ? "bom" : s === "SETOR DE APOIO" ? "" : "medio"}">${esc(s)}</span>`;
// Tabelas longas (Equipes, Supervisores) rolam dentro do quadro; Resumo e Pontos de atenção mostram tudo de uma vez.
const efmTab = (chave, cab, linhas, total = "", rola = true) => `<div class="cartao efm-aba${rola ? "" : " efm-aba-simples"}"><div class="${rola ? "tab-app" : ""}"><table class="${rola ? "" : "wla-tab"}" data-mc-chave="efcad-${chave}"><thead><tr>${cab.map(([t, c]) => `<th class="${c || ""}"><div class="pf-th"><span>${t}</span></div></th>`).join("")}</tr></thead><tbody>${linhas}</tbody>${total}</table></div></div>`;

// ---- Resumo por disciplina
function efmAbaResumo(A) {
  const porDisc = new Map();
  A.P.forEach(c => { const d = String(c.disciplina || "").trim() || "(sem disciplina)"; if (!porDisc.has(d)) porDisc.set(d, { d, l: [] }); porDisc.get(d).l.push(c); });
  const T = { p: 0, a: 0, e: 0, s: 0, ei: 0, si: 0 };
  const linhas = [...porDisc.values()].sort((a, b) => b.l.length - a.l.length).map(({ d, l }) => {
    const eq = A.equipes.filter(e => e.disc === d), sp = A.supervisores.filter(s => s.disc === d);
    const ativos = l.filter(ativoRh).length, ei = eq.filter(e => !e.apoio && (!e.enc || efmAIndicar(e.enc))).length, si = sp.filter(s => efmAIndicar(s.nome)).length;
    const opers = eq.filter(e => !e.apoio).length;
    T.p += l.length; T.a += ativos; T.e += eq.length; T.s += sp.length; T.ei += ei; T.si += si;
    return `<tr><td><b>${esc(d)}</b></td><td class="c">${l.length}</td><td class="c">${ativos}</td><td class="c">${eq.length}</td><td class="c">${efm2(eq.length ? l.length / eq.length : 0)}</td>
      <td class="c">${sp.length || "—"}</td><td class="c">${sp.length ? efm2(opers / sp.length) : "—"}</td><td class="c">${ei || "—"}</td><td class="c">${si || "—"}</td></tr>`;
  }).join("");
  const total = `<tfoot><tr class="efm-total"><td>TOTAL</td><td class="c">${T.p}</td><td class="c">${T.a}</td><td class="c">${T.e}</td><td class="c">${efm2(T.e ? T.p / T.e : 0)}</td><td class="c">${T.s}</td><td class="c">${T.s ? efm2(A.equipes.filter(e => !e.apoio).length / T.s) : "—"}</td><td class="c">${T.ei}</td><td class="c">${T.si}</td></tr></tfoot>`;
  const st = new Map(); A.P.forEach(c => { const s = String(c.statusRh || "").trim() || "(sem situação)"; st.set(s, (st.get(s) || 0) + 1); });
  const situ = `<div class="cartao efm-aba"><h3>Situação das pessoas</h3><table class="wla-tab"><thead><tr><th>Situação RH</th><th>Pessoas</th></tr></thead><tbody>
    ${[...st].sort((a, b) => b[1] - a[1]).map(([s, n]) => `<tr><td>${esc(s)}</td><td class="c">${n}</td></tr>`).join("")}<tr class="efm-total"><td>TOTAL</td><td class="c">${A.P.length}</td></tr></tbody></table></div>`;
  const faixas = `<div class="cartao efm-aba"><h3>Faixas usadas</h3><ul class="efm-faixas">
    <li>Equipe de produção: 8 a ${EF_LIM.encIdeal} pessoas com 1 encarregado (aceita até ${EF_LIM.encMax}; acima disso, dividir). Logística e transporte: até 30.</li>
    <li>Supervisor: ${EF_LIM.supMin} a ${EF_LIM.supMax} equipes (cerca de 30 a 80 pessoas).</li>
    <li>Equipes com código IND- são setores de apoio (SESMT, Qualidade, Planejamento, ADM...) e ficam fora das faixas.</li>
    <li>Ativos = na obra e trabalhando (fora férias, afastados, em admissão/integração e desligados).</li></ul></div>`;
  return efmTab("resumo", [["DISCIPLINA"], ["PESSOAS", "c"], ["ATIVOS", "c"], ["EQUIPES", "c"], ["MÉDIA POR EQUIPE", "c"], ["SUPERVISORES", "c"], ["EQUIPES POR SUPERVISOR", "c"], ["ENCARREGADOS A INDICAR", "c"], ["SUPERVISORES A INDICAR", "c"]], linhas, total, false)
    + `<div class="efm-aba-dupla">${situ}${faixas}</div>`;
}

// ---- Equipes
function efmAbaEquipes(A) {
  const linhas = A.equipes.map(e => `<tr><td class="c"><b>${esc(e.cod || "—")}</b></td><td>${esc(e.disc)}</td><td>${esc(e.sup)}</td><td>${efmAIndicar(e.enc) ? `<span class="efm-indicar">${esc(e.enc)}</span>` : esc(e.enc || (e.apoio ? "(setor)" : "—"))}</td>
    <td>${esc(e.area)}</td><td class="c">${esc(e.turno)}</td><td class="c">${e.n}</td><td class="c">${e.ativos}</td><td class="c">${e.apoio ? "—" : e.lim}</td><td class="c">${efmSelo(e.sit)}</td><td class="efm-comp" title="${esc(e.funcoes)}"><small>${esc(e.funcoes)}</small></td></tr>`).join("");
  return efmTab("equipes", [["CÓDIGO DA EQUIPE", "c efm-w-cod"], ["DISCIPLINA", "efm-w-disc"], ["SUPERVISOR", "efm-w-nome"], ["ENCARREGADO", "efm-w-nome"], ["ÁREA", "efm-w-area"], ["TURNO", "c efm-w-n"], ["PESSOAS", "c efm-w-n"], ["ATIVOS", "c efm-w-n"], ["LIMITE", "c efm-w-n"], ["SITUAÇÃO", "c efm-w-sit"], ["COMPOSIÇÃO (FUNÇÕES)", "efm-w-comp"]], linhas);
}

// ---- Supervisores
function efmAbaSupervisores(A) {
  // Clicar no supervisor edita; ＋ Supervisor inclui (pedido do MARLON, 17/12/2026; efetivo-editar.js).
  const ed = efmPode(), sel = estado.efmEd?.t === "sup" ? estado.efmEd.k : null;
  const linhas = A.supervisores.map(s => `<tr class="${sel === normItem(s.nome) ? "efm-lin-sel" : ""}" ${ed ? `data-k="${esc(normItem(s.nome))}" title="Editar" onclick="efmAbrirEd('sup',this.dataset.k)"` : ""}><td>${efmAIndicar(s.nome) ? `<span class="efm-indicar">${esc(s.nome)}</span>` : `<b>${esc(s.nome)}</b>`}</td><td>${esc(s.disc)}</td><td><small>${esc(s.outras)}</small></td><td>${esc(s.eng)}</td>
    <td class="c">${s.n}</td><td class="c">${s.pessoas}</td><td class="c">${efmSelo(s.sit)}</td></tr>`).join("");
  return efmBarraAba(`${A.supervisores.length} supervisor(es)`, `<button class="primario" onclick="efmAbrirEd('sup','')">＋ Novo supervisor</button>`) + efmTab("supervisores", [["SUPERVISOR", "efm-w-nome"], ["DISCIPLINA PRINCIPAL", "efm-w-disc"], ["OUTRAS DISCIPLINAS", "efm-w-disc"], ["ENGENHEIRO", "efm-w-nome"], ["EQUIPES", "c efm-w-n"], ["PESSOAS", "c efm-w-n"], ["SITUAÇÃO", "c efm-w-sit"]], linhas);
}

// ---- Pontos de atenção (o que precisa de decisão)
function efmAbaPontos(A) {
  const nomes = (l, f = x => x, max = 25) => l.slice(0, max).map(x => esc(f(x))).join(" · ") + (l.length > max ? ` · … (+${l.length - max})` : "");
  const ops = A.equipes.filter(e => !e.apoio);
  const semEnc = ops.filter(e => !e.enc || efmAIndicar(e.enc)), supInd = A.supervisores.filter(s => efmAIndicar(s.nome));
  const supAcima = A.supervisores.filter(s => s.sit === "ACIMA DA FAIXA"), supAbaixo = A.supervisores.filter(s => s.sit === "ABAIXO DA FAIXA");
  const grandes = ops.filter(e => e.n > e.lim), pequenas = ops.filter(e => e.n < 5);
  const ativos = A.P.filter(ativoRh);
  const semEquipe = ativos.filter(c => !String(c.encarregado || "").trim() && !String(c.codigoEquipe || "").trim());
  const semSup = ops.filter(e => !e.sup);
  const semDisc = A.P.filter(c => !String(c.disciplina || "").trim());
  const confirmar = A.P.filter(c => /CONFIRMAR/i.test(normItem(c.observacoes || "")));
  const multi = A.supervisores.filter(s => s.outras);
  const eqTxt = e => `${e.cod || e.enc} (${e.n})`;
  const itens = [
    [semEnc.length, "Equipes sem encarregado", "Promover um líder da própria turma ou mobilizar encarregado.", nomes(semEnc, eqTxt)],
    [supInd.length, "Supervisores a indicar", "Vagas de supervisor ainda sem nome.", nomes(supInd, s => `${s.nome} (${s.n} equipes)`)],
    [supAcima.length, `Supervisores com mais de ${EF_LIM.supMax} equipes`, "Passar equipes para outro supervisor da disciplina.", nomes(supAcima, s => `${s.nome} (${s.n})`)],
    [supAbaixo.length, `Supervisores com menos de ${EF_LIM.supMin} equipes`, "Avaliar juntar com outro supervisor ou receber mais equipes.", nomes(supAbaixo, s => `${s.nome} (${s.n})`)],
    [grandes.length, "Equipes grandes demais", `Acima de ${EF_LIM.encMax} pessoas (logística: 30). Dividir em duas.`, nomes(grandes, eqTxt)],
    [pequenas.length, "Equipes pequenas", "Menos de 5 pessoas. Avaliar juntar com outra do mesmo supervisor.", nomes(pequenas, eqTxt)],
    [semSup.length, "Equipes sem supervisor", "Ligar cada equipe a um supervisor.", nomes(semSup, eqTxt)],
    [semEquipe.length, "Pessoas ativas sem equipe", "Sem encarregado e sem código de equipe.", nomes(semEquipe, c => c.nome)],
    [multi.length, "Supervisores em mais de uma disciplina", "O ideal é cada supervisor ficar numa disciplina só.", nomes(multi, s => `${s.nome}: ${s.disc} + ${s.outras}`)],
    [confirmar.length, "Disciplina a confirmar", "Pessoas marcadas em OBSERVAÇÕES com \"confirmar\".", nomes(confirmar, c => c.nome)],
    [semDisc.length, "Pessoas sem disciplina", "Preencher a coluna DISCIPLINA.", nomes(semDisc, c => c.nome)]];
  const abertos = itens.filter(x => x[0]), ok = itens.filter(x => !x[0]);
  const linhas = abertos.map(([n, tit, acao, lista], i) => `<tr><td class="c">${i + 1}</td><td><b>${esc(tit)}</b></td><td class="c"><b>${n}</b></td><td>${esc(acao)}<div class="efm-lista">${lista}</div></td></tr>`).join("")
    || `<tr><td colspan="4" class="c mudo" style="padding:24px">Nenhum ponto de atenção: equipes e supervisores dentro das faixas.</td></tr>`;
  return efmTab("pontos", [["#", "c efm-c-n"], ["ASSUNTO", "efm-c-assunto"], ["QTDE", "c efm-c-n"], ["O QUE FAZER"]], linhas, "", false)
    + (ok.length ? `<p class="mudo efm-ok">Sem pendência: ${ok.map(x => esc(x[1].toLowerCase())).join(" · ")}.</p>` : "");
}
