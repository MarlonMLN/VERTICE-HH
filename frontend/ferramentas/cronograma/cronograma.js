// ------------------------------------------------------------------ Cronograma (Excel do MS Project / Primavera P6) e atividades críticas
// Pedido do MARLON (13/11/2026): aba para importar o cronograma em Excel e, no Dashboard, as atividades mais críticas
// pela data de tendência (término de tendência × término da linha de base). Um cronograma por conta (tabela "cronogramas");
// o técnico vê só o dele; o administrador vê o de todas as contas juntos ou escolhe uma.
const SEV = { CRITICAL: { t: "CRÍTICO", ordem: 0, prazo: "Imediato" }, MAJOR: { t: "ALTO", ordem: 1, prazo: "Curto prazo" }, MINOR: { t: "BAIXO", ordem: 2, prazo: "Médio prazo" } };
const LIMITES_CRON = { critico: 15, major: 5 };
/** Colunas reconhecidas (nomes em português e inglês do MS Project e do P6). A primeira regra que casar fica com a coluna. */
const COLS_CRON = [
  ["iniLB", /(in[ií]cio|start).*(lb|linha.?de.?base|base.?line|bl\b|planejad)|^(lb|bl|baseline|linha de base)\b.*(in[ií]cio|start)/],
  ["fimLB", /(t[eé]rmino|termino|fim|finish|end).*(lb|linha.?de.?base|base.?line|bl\b|planejad)|^(lb|bl|baseline|linha de base)\b.*(t[eé]rmino|fim|finish|end)/],
  ["ini", /(in[ií]cio|start).*(tend|forecast|previs|proj|atual|current|reprog)|tend.*(in[ií]cio|start)/],
  ["fim", /(t[eé]rmino|fim|finish|end).*(tend|forecast|previs|proj|atual|current|reprog)|tend.*(t[eé]rmino|fim|finish|end)|^tend[eê]ncia$|^data de tend/],
  ["var", /(varia[cç][aã]o|variance|desvio).*(t[eé]rmino|fim|finish)|^(finish|t[eé]rmino).*(variance|varia)/],
  ["folga", /folga total|total float|^folga$|^float$|total slack/],
  ["crit", /^cr[ií]tic|^critical/],
  ["pct", /%|percent|conclu[ií]d|complete|avan[cç]o|progresso/],
  ["disc", /disciplina|discipline/],
  ["nivel", /n[ií]vel|outline level/],
  ["res", /^resumo$|^summary$|^tarefa resumo/],
  ["pred", /predecess/],
  ["wbs", /^(edt|wbs|eap)\b|wbs code|c[oó]digo edt/],
  ["resp", /respons/],
  ["id", /^(id|c[oó]d(igo)?|activity id|id da atividade|id atividade|task id|n[uú]mero|item)\b/],
  ["ativo", /^(ativos?|tag|[aá]rea|local|equipamento)\b/],
  ["nome", /nome|name|descri|atividade|tarefa|task|servi[cç]o/],
  ["iniP", /^(in[ií]cio|start)$|^data de in[ií]cio$|^in[ií]cio previsto$/],
  ["fimP", /^(t[eé]rmino|termino|fim|finish|end)$|^data de t[eé]rmino$|^t[eé]rmino previsto$/]
];
const MESES_CRON = { jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
/** Data de uma célula (Date, número de série do Excel ou texto "13/11/26", "Qua 13/11/26 08:00", "13-Nov-26 A", "2026-11-13") → dia. */
function diaCron(v) {
  if (v == null || v === "") return null;
  const de = (a, m, d) => (a < 100 ? a + 2000 : a) > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? Math.round(Date.UTC(a < 100 ? a + 2000 : a, m - 1, d) / 864e5) : null;
  if (v instanceof Date && !isNaN(v)) { const x = new Date(v.getTime() + 60e3); return de(x.getFullYear(), x.getMonth() + 1, x.getDate()); }
  if (typeof v === "number") return v > 20000 && v < 80000 ? Math.floor(v) - 25569 : null;
  const s = String(v).trim().toLowerCase();
  let m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return de(+m[1], +m[2], +m[3]);
  m = /(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})/.exec(s); if (m) return de(+m[3], +m[2], +m[1]);
  m = /(\d{1,2})(?:\s+de)?[-\s\/]([a-zç]{3})[a-zç]*\.?(?:\s+de)?[-\s\/](\d{2,4})/.exec(s); if (m && MESES_CRON[m[2]]) return de(+m[3], MESES_CRON[m[2]], +m[1]);
  return null;
}
/** Dias de um texto de duração/folga ("-5d", "5 dias", "3,5 days", "40h" = 5 dias de 8 h). */
function diasTexto(v) {
  if (v == null || v === "") return null;
  if (typeof v === "number") return v;
  const s = String(v).trim().toLowerCase().replace("−", "-"), m = /(-?\d+(?:[.,]\d+)?)/.exec(s); if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return /\d\s*h|hora|hr/.test(s) && !/d/.test(s.replace(/hora|hr/g, "")) ? n / 8 : /sem|wk|week|\bs\b/.test(s) ? n * 5 : n;
}
function pctCron(v) {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace("%", "").replace(",", ".").trim());
  return isFinite(n) ? n : null;
}
/**
 * Predecessoras de uma célula (Fluxograma da Programação, 26/11/2026): "12;15FS+2 dias" (MS Project, pelo ID),
 * "A1000, A1010: SS" ou "EST-001 FS 2" (P6). Fica só o código de cada uma, sem o tipo da ligação e a defasagem.
 */
function predCron(v) {
  if (v == null || v === "") return null;
  const l = String(v).split(/[;,\n]+/).map(t => { t = t.trim();
    const n = /^(\d+)\s*(FS|SS|FF|SF|TI|II|TT|IT)?\s*([+-].*)?$/i.exec(t); if (n) return n[1]; // MS Project: número da linha
    return t.replace(/(\s+|\s*:\s*)(FS|SS|FF|SF|TI|II|TT|IT)\b.*$/i, "").replace(/\s+[+-]\s*\d+([.,]\d+)?\s*[a-zçã]*\.?$/i, "").trim(); }).filter(Boolean);
  return l.length ? l : null;
}
const simCron = v => v === true || v === 1 || /^(sim|yes|true|s|y|1|x)$/i.test(String(v ?? "").trim());
/** Disciplinas pelos códigos únicos (EST-001, ELE-001...) e pelos títulos dos resumos. */
const DISC_CRON = [[/^HH\b/, "HH - NOVO ESCOPO"], [/^EST\b|ESTRUTURA/, "ESTRUTURAS METÁLICAS"], [/^CAL\b|CALDEIRAR/, "CALDEIRARIA"], [/^EQP1\b|PR[EÉ]DIO|\bCTS?\b/, "EQUIPAMENTOS - PRÉDIO E CTs"],
  [/^EQP2?\b|EQUIPAMENTO/, "EQUIPAMENTOS"], [/^TUB\b|TUBULA/, "TUBULAÇÃO"], [/^TAP\b|TAPAMENTO|COBERTURA/, "TAPAMENTO E COBERTURA"], [/^ELE\b|EL[EÉ]TRIC/, "ELÉTRICA"],
  [/^CIV\b|CIVIL/, "CIVIL"], [/^INS\b|INSTRUMENT/, "INSTRUMENTAÇÃO"], [/^MEC\b|MEC[AÂ]NIC/, "MECÂNICA"]];
const discDoTexto = s => { const t = normItem(s).replace(/[-_.]/g, " "); const d = DISC_CRON.find(([r]) => r.test(t)); return d ? d[1] : ""; };

/** Lê a planilha (linhas × colunas): acha a linha de títulos, as colunas e as atividades. */
/** Nível da estrutura; 0 (linha do projeto) é um nível válido. */
const nivelCron = v => v == null || String(v).trim() === "" || isNaN(Number(v)) ? null : Number(v);
function lerCronograma(pl) {
  let cab = -1, mapa = null;
  for (let r = 0; r < Math.min(pl.length, 25); r++) {
    const m = {}, usadas = new Set();
    const tits = (pl[r] || []).map(x => String(x ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " "));
    for (const [k, re] of COLS_CRON) {
      const c = tits.findIndex((x, i) => x && !usadas.has(i) && re.test(x) && !(k === "nome" && /recurso|resource|predecess|sucess/.test(x)));
      if (c >= 0) { m[k] = c; usadas.add(c); }
    }
    if (m.nome != null && (m.fim != null || m.fimP != null || m.fimLB != null)) { cab = r; mapa = m; break; }
  }
  if (cab < 0) return { erro: "Não encontrei a linha de títulos do cronograma. A planilha precisa ter pelo menos as colunas do NOME da atividade e do TÉRMINO (de tendência ou previsto) e, de preferência, o TÉRMINO DA LINHA DE BASE." };
  // Sem coluna "de tendência": o início/término atual do MS Project / P6 é a tendência.
  if (mapa.fim == null && mapa.fimP != null) mapa.fim = mapa.fimP;
  if (mapa.ini == null && mapa.iniP != null) mapa.ini = mapa.iniP;
  const titulos = pl[cab], g = (l, k) => mapa[k] == null ? null : l[mapa[k]];
  const atvs = [], avisos = [];
  for (let r = cab + 1; r < pl.length; r++) {
    const l = pl[r] || [], nomeBruto = String(g(l, "nome") ?? ""), nome = nomeBruto.trim();
    if (!nome) continue;
    const a = { id: String(g(l, "id") ?? "").trim(), nome, recuo: (nomeBruto.match(/^\s*/)[0] || "").length,
      iniLB: diaCron(g(l, "iniLB")), fimLB: diaCron(g(l, "fimLB")), ini: diaCron(g(l, "ini")), fim: diaCron(g(l, "fim")),
      pct: pctCron(g(l, "pct")), folga: diasTexto(g(l, "folga")), var: diasTexto(g(l, "var")), crit: mapa.crit != null ? simCron(g(l, "crit")) : null,
      disc: String(g(l, "disc") ?? "").trim(), ativo: String(g(l, "ativo") ?? "").trim(), wbs: String(g(l, "wbs") ?? "").trim(), resp: String(g(l, "resp") ?? "").trim(),
      nivel: nivelCron(g(l, "nivel")), res: mapa.res != null ? simCron(g(l, "res")) : null, pred: predCron(g(l, "pred")) };
    if (a.nivel == null && a.wbs && /^\d+(\.\d+)*$/.test(a.wbs)) a.nivel = a.wbs === "0" ? 0 : a.wbs.split(".").length;
    if (a.fim == null && a.fimLB == null && a.ini == null) { if (avisos.length < 30) avisos.push(`Linha ${r + 1} (${nome.slice(0, 40)}) sem datas: ficou de fora.`); continue; }
    atvs.push(a);
  }
  // Tarefa resumo: marcada na coluna Resumo ou com as de baixo num nível maior (EDT / nível / recuo do nome).
  const nv = a => a.nivel ?? (mapa.nivel == null && mapa.wbs == null ? a.recuo / 3 + 1 : null);
  atvs.forEach((a, i) => { if (a.res == null) { const x = nv(a), y = atvs[i + 1] && nv(atvs[i + 1]); a.res = x != null && y != null && y > x; } });
  // Disciplina: a da coluna; senão pelo código (ELE-001) ou pelo resumo de cima (ELÉTRICA).
  const pilha = [];
  atvs.forEach(a => {
    const x = nv(a) ?? 1;
    while (pilha.length && pilha[pilha.length - 1].n >= x) pilha.pop();
    if (!a.disc) a.disc = discDoTexto(a.id) || (a.res ? discDoTexto(a.nome) : "") || (pilha.slice().reverse().map(p => p.d).find(Boolean) || "");
    if (a.res) pilha.push({ n: x, d: a.disc || discDoTexto(a.nome) });
    delete a.recuo;
    Object.keys(a).forEach(k => { if (a[k] == null || a[k] === "") delete a[k]; });
  });
  // % concluída gravada como fração (0,45) no Excel: tudo ≤ 1 vira porcentagem.
  const pcts = atvs.filter(a => typeof a.pct === "number");
  if (pcts.length && pcts.every(a => a.pct <= 1) && pcts.some(a => a.pct > 0 && a.pct < 1)) pcts.forEach(a => { a.pct = Math.round(a.pct * 1000) / 10; });
  const nomesCol = Object.fromEntries(Object.entries(mapa).filter(([k]) => ROT_COLS_CRON[k]).map(([k, c]) => [k, String(titulos[c] ?? "").trim()]));
  return { atividades: atvs, colunas: nomesCol, avisos, temLB: mapa.fimLB != null, temTend: mapa.fim != null };
}

// Rótulos das colunas reconhecidas, para mostrar ao usuário o que foi lido.
const ROT_COLS_CRON = { id: "ID", nome: "Atividade", iniLB: "Início LB", fimLB: "Término LB", ini: "Início tendência", fim: "Término tendência", pct: "% concluída", folga: "Folga total",
  var: "Variação do término", crit: "Crítica", disc: "Disciplina", ativo: "Ativo / área", wbs: "EDT/WBS", nivel: "Nível", res: "Resumo", resp: "Responsável", pred: "Predecessoras" };

/** Cronogramas que a conta vê: o dela; o administrador, todos (ou o da conta escolhida). */
function cronogramasVisiveis(conta = estado.contaCron) {
  // Cronograma postado no 6WLA (pedido do MARLON, 01/12/2026): o mesmo do Lookahead, para todas as contas que o veem.
  if (cronDo6wla()) return cronogramasObra();
  const l = estado.dados?.cronogramas || [];
  // A Produção e quem só visualiza o Cronograma (Configurações › Permissões) veem o cronograma da obra inteiro.
  if (ehProducao() || (!ehAdmin() && nivelFerr("cronograma") >= 1 && nivelFerr("cronograma") < 4)) return l;
  if (!ehAdmin()) return l.filter(c => c.id === meuId());
  return conta && conta !== TODAS ? l.filter(c => c.id === conta) : l;
}
/** Desvio (dias) do término de tendência em relação à linha de base e a severidade. Concluída ou sem desvio: null. */
function avaliarCron(a, hoje = hojeDia()) {
  if ((a.pct ?? 0) >= 100) return null;
  let desvio = a.fim != null && a.fimLB != null ? a.fim - a.fimLB : a.var != null ? Math.round(a.var) : null;
  const semFolga = a.crit === true || (a.folga != null && a.folga <= 0);
  if ((desvio == null || desvio <= 0) && a.folga != null && a.folga < 0) desvio = Math.round(-a.folga);
  if (desvio == null || desvio <= 0) return null;
  const lim = a._lim || LIMITES_CRON;
  const sev = desvio >= lim.critico || semFolga ? "CRITICAL" : desvio >= lim.major ? "MAJOR" : "MINOR";
  return { desvio, sev, semFolga, vencida: a.fim != null && a.fim < hoje };
}
const dataCron = d => d == null ? "—" : dataBR(isoDia(d));
const diasTxt = n => `${numInt(n)} dia${Math.abs(n) === 1 ? "" : "s"}`;
/** Texto do cartão: título, impacto, recomendação e prazo (como o modelo de não conformidades priorizadas). */
function textoCritica(a, av, hoje = hojeDia()) {
  const titulo = `${a.nome} com término de tendência em ${dataCron(a.fim ?? (a.fimLB != null ? a.fimLB + av.desvio : null))}, ${diasTxt(av.desvio)} após a linha de base${a.fimLB != null ? ` (${dataCron(a.fimLB)})` : ""}.`;
  let imp = av.semFolga ? `Atividade no caminho crítico${a.folga != null ? ` (folga total ${num(a.folga, 1)} d)` : ""}: o atraso passa direto para o término da obra`
    : av.sev === "CRITICAL" ? `Atraso de ${diasTxt(av.desvio)} compromete as frentes seguintes e os marcos contratuais`
    : av.sev === "MAJOR" ? "Consome a folga e pode atrasar as atividades sucessoras se não for recuperado" : "Desvio pequeno, ainda absorvível pela folga, mas tende a crescer";
  if (av.vencida) imp += "; a data de tendência já passou sem a atividade concluída";
  const pct = a.pct ?? 0;
  let rec = av.vencida ? "Atualizar a data de tendência no cronograma e replanejar a conclusão com a equipe"
    : pct <= 0 && a.ini != null && a.ini <= hoje ? `Liberar a frente e iniciar já (início de tendência ${dataCron(a.ini)}${a.iniLB != null ? `, linha de base ${dataCron(a.iniLB)}` : ""})`
    : pct <= 0 ? `Garantir frente, materiais e equipe para iniciar em ${dataCron(a.ini)} e avaliar antecipar o início`
    : `Reforçar equipe ou turno para recuperar ${diasTxt(av.desvio)} (avanço atual ${num(pct, 0)}%) e rever a sequência com o planejamento`;
  if (a.resp) rec += ` — responsável: ${a.resp}`;
  return { titulo, linha: `Impacto: ${imp}. Recomendação: ${rec}. Prazo: ${SEV[av.sev].prazo}.` };
}
/** Atividades críticas ordenadas: severidade, depois o maior desvio. */
function criticasCron(atvs) {
  const h = hojeDia();
  return atvs.map(a => ({ a, av: avaliarCron(a, h) })).filter(x => x.av)
    .sort((x, y) => SEV[x.av.sev].ordem - SEV[y.av.sev].ordem || y.av.desvio - x.av.desvio || (x.a.fim ?? 0) - (y.a.fim ?? 0));
}
function cartoesCriticas(l) {
  const h = hojeDia();
  return l.map(({ a, av }) => { const t = textoCritica(a, av, h);
    return `<div class="nc nc-${av.sev.toLowerCase()}"><div class="nc-topo"><span class="nc-selo">${SEV[av.sev].t}</span><span class="nc-cod">${esc([a.id, a.disc].filter(Boolean).join(" · "))}</span></div>
      <div class="nc-tit">${esc(t.titulo)}</div><div class="nc-txt">${esc(t.linha)}</div></div>`; }).join("");
}

/**
 * Dados comuns das telas do Cronograma dentro do 6WLA (Cronograma, Plano de ação Cron. e Painel do Cronograma):
 * as linhas do cronograma (com resumos), os filtros de disciplina e ativo e o cartão de onde veio o cronograma.
 * Pedido do MARLON (01/12/2026): o cronograma é postado só no 6WLA. Importar o cronograma atualizado no Lookahead
 * atualiza estas telas com as mesmas informações (ver cronogramasObra em cronograma-6wla.js).
 */
function dadosCron() {
  const falta = estado.dados?.faltaCron && !cronDo6wla() ? `<p class="erro" style="margin:0 4px 10px">Para guardar o cronograma, rode o arquivo cronograma.sql no SQL Editor do Supabase (projeto mfjfitzmjfvqwqsiglmw).</p>` : "";
  const perfis = (estado.dados?.perfis || []).slice().sort((a, b) => String(a.nome || a.email).localeCompare(String(b.nome || b.email)));
  if (ehAdmin() && estado.contaCron && estado.contaCron !== TODAS && !perfis.some(p => p.id === estado.contaCron)) estado.contaCron = TODAS;
  const conta = estado.contaCron || TODAS, do6wla = cronDo6wla();
  // Sem a base do 6WLA (cronograma antigo, um por conta): o administrador ainda escolhe a conta.
  const seletor = ehAdmin() && !do6wla ? `<div class="barra-filtro"><label class="chip-filtro" style="cursor:default;max-width:100%;flex-wrap:wrap">Cronograma da conta
      <select style="min-width:0;max-width:100%" onchange="estado.contaCron=this.value;desenhar()"><option value="${TODAS}" ${conta === TODAS ? "selected" : ""}>Todas as contas (juntas)</option>${perfis.map(p => `<option value="${p.id}" ${p.id === conta ? "selected" : ""}>${esc(p.nome || p.email)}${p.disciplina ? " · " + esc(p.disciplina) : ""}${p.id === meuId() ? " (você)" : ""}</option>`).join("")}</select></label></div>` : "";
  const crons = cronogramasVisiveis(ehAdmin() ? conta : undefined), pode = podeEditarFerr("cronograma");
  const irLook = `<button class="link" onclick="abrirTelaLateral('wla','wla')">Lookahead</button>`;
  // Sem o quadro do arquivo importado no topo (pedido do MARLON, 01/12/2026): a severidade fica em 6WLA › Configurações.
  const info = crons.map(c => { const d = c.dados || {}, lim = { ...LIMITES_CRON, ...(d.limites || {}) };
    return `<div class="cron-info"><b>${esc(d.arquivo || "Cronograma")}</b><span class="mudo">${c.id === "6wla" ? "Importado no " + irLook + " · " : ehAdmin() ? esc(nomeDe(c.id)) + " · " : ""}${(d.atividades || []).length} linhas · atualizado em ${new Date(c.importado_em || d.em || Date.now()).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
      <span class="mudo">CRÍTICO: ≥ ${lim.critico} dias ou no caminho crítico · ALTO: ≥ ${lim.major} dias · BAIXO: qualquer atraso${pode && (ehAdmin() || c.id === meuId()) ? ` · <button class="link" onclick="dialogoLimitesCron('${c.id}')">Alterar</button>` : ""}</span></div>`; }).join("");
  const h = hojeDia(), minhas = typeof wlaMinhas === "function" && do6wla ? wlaMinhas() : null;
  let linhas = crons.flatMap(c => (c.dados?.atividades || []).map(a => ({ ...a, _conta: c.id, disc: a.disc || (a.res ? "" : discDaConta(c.id)), _lim: { ...LIMITES_CRON, ...(c.dados?.limites || {}) } })));
  // Resumos de cima de cada linha (pelo nível), para o filtro de ativo achar o equipamento no resumo.
  const marcarPais = l => { const pilha = []; l.forEach((a, i) => { const nv = a.nivel ?? 1; while (pilha.length && (pilha[pilha.length - 1].c !== a._conta || pilha[pilha.length - 1].n >= nv)) pilha.pop();
    a._pais = pilha.map(x => x.i); a._txt = normItem([a.id, a.wbs, a.ativo, a.nome, ...a._pais.map(j => l[j].nome + " " + (l[j].ativo || ""))].join(" ")); if (a.res) pilha.push({ i, n: nv, c: a._conta }); }); };
  marcarPais(linhas);
  // Técnico: só as disciplinas dele (como no Lookahead), com os resumos de cima.
  if (minhas) { const v = new Set(); linhas.forEach((a, i) => { if (!a.res && minhas.has(normDisc(wlaDisc(a.disc)))) { v.add(i); a._pais.forEach(j => v.add(j)); } }); linhas = linhas.filter((a, i) => v.has(i)); marcarPais(linhas); }
  // Filtros de disciplina e ativo (pedido do MARLON, 16/11/2026): valem para o Gantt, a Tabela, a EAP, o plano e o painel.
  const posD = d => { const i = casaBloco(d); return i < 0 ? 999 : i; };
  const discs = [...new Map(linhas.filter(a => !a.res && a.disc).map(a => [normItem(a.disc), String(a.disc).trim()])).values()].sort((a, b) => posD(a) - posD(b) || a.localeCompare(b, "pt-BR"));
  let cadAtv = []; try { cadAtv = listaCad("ativos", ehAdmin() ? TODAS : contaCad()); } catch (e) {}
  const casaAtv = (a, k) => normItem(a.ativo) === k || (k.length >= 3 && a._txt.includes(k));
  const atvsF = [...new Map([...linhas.filter(a => a.ativo).map(a => a.ativo), ...cadAtv].map(x => [normItem(x), String(x).trim()])).values()]
    .filter(x => normItem(x) && linhas.some(a => !a.res && casaAtv(a, normItem(x)))).sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (estado.cronDisc && !discs.some(d => normItem(d) === normItem(estado.cronDisc))) estado.cronDisc = "";
  if (estado.cronAtivo && !atvsF.some(d => normItem(d) === normItem(estado.cronAtivo))) estado.cronAtivo = "";
  const fD = normItem(estado.cronDisc || ""), fA = normItem(estado.cronAtivo || "");
  const passa = a => (!fD || (a.disc && (normItem(a.disc) === fD || normItem(a.disc).includes(fD) || fD.includes(normItem(a.disc))))) && (!fA || casaAtv(a, fA));
  const vis = new Set(); if (fD || fA) linhas.forEach((a, i) => { if (!a.res && passa(a)) { vis.add(i); a._pais.forEach(j => vis.add(j)); } });
  const base = fD || fA ? linhas.filter((a, i) => vis.has(i)) : linhas;
  const selF = (rot, chave, l, todos) => `<label class="chip-filtro" style="cursor:default">${rot}<select onchange="estado.${chave}=this.value;desenhar()"><option value="">${todos}</option>${l.map(d => `<option value="${esc(d)}" ${normItem(d) === normItem(estado[chave] || "") ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>`;
  const filtrosIn = `${selF("Disciplina", "cronDisc", discs, "Todas")}${selF("Ativo", "cronAtivo", atvsF, "Todos")}${fD || fA ? `<button class="link" onclick="estado.cronDisc='';estado.cronAtivo='';desenhar()">Limpar</button>` : ""}`;
  const filtros = `<div class="barra-filtro cron-ctl">${filtrosIn}</div>`;
  const vazioCron = vazio("Nenhum cronograma importado", `O cronograma é postado no 6WLA: abra o ${irLook} e use <b>🔄 Importar só o cronograma</b> (ou <b>📥 Importar planilha 6WLA</b>). As telas do Cronograma se atualizam com as mesmas informações.`);
  return { crons, linhas, base, tarefas: base.filter(a => !a.res), filtros, filtrosIn, filtrado: !!(fD || fA), topo: falta + seletor, vazio: vazioCron, h };
}

function telaCronograma() {
  const t = { titulo: "Cronograma", sub: "" }; // topo compacto (pedido do MARLON, 01/12/2026): mais área para o Gantt
  const D = dadosCron(), h = D.h;
  if (!D.crons.length) return { ...t, html: D.topo + D.vazio };
  const so = ["gantt", "todas", "eap", "criticas"].includes(estado.cronSo) ? estado.cronSo : "gantt", q = normItem(estado.busca?.cron || "");
  const crit = criticasCron(D.tarefas);
  const filtradas = D.base.filter(a => !q || normItem([a.id, a.nome, a.disc, a.ativo, a.wbs, a.resp].join(" ")).includes(q));
  const nSev = { CRITICAL: 0, MAJOR: 0, MINOR: 0 }; crit.forEach(x => nSev[x.av.sev]++);
  const resumoCrit = `<div class="nc-cont">${Object.keys(nSev).map(k => `<span class="nc-selo nc-${k.toLowerCase()}">${nSev[k]} ${SEV[k].t}</span>`).join("")}<span class="mudo">de ${D.tarefas.length} atividades${D.filtrado ? " do filtro" : ""}</span></div>`;
  // Colunas da Tabela: as do cronograma importado, ocultáveis em ▦ Colunas (pedido do MARLON, 01/12/2026).
  const colsT = colsCronVer("t", D.base), edita = typeof podeColarCron === "function" && podeColarCron(); // colar coluna direto na célula, como no Excel (16/12/2026)
  const celT = (c, a) => { if (c.k === "nome") return `<td style="padding-left:${12 + Math.max(0, ((a.nivel || 1) - 1) * 14)}px">${esc(a.nome)}</td>`;
    if (c.k === "sit") { const av = a.res ? null : avaliarCron(a, h); return `<td>${av ? `<span class="nc-selo nc-${av.sev.toLowerCase()}">${SEV[av.sev].t}</span>` : a.res ? "" : (a.pct ?? 0) >= 100 ? `<span class="mudo">Concluída</span>` : `<span class="mudo">No prazo</span>`}</td>`; }
    const v = (c.vt || c.v)(a), ed = edita && CELS_COLA_CRON.includes(c.k);
    return `<td class="${c.n ? "n" : ""}${ed ? " cron-ed" : ""}"${ed ? ` data-cc="${c.k}" tabindex="-1"` : ""}>${v === "" ? (c.n ? "—" : "") : v}</td>`; };
  const tabela = `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab tab-cron"><thead><tr>${colsT.map(c => { const lw = largCronSalvas()["t:" + c.k];
    return `<th class="cron-th ${c.n ? "n" : ""}"${lw ? ` style="width:${lw}px;min-width:${lw}px;max-width:${lw}px"` : ""}>${c.k === "nome" ? "Atividade" : c.k === "ini" ? "Início tend." : c.k === "fim" ? "Término tend." : c.t}${redimCron("t", c.k)}</th>`; }).join("")}</tr></thead><tbody>
    ${filtradas.map(a => `<tr class="${a.res ? "cron-res" : ""}"${edita ? ` data-cid="${esc(String(a.id ?? ""))}"` : ""}>${colsT.map(c => celT(c, a)).join("")}</tr>`).join("")}</tbody></table></div></div>`;
  // Abas, filtros e busca numa linha só.
  const barra = `<div class="barra-filtro cron-ctl">${segmentado([["gantt", "Gantt"], ["todas", "Tabela"], ["eap", "EAP"], ["criticas", `Críticas (${crit.length})`]], so, "trocarSoCron")}${D.filtrosIn}
    ${so === "gantt" || so === "todas" ? `<input class="pesquisa" placeholder="Buscar ID, atividade, disciplina, ativo" value="${esc(estado.busca?.cron || "")}" onchange="(estado.busca=estado.busca||{}).cron=this.value;desenhar()"><button class="bt-sec cron-bt-cols" onclick="dialogoColsCron()" title="Mostrar ou ocultar colunas do cronograma importado">▦ Colunas</button>` : ""}${typeof btsColaCron === "function" ? btsColaCron() : ""}</div>`;
  const corpo = so === "criticas" ? (crit.length ? `<div class="cartao">${resumoCrit}${cartoesCriticas(crit)}</div>` : vazio("Nenhuma atividade crítica", "Nenhuma atividade com término de tendência depois da linha de base."))
    : so === "gantt" ? ganttP6(filtradas, h) : so === "eap" ? eapCron(D.base, h) : tabela;
  if (so === "todas" && edita) setTimeout(() => marcarFaixaCron(true)); // seleção estilo Excel volta depois de redesenhar
  return { ...t, html: D.topo + barra + corpo };
}
/** Troca a escala e leva a rolagem para hoje. */
function zoomCron(k) {
  estado.cronZoom = k; desenhar();
  const g = document.querySelector("#conteudo .g6"), x = Number(g?.dataset.hoje);
  if (g && isFinite(x)) g.scrollLeft = Math.max(0, x - g.clientWidth / 2);
}
function trocarSoCron(k) { estado.cronSo = k; desenhar(); }
/** Conta que recebe a importação: a própria; o administrador, a escolhida (todas juntas = a dele). */
const contaCronGravar = () => ehAdmin() && estado.contaCron && estado.contaCron !== TODAS ? estado.contaCron : meuId();

function importarCronograma() {
  if (!podeEditarFerr("cronograma")) return aviso("Esta conta só visualiza o cronograma.");
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o leitor de Excel (sem internet?).");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xls,.xlsm,.csv";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
      let melhor = null;
      for (const nome of wb.SheetNames) {
        const x = lerCronograma(XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: "" }));
        if (!x.erro && x.atividades.length && (!melhor || x.atividades.length > melhor.l.atividades.length)) melhor = { nome, l: x };
      }
      if (!melhor) { const x = lerCronograma(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" })); return aviso(x.erro || "Não encontrei atividades com datas na planilha."); }
      previaCronograma(melhor.l, f.name + (wb.SheetNames.length > 1 ? ` (aba ${melhor.nome})` : ""));
    } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}
function previaCronograma(l, arquivo) {
  const tarefas = l.atividades.filter(a => !a.res), crit = criticasCron(tarefas.map(a => ({ ...a, _lim: LIMITES_CRON }))), n = { CRITICAL: 0, MAJOR: 0, MINOR: 0 }; crit.forEach(x => n[x.av.sev]++);
  const alvo = contaCronGravar(), existe = (estado.dados?.cronogramas || []).some(c => c.id === alvo);
  const faltam = [!l.temLB && "término da linha de base", !l.temTend && "término de tendência"].filter(Boolean);
  dialogo("Importar cronograma", `<p style="margin-top:0">Arquivo: <b>${esc(arquivo)}</b></p>
    ${ehAdmin() ? `<p class="mudo">Vai para o cronograma da conta <b>${esc(nomeDe(alvo))}</b>.</p>` : ""}
    <p>${l.atividades.length} linhas: <b>${tarefas.length} atividades</b> e ${l.atividades.length - tarefas.length} tarefas resumo.</p>
    <p>Com desvio pela data de tendência: <b>${n.CRITICAL} CRÍTICO</b>, <b>${n.MAJOR} ALTO</b>, <b>${n.MINOR} BAIXO</b>.</p>
    ${faltam.length ? `<p class="erro">Não achei a coluna de ${faltam.join(" nem de ")}: ${l.temLB ? "" : "sem a linha de base, o atraso só aparece pela variação do término ou pela folga total negativa."}</p>` : ""}
    <details><summary class="mudo">Colunas reconhecidas</summary><p class="mudo" style="font-size:13px">${Object.entries(l.colunas).filter(([k]) => ROT_COLS_CRON[k]).map(([k, v]) => `${ROT_COLS_CRON[k]} ← “${esc(v)}”`).join("<br>")}</p></details>
    ${l.avisos.length ? `<details><summary class="erro">Avisos (${l.avisos.length})</summary><ul style="margin:6px 0;padding-left:18px;font-size:13px">${l.avisos.map(a => `<li>${esc(a)}</li>`).join("")}</ul></details>` : ""}
    ${existe ? `<p class="mudo" style="font-size:13px">Substitui o cronograma importado antes nesta conta.</p>` : ""}`, [
    { texto: "Cancelar" },
    { texto: "Importar", classe: "primario", acao: () => { gravarCronograma(alvo, { arquivo, colunas: l.colunas, atividades: l.atividades }); } }
  ]);
}
async function gravarCronograma(conta, dados) {
  const atual = (estado.dados?.cronogramas || []).find(c => c.id === conta);
  if (atual?.dados?.limites && !dados.limites) dados.limites = atual.dados.limites;
  const linha = { id: conta, dados: { ...dados, em: new Date().toISOString() }, importado_em: new Date().toISOString() };
  const { error } = await sb.from("cronogramas").upsert(linha);
  if (error) {
    const falta = /cronogramas|does not exist|schema cache/i.test(error.message || "");
    aviso(falta ? "Falta atualizar o banco: rode o arquivo cronograma.sql no SQL Editor do Supabase (projeto mfjfitzmjfvqwqsiglmw)." : traduzir(error.message));
    if (falta) { estado.dados.faltaCron = true; desenhar(); }
    return false;
  }
  const l = estado.dados.cronogramas = (estado.dados.cronogramas || []).filter(c => c.id !== conta);
  l.push(linha); estado.dados.faltaCron = false;
  desenhar(); aviso("Cronograma importado.");
  return true;
}
function dialogoLimitesCron(conta) {
  const c = cronogramasVisiveis(TODAS).concat(estado.dados?.cronogramas || []).find(x => x.id === conta); if (!c) return;
  const lim = { ...LIMITES_CRON, ...(c.dados?.limites || {}) };
  dialogo("Severidade do atraso", `<p style="margin-top:0" class="mudo">Desvio = término de tendência − término da linha de base, em dias corridos. Atividade no caminho crítico (folga total ≤ 0) com qualquer atraso é sempre CRÍTICO.</p>
    <div class="filtros"><label>CRÍTICO a partir de (dias)<input type="number" min="1" id="fLimC" value="${lim.critico}"></label><label>ALTO a partir de (dias)<input type="number" min="1" id="fLimM" value="${lim.major}"></label></div>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const cr = Math.max(1, Math.round(Number(val("fLimC")) || LIMITES_CRON.critico)), mj = Math.max(1, Math.round(Number(val("fLimM")) || LIMITES_CRON.major));
      if (mj >= cr) { aviso("O limite do ALTO precisa ser menor que o do CRÍTICO."); return false; }
      if (conta === "6wla") return gravarWlaItens([{ id: "config", tipo: "config", atualizado_em: new Date().toISOString(), dados: { ...wlaCfg(), limites: { critico: cr, major: mj } } }]).then(ok => ok && aviso("Severidade salva."));
      gravarCronograma(conta, { ...c.dados, limites: { critico: cr, major: mj } });
    } }
  ]);
}
