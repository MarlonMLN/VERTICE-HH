// ------------------------------------------------------------------ Marcos / entregas do cronograma (pedido do MARLON, 17/11/2026)
/**
 * Quadro tipo Kanban, na tela Marcos do menu lateral, com as entregas tiradas do cronograma: o administrador digita o ID único da linha
 * do cronograma e a descrição vem sozinha; completa com a descrição da entrega e a semana de conclusão. Cada entrega tem
 * um status com bolinha colorida: azul programada, amarela em andamento, verde concluída e vermelha não executada.
 * As colunas são as semanas do mês escolhido (pedido do MARLON, 17/11/2026).
 * Tabela "marcos_entregas" (informacoes-obra.sql): todas as contas leem, só o administrador grava.
 */
const ST_MARCO = [
  ["programada", "Programada", "#1762FD"],
  ["andamento", "Em andamento", "#F2B705"],
  ["concluida", "Concluída", "#00A651"],
  ["nao_executada", "Não executada", "#E53935"]
];
const marcosObra = () => (estado.dados?.marcos || []).slice();
/** Linhas do cronograma (todas as contas visíveis) por ID, para achar a descrição. */
function linhasCronPorId() {
  const m = new Map();
  cronogramasObra().forEach(c => (c.dados?.atividades || []).forEach(a => {
    const id = String(a.id || "").trim(); if (id && !m.has(normItem(id))) m.set(normItem(id), { ...a, disc: a.disc || (a.res ? "" : discDaConta(c.id)) });
  }));
  return m;
}
/** Semanas para escolher a conclusão: 12 para trás e 52 para frente, a partir da segunda-feira desta semana. */
function opcoesSemanaMarco(atual) {
  const seg0 = segundaDe(hoje()), l = [];
  for (let k = -12; k <= 52; k++) l.push(addDias(seg0, k * 7));
  if (atual && !l.includes(atual)) l.unshift(atual);
  return l.map(s => `<option value="${s}" ${s === atual ? "selected" : ""}>${esc(rotuloSemana({ inicio: s }))}</option>`).join("");
}
const MESES_NOME = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
/** Segundas-feiras das semanas do mês (a semana é do mês em que cai a quinta-feira, como a numeração ISO: nov/2026 = 45 a 48). */
function semanasDoMes(mes) {
  const [a, m] = mes.split("-").map(Number), l = [];
  for (let s = segundaDe(`${mes}-01`); ; s = addDias(s, 7)) {
    const q = addDias(s, 3), [qa, qm] = q.split("-").map(Number);
    if (qa > a || (qa === a && qm > m)) break;
    if (qa === a && qm === m) l.push(s);
  }
  return l;
}
const mesDe = iso => { const q = addDias(segundaDe(iso), 3); return q.slice(0, 7); };
const nomeMes = mes => { const [a, m] = mes.split("-").map(Number); return `${MESES_NOME[m - 1]} ${a}`; };
function mudarMesMarco(passo) {
  const [a, m] = (estado.marcoMes || mesDe(hoje())).split("-").map(Number), d = new Date(Date.UTC(a, m - 1 + passo, 1));
  estado.marcoMes = d.toISOString().slice(0, 7); desenhar();
}
/** Bloco de disciplina (linha do quadro) de uma entrega: pela disciplina do cronograma ou, sem ela, pela sigla do ID (EST-001 → EST). */
function blocoMarco(m) {
  let i = casaBloco(m.disc || ""); if (i >= 0) return i;
  const sig = String(m.id_cron || "").split("-")[0].trim().toUpperCase();
  return sig ? ordemBlocos().findIndex(o => o.sigla === sig) : -1;
}
/** Disciplinas que não entram no quadro de Marcos (pedido do MARLON, 19/11/2026: tirar OUTRAS e EQC). */
const MC_FORA = new Set(["EQC"]);
/** Linhas do quadro de Marcos: a ordem fixa das disciplinas sem as de MC_FORA (o índice é o mesmo de ordemBlocos). */
const blocosMarco = () => ordemBlocos().map((o, i) => ({ i, nome: nomeDisc(o.nome), sigla: o.sigla, orig: o.nome })).filter(o => !MC_FORA.has(o.sigla));
/** Nome da disciplina com acentos para mostrar (a ordem padrão guarda sem acento). */
const NOMES_ACENTO = ["HH - NOVO ESCOPO", "ESTRUTURAS METÁLICAS", "CALDEIRARIA", "EQUIPAMENTOS - PRÉDIO E CTs", "EQUIPAMENTOS - MONTAGEM DE EQUIPAMENTO | TR-1310KN-126", "TUBULAÇÃO", "ELÉTRICA", "TAPAMENTO E COBERTURA"];
function nomeDisc(n) { const k = normBloco(n); return NOMES_ACENTO.find(x => normBloco(x).startsWith(k) && k.length >= 4) || n; }
/** Tela própria do menu lateral (pedido do MARLON, 17/11/2026: "área exclusiva para os marcos"). */
function telaMarcos() {
  const pode = podeMarco(), ob = blocosMarco();
  if (estado.marcoDisc && !ob.some(o => o.sigla === estado.marcoDisc)) estado.marcoDisc = "";
  const fD = estado.marcoDisc || "";
  const filtros = `<div class="barra-filtro"><label class="chip-filtro" style="cursor:default">Disciplina<select onchange="estado.marcoDisc=this.value;desenhar()"><option value="">Todas</option>${ob.map(o => `<option value="${esc(o.sigla)}" ${o.sigla === fD ? "selected" : ""}>${esc(o.nome)}</option>`).join("")}</select></label>
    <input class="pesquisa" placeholder="ID, atividade, entrega" value="${esc(estado.busca?.marco || "")}" onchange="(estado.busca=estado.busca||{}).marco=this.value;desenhar()"></div>`;
  return { titulo: "Milestones", sub: "Entregas do cronograma por disciplina e semana do mês", acoes: pode ? `<button class="bt-pri" onclick="dialogoMarco()">${ic("mais")}Nova entrega</button>` : "",
    html: filtros + quadroMarcos(fD) };
}
/**
 * Quadro igual ao quadro físico do squad (pedido do MARLON, 18/11/2026, com foto): disciplinas em pé na lateral (ordem
 * fixa dos N1), uma coluna por semana do mês com a aba "SEMANA N" no topo e as entregas como post-its lado a lado na
 * célula; cada post-it tem a cor escolhida pelo admin e uma bolinha com o status.
 */
function quadroMarcos(fD) {
  const pode = podeMarco(), q = normItem(estado.busca?.marco || ""), mes = estado.marcoMes || mesDe(hoje());
  const cols = semanasDoMes(mes), seg0 = segundaDe(hoje()), ordemSt = Object.fromEntries(ST_MARCO.map(([k], n) => [k, n]));
  const ob = blocosMarco();
  const l = marcosObra().map(m => ({ m, b: blocoMarco(m) })).filter(({ m }) => !q || normItem([m.id_cron, m.descricao_cron, m.entrega, m.disc].join(" ")).includes(q));
  const meses = new Set(); for (let k = -6; k <= 18; k++) { const [a, m] = mesDe(hoje()).split("-").map(Number); meses.add(new Date(Date.UTC(a, m - 1 + k, 1)).toISOString().slice(0, 7)); }
  marcosObra().forEach(m => m.semana && meses.add(mesDe(m.semana))); meses.add(mes);
  // Post-it como no quadro do squad: ID em cima, a descrição do cronograma, a entrega escrita à mão e a bolinha do status no canto.
  const card = m => {
    const st = ST_MARCO.find(x => x[0] === (m.status || "programada")) || ST_MARCO[0], cor = corPostit(m.cor);
    const dica = [m.id_cron, m.descricao_cron, m.entrega && "Entrega: " + m.entrega, st[1]].filter(Boolean).join("\n");
    return `<div class="mc-card mc-post" style="--pi:${cor}" ${pode ? `draggable="true" ondragstart="event.dataTransfer.setData('text/plain','${esc(m.id)}')" onclick="dialogoMarco('${esc(m.id)}')"` : ""} title="${esc(dica)}">
      <b class="mc-id">${esc(m.id_cron || "")}</b>
      ${m.justificativa ? `<span class="mc-just" title="" aria-label="Justificativa do não cumprimento">${MC_IC_MSG}<span class="mc-just-pop"><b>Justificativa do não cumprimento</b>${esc(m.justificativa)}</span></span>` : ""}
      ${m.descricao_cron ? `<div class="mc-desc">${esc(m.descricao_cron)}</div>` : ""}
      ${m.entrega ? `<div class="mc-txt">${esc(m.entrega)}</div>` : ""}
      <span class="mc-pt-st">${pode ? `<button class="mc-pt-bola" style="--c:${st[2]}" title="${st[1]} (clique para mudar)" aria-label="Status: ${st[1]}" onclick="event.stopPropagation();menuStatusMarco(this,'${esc(m.id)}')"></button>`
        : `<i class="mc-pt-bola" style="--c:${st[2]}" title="${st[1]}"></i>`}</span></div>`;
  };
  const filtroMes = `<div class="mc-mes"><button class="bt-ic" title="Mês anterior" onclick="mudarMesMarco(-1)">${ic("esq")}</button>
    <label class="chip-filtro" style="cursor:default">Mês<select onchange="estado.marcoMes=this.value;desenhar()">${[...meses].sort().map(x => `<option value="${x}" ${x === mes ? "selected" : ""}>${nomeMes(x)}</option>`).join("")}</select></label>
    <button class="bt-ic" title="Próximo mês" onclick="mudarMesMarco(1)">${ic("dir")}</button></div>`;
  const legenda = `<span class="mc-leg">${ST_MARCO.map(([, t, c]) => `<span><i style="background:${c}"></i>${t}</span>`).join("")}</span>`;
  const falta = estado.dados?.faltaMarcos && pode ? `<p class="erro" style="margin:0 4px 10px">Falta criar a tabela no banco: rode o arquivo <b>backend/supabase/informacoes-obra.sql</b> no SQL Editor do Supabase.</p>` : "";
  // Linhas: todas as disciplinas da ordem fixa (mesmo vazias), sem OUTRAS e sem as de MC_FORA. Entrega sem uma dessas
  // disciplinas aparece num aviso acima do quadro para o administrador escolher a disciplina no post-it.
  let linhas = ob.slice();
  const soltas = l.filter(x => !ob.some(o => o.i === x.b)).map(x => x.m);
  if (fD) linhas = linhas.filter(r => r.sigla === fD);
  const ord = (a, b) => (ordemSt[a.status] ?? 0) - (ordemSt[b.status] ?? 0) || String(a.id_cron).localeCompare(String(b.id_cron), "pt-BR", { numeric: true });
  const cab = `<div class="mc-q-canto"></div>${cols.map(s => `<div class="mc-q-sem ${s === seg0 ? "mc-atual" : ""}" title="${curta(s)} a ${curta(addDias(s, 6))}${s === seg0 ? " • esta semana" : ""}">SEMANA ${Number(nomeSemana(s).replace(/\D/g, ""))}<small>${curta(s)} a ${curta(addDias(s, 6))}${s === seg0 ? " • esta semana" : ""}</small></div>`).join("")}`;
  const corpo = linhas.map(r => {
    const daLinha = l.filter(x => x.b === r.i).map(x => x.m);
    return `<div class="mc-q-disc" title="${esc(r.nome)}"><span>${esc(rotuloCurtoDisc(r))}</span></div>${cols.map(s => {
      const cel = daLinha.filter(m => m.semana === s).sort(ord);
      return `<div class="mc-q-cel ${s === seg0 ? "mc-atual" : ""}" ${pode ? `ondragover="event.preventDefault();this.classList.add('sobre')" ondragleave="this.classList.remove('sobre')" ondrop="soltarMarco(event,'${s}')"` : ""}>
        ${cel.map(card).join("")}${pode ? `<button class="mc-q-add" title="Nova entrega de ${esc(r.nome)} nesta semana" onclick="dialogoMarco(null,'${s}',${r.i})">＋</button>` : ""}</div>`; }).join("")}`;
  }).join("");
  const aviso = soltas.length ? `<p class="mc-soltas">${soltas.length} entrega(s) sem disciplina do quadro${pode ? " (clique para escolher a disciplina)" : ""}: ${soltas.map(m => pode ? `<button class="bt-sec" onclick="dialogoMarco('${esc(m.id)}')">${esc(m.id_cron || "?")}</button>` : `<b>${esc(m.id_cron || "?")}</b>`).join(" ")}</p>` : "";
  return `${falta}<div class="barra-filtro">${filtroMes}${legenda}</div>${aviso}
    <div class="mc-quadro" style="--cols:${cols.length}">${cab}${corpo}</div>`;
}
/** Nome curto da disciplina, escrito em pé na lateral do quadro (como no quadro físico: TR-126, EST. MET., EQUIPAM.). */
function rotuloCurtoDisc(r) {
  const curto = { HH: "HH", EST: "EST. MET.", CAL: "CALDEIRARIA", EQP1: "EQUIPAM.", EQP2: "TR-126", TUB: "TUBULAÇÃO", ELE: "ELÉTRICA", TAP: "TAPAMENTO", OUTRAS: "OUTRAS" };
  return curto[r.sigla] || (r.nome.length > 14 ? r.sigla : r.nome);
}
/** Cores de post-it que o administrador escolhe para cada entrega (verde é a padrão, como no quadro). */
const CORES_POSTIT = [["verde", "Verde", "#C9F2A7"], ["amarelo", "Amarelo", "#FFF27A"], ["laranja", "Laranja", "#FFC77D"], ["rosa", "Rosa", "#FFB3D1"], ["azul", "Azul", "#A9DDF7"], ["lilas", "Lilás", "#D6C2F2"]];
/** Ícone de mensagem no canto do post-it: passar o mouse mostra a justificativa (pedido MARLON 01/12/2026). */
const MC_IC_MSG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-7l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M7 9h10M7 12.5h7" stroke="#fff" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>`;
const corPostit = k => (CORES_POSTIT.find(c => c[0] === k) || CORES_POSTIT[0])[2];
/** Bolinha do post-it: abre as 4 cores de status para escolher. */
function menuStatusMarco(bt, id) {
  document.querySelectorAll(".mc-pt-menu").forEach(x => x.remove());
  const m = marcosObra().find(x => x.id === id); if (!m) return;
  const d = document.createElement("div"); d.className = "mc-pt-menu";
  d.innerHTML = ST_MARCO.map(([k, t, c]) => `<button style="--c:${c}" class="${m.status === k ? "sel" : ""}" onclick="event.stopPropagation();this.parentNode.remove();statusMarco('${esc(id)}','${k}')"><i></i>${t}</button>`).join("");
  bt.closest(".mc-post").appendChild(d);
  setTimeout(() => document.addEventListener("click", function f() { d.remove(); document.removeEventListener("click", f); }), 0);
}
/**
 * Quem cria, edita e dá baixa nos Marcos: o administrador e quem tem acesso total à ferramenta (técnicos e Produção
 * pelo padrão; pedido do MARLON, 01/12/2026). O banco confere a mesma regra (informacoes-obra.sql).
 */
const podeMarco = () => ehGerente() || (typeof podeEditarFerr === "function" && podeEditarFerr("milestones"));
/** Arrastar o cartão para outra coluna muda a semana de conclusão. */
function soltarMarco(ev, semana) {
  ev.preventDefault(); const id = ev.dataTransfer.getData("text/plain"), m = marcosObra().find(x => x.id === id);
  if (!m || m.semana === semana || !podeMarco()) return;
  gravarMarco({ ...m, semana, atualizado_em: new Date().toISOString() }, `Entrega ${m.id_cron} passou para a ${rotuloSemana({ inicio: semana })}.`);
}
function statusMarco(id, st) {
  const m = marcosObra().find(x => x.id === id); if (!m || m.status === st || !podeMarco()) return;
  gravarMarco({ ...m, status: st, atualizado_em: new Date().toISOString() }, `Entrega ${m.id_cron}: ${ST_MARCO.find(x => x[0] === st)[1].toLowerCase()}.`);
}
function dialogoMarco(id, semana, bloco) {
  if (!podeMarco()) return aviso("Sua conta só visualiza os Marcos. O administrador libera em Configurações › Permissões.");
  const m = marcosObra().find(x => x.id === id) || { status: "programada", semana: semana || segundaDe(hoje()) };
  let lin = [...linhasCronPorId().values()];
  // "＋" dentro de uma linha do quadro: a lista de IDs sugeridos mostra primeiro os daquela disciplina.
  if (bloco != null && bloco >= 0) { const da = lin.filter(a => blocoMarco({ disc: a.disc, id_cron: a.id }) === bloco); if (da.length) lin = da; }
  _mcLin = lin;
  dialogo(id ? `Entrega ${esc(m.id_cron || "")}` : "Nova entrega (marco do cronograma)", `
    <label>ID do cronograma (único)<input id="mcId" value="${esc(m.id_cron || "")}" placeholder="Digite o ID ou parte da descrição" oninput="preencherMarco();sugMarco()" onfocus="sugMarco()" onblur="setTimeout(fecharSugMarco,150)" onkeydown="teclaSugMarco(event)" autocomplete="off"></label>
    <div id="mcSug" class="mcs-sug" hidden></div>
    <label>Descrição no cronograma (vem do ID)<textarea id="mcDesc" rows="2" readonly style="background:var(--sc);resize:none;field-sizing:content;min-height:44px;white-space:pre-wrap">${esc(m.descricao_cron || "")}</textarea></label>
    <p id="mcAviso" class="mudo" style="margin:-4px 0 8px;font-size:13px"></p>
    <label>Disciplina (linha do quadro)<select id="mcDisc">${(() => { const atual = bloco != null && bloco >= 0 ? bloco : (id ? blocoMarco(m) : -1); return `<option value="">Escolha a disciplina</option>` + blocosMarco().map(o => `<option value="${o.i}" ${o.i === atual ? "selected" : ""}>${esc(o.nome)}</option>`).join(""); })()}</select></label>
    <label>Descrição da entrega<textarea id="mcEnt" rows="3" placeholder="Ex.: Estrutura do TR-01 liberada para a mecânica">${esc(m.entrega || "")}</textarea></label>
    <label>Semana de conclusão<select id="mcSem">${opcoesSemanaMarco(m.semana)}</select></label>
    <div style="font-size:13px;margin:8px 0 4px">Status</div>
    <div class="mc-st">${ST_MARCO.map(([k, t, c]) => `<label class="mc-op"><input type="radio" name="mcSt" value="${k}" ${m.status === k ? "checked" : ""}><i style="background:${c}"></i>${t}</label>`).join("")}</div>
    <label style="margin-top:10px">Justificativa do não cumprimento (nota)<textarea id="mcJust" rows="2" placeholder="Ex.: Falta de material na frente; guindaste em manutenção">${esc(m.justificativa || "")}</textarea></label>
    <div style="font-size:13px;margin:12px 0 4px">Cor do post-it</div>
    <div class="mc-cores">${CORES_POSTIT.map(([k, t, c]) => `<label class="mc-cor" title="${t}"><input type="radio" name="mcCor" value="${k}" ${(m.cor || "verde") === k ? "checked" : ""}><i style="background:${c}"></i></label>`).join("")}</div>`,
    [...(id ? [{ texto: "Excluir", classe: "perigo", acao: () => { excluirMarco(id); } }] : []), { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const idc = val("mcId").trim(); if (!idc) { aviso("Digite o ID do cronograma."); return false; }
      const a = linhasCronPorId().get(normItem(idc));
      if (!a) { aviso("Esse ID não está no cronograma importado. Confira o ID ou importe o cronograma atualizado."); return false; }
      const bi = val("mcDisc"); if (bi === "") { aviso("Escolha a disciplina do post-it."); return false; }
      gravarMarco({ id: m.id || novoId(), id_cron: a.id, descricao_cron: a.nome || "", disc: ordemBlocos()[+bi]?.nome || a.disc || "", entrega: val("mcEnt").trim(), semana: val("mcSem") || null,
        status: document.querySelector('input[name="mcSt"]:checked')?.value || "programada", cor: document.querySelector('input[name="mcCor"]:checked')?.value || "verde", justificativa: val("mcJust").trim(), atualizado_em: new Date().toISOString() }, "Entrega salva.");
    } }]);
  preencherMarco();
}
/**
 * Lista de sugestões do ID com a descrição inteira, quebrando a linha (pedido do MARLON, 01/12/2026: a lista do navegador
 * cortava a descrição). Procura pelo ID ou por todas as palavras da descrição.
 */
let _mcLin = [];
function sugMarco() {
  const el = document.getElementById("mcId"), box = document.getElementById("mcSug"); if (!el || !box) return;
  const q = normItem(el.value.trim()), ws = q.split(/\s+/).filter(Boolean);
  const l = _mcLin.filter(a => !ws.length || ws.every(w => normItem(a.id + " " + (a.nome || "")).includes(w))).slice(0, 80);
  if (!l.length || (l.length === 1 && normItem(l[0].id) === q)) return fecharSugMarco();
  box.innerHTML = l.map((a, i) => `<button type="button" class="mcs-it${i ? "" : " on"}" data-id="${esc(a.id)}" onmousedown="event.preventDefault();escolherSugMarco(this.dataset.id)"><b>${esc(a.id)}</b><span>${esc(a.nome || "")}</span></button>`).join("");
  const r = el.getBoundingClientRect(), dlg = el.closest("dialog")?.getBoundingClientRect();
  const alto = Math.max(160, Math.min(360, (dlg?.bottom || window.innerHeight) - r.bottom - 12));
  Object.assign(box.style, { left: r.left - (dlg?.left || 0) + "px", top: r.bottom - (dlg?.top || 0) + 2 + "px", width: r.width + "px", maxHeight: alto + "px" });
  box.hidden = false;
}
function fecharSugMarco() { const b = document.getElementById("mcSug"); if (b) b.hidden = true; }
function escolherSugMarco(id) { const el = document.getElementById("mcId"); el.value = id; fecharSugMarco(); preencherMarco(); }
function teclaSugMarco(e) {
  const box = document.getElementById("mcSug"); if (!box || box.hidden) return;
  const its = [...box.querySelectorAll(".mcs-it")], i = its.findIndex(x => x.classList.contains("on"));
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = (i + (e.key === "ArrowDown" ? 1 : -1) + its.length) % its.length; its.forEach((x, k) => x.classList.toggle("on", k === n)); its[n].scrollIntoView({ block: "nearest" }); }
  else if (e.key === "Enter" && i >= 0) { e.preventDefault(); escolherSugMarco(its[i].dataset.id); }
  else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fecharSugMarco(); }
}
/** Ao digitar o ID, a descrição da linha do cronograma aparece sozinha. */
function preencherMarco() {
  const el = document.getElementById("mcId"); if (!el) return;
  const a = linhasCronPorId().get(normItem(el.value.trim())), d = document.getElementById("mcDesc"), av = document.getElementById("mcAviso");
  d.value = a ? a.nome || "" : "";
  if (!CSS.supports?.("field-sizing", "content")) { d.style.height = "auto"; d.style.height = d.scrollHeight + 2 + "px"; } // quebra de linha: mostra a descrição inteira (pedido MARLON 01/12/2026)
  const sd = document.getElementById("mcDisc");   // disciplina ainda não escolhida: sugere a do cronograma
  if (sd && !sd.value && a) { const b = blocoMarco({ disc: a.disc, id_cron: a.id }); if (blocosMarco().some(o => o.i === b)) sd.value = String(b); }
  av.textContent = !el.value.trim() ? "Digite ou escolha o ID da linha do cronograma." : a ? [a.disc, a.fimLB != null ? `término LB ${dataCron(a.fimLB)}` : "", a.fim != null ? `tendência ${dataCron(a.fim)}` : ""].filter(Boolean).join(" • ") : "ID não encontrado no cronograma importado.";
  av.className = a || !el.value.trim() ? "mudo" : "erro";
}
async function gravarMarco(reg, msg) {
  // Banco sem uma coluna nova (cor 18/11, justificativa 01/12/2026): grava sem ela e avisa para rodar o SQL de novo.
  // Tira uma coluna por vez, quantas faltarem (antes só tirava uma e a outra fazia a gravação falhar).
  const NOVAS = { justificativa: "a justificativa", cor: "a cor do post-it" }, faltam = [];
  let dados = { ...reg }, { error } = await sb.from("marcos_entregas").upsert(dados);
  for (let i = 0; error && i < 3; i++) {
    const col = Object.keys(NOVAS).find(k => k in dados && new RegExp(`\\b${k}\\b`, "i").test(error.message || ""));
    if (!col) break;
    delete dados[col]; faltam.push(NOVAS[col]);
    ({ error } = await sb.from("marcos_entregas").upsert(dados));
  }
  if (!error && faltam.length) msg += ` ${faltam.join(" e ")} só ${faltam.length > 1 ? "ficam salvas" : "fica salva"} depois de rodar backend/supabase/informacoes-obra.sql de novo no Supabase.`.replace(/^ a/, " A");
  if (error) return aviso(/relation .*marcos_entregas|marcos_entregas.* does not exist|Could not find the table/i.test(error.message || "") ? "Falta criar a tabela no banco: rode backend/supabase/informacoes-obra.sql no SQL Editor do Supabase." : traduzir(error.message));
  estado.dados.marcos = [...marcosObra().filter(x => x.id !== reg.id), reg]; estado.dados.faltaMarcos = false;
  aviso(msg); desenhar();
}
async function excluirMarco(id) {
  const m = marcosObra().find(x => x.id === id); if (!m) return;
  if (!confirm(`Excluir a entrega ${m.id_cron}?`)) return;
  const { error } = await sb.from("marcos_entregas").delete().eq("id", id);
  if (error) return aviso(traduzir(error.message));
  estado.dados.marcos = marcosObra().filter(x => x.id !== id); aviso("Entrega excluída."); desenhar();
}
