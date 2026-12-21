// ------------------------------------------------------------------ Dashboard (mesmos cálculos do Painel.kt)
const Painel = {
  // Dias de trabalho em [ini, fim]: conta por semanas inteiras a partir de uma segunda-feira de referência.
  _ate(x, n) { const A = -3 - 7 * 20000; if (x < A) return 0; const k = x - A + 1; return Math.floor(k / 7) * n + Math.min(k % 7, n); },
  dias(ini, fim, p) { return fim < ini ? 0 : this._ate(fim, p.dias) - this._ate(ini - 1, p.dias); },
  fracao(ini, fim, pI, pF, p) {
    const a = Math.max(ini, pI), b = Math.min(fim, pF); if (b < a) return 0;
    const tot = this.dias(ini, fim, p);
    return tot === 0 ? (b - a + 1) / (fim - ini + 1) : this.dias(a, b, p) / tot;
  },
  balanco(atvs, aloc, ind, ini, fim, p) {
    const abertas = atvs.filter(a => !a.encerrada), ids = new Set(abertas.map(a => a.id)), porAtv = {};
    aloc.filter(x => ids.has(x.atividadeId)).forEach(x => (porAtv[x.atividadeId] = porAtv[x.atividadeId] || []).push(x));
    let nec = 0, disp = 0, est = 0;
    for (const a of abertas) {
      if (a.hh != null) nec += a.hh * this.fracao(a.inicio, a.fim, ini, fim, p);
      const al = porAtv[a.id];
      if (!al || !al.length) {
        const e = a.efetivo > 0 && p.jornada > 0 ? a.efetivo * p.jornada * this.dias(Math.max(a.inicio, ini), Math.min(a.fim, fim), p) : 0;
        disp += e; est += e;
      } else al.forEach(x => { const hh = x.quantidade > 0 && x.horasDia > 0 && x.dias > 0 ? x.quantidade * x.horasDia * x.dias : 0; disp += hh * this.fracao(x.inicio, x.fim, ini, fim, p); });
    }
    const encs = new Set(abertas.map(a => a.encarregadoId).filter(Boolean));
    disp -= ind.filter(i => encs.has(i.encarregadoId) && i.data >= ini && i.data <= fim).reduce((s, i) => s + (Number(i.hhIndisponiveis) || 0), 0);
    return balanco(nec, Math.max(0, disp), est);
  }
};
function balanco(nec, disp, est = 0) {
  const u = disp > 0 ? nec / disp * 100 : null;
  return { nec, disp, est, u, saldo: disp - nec, sit: u == null ? "SEM_DADOS" : u > 100.5 ? "DEFICIT" : u >= 99.5 ? "LIMITE" : "FOLGA" };
}
const SITUACAO = { SEM_DADOS: "Sem capacidade cadastrada", FOLGA: "Demanda cabe na capacidade", LIMITE: "Capacidade integralmente comprometida", DEFICIT: "Déficit de capacidade" };

/** Dashboard = painel da programação semanal: PPC/IPC, programado × realizado por dia, curva S por disciplina. */
// Abas pedidas pelo MARLON (02/12/2026): sem "Visão geral"; PPC/IPC junto do Prog. x Real; Curva S junto do Histórico.
// 14/12/2026 (MARLON): o Dashboard deixou de existir; estas abas ficam na Programação, depois de Programação | Resumo
// (o "Resumo Prog. x Real" é a própria aba Resumo).
// 14/12/2026 (MARLON): Curvas S, Histórico PPC/IPC e Paretos juntos numa aba só, "Gráficos", cada par lado a lado.
const DASH_ABAS = [["progreal", "PPC, IPC e Prog. x Real"], ["ofpend", "Ofensores"], ["interf", "Interferências"],
  ["graficos", "Gráficos"]];
const DASH_ABA_ANTIGA = { curvas: "graficos", paretos: "graficos", pareto: "graficos", paretopend: "graficos", historico: "graficos" };
function dashAba() {
  if (estado.dashAba == null) { try { estado.dashAba = localStorage.getItem("vertice_dash_aba") || ""; } catch (e) { estado.dashAba = ""; } }
  if (DASH_ABA_ANTIGA[estado.dashAba]) estado.dashAba = DASH_ABA_ANTIGA[estado.dashAba];
  if (!DASH_ABAS.some(([k]) => k === estado.dashAba)) estado.dashAba = DASH_ABAS[0][0];
  return estado.dashAba;
}
function telaDashboard() {
  const t = { titulo: (DASH_ABAS.find(([k]) => k === dashAba()) || [, "Indicadores"])[1], sub: "Indicadores da programação semanal" };
  const abasD = a => abasProgramacao("d_" + a);
  const p = programacaoAtual();
  if (!p) return { ...t, html: semProgramacao() };
  if (estado.dia == null || estado.diaSemana !== p.id) { estado.dia = diaPadrao(p); estado.diaSemana = p.id; }
  const todas = filtrarLinhas(p), dia = estado.dia;
  const discs = [...new Map(todas.filter(l => l.t === "a" && String(l.disciplina || "").trim()).map(l => [String(l.disciplina).trim().toUpperCase(), String(l.disciplina).trim()])).values()].sort((a, b) => a.localeCompare(b));
  if (estado.dashDisc && !discs.some(d => d.toUpperCase() === estado.dashDisc.toUpperCase())) estado.dashDisc = "";
  const linhas = linhasDaDisciplina(todas, estado.dashDisc);
  const filtros = `<div class="cartao"><div class="filtros">${seletorSemana()}
      <label>Dia<select onchange="estado.dia=Number(this.value);desenhar()">${DIAS.map((d, i) => `<option value="${i}" ${i === dia ? "selected" : ""}>${d} ${curta(addDias(p.inicio, i))}</option>`).join("")}</select></label>
      <label>Disciplina<select onchange="estado.dashDisc=this.value;desenhar()"><option value="">Todas</option>${discs.map(d => `<option value="${esc(d)}" ${estado.dashDisc && d.toUpperCase() === estado.dashDisc.toUpperCase() ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>
      ${document.body.classList.contains("apresentando") ? "" : `<span class="espaco" style="flex:1"></span><button onclick="pdfDashboard()" title="Só os indicadores gerais. Na impressão, escolha Salvar como PDF">Exportar PDF</button>${botaoApresProg()}`}</div>`;
  if (!linhas.some(l => l.t === "a")) return { ...t, html: (document.body.classList.contains("apresentando") ? "" : abasD(dashAba())) + filtros + `</div>` + vazio("Nada programado", "Esta semana não tem atividades" + (estado.dashDisc ? " desta disciplina." : ".")) };
  // Uma aba por gráfico/resumo (modelo padrão de página com abas). O modo apresentação mostra tudo.
  const kpis = `<div class="kpis">${kpisProg(p, linhas, dia)}</div>
    <details class="ind-como"><summary>Como o PPC e o IPC são calculados</summary>PPC = atividades cumpridas (realizado ≥ programado da semana) ÷ atividades programadas, sem HH, andaime e atividades extras. IPC = realizado ÷ programado, somando as quantidades, como nas linhas P/R da planilha.</details>`;
  const sec = { progreal: () => painelProgReal(p, linhas, dia), resumo: () => cartaoResumoPR(), ofpend: () => cartaoOfensoresPend(p, linhas),
    interf: () => cartaoInterferencias(p, todas), curvas: () => curvasS(p, linhas), pareto: () => cartaoOfensores(p), paretopend: () => cartaoParetoPendencias(p), historico: () => cartaoHistorico(p) };
  // Lado a lado (MARLON, 14/12/2026): curva da semana + histórico do PPC/IPC; Pareto das causas + Pareto das pendências.
  const lado = (...h) => { const v = h.filter(Boolean); return v.length ? `<div class="dash-lado">${v.join("")}</div>` : ""; };
  // Aba Gráficos: Curva S da semana | Histórico PPC/IPC; Pareto das causas | Pareto das pendências; curvas por disciplina no fim.
  const juntas = { graficos: () => lado(curvasS(p, linhas, "geral"), sec.historico()) + lado(sec.pareto(), sec.paretopend()) + curvasS(p, linhas, "disc") };
  const apres = document.body.classList.contains("apresentando"), a = apres ? "geral" : dashAba();
  const corpo = a === "geral" ? Object.keys(sec).filter(k => k !== "resumo").map(k => sec[k]()).join("\n") : ((juntas[a] ? juntas[a]() : sec[a]?.()) || vazio("Sem dados", "Este gráfico não tem dados para o filtro escolhido."));
  const html = (apres ? "" : abasD(a)) + filtros + (a === "geral" || a === "progreal" ? kpis : "") + `</div>` + corpo;
  return { ...t, html };
}
/** Atividades da disciplina e os resumos que têm alguma delas embaixo (resumos recalculados só com elas). */
function linhasDaDisciplina(linhas, disc) {
  if (!disc) return linhas;
  const D = disc.toUpperCase(), casa = l => l.t === "a" && String(l.disciplina || "").trim().toUpperCase() === D;
  return estruturar(linhas.filter(l => l.t === "a" ? casa(l) : l.filhos.some(casa)));
}
function legenda(itens) { return `<div class="legenda">${itens.map(([t, c]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join("")}</div>`; }
