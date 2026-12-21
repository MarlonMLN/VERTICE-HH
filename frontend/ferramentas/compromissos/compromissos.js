// ------------------------------------------------------------------ Compromissos (pedido do MARLON, 26/11/2026)
/**
 * Calendário dos compromissos da obra: reuniões, visitas, inspeções, treinamentos e prazos, cada um com data, hora,
 * local, participantes e o link da reunião do Teams (abre com um clique em "Entrar no Teams").
 * Três visualizações no topo: Mês (com a agenda do dia escolhido ao lado), Semana e Lista.
 * Compromisso que se repete (todo dia útil, toda semana, todo mês) é um registro só; as datas são calculadas na tela.
 * Banco: tabela compromissos (backend/supabase/compromissos.sql), um registro por compromisso com os campos em "dados".
 * Todas as contas internas veem e criam; edita e apaga quem criou ou o administrador. "Particular" só quem criou vê.
 */
const CP_TIPOS = [
  { nome: "Reunião", cor: "#1762FD" }, { nome: "Reunião com cliente", cor: "#8E44AD" }, { nome: "Visita / inspeção", cor: "#00A86B" },
  { nome: "Treinamento / DDS", cor: "#EF8F00" }, { nome: "Entrega / prazo", cor: "#C62828" }, { nome: "Outro", cor: "#5B6B82" }];
const CP_DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const CP_MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const cpCorTipo = t => (CP_TIPOS.find(x => x.nome === t) || CP_TIPOS[CP_TIPOS.length - 1]).cor;

// ---- Registro da ferramenta no Início e no menu (fica neste arquivo para não mexer nos outros)
ICONES_FERR.compromissos = `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h3v3H8z"/></svg>`;
ICONES.cpcal = ICONES_FERR.compromissos;
FERRAMENTAS.splice(Math.max(0, FERRAMENTAS.findIndex(f => f.breve)), 0,
  { k: "compromissos", nome: "Compromissos", desc: "Calendário das reuniões, visitas e prazos da obra, com o link do Teams a um clique.", cor: "#0078D4", fundo: "#E5F1FB", telas: ["cpcal"] });
FERR_PAPEIS.compromissos = ["admin", "gerente", "tecnico", "apropriador", "producao", "qualidade"];
FERR_PRODUCAO.add("compromissos");
MENU.push(["cpcal", "Calendário"]);
Object.assign(TELAS, { cpcal: () => telaCompromissos() });

// ---- Dados
const cpLista = () => (estado.dados?.cp || []).filter(x => x.tipo === "compromisso");
const cpItem = id => (estado.dados?.cp || []).find(x => x.id === id);
const cpPodeCriar = () => podeEditarFerr("compromissos");
/** Edita e apaga: o administrador ou quem criou. */
const cpPodeEditar = c => podeEditarFerr("compromissos") && (ehGerente() || !c?.autor || c.autor === meuId());
const cpEu = () => estado.perfil?.nome || estado.perfil?.email || "";
/** Primeiro endereço https que aparece no texto (dá para colar o convite inteiro do Teams). */
function cpAcharLink(t) {
  const urls = String(t || "").match(/https:\/\/[^\s<>"')\]]+/gi) || [];
  return urls.find(u => /teams\.(microsoft|live)\.com/i.test(u)) || urls[0] || "";
}
const cpEhTeams = u => /teams\.(microsoft|live)\.com/i.test(u || "");
const cpMin = h => { const [a, b] = String(h || "").split(":").map(Number); return isNaN(a) ? null : a * 60 + (b || 0); };
const cpDiaSemana = iso => (new Date(iso + "T12:00:00").getDay() + 6) % 7; // 0 = segunda
function cpAddMes(iso, n) {
  const [a, m, d] = iso.split("-").map(Number), x = new Date(a, m - 1 + n, 1, 12);
  const ult = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(Math.min(d, ult)).padStart(2, "0")}`;
}
/**
 * Regra de repetição no estilo do Outlook (pedido do MARLON, 26/11/2026): Diário (a cada N dias ou todo dia útil),
 * Semanal (a cada N semanas, nos dias marcados), Mensal (a cada N meses, no mesmo dia) ou Anual (a cada N anos);
 * termina numa data, depois de N ocorrências ou nunca. Compromissos gravados antes (util, quinzenal...) são convertidos.
 */
const CP_DIAS_LONGO = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"];
function cpRegra(d) {
  const r = d.rep || "", dw = d.data ? cpDiaSemana(d.data) : 0;
  if (!r) return null;
  const velho = { util: ["diaria", 1, true], diaria: ["diaria", 1], semanal: ["semanal", 1], quinzenal: ["semanal", 2], mensal: ["mensal", 1], anual: ["anual", 1] }[r] || ["diaria", 1];
  const freq = velho[0], n = Math.max(1, Math.min(99, Number(d.repN) || velho[1]));
  const dias = freq === "semanal" ? (Array.isArray(d.repDias) && d.repDias.length ? [...new Set(d.repDias.map(Number))].filter(x => x >= 0 && x <= 6).sort() : [dw]) : [];
  const fim = d.repFim || (d.repAte ? "data" : "sem");
  return { freq, n, util: freq === "diaria" && (!!d.repUtil || r === "util"), dias, fim, ate: fim === "data" ? d.repAte || "" : "", qtd: fim === "n" ? Math.max(1, Number(d.repQtd) || 1) : 0 };
}
const cpFimMes = (a, m) => new Date(a, m, 0).getDate();
/** Datas em que o compromisso acontece entre ini e fim (inclusive). Conta as ocorrências desde o começo (para "termina após N"). */
function cpDatas(c, ini, fim) {
  const d = c.dados, base = d.data; if (!base) return [];
  const R = cpRegra(d);
  if (!R) return base >= ini && base <= fim ? [base] : [];
  const lim = R.ate && R.ate < fim ? R.ate : fim, pula = new Set(d.excecoes || []), out = [];
  let cont = 0, util = "";
  const pega = x => { if (x > lim) return false; cont++; if (R.qtd && cont > R.qtd) return false; if (x >= ini && !pula.has(x)) out.push(x); return true; };
  const [a0, m0, d0] = base.split("-").map(Number);
  for (let k = 0; k < 6000; k++) {
    if (R.freq === "diaria") {
      if (R.util) { // dias úteis a partir da data
        let x = k === 0 ? base : addDias(util, 1); while (cpDiaSemana(x) > 4) x = addDias(x, 1); util = x;
        if (!pega(x)) break; continue;
      }
      if (!pega(addDias(base, k * R.n))) break; continue;
    }
    if (R.freq === "semanal") {
      const seg = addDias(segundaDe(base), k * 7 * R.n); let parar = false;
      for (const dia of R.dias) { const x = addDias(seg, dia); if (x < base) continue; if (!pega(x)) { parar = true; break; } }
      if (parar) break; continue;
    }
    const meses = R.freq === "anual" ? 12 * R.n * k : R.n * k, mm = m0 - 1 + meses, a = a0 + Math.floor(mm / 12), m = (mm % 12) + 1;
    const x = `${a}-${String(m).padStart(2, "0")}-${String(Math.min(d0, cpFimMes(a, m))).padStart(2, "0")}`;
    if (!pega(x)) break;
  }
  return out;
}
/** Texto da regra: "A cada 1 semana: seg, ter, qua · até 29/10/2027". */
function cpTextoRegra(d) {
  const R = cpRegra(d); if (!R) return "";
  const t = R.freq === "diaria" ? (R.util ? "Todos os dias úteis" : R.n === 1 ? "Todos os dias" : `A cada ${R.n} dias`)
    : R.freq === "semanal" ? `${R.n === 1 ? "Toda semana" : `A cada ${R.n} semanas`}: ${R.dias.map(x => CP_DIAS[x].toLowerCase()).join(", ")}`
    : R.freq === "mensal" ? `${R.n === 1 ? "Todo mês" : `A cada ${R.n} meses`}, no dia ${Number(d.data.slice(8))}`
    : `${R.n === 1 ? "Todo ano" : `A cada ${R.n} anos`}, em ${Number(d.data.slice(8))} de ${CP_MESES[Number(d.data.slice(5, 7)) - 1]}`;
  return t + (R.fim === "data" && R.ate ? ` · até ${dataBR(R.ate)}` : R.fim === "n" ? ` · ${R.qtd} vez${R.qtd > 1 ? "es" : ""}` : " · sem data de término");
}
/** Ocorrências (compromisso + data) entre ini e fim, já filtradas e em ordem de data e hora. */
function cpOcorrencias(ini, fim) {
  const f = estado.cpF || {}, q = normItem(f.q || ""), eu = normItem(cpEu());
  return cpLista()
    .filter(c => !f.tipo || c.dados.tipo === f.tipo)
    .filter(c => !f.meus || c.autor === meuId() || (eu && normItem(c.dados.part || "").includes(eu)))
    .filter(c => !q || normItem([c.dados.titulo, c.dados.local, c.dados.part, c.dados.desc, c.dados.tipo].join(" ")).includes(q))
    .flatMap(c => cpDatas(c, ini, fim).map(data => ({ c, data })))
    .sort((a, b) => a.data.localeCompare(b.data) || (cpMin(a.c.dados.ini) ?? -1) - (cpMin(b.c.dados.ini) ?? -1) || String(a.c.dados.titulo).localeCompare(String(b.c.dados.titulo), "pt-BR"));
}
const cpHora = d => d.diaTodo ? "Dia todo" : d.ini ? d.ini + (d.fim ? "–" + d.fim : "") : "";
/** Situação em relação a agora: "agora" (acontecendo), "logo" (começa em até 15 min), "passou" ou "". */
function cpAgora(o) {
  const d = o.c.dados, h = hoje(); if (o.data !== h) return o.data < h ? "passou" : "";
  if (d.diaTodo || !d.ini) return "";
  const n = new Date(), m = n.getHours() * 60 + n.getMinutes(), i = cpMin(d.ini), f = cpMin(d.fim) ?? i + 60;
  return m >= i && m < f ? "agora" : m < i && i - m <= 15 ? "logo" : m >= f ? "passou" : "";
}
function cpAvisoBanco() {
  return estado.dados?.faltaCp ? `<div class="cartao aviso-banco">Falta criar a tabela dos Compromissos: rode <b>backend/supabase/compromissos.sql</b> no SQL Editor do Supabase.</div>` : "";
}
function cpErroTexto(error) {
  const m = String(error?.message || error || ""), cod = String(error?.code || "");
  if (/PGRST205|42P01/.test(cod) || /does not exist|schema cache|could not find the table/i.test(m))
    return "A tabela dos Compromissos não existe no banco. Rode backend/supabase/compromissos.sql no SQL Editor do Supabase.";
  if (cod === "42501" || /row-level security|permission denied/i.test(m))
    return `O banco recusou a gravação para a sua conta. Rode de novo backend/supabase/compromissos.sql no SQL Editor do Supabase. Detalhe: ${m}`;
  return "Não foi possível salvar o compromisso: " + (traduzir(m) || m) + (cod ? ` (código ${cod})` : "");
}
async function gravarCp(regs) {
  let error;
  try { ({ error } = await sb.from("compromissos").upsert(regs)); } catch (e) { error = e; }
  if (error) {
    const t = cpErroTexto(error); console.warn("Compromissos:", error); aviso(t);
    if (/não existe no banco/.test(t)) { estado.dados.faltaCp = true; desenhar(); }
    return t;
  }
  const ids = new Set(regs.map(r => r.id));
  estado.dados.cp = (estado.dados.cp || []).filter(x => !ids.has(x.id)).concat(regs);
  estado.dados.faltaCp = false; desenhar(); cpVerificarLembretes();
  return true;
}

// ---- Navegação: visualização (mês, semana, lista), data de referência e dia escolhido
function cpVisao() { if (!estado.cpVisao) { try { estado.cpVisao = localStorage.getItem("vertice_cp_visao") || "mes"; } catch (e) { estado.cpVisao = "mes"; } } return estado.cpVisao; }
function cpTrocarVisao(v) { estado.cpVisao = v; try { localStorage.setItem("vertice_cp_visao", v); } catch (e) {} desenhar(); }
const cpRef = () => estado.cpRef || (estado.cpRef = hoje());
const cpDia = () => estado.cpDia || (estado.cpDia = hoje());
function cpNavegar(n) {
  if (n === 0) { estado.cpRef = estado.cpDia = hoje(); return desenhar(); }
  const v = cpVisao();
  estado.cpRef = v === "semana" ? addDias(cpRef(), 7 * n) : cpAddMes(cpRef().slice(0, 8) + "01", n);
  if (v === "mes") estado.cpDia = estado.cpRef.slice(0, 7) === hoje().slice(0, 7) ? hoje() : estado.cpRef;
  desenhar();
}
function cpEscolherDia(iso) { estado.cpDia = iso; desenhar(); }
function cpFiltro(k, v) { (estado.cpF = estado.cpF || {})[k] = v; desenhar(); }
const cpBotoesVisao = () => `<div class="sg-visao" role="group" aria-label="Visualização">${[["mes", "Mês"], ["semana", "Semana"], ["lista", "Lista"]].map(([k, t]) =>
  `<button class="${cpVisao() === k ? "ativo" : ""}" onclick="cpTrocarVisao('${k}')" aria-pressed="${cpVisao() === k}">${t}</button>`).join("")}</div>`;
function cpTituloPeriodo() {
  const r = cpRef(), v = cpVisao();
  if (v === "semana") { const s = segundaDe(r), d = addDias(s, 6); return `${Number(s.slice(8))} ${CP_MESES[Number(s.slice(5, 7)) - 1].slice(0, 3)} – ${Number(d.slice(8))} ${CP_MESES[Number(d.slice(5, 7)) - 1].slice(0, 3)} ${d.slice(0, 4)}`; }
  if (v === "lista") return "Próximos compromissos";
  const m = CP_MESES[Number(r.slice(5, 7)) - 1]; return m[0].toUpperCase() + m.slice(1) + " de " + r.slice(0, 4);
}
function cpBarra() {
  const f = estado.cpF || {};
  return `<div class="cp-barra cartao">
    ${cpVisao() !== "lista" ? `<div class="cp-nav"><button class="bt-sec" onclick="cpNavegar(-1)" aria-label="Anterior">‹</button><button class="bt-sec" onclick="cpNavegar(0)">Hoje</button><button class="bt-sec" onclick="cpNavegar(1)" aria-label="Próximo">›</button></div>` : ""}
    <h2 class="cp-periodo">${cpTituloPeriodo()}</h2><span class="espaco"></span>
    <label>Tipo<select onchange="cpFiltro('tipo',this.value)"><option value="">Todos</option>${CP_TIPOS.map(t => `<option ${f.tipo === t.nome ? "selected" : ""}>${t.nome}</option>`).join("")}</select></label>
    <label class="cp-chk"><input type="checkbox" ${f.meus ? "checked" : ""} onchange="cpFiltro('meus',this.checked)"> Só os meus</label>
    <label>🔔 Lembretes<select onchange="cpModoLembrete(this.value)">${[["meus", "Dos meus compromissos"], ["todos", "De todos"], ["nao", "Desligados"]].map(([k, t]) => `<option value="${k}" ${cpModoLembrete() === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    ${cpModoLembrete() !== "nao" && "Notification" in window && Notification.permission === "default" ? `<button class="bt-sec cp-bt-notif" onclick="cpPedirNotificacao()" title="Mostra o lembrete também quando o VÉRTICE está em outra aba ou minimizado">Avisar também fora da aba</button>` : ""}
    <label class="cp-busca">Buscar<input value="${esc(f.q || "")}" onchange="cpFiltro('q',this.value)" placeholder="Título, local, participante"></label></div>`;
}

// ---- Pedaços de tela
const cpPonto = t => `<i class="cp-ponto" style="background:${cpCorTipo(t)}"></i>`;
function cpBotaoTeams(d, peq) {
  if (!d.link) return "";
  const teams = cpEhTeams(d.link);
  return `<a class="cp-entrar ${teams ? "teams" : ""} ${peq ? "peq" : ""}" href="${esc(d.link)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" title="${esc(d.link)}">${teams ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 10l5-3v10l-5-3z"/><rect x="3" y="6" width="12" height="12" rx="2"/></svg>Entrar no Teams` : "🔗 Abrir link"}</a>`;
}
/** Linha de um compromisso (agenda do dia, semana e lista). */
function cpCartao(o, comData) {
  const d = o.c.dados, ag = cpAgora(o), idj = esc(o.c.id);
  return `<div class="cp-item ${ag} ${cpCorSerie(o.c) ? "com-cor" : ""}" style="${cpEstiloCor(o.c, true)}" onclick="cpAbrir('${idj}','${o.data}')" oncontextmenu="cpMenuCor(event,'${idj}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter')cpAbrir('${idj}','${o.data}')">
    <div class="cp-item-hora">${comData ? `<b>${CP_DIAS[cpDiaSemana(o.data)]} ${dataBR(o.data).slice(0, 5)}</b>` : ""}<span>${cpHora(d) || "—"}</span>${ag === "agora" ? `<em class="cp-selo agora">Agora</em>` : ag === "logo" ? `<em class="cp-selo logo">Já vai começar</em>` : ""}</div>
    <div class="cp-item-txt"><b>${cpPonto(d.tipo)}${esc(d.titulo || "(sem título)")}${d.rep ? ` <span class="mudo" title="Repete">↻</span>` : ""}${d.privado ? ` <span class="mudo" title="Particular: só você vê">🔒</span>` : ""}</b>
      ${d.local ? `<small>📍 ${esc(d.local)}</small>` : ""}${d.part ? `<small class="cp-part">👥 ${esc(d.part)}</small>` : ""}</div>
    <div class="cp-item-bt">${cpBotaoTeams(d, true)}</div></div>`;
}

// ---- Tela
function telaCompromissos() {
  const v = cpVisao(), corpo = v === "semana" ? cpSemana() : v === "lista" ? cpListaTela() : cpMes();
  return { titulo: "Compromissos", sub: "Reuniões, visitas e prazos da obra. Clique no compromisso para ver os detalhes e entrar na reunião do Teams.",
    acoes: cpBotoesVisao() + (cpPodeCriar() ? `<button class="primario" onclick="editarCompromisso('', cpVisao()==='mes' ? cpDia() : '')">＋ Novo compromisso</button>` : ""),
    html: cpAvisoBanco() + cpBarra() + corpo };
}
function cpMes() {
  const r = cpRef(), prim = r.slice(0, 8) + "01", ini = segundaDe(prim), fimMes = addDias(cpAddMes(prim, 1), -1);
  const fim = addDias(segundaDe(fimMes), 6), oc = cpOcorrencias(ini, fim), h = hoje(), dsel = cpDia();
  const porDia = {}; oc.forEach(o => (porDia[o.data] = porDia[o.data] || []).push(o));
  let cel = "";
  for (let x = ini; x <= fim; x = addDias(x, 1)) {
    const l = porDia[x] || [], fora = x.slice(0, 7) !== r.slice(0, 7);
    cel += `<div class="cp-cel ${fora ? "fora" : ""} ${x === h ? "hoje" : ""} ${x === dsel ? "sel" : ""} ${cpDiaSemana(x) > 4 ? "fds" : ""}" onclick="cpEscolherDia('${x}')" ${cpPodeCriar() ? `ondblclick="editarCompromisso('','${x}')"` : ""}>
      <span class="cp-num">${Number(x.slice(8))}</span>
      ${l.slice(0, 3).map(o => `<button type="button" class="cp-ev ${cpCorSerie(o.c) ? "com-cor" : ""}" style="${cpEstiloCor(o.c)}" onclick="event.stopPropagation();cpAbrir('${esc(o.c.id)}','${x}')" oncontextmenu="cpMenuCor(event,'${esc(o.c.id)}')" title="${esc(cpHora(o.c.dados) + " " + (o.c.dados.titulo || ""))}">${cpPonto(o.c.dados.tipo)}<span class="cp-ev-h">${o.c.dados.diaTodo ? "" : esc(o.c.dados.ini || "")}</span> ${esc(o.c.dados.titulo || "")}${o.c.dados.link ? `<span class="cp-ev-tm" aria-label="com link">🎥</span>` : ""}</button>`).join("")}
      ${l.length > 3 ? `<span class="cp-mais">+${l.length - 3} mais</span>` : ""}
      ${l.length ? `<span class="cp-qtd" aria-hidden="true">${l.length}</span>` : ""}</div>`;
  }
  const dia = oc.filter(o => o.data === dsel), nome = `${["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"][cpDiaSemana(dsel)]}, ${dataBR(dsel)}`;
  return `<div class="cp-mes-box"><div class="cartao cp-mes"><div class="cp-cab">${CP_DIAS.map(d => `<span>${d}</span>`).join("")}</div><div class="cp-grade">${cel}</div></div>
    <div class="cartao cp-dia"><div class="cp-dia-cab"><b>${dsel === h ? "Hoje · " : ""}${nome}</b>${cpPodeCriar() ? `<button class="bt-sec" onclick="editarCompromisso('','${dsel}')">＋ Novo</button>` : ""}</div>
      ${dia.map(o => cpCartao(o)).join("") || `<p class="mudo cp-vazio">Nenhum compromisso neste dia.</p>`}</div></div>
    <p class="mudo cp-dica">Clique num dia para ver a agenda dele${cpPodeCriar() ? "; dois cliques no dia criam um compromisso nele" : ""}. Botão direito num compromisso pinta a série inteira de uma cor.</p>`
    + (setTimeout(cpAjustarTela, 0), "");
}
/** Mês e agenda do dia com a mesma altura, ocupando a tela até embaixo (pedido do MARLON, 04/12/2026). Tela estreita: rola normal. */
function cpAjustarTela() {
  const box = document.querySelector("#conteudo .cp-mes-box"); if (!box) return;
  if (window.innerWidth <= 1000) { box.style.height = ""; box.classList.remove("cp-cheia"); return; }
  box.classList.add("cp-cheia");
  const dica = box.nextElementSibling, extra = dica ? dica.offsetHeight + 10 : 0;
  const topo = box.getBoundingClientRect().top + window.scrollY;
  let h = Math.max(420, Math.floor(window.innerHeight - topo - extra - 12)); box.style.height = h + "px";
  const sobra = document.scrollingElement.scrollHeight - window.innerHeight;
  if (sobra > 0) box.style.height = Math.max(420, h - sobra) + "px";
}
window.addEventListener("resize", () => { clearTimeout(cpAjustarTela.t); cpAjustarTela.t = setTimeout(cpAjustarTela, 100); });
function cpSemana() {
  const s = segundaDe(cpRef()), oc = cpOcorrencias(s, addDias(s, 6)), h = hoje();
  let cols = "";
  for (let i = 0; i < 7; i++) {
    const x = addDias(s, i), l = oc.filter(o => o.data === x);
    cols += `<div class="cp-scol ${x === h ? "hoje" : ""}"><div class="cp-scab"><span>${CP_DIAS[i]}</span><b>${dataBR(x).slice(0, 5)}</b>${cpPodeCriar() ? `<button class="bt-ic" title="Novo compromisso neste dia" onclick="editarCompromisso('','${x}')">＋</button>` : ""}</div>
      <div class="cp-slista">${l.map(o => cpCartao(o)).join("") || `<p class="mudo cp-vazio">—</p>`}</div></div>`;
  }
  return `<div class="cp-semana">${cols}</div>`;
}
function cpListaTela() {
  const ant = !!estado.cpAnteriores, h = hoje(), ini = ant ? addDias(h, -90) : h, fim = addDias(h, 120);
  const oc = cpOcorrencias(ini, fim).filter(o => ant ? o.data < h : true);
  if (ant) oc.reverse();
  const grupos = []; oc.forEach(o => { const g = grupos[grupos.length - 1]; if (g && g.data === o.data) g.l.push(o); else grupos.push({ data: o.data, l: [o] }); });
  const rot = d => d === h ? "Hoje" : d === addDias(h, 1) ? "Amanhã" : d === addDias(h, -1) ? "Ontem" : `${["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"][cpDiaSemana(d)]}, ${dataBR(d)}`;
  return `<div class="cp-lista-topo"><button class="link" onclick="estado.cpAnteriores=${!ant};desenhar()">${ant ? "← Ver os próximos" : "Ver os anteriores (90 dias)"}</button><span class="mudo">${oc.length} compromisso(s) ${ant ? "nos últimos 90 dias" : "nos próximos 120 dias"}</span></div>
    ${grupos.map(g => `<div class="cartao cp-grupo"><div class="cp-grupo-cab ${g.data === h ? "hoje" : ""}">${rot(g.data)}</div>${g.l.map(o => cpCartao(o)).join("")}</div>`).join("") || `<div class="cartao"><p class="mudo">Nenhum compromisso ${ant ? "nos últimos 90 dias" : "marcado daqui para frente"}.</p></div>`}`;
}

// ---- Detalhes de um compromisso (clique)
function cpAbrir(id, data) {
  const c = cpItem(id); if (!c) return;
  const d = c.dados, idj = esc(id);
  const bts = [{ texto: "Fechar" }];
  if (cpPodeEditar(c)) {
    if (d.rep) bts.unshift({ texto: "Tirar só este dia", classe: "bt-sec", acao: () => { excluirOcorrenciaCp(id, data); } });
    bts.unshift({ texto: "Excluir", classe: "bt-sec cp-bt-exc", acao: () => { excluirCompromisso(id); } });
    bts.push({ texto: "Editar", classe: "primario", acao: () => { setTimeout(() => editarCompromisso(id), 0); } });
  }
  dialogo(esc(d.titulo || "Compromisso"), `<div class="cp-det">
    <p class="cp-det-tipo">${cpPonto(d.tipo)}${esc(d.tipo || "Outro")}${d.privado ? " · 🔒 Particular (só você vê)" : ""}</p>
    <p><b>📅 ${["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"][cpDiaSemana(data || d.data)]}, ${dataBR(data || d.data)}</b> · ${cpHora(d) || "sem horário"}</p>
    <p class="mudo">🔔 ${cpLembreteMin(d) < 0 ? "Sem lembrete" : "Lembrete: " + CP_LEMBRETES.find(([m]) => m === cpLembreteMin(d))?.[1].toLowerCase()}</p>
    ${d.rep ? `<p class="mudo">↻ ${cpTextoRegra(d)} (começou em ${dataBR(d.data)})</p>` : ""}
    ${d.link ? `<div class="cp-det-link">${cpBotaoTeams(d)}<button type="button" class="bt-sec" onclick="cpCopiar('${idj}')">Copiar link</button></div>` : ""}
    ${d.local ? `<p>📍 ${esc(d.local)}</p>` : ""}
    ${d.part ? `<p>👥 ${esc(d.part)}</p>` : ""}
    ${d.desc ? `<p class="cp-det-desc">${esc(d.desc)}</p>` : ""}
    <p class="mudo cp-det-por">Criado por ${esc(d.criado_por || "—")}${d.editado_por && d.editado_por !== d.criado_por ? ` · editado por ${esc(d.editado_por)}` : ""}</p>
    <button type="button" class="link" onclick="baixarIcsCp('${idj}','${data || d.data}')">⭳ Adicionar ao meu calendário (Outlook / Google)</button></div>`, bts);
}
function cpCopiar(id) {
  const l = cpItem(id)?.dados.link; if (!l) return;
  try { navigator.clipboard.writeText(l).then(() => aviso("Link copiado."), () => aviso(l)); } catch (e) { aviso(l); }
}
/** Arquivo .ics do compromisso (abre no Outlook, Google Agenda, celular); compromisso que repete vai com a regra. */
function baixarIcsCp(id, data) {
  const c = cpItem(id); if (!c) return; const d = c.dados;
  const dt = (iso, h) => iso.replace(/-/g, "") + (h ? "T" + h.replace(":", "") + "00" : "");
  const txt = s => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const ini = d.rep ? d.data : data, fimH = d.fim || (d.ini ? (() => { const m = cpMin(d.ini) + 60; return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; })() : "");
  const R = cpRegra(d), BY = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
  const rr = !R ? "" : (R.util ? "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR" : R.freq === "diaria" ? "FREQ=DAILY" : R.freq === "semanal" ? "FREQ=WEEKLY;BYDAY=" + R.dias.map(x => BY[x]).join(",") : R.freq === "mensal" ? "FREQ=MONTHLY" : "FREQ=YEARLY")
    + (!R.util && R.n > 1 ? ";INTERVAL=" + R.n : "") + (R.fim === "n" ? ";COUNT=" + R.qtd : R.fim === "data" && R.ate ? ";UNTIL=" + dt(R.ate) + "T235959" : "");
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VERTICE//Compromissos//PT", "BEGIN:VEVENT", `UID:${id}@vertice`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    d.diaTodo || !d.ini ? `DTSTART;VALUE=DATE:${dt(ini)}` : `DTSTART:${dt(ini, d.ini)}`, d.diaTodo || !d.ini ? `DTEND;VALUE=DATE:${dt(addDias(ini, 1))}` : `DTEND:${dt(ini, fimH)}`,
    `SUMMARY:${txt(d.titulo)}`, d.local ? `LOCATION:${txt(d.local)}` : "", d.link ? `URL:${txt(d.link)}` : "",
    `DESCRIPTION:${txt([d.link ? "Reunião: " + d.link : "", d.part ? "Participantes: " + d.part : "", d.desc].filter(Boolean).join("\n"))}`,
    rr ? `RRULE:${rr}` : "", ...(d.rep ? (d.excecoes || []).map(x => d.diaTodo || !d.ini ? `EXDATE;VALUE=DATE:${dt(x)}` : `EXDATE:${dt(x, d.ini)}`) : []),
    "END:VEVENT", "END:VCALENDAR"].filter(Boolean);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([L.join("\r\n")], { type: "text/calendar" }));
  a.download = `${(d.titulo || "compromisso").replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 50) || "compromisso"}.ics`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// ---- Criar / editar
function editarCompromisso(id, dataNova) {
  const item = id ? cpItem(id) : null;
  if (item ? !cpPodeEditar(item) : !cpPodeCriar()) return;
  const x = item?.dados || { tipo: "Reunião", data: dataNova || hoje(), ini: "08:00", fim: "09:00" };
  const nomes = [...new Set((estado.dados?.perfis || []).map(p => p.nome || p.email).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const locais = [...new Set(cpLista().map(c => c.dados.local).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const R = cpRegra(x) || { freq: "", n: 1, util: false, dias: [cpDiaSemana(x.data || hoje())], fim: "sem", ate: "", qtd: 10 };
  estado.cpDataEd = x.data || hoje();
  estado.cpRegraEd = { ...R, dias: R.dias.length ? R.dias : [cpDiaSemana(x.data || hoje())] };
  dialogo(id ? "Editar compromisso" : "Novo compromisso", `
    <fieldset class="paleta"><legend>Compromisso</legend>
    <label>Título *<input id="cpTit" value="${esc(x.titulo || "")}" placeholder="Ex.: Reunião semanal de planejamento com o cliente"></label>
    <div class="linha-campos"><label>Tipo<select id="cpTipo">${CP_TIPOS.map(t => `<option ${x.tipo === t.nome ? "selected" : ""}>${t.nome}</option>`).join("")}</select></label>
      <label>Data *<input type="date" id="cpData" value="${esc(x.data || "")}" onchange="cpDataMudou(this.value)"></label></div>
    <div class="linha-campos cp-horas"><label>Início<input type="time" id="cpIni" value="${esc(x.ini || "")}" ${x.diaTodo ? "disabled" : ""}></label><label>Fim<input type="time" id="cpFim" value="${esc(x.fim || "")}" ${x.diaTodo ? "disabled" : ""}></label>
      <label class="cp-chk"><input type="checkbox" id="cpDiaTodo" ${x.diaTodo ? "checked" : ""} onchange="cpIni.disabled=cpFim.disabled=this.checked"> Dia todo</label></div>
    <label>🔔 Lembrete<select id="cpLembrete">${CP_LEMBRETES.map(([m, t]) => `<option value="${m}" ${cpLembreteMin(x) === m ? "selected" : ""}>${t}</option>`).join("")}</select></label></fieldset>
    <fieldset class="paleta"><legend>Reunião</legend>
    <label>Link da reunião (Teams)<input id="cpLink" value="${esc(x.link || "")}" placeholder="Cole o link ou o convite inteiro do Teams" onchange="cpLinkColado(this)" onpaste="setTimeout(()=>cpLinkColado(this),0)"></label>
    <p class="mudo cp-ajuda">No Teams ou no Outlook: abra a reunião › copie o link “Ingressar na reunião” (ou o convite todo) e cole aqui.</p>
    <label>Local<input id="cpLocal" list="cpLocais" value="${esc(x.local || "")}" placeholder="Ex.: Sala de reunião do canteiro, Área 310, on-line"></label>
    <datalist id="cpLocais">${locais.map(l => `<option value="${esc(l)}">`).join("")}</datalist>
    <label>Participantes<input id="cpPart" list="cpNomes" value="${esc(x.part || "")}" placeholder="Nomes separados por vírgula" oninput="cpAutoVirgula(this)"></label>
    <datalist id="cpNomes">${nomes.map(n => `<option value="${esc(n)}">`).join("")}</datalist></fieldset>
    <div id="cpRecorr">${cpRecorrHtml()}</div>
    <fieldset class="paleta"><legend>Descrição / pauta</legend>
    <textarea id="cpDesc" rows="3" placeholder="Pauta, observações, o que levar" aria-label="Descrição / pauta">${esc(x.desc || "")}</textarea>
    <label class="cp-chk"><input type="checkbox" id="cpPriv" ${x.privado ? "checked" : ""}> Particular (só eu vejo)</label></fieldset>
    <p id="cpErro" class="mudo" role="alert"></p>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const titulo = val("cpTit").trim(), data = val("cpData"), diaTodo = document.getElementById("cpDiaTodo").checked;
      const ini = diaTodo ? "" : val("cpIni"), fim = diaTodo ? "" : val("cpFim"), link = cpAcharLink(val("cpLink")) || "", R = cpLerRegra();
      const er = document.getElementById("cpErro"), erro = t => { if (er) { er.textContent = t; er.className = "sg-erro"; } return false; };
      if (!titulo) return erro("Escreva o título do compromisso.");
      if (!data) return erro("Escolha a data.");
      if (ini && fim && fim <= ini) return erro("O fim precisa ser depois do início.");
      if (val("cpLink").trim() && !link) return erro("O link precisa começar com https:// (copie o link “Ingressar na reunião” do Teams).");
      if (R.freq === "semanal" && !R.dias.length) return erro("Marque pelo menos um dia da semana na recorrência.");
      if (R.freq && R.fim === "data" && (!R.ate || R.ate < data)) return erro("“Termina em” precisa ser uma data depois do começo.");
      if (R.freq && R.fim === "n" && !(R.qtd >= 1)) return erro("Informe quantas ocorrências.");
      const eu = cpEu();
      const d = { ...x, titulo, tipo: val("cpTipo"), data, ini, fim, diaTodo, link, local: val("cpLocal").trim(), part: val("cpPart").trim().replace(/[,\s]+$/, ""),
        rep: R.freq, repN: R.freq ? R.n : null, repUtil: R.freq === "diaria" && R.util, repDias: R.freq === "semanal" ? R.dias : null,
        repFim: R.freq ? R.fim : null, repAte: R.freq && R.fim === "data" ? R.ate : "", repQtd: R.freq && R.fim === "n" ? R.qtd : null,
        lembrete: Number(val("cpLembrete")), desc: val("cpDesc").trim(), privado: document.getElementById("cpPriv").checked, editado_por: eu };
      if (!R.freq) delete d.excecoes;
      if (!id) d.criado_por = eu;
      const bts = document.querySelectorAll("#dlg .dlg-botoes button"); bts.forEach(b => b.disabled = true);
      if (er) { er.textContent = "Salvando…"; er.className = "mudo"; }
      gravarCp([{ id: id || novoId(), tipo: "compromisso", dados: d, ...(item?.autor ? { autor: item.autor } : {}), atualizado_em: new Date().toISOString() }]).then(ok => {
        bts.forEach(b => b.disabled = false);
        if (ok === true) { document.getElementById("dlg").close(); estado.cpDia = data; if (cpVisao() !== "lista") estado.cpRef = data; desenhar(); aviso("Compromisso salvo."); return; }
        erro(ok);
      });
      return false;
    } }]);
  document.getElementById("dlg").classList.add("largo");
}
// ---- Recorrência no estilo do Outlook (dois quadros: padrão e intervalo)
function cpRecorrHtml() {
  const R = estado.cpRegraEd, f = R.freq, data = (document.getElementById("cpData")?.value) || estado.cpDataEd || hoje();
  const radio = (k, t) => `<label class="cp-rad"><input type="radio" name="cpFreq" value="${k}" ${f === k ? "checked" : ""} onchange="cpRegraMuda('freq',this.value)"> ${t}</label>`;
  const num = (k, v) => `<input type="number" class="cp-n" min="1" max="99" value="${v}" oninput="cpRegraMuda('${k}',this.value,true)">`;
  const ordem = [6, 0, 1, 2, 3, 4, 5]; // domingo primeiro, como no Outlook
  const dir = !f ? `<p class="mudo">Este compromisso acontece uma vez só. Escolha Diário, Semanal, Mensal ou Anual para repetir.</p>`
    : f === "diaria" ? `<label class="cp-rad"><input type="radio" name="cpUtil" ${!R.util ? "checked" : ""} onchange="cpRegraMuda('util',false)"> A cada ${num("n", R.n)} dia(s)</label>
        <label class="cp-rad"><input type="radio" name="cpUtil" ${R.util ? "checked" : ""} onchange="cpRegraMuda('util',true)"> Todos os dias úteis</label>`
    : f === "semanal" ? `<div class="cp-linha-n">A cada ${num("n", R.n)} semana(s) no(a):</div>
        <div class="cp-dias">${ordem.map(i => `<label class="cp-chk"><input type="checkbox" ${R.dias.includes(i) ? "checked" : ""} onchange="cpRegraDia(${i},this.checked)"> ${CP_DIAS_LONGO[i]}</label>`).join("")}</div>`
    : f === "mensal" ? `<div class="cp-linha-n">Dia <b>${Number(data.slice(8))}</b> a cada ${num("n", R.n)} mês(es)</div><p class="mudo cp-ajuda">O dia vem da data do compromisso. Mês sem esse dia usa o último dia do mês.</p>`
    : `<div class="cp-linha-n">A cada ${num("n", R.n)} ano(s) em <b>${Number(data.slice(8))} de ${CP_MESES[Number(data.slice(5, 7)) - 1]}</b></div>`;
  return `<fieldset class="paleta"><legend>Padrão de recorrência</legend><div class="cp-padrao">
      <div class="cp-freqs">${radio("", "Não repete")}${radio("diaria", "Diário")}${radio("semanal", "Semanal")}${radio("mensal", "Mensal")}${radio("anual", "Anual")}</div>
      <div class="cp-freq-dir">${dir}</div></div></fieldset>
    <fieldset class="paleta" ${f ? "" : "disabled"}><legend>Intervalo de recorrência</legend><div class="cp-intervalo">
      <label class="cp-comeca">Começa em:<input type="date" value="${esc(data)}" onchange="cpDataMudou(this.value, true)"></label>
      <div class="cp-fins">
        <label class="cp-rad"><input type="radio" name="cpFimT" ${R.fim === "data" ? "checked" : ""} onchange="cpRegraMuda('fim','data')"> Termina em: <input type="date" id="cpRepAte" value="${esc(R.ate || "")}" onfocus="cpRegraMuda('fim','data',true);this.closest('label').querySelector('input').checked=true" onchange="cpRegraMuda('ate',this.value,true)"></label>
        <label class="cp-rad"><input type="radio" name="cpFimT" ${R.fim === "n" ? "checked" : ""} onchange="cpRegraMuda('fim','n')"> Termina após: <input type="number" class="cp-n" min="1" max="999" value="${R.qtd || 10}" onfocus="cpRegraMuda('fim','n',true);this.closest('label').querySelector('input').checked=true" oninput="cpRegraMuda('qtd',this.value,true)"> ocorrências</label>
        <label class="cp-rad"><input type="radio" name="cpFimT" ${R.fim === "sem" ? "checked" : ""} onchange="cpRegraMuda('fim','sem')"> Sem data de término</label></div></div></fieldset>`;
}
/** Muda um item da regra; sem "quieto", redesenha os dois quadros (troca de Diário/Semanal…). */
function cpRegraMuda(k, v, quieto) {
  const R = estado.cpRegraEd;
  if (k === "n") v = Math.max(1, Math.min(99, Number(v) || 1)); if (k === "qtd") v = Math.max(1, Math.min(999, Number(v) || 1));
  R[k] = v;
  if (k === "freq" && v === "semanal" && !R.dias.length) R.dias = [cpDiaSemana(val("cpData") || hoje())];
  if (k === "fim" && v === "data" && !R.ate) R.ate = cpAddMes(val("cpData") || hoje(), 3);
  if (!quieto) { const el = document.getElementById("cpRecorr"); if (el) el.innerHTML = cpRecorrHtml(); }
}
function cpRegraDia(i, on) { const R = estado.cpRegraEd; R.dias = on ? [...new Set([...R.dias, i])].sort() : R.dias.filter(x => x !== i); }
/** Data do compromisso e "Começa em" são a mesma data: mudar uma muda a outra. */
function cpDataMudou(v, doIntervalo) {
  if (!v) return; const d = document.getElementById("cpData"); if (doIntervalo && d) d.value = v;
  const el = document.getElementById("cpRecorr"); if (el) el.innerHTML = cpRecorrHtml();
}
function cpLerRegra() {
  const R = estado.cpRegraEd || { freq: "" };
  return { freq: R.freq || "", n: Number(R.n) || 1, util: !!R.util, dias: (R.dias || []).slice().sort(), fim: R.fim || "sem", ate: R.ate || "", qtd: Number(R.qtd) || 10 };
}
/** Convite inteiro colado no campo do link: fica só o endereço da reunião. */
function cpLinkColado(el) { const l = cpAcharLink(el.value); if (l && l !== el.value.trim()) { el.value = l; aviso("Link da reunião encontrado no convite."); } }
/** Escolheu um nome da lista: põe ", " no fim para emendar o próximo. */
function cpAutoVirgula(el) {
  const ops = [...(document.getElementById("cpNomes")?.options || [])].map(o => o.value), partes = el.value.split(","), ult = partes[partes.length - 1].trim();
  if (ult && ops.includes(ult) && !/,\s*$/.test(el.value)) { partes[partes.length - 1] = " " + ult; el.value = partes.join(",").replace(/^\s+/, "") + ", "; }
}
async function excluirCompromisso(id) {
  const c = cpItem(id); if (!c || !cpPodeEditar(c)) return;
  if (!confirm(`Excluir o compromisso "${(c.dados.titulo || "").slice(0, 60)}"${c.dados.rep ? " (todas as datas)" : ""}?`)) return;
  let error; try { ({ error } = await sb.from("compromissos").delete().eq("id", id)); } catch (e) { error = e; }
  if (error) return aviso(cpErroTexto(error));
  estado.dados.cp = (estado.dados.cp || []).filter(i => i.id !== id); desenhar(); aviso("Compromisso excluído.");
}
/** Compromisso que repete: tira só uma data (feriado, reunião cancelada naquele dia). */
function excluirOcorrenciaCp(id, data) {
  const c = cpItem(id); if (!c || !cpPodeEditar(c) || !data) return;
  const d = { ...c.dados, excecoes: [...new Set([...(c.dados.excecoes || []), data])].sort() };
  gravarCp([{ ...c, dados: d, atualizado_em: new Date().toISOString() }]).then(ok => ok === true && aviso(`Compromisso tirado do dia ${dataBR(data)}.`));
}
/** Linha de situação do cartão no Início. */
function cpSituacao() {
  const h = hoje(), n = cpOcorrencias(h, h).length;
  if (n) return `<em>${n} ${n === 1 ? "compromisso" : "compromissos"}</em> hoje`;
  const prox = cpOcorrencias(addDias(h, 1), addDias(h, 30))[0];
  return prox ? `Próximo: ${dataBR(prox.data).slice(0, 5)} · ${esc(prox.c.dados.titulo || "")}` : "Nenhum compromisso marcado";
}

// ---- Lembretes (pedido do MARLON, 30/11/2026)
/**
 * Janela de LEMBRETE que aparece no canto da tela na hora marcada (antecedência escolhida no compromisso), enquanto o
 * VÉRTICE está aberto: sino, título, horário, "adiado N vezes", botões "Adiar 10 min" e "Lembrar amanhã" e o X para
 * dispensar. Vários lembretes ao mesmo tempo: aparece um por vez ("1 de 3"), o que começa primeiro antes. Com a permissão do navegador,
 * sai também a notificação do sistema quando o VÉRTICE está em outra aba ou minimizado.
 * O que cada pessoa fez com o lembrete (adiou, dispensou) fica guardado só no navegador dela: não muda o compromisso
 * para os outros e não precisa de tabela nova no banco.
 * Quem é lembrado: por padrão, de quem criou ou está em "Participantes" (escolha "De todos" ou "Desligados" na barra).
 */
const CP_LEMBRETES = [[-1, "Nenhum"], [0, "Na hora do início"], [5, "5 minutos antes"], [10, "10 minutos antes"], [15, "15 minutos antes"],
  [30, "30 minutos antes"], [60, "1 hora antes"], [120, "2 horas antes"], [1440, "1 dia antes"], [2880, "2 dias antes"]];
/** Antecedência em minutos (-1 = sem lembrete). Compromisso gravado antes desta versão: 15 minutos, como no Outlook. */
const cpLembreteMin = d => d?.lembrete === undefined || d?.lembrete === null || d?.lembrete === "" ? 15 : Number(d.lembrete);
const CP_LEMB_CHAVE = () => "vertice_cp_lembretes_" + (meuId() || "x");
function cpModoLembrete(v) {
  if (v === undefined) { try { return localStorage.getItem("vertice_cp_lembrar") || "meus"; } catch (e) { return "meus"; } }
  try { localStorage.setItem("vertice_cp_lembrar", v); } catch (e) {}
  aviso(v === "nao" ? "Lembretes desligados neste navegador." : v === "todos" ? "Você será lembrado de todos os compromissos." : "Você será lembrado dos compromissos que criou ou em que é participante.");
  cpVerificarLembretes(); desenhar();
}
function cpPedirNotificacao() {
  try { Notification.requestPermission().then(p => { aviso(p === "granted" ? "Pronto: o lembrete aparece também fora da aba do VÉRTICE." : "O navegador não liberou as notificações; os lembretes continuam aparecendo dentro do sistema."); desenhar(); }); } catch (e) {}
}
function cpLembEstado() { try { return JSON.parse(localStorage.getItem(CP_LEMB_CHAVE()) || "{}"); } catch (e) { return {}; } }
function cpLembGuardar(st) {
  const corte = Date.now() - 7 * 864e5; // limpa o que já passou há mais de uma semana
  Object.keys(st).forEach(k => { if ((st[k].fim || 0) < corte && (st[k].ate || 0) < corte) delete st[k]; });
  try { localStorage.setItem(CP_LEMB_CHAVE(), JSON.stringify(st)); } catch (e) {}
}
/** Compromisso é "meu": criei ou meu nome está nos participantes. */
function cpEhMeu(c) {
  if (c.autor === meuId()) return true;
  const eu = normItem(cpEu()), part = normItem(c.dados.part || "");
  return !!eu && part.split(/[,;]/).some(p => p.trim() && (p.trim() === eu || eu.includes(p.trim()) || p.includes(eu)));
}
const cpTs = (iso, min) => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d, 0, min).getTime(); };
/** Lembretes que devem estar na tela agora: [{ chave, c, data, inicio, fim }]. */
function cpLembretesDevidos() {
  if (!estado.perfil || !estado.dados?.cp || cpModoLembrete() === "nao") return [];
  if (typeof podeFerramenta === "function" && !podeFerramenta("compromissos")) return [];
  const agora = Date.now(), h = hoje(), st = cpLembEstado(), todos = cpModoLembrete() === "todos", out = [];
  for (const c of cpLista()) {
    const d = c.dados, ant = cpLembreteMin(d);
    if (ant < 0 || (!todos && !cpEhMeu(c))) continue;
    for (const data of cpDatas(c, addDias(h, -3), addDias(h, 3))) {
      const semHora = d.diaTodo || cpMin(d.ini) === null;
      const inicio = cpTs(data, semHora ? 8 * 60 : cpMin(d.ini)); // dia todo: lembra às 8h
      const fim = semHora ? cpTs(addDias(data, 1), 0) : cpTs(data, cpMin(d.fim) ?? cpMin(d.ini) + 60);
      const chave = c.id + "|" + data, s = st[chave] || {};
      if (s.fechado) continue;
      const quando = Math.max(inicio - ant * 60000, s.ate || 0), valeAte = Math.max(fim, s.ate ? s.ate + 12 * 3600e3 : 0);
      if (agora >= quando && agora < valeAte) out.push({ chave, c, data, inicio, fim, adiado: s.adiado || 0 });
    }
  }
  return out.sort((a, b) => b.inicio - a.inicio); // o que começa primeiro fica na frente (último da lista)
}
/** "Começa em 15 min", "Começou há 5 min", "Amanhã às 14:00"… */
function cpQuandoTexto(o) {
  const d = o.c.dados, agora = Date.now(), min = Math.round((o.inicio - agora) / 60000), h = hoje();
  const dia = o.data === h ? "Hoje" : o.data === addDias(h, 1) ? "Amanhã" : o.data === addDias(h, -1) ? "Ontem" : `${CP_DIAS[cpDiaSemana(o.data)]} ${dataBR(o.data).slice(0, 5)}`;
  const hora = d.diaTodo || !d.ini ? "dia todo" : cpHora(d);
  const rel = d.diaTodo || !d.ini ? "" : min > 0 && min < 120 ? ` · começa em ${min} min` : min <= 0 && agora < o.fim ? (min > -1 ? " · começando agora" : ` · começou há ${-min} min`) : agora >= o.fim ? " · já terminou" : "";
  return `${dia}, ${hora}${rel}`;
}
function cpAdiarLembrete(chave, min) {
  const st = cpLembEstado(), s = st[chave] = st[chave] || {}, o = cpLembretesDevidos().find(x => x.chave === chave);
  s.adiado = (s.adiado || 0) + 1; s.ate = Date.now() + min * 60000; if (o) s.fim = o.fim;
  cpLembGuardar(st); cpVerificarLembretes();
}
function cpAmanhaLembrete(chave) {
  const st = cpLembEstado(), s = st[chave] = st[chave] || {}, o = cpLembretesDevidos().find(x => x.chave === chave);
  const am = cpTs(addDias(hoje(), 1), 8 * 60); // amanhã às 8h
  s.adiado = (s.adiado || 0) + 1; s.ate = am; if (o) s.fim = o.fim;
  cpLembGuardar(st); cpVerificarLembretes(); aviso("Combinado: lembro de novo amanhã às 08:00.");
}
function cpFecharLembrete(chave) {
  const st = cpLembEstado(), s = st[chave] = st[chave] || {}, o = cpLembretesDevidos().find(x => x.chave === chave);
  s.fechado = true; if (o) s.fim = o.fim; cpLembGuardar(st); cpVerificarLembretes();
}
function cpAbrirDoLembrete(chave) { const [id, data] = chave.split("|"); cpAbrir(id, data); }
const CP_SINO = `<svg viewBox="0 0 48 48" aria-hidden="true"><path class="cp-sino-corpo" d="M24 6c-7.2 0-12 5.6-12 13v9l-5 7h34l-5-7v-9c0-7.4-4.8-13-12-13z"/><path class="cp-sino-badalo" d="M19 39a5 5 0 0 0 10 0"/></svg>`;
const CP_SINO_PEQ = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>`;
let cpLembMostrados = new Set();
/** Desenha (ou tira) a pilha de lembretes. Roda a cada 20 s e quando algo muda. */
function cpVerificarLembretes() {
  let lista; try { lista = cpLembretesDevidos(); } catch (e) { console.warn("Lembretes:", e); lista = []; }
  let box = document.getElementById("cpLembretes");
  if (!lista.length) { box?.remove(); cpLembMostrados = new Set(); return; }
  if (!box) { box = document.createElement("div"); box.id = "cpLembretes"; box.setAttribute("role", "region"); box.setAttribute("aria-label", "Lembretes"); }
  // Com uma janela aberta (modal), a pilha vai dentro dela para continuar visível por cima.
  const host = document.querySelector("dialog[open]") || document.body; if (box.parentElement !== host) host.appendChild(box);
  const novos = lista.filter(o => !cpLembMostrados.has(o.chave + "|" + o.adiado));
  if (novos.length) cpAvisarNovos(novos);
  cpLembMostrados = new Set(lista.map(o => o.chave + "|" + o.adiado));
  const frente = lista[lista.length - 1]; // o que começa primeiro; os outros aparecem depois que este sai
  const assinatura = lista.map(o => o.chave + o.adiado).join(",") + "|" + cpQuandoTexto(frente);
  if (box.dataset.ass === assinatura) return; box.dataset.ass = assinatura;
  const ch = esc(frente.chave), d = frente.c.dados;
  box.innerHTML = `<div class="cp-lb cp-lb-frente" role="alertdialog" aria-labelledby="cpLbTit" aria-describedby="cpLbQuando">
      <div class="cp-lb-cab"><span>${CP_SINO_PEQ}Lembrete${lista.length > 1 ? ` <i>1 de ${lista.length}</i>` : ""}</span><button type="button" class="cp-lb-x" onclick="cpFecharLembrete('${ch}')" title="Dispensar este lembrete" aria-label="Dispensar este lembrete">✕</button></div>
      <div class="cp-lb-corpo"><div class="cp-lb-sino">${CP_SINO}</div>
        <div class="cp-lb-txt">
          <h3 id="cpLbTit"><button type="button" onclick="cpAbrirDoLembrete('${ch}')" title="Ver o compromisso">${esc(d.titulo || "(sem título)")}</button></h3>
          <p class="cp-lb-quando" id="cpLbQuando">${cpQuandoTexto(frente)}${d.local ? ` · 📍 ${esc(d.local)}` : ""}</p>
          ${frente.adiado ? `<p class="cp-lb-adiado">adiado ${frente.adiado} ${frente.adiado === 1 ? "vez" : "vezes"}</p>` : ""}
          <div class="cp-lb-bts">${d.link ? cpBotaoTeams(d, true) : ""}<button type="button" class="bt-sec" onclick="cpAdiarLembrete('${ch}',10)">Adiar 10 min</button><button type="button" class="bt-sec" onclick="cpAmanhaLembrete('${ch}')">Lembrar amanhã</button></div>
        </div></div></div>`;
}
/** Lembrete novo (ou que voltou do adiamento): toca um bip curto e manda a notificação do navegador se a aba não está à vista. */
function cpAvisarNovos(novos) {
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (A) {
      const ctx = cpAvisarNovos.ctx = cpAvisarNovos.ctx || new A(), t = ctx.currentTime;
      [880, 1320].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, t + i * .18); g.gain.exponentialRampToValueAtTime(0.15, t + i * .18 + .02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * .18 + .16);
        o.start(t + i * .18); o.stop(t + i * .18 + .17); });
    }
  } catch (e) {}
  if (!("Notification" in window) || Notification.permission !== "granted" || !document.hidden) return;
  novos.forEach(o => { try {
    const n = new Notification("Lembrete: " + (o.c.dados.titulo || "compromisso"), { body: cpQuandoTexto(o) + (o.c.dados.local ? " · " + o.c.dados.local : ""), tag: "vertice-" + o.chave, icon: "img/favicon.svg" });
    n.onclick = () => { window.focus(); n.close(); };
  } catch (e) {} });
}
setInterval(cpVerificarLembretes, 20000);
[3000, 8000].forEach(ms => setTimeout(cpVerificarLembretes, ms));
document.addEventListener("visibilitychange", () => { if (!document.hidden) cpVerificarLembretes(); });

// ---- Cor da série (pedido do MARLON, 30/11/2026): botão direito num compromisso › escolher a cor.
/**
 * A cor vale para a série inteira (todas as datas de um compromisso que repete) e pinta o compromisso no Mês
 * (fundo colorido) e na Semana, Lista e agenda do dia (faixa na lateral). Quem pode editar o compromisso (quem criou
 * ou o administrador) grava a cor nele e todos veem; os outros guardam a cor só para si, neste navegador.
 */
const CP_CORES_SERIE = [["#E74C3C", "Vermelho"], ["#F39C12", "Laranja"], ["#F4D03F", "Amarelo"], ["#2ECC71", "Verde"], ["#1ABC9C", "Turquesa"],
  ["#1762FD", "Azul"], ["#7B1FA2", "Roxo"], ["#E91E8C", "Rosa"], ["#795548", "Marrom"], ["#7F8C8D", "Cinza"]];
const CP_CORES_CHAVE = () => "vertice_cp_cores_" + (meuId() || "x");
function cpCoresMinhas() { try { return JSON.parse(localStorage.getItem(CP_CORES_CHAVE()) || "{}"); } catch (e) { return {}; } }
/** Cor da série: a minha (só neste navegador) vale primeiro; senão, a gravada no compromisso. "" = sem cor. */
function cpCorSerie(c) { const m = cpCoresMinhas()[c.id]; return m === "-" ? "" : corHex(m || c.dados.cor || "") || ""; }
/** Texto preto ou branco, o que ler melhor sobre a cor. */
function cpTextoSobre(hex) { const n = parseInt(hex.slice(1), 16), l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; return l > 0.6 ? "#14141F" : "#FFFFFF"; }
function cpEstiloCor(c, item) {
  const cor = cpCorSerie(c); if (!cor) return "";
  return item ? `--cp-cor:${cor};--cp-cor-fundo:${corTom(cor, 0.88)}` : `--cp-cor:${cor};--cp-cor-txt:${cpTextoSobre(cor)}`;
}
function cpFecharMenuCor() { document.getElementById("cpMenuCor")?.remove(); }
function cpMenuCor(ev, id) {
  ev.preventDefault(); ev.stopPropagation(); cpFecharMenuCor();
  const c = cpItem(id); if (!c) return;
  const atual = cpCorSerie(c), pode = cpPodeEditar(c), idj = esc(id);
  const m = document.createElement("div"); m.id = "cpMenuCor"; m.className = "cp-menu-cor"; m.setAttribute("role", "menu");
  m.innerHTML = `<div class="cp-mc-tit">${esc((c.dados.titulo || "Compromisso").slice(0, 48))}${c.dados.rep ? `<small>↻ série: todas as datas</small>` : ""}</div>
    <div class="cp-mc-sub">Cor da ${c.dados.rep ? "série" : "reunião"}</div>
    <div class="cp-mc-cores">${CP_CORES_SERIE.map(([cor, nome]) => `<button type="button" role="menuitemradio" aria-checked="${atual === cor}" class="cp-mc-q ${atual === cor ? "atual" : ""}" style="--c:${cor}" title="${nome}" aria-label="${nome}" onclick="cpDefinirCor('${idj}','${cor}')"></button>`).join("")}</div>
    <button type="button" role="menuitem" class="cp-mc-op" onclick="cpMaisCores('${idj}')">🎨 Mais cores…</button>
    <button type="button" role="menuitem" class="cp-mc-op" onclick="cpDefinirCor('${idj}','')" ${atual ? "" : "disabled"}>✕ Sem cor</button>
    <hr><button type="button" role="menuitem" class="cp-mc-op" onclick="cpFecharMenuCor();cpAbrir('${idj}')">Abrir</button>
    ${pode ? `<button type="button" role="menuitem" class="cp-mc-op" onclick="cpFecharMenuCor();editarCompromisso('${idj}')">Editar</button>` : ""}
    ${pode ? "" : `<p class="cp-mc-nota">A cor fica só para você (o compromisso é de outra pessoa).</p>`}`;
  document.body.appendChild(m); cpMenuCor.aberto = Date.now();
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(ev.clientX, innerWidth - w - 8)) + "px";
  m.style.top = Math.max(8, ev.clientY + h > innerHeight - 8 ? ev.clientY - h : ev.clientY) + "px";
  m.querySelector(".cp-mc-q")?.focus();
}
function cpMaisCores(id) {
  cpFecharMenuCor();
  const inp = document.createElement("input"); inp.type = "color"; inp.value = (cpCorSerie(cpItem(id) || { dados: {} }) || "#1762FD").toLowerCase();
  inp.style.cssText = "position:fixed;left:50%;top:40%;width:1px;height:1px;opacity:0;"; document.body.appendChild(inp);
  inp.addEventListener("change", () => { cpDefinirCor(id, inp.value); inp.remove(); });
  setTimeout(() => { abrirPaleta(inp); setTimeout(() => { if (!document.getElementById("paletaCores")) inp.remove(); }, 60000); }, 0);
}
function cpDefinirCor(id, cor) {
  cpFecharMenuCor();
  const c = cpItem(id); if (!c) return; const hex = cor ? corHex(cor) : "";
  if (cpPodeEditar(c)) {
    const minhas = cpCoresMinhas(); if (id in minhas) { delete minhas[id]; try { localStorage.setItem(CP_CORES_CHAVE(), JSON.stringify(minhas)); } catch (e) {} }
    const d = { ...c.dados }; if (hex) d.cor = hex; else delete d.cor;
    gravarCp([{ ...c, dados: d, atualizado_em: new Date().toISOString() }]).then(ok => ok === true && aviso(hex ? `Cor aplicada ${c.dados.rep ? "em toda a série" : "na reunião"}.` : "Cor retirada."));
    return;
  }
  const minhas = cpCoresMinhas(); minhas[id] = hex || "-";
  try { localStorage.setItem(CP_CORES_CHAVE(), JSON.stringify(minhas)); } catch (e) {}
  desenhar(); aviso(hex ? "Cor aplicada (só para você)." : "Cor retirada (só para você).");
}
document.addEventListener("click", e => { if (!e.target.closest?.("#cpMenuCor")) cpFecharMenuCor(); }, true);
document.addEventListener("keydown", e => { if (e.key === "Escape") cpFecharMenuCor(); });
document.addEventListener("scroll", () => { if (Date.now() - (cpMenuCor.aberto || 0) > 400) cpFecharMenuCor(); }, true);
addEventListener("resize", cpFecharMenuCor);
