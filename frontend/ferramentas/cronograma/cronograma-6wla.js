// ------------------------------------------------------------------ Cronograma dentro do 6WLA (pedido do MARLON, 01/12/2026)
/**
 * O cronograma é postado só no 6WLA: ao importar o cronograma atualizado no Lookahead ("🔄 Importar só o cronograma"
 * ou "📥 Importar planilha 6WLA"), as telas do Cronograma passam a mostrar as mesmas informações. Menu do 6WLA:
 *   Lookahead · Plano de ações 6WLA · Painel 6WLA · Cartilha 6WLA
 *   Cronograma · Plano de ação Cron. · Painel do Cronograma (curva S mostrando onde está o atraso)
 * Aqui ficam: o cronograma da obra vindo do 6WLA, o Gantt no estilo do Primavera P6 (faixas da EAP coloridas por nível,
 * barras críticas em vermelho, linha de base amarela e ligações), o fluxograma da EAP, o plano de ação das atividades
 * atrasadas e os gráficos do painel no estilo de relatório (barras empilhadas e área empilhada).
 */

// ---- Cronograma da obra = base do 6WLA
/** O 6WLA tem a lista de atividades importada (base): ela é o cronograma da obra. */
const cronDo6wla = () => { try { return !!wlaItem("base")?.dados?.atividades?.length; } catch (e) { return false; } };
let CRON_OBRA_CACHE = { b: null, l: null, n: -1 };
/** Linha do 6WLA → linha do cronograma (mesmos nomes de campo da ferramenta Cronograma). */
function cronDeWla(a, predDe) {
  const pct = a.pctT ?? a.pct; // % trabalho concluído (a coluna que o "Importar só o cronograma" atualiza)
  const c = { id: String(a.id ?? ""), wbs: a.edt || "", nome: a.nome || "", disc: a.disc || "", ativo: a.tag || "", pct: typeof pct === "number" ? pct : pct != null && pct !== "" ? Number(pct) : null,
    iniLB: a.iniLB, fimLB: a.fimLB, ini: a.ini ?? a.iniLB, fim: a.fim ?? a.fimLB, nivel: a.nivel, res: !!a.res, folga: a.folga, crit: a.crit, resp: a.resp || "", prio: a.prio || "",
    status: typeof wlaStatusAtv === "function" ? wlaStatusAtv(a) : a.status || "", trab: a.trab, trabR: a.trabR, trabLB: a.trabLB, pctF: typeof a.pct === "number" && a.pctT != null ? a.pct : null,
    pred: a.pred || predDe.get(String(a.id ?? "")) || null };
  Object.keys(c).forEach(k => { if (c[k] == null || c[k] === "" || Number.isNaN(c[k])) delete c[k]; });
  return c;
}
/** Cronogramas da obra: o do 6WLA (um só, id "6wla") ou, sem base no 6WLA, os importados na tabela cronogramas. */
function cronogramasObra() {
  const b = (() => { try { return wlaItem("base")?.dados; } catch (e) { return null; } })();
  if (!b?.atividades?.length) return estado.dados?.cronogramas || [];
  const tab = estado.dados?.cronogramas || [];
  if (CRON_OBRA_CACHE.b !== b || CRON_OBRA_CACHE.n !== tab.length) {
    // As predecessoras do cronograma antigo (MS Project / P6) continuam valendo para as ligações do Gantt e do Fluxograma.
    const predDe = new Map(); tab.forEach(c => (c.dados?.atividades || []).forEach(a => { if (a.pred && a.id) predDe.set(String(a.id), a.pred); }));
    let lim; try { lim = wlaCfg().limites; } catch (e) {}
    CRON_OBRA_CACHE = { b, n: tab.length, l: [{ id: "6wla", importado_em: b.cronograma?.em || b.em,
      dados: { arquivo: b.cronograma?.arquivo || b.arquivo || "Cronograma do 6WLA", atividades: b.atividades.map(a => cronDeWla(a, predDe)), ...(lim ? { limites: lim } : {}) } }] };
  }
  // Limites de severidade mudam sem trocar a base.
  try { const lim = wlaCfg().limites; if (lim) CRON_OBRA_CACHE.l[0].dados.limites = lim; else delete CRON_OBRA_CACHE.l[0].dados.limites; } catch (e) {}
  return CRON_OBRA_CACHE.l;
}

// ---- Gantt no estilo do Primavera P6
const P6 = { crit: "#E8262B", ok: "#3FB64A", real: "#1F3FBF", lb: "#E6C400", res: "#1F2A44", link: "#3A3A3A", hoje: "#D71920" };
const P6_LINHA = 24;
const dtCurtaCron = d => d == null ? "" : dataCron(d).replace(/\/\d{2}(\d{2})$/, "/$1"); // 21/01/27
function cronFechados() {
  if (!estado.cronFech) { let x = []; try { x = JSON.parse(localStorage.getItem("vertice_cron_fech") || "[]"); } catch (e) {} estado.cronFech = new Set(Array.isArray(x) ? x : []); }
  return estado.cronFech;
}
function guardarFechCron() { try { localStorage.setItem("vertice_cron_fech", JSON.stringify([...cronFechados()])); } catch (e) {} }
const chaveCron = a => String(a.id || a.wbs || a.nome);
function recolherCron(k) { const s = cronFechados(); s.has(k) ? s.delete(k) : s.add(k); guardarFechCron(); desenhar(); }
function nivelCronVer(n) { estado.cronNivel = Number(n) || 0; estado.cronFech = new Set(); guardarFechCron(); desenhar(); }
/** Nível de cada linha: o da planilha; tarefa sem nível fica um abaixo do resumo de cima. */
function niveisCron(linhas) {
  let ult = 0;
  return linhas.map(a => { let n = a.nivel != null && isFinite(Number(a.nivel)) ? Number(a.nivel) : null;
    if (n == null) n = a.res ? ult + 1 : ult + 1;
    if (a.res) ult = n; return n; });
}
/** Linhas que aparecem: respeita o "mostrar até o nível" e os resumos recolhidos (−/+). */
function linhasVisiveisCron(linhas, nvs) {
  const fech = cronFechados(), cap = estado.cronNivel || 0, vis = [];
  let corte = Infinity;
  linhas.forEach((a, i) => {
    const nv = nvs[i];
    if (nv > corte) return; corte = Infinity;
    if (cap && nv > cap) return;
    const temFilhos = a.res && i + 1 < linhas.length && nvs[i + 1] > nv;
    const fechado = temFilhos && (fech.has(chaveCron(a)) || (cap && nv >= cap));
    vis.push({ a, nv, temFilhos, fechado });
    if (fechado) corte = nv;
  });
  return vis;
}
const ehCritCron = (a, av) => a.crit === true || (a.folga != null && a.folga <= 0 && (a.pct ?? 0) < 100) || av?.sev === "CRITICAL";

// ---- Colunas do Cronograma (Gantt e Tabela): as do cronograma importado, cada uma pode ser ocultada ou reexibida (pedido do MARLON, 01/12/2026).
// w = largura no Gantt; g/t = visível por padrão no Gantt / na Tabela. Guardado neste navegador (vertice_cron_cols).
const durCron = a => a.iniLB != null && a.fimLB != null ? a.fimLB - a.iniLB + 1 : (a.ini ?? a.iniLB) != null && (a.fim ?? a.fimLB) != null ? (a.fim ?? a.fimLB) - (a.ini ?? a.iniLB) + 1 : null;
const desvCron = a => a.fim != null && a.fimLB != null ? a.fim - a.fimLB : null;
const COLS_VER_CRON = [
  { k: "id", t: "ID", w: 92, g: 1, t1: 1, cl: "g6-id", v: a => esc(a.id || a.wbs || "") },
  { k: "wbs", t: "EDT", w: 80, v: a => esc(a.wbs || "") },
  { k: "nome", t: "Nome da atividade", w: 280, g: 1, t1: 1, fixa: 1 },
  { k: "disc", t: "Disciplina", w: 150, t1: 1, v: a => esc(a.disc || "") },
  { k: "ativo", t: "TAG / Ativo", w: 110, t1: 1, v: a => esc(a.ativo || "") },
  { k: "resp", t: "Responsável", w: 120, v: a => esc(a.resp || "") },
  { k: "prio", t: "Prioridade", w: 90, v: a => esc(a.prio || "") },
  { k: "status", t: "Status", w: 110, v: a => esc(a.status || "") },
  { k: "dur", t: "Dur.", dica: "Duração na linha de base (dias)", w: 52, n: 1, g: 1, v: a => { const d = durCron(a); return d == null ? "" : num(d, 0); } },
  { k: "iniLB", t: "Início LB", w: 78, t1: 1, v: a => dtCurtaCron(a.iniLB), vt: a => dataCron(a.iniLB) },
  { k: "fimLB", t: "Término LB", w: 78, t1: 1, v: a => dtCurtaCron(a.fimLB), vt: a => dataCron(a.fimLB) },
  { k: "ini", t: "Início", w: 78, g: 1, t1: 1, v: a => dtCurtaCron(a.ini ?? a.iniLB), vt: a => dataCron(a.ini) },
  { k: "fim", t: "Término", w: 78, g: 1, t1: 1, v: a => dtCurtaCron(a.fim ?? a.fimLB), vt: a => dataCron(a.fim) },
  { k: "desvio", t: "Desvio", w: 60, n: 1, t1: 1, v: a => { const d = desvCron(a); return d == null ? "" : `<b class="${d > 0 ? "ruim" : d < 0 ? "bom" : ""}">${d > 0 ? "+" : ""}${num(d, 0)} d</b>`; } },
  { k: "folga", t: "Folga", w: 52, n: 1, t1: 1, v: a => a.folga == null ? "" : num(a.folga, 1) },
  { k: "pred", t: "Predecessoras", w: 120, v: a => esc((a.pred || []).join("; ")) },
  { k: "pctF", t: "% físico", w: 60, n: 1, v: a => a.pctF == null ? "" : num(a.pctF, 0) + "%" },
  { k: "pct", t: "%", w: 44, n: 1, g: 1, t1: 1, v: a => a.pct == null ? "" : num(a.pct, 0) + "%" },
  { k: "sit", t: "Situação", w: 90, t1: 1, so: "t" }];
// Largura de cada coluna ajustada à mão (arrastar a borda do cabeçalho; duplo clique volta ao padrão). Guardado neste navegador.
function largCronSalvas() { try { return JSON.parse(localStorage.getItem("vertice_cron_larg") || "{}") || {}; } catch (e) { return estado.cronLarg || {}; } }
function guardarLargCron(o) { estado.cronLarg = o; try { localStorage.setItem("vertice_cron_larg", JSON.stringify(o)); } catch (e) {} }
const redimCron = (vista, k) => `<span class="cron-redim" title="Arraste para ajustar a largura · duplo clique volta ao padrão" onpointerdown="largCronCol(event,'${vista}','${k}')" ondblclick="largCronCol(null,'${vista}','${k}')"></span>`;
function largCronCol(ev, vista, k) {
  const chave = vista + ":" + k, o = largCronSalvas();
  if (!ev) { delete o[chave]; guardarLargCron(o); return desenhar(); }
  ev.preventDefault(); ev.stopPropagation();
  const cab = ev.target.parentElement, x0 = ev.clientX, w0 = cab.getBoundingClientRect().width;
  const g6 = vista === "g" ? cab.closest(".g6") : null, cels = g6 ? [...cab.parentElement.children] : null, idx = cels ? cels.indexOf(cab) : -1;
  let w = w0;
  const mover = e => { w = Math.max(36, Math.min(900, Math.round(w0 + e.clientX - x0)));
    if (g6) { const ws = getComputedStyle(g6).getPropertyValue("--g6-cols").trim().split(/\s+/); ws[idx] = w + "px"; g6.style.setProperty("--g6-cols", ws.join(" "));
      g6.style.setProperty("--g6-w", ws.reduce((s2, x) => s2 + parseFloat(x), 0) + "px"); }
    else { cab.style.width = cab.style.minWidth = cab.style.maxWidth = w + "px"; } };
  const soltar = () => { document.removeEventListener("pointermove", mover); document.removeEventListener("pointerup", soltar); document.body.classList.remove("redimensionando");
    const o2 = largCronSalvas(); o2[chave] = w; guardarLargCron(o2); desenhar(); };
  document.body.classList.add("redimensionando");
  document.addEventListener("pointermove", mover); document.addEventListener("pointerup", soltar);
}
function colsCronSalvas() { try { return JSON.parse(localStorage.getItem("vertice_cron_cols") || "{}") || {}; } catch (e) { return estado.cronCols || {}; } }
/** Colunas visíveis na vista ("g" Gantt, "t" Tabela). Só oferece as que têm dado no cronograma importado. */
function colsCronVer(vista, linhas) {
  const sal = colsCronSalvas()[vista], tem = k => k === "nome" || k === "sit" || k === "dur" || k === "desvio" || linhas.some(a => { const c = COLS_VER_CRON.find(x => x.k === k); const v = c.v ? c.v(a) : ""; return v !== "" && v != null; });
  return COLS_VER_CRON.filter(c => (!c.so || c.so === vista) && (c.fixa || (Array.isArray(sal) ? sal.includes(c.k) : vista === "g" ? c.g : c.t1)) && tem(c.k));
}
function colCron(vista, k, ver) {
  const tudo = colsCronSalvas(), atual = Array.isArray(tudo[vista]) ? tudo[vista] : COLS_VER_CRON.filter(c => vista === "g" ? c.g : c.t1).map(c => c.k);
  tudo[vista] = ver ? [...new Set([...atual, k])] : atual.filter(x => x !== k); estado.cronCols = tudo;
  try { localStorage.setItem("vertice_cron_cols", JSON.stringify(tudo)); } catch (e) {}
  desenhar();
}
function colsCronPadrao(vista) { const tudo = colsCronSalvas(); delete tudo[vista]; estado.cronCols = tudo; try { localStorage.setItem("vertice_cron_cols", JSON.stringify(tudo)); } catch (e) {} desenhar(); dialogoColsCron(); }
function dialogoColsCron() {
  const vista = estado.cronSo === "todas" ? "t" : "g", D = dadosCron(), ver = new Set(colsCronVer(vista, D.base).map(c => c.k));
  const ofer = COLS_VER_CRON.filter(c => !c.so || c.so === vista);
  const temDado = c => c.fixa || ["sit", "dur", "desvio"].includes(c.k) || D.base.some(a => { const v = c.v ? c.v(a) : ""; return v !== "" && v != null; });
  dialogo(`Colunas ${vista === "g" ? "do Gantt" : "da Tabela"}`, `<p class="mudo" style="margin-top:0">Marque para exibir e desmarque para ocultar. Vale para este navegador. Colunas sem dado no cronograma importado ficam apagadas.</p>
    <div class="wla-colgrade">${ofer.map(c => `<label class="wla-colck" ${temDado(c) ? "" : 'style="opacity:.45" title="Sem dado no cronograma importado"'}><input type="checkbox" ${c.fixa ? "checked disabled" : ver.has(c.k) ? "checked" : ""} ${temDado(c) ? "" : "disabled"} onchange="colCron('${vista}','${c.k}',this.checked)">${c.t}</label>`).join("")}</div>
    <p style="margin-bottom:0"><button class="bt-sec" onclick="colsCronPadrao('${vista}')">Voltar ao padrão</button></p>`, [{ texto: "Fechar", classe: "primario" }]);
}

function ganttP6(linhas, h = hojeDia()) {
  if (!linhas.length) return vazio("Nada encontrado", "Nenhuma atividade para esta busca.");
  const datas = linhas.flatMap(a => [a.iniLB, a.fimLB, a.ini, a.fim]).filter(x => x != null);
  if (!datas.length) return vazio("Sem datas", "O cronograma não tem datas para desenhar o Gantt.");
  const nvs = niveisCron(linhas), min = Math.min(...nvs), vis = linhasVisiveisCron(linhas, nvs);
  // Árvore à esquerda igual à do Lookahead (pedido do MARLON, 01/12/2026): um bloco de 16 px por nível de cima, na cor do nível.
  const arvW = (Math.max(...vis.map(v => v.nv)) - min + 1) * 16;
  const cel = window.innerWidth <= 700, cols = cel ? COLS_VER_CRON.filter(c => c.k === "id" || c.k === "nome") : colsCronVer("g", linhas);
  const largN = cel ? 160 : Math.max(220, 280 - Math.max(0, cols.length - 6) * 10), lsal = largCronSalvas(), larg = c => !cel && lsal["g:" + c.k] ? lsal["g:" + c.k] : c.k === "nome" ? largN : c.w;
  const colsW = cols.reduce((s2, c) => s2 + (cel && c.k === "id" ? 70 : larg(c)), 0), esqW = arvW + colsW;
  const celula = (c, a) => c.k === "nome" ? `<span class="g6-nome" title="${esc(a.nome)}">${esc(a.nome)}</span>` : `<span class="${c.cl || "g6-op"}${c.n ? " n" : ""}">${c.v(a)}</span>`;
  const zoom = estado.cronZoom || "auto";
  let ini = Math.min(...datas, h) - 3, fim = Math.max(...datas, h) + 10;
  ini -= ((ini + 3) % 7 + 7) % 7; // começa numa segunda-feira (dia 0 = quinta-feira)
  const span = fim - ini + 1;
  const pd = zoom === "dia" ? 22 : zoom === "semana" ? 8 : zoom === "mes" ? 2.5 : Math.max(1.2, Math.min(14, Math.max(480, window.innerWidth - esqW - 120) / span));
  const W = Math.ceil(span * pd), x = d => (d - ini) * pd;
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  // Cabeçalho: meses (ou anos) em cima; semanas, dias ou meses embaixo. Linhas de grade no desenho por cima.
  let cima = "", baixo = "", grade = "";
  for (let d = ini; d <= fim; d++) {
    const [a, m, dd] = isoDia(d).split("-").map(Number);
    if (pd < 2.2) { // escala longa: anos em cima, meses embaixo
      if ((m === 1 && dd === 1) || d === ini) { const fa = Math.min(fim, diaDe(`${a}-12-31`)); cima += `<span style="left:${x(d)}px;width:${(fa - d + 1) * pd}px">${(fa - d + 1) * pd > 30 ? a : ""}</span>`; }
      if (dd === 1 || d === ini) { const fm = Math.min(fim, diaDe(isoDia(d).slice(0, 8) + "01") + new Date(Date.UTC(a, m, 0)).getUTCDate() - 1);
        baixo += `<span style="left:${x(d)}px;width:${(fm - d + 1) * pd}px">${(fm - d + 1) * pd > 14 ? MES[m - 1].slice(0, (fm - d + 1) * pd > 24 ? 3 : 1).toUpperCase() : ""}</span>`; if (dd === 1) grade += `<line x1="${x(d)}" x2="${x(d)}" y1="0" y2="100%" class="g6-gm"/>`; }
    } else {
      if (dd === 1 || d === ini) { const fm = Math.min(fim, diaDe(isoDia(d).slice(0, 8) + "01") + new Date(Date.UTC(a, m, 0)).getUTCDate() - 1);
        cima += `<span style="left:${x(d)}px;width:${(fm - d + 1) * pd}px">${(fm - d + 1) * pd > 46 ? MES[m - 1] + "/" + String(a).slice(2) : ""}</span>`; if (dd === 1) grade += `<line x1="${x(d)}" x2="${x(d)}" y1="0" y2="100%" class="g6-gm"/>`; }
      if (pd >= 14) baixo += `<span style="left:${x(d)}px;width:${pd}px">${dd}</span>`;
      else if (((d + 3) % 7 + 7) % 7 === 0 && pd * 7 >= 30) { baixo += `<span style="left:${x(d)}px;width:${7 * pd}px">${dd}/${m}</span>`; grade += `<line x1="${x(d)}" x2="${x(d)}" y1="0" y2="100%" class="g6-gs"/>`; }
    }
  }
  const cores = typeof coresWla === "function" ? coresWla() : ["#C9F0C9", "#C8F6F6", "#D2D2F7", "#FFF0C4", "#F6D8E7", "#E4E4E4"];
  const fontes = typeof fontesWla === "function" ? fontesWla() : cores.map(() => "#1B1B1B");
  const nCor = nv => Math.min(5, Math.max(0, nv)); // mesmo tom do nível no Lookahead (0 = projeto)
  // Posição de cada linha (para as ligações).
  const pos = new Map(); vis.forEach((v, i) => { if (v.a.id) pos.set(String(v.a.id), i); });
  const avs = vis.map(v => v.a.res ? null : avaliarCron(v.a, h));
  const rows = vis.map((v, i) => {
    const a = v.a, av = avs[i], crit = !a.res && ehCritCron(a, av), i0 = a.ini ?? a.iniLB, f0 = a.fim ?? a.fimLB;
    const faixas = Array.from({ length: v.nv - min }, (_, k) => `<i style="background:${cores[nCor(min + k)]}"></i>`).join("")
      + `<i class="eu" ${a.res ? `style="background:${cores[nCor(v.nv)]}"` : ""}>${v.temFilhos ? `<button class="g6-bt" onclick="recolherCron(${esc(JSON.stringify(chaveCron(a)))})" title="${v.fechado ? "Mostrar" : "Recolher"}">${v.fechado ? "+" : "−"}</button>` : ""}</i>`;

    const estilo = a.res ? `style="--g6c:${cores[nCor(v.nv)]};--g6f:${fontes[nCor(v.nv)]}"` : "";
    let barras = "";
    if (a.iniLB != null && a.fimLB != null && !a.res) barras += `<i class="g6-lb" style="left:${x(a.iniLB)}px;width:${Math.max(2, (a.fimLB - a.iniLB + 1) * pd)}px" title="Linha de base ${dataCron(a.iniLB)} a ${dataCron(a.fimLB)}"></i>`;
    if (i0 != null && f0 != null) {
      const l = x(Math.min(i0, f0)), w = Math.max(pd, (Math.abs(f0 - i0) + 1) * pd);
      if (a.res) barras += `<i class="g6-res" style="left:${l}px;width:${w}px" title="${esc(a.nome)}: ${dataCron(i0)} a ${dataCron(f0)}"></i>`;
      else if (i0 === f0) barras += `<i class="g6-marco" style="left:${x(i0) + pd / 2 - 6}px;background:${crit ? P6.crit : P6.ok}" title="${esc(a.nome)} · ${dataCron(i0)}"></i>`;
      else barras += `<i class="g6-bar" style="left:${l}px;width:${w}px;--g6b:${(a.pct ?? 0) >= 100 ? P6.real : crit ? P6.crit : P6.ok}" title="${esc(a.nome)} · ${dataCron(i0)} a ${dataCron(f0)}${a.pct != null ? ` · ${num(a.pct, 0)}%` : ""}${av ? ` · +${av.desvio} d` : ""}">${a.pct > 0 && a.pct < 100 ? `<b style="width:${Math.min(100, a.pct)}%"></b>` : ""}</i>`;
      if (!a.res) barras += `<span class="g6-rot" style="left:${x(Math.max(i0, f0)) + pd + 4}px">${esc(a.nome)}${av ? ` <em>+${av.desvio} d</em>` : ""}</span>`;
    }
    return `<div class="g6-l ${a.res ? "g6-r" : ""}" ${estilo} data-cid="${esc(String(a.id ?? ""))}"><div class="g6-esq"><div class="g6-arv">${faixas}</div><div class="g6-cels">
      ${cols.map(c => celula(c, a)).join("")}</div></div>
      <div class="g6-dir" style="width:${W}px">${barras}</div></div>`;
  }).join("");
  // Ligações término → início (FS), como no P6: vermelhas entre críticas.
  let lig = "", nLig = 0;
  vis.forEach((v, j) => {
    const s = v.a; if (!s.pred || nLig > 4000) return;
    const s0 = s.ini ?? s.iniLB; if (s0 == null) return;
    s.pred.forEach(p => { const i = pos.get(String(p)); if (i == null || i === j) return; const q = vis[i].a, q1 = q.fim ?? q.fimLB; if (q1 == null) return;
      const x1 = x(q1) + pd, y1 = i * P6_LINHA + P6_LINHA / 2 - 2, x2 = x(s0), y2 = j * P6_LINHA + P6_LINHA / 2 - 2, cr = ehCritCron(q, avs[i]) && ehCritCron(s, avs[j]);
      const d = x2 >= x1 + 8 ? `M${x1} ${y1}H${x2 - 4}V${y2 + (y2 > y1 ? -5 : 5)}` : `M${x1} ${y1}h6V${y2 + (y2 > y1 ? -9 : 9)}H${x2 - 6}V${y2}H${x2}`;
      lig += `<path d="${d}" class="${cr ? "g6-lc" : ""}"/>`; nLig++; });
  });
  const hojeX = h >= ini && h <= fim ? x(h) + pd / 2 : null;
  const svg = `<svg class="g6-svg" width="${W}" height="${vis.length * P6_LINHA}" style="left:${esqW}px">${grade}
    ${hojeX != null ? `<line x1="${hojeX}" x2="${hojeX}" y1="0" y2="100%" class="g6-hoje"/>` : ""}<g class="g6-lig">${lig}</g></svg>`;
  const ctl = `<div class="barra-filtro cron-ctl cron-ctl2">${segmentado([["auto", "Ajustar"], ["dia", "Dias"], ["semana", "Semanas"], ["mes", "Meses"]], zoom, "zoomCron")}
    <label class="chip-filtro" style="cursor:default">Nível<select onchange="nivelCronVer(this.value)"><option value="0">Todos</option>${[...new Set(nvs)].sort((a, b) => a - b).filter(n => n < Math.max(...nvs)).map(n => `<option value="${n}" ${estado.cronNivel === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    ${cronFechados().size ? `<button class="link" onclick="nivelCronVer(estado.cronNivel||0)">Expandir tudo</button>` : ""}
    ${legenda([["Crítica (folga ≤ 0)", P6.crit], ["Não crítica", P6.ok], ["Realizado / concluída", P6.real], ["Linha de base", P6.lb], ["Resumo (EAP)", P6.res], ["Hoje", P6.hoje]])}</div>`;
  return `${ctl}<div class="cartao sem-pad"><div class="g6" data-hoje="${hojeX == null ? "" : esqW + hojeX}" style="--g6-arv:${arvW}px;--g6-w:${colsW}px;--g6-cols:${cols.map(c => (cel && c.k === "id" ? 70 : larg(c)) + "px").join(" ")}">
    <div class="g6-in">
      <div class="g6-l g6-cab"><div class="g6-esq"><div class="g6-arv"></div><div class="g6-cels">${cols.map(c => `<span class="${c.k === "nome" ? "g6-nome" : c.cl || "g6-op"}${c.n ? " n" : ""}"${c.dica ? ` title="${c.dica}"` : ""}>${c.t}${cel ? "" : redimCron("g", c.k)}</span>`).join("")}</div></div>
        <div class="g6-dir" style="width:${W}px"><div class="g6-cima">${cima}</div><div class="g6-baixo">${baixo}</div></div></div>
      <div class="g6-corpo">${svg}${rows}</div>
    </div></div></div>
    <p class="mudo" style="font-size:12px;margin:6px 4px 0">${vis.length} de ${linhas.length} linhas · resumos coloridos pelo nível da EAP (cores das Configurações do 6WLA) · −/+ recolhe o resumo · barra vermelha = crítica, verde = com folga, azul = realizado, amarela = linha de base.</p>`;
}

// ---- Fluxograma da EAP (caixas como no P6: código, nome e situação)
function eapFechados() {
  if (!estado.eapFech) { let x = []; try { x = JSON.parse(localStorage.getItem("vertice_eap_fech") || "[]"); } catch (e) {} estado.eapFech = new Set(Array.isArray(x) ? x : []); }
  return estado.eapFech;
}
function recolherEap(k) { const s = eapFechados(); s.has(k) ? s.delete(k) : s.add(k); try { localStorage.setItem("vertice_eap_fech", JSON.stringify([...s])); } catch (e) {} desenhar(); }
function nivelEapVer(n) { estado.eapNivel = Number(n); estado.eapFech = new Set(); try { localStorage.removeItem("vertice_eap_fech"); } catch (e) {} desenhar(); }
/** Árvore dos resumos pelo nível; cada nó guarda as tarefas que estão debaixo dele (todas as profundidades). */
function arvoreEap(linhas) {
  const nvs = niveisCron(linhas), raizes = [], pilha = [], todas = [];
  linhas.forEach((a, i) => {
    const nv = nvs[i];
    while (pilha.length && pilha[pilha.length - 1].nv >= nv) pilha.pop();
    if (a.res) { const no = { a, nv, filhos: [], tarefas: [] }; (pilha.length ? pilha[pilha.length - 1].filhos : raizes).push(no); pilha.push(no); }
    else { todas.push(a); pilha.forEach(p => p.tarefas.push(a)); }
  });
  return { raizes, todas };
}
function caixaEap(no, h, prof, max) {
  const t = no.tarefas, k = chaveCron(no.a), fech = eapFechados().has(k) || prof >= max;
  const real = t.length ? realCron(t) : null, avs = t.map(a => avaliarCron(a, h)).filter(Boolean);
  const maxDv = avs.length ? Math.max(...avs.map(x => x.desvio)) : 0, crit = avs.some(x => x.sev === "CRITICAL");
  const fimLB = t.length ? Math.max(...t.map(a => a.fimLB ?? a.fim ?? -Infinity)) : null, fim = t.length ? Math.max(...t.map(a => a.fim ?? a.fimLB ?? -Infinity)) : null;
  const st = !t.length ? "" : real >= 99.95 ? "ok" : !avs.length ? "ok" : crit ? "crit" : "atr";
  const rod = !t.length ? "Sem atividades" : real >= 99.95 ? "Concluído" : avs.length ? `${avs.length} atrasada${avs.length > 1 ? "s" : ""} · até +${maxDv} d` : "No prazo";
  const caixa = `<div class="eap-caixa" title="${esc(no.a.nome)}"><span class="eap-cod">${esc(no.a.wbs || no.a.id || "")}</span><b class="eap-nome">${esc(no.a.nome)}</b>
    <span class="eap-dt">${real == null ? "" : `${num(real)}% · `}${isFinite(fimLB) && fimLB != null ? `LB ${dtCurtaCron(fimLB)}` : ""}${isFinite(fim) && fim != null && fim !== fimLB ? ` → ${dtCurtaCron(fim)}` : ""}</span>
    <span class="eap-rod ${st}">${rod}</span></div>`;
  const temF = no.filhos.length > 0;
  const bt = temF ? `<button class="eap-bt" onclick="recolherEap(${esc(JSON.stringify(k))})" title="${fech ? "Mostrar" : "Recolher"}">${fech ? "+" : "−"}</button>` : "";
  return { caixa, bt, fech: fech || !temF };
}
function noEap(no, h, prof, max) {
  const c = caixaEap(no, h, prof, max);
  if (prof === 0) return `<div class="eap-raiz">${c.caixa}${c.bt}${c.fech ? "" : `<ul class="eap-h">${no.filhos.map(f => `<li>${noEap(f, h, prof + 1, max)}</li>`).join("")}</ul>`}</div>`;
  return `<div class="eap-no">${c.caixa}${c.bt}${c.fech ? "" : `<ul class="eap-v">${no.filhos.map(f => `<li>${noEap(f, h, prof + 1, max)}</li>`).join("")}</ul>`}</div>`;
}
function eapCron(linhas, h = hojeDia()) {
  const { raizes, todas } = arvoreEap(linhas);
  if (!raizes.length) return vazio("Sem EAP", "O cronograma não tem tarefas resumo (níveis) para montar o fluxograma da EAP.");
  const raiz = raizes.length === 1 ? raizes[0] : { a: { nome: (cronogramasVisiveis(TODAS)[0]?.dados?.arquivo || "Cronograma da obra").replace(/\.(xlsx?|xlsm|csv)$/i, ""), wbs: "" }, nv: -1, filhos: raizes, tarefas: todas };
  const max = estado.eapNivel ?? 2;
  const ctl = `<div class="barra-filtro cron-ctl"><label class="chip-filtro" style="cursor:default">Mostrar níveis<select onchange="nivelEapVer(this.value)">${[1, 2, 3, 4, 6, 99].map(n => `<option value="${n}" ${max === n ? "selected" : ""}>${n === 99 ? "Todos" : n}</option>`).join("")}</select></label>
    ${legenda([["No prazo / concluído", "#1E8E3E"], ["Atrasado", "#E07B00"], ["Crítico", "#D93025"]])}</div>`;
  return `${ctl}<div class="cartao eap-quadro"><div class="eap-rolagem">${noEap(raiz, h, 0, max)}</div></div>
    <p class="mudo" style="font-size:12px;margin:6px 4px 0">Cada caixa é uma tarefa resumo da EAP: código, nome, avanço físico (peso = duração da linha de base), término da linha de base → tendência e a situação das atividades debaixo dela. − / + recolhe.</p>`;
}

// ---- Plano de ação das atividades atrasadas do cronograma
const CAUSAS_CRON = ["Engenharia / projeto", "Material / suprimentos", "Mão de obra", "Equipamento", "Frente / liberação", "Método / planejamento", "Clima", "Cliente / aprovação", "Segurança", "Qualidade / retrabalho", "Outros"];
/** Ações do plano do cronograma: ficam na tabela do 6WLA (wla_itens, tipo acao) com origem "cron"; não entram no plano do 6WLA. */
const cronAcoes = () => (estado.dados?.wla || []).filter(x => x.tipo === "acao" && x.dados?.origem === "cron");
const podeAcaoCron = () => podeEditarFerr("cronograma") && podeEditarFerr("wla");
/** Atividades atrasadas: término de tendência depois da linha de base, ou data de tendência vencida sem concluir. */
function atrasadasCron(tarefas, h = hojeDia()) {
  const l = criticasCron(tarefas), ja = new Set(l.map(x => x.a));
  tarefas.forEach(a => { if (!ja.has(a) && (a.pct ?? 0) < 100 && a.fim != null && a.fim < h) l.push({ a, av: { desvio: h - a.fim, sev: "MINOR", vencida: true, semFolga: false } }); });
  return l;
}
function telaCronAcoes() {
  const t = { titulo: "Plano de ação do cronograma", sub: "" };
  const D = dadosCron(), h = D.h;
  if (!D.crons.length) return { ...t, html: D.topo + D.vazio };
  const atr = atrasadasCron(D.tarefas, h), ids = new Set(D.tarefas.map(a => String(a.id || "")));
  const todas = cronAcoes().filter(x => !D.filtrado || ids.has(String(x.dados.id_ativ || "")));
  const porAtv = new Map(); todas.forEach(x => { const k = String(x.dados.id_ativ || ""); if (!porAtv.has(k)) porAtv.set(k, []); porAtv.get(k).push(x); });
  const pode = podeAcaoCron(), so = estado.cronAcSo === "acoes" ? "acoes" : "atrasadas";
  // Tarefas resumo acima da atividade (local, eixo, fila...): sem elas não dá para saber onde é a atividade.
  const porId = new Map(D.tarefas.map(a => [String(a.id || ""), a]));
  const caminho = a => { const l = (a?._pais || []).map(j => D.linhas[j]).filter(r => r && r.nome && Number(r.nivel ?? 1) > 0);
    return l.length ? `<div class="cron-cam">${l.map(r => `<span title="${esc((r.wbs ? r.wbs + " · " : "") + r.nome)}">${esc(r.nome)}</span>`).join("<i>›</i>")}</div>` : ""; };
  const semPlano = atr.filter(x => !(porAtv.get(String(x.a.id || "")) || []).some(acaoAberta)).length;
  const abertas = todas.filter(acaoAberta), atrAc = todas.filter(acaoAtrasada);
  const resumo = `<span class="cron-ac-resumo"><b>${atr.length}</b> atividade${atr.length === 1 ? "" : "s"} atrasada${atr.length === 1 ? "" : "s"}${D.filtrado ? " no filtro" : ""} · <b class="${semPlano ? "ruim" : "bom"}">${semPlano}</b> sem plano de ação · <b>${abertas.length}</b> ${abertas.length === 1 ? "ação aberta" : "ações abertas"}${atrAc.length ? ` (<b class="ruim">${atrAc.length}</b> com prazo vencido)` : ""}</span>`;
  const barra = `<div class="barra-filtro cron-ctl">${segmentado([["atrasadas", `Atividades atrasadas (${atr.length})`], ["acoes", `Ações (${todas.length})`]], so, "trocarCronAc")}${D.filtrosIn}${resumo}</div>`;
  let corpo;
  if (so === "atrasadas") {
    corpo = atr.length ? `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab cron-ac-tab"><thead><tr><th>ID</th><th>Atividade</th><th>Disciplina</th><th>Término LB</th><th>Término tend.</th><th class="n">Desvio</th><th>Severidade</th><th class="n">%</th><th>Plano de ação</th><th></th></tr></thead><tbody>
      ${atr.map(({ a, av }) => { const ac = porAtv.get(String(a.id || "")) || [], ab = ac.filter(acaoAberta);
        return `<tr><td class="mono">${esc(a.id || a.wbs || "")}</td><td class="cron-atv">${caminho(a)}<b>${esc(a.nome)}</b></td><td>${esc(a.disc || "")}</td><td>${dataCron(a.fimLB)}</td><td>${dataCron(a.fim)}</td>
          <td class="n ruim">+${num(av.desvio, 0)} d${av.vencida && !(a.fimLB != null && a.fim > a.fimLB) ? `<small class="mudo"> vencida</small>` : ""}</td><td><span class="nc-selo nc-${av.sev.toLowerCase()}">${SEV[av.sev].t}</span></td><td class="n">${a.pct == null ? "—" : num(a.pct, 0) + "%"}</td>
          <td>${ab.length ? `<button class="link" onclick="estado.cronAcSo='acoes';desenhar()">${ab.length} aberta${ab.length > 1 ? "s" : ""}</button>` : ac.length ? `<span class="wla-st ok">Concluído</span>` : `<span class="cron-sem">Sem ação</span>`}</td>
          <td>${pode ? `<button class="bt-sec cron-mais" onclick="dialogoCronAcao('',${esc(JSON.stringify(String(a.id || "")))})">＋ Ação</button>` : ""}</td></tr>`; }).join("")}</tbody></table></div></div>`
      : vazio("Nenhuma atividade atrasada", "Nenhuma atividade com término de tendência depois da linha de base ou com a data vencida.");
  } else {
    const l = todas.slice().sort((a, b) => Number(acaoAberta(b)) - Number(acaoAberta(a)) || String(prazoAcao(a) || "9999").localeCompare(String(prazoAcao(b) || "9999")));
    const sit = a => !acaoAberta(a) ? `<span class="wla-st ok">Concluída</span>` : acaoAtrasada(a) ? `<span class="wla-st ruim">Atrasada</span>` : `<span class="wla-st prazo">No prazo</span>`;
    corpo = l.length ? `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab cron-ac-tab"><thead><tr><th>Nº</th><th>ID</th><th>Atividade</th><th>Disciplina</th><th class="n">Desvio</th><th>Causa do atraso</th><th>O quê</th><th>Quem</th><th>Empresa</th><th>Prazo</th><th>Reprogramada</th><th>Concluída</th><th class="n">Recuperar</th><th>Situação</th><th></th></tr></thead><tbody>
      ${l.map(x => { const d = x.dados, idj = esc(JSON.stringify(x.id));
        return `<tr><td class="mono">PAC-${String(d.num || 0).padStart(3, "0")}</td><td class="mono">${esc(d.id_ativ || "")}</td><td class="cron-atv">${caminho(porId.get(String(d.id_ativ || "")))}<b>${esc(d.atividade || "")}</b></td><td>${esc(d.disc || "")}</td><td class="n">${d.desvio ? "+" + num(d.desvio, 0) + " d" : ""}</td>
          <td>${esc(d.causa || "")}</td><td class="cron-oque">${esc(d.oque || "")}${d.obs ? `<small>${esc(d.obs)}</small>` : ""}</td><td>${esc(d.quem || "")}</td><td>${esc(d.empresa || "")}</td>
          <td>${d.quando ? dataBR(d.quando) : ""}</td><td>${d.reprog ? dataBR(d.reprog) : ""}</td><td>${d.concluida ? dataBR(d.concluida) : ""}</td><td class="n">${d.recuperar ? num(d.recuperar, 0) + " d" : ""}</td><td>${sit(x)}</td>
          <td class="wla-bts">${pode ? `${acaoAberta(x) ? `<button class="bt-ic" title="Concluir hoje" onclick="concluirCronAcao(${idj})">✔️</button>` : ""}<button class="bt-ic" title="Editar" onclick="dialogoCronAcao(${idj})">✏️</button><button class="bt-ic" title="Excluir" onclick="excluirWlaAcao(${idj})">🗑️</button>` : ""}</td></tr>`; }).join("")}</tbody></table></div></div>`
      : vazio("Nenhuma ação ainda", pode ? "Na aba Atividades atrasadas, use ＋ Ação na atividade para criar o plano de recuperação." : "Nenhuma ação cadastrada.");
  }
  return { ...t, acoes: pode ? `<button class="primario" onclick="dialogoCronAcao()">＋ Nova ação</button>` : "", html: D.topo + barra + corpo };
}
function trocarCronAc(k) { estado.cronAcSo = k; desenhar(); }
function dialogoCronAcao(id, idAtiv) {
  if (!podeAcaoCron()) return aviso("Esta conta só visualiza o plano de ação do cronograma.");
  const x = id ? wlaItem(id)?.dados || {} : {}, D = dadosCron(), atr = atrasadasCron(D.tarefas, D.h);
  const ativ = idAtiv ?? x.id_ativ ?? "", criado = x.criado || hoje();
  const dl = (idl, ops) => `<datalist id="${idl}">${[...new Set(ops.filter(Boolean))].sort().map(o => `<option value="${esc(o)}">`).join("")}</datalist>`;
  const outras = cronAcoes().map(a => a.dados);
  dialogo(id ? "Editar ação do cronograma" : "Nova ação do cronograma", `
    <p class="mudo" style="margin:0 0 6px">Criada em <b>${dataBR(criado)}</b>${id ? "" : " (data de hoje, automática)"}</p>
    <div class="linha-campos"><label>ID da atividade<input id="caId" list="caIds" value="${esc(ativ)}" onchange="cronPreencherAtv(this.value)"></label><label>Disciplina<input id="caDisc" value="${esc(x.disc || "")}"></label></div>
    ${dl("caIds", atr.map(({ a }) => String(a.id || "")))}
    <label>Atividade<input id="caAtv" value="${esc(x.atividade || "")}"></label>
    <p class="mudo" id="caInfo" style="margin:2px 0 8px;font-size:13px"></p>
    <label>Causa do atraso<select id="caCausa">${CAUSAS_CRON.map(c => `<option ${x.causa === c ? "selected" : ""}>${c}</option>`).join("")}</select></label>
    <label>O quê (ação para recuperar o prazo)<textarea id="caOque" rows="3">${esc(x.oque || "")}</textarea></label>
    <div class="linha-campos"><label>Quem<input id="caQuem" list="caQuens" value="${esc(x.quem || "")}"></label><label>Empresa<input id="caEmp" list="caEmps" value="${esc(x.empresa || "")}"></label><label>Dias a recuperar<input type="number" min="0" id="caRec" value="${esc(x.recuperar ?? "")}"></label></div>
    ${dl("caQuens", outras.map(d => d.quem))}${dl("caEmps", ["PAREX", "VALE", ...outras.map(d => d.empresa)])}
    <div class="linha-campos"><label>Prazo<input type="date" id="caQuando" value="${esc(x.quando || "")}"></label><label>Reprogramada<input type="date" id="caReprog" value="${esc(x.reprog || "")}"></label><label>Concluída em<input type="date" id="caConcl" value="${esc(x.concluida || "")}"></label></div>
    <label>Observação<textarea id="caObs" rows="2">${esc(x.obs || "")}</textarea></label>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const oque = val("caOque").trim(); if (!oque) { aviso("Descreva a ação (o quê)."); return false; }
      const idA = val("caId").trim(), a = D.tarefas.find(t => String(t.id || "") === idA), av = a ? atr.find(z => z.a === a)?.av : null;
      const num0 = x.num || Math.max(0, ...cronAcoes().map(c => Number(c.dados.num) || 0)) + 1;
      const d = { ...x, origem: "cron", num: num0, criado, id_ativ: idA, atividade: val("caAtv").trim(), disc: val("caDisc").trim(), desvio: x.desvio ?? av?.desvio ?? null,
        causa: val("caCausa"), oque, quem: val("caQuem").trim(), empresa: val("caEmp").trim(), recuperar: Number(val("caRec")) || null,
        quando: val("caQuando"), reprog: val("caReprog"), concluida: val("caConcl"), obs: val("caObs").trim() };
      Object.keys(d).forEach(k => { if (d[k] == null || d[k] === "") delete d[k]; });
      gravarWlaItens([{ id: id || "cr:" + novoId(), tipo: "acao", dados: d, atualizado_em: new Date().toISOString() }]).then(ok => ok && aviso("Ação salva."));
    } }]);
  document.getElementById("dlg").classList.add("largo");
  if (ativ) cronPreencherAtv(ativ, !id);
}
/** Preenche atividade, disciplina e o resumo do atraso pelo ID. */
function cronPreencherAtv(id, forcar) {
  const D = dadosCron(), a = D.tarefas.find(t => String(t.id || "") === String(id).trim()), info = document.getElementById("caInfo");
  if (!a) { if (info) info.textContent = ""; return; }
  const p = (k, v) => { const el = document.getElementById(k); if (el && (forcar || !el.value)) el.value = v || ""; };
  p("caAtv", a.nome); p("caDisc", a.disc);
  const av = atrasadasCron([a], D.h)[0]?.av;
  if (info) info.textContent = `Término LB ${dataCron(a.fimLB)} · tendência ${dataCron(a.fim)} · ${av ? `+${av.desvio} d (${SEV[av.sev].t})` : "no prazo"} · avanço ${a.pct == null ? "—" : num(a.pct, 0) + "%"}`;
}
function concluirCronAcao(id) {
  const x = wlaItem(id); if (!x) return;
  gravarWlaItens([{ ...x, dados: { ...x.dados, concluida: hoje() }, atualizado_em: new Date().toISOString() }]).then(ok => ok && aviso("Ação concluída hoje."));
}

// ---- Painel do Cronograma: curva S (onde está o atraso) e gráficos no estilo de relatório
function telaCronPainel() {
  const t = { titulo: "Painel do cronograma", sub: "Curva S com o atraso marcado, onde está o atraso e a situação por disciplina" };
  const D = dadosCron(), h = D.h;
  if (!D.crons.length) return { ...t, html: D.topo + D.vazio };
  const c = calcPainelCron(D.tarefas, h);
  // Só a Situação por disciplina, na largura toda (o MARLON tirou o Avanço previsto e as Atividades por mês em 01/12/2026).
  const extra = c ? `<div class="mk-duas mk-uma">${cartaoMck("Situação das atividades por disciplina", "% do nº de atividades", mckSituacao(c))}</div>` : "";
  return { ...t, html: D.filtros + painelCron(D.tarefas, h) + extra };
}
// Paleta do relatório (azul-marinho, azuis e cinzas; vermelho só para o crítico).
const MCK = { navy: "#051C2C", azul: "#2251FF", ciano: "#00A9F4", teal: "#3C96B4", claro: "#AAE6F0", cinza: "#7F8C99", cinza2: "#B3BDC6", cinza3: "#E6E9EC", crit: "#E5546C" };
const cartaoMck = (tit, unid, corpo) => `<div class="cartao mk-cartao"><h3><b>${esc(tit)}</b>${unid ? `<span>, ${esc(unid)}</span>` : ""}</h3>${corpo}</div>`;
const corTxtMck = c => [MCK.navy, MCK.azul, MCK.teal, "#4E5D6C", MCK.cinza, "#1B3A57", "#6C8EBF", MCK.crit].includes(c) ? "#fff" : "#051C2C";
/** Situação de uma atividade hoje (para as barras empilhadas). */
function sitCron(a, h) {
  if ((a.pct ?? 0) >= 100) return 0;
  const av = avaliarCron(a, h);
  if (av?.sev === "CRITICAL") return 3; if (av || (a.fim != null && a.fim < h)) return 2; return 1;
}
const SIT_MCK = [["Concluída", MCK.navy], ["Em dia", MCK.azul], ["Atrasada", MCK.claro], ["Crítica", MCK.crit]];
const legMck = l => `<div class="mk-leg">${l.map(([t, c]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join("")}</div>`;
/** Colunas 100% empilhadas, uma por disciplina, e a coluna Total com moldura (como o "Total" do modelo). */
function mckSituacao(c) {
  const cols = c.pacotes.slice().sort((a, b) => casaBloco(a.disc) - casaBloco(b.disc) || a.nome.localeCompare(b.nome)).map(p => ({ t: p.nome, n: p.l.length, v: SIT_MCK.map((_, i) => p.l.filter(a => sitCron(a, c.h) === i).length) }));
  cols.push({ t: "Total", n: c.atvs.length, v: SIT_MCK.map((_, i) => c.atvs.filter(a => sitCron(a, c.h) === i).length), tot: true });
  // Colunas mais largas e o nome da disciplina em até 2 linhas: os rótulos não encavalam e as barras começam abaixo deles.
  const cw = 50, gap = 30, W = Math.max(360, cols.length * (cw + gap) + 20), topo = 64, H = 320, alt = H - topo - 8;
  const linhasNome = t => { const p = String(t).replace(/^\d+\s*[-–.]\s*/, "").split(/(?<=[\s\/-])/); const l = [""];
    p.forEach(w => { if ((l[l.length - 1] + w).trim().length > 10 && l[l.length - 1].trim()) l.push(w); else l[l.length - 1] += w; });
    const r = l.map(x => x.trim()).filter(Boolean); if (r.length > 2) r.splice(1, r.length - 1, r.slice(1).join(" ")); return r.map(x => x.length > 11 ? x.slice(0, 10) + "…" : x); };
  let s = "";
  cols.forEach((col, k) => {
    const x0 = 10 + k * (cw + gap) + (col.tot ? 6 : 0); let y = topo;
    const nl = linhasNome(col.t);
    s += `<text x="${x0 + cw / 2}" y="${nl.length > 1 ? 14 : 27}" class="mk-tc"${col.tot ? ' font-weight="700"' : ""}><title>${esc(col.t)}</title>${nl.map((t, i) => `<tspan x="${x0 + cw / 2}" dy="${i ? 13 : 0}">${esc(t)}</tspan>`).join("")}</text><text x="${x0 + cw / 2}" y="48" class="mk-tc mk-mudo">100% = ${col.n}</text>`;
    if (col.tot) s += `<rect x="${x0 - 7}" y="2" width="${cw + 14}" height="${H - 4}" fill="none" stroke="currentColor" stroke-opacity=".5"/>`;
    col.v.forEach((n, i) => { if (!n || !col.n) return; const hh = n / col.n * alt, cor = SIT_MCK[i][1];
      s += `<rect x="${x0}" y="${y}" width="${cw}" height="${hh}" fill="${cor}"><title>${esc(col.t)} · ${SIT_MCK[i][0]}: ${n}</title></rect>`;
      if (hh >= 14) s += `<text x="${x0 + cw / 2}" y="${y + hh / 2 + 4}" class="mk-tc" style="fill:${corTxtMck(cor)}">${Math.round(n / col.n * 100)}</text>`;
      y += hh + 1; });
  });
  return `<div class="mk-rol"><svg viewBox="0 0 ${W} ${H}" width="100%" style="min-width:${Math.round(W * .9)}px;max-height:480px" preserveAspectRatio="xMidYMin meet" class="mk-svg mk-largo" role="img" aria-label="Situação das atividades por disciplina">${s}</svg></div>${legMck(SIT_MCK)}`;
}

// ---- Fluxograma da EAP: arrastar com o mouse para mover (pan), pedido do MARLON 01/12/2026
document.addEventListener("mousedown", e => {
  const r = e.target.closest?.(".eap-rolagem");
  if (!r || e.button !== 0 || e.target.closest("button, a, input, select")) return;
  const x0 = e.clientX, y0 = e.clientY, l0 = r.scrollLeft, t0 = r.scrollTop;
  r.classList.add("arrastando"); e.preventDefault();
  const mover = ev => { r.scrollLeft = l0 - (ev.clientX - x0); r.scrollTop = t0 - (ev.clientY - y0); };
  const soltar = () => { r.classList.remove("arrastando"); document.removeEventListener("mousemove", mover); document.removeEventListener("mouseup", soltar); };
  document.addEventListener("mousemove", mover); document.addEventListener("mouseup", soltar);
});
