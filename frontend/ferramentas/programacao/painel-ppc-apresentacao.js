// ------------------------------------------------------------------ Painel PPC / IPC
function diaPadrao(p) {
  const h = hoje();
  for (let d = 0; d < 7; d++) if (addDias(p.inicio, d) === h) return d;
  return h > addDias(p.inicio, 6) ? 5 : 0;
}

// Paleta da curva S (14/11/2026): fundo branco, azul #1762FD, turquesa #54C2D9 e preto #070707 (no tema escuro, o preto vira claro).
const COR_PROG = "#1762FD", COR_REAL = "#54C2D9", COR_PROG_AC = "var(--cs-preto, #070707)", COR_REAL_AC = "#1762FD";
const pctG = v => pc2(v);
/** Teto "redondo" do eixo (1, 2, 2,5, 5 × 10ⁿ) e o passo da grade, como no app. */
function escalaEixo(max, div = 4) {
  if (!(max > 0)) return [1, 0.25];
  const bruto = max / div, mag = Math.pow(10, Math.floor(Math.log10(bruto)));
  const passo = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= bruto);
  return [Math.ceil(max / passo) * passo, passo];
}
/** PROG e REAL de cada dia em % do total programado na semana, e os acumulados (REAL só até o último dia que já chegou). */
function serieDias(ativ, ultimo = 6) {
  const total = ativ.reduce((s, a) => s + somar(a.prog), 0);
  let pa = 0, ra = 0;
  return { total, dias: DIAS.map((_, d) => {
    const pv = ativ.reduce((s, a) => s + (Number(a.prog[d]) || 0), 0), rv = ativ.reduce((s, a) => s + (Number(a.real[d]) || 0), 0);
    const P = total ? pv / total * 100 : 0, R = total ? rv / total * 100 : 0; pa += P; ra += R;
    return { P, R, PA: pa, RA: d <= ultimo ? ra : null };
  }) };
}

/** Programado × realizado por dia: duas barras por dia, cada uma com o seu rótulo. */
function graficoDias(p, linhas) {
  const sr = serieDias(linhas.filter(l => l.t === "a")).dias;
  const [topo, passo] = escalaEixo(Math.max(5, ...sr.map(x => Math.max(x.P, x.R))));
  const W = 760, H = 260, e = 44, base = 226, alto = 22, h = base - alto, larg = (W - e) / 7, bw = Math.min(40, larg * 0.32), y = v => base - v / topo * h;
  let grade = "";
  for (let v = 0; v <= topo + 1e-9; v += passo) grade += `<line x1="${e}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".12"/><text x="${e - 6}" y="${y(v) + 4}" text-anchor="end" class="gx">${num(v, 1)}%</text>`;
  const barras = sr.map((x, i) => {
    const c = e + i * larg + larg / 2;
    const b = (v, cor, x0, rot) => `<rect x="${x0}" y="${y(v)}" width="${bw}" height="${base - y(v)}" rx="3" fill="${cor}"><title>${rot} ${pctG(v)}</title></rect>
      <text x="${x0 + bw / 2}" y="${y(v) - 5}" text-anchor="middle" class="gv" style="fill:${cor}">${pctG(v)}</text>`;
    return b(x.P, COR_PROG, c - bw - 2, "PROG") + b(x.R, COR_REAL, c + 2, "REAL") + `<text x="${c}" y="${base + 18}" text-anchor="middle" class="gx">${DIAS[i]} ${curta(addDias(p.inicio, i))}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="grafico" role="img" aria-label="Programado e realizado por dia">${grade}<line x1="${e}" x2="${W}" y1="${base}" y2="${base}" stroke="currentColor" opacity=".3"/>${barras}</svg>
    <div class="legenda"><span><i style="background:${COR_PROG}"></i>Programado (% da semana)</span><span><i style="background:${COR_REAL}"></i>Realizado (% da semana)</span></div>`;
}

/** Uma curva S por disciplina (as que têm algo programado na semana). */
// ------------------------------------------------------------------ Causas de não cumprimento (maiores ofensores)
/** Lista fixa de causas (Last Planner). Fica guardada no começo do texto da pendência/justificativa: "[Material] texto". */
const CAUSAS = ["Material", "Mão de obra", "Equipamento / ferramenta", "Projeto / engenharia", "RNC / SIT", "Topografia", "Metodologia", "Clima / chuva", "Liberação / PT / segurança",
  "Andaime", "Interferência / frente", "Cliente / fiscalização", "Atividade anterior", "Planejamento / produtividade", "Outros"];
const SEM_CAUSA = "Sem causa informada";
// Palavras que indicam a causa quando o texto foi escrito sem escolher a causa (o técnico pode corrigir escolhendo).
const CAUSA_PALAVRAS = [
  ["RNC / SIT", /\bRNC\b|\bSIT\b|NAO[ -]CONFORMIDADE/],
  ["Metodologia", /METODOLOGIA|RELOCA|REMANEJ|DESLOCAD[AO]S? PARA OUTRA|OUTRA FRENTE|OUTRAS FRENTES/],
  ["Topografia", /TOPOGRAF|\bTOPO\b|NIVELAMENTO|LOCACAO DE (EIXO|BASE|PONTO)/],
  ["Clima / chuva", /CHUVA|CLIMA|TEMPO RUIM|DESCARGA|RAIO|VENTO/],
  ["Andaime", /ANDAIME/],
  ["Material", /MATERIA|SUPRIMENT|ESTOQUE|FORNECEDOR|ENTREGA|ALMOXARIF|COMPRA/],
  ["Equipamento / ferramenta", /EQUIPAMENTO|GUINDASTE|MUNCK|FERRAMENTA|MAQUINA|PLATAFORMA|MANLIFT|TALHA|MAQ\./],
  ["Mão de obra", /MAO DE OBRA|EFETIVO|FALTA DE (PESSOAL|EQUIPE|COLABORADOR|SOLDADOR|MONTADOR)|ATESTADO|FALTOU|AUSENCIA|FERIAS/],
  ["Projeto / engenharia", /PROJETO|DESENHO|ENGENHARIA|REVISAO|ESPECIFICA/],
  ["Liberação / PT / segurança", /LIBERA|PERMISSAO|\bPT\b|BLOQUEIO|SEGURANCA|PARADA|EMERGENCIA|DDS|ACIDENTE/],
  ["Interferência / frente", /INTERFER|FRENTE|ACESSO|OUTRA EMPRESA|CONTRATADA|TERCEIR/],
  ["Cliente / fiscalização", /CLIENTE|FISCAL/],
  ["Atividade anterior", /PREDECESS|ANTERIOR|AGUARDANDO|DEPENDE/],
  ["Planejamento / produtividade", /PRODUTIVIDADE|SUPERESTIM|PROGRAMAC|PLANEJAMENTO|RETRABALHO/]
];
const semAcentoU = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
/** Separa a causa marcada ("[Material] texto") do texto. Sem marca, tenta achar pela palavra; [explicita] diz se foi escolhida. */
function causaDoTexto(t) {
  const s = String(t || ""), m = s.match(/^\s*\[([^\]]+)\]\s*/);
  if (m) {
    const c = CAUSAS.find(x => semAcentoU(x) === semAcentoU(m[1])) || m[1].trim();
    return { causa: c, explicita: true, texto: s.slice(m[0].length) };
  }
  const u = semAcentoU(s);
  const achada = s.trim() ? (CAUSA_PALAVRAS.find(([, r]) => r.test(u))?.[0] || "Outros") : "";
  return { causa: achada, explicita: false, texto: s };
}
const comCausa = (causa, texto) => causa ? `[${causa}] ${texto}`.trim() : texto;
function chipsCausa(id, atual, lista = CAUSAS, rotulo = "Causa (entra no gráfico dos maiores ofensores)") {
  return `<div class="rotulo">${rotulo}</div>
    <div class="chips" id="${id}" data-v="${esc(atual || "")}">${lista.map(c => `<button type="button" class="chip ${c === atual ? "sel" : ""}" onclick="escolherChip(this)">${esc(c)}</button>`).join("")}</div>`;
}

/**
 * Atividades do PPC que não foram cumpridas até hoje (semana passada: a semana inteira) e a causa de cada uma:
 * a da pendência, senão a mais repetida nas justificativas dos dias, senão "Sem causa informada".
 */
/** Causa mais repetida nas pendências do dia da atividade (dias = índices 0..6 da semana). */
function causaDosDias(a, p, dias = [0, 1, 2, 3, 4, 5, 6]) {
  const conta = {};
  dias.forEach(d => { const j = pendDoDia(a, d, addDias(p.inicio, d)); const k = j && causaDoTexto(j.t).causa; if (k) conta[k] = (conta[k] || 0) + 1; });
  return Object.entries(conta).sort((x, y) => y[1] - x[1])[0]?.[0] || "";
}
function naoCumpridas(p, linhas) {
  // O dia de hoje ainda está em andamento (o avanço e a pendência entram no fim do dia): só conta para a atividade que
  // já tem pendência hoje. Antes disso, o Pareto mostrava como "Sem causa informada" tudo o que estava programado para
  // hoje e ainda sem avanço (pedido do MARLON, 01/12/2026: "todos os desvios foram informados").
  const h = hoje(), todos = diasValidos(p, null), out = [];
  for (const a of linhas.filter(l => l.t === "a" && !foraDoPPC(l))) {
    const dias = todos.filter(d => { const iso = addDias(p.inicio, d); return iso < h || (iso === h && String(pendDoDia(a, d, iso)?.t || "").trim()); });
    if (!dias.length) continue;
    const pr = dias.reduce((s, d) => s + (Number(a.prog[d]) || 0), 0), re = dias.reduce((s, d) => s + (Number(a.real[d]) || 0), 0);
    if (!(pr > 0) || re >= pr - 1e-9) continue;
    // A coluna OBSERVAÇÕES (antiga pendência geral) não é pendência desde 21/11/2026: a causa vem só das pendências do dia.
    // Sem pendência nos dias do desvio, vale a pendência de outro dia da mesma semana.
    const k = causaDosDias(a, p, dias) || causaDosDias(a, p), c = { causa: k, explicita: false }, origem = k ? "justificativa" : "";
    out.push({ a, semana: p, causa: c.causa || SEM_CAUSA, explicita: !!c.explicita, origem, prog: pr, real: re });
  }
  return out;
}
/** Semanas do período escolhido no Dashboard (a atual, as últimas 4 ou 12), sem semanas futuras. */
function semanasDoPeriodo(p, n) {
  const h = hoje();
  return programacoes().filter(x => x.inicio <= p.inicio && x.inicio <= h).slice(0, n);
}
function linhasPara(px) { return linhasDaDisciplina(filtrarLinhas(px), estado.dashDisc); }

/** Gráfico de Pareto dos maiores ofensores: barras por causa (maior primeiro) e linha do % acumulado. */
function graficoPareto(itens) {
  const W = 980, H = 330, e = 46, dir = 46, topo = 34, base = 250, n = itens.length, larg = Math.min(130, (W - e - dir) / n), x0 = e + ((W - e - dir) - larg * n) / 2, bw = Math.min(70, larg * 0.62);
  const tot = itens.reduce((s, x) => s + x.n, 0), max = Math.max(...itens.map(x => x.n));
  const y = v => base - v / max * (base - topo), yp = v => base - v * (base - topo), cx = i => x0 + i * larg + larg / 2;
  let acum = 0; const pts = itens.map((x, i) => { acum += x.n; return [cx(i), yp(acum / tot), acum / tot]; });
  const quebra = t => { const w = String(t).split(/\s+/), l = [""]; w.forEach(p => { if ((l[l.length - 1] + " " + p).trim().length > 14 && l[l.length - 1]) l.push(p); else l[l.length - 1] = (l[l.length - 1] + " " + p).trim(); }); return l.slice(0, 3); };
  const pilha = (x, i) => { let b = base; return x.partes.filter(([v]) => v > 0).map(([v, cor, rot]) => { const h = base - y(v), r = `<rect x="${cx(i) - bw / 2}" y="${b - h}" width="${bw}" height="${h}" fill="${cor}"><title>${esc(x.nome)} • ${esc(rot)}: ${v}</title></rect>`; b -= h; return r; }).join(""); };
  const barras = itens.map((x, i) => `${x.partes ? pilha(x, i) : `<rect x="${cx(i) - bw / 2}" y="${y(x.n)}" width="${bw}" height="${base - y(x.n)}" rx="3" fill="${x.nome === SEM_CAUSA ? "#B0B7C3" : i < 3 ? "#C0392B" : "#E07B53"}"><title>${esc(x.nome)}: ${x.n}</title></rect>`}
      <text x="${cx(i)}" y="${y(x.n) - 5}" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">${x.n}</text>
      ${quebra(x.nome).map((t, k) => `<text x="${cx(i)}" y="${base + 16 + k * 13}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".8">${esc(t)}</text>`).join("")}`).join("");
  const linha = `<polyline points="${pts.map(p => p[0] + "," + p[1]).join(" ")}" fill="none" stroke="#1F2F5C" stroke-width="2"/>` +
    pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#1F2F5C"/><text x="${p[0] + 7}" y="${p[1] + 14}" font-size="10.5" font-weight="700" fill="#1F2F5C">${pct(p[2], 0)}</text>`).join("");
  const eixo = `<line x1="${e}" x2="${W - dir}" y1="${base}" y2="${base}" stroke="currentColor" opacity=".3"/><line x1="${e}" x2="${W - dir}" y1="${yp(0.8)}" y2="${yp(0.8)}" stroke="#1F2F5C" opacity=".35" stroke-dasharray="5 4"/><text x="${W - dir + 4}" y="${yp(0.8) + 4}" font-size="10.5" fill="#1F2F5C">80%</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="grafico" role="img" aria-label="Pareto dos maiores ofensores">${eixo}${barras}${linha}</svg>`;
}
function cartaoOfensores(p) {
  const n = estado.ofensoresSemanas || 1, semanas = semanasDoPeriodo(p, n);
  // Disciplina do Pareto (pedido do MARLON, 16/11/2026): escolha própria; "Todas" segue o filtro do Dashboard.
  const discs = [...new Map(semanas.flatMap(px => filtrarLinhas(px)).filter(l => l.t === "a" && String(l.disciplina || "").trim()).map(l => [String(l.disciplina).trim().toUpperCase(), String(l.disciplina).trim()])).values()]
    .sort((a, b) => { const pa = casaBloco(a), pb = casaBloco(b); return (pa < 0 ? 999 : pa) - (pb < 0 ? 999 : pb) || a.localeCompare(b, "pt-BR"); });
  if (estado.paretoDisc && !discs.some(d => d.toUpperCase() === estado.paretoDisc.toUpperCase())) estado.paretoDisc = "";
  const pd = estado.paretoDisc || "";
  const lista = semanas.flatMap(px => naoCumpridas(px, pd ? linhasDaDisciplina(filtrarLinhas(px), pd) : linhasPara(px)));
  const sel = `<label style="margin-left:auto">Disciplina<select onchange="estado.paretoDisc=this.value;desenhar()"><option value="">Todas</option>${discs.map(d => `<option value="${esc(d)}" ${pd && d.toUpperCase() === pd.toUpperCase() ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>
    <label>Período<select onchange="estado.ofensoresSemanas=Number(this.value);desenhar()">${[[1, "Esta semana"], [4, "Últimas 4 semanas"], [12, "Últimas 12 semanas"]].map(([v, t]) => `<option value="${v}" ${v === n ? "selected" : ""}>${t}</option>`).join("")}</select></label>`;
  const cab = `<div class="filtros" style="align-items:flex-end"><div><h3 style="margin:0">Causas do não cumprimento (Pareto) • por que as atividades não foram cumpridas</h3>
    <div class="cap" style="margin:4px 0 0">Atividades do PPC com realizado abaixo do programado até ontem (hoje só entra a atividade que já tem pendência), pela causa da pendência do dia.</div></div>${sel}</div>`;
  if (!lista.length) return `<div class="cartao" style="margin-top:14px">${cab}<p class="mudo">Nenhuma atividade do PPC abaixo do programado neste período.</p></div>`;
  const cont = {}; lista.forEach(x => cont[x.causa] = (cont[x.causa] || 0) + 1);
  const itens = Object.entries(cont).map(([nome, k]) => ({ nome, n: k })).sort((a, b) => (a.nome === SEM_CAUSA) - (b.nome === SEM_CAUSA) || b.n - a.n);
  const semCausa = cont[SEM_CAUSA] || 0, adivinhadas = lista.filter(x => x.causa !== SEM_CAUSA && !x.explicita).length;
  let ac = 0; const tot = lista.length;
  const tabela = `<table><thead><tr><th>Causa</th><th style="text-align:right">Atividades</th><th style="text-align:right">%</th><th style="text-align:right">% acumulado</th><th></th></tr></thead><tbody>${itens.map(x => { ac += x.n; return `<tr><td>${esc(x.nome)}</td><td style="text-align:right">${x.n}</td><td style="text-align:right">${pct(x.n / tot, 1)}</td><td style="text-align:right">${pct(ac / tot, 1)}</td><td><button class="link" onclick="verOfensores(${JSON.stringify(x.nome).replace(/"/g, "&quot;")})">ver atividades</button></td></tr>`; }).join("")}</tbody></table>`;
  estado.ofensoresLista = lista;
  return `<div class="cartao" style="margin-top:14px">${cab}${graficoPareto(itens)}
    <p class="mudo" style="font-size:13px;margin:4px 0 10px">${tot} atividade(s) não cumprida(s).${semCausa ? ` ${semCausa} sem causa: escolha a causa na pendência da atividade (Programação › Semanal).` : ""}${adivinhadas ? ` ${adivinhadas} com causa deduzida pelo texto (sem a causa escolhida).` : ""}</p>
    <div class="tabela">${tabela}</div></div>`;
}
function verOfensores(causa) {
  const l = (estado.ofensoresLista || []).filter(x => x.causa === causa);
  dialogo(`${esc(causa)} • ${l.length} atividade(s)`, `<div class="tabela"><table><thead><tr><th>Semana</th><th>Atividade</th><th>Disciplina</th><th>Encarregado</th><th style="text-align:right">Prog.</th><th style="text-align:right">Real</th><th>Pendência / justificativa</th></tr></thead><tbody>${l.map(x => `<tr><td>${curta(x.semana.inicio)}</td><td>${esc(x.a.atividade)}</td><td>${esc(x.a.disciplina || "")}</td><td>${esc(x.a.encarregado || "")}</td><td style="text-align:right">${num(x.prog, 2)}</td><td style="text-align:right">${num(x.real, 2)}</td><td>${x.origem === "justificativa" ? "(pelas pendências do dia)" : ""}</td></tr>`).join("")}</tbody></table></div>`, [{ texto: "Fechar" }]);
  document.getElementById("dlg").classList.add("largo");
}

// ------------------------------------------------------------------ Pareto das pendências (pedido do MARLON, 16/11/2026)
/** Cores do status da pendência, as mesmas das etiquetas da Semanal. */
const COR_ST_PEND = [["PENDENTE", "#C62828"], ["EM TRATATIVA", "#EF8F00"], ["RESOLVIDA", "#2E7D32"]];
const statusPend = s => { const t = String(s || "").toUpperCase(); return /RESOLV|CONCLU/.test(t) ? "RESOLVIDA" : /TRATATIVA|ANDAMENTO/.test(t) ? "EM TRATATIVA" : "PENDENTE"; };
/**
 * Todas as pendências registradas na semana: cada dia com pendência conta uma. O texto da coluna OBSERVAÇÕES (antiga
 * pendência geral da linha) não conta desde 21/11/2026. Vale para qualquer atividade (não só PPC).
 */
function pendenciasParaPareto(p, linhas, todas = false) {
  const out = [];
  for (const a of linhas.filter(l => l.t === "a")) {
    // Pendência do dia ou, sem ela, a justificativa antiga daquele dia (o mesmo que a Semanal mostra).
    // A coluna OBSERVAÇÕES (antiga pendência geral) deixou de contar como pendência em 21/11/2026.
    const pd = [0, 1, 2, 3, 4, 5, 6].map(d => pendDoDia(a, d, addDias(p.inicio, d)));
    pd.forEach((x, d) => { if (!x || !String(x.t || "").trim()) return; const c = causaDoTexto(x.t);
      out.push({ a, semana: p, dia: d, causa: c.causa || SEM_CAUSA, texto: c.texto, st: statusPend(x.s), resp: x.r || "", data: x.d || "" }); });
  }
  return out;
}
function cartaoParetoPendencias(p) {
  const n = estado.pendSemanas || 1, semanas = semanasDoPeriodo(p, n);
  const discs = [...new Map(semanas.flatMap(px => filtrarLinhas(px)).filter(l => l.t === "a" && String(l.disciplina || "").trim()).map(l => [String(l.disciplina).trim().toUpperCase(), String(l.disciplina).trim()])).values()]
    .sort((a, b) => { const pa = casaBloco(a), pb = casaBloco(b); return (pa < 0 ? 999 : pa) - (pb < 0 ? 999 : pb) || a.localeCompare(b, "pt-BR"); });
  if (estado.pendDisc && !discs.some(d => d.toUpperCase() === estado.pendDisc.toUpperCase())) estado.pendDisc = "";
  const pd = estado.pendDisc || "", fs = estado.pendStatus || "";
  const todas = semanas.flatMap(px => pendenciasParaPareto(px, pd ? linhasDaDisciplina(filtrarLinhas(px), pd) : linhasPara(px)));
  const lista = todas.filter(x => !fs || (fs === "ABERTAS" ? x.st !== "RESOLVIDA" : x.st === fs));
  const op = (rot, v, atual) => `<option value="${v}" ${v === atual ? "selected" : ""}>${rot}</option>`;
  const sel = `<label style="margin-left:auto">Disciplina<select onchange="estado.pendDisc=this.value;desenhar()"><option value="">Todas</option>${discs.map(d => `<option value="${esc(d)}" ${pd && d.toUpperCase() === pd.toUpperCase() ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>
    <label>Status<select onchange="estado.pendStatus=this.value;desenhar()">${op("Todos", "", fs)}${op("Abertas", "ABERTAS", fs)}${COR_ST_PEND.map(([s]) => op(s.charAt(0) + s.slice(1).toLowerCase(), s, fs)).join("")}</select></label>
    <label>Período<select onchange="estado.pendSemanas=Number(this.value);desenhar()">${[[1, "Esta semana"], [4, "Últimas 4 semanas"], [12, "Últimas 12 semanas"]].map(([v, t]) => op(t, v, n)).join("")}</select></label>`;
  const cab = `<div class="filtros" style="align-items:flex-end"><div><h3 style="margin:0">Pareto das pendências • causas mais frequentes</h3>
    <div class="cap" style="margin:4px 0 0">Todas as pendências lançadas na Semanal (cada dia com pendência conta uma), pela causa escolhida. A cor da barra mostra o status.</div></div>${sel}</div>`;
  if (!lista.length) return `<div class="cartao" style="margin-top:14px">${cab}<p class="mudo">Nenhuma pendência ${fs ? "com este status " : ""}neste período.</p></div>`;
  const grupos = {}; lista.forEach(x => { const g = grupos[x.causa] = grupos[x.causa] || { nome: x.causa, n: 0, st: {} }; g.n++; g.st[x.st] = (g.st[x.st] || 0) + 1; });
  const itens = Object.values(grupos).sort((a, b) => (a.nome === SEM_CAUSA) - (b.nome === SEM_CAUSA) || b.n - a.n)
    .map(g => ({ ...g, partes: COR_ST_PEND.map(([s, cor]) => [g.st[s] || 0, cor, s.toLowerCase()]) }));
  const tot = lista.length, abertas = lista.filter(x => x.st !== "RESOLVIDA").length; let ac = 0;
  const leg = `<div class="legenda">${COR_ST_PEND.map(([s, c]) => `<span><i style="background:${c}"></i>${s.charAt(0) + s.slice(1).toLowerCase()}</span>`).join("")}</div>`;
  const tabela = `<table><thead><tr><th>Causa</th><th style="text-align:right">Pendências</th><th style="text-align:right">%</th><th style="text-align:right">% acumulado</th>${COR_ST_PEND.map(([s]) => `<th style="text-align:right">${s.charAt(0) + s.slice(1).toLowerCase()}</th>`).join("")}<th></th></tr></thead><tbody>${itens.map(x => { ac += x.n;
    return `<tr><td>${typeof corCausa === "function" && x.nome !== SEM_CAUSA ? `<span class="tag-causa" style="background:${corCausa(x.nome)}">${esc(x.nome)}</span>` : esc(x.nome)}</td><td style="text-align:right">${x.n}</td><td style="text-align:right">${pct(x.n / tot, 1)}</td><td style="text-align:right">${pct(ac / tot, 1)}</td>${COR_ST_PEND.map(([s]) => `<td style="text-align:right">${x.st[s] || ""}</td>`).join("")}<td><button class="link" onclick="verPendenciasCausa(${JSON.stringify(x.nome).replace(/"/g, "&quot;")})">ver pendências</button></td></tr>`; }).join("")}</tbody></table>`;
  estado.pendLista = lista;
  return `<div class="cartao" style="margin-top:14px">${cab}${graficoPareto(itens)}${leg}
    <p class="mudo" style="font-size:13px;margin:4px 0 10px">${tot} pendência(s), ${abertas} aberta(s).${grupos[SEM_CAUSA] ? ` ${grupos[SEM_CAUSA].n} sem causa: escolha a causa na pendência do dia (Programação › Semanal).` : ""}</p>
    <div class="tabela">${tabela}</div></div>`;
}
function verPendenciasCausa(causa) {
  const l = (estado.pendLista || []).filter(x => x.causa === causa);
  const quando = x => x.dia == null ? `Sem ${curta(x.semana.inicio)}` : `${DIAS[x.dia]} ${curta(addDias(x.semana.inicio, x.dia))}`;
  dialogo(`${esc(causa)} • ${l.length} pendência(s)`, `<div class="tabela"><table><thead><tr><th>Dia</th><th>Atividade</th><th>Disciplina</th><th>Pendência</th><th>Responsável</th><th>Data da tratativa</th><th>Status</th></tr></thead><tbody>${l.map(x => `<tr><td>${quando(x)}</td><td>${esc(x.a.atividade)}</td><td>${esc(x.a.disciplina || "")}</td><td>${esc(x.texto)}</td><td>${esc(x.resp)}</td><td>${x.data ? dataBR(x.data) : ""}</td><td class="${classeStatus(x.st)}">${x.st}</td></tr>`).join("")}</tbody></table></div>`, [{ texto: "Fechar" }]);
  document.getElementById("dlg").classList.add("largo");
}

// ------------------------------------------------------------------ Lista "x de y cumpridas" do PPC
function verPPC() {
  const p = programacaoAtual(); if (!p) return;
  const ativ = linhasPara(p).filter(l => l.t === "a"), dias = SEMANA_TODA;
  const soma = (a, k) => dias.reduce((s, d) => s + (Number(a[k][d]) || 0), 0);
  const dentro = [], fora = [];
  ativ.forEach(a => { const pr = soma(a, "prog"), re = soma(a, "real"); if (!(pr > 0)) { if (re > 0) fora.push([a, "Pacote informal (sem programado)"]); return; }
    if (foraDoPPC(a)) fora.push([a, a._extra ? "Fora do PPC (resumo de HH, andaime ou extra)" : "Fora do PPC (HH ou andaime)"]); else dentro.push([a, pr, re]); });
  dentro.sort((x, y) => (y[2] >= y[1] - 1e-9) - (x[2] >= x[1] - 1e-9));
  const ok = dentro.filter(([, pr, re]) => re >= pr - 1e-9).length;
  dialogo(`PPC da semana • ${ok} de ${dentro.length} cumpridas (${pct(dentro.length ? ok / dentro.length : NaN)})`, `
    <p class="mudo" style="margin-top:0">Cada atividade vale 0 ou 100%: cumprida quando o realizado da semana chega ao programado da semana inteira.</p>
    <div class="tabela"><table><thead><tr><th>Atividade</th><th>Disciplina</th><th>Encarregado</th><th style="text-align:right">Prog. semana</th><th style="text-align:right">Real</th><th>Situação</th><th>Causa</th></tr></thead><tbody>
    ${dentro.map(([a, pr, re]) => { const c = re >= pr - 1e-9; return `<tr><td>${esc(a.atividade)}</td><td>${esc(a.disciplina || "")}</td><td>${esc(a.encarregado || "")}</td><td style="text-align:right">${num(pr, 2)} ${esc(a.und || "")}</td><td style="text-align:right">${num(re, 2)}</td><td class="${c ? "bom" : "ruim"}" style="font-weight:700">${c ? "Cumprida" : "Não cumprida"}</td><td>${c ? "" : esc(causaDosDias(a, p))}</td></tr>`; }).join("")}
    </tbody></table></div>
    ${fora.length ? `<details style="margin-top:12px"><summary>${fora.length} atividade(s) fora do PPC (contam só no IPC)</summary><div class="tabela"><table><tbody>${fora.map(([a, m]) => `<tr><td>${esc(a.atividade)}</td><td>${esc(a.disciplina || "")}</td><td class="mudo">${m}</td></tr>`).join("")}</tbody></table></div></details>` : ""}`,
    [{ texto: "Fechar" }]);
  document.getElementById("dlg").classList.add("largo");
}

// ------------------------------------------------------------------ Histórico do PPC e do IPC por semana
function metaPPC() { try { const v = Number(localStorage.getItem("vertice_meta_ppc")); return v > 0 && v <= 100 ? v / 100 : 0.8; } catch (e) { return 0.8; } }
function mudarMeta(v) { const n = Number(String(v).replace(",", ".")); if (n > 0 && n <= 100) { try { localStorage.setItem("vertice_meta_ppc", String(n)); } catch (e) {} desenhar(); } }
function cartaoHistorico(p) {
  const semanas = semanasDoPeriodo(p, 12).reverse();
  const pts = semanas.map(px => { const l = linhasPara(px).filter(x => x.t === "a"); const ind = indicadores(l, diasValidos(px, null), SEMANA_TODA); return { px, ...ind }; }).filter(x => x.programadas || x.prog);
  const meta = metaPPC();
  const cab = `<div class="filtros" style="align-items:flex-end"><div><h3 style="margin:0">Histórico do PPC e do IPC • últimas ${pts.length} semana(s)</h3>
    <div class="cap" style="margin:4px 0 0">Mesma regra do PPC da semana. A linha tracejada é a meta.</div></div>
    <label style="margin-left:auto">Meta do PPC (%)<input style="width:80px" inputmode="decimal" value="${num(meta * 100, 1)}" onchange="mudarMeta(this.value)"></label></div>`;
  if (pts.length < 2) return `<div class="cartao" style="margin-top:14px">${cab}<p class="mudo">O histórico aparece quando houver pelo menos duas semanas com programação.</p></div>`;
  const W = 980, H = 300, e = 40, dir = 20, topo = 20, base = 250, larg = (W - e - dir) / pts.length, cx = i => e + i * larg + larg / 2;
  const vmax = Math.max(1, ...pts.map(x => isFinite(x.ipc) ? x.ipc : 0), meta) * 1.08, y = v => base - Math.max(0, v) / vmax * (base - topo);
  const serie = (k, cor) => { const v = pts.map((x, i) => isFinite(x[k]) ? [cx(i), y(x[k]), x[k]] : null).filter(Boolean);
    return `<polyline points="${v.map(q => q[0] + "," + q[1]).join(" ")}" fill="none" stroke="${cor}" stroke-width="2.5"/>` + v.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="${cor}"/><text x="${q[0]}" y="${q[1] - 9}" text-anchor="middle" font-size="11" font-weight="700" fill="${cor}">${pct(q[2], 0)}</text>`).join(""); };
  const rot = pts.map((x, i) => `<text x="${cx(i)}" y="${base + 18}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".8">${esc(String(x.px.semana || "").replace(/^Sem_?/i, "Sem "))}</text><text x="${cx(i)}" y="${base + 32}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">${curta(x.px.inicio)}</text>`).join("");
  const g = `<line x1="${e}" x2="${W - dir}" y1="${base}" y2="${base}" stroke="currentColor" opacity=".3"/><line x1="${e}" x2="${W - dir}" y1="${y(meta)}" y2="${y(meta)}" stroke="#2E7D32" stroke-dasharray="6 4"/><text x="${e - 4}" y="${y(meta) + 4}" text-anchor="end" font-size="10.5" fill="#2E7D32">${pct(meta, 0)}</text>`;
  const leg = `<div class="legenda" style="display:flex;gap:18px;font-size:13px;margin-top:4px"><span><b style="color:#1F2F5C">━</b> PPC</span><span><b style="color:#E65100">━</b> IPC</span><span><b style="color:#2E7D32">┅</b> Meta do PPC</span></div>`;
  return `<div class="cartao" style="margin-top:14px">${cab}<svg viewBox="0 0 ${W} ${H}" class="grafico" role="img" aria-label="Histórico do PPC e IPC">${g}${serie("ipc", "#E65100")}${serie("ppc", "#1F2F5C")}${rot}</svg>${leg}</div>`;
}


function curvasS(p, linhas, parte = "") {
  const ativ = linhas.filter(l => l.t === "a"), grupos = new Map();
  ativ.forEach(a => { const d = String(a.disciplina || "").trim().toUpperCase() || "SEM DISCIPLINA"; if (!grupos.has(d)) grupos.set(d, []); grupos.get(d).push(a); });
  const ultimo = Math.max(...diasValidos(p, null));
  // Um cartão de curva S com os cartões de PPC e IPC ao lado (mesma regra do PPC geral: semana inteira, sem HH, andaime e extras).
  const bloco = (titulo, l, nome) => {
    const sr = serieDias(l, ultimo); if (!(sr.total > 0)) return "";
    const ind = indicadores(l, diasValidos(p, null), SEMANA_TODA);
    const lado = nome === "GERAL" ? "" : `<div class="curva-ind">${cartaoInd("PPC", ind.ppc, ind.programadas ? `${ind.cumpridas} de ${ind.programadas} cumpridas` : "nada no PPC")}${cartaoInd("IPC", ind.ipc, "semana até hoje")}</div>`;
    return `<div class="curva-linha"><div class="cartao"><h3 style="margin-top:0">${titulo}</h3>
      <div class="cap">Total de serviços da semana: <b>${sr.total.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b> (base de 100%). Embaixo, barras = PREV. e REAL do dia; em cima, linhas = acumulados.</div>
      ${graficoCurvaS(p, sr.dias, nome)}</div>
      ${lado}</div>`;
  };
  const posD = d => { const i = casaBloco(d); return i < 0 ? 999 : i; }; // ordem da estrutura da programação
  const visiveis = [...grupos.entries()].filter(([d]) => !discOculta(d)).sort((a, b) => posD(a[0]) - posD(b[0]) || a[0].localeCompare(b[0]));
  const porDisc = visiveis.map(([d, l]) => bloco(`Curva da semana • ${esc(d)}`, l, d)).join("");
  const geral = bloco("Curva da semana (todas as disciplinas)", visiveis.flatMap(([, l]) => l), "GERAL");
  if (parte === "geral") return geral;
  if (!porDisc) return parte === "disc" ? "" : geral;
  let aberto = false; try { aberto = localStorage.getItem("vertice_curvas_disc") === "1"; } catch (e) {}
  return `${parte === "disc" ? "" : geral}
    <div style="margin-top:10px"><button type="button" class="botao-curvas" onclick="alternarCurvasDisc(this)">${aberto ? "▲ Ocultar curvas por disciplina" : "▼ Exibir curvas por disciplina"}</button></div>
    <div class="curvas-disc"${aberto ? "" : " hidden"}>${porDisc}</div>`;
}
function alternarCurvasDisc(bt) {
  const caixa = bt.parentElement.nextElementSibling, abrir = caixa.hidden;
  caixa.hidden = !abrir;
  bt.textContent = abrir ? "▲ Ocultar curvas por disciplina" : "▼ Exibir curvas por disciplina";
  try { localStorage.setItem("vertice_curvas_disc", abrir ? "1" : "0"); } catch (e) {}
}
/**
 * Curva S em duas faixas, cada uma com a sua escala (sem números nos eixos): embaixo, PREV. e REAL do dia em barras
 * (% do total da semana); em cima, separadas por um espaço, as linhas do PREV. e do REAL acumulados (0 a 100%).
 */
function graficoCurvaS(p, sr, nome) {
  const W = 980, H = 400, e = 16, dir = 16, larg = (W - e - dir) / 7, bw = Math.min(46, larg * 0.32);
  const base = 362, topoB = 262, l0 = 214, l100 = 30; // barras: base→topoB; linhas: l0 (0%) → l100 (100%)
  const maxB = Math.max(1, ...sr.map(x => Math.max(x.P, x.R)));
  const yb = v => base - Math.max(0, v) / maxB * (base - topoB), yl = v => l0 - Math.min(100, Math.max(0, v)) / 100 * (l0 - l100), cx = i => e + i * larg + larg / 2;
  const g = `<line x1="${e}" x2="${W - dir}" y1="${base}" y2="${base}" stroke="currentColor" opacity=".3"/><line x1="${e}" x2="${W - dir}" y1="${l0}" y2="${l0}" stroke="currentColor" opacity=".12" stroke-dasharray="4 4"/>`;
  const barras = sr.map((x, i) => {
    const c = cx(i);
    const b = (v, cor, x0, rot) => `<rect x="${x0}" y="${yb(v)}" width="${bw}" height="${base - yb(v)}" rx="3" fill="${cor}"><title>${rot} ${pctG(v)}</title></rect>`
      + (v > 0 ? `<text x="${x0 + bw / 2}" y="${yb(v) - 5}" text-anchor="middle" class="gs" style="fill:${cor}">${pctG(v)}</text>` : "");
    return b(x.P, COR_PROG, c - bw - 2, "PREV. do dia") + b(x.R, COR_REAL, c + 2, "REAL do dia") + `<text x="${c}" y="${base + 18}" text-anchor="middle" class="gx">${DIAS[i]} ${curta(addDias(p.inicio, i))}</text>`;
  }).join("");
  const linha = (k, cor) => { const pts = sr.map((x, i) => x[k] == null ? null : [cx(i), yl(x[k])]).filter(Boolean); return pts.length ? `<polyline points="${pts.map(q => q.join(",")).join(" ")}" fill="none" style="stroke:${cor}" stroke-width="3" stroke-linejoin="round"/>` : ""; };
  let pontos = "";
  sr.forEach((x, i) => {
    const c = cx(i), temR = x.RA != null, yp = yl(x.PA), yr = temR ? yl(x.RA) : null;
    const perto = temR && Math.abs(yp - yr) < 16, pAcima = !temR || x.PA >= x.RA;
    const rot = (v, yy, cor, acima, dx) => `<text x="${c + dx}" y="${acima ? yy - 9 : yy + 17}" text-anchor="${dx < 0 ? "end" : dx > 0 ? "start" : "middle"}" class="gs gl" style="fill:${cor}">${pctG(v)}</text>`;
    pontos += `<circle cx="${c}" cy="${yp}" r="4.5" style="fill:${COR_PROG_AC}" stroke="var(--surface, #fff)" stroke-width="1.5"><title>PREV. acumulado ${pctG(x.PA)}</title></circle>`;
    if (temR) pontos += `<circle cx="${c}" cy="${yr}" r="4.5" style="fill:${COR_REAL_AC}" stroke="var(--surface, #fff)" stroke-width="1.5"><title>REAL acumulado ${pctG(x.RA)}</title></circle>`;
    if (perto) pontos += rot(x.PA, Math.min(yp, yr), COR_PROG_AC, true, -4) + rot(x.RA, Math.min(yp, yr), COR_REAL_AC, true, 4);
    else { pontos += rot(x.PA, yp, COR_PROG_AC, pAcima, 0); if (temR) pontos += rot(x.RA, yr, COR_REAL_AC, !pAcima, 0); }
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="grafico" role="img" aria-label="Curva da semana ${esc(nome)}">${g}${barras}${linha("PA", COR_PROG_AC)}${linha("RA", COR_REAL_AC)}${pontos}</svg>
    <div class="legenda"><span><i style="background:${COR_PROG}"></i>PREV. diário</span><span><i style="background:${COR_REAL}"></i>REAL diário</span><span><i style="background:${COR_PROG_AC};height:3px"></i>PREV. acumulado</span><span><i style="background:${COR_REAL_AC};height:3px"></i>REAL acumulado</span></div>`;
}

function tabelaResumos(p, linhas, dias, niveis = [1, 2, 3]) {
  const res = linhas.filter(l => l.t === "r" && niveis.includes(l.nivel));
  if (!res.length) return `<div class="mudo">Esta programação não tem tarefas resumo.</div>`;
  return `<table><thead><tr><th>Frente / equipe</th><th class="n">Atividades</th><th class="n">PPC</th><th class="n">IPC</th><th style="min-width:160px">Realizado × programado</th></tr></thead><tbody>
    ${res.map(r => { const i = indicadores(r.filhos, dias, dias.length > 1 ? SEMANA_TODA : dias); return `<tr class="nv${r.nivel}"><td style="padding-left:${10 + 16 * (r.nivel - 1)}px">${r.nivel === 3 ? "" : "<b>"}${esc(r.titulo)}${r.nivel === 3 ? "" : "</b>"}</td>
      <td class="n">${i.cumpridas}/${i.programadas}</td><td class="n ${classe(i.ppc)}">${pct(i.ppc)}</td><td class="n ${classe(i.ipc)}">${pct(i.ipc)}</td>
      <td><div class="barra"><i style="width:${Math.min(100, (i.ipc || 0) * 100)}%"></i></div></td></tr>`; }).join("")}</tbody></table>`;
}
function classe(v) { return !isFinite(v) ? "" : v >= 0.85 ? "bom" : v >= 0.6 ? "medio" : "ruim"; }

/**
 * Painel Prog. x Real no Dashboard, no layout pedido pelo MARLON (imagem de 14/11/2026): cabeçalho com a semana, quatro
 * cartões gerais, um bloco por disciplina (anel, barras por tipo com ícone, resumo e situação), insights, evolução e
 * objetivo da semana. Mesmas regras do Prog. x Real (tipos escolhidos no resumo, disciplinas ocultas).
 */
const PPR_IC = {
  barras: '<path d="M4 20V10h3v10H4zm6 0V4h3v16h-3zm6 0v-7h3v7h-3z"/>',
  raio: '<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/>',
  engr: '<path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.5 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1L11 21h4l.4-2.9a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5L19.4 13zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>',
  chave: '<path d="M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/>',
  tijolo: '<path d="M3 5h18v4H3zm0 5h8v4H3zm10 0h8v4h-8zM3 15h18v4H3z"/>',
  escudo: '<path d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3zm-1.2 14.2-3.5-3.5 1.4-1.4 2.1 2.1 4.8-4.8 1.4 1.4-6.2 6.2z"/>',
  alerta: '<path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/>',
  cal: '<path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14v11zM7 11h5v5H7z"/>',
  ok: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15-5-5 1.4-1.4L10 14.2l7.6-7.6L19 8l-9 9z"/>',
  alvo: '<path d="M12 2a10 10 0 1 0 10 10h-2a8 8 0 1 1-8-8V2zm0 4a6 6 0 1 0 6 6h-2a4 4 0 1 1-4-4V6zm0 4a2 2 0 1 0 2 2h-2v-2zm7-8-3 3v2.6l-4 4 1.4 1.4 4-4H20l3-3h-3V2z"/>',
  luz: '<path d="M9 21h6v-1H9v1zm3-19a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  bobina: '<path d="M12 3C7 3 3 4.8 3 7v10c0 2.2 4 4 9 4s9-1.8 9-4V7c0-2.2-4-4-9-4zm0 2c4.4 0 7 1.4 7 2s-2.6 2-7 2-7-1.4-7-2 2.6-2 7-2zm0 14c-4.4 0-7-1.4-7-2v-1.8c1.6.9 4.2 1.4 7 1.4s5.4-.5 7-1.4V17c0 .6-2.6 2-7 2zm0-4.4c-4.4 0-7-1.4-7-2v-1.8c1.6.9 4.2 1.4 7 1.4s5.4-.5 7-1.4v1.8c0 .6-2.6 2-7 2z"/>',
  plugue: '<path d="M16 7V3h-2v4h-4V3H8v4H6v6l3.5 3.5V21h5v-4.5L18 13V7h-2z"/>',
  tubo: '<path d="M2 9h6V7h8v2h6v6h-6v2H8v-2H2V9zm2 2v2h4v-2H4zm6-2v6h4V9h-4zm6 2v2h4v-2h-4z"/>',
  painel: '<path d="M4 3h16v18H4V3zm2 2v14h12V5H6zm2 2h3v3H8V7zm5 0h3v3h-3V7zm-5 5h8v2H8v-2zm0 4h8v2H8v-2z"/>',
  guindaste: '<path d="M3 21v-2h2V5l14-2v2l-6 1v2h2v3h-2l1 4h-4l1-4H9V7L7 7.3V19h2v2H3zM18 8v8a2 2 0 1 1-2 2h2V8z"/>',
  mais: '<path d="M4 4h16v16H4z" opacity=".25"/><path d="M11 7h2v4h4v2h-4v4h-2v-4H7v-2h4z"/>'
};
const pprIc = (k, cls = "") => `<svg class="ppr-i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PPR_IC[k] || PPR_IC.mais}</svg>`;
function pprIcDisc(d) { d = normItem(d); return /ELETR/.test(d) ? ["raio", "#FFC400"] : /TUBUL/.test(d) ? ["chave", "#7FE3E3"] : /CIVIL|TAPAM/.test(d) ? ["tijolo", "#FFD08A"] : ["engr", "#FFFFFF"]; }
function pprIcTipo(t) { t = normItem(t);
  return /CABO/.test(t) && /LIGA|CONEX|TERMIN/.test(t) ? "plugue" : /CABO|LANC/.test(t) ? "bobina" : /ELETRODUTO|ELETROCALHA|TUBING|MANGUEIRA|TUBO|TUBUL|SOLDA|SPOOL/.test(t) ? "tubo"
    : /PAINE|QUADRO|INSTRUM/.test(t) ? "painel" : /EQUIP|POSICION|MONT|ICAMENTO|PRE-?MONT/.test(t) ? "guindaste" : /ESTRUT|CALD/.test(t) ? "engr" : "barras"; }
function semanaDash(delta) {
  const l = semanasOrdenadas(), p = programacaoAtual(), i = l.findIndex(x => x.id === p?.id), n = l[i + delta];
  if (n) { estado.semana = n.id; estado.dia = null; desenhar(); }
}
/** Botão Agrupar do painel: troca os blocos por disciplina por um gráfico geral empilhado (lembrado neste navegador). */
function pprAgrupado() { try { return localStorage.getItem("vertice_ppr_agrupar") === "1"; } catch { return false; } }
function pprAgrupar() { try { localStorage.setItem("vertice_ppr_agrupar", pprAgrupado() ? "0" : "1"); } catch {} desenhar(); }
function painelProgReal(p, linhas, dia) {
  const n = v => Number(v) || 0, nomeD = s => String(s || "").trim().toUpperCase() || "SEM DISCIPLINA";
  const iso = d => addDias(p.inicio, d), ontem = addDias(hoje(), -1);
  const limAtraso = Math.min(dia, Math.max(-1, ...[0, 1, 2, 3, 4, 5, 6].filter(d => iso(d) <= ontem))); // atraso só até ontem
  const discs = new Map(), atvs = [];
  for (const a of linhas.filter(l => l.t === "a")) {
    const d = nomeD(a.disciplina); if (discOculta(d)) continue;
    const cad = tipoUndCadastrados(a.tipo, a.und);
    const tipo = String(cad.tipo || "").trim().toUpperCase() || "SEM TIPO", escolha = tiposNoResumo(d);
    if (escolha && !escolha(tipo)) continue;
    atvs.push(a);
    if (!discs.has(d)) discs.set(d, { nome: d, tipos: new Map(), unds: new Set() });
    const D = discs.get(d), und = cad.und, k = tipo + "|" + und;
    if (und) D.unds.add(und);
    const x = D.tipos.get(k) || { tipo, und, prog: [0, 0, 0, 0, 0, 0, 0], real: [0, 0, 0, 0, 0, 0, 0] };
    for (let i = 0; i < 7; i++) { x.prog[i] += n(a.prog?.[i]); x.real[i] += n(a.real?.[i]); }
    D.tipos.set(k, x);
  }
  const conta = arrs => { const t = { pd: 0, rd: 0, pa: 0, ra: 0, ps: 0, rs: 0, pl: 0, rl: 0, dPA: [0, 0, 0, 0, 0, 0, 0], dRA: [0, 0, 0, 0, 0, 0, 0] };
    arrs.forEach(x => { for (let i = 0; i < 7; i++) { const pv = x.prog[i], rv = x.real[i]; t.ps += pv; t.rs += rv; t.dPA[i] += pv; t.dRA[i] += rv;
      if (i === dia) { t.pd += pv; t.rd += rv; } if (i <= dia) { t.pa += pv; t.ra += rv; } if (i <= limAtraso) { t.pl += pv; t.rl += rv; } } });
    return t; };
  const lista = [...discs.values()].filter(D => [...D.tipos.values()].some(x => x.prog.some(v => v > 0) || x.real.some(v => v > 0)));
  if (!lista.length) return "";
  const pos = d => { const i = casaBloco(d); return i < 0 ? 999 : i; };
  lista.sort((a, b) => pos(a.nome) - pos(b.nome) || a.nome.localeCompare(b.nome, "pt-BR"));
  lista.forEach(D => { D.t = conta([...D.tipos.values()]); D.atr = [...D.tipos.values()].filter(x => { const c = conta([x]); return c.pl > 0 && c.rl < c.pl - 1e-9; }).length; });
  const G = conta(lista.flatMap(D => [...D.tipos.values()])), unds = new Set(lista.flatMap(D => [...D.unds]));
  const q = (v, u) => dec2(v) + (u && u.size === 1 ? " " + esc([...u][0]) : "");
  const qc = v => dec2(v);
  const fr = (a, b) => b > 0 ? a / b : NaN, nomeDia = `${DIAS[dia]} ${curta(iso(dia))}`, ppct = (v, c = 2) => isFinite(v) ? pct(v, c) : "—";
  const anel = (v, cor, tam, rot) => { const r = 42, c = 2 * Math.PI * r, f = isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
    return `<div class="ppr-anel-c"><svg class="ppr-anel" viewBox="0 0 104 104" width="${tam}" height="${tam}" role="img" aria-label="${ppct(v)}"><circle cx="52" cy="52" r="${r}" fill="none" stroke="var(--ppr-trilho)" stroke-width="9"/>
      <circle cx="52" cy="52" r="${r}" fill="none" stroke="${cor}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(f * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 52 52)"/>
      <text x="52" y="57.5" text-anchor="middle" class="ppr-anel-t" ${ppct(v).length > 6 ? 'style="font-size:14px"' : ""}>${ppct(v)}</text></svg>${rot ? `<small>${rot}</small>` : ""}</div>`; };
  const corPct = v => !isFinite(v) ? "var(--neutral)" : v >= 0.999 ? "var(--ppr-verde)" : v >= 0.85 ? "var(--ppr-azul)" : v >= 0.6 ? "var(--ppr-laranja)" : "var(--ppr-verm)";
  // ---- Cabeçalho com a semana
  const l = semanasOrdenadas(), iw = l.findIndex(x => x.id === p.id), agr = pprAgrupado();
  const cab = `<div class="ppr-head"><div class="ppr-hero">${pprIc("barras", "azul grande")}<div><h2>Prog. x Real</h2><span>Acompanhamento semanal por disciplina e tipo de atividade • dia ${nomeDia}</span></div></div>
    <div class="ppr-sem">${pprIc("cal", "azul")}<button class="ppr-seta" ${iw > 0 ? "" : "disabled"} onclick="semanaDash(-1)" title="Semana anterior">‹</button>
      <b>${String(p.semana || "").match(/\d+/) ? "Semana " + String(p.semana).match(/\d+/)[0] : esc(p.semana || "Semana")} • ${dataBR(p.inicio)} a ${dataBR(iso(6))}</b><button class="ppr-seta" ${iw >= 0 && iw < l.length - 1 ? "" : "disabled"} onclick="semanaDash(1)" title="Próxima semana">›</button></div>
    <button class="ppr-agr ${agr ? "on" : ""}" onclick="pprAgrupar()" aria-pressed="${agr}" title="${agr ? "Voltar a um bloco por disciplina" : "Empilhar todas as disciplinas num gráfico geral"}">${pprIc(agr ? "barras" : "painel")}<span>${agr ? "Desagrupar" : "Agrupar disciplinas"}</span></button></div>`;
  // ---- Cartões gerais
  const desv = fr(G.ra - G.pa, G.pa), noPrazo = !(G.ra < G.pa - 1e-9), conc = fr(G.rs, G.ps);
  const cg = `<div class="ppr-topo">
    <div class="ppr-kpi">${anel(fr(G.pa, G.ps), "var(--ppr-verde)", 92)}<div><div class="ppr-rot">Programação Geral</div><div class="ppr-num">${q(G.pa, unds)}</div><div class="ppr-det">Previsto: ${q(G.ps, unds)}</div></div></div>
    <div class="ppr-kpi">${anel(fr(G.ra, G.pa), "var(--ppr-azul)", 92)}<div><div class="ppr-rot">Realizado Geral</div><div class="ppr-num">${q(G.ra, unds)}</div><div class="ppr-det">Real: ${q(G.ra, unds)}</div></div></div>
    <div class="ppr-kpi"><div class="ppr-quad ${noPrazo ? "verde" : "verm"}">${pprIc(noPrazo ? "escudo" : "alerta")}</div><div><div class="ppr-rot">Desvio da Semana</div><div class="ppr-num">${isFinite(desv) ? pct(Math.abs(desv)) : "—"}</div><div class="ppr-det">${noPrazo ? "No prazo" : "Abaixo do programado"}</div></div></div>
    <div class="ppr-kpi"><div class="ppr-quad azul">${pprIc("cal")}</div><div style="flex:1;min-width:0"><div class="ppr-rot">Conclusão Acumulada</div><div class="ppr-num">${ppct(conc)}</div>
      <div class="ppr-bar"><i style="width:${Math.min(100, (conc || 0) * 100)}%"></i></div></div></div></div>`;
  // ---- Bloco de cada disciplina
  const blocos = lista.map(D => {
    const t = D.t, u = D.unds, rs = fr(t.ra, t.pa), [icD, corIc] = pprIcDisc(D.nome), equip = /EQUIP/.test(normItem(D.nome));
    const tipos = [...D.tipos.values()].map(x => ({ ...x, c: conta([x]) })).filter(x => x.c.ps > 0 || x.c.rs > 0).sort((a, b) => b.c.pa - a.c.pa || a.tipo.localeCompare(b.tipo, "pt-BR"));
    const mx = Math.max(1e-9, ...tipos.map(x => Math.max(x.c.pa, x.c.ra)));
    const barras = tipos.map(x => { const ok = x.c.ra >= x.c.pa - 1e-9, corR = ok ? "var(--ppr-verde)" : "var(--ppr-laranja)";
      return `<div class="ppr-col" title="${esc(x.tipo)}${x.und ? " (" + esc(x.und) + ")" : ""} • no dia ${nomeDia}: ${dec2(x.c.pd)} prog. / ${dec2(x.c.rd)} real">
        <div class="ppr-par"><div class="ppr-b"><small>${qc(x.c.pa)}</small><i style="height:${x.c.pa / mx * 100}%;background:var(--ppr-azul)"></i></div>
          <div class="ppr-b"><small>${qc(x.c.ra)}</small><i style="height:${x.c.ra / mx * 100}%;background:${corR}"></i></div></div>
        ${pprIc(pprIcTipo(x.tipo), "tipo")}<div class="ppr-nome">${esc(x.tipo)}</div></div>`; }).join("");
    const linha = (ic, rot, v, cls = "") => `<div class="ppr-li">${pprIc(ic, cls)}<span>${rot}</span><b>${v}</b></div>`;
    return `<section class="ppr-disc">
      <div class="ppr-cab">${pprIc(icD, "cab")}<b style="--ic:${corIc}">${esc(tituloDisc(D.nome))}</b><span class="ppr-chip">Tipo: Execução</span></div>
      <div class="ppr-corpo">
        <div class="ppr-esq">${anel(rs, corPct(rs), 112, "Realizado até " + nomeDia)}<div class="ppr-leg">
          <div><i style="background:var(--ppr-azul)"></i><span>Programado<b>${q(t.pa, u)}</b></span></div>
          <div><i style="background:${rs >= 0.999 ? "var(--ppr-verde)" : "var(--ppr-laranja)"}"></i><span>Realizado<b>${q(t.ra, u)}</b></span></div>
          ${D.atr ? `<div><i style="background:var(--ppr-verm)"></i><span>Atrasados<b>${D.atr}</b></span></div>` : `<div><i style="background:var(--ppr-laranja)"></i><span>Desvio<b>${q(t.ra - t.pa, u)}</b></span></div>`}</div></div>
        <div class="ppr-graf"><div class="ppr-graf-cab"><b>${equip ? "Por Equipamento" : "Por Tipo de Atividade"}</b><span class="ppr-lg"><i style="background:var(--ppr-azul)"></i>Previsto<i style="background:var(--ppr-verde)"></i>Realizado</span></div>
          <div class="ppr-cols">${barras}</div></div>
        <div class="ppr-res"><b class="ppr-res-t">Resumo ${esc(tituloDisc(D.nome))}</b>
          ${linha("ok", "Programação", q(t.pa, u), "verde")}${linha("ok", "Realizado", q(t.ra, u), "verde")}
          <div class="ppr-li dia"><span>No dia ${nomeDia}</span><b>${dec2(t.rd)} / ${dec2(t.pd)}</b></div>
          <div class="ppr-st ${D.atr ? "verm" : "verde"}">${D.atr ? `${pprIc("alerta")} Atrasados: ${D.atr}` : `${pprIc("ok")} Em conformidade`}</div></div></div></section>`;
  }).join("");
  // ---- Agrupado: um gráfico geral com as disciplinas empilhadas (programado e realizado de cada dia)
  const geral = !agr ? "" : (() => {
    const cor = i => `var(--ppr-s${i % 8 + 1})`, rsG = fr(G.ra, G.pa);
    const dd = [0, 1, 2, 3, 4, 5, 6].filter(d => d < 6 || G.dPA[6] > 0 || G.dRA[6] > 0);
    // Cada disciplina pesa igual (unidades diferentes não se somam): valor do dia ÷ programado da semana da disciplina ÷ nº de disciplinas.
    const nD = Math.max(1, lista.filter(D => D.t.ps > 0).length), pc = (D, campo, d) => D.t.ps > 0 ? D.t[campo][d] / D.t.ps / nD : 0;
    const tot = (campo, d) => lista.reduce((s, D) => s + pc(D, campo, d), 0);
    const W = 720, H = 290, x0 = 10, x1 = W - 6, y0 = 250, y1 = 22, gw = (x1 - x0) / dd.length, bw = Math.min(46, gw * .5);
    const topo = Math.max(1e-9, ...dd.map(d => Math.max(tot("dPA", d), tot("dRA", d))));
    const passo = [0.02, 0.05, 0.1, 0.2, 0.25].find(s => topo / s <= 5) || 0.25, mxv = Math.ceil(topo / passo) * passo;
    const ys = v => y0 - v / mxv * (y0 - y1), f = v => v.toFixed(1);
    // Realizado empilhado por disciplina (2px de folga entre as cores, topo arredondado) e o programado do dia como contorno tracejado.
    const barra = (d, xb) => { let acc = 0; const segs = [];
      lista.forEach((D, i) => { const v = pc(D, "dRA", d); if (!(v > 0)) return; const yA = ys(acc), yB = ys(acc += v), h = yA - yB;
        if (h >= 0.5) segs.push(`<rect x="${f(xb)}" y="${f(yB)}" width="${f(bw)}" height="${f(Math.max(0.5, h - (segs.length ? 0 : 0)))}" fill="${cor(i)}" stroke="var(--ppr-cart)" stroke-width="2" paint-order="stroke"><title>${esc(tituloDisc(D.nome))} • ${DIAS[d]}: ${q(D.t.dRA[d], D.unds)} realizado de ${q(D.t.dPA[d], D.unds)} programado</title></rect>`); });
      const tp = tot("dPA", d), tr = tot("dRA", d);
      return `<clipPath id="pprc${d}"><rect x="${f(xb)}" y="${y1 - 4}" width="${f(bw)}" height="${y0 - y1 + 8}" rx="4"/><rect x="${f(xb)}" y="${y0 - 8}" width="${f(bw)}" height="8"/></clipPath>
        <g clip-path="url(#pprc${d})">${segs.join("")}</g>
        ${tp > 0 ? `<rect x="${f(xb - 3)}" y="${f(ys(tp))}" width="${f(bw + 6)}" height="${f(y0 - ys(tp))}" rx="5" fill="none" stroke="var(--text)" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="4 3"><title>${DIAS[d]}: programado ${pct(tp, 1)} da semana</title></rect>` : ""}
        ${tp > 0 ? `<text x="${f(xb + bw / 2)}" y="${f(Math.min(ys(tp), ys(tr)) - 7)}" text-anchor="middle" class="ppr-ax leve">${pct(tp, 1)}</text>` : ""}
        ${tr > 0 ? (y0 - ys(tr) >= 20
          ? `<text x="${f(xb + bw / 2)}" y="${f(Math.min(y0 - 6, ys(tr) + 15))}" text-anchor="middle" class="ppr-ax forte" fill="#FFFFFF" style="fill:#FFFFFF">${pct(tr, 1)}</text>`
          : `<text x="${f(xb + bw / 2)}" y="${f(ys(tr) - 4)}" text-anchor="middle" class="ppr-ax forte">${pct(tr, 1)}</text>`) : ""}`; };
    const svg = `<svg viewBox="0 0 ${W} ${H}" class="ppr-pilha" role="img" aria-label="Realizado por dia, empilhado por disciplina, com o programado tracejado">
      ${Array.from({ length: Math.round(mxv / passo) + 1 }, (_, k) => k * passo).map(v => `<line x1="${x0}" x2="${x1}" y1="${f(ys(v))}" y2="${f(ys(v))}" stroke="currentColor" opacity="${v ? .08 : .35}"/>`).join("")}
      ${dd.map((d, j) => { const xc = x0 + gw * j + gw / 2;
        return `${barra(d, xc - bw / 2)}<text x="${f(xc)}" y="${y0 + 22}" text-anchor="middle" class="ppr-ax ${d === dia ? "forte" : "leve"}">${DIAS[d]} ${curta(iso(d))}</text>
          ${d === dia ? `<line x1="${f(xc - 14)}" x2="${f(xc + 14)}" y1="${y0 + 29}" y2="${y0 + 29}" stroke="var(--ppr-azul)" stroke-width="2.5" stroke-linecap="round"/>` : ""}`; }).join("")}</svg>`;
    const leg = lista.map((D, i) => `<span><i style="background:${cor(i)}"></i>${esc(tituloDisc(D.nome))}</span>`).join("");
    const linhasD = lista.map((D, i) => { const v = fr(D.t.ra, D.t.pa);
      return `<div class="ppr-gd"><i style="background:${cor(i)}"></i><div class="ppr-gd-c"><div class="ppr-gd-n">${esc(tituloDisc(D.nome))}</div>
        <div class="ppr-of-b"><i style="width:${Math.min(100, (v || 0) * 100)}%;background:${corPct(v)}"></i></div><small>${q(D.t.ra, D.unds)} de ${q(D.t.pa, D.unds)}</small></div>
        <b style="color:${corPct(v)}">${ppct(v, 0)}</b></div>`; }).join("");
    return `<section class="ppr-disc ppr-geral">
      <div class="ppr-cab">${pprIc("barras", "cab")}<b style="--ic:#FFFFFF">Geral da obra</b></div>
      <div class="ppr-corpo">
        <div class="ppr-esq">${anel(rsG, corPct(rsG), 112, "Realizado até " + nomeDia)}<div class="ppr-leg">
          <div><i style="background:var(--ppr-azul)"></i><span>Programado<b>${q(G.pa, unds)}</b></span></div>
          <div><i style="background:${rsG >= 0.999 ? "var(--ppr-verde)" : "var(--ppr-laranja)"}"></i><span>Realizado<b>${q(G.ra, unds)}</b></span></div>
          <div><i style="background:var(--ppr-verm)"></i><span>Itens atrasados<b>${lista.reduce((s, D) => s + D.atr, 0)}</b></span></div></div></div>
        <div class="ppr-graf"><div class="ppr-graf-cab"><div><b>Realizado por dia</b><div class="ppr-sub">% da semana, cada disciplina com o mesmo peso</div></div><span class="ppr-lg ppr-lg-d">${leg}<span><i class="trac"></i>Programado</span></span></div><div class="ppr-pilha-w">${svg}</div></div>
        <div class="ppr-res"><b class="ppr-res-t">Até ${nomeDia}</b>${linhasD}</div></div></section>`; })();
  // Principais Ofensores saiu daqui (pedido do MARLON, 24/11/2026): virou o cartão de pendências na largura toda (cartaoOfensoresPend).
  // "Principais Insights" retirado do sistema (pedido do MARLON, 02/12/2026).
  const baixo = "";
  return `<div class="ppr">${cab}${agr ? geral : `<div class="ppr-discs">${blocos}</div>`}${baixo}</div>`;
}
/** "ELÉTRICA" → "Elétrica"; mantém siglas e o que vem depois de "|". */
function tituloDisc(s) { return String(s || "").toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(Hh|Cts?|Tr)\b/g, x => x.toUpperCase()).replace(/ (E|De|Da|Do|Das|Dos) /g, x => x.toLowerCase()); }
function kpisProg(p, linhas, dia) {
  const ativ = linhas.filter(l => l.t === "a");
  const sem = indicadores(ativ, diasValidos(p, null), SEMANA_TODA), d = indicadores(ativ, [dia]);
  const nomeDia = `${DIAS[dia]} ${curta(addDias(p.inicio, dia))}`, q = v => dec2(v);
  return cartaoInd("PPC da semana", sem.ppc, sem.programadas ? `${sem.cumpridas} de ${sem.programadas} atividades cumpridas${typeof verPPC === "function" ? ` • <button class="link" onclick="verPPC()">ver</button>` : ""}` : "nada no PPC", true)
    + cartaoInd("IPC da semana", sem.ipc, sem.prog ? `${q(sem.real)} de ${q(sem.prog)} realizados até hoje` : "nada programado", true)
    + cartaoInd(`PPC do dia • ${nomeDia}`, d.ppc, d.programadas ? `${d.cumpridas} de ${d.programadas} atividades cumpridas` : "nada no PPC do dia")
    + cartaoInd(`IPC do dia • ${nomeDia}`, d.ipc, d.prog ? `${q(d.real)} de ${q(d.prog)} realizados` : "nada programado no dia");
}
/**
 * Cartão único de indicador (PPC/IPC), usado no topo do Dashboard, nas curvas por disciplina e no modo apresentação:
 * rótulo pequeno, valor grande na cor da faixa e uma linha de detalhe (padronização pedida pelo MARLON em 14/11/2026).
 */
function cartaoInd(rot, v, det, principal = false) {
  return `<div class="cartao kpi ind ${principal ? "principal" : ""}"><div class="ind-rot">${rot}</div><div class="v ${isFinite(v) ? classe(v) : "vazia"}">${isFinite(v) ? pct(v) : "—"}</div><div class="r">${det}</div></div>`;
}

function abaPainel() {
  const p = programacaoAtual();
  if (!p) return semProgramacao();
  if (estado.dia == null || estado.diaSemana !== p.id) { estado.dia = diaPadrao(p); estado.diaSemana = p.id; }
  const linhas = filtrarLinhas(p), dia = estado.dia;
  return `<div class="cartao"><div class="filtros">${seletorSemana()}
      <label>Dia<select onchange="estado.dia=Number(this.value);desenhar()">${DIAS.map((d, i) => `<option value="${i}" ${i === dia ? "selected" : ""}>${d} ${curta(addDias(p.inicio, i))}</option>`).join("")}</select></label>
      <span class="espaco" style="flex:1"></span>${botaoApresProg()}</div>
    <div class="kpis">${kpisProg(p, linhas, dia)}</div>
    <details class="ind-como"><summary>Como o PPC e o IPC são calculados</summary>PPC = atividades cumpridas (realizado ≥ programado da semana) ÷ atividades programadas, sem HH, andaime e atividades extras. IPC = realizado ÷ programado, somando as quantidades, como nas linhas P/R da planilha.</details></div>
    <div class="cartao" style="margin-top:14px"><h3 style="margin-top:0">Programado × realizado por dia</h3>${graficoDias(p, linhas)}</div>
    <div class="cartao" style="margin-top:14px"><h3 style="margin-top:0">Resumo da programação (semana até hoje)</h3><div class="tabela">${tabelaResumos(p, linhas, diasValidos(p, null))}</div></div>
    <div class="cartao" style="margin-top:14px"><h3 style="margin-top:0">Atividades do dia ${DIAS[dia]} ${curta(addDias(p.inicio, dia))}</h3>${listaDia(linhas, dia)}</div>`;
}

function listaDia(linhas, dia) {
  const l = linhas.filter(a => a.t === "a" && (Number(a.prog[dia]) || 0) > 0);
  if (!l.length) return `<div class="mudo">Nada programado neste dia.</div>`;
  return `<div class="tabela"><table><thead><tr><th>Atividade</th><th>Encarregado</th><th class="n">Prog.</th><th class="n">Real</th><th>Situação</th></tr></thead><tbody>
    ${l.map(a => { const pv = Number(a.prog[dia]) || 0, rv = Number(a.real[dia]) || 0, ok = rv >= pv - 1e-9;
      return `<tr><td>${esc(a.atividade)}<div class="mudo">${esc([a.desenho, a.ativo].filter(Boolean).join(" · "))}</div></td><td>${esc(a.encarregado)}</td>
      <td class="n">${num(pv, 2)} ${esc(a.und)}</td><td class="n">${num(rv, 2)}</td><td><span class="etiqueta ${ok ? "ok" : rv > 0 ? "parcial" : "nao"}">${ok ? "Cumprida" : rv > 0 ? "Parcial" : "Não executada"}</span></td></tr>`; }).join("")}</tbody></table></div>`;
}

// ------------------------------------------------------------------ Modo apresentação (reunião diária com o cliente)
function abrirApresentacao() {
  // Desde 15/12/2026 o modo apresentação é a reunião FMDS em lâminas (fmds.js), que abre pela Segurança.
  if (typeof abrirFMDS === "function") return abrirFMDS();
  const p = programacaoAtual(); if (!p) return;
  if (estado.dia == null) estado.dia = diaPadrao(p);
  document.body.classList.add("apresentando");
  desenharApresentacao();
  document.documentElement.requestFullscreen?.().catch(() => {});
}
function fecharApresentacao() {
  document.body.classList.remove("apresentando");
  document.getElementById("apresentacao").innerHTML = "";
  if (document.fullscreenElement) document.exitFullscreen?.();
}
function mudarDia(passo) { estado.dia = Math.min(6, Math.max(0, estado.dia + passo)); desenhar(); }
document.addEventListener("keydown", e => {
  if (!document.body.classList.contains("apresentando")) return;
  if (e.key === "ArrowRight") mudarDia(1);
  if (e.key === "ArrowLeft") mudarDia(-1);
  if (e.key === "Escape") fecharApresentacao();
});

/** Modo apresentação = tudo o que está no Dashboard, em tela cheia (pedido do MARLON, 16/11/2026). */
function desenharApresentacao() {
  const p = programacaoAtual(); if (!p) return fecharApresentacao();
  const dia = estado.dia, corpo = telaDashboard().html;
  document.getElementById("apresentacao").innerHTML = `
    <div class="ap-topo"><div><div class="ap-titulo">Avanço da programação • ${esc(p.semana.replace("_", " "))}</div>
      <div class="ap-sub">${DIAS[dia]} ${dataBR(addDias(p.inicio, dia))} • semana de ${dataBR(p.inicio)} a ${dataBR(addDias(p.inicio, 6))}</div></div>
      <div class="ap-botoes"><button onclick="mudarDia(-1)">◀ Dia anterior</button><button onclick="mudarDia(1)">Próximo dia ▶</button><button onclick="window.print()">Imprimir / PDF</button><button onclick="fecharApresentacao()">Fechar</button></div></div>
    <div class="ap-corpo" style="margin-top:16px">${corpo}</div>`;
}

/**
 * Principais Ofensores (pedido do MARLON, 24/11/2026): na largura toda do Dashboard, com as pendências lançadas na Semanal
 * (uma por dia com pendência). Mostra por completo a disciplina, a data da pendência, a atividade e a pendência, com filtro por data.
 */
function cartaoOfensoresPend(p, linhas) {
  const todas = pendenciasParaPareto(p, linhas), iso = d => addDias(p.inicio, d);
  const datas = [...new Set(todas.map(x => x.dia))].sort((a, b) => a - b);
  if (estado.ofData != null && estado.ofData !== "" && !datas.includes(Number(estado.ofData))) estado.ofData = "";
  const fd = estado.ofData == null ? "" : String(estado.ofData);
  const pos = d => { const i = casaBloco(d); return i < 0 ? 999 : i; }, nomeD = s => String(s || "").trim().toUpperCase() || "SEM DISCIPLINA";
  const lista = todas.filter(x => fd === "" || x.dia === Number(fd))
    .sort((a, b) => a.dia - b.dia || pos(nomeD(a.a.disciplina)) - pos(nomeD(b.a.disciplina)) || String(a.a.atividade || "").localeCompare(String(b.a.atividade || ""), "pt-BR"));
  const sel = `<label>Data da pendência<select onchange="estado.ofData=this.value;desenhar()"><option value="">Todas as datas</option>${datas.map(d => `<option value="${d}" ${String(d) === fd ? "selected" : ""}>${DIAS[d]} ${dataBR(iso(d))}</option>`).join("")}</select></label>`;
  const corSt = s => (COR_ST_PEND.find(([n]) => n === s) || [, "#808080"])[1];
  const linhasT = lista.map((x, k) => {
    const tag = x.causa && x.causa !== SEM_CAUSA && typeof corCausa === "function" ? `<span class="tag-causa" style="background:${corCausa(x.causa)}">${esc(x.causa)}</span> ` : "";
    const trat = [x.resp, x.data ? dataBR(x.data) : ""].filter(Boolean).map(esc).join(" • ");
    return `<tr class="of-linha" onclick="dialogoPendenciaOfensor(${k})" title="Clique para editar a pendência"><td class="of-n">${k + 1}</td><td>${esc(tituloDisc(nomeD(x.a.disciplina)))}</td><td class="of-d">${DIAS[x.dia]} ${dataBR(iso(x.dia))}</td>
      <td class="of-txt">${esc(x.a.atividade || x.a.tipo || "Atividade")}</td><td class="of-txt">${tag}${esc(x.texto || "")}</td>
      <td><span class="of-st" style="background:${corSt(x.st)}">${esc(x.st.charAt(0) + x.st.slice(1).toLowerCase())}</span>${trat ? `<div class="mudo">${trat}</div>` : ""}</td></tr>`; }).join("");
  estado.ofLista = lista.map(x => ({ id: x.a.id, atividade: x.a.atividade, dia: x.dia, t: (pendDoDia(x.a, x.dia, iso(x.dia)) || {}).t || "", causa: x.causa !== SEM_CAUSA ? x.causa : "", sem: p.id }));
  // Ocultar / exibir o quadro (pedido do MARLON, 25/11/2026); a escolha fica guardada neste aparelho.
  let aberto = true; try { aberto = localStorage.getItem("vertice_ofensores") !== "0"; } catch (e) {}
  const bt = document.body.classList.contains("apresentando") ? "" : `<button type="button" class="of-alternar" onclick="alternarOfensores()">${aberto ? "▲ Ocultar" : "▼ Exibir"}</button>`;
  const cab = `<div class="ppr-card-cab escuro">${pprIc("alerta", "laranja")}<b>Principais Ofensores</b><span class="ppr-of-n">${lista.length} pendência${lista.length === 1 ? "" : "s"}</span>${bt}</div>`;
  if (!aberto) return `<div class="ppr of-ppr"><section class="ppr-card of-card">${cab}</section></div>`;
  return `<div class="ppr of-ppr"><section class="ppr-card of-card">${cab}
    <div class="filtros of-filtros"><span class="cap" style="flex:1;margin:0">Pendências lançadas na Semanal, uma por dia de cada atividade.</span>${sel}</div>
    ${lista.length ? `<div class="of-rolagem"><table class="of-tab"><thead><tr><th>#</th><th>Disciplina</th><th>Data</th><th>Atividade</th><th>Pendência</th><th>Status / tratativa</th></tr></thead><tbody>${linhasT}</tbody></table></div>`
      : `<div class="ppr-ins">${pprIc("ok", "verde")}<span>Nenhuma pendência ${fd === "" ? "nesta semana" : "nesta data"}.</span></div>`}</section></div>`;
}
/** Botão "▲ Ocultar / ▼ Exibir" no cabeçalho azul dos quadros do Dashboard (some no modo apresentação). */
function quadroAberto(chave) { try { return localStorage.getItem(chave) !== "0"; } catch (e) { return true; } }
function botaoOcultarQuadro(chave, aberto) {
  return document.body.classList.contains("apresentando") ? "" : `<button type="button" class="of-alternar" onclick="alternarQuadro('${chave}')">${aberto ? "▲ Ocultar" : "▼ Exibir"}</button>`;
}
function alternarQuadro(chave) { try { localStorage.setItem(chave, quadroAberto(chave) ? "0" : "1"); } catch (e) {} desenhar(); }
/** Clique numa linha do Principais Ofensores (pedido do MARLON, 26/11/2026): abre a mesma janela da pendência do dia
 * da Semanal para melhorar o texto, a causa, o responsável e o status. Grava na semana, igual à Semanal. */
function dialogoPendenciaOfensor(k) {
  const x = (estado.ofLista || [])[k]; if (!x) return;
  if (estado.semana !== x.sem) estado.semana = x.sem;
  const P = semanaDeTrabalho(); if (!P || P.id !== x.sem) return aviso("Abra a semana desta pendência para editar.");
  const cands = P.linhas.map((l, i) => ({ l, i })).filter(({ l }) => l.t === "a" && l.id === x.id);
  const alvo = cands.find(({ l }) => ((pendDoDia(l, x.dia, addDias(P.inicio, x.dia)) || {}).t || "") === x.t) || cands.find(({ l }) => l.atividade === x.atividade) || cands[0];
  if (!alvo) return aviso("Esta atividade não está mais na programação da semana.");
  dialogoPendenciaDia(alvo.i, x.dia, x.causa); // a causa mostrada no quadro já vem marcada
}
function alternarOfensores() {
  try { localStorage.setItem("vertice_ofensores", localStorage.getItem("vertice_ofensores") === "0" ? "1" : "0"); } catch (e) {}
  desenhar();
}
/** Resumo Prog. x Real (a tabela por disciplina e tipo) dentro do Dashboard, com botão para ocultar e exibir (pedido do MARLON, 24/11/2026). */
function cartaoResumoPR() {
  const P = semanaDeTrabalho(); if (!P || !Array.isArray(P.linhas)) return "";
  // Mesmo cabeçalho azul e botão "▲ Ocultar" do Principais Ofensores (pedido do MARLON, 26/11/2026).
  const aberto = quadroAberto("vertice_resumo_pr"), apres = document.body.classList.contains("apresentando");
  const cab = `<div class="ppr-card-cab escuro">${pprIc("barras", "azul")}<b>Resumo Prog. x Real</b>${botaoOcultarQuadro("vertice_resumo_pr", aberto)}</div>`;
  if (!aberto) return `<div class="ppr of-ppr resumo-pr"><section class="ppr-card of-card">${cab}</section></div>`;
  return `<div class="ppr of-ppr resumo-pr"><section class="ppr-card of-card">${cab}
    ${apres ? "" : `<div class="filtros of-filtros"><span class="cap" style="flex:1;margin:0">Programado e realizado da semana por disciplina e tipo de atividade.</span><button class="bt-sec" onclick="pdfProgReal()" title="Abre a impressão: escolha Salvar como PDF">${ic("exportar")}Exportar PDF</button></div>`}
    <div class="pr-rolagem pr-dash of-rolagem">${tabelaProgReal(P)}</div></section></div>`;
}

// ------------------------------------------------------------------ Quadro de interferências (pedido do MARLON, 24/11/2026)
// Lê a ELEVAÇÃO (EL.), a FILA e o EIXO escritos nas colunas ATIVO e ATIVIDADE. Duas atividades estão no mesmo local quando
// as elevações batem (até 1 m de diferença) e, se as duas informam fila ou eixo, a fila e o eixo também batem. Sem
// elevação, precisam bater fila E eixo. Se estão no mesmo local no mesmo dia (PROG. > 0) e são de disciplinas diferentes,
// é um alerta de possível interferência entre as equipes. Da mesma disciplina não é alerta.
function localDaAtividade(a) {
  const txt = normItem(`${a.ativo || ""} ${a.atividade || ""}`);
  const el = txt.match(/\bEL(?:EV(?:ACAO)?)?\.?\s*[:=]?\s*\+?(\d{1,4}(?:[.,]\d{1,3})?)(?!\d)/);
  const eixo = txt.match(/\bEIXOS?\s*[:=]?\s*([A-Z]{0,2}\d{1,3}[A-Z]?|[A-Z]{1,2})\b/);
  const fila = txt.match(/\bFILAS?\s*[:=]?\s*([A-Z]{1,2}\d{0,3}|\d{1,3}[A-Z]?)\b/);
  const l = { el: el ? Number(el[1].replace(",", ".")) : null, eixo: eixo ? eixo[1] : "", fila: fila ? fila[1] : "" };
  return l.el != null || (l.eixo && l.fila) ? l : null;
}
function mesmoLocal(x, y) {
  if (x.eixo && y.eixo && x.eixo !== y.eixo) return false;
  if (x.fila && y.fila && x.fila !== y.fila) return false;
  if (x.el != null && y.el != null) return Math.abs(x.el - y.el) <= 1;
  return !!(x.eixo && y.eixo && x.fila && y.fila);
}
const textoLocal = l => [l.eixo && "Eixo " + l.eixo, l.fila && "Fila " + l.fila, l.el != null && "EL. " + l.el.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })].filter(Boolean).join(" • ");
/** Alertas da semana: [{ dia, discs, atvs:[{a, loc}] }], um por grupo de atividades no mesmo local e no mesmo dia. */
function interferenciasDaSemana(p, linhas) {
  const nomeD = s => String(s || "").trim().toUpperCase() || "SEM DISCIPLINA";
  const atvs = linhas.filter(l => l.t === "a").map(a => ({ a, loc: localDaAtividade(a), disc: nomeD(a.disciplina) })).filter(x => x.loc);
  const out = [];
  for (let d = 0; d < 7; d++) {
    const doDia = atvs.filter(x => (Number(x.a.prog?.[d]) || 0) > 0);
    const pai = doDia.map((_, i) => i), raiz = i => pai[i] === i ? i : (pai[i] = raiz(pai[i]));
    for (let i = 0; i < doDia.length; i++) for (let j = i + 1; j < doDia.length; j++)
      if (mesmoLocal(doDia[i].loc, doDia[j].loc)) pai[raiz(i)] = raiz(j);
    const grupos = new Map();
    doDia.forEach((x, i) => { const r = raiz(i); if (!grupos.has(r)) grupos.set(r, []); grupos.get(r).push(x); });
    for (const g of grupos.values()) {
      const discs = [...new Set(g.map(x => x.disc))];
      if (discs.length > 1) out.push({ dia: d, discs, atvs: g });
    }
  }
  return out;
}
function cartaoInterferencias(p, linhas) {
  const iso = d => addDias(p.inicio, d), pos = d => { const i = casaBloco(d); return i < 0 ? 999 : i; };
  const D = estado.dashDisc ? estado.dashDisc.toUpperCase() : "";
  let lista = interferenciasDaSemana(p, linhas).filter(x => !D || x.discs.includes(D));
  const dias = [...new Set(lista.map(x => x.dia))];
  if (estado.intDia != null && estado.intDia !== "" && !dias.includes(Number(estado.intDia))) estado.intDia = "";
  const fd = estado.intDia == null ? "" : String(estado.intDia);
  lista = lista.filter(x => fd === "" || x.dia === Number(fd));
  const sel = `<label>Data<select onchange="estado.intDia=this.value;desenhar()"><option value="">Todas as datas</option>${dias.map(d => `<option value="${d}" ${String(d) === fd ? "selected" : ""}>${DIAS[d]} ${dataBR(iso(d))}</option>`).join("")}</select></label>`;
  const nomes = l => { const s = l.map(tituloDisc); return s.length > 1 ? s.slice(0, -1).join(", ") + " e " + s[s.length - 1] : s[0]; };
  const blocos = lista.map(x => {
    const discs = x.discs.slice().sort((a, b) => pos(a) - pos(b));
    const atvs = x.atvs.slice().sort((a, b) => pos(a.disc) - pos(b.disc) || String(a.a.atividade || "").localeCompare(String(b.a.atividade || ""), "pt-BR"));
    return `<div class="int-alerta"><div class="int-tit">${pprIc("alerta", "laranja")}<span>No dia <b>${dataBR(iso(x.dia))}</b> teremos uma possível interferência entre as equipes das disciplinas <b>${esc(nomes(discs))}</b>.</span></div>
      <table class="of-tab"><thead><tr><th>Disciplina</th><th>Atividade</th><th>Ativo</th><th>Local</th><th>Encarregado</th><th style="text-align:right">PROG. do dia</th></tr></thead><tbody>
      ${atvs.map(y => `<tr><td>${esc(tituloDisc(y.disc))}</td><td class="of-txt">${esc(y.a.atividade || "")}</td><td>${esc(y.a.ativo || "")}</td><td class="of-d">${esc(textoLocal(y.loc))}</td><td>${esc(y.a.encarregado || "")}</td><td style="text-align:right">${dec2(Number(y.a.prog?.[x.dia]) || 0)} ${esc(y.a.und || "")}</td></tr>`).join("")}</tbody></table></div>`; }).join("");
  // Ocultar / exibir igual ao Principais Ofensores (pedido do MARLON, 26/11/2026); a escolha fica guardada neste aparelho.
  const aberto = quadroAberto("vertice_interf");
  const cab = `<div class="ppr-card-cab escuro">${pprIc("alerta", "laranja")}<b>Quadro de interferências</b><span class="ppr-of-n">${lista.length} alerta${lista.length === 1 ? "" : "s"}</span>${botaoOcultarQuadro("vertice_interf", aberto)}</div>`;
  if (!aberto) return `<div class="ppr of-ppr"><section class="ppr-card of-card">${cab}</section></div>`;
  return `<div class="ppr of-ppr"><section class="ppr-card of-card">${cab}
    <div class="filtros of-filtros"><span class="cap" style="flex:1;margin:0">Atividades de disciplinas diferentes programadas no mesmo dia e no mesmo local (elevação, fila e eixo lidos nas colunas ATIVO e ATIVIDADE). Atividades da mesma disciplina no mesmo local não geram alerta.</span>${sel}</div>
    ${lista.length ? `<div class="of-rolagem">${blocos}</div>` : `<div class="ppr-ins">${pprIc("ok", "verde")}<span>Nenhuma interferência entre disciplinas ${fd === "" ? "nesta semana" : "nesta data"}.</span></div>`}</section></div>`;
}
