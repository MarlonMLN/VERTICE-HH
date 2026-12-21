// ------------------------------------------------------------------ Importar a planilha de campo (como no tablet)
function escolherPlanilha() {
  fecharMenus();
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o leitor de Excel (sem internet?).");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xls,.csv";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellStyles: true });
      // Planilha com várias abas (SEM_44, SEM_45, SEM_46…): lista as que têm a programação e deixa escolher.
      const lidas = [];
      for (const nome of wb.SheetNames) {
        if (wb.Workbook?.Sheets?.find(x => x.name === nome)?.Hidden) continue;
        try { const l = lerPlanilhaCampo(XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: "" }), wb.Sheets[nome]); if (l.itens.some(x => x.t === "a")) lidas.push({ nome, l }); } catch (e) {}
      }
      if (!lidas.length) {
        // Planilha de estruturação (só a organização: resumos e atividades, sem PROG./REAL): reorganiza a semana.
        for (const nome of wb.SheetNames) {
          if (wb.Workbook?.Sheets?.find(x => x.name === nome)?.Hidden) continue;
          const e = lerEstruturacao(wb.Sheets[nome]);
          if (e && !ehGerente()) throw new Error("a planilha não está no modelo da programação (falta a coluna DISTRIB. com PROG./REAL). Baixe o modelo em Adicionar › Baixar modelo em branco.");
          if (e) return previaEstruturacao(e, f.name + " • aba " + nome, nome);
        }
        // Nenhuma aba com atividade: mostra o motivo de cada aba (antes só a primeira aparecia no aviso).
        const motivos = [];
        for (const nome of wb.SheetNames) {
          if (wb.Workbook?.Sheets?.find(x => x.name === nome)?.Hidden) continue;
          try { return previaImportacao(lerPlanilhaCampo(XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: "" }), wb.Sheets[nome]), f.name + " • aba " + nome); }
          catch (e) { motivos.push(nome); }
        }
        throw new Error(`Não achei o cabeçalho com as colunas ATIVIDADE e DISTRIB. (PROG./REAL) em nenhuma aba (${motivos.join(", ")}).`);
      }
      if (lidas.length === 1) return previaImportacao(lidas[0].l, f.name + " • aba " + lidas[0].nome);
      estado.abasLidas = lidas;
      const num = n => Number((n.match(/(\d+)\s*$/) || [])[1] || 0), pad = lidas.reduce((m, x, k) => num(x.nome) > num(lidas[m].nome) ? k : m, 0);
      dialogo("Escolher a aba", `<p style="margin-top:0">A planilha <b>${esc(f.name)}</b> tem ${lidas.length} abas com programação. Qual semana importar?</p>
        <label>Aba<select id="fAba">${lidas.map((x, k) => `<option value="${k}" ${k === pad ? "selected" : ""}>${esc(x.nome)} • ${x.l.inicio ? curta(x.l.inicio) + " a " + dataBR(addDias(x.l.inicio, 6)) : "sem data"} • ${x.l.itens.filter(i => i.t === "a").length} atividade(s)</option>`).join("")}</select></label>`, [
        { texto: "Cancelar" },
        { texto: "Continuar", classe: "primario", acao: () => { const x = estado.abasLidas[Number(val("fAba"))]; setTimeout(() => previaImportacao(x.l, f.name + " • aba " + x.nome), 0); } }
      ]);
    } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}

function dialogoColar() {
  fecharMenus();
  dialogo("Colar do Excel", `<p class="mudo" style="margin-top:0">No Excel, selecione as linhas <b>com o cabeçalho</b> (ID CRONOGRAMA … DISTRIB. e os dias), copie e cole aqui.</p>
    <textarea id="fColado" rows="10" style="width:100%;font-family:monospace;font-size:12px"></textarea>`, [
    { texto: "Cancelar" },
    { texto: "Ler", classe: "primario", acao: () => {
      const t = val("fColado"); if (!t.trim()) { aviso("Cole as linhas copiadas do Excel."); return false; }
      setTimeout(() => {
        try { previaImportacao(lerPlanilhaCampo(t.replace(/\r/g, "").split("\n").map(l => l.split("\t"))), "texto colado"); }
        catch (e) { aviso("Não foi possível ler: " + e.message); }
      }, 0);
    } }
  ]);
}

const normCab = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\./g, "").replace(/[^A-Z0-9 /]/g, " ").replace(/\s+/g, " ").trim();
function numCelula(v) { if (typeof v === "number") return v || null; return lerNumero(String(v).replace("%", "")); }
function isoDeData(v, ref) {
  if (typeof v === "number" && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + v * 864e5).toISOString().slice(0, 10);
  const t = String(v ?? "").trim(); if (!t) return null;
  let m = t.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (m) {
    const ano = Number(ref.slice(0, 4)), alvo = new Date(ref + "T12:00:00");
    return [ano - 1, ano, ano + 1].map(a => new Date(Date.UTC(a, m[2] - 1, m[1], 12))).sort((x, y) => Math.abs(x - alvo) - Math.abs(y - alvo))[0].toISOString().slice(0, 10);
  }
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
  return null;
}

/** Mesma leitura do tablet (domain/ImportacaoSemanal.kt): cabeçalho com ATIVIDADE e DISTRIB., linhas PROG./REAL e títulos P/R. */
/**
 * Linha do cabeçalho e a coluna DISTRIB. (PROG./REAL). Aceita as variações das planilhas de cada disciplina (pedido do
 * MARLON, 22/11/2026: a de Tubulação não lia): ATIVIDADES / DESCRIÇÃO DA ATIVIDADE, DISTRIBUIÇÃO / PROG/REAL, cabeçalho
 * em duas linhas (células mescladas), cabeçalho mais abaixo (capa grande) e coluna PROG./REAL sem título.
 */
const ehCabAtividade = c => /^(ATIVIDADES?|DESCRICAO( DA| DAS)?( ATIVIDADES?)?|DESCRICAO DO SERVICO|SERVICOS?)( .*)?$/.test(c) && !/^ATIVIDADES? (FORA|EXTRA)/.test(c);
const ehCabDistrib = c => /^DISTRIB/.test(c) || /^(PROG ?\/ ?REAL|P ?\/ ?R|PROG REAL|PREV ?\/ ?REAL)$/.test(c);
const ehValorProgReal = c => /^(PROG|REAL|P|R)$/.test(normCab(c).replace(/ .*/, ""));
function acharCabecalho(pl) {
  const lim = Math.min(pl.length, 200);
  for (let i = 0; i < lim; i++) {
    const l = pl[i] || [];
    // Cabeçalho em duas linhas (célula mesclada na vertical): junta com a de baixo onde esta está vazia.
    const prox = pl[i + 1] || [], tam = Math.max(l.length, prox.length);
    for (const cab of [l.map(normCab), Array.from({ length: tam }, (_, k) => normCab(l[k]) || normCab(prox[k]))]) {
      let kAtv = cab.findIndex(c => /^ATIVIDADES?$/.test(c)); if (kAtv < 0) kAtv = cab.findIndex(ehCabAtividade); if (kAtv < 0) continue;
      let kDist = cab.findIndex(ehCabDistrib);
      // Sem título na coluna PROG./REAL: a coluna que tem PROG./REAL (ou P/R) nas linhas de baixo.
      if (kDist < 0) {
        const cont = {};
        pl.slice(i + 1, i + 60).forEach(x => (x || []).forEach((v, k) => { if (ehValorProgReal(v)) cont[k] = (cont[k] || 0) + 1; }));
        const k = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0];
        if (k != null && cont[k] >= 2) kDist = Number(k);
      }
      if (kDist < 0) continue;
      cab[kDist] = "DISTRIB"; cab[kAtv] = "ATIVIDADE";
      return { iCab: i, cab };
    }
  }
  return null;
}
/** Cor de fundo dos resumos no Excel exportado pelo sistema (ESTILO_N): N1 cinza-escuro, N2 azul, N3 azul-claro. */
const COR_NIVEL_EXCEL = { "404040": 1, "1F1FA8": 2, "DDEBF7": 3 };
function lerPlanilhaCampo(pl, ws) {
  const achado = acharCabecalho(pl);
  if (!achado) throw new Error("Não achei o cabeçalho com as colunas ATIVIDADE e DISTRIB. (PROG./REAL).");
  const { iCab, cab } = achado;
  // Procura os nomes na ordem dada: "ID CRONOGRAMA" ganha da coluna "EDT / WBS" (numeração), como no tablet.
  const col = (...n) => { for (const x of n) { const k = cab.findIndex(c => c === x || c.startsWith(x + " ")); if (k >= 0) return k; } return -1; };
  // "PENDÊNCIAS POR DIA" (Excel exportado pelo sistema) são as 7 colunas das pendências de cada dia, não a OBSERVAÇÕES.
  const colGeral = (...n) => { for (const x of n) { const k = cab.findIndex(c => (c === x || c.startsWith(x + " ")) && !/^PENDENCIAS? POR DIA/.test(c) && !ehCabPendDia(c)); if (k >= 0) return k; } return -1; };
  // Coluna com o nome em outro lugar do título (ex.: "Nº DESENHO", "NOME DO SUPERVISOR").
  const contem = (k, re) => k >= 0 ? k : cab.findIndex(x => re.test(x));
  const c = { edt: col("ID CRONOGRAMA", "EDT", "EDT / WBS", "WBS", "ID"), des: contem(col("DESENHO", "PROJETO"), /DESENHO/), ati: col("ATIVO", "TAG"), dis: col("DISCIPLINA", "DICIPLINA"), tip: col("TIPO"),
    atv: col("ATIVIDADE"), und: col("UND", "UNIDADE", "UNID", "UN", "UM", "U M"), sup: contem(col("SUPERVISOR", "SUPEVISOR"), /SUPERVISOR|SUPEVISOR/), enc: col("ENCARREGADO"),
    pen: colGeral("OBSERVACOES", "OBSERVACAO", "COMENTARIOS", "COMENTARIO", "PENDENCIAS", "PENDENCIA", "PENDENCIAS / IMPACTOS", "IMPACTOS"), res: col("RESPONSAVEL PELA TRATATIVA", "RESPONSAVEL"),
    ret: col("DATA DA RETIRADA", "DATA DA RETIDADA", "DATA RETIRADA", "RETIRADA"), sta: col("STATUS") };
  const cPend = colunasPendDia(cab);
  const cDist = cab.findIndex(x => x.startsWith("DISTRIB")), c0 = cDist + 1;
  // Colunas que não trazem o título de uma tarefa resumo: numeração (EDT / WBS) e colunas sem cabeçalho.
  const cWbs = cab.findIndex(x => x === "EDT / WBS" || x === "EDT/WBS" || x === "WBS");
  let inicio = null;
  for (const l of pl.slice(iCab, iCab + 6)) { const d = isoDeData(l[c0], hoje()); if (d) { inicio = segundaDe(d); break; } }
  const itens = [];
  for (let i = iCab + 1; i < pl.length; i++) {
    const l = pl[i], v = k => k >= 0 ? String(l[k] ?? "").trim() : "";
    const dias = linha => Array.from({ length: 7 }, (_, d) => numCelula(linha?.[c0 + d] ?? ""));
    const dist = normCab(v(cDist)), atividade = v(c.atv).replace(/\s*\n\s*/g, " ").trim();
    // Linha de atividade do modelo que ficou sem preencher (só DISCIPLINA/TIPO, sem ATIVIDADE e sem N1/N2/N3): não entra.
    const nivelEscrito = Array.from({ length: cDist }, (_, k) => v(k).toUpperCase()).some(x => /^N[1-9]$/.test(x));
    if (dist.startsWith("PROG") && !atividade && !nivelEscrito && (v(c.dis) || v(c.tip))) {
      if (pl[i + 1] && normCab(pl[i + 1][cDist]).startsWith("REAL")) i++;
      continue;
    }
    if (dist.startsWith("PROG") && atividade) {
      const prox = pl[i + 1], temReal = prox && normCab(prox[cDist]).startsWith("REAL");
      const opc = k => k >= 0 ? (v(k) === "-" ? "" : v(k)) : undefined;
      itens.push({ t: "a", edt: v(c.edt), desenho: v(c.des).replace(/_rev\w*$/i, ""), ativo: v(c.ati), disciplina: v(c.dis), tipo: v(c.tip), atividade,
        und: v(c.und) === "-" ? "" : v(c.und), supervisor: v(c.sup), encarregado: v(c.enc),
        pendencia: opc(c.pen), responsavel: opc(c.res), data_retirada: c.ret >= 0 ? (isoDeData(l[c.ret], inicio || hoje()) || "") : undefined, status: opc(c.sta),
        prog: dias(l), real: temReal ? dias(prox) : vazio7(),
        ...(cPend ? { pend_plan: cPend.map(k => lerPendTexto(String(l[k] ?? "") || String(prox?.[k] ?? ""), inicio || hoje())) } : {}) });
      if (temReal) i++;
    } else if (dist === "P" || (dist.startsWith("PROG") && !atividade)) {
      // O texto mais longo da linha (fora da numeração e das colunas sem cabeçalho) é o título.
      // Resumo exportado pelo sistema vem com PROG./REAL e "N atividade(s)" no ENCARREGADO: essa contagem não é título.
      const maior = l => l.filter(x => x && x !== "-" && !/^\d+\s*atividade\(s\)$/i.test(x)).sort((x, y) => y.length - x.length)[0];
      const bruto = maior(Array.from({ length: cDist }, (_, k) => k === cWbs || !cab[k] ? "" : v(k)))
        || maior(Array.from({ length: cDist }, (_, k) => v(k))) || "";
      // Título que começa com ícone (⚡ ELÉTRICA, 🪜 ANDAIME, 📦 MATERIAIS): nível 1; com "SUP:" nível 2; o resto, nível 3.
      const icone = /^[\p{Extended_Pictographic}\uFE0F\u200D]/u.test(bruto.trim());
      const titulo = bruto.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "").replace(/⚡/g, "").replace(/\s+/g, " ").trim();
      const raio = icone;
      // "SUP:" é sempre nível 2, mesmo sem o ⚡ (ex.: "ELÉTRICA - MONTAGEM DE SISTEMA DE ILUMINAÇÃO | SUP: ...").
      // Planilha com o nível escrito numa coluna (N1, N2, N3...): vale o que está escrito.
      // No modelo, a coluna sem título do começo às vezes traz só o número (1, 2, 3) no lugar de N1, N2, N3.
      const nv = Array.from({ length: cDist }, (_, k) => v(k).toUpperCase()).find(x => /^N[1-9]$/.test(x))
        || Array.from({ length: cDist }, (_, k) => !cab[k] ? v(k) : "").find(x => /^[1-3]$/.test(x))?.replace(/^/, "N");
      // Excel exportado pelo sistema (sem N1/N2/N3 escrito): o nível sai da cor de fundo da linha do resumo.
      const corNv = ws && !nv ? (st => COR_NIVEL_EXCEL[String(st?.fgColor?.rgb || st?.fill?.fgColor?.rgb || "").slice(-6).toUpperCase()] || 0)(ws[XLSX.utils.encode_cell({ r: i, c: cDist })]?.s) : 0;
      if (titulo && !/^N[1-9]$/i.test(titulo)) itens.push({ t: "r", titulo, nivel: nv ? Number(nv[1]) : corNv || (raio && !/SUP:/i.test(bruto) ? 1 : /SUP:/i.test(bruto) ? 2 : 3) });
      if (pl[i + 1] && (normCab(pl[i + 1][cDist]) === "R" || normCab(pl[i + 1][cDist]).startsWith("REAL"))) i++;
    }
  }
  herdarResponsaveis(itens);
  return { inicio, itens };
}
/**
 * Supervisor e encarregado em branco na atividade (o modelo e o Excel exportado trazem só no título do resumo:
 * "… | SUP: MOISES" no N2 e "… | ENC: JOSE" no N3): vêm do resumo acima dela (pedido do MARLON, 06/12/2026).
 */
function herdarResponsaveis(itens) {
  const pilha = [], achar = re => { for (let k = pilha.length - 1; k >= 0; k--) { const m = String(pilha[k].titulo || "").match(re); if (m) return m[1].trim(); } return ""; };
  for (const x of itens) {
    if (x.t === "r") { const n = Number(x.nivel) || 1; while (pilha.length && (Number(pilha[pilha.length - 1].nivel) || 1) >= n) pilha.pop(); pilha.push(x); continue; }
    if (!x.supervisor) x.supervisor = achar(/\bSUP(?:ERVISOR)?\s*:\s*([^|]+)/i);
    if (!x.encarregado) x.encarregado = achar(/\bENC(?:ARREGADO)?\s*:\s*([^|]+)/i);
  }
}
/** Título de uma coluna de pendência de um dia (ex.: "PEND SEG", "PENDÊNCIAS TER"). */
const ehCabPendDia = c => /^PEND(ENCIAS?)? (SEG|TER|QUA|QUI|SEX|SAB|DOM)\b/.test(c);
/**
 * As 7 colunas das pendências por dia (SEG a DOM): o bloco "PENDÊNCIAS POR DIA" do Excel exportado pelo sistema
 * (as 7 colunas a partir dele) ou uma coluna "PEND SEG" … "PEND DOM" para cada dia. Sem elas: null.
 */
function colunasPendDia(cab) {
  const k = cab.findIndex(x => /^PENDENCIAS? POR DIA/.test(x));
  if (k >= 0) return Array.from({ length: 7 }, (_, d) => k + d);
  const dias = ["SEG", "TER", "QUA", "QUI", "SEX", "SAB", "DOM"].map(d => cab.findIndex(x => ehCabPendDia(x) && x.split(" ")[1] === d));
  return dias.some(x => x >= 0) ? dias : null;
}
/**
 * Texto de uma célula de pendência do dia, no formato do Excel exportado: "[Causa]", o texto, "Resp.: …",
 * "Tratativa: dd/mm/aaaa" e "Status: …", uma informação por linha. Vazio: null.
 */
function lerPendTexto(s, ref) {
  const linhas = String(s || "").replace(/\r/g, "").split("\n").map(x => x.trim()).filter(Boolean);
  if (!linhas.length) return null;
  let r = "", d = "", st = ""; const resto = [];
  for (const x of linhas) {
    let m;
    if ((m = x.match(/^resp(?:ons[aá]vel)?\.?\s*:\s*(.*)$/i))) r = m[1].trim();
    else if ((m = x.match(/^(?:tratativa|data(?: da)? tratativa|retirada)\s*:\s*(.*)$/i))) d = isoDeData(m[1].trim(), ref) || "";
    else if ((m = x.match(/^status\s*:\s*(.*)$/i))) st = m[1].trim().toUpperCase();
    else resto.push(x);
  }
  const t = resto.join("\n").replace(/^(\[[^\]]+\])\n/, "$1 ");
  return t || r || d || st ? { t, r, d, s: st } : null;
}

/**
 * Blocos N1 de uma lista de linhas (resumo N1 e tudo abaixo dele). Linhas antes do primeiro N1 formam um bloco sem
 * resumo (planilha de uma disciplina só, sem a linha N1). `chave` identifica a disciplina: posição na ordem fixa dos
 * blocos ou, se não casa com nenhuma, o título.
 */
function blocosN1(ls) {
  const blocos = []; let solto = null;
  for (const l of ls) {
    if (l.t === "r" && (Number(l.nivel) || 1) === 1) blocos.push({ r: l, linhas: [l] });
    else if (blocos.length) blocos[blocos.length - 1].linhas.push(l);
    else { if (!solto) { solto = { r: null, linhas: [] }; blocos.push(solto); } solto.linhas.push(l); }
  }
  const n = ordemBlocos().length;
  blocos.forEach(b => {
    const atv = b.linhas.filter(x => x.t === "a");
    b.pos = posicaoBloco(b.r || { titulo: "" }, atv);
    b.chave = b.pos < n ? "p" + b.pos : "t" + normCab(b.r?.titulo || "");
    b.nome = b.pos < n ? ordemBlocos()[b.pos].nome : (b.r?.titulo || atv.find(x => x.disciplina)?.disciplina || "sem disciplina");
  });
  return blocos;
}
const nomeDisciplinaBloco = b => String(b.r?.titulo || b.nome || "").replace(/\s*\|.*$/, "").trim() || b.nome;

// ------------------------------------------------------------------ Organizar a semana por uma planilha de estruturação
/**
 * Planilha só com a organização da semana (pedido do MARLON, 23/11/2026, Sem 47): colunas ATIVO, DISCIPLINA, TIPO,
 * ATIVIDADE, UND, ENCARREGADO (e NÍVEL, opcional). Linha sem ATIVIDADE é tarefa resumo (título na coluna ATIVO ou no
 * texto mais longo). Nível: coluna NÍVEL (N1/N2/N3); senão a cor da linha (cinza-escuro N1, azul N2, azul-claro N3);
 * senão ID 1 = N1, "ENC:" = N3, o resto N2.
 */
function lerEstruturacao(ws) {
  if (!ws) return null;
  const pl = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "" });
  const iCab = pl.slice(0, 30).findIndex(l => l.some(c => /^ATIVIDADES?$/.test(normCab(c))) && !l.some(c => ehCabDistrib(normCab(c))));
  if (iCab < 0) return null;
  const cab = pl[iCab].map(normCab), col = (...n) => { for (const x of n) { const k = cab.findIndex(c => c === x || c.startsWith(x + " ")); if (k >= 0) return k; } return -1; };
  const c = { id: col("ID"), niv: col("NIVEL"), ati: col("ATIVO", "TAG"), dis: col("DISCIPLINA"), tip: col("TIPO"), atv: col("ATIVIDADE", "ATIVIDADES"), und: col("UND", "UNIDADE"), enc: col("ENCARREGADO"), des: col("DESENHO") };
  const corNivel = { "404040": 1, "1F1FA8": 2, "DDEBF7": 3 };
  const itens = [];
  for (let i = iCab + 1; i < pl.length; i++) {
    const l = pl[i], v = k => k >= 0 ? String(l[k] ?? "").replace(/\s*\n\s*/g, " ").trim() : "";
    if (!l.some(x => String(x ?? "").trim())) continue;
    const atividade = v(c.atv);
    if (atividade) { itens.push({ t: "a", ativo: v(c.ati), disciplina: v(c.dis), tipo: v(c.tip), atividade, und: v(c.und), encarregado: v(c.enc), desenho: v(c.des) }); continue; }
    const cand = [c.ati, c.dis, c.tip].map(v).filter(x => x && x !== "-");
    const titulo = (v(c.ati) && v(c.ati) !== "-" ? v(c.ati) : cand.sort((a, b) => b.length - a.length)[0] || "").trim();
    if (!titulo) continue;
    let nivel = /^N?([1-3])$/i.test(v(c.niv)) ? Number(v(c.niv).replace(/\D/g, "")) : 0;
    if (!nivel && c.ati >= 0) { const s = ws[XLSX.utils.encode_cell({ r: i, c: c.ati })]?.s, rgb = String(s?.fgColor?.rgb || s?.fill?.fgColor?.rgb || "").slice(-6).toUpperCase(); nivel = corNivel[rgb] || 0; }
    if (!nivel) nivel = v(c.id) === "1" ? 1 : /ENC:/i.test(titulo) ? 3 : 2;
    itens.push({ t: "r", titulo, nivel });
  }
  return itens.some(x => x.t === "a") && itens.some(x => x.t === "r") ? itens : null;
}
function semanaDaAba(nome) {
  const m = String(nome || "").match(/(\d{1,2})\s*$/); if (!m) return null;
  return programacoes().find(p => Number(String(p.semana || nomeSemana(p.inicio)).replace(/\D/g, "")) === Number(m[1])) || null;
}
function previaEstruturacao(itens, origem, aba) {
  if (!ehAdmin()) return aviso("Só o administrador organiza a programação.");
  const alvo = semanaDaAba(aba) || programacaoAtual();
  if (!alvo) return aviso("Abra a programação da semana antes de organizar.");
  estado.estruturacao = { itens, semana: alvo.id };
  const nA = itens.filter(x => x.t === "a").length, n = k => itens.filter(x => x.t === "r" && x.nivel === k).length;
  dialogo("Organizar a semana pela planilha", `<p style="margin-top:0">Arquivo: <b>${esc(origem)}</b></p>
    <p>Semana: <b>${esc(rotuloSemana(alvo))}</b></p>
    <p>A planilha traz <b>${n(1)}</b> resumo(s) N1, <b>${n(2)}</b> N2, <b>${n(3)}</b> N3 e <b>${nA}</b> atividade(s).</p>
    <p>Os resumos da semana passam a ser os da planilha e cada atividade vai para baixo do resumo em que está na planilha. <b>PROG., REAL, pendências e observações de cada atividade não mudam.</b> Atividades da semana que não estão na planilha vão para um resumo "FORA DA ESTRUTURAÇÃO" no fim, para você conferir.</p>
    <p class="mudo" style="font-size:13px">Antes, a semana é guardada em Versões salvas. Para desfazer, use Voltar (↶).</p>`, [
    { texto: "Cancelar" },
    { texto: "Organizar", classe: "primario", acao: () => { setTimeout(() => organizarPelaEstruturacao(), 0); } }
  ]);
}
async function organizarPelaEstruturacao() {
  const e = estado.estruturacao; if (!e) return;
  if (estado.prog?.sujo) await gravarSemana();
  if (estado.prog?.id !== e.semana) { await garantirSemanas([e.semana], false); estado.semana = e.semana; estado.prog = null; }
  const P = semanaDeTrabalho(); if (!P) return;
  await guardarVersao(P, "antes de organizar pela planilha de estruturação");
  const n = x => normCab(x), filas = new Map(), filasAtv = new Map();
  const por = (m, k, l) => { if (!m.has(k)) m.set(k, []); m.get(k).push(l); };
  P.linhas.filter(l => l.t === "a").forEach(l => { por(filas, n(l.atividade) + "|" + n(l.ativo), l); por(filasAtv, n(l.atividade), l); });
  const usadas = new Set(), tirar = (fila) => { while (fila?.length) { const l = fila.shift(); if (!usadas.has(l)) return l; } return null; };
  const resumosAntes = P.linhas.filter(l => l.t === "r"), resUsados = new Set();
  const out = []; let nao = 0;
  for (const x of e.itens) {
    if (x.t === "r") {
      const ant = resumosAntes.find(r => !resUsados.has(r) && (Number(r.nivel) || 1) === x.nivel && n(r.titulo) === n(x.titulo));
      if (ant) { resUsados.add(ant); out.push({ ...ant, titulo: x.titulo, nivel: x.nivel }); }
      else out.push({ t: "r", titulo: x.titulo, nivel: x.nivel, criado_por: meuId(), ...(x.nivel === 1 && casaBloco(x.titulo) >= 0 ? { disc: ordemBlocos()[casaBloco(x.titulo)].nome } : {}) });
      continue;
    }
    const l = tirar(filas.get(n(x.atividade) + "|" + n(x.ativo))) || tirar(filasAtv.get(n(x.atividade)));
    if (!l) { nao++; continue; }
    usadas.add(l); out.push(l);
  }
  const fora = P.linhas.filter(l => l.t === "a" && !usadas.has(l));
  if (fora.length) out.push({ t: "r", nivel: 1, titulo: "FORA DA ESTRUTURAÇÃO", criado_por: meuId() }, ...fora);
  P.linhas = out; estado.ordem = "manual"; P.ordemForcada = true;
  alterou(false);
  await gravarSemana(P);
  desenhar();
  aviso(`Semana organizada pela planilha: ${usadas.size} atividade(s) nos resumos da planilha.` + (fora.length ? ` ${fora.length} atividade(s) da semana não estavam na planilha e ficaram em "FORA DA ESTRUTURAÇÃO".` : "") + (nao ? ` ${nao} linha(s) da planilha não foram achadas na semana.` : ""));
}

/**
 * Pedido do MARLON (08/12/2026): a coluna DISCIPLINA de cada atividade da planilha passa a ser a disciplina do bloco em que
 * ela está (o nome da tarefa N1 acima, ou a disciplina escolhida num N2/N3), para nenhuma linha entrar com disciplina
 * errada. Devolve quantas linhas foram corrigidas.
 */
function corrigirDisciplinaImportacao(l) {
  let n = 0; const pilha = [];
  for (const x of l.itens || []) {
    if (x.t === "r") {
      const nv = Number(x.nivel) || 1;
      while (pilha.length && pilha[pilha.length - 1].nv >= nv) pilha.pop();
      const propria = String(x.disc || "").trim() && !/[,;]/.test(x.disc) ? String(x.disc).trim() : "";
      const herdada = pilha.length ? pilha[pilha.length - 1].d : "";
      let d = propria || (nv === 1 ? String(x.titulo || "").trim() : herdada);
      // Pedido do MARLON (14/12/2026): grava o nome da disciplina como o administrador cadastrou (o do bloco), não o
      // título do N1 ("EQUIPAMENTOS | PREDIO E CTs" virava a disciplina e o técnico não via as atividades), e o resumo
      // já entra com a Disciplina preenchida.
      try { const b = casaBloco(d); if (b >= 0) { d = nomeDiscDoBloco(b) || d; if (!propria) x.disc = d; } } catch (e) {}
      pilha.push({ nv, d });
      continue;
    }
    const d = pilha.length ? pilha[pilha.length - 1].d : "";
    if (!d) continue;
    if (normCab(x.disciplina || "") !== normCab(d) && !mesmaDisc(x.disciplina, d)) n++;
    x.disciplina = d; // mesmo nome escrito igual em todas as linhas do bloco
  }
  return n;
}
function previaImportacao(l, origem, jaBaixou = false) {
  // Semana da planilha ainda não baixada (semana passada): baixa as linhas dela e abre a prévia depois.
  const ini0 = l.inicio || estado.prog?.inicio;
  if (ini0 && (estado.dados?.programacoes || []).some(p => p.inicio === ini0 && semanaParcial(p))) {
    if (jaBaixou) return aviso("Não foi possível baixar a programação dessa semana. Confira a internet e importe de novo.");
    return garantirSemanaDe(ini0).then(() => previaImportacao(l, origem, true));
  }
  l.discCorrigidas = corrigirDisciplinaImportacao(l);
  const ativ = l.itens.filter(x => x.t === "a").length, res = l.itens.length - ativ;
  const inicio = l.inicio || estado.prog?.inicio;
  if (!ativ) return aviso("Nenhuma atividade (linha PROG.) encontrada abaixo do cabeçalho.");
  // Técnico escolhe a semana de destino na janela (só semanas futuras): a data da planilha é só a sugestão.
  if (!ehGerente()) return previaImportacaoTecnico(l, origem, l.inicio, limparTiposImportacao(l));
  if (!inicio) return aviso("Não achei a data da semana na planilha. Abra a programação da semana e importe de novo.");
  const semTipo = limparTiposImportacao(l);
  const prog = (estado.dados?.programacoes || []).find(x => x.inicio === inicio);
  const linhasSemana = prog?.dados?.linhas || [];
  const minhasNela = linhasSemana.filter(linhaDaImportacao).length, existe = minhasNela > 0;
  const deOutros = linhasSemana.length - minhasNela;
  // Administrador monta a semana com as planilhas de cada disciplina (pedido do MARLON, 22/11/2026): a próxima
  // disciplina entra sem apagar nem sobrescrever as que já foram adicionadas.
  const porDisc = ehAdmin() && linhasSemana.length > 0;
  let blocosHtml = ""; estado.impPrevia = null;
  if (porDisc) {
    const naSemana = new Set(blocosN1(linhasSemana).filter(b => b.linhas.some(x => x.t === "a")).map(b => b.chave));
    const daPlan = blocosN1(l.itens);
    const novos = daPlan.filter(b => !naSemana.has(b.chave)), ja = daPlan.filter(b => naSemana.has(b.chave));
    const item = (b, txt, cor) => `<li><b>${esc(nomeDisciplinaBloco(b))}</b> • ${b.linhas.filter(x => x.t === "a").length} atividade(s) <span style="color:${cor}">${txt}</span></li>`;
    blocosHtml = `<p style="margin-bottom:4px">Disciplinas na planilha:</p><ul style="margin-top:0;padding-left:20px">${novos.map(b => item(b, "nova na semana", "var(--ok)")).join("")}${ja.map(b => item(b, "já está na semana", "var(--aviso, #E65100)")).join("")}</ul>`;
    estado.impPrevia = { novos: novos.length, ja: ja.length };
  }
  const opcoes = porDisc ? `
    <label class="op-imp"><input type="radio" name="fModo" value="add" ${estado.impPrevia.novos ? "checked" : ""}> <span><b>Adicionar disciplina</b>: entram só as disciplinas da planilha que ainda não estão na semana, no lugar delas na ordem dos blocos. As disciplinas já adicionadas não são apagadas nem alteradas.</span></label>
    <label class="op-imp"><input type="radio" name="fModo" value="disc" ${estado.impPrevia.novos ? "" : "checked"}> <span><b>Substituir só as disciplinas da planilha</b>: as outras disciplinas ficam como estão; as atividades que já existiam mantêm o REAL lançado.</span></label>
    <label class="op-imp"><input type="radio" name="fModo" value="sub"> <span><b>Substituir a semana inteira</b> pela planilha (as atividades que não estão na planilha saem; as que já existiam mantêm o REAL lançado)</span></label>`
    : existe ? `<label class="op-imp"><input type="radio" name="fModo" value="sub" checked> <span><b>Substituir</b> as suas linhas da semana pelas da planilha (as suas atividades que não estão na planilha saem; as que já existiam mantêm o REAL lançado)</span></label>
    <label class="op-imp"><input type="radio" name="fModo" value="atu"> <span><b>Atualizar</b> pelas linhas da planilha e manter, no fim, as suas que não estão nela</span></label>` : "";
  dialogo("Importar programação", `<p>Arquivo: <b>${esc(origem)}</b></p>
    <p><b>${nomeSemana(inicio).replace("_", " ")}</b> • ${curta(inicio)} a ${dataBR(addDias(inicio, 6))}${l.inicio ? "" : " (semana aberta: a planilha não tem a data)"}</p>
    <p>${ativ} atividade(s) e ${res} tarefa(s) resumo. ${porDisc ? "" : existe ? "Você já tem linhas nessa semana." : prog ? "Você ainda não tem linhas nessa semana: elas entram no fim." : "Uma programação nova será criada."}</p>
    ${blocosHtml}
    ${!porDisc && deOutros ? `<p style="font-size:13px;color:var(--ok)"><b>As ${deOutros} linha(s) de outras contas nessa semana não são alteradas.</b></p>` : ""}
    ${opcoes}
    ${l.discCorrigidas ? `<p style="font-size:13px;color:var(--aviso, #E65100)">${l.discCorrigidas} atividade(s) estavam com a coluna DISCIPLINA diferente do bloco delas e entram com a disciplina do bloco.</p>` : ""}
    ${semTipo ? `<p style="font-size:13px;color:var(--aviso, #E65100)">${semTipo} atividade(s) com TIPO que não está cadastrado nas Configurações entram com o tipo em branco, para escolher um da lista.</p>` : ""}
    ${avisoAvancosPlanilha(l.itens)}`, [
    { texto: "Cancelar" },
    { texto: "Importar", classe: "primario", acao: () => {
      const modo = document.querySelector('input[name="fModo"]:checked')?.value || "";
      if (modo === "add" && estado.impPrevia && !estado.impPrevia.novos) {
        aviso("Todas as disciplinas da planilha já estão na semana. Para trocá-las, escolha \"Substituir só as disciplinas da planilha\".");
        return false;
      }
      // Semana vazia também entra por disciplina: cada bloco N1 vai para o lugar dele na ordem fixa.
      if (modo === "add" || modo === "disc" || (!modo && !linhasSemana.length)) importarPorDisciplina(l, inicio, modo === "disc");
      else importarLeitura(l, inicio, modo === "sub");
    } }
  ]);
}

/**
 * Tipo da planilha que não está cadastrado nas Configurações entra em branco (pedido do MARLON, 23/11/2026): o técnico
 * escolhe um da lista depois. Sem nenhum tipo cadastrado, nada muda. Devolve quantas atividades ficaram sem tipo.
 */
function limparTiposImportacao(l) {
  // Desde 06/12/2026 vale também por disciplina (Configurações › Tipo): tipo de outra disciplina entra em branco.
  let n = 0;
  // Pedido do MARLON (08/12/2026): compara com os tipos cadastrados sem contar pontos, traços e espaços ("TUB - MONT DE
  // TUBULAÇÃO" = "TUB. - MONT. DE TUBULAÇÃO"), põe o nome como está no cadastro e a UNIDADE cadastrada do tipo, para as
  // unidades ficarem sempre certas (a da planilha só vale quando o tipo não tem unidade cadastrada).
  l.itens.forEach(x => {
    if (x.t !== "a" || !x.tipo) return;
    let ok = tipoPermitido(x.disciplina, x.tipo);
    if (ok === null) ok = tipoParecido(x.disciplina, x.tipo);
    if (ok === null) { x.tipo = ""; n++; return; }
    x.tipo = ok;
    const und = unidadeCadastrada(ok); if (und) x.und = und;
  });
  return n;
}
/** Tipo cadastrado (da disciplina, ou da lista toda) igual ao da planilha sem contar pontuação e espaços; null se nenhum. */
function tipoParecido(disc, tipo) {
  let todos = []; try { todos = listaCad("tipos"); } catch (e) {}
  const lista = (typeof tiposDaDisc === "function" && tiposDaDisc(disc)) || todos, k = normTipoSolto(tipo);
  return k ? lista.find(t => normTipoSolto(t) === k) ?? null : null;
}
/** Unidade cadastrada para o tipo em Configurações (sem cadastro: ""). */
function unidadeCadastrada(tipo) { return tipoUndCadastrados(tipo, "").und; }
/**
 * Importação do técnico (pedido do MARLON, 23/11/2026). Só entra a planilha no modelo e da disciplina dele:
 * - cada bloco N1 da planilha tem que ser de uma disciplina liberada para a conta;
 * - a coluna DISCIPLINA de cada atividade tem que ter o mesmo nome do N1 acima dela (ex.: N1 "EQUIPAMENTOS | PRÉDIO
 *   E CTs" → DISCIPLINA "EQUIPAMENTOS | PRÉDIO E CTs"); maiúsculas, acentos e pontuação (| -) não contam.
 * Com algum erro, nada é importado e a lista dos erros aparece. Sem erro, a disciplina entra (ou é trocada) no lugar
 * dela na ordem fixa dos blocos, não importa quem importou primeiro.
 */
function previaImportacaoTecnico(l, origem, inicio, semTipo) {
  const ob = ordemBlocos(), n = ob.length, minhas = new Set(minhasDiscs().map(casaBloco).filter(i => i >= 0));
  const nomesConta = new Set(minhasDiscs().map(normCab));
  const nomesMinhas = [...minhas].map(i => ob[i].nome).join(", ") || "nenhuma disciplina liberada";
  const erros = [], blocos = blocosN1(l.itens).filter(b => b.linhas.some(x => x.t === "a"));
  blocos.forEach(b => {
    const nome = b.r?.titulo || (b.pos < n ? ob[b.pos].nome : "");
    if (!(b.pos < n && minhas.has(b.pos)) && !nomesConta.has(normCab(nome))) { erros.push(`O bloco <b>${esc(nome || "sem a linha N1")}</b> não é da sua disciplina (${esc(nomesMinhas)}).`); return; }
    b.linhas.filter(x => x.t === "a").forEach(a => {
      if (normCab(a.disciplina) !== normCab(nome) && !mesmaDisc(a.disciplina, nome)) erros.push(`${a.edt ? esc(a.edt) + " • " : ""}${esc(a.atividade)}: DISCIPLINA <b>${esc(a.disciplina || "(vazia)")}</b>, deveria ser <b>${esc(nome)}</b>.`);
    });
  });
  if (erros.length) {
    dialogo("Planilha fora do modelo", `<p style="margin-top:0">Arquivo: <b>${esc(origem)}</b></p>
      <p>Nada foi importado. Corrija na planilha e importe de novo:</p>
      <ul style="padding-left:20px;max-height:300px;overflow:auto">${erros.slice(0, 40).map(e => `<li>${e}</li>`).join("")}</ul>
      ${erros.length > 40 ? `<p class="mudo">E mais ${erros.length - 40} linha(s).</p>` : ""}
      <p class="mudo" style="font-size:13px">A coluna DISCIPLINA de cada atividade tem que ter o mesmo nome da tarefa N1 acima dela. Use o modelo em Adicionar › Baixar modelo em branco da programação, apague as abas das outras disciplinas e preencha só a sua.</p>`, [{ texto: "Fechar", classe: "primario" }]);
    return;
  }
  const ativ = l.itens.filter(x => x.t === "a").length;
  // Semana de destino (pedido do MARLON, 04/12/2026): o técnico sempre escolhe, e só as semanas futuras aparecem. A
  // semana vigente e as passadas não podem receber nem ter a programação sobrescrita por ele.
  const opcoes = semanasFuturasTec(inicio), pad = opcoes.includes(inicio) ? inicio : opcoes[0];
  estado.impTec = { blocos, ob };
  dialogo("Importar programação", `<p>Arquivo: <b>${esc(origem)}</b></p>
    <label>Em qual semana colocar esta programação?<select id="fSemImp" onchange="listaImportacaoTecnico()">${opcoes.map(x => `<option value="${x}" ${x === pad ? "selected" : ""}>${esc(nomeSemana(x).replace("_", " "))} • ${curta(x)} a ${dataBR(addDias(x, 6))}${programacoes().some(p => p.inicio === x) ? " • já tem programação" : ""}</option>`).join("")}</select></label>
    <p class="mudo" style="font-size:13px;margin-top:4px">Só aparecem as semanas futuras. A semana vigente (${esc(nomeSemana(semanaVigente()).replace("_", " "))}) e as passadas não podem ser alteradas.${inicio && !opcoes.includes(inicio) ? ` A data da planilha é da ${esc(nomeSemana(inicio).replace("_", " "))}: escolha uma semana futura.` : ""}</p>
    <ul id="fListaImp" style="padding-left:20px"></ul>
    <p style="font-size:13px">A sua disciplina entra no lugar dela na ordem dos blocos. As outras disciplinas da semana não são alteradas. Se ela já estava na semana, é trocada pela planilha: as atividades iguais mantêm o REAL lançado.</p>
    ${l.discCorrigidas ? `<p style="font-size:13px;color:var(--aviso, #E65100)">${l.discCorrigidas} atividade(s) estavam com a coluna DISCIPLINA diferente do bloco delas e entram com a disciplina do bloco.</p>` : ""}
    ${semTipo ? `<p style="font-size:13px;color:var(--aviso, #E65100)">${semTipo} atividade(s) com TIPO que não está cadastrado nas Configurações entram com o tipo em branco: escolha um da lista depois.</p>` : ""}
    <p class="mudo" style="font-size:13px">${ativ} atividade(s).</p>${avisoAvancosPlanilha(l.itens)}`, [
    { texto: "Cancelar" },
    { texto: "Importar", classe: "primario", acao: () => {
      const sem = val("fSemImp");
      if (!sem || semanaFechadaTec(sem)) { aviso("Escolha uma semana futura."); return false; }
      importarPorDisciplina(l, sem, true);
    } }
  ]);
  listaImportacaoTecnico();
}
/** Próximas semanas que o técnico pode programar: as 8 seguintes à vigente e as futuras que já têm programação. */
function semanasFuturasTec(sugerida) {
  const vig = semanaVigente(), s = new Set(Array.from({ length: 8 }, (_, k) => addDias(vig, 7 * (k + 1))));
  programacoes().forEach(p => { if (p.inicio > vig) s.add(p.inicio); });
  if (sugerida && sugerida > vig) s.add(segundaDe(sugerida));
  return [...s].sort();
}
/** Lista das disciplinas da planilha na janela do técnico, conforme a semana escolhida (nova ou já está na semana). */
function listaImportacaoTecnico() {
  const el = document.getElementById("fListaImp"), x = estado.impTec; if (!el || !x) return;
  const prog = programacoes().find(p => p.inicio === val("fSemImp"));
  const naSemana = new Set(blocosN1(prog?.dados?.linhas || []).filter(b => b.linhas.some(y => y.t === "a")).map(b => b.chave));
  el.innerHTML = x.blocos.map(b => `<li><b>${esc(b.r?.titulo || x.ob[b.pos]?.nome || "")}</b> • ${b.linhas.filter(y => y.t === "a").length} atividade(s) <span style="color:${naSemana.has(b.chave) ? "var(--aviso, #E65100)" : "var(--ok)"}">${naSemana.has(b.chave) ? "já está na semana: será trocada" : "nova na semana"}</span></li>`).join("");
}
/** Modelo em branco da programação (pedido do MARLON, 23/11/2026): o técnico apaga as abas das outras disciplinas, preenche a dele e importa. */
async function baixarModeloProgramacao() {
  try { const r = await fetch("modelos/modelo-programacao-vertice.xlsx", { method: "HEAD" }); if (!r.ok) return aviso("O modelo da programação ainda não foi colocado no sistema. Peça ao administrador."); } catch (e) {}
  const a = document.createElement("a"); a.href = "modelos/modelo-programacao-vertice.xlsx"; a.download = "Modelo_Programacao_VERTICE.xlsx";
  document.body.appendChild(a); a.click(); a.remove();
}
/** Linha que a importação desta conta pode trocar: só as que esta conta criou (as de outras contas ficam como estão). */
function linhaDaImportacao(l) {
  if (l.criado_por) return l.criado_por === meuId();
  return !ehAdmin() && linhaMinha(l);
}
const chaveImportacao = x => [x.desenho, x.ativo, x.atividade].map(normCab).join("|");
/**
 * Converte os itens lidos da planilha em linhas da semana. `minhas` = linhas que a planilha pode trocar: a atividade
 * igual (desenho + ativo + atividade) fica com o id e o REAL dela; o resumo igual fica com o código (ELE-003).
 */
function linhasDaPlanilha(itens, minhas, P) {
  const chave = chaveImportacao;
  const antigas = new Map(); minhas.filter(x => x.t === "a").forEach(x => { if (!antigas.has(chave(x))) antigas.set(chave(x), x); });
  // Planilha sem a coluna DESENHO (ex.: o Excel exportado pelo sistema): a atividade igual é achada por ativo + atividade.
  const semDes = x => [x.ativo, x.atividade].map(normCab).join("|"), antigasSemDes = new Map();
  minhas.filter(x => x.t === "a").forEach(x => { const k = semDes(x); if (!antigasSemDes.has(k)) antigasSemDes.set(k, []); antigasSemDes.get(k).push(x); });
  const avancos = [];
  const usadas = new Set(), novas = [];
  // Atividade que já está na Tabela (de outra semana ou criada na Tabela) é a mesma: entra com o mesmo id, sem duplicar.
  const naSemana = new Set(P.linhas.filter(x => x.t === "a").map(x => x.id)), daTabela = new Map(), usadasTab = new Set();
  try { atividadesTablet().forEach(t => { if (naSemana.has(t.id)) return; const k = chave({ desenho: t.projetoCodigo, ativo: t.area, atividade: t.descricao }); if (!daTabela.has(k)) daTabela.set(k, t); }); } catch (e) {}
  let nNovas = 0; const codUsados = new Set();
  for (const x of itens) {
    if (x.t === "r") {
      // Resumo que já existia (mesmo nível e título) mantém o código dele (ELE-003 continua ELE-003).
      const kr = (Number(x.nivel) || 1) + "|" + normCab(x.titulo), ant = minhas.find(y => y.t === "r" && y.cod && !codUsados.has(y.cod) && (Number(y.nivel) || 1) + "|" + normCab(y.titulo) === kr);
      if (ant) codUsados.add(ant.cod);
      novas.push({ ...x, criado_por: meuId(), ...(ant ? { cod: ant.cod } : {}) }); continue;
    }
    const a = antigas.get(chave(x)) || (!x.desenho ? (antigasSemDes.get(semDes(x)) || []).find(y => !usadas.has(y)) : null);
    let base = a && !usadas.has(a) ? a : null;
    if (!base) { const t = daTabela.get(chave(x)); if (t && !usadasTab.has(t.id)) { usadasTab.add(t.id); base = { ...linhaDeAtividade(t), criado_por: meuId() }; } }
    if (!base) { base = { id: "web-" + novoId(), real: vazio7(), pendencia: "", responsavel: "", data_retirada: "", status: "", criado_por: meuId() }; nNovas++; }
    if (base === a) usadas.add(a);
    // Campo em branco na planilha não apaga o que a atividade já tem (supervisor, desenho, observações...).
    const MANTER = ["edt", "desenho", "ativo", "supervisor", "encarregado", "pendencia", "responsavel", "data_retirada", "status"];
    const linha = { ...base, ...Object.fromEntries(Object.entries(x).filter(([k, v]) => v !== undefined && !["real", "pend_plan"].includes(k) && !(MANTER.includes(k) && v === "" && base[k]))),
      t: "a", real: (base.real || vazio7()).slice(0, 7) };
    // Avanço (REAL) já lançado na planilha entra junto (pedido do MARLON, 06/12/2026): dia preenchido vale o da planilha,
    // dia em branco fica com o que a semana já tinha. Vai como REAL lançado pelo web (o tablet recebe como apontamento).
    (x.real || []).forEach((v, d) => { if (v != null && v !== "" && Number(v) >= 0 && Number(v) !== Number(linha.real[d] ?? NaN)) { linha.real[d] = Number(v); avancos.push({ id: linha.id, d, v: Number(v) }); } });
    // Pendências por dia da planilha: o dia preenchido vale o da planilha; os outros ficam como estavam.
    if (x.pend_plan?.some(Boolean)) { const pd = pendDias(base).map((p, d) => x.pend_plan[d] || p); linha.pend_dias = pd.some(Boolean) ? pd : []; }
    // Planilha sem unidade: usa a do cadastro do tipo (ou a que a linha já tinha).
    if (!linha.und) linha.und = base.und || unidadeDoTipo(linha.tipo);
    novas.push(linha);
  }
  return { novas, usadas, nNovas, avancos };
}
/** Põe o REAL da planilha na semana como REAL lançado pelo web (mesmo caminho de digitar na célula). */
function aplicarAvancosImportados(P, avancos) {
  if (!avancos?.length) return 0;
  const em = new Date().toISOString(), k = new Set(avancos.map(a => a.id + "|" + a.d));
  P.realWeb = (P.realWeb || []).filter(e => !k.has(e.id + "|" + e.d)).concat(avancos.map(a => ({ ...a, em })));
  return avancos.length;
}
/** Quantos dias de REAL e de pendência a planilha traz (para o aviso da janela de importação). */
function contarAvancosPlanilha(itens) {
  let r = 0, p = 0, o = 0;
  itens.forEach(x => { if (x.t !== "a") return; r += (x.real || []).filter(v => v != null && v !== "").length; p += (x.pend_plan || []).filter(Boolean).length; if (x.pendencia) o++; });
  return { r, p, o };
}
const avisoAvancosPlanilha = itens => { const { r, p, o } = contarAvancosPlanilha(itens);
  return r || p || o ? `<p style="font-size:13px;color:var(--ok)">A planilha já tem ${[r ? `<b>${r}</b> dia(s) de avanço (REAL)` : "", p ? `<b>${p}</b> pendência(s) por dia` : "", o ? `<b>${o}</b> observação(ões)` : ""].filter(Boolean).join(", ")}: entram junto. Dia em branco na planilha mantém o que já está no sistema.</p>`
    : `<p class="mudo" style="font-size:13px">A planilha não tem avanço (REAL) lançado nem pendências: o realizado já lançado no sistema continua.</p>`; };
async function abrirSemanaImportacao(inicio, motivo) {
  // Trava final: técnico nunca grava a programação da semana vigente nem das passadas (pedido do MARLON, 04/12/2026).
  if (semanaFechadaTec(inicio)) { aviso("A programação da semana vigente e das semanas passadas não pode ser alterada. Importe numa semana futura."); return null; }
  if (estado.prog?.sujo) await gravarSemana();
  await garantirSemanaDe(inicio);
  const existe = (estado.dados?.programacoes || []).find(x => x.inicio === inicio);
  if (semanaParcial(existe)) { aviso("Não foi possível baixar a programação dessa semana. Confira a internet e tente de novo."); return null; }
  estado.semana = existe?.id || inicio; estado.prog = null;
  const P = existe ? semanaDeTrabalho() : (estado.prog = { id: inicio, inicio, semana: nomeSemana(inicio), revisao: "", linhas: [], sujo: false, salvando: false, nova: true, quem: "" });
  if (existe) await guardarVersao(P, motivo);
  return P;
}
async function importarLeitura(l, inicio, substituir = false) {
  const P = await abrirSemanaImportacao(inicio, substituir ? "antes da importação (substituir)" : "antes da importação"); if (!P) return;
  const minhas = P.linhas.filter(linhaDaImportacao);
  const { novas, usadas, nNovas, avancos } = linhasDaPlanilha(l.itens, minhas, P);
  const nAv = aplicarAvancosImportados(P, avancos);
  const fora = minhas.filter(x => x.t === "a" && !usadas.has(x));
  // Técnico: o que já foi postado não sai na importação (só o administrador apaga); fica no fim, como em "Atualizar".
  if (!substituir) fora.forEach(x => novas.push(x)); else fora.filter(x => !podeApagar(x)).forEach(x => novas.push(x));
  // As linhas de outras contas ficam onde estão; o bloco desta conta entra no lugar da primeira linha dela (ou no fim).
  const daConta = new Set(minhas), res = [];
  let pos = false;
  P.linhas.forEach(x => { if (!daConta.has(x)) res.push(x); else if (!pos) { res.push(...novas); pos = true; } });
  if (!pos) res.push(...novas);
  P.linhas = res; estado.ordem = "manual";
  alterou(false);
  await gravarSemana();
  desenhar();
  aviso(`Importada a ${P.semana.replace("_", " ")}: ${l.itens.filter(x => x.t === "a").length} atividade(s) (${nNovas} nova(s)), ${l.itens.filter(x => x.t === "r").length} tarefa(s) resumo.${nAv ? ` ${nAv} dia(s) de avanço (REAL) da planilha.` : ""}${substituir && fora.filter(podeApagar).length ? ` ${fora.filter(podeApagar).length} atividade(s) que não estavam na planilha saíram da semana.` : ""}${substituir && ehTecnico() && fora.length ? ` ${fora.length} atividade(s) que não estavam na planilha continuam (técnico não exclui atividades).` : ""}`);
}
/**
 * Importação por disciplina (administrador, pedido do MARLON, 22/11/2026). Cada bloco N1 da planilha é uma disciplina.
 * trocar = false ("Adicionar disciplina"): só entram as disciplinas que a semana ainda não tem; nada do que já está
 * na semana é apagado, alterado ou mudado de lugar. trocar = true: a disciplina que já está na semana é trocada pela
 * da planilha (no mesmo lugar; atividades iguais mantêm id e REAL) e as outras disciplinas ficam como estão.
 * Disciplina nova entra antes do primeiro bloco que vem depois dela na ordem fixa dos N1 (senão, no fim).
 */
async function importarPorDisciplina(l, inicio, trocar = false) {
  const P = await abrirSemanaImportacao(inicio, trocar ? "antes da importação (substituir disciplinas)" : "antes da importação (adicionar disciplina)"); if (!P) return;
  const semana = blocosN1(P.linhas), daPlan = [];
  // Dois blocos N1 da mesma disciplina na planilha entram juntos (um bloco só).
  blocosN1(l.itens).forEach(b => { const j = daPlan.find(x => x.chave === b.chave); if (j) j.linhas.push(...b.linhas); else daPlan.push(b); });
  const n = ordemBlocos().length, comAtv = b => b.linhas.some(x => x.t === "a");
  const entram = [], pulados = []; let nNovasTot = 0, nAtv = 0, sairam = 0; const avTot = [];
  for (const b of daPlan) {
    // Bloco da mesma disciplina já na semana. Um N1 vazio (sem atividades) não é "já adicionada": é trocado.
    const iguais = semana.filter(s => s.chave === b.chave);
    if (!trocar && iguais.some(comAtv)) { pulados.push(nomeDisciplinaBloco(b)); continue; }
    const velhas = iguais.flatMap(s => s.linhas);
    const { novas, usadas, nNovas, avancos } = linhasDaPlanilha(b.linhas, velhas, P);
    avTot.push(...avancos);
    // Planilha sem a linha N1 (só os grupos da disciplina): o bloco ganha o N1 (o que já existia, ou um novo).
    if (!b.r) {
      const atv = b.linhas.find(x => x.t === "a" && x.disciplina && casaBloco(x.disciplina) === b.pos);
      const titulo = atv?.disciplina || b.nome;
      novas.unshift(iguais.find(s => s.r)?.r || { t: "r", nivel: 1, titulo, disc: titulo, criado_por: meuId() });
    }
    // Atividade da disciplina que não veio na planilha sai (como no "Substituir"), salvo a que a conta não pode apagar.
    velhas.filter(x => x.t === "a" && !usadas.has(x)).forEach(x => { if (!podeApagar(x)) novas.push(x); else sairam++; });
    entram.push({ b, novas, iguais });
    nNovasTot += nNovas; nAtv += b.linhas.filter(x => x.t === "a").length;
  }
  if (!entram.length) {
    aviso(`Nada foi importado: ${pulados.join(", ")} já ${pulados.length > 1 ? "estão" : "está"} na semana. Para trocar, use "Substituir só as disciplinas da planilha".`);
    desenhar(); return;
  }
  let res = P.linhas.slice();
  for (const { b, novas, iguais } of entram) {
    if (iguais.length) {
      // Troca no lugar do primeiro bloco igual; os outros blocos iguais saem.
      const tirar = new Set(iguais.flatMap(s => s.linhas)), i = res.indexOf(iguais[0].linhas[0]);
      res = res.filter((x, k) => k === i || !tirar.has(x));
      res.splice(res.indexOf(iguais[0].linhas[0]), 1, ...novas);
      continue;
    }
    // Disciplina nova: antes do primeiro bloco N1 da semana que vem depois dela na ordem fixa.
    const atual = blocosN1(res);
    const depois = b.pos < n ? atual.find(s => s.r && s.pos < n && s.pos > b.pos) : null;
    const i = depois ? res.indexOf(depois.linhas[0]) : res.length;
    res.splice(i, 0, ...novas);
  }
  P.linhas = res; estado.ordem = "manual";
  const nAv = aplicarAvancosImportados(P, avTot);
  alterou(false);
  await gravarSemana();
  desenhar();
  const nomes = entram.map(x => nomeDisciplinaBloco(x.b)).join(", ");
  aviso(`${trocar ? "Substituída(s)" : "Adicionada(s)"} na ${P.semana.replace("_", " ")}: ${nomes} • ${nAtv} atividade(s) (${nNovasTot} nova(s)).`
    + (pulados.length ? ` ${pulados.join(", ")} já ${pulados.length > 1 ? "estavam" : "estava"} na semana e não foi alterada.` : "")
    + (sairam ? ` ${sairam} atividade(s) que não estavam na planilha saíram.` : "") + (nAv ? ` ${nAv} dia(s) de avanço (REAL) da planilha.` : ""));
}

// ------------------------------------------------------------------ Excel e PDF da programação
function linhasExportacao(p) { return estruturar(normalizarLinhas(refletirTabela(p.dados.linhas || []))); }
/** A semana aberta na tela (com o que ainda está sendo gravado). */
function semanaExportada() {
  const P = semanaDeTrabalho(); if (!P) return null; const d = escopoDisc(P.linhas);
  // Com um técnico escolhido no filtro, sai só a programação dele (e o nome dele no título e no arquivo).
  const t = ehAdmin() && estado.verTecnico ? (estado.dados?.perfis || []).find(x => x.id === estado.verTecnico) : null;
  const f = discExportada(P.linhas);
  return { id: P.id, inicio: P.inicio, semana: P.semana, tecnico: t ? (t.nome || t.email || "") : "", disc: f.nome, dados: { linhas: P.linhas.filter((_, i) => d.has(i) && f.ok(i)) } };
}
/**
 * Excel e PDF baixados seguem o filtro "Disciplina:" da Semanal (pedido do MARLON, 06/12/2026): filtrou Elétrica,
 * sai só Elétrica. O e-mail do avanço continua com todas (estado.expFiltro só fica ligado durante o download).
 */
function discExportada(L) {
  const fd = estado.expFiltro && typeof filtroDiscProg === "function" ? filtroDiscProg() : -1;
  if (fd < 0) return { nome: "", ok: () => true };
  const bl = blocoDasLinhas(L), nome = (discsDaSemana({ linhas: L }).find(x => x.i === fd)?.nome) || ordemBlocos()[fd]?.nome || "";
  return { nome, ok: i => bl[i] === fd };
}
const sufixoTecnico = p => p.tecnico ? "_" + String(p.tecnico).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") : "";
async function trocarAba(k) { fecharMenus(); if (estado.prog?.sujo) await gravarSemana(); estado.aba = k; estado.ferramenta = ferramentaDaTela(k); lembrarRecente(k); desenhar(); }

/** Semana vizinha (−7 ou +7 dias) no mesmo formato da semanaExportada, se houver programação salva. */
function semanaVizinhaExcel(P, passo) {
  const ini = addDias(P.inicio, 7 * passo), x = programacoes().find(q => q.inicio === ini); if (!x) return null;
  const L = normalizarLinhas(ordenarBlocos(JSON.parse(JSON.stringify(semRascunhoAlheio(x.dados?.linhas))))), d = escopoDisc(L), f = discExportada(L);
  return { id: x.id, inicio: x.inicio, semana: x.semana || nomeSemana(x.inicio), tecnico: P.tecnico, dados: { linhas: L.filter((_, i) => d.has(i) && f.ok(i)) } };
}
const nomeAbaSemana = p => String(p.semana || nomeSemana(p.inicio)).toUpperCase().replace(/[\\/?*[\]:]/g, "_").slice(0, 31);
/**
 * Excel da programação (pedidos do MARLON, 16 e 17/11/2026): uma aba para a semana passada, a vigente e a próxima
 * (as que existirem), a aba Prog. x Real com fórmulas e a escolha da semana em B1 (lista), e a aba Pendências, que
 * acompanha a semana escolhida (as linhas vêm de uma aba escondida com as pendências das três semanas).
 */
function baixarExcel() {
  fecharMenus();
  estado.expFiltro = true; let x; try { x = gerarExcelProgramacao(); } finally { estado.expFiltro = false; } if (!x) return;
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([x.dados], { type: XLSX_MIME }));
  a.href = url; a.download = x.nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
/**
 * Nome do arquivo no padrão do MARLON (17/11/2026), com a data do dia:
 * "16.11.2026 - Programação Trisemanal Compiladas Adequacao Usina I Sem_47 REV_0.xlsx". Modelo editável em
 * Configurações › Cabeçalho dos relatórios ({data} {semana} {obra} {contrato}).
 */
const NOME_ARQ_PADRAO = "{data} - Programação Trisemanal Compiladas Adequacao Usina I {semana} REV_0";
function nomeArquivoExcel(p) {
  const cf = cfgConta(), h = hoje().split("-"), modelo = String(cf.nomeArquivo || "").trim() || NOME_ARQ_PADRAO;
  const sem = String(p.semana || nomeSemana(p.inicio)).replace(/\s+/g, "_");
  const nome = modelo.replace(/\{(\w+)\}/g, (m, k) => ({ data: `${h[2]}.${h[1]}.${h[0]}`, semana: sem, obra: cf.obra || "", contrato: cf.contrato || "" })[k] ?? "")
    + (p.tecnico ? " - " + String(p.tecnico).trim() : "");
  return nome.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim() + ".xlsx";
}
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
/** O arquivo completo (3 semanas, Prog. x Real, Pendências e Base): o mesmo do download e do anexo do e-mail. */
function gerarExcelProgramacao() {
  if (typeof XLSX === "undefined") { alert("Não foi possível carregar o gerador de Excel (sem internet?)."); return null; }
  const p = semanaExportada(); if (!p) return null;
  const borda = { top: { style: "thin", color: { rgb: "9E9E9E" } }, bottom: { style: "thin", color: { rgb: "9E9E9E" } }, left: { style: "thin", color: { rgb: "9E9E9E" } }, right: { style: "thin", color: { rgb: "9E9E9E" } } };
  const st = (o = {}) => ({ border: borda, alignment: { vertical: "center", horizontal: o.h || "center", wrapText: true }, font: { bold: !!o.b, color: { rgb: o.c || "000000" }, sz: 10 }, ...(o.f ? { fill: { fgColor: { rgb: o.f } } } : {}), ...(o.z ? { numFmt: o.z } : {}) });
  const cab = st({ b: 1, c: "FFFFFF", f: "1F2A44" }), cabF = st({ b: 1, c: "FFC000", f: "1F2A44" });
  const novaAba = () => { const ws = {}, merges = []; return { ws, merges, put: (r, c, v, s) => { ws[XLSX.utils.encode_cell({ r, c })] = { v: v ?? "", t: typeof v === "number" ? "n" : "s", s }; } }; };
  const corSt = s => ({ "st-pendente": "FBE0DE", "st-tratativa": "FFF1D6", "st-resolvida": "DFF3E1" })[classeStatus(s)];
  // As 3 semanas são obrigatórias (MARLON, 17/11/2026): semana sem programação salva sai com a aba vazia.
  const vizinha = k => semanaVizinhaExcel(p, k) || (ini => ({ id: ini, inicio: ini, semana: nomeSemana(ini), tecnico: p.tecnico, dados: { linhas: [] } }))(addDias(p.inicio, 7 * k));
  const semanas = [vizinha(-1), p, vizinha(1)]
    .map(x => ({ p: x, linhas: linhasExportacao(x), nome: nomeAbaSemana(x) }));
  const wb = XLSX.utils.book_new();
  semanas.forEach(x => XLSX.utils.book_append_sheet(wb, abaProgramacaoExcel(x.p, x.linhas, st, novaAba, corSt), x.nome));
  const atual = nomeAbaSemana(p);
  XLSX.utils.book_append_sheet(wb, abaProgRealFormulas(semanas, atual, st, cab, cabF, novaAba), "Prog. x Real");
  const comPend = !ehCliente();
  if (comPend) {
    XLSX.utils.book_append_sheet(wb, abaPendenciasFormulas(semanas, st, cab, novaAba, atual), "Pendências");
  }
  // MARLON (17/11/2026): aba Base com os números das 3 semanas (valores, sem fórmula); o resumo e as pendências só
  // leem dela (SOMASES/ÍNDICE+CORRESP), sem INDIRETO e sem colunas escondidas nas abas das semanas.
  XLSX.utils.book_append_sheet(wb, abaBaseExcel(semanas, st, cab, novaAba, atual, comPend), "Base");
  wb.Workbook = { Sheets: wb.SheetNames.map(n => ({ Hidden: n === "Base" ? 1 : 0 })) };
  const extras = wb.SheetNames.map(n => ({ freeze: wb.Sheets[n]["!freeze"], ricos: wb.Sheets[n]["!ricos"] || [] }));
  const iRes = wb.SheetNames.indexOf("Prog. x Real") + 1;
  const dados = posProcessarXlsx(XLSX.write(wb, { type: "array", bookType: "xlsx" }), iRes, semanas.map(x => x.nome), logoRelatorio(), extras);
  return { dados, nome: nomeArquivoExcel(p) };
}
/** A biblioteca não grava lista suspensa: ela entra direto no XML da aba (B1 do Prog. x Real), e o Excel recalcula ao abrir. */
function posProcessarXlsx(buf, iRes, nomes, logo, extras = []) {
  try {
    const CFB = XLSX.CFB, zip = CFB.read(new Uint8Array(buf), { type: "buffer" }), td = new TextDecoder(), te = new TextEncoder();
    const trocar = (caminho, fn) => { const e = CFB.find(zip, caminho); if (!e) return false; const novo = te.encode(fn(td.decode(e.content))); e.content = novo; e.size = novo.length; return true; };
    trocar(`/xl/worksheets/sheet${iRes}.xml`, x => {
      const dv = `<dataValidations count="1"><dataValidation type="list" allowBlank="0" showInputMessage="1" showErrorMessage="1" promptTitle="Semana" prompt="Escolha a semana do resumo e das pendências" sqref="B1"><formula1>"${nomes.join(",")}"</formula1></dataValidation></dataValidations>`;
      // Ordem do esquema do Excel: dataValidations vem antes de hyperlinks…ignoredErrors…drawing; fora dela o Excel
      // "repara" o arquivo e apaga a aba inteira (foi o que esvaziou o Prog. x Real, 17/11/2026).
      const m = x.match(/<(hyperlinks|printOptions|pageMargins|pageSetup|headerFooter|rowBreaks|colBreaks|customProperties|cellWatches|ignoredErrors|smartTags|drawing|legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b/);
      return m ? x.slice(0, m.index) + dv + x.slice(m.index) : x.replace("</worksheet>", dv + "</worksheet>");
    });
    try { if (logo) logoNoXlsx(zip, CFB, td, te, nomes.length, logo); } catch (e) { console.warn("Excel sem o logotipo:", e); }
    extras.forEach((x, i) => trocar(`/xl/worksheets/sheet${i + 1}.xml`, xml => textosRicos(congelarPaineis(xml, x.freeze), x.ricos)));
    trocar("/xl/workbook.xml", x => /<calcPr\b/.test(x) ? x.replace(/<calcPr\b/, '<calcPr fullCalcOnLoad="1"') : x.replace("</workbook>", '<calcPr fullCalcOnLoad="1"/></workbook>'));
    return CFB.write(zip, { fileType: "zip", type: "array" });
  } catch (e) { console.warn("Excel sem a lista de semanas:", e); return buf; }
}
/**
 * Logotipo das Configurações no canto do cabeçalho (A1:B4) das abas de semana. A biblioteca não grava imagens, então
 * entram aqui: a imagem, um desenho por aba e as ligações (rels) e tipos no pacote.
 */
function logoNoXlsx(zip, CFB, td, te, nAbas, logo) {
  const m = String(logo).match(/^data:image\/png;base64,(.+)$/); if (!m) return;
  const bin = atob(m[1]), png = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) png[i] = bin.charCodeAt(i);
  const dv = new DataView(png.buffer), w = dv.getUint32(16), h = dv.getUint32(20); if (!w || !h) return;
  // Caixa A1:B4 ≈ 190 × 106 px; o logotipo cabe nela sem distorcer, centralizado.
  const bw = 180, bh = 96, k = Math.min(bw / w, bh / h), lw = Math.round(w * k), lh = Math.round(h * k), E = 9525;
  const ox = Math.round((190 - lw) / 2), oy = Math.round((106 - lh) / 2);
  const ler = c => { const e = CFB.find(zip, c); return e ? td.decode(e.content) : null; };
  const gravar = (c, txt) => { const e = CFB.find(zip, c), b = typeof txt === "string" ? te.encode(txt) : txt; if (e) { e.content = b; e.size = b.length; } else CFB.utils.cfb_add(zip, c, b); };
  gravar("/xl/media/vertice_logo.png", png);
  let ct = ler("/[Content_Types].xml");
  if (!/Extension="png"/i.test(ct)) ct = ct.replace(/<Default /, '<Default Extension="png" ContentType="image/png"/><Default ');
  for (let i = 1; i <= nAbas; i++) {
    const folha = `/xl/worksheets/sheet${i}.xml`, xml = ler(folha); if (!xml || /<drawing /.test(xml)) continue;
    const des = `vertice_logo${i}.xml`;
    gravar(`/xl/drawings/${des}`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${ox * E}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${oy * E}</xdr:rowOff></xdr:from><xdr:ext cx="${lw * E}" cy="${lh * E}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logotipo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${lw * E}" cy="${lh * E}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`);
    gravar(`/xl/drawings/_rels/${des}.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/vertice_logo.png"/></Relationships>`);
    const relC = `/xl/worksheets/_rels/sheet${i}.xml.rels`, rel = `<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/${des}"/>`;
    const rels = ler(relC);
    gravar(relC, rels ? rels.replace("</Relationships>", rel + "</Relationships>") : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel}</Relationships>`);
    let x = xml.includes('xmlns:r="') ? xml : xml.replace("<worksheet ", '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
    const tag = '<drawing r:id="rIdLogo"/>', mm = x.match(/<(legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b/);
    x = mm ? x.slice(0, mm.index) + tag + x.slice(mm.index) : x.replace("</worksheet>", tag + "</worksheet>");
    gravar(folha, x);
    ct = ct.replace("</Types>", `<Override PartName="/xl/drawings/${des}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`);
  }
  gravar("/[Content_Types].xml", ct);
}
/** Cabeçalhos travados (Congelar Painéis): a biblioteca não grava o painel, então ele entra no sheetView. */
function congelarPaineis(xml, fz) {
  if (!fz || !(fz.xSplit || fz.ySplit)) return xml;
  const x = fz.xSplit || 0, y = fz.ySplit || 0, cel = XLSX.utils.encode_cell({ r: y, c: x });
  const pane = x && y ? "bottomRight" : y ? "bottomLeft" : "topRight";
  const v = `<sheetView workbookViewId="0"><pane${x ? ` xSplit="${x}"` : ""}${y ? ` ySplit="${y}"` : ""} topLeftCell="${cel}" activePane="${pane}" state="frozen"/><selection pane="${pane}" activeCell="${cel}" sqref="${cel}"/></sheetView>`;
  return xml.replace(/<sheetView\b[^>]*\/>|<sheetView\b[^>]*>[\s\S]*?<\/sheetView>/, v);
}
/** Célula com trechos de cores diferentes (ex.: "TÍTULO | SUP: NOME"): vira texto rico (inlineStr) no XML da aba. */
function textosRicos(xml, ricos) {
  const x = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  (ricos || []).forEach(({ ref, runs }) => {
    const re = new RegExp(`<c r="${ref}"([^>]*?)(?:/>|>[\\s\\S]*?</c>)`);
    xml = xml.replace(re, (m, at) => {
      const sAt = (at.match(/\ss="\d+"/) || [""])[0];
      // Ordem do esquema dentro de rPr: rFont, b, color, sz.
      const rs = runs.map(r => `<r><rPr><rFont val="Calibri"/>${r.b ? "<b/>" : ""}<color rgb="FF${r.c || "000000"}"/><sz val="10"/></rPr><t xml:space="preserve">${x(r.t)}</t></r>`).join("");
      return `<c r="${ref}"${sAt} t="inlineStr"><is>${rs}</is></c>`;
    });
  });
  return xml;
}
/** Texto entre aspas para fórmula; nos critérios do SOMASES, * ? e ~ valem como texto. */
const xlTxt = (t, crit) => `"${String(t).replace(crit ? /[~*?]/g : /$^/, "~$&").replace(/"/g, '""')}"`;
/**
 * Prog. x Real com fórmulas: B1 escolhe a semana (aba); cada tipo soma PROG./REAL da aba escolhida pela chave escondida.
 * Disciplinas e tipos são os das três semanas (ordem da estrutura); um tipo sem nada na semana fica com "–".
 */
function abaProgRealFormulas(semanas, atual, st, cab, cabF, novaAba) {
  const { ws, merges, put } = novaAba(), A = c => XLSX.utils.encode_col(c), num = '#,##0.00;-#,##0.00;"–"';
  // Cada fórmula leva o valor já calculado da semana vigente: o Excel em Modo de Exibição Protegida, o celular e os
  // visualizadores que não recalculam mostram os números (MARLON, 17/11/2026: as abas vinham vazias).
  const cel = (t0, r, c, f, s, v) => { ws[XLSX.utils.encode_cell({ r, c })] = v === undefined ? { t: t0, f, s } : { t: typeof v === "number" ? "n" : "s", f, v, s }; };
  const fx = (r, c, f, s, v) => cel("n", r, c, f, s, v), fxs = (r, c, f, s, v) => cel("s", r, c, f, s, v);
  const cur = semanas.find(x => x.nome === atual) || semanas[0], hj = hoje(), isoK = k => addDias(cur.p.inicio, k), nn = v => Number(v) || 0;
  const valTipo = new Map();
  cur.linhas.filter(l => l.t === "a").forEach(a => { const k = chaveTipoExcel(a); if (!valTipo.has(k)) valTipo.set(k, { p: Array(7).fill(0), r: Array(7).fill(0) });
    const v = valTipo.get(k); for (let d = 0; d < 7; d++) { v.p[d] += nn(a.prog?.[d]); v.r[d] += nn(a.real?.[d]); } });
  const SEL = "$B$1", BS = "Base!", KEY = `${BS}$${A(XB.chave)}:$${A(XB.chave)}`, SEM = `${BS}$A:$A`, colB = c => `${BS}$${A(c)}:$${A(c)}`;
  // Disciplina → tipos (união das semanas), como no resumo da tela.
  const grupos = new Map();
  semanas.forEach(x => x.linhas.filter(l => l.t === "a").forEach(a => {
    const k = chaveTipoExcel(a), [d, tipo, und] = k.split("|");
    if (!grupos.has(d)) grupos.set(d, new Map()); grupos.get(d).set(k, { k, tipo, und });
  }));
  const pos = d => { const i = casaBloco(d); return i < 0 ? 999 : i; };
  const ordem = [...grupos.keys()].filter(d => !discOculta(d)).sort((a, b) => pos(a) - pos(b) || a.localeCompare(b, "pt-BR"));
  const cP = k => 2 + k * 2, cR = k => 3 + k * 2, cT = 16, cS = 19, ULT = cS, azul = "1F3FBF", verde = "00804A", fs = "F2F2F2";
  // Linha 1: escolha da semana
  put(0, 0, "SEMANA (escolha) ▶", st({ b: 1, h: "right", f: "FFF2CC" }));
  put(0, 1, atual, { ...st({ b: 1, c: "1F2A44", f: "FFF2CC" }), font: { bold: true, sz: 12, color: { rgb: "1F2A44" } } });
  put(0, 2, "← clique e escolha a semana: o resumo e a aba Pendências mudam juntos", st({ h: "left", c: "7F7F7F" })); merges.push({ s: { r: 0, c: 2 }, e: { r: 0, c: 12 } });
  for (let c = 3; c <= 12; c++) put(0, c, "", st({}));
  // Títulos (linhas 2 a 4): data (número, da segunda-feira da aba escolhida + k), dia, PROG./REAL
  const H = 1, fixo = (c, t) => { put(H, c, t, cab); put(H + 1, c, "", cab); put(H + 2, c, "", cab); merges.push({ s: { r: H, c }, e: { r: H + 2, c } }); };
  fixo(0, "TIPO DE ATIVIDADE"); fixo(1, "UND.");
  for (let k = 0; k < 7; k++) { const c = cP(k), s = k >= 5 ? cabF : cab;
    fx(H, c, `IFERROR(VLOOKUP(${SEL},${BS}$${A(XB.semTab)}:$${A(XB.semTab + 1)},2,FALSE)+${k},"")`, { ...s, numFmt: "dd/mm" }, serialExcel(cur.p.inicio) + k); put(H, c + 1, "", s); merges.push({ s: { r: H, c }, e: { r: H, c: c + 1 } });
    put(H + 1, c, DIAS[k], s); put(H + 1, c + 1, "", s); merges.push({ s: { r: H + 1, c }, e: { r: H + 1, c: c + 1 } });
    put(H + 2, c, "PROG.", s); put(H + 2, c + 1, "REAL", s); }
  put(H, cT, "TOTAL DA SEMANA", cab); put(H, cT + 1, "", cab); put(H, cT + 2, "", cab); merges.push({ s: { r: H, c: cT }, e: { r: H, c: cT + 2 } });
  ["PROG.", "REAL", "% CONCL."].forEach((t, k) => { put(H + 1, cT + k, t, cab); put(H + 2, cT + k, "", cab); merges.push({ s: { r: H + 1, c: cT + k }, e: { r: H + 2, c: cT + k } }); });
  fixo(cS, "SITUAÇÃO (ATÉ ONTEM)");
  const dataRow = H + 1; // linha do Excel com as datas
  let r = H + 3;
  for (const disc of ordem) {
    const escolha = tiposNoResumo(disc), tipos = [...grupos.get(disc).values()].filter(x => !escolha || escolha(x.tipo)).sort((a, b) => a.tipo.localeCompare(b.tipo, "pt-BR"));
    if (!tipos.length) continue;
    put(r, 0, disc, st({ b: 1, h: "left", c: "FFFFFF", f: "1F2A44" })); for (let c = 1; c <= ULT; c++) put(r, c, "", st({ f: "1F2A44" }));
    merges.push({ s: { r, c: 0 }, e: { r, c: ULT } }); r++;
    const r1 = r, somaCol = {}, sits = [];
    for (const x of tipos) {
      const vv = valTipo.get(x.k) || { p: Array(7).fill(0), r: Array(7).fill(0) }, vt = {};
      for (let k = 0; k < 7; k++) { vt[cP(k)] = vv.p[k]; vt[cR(k)] = vv.r[k]; }
      const tpv = vv.p.reduce((a, b) => a + b, 0), trv = vv.r.reduce((a, b) => a + b, 0); vt[cT] = tpv; vt[cT + 1] = trv;
      Object.keys(vt).forEach(c => { somaCol[c] = (somaCol[c] || 0) + vt[c]; });
      let pav = 0, rav = 0; for (let k = 0; k < 7; k++) if (isoK(k) < hj) { pav += vv.p[k]; rav += vv.r[k]; }
      const sitv = tpv === 0 ? "" : trv >= tpv ? "✓ concluído" : pav > 0 && rav < pav ? "● atrasado" : pav === 0 && rav === 0 ? "○ a iniciar" : "● em dia"; sits.push(sitv);
      const R = r + 1, soma = c => `SUMIFS(${colB(c)},${SEM},${SEL},${KEY},${xlTxt(x.k, true)})`;
      put(r, 0, x.tipo, st({ h: "left" })); put(r, 1, x.und, st());
      for (let k = 0; k < 7; k++) { fx(r, cP(k), soma(XB.prog + k), st({ z: num, c: azul }), vv.p[k]); fx(r, cR(k), soma(XB.real + k), st({ z: num, c: verde, b: 1 }), vv.r[k]); }
      const tp = `${A(cT)}${R}`, tr = `${A(cT + 1)}${R}`;
      fx(r, cT, [0, 1, 2, 3, 4, 5, 6].map(k => `${A(cP(k))}${R}`).join("+"), st({ z: num, c: azul, b: 1 }), tpv);
      fx(r, cT + 1, [0, 1, 2, 3, 4, 5, 6].map(k => `${A(cR(k))}${R}`).join("+"), st({ z: num, c: verde, b: 1 }), trv);
      fxs(r, cT + 2, `IF(${tp}=0,"–",MIN(${tr}/${tp},1))`, st({ z: "0.00%", b: 1 }), tpv === 0 ? "–" : Math.min(trv / tpv, 1));
      const ate = f => [0, 1, 2, 3, 4, 5, 6].map(k => `(${A(cP(k))}$${dataRow}<TODAY())*${A(f(k))}${R}`).join("+");
      const pa = `(${ate(cP)})`, ra = `(${ate(cR)})`;
      fxs(r, cS, `IF(${tp}=0,"",IF(${tr}>=${tp},"✓ concluído",IF(AND(${pa}>0,${ra}<${pa}),"● atrasado",IF(AND(${pa}=0,${ra}=0),"○ a iniciar","● em dia"))))`, st({ h: "left", b: 1 }), sitv);
      r++;
    }
    const r2 = r - 1, rot = t => { put(r, 0, t, st({ b: 1, h: "left", f: fs })); put(r, 1, "", st({ f: fs })); merges.push({ s: { r, c: 0 }, e: { r, c: 1 } }); };
    const sub = r + 1; rot("SUBTOTAL — PROGRAMAÇÃO");
    for (let c = 2; c <= cT + 1; c++) fx(r, c, `SUM(${A(c)}${r1 + 1}:${A(c)}${r2 + 1})`, st({ z: num, b: 1, f: fs, c: c === cT || (c - 2) % 2 === 0 ? azul : verde }), somaCol[c] || 0);
    r++;
    const acu = r + 1, acv = {}; rot("PREV. E REAL ACUMULADO");
    for (let k = 0; k < 7; k++) [cP(k), cR(k)].forEach(c => { acv[c] = (k ? acv[c - 2] : 0) + (somaCol[c] || 0);
      fx(r, c, k ? `${A(c - 2)}${acu}+${A(c)}${sub}` : `${A(c)}${sub}`, st({ z: num, b: 1, f: fs, c: c === cP(k) ? azul : verde }), acv[c]); });
    put(r, cT, "", st({ f: fs })); put(r, cT + 1, "", st({ f: fs })); r++;
    for (const [t, linha, base] of [["% REALIZADO DO DIA", sub, somaCol], ["% REALIZADO ACUMULADO", acu, acv]]) {
      rot(t);
      for (let k = 0; k < 7; k++) { const c = cP(k), pb = base[c] || 0; fxs(r, c, `IF(OR(${A(c)}${linha}=0,${A(c)}$${dataRow}>TODAY()),"",${A(c + 1)}${linha}/${A(c)}${linha})`, st({ z: "0.00%", b: 1, f: fs }), pb === 0 || isoK(k) > hj ? "" : (base[c + 1] || 0) / pb); put(r, c + 1, "", st({ f: fs })); merges.push({ s: { r, c }, e: { r, c: c + 1 } }); }
      put(r, cT, "", st({ f: fs })); put(r, cT + 1, "", st({ f: fs })); r++;
    }
    // Quadro da disciplina: % da semana, atrasados e concluídos (colunas % CONCL. e SITUAÇÃO das 4 linhas).
    const sitR = `${A(cS)}${r1 + 1}:${A(cS)}${r2 + 1}`, box = (rr, f, z, v) => { fxs(rr, cT + 2, f, { ...st({ b: 1, f: fs, ...(z ? { z } : {}) }), font: { bold: true, sz: rr === sub - 1 ? 13 : 10, color: { rgb: "000000" } } }, v); put(rr, cS, "", st({ f: fs })); merges.push({ s: { r: rr, c: cT + 2 }, e: { r: rr, c: cS } }); };
    box(sub - 1, `IF(${A(cT)}${sub}=0,"–",${A(cT + 1)}${sub}/${A(cT)}${sub})`, "0.00%", somaCol[cT] ? (somaCol[cT + 1] || 0) / somaCol[cT] : "–");
    box(sub, `"realizado da semana"`, "", "realizado da semana");
    box(sub + 1, `"atrasados: "&COUNTIF(${sitR},"● atrasado")`, "", "atrasados: " + sits.filter(x => x === "● atrasado").length);
    box(sub + 2, `"concluídos: "&COUNTIF(${sitR},"✓ concluído")`, "", "concluídos: " + sits.filter(x => x === "✓ concluído").length);
    r++;
  }
  if (!ordem.length) put(r, 0, "Sem atividades nas semanas exportadas.", st({ h: "left" }));
  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(r - 1, H + 2), c: ULT } });
  ws["!merges"] = merges;
  ws["!cols"] = [34, 9, ...Array(14).fill(9), 11, 11, 11, 16].map(w => ({ wch: w }));
  ws["!freeze"] = { xSplit: 2, ySplit: H + 3 };
  return ws;
}
const PEND_TIT = ["SEMANA", "DIA", "DATA", "WBS", "ATIVIDADE", "DISCIPLINA", "ATIVO", "ENCARREGADO", "CAUSA", "PENDÊNCIA / IMPACTO", "RESPONSÁVEL PELA TRATATIVA", "DATA DA TRATATIVA", "STATUS"];
/** Colunas da aba Base: atividades (A..W), pendências (Y..AL, Nº em AL) e semanas (AN:AO). */
const XB = { chave: 5, prog: 6, real: 13, pend: 24, pendN: 37, semTab: 39 };
/**
 * Aba Base: uma linha por atividade de cada semana exportada (PROG./REAL por dia, só valores), as pendências das
 * semanas (a coluna Nº numera as da semana escolhida em Prog. x Real!B1) e a tabela semana → segunda-feira.
 */
function abaBaseExcel(semanas, st, cab, novaAba, atual, comPend) {
  const { ws, merges, put } = novaAba(), SEL = "'Prog. x Real'!$B$1", n = v => Number(v) || 0, A = c => XLSX.utils.encode_col(c);
  const sec = (c1, c2, t) => { put(0, c1, t, st({ b: 1, c: "FFFFFF", f: "14285A", h: "left" })); for (let c = c1 + 1; c <= c2; c++) put(0, c, "", st({ f: "14285A" })); merges.push({ s: { r: 0, c: c1 }, e: { r: 0, c: c2 } }); };
  // Atividades
  sec(0, XB.real + 6, "ATIVIDADES DAS SEMANAS (base do Prog. x Real) — valores exportados do sistema, não editar");
  ["SEMANA", "DISCIPLINA", "TIPO", "UND", "WBS", "CHAVE (DISC|TIPO|UND)"].forEach((t, c) => put(1, c, t, cab));
  DIAS.forEach((d, k) => { put(1, XB.prog + k, "PROG. " + d, cab); put(1, XB.real + k, "REAL " + d, cab); });
  put(1, XB.real + 7, "ATIVIDADE", cab);
  let r = 2;
  semanas.forEach(x => x.linhas.filter(l => l.t === "a").forEach(a => {
    const k = chaveTipoExcel(a), [d, tipo, und] = k.split("|");
    [x.nome, d, tipo, und, a.wbs || "", k].forEach((v, c) => put(r, c, v, st({ h: "left" })));
    for (let j = 0; j < 7; j++) {
      put(r, XB.prog + j, n(a.prog?.[j]) ? n(a.prog[j]) : "", st({ z: "#,##0.00" }));
      const rv = a.real?.[j], lanc = rv != null && rv !== "";
      put(r, XB.real + j, lanc ? n(rv) : "", st({ z: "#,##0.00" }));
    }
    put(r, XB.real + 7, a.atividade || "", st({ h: "left" }));
    r++;
  }));
  let fim = r;
  // Pendências
  if (comPend) {
    const P0 = XB.pend; let nAtual = 0;
    sec(P0, XB.pendN, "PENDÊNCIAS DAS SEMANAS (base da aba Pendências)");
    [...PEND_TIT, "Nº NA SEMANA"].forEach((t, c) => put(1, P0 + c, t, cab));
    let rp = 2;
    semanas.forEach(x => pendenciasParaPareto(x.p, x.linhas, true).sort((a, b) => (a.dia ?? -1) - (b.dia ?? -1)).forEach(q => {
      [x.nome, q.dia == null ? "GERAL" : DIAS[q.dia], q.dia == null ? "" : dataBR(addDias(x.p.inicio, q.dia)), q.a.wbs || "", q.a.atividade || "", q.a.disciplina || "", q.a.ativo || "", q.a.encarregado || "",
        q.causa, q.texto, q.resp, q.data ? dataBR(q.data) : "", q.st].forEach((v, c) => put(rp, P0 + c, v, st({ h: "left" })));
      const cA = `$${A(P0)}`;
      ws[XLSX.utils.encode_cell({ r: rp, c: XB.pendN })] = { t: "n", f: `IF(${cA}${rp + 1}=${SEL},COUNTIF(${cA}$3:${cA}${rp + 1},${SEL}),"")`, s: st({}), ...(x.nome === atual ? { v: ++nAtual } : { t: "s", v: "" }) };
      rp++;
    }));
    fim = Math.max(fim, rp);
  }
  // Semana → segunda-feira (datas do Prog. x Real)
  sec(XB.semTab, XB.semTab + 1, "SEMANAS");
  put(1, XB.semTab, "SEMANA", cab); put(1, XB.semTab + 1, "SEGUNDA-FEIRA", cab);
  semanas.forEach((x, i) => { put(2 + i, XB.semTab, x.nome, st()); put(2 + i, XB.semTab + 1, serialExcel(x.p.inicio), st({ z: "dd/mm/yyyy" })); });
  fim = Math.max(fim, 2 + semanas.length);
  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(fim - 1, 2), c: XB.semTab + 1 } });
  ws["!merges"] = merges;
  const w = Array(XB.semTab + 2).fill(10);
  [10, 22, 22, 7, 11, 40].forEach((v, c) => { w[c] = v; }); w[XB.real + 7] = 50; w[XB.real + 8] = 3; w[XB.pend - 1] = 3;
  [10, 8, 11, 10, 50, 18, 16, 20, 22, 50, 24, 14, 15, 10].forEach((v, c) => { w[XB.pend + c] = v; }); w[XB.semTab - 1] = 3; w[XB.semTab] = 12; w[XB.semTab + 1] = 14;
  ws["!cols"] = w.map(v => ({ wch: v }));
  ws["!freeze"] = { xSplit: 0, ySplit: 2 };
  return ws;
}
/** Aba Pendências: mostra, com fórmulas, as pendências da semana escolhida em Prog. x Real!B1. */
function abaPendenciasFormulas(semanas, st, cab, novaAba, atual) {
  const { ws, merges, put } = novaAba(), SEL = "'Prog. x Real'!$B$1", B = "Base!", nCols = PEND_TIT.length - 1, AP = c => XLSX.utils.encode_col(XB.pend + c);
  const cur = semanas.find(x => x.nome === atual) || semanas[0];
  const vals = pendenciasParaPareto(cur.p, cur.linhas, true).sort((a, b) => (a.dia ?? -1) - (b.dia ?? -1)).map(q =>
    [q.dia == null ? "GERAL" : DIAS[q.dia], q.dia == null ? "" : dataBR(addDias(cur.p.inicio, q.dia)), q.a.wbs || "", q.a.atividade || "", q.a.disciplina || "", q.a.ativo || "", q.a.encarregado || "",
      q.causa, q.texto, q.resp, q.data ? dataBR(q.data) : "", q.st].map(v => String(v ?? "")));
  const n = Math.max(1, ...semanas.map(x => pendenciasParaPareto(x.p, x.linhas, true).length));
  ws.A1 = { t: "s", f: `"PENDÊNCIAS / IMPACTOS — SEMANA "&${SEL}&" — "&COUNTIF(${B}$${AP(0)}:$${AP(0)},${SEL})&" pendência(s)   (troque a semana em Prog. x Real › B1)"`, v: `PENDÊNCIAS / IMPACTOS — SEMANA ${cur.nome} — ${vals.length} pendência(s)   (troque a semana em Prog. x Real › B1)`,
    s: { ...st({ b: 1, h: "left", c: "FFFFFF", f: "14285A" }), font: { bold: true, sz: 13, color: { rgb: "FFFFFF" } } } };
  for (let c = 1; c < nCols; c++) put(0, c, "", st({ f: "14285A" })); merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: nCols - 1 } });
  PEND_TIT.slice(1).forEach((t, c) => put(1, c, t, st({ b: 1, c: "14285A", f: "DCE3F1" })));
  for (let i = 0; i < n; i++) { const r = i + 2;
    for (let c = 0; c < nCols; c++) { const col = AP(c + 1), cn = XLSX.utils.encode_col(XB.pendN);
      ws[XLSX.utils.encode_cell({ r, c })] = { t: "s", f: `IFERROR(INDEX(${B}$${col}:$${col},MATCH(${i + 1},${B}$${cn}:$${cn},0))&"","")`, v: vals[i]?.[c] ?? "", s: st({ h: c === 3 || c === 8 ? "left" : "center", ...(c === nCols - 1 ? { b: 1 } : {}) }) }; } }
  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: n + 1, c: nCols - 1 } });
  ws["!merges"] = merges;
  ws["!cols"] = [8, 11, 10, 50, 18, 16, 20, 22, 50, 24, 14, 15].map(w => ({ wch: w }));
  ws["!freeze"] = { xSplit: 0, ySplit: 2 };
  ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 1, c: 0 }, e: { r: n + 1, c: nCols - 1 } }) };
  return ws;
}
/**
 * Aba Programação no modelo da planilha de campo do MARLON (16/11/2026): cabeçalho com título, contrato, data status e
 * revisão; legenda das cores do %; colunas EDT/WBS, ATIVO, DISCIPLINA, TIPO, ATIVIDADE, UND, SUPERVISOR, ENCARREGADO,
 * DISTRIB., os dias com data e TOTAL SEMANA; resumos com o % P/R por dia (N1 cinza-escuro, N2 azul, N3 azul-claro);
 * atividades com PROG. (azul) e REAL (verde); à direita, separadas por uma coluna, as PENDÊNCIAS POR DIA; filtro nos títulos.
 */
function abaProgramacaoExcel(p, linhas, st, novaAba, corSt) {
  const { ws, merges, put } = novaAba(), n = v => Number(v) || 0, hojeIso = hoje(), iso = d => addDias(p.inicio, d);
  const AZ = "1F2A44", cab = st({ b: 1, c: "FFFFFF", f: AZ }), cabF = st({ b: 1, c: "FFC000", f: AZ });
  // Modelo do MARLON (17/11/2026): sem a coluna SUPERVISOR; o supervisor vai no título do resumo N2 ("| SUP:") e o
  // encarregado no N3 ("| ENC:"), com cor própria.
  // MARLON (06/12/2026): voltam as colunas DESENHO e SUPERVISOR (download e anexo do e-mail), para a planilha
  // exportada voltar inteira na importação. O "| SUP:" do N2 e o "| ENC:" do N3 continuam nos títulos.
  const COLS = ["EDT / WBS", "DESENHO", "ATIVO", "DISCIPLINA", "TIPO", "ATIVIDADE", "UND", "SUPERVISOR", "ENCARREGADO", "DISTRIB."];
  const CI = Object.fromEntries(COLS.map((t, k) => [t, k]));
  const ricos = ws["!ricos"] = [];
  // Conta cliente (pedido do MARLON, 16/11/2026): a exportação vai só até a coluna TOTAL SEMANA (sem pendências).
  const soAteTotal = ehCliente();
  const C_D = COLS.length, C_T = C_D + 7, temGeral = !soAteTotal && linhas.some(l => l.t === "a" && String(l.pendencia || "").trim());
  const C_G = C_T + 2, nG = temGeral ? FIN.length : 0, C_P = C_G + nG + (temGeral ? 1 : 0), ULT = C_P + 6; // C_T+1 = coluna separadora
  const semN = (String(p.semana || "").match(/\d+/) || [""])[0], cf = cfgConta();
  // ---- Cabeçalho do documento (linhas 0 a 3) no modelo do MARLON (17/11/2026): logotipo | título em 2 linhas |
  // Contrato e Data status | PMO / PROGRAMAÇÃO SEMANAL, REV. e PÁG. O logotipo (Configurações) entra no posProcessarXlsx.
  const C_TI = 2, C_TF = soAteTotal ? 4 : C_D - 1, C_K = C_D, C_M = C_D + 4, H0 = 3;
  const caixa = (r1, c1, r2, c2, v, s) => { for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) put(r, c, r === r1 && c === c1 ? v : "", s); if (r2 > r1 || c2 > c1) merges.push({ s: { r: r1, c: c1 }, e: { r: r2, c: c2 } }); };
  // Rótulo e valor formam uma caixa só (sem linha entre eles), como na planilha.
  const semB = (o, lado) => { const bd = { ...o.border }; delete bd[lado]; return { ...o, border: bd }; };
  const rotulo = { ...semB(st({ c: "404040" }), "bottom"), alignment: { vertical: "bottom", horizontal: "center" }, font: { sz: 8, color: { rgb: "404040" } } };
  const valor = { ...semB(st({ b: 1 }), "top"), alignment: { vertical: "top", horizontal: "center" }, font: { bold: true, sz: 10, color: { rgb: "000000" } } };
  const cimaV = { ...semB(st({ b: 1 }), "bottom"), alignment: { vertical: "bottom", horizontal: "center" }, font: { bold: true, sz: 10, color: { rgb: "000000" } } };
  caixa(0, 0, H0, 1, logoRelatorio() ? "" : String(cf.empresa || ""), { ...st({ b: 1, c: AZ }), font: { bold: true, sz: 14, color: { rgb: AZ } } });
  const linha2 = String(cf.obra || cf.empresa || "").toUpperCase();
  caixa(0, C_TI, H0, C_TF, `PROGRAMAÇÃO SEMANAL - SEMANA ${semN || p.semana}${p.tecnico ? " • " + String(p.tecnico).toUpperCase() : ""}${linha2 ? "\n" + linha2 : ""}`,
    { ...st({ b: 1 }), font: { bold: true, sz: 12, color: { rgb: "1A1A1A" } } });
  if (!soAteTotal) {
    caixa(0, C_K, 0, C_M - 1, "Contrato:", rotulo); caixa(1, C_K, 1, C_M - 1, String(cf.contrato || ""), valor);
    caixa(2, C_K, 2, C_M - 1, "Data Status:", rotulo); caixa(H0, C_K, H0, C_M - 1, dataBR(hojeIso), valor);
    caixa(0, C_M, 0, C_T, "PMO", cimaV); caixa(1, C_M, 1, C_T, "PROGRAMAÇÃO SEMANAL", valor);
    caixa(2, C_M, 2, C_T, "REV.: 00", cimaV); caixa(H0, C_M, H0, C_T, "PÁG.: 1 DE 1", valor);
  }
  // Legenda do % realizado (cor do R nos resumos)
  const LEG = [["> 100%", "1F4E79"], ["90% a 100%", "00B050"], ["75% a 90%", "BF8F00"], ["< 75%", "C00000"]];
  const C_L = soAteTotal ? 5 : C_P; // cliente: legenda ao lado do título, dentro das colunas até o TOTAL
  if (soAteTotal) for (let r = 0; r <= H0; r++) for (let c = 9; c <= C_T; c++) put(r, c, "", st());
  put(0, C_L, "LEGENDA DO % REALIZADO (R)", st({ b: 1, f: "F2F2F2" })); for (let c = C_L + 1; c <= C_L + 3; c++) put(0, c, "", st({ f: "F2F2F2" })); merges.push({ s: { r: 0, c: C_L }, e: { r: 0, c: C_L + 3 } });
  LEG.forEach(([t, cor], k) => put(1, C_L + k, "● " + t, st({ b: 1, c: cor })));
  // Em fundo escuro (resumos N1 e N2) as mesmas faixas em tons claros, para dar leitura.
  const LEG_CLARA = ["9DC3E6", "92D050", "FFD966", "FF8F8F"];
  const corPct = (rv, pv, escuro) => { if (!(pv > 0)) return "000000"; const x = rv / pv, k = x > 1.0001 ? 0 : x >= 0.9 ? 1 : x >= 0.75 ? 2 : 3; return escuro ? LEG_CLARA[k] : LEG[k][1]; };
  // ---- Títulos da tabela (linhas 3 a 5)
  const H = 4, cab3 = (c, t, s = cab) => { put(H, c, t, s); put(H + 1, c, "", s); put(H + 2, c, "", s); merges.push({ s: { r: H, c }, e: { r: H + 2, c } }); };
  COLS.forEach((t, c) => cab3(c, t));
  put(H, C_D, `Programação Vigente - ${p.semana}`, cab); for (let c = C_D + 1; c < C_T; c++) put(H, c, "", cab); merges.push({ s: { r: H, c: C_D }, e: { r: H, c: C_T - 1 } });
  DIAS.forEach((d, i) => { put(H + 1, C_D + i, curta(iso(i)), i >= 5 ? cabF : cab); put(H + 2, C_D + i, d, i >= 5 ? cabF : cab); });
  cab3(C_T, "TOTAL SEMANA");
  if (temGeral) FIN.forEach((t, k) => cab3(C_G + k, t));
  put(H, C_P, "PENDÊNCIAS POR DIA", cab); for (let c = C_P + 1; c <= ULT; c++) put(H, c, "", cab); merges.push({ s: { r: H, c: C_P }, e: { r: H, c: ULT } });
  DIAS.forEach((d, i) => { put(H + 1, C_P + i, curta(iso(i)), i >= 5 ? cabF : cab); put(H + 2, C_P + i, d, i >= 5 ? cabF : cab); });
  // ---- Linhas
  const ESTILO_N = [{ f: "404040", c: "FFFFFF" }, { f: "1F1FA8", c: "FFFFFF" }, { f: "DDEBF7", c: "1F2A44" }];
  const txtPend = x => { const c = causaDoTexto(x.t); return [c.causa && c.explicita ? `[${c.causa}]` : "", c.texto, x.r ? `Resp.: ${x.r}` : "", x.d ? `Tratativa: ${dataBR(x.d)}` : "", x.s ? `Status: ${x.s}` : ""].filter(Boolean).join("\n"); };
  const unico = (lista, k) => { const v = [...new Set(lista.map(a => String(a[k] || "").trim()).filter(Boolean))]; return v.length === 1 ? v[0] : ""; };
  const filhosDe = idx => { const out = [], nv = linhas[idx].nivel; for (let k = idx + 1; k < linhas.length; k++) { const x = linhas[k]; if (x.t === "r" && x.nivel <= nv) break; if (x.t === "a") out.push(x); } return out; };
  const vazioPend = (r, f) => { for (let c = C_T + 1; c <= ULT; c++) { const s2 = c === C_T + 1 || (temGeral && c === C_G + nG) ? st({}) : st({ f }); put(r, c, "", s2); put(r + 1, c, "", s2); } };
  let r = H + 3;
  linhas.forEach((l, idx) => {
    if (l.t === "r") {
      const E = ESTILO_N[l.nivel - 1] || ESTILO_N[2], f = E.f, tot = somar(l.prog), fs = filhosDe(idx);
      const s1 = st({ b: 1, c: E.c, f });
      put(r, 0, l.wbs, s1); put(r + 1, 0, "", s1); merges.push({ s: { r, c: 0 }, e: { r: r + 1, c: 0 } });
      const sup = l.nivel === 2 ? unico(fs, "supervisor") : "", enc = l.nivel >= 3 ? unico(fs, "encarregado") : "";
      // O título do MARLON às vezes já traz "| SUP: …" / "| ENC: …" ou "| NOME DO ENCARREGADO": não repete, só colore.
      const { base, extra } = tituloComResponsavel(l.titulo, sup, enc);
      put(r, 1, base + extra, st({ b: 1, h: "left", c: E.c, f }));
      if (extra) ricos.push({ ref: XLSX.utils.encode_cell({ r, c: 1 }), runs: [{ t: base, b: 1, c: E.c }, { t: extra, b: 1, c: /SUP\s*:/i.test(extra) ? "FF3B3B" : "0000FF" }] });
      merges.push({ s: { r, c: 1 }, e: { r: r + 1, c: CI.ATIVIDADE } });
      [[CI.UND, "-"], [CI.SUPERVISOR, sup.toUpperCase()], [CI.ENCARREGADO, enc.toUpperCase()]].forEach(([c, v]) => { put(r, c, v, s1); put(r + 1, c, "", s1); merges.push({ s: { r, c }, e: { r: r + 1, c } }); });
      const escuro = l.nivel < 3;
      put(r, C_D - 1, "P", st({ b: 1, c: escuro ? "FFFFFF" : "0070C0", f })); put(r + 1, C_D - 1, "R", st({ b: 1, c: escuro ? "FF5B5B" : "00B050", f }));
      for (let d = 0; d < 7; d++) {
        const pv = tot ? n(l.prog[d]) / tot : 0, rv = tot ? n(l.real[d]) / tot : 0, temR = iso(d) <= hojeIso || n(l.real[d]) > 0;
        put(r, C_D + d, pv, st({ b: 1, c: E.c, f, z: "0.00%" }));
        put(r + 1, C_D + d, temR ? rv : "", st({ b: 1, f, z: "0.00%", c: temR && pv > 0 ? corPct(rv, pv, l.nivel < 3) : E.c }));
      }
      const tr = tot ? somar(l.real) / tot : 0;
      put(r, C_T, tot ? 1 : 0, st({ b: 1, c: E.c, f, z: "0.00%" })); put(r + 1, C_T, tr, st({ b: 1, f, z: "0.00%", c: tot ? corPct(tr, 1, l.nivel < 3) : E.c }));
      vazioPend(r, f);
    } else {
      const fixos = [[l.wbs, st({ b: 1, c: "FFFFFF", f: "3A3A3A" })], [l.desenho, st()], [l.ativo, st()], [l.disciplina, st()], [l.tipo, st({ h: "left" })], [l.atividade, st({ h: "left" })], [l.und, st({ f: "A6A6A6" })], [l.supervisor, st()], [l.encarregado, st()]];
      fixos.forEach(([v, s2], c) => { put(r, c, v, s2); put(r + 1, c, "", s2); merges.push({ s: { r, c }, e: { r: r + 1, c } }); });
      put(r, C_D - 1, "PROG.", st({ b: 1, c: "0070C0" })); put(r + 1, C_D - 1, "REAL", st({ b: 1, c: "00804A" }));
      for (let d = 0; d < 7; d++) {
        const pv = l.prog[d], rv = l.real[d];
        // MARLON (17/11/2026): 0,00 só onde o avanço foi lançado zerado; dia sem lançamento fica em branco.
        const lancado = rv != null && rv !== "", baixo = n(pv) > 0 && n(rv) < n(pv);
        put(r, C_D + d, n(pv) ? n(pv) : "", st(n(pv) ? { b: 1, c: "1F3FBF", f: "B4C6E7", z: "#,##0.00" } : {}));
        put(r + 1, C_D + d, lancado ? n(rv) : "", st(!lancado ? {} : baixo ? { b: 1, c: "C00000", f: "F8CBAD", z: "#,##0.00" } : { b: 1, c: "1E5631", f: "A9D08E", z: "#,##0.00" }));
      }
      const tp = somar(l.prog), tr = somar(l.real);
      put(r, C_T, tp, st({ b: 1, c: "0070C0", z: "#,##0.00" })); put(r + 1, C_T, tr, st({ b: 1, c: tr > 0 ? "00804A" : "C00000", z: "#,##0.00" }));
      put(r, C_T + 1, "", st({})); put(r + 1, C_T + 1, "", st({}));
      if (temGeral) finais(l).forEach((v, k) => { const c = C_G + k, s2 = st({ h: "left" }); put(r, c, v, s2); put(r + 1, c, "", s2); merges.push({ s: { r, c }, e: { r: r + 1, c } }); });
      [0, 1, 2, 3, 4, 5, 6].map(d => pendDoDia(l, d, iso(d))).forEach((x, d) => { const c = C_P + d, s2 = st({ h: "left", ...(x && corSt(x.s) ? { f: corSt(x.s) } : {}) }); put(r, c, x ? txtPend(x) : "", s2); put(r + 1, c, "", s2); merges.push({ s: { r, c }, e: { r: r + 1, c } }); });
    }
    r += 2;
  });
  if (soAteTotal) { Object.keys(ws).forEach(k => { if (k[0] !== "!" && XLSX.utils.decode_cell(k).c > C_T) delete ws[k]; }); for (let k = merges.length - 1; k >= 0; k--) if (merges[k].s.c > C_T) merges.splice(k, 1); }
  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(r - 1, H + 2), c: soAteTotal ? C_T : ULT } });
  ws["!merges"] = merges;
  ws["!cols"] = [10, 18, 16, 14, 22, 60, soAteTotal ? 12 : 7, 16, 20, 12, ...Array(7).fill(10), 12, 3, ...(temGeral ? [40, 20, 13, 15, 3] : []), ...Array(7).fill(30)].map(w => ({ wch: w }));
  ws["!freeze"] = { xSplit: C_D, ySplit: H + 3 };
  ws["!rows"] = [{ hpt: 20 }, { hpt: 20 }, { hpt: 20 }, { hpt: 20 }];
  ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: H + 2, c: 0 }, e: { r: Math.max(r - 1, H + 2), c: C_T } }) };
  return ws;
}
/**
 * Título do resumo + responsável: "| SUP: NOME" (N2) ou "| ENC: NOME" (N3). Se o título já tem "| SUP:"/"| ENC:", usa o
 * dele; se termina com "| NOME" do encarregado, vira "| ENC: NOME"; senão acrescenta o responsável único do grupo.
 */
function tituloComResponsavel(titulo, sup, enc) {
  const t = String(titulo || "");
  const m = t.match(/^(.*?)(\s*\|\s*(?:SUP|ENC)\s*:.*)$/i);
  if (m) return { base: m[1], extra: m[2].replace(/^\s*/, " ") };
  const nome = (sup || enc || "").trim(); if (!nome) return { base: t, extra: "" };
  const rot = sup ? "SUP" : "ENC", pedacos = t.split("|").map(x => x.trim());
  const k = pedacos.findIndex((x, i) => i > 0 && x.toUpperCase() === nome.toUpperCase());
  if (k > 0) return { base: pedacos.filter((_, i) => i !== k).join(" | "), extra: ` | ${rot}: ${nome.toUpperCase()}` };
  return { base: t, extra: ` | ${rot}: ${nome.toUpperCase()}` };
}
const serialExcel = iso => Math.round((Date.parse(iso + "T00:00:00Z") - Date.UTC(1899, 11, 30)) / 864e5);
const chaveTipoExcel = a => [String(a.disciplina || "").trim().toUpperCase() || "SEM DISCIPLINA", String(a.tipo || "").trim().toUpperCase() || "SEM TIPO", String(a.und || "").trim()].join("|");

function baixarPdf() {
  if (!window.jspdf) return alert("Não foi possível carregar o gerador de PDF (sem internet?).");
  fecharMenus();
  estado.expFiltro = true; let p; try { p = semanaExportada(); } finally { estado.expFiltro = false; } if (!p) return;
  const linhas = linhasExportacao(p);
  const doc = new jspdf.jsPDF({ orientation: "landscape", unit: "pt", format: "a3" });
  // Cores dos resumos iguais às da tela (Configurações › Cores dos níveis; padrão = paleta do 6WLA), pedido do MARLON, 06/12/2026.
  const rgb = h => { const n = parseInt(String(h).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const cinza = coresSem().map(rgb), fonteN = fontesSem().map(rgb);
  const ind = indicadores(linhas.filter(l => l.t === "a"), diasValidos(p, null), SEMANA_TODA);
  doc.setFontSize(15); doc.text(`Programação Vigente - ${p.semana}${p.disc ? " • " + p.disc : ""}${p.tecnico ? " • " + p.tecnico : ""}`, 20, 32);
  doc.setFontSize(9); doc.setTextColor(90);
  doc.text(`Semana de ${dataBR(p.inicio)} a ${dataBR(addDias(p.inicio, 6))} • ${linhas.filter(l => l.t === "a").length} atividade(s) • PPC ${pct(ind.ppc)} • IPC ${pct(ind.ipc)} • gerado em ${new Date().toLocaleString("pt-BR")}`, 20, 46);
  doc.setTextColor(0);
  const head = [[...CAB.map(t => ({ content: t, rowSpan: 2 })), ...DIAS.map((d, i) => curta(addDias(p.inicio, i))), { content: "TOTAL", rowSpan: 2 }, ...(ehCliente() ? [] : FIN.map(t => ({ content: t, rowSpan: 2 })))], DIAS];
  const body = [];
  for (const l of linhas) {
    if (l.t === "r") {
      const tot = somar(l.prog), f = cinza[l.nivel - 1] || cinza[2];
      const c = v => tot ? pct((Number(v) || 0) / tot) : "";
      const s = { fillColor: f, fontStyle: "bold", textColor: fonteN[l.nivel - 1] || fonteN[2] };
      body.push([{ content: l.wbs, rowSpan: 2, styles: s }, { content: (l.nivel <= 2 ? "» " : "") + l.titulo, colSpan: 9, rowSpan: 2, styles: { ...s, halign: "left" } }, { content: "PROG.", styles: s }, ...l.prog.map(v => ({ content: c(v), styles: s })), { content: tot ? "100%" : "", styles: s }, ...(ehCliente() ? [] : [{ content: "", colSpan: FIN.length, rowSpan: 2, styles: s }])]);
      body.push([{ content: "REAL.", styles: s }, ...l.real.map(v => ({ content: c(v), styles: s })), { content: c(somar(l.real)), styles: s }]);
    } else {
      const fix = [l.wbs, l.edt, l.desenho, l.ativo, l.disciplina, l.tipo, l.atividade, l.und, l.supervisor, l.encarregado].map((v, i) => ({ content: v || "", rowSpan: 2, styles: i === 0 ? { fontStyle: "bold" } : i === 7 ? { fillColor: [166, 166, 166] } : (i === 6 || i === 5) ? { halign: "left" } : {} }));
      const tr = somar(l.real);
      body.push([...fix, { content: "PROG.", styles: { textColor: [0, 112, 192], fontStyle: "bold" } }, ...l.prog.map(v => ({ content: fmtU(v, l), styles: v ? { fillColor: [180, 198, 231], textColor: [31, 63, 191], fontStyle: "bold" } : { fillColor: [208, 206, 206] } })), { content: ehPct(l) ? totU(somar(l.prog), l) : num(somar(l.prog), 2), styles: { textColor: [0, 112, 192], fontStyle: "bold" } },
        ...(ehCliente() ? [] : finais(l)).map(v => ({ content: v, rowSpan: 2, styles: { halign: "left" } }))]);
      body.push([{ content: "REAL", styles: { textColor: [0, 176, 80], fontStyle: "bold" } }, ...l.real.map(v => ({ content: fmtRealU(v, l), styles: v != null ? { fillColor: [169, 208, 142], fontStyle: "bold" } : { fillColor: [208, 206, 206] } })), { content: ehPct(l) ? totU(tr, l) : num(tr, 2), styles: { textColor: tr > 0 ? [0, 176, 80] : [255, 0, 0], fontStyle: "bold" } }]);
    }
  }
  const base = [28, 42, 66, 48, 42, 54, 160, 24, 50, 58, 30, 30, 30, 30, 30, 30, 30, 30, 36, 124, 60, 44, 52];
  const nCols = CAB.length + DIAS.length + 1 + (ehCliente() ? 0 : FIN.length), larg = base.slice(0, nCols);
  while (larg.length < nCols) larg.push(60);
  const fator = (doc.internal.pageSize.getWidth() - 40) / larg.reduce((a, b) => a + b, 0);
  doc.autoTable({
    head, body, startY: 56, theme: "grid", margin: { left: 20, right: 20 },
    styles: { fontSize: 6.5, cellPadding: 2, valign: "middle", halign: "center", lineColor: [158, 158, 158], lineWidth: 0.4, overflow: "linebreak" },
    headStyles: { fillColor: [31, 42, 68], textColor: 255, fontStyle: "bold", halign: "center" },
    // Larguras de base esticadas na mesma proporção até ocupar a folha toda, sem sobra na lateral (pedido do MARLON, 06/12/2026).
    columnStyles: Object.fromEntries(larg.map((w, i) => [i, { cellWidth: w * fator }])),
    rowPageBreak: "avoid"
  });
  doc.save(`Programacao_${p.semana}_${p.inicio}${p.disc ? "_" + sufixoTecnico({ tecnico: p.disc }).slice(1) : ""}${sufixoTecnico(p)}.pdf`);
}
