// ------------------------------------------------------------------ Ativos › Acompanhamento do ativo (pedido do MARLON, 17/12/2026)
/**
 * "Quando eu clicar no ativo ter um botão de acompanhamento e abrir essa tela" (prints de um painel 4D/5D).
 * Tela de painel do ativo aberto, com os dados do Take Off (sem orçamento: o peso é o HH do take-off; sem HH, cada item pesa igual):
 *   - faixa de indicadores: corte, peso total, % ponderado, ganho, previsão de término e meta (ativos-mais.js);
 *   - linha de balanço: etapas de cada grupo (linhas) × tempo, um ponto por lançamento e a faixa do primeiro ao último;
 *   - curva S realizada (acumulado pelas datas dos lançamentos) com a projeção até a previsão;
 *   - mapa do ativo: um quadradinho por item (ícone + TAG) pintado pela situação na data da linha do tempo (▶ anima);
 *   - EAP: grupo › etapa com início, término, peso, ganho e %.
 * Cada etapa conta na data do último lançamento dela (o Take Off guarda uma data por etapa); lançamento sem data conta no início.
 * Sem SQL: tudo sai de takeoff_itens e de ativos_notas (meta e liberação).
 */
const ATA_CORES = { equip: COR_MARCA, ilum: "#C79100", infra: "#6D4C41", cabos: "#0C9388" };
function atAbrirAcomp() { estado.atAcomp = true; desenhar(); }
function atFecharAcomp() { estado.atAcomp = false; clearInterval(estado.ataPlay); estado.ataPlay = null; desenhar(); }

/** Eventos de avanço do ativo: { d, w (fração do ativo), it, g, et } e o peso de cada item. */
function ataEventos(a, r) {
  const tot = r.hh > 0 ? r.hh : r.n, ev = [], semData = [];
  for (const it of a.itens) {
    const c = toCalc(it), pq = c.pq; if (!pq) continue;
    const wi = (r.hh > 0 ? c.hh : 1) / (tot || 1), g = atGrupoDe(it);
    for (const e of pq.etapas) {
      const p = atCap(toPctEtapa(pq, it, e)); if (p <= 0) continue;
      const x = { d: it.e?.[e.k]?.d || "", w: wi * e.peso * p, it, g, et: e };
      (x.d ? ev : semData).push(x);
    }
  }
  ev.sort((x, y) => x.d.localeCompare(y.d));
  return { ev, semData };
}
/** % do item até a data D (etapas com data ≤ D; sem data contam sempre). */
function ataPctAte(it, D) {
  const pq = toPq(it.pq); if (!pq) return 0; let s = 0;
  for (const e of pq.etapas) { const d = it.e?.[e.k]?.d; if (!d || d <= D) s += e.peso * atCap(toPctEtapa(pq, it, e)); }
  return s;
}
const ataX = (iso, ini, fim, W) => { const t0 = Date.parse(ini), t1 = Date.parse(fim); return ((Date.parse(iso) - t0) / Math.max(1, t1 - t0)) * W; };
const ataMes = iso => { const [y, m, d] = iso.split("-"); return `${d}/${m}/${y.slice(2)}`; };

function telaAtAcomp(nome) {
  const { mapa } = atMontar(), a = mapa.get(nome); if (!a) { estado.atAcomp = false; return telaAtivos(); }
  const r = atResumo(a.itens), notas = atNotasDo(nome), abertas = atAbertas(notas), prev = atPrevisao(a, r), sit = atSituacao(a, r, abertas.length), tipo = atTipoAtivo(nome);
  const { ev, semData } = ataEventos(a, r), H = hoje(), comHH = r.hh > 0;
  const d0 = ev[0]?.d || addDias(H, -30), ini = addDias(d0 < H ? d0 : H, -7);
  let fim = [H, prev.data, prev.meta].filter(Boolean).sort().pop(); if (fim > addDias(H, 180)) fim = addDias(H, 180); fim = addDias(fim, 14);
  estado.ataJan = { ini, fim, nome };
  const nConcl = r.concl, nAnd = a.itens.filter(it => toCalc(it).sit === "and").length, nNao = r.n - nConcl - nAnd;
  const kpi = (rot, v, sub) => `<div class="ata-kpi"><small>${rot}</small><b>${v}</b>${sub ? `<span>${sub}</span>` : ""}</div>`;
  const faixa = `<div class="ata-faixa">
    ${kpi("Corte", dataBR(H), "Take Off e anotações")}
    ${kpi(comHH ? "HH do ativo" : "Itens do ativo", comHH ? `${to2(r.hh)} HH` : numInt(r.n), comHH ? "Total planejado (take-off)" : "Sem HH: cada item pesa igual")}
    ${kpi("Avanço ponderado", toPct(r.pct), comHH ? `${to2(r.hhg)} HH ganhos` : `${numInt(r.concl)} itens concluídos`)}
    ${kpi("Ritmo", `${toPct(prev.ritmo)}/sem`, "Média das últimas 4 semanas")}
    ${kpi("Previsão de término", atPrevTxt(prev), prev.atrasado ? `<em class="ata-ruim">Vai passar da meta</em>` : prev.concl ? "Ativo concluído" : "Pelo ritmo atual")}
    ${kpi("Meta", prev.meta ? dataBR(prev.meta) : "—", prev.meta ? `Fonte: ${prev.fonteMeta}` : atPodeAnotar() ? `<button class="link" onclick="atDialogoMeta(${esc(JSON.stringify(nome))})">definir</button>` : "Sem data meta")}
  </div>
  <div class="ata-faixa2">
    <span><b>${esc(tipo.nome)}</b></span><span>${numInt(r.n)} itens</span><span class="c">● ${numInt(nConcl)} concluídos</span><span class="a">● ${numInt(nAnd)} em andamento</span><span class="n">● ${numInt(nNao)} não iniciados</span>
    <span>${numInt(abertas.length)} pendência(s) anotada(s)${abertas.filter(atVencida).length ? ` · <b class="ata-ruim">${abertas.filter(atVencida).length} vencida(s)</b>` : ""}</span>${atSelo(sit)}
  </div>`;

  // ---- Linha de balanço: uma linha por grupo · etapa
  const linhasLB = [];
  AT_GRUPOS.forEach(g => {
    const its = a.itens.filter(it => atGrupoDe(it) === g); if (!its.length) return;
    const pq = toPq(its[0].pq); if (!pq) return;
    const ets = new Map(); its.forEach(it => (toPq(it.pq)?.etapas || []).forEach(e => { if (!ets.has(e.nome)) ets.set(e.nome, e); }));
    ets.forEach((e, nomeEt) => {
      const pts = ev.filter(x => x.g === g && x.et.nome === nomeEt), tot = its.filter(it => toPq(it.pq)?.etapas.some(x => x.nome === nomeEt)).length;
      const feitos = its.filter(it => { const q = toPq(it.pq), x = q?.etapas.find(y => y.nome === nomeEt); return x && toPctEtapa(q, it, x) >= 0.99995; }).length;
      linhasLB.push({ g, nome: nomeEt, pts, tot, feitos });
    });
  });
  const W = 1000, LH = 26, TOPO = 22, hLB = TOPO + linhasLB.length * LH + 6;
  const meses = []; for (let d = new Date(ini + "T12:00:00"); d.toISOString().slice(0, 10) <= fim; d.setMonth(d.getMonth() + 1, 1)) meses.push(d.toISOString().slice(0, 7) + "-01");
  const msV = meses.filter(m => m >= ini), passoM = Math.max(1, Math.ceil(msV.length / 8));
  const grade = msV.map(m => { const x = ataX(m, ini, fim, W); return `<line x1="${x}" y1="${TOPO - 4}" x2="${x}" y2="${hLB}" class="ata-gr"/>`; }).join("");
  const eixo = (topo) => `<div class="ata-eixo" style="top:${topo}">${msV.filter((m, i) => i % passoM === 0 && ataX(m, ini, fim, W) / W < 0.93).map(m => `<span style="left:${(ataX(m, ini, fim, W) / W * 100).toFixed(2)}%">${ataMes(m)}</span>`).join("")}</div>`;
  const xH = ataX(H, ini, fim, W), xP = prev.data ? ataX(prev.data, ini, fim, W) : null, xM = prev.meta ? ataX(prev.meta, ini, fim, W) : null;
  const marcas = (h) => `<line x1="${xH}" y1="${TOPO - 6}" x2="${xH}" y2="${h}" class="ata-hoje"/>${xM != null && xM <= W ? `<line x1="${xM}" y1="${TOPO - 6}" x2="${xM}" y2="${h}" class="ata-meta"/>` : ""}${xP != null && xP <= W ? `<line x1="${xP}" y1="${TOPO - 6}" x2="${xP}" y2="${h}" class="ata-prevl"/>` : ""}`;
  const lb = linhasLB.map((l, i) => {
    const y = TOPO + i * LH + LH / 2, cor = ATA_CORES[l.g.k] || COR_MARCA;
    const xs = l.pts.map(p => ataX(p.d, ini, fim, W)), x1 = xs.length ? Math.min(...xs) : null, x2 = xs.length ? Math.max(...xs) : null;
    const porDia = new Map(); l.pts.forEach(p => porDia.set(p.d, (porDia.get(p.d) || 0) + 1));
    const faixaFut = l.feitos < l.tot && prev.data && x2 != null ? `<line x1="${Math.max(x2, xH)}" y1="${y}" x2="${Math.min(W, xP ?? W)}" y2="${y}" stroke="${cor}" class="ata-fut"/>` : "";
    return `<g><line x1="0" y1="${y + LH / 2}" x2="${W}" y2="${y + LH / 2}" class="ata-sep"/>
      ${x1 != null ? `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${cor}" class="ata-faixa-lb"/>` : ""}${faixaFut}
      ${[...porDia].map(([d, n]) => `<circle cx="${ataX(d, ini, fim, W)}" cy="${y}" r="${Math.min(8, 3 + Math.sqrt(n))}" fill="${cor}"><title>${dataBR(d)} · ${esc(l.nome)}: ${n} item(ns)</title></circle>`).join("")}</g>`;
  }).join("");
  const nomesLB = linhasLB.map((l, i) => `<div style="height:${LH}px${i === 0 ? `;margin-top:${TOPO}px` : ""}" title="${esc(l.g.nome)} · ${esc(l.nome)}"><i style="background:${ATA_CORES[l.g.k]}"></i><span>${esc(l.nome.replace(/ e instalação física| \(.*\)|, tubulação ou mangueiras| e aprovação final pela Vale| com óleo ou graxa/g, ""))}</span><small>${l.feitos}/${l.tot}</small></div>`).join("");
  const painelLB = `<section class="cartao ata-p ata-lb"><h4>Linha de balanço · tempo → · etapas ↓ <small>cada ponto é um dia com lançamento; a linha tracejada vai até a previsão</small></h4>
    <div class="ata-rola"><div class="ata-lb-in"><div class="ata-lb-nomes">${nomesLB}</div>
    <div class="ata-svgbox">${eixo("0")}<svg class="ata-svg" viewBox="0 0 ${W} ${hLB}" preserveAspectRatio="none" style="height:${hLB}px">${grade}${lb}${marcas(hLB)}</svg></div></div></div>
    <div class="ata-leg"><span><i class="ata-l-hoje"></i>Hoje</span>${xP != null ? `<span><i class="ata-l-prev"></i>Previsão ${dataBR(prev.data)}${xP > W ? " (fora do gráfico)" : ""}</span>` : ""}${xM != null ? `<span><i class="ata-l-meta"></i>Meta ${dataBR(prev.meta)}</span>` : ""}
      ${AT_GRUPOS.filter(g => linhasLB.some(l => l.g === g)).map(g => `<span><i style="background:${ATA_CORES[g.k]}"></i>${esc(g.nome)}</span>`).join("")}</div></section>`;

  // ---- Curva S realizada + projeção
  const HC = 170; let acum = semData.reduce((s, x) => s + x.w, 0); const pts = [[ini, acum]];
  ev.forEach(x => { acum += x.w; pts.push([x.d, acum]); });
  const yC = v => HC - 8 - atCap(v) * (HC - 22);
  const pathR = pts.map(([d, v], i) => `${i ? "L" : "M"}${ataX(d, ini, fim, W).toFixed(1)},${yC(v).toFixed(1)}`).join(" ") + ` L${xH.toFixed(1)},${yC(r.pct).toFixed(1)}`;
  const area = pathR + ` L${xH.toFixed(1)},${HC - 8} L0,${HC - 8} Z`;
  const proj = xP != null ? `<path d="M${xH},${yC(r.pct)} L${Math.min(W, xP)},${yC(xP <= W ? 1 : r.pct + (1 - r.pct) * (W - xH) / Math.max(1, xP - xH))}" class="ata-proj"/>` : "";
  const gradeC = [0, 0.25, 0.5, 0.75, 1].map(v => `<line x1="0" y1="${yC(v)}" x2="${W}" y2="${yC(v)}" class="ata-gr"/>`).join("");
  const eixoY = `<div class="ata-eixoy">${[0, 0.25, 0.5, 0.75, 1].map(v => `<span style="top:${(yC(v) / (HC + 4) * 100).toFixed(2)}%">${num(v * 100, 0)}%</span>`).join("")}</div>`;
  const gradeM = msV.map(m => { const x = ataX(m, ini, fim, W); return `<line x1="${x}" y1="10" x2="${x}" y2="${HC - 8}" class="ata-gr"/>`; }).join("");
  const painelS = `<section class="cartao ata-p ata-s"><h4>Curva S · realizado <small>${comHH ? "ponderado pelo HH" : "média dos itens"}; tracejado = projeção pelo ritmo</small></h4>
    <div class="ata-s-in"><div class="ata-s-num"><b>${toPct(r.pct)}</b><span>${comHH ? `${to2(r.hhg)} de ${to2(r.hh)} HH` : `${numInt(r.concl)} de ${numInt(r.n)} itens`}</span><small>Realizado até ${dataBR(H)}</small></div>
    <div class="ata-svgbox ata-sbox">${eixoY}<div class="ata-plot"><svg class="ata-svg" viewBox="0 0 ${W} ${HC + 4}" preserveAspectRatio="none">${gradeC}${gradeM}<path d="${area}" class="ata-area"/><path d="${pathR}" class="ata-linha"/>${proj}${marcas(HC - 8)}</svg>
      <i class="ata-ponto" style="left:${(xH / W * 100).toFixed(2)}%;top:${(yC(r.pct) / (HC + 4) * 100).toFixed(2)}%"></i>${eixo("100%")}</div></div></div></section>`;

  // ---- Mapa do ativo com linha do tempo
  const itensMapa = a.itens.slice().sort((p, q) => AT_GRUPOS.indexOf(atGrupoDe(p)) - AT_GRUPOS.indexOf(atGrupoDe(q)) || String(p.tag || p.id).localeCompare(String(q.tag || q.id), "pt-BR", { numeric: true }));
  estado.ataItens = itensMapa.map(it => it.id);
  const nDias = Math.max(1, Math.round((Date.parse(H) - Date.parse(ini)) / 864e5));
  const painelM = `<section class="cartao ata-p ata-m"><h4>Mapa do ativo · situação na data <small>um quadrado por item; arraste a linha do tempo ou ▶</small></h4>
    <div class="ata-rola"><div class="ata-mapa" id="ataMapa">${itensMapa.map((it, i) => { const ic = atIconeItem(it);
      return `<div class="ata-q" data-i="${i}" title="${esc(it.tag || it.id)} · ${esc(it.desc || it.tipo2 || it.tipo1 || "")}" ${typeof toEditar === "function" && toPodeLancar() ? `onclick="toEditar('${esc(it.id)}')"` : ""}>${atSvg(ic.svg, 26)}<span class="mono">${esc(it.tag || it.id)}</span></div>`; }).join("")}</div></div>
    <div class="ata-tempo"><button class="bt-sec" id="ataPlayBt" onclick="ataPlay()" title="Reproduzir do início até hoje">▶</button>
      <input type="range" id="ataDia" min="0" max="${nDias}" value="${nDias}" oninput="ataPintarMapa(+this.value)"><b id="ataDiaTx">${dataBR(H)}</b>
      <span class="ata-leg2"><span class="c">● concluído</span><span class="a">● em andamento</span><span class="n">● não iniciado</span></span></div></section>`;

  // ---- EAP: grupo › etapa
  const eap = AT_GRUPOS.map(g => {
    const its = a.itens.filter(it => atGrupoDe(it) === g); if (!its.length) return "";
    const rg = atResumo(its), evG = ev.filter(x => x.g === g), d1 = evG[0]?.d, d2 = evG[evG.length - 1]?.d;
    const tot = comHH ? its.reduce((s, it) => s + toCalc(it).hh, 0) : its.length;
    const etapas = linhasLB.filter(l => l.g === g).map(l => {
      const evE = evG.filter(x => x.et.nome === l.nome), peso = its.reduce((s, it) => { const q = toPq(it.pq), e = q?.etapas.find(y => y.nome === l.nome); return s + (e ? (comHH ? toCalc(it).hh : 1) * e.peso : 0); }, 0);
      const ganho = its.reduce((s, it) => { const q = toPq(it.pq), e = q?.etapas.find(y => y.nome === l.nome); return s + (e ? (comHH ? toCalc(it).hh : 1) * e.peso * atCap(toPctEtapa(q, it, e)) : 0); }, 0);
      return `<tr class="ata-et"><td>${esc(l.nome)}</td><td>${evE[0] ? dataBR(evE[0].d) : "—"}</td><td>${l.feitos >= l.tot ? (evE.length ? dataBR(evE[evE.length - 1].d) : "—") : `<span class="mudo">${evE.length ? dataBR(evE[evE.length - 1].d) + " (últ.)" : "—"}</span>`}</td>
        <td class="num">${comHH ? to2(peso) : to2(peso)}</td><td class="num">${to2(ganho)}</td><td class="num"><b>${toPct(peso ? ganho / peso : 0)}</b></td><td class="num">${l.feitos}/${l.tot}</td></tr>`;
    }).join("");
    return `<tr class="ata-g"><td><b>${esc(g.nome)}</b></td><td>${d1 ? dataBR(d1) : "—"}</td><td>${rg.pend ? (prev.data ? `<span class="mudo">prev. ${dataBR(prev.data)}</span>` : "—") : d2 ? dataBR(d2) : "—"}</td>
      <td class="num">${to2(tot)}</td><td class="num">${to2(tot * rg.pct)}</td><td class="num"><b>${toPct(rg.pct)}</b></td><td class="num">${rg.concl}/${rg.n}</td></tr>${etapas}`;
  }).join("");
  const painelE = `<section class="cartao ata-p ata-e"><h4>EAP do ativo · datas e ${comHH ? "HH" : "peso"} <small>grupo › etapa do critério</small></h4>
    <div class="ata-rola"><table class="wla-tab ata-tab"><thead><tr><th>Grupo / etapa</th><th>Início</th><th>Término</th><th>${comHH ? "HH plan." : "Peso"}</th><th>${comHH ? "HH ganho" : "Ganho"}</th><th>%</th><th>Itens</th></tr></thead>
    <tbody>${eap}<tr class="ata-tot"><td><b>Total</b></td><td>${ev[0] ? dataBR(ev[0].d) : "—"}</td><td>${prev.concl ? "Concluído" : prev.data ? "prev. " + dataBR(prev.data) : "—"}</td><td class="num">${to2(comHH ? r.hh : r.n)}</td><td class="num">${to2(comHH ? r.hhg : r.n * r.pct)}</td><td class="num"><b>${toPct(r.pct)}</b></td><td class="num">${r.concl}/${r.n}</td></tr></tbody></table></div></section>`;

  setTimeout(() => { ataPintarMapa(nDias); ataAjustar(); }, 0);
  return { titulo: `Acompanhamento · ${nome}`, sub: `${esc(tipo.nome)} · painel do ativo com linha de balanço, curva S, mapa por data e EAP, a partir do Take Off.`,
    acoes: `<button class="bt-sec" onclick="atFecharAcomp()">← Voltar ao ativo</button><button class="bt-sec" onclick="atPdfAtivo(${esc(JSON.stringify(nome))})">📄 PDF</button>`,
    html: `<div class="ata">${faixa}<div class="ata-corpo" id="ataCorpo"><div class="ata-col">${painelLB}${painelS}</div><div class="ata-col">${painelM}${painelE}</div></div></div>` };
}
/** Pinta o mapa na data (índice em dias desde o início da janela). */
function ataPintarMapa(k) {
  const j = estado.ataJan, t = toDados(); if (!j) return;
  const D = addDias(j.ini, k) > hoje() ? hoje() : addDias(j.ini, k);
  const tx = document.getElementById("ataDiaTx"); if (tx) tx.textContent = dataBR(D);
  document.querySelectorAll("#ataMapa .ata-q").forEach(q => {
    const it = t.idx.get(estado.ataItens?.[+q.dataset.i]); if (!it) return;
    const p = ataPctAte(it, D); q.className = "ata-q " + (p >= 0.99995 ? "c" : p > 0 ? "a" : "n"); q.style.setProperty("--p", (atCap(p) * 100).toFixed(0) + "%");
  });
}
function ataPlay() {
  const el = document.getElementById("ataDia"), bt = document.getElementById("ataPlayBt"); if (!el) return;
  if (estado.ataPlay) { clearInterval(estado.ataPlay); estado.ataPlay = null; if (bt) bt.textContent = "▶"; return; }
  if (+el.value >= +el.max) el.value = 0;
  if (bt) bt.textContent = "⏸";
  const passo = Math.max(1, Math.round(+el.max / 120));
  estado.ataPlay = setInterval(() => {
    const e = document.getElementById("ataDia"); if (!e) { clearInterval(estado.ataPlay); estado.ataPlay = null; return; }
    e.value = Math.min(+e.max, +e.value + passo); ataPintarMapa(+e.value);
    if (+e.value >= +e.max) { clearInterval(estado.ataPlay); estado.ataPlay = null; const b = document.getElementById("ataPlayBt"); if (b) b.textContent = "▶"; }
  }, 60);
}
/** Sem rolagem da página: os painéis vão até o fim da janela e rolam por dentro. */
function ataAjustar() {
  const c = document.getElementById("ataCorpo"); if (!c) return;
  if (window.innerWidth <= 1100) { c.style.height = ""; return; }
  c.style.height = Math.max(420, Math.floor(window.innerHeight - c.getBoundingClientRect().top - 24)) + "px";
  const sobra = document.scrollingElement.scrollHeight - window.innerHeight;
  if (sobra > 0) c.style.height = Math.max(420, parseInt(c.style.height, 10) - sobra) + "px";
}
window.addEventListener("resize", () => { clearTimeout(ataAjustar.t); ataAjustar.t = setTimeout(() => { if (estado.atAcomp) ataAjustar(); }, 120); });
