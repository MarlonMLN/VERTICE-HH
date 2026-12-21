// ------------------------------------------------------------------ VÉRTICE HH: ferramenta HH (pedido do MARLON, 21/12/2026)
/**
 * Feita a partir das planilhas do escopo de reforços do ED-1310KN-01 (Plano de Mobilização HH, Controle de HH da semana,
 * Controle de Reforços e o cronograma HH em MS Project), mas sem ficar presa a reforços:
 *   Painel        indicadores de HH (orçado, ganho, gasto, IDC), efetivo e curva de HH semana a semana;
 *   Mão de obra   pessoas mobilizadas (plano de mobilização), quadro previsto × real por função e equipes por líder;
 *   Histograma    previsto × real por função e histograma semanal das funções (pessoas necessárias pelo take off × apropriadas);
 *   Take Off      atividades com o HH orçado por função, avanço, HH ganho, HH gasto, saldo e valores em R$;
 *   Programação   equipes da semana (líder, local, atividades) e apropriação das horas de cada pessoa por dia;
 *   Controles     controles genéricos montados pelo usuário (modelo Reforços, modelo genérico ou campos livres),
 *                 com itens, lançamento de execução por data, curva S semanal e resumo por agrupamento.
 * A ferramenta só aparece no VÉRTICE HH (nucleo/variante.js). Banco: tabela hh_itens (backend/supabase/hh.sql), um
 * registro por coisa ("tipo" + "dados" em JSON). Os dados só são buscados quando a ferramenta abre.
 */

// ---- Registro da ferramenta
ICONES_FERR.hh = `<svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="3"/><path d="M3 20a6 6 0 0 1 9.5-4.9"/><circle cx="17" cy="16" r="5"/><path d="M17 13.5V16l1.8 1.2"/></svg>`;
ICONES.hhpainel = `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg>`;
ICONES.hhmao = ICONES.efetivo;
ICONES.hhhist = `<svg viewBox="0 0 24 24"><path d="M4 20V12M9 20V7M14 20v-9M19 20V5M2 20h20"/></svg>`;
ICONES.hhto = `<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M8 10h1M11 10h5M8 14h1M11 14h5M8 18h1M11 18h3"/></svg>`;
ICONES.hhprog = ICONES.programacao;
ICONES.hhctrl = `<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>`;
FERRAMENTAS.splice(0, 0, { k: "hh", nome: "HH", desc: "Mão de obra, histograma por função, take off das atividades com valores, programação das equipes e controles (reforços ou qualquer outra atividade).",
  cor: "#192575", fundo: "#E8EAF6", telas: ["hhpainel", "hhmao", "hhhist", "hhto", "hhprog", "hhctrl"] });
FERR_PAPEIS.hh = ["admin", "gerente", "tecnico", "apropriador", "producao", "qualidade", "cliente"];
// Só no VÉRTICE HH: no VÉRTICE de sempre a ferramenta não aparece nem abre. No HH ela vem primeiro no Início e no menu.
if (!VARIANTE_HH) FERR_RETIRADAS.add("hh"); else ORDEM_FERR.unshift("hh");
Object.assign(PERM_PADRAO.tecnico, { hh: 4 }); Object.assign(PERM_PADRAO.apropriador, { hh: 4 }); Object.assign(PERM_PADRAO.producao, { hh: 4 });
Object.assign(PERM_PADRAO.qualidade, { hh: 2 }); Object.assign(PERM_PADRAO.cliente, { hh: 2 });
PERM_TABELAS.hh_itens = ["hh", 4];
MENU.push(["hhpainel", "Painel HH"], ["hhmao", "Mão de obra"], ["hhhist", "Histograma"], ["hhto", "Take Off"], ["hhprog", "Programação HH"], ["hhctrl", "Controles"]);
Object.assign(ROTULO_CURTO, { "Painel HH": "Painel", "Mão de obra": "Mão de obra", "Programação HH": "Programação" });
Object.assign(TELAS, { hhpainel: () => telaHhPainel(), hhmao: () => telaHhMao(), hhhist: () => telaHhHist(), hhto: () => telaHhTo(), hhprog: () => telaHhProg(), hhctrl: () => telaHhCtrl() });

// ---- Parâmetros
/** Jornada padrão (Controle de HH): segunda a quinta 07:00–17:30 com 1h30 de intervalo = 9 h; sexta 07:00–16:30 = 8 h. */
const HH_JORNADA_PADRAO = [9, 9, 9, 9, 8, 0, 0];
const HH_DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const HH_STATUS = ["EM CAMPO", "MOBILIZANDO", "FÉRIAS", "AFASTADO", "DESMOBILIZADO"];
const HH_COR_STATUS = { "EM CAMPO": "#2E7D32", "MOBILIZANDO": "#1762FD", "FÉRIAS": "#EF8F00", "AFASTADO": "#C62828", "DESMOBILIZADO": "#9AA5B1" };
const HH_CORES = ["#192575", "#0C9388", "#1762FD", "#EF8F00", "#8E44AD", "#D81B60", "#00A86B", "#6D4C41", "#E53935", "#3949AB", "#0097A7", "#C79100", "#5B6B82", "#2E7D32"];

// ---- Dados (tabela hh_itens)
function hhVazio() { return { regs: new Map(), cfg: {}, pessoas: [], funcoes: [], ativs: [], semanas: new Map(), ctrls: [], citens: new Map() }; }
function hhMontar(linhas) {
  const H = hhVazio();
  for (const r of linhas) {
    H.regs.set(r.id, r);
    if (r.tipo === "cfg") H.cfg = r.dados || {};
    else if (r.tipo === "pessoa") H.pessoas.push(r);
    else if (r.tipo === "funcao") H.funcoes.push(r);
    else if (r.tipo === "ativ") H.ativs.push(r);
    else if (r.tipo === "semana") H.semanas.set(r.id.slice(2), r);
    else if (r.tipo === "ctrl") H.ctrls.push(r);
    else if (r.tipo === "citem") { const c = r.dados?.c; if (!H.citens.has(c)) H.citens.set(c, []); H.citens.get(c).push(r); }
  }
  const txt = (r, k) => String(r.dados?.[k] || "");
  H.pessoas.sort((a, b) => txt(a, "nome").localeCompare(txt(b, "nome"), "pt-BR"));
  H.funcoes.sort((a, b) => txt(a, "nome").localeCompare(txt(b, "nome"), "pt-BR"));
  H.ativs.sort((a, b) => (Number(a.dados?.n) || 0) - (Number(b.dados?.n) || 0) || txt(a, "edt").localeCompare(txt(b, "edt"), "pt-BR", { numeric: true }));
  H.ctrls.sort((a, b) => txt(a, "nome").localeCompare(txt(b, "nome"), "pt-BR"));
  H.citens.forEach(l => l.sort((a, b) => (Number(a.dados?.n) || 0) - (Number(b.dados?.n) || 0)));
  return H;
}
async function hhCarregar(forcar) {
  if (estado.hhLendo && !forcar) return;
  estado.hhLendo = true; if (forcar) desenhar();
  try {
    const l = await tudo(() => sb.from("hh_itens").select("*").order("id"));
    estado.hh = hhMontar(l); estado.hhFalta = false; estado.hhErro = "";
  } catch (e) {
    estado.hh = estado.hh || hhVazio();
    estado.hhFalta = /hh_itens|does not exist|schema cache|relation|PGRST205/i.test((e.message || "") + (e.code || ""));
    estado.hhErro = estado.hhFalta ? "" : traduzir(e.message || String(e));
  }
  estado.hhEm = Date.now(); estado.hhLendo = false; hhCalc.cache = null; desenhar();
}
/** Dados da ferramenta: na primeira vez busca no banco; depois de 2 min, relê em segundo plano ao abrir uma tela. */
function hhDados() {
  if (!estado.hh) { estado.hh = hhVazio(); hhCarregar(); }
  else if (!estado.hhLendo && estado.hhEm && Date.now() - estado.hhEm > 120000 && !usuarioMexendo()) setTimeout(() => hhCarregar(), 0);
  return estado.hh;
}
const hhPode = () => podeEditarFerr("hh");
const hhCfg = () => hhDados().cfg || {};
const hhJornada = () => { const j = hhCfg().jornada; return Array.isArray(j) && j.length === 7 ? j.map(x => Number(x) || 0) : HH_JORNADA_PADRAO; };
const hhHorasSemana = () => hhJornada().reduce((s, x) => s + x, 0) || 44;
const hhReg = id => hhDados().regs.get(id);
function hhErroTexto(error) {
  const m = String(error?.message || error || ""), cod = String(error?.code || "");
  if (/PGRST205|42P01/.test(cod) || /does not exist|schema cache|could not find the table/i.test(m)) return "A tabela do HH não existe no banco. Rode backend/supabase/hh.sql no SQL Editor do Supabase.";
  if (cod === "42501" || /row-level security|permission denied/i.test(m)) return "O banco recusou a gravação para a sua conta. Rode de novo backend/supabase/hh.sql no SQL Editor do Supabase. Detalhe: " + m;
  return "Não foi possível salvar: " + (traduzir(m) || m);
}
/** Grava registros (id, tipo, dados) e atualiza a tela. Devolve true quando deu certo. */
async function hhGravar(regs, { redesenhar = true } = {}) {
  if (!regs.length) return true;
  const agora = new Date().toISOString(), lista = regs.map(r => ({ id: r.id, tipo: r.tipo, dados: r.dados, atualizado_em: agora }));
  for (let i = 0; i < lista.length; i += 500) {
    let error; try { ({ error } = await sb.from("hh_itens").upsert(lista.slice(i, i + 500))); } catch (e) { error = e; }
    if (error) { const t = hhErroTexto(error); console.warn("HH:", error); aviso(t); if (/não existe no banco/.test(t)) { estado.hhFalta = true; desenhar(); } return false; }
  }
  const H = hhDados(), todos = [...H.regs.values()].filter(r => !lista.some(x => x.id === r.id)).concat(lista);
  estado.hh = hhMontar(todos); estado.hhFalta = false; hhCalc.cache = null;
  if (redesenhar) desenhar();
  return true;
}
async function hhApagar(ids) {
  if (!ids.length) return true;
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await sb.from("hh_itens").delete().in("id", ids.slice(i, i + 200));
    if (error) { aviso(hhErroTexto(error)); return false; }
  }
  const s = new Set(ids); estado.hh = hhMontar([...hhDados().regs.values()].filter(r => !s.has(r.id))); hhCalc.cache = null; desenhar();
  return true;
}
function hhAvisoBanco() {
  if (estado.hhFalta) return `<div class="cartao aviso-banco">Falta criar a tabela do HH: rode <b>backend/supabase/hh.sql</b> no SQL Editor do Supabase (depois rode de novo o <b>multi-empresa.sql</b>).</div>`;
  if (estado.hhErro) return `<div class="cartao erro">${esc(estado.hhErro)}</div>`;
  if (estado.hhLendo && !hhDados().regs.size) return `<div class="vazio">Carregando o HH…</div>`;
  return "";
}

/** Texto sem acentos, espaços repetidos e em minúsculas (para comparar títulos e nomes). */
const hhNorm = x => normItem(x).toLowerCase();

// ---- Funções (cargos): nome canônico e equivalências
/** Mapa "nome normalizado" → nome da função cadastrada (inclui os outros nomes, ex.: SOLDADORES → SOLDADOR MIG). */
function hhMapaFuncoes() {
  const m = new Map();
  hhDados().funcoes.forEach(f => {
    const n = f.dados.nome; if (!n) return; m.set(hhNorm(n), n);
    String(f.dados.alias || "").split(/[;,]/).map(x => x.trim()).filter(Boolean).forEach(a => m.set(hhNorm(a), n));
  });
  return m;
}
const hhFuncNome = (nome, mapa = hhMapaFuncoes()) => { const t = String(nome || "").trim().replace(/\s+/g, " "); return t ? mapa.get(hhNorm(t)) || t.toUpperCase() : "SEM FUNÇÃO"; };
const hhFuncReg = nome => hhDados().funcoes.find(f => hhNorm(f.dados.nome) === hhNorm(nome));
/** MOD ou MOI da função (cadastro da função; senão o da maioria das pessoas com ela). */
function hhTipoFunc(nome) {
  const f = hhFuncReg(nome); if (f?.dados.tipo) return f.dados.tipo;
  const mapa = hhMapaFuncoes(), ps = hhDados().pessoas.filter(p => hhFuncNome(p.dados.funcao, mapa) === nome);
  const moi = ps.filter(p => p.dados.tipo === "MOI").length; return ps.length ? (moi > ps.length / 2 ? "MOI" : "MOD") : "";
}
/** Valor do HH (R$/h) da função: o da função, senão o padrão dos parâmetros. */
const hhValorHora = nome => Number(hhFuncReg(nome)?.dados.valor) || Number(hhCfg().valorHH) || 0;
const hhEmCampo = p => hhNorm(p.dados.status || "").startsWith("em campo");

// ---- Cálculos (tudo de uma vez, guardado até a próxima gravação)
function hhCalc() {
  const H = hhDados();
  if (hhCalc.cache && hhCalc.cache.H === H) return hhCalc.cache;
  const mapa = hhMapaFuncoes(), jor = hhJornada(), horasSem = hhHorasSemana(), hj = hoje();
  // Pessoas por id e função
  const pessoa = new Map(H.pessoas.map(p => [p.id, p]));
  const funcDe = pid => hhFuncNome(pessoa.get(pid)?.dados.funcao, mapa);
  // Controles: avanço de cada controle (e por filtro campo=valor), para as atividades ligadas
  const ctrlRes = new Map(H.ctrls.map(c => [c.id, hhCtrlResumo(c)]));
  // Programação: HH programado e realizado por semana, por função e por atividade
  const semanas = [...H.semanas.keys()].sort();
  const porSemana = new Map(), gastoAtiv = new Map(), gastoAtivSem = new Map();
  semanas.forEach(seg => {
    const S = H.semanas.get(seg).dados || {}, r = { prog: 0, progHoje: 0, real: 0, progF: {}, realF: {}, pessoas: new Set() };
    (S.equipes || []).forEach(e => {
      const membros = e.membros || [], prog = Array.isArray(e.prog) ? e.prog : jor, at = (e.ativs || []).filter(a => H.regs.has(a));
      membros.forEach(pid => {
        const f = funcDe(pid);
        for (let d = 0; d < 7; d++) {
          const hp = Number(prog[d]) || 0, hr = hhRealDia(e, pid, d, seg, hp, hj);
          r.prog += hp; r.progF[f] = (r.progF[f] || 0) + hp; if (addDias(seg, d) <= hj) r.progHoje += hp;
          if (hr) { r.real += hr; r.realF[f] = (r.realF[f] || 0) + hr; r.pessoas.add(pid); }
          if (hr && at.length) at.forEach(a => { gastoAtiv.set(a, (gastoAtiv.get(a) || 0) + hr / at.length); const k = a + "|" + seg; gastoAtivSem.set(k, (gastoAtivSem.get(k) || 0) + hr / at.length); });
        }
      });
    });
    porSemana.set(seg, r);
  });
  // Take off: HH orçado por função, avanço, ganho, gasto e valores
  const ativ = new Map(), orcF = {}, prevSem = new Map();
  let orc = 0, ganho = 0, gasto = 0, valorOrc = 0, valorGanho = 0;
  H.ativs.forEach(a => {
    const d = a.dados || {}, hh = {}; let tot = 0, val = 0;
    Object.entries(d.hh || {}).forEach(([f0, v]) => { const n = Number(v) || 0; if (!n) return; const f = hhFuncNome(f0, mapa); hh[f] = (hh[f] || 0) + n; tot += n; val += n * hhValorHora(f); orcF[f] = (orcF[f] || 0) + n; });
    let pct = Math.min(1, Math.max(0, (Number(d.pct) || 0) / 100)), origem = "manual";
    if (d.ctrl && ctrlRes.has(d.ctrl)) { pct = hhCtrlPctFiltro(H.ctrls.find(c => c.id === d.ctrl), ctrlRes.get(d.ctrl), d.filtro); origem = "controle"; }
    const gs = gastoAtiv.get(a.id) || 0, gn = tot * pct;
    ativ.set(a.id, { hh, tot, pct, origem, ganho: gn, gasto: gs, saldo: tot - gn, idc: gs ? gn / gs : null, valor: val, valorGanho: val * pct });
    orc += tot; ganho += gn; gasto += gs; valorOrc += val; valorGanho += val * pct;
    // Distribui o HH de cada função nos dias de trabalho entre início e término (histograma previsto)
    if (tot && d.inicio && d.fim && d.fim >= d.inicio) {
      const dias = []; for (let x = d.inicio, i = 0; x <= d.fim && i < 2000; x = addDias(x, 1), i++) { const dw = (new Date(x + "T12:00:00").getDay() + 6) % 7; if (jor[dw] > 0) dias.push(x); }
      if (!dias.length) dias.push(d.inicio);
      Object.entries(hh).forEach(([f, n]) => dias.forEach(x => { const s = segundaDe(x); if (!prevSem.has(s)) prevSem.set(s, {}); const m = prevSem.get(s); m[f] = (m[f] || 0) + n / dias.length; }));
    }
  });
  // Efetivo
  const ef = { total: H.pessoas.length, campo: 0, mod: 0, moi: 0, porStatus: {}, realF: {}, prevF: {} };
  H.pessoas.forEach(p => {
    const st = String(p.dados.status || "SEM STATUS").toUpperCase(); ef.porStatus[st] = (ef.porStatus[st] || 0) + 1;
    if (!hhEmCampo(p)) return; ef.campo++; if (p.dados.tipo === "MOI") ef.moi++; else ef.mod++;
    const f = hhFuncNome(p.dados.funcao, mapa); ef.realF[f] = (ef.realF[f] || 0) + 1;
  });
  H.funcoes.forEach(f => { if (f.dados.nome) ef.prevF[f.dados.nome] = Number(f.dados.previsto) || 0; });
  ef.prev = Object.values(ef.prevF).reduce((s, x) => s + x, 0);
  return (hhCalc.cache = { H, mapa, jor, horasSem, pessoa, funcDe, ctrlRes, semanas, porSemana, gastoAtivSem, ativ, orcF, prevSem, orc, ganho, gasto, valorOrc, valorGanho, ef,
    pct: orc ? ganho / orc : 0, idc: gasto ? ganho / gasto : null });
}
/** Horas realizadas de uma pessoa num dia da equipe: o que foi lançado; sem lançamento, o programado até hoje (futuro = 0). */
function hhRealDia(e, pid, d, seg, hp, hj = hoje()) {
  const v = e.real?.[pid]?.[d];
  if (v !== undefined && v !== null && v !== "") return Number(v) || 0;
  return addDias(seg, d) <= hj ? hp : 0;
}
/** "PRIORIDADE=PRIORIDADE I" → { k: campo, v: valor } (filtro da atividade ligada a um controle). */
function hhFiltroCtrl(t) { const m = /^\s*([^=]+?)\s*=\s*(.+?)\s*$/.exec(String(t || "")); return m ? { k: m[1], v: m[2] } : null; }

// ---- Formatação
const hhH = v => num(v) + " h";
/** Horas de um dia: inteiro sem casas (9), fração com uma (8,5). */
const hhHr = v => { const n = Number(v) || 0; return n % 1 ? num(n, 1).replace(/0$/, "") : String(n); };
const hhPct = v => num((Number(v) || 0) * 100) + "%";
const hhR$ = v => "R$ " + num(v);
const hhSemRot = seg => nomeSemana(seg).replace("_", " ");
/** Cartão de indicador no padrão do sistema. */
const hhKpi = (rot, v, det = "", cor = "") => `<div class="cartao kpi hh-kpi"><div class="r">${rot}</div><div class="v"${cor ? ` style="color:${cor}"` : ""}>${v}</div>${det ? `<div class="r">${det}</div>` : ""}</div>`;
/** Curva (linhas) em SVG simples: séries [{t, cor, v:[...], tracejada}], rótulos do eixo x. */
function hhCurva(rotulos, series, { pct = false, altura = 220 } = {}) {
  if (!rotulos.length) return `<p class="mudo">Nada para mostrar.</p>`;
  const W = Math.max(520, rotulos.length * 46), H = altura, M = { l: 52, r: 12, t: 12, b: 34 }, w = W - M.l - M.r, h = H - M.t - M.b;
  const mx = Math.max(1e-9, ...series.flatMap(s => s.v.filter(x => x != null))) * 1.08;
  const x = i => M.l + (rotulos.length === 1 ? w / 2 : i * w / (rotulos.length - 1)), y = v => M.t + h - v / mx * h;
  const fmt = v => pct ? num(v * 100, 0) + "%" : Math.abs(v) >= 1000 ? num(v / 1000, 1) + " mil" : num(v, 0);
  const grade = [0, .25, .5, .75, 1].map(f => `<line x1="${M.l}" x2="${W - M.r}" y1="${y(mx / 1.08 * f)}" y2="${y(mx / 1.08 * f)}" class="hh-gr"/><text x="${M.l - 6}" y="${y(mx / 1.08 * f) + 4}" text-anchor="end">${fmt(mx / 1.08 * f)}</text>`).join("");
  const passo = Math.ceil(rotulos.length / 16);
  const eixo = rotulos.map((r, i) => i % passo ? "" : `<text x="${x(i)}" y="${H - 12}" text-anchor="middle">${esc(r)}</text>`).join("");
  const linhas = series.map(s => { const pts = s.v.map((v, i) => v == null ? null : `${x(i)},${y(v)}`).filter(Boolean);
    return pts.length ? `<polyline points="${pts.join(" ")}" fill="none" stroke="${s.cor}" stroke-width="2.4"${s.tracejada ? ` stroke-dasharray="6 4"` : ""}/>${s.v.map((v, i) => v == null ? "" : `<circle cx="${x(i)}" cy="${y(v)}" r="2.6" fill="${s.cor}"><title>${esc(s.t)} · ${esc(rotulos[i])}: ${fmt(v)}</title></circle>`).join("")}` : ""; }).join("");
  return `<div class="hh-curva"><svg viewBox="0 0 ${W} ${H}" style="min-width:${W}px">${grade}${eixo}${linhas}</svg></div>
    <div class="gl-leg pequena">${series.map(s => `<div><i style="background:${s.cor}"></i><span>${esc(s.t)}</span></div>`).join("")}</div>`;
}
/** Barras duplas por função: previsto × real. */
function hhBarrasDuplas(linhas, { rotA = "Previsto", rotB = "Real", corA = "#B8C2CC", corB = COR_MARCA, fmt = numInt } = {}) {
  if (!linhas.length) return `<p class="mudo">Nada para mostrar.</p>`;
  const mx = Math.max(1, ...linhas.flatMap(l => [l.a, l.b]));
  return `<div class="hh-duplas">${linhas.map(l => { const df = l.b - l.a;
    return `<div class="hh-dupla"><span class="hh-dupla-rot" title="${esc(l.t)}">${esc(l.t)}</span><span class="hh-dupla-barras">
      <i style="width:${Math.max(1, l.a / mx * 100)}%;background:${corA}" title="${rotA}: ${fmt(l.a)}"></i><i style="width:${Math.max(1, l.b / mx * 100)}%;background:${corB}" title="${rotB}: ${fmt(l.b)}"></i></span>
      <b class="hh-dupla-val">${fmt(l.b)}<small>/ ${fmt(l.a)}</small><em class="${df < 0 ? "hh-neg" : df > 0 ? "hh-pos" : ""}">${df > 0 ? "+" : ""}${fmt(df)}</em></b></div>`; }).join("")}</div>
    <div class="gl-leg pequena"><div><i style="background:${corA}"></i><span>${rotA}</span></div><div><i style="background:${corB}"></i><span>${rotB}</span></div></div>`;
}

// ---- Tela: Painel HH
function telaHhPainel() {
  const t = { titulo: "Painel HH", sub: "HH orçado no take off, HH ganho pelo avanço, HH gasto na apropriação das equipes e o efetivo em campo" };
  const b = hhAvisoBanco(); if (b && !hhDados().regs.size) return { ...t, html: b };
  const C = hhCalc(), hjSeg = segundaDe(hoje()), S = C.porSemana.get(hjSeg);
  const kpis = `<div class="kpis">
    ${hhKpi("HH orçado (take off)", hhH(C.orc), `${numInt(C.H.ativs.length)} atividades${C.valorOrc ? ` · ${hhR$(C.valorOrc)}` : ""}`)}
    ${hhKpi("HH ganho (avanço)", hhH(C.ganho), `Avanço físico ${hhPct(C.pct)}${C.valorGanho ? ` · ${hhR$(C.valorGanho)}` : ""}`, "#0C9388")}
    ${hhKpi("HH gasto (apropriado)", hhH(C.gasto), `Saldo a ganhar ${hhH(C.orc - C.ganho)}`)}
    ${hhKpi("IDC (ganho ÷ gasto)", C.idc == null ? "—" : num(C.idc), C.idc == null ? "sem apropriação ligada às atividades" : C.idc >= 1 ? "produzindo dentro do orçado" : "gastando mais HH que o ganho", C.idc == null ? "" : C.idc >= 1 ? "#2E7D32" : "#C62828")}
    ${hhKpi("Efetivo em campo", numInt(C.ef.campo), `${numInt(C.ef.mod)} MOD · ${numInt(C.ef.moi)} MOI${C.ef.prev ? ` · previsto ${numInt(C.ef.prev)}` : ""}`)}
    ${hhKpi(`HH da semana (${hhSemRot(hjSeg)})`, S ? hhH(S.real) : "—", S ? `programado ${hhH(S.prog)} · ${S.prog ? hhPct(S.real / S.prog) : "0%"}` : "sem programação nesta semana")}
  </div>`;
  // Curva de HH semana a semana: previsto pelo take off × apropriado na programação (acumulados)
  const sems = [...new Set([...C.prevSem.keys(), ...C.semanas])].sort();
  let ap = 0, ar = 0; const prevA = [], realA = [];
  sems.forEach(s => { ap += Object.values(C.prevSem.get(s) || {}).reduce((x, y) => x + y, 0); ar += C.porSemana.get(s)?.real || 0; prevA.push(ap); realA.push(s <= hjSeg ? ar : null); });
  const g1 = cartaoGraf("O HH gasto está acompanhando o previsto?", sems.length ? `Até a ${hhSemRot(hjSeg)}: previsto <b>${hhH(prevA[sems.indexOf(sems.filter(s => s <= hjSeg).pop())] || 0)}</b>, apropriado <b>${hhH(ar)}</b>.` : "Cadastre atividades no Take Off (com início e término) e a programação das equipes.",
    hhCurva(sems.map(hhSemRot), [{ t: "HH previsto acumulado (take off)", cor: "#B8C2CC", v: prevA }, { t: "HH apropriado acumulado", cor: COR_MARCA, v: realA }]), "Previsto: HH de cada atividade dividido pelos dias de trabalho entre o início e o término.");
  // HH orçado por função
  const fl = Object.entries(C.orcF).map(([t, n]) => ({ t, n })).sort((a, b) => b.n - a.n);
  const g2 = cartaoGraf("Onde está o HH orçado?", fl[0] ? `<b>${esc(fl[0].t)}</b> concentra ${hhPct(fl[0].n / C.orc)} do HH orçado.` : "", barrasGL(fl.slice(0, 10), { cor: COR_MARCA, total: C.orc, vazio: "Nenhum HH orçado no Take Off." }));
  // Efetivo previsto × real
  const fs = [...new Set([...Object.keys(C.ef.prevF), ...Object.keys(C.ef.realF)])].map(f => ({ t: f, a: C.ef.prevF[f] || 0, b: C.ef.realF[f] || 0 })).sort((a, b) => Math.max(b.a, b.b) - Math.max(a.a, a.b)).slice(0, 10);
  const g3 = cartaoGraf("O efetivo está completo?", C.ef.prev ? `Em campo <b>${numInt(C.ef.campo)}</b> de <b>${numInt(C.ef.prev)}</b> previstos (${hhPct(C.ef.campo / C.ef.prev)}).` : "Informe o previsto por função em Mão de obra › Quadro por função.", hhBarrasDuplas(fs));
  // Controles
  const cc = C.H.ctrls.map(c => { const r = C.ctrlRes.get(c.id); return `<button class="cartao hh-ctrl-mini" onclick="hhAbrirCtrl('${esc(c.id)}')"><b>${esc(c.dados.nome || "Controle")}</b>
    <span class="hh-barra"><i style="width:${Math.min(100, r.pct * 100)}%"></i></span><span>${hhPct(r.pct)} · ${num(r.exec)} de ${num(r.prev)} ${esc(r.un)}${r.temPeso ? ` · ${num(r.pesoExec)} de ${num(r.pesoPrev)} ${esc(r.unPeso)}` : ""}</span></button>`; }).join("");
  const g4 = cartaoGraf("Como estão os controles?", C.H.ctrls.length ? "" : "Nenhum controle criado. Monte um em Controles (ex.: Reforços).", cc ? `<div class="hh-ctrl-minis">${cc}</div>` : "");
  return { ...t, acoes: `<button class="bt-sec" onclick="hhParametros()">⚙ Parâmetros</button><button class="bt-sec" onclick="hhCarregar(true)">⟳ Atualizar</button>`,
    html: b + kpis + `<div class="gl-grade">${g1}${g2}${g3}${g4}</div>` };
}
function hhAbrirCtrl(id) { estado.hhCtrl = id; estado.hhCtrlAba = "itens"; trocarAba("hhctrl"); }

// ---- Parâmetros (jornada e valor do HH)
function hhParametros() {
  if (!hhPode()) return aviso("Sua conta só visualiza o HH.");
  const c = hhCfg(), j = hhJornada();
  dialogo("Parâmetros do HH", `<p class="mudo" style="margin-top:0">A jornada define as horas programadas de cada pessoa por dia e o histograma (pessoas = HH ÷ horas da semana).</p>
    <div class="hh-jornada">${HH_DIAS.map((d, i) => `<label>${d}<input type="number" min="0" max="24" step="0.5" id="hhj${i}" value="${j[i]}"></label>`).join("")}</div>
    <label>Valor padrão do HH (R$ por hora)<input id="hhvalor" inputmode="decimal" value="${c.valorHH ? num(c.valorHH) : ""}" placeholder="Ex.: 85,00"></label>
    <p class="mudo">Cada função pode ter o seu valor em Mão de obra › Quadro por função; sem valor, vale este.</p>`,
    [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
      const jornada = HH_DIAS.map((_, i) => Math.max(0, Math.min(24, Number(String(val("hhj" + i)).replace(",", ".")) || 0)));
      const v = pgNum(val("hhvalor")); hhGravar([{ id: "cfg", tipo: "cfg", dados: { ...c, jornada, valorHH: Number.isFinite(v) ? v : 0 } }]).then(ok => ok && aviso("Parâmetros salvos."));
    } }]);
}

// ---- Excel: ler planilha e achar a linha de cabeçalho
/** Linha de cabeçalho: a primeira (das 30 primeiras) com mais colunas reconhecidas por [reconhece]. */
function hhAcharCabecalho(rows, reconhece, minimo = 2) {
  let melhor = -1, nMelhor = 0;
  for (let i = 0; i < Math.min(30, rows.length); i++) {
    const n = (rows[i] || []).filter(c => c != null && reconhece(hhNorm(c))).length;
    if (n > nMelhor) { nMelhor = n; melhor = i; }
  }
  return nMelhor >= minimo ? melhor : -1;
}
const hhLinhas = ws => XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: false });
/** Valor de célula do Excel → data ISO (aceita data, número de série e texto dd/mm/aaaa). */
function hhDataExcel(v) {
  if (v == null || v === "") return "";
  if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}`;
  if (typeof v === "number" && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5); return d.toISOString().slice(0, 10); }
  const x = pgData(String(v).split(/\s+/)[0]); return x || "";
}
const hhNumExcel = v => typeof v === "number" ? v : (n => Number.isFinite(n) ? n : 0)(pgNum(v));
async function hhEscolherExcel() {
  const [f] = await escolherArquivos(".xlsx,.xlsm,.xls,.csv"); if (!f) return null;
  if (typeof XLSX === "undefined") { aviso("A biblioteca do Excel ainda está carregando. Tente de novo em alguns segundos."); return null; }
  aviso("Lendo a planilha…");
  return { wb: XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true }), nome: f.name };
}
/** Baixa uma planilha .xlsx com as abas { nome: [[linha], …] }. */
function hhBaixarExcel(nomeArq, abas) {
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda está carregando. Tente de novo em alguns segundos.");
  const wb = XLSX.utils.book_new();
  Object.entries(abas).forEach(([n, linhas]) => { const ws = XLSX.utils.aoa_to_sheet(linhas); ws["!cols"] = (linhas[0] || []).map((_, i) => ({ wch: Math.min(50, Math.max(8, ...linhas.slice(0, 200).map(l => String(l[i] ?? "").length + 2))) })); XLSX.utils.book_append_sheet(wb, ws, n.slice(0, 31)); });
  XLSX.writeFile(wb, nomeArq);
}

// ---- Modo demonstração: dados de exemplo do HH (escopo de reforços)
(() => {
  const velho = dadosDemo;
  dadosDemo = function () { const b = velho.apply(this, arguments); b.hh_itens = hhDemo(); return b; };
})();
function hhDemo() {
  const seg = segundaDe(hoje()), reg = (id, tipo, dados) => ({ id, tipo, dados, atualizado_em: new Date().toISOString() }), R = [];
  R.push(reg("cfg", "cfg", { jornada: HH_JORNADA_PADRAO, valorHH: 78 }));
  const funcs = [["ENCARREGADO MECANICA", "MOD", 3, ""], ["MECANICO MONTADOR", "MOD", 10, "MECÂNICO MONTADOR"], ["CALDEIREIRO", "MOD", 4, "CALDEREIRO"], ["SOLDADOR MIG", "MOD", 8, "SOLDADORES"],
    ["ENCARREGADO ANDAIME", "MOD", 2, "ENCARREGADO DE ANDAIMES"], ["MONTADOR ANDAIME", "MOD", 10, "MONTADOR DE ANDAIMES"], ["AJUDANTE", "MOD", 4, "AJUDANTES"], ["PINTOR INDUSTRIAL", "MOD", 2, "PINTORES"],
    ["INSPETOR SOLDA N1", "MOI", 1, "INSPETOR DE QUALIDADE"], ["TECNICO PLANEJAMENTO", "MOI", 1, ""], ["TECNICO SEGURANCA DO TRABALHO", "MOI", 2, ""], ["SUPERVISOR MECANICA", "MOI", 1, ""]];
  funcs.forEach(([nome, tipo, previsto, alias]) => R.push(reg("f:" + hhNorm(nome), "funcao", { nome, tipo, previsto, alias })));
  const nomes = ["Benedito Reis", "Darli Silva", "Raimundo Assunção", "Aldair Lima", "Edinaldo Silva", "Diego Rodrigues", "Jairo Silva", "Elivaldo Nascimento", "Igor Nunes", "Maurivan Cruz", "Magno Silva", "Angelo Rocha",
    "Efraim Costa", "Gabriel Oliveira", "Elton Souza", "Cleisson Trindade", "Francivaldo Santos", "Adrian Mendes", "Renildo Assis", "Rafael Neves", "Dorivaldo Silva", "Sandro Souza", "Manoel Barata", "Antonio Damasceno",
    "Athilson Oliveira", "Sergio Gonçalves", "Werbeth Mendes", "Jorge Franco", "Renildo Ferreira", "Ana Paula Mesquita", "Keila Almeida", "Jackson Cruz", "Lucas Andrade", "Josué Moura", "Daniel Poça", "Samuel Santos"];
  const fun = ["ENCARREGADO ANDAIME", "MONTADOR ANDAIME", "MONTADOR ANDAIME", "MONTADOR ANDAIME", "MONTADOR ANDAIME", "MONTADOR ANDAIME", "ENCARREGADO MECANICA", "MECANICO MONTADOR", "MECANICO MONTADOR", "MECANICO MONTADOR", "MECANICO MONTADOR", "AJUDANTE",
    "CALDEIREIRO", "CALDEIREIRO", "ENCARREGADO MECANICA", "MECANICO MONTADOR", "MECANICO MONTADOR", "SOLDADOR MIG", "SOLDADOR MIG", "SOLDADOR MIG", "SOLDADOR MIG", "SOLDADOR MIG", "CALDEIREIRO", "SOLDADOR MIG",
    "MECANICO MONTADOR", "PINTOR INDUSTRIAL", "PINTOR INDUSTRIAL", "INSPETOR SOLDA N1", "TECNICO PLANEJAMENTO", "TECNICO SEGURANCA DO TRABALHO", "TECNICO SEGURANCA DO TRABALHO", "SUPERVISOR MECANICA", "MONTADOR ANDAIME", "MONTADOR ANDAIME", "AJUDANTE", "MECANICO MONTADOR"];
  const lider = i => i < 6 ? "BENEDITO" : i < 14 ? "JAIRO SILVA" : i < 27 ? "ELTON" : i < 32 ? "APOIO" : "BENEDITO";
  const ids = nomes.map((n, i) => { const id = "p:demo" + i; R.push(reg(id, "pessoa", { mat: String(57300 + i * 7), nome: n.toUpperCase(), funcao: fun[i], tipo: i >= 27 && i < 32 ? "MOI" : "MOD", lider: lider(i), local: "NO SITE", turno: i === 33 || i === 34 ? "NOTURNO" : "ADM",
    status: i === 35 ? "FÉRIAS" : i >= 32 && i < 35 ? "MOBILIZANDO" : "EM CAMPO", necessidade: addDias(seg, -60 + i) })); return id; });
  // Controle de reforços (modelo)
  const C = hhModeloCtrl("reforcos"), cid = "c:demo-ref";
  R.push(reg(cid, "ctrl", { ...C, nome: "Reforços ED-1310KN-01", desc: "Controle de reforços do ED-1310KN-01 (Atkins e Brafer)" }));
  const elev = ["EL+ 500.500", "EL+ 504.900", "EL+ 505.800", "EL+ 508.600", "EL+ 511.600"], pri = ["PRIORIDADE I", "PRIORIDADE II", "PRIORIDADE III"];
  for (let i = 0; i < 40; i++) {
    const q = [4, 8, 2, 6, 12][i % 5], pu = [1.95, 1.44, 0.75, 2.9, 7.6][i % 5], mont = i < 14 ? [{ d: addDias(seg, -35 + i * 2), q }] : i < 20 ? [{ d: addDias(seg, -3), q: Math.floor(q / 2) }] : [];
    R.push(reg("ci:demo" + i, "citem", { c: cid, n: i + 1, v: { engenharia: i % 3 ? "ATKINS" : "BRAFER", tipo: i % 7 === 6 ? "ESPERA" : "REFORÇO", os: "2596", so: i % 2 ? "02" : "03", of: String(90686 + (i % 4) * 120),
      tag: (i % 3 ? "02A-6" : "03ED01A56") + String(10 + i).padStart(2, "0") + "AB"[i % 2], descricao: ["NERVURA", "CHAPA", "TALA", "NERVURA", "VIGA DE REFORÇO"][i % 5], qtd: q, peso_un: pu, peso: Math.round(q * pu * 1000) / 1000,
      fila: ["CD", "AB"][i % 2], elevacao: elev[i % 5], eixo: `${10 - (i % 9)}->${9 - (i % 9)}`, prioridade: pri[Math.floor(i / 14) % 3] }, mont }));
  }
  // Take off (cronograma HH)
  const at = [["1.1", "Montagem de andaimes tipo passarela de acesso", "EL+ 500.500", -40, -30, { "ENCARREGADO DE ANDAIMES": 40, "MONTADOR DE ANDAIMES": 320 }, 100],
    ["1.2", "Limpeza mecânica, lixamento, solda dos reforços (Prioridade I)", "EL+ 504.900", -35, -2, { "MECÂNICO MONTADOR": 280, "CALDEREIRO": 160, "SOLDADORES": 620 }, null],
    ["1.3", "Inspeção de qualidade, visual LP", "EL+ 504.900", -30, 0, { "INSPETOR DE QUALIDADE": 60 }, 70],
    ["1.4", "Pintura dos reforços", "EL+ 505.800", -20, 10, { "PINTORES": 160 }, 40],
    ["2.1", "Reforços Prioridade II", "EL+ 508.600", -5, 25, { "MECÂNICO MONTADOR": 220, "CALDEREIRO": 120, "SOLDADORES": 480, "AJUDANTES": 160 }, null],
    ["2.2", "Reforços Prioridade III", "EL+ 511.600", 14, 45, { "MECÂNICO MONTADOR": 260, "SOLDADORES": 520, "AJUDANTES": 180 }, null],
    ["3.1", "Desmontagem de andaimes", "EL+ 500.500", 40, 55, { "ENCARREGADO DE ANDAIMES": 30, "MONTADOR DE ANDAIMES": 240 }, 0]];
  const aIds = at.map(([edt, nome, local, i0, i1, hh, pct], i) => { const id = "a:demo" + i; R.push(reg(id, "ativ", { n: i + 1, cod: "HH-" + String(i + 1).padStart(3, "0"), edt, nome, local, grupo: edt.startsWith("1") ? "PRIORIDADE I" : edt.startsWith("2") ? "PRIORIDADE II/III" : "ANDAIMES",
    inicio: addDias(seg, i0), fim: addDias(seg, i1), qtd: "", und: "", hh, pct: pct ?? 0, ...(pct == null ? { ctrl: cid, filtro: edt === "1.2" ? "prioridade=PRIORIDADE I" : edt === "2.1" ? "prioridade=PRIORIDADE II" : "prioridade=PRIORIDADE III" } : {}) })); return id; });
  // Programação: semana passada e esta
  [addDias(seg, -7), seg].forEach((s, k) => R.push(reg("s:" + s, "semana", { equipes: [
    { id: "e1", nome: "EQUIPE 01", local: "ED-1310KN-01", desc: "Montagem de andaime externo e interno", lider: "BENEDITO", membros: ids.slice(0, 6), prog: HH_JORNADA_PADRAO, ativs: [aIds[0]], real: k ? {} : { [ids[3]]: [9, 9, 0, 9, 8, 0, 0] } },
    { id: "e2", nome: "EQUIPE 02", local: "EL+ 504.900", desc: "Reforços Prioridade I: limpeza, solda e inspeção", lider: "JAIRO SILVA", membros: ids.slice(6, 14), prog: HH_JORNADA_PADRAO, ativs: [aIds[1]], real: {} },
    { id: "e3", nome: "EQUIPE 03", local: "EL+ 508.600", desc: "Reforços Prioridade II", lider: "ELTON", membros: ids.slice(14, 25), prog: HH_JORNADA_PADRAO, ativs: [aIds[4]], real: {} },
    { id: "e4", nome: "APOIO", local: "ED-1310KN-01", desc: "Pintura, inspeção e apoio", lider: "APOIO", membros: ids.slice(25, 32), prog: HH_JORNADA_PADRAO, ativs: [aIds[2], aIds[3]], real: {} }] })));
  return R;
}
