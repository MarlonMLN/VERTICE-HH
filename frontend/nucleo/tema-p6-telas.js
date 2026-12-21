// ------------------------------------------------------------------ Telas no modelo P6 (só a conta admin, body.tema-p6)
// Pedido do MARLON (17/12/2026): Medição, Suprimentos › Solicitações de compra, Compromissos, Programação › Gráficos e
// Painel do Cronograma exatamente como nos modelos aprovados: lista/grade à esquerda, conteúdo no meio, resumo à direita
// e o painel de detalhes com abas embaixo. As outras contas continuam com as telas de antes.
const p6Ligado = () => document.body.classList.contains("tema-p6");
const p6Fx = (r, v, cls = "") => `<label>${r}</label><span class="p6-fx ${cls}" title="${esc(String(v ?? ""))}">${v === "" || v == null ? "—" : v}</span>`;
const p6Abas = (lista, atual, fn, direita = "") => `<div class="p6-det-abas">${lista.map(([k, t]) => `<button class="${k === atual ? "sel" : ""}" onclick="${fn}('${k}')">${t}</button>`).join("")}${direita ? `<span class="p6-det-linha">${direita}</span>` : ""}</div>`;
const p6DataHora = t => t ? `${dataBR(String(t).slice(0, 10))} ${String(new Date(t).toTimeString()).slice(0, 5)}` : "";
const p6Iso = s => /^\d{4}-\d{2}-\d{2}/.test(String(s || "")) ? String(s).slice(0, 10) : "";

// ================================================================== Suprimentos › Solicitações de compra
// Grade agrupada pela etapa (faixas azuis), linha selecionada em verde e a ficha da SC embaixo (Geral, Itens, De acordo,
// E-mails, Histórico). Dois cliques (ou "Abrir a SC") abrem a SC no modelo de sempre.
const GRUPOS_SC_P6 = ["Em elaboração", "Aguardando de acordo do fiscal", "No suprimentos", "Postadas no Fluig", "Em aprovação", "Com o comprador / compra", "Entregues"];
const scItensP6 = d => (d.abas || []).flatMap(a => a.itens || []).filter(i => i.desc);
function scDiasNaEtapa(d) {
  const h = d.hist || []; let t = null;
  for (let i = h.length - 1; i >= 0 && h[i].status === d.status; i--) t = h[i].em;
  t = t || d.envio_em || d.criado || d.data; const iso = p6Iso(t); if (!iso) return "";
  return Math.max(0, Math.round((new Date(hoje() + "T12:00:00") - new Date(iso + "T12:00:00")) / 864e5));
}
function scNecessidadeP6(d) { const l = scItensP6(d).map(i => p6Iso(i.prazo)).filter(Boolean).sort(); return l[0] || ""; }
function scDeAcordoP6(d) {
  const a = d.deacordo || {}, r = a.resposta;
  if (r) return r.ok ? `<span class="p6-ok">✓ ${dataBR(String(r.em || "").slice(0, 10)).slice(0, 5)}</span>` : `<span class="p6-ruim">✕ ${dataBR(String(r.em || "").slice(0, 10)).slice(0, 5)}</span>`;
  if (a.arquivo) return `<span class="p6-ok">✓ e-mail</span>`;
  return a.pedido_em ? "Pedido" : "—";
}
const scPontoP6 = st => `<i class="p6-ponto" style="background:${(SUP_COR[st] || ["#5F6B7A"])[0]}"></i>`;
function scSelP6(id) { estado.selScP6 = id; desenhar(); }
function scAbaP6(k) { estado.abaScP6 = k; desenhar(); }
function scAbasTopoP6() { return abasPagina([SUP_ABAS_MAPA[0], ["supsol", "Solicitações de compra"], ...SUP_ABAS_MAPA.slice(1)], estado.aba, "trocarAba"); }
function telaSupSolP6() {
  const f = estado.supS || {}, q = normItem(f.q || ""), ed = podeEditarFerr("suprimentos") && !ehSupEquipe(), vis = scVisaoAtual();
  const todas = supTipo("sc").filter(scEhDoc);
  const l = todas.filter(s => scNaVisao(s, vis) && (!f.disc || s.dados.discCod === f.disc) && (!f.st || s.dados.status === f.st))
    .filter(s => !q || normItem([s.dados.num, s.dados.descricao, s.dados.fluig, s.dados.solicitante, s.dados.comprador, ...scItensP6(s.dados).map(i => i.desc + " " + i.ref + " " + i.itemPq)].join(" ")).includes(q))
    .sort((a, b) => String(b.dados.num || "").localeCompare(String(a.dados.num || ""), "pt-BR", { numeric: true }));
  let sel = l.find(s => s.id === estado.selScP6) || l[0] || null; estado.selScP6 = sel?.id || null;
  const grupos = GRUPOS_SC_P6.map(n => [n, []]), mortas = [];
  l.forEach(s => supScMorta(s) ? mortas.push(s) : grupos[Math.min(grupos.length - 1, scEtapa(s.dados.status))][1].push(s));
  if (mortas.length) grupos.push(["Reprovadas / canceladas", mortas]);
  const linha = s => { const d = s.dados, dias = scDiasNaEtapa(d), n = scItensP6(d).length, nec = scNecessidadeP6(d);
    return `<tr class="${s.id === sel?.id ? "sel" : ""}" onclick="scSelP6('${esc(s.id)}')" ondblclick="abrirSc('${esc(s.id)}')">
      <td class="mono">${esc(d.num || "(sem número)")}</td><td class="p6-larga">${esc(d.descricao || "")}</td><td class="c">${esc(d.discCod || "")}</td><td>${esc(d.solicitante || "")}</td>
      <td class="c">${d.data ? dataBR(d.data) : ""}</td><td class="c ${nec && nec < hoje() && !scEntregue(s) ? "p6-ruim" : ""}">${nec ? dataBR(nec) : ""}</td>
      <td>${scPontoP6(d.status)}${esc(supRotuloStP6(d.status))}</td><td class="c">${scDeAcordoP6(d)}</td><td class="mono c">${esc(d.fluig || "")}</td><td class="n">${n}</td>
      <td class="n ${dias !== "" && dias > 3 && !scEntregue(s) ? "p6-ruim" : ""}">${dias}</td></tr>`; };
  const corpo = grupos.filter(g => g[1].length).map(([n, ss]) => `<tr class="p6-banda"><td colspan="11">▾ ${esc(n)} (${ss.length})</td></tr>${ss.map(linha).join("")}`).join("")
    || `<tr><td colspan="11" class="mudo">${vis === "todas" ? "Nenhuma solicitação ainda. Clique em ＋ Nova SC." : "Nenhuma SC nesta lista."}</td></tr>`;
  const alertas = typeof scAlertasDevidos === "function" ? scAlertasDevidos().length : 0;
  const opV = scVisoes().map(([k, t]) => `<option value="${k}" ${k === vis ? "selected" : ""}>${esc(t + scContaVisao(todas, k))}</option>`).join("");
  const opD = SC_DISC.map(([k, t]) => `<option value="${k}" ${f.disc === k ? "selected" : ""}>${esc(k + " · " + t)}</option>`).join("");
  const layout = `<div class="p6-layout"><span>Agrupar: <b>Etapa</b></span>
    <label>Filtro:<select onchange="scTrocarVisao(this.value)">${opV}</select></label>
    <label>Disciplina:<select onchange="supFiltro('supS','disc',this.value)"><option value="">Todas</option>${opD}</select></label>
    <label>Buscar:<input value="${esc(f.q || "")}" placeholder="Nº SC, descrição, Fluig, item" onchange="supFiltro('supS','q',this.value)"></label>
    ${alertas ? `<span class="p6-alerta">🔔 ${alertas} de acordo${alertas === 1 ? " chegou" : "s chegaram"} por e-mail</span>` : ""}<span class="espaco"></span><span>${l.length} SC(s)</span></div>`;
  const grade = `<div class="p6-tela-meio"><div class="p6-tela-lista"><table class="p6-grade"><thead><tr><th>SC</th><th class="p6-larga">Descrição / referência</th><th class="c">Disc.</th><th>Técnico</th><th class="c">Abertura</th><th class="c">Necessidade</th><th>Etapa</th><th class="c">De acordo<br>fiscal</th><th class="c">Nº SC<br>Fluig</th><th class="n">Itens</th><th class="n">Dias na<br>etapa</th></tr></thead><tbody>${corpo}</tbody></table></div></div>`;
  const acoes = (ed ? `<button class="primario" onclick="novaSc()">＋ Nova SC</button>` : "")
    + (sel && scPodeEmailFluig(sel, true) ? `<button class="p6-verde" onclick="dialogoScEmailFluig('${esc(sel.id)}')">✉️ Enviar e-mail 2ª etapa</button>` : "")
    + (sel ? `<button class="bt-sec" onclick="exportarSc('${esc(sel.id)}')">${ic("exportar")} Excel</button>` : "")
    + (ed ? `<button class="bt-sec" onclick="dialogoScCfg()">⚙ Configurações da SC</button><button class="bt-sec" onclick="dialogoScEmailCfg()">✉️ E-mail da SC</button>` : "");
  return { titulo: "Suprimentos — Solicitações de compra", sub: "fluxo técnico → supervisão → fiscal → comprador → Fluig → entregue", acoes,
    html: supAvisoBanco() + scAbasTopoP6() + `<div class="p6-tela">${layout}${grade}${sel ? fichaScP6(sel) : ""}</div>` };
}
const supRotuloStP6 = st => { const s = String(st || "SC EM ELABORAÇÃO").toLowerCase().replace(/\bsc\b/g, "SC"); return s.charAt(0).toUpperCase() + s.slice(1); };
function fichaScP6(s) {
  const d = s.dados, a = d.deacordo || {}, r = a.resposta, its = scItensP6(d), j = esc(s.id), aba = estado.abaScP6 || "geral";
  const abas = [["geral", "Geral"], ["itens", `Itens (${its.length})`], ["deacordo", "De acordo do fiscal"], ["emails", "E-mails"], ["hist", "Histórico"]];
  let corpo = "";
  if (aba === "itens") corpo = `<table class="p6-mini esq"><thead><tr><th>#</th><th>Descrição</th><th>Referência</th><th>Item PQ</th><th>Qtd.</th><th>Un.</th><th>Prazo</th></tr></thead><tbody>${its.map((i, k) =>
    `<tr><td>${k + 1}</td><td>${esc(i.desc)}</td><td>${esc(i.ref || "")}</td><td>${esc(i.itemPq || "")}</td><td>${esc(String(i.qtd ?? ""))}</td><td>${esc(i.un || "")}</td><td>${p6Iso(i.prazo) ? dataBR(p6Iso(i.prazo)) : esc(i.prazo || "")}</td></tr>`).join("") || `<tr><td colspan="7" class="mudo">Nenhum item.</td></tr>`}</tbody></table>`;
  else if (aba === "deacordo") corpo = `<div class="p6-det-txt">${scDeAcordoHtml(s) || `<p class="mudo">O de acordo do fiscal ainda não foi pedido.</p>`}</div>`;
  else if (aba === "emails") corpo = `<table class="p6-mini esq"><thead><tr><th>E-mail</th><th>Enviado em</th><th>Para</th><th>Situação</th></tr></thead><tbody>
    ${a.pedido_em ? `<tr><td>De acordo do fiscal</td><td>${p6DataHora(a.pedido_em)}</td><td>${esc(a.para || "")}</td><td>${r ? (r.ok ? "De acordo" : "Sem de acordo") : a.arquivo ? "E-mail anexado" : "Aguardando"}</td></tr>` : ""}
    ${d.fluig_email_em ? `<tr><td>Cadastro no Fluig (2ª etapa)</td><td>${p6DataHora(d.fluig_email_em)}</td><td>${esc(d.fluig_email_para || "")}</td><td>${d.fluig ? "Nº Fluig " + esc(d.fluig) : "Aguardando o nº"}</td></tr>` : ""}
    ${!a.pedido_em && !d.fluig_email_em ? `<tr><td colspan="4" class="mudo">Nenhum e-mail enviado por esta SC.</td></tr>` : ""}</tbody></table>`;
  else if (aba === "hist") corpo = `<table class="p6-mini esq"><thead><tr><th>Data</th><th>Status</th><th>O que aconteceu</th><th>Por</th></tr></thead><tbody>${(d.hist || []).slice().reverse().map(h =>
    `<tr><td>${p6DataHora(h.em)}</td><td>${esc(supRotuloStP6(h.status))}</td><td>${esc(h.txt || "")}</td><td>${esc(h.por || "")}</td></tr>`).join("") || `<tr><td colspan="4" class="mudo">Sem histórico.</td></tr>`}</tbody></table>`;
  else {
    const i0 = its[0] || {}, qtd = its.length === 1 ? `${esc(String(i0.qtd ?? ""))} ${esc(i0.un || "")}` : `${its.length} itens`;
    const bts = [`<button onclick="abrirSc('${j}')">Abrir a SC…</button>`,
      scPodeEditar(s) ? `<button onclick="abrirSc('${j}', true)">Editar a SC…</button>` : "",
      scBotaoProximo(s, ""), scPodeDestinar(s) ? `<button onclick="scDestinar(['${j}'])">Destinar comprador…</button>` : "",
      scPodeAtualizar(s) ? `<button onclick="dialogoScCompra('${j}')">Atualizar a compra…</button>` : "",
      scPodeEntregar(s) ? `<button onclick="dialogoScEntregue('${j}')">Material chegou…</button>` : "",
      scPodeEncerrar(s) ? `<button onclick="scEncerrar('${j}')">Encerrar a SC</button>` : "",
      scPodeEditar(s) && !scNoFluxo(s) ? `<button class="perigo" onclick="excluirSup('${j}')">Excluir</button>` : ""].filter(Boolean).join("");
    corpo = `<fieldset><legend>Solicitação</legend><div class="p6-form">${p6Fx("SC", esc(d.num || ""))}${p6Fx("Descrição / referência", esc(d.descricao || ""))}${p6Fx("Item PQ", esc(i0.itemPq || ""))}${p6Fx("Quantidade", qtd, "n")}${p6Fx("Necessidade", scNecessidadeP6(d) ? dataBR(scNecessidadeP6(d)) : "")}</div></fieldset>
      <fieldset><legend>De acordo do fiscal</legend><div class="p6-form">${p6Fx("Pedido a", esc(a.para || ""))}${p6Fx("Enviado em", p6DataHora(a.pedido_em))}${p6Fx("Resposta", r ? (r.ok ? "✓ De acordo — " : "✕ Sem de acordo — ") + p6DataHora(r.em) : a.arquivo ? "✓ E-mail anexado" : "")}${p6Fx("Observação", esc(r?.obs || ""))}</div></fieldset>
      <fieldset><legend>Compra</legend><div class="p6-form">${p6Fx("Comprador", esc(d.comprador || ""))}${p6Fx("Nº SC Fluig", esc(d.fluig || ""))}${p6Fx("Status", esc(supRotuloStP6(d.status)))}${p6Fx("Previsão", d.previsao ? dataBR(d.previsao) : "")}</div></fieldset>
      <fieldset><legend>Ações</legend><div class="p6-ops bts">${bts}</div></fieldset>`;
  }
  return `<div class="p6-det">${p6Abas(abas, aba, "scAbaP6", `SC ${esc(d.num || "")} · ${esc(d.descricao || "")}`)}<div class="p6-det-corpo">${corpo}</div></div>`;
}

// ================================================================== Compromissos
// Abas Semana | Mês | Lista; à esquerda o mês pequeno, os tipos (séries) e os lembretes; no meio a semana por hora;
// embaixo os detalhes do compromisso clicado (Detalhes, Participantes, Recorrência).
const CP_HORAS_P6 = [7, 18];
function cpSelP6(id, data) { estado.cpSelP6 = { id, data }; estado.cpDia = data; desenhar(); }
function cpAbaP6(k) { estado.abaCpP6 = k; desenhar(); }
function cpTipoP6(nome, on) { const s = estado.cpOcultosP6 || (estado.cpOcultosP6 = new Set()); on ? s.delete(nome) : s.add(nome); desenhar(); }
function cpIrDiaP6(iso) { estado.cpRef = iso; estado.cpDia = iso; desenhar(); }
const cpVisiveisP6 = l => { const s = estado.cpOcultosP6; return s?.size ? l.filter(o => !s.has(o.c.dados.tipo || "Outro")) : l; };
function cpMiniMesP6() {
  const r = cpRef(), prim = r.slice(0, 8) + "01", ini = segundaDe(prim), seg = segundaDe(r), h = hoje(), d = cpDia();
  let cel = ""; for (let i = 0; i < 42; i++) { const x = addDias(ini, i), fora = x.slice(0, 7) !== r.slice(0, 7);
    cel += `<button class="${fora ? "fora" : ""} ${x >= seg && x <= addDias(seg, 6) && cpVisao() === "semana" ? "sem" : ""} ${x === h ? "hoje" : ""} ${x === d ? "sel" : ""}" onclick="cpIrDiaP6('${x}')">${Number(x.slice(8))}</button>`; }
  const mes = new Date(prim + "T12:00:00"); const nome = CP_MESES[mes.getMonth()];
  return `<div class="p6-cp-mini"><div class="p6-cp-mini-cab"><button onclick="cpNavegar(-1)" title="Anterior">‹</button><b>${nome.charAt(0).toUpperCase() + nome.slice(1)} ${mes.getFullYear()}</b><button onclick="cpNavegar(1)" title="Próximo">›</button></div>
    <div class="p6-cp-mini-dias">${["S", "T", "Q", "Q", "S", "S", "D"].map(x => `<span>${x}</span>`).join("")}${cel}</div></div>`;
}
function cpLadoP6() {
  const oc = estado.cpOcultosP6 || new Set(), h = hoje(), agora = new Date(), min = agora.getHours() * 60 + agora.getMinutes();
  const prox = cpOcorrencias(h, addDias(h, 1)).filter(o => o.data > h || (cpMin(o.c.dados.fim) ?? (cpMin(o.c.dados.ini) ?? 0) + 60) > min).slice(0, 3);
  return `<div class="p6-cp-lado">${cpMiniMesP6()}
    <b class="p6-cp-tit">Tipos</b>${CP_TIPOS.map(t => `<label class="p6-cp-tipo"><input type="checkbox" style="accent-color:${t.cor}" ${oc.has(t.nome) ? "" : "checked"} onchange="cpTipoP6('${esc(t.nome)}',this.checked)"> ${esc(t.nome)}</label>`).join("")}
    <b class="p6-cp-tit">Lembretes</b>${prox.length ? prox.map(o => `<div class="p6-cp-lemb" onclick="cpSelP6('${esc(o.c.id)}','${o.data}')">⏰ ${esc(o.c.dados.titulo || "")}<small>${o.data === h ? "Hoje" : "Amanhã"} · ${esc(cpHora(o.c.dados) || "dia todo")}</small>${o.c.dados.link ? cpBotaoTeams(o.c.dados, true) : ""}</div>`).join("") : `<p class="mudo">Nada para hoje.</p>`}</div>`;
}
function cpSemanaP6() {
  const s = segundaDe(cpRef()), oc = cpVisiveisP6(cpOcorrencias(s, addDias(s, 6))), h = hoje(), sel = estado.cpSelP6 || {};
  const [h0, h1] = CP_HORAS_P6, alt = 56, ini = Math.min(h0, ...oc.filter(o => cpMin(o.c.dados.ini) != null).map(o => Math.floor(cpMin(o.c.dados.ini) / 60)));
  const fim = Math.max(h1, ...oc.filter(o => cpMin(o.c.dados.fim ?? o.c.dados.ini) != null).map(o => Math.ceil((cpMin(o.c.dados.fim) ?? cpMin(o.c.dados.ini) + 60) / 60)));
  const horas = []; for (let x = ini; x < fim; x++) horas.push(x);
  let cab = `<div class="p6-cp-hcab"></div>`, cols = "";
  for (let i = 0; i < 7; i++) {
    const x = addDias(s, i), l = oc.filter(o => o.data === x), todo = l.filter(o => o.c.dados.diaTodo || cpMin(o.c.dados.ini) == null);
    cab += `<div class="p6-cp-dcab ${x === h ? "hoje" : ""}" ${cpPodeCriar() ? `ondblclick="editarCompromisso('','${x}')"` : ""}>${CP_DIAS[i].toUpperCase()} ${dataBR(x).slice(0, 5)}${todo.map(o => `<button class="p6-cp-todo ${sel.id === o.c.id && sel.data === x ? "sel" : ""}" style="--c:${cpCorSerie(o.c) || cpCorTipo(o.c.dados.tipo)}" onclick="cpSelP6('${esc(o.c.id)}','${x}')">${esc(o.c.dados.titulo || "")}</button>`).join("")}</div>`;
    const evs = l.filter(o => !todo.includes(o)).map(o => { const d = o.c.dados, a = cpMin(d.ini), b = Math.max(a + 30, cpMin(d.fim) ?? a + 60), cor = cpCorSerie(o.c) || cpCorTipo(d.tipo);
      return `<button class="p6-cp-ev ${sel.id === o.c.id && sel.data === x ? "sel" : ""} ${cpAgora(o)}" style="top:${(a - ini * 60) / 60 * alt}px;height:${Math.max(24, (b - a) / 60 * alt - 3)}px;--c:${cor}" onclick="cpSelP6('${esc(o.c.id)}','${x}')" oncontextmenu="cpMenuCor(event,'${esc(o.c.id)}')" title="${esc(cpHora(d) + " " + (d.titulo || ""))}">
        <b>${esc(d.titulo || "(sem título)")}</b><small>${esc(d.ini || "")}${d.local ? " · " + esc(d.local) : d.link && cpEhTeams(d.link) ? " · Teams" : ""}</small></button>`; }).join("");
    const agora = x === h ? (() => { const n = new Date(), m = n.getHours() * 60 + n.getMinutes(); return m >= ini * 60 && m <= fim * 60 ? `<i class="p6-cp-agora" style="top:${(m - ini * 60) / 60 * alt}px"></i>` : ""; })() : "";
    cols += `<div class="p6-cp-col ${x === h ? "hoje" : ""} ${i > 4 ? "fds" : ""}" style="height:${horas.length * alt}px" ${cpPodeCriar() ? `ondblclick="if(event.target===this)editarCompromisso('','${x}')"` : ""}>${evs}${agora}</div>`;
  }
  const regua = `<div class="p6-cp-regua">${horas.map(x => `<span style="height:${alt}px">${String(x).padStart(2, "0")}:00</span>`).join("")}</div>`;
  return `<div class="p6-cp-semana"><div class="p6-cp-cabs">${cab}</div><div class="p6-cp-corpo" style="--hh:${alt}px">${regua}${cols}</div></div>`;
}
function detalheCpP6() {
  const s = estado.cpSelP6, c = s && cpItem(s.id); if (!c) return "";
  const d = c.dados, j = esc(c.id), aba = estado.abaCpP6 || "det", data = s.data || d.data;
  const dia = `${["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"][cpDiaSemana(data)]}, ${dataBR(data)}`;
  const lemb = cpLembreteMin(d) < 0 ? "Sem lembrete" : CP_LEMBRETES.find(([m]) => m === cpLembreteMin(d))?.[1] || "";
  let corpo;
  if (aba === "part") corpo = `<table class="p6-mini esq"><thead><tr><th>#</th><th>Participante</th></tr></thead><tbody>${String(d.part || "").split(/[,;\n]/).map(x => x.trim()).filter(Boolean).map((x, k) => `<tr><td>${k + 1}</td><td>${esc(x)}</td></tr>`).join("") || `<tr><td colspan="2" class="mudo">Nenhum participante informado.</td></tr>`}</tbody></table>`;
  else if (aba === "rec") corpo = `<fieldset class="larga"><legend>Recorrência</legend><div class="p6-form">${p6Fx("Repete", d.rep ? esc(cpTextoRegra(d)) : "Não repete")}${p6Fx("Começou em", dataBR(d.data))}</div></fieldset>`;
  else corpo = `<fieldset><legend>Compromisso</legend><div class="p6-form">${p6Fx("Título", esc(d.titulo || ""))}${p6Fx("Data", `${dia} · ${esc(cpHora(d) || "sem horário")}`)}${p6Fx("Local", esc(d.local || ""))}${p6Fx("Tipo", `${cpPonto(d.tipo)}${esc(d.tipo || "Outro")}`)}${d.desc ? p6Fx("Descrição", esc(d.desc)) : ""}</div></fieldset>
    <fieldset><legend>Lembrete</legend><div class="p6-form">${p6Fx("Avisar", esc(lemb))}${p6Fx("Cor da série", cpCorSerie(c) ? `<i class="p6-ponto" style="background:${cpCorSerie(c)}"></i>${esc(cpCorSerie(c))}` : "Cor do tipo")}${p6Fx("Criado por", esc(d.criado_por || ""))}</div></fieldset>
    <fieldset><legend>Link</legend><div class="p6-form">${p6Fx("Reunião", d.link ? `<a href="${esc(d.link)}" target="_blank" rel="noopener noreferrer">${esc(d.link)}</a>` : "")}</div>${d.link ? `<div class="p6-det-bt">${cpBotaoTeams(d)}</div>` : ""}</fieldset>
    <fieldset><legend>Ações</legend><div class="p6-ops bts">${cpPodeEditar(c) ? `<button onclick="editarCompromisso('${j}')">Editar…</button>` : ""}${d.link ? `<button onclick="cpCopiar('${j}')">Copiar link</button>` : ""}
      <button onclick="baixarIcsCp('${j}','${data}')">Adicionar ao meu calendário</button>${cpPodeEditar(c) && d.rep ? `<button onclick="excluirOcorrenciaCp('${j}','${data}')">Tirar só este dia</button>` : ""}${cpPodeEditar(c) ? `<button class="perigo" onclick="excluirCompromisso('${j}')">Excluir</button>` : ""}</div></fieldset>`;
  return `<div class="p6-det">${p6Abas([["det", "Detalhes"], ["part", "Participantes"], ["rec", "Recorrência"]], aba, "cpAbaP6", `${esc(d.titulo || "")} · ${CP_DIAS[cpDiaSemana(data)].toUpperCase()} ${dataBR(data).slice(0, 5)} · ${esc(cpHora(d) || "")}`)}<div class="p6-det-corpo">${corpo}</div></div>`;
}
function telaCompromissosP6() {
  const v = cpVisao(), f = estado.cpF || {}, s = segundaDe(cpRef());
  if (!estado.cpSelP6) { const o = cpVisiveisP6(cpOcorrencias(v === "semana" ? s : hoje(), addDias(v === "semana" ? s : hoje(), 6))).find(o => o.data >= hoje()) || null; if (o) estado.cpSelP6 = { id: o.c.id, data: o.data }; }
  const abas = abasPagina([["semana", "Semana"], ["mes", "Mês"], ["lista", "Lista"]], v, "cpTrocarVisao");
  const layout = `<div class="p6-layout"><span>Agenda: <b>${esc(estado.perfil?.nome || "")}</b></span>
    <label>Mostrar:<select onchange="cpFiltro('tipo',this.value)"><option value="">Todos os tipos</option>${CP_TIPOS.map(t => `<option ${f.tipo === t.nome ? "selected" : ""}>${t.nome}</option>`).join("")}</select></label>
    <label><input type="checkbox" ${f.meus ? "checked" : ""} onchange="cpFiltro('meus',this.checked)"> Só os meus</label>
    <label>Lembretes:<select onchange="cpModoLembrete(this.value)">${[["meus", "Dos meus compromissos"], ["todos", "De todos"], ["nao", "Desligados"]].map(([k, t]) => `<option value="${k}" ${cpModoLembrete() === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <label>Buscar:<input value="${esc(f.q || "")}" onchange="cpFiltro('q',this.value)" placeholder="Título, local, participante"></label><span class="espaco"></span><span>Fuso: <b>Brasília</b></span></div>`;
  const meio = v === "semana" ? cpSemanaP6() : v === "lista" ? `<div class="p6-cp-outra">${cpListaTela()}</div>` : `<div class="p6-cp-outra">${cpMes()}</div>`;
  const tit = v === "semana" ? `semana de ${dataBR(s).slice(0, 5)} a ${dataBR(addDias(s, 6))}` : cpTituloPeriodo();
  return { titulo: "Compromissos", sub: esc(tit.replace(/<[^>]+>/g, "")),
    acoes: (cpPodeCriar() ? `<button class="primario" onclick="editarCompromisso('', cpDia())">＋ Novo compromisso</button>` : "") + `<button class="p6-verde" onclick="cpNavegar(0)">${ic("relogio")} Hoje</button>`
      + `<button class="bt-sec" onclick="cpNavegar(-1)" title="Anterior">‹</button><button class="bt-sec" onclick="cpNavegar(1)" title="Próximo">›</button>`,
    html: cpAvisoBanco() + abas + `<div class="p6-tela">${layout}<div class="p6-tela-meio">${cpLadoP6()}<div class="p6-cp-area">${meio}</div></div>${detalheCpP6()}</div>` };
}

// ================================================================== Programação › Gráficos
// Tabela por disciplina (PPC, IPC e farol) à esquerda e os gráficos em 2 × 2 à direita, ocupando a tela toda
// (clicar na linha da disciplina filtra tudo). Sem painel inferior (MARLON, 21/12/2026).
function grafDiscP6(d) { estado.dashDisc = d; desenhar(); }
// Marcos do cronograma × término contratual (MARLON, 21/12/2026, no modelo da planilha dele "MARCOS DO CRONOGRAMA ×
// TÉRMINO CONTRATUAL"), abaixo da tabela das disciplinas: os marcos do cronograma do 6WLA (atividades de duração zero),
// pela TENDÊNCIA do cronograma: data prevista (tendência), data da LB, dias até o marco (corridos, a partir de hoje) e a
// folga para o término contratual (contratual − prevista, dias corridos). Última linha: o término contratual, que o
// administrador digita ali mesmo (config_obra, chave "terminoContratual", vale a gravação mais nova; sem SQL novo).
// Segue o filtro de Disciplina da tela.
const CHAVE_TERM_CONTR = "terminoContratual";
function terminoContratual() {
  const l = (estado.dados?.cfgObra || []).filter(x => x.chave === CHAVE_TERM_CONTR);
  const r = l.reduce((m, x) => !m || String(x.atualizado_em || "") >= String(m.atualizado_em || "") ? x : m, null);
  return r?.dados?.data || "";
}
async function gravarTerminoContratual(iso) {
  if (!ehGerente()) return aviso("Só o administrador altera o término contratual.");
  const reg = { id: CHAVE_TERM_CONTR + ":" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), chave: CHAVE_TERM_CONTR, dados: { data: iso || "" }, atualizado_em: new Date().toISOString() };
  const { error } = await sb.from("config_obra").insert(reg);
  if (error) return aviso(/config_obra|does not exist|schema cache/i.test(error.message || "") ? "Falta atualizar o banco: rode o arquivo config-obra.sql no SQL Editor do Supabase e depois o multi-empresa.sql de novo." : traduzir(error.message));
  (estado.dados.cfgObra = estado.dados.cfgObra || []).push(reg); desenhar();
}
function tabelaMarcosP6(D) {
  const tit = `<div class="p6-esc-tit">Marcos do cronograma × término contratual</div>`;
  let C; try { C = typeof dadosCron === "function" ? dadosCron() : null; } catch (e) { C = null; }
  if (!C || !C.crons.length) return `<div class="p6-esc">${tit}<p class="mudo">Nenhum cronograma importado no 6WLA. Importe no Lookahead para ver os marcos aqui.</p></div>`;
  const fD = normItem(D || "");
  const casaD = a => !fD || (a.disc && (normItem(a.disc) === fD || normItem(a.disc).includes(fD) || fD.includes(normItem(a.disc))));
  const ehMarco = a => a.marco === true || (tdIni(a) != null && tdIni(a) === tdFim(a)) || (a.iniLB != null && a.iniLB === a.fimLB);
  const marcos = C.linhas.filter(a => !a.res && tdFim(a) != null && casaD(a) && ehMarco(a)).sort((x, y) => tdFim(x) - tdFim(y) || String(x.nome).localeCompare(String(y.nome), "pt-BR"));
  const h = hojeDia(), ctIso = terminoContratual(), ct = ctIso ? diaDe(ctIso) : null;
  const sn = v => `${v > 0 ? "+" : ""}${v}`;
  const corpo = marcos.map(a => { const prev = tdFim(a), folga = ct == null ? null : ct - prev;
    return `<tr><td title="${esc(a.nome || "")}${a.id ? " · " + esc(a.id) : ""}">${esc(a.nome || a.id || "(sem nome)")}</td><td class="c"><b>${dataCron(prev)}</b></td>
      <td class="c">${a.fimLB != null ? dataCron(a.fimLB) : `<span class="mudo">não informada</span>`}</td><td class="n">${prev - h}</td>
      <td class="n ${folga == null ? "" : folga < 0 ? "baixo" : "p6-ok"}">${folga == null ? "—" : sn(folga)}</td></tr>`; }).join("");
  const dataCt = ehGerente() ? `<input type="date" class="p6-esc-data" value="${esc(ctIso)}" onchange="gravarTerminoContratual(this.value)" title="Término contratual (só o administrador altera)">` : ctIso ? dataBR(ctIso) : "não informado";
  const rodape = `<tr class="p6-esc-ct"><td>TÉRMINO CONTRATUAL</td><td class="c">${dataCt}</td><td></td><td class="n">${ct == null ? "" : ct - h}</td><td></td></tr>`;
  return `<div class="p6-esc">${tit}<div class="p6-esc-sub mudo">${marcos.length} marco(s) pela tendência do cronograma · ${esc(C.crons[0]?.dados?.arquivo || "")} · dias corridos a partir de hoje</div>
    <table class="p6-grade p6-esc-tab"><thead><tr><th>Marco</th><th class="c" title="Término pela tendência do cronograma">Data prevista</th><th class="c">Data LB</th><th class="n" title="Dias corridos de hoje até a data prevista">Dias p/ marco</th><th class="n" title="Término contratual − data prevista, em dias corridos">Folga × contrato</th></tr></thead>
      <tbody>${corpo || `<tr><td colspan="5" class="mudo">O cronograma não tem marcos${fD ? " nessa disciplina" : ""}.</td></tr>`}${rodape}</tbody></table></div>`;
}
function telaGraficosP6() {
  const t = { titulo: "Programação — Gráficos", sub: "Curvas S, PPC/IPC e Paretos" };
  const p = programacaoAtual(); if (!p) return { ...t, html: abasProgramacao("d_graficos") + semProgramacao() };
  if (estado.dia == null || estado.diaSemana !== p.id) { estado.dia = diaPadrao(p); estado.diaSemana = p.id; }
  const todas = filtrarLinhas(p), ativ = todas.filter(l => l.t === "a"), dias = diasValidos(p, null), meta = metaPPC();
  const nomeD = s => String(s || "").trim().toUpperCase() || "SEM DISCIPLINA", pos = d => { const i = casaBloco(d); return i < 0 ? 999 : i; };
  const discs = [...new Set(ativ.map(a => nomeD(a.disciplina)))].sort((a, b) => pos(a) - pos(b) || a.localeCompare(b, "pt-BR"));
  if (estado.dashDisc && !discs.includes(estado.dashDisc.toUpperCase())) estado.dashDisc = "";
  const D = (estado.dashDisc || "").toUpperCase(), linhas = linhasDaDisciplina(todas, estado.dashDisc);
  const farol = ind => !isFinite(ind.ppc) ? "" : `<i class="p6-farol" style="background:${ind.ppc >= meta - 1e-9 ? "#1E8E3E" : ind.ppc >= meta - 0.1 ? "#F2B705" : "#D93025"}"></i>`;
  const lin = (rot, l, cls, k) => { const ind = indicadores(l, dias, SEMANA_TODA);
    return `<tr class="${cls}" ${k != null ? `onclick="grafDiscP6('${esc(k)}')"` : ""}><td>${esc(rot)}</td><td class="n">${dec2(ind.prog)}</td><td class="n">${dec2(ind.real)}</td><td class="n">${isFinite(ind.ppc) ? pct(ind.ppc) : "—"}</td><td class="n">${isFinite(ind.ipc) ? num(ind.ipc, 2) : "—"}</td><td class="c">${farol(ind)}</td></tr>`; };
  const tab = `<table class="p6-grade"><thead><tr><th>Disciplina</th><th class="n">Prog.</th><th class="n">Real</th><th class="n">PPC</th><th class="n">IPC</th><th class="c">Farol</th></tr></thead><tbody>
    ${lin(`TOTAL DA OBRA — ${String(p.semana || "").replace(/^Sem_?/i, "S")}`, ativ, "p6-banda p6-clica" + (!D ? " p6-banda-sel" : ""), "")}
    ${discs.map(d => lin(tituloDisc(d), ativ.filter(a => nomeD(a.disciplina) === d), d === D ? "sel" : "", d)).join("")}</tbody></table>`;
  const caixa = (h) => `<div class="p6-graf">${h}</div>`;
  const graf = `<div class="p6-grafs">${caixa(curvasS(p, linhas, "geral"))}${caixa(cartaoHistorico(p))}${caixa(cartaoOfensores(p))}${caixa(cartaoParetoPendencias(p))}</div>`;
  const opS = programacoes().map(x => `<option value="${x.id}" ${x.id === p.id ? "selected" : ""}>${esc(rotuloSemana(x))}</option>`).join("");
  const layout = `<div class="p6-layout"><label>Semana:<select onchange="trocarSemana(this.value)">${opS}</select></label>
    <label>Disciplina:<select onchange="grafDiscP6(this.value)"><option value="">Todas</option>${discs.map(d => `<option value="${esc(d)}" ${d === D ? "selected" : ""}>${esc(tituloDisc(d))}</option>`).join("")}</select></label>
    <span>Meta do PPC: <b>${pct(meta)}</b></span><span>Casas decimais: <b>2</b></span></div>`;
  return { ...t, acoes: `${botaoApresProg()}<button class="bt-sec" onclick="pdfDashboard()">${ic("pdf")} Exportar PDF</button>`,
    html: abasProgramacao("d_graficos") + `<div class="p6-tela">${layout}<div class="p6-tela-meio"><div class="p6-tela-lista p6-graf-tab">${tab}${tabelaMarcosP6(D)}</div>${graf}</div></div>` };
}

// ================================================================== Painel do Cronograma
// Indicadores em texto e a curva S à esquerda; à direita as disciplinas (Prev. LB, Real, Desvio, Atraso) e a curva de
// quantidades; embaixo a tabela mensal, a situação por disciplina e onde está o atraso.
function cronAbaP6(k) { estado.abaCronP6 = k; desenhar(); }
const fimDoMesCron = d => { const x = new Date(d * 864e5); return Math.floor(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0) / 864e5); };
const MES_CURTO_P6 = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
function tabelaMensalCronP6(c) {
  const ini = c.i0, fim = Math.max(c.fimLB, c.fimTd || 0), meses = [];
  for (let d = fimDoMesCron(ini), g = 0; g < 120; g++) { meses.push(d); if (d >= fim) break; d = fimDoMesCron(d + 1); }
  const v = (f, d) => { try { return Math.max(0, Math.min(100, f(d))); } catch (e) { return null; } };
  const rot = d => { const x = new Date(d * 864e5); return MES_CURTO_P6[x.getUTCMonth()] + (x.getUTCMonth() === 0 || d === meses[0] ? "/" + String(x.getUTCFullYear()).slice(2) : ""); };
  const prevA = meses.map(d => v(c.fLB, d)), realA = meses.map(d => d - 31 >= c.h ? null : c.fReal ? v(c.fReal, Math.min(d, c.h)) : d >= c.h ? c.real : null);
  const mensal = a => a.map((x, i) => x == null ? null : x - (i ? a[i - 1] ?? 0 : 0));
  const cel = (x, cls = "") => `<td class="n ${cls}">${x == null ? "" : num(x, 2)}</td>`;
  const ln = (rot, a, f = x => "") => `<tr><td>${rot}</td>${a.map(x => cel(x, f(x))).join("")}</tr>`;
  const desv = meses.map((d, i) => realA[i] == null || prevA[i] == null ? null : realA[i] - prevA[i]);
  return `<table class="p6-mini"><thead><tr><th style="text-align:left">Mês</th>${meses.map(d => `<th>${rot(d)}</th>`).join("")}</tr></thead><tbody>
    ${ln("Prev. mensal", mensal(prevA))}${ln("Prev. acum.", prevA)}${c.fReal ? ln("Real mensal", mensal(realA)) : ""}${ln("<b>Real acum.</b>", realA)}${ln("Desvio", desv, x => x < 0 ? "baixo" : x > 0 ? "p6-ok" : "")}</tbody></table>`;
}
function telaCronPainelP6() {
  const t = { titulo: "Painel do Cronograma", sub: "Curva S em homem-hora (LB5) e quantidades por disciplina" };
  const D = dadosCron(), h = D.h;
  const filtros = `<div class="p6-layout">${D.filtrosIn || ""}</div>`;
  if (!D.crons.length) return { ...t, html: filtros + D.vazio };
  const c = calcPainelCron(D.tarefas, h);
  if (!c) return { ...t, html: filtros + vazio("Sem datas", "O cronograma não tem datas de linha de base para montar o painel.") };
  CRON_PAINEL_ULT = { atvs: D.tarefas, h };
  const dpp = c.real - c.prevLB, du = diasUteisCron(c.fimLB, c.fimTd);
  const k = (rot, v, cls = "") => `<div class="p6-kpi ${cls}"><span>${rot}</span><b>${v}</b></div>`;
  const kpis = `<div class="p6-kpis">${k("Previsto LB", num(c.prevLB, 2) + "%")}${k("Realizado", num(c.real, 2) + "%")}${k("Desvio", pp(dpp, 2) + " p.p.", dpp < -0.5 ? "ruim" : "bom")}
    ${c.curva ? k("HH realizado", num(c.curva.totR, 2) + " h") : ""}${k("SPI", num(c.idp, 2), c.idp < 0.995 ? "ruim" : "bom")}${k("Término previsto", dataCron(c.fimTd), du > 0 ? "ruim" : "")}${k("Críticas atrasadas", String(c.critAtr.length), c.critAtr.length ? "ruim" : "")}</div>`;
  const fonte = c.curva ? `<b>planilha ${esc(c.curva.arquivo || "")}</b> · status ${dataCron(c.h)}` : `<b>estimada pelas atividades</b> (importe a curva para ficar igual ao MS Project)`;
  const info = `<span>Curva: <b>${c.curva ? "HH acumulado · LB" : "% acumulado"}</b></span><span>Fonte: ${fonte}</span>`;
  const layout = `<div class="p6-layout">${info}${D.filtrosIn || ""}</div>`;
  const pac = c.pacotes.slice().sort((a, b) => casaBloco(a.disc) - casaBloco(b.disc) || a.nome.localeCompare(b.nome));
  const dsel = estado.cronDisc ? normItem(estado.cronDisc) : "";
  const tab = `<table class="p6-grade"><thead><tr><th>Disciplina</th><th class="n">Prev. LB</th><th class="n">Real</th><th class="n">Desvio</th><th class="n">Atraso<br>(d.u.)</th></tr></thead><tbody>
    <tr class="p6-banda"><td>TOTAL DA OBRA</td><td class="n">${num(c.prevLB, 2)}%</td><td class="n">${num(c.real, 2)}%</td><td class="n">${num(dpp, 2)}</td><td class="n">${Math.max(0, ...pac.map(p => p.atrDU))}</td></tr>
    ${pac.map(p => `<tr class="${dsel && normItem(p.disc) === dsel ? "sel" : ""}"><td>${esc(p.nome)}</td><td class="n">${num(p.prev, 2)}%</td><td class="n">${num(p.real, 2)}%</td><td class="n ${p.real - p.prev < 0 ? "p6-ruim" : "p6-ok"}">${num(p.real - p.prev, 2)}</td><td class="n ${p.atrDU > 0 ? "p6-ruim" : ""}">${p.atrDU}</td></tr>`).join("")}</tbody></table>`;
  const aba = estado.abaCronP6 || "mensal";
  const corpo = aba === "quant" ? cartaoQuantidadesCron(c.h) : aba === "disc" ? cartaoMck("Situação das atividades por disciplina", "% do nº de atividades", mckSituacao(c)) : aba === "atraso" ? cartaoAtrasoCron(c) : tabelaMensalCronP6(c);
  const det = `<div class="p6-det">${p6Abas([["mensal", "Tabela mensal"], ["quant", "Curva de quantidades"], ["disc", "Por disciplina"], ["atraso", "Onde está o atraso"]], aba, "cronAbaP6")}<div class="p6-det-corpo p6-det-livre">${corpo}</div></div>`;
  const acoes = (ehGerente() ? `<button class="bt-sec" onclick="importarCurvaCron()">${ic("importar")} Importar curva</button>` : "") + `<button class="bt-sec" onclick="pdfPainelCron()">${ic("pdf")} Exportar PDF</button>`;
  return { ...t, acoes, html: `<div class="p6-tela">${layout}<div class="p6-tela-meio"><div class="p6-cron-esq">${kpis}<div class="p6-cron-curva">${svgCurvaCron(c)}</div></div>
    <div class="p6-cron-dir"><div class="p6-tela-lista">${tab}</div><div class="p6-cron-quant">${cartaoAtrasoCron(c)}</div></div></div>${det}</div>` };
}

// ================================================================== Medição › Desenhos
// Pastas e desenhos numa grade à esquerda, o desenho selecionado no meio (com as marcações) e as ferramentas Pintar,
// Marcar, Balão, Cotar e Borracha, o resumo das marcações à direita e as cotas/comentários do desenho embaixo.
const MED_FERR_P6 = [["caneta", "✎ Pintar"], ["marca", "◯ Marcar"], ["bolha", "💬 Balão"], ["cota", "↔ Cotar"], ["borracha", "⌫ Borracha"]];
const MED_TIPO_NOME_P6 = { caneta: "Pintura (caneta)", marca: "Marca-texto", pintura: "Pintura de área", linha: "Linha", seta: "Seta", ret: "Retângulo", elipse: "Círculo", nuvem: "Nuvem de revisão", texto: "Texto", bolha: "Balão", cota: "Cota" };
const medPrevP6 = new Map(); // id|alterado -> { url, W, H }
function medSelP6(id) { estado.medSelP6 = id; desenhar(); }
function medAbaP6(k) { estado.abaMedP6 = k; desenhar(); }
async function medFerrP6(id, k) { await abrirMedicao(id); if (MV.pode) mvFerr(k); }
const medMarcasP6 = r => Object.entries(r.dados.marcas || {}).flatMap(([pg, l]) => (l || []).map(s => ({ pg: Number(pg), s })));
async function medPreviaP6() {
  const box = document.getElementById("p6MedPrev"); if (!box) return;
  const r = medReg(box.dataset.id); if (!r) return;
  const ch = r.id + "|" + (r.atualizado_em || "") + "|" + (r.dados.nMarcas || 0);
  let pv = medPrevP6.get(ch);
  if (!pv) {
    try {
      const url = await urlMed(r); if (!url) throw new Error("Arquivo não encontrado no servidor.");
      const c = document.createElement("canvas"); let W, H;
      if (medEhPdf(r.dados)) { const lib = await carregarPdfJs(), doc = await lib.getDocument({ url }).promise, pg = await doc.getPage(1), vp = pg.getViewport({ scale: 1 });
        W = vp.width; H = vp.height; const s = Math.min(2, 1800 / Math.max(W, H)); c.width = Math.round(W * s); c.height = Math.round(H * s);
        const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: ctx, viewport: pg.getViewport({ scale: s }) }).promise; try { doc.destroy(); } catch (e) {} }
      else { const im = await new Promise((ok, erro) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => erro(new Error("Não foi possível abrir a imagem.")); i.src = url; });
        W = im.naturalWidth; H = im.naturalHeight; const s = Math.min(1, 1800 / Math.max(W, H)); c.width = Math.round(W * s); c.height = Math.round(H * s); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); }
      pv = { url: c.toDataURL("image/jpeg", 0.85), W, H }; medPrevP6.set(ch, pv);
    } catch (e) { const b = document.getElementById("p6MedPrev"); if (b && b.dataset.id === r.id) b.innerHTML = `<p class="mudo">${esc(e.message || String(e))}</p>`; return; }
  }
  const b = document.getElementById("p6MedPrev"); if (!b || b.dataset.id !== r.id) return;
  const formas = (r.dados.marcas?.[1] || []).map(s => { try { return mvForma(s, true); } catch (e) { return ""; } }).join("");
  b.innerHTML = `<div class="p6-med-folha" style="aspect-ratio:${pv.W}/${pv.H}" ondblclick="abrirMedicao('${esc(r.id)}')" title="Dois cliques para abrir e marcar"><img src="${pv.url}" alt=""><svg viewBox="0 0 ${pv.W} ${pv.H}" xmlns="http://www.w3.org/2000/svg">${formas}</svg></div>`;
}
function telaMedDesP6() {
  const q = normItem(estado.medBusca || ""), pastas = medPastas(), des = medDesenhos().filter(a => !q || normItem([a.dados.nome, medReg(a.dados.pasta)?.dados.nome].join(" ")).includes(q));
  const porNome = (a, b) => String(a.dados.nome).localeCompare(String(b.dados.nome), "pt-BR", { numeric: true });
  let sel = des.find(a => a.id === estado.medSelP6) || des.slice().sort(porNome)[0] || null; estado.medSelP6 = sel?.id || null;
  const linhaD = (a, nv) => `<tr class="${a.id === sel?.id ? "sel" : ""}" onclick="medSelP6('${esc(a.id)}')" ondblclick="abrirMedicao('${esc(a.id)}')"><td style="padding-left:${12 + nv * 14}px">${medEhPdf(a.dados) ? "📄" : "🖼️"} ${esc(a.dados.nome || "")}</td><td class="n">${a.dados.paginas || ""}</td><td class="n">${a.dados.nMarcas || 0}</td></tr>`;
  const arv = (pai, nv) => pastas.filter(p => (p.dados.pai || "") === pai).map(p => {
    const sub = medDescendentes(p.id), n = des.filter(a => sub.has(a.dados.pasta)), m = n.reduce((t, a) => t + (a.dados.nMarcas || 0), 0);
    if (q && !n.length) return "";
    return `<tr class="p6-banda p6-nv${Math.min(nv, 3)}" ondragover="event.preventDefault()" ondrop="medSoltar(event,'${esc(p.id)}')"><td style="padding-left:${6 + nv * 14}px">▾ ${esc(p.dados.nome)}</td><td class="n">${n.length}</td><td class="n">${m}</td></tr>`
      + des.filter(a => a.dados.pasta === p.id).sort(porNome).map(a => linhaD(a, nv + 1)).join("") + arv(p.id, nv + 1); }).join("");
  const soltos = des.filter(a => !a.dados.pasta || !medReg(a.dados.pasta)).sort(porNome);
  const tab = `<table class="p6-grade"><thead><tr><th>Pasta / desenho</th><th class="n">Págs.</th><th class="n">Marc.</th></tr></thead><tbody>${arv("", 0)}
    ${soltos.length ? `<tr class="p6-banda"><td>▾ Sem pasta</td><td class="n">${soltos.length}</td><td></td></tr>${soltos.map(a => linhaD(a, 1)).join("")}` : ""}
    ${!des.length ? `<tr><td colspan="3" class="mudo">Nenhum desenho ainda. Clique em ＋ Adicionar PDF ou arraste os PDFs para cá.</td></tr>` : ""}</tbody></table>`;
  const d = sel?.dados, ij = sel ? esc(sel.id) : "", pode = sel && medPode(sel);
  const meio = sel ? `<div class="p6-med-vis"><div class="p6-med-cab"><b>${esc(d.nome || "")}</b><span>· ${d.paginas || 1} pág.</span><span class="espaco"></span>
      ${MED_FERR_P6.map(([k, t]) => `<button class="${k === "caneta" ? "sel" : ""}" ${pode ? "" : "disabled"} onclick="medFerrP6('${ij}','${k}')">${t}</button>`).join("")}<button onclick="abrirMedicao('${ij}')">Abrir ↗</button></div>
      <div class="p6-med-area" id="p6MedPrev" data-id="${ij}"><p class="mudo">Carregando o desenho…</p></div></div>`
    : `<div class="p6-med-vis"><div class="p6-med-cab"><b>Nenhum desenho selecionado</b></div><div class="p6-med-area"></div></div>`;
  const ms = sel ? medMarcasP6(sel) : [], porTipo = {}, porCor = {};
  ms.forEach(({ s }) => { porTipo[s.t] = (porTipo[s.t] || 0) + 1; const c = String(s.cor || "").toUpperCase(); if (c) porCor[c] = (porCor[c] || 0) + 1; });
  const lado = `<div class="p6-med-lado"><div class="p6-med-lado-cab">Medição do desenho</div><div class="p6-med-lado-corpo">
    ${Object.entries(porCor).sort((a, b) => b[1] - a[1]).map(([c, n]) => `<div class="p6-med-l"><i style="background:${esc(c)}"></i><span>${esc(c)}</span><b>${n}</b></div>`).join("") || `<p class="mudo">Nenhuma marcação ainda.</p>`}
    <hr>${Object.keys(MED_TIPO_NOME_P6).filter(k => porTipo[k]).map(k => `<div class="p6-med-l"><span>${MED_TIPO_NOME_P6[k]}</span><b>${porTipo[k]}</b></div>`).join("")}
    <div class="p6-med-l"><span>Total de marcações</span><b>${ms.length}</b></div><div class="p6-med-l"><span>Páginas</span><b>${d?.paginas || 0}</b></div>
    <hr><b class="p6-cp-tit">Cores da pintura</b><div class="p6-med-cores">${MV_CORES.map(c => `<i style="background:${c}" title="${c}"></i>`).join("")}</div></div></div>`;
  const aba = estado.abaMedP6 || "itens", lista = sel ? medLinhasLista().filter(x => x.r.id === sel.id) : [];
  const filtro = aba === "baloes" ? lista.filter(x => x.s.t === "bolha") : aba === "cotas" ? lista.filter(x => x.s.t === "cota") : lista;
  const corpo = aba === "arq" ? (sel ? `<fieldset><legend>Arquivo</legend><div class="p6-form">${p6Fx("Desenho", esc(d.nome || ""))}${p6Fx("Pasta", esc(medNomePasta(d.pasta) || "(sem pasta)"))}${p6Fx("Técnico", esc(nomeDe(medDono(sel))))}${p6Fx("Tamanho", d.tam ? medTam(d.tam) : "")}</div></fieldset>
      <fieldset><legend>Datas</legend><div class="p6-form">${p6Fx("Anexado", d.em ? dataBR(String(d.em).slice(0, 10)) + (d.por ? " · " + esc(d.por) : "") : "")}${p6Fx("Alterado", sel.atualizado_em ? dataBR(String(sel.atualizado_em).slice(0, 10)) : "")}</div></fieldset>
      <fieldset><legend>Ações</legend><div class="p6-ops bts"><button onclick="abrirMedicao('${ij}')">Abrir e marcar…</button><button onclick="baixarMedOriginal('${ij}')">Baixar o original</button>
        ${pode ? `<button onclick="dialogoMedDesenho('${ij}')">Renomear / mudar de pasta…</button><button class="perigo" onclick="excluirMedDesenho('${ij}')">Excluir</button>` : ""}</div></fieldset>` : "")
    : `<table class="p6-mini esq"><thead><tr><th>Pág.</th><th>Tipo</th><th>Medida / comentário</th><th>Por</th><th>Data</th><th></th></tr></thead><tbody>${filtro.map(x =>
      `<tr><td>${x.pg}</td><td><i class="p6-ponto" style="background:${esc(x.s.cor || "#E53935")}"></i>${MED_TIPOS_LISTA[x.s.t]}</td><td>${x.s.t === "cota" ? `<b>${esc(x.s.txt || "—")}</b>` : esc(x.s.txt || "")}</td><td>${esc(x.s.por || "")}</td><td>${x.s.em ? dataBR(String(x.s.em).slice(0, 10)) : ""}</td>
        <td><button class="link" onclick="abrirMedicao('${ij}',${x.pg},'${esc(x.s.id)}')">Ver no desenho</button></td></tr>`).join("") || `<tr><td colspan="6" class="mudo">Nada marcado neste desenho.</td></tr>`}</tbody></table>`;
  const nB = lista.filter(x => x.s.t === "bolha").length, nC = lista.filter(x => x.s.t === "cota").length;
  const det = sel ? `<div class="p6-det">${p6Abas([["itens", "Itens medidos"], ["baloes", `Balões (${nB})`], ["cotas", `Cotas (${nC})`], ["arq", "Arquivo"]], aba, "medAbaP6", esc(d.nome || ""))}<div class="p6-det-corpo p6-det-livre">${corpo}</div></div>` : "";
  const pAtual = estado.medPasta && medReg(estado.medPasta);
  const layout = `<div class="p6-layout"><span>Pasta: <b>${esc(sel ? medNomePasta(d.pasta) || "(sem pasta)" : "—")}</b></span><span>Desenhos: <b>${des.length}</b></span>${medTopoTec()}
    <label>Buscar:<input value="${esc(estado.medBusca || "")}" placeholder="Nome do desenho, pasta" onchange="estado.medBusca=this.value;desenhar()"></label><span class="espaco"></span><span>Dois cliques no desenho abrem o visor de marcação</span></div>`;
  setTimeout(medPreviaP6, 0);
  return { titulo: "Medição", sub: "desenhos em PDF por pasta para pintar, marcar, comentar e cotar",
    acoes: `<button class="primario" onclick="anexarMedDesenhos(estado.medSelP6 && medReg(estado.medSelP6)?.dados.pasta || '')">＋ Adicionar PDF</button><button class="bt-sec" onclick="dialogoMedPasta()">＋ Nova pasta</button>`
      + (sel && pode && d.pasta ? `<button class="bt-sec" onclick="dialogoMedPasta('${esc(d.pasta)}')">Renomear pasta</button>` : "") + `<button class="bt-sec" onclick="exportarMedLista()">${ic("exportar")} Lista de medição (Excel)</button>`,
    html: medAvisoBanco() + `<div class="p6-tela" ondragover="event.preventDefault()" ondrop="medSoltar(event, estado.medSelP6 && medReg(estado.medSelP6)?.dados.pasta || '')">${layout}<div class="p6-tela-meio"><div class="p6-tela-lista p6-med-arv">${tab}</div>${meio}${lado}</div>${det}</div>` };
}

// ================================================================== Ligação: no tema P6 estas telas trocam pelas de cima
(function () {
  const troca = (k, nova) => { const velha = TELAS[k]; if (!velha) return; TELAS[k] = function () { return p6Ligado() ? nova() : velha.apply(this, arguments); }; };
  troca("supsol", () => estado.scAberta ? telaSupSol() : telaSupSolP6());
  troca("cpcal", telaCompromissosP6);
  troca("cronpainel", telaCronPainelP6);
  troca("meddes", telaMedDesP6);
  // Abas de Suprimentos no P6: Solicitações de compra entra como 2ª aba, junto do Mapa (como no modelo).
  ["supmapa", "supcompras", "supoin", "suprec", "supnf", "suppq"].forEach(k => { const velha = TELAS[k]; if (!velha) return;
    TELAS[k] = function () { const t = velha.apply(this, arguments); return p6Ligado() && t?.html ? { ...t, html: t.html.replace(/<nav class="abas-pagina"[\s\S]*?<\/nav>/, scAbasTopoP6()) } : t; }; });
  const dashSemP6 = telaDashboard;
  telaDashboard = function () { return p6Ligado() && !document.body.classList.contains("apresentando") && dashAba() === "graficos" ? telaGraficosP6() : dashSemP6.apply(this, arguments); };
  // No P6, clicar num compromisso da semana seleciona (detalhes embaixo); fora da tela continua abrindo a janela.
  const cpAbrirSemP6 = cpAbrir;
  cpAbrir = function (id, data) { if (p6Ligado() && estado.aba === "cpcal" && !document.getElementById("dlg")?.open) return cpSelP6(id, data || cpItem(id)?.dados.data); return cpAbrirSemP6.apply(this, arguments); };
})();

// ================================================================== Cronograma › painel de informações embaixo do Gantt
// Pedido do MARLON (17/12/2026, modelo aprovado): clicar numa atividade do Gantt mostra embaixo, em abas, Geral, Status,
// Predecessoras, Sucessoras, Recursos (HH), Notas e Plano de ação. Tipo/lag das ligações não vêm da planilha: não aparecem.
const ABAS_CRON_P6 = [["geral", "Geral"], ["status", "Status"], ["pred", "Predecessoras"], ["suc", "Sucessoras"], ["hh", "Recursos (HH)"], ["notas", "Notas"], ["acao", "Plano de ação"]];
function abaCronP6(k) { estado.abaCronP6 = k; localStorage.setItem("vertice_p6_det", "1"); painelCronP6(); ajustarGrades(); }
function selCronP6(id) { estado.selCronP6 = id; painelCronP6(); ajustarGrades(); }
function painelCronP6() {
  document.getElementById("detCronP6")?.remove();
  const g = document.querySelector("#conteudo .g6"); if (!g || !p6Ligado() || estado.aba !== "cronograma") return;
  const rows = [...g.querySelectorAll(".g6-corpo .g6-l[data-cid]")].filter(r => r.dataset.cid); if (!rows.length) return;
  let D; try { D = dadosCron(); } catch (e) { return; }
  const porId = new Map(D.linhas.map(a => [String(a.id ?? ""), a]));
  let id = estado.selCronP6;
  if (!id || !rows.some(r => r.dataset.cid === id)) id = estado.selCronP6 = (rows.find(r => !porId.get(r.dataset.cid)?.res) || rows[0]).dataset.cid;
  rows.forEach(r => r.classList.toggle("p6-sel", r.dataset.cid === id));
  const a = porId.get(id); if (!a) return;
  const fechado = localStorage.getItem("vertice_p6_det") === "0", aba = estado.abaCronP6 || "geral", h = D.h;
  const av = a.res ? null : avaliarCron(a, h), crit = !a.res && ehCritCron(a, av);
  const cab = `<div class="p6-det-abas">${ABAS_CRON_P6.map(([k, t]) => `<button class="${k === aba && !fechado ? "sel" : ""}" onclick="abaCronP6('${k}')">${t}</button>`).join("")}`
    + `<span class="p6-det-linha">${esc([a.id, a.nome].filter(Boolean).join(" · "))}</span>`
    + `<button class="p6-det-rec" title="${fechado ? "Mostrar" : "Recolher"} o painel de detalhes" onclick="localStorage.setItem('vertice_p6_det','${fechado ? 1 : 0}');painelCronP6();ajustarGrades()">${fechado ? "▴" : "▾"}</button></div>`;
  const d = document.createElement("div"); d.id = "detCronP6"; d.className = "p6-det p6-det-cron" + (fechado ? " fechado" : "");
  const dt = v => v == null ? "" : dataCron(v), pct = v => v == null || v === "" ? "" : dec2(Number(v)) + "%", hh = v => v == null || v === "" ? "" : dec2(Number(v));
  const fs = (t, html, cls = "") => `<fieldset class="${cls}"><legend>${t}</legend><div class="p6-form">${html}</div></fieldset>`;
  const desv = a.fim != null && a.fimLB != null ? a.fim - a.fimLB : null;
  const ligTab = (lista, vazioTxt) => lista.length ? `<fieldset class="larga"><legend>${aba === "pred" ? "Predecessoras" : "Sucessoras"}</legend><table class="p6-mini esq"><thead><tr><th>ID</th><th>Atividade</th><th>Início</th><th>Término</th><th>% concl.</th><th>Crítica</th></tr></thead><tbody>${lista.map(x => {
      const c = !x.res && ehCritCron(x, avaliarCron(x, h));
      return `<tr class="p6-lnk" onclick="selCronP6(${esc(JSON.stringify(String(x.id ?? "")))})"><td>${esc(x.id ?? "")}</td><td>${esc(x.nome || "")}</td><td>${dt(x.ini ?? x.iniLB)}</td><td>${dt(x.fim ?? x.fimLB)}</td><td>${pct(x.pct)}</td><td class="${c ? "p6-ruim" : ""}">${c ? "Sim" : "Não"}</td></tr>`; }).join("")}</tbody></table></fieldset>`
    : `<span class="p6-vazio">${vazioTxt}</span>`;
  let corpo = "";
  if (!fechado) {
    if (aba === "geral") {
      const pais = (a._pais || []).map(j => D.linhas[j]?.nome).filter(Boolean);
      corpo = fs("Atividade", p6Fx("ID", esc(a.id ?? "")) + p6Fx("EDT / WBS", esc(a.wbs || "")) + p6Fx("Nome", esc(a.nome || "")) + p6Fx("Disciplina", esc(a.disc || "")) + p6Fx("Ativo / TAG", esc(a.ativo || "")), "larga")
        + fs("Responsável", p6Fx("Responsável", esc(a.resp || "")) + p6Fx("Prioridade", esc(a.prio || "")) + p6Fx("Resumo", esc(pais[pais.length - 1] || "")) + p6Fx("Tipo", a.res ? "Resumo (EAP)" : a.ini != null && a.ini === a.fim ? "Marco" : "Tarefa"))
        + fs("Datas", p6Fx("Início", dt(a.ini)) + p6Fx("Término", dt(a.fim)) + p6Fx("Início LB", dt(a.iniLB)) + p6Fx("Término LB", dt(a.fimLB)));
    } else if (aba === "status") {
      corpo = fs("Status", p6Fx("Status", esc(a.status || "")) + p6Fx("% trabalho concluído", pct(a.pct)) + p6Fx("% físico", pct(a.pctF)) + p6Fx("Folga total", a.folga == null ? "" : diasTxt(a.folga), a.folga != null && a.folga < 0 ? "p6-ruim" : "") + p6Fx("Crítica", crit ? "Sim" : "Não", crit ? "p6-ruim" : ""))
        + fs("Linha de base", p6Fx("Início LB", dt(a.iniLB)) + p6Fx("Término LB", dt(a.fimLB)) + p6Fx("Desvio término", desv == null ? "" : (desv > 0 ? "+" : "") + diasTxt(desv), desv > 0 ? "p6-ruim" : "") + p6Fx("Situação", av ? SEV[av.sev].t : a.res ? "" : (a.pct ?? 0) >= 100 ? "Concluída" : "No prazo"));
    } else if (aba === "pred") {
      corpo = ligTab((a.pred || []).map(p => porId.get(String(p))).filter(Boolean), "Esta atividade não tem predecessoras no cronograma importado.");
    } else if (aba === "suc") {
      corpo = ligTab(D.linhas.filter(x => (x.pred || []).some(p => String(p) === id)), "Nenhuma atividade depende desta no cronograma importado.");
    } else if (aba === "hh") {
      const real = a.trab != null && a.trabR != null ? a.trab - a.trabR : null;
      corpo = fs("Homem-hora", p6Fx("HH linha de base", hh(a.trabLB)) + p6Fx("HH total", hh(a.trab)) + p6Fx("HH realizado", hh(real)) + p6Fx("HH restante", hh(a.trabR)));
    } else if (aba === "notas") {
      const obs = (() => { try { return wlaItem("c:" + id)?.dados?.obs || ""; } catch (e) { return ""; } })();
      corpo = `<fieldset class="larga"><legend>Observação da análise de restrições (6WLA)</legend><div class="p6-det-txt">${obs ? esc(obs).replace(/\n/g, "<br>") : `<span class="p6-vazio">Sem observação. Ela é escrita no checklist da atividade no Lookahead.</span>`}</div></fieldset>`;
    } else if (aba === "acao") {
      const acs = cronAcoes().filter(x => String(x.dados?.id_ativ ?? "") === id), hj = hoje(), pode = podeAcaoCron();
      const st = x => x.concluida ? ["Concluída", "p6-ok"] : (x.reprog || x.quando) && (x.reprog || x.quando) < hj ? ["Atrasada", "p6-ruim"] : ["No prazo", ""];
      corpo = `<fieldset class="larga"><legend>Plano de ação</legend>${acs.length ? `<table class="p6-mini esq"><thead><tr><th>#</th><th>Ação</th><th>Causa</th><th>Quem</th><th>Prazo</th><th>Status</th></tr></thead><tbody>${acs.map((x, k) => {
          const d0 = x.dados || {}, [t, c] = st(d0);
          return `<tr class="p6-lnk" ${pode ? `onclick="dialogoCronAcao(${esc(JSON.stringify(x.id))})"` : ""}><td>${k + 1}</td><td>${esc(d0.oque || "")}</td><td>${esc(d0.causa || "")}</td><td>${esc(d0.quem || "")}</td><td>${d0.reprog || d0.quando ? dataBR(d0.reprog || d0.quando) : ""}</td><td class="${c}">${t}</td></tr>`; }).join("")}</tbody></table>` : `<span class="p6-vazio">Nenhuma ação para esta atividade.</span>`}
        ${pode && !a.res ? `<div class="p6-det-bt"><button onclick="dialogoCronAcao(null, ${esc(JSON.stringify(id))})">+ Nova ação</button></div>` : ""}</fieldset>`;
    }
  }
  d.innerHTML = cab + (fechado ? "" : `<div class="p6-det-corpo">${corpo}</div>`);
  const box = g.closest(".cartao") || g; box.after(d);
}
document.addEventListener("click", e => {
  if (!p6Ligado()) return;
  const r = e.target.closest?.("#conteudo .g6-corpo .g6-l[data-cid]"); if (!r || !r.dataset.cid || e.target.closest("button, a, input, select")) return;
  if (r.dataset.cid !== estado.selCronP6) selCronP6(r.dataset.cid);
});
(function () {
  const desenharSemCronP6 = desenhar;
  desenhar = function () { const x = desenharSemCronP6.apply(this, arguments); try { if (p6Ligado() && estado.aba === "cronograma") { painelCronP6(); ajustarGrades(); } } catch (e) { console.warn(e); } return x; };
})();
