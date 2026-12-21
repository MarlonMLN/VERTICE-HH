// ------------------------------------------------------------------ Organograma do efetivo (pedido do MARLON, 19/11/2026)
/**
 * Organograma montado sozinho a partir do cadastro do efetivo: Gerente de projeto › Gerente de produção › Engenheiros › Supervisores › Encarregados ›
 * Colaboradores. Embaixo de cada colaborador aparece a área/ativo onde ele está no dia escolhido (a frente da equipe dele na
 * programação; sem programação no dia, a área do cadastro).
 * Supervisor, encarregado e colaborador vêm do efetivo próprio do mapa (ferramentas/mapa-efetivo/efetivo-mapa.js). Gerente e engenheiros não existem no
 * cadastro do tablet: o administrador informa em "Configurar organograma" (gravado na tabela ef_itens, id "org", tipo "config").
 * Sem configuração, entram como engenheiro/gerente os colaboradores com essa função, e cada supervisor vai para o
 * engenheiro da mesma disciplina.
 */
// Configuração na tabela do mapa; a que foi salva antes na tabela do 6WLA ainda vale até a primeira gravação nova.
const orgCfg = () => ((estado.dados?.ef || []).find(x => x.id === "org") || (estado.dados?.wla || []).find(x => x.id === "org"))?.dados || {};
const ORG_SEM_ENG = "Sem engenheiro definido";
/** Setor de uma disciplina da lista (pedido do MARLON, 20/11/2026: engenheiros e coordenadores separados por setor). */
const ORG_PROD = "Produção", ORG_SEM_SETOR = "Sem setor";
const ORG_CARGOS = ["ger", "coord", "eng"];
/** Cargo pela função: gerente, coordenador ou engenheiro ("" quando não é nenhum). */
const orgCargo = f => { const x = normItem(f); return /COORDEN/.test(x) ? "coord" : /GERENTE/.test(x) ? "ger" : /ENGENH/.test(x) ? "eng" : ""; };
/** Mesmo nome mesmo abreviado: todas as palavras de uma parte do nome (separado por "/") estão no nome completo. */
function orgMesmoNome(curto, completo) {
  const pal = s => normItem(s).split(/[^A-Z0-9]+/).filter(w => w.length > 2 && !["DOS", "DAS", "DES"].includes(w));
  const tem = new Set(pal(completo));
  if (normItem(curto) === normItem(completo)) return true;
  return String(curto || "").split("/").some(p => { const t = pal(p); return t.length > 1 && t.every(w => tem.has(w)); });
}
function setorDeDisc(d) {
  const x = normItem(d);
  if (!x) return "";
  if (/QUALIDADE/.test(x)) return "Qualidade";
  if (/PLANEJ|MEDICAO|(?<!\bE )CONTROLE|CUSTO/.test(x)) return "Planejamento";
  if (/SESMT|SEGURANC|MEIO AMB|SAUDE/.test(x)) return "SESMT";
  if (/LOGIST|ALMOX|MATERIA|PATRIMON|LIMPEZA|TRANSPORT|MOTORIST/.test(x)) return "Logística";
  if (/\bRH\b|ADMIN|SUPRIMENT|COMPRA|GERENCIAMENTO|FINANC/.test(x)) return "Administrativo";
  return ORG_PROD;
}

/** Pessoas abaixo de um supervisor / engenheiro (equipes dos encarregados + ligados direto, sem encarregado). */
const orgQtdSup = s => s.eqs.reduce((q, x) => q + x.pessoas.length, 0) + (s.diretos?.length || 0);
const orgQtdEng = e => e.filhos.reduce((m, s) => m + orgQtdSup(s), 0) + (e.diretos?.length || 0) + (e.eqs || []).reduce((q, x) => q + x.pessoas.length, 0);
/** O nó mais citado numa lista de pessoas (fn devolve o nó de cada pessoa, ou null). */
function orgMaisCitado(l, fn) { const m = new Map(); l.forEach(c => { const n = fn(c); if (n) m.set(n, (m.get(n) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || null; }
const orgEhCoord = e => e.cargo === "coord" || (e.cargo === "ger" && !e.direto);

function orgMontar() {
  const E = efListaEquipes(), cfg = orgCfg();
  // Área/ativo de cada pessoa: a coluna ÁREA da lista do mapa (independente da programação, pedido do MARLON 20/11/2026).
  const areaDe = c => String(c.area || "").trim() || "Sem área definida";
  // Supervisores: os do cadastro e os que aparecem só no encarregado.
  const sups = new Map();
  E.sups.filter(s => Number(s.ativo ?? 1) !== 0).forEach(s => sups.set(normItem(s.nome), { nome: s.nome, disc: discsTxt(s) || s.disciplina || "", eqs: [] }));
  E.eq.forEach(e => { const k = normItem(e.sup || "Sem supervisor"); if (!sups.has(k)) sups.set(k, { nome: e.sup || "Sem supervisor", disc: "", eqs: [] }); sups.get(k).eqs.push({ ...e, pessoas: e.pessoas.map(c => ({ c, area: areaDe(c) })) }); });
  // Engenheiros e gerente: os configurados; sem configuração, os colaboradores com essa função.
  const porFuncao = re => E.ativos.filter(c => re.test(normItem(c.funcao || "")));
  let engs = (cfg.engenheiros || []).filter(x => String(x.nome || "").trim()).map(x => ({ nome: x.nome.trim(), disc: x.disc || "", setor: String(x.setor || "").trim(), sups: (x.sups || []).map(normItem), cargo: x.cargo || "", coord: String(x.coord || "").trim() }));
  const temCfg = engs.length > 0;
  // Sem configuração: o engenheiro/coordenador escrito na lista do efetivo (coluna ENGENHEIRO / COORDENADOR da planilha);
  // cada supervisor vai para o engenheiro mais citado entre as pessoas dele.
  if (!engs.length) {
    const cont = new Map();
    E.ativos.forEach(c => { const n = String(c.engenheiro || "").trim(), s = normItem(c.supervisor || ""); if (!n || !s) return;
      const m = cont.get(s) || cont.set(s, new Map()).get(s); m.set(n, (m.get(n) || 0) + 1); });
    const porEng = new Map();
    cont.forEach((m, s) => { const n = [...m].sort((a, b) => b[1] - a[1])[0][0]; (porEng.get(n) || porEng.set(n, []).get(n)).push(s); });
    const discDe = n => { const m = {}; E.ativos.filter(c => c.engenheiro === n && c.disciplina).forEach(c => m[c.disciplina] = (m[c.disciplina] || 0) + 1); return Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 3).join(", "); };
    // Quem está sem supervisor mas tem engenheiro escrito também cria a caixa do engenheiro (pedido do MARLON, 09/12/2026).
    E.semEquipe.forEach(c => { const n = String(c.engenheiro || "").trim(); if (n && !c.supervisor && ![...porEng.keys()].some(k => normItem(k) === normItem(n))) porEng.set(n, []); });
    engs = [...porEng].sort((a, b) => a[0].localeCompare(b[0], "pt-BR")).map(([nome, s]) => ({ nome, disc: discDe(nome), sups: s }));
    // Coluna COORDENADOR separada da ENGENHEIRO (pedido do MARLON, 10/12/2026): cada nome escrito vira caixa de coordenador.
    const vistos = new Set(engs.map(e => normItem(e.nome)));
    E.ativos.forEach(c => { const n = String(c.coordenador || "").trim(); if (!n || vistos.has(normItem(n)) || engs.some(e => orgMesmoNome(n, e.nome) || orgMesmoNome(e.nome, n))) return;
      vistos.add(normItem(n)); engs.push({ nome: n, disc: "", setor: "", sups: [], cargo: "coord" }); });
  }
  // Engenheiros/coordenadores cadastrados na aba Engenheiros do Efetivo, ainda sem ninguém ligado (pedido do MARLON, 17/12/2026).
  if (!temCfg) (cfg.cadEngs || []).forEach(x => { const n = String(x.nome || "").trim(); if (!n || engs.some(e => normItem(e.nome) === normItem(n))) return;
    engs.push({ nome: n, disc: x.disc || "", setor: "", sups: [], cargo: x.cargo === "coord" ? "coord" : x.cargo === "ger" ? "ger" : "eng", coord: String(x.coord || "").trim() }); });
  // Gerente de projeto no topo e gerente de produção logo abaixo (pedido do MARLON, 19/11/2026).
  const gerProd = String(cfg.gerenteProd || "").trim() || porFuncao(/GERENTE.*PRODU/)[0]?.nome || "";
  const gerente = String(cfg.gerente || "").trim() || porFuncao(/GERENTE/).find(c => !/PRODU/.test(normItem(c.funcao || "")))?.nome || "";
  // Coordenador separado de engenheiro (pedido do MARLON, 20/11/2026): o cargo vem da configuração ou da função da pessoa na lista.
  const pessoasDo = nome => E.ativos.filter(c => orgMesmoNome(nome, c.nome));
  const cargoNo = e => e.cargo || pessoasDo(e.nome).map(c => orgCargo(c.funcao)).sort((a, b) => ORG_CARGOS.indexOf(a) - ORG_CARGOS.indexOf(b))[0] || orgCargo(e.nome) || "eng";
  engs.forEach(e => { e.cargo = cargoNo(e); });
  // Sem configuração: entram também os engenheiros e coordenadores da lista (pela função) que não aparecem na coluna ENGENHEIRO / COORDENADOR.
  if (!temCfg) E.ativos.forEach(c => { const k = orgCargo(c.funcao); if (k !== "eng" && k !== "coord") return;
    if (engs.some(e => orgMesmoNome(e.nome, c.nome)) || [gerente, gerProd].some(g => g && orgMesmoNome(g, c.nome))) return;
    engs.push({ nome: c.nome, disc: c.disciplina || "", setor: "", sups: [], cargo: k }); });
  // Gerente que também aparece na coluna: os supervisores dele ficam direto no setor, sem caixa repetida.
  engs.forEach(e => { if (e.cargo === "ger" && [gerente, gerProd].some(g => g && orgMesmoNome(e.nome, g))) e.direto = true; });
  // Cada supervisor no engenheiro configurado; sem isso, no engenheiro mais citado na coluna ENGENHEIRO das pessoas dele
  // (pedido do MARLON, 09/12/2026); sem isso, no engenheiro da mesma disciplina.
  const arv = engs.map(e => ({ ...e, filhos: [], eqs: [] })), sem = { nome: ORG_SEM_ENG, disc: "", cargo: "eng", filhos: [], eqs: [] };
  // Engenheiro/coordenador pelo nome escrito na lista: nome completo, abreviado ("SAMUEL JUNIOR") ou só o primeiro nome quando só um combina.
  const engDe = n => { n = String(n || "").trim(); if (!n) return null;
    const l = arv.filter(e => e.nome !== ORG_SEM_ENG);
    const a = l.find(e => normItem(e.nome) === normItem(n) || orgMesmoNome(n, e.nome) || orgMesmoNome(e.nome, n)); if (a) return a;
    const p1 = x => normItem(x).split(/[^A-Z0-9]+/).filter(Boolean)[0] || "";
    if (normItem(n).split(/[^A-Z0-9]+/).filter(Boolean).length !== 1) return null;
    const m = l.filter(e => p1(e.nome) === p1(n)); return m.length === 1 ? m[0] : null; };
  const coordNome = n => { n = String(n || "").trim(); if (!n) return null;
    return arv.find(k => k.cargo !== "eng" && !k.direto && (normItem(k.nome) === normItem(n) || orgMesmoNome(n, k.nome) || orgMesmoNome(k.nome, n))) || null; };
  sups.forEach((s, k) => {
    if (!s.eqs.length && !E.sups.some(x => normItem(x.nome) === k)) return;
    // Supervisor que é o próprio engenheiro/coordenador (nome dele escrito na coluna SUPERVISOR): os encarregados ficam direto nele.
    const mesmo = engDe(s.nome); if (mesmo) { mesmo.eqs.push(...s.eqs); mesmo.supsMesmo = [...(mesmo.supsMesmo || []), k]; return; }
    // Encarregados sem supervisor (pedido do MARLON, 10/12/2026): cada um vai direto ao engenheiro (ou, sem ele, ao coordenador)
    // escrito nas pessoas dele; os que não têm nenhum dos dois ficam em "Sem supervisor".
    if (k === normItem("Sem supervisor")) { s.eqs = s.eqs.filter(q => { const l = [...q.pessoas.map(x => x.c), ...E.ativos.filter(c => normItem(c.nome) === normItem(q.nome))];
      const t = orgMaisCitado(l, c => engDe(c.engenheiro)) || orgMaisCitado(l, c => coordNome(c.coordenador)); if (!t) return true; t.eqs.push(q); return false; });
      if (!s.eqs.length) return; }
    let alvo = arv.find(e => e.sups.includes(k));
    const doSup = [...s.eqs.flatMap(q => q.pessoas.map(x => x.c)), ...E.semEquipe.filter(c => normItem(c.supervisor || "") === k), ...E.ativos.filter(c => normItem(c.nome) === k)];
    if (!alvo) alvo = orgMaisCitado(doSup, c => engDe(c.engenheiro));
    // Sem engenheiro: o coordenador escrito nas pessoas do supervisor (10/12/2026).
    if (!alvo) alvo = orgMaisCitado(doSup, c => coordNome(c.coordenador));
    if (!alvo && s.disc) alvo = arv.find(e => e.cargo === "eng" && !e.sups.length && e.disc && discsDe(e.disc).some(x => discsDe(s.disc).includes(x)));
    (alvo || sem).filhos.push(s);
  });
  if (sem.filhos.length) arv.push(sem);
  arv.forEach(e => e.filhos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
  // Setor de cada engenheiro/coordenador: o configurado; sem isso, o setor da maioria das pessoas dele (disciplina na lista).
  const pessoasEng = e => [...e.filhos.flatMap(s => s.eqs.flatMap(q => q.pessoas.map(x => x.c))), ...e.eqs.flatMap(q => q.pessoas.map(x => x.c)), ...E.ativos.filter(c => e.nome !== ORG_SEM_ENG && (normItem(c.engenheiro) === normItem(e.nome) || (e.cargo !== "eng" && normItem(c.coordenador) === normItem(e.nome))))];
  arv.forEach(e => {
    if (e.nome === ORG_SEM_ENG) { e.setor = ORG_SEM_SETOR; return; }
    if (e.setor) return;
    const f = pessoasDo(e.nome).map(c => normItem(c.funcao)).find(x => x && setorDeDisc(x) !== ORG_PROD) || "";
    if (f) { e.setor = setorDeDisc(f); return; }
    if (e.direto && orgMesmoNome(e.nome, gerProd || "-")) { e.setor = ORG_PROD; return; }
    const m = {}; new Set(pessoasEng(e)).forEach(c => { const k = setorDeDisc(c.disciplina); if (k) m[k] = (m[k] || 0) + 1; });
    if (!Object.keys(m).length) discsDe(e.disc).forEach(d => { const k = setorDeDisc(d); if (k) m[k] = (m[k] || 0) + 1; });
    e.setor = Object.keys(m).sort((a, b) => m[b] - m[a])[0] || ORG_PROD;
  });
  const coordDe = n => { n = String(n || "").trim(); if (!n) return null;
    return arv.find(k => orgEhCoord(k) && (normItem(k.nome) === normItem(n) || orgMesmoNome(n, k.nome) || orgMesmoNome(k.nome, n))) || null; };
  // Cada engenheiro responde a um coordenador do mesmo setor: o configurado; sem isso, o único (ou o maior) do setor.
  const qtd = orgQtdEng;
  arv.forEach(e => { if (e.cargo !== "eng" || e.nome === ORG_SEM_ENG) return;
    const cs = arv.filter(c => c.cargo === "coord" && c.setor === e.setor);
    // Sem coordenador configurado: o mais escrito na coluna COORDENADOR das pessoas do engenheiro (10/12/2026).
    const cont = new Map(); new Set(pessoasEng(e)).forEach(c => { const k = coordDe(c.coordenador); if (k) cont.set(k, (cont.get(k) || 0) + 1); });
    e.pai = (e.coord && cs.find(c => orgMesmoNome(e.coord, c.nome) || orgMesmoNome(c.nome, e.coord))) || [...cont].sort((a, b) => b[1] - a[1])[0]?.[0] || cs.sort((a, b) => qtd(b) - qtd(a))[0] || null; });
  // Colaborador sem encarregado sobe na cascata (pedido do MARLON, 09/12/2026): fica abaixo do supervisor dele; sem supervisor,
  // ligado ao engenheiro; sem engenheiro, ao coordenador do setor dele; sem coordenador, ao gerente (de produção ou de projeto).
  const nomesNos = [gerente, gerProd, ...arv.map(e => e.nome), ...[...sups.values()].map(s => s.nome), ...E.eq.map(e => e.nome)].filter(n => n && !/^Sem /.test(n));
  const ehNo = c => nomesNos.some(n => normItem(n) === normItem(c.nome) || orgMesmoNome(n, c.nome));
  const supK = new Map(); arv.forEach(e => { e.filhos.forEach(s => supK.set(normItem(s.nome), s)); (e.supsMesmo || []).forEach(k => supK.set(k, e)); });
  const setorPessoa = c => { const f = setorDeDisc(c.funcao); return f && f !== ORG_PROD ? f : setorDeDisc(c.disciplina) || ORG_PROD; };
  const prodDiretos = [], gerDiretos = [], naoLigados = [];
  const poe = (no, x) => (no.diretos ||= []).push(x);
  E.semEquipe.forEach(c => {
    if (ehNo(c)) return;
    const x = { c, area: areaDe(c) };
    const s = String(c.supervisor || "").trim() && supK.get(normItem(c.supervisor)); if (s) return poe(s, x);
    const e = engDe(String(c.engenheiro || "").trim()); if (e) return poe(e, x);
    const cw = coordDe(c.coordenador); if (cw) return poe(cw, x);
    const st = setorPessoa(c);
    // Sem engenheiro escrito: engenheiro do setor dele, o da mesma disciplina primeiro (ordem da configuração no empate).
    const mesmaDisc = k => k.disc && c.disciplina && discsDe(k.disc).some(d => discsDe(c.disciplina).includes(d));
    const es = arv.filter(k => k.cargo === "eng" && k.nome !== ORG_SEM_ENG && k.setor === st);
    const en = es.find(mesmaDisc) || es.find(k => !k.disc) || es[0]; if (en) return poe(en, x);
    const cs = arv.filter(k => orgEhCoord(k) && k.setor === st);
    const co = cs.find(mesmaDisc) || [...cs].sort((a, b) => qtd(b) - qtd(a))[0];
    if (co) return poe(co, x);
    (st === ORG_PROD ? prodDiretos : gerDiretos).push(x);
  });
  const total = E.eq.reduce((s, e) => s + e.pessoas.length, 0) + arv.reduce((n, e) => n + (e.diretos?.length || 0) + e.filhos.reduce((m, s) => m + (s.diretos?.length || 0), 0), 0) + prodDiretos.length + gerDiretos.length;
  const porSetor = new Map([[ORG_PROD, []]]);
  arv.forEach(e => (porSetor.get(e.setor) || porSetor.set(e.setor, []).get(e.setor)).push(e));
  const ordem = k => k === ORG_PROD ? 0 : k === ORG_SEM_SETOR ? 2 : 1;
  const setores = [...porSetor].map(([nome, engs]) => ({ nome, engs, pessoas: engs.reduce((n, e) => n + orgQtdEng(e), 0) + (nome === ORG_PROD ? prodDiretos.length : 0) }))
    .filter(x => x.engs.length || x.nome === ORG_PROD).sort((a, b) => ordem(a.nome) - ordem(b.nome) || a.nome.localeCompare(b.nome, "pt-BR"));
  return { gerente, gerProd, engs: arv, setores, total, E, semEquipe: naoLigados.map(x => x.c), prodDiretos, gerDiretos };
}

function telaEfOrg() {
  // Filtro por coordenador / engenheiro / supervisor (arvore-equipes.js, pedido do MARLON, 10/12/2026).
  const O0 = orgMontar(), O = orgFiltrar(O0), f = normItem(estado.orgBusca || "");
  const t = { titulo: "Organograma do efetivo", sub: `Gerente de projeto › setores (Produção com o gerente de produção, Planejamento, Qualidade…) › coordenadores › engenheiros › supervisores › encarregados › colaboradores · área/ativo pela coluna ÁREA da lista do efetivo do mapa` };
  if (!O.E.eq.length) return { ...t, html: vazio("Nenhuma equipe cadastrada", "Cadastre supervisores, encarregados e colaboradores em Efetivo, no menu ao lado, ou importe a planilha do efetivo. O organograma se monta sozinho.") };
  const acha = x => !f || normItem(x).includes(f);
  // Cada pessoa num retângulo próprio, arrastável para um coordenador, engenheiro, supervisor ou encarregado (pedido do MARLON, 10/12/2026).
  const mv = efmPode(), arr = k => mv ? ` draggable="true" data-arr="${esc(k)}" ondragstart="orgArrIni(event)"` : "";
  const alvo = k => mv ? ` data-alvo="${esc(k)}" ondragover="orgArrSobre(event)" ondragleave="this.classList.remove('org-sobre')" ondrop="orgSoltar(event)"` : "";
  const pessoa = ({ c, area }) => acha(c.nome + " " + area + " " + (c.funcao || "") + " " + (c.matricula || "")) ? `<div class="org-p"${c.id ? arr("p:" + c.id) : ""}><b>${esc(c.nome)}</b><span class="org-mat">${c.matricula && !ehProvisoria(c.matricula) ? `Mat. ${esc(c.matricula)}` : "Sem matrícula"}</span>${c.funcao ? `<i>${esc(c.funcao)}</i>` : ""}<small>📍 ${esc(area)}</small></div>` : "";
  const enc = (e, papel = "Encarregado") => { const lis = e.pessoas.map(pessoa).join("");
    if (f && !lis && !acha(e.nome)) return "";
    if (papel !== "Encarregado") return `<div class="org-enc org-dir"><div class="org-ps">${lis}</div></div>`;
    return `<div class="org-enc"><div class="org-enc-cab"${arr("enc:" + e.nome) + alvo("enc:" + e.nome)}><span class="org-papel">${papel}</span><b>${esc(e.nome)}</b><small>${e.pessoas.length} pessoa(s)${e.disc ? " · " + esc(e.disc) : ""}</small></div><div class="org-ps">${lis || (f ? "" : `<div class="mudo" style="font-size:12px">Sem colaboradores ativos</div>`)}</div></div>`; };
  // Colaboradores sem encarregado ligados direto ao nível de cima (pedido do MARLON, 09/12/2026).
  const dir = (l, quem) => { if (!l?.length) return ""; const x = enc({ nome: "Direto ao " + quem, pessoas: l }, "Sem encarregado"); return x ? `<li class="org-li-enc">${x}</li>` : ""; };
  const encs = l => (l || []).map(e => enc(e)).filter(Boolean).map(x => `<li class="org-li-enc">${x}</li>`).join("");
  const sup = s => { const h = s.eqs.map(e => enc(e)).filter(Boolean).map(x => `<li class="org-li-enc">${x}</li>`).join("") + dir(s.diretos, "supervisor"); if (f && !h && !acha(s.nome)) return "";
    return `<li><div class="org-no org-sup"${/^Sem /.test(s.nome) ? "" : arr("sup:" + s.nome) + alvo("sup:" + s.nome)}><span class="org-papel">Supervisor</span><b>${esc(s.nome)}</b><small>${s.eqs.length} encarregado(s) · ${orgQtdSup(s)} pessoas</small></div>${h ? `<ul>${h}</ul>` : `<p class="mudo" style="font-size:12px;margin:6px 0">Sem encarregados</p>`}</li>`; };
  const eng = e => { const h = e.filhos.map(sup).join("") + encs(e.eqs) + dir(e.diretos, "engenheiro"); if (f && !h && !acha(e.nome)) return "";
    return `<li><div class="org-no org-eng ${e.nome === ORG_SEM_ENG ? "vazio" : ""}"${e.nome === ORG_SEM_ENG ? "" : arr("eng:" + e.nome) + alvo("eng:" + e.nome)}><span class="org-papel">Engenheiro</span><b>${esc(e.nome)}</b><small>${e.filhos.length} supervisor(es)${e.disc ? " · " + esc(e.disc) : ""}</small></div>${h ? `<ul>${h}</ul>` : ""}</li>`; };
  // Coordenador acima dos engenheiros do setor dele (pedido do MARLON, 20/11/2026: coordenador separado de engenheiro).
  const coord = (c, engs) => { const filhos = engs.filter(e => e.pai === c), h = filhos.map(eng).join("") + c.filhos.map(sup).join("") + encs(c.eqs) + dir(c.diretos, c.cargo === "ger" ? "gerente" : "coordenador"); if (f && !h && !acha(c.nome)) return "";
    return `<li><div class="org-no org-coord"${alvo("coord:" + c.nome)}><span class="org-papel">${c.cargo === "ger" ? "Gerente" : "Coordenador"}</span><b>${esc(c.nome)}</b><small>${filhos.length} engenheiro(s) · ${c.filhos.length} supervisor(es)${c.disc ? " · " + esc(c.disc) : ""}</small></div>${h ? `<ul>${h}</ul>` : ""}</li>`; };
  const ehCoord = orgEhCoord;
  const contaSetor = x => { const c = x.engs.filter(ehCoord).length, e = x.engs.filter(e => e.cargo === "eng" && e.nome !== ORG_SEM_ENG).length;
    return `${c ? c + " coordenador(es) · " : ""}${e} engenheiro(s)`; };
  // Setores: Produção (com o gerente de produção), Planejamento, Qualidade… cada um com os seus engenheiros/coordenadores.
  const setor = x => { const h = x.engs.filter(ehCoord).map(c => coord(c, x.engs)).join("") + x.engs.filter(e => e.cargo === "eng" && !e.pai).map(eng).join("") + x.engs.filter(e => e.direto).flatMap(e => e.filhos.map(sup)).join("")
      + x.engs.filter(e => e.direto).map(e => encs(e.eqs) + dir(e.diretos, "gerente")).join("") + (x.nome === ORG_PROD ? dir(O.prodDiretos, "gerente de produção") : "");
    if (f && !h && !acha(x.nome + " " + (x.nome === ORG_PROD ? O.gerProd : ""))) return "";
    const prod = x.nome === ORG_PROD;
    const no = prod ? `<div class="org-no org-gprod ${O.gerProd ? "" : "vazio"}"><span class="org-papel">Setor Produção · Gerente de produção</span><b>${esc(O.gerProd || "Não definido")}</b><small>${contaSetor(x)} · ${x.pessoas} pessoas</small></div>`
      : `<div class="org-no org-setor ${x.nome === ORG_SEM_SETOR ? "vazio" : ""}"><span class="org-papel">Setor</span><b>${esc(x.nome)}</b><small>${contaSetor(x)} · ${x.pessoas} pessoas</small></div>`;
    return `<li>${no}${h ? `<ul>${h}</ul>` : ""}</li>`; };
  const z = estado.orgZoom || 1, pan = estado.orgPan !== false;
  const ferr = `<div class="org-ferr" onpointerdown="event.stopPropagation()"><button class="${pan ? "ativo" : ""}" title="Mover o desenho (pan): arraste com o mouse. O botão do meio do mouse sempre move." onclick="estado.orgPan=${!pan};desenhar()">✋</button>
    <button title="Diminuir (Ctrl + rodinha)" onclick="orgZoom(-0.1)">−</button><button class="org-zv" title="Voltar a 100%" onclick="orgZoom(0)">${Math.round(z * 100)}%</button><button title="Aumentar (Ctrl + rodinha)" onclick="orgZoom(0.1)">+</button>
    <button title="Ver tudo (como o Zoom Extents; duplo clique no botão do meio também)" onclick="orgAjustar()">⤢</button></div>`;
  const arvore = `<div class="org-quadro">${ferr}<div class="org-rolagem cartao ${pan ? "pan" : ""}" onpointerdown="orgPanIni(event,this)" onwheel="orgRoda(event,this)" onauxclick="event.button===1&&event.preventDefault()"><ul class="org" style="zoom:${z}"><li><div class="org-no org-ger"><span class="org-papel">Gerente de projeto</span><b>${esc(O.gerente || "Não definido")}</b><small>${O.total} pessoas no efetivo</small></div>
    <ul>${O.setores.map(setor).join("")}${dir(O.gerDiretos, "gerente de projeto")}</ul></li></ul></div></div>`;
  setTimeout(orgPosicionar, 0);
  const topo = `<div class="wla-filtros cartao"><label class="wla-busca">Buscar<input value="${esc(estado.orgBusca || "")}" placeholder="Nome, matrícula, função ou área/ativo" onchange="estado.orgBusca=this.value;desenhar()"></label>
    <span class="mudo">${O.engs.filter(ehCoord).length} coordenador(es) · ${O.engs.filter(e => e.cargo === "eng" && e.nome !== ORG_SEM_ENG).length} engenheiro(s) · ${O.engs.reduce((n, e) => n + e.filhos.length, 0)} supervisor(es) · ${O.E.eq.length} encarregado(s) · ${O.total} pessoas</span>
    ${orgBotaoFiltro(O0)}${orgChipFiltro()}<span class="espaco"></span>${ehGerente() ? `<button class="bt-sec" onclick="dialogoOrgCfg()">⚙️ Configurar organograma</button>` : ""}<button class="bt-sec" onclick="trocarAba('efcad')">✏️ Editar efetivo</button><button class="bt-sec" onclick="pdfOrganograma()">🖨️ PDF</button></div>`;
  const semEq = O.semEquipe.length ? `<div class="cartao"><h3 style="margin-top:0">Colaboradores fora do organograma (${O.semEquipe.length})</h3><p class="mudo" style="margin-top:0">Sem supervisor, engenheiro, coordenador nem gerente para ligar. Preencha um deles em Efetivo (menu ao lado) ou configure o gerente.</p><p style="font-size:13px">${O.semEquipe.map(c => esc(c.nome)).join(" · ")}</p></div>` : "";
  return { ...t, html: avisoFaltaEf() + topo + arvore + semEq };
}

/** Administrador: gerente de projeto, gerente de produção e engenheiros (com os supervisores de cada um). */
function dialogoOrgCfg() {
  if (!ehGerente()) return aviso("Só o administrador configura o organograma.");
  const cfg = orgCfg(), O = orgMontar();
  const sups = [...new Set(O.engs.flatMap(e => e.filhos.map(s => s.nome)))].filter(n => n !== "Sem supervisor").sort((a, b) => a.localeCompare(b, "pt-BR"));
  const doMontado = x => O.engs.find(e => e.nome === x.nome) || {};
  const engs = (cfg.engenheiros?.length ? cfg.engenheiros.map(x => ({ ...x, setor: x.setor || doMontado(x).setor || "", cargo: x.cargo || doMontado(x).cargo || "eng", coord: x.coord || doMontado(x).pai?.nome || "" }))
    : O.engs.filter(e => e.nome !== ORG_SEM_ENG).map(e => ({ nome: e.nome, disc: e.disc, setor: e.setor, cargo: e.cargo, coord: e.pai?.nome || "", sups: e.filhos.map(s => s.nome) })));
  const coords = [...new Set(engs.filter(e => e.cargo === "coord").map(e => e.nome))];
  const linha = (e = {}) => `<div class="org-cfg-eng"><div class="linha-campos"><label>Cargo<select class="ogC"><option value="eng">Engenheiro</option><option value="coord" ${e.cargo === "coord" ? "selected" : ""}>Coordenador</option><option value="ger" ${e.cargo === "ger" ? "selected" : ""}>Gerente</option></select></label><label>Nome<input class="ogN" value="${esc(e.nome || "")}" placeholder="Nome do engenheiro ou coordenador"></label><label>Disciplina(s)<input class="ogD" value="${esc(e.disc || "")}" placeholder="Ex.: Elétrica, Mecânica"></label><label>Setor<input class="ogS" list="ogSetores" value="${esc(e.setor || "")}" placeholder="Produção, Planejamento…"></label><label>Responde ao coordenador<input class="ogCo" list="ogCoords" value="${esc(e.cargo && e.cargo !== "eng" ? "" : e.coord || "")}" placeholder="Vazio = coordenador do setor"></label>
    <button class="bt-ic" type="button" title="Tirar" onclick="this.closest('.org-cfg-eng').remove()">✕</button></div>
    <div class="org-cfg-sups"><span class="mudo">Supervisores ligados direto a ele(a):</span>${sups.map(s => `<label><input type="checkbox" value="${esc(s)}" ${(e.sups || []).some(x => normItem(x) === normItem(s)) ? "checked" : ""}> ${esc(s)}</label>`).join("") || `<span class="mudo">Nenhum supervisor cadastrado.</span>`}</div></div>`;
  dialogo("Configurar organograma", `<div class="linha-campos"><label>Gerente de projeto<input id="ogGer" value="${esc(cfg.gerente || O.gerente || "")}" placeholder="Nome do gerente de projeto"></label>
    <label>Gerente de produção<input id="ogGerProd" value="${esc(cfg.gerenteProd || O.gerProd || "")}" placeholder="Nome do gerente de produção"></label></div>
    <p class="mudo" style="font-size:13px;margin:4px 0 8px">Supervisores, encarregados e colaboradores vêm do cadastro do efetivo. Coordenador fica acima dos engenheiros do mesmo setor; engenheiro sem coordenador marcado vai para o coordenador do setor dele. Supervisor sem ninguém marcado vai para o engenheiro da mesma disciplina. Setor vazio = o setor da função ou da maioria das pessoas dele.</p>
    <datalist id="ogSetores">${["Produção", "Planejamento", "Qualidade", "SESMT", "Logística", "Administrativo"].map(x => `<option value="${x}">`).join("")}</datalist><datalist id="ogCoords">${coords.map(x => `<option value="${esc(x)}">`).join("")}</datalist><div id="ogEngs">${(engs.length ? engs : [{}]).map(linha).join("")}</div>
    <button class="bt-sec" type="button" onclick="document.getElementById('ogEngs').insertAdjacentHTML('beforeend', ${esc(JSON.stringify(linha()))})">＋ Engenheiro / coordenador</button>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const engenheiros = [...document.querySelectorAll("#ogEngs .org-cfg-eng")].map(b => ({ nome: b.querySelector(".ogN").value.trim(), disc: b.querySelector(".ogD").value.trim(), setor: b.querySelector(".ogS").value.trim(),
        cargo: b.querySelector(".ogC").value, coord: b.querySelector(".ogC").value === "eng" ? b.querySelector(".ogCo").value.trim() : "",
        sups: [...b.querySelectorAll(".org-cfg-sups input:checked")].map(i => i.value) })).filter(e => e.nome);
      gravarEfItens([{ id: "org", tipo: "config", dados: { ...orgCfg(), gerente: val("ogGer").trim(), gerenteProd: val("ogGerProd").trim(), engenheiros }, atualizado_em: new Date().toISOString() }]).then(ok => ok && aviso("Organograma salvo."));
    } }]);
}
function pdfOrganograma() {
  const tela = telaEfOrg(), div = document.createElement("div"); div.innerHTML = tela.html;
  const arv = div.querySelector(".org-rolagem"); if (!arv) return;
  imprimirPdf("Organograma do efetivo", arv.outerHTML, { sub: tela.sub, css: ".org-rolagem{overflow:visible!important;max-height:none!important;height:auto!important}.org{zoom:1!important}" });
}

// ---- Navegar no desenho como no AutoCAD (pedido do MARLON, 19/11/2026): arrastar para mover (pan), botão do meio
// sempre move, Ctrl + rodinha aproxima no ponto do mouse, "Ver tudo" encaixa a árvore inteira na tela.
const orgCaixa = () => document.querySelector(".org-rolagem");
function orgPosicionar() {
  const c = orgCaixa(); if (!c) return;
  if (estado.orgScroll) { c.scrollLeft = estado.orgScroll[0]; c.scrollTop = estado.orgScroll[1]; }
  else c.scrollLeft = (c.scrollWidth - c.clientWidth) / 2;
}
const orgGuardar = c => { estado.orgScroll = [c.scrollLeft, c.scrollTop]; };
function orgPanIni(ev, c) {
  const meio = ev.button === 1;
  if (!meio && (ev.button !== 0 || estado.orgPan === false || ev.target.closest("button,input,a,select,[draggable=true]"))) return;
  ev.preventDefault();
  const x0 = ev.clientX, y0 = ev.clientY, sl = c.scrollLeft, st = c.scrollTop;
  c.setPointerCapture(ev.pointerId); c.classList.add("arrastando");
  const mover = e => { c.scrollLeft = sl - (e.clientX - x0); c.scrollTop = st - (e.clientY - y0); };
  const fim = () => { c.classList.remove("arrastando"); c.removeEventListener("pointermove", mover); orgGuardar(c); };
  c.addEventListener("pointermove", mover); c.addEventListener("pointerup", fim, { once: true }); c.addEventListener("pointercancel", fim, { once: true });
}
/** Muda o zoom (passo; 0 = 100%) mantendo parado o ponto (px, py) da caixa, por padrão o centro. */
function orgZoom(passo, px, py) {
  if (!Number.isFinite(passo)) return;
  const c = orgCaixa(), ul = c?.querySelector(".org"); if (!ul) return;
  const z0 = estado.orgZoom || 1, z = passo === 0 ? 1 : Math.min(2, Math.max(0.2, Math.round((z0 + passo) * 100) / 100));
  if (z === z0) return;
  px ??= c.clientWidth / 2; py ??= c.clientHeight / 2;
  const fx = (c.scrollLeft + px) / z0, fy = (c.scrollTop + py) / z0;
  estado.orgZoom = z; ul.style.zoom = z;
  c.scrollLeft = fx * z - px; c.scrollTop = fy * z - py; orgGuardar(c);
  const v = document.querySelector(".org-zv"); if (v) v.textContent = Math.round(z * 100) + "%";
}
function orgRoda(ev, c) {
  if (!ev.ctrlKey && !ev.metaKey) return;
  ev.preventDefault(); const r = c.getBoundingClientRect();
  orgZoom(ev.deltaY < 0 ? 0.1 : -0.1, ev.clientX - r.left, ev.clientY - r.top);
}
/** Ver tudo: o zoom que encaixa a árvore inteira na caixa, centralizada. */
function orgAjustar() {
  const c = orgCaixa(), ul = c?.querySelector(".org"); if (!ul) return;
  ul.style.zoom = 1; const li = ul.firstElementChild.getBoundingClientRect(), w = li.width, h = li.height;
  const z = Math.max(0.2, Math.min(1, Math.floor(Math.min((c.clientWidth - 24) / w, (c.clientHeight - 24) / h) * 100) / 100));
  estado.orgZoom = z; ul.style.zoom = z;
  c.scrollLeft = (c.scrollWidth - c.clientWidth) / 2; c.scrollTop = 0; orgGuardar(c);
  const v = document.querySelector(".org-zv"); if (v) v.textContent = Math.round(z * 100) + "%";
}
let orgMeioUlt = 0;
document.addEventListener("pointerdown", ev => { if (ev.button !== 1 || !ev.target.closest?.(".org-rolagem")) return;
  const t = Date.now(); if (t - orgMeioUlt < 350) orgAjustar(); orgMeioUlt = t; });


// ---- Arrastar no organograma (pedido do MARLON, 10/12/2026): pessoa vai para um coordenador, engenheiro, supervisor ou
// encarregado; encarregado vai para um supervisor; supervisor para um engenheiro/coordenador; engenheiro para um coordenador.
// Tudo grava na lista do efetivo do mapa (colunas COORDENADOR, ENGENHEIRO, SUPERVISOR, ENCARREGADO).
const ORG_NIVEL = { coord: 0, eng: 1, sup: 2, enc: 3, p: 4 };
function orgArrIni(ev) { ev.stopPropagation(); ev.dataTransfer.setData("text/plain", ev.currentTarget.dataset.arr); ev.dataTransfer.effectAllowed = "move"; estado.orgArr = ev.currentTarget.dataset.arr; }
function orgArrSobre(ev) {
  const a = estado.orgArr || "", t = ev.currentTarget.dataset.alvo || "";
  if (!a || ORG_NIVEL[t.split(":")[0]] >= ORG_NIVEL[a.split(":")[0]] || a === t) return;
  ev.preventDefault(); ev.dataTransfer.dropEffect = "move"; ev.currentTarget.classList.add("org-sobre");
}
/** Índice do organograma montado: encarregado, supervisor, engenheiro e coordenador com a cadeia acima de cada um. */
function orgIndice(O) {
  const ix = new Map(), real = n => n && !/^Sem /.test(n) ? n : "";
  O.engs.forEach(e => {
    const ehEng = e.cargo === "eng" && e.nome !== ORG_SEM_ENG, ehCo = orgEhCoord(e);
    const topo = { eng: ehEng ? e.nome : "", coord: ehEng ? e.pai?.nome || "" : ehCo ? e.nome : "" };
    if (ehEng) ix.set("eng:" + normItem(e.nome), { ...topo, sup: "", enc: "", pessoas: () => orgPessoasDe(e) , no: e });
    if (ehCo) ix.set("coord:" + normItem(e.nome), { eng: "", coord: e.nome, sup: "", enc: "", no: e });
    e.filhos.forEach(s => { const sc = { ...topo, sup: real(s.nome), enc: "" };
      if (sc.sup) ix.set("sup:" + normItem(s.nome), { ...sc, pessoas: () => orgPessoasSup(s) });
      s.eqs.forEach(q => ix.set("enc:" + normItem(q.nome), { ...sc, enc: q.nome, pessoas: () => q.pessoas.map(x => x.c) })); });
    (e.eqs || []).forEach(q => ix.set("enc:" + normItem(q.nome), { ...topo, sup: "", enc: q.nome, pessoas: () => q.pessoas.map(x => x.c) }));
  });
  return ix;
}
const orgPessoasSup = s => [...s.eqs.flatMap(q => q.pessoas.map(x => x.c)), ...(s.diretos || []).map(x => x.c)];
const orgPessoasDe = e => [...e.filhos.flatMap(orgPessoasSup), ...(e.eqs || []).flatMap(q => q.pessoas.map(x => x.c)), ...(e.diretos || []).map(x => x.c)];
async function orgSoltar(ev) {
  ev.preventDefault(); ev.stopPropagation(); ev.currentTarget.classList.remove("org-sobre");
  const a = ev.dataTransfer.getData("text/plain") || estado.orgArr, t = ev.currentTarget.dataset.alvo; estado.orgArr = null;
  if (!a || !t || !efmPode()) return;
  const [ka, ...ra] = a.split(":"), [kt, ...rt] = t.split(":"), na = ra.join(":"), nt = rt.join(":");
  if (ORG_NIVEL[kt] >= ORG_NIVEL[ka]) return aviso("Solte num nível acima (coordenador, engenheiro, supervisor ou encarregado).");
  const O = orgMontar(), ix = orgIndice(O), dest = ix.get(kt + ":" + normItem(nt));
  if (!dest) return aviso("Não achei o destino no organograma.");
  const P = efmPessoas(), porId = new Map(P.map(c => [c.id, c]));
  // Campos que mudam: do nível do destino para baixo. Quem é arrastado em grupo guarda o próprio nível (ex.: o encarregado continua o mesmo).
  const campos = { coord: "coordenador", eng: "engenheiro", sup: "supervisor", enc: "encarregado" };
  const novos = { coordenador: dest.coord || "", engenheiro: dest.eng || "", supervisor: dest.sup || "", encarregado: dest.enc || "" };
  const ate = Object.keys(campos).filter(k => ORG_NIVEL[k] < ORG_NIVEL[ka]).map(k => campos[k]);
  let alvos = [];
  if (ka === "p") alvos = [porId.get(na)].filter(Boolean);
  else { const orig = ix.get(ka + ":" + normItem(na)); if (!orig) return aviso("Não achei o que foi arrastado.");
    const nomeNo = P.filter(c => normItem(c.nome) === normItem(na) || orgMesmoNome(na, c.nome));
    alvos = [...new Map([...orig.pessoas(), ...nomeNo].filter(c => c?.id && porId.has(c.id)).map(c => [c.id, porId.get(c.id)])).values()]; }
  if (!alvos.length) return aviso("Ninguém da lista do efetivo para mover.");
  const regs = alvos.map(c => { const { id, ...d } = c; const n = { ...d };
    ate.forEach(k => { n[k] = novos[k]; });
    // O próprio supervisor/encarregado arrastado não fica abaixo de si mesmo.
    if (ka !== "p" && (normItem(c.nome) === normItem(na) || orgMesmoNome(na, c.nome))) { if (ka === "enc") n.encarregado = ""; if (ka === "sup") { n.supervisor = ""; n.encarregado = ""; } if (ka === "eng") { n.engenheiro = ""; n.supervisor = ""; n.encarregado = ""; } }
    return efmReg(id, n); });
  // Configuração do organograma (quando existe) acompanha: supervisor marcado no engenheiro novo; engenheiro respondendo ao coordenador novo.
  const cfg = orgCfg(), engsCfg = (cfg.engenheiros || []).map(x => ({ ...x }));
  let mudouCfg = false;
  if (engsCfg.length && ka === "sup") { engsCfg.forEach(x => { const antes = (x.sups || []).length; x.sups = (x.sups || []).filter(y => normItem(y) !== normItem(na)); if (x.sups.length !== antes) mudouCfg = true; });
    const alvoCfg = engsCfg.find(x => normItem(x.nome) === normItem(kt === "eng" ? dest.eng : dest.coord)); if (alvoCfg) { alvoCfg.sups = [...(alvoCfg.sups || []), na]; mudouCfg = true; } }
  if (engsCfg.length && ka === "eng") { const x = engsCfg.find(y => normItem(y.nome) === normItem(na)); if (x) { x.coord = dest.coord; mudouCfg = true; } }
  if (mudouCfg) regs.push({ id: "org", tipo: "config", dados: { ...cfg, engenheiros: engsCfg }, atualizado_em: new Date().toISOString() });
  const nomeA = ka === "p" ? alvos[0].nome : na;
  if (await gravarEfItens(regs)) aviso(`${nomeA} movido(a) para ${nt}${ka === "p" ? "" : ` (${alvos.length} pessoa(s) atualizada(s) no efetivo)`}.`);
}
