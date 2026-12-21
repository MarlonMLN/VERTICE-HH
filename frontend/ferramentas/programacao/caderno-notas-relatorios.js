// ------------------------------------------------------------------ Caderno (páginas pintadas no tablet)
function telaCaderno() {
  const t = { titulo: "Caderno digital", sub: "Páginas dos projetos anotadas com caneta ou dedo no tablet" };
  return { ...t, html: abaPinturas(filtrar().paginas, estado.dados.urls), filtros: true };
}

// ------------------------------------------------------------------ Notas (anotações à mão por ativo)
function lerTinta(s) {
  const linhas = String(s || "").split("\n").filter(l => l.trim());
  if (!linhas.length) return [];
  if (!linhas.some(l => l.includes("\t"))) { // formato antigo: "cor|espessura|x,y;x,y" numa folha contínua
    return linhas.map(l => { const p = l.split("|"); if (p.length < 3) return null;
      const pts = p[2].split(";").map(v => v.split(",").map(Number)).filter(v => v.length >= 2 && !isNaN(v[0]) && !isNaN(v[1])).map(([x, y]) => [x, y * 210 / 297]);
      if (!pts.length) return null; const pg = Math.max(0, Math.floor(pts[0][1]));
      return { pagina: pg, tipo: "CANETA", cor: Number(p[0]), esp: Number(p[1]) || 0.004, texto: "", pts: pts.map(([x, y]) => [x, y - pg]) }; }).filter(Boolean);
  }
  return linhas.map(l => { const c = l.split("\t"); if (c.length < 8) return null;
    let texto = ""; try { texto = decodeURIComponent(c[6].replace(/\+/g, " ")); } catch (e) {}
    return { pagina: Number(c[1]) || 0, tipo: c[2], cor: Number(c[3]), esp: Number(c[4]) || 0.004, texto, pts: c[7].split(";").map(v => v.split(",").map(Number)).filter(v => v.length >= 2 && !isNaN(v[0])) };
  }).filter(Boolean);
}
const corArgb = c => { const n = Number(c) >>> 0; return ["#" + (n & 0xFFFFFF).toString(16).padStart(6, "0"), ((n >>> 24) & 255) / 255 || 1]; };
/** Desenha as anotações de uma página da nota (A4 em pé) como SVG. */
function svgNota(itens, pagina = 0, classe = "") {
  const W = 1000, H = 1414, X = v => v * W, Y = v => v * H;
  const corpo = itens.filter(a => a.pagina === pagina).map(a => {
    const [cor, alfa] = corArgb(a.cor), sw = Math.max(1, a.esp * W), p = a.pts; if (!p.length) return "";
    const mt = a.tipo === "MARCA_TEXTO", op = mt ? Math.min(alfa, 0.4) : alfa;
    const est = `stroke="${cor}" stroke-opacity="${op}" stroke-width="${mt ? sw * 3 : sw}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
    const [x1, y1] = p[0], [x2, y2] = p[p.length - 1];
    switch (a.tipo) {
      case "LINHA": return `<line x1="${X(x1)}" y1="${Y(y1)}" x2="${X(x2)}" y2="${Y(y2)}" ${est}/>`;
      case "SETA": { const ang = Math.atan2(Y(y2) - Y(y1), X(x2) - X(x1)), L = sw * 5;
        return `<path d="M${X(x1)} ${Y(y1)}L${X(x2)} ${Y(y2)}M${X(x2) - L * Math.cos(ang - 0.5)} ${Y(y2) - L * Math.sin(ang - 0.5)}L${X(x2)} ${Y(y2)}L${X(x2) - L * Math.cos(ang + 0.5)} ${Y(y2) - L * Math.sin(ang + 0.5)}" ${est}/>`; }
      case "RETANGULO": return `<rect x="${X(Math.min(x1, x2))}" y="${Y(Math.min(y1, y2))}" width="${Math.abs(X(x2) - X(x1))}" height="${Math.abs(Y(y2) - Y(y1))}" ${est}/>`;
      case "ELIPSE": return `<ellipse cx="${X((x1 + x2) / 2)}" cy="${Y((y1 + y2) / 2)}" rx="${Math.abs(X(x2) - X(x1)) / 2}" ry="${Math.abs(Y(y2) - Y(y1)) / 2}" ${est}/>`;
      case "REGIAO": return `<polygon points="${p.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ")}" fill="${cor}" fill-opacity="${Math.min(op, 0.35)}" stroke="none"/>`;
      case "TEXTO": return `<text x="${X(x1)}" y="${Y(y1)}" fill="${cor}" font-size="${Math.max(24, sw * 8)}" font-family="'IBM Plex Sans', Inter, sans-serif">${esc(a.texto)}</text>`;
      default: return `<polyline points="${p.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ")}" ${est}/>`;
    }
  }).join("");
  const pauta = Array.from({ length: 27 }, (_, i) => `<line x1="60" x2="940" y1="${120 + i * 48}" y2="${120 + i * 48}" stroke="#DADCE0" stroke-width="1.5"/>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="folha-nota ${classe}" role="img" aria-label="Nota manuscrita"><rect width="${W}" height="${H}" fill="#fff"/>${pauta}${corpo}</svg>`;
}
function telaNotas() {
  const t = { titulo: "Notas", sub: "Anotações à mão por ativo. Escolha um ativo para ver só as notas dele." };
  if (!tablets().length) return { ...t, html: semEspelho("As notas escritas à mão") };
  const notas = T("notas"), grupos = {};
  notas.forEach(n => { const k = String(n.ativo || "").trim().toUpperCase(); grupos[k] = grupos[k] || { nome: String(n.ativo || "").trim() || "Sem ativo", qtd: 0 }; grupos[k].qtd++; });
  const f = estado.notaAtivo ?? null;
  return { ...t, html: `<div class="barra-filtro"><select onchange="estado.notaAtivo=this.value===''?null:this.value;desenhar()"><option value="">Todos os ativos</option>
      ${Object.entries(grupos).sort((a, b) => a[1].nome.localeCompare(b[1].nome)).map(([k, g]) => `<option value="${esc(k)}" ${f === k ? "selected" : ""}>${esc(g.nome)} (${g.qtd})</option>`).join("")}</select>
      <input class="pesquisa" placeholder="Pesquisar ativo" value="${esc(estado.busca?.nota || "")}" oninput="buscar('nota', this, 'listaNotas')"></div><div id="lista">${listaNotas()}</div>` };
}
function notasVisiveis() {
  const f = estado.notaAtivo ?? null, q = busca("nota");
  return T("notas").filter(n => { const k = String(n.ativo || "").trim().toUpperCase(); return (f == null || k === f) && (!q || k.toLowerCase().includes(q)); }).sort((a, b) => b.updatedAt - a.updatedAt);
}
function listaNotas() {
  const l = notasVisiveis();
  if (!T("notas").length) return vazio("Nenhuma nota ainda", "As notas escritas com a caneta no tablet aparecem aqui.");
  if (!l.length) return vazio("Nenhuma nota", "Não há notas para este filtro.");
  // Miniaturas em grade, como as páginas do Caderno: a primeira página da nota em cima e os dados embaixo.
  return `<div class="mudo" style="margin:0 4px 8px">${l.length === 1 ? "1 nota" : l.length + " notas"}</div><div class="grade">${l.map(n => {
      const itens = lerTinta(n.tinta), pags = Math.max(1, ...itens.map(a => a.pagina + 1));
      return `<div class="cartao pag nota-c" role="button" tabindex="0" onclick="abrirNota('${n.id}')" onkeydown="if(event.key==='Enter')abrirNota('${n.id}')">
      <div class="mini-nota-c">${svgNota(itens)}</div>
      <div class="info"><b>${esc(String(n.ativo || "").trim() || "Sem ativo")}</b> <span class="etiqueta">${pags} pág.</span><br>
      <span class="mudo">${itens.length} marcação(ões)${n.autor ? " · " + esc(n.autor) : ""} · ${dataHoraMs(n.updatedAt)}</span></div></div>`; }).join("")}</div>`;
}
function abrirNota(id) {
  const n = T("notas").find(x => x.id === id); if (!n) return;
  const itens = lerTinta(n.tinta), pags = Math.max(1, ...itens.map(a => a.pagina + 1));
  leitura(String(n.ativo || "").trim() || "Sem ativo", `<div class="mudo" style="margin-bottom:8px">${dataHoraMs(n.updatedAt)}${n.autor ? " • " + esc(n.autor) : ""} • ${pags} página(s)</div>
    ${Array.from({ length: pags }, (_, i) => svgNota(itens, i, "grande")).join("")}<p class="mudo">Escrever e editar notas pela página web chega na próxima etapa.</p>`, true);
}

// ------------------------------------------------------------------ Relatórios fotográficos
function telaRelatorios() {
  const t = { titulo: "Relatórios fotográficos" };
  if (!tablets().length) return { ...t, html: semEspelho("Os relatórios fotográficos") };
  const st = estado.stRel || "";
  return { ...t, sub: `${T("relatorios").length} relatório(s)`, html: `<div class="barra-filtro"><input class="pesquisa" placeholder="Número, título, atividade, área, responsável…" value="${esc(estado.busca?.rel || "")}" oninput="buscar('rel', this, 'listaRelatorios')">
      <select onchange="estado.stRel=this.value;document.getElementById('lista').innerHTML=listaRelatorios()"><option value="">Situação: todas</option><option value="RASCUNHO" ${st === "RASCUNHO" ? "selected" : ""}>Rascunho</option><option value="FINALIZADO" ${st === "FINALIZADO" ? "selected" : ""}>Finalizado</option></select></div>
    <div id="lista">${listaRelatorios()}</div>` };
}
function relatoriosTablet() {
  const pj = mapa(T("projetos")), at = mapa(T("atividades")), en = mapa(Tdo("encarregados")), sp = mapa(Tdo("supervisores")), fotos = T("fotos");
  return T("relatorios").map(r => ({ ...r, projetoCodigo: pj[r.projetoId]?.codigo || "", atv: at[r.atividadeId], encarregadoNome: en[r.encarregadoId]?.nome || "", supervisorNome: sp[r.supervisorId]?.nome || "",
    fotos: fotos.filter(f => f.relatorioId === r.id).sort((a, b) => a.ordem - b.ordem) })).sort((a, b) => b.data - a.data || b.numero - a.numero);
}
function listaRelatorios() {
  const q = busca("rel"), st = estado.stRel || "";
  const l = relatoriosTablet().filter(r => (!st || r.status === st) && contem(q, String(r.numero).padStart(4, "0"), r.titulo, r.area, r.responsavel, r.projetoCodigo, codAtv(r.atv), r.atv?.descricao, r.encarregadoNome, r.supervisorNome));
  if (!l.length) return vazio("Nenhum relatório", T("relatorios").length ? "Não há relatórios para este filtro." : "Os relatórios criados no tablet aparecem aqui.");
  return `<div class="lista-cartoes">${l.map(r => `<button class="linha-cartao" onclick="abrirRelatorio('${r.id}')"><span class="num-rel">Nº ${String(r.numero).padStart(4, "0")}</span>
      <span class="lc-txt"><b>${esc(r.titulo || "(sem título)")}</b><small>${esc([fmtDia(r.data), r.projetoCodigo, r.atv && codAtv(r.atv), r.area, r.encarregadoNome].filter(Boolean).join("  •  "))}</small></span>
      <span class="mudo">${ICONES.relatorios.replace("<svg", '<svg class="ico-p"')} ${r.fotos.length}</span><span class="etiqueta ${r.status === "FINALIZADO" ? "ok" : ""}">${r.status === "FINALIZADO" ? "Finalizado" : "Rascunho"}</span></button>`).join("")}</div>`;
}
function abrirRelatorio(id) {
  const r = relatoriosTablet().find(x => x.id === id); if (!r) return;
  const campo = (t, v) => v ? `<div><div class="rotulo">${t}</div><div>${esc(v)}</div></div>` : "";
  leitura(`Nº ${String(r.numero).padStart(4, "0")} · ${r.titulo || "(sem título)"}`, `<div class="duas campos-rel">
      ${campo("Data", fmtDia(r.data))}${campo("Situação", r.status === "FINALIZADO" ? "Finalizado" : "Rascunho")}${campo("Projeto", r.projetoCodigo)}${campo("Contrato", r.contrato)}
      ${campo("Atividade", r.atv ? `${codAtv(r.atv)} · ${r.atv.descricao}` : "")}${campo("Disciplina", r.disciplina)}${campo("Área", r.area)}${campo("Responsável", r.responsavel)}
      ${campo("Encarregado", r.encarregadoNome)}${campo("Supervisor", r.supervisorNome)}</div>
    ${r.descricao ? `<div class="secao">Descrição</div><p>${esc(r.descricao)}</p>` : ""}${r.observacoes ? `<div class="secao">Observações</div><p>${esc(r.observacoes)}</p>` : ""}
    <div class="secao">Fotos (${r.fotos.length})</div>
    ${r.fotos.length ? r.fotos.map((f, i) => `<div class="rev-l"><b>${i + 1}.</b><span>${esc(f.legenda || "(sem legenda)")}${f.observacao ? `<br><span class="mudo">${esc(f.observacao)}</span>` : ""}</span><span class="mudo">${dataHoraMs(f.dataHora)}</span></div>`).join("") : `<p class="mudo">Sem fotos.</p>`}
    <p class="mudo" style="margin-top:12px">As imagens ficam no tablet; aqui aparecem as legendas. Ver as fotos e gerar o PDF pela web chega na próxima etapa.</p>`);
}
