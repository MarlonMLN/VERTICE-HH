// ------------------------------------------------------------------ Programação de materiais (pedido do MARLON, 07/12/2026)
// Modelo: PROG-EQUIP-PCT01-SEM50-UNIFICADO (planilha do planejamento). Uma linha por item: ITEM, PLANEJADOR, SAÍDA, ENTREGA,
// RESPONSÁVEL, DISCIPLINA, AVANÇO, P, R, um retângulo por dia (SEG–SEX) e OBSERVAÇÃO. No retângulo do dia digita-se o que vai
// sair (PROG.); embaixo fica o REAL., e clicar nele abre a caixa para dar o avanço (entregue, parcial, não entregue).
// P = dias programados, R = dias entregues, AVANÇO = soma do % de cada dia programado ÷ P.
// Tabela mat_prog (backend/supabase/programacao-materiais.sql): um registro por item, com a semana (segunda-feira).
try { PERM_TABELAS.mat_prog = ["materiais", 3]; } catch (e) {}

const MAT_DIAS = ["SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA"];
const MAT_CAMPOS = [["planejador", "PLANEJADOR"], ["saida", "SAÍDA"], ["entrega", "ENTREGA"], ["responsavel", "RESPONSÁVEL"], ["disciplina", "DISCIPLINA"]];

/** Apresentador: só altera os itens das disciplinas da conta dele (os outros ele só vê). Item sem disciplina é de todos. */
const matMeu = r => !ehApresentador() || !r?.dados?.disciplina || discNaLista(r.dados.disciplina, minhasDiscs());
const matPodeEditar = () => nivelFerr("materiais") >= 4;
const matPodeAvanco = () => nivelFerr("materiais") >= 3;
/**
 * Uma programação de materiais por semana, igual à Programação das atividades (pedido do MARLON, 13/12/2026): o técnico só
 * monta (cria itens, descrição/PROG. do dia, ordem, excluir) em semanas FUTURAS; na vigente e nas passadas ele só lança o
 * REAL., as pendências e as observações. O administrador continua livre.
 */
const matPodeMontar = sem => matPodeEditar() && !semanaFechadaTec(sem);
function matSemana() {
  if (!estado.matSem) estado.matSem = segundaDe(new Date().toISOString().slice(0, 10));
  return estado.matSem;
}
const matItens = sem => (estado.dados?.matProg || []).filter(x => x.semana === sem)
  .sort((a, b) => (Number(a.dados?.ordem) || 0) - (Number(b.dados?.ordem) || 0) || String(a.id).localeCompare(String(b.id)));
const matDia = (r, k) => (r.dados.dias || [])[k] || {};
/**
 * Dia do item (modelo desenhado pelo MARLON, 07/12/2026): DESCRIÇÃO no retângulo e, embaixo, PROG. e REAL. (quantidades).
 * Tudo se edita pela caixa que abre ao clicar na célula. % do dia = REAL. ÷ PROG. (PROG. vazio com descrição = 1).
 */
const matTemDia = d => String(d.p || "").trim() !== "" || Number(d.qp) > 0;
const matProgDia = d => Number(d.qp) > 0 ? Number(d.qp) : (matTemDia(d) ? 1 : 0);
function matPctDia(d) {
  if (!matTemDia(d)) return null;
  if (d.qr != null && d.qr !== "") return Math.max(0, Number(d.qr) || 0) / matProgDia(d);
  if (d.r != null && d.r !== "") return (Number(d.r) || 0) / 100; // avanço gravado na 1ª versão (em %)
  return null;
}
/**
 * P (dias programados), R (dias entregues) e avanço (média do % dos dias programados).
 * Saldo passado para outro dia (dias[k].de) NÃO conta como dia programado novo; ele só entra no
 * "c/ atraso" (avAtraso) do dia de origem: (REAL. do dia + REAL. do saldo) ÷ PROG. do dia.
 */
function matConta(r) {
  let p = 0, rr = 0, soma = 0, somaAt = 0, temAt = false;
  for (let k = 0; k < MAT_DIAS.length; k++) {
    const d = matDia(r, k); if (!matTemDia(d) || d.de) continue;
    const x = matPctDia(d); p++; soma += Math.min(1, x || 0); if (x != null && x >= 1) rr++;
    let xa = x || 0;
    if (d.sai) { temAt = true; const dd = matDestino(d.sai); if (dd && dd.qr != null && dd.qr !== "") xa = ((Number(d.qr) || 0) + (Number(dd.qr) || 0)) / matProgDia(d); }
    somaAt += Math.min(1, xa);
  }
  return { p, r: rr, av: p ? soma / p : 0, avAt: temAt && p ? somaAt / p : null };
}
/** Dia que recebeu o saldo ({ id, k } do item; pode ser da semana seguinte). */
const matDestino = s => { const r = s && matAchar(s.id); return r ? matDia(r, s.k) : null; };
const matRotDia = (sem, k) => `${MAT_DC()[k]} ${curta(addDias(sem, k))}`;
const matNum = v => v == null || v === "" ? "" : num(Number(v), Number(v) % 1 ? 2 : 0);
function matErro(error) {
  const m = String(error?.message || error || ""), cod = String(error?.code || "");
  if (/PGRST205|42P01/.test(cod) || /does not exist|schema cache|could not find the table/i.test(m)) {
    estado.dados.faltaMat = true;
    return "A tabela da Programação de materiais não existe no banco. Rode backend/supabase/programacao-materiais.sql no SQL Editor do Supabase e depois o multi-empresa.sql de novo.";
  }
  if (cod === "42501" || /row-level security|permission denied/i.test(m)) return "O banco recusou a gravação para a sua conta. Confira o nível da Programação em Configurações › Permissões.";
  return "Não foi possível salvar: " + (traduzir(m) || m);
}
async function matGravar(regs, redesenhar = true) {
  if ([].concat(regs).some(r => !matMeu(matAchar(r.id)) || !matMeu(r))) { aviso("Este item é de outra disciplina: a sua conta só visualiza."); desenhar(); return false; }
  regs = [].concat(regs).map(r => ({ id: r.id, semana: r.semana, dados: r.dados, atualizado_em: new Date().toISOString() }));
  let error;
  try { ({ error } = await sb.from("mat_prog").upsert(regs)); } catch (e) { error = e; }
  if (error) { aviso(matErro(error)); desenhar(); return false; }
  const ids = new Set(regs.map(r => r.id));
  estado.dados.matProg = (estado.dados.matProg || []).filter(x => !ids.has(x.id)).concat(regs);
  estado.dados.faltaMat = false;
  if (redesenhar) desenhar();
  return true;
}
const matAchar = id => (estado.dados?.matProg || []).find(x => x.id === id);
const matCopia = r => ({ ...r, dados: JSON.parse(JSON.stringify(r.dados || {})) });

function telaMateriais() {
  const t = { titulo: "", sub: "" };
  const sem = matSemana(), fD = estado.matDisc || "", ed = matPodeMontar(sem), av = matPodeAvanco(), fechada = matPodeEditar() && !ed;
  const todos = matItens(sem), itens = fD ? todos.filter(r => normItem(r.dados.disciplina) === normItem(fD)) : todos;
  const discs = discsCadastradas();
  const numSem = nomeSemana(sem).replace("Sem_", "");
  const salvas = matSemanasSalvas(), vig = semanaVigente();
  const opSem = (s, extra) => `<button class="${s === sem ? "sel" : ""}" onclick="fecharMenus();matAbrirSemana('${s}')">${matRotSemana(s)}${extra}</button>`;
  const barra = `<div class="barra-sem">
      <h2 class="tit-sem">Programação de materiais</h2>
      <div class="pilula-sem"><button class="pil-seta" title="Semana anterior" onclick="matIrSemana(-1)">‹</button>
        <div class="menu"><button class="pil-txt" title="Escolher a semana" onclick="alternarMenu(this)">${matRotSemana(sem)}${todos.length ? "" : " (nova)"} ▾</button>
          <div class="menu-lista mt-menu-sem"><div class="menu-tit">Programações salvas</div>
          ${salvas.length ? salvas.slice().reverse().map(s => opSem(s, ` • ${matItens(s).length} item(ns)${s === vig ? " • vigente" : ""}`)).join("") : `<div class="mudo" style="padding:4px 16px">Nenhuma ainda</div>`}
          <div class="menu-tit">Outra semana</div>
          <button onclick="fecharMenus();matEscolherSemana()">📅 Escolher a semana…</button>
          ${matPodeEditar() ? `<button onclick="fecharMenus();matNovaProgramacao()">＋ Nova programação…</button>` : ""}</div></div>
        <button class="pil-seta" title="Próxima semana" onclick="matIrSemana(1)">›</button></div>
      <label class="pilula-sem pil-disc">Disciplina: <select onchange="estado.matDisc=this.value;desenhar()"><option value="">Todas</option>${discs.map(d => `<option value="${esc(d)}" ${normItem(d) === normItem(fD) ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>
      ${fechada ? `<span class="chip-av aviso" title="Semana vigente ou passada: a programação não pode ser alterada; lance o REAL., as pendências e as observações. Para programar, escolha uma semana futura.">semana fechada: só avanço</span>` : ""}
      <span class="espaco"></span>
      <div class="menu"><button class="bt-sec" onclick="alternarMenu(this)">Exportar ▾</button><div class="menu-lista">
        <button onclick="fecharMenus();matPdf()">${ic("salvar")}Programação de materiais em PDF</button></div></div>
      ${matPodeEditar() ? `<button class="${ed ? "bt-sec" : "primario"}" onclick="matNovaProgramacao()" title="Criar a programação de materiais de uma semana">＋ Nova programação</button>` : ""}
      ${ed ? `<button class="primario" onclick="matNovo()">＋ Item</button>
      <div class="menu"><button class="bt-sec" onclick="alternarMenu(this)" title="Mais opções">⋯</button><div class="menu-lista">
        <button onclick="fecharMenus();matCopiarAnterior()">Copiar os itens da semana anterior</button></div></div>` : ""}</div>`;
  if (estado.dados?.faltaMat) return { ...t, html: barra + `<p class="erro" style="margin:8px 4px">Para usar a Programação de materiais, rode backend/supabase/programacao-materiais.sql no SQL Editor do Supabase e depois o multi-empresa.sql de novo.</p>` };
  // Disciplina com lista; os demais em caixa de texto que quebra linha (nome inteiro, sem cortar).
  const inp = (r, c) => c === "planejador" ? matTagPlan(r, ed && matMeu(r)) : !ed || !matMeu(r) ? `<div class="mt-txt">${esc(r.dados[c] || "")}</div>` : c === "disciplina"
    ? `<button type="button" class="mt-txt mt-disc-bt" title="Trocar a disciplina" onclick="matEditarDisc('${r.id}')">${esc(r.dados[c] || "") || `<span class="mudo">＋ disciplina</span>`}</button>`
    : `<textarea class="mt-in" rows="1" oninput="matAltura(this)" onchange="matCampo('${r.id}','${c}',this.value)">${esc(r.dados[c] || "")}</textarea>`;
  const celDia = (r, k) => {
    const d = matDia(r, k), tem = matTemDia(d), x = matPctDia(d);
    const st = x == null ? "" : x >= 1 ? "ok" : x > 0 ? "parc" : "nao";
    const pode = matMeu(r) && (ed || (av && tem));
    const dst = d.sai && matAchar(d.sai.id), tag = d.sai
      ? `<span class="mt-tag sai" title="O que faltou passou para ${dst ? matRotDia(dst.semana, d.sai.k) : "outro dia"}">↪ ${matNum(d.sai.q)} p/ ${dst ? (dst.semana === r.semana ? MAT_DC()[d.sai.k] : matRotDia(dst.semana, d.sai.k)) : "?"}</span>`
      : d.de ? `<span class="mt-tag ent" title="Saldo atrasado de ${matRotDia(d.de.sem, d.de.k)}">↪ de ${d.de.sem === r.semana ? MAT_DC()[d.de.k] : matRotDia(d.de.sem, d.de.k)}</span>` : "";
    return `<td class="mt-dia ${tem ? "tem" : ""} ${tag ? "com-tag" : ""} ${st} ${pode ? "clica" : ""}" ${pode ? `onclick="matEditarDia('${r.id}',${k})" title="${esc(d.nota || "Clique para editar")}"` : ""}>${tag}
      <div class="mt-ret"><div class="mt-desc">${esc(d.p || "")}</div>
        ${tem ? `<div class="mt-pr2"><span><i class="mt-rot p">PROG.</i>${matNum(matProgDia(d))}</span><span><i class="mt-rot r">REAL.</i>${d.qr != null && d.qr !== "" ? matNum(d.qr) : d.r != null && d.r !== "" ? matNum(Number(d.r) / 100 * matProgDia(d)) : ""}${d.nota ? " 💬" : ""}</span></div>` : ""}</div></td>`;
  };
  const linha = (r, i) => {
    const c = matConta(r);
    return `<tr data-id="${r.id}"><td class="mt-num">${i + 1}</td>${MAT_CAMPOS.map(([k]) => `<td class="mt-c">${inp(r, k)}</td>`).join("")}
      <td class="mt-av">${pct(c.av)}${c.avAt != null && c.avAt > c.av + 1e-9 ? `<div class="mt-avat" title="Contando o saldo entregue com atraso">${pct(c.avAt)} c/ atraso</div>` : ""}</td><td class="mt-pr">${c.p}</td><td class="mt-pr">${c.r}</td>
      ${MAT_DIAS.map((_, k) => celDia(r, k)).join("")}
      <td class="mt-obs">${matMeu(r) && (ed || av) ? `<textarea class="mt-in" rows="1" oninput="matAltura(this)" onchange="matCampo('${r.id}','obs',this.value)">${esc(r.dados.obs || "")}</textarea>` : esc(r.dados.obs || "")}</td>
      ${matCelPend(r)}
      <td class="mt-acoes">${ed && matMeu(r) ? `<div class="mt-mov"><button class="mt-seta" title="Mover a linha para cima" ${i === 0 ? "disabled" : ""} onclick="matMover('${r.id}',-1)">▲</button><button class="mt-seta" title="Mover a linha para baixo" ${i === itens.length - 1 ? "disabled" : ""} onclick="matMover('${r.id}',1)">▼</button></div><button class="oe-x" title="Excluir item" onclick="matExcluir('${r.id}')">✕</button>` : ""}</td></tr>`;
  };
  const tot = itens.reduce((a, r) => { const c = matConta(r); a.p += c.p; a.r += c.r; a.s += c.av * c.p; return a; }, { p: 0, r: 0, s: 0 });
  const titulo = `PROGRAMAÇÃO SEMANAL DE MATERIAIS${estado.obra?.nome ? " - " + esc(String(estado.obra.nome).toUpperCase()) : ""} - SEM${numSem}${fD ? " • " + esc(fD) : ""}`;
  const pessoas = [...new Set([...(estado.dados?.perfis || []).map(p => p.nome).filter(Boolean)])];
  const resps = [...new Set([...unirPorNome(T("encarregados")), ...unirPorNome(T("supervisores"))].map(x => x.nome).filter(Boolean))];
  const tabela = `<div class="mt-quadro"><table class="mt-tab">
      <thead><tr><th colspan="${MAT_CAMPOS.length + 4 + MAT_DIAS.length + 3}" class="mt-titulo">${titulo}</th></tr>
      <tr class="mt-cols"><th rowspan="2" data-col="item">ITEM</th>${MAT_CAMPOS.map(([k, n]) => `<th rowspan="2" data-col="${k}">${n}</th>`).join("")}<th rowspan="2" data-col="avanco">AVANÇO</th><th data-col="p">P</th><th data-col="r">R</th>
        ${MAT_DIAS.map((d, k) => `<th class="mt-dh" data-col="d${k}">${d}</th>`).join("")}<th rowspan="2" data-col="obs">OBSERVAÇÃO</th><th rowspan="2" class="mt-pend-c" data-col="pend">PENDÊNCIAS DA SEMANA</th><th rowspan="2" data-col="acoes"></th></tr>
      <tr><th>${tot.p}</th><th>${tot.r}</th>${MAT_DIAS.map((_, k) => `<th class="mt-data">${curta(addDias(sem, k))}</th>`).join("")}</tr></thead>
      <tbody>${itens.map(linha).join("") || `<tr><td colspan="${MAT_CAMPOS.length + 4 + MAT_DIAS.length + 3}" class="mudo" style="padding:24px;text-align:center">Nenhum item nesta semana.${ed ? " Use ＋ Item ou ⋯ › Copiar os itens da semana anterior." : matPodeEditar() ? " Semana vigente ou passada: a programação só pode ser colocada em semana futura (＋ Nova programação)." : ""}</td></tr>`}</tbody>
      ${itens.length ? `<tfoot><tr><td colspan="${MAT_CAMPOS.length + 1}" style="text-align:right">TOTAL DA SEMANA</td><td class="mt-av">${pct(tot.p ? tot.s / tot.p : 0)}</td><td class="mt-pr">${tot.p}</td><td class="mt-pr">${tot.r}</td><td colspan="${MAT_DIAS.length + 3}"></td></tr></tfoot>` : ""}
    </table></div>
    <datalist id="dl-mat-disc">${discs.map(d => `<option value="${esc(d)}">`).join("")}</datalist>
    <datalist id="dl-mat-plan">${pessoas.map(d => `<option value="${esc(d)}">`).join("")}</datalist>
    <datalist id="dl-mat-resp">${resps.map(d => `<option value="${esc(d)}">`).join("")}</datalist>`;
  return { ...t, html: barra + tabela };
}
function matEditarDisc(id) {
  const r = matAchar(id); if (!r || !matPodeMontar(r.semana)) return;
  const discs = discsCadastradas();
  dialogo("Disciplina", `<div class="mt-plan-lista">${discs.map(n => `<button type="button" class="mt-op" onclick="document.getElementById('mtDisc').value=this.dataset.n" data-n="${esc(n)}">${esc(n)}</button>`).join("")}</div>
    <label>Disciplina<input id="mtDisc" list="dl-mat-disc" value="${esc(r.dados.disciplina || "")}"></label>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => { const n = matCopia(r); n.dados.disciplina = val("mtDisc").trim(); matGravar(n); } }]);
}
/** Caixa de texto cresce com o conteúdo (quebra de linha sem cortar). */
function matAltura(el) { el.style.height = "auto"; el.style.height = el.scrollHeight + 2 + "px"; }
/**
 * Larguras das colunas ajustáveis à mão (igual à Semanal): arrastar a borda direita do cabeçalho; duplo clique volta ao padrão.
 * Fica salvo neste navegador (localStorage "vertice_larg_mat"), por coluna.
 */
const MAT_CHAVE_LARG = "vertice_larg_mat";
const MAT_LARG_PADRAO = { item: 48, planejador: 120, saida: 110, entrega: 110, responsavel: 120, disciplina: 110, avanco: 80, p: 28, r: 28, d0: 160, d1: 160, d2: 160, d3: 160, d4: 160, obs: 150, pend: 250, acoes: 34 };
function matLargSalvas() { try { return JSON.parse(localStorage.getItem(MAT_CHAVE_LARG) || "{}") || {}; } catch { return {}; } }
function matLarguras() {
  const t = document.querySelector("table.mt-tab"); if (!t) return;
  t.querySelectorAll("textarea.mt-in").forEach(matAltura);
  const ths = [...t.querySelectorAll("thead tr.mt-cols th[data-col]")]; if (!ths.length) return;
  const salvas = matLargSalvas(), w = ths.map(th => Math.max(24, Math.round(salvas[th.dataset.col] || MAT_LARG_PADRAO[th.dataset.col] || 100)));
  const cg = document.createElement("colgroup");
  w.forEach(x => { const c = document.createElement("col"); c.style.width = x + "px"; cg.appendChild(c); });
  t.prepend(cg); t.classList.add("fixa"); t.style.width = w.reduce((a, b) => a + b, 0) + "px";
  ths.forEach((th, i) => {
    if (th.dataset.col === "acoes") return;
    const h = document.createElement("span"); h.className = "alca-col"; h.title = "Arraste para ajustar a largura (duplo clique: padrão)";
    h.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation();
      const col = cg.children[i], x0 = e.clientX, w0 = parseInt(col.style.width, 10), tw0 = parseInt(t.style.width, 10);
      h.setPointerCapture(e.pointerId); document.body.classList.add("arrastando-col");
      const mover = ev => { const nw = Math.max(24, Math.round(w0 + ev.clientX - x0)); col.style.width = nw + "px"; t.style.width = (tw0 - w0 + nw) + "px"; };
      const soltar = () => {
        h.removeEventListener("pointermove", mover); h.removeEventListener("pointerup", soltar); h.removeEventListener("pointercancel", soltar);
        document.body.classList.remove("arrastando-col");
        const o = matLargSalvas(); o[th.dataset.col] = parseInt(col.style.width, 10);
        try { localStorage.setItem(MAT_CHAVE_LARG, JSON.stringify(o)); } catch {}
        t.querySelectorAll("textarea.mt-in").forEach(matAltura);
      };
      h.addEventListener("pointermove", mover); h.addEventListener("pointerup", soltar); h.addEventListener("pointercancel", soltar);
    });
    h.addEventListener("dblclick", e => { e.stopPropagation(); const o = matLargSalvas(); delete o[th.dataset.col]; try { localStorage.setItem(MAT_CHAVE_LARG, JSON.stringify(o)); } catch {} desenhar(); });
    th.appendChild(h);
  });
}
function matIrSemana(n) { estado.matSem = addDias(matSemana(), 7 * n); desenhar(); }
function matAbrirSemana(s) { if (!s) return; estado.matSem = segundaDe(s); desenhar(); }
/** Semanas que já têm programação de materiais (segunda-feira), em ordem. */
const matSemanasSalvas = () => [...new Set((estado.dados?.matProg || []).map(x => x.semana).filter(Boolean))].sort();
const matRotSemana = s => `Sem ${nomeSemana(s).replace("Sem_", "")} • ${curta(s)} a ${curta(addDias(s, 6))}`;
/** Abre qualquer semana pela data (ver ou lançar o avanço). */
function matEscolherSemana() {
  dialogo("Escolher a semana", `<p class="mudo" style="margin-top:0">Escolha qualquer dia da semana; abre a programação de materiais dela.</p>
    <label>Dia da semana<input id="mtDataSem" type="date" value="${matSemana()}"></label>`, [
    { texto: "Cancelar" },
    { texto: "Abrir", classe: "primario", acao: () => { const v = val("mtDataSem"); if (!v) return false; matAbrirSemana(v); } }]);
}
/**
 * Nova programação de materiais (pedido do MARLON, 13/12/2026): toda semana tem a sua, como a Programação das atividades.
 * Escolhe a semana (técnico: só semanas futuras) e se começa em branco ou com os itens de uma semana salva.
 */
function matNovaProgramacao() {
  if (!matPodeEditar()) return;
  const vig = semanaVigente(), salvas = matSemanasSalvas(), adm = ehGerente();
  const ops = new Set(Array.from({ length: 8 }, (_, k) => addDias(vig, 7 * (k + 1))));
  if (adm) { ops.add(vig); ops.add(matSemana()); }
  salvas.forEach(s => { if (adm || s > vig) ops.add(s); });
  const lista = [...ops].sort(), livre = lista.find(s => s > vig && !matItens(s).length) || lista[0];
  const pre = lista.includes(matSemana()) && !matItens(matSemana()).length ? matSemana() : livre;
  const ultima = salvas.filter(s => s !== pre).pop() || "";
  dialogo("Nova programação de materiais", `
    ${adm ? "" : `<p class="mudo" style="margin-top:0">A programação da semana vigente e das passadas não pode ser alterada: só aparecem as semanas futuras.</p>`}
    <label>Semana<select id="mtSemNova">${lista.map(s => `<option value="${s}" ${s === pre ? "selected" : ""}>${matRotSemana(s)}${s === vig ? " (vigente)" : ""}${matItens(s).length ? ` • já tem ${matItens(s).length} item(ns)` : ""}</option>`).join("")}</select></label>
    ${adm ? `<label>Ou outra data<input id="mtSemData" type="date"></label>` : ""}
    <label>Começar<select id="mtSemBase"><option value="">Em branco</option>${salvas.slice().reverse().map(s => `<option value="${s}" ${s === ultima ? "selected" : ""}>Copiar os itens da ${matRotSemana(s)} (${matItens(s).length})</option>`).join("")}</select></label>
    <p class="mudo" style="margin-bottom:0">Ao copiar, vêm só as linhas (planejador, saída, entrega, responsável, disciplina); os dias e os avanços começam vazios.</p>`, [
    { texto: "Cancelar" },
    { texto: "Criar", classe: "primario", acao: () => {
      const d = adm && val("mtSemData") ? segundaDe(val("mtSemData")) : val("mtSemNova"), base = val("mtSemBase");
      if (!d) return false;
      if (semanaFechadaTec(d)) { aviso("Escolha uma semana futura."); return false; }
      estado.matSem = d;
      if (base && base !== d) matCopiarDe(base, d); else desenhar();
    } }]);
}
function matNovo() {
  const sem = matSemana(), l = matItens(sem);
  if (!matPodeMontar(sem)) return aviso("Semana vigente ou passada: a programação só pode ser colocada em semana futura.");
  const ordem = Math.max(0, ...l.map(r => Number(r.dados.ordem) || 0)) + 1;
  matGravar({ id: novoId(), semana: sem, dados: { ordem, disciplina: estado.matDisc || "", planejador: estado.perfil?.nome || "", dias: MAT_DIAS.map(() => ({})), criado_por: estado.perfil?.nome || estado.perfil?.email || "" } });
}
/** Texto digitado nas colunas: grava sem redesenhar a tela (o cursor segue no próximo campo). */
function matCampo(id, campo, v) {
  const r = matAchar(id); if (!r) return;
  if (campo === "obs" ? !matPodeAvanco() : !matPodeMontar(r.semana)) return aviso("Semana vigente ou passada: a programação não pode ser alterada.");
  const n = matCopia(r); n.dados[campo] = String(v).trim();
  matGravar(n, campo === "planejador" || (campo === "disciplina" && !!estado.matDisc));
}
/** Caixa do dia (desenho do MARLON): DESCRIÇÃO, PROG. e REAL., atalhos Entregue / Não entregue e observação. */
function matEditarDia(id, k) {
  const r = matAchar(id); if (!r) return;
  const ed = matPodeMontar(r.semana), av = matPodeAvanco(), d = matDia(r, k), tem = matTemDia(d);
  if (!ed && !(av && tem)) return;
  const qr = d.qr != null && d.qr !== "" ? d.qr : d.r != null && d.r !== "" ? Number(d.r) / 100 * matProgDia(d) : "";
  dialogo(`${MAT_DIAS[k].charAt(0) + MAT_DIAS[k].slice(1).toLowerCase()} ${curta(addDias(r.semana, k))} — item ${matItens(r.semana).indexOf(r) + 1}`, `
    <p class="mudo" style="margin-top:0">${[r.dados.responsavel, r.dados.saida && "saída: " + r.dados.saida, r.dados.entrega && "entrega: " + r.dados.entrega].filter(Boolean).map(esc).join(" • ")}</p>
    <div class="mt-caixa">
      <label class="mt-caixa-desc">DESCRIÇÃO<textarea id="mtDesc" rows="3" ${ed ? "" : "readonly"} placeholder="Ex.: TR-132 (proteção lateral do esticamento)">${esc(d.p || "")}</textarea></label>
      <div class="mt-caixa-pr">
        <label class="p">PROG.<input id="mtQp" type="number" min="0" step="any" ${ed ? "" : "readonly"} value="${d.qp ?? (tem ? 1 : "")}" placeholder="1"></label>
        <label class="r">REAL.<input id="mtQr" type="number" min="0" step="any" ${av ? "" : "disabled"} value="${qr === "" ? "" : Number(qr)}" placeholder="—"></label>
      </div>
    </div>
    ${av ? `<div class="mt-ops"><button type="button" class="mt-op ok" onclick="matRapido(1)">✓ Entregue tudo</button><button type="button" class="mt-op nao" onclick="matRapido(0)">✕ Não entregue</button></div>` : ""}
    ${av && tem && !d.de ? matCaixaSaldo(r, k, d) : ""}
    ${d.de ? `<p class="mt-de">↪ Saldo atrasado de <b>${matRotDia(d.de.sem, d.de.k)}</b>. Dê o avanço normalmente quando chegar.</p>` : ""}
    <label>Observação / motivo<textarea id="mtNota" rows="2" ${av ? "" : "readonly"} placeholder="Ex.: saiu só a viga; guincho fica para amanhã">${esc(d.nota || "")}</textarea></label>`, [
    ...(ed && tem ? [{ texto: "Limpar dia", classe: "perigo", acao: () => { matSalvarDia(id, k, {}); } }] : []),
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const desc = ed ? val("mtDesc").trim() : d.p || "", qp = ed ? val("mtQp").trim() : d.qp, qrv = av ? val("mtQr").trim() : (d.qr ?? "");
      if (ed && !desc && qrv !== "") { aviso("Escreva a descrição do que sai neste dia."); return false; }
      const novo = { p: desc, nota: av ? val("mtNota").trim() : d.nota || "" };
      if (qp !== "" && qp != null) novo.qp = Math.max(0, Number(qp) || 0);
      if (qrv !== "" && qrv != null) { novo.qr = Math.max(0, Number(qrv) || 0); novo.por = estado.perfil?.nome || estado.perfil?.email || ""; novo.em = new Date().toISOString(); }
      matSalvarDia(id, k, desc || novo.qp ? novo : {});
    } }]);
}
/** Bloco "Passar o que falta" da caixa do dia: escolhe um dia vazio seguinte (ou SEG da próxima semana). */
function matCaixaSaldo(r, k, d) {
  const ops = [];
  for (let j = k + 1; j < MAT_DIAS.length; j++) { const dj = matDia(r, j); if (!matTemDia(dj) || (d.sai && d.sai.id === r.id && d.sai.k === j)) ops.push([`${j}`, matRotDia(r.semana, j)]); }
  const prox = addDias(r.semana, 7);
  ops.push(["prox", `${matRotDia(prox, 0)} (próxima semana)`]);
  const atual = d.sai ? (d.sai.id === r.id ? `${d.sai.k}` : "prox") : ops[0][0];
  return `<div class="mt-saldo">
    <button type="button" class="mt-op nv" onclick="matPassarSaldo('${r.id}',${k})">↪ Passar o que falta para</button>
    <select id="mtSaiDia">${ops.map(([v, t]) => `<option value="${v}" ${v === atual ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
    ${d.sai ? `<button type="button" class="mt-op" title="Apaga o saldo do outro dia" onclick="matDesfazerSaldo('${r.id}',${k})">Desfazer</button>` : ""}
    <div class="mt-saldo-dica">${d.sai ? `Já passou ${matNum(d.sai.q)} para ${(t => t ? matRotDia(t.semana, d.sai.k) : "outro dia")(matAchar(d.sai.id))}. Clicar de novo atualiza o saldo.` : "Lance o REAL. que chegou hoje; o que faltar vai para o dia escolhido com a etiqueta ↪."}</div></div>`;
}
/** Grava o dia de origem (com o REAL. digitado) e cria/atualiza o saldo no dia escolhido. */
async function matPassarSaldo(id, k) {
  const r = matAchar(id); if (!r) return;
  const d0 = matDia(r, k), qp = Number(val("mtQp")) || matProgDia(d0), qr = Math.max(0, Number(val("mtQr")) || 0), q = +(qp - qr).toFixed(4);
  if (q <= 0) return aviso("Não falta nada: o REAL. já é igual ou maior que o PROG.");
  const quem = estado.perfil?.nome || estado.perfil?.email || "", desc = (matPodeMontar(r.semana) ? val("mtDesc").trim() : d0.p) || d0.p || "";
  const origem = { ...d0, p: desc, qp, qr, nota: val("mtNota").trim(), por: quem, em: new Date().toISOString() };
  const regs = [];
  // apaga o saldo antigo se mudou de dia
  const velho = d0.sai, esc0 = val("mtSaiDia");
  let alvo;
  if (esc0 === "prox") {
    const prox = addDias(r.semana, 7);
    alvo = velho && matAchar(velho.id)?.semana === prox ? matCopia(matAchar(velho.id))
      : (matItens(prox).find(x => x.dados.origem === r.id) && matCopia(matItens(prox).find(x => x.dados.origem === r.id)))
      || { id: novoId(), semana: prox, dados: { ...Object.fromEntries(MAT_CAMPOS.map(([c]) => [c, r.dados[c] || ""])), ordem: Math.max(0, ...matItens(prox).map(x => Number(x.dados.ordem) || 0)) + 1, origem: r.id, dias: MAT_DIAS.map(() => ({})), criado_por: quem } };
    alvo.dados.dias = MAT_DIAS.map((_, i) => ({ ...((alvo.dados.dias || [])[i] || {}) }));
    alvo._k = 0;
  } else alvo = null;
  const n = matCopia(r); n.dados.dias = MAT_DIAS.map((_, i) => ({ ...((n.dados.dias || [])[i] || {}) }));
  if (velho) {
    if (velho.id === r.id) n.dados.dias[velho.k] = {};
    else if (!(alvo && alvo.id === velho.id && alvo._k === velho.k)) { const o = matAchar(velho.id); if (o) { const c = matCopia(o); c.dados.dias[velho.k] = {}; regs.push(c); } }
  }
  const saldo = { p: desc.replace(/\s*\(saldo\)$/, "") + " (saldo)", qp: q, de: { sem: r.semana, k, id: r.id } };
  if (alvo) {
    const ant = alvo.dados.dias[0]; if (ant.qr != null && ant.qr !== "" && ant.de) { saldo.qr = ant.qr; saldo.por = ant.por; saldo.em = ant.em; saldo.nota = ant.nota; }
    alvo.dados.dias[0] = saldo; delete alvo._k; regs.push(alvo);
    origem.sai = { id: alvo.id, k: 0, q };
  } else {
    const j = Number(esc0);
    if (matTemDia(n.dados.dias[j]) && !n.dados.dias[j].de) return aviso("Esse dia já tem programação. Escolha outro.");
    n.dados.dias[j] = saldo; origem.sai = { id: r.id, k: j, q };
  }
  n.dados.dias[k] = origem; regs.unshift(n);
  document.getElementById("dlg")?.close();
  if (await matGravar(regs)) aviso(`Saldo de ${matNum(q)} passado para ${origem.sai.id === r.id ? matRotDia(r.semana, origem.sai.k) : matRotDia(addDias(r.semana, 7), 0)}.`);
}
async function matDesfazerSaldo(id, k) {
  const r = matAchar(id); if (!r) return;
  const d0 = matDia(r, k), s = d0.sai; if (!s) return;
  const n = matCopia(r); n.dados.dias = MAT_DIAS.map((_, i) => ({ ...((n.dados.dias || [])[i] || {}) }));
  const o = { ...d0 }; delete o.sai; n.dados.dias[k] = o;
  const regs = [n];
  if (s.id === r.id) n.dados.dias[s.k] = {};
  else { const t = matAchar(s.id); if (t) { const c = matCopia(t); c.dados.dias[s.k] = {}; regs.push(c); } }
  document.getElementById("dlg")?.close();
  if (await matGravar(regs)) aviso("Saldo desfeito.");
}
function matRapido(tudo) {
  const qp = Number(val("mtQp")) || 1, i = document.getElementById("mtQr");
  i.value = tudo ? qp : 0; i.focus();
}
function matSalvarDia(id, k, dia) {
  const r = matAchar(id); if (!r) return;
  const n = matCopia(r); n.dados.dias = MAT_DIAS.map((_, i) => ({ ...((n.dados.dias || [])[i] || {}) }));
  const velho = n.dados.dias[k] || {};
  if (matTemDia(dia)) { if (velho.sai) dia.sai = velho.sai; if (velho.de) dia.de = velho.de; }
  n.dados.dias[k] = dia;
  const regs = [n];
  // Limpou um dia de saldo: tira a etiqueta ↪ da origem. Limpou a origem: apaga o saldo.
  if (!matTemDia(dia) && velho.de) { const o = velho.de.id === r.id ? n : matAchar(velho.de.id); if (o) { const c = o === n ? n : matCopia(o); const od = { ...((c.dados.dias || [])[velho.de.k] || {}) }; delete od.sai; c.dados.dias[velho.de.k] = od; if (c !== n) regs.push(c); } }
  if (!matTemDia(dia) && velho.sai) { if (velho.sai.id === r.id) n.dados.dias[velho.sai.k] = {}; else { const t = matAchar(velho.sai.id); if (t) { const c = matCopia(t); c.dados.dias[velho.sai.k] = {}; regs.push(c); } } }
  matGravar(regs).then(ok => { if (ok) aviso("Salvo."); });
}
// PLANEJADOR em etiqueta, uma cor por pessoa (pedido do MARLON, 07/12/2026). A cor sai do nome, então é sempre a mesma.
// Tons lavados (fundo claro + texto forte da mesma cor), visual moderno.
const MAT_CORES_PLAN = ["#E0E7FF|#3730A3", "#FCE7F3|#9D174D", "#D1FAE5|#065F46", "#FFEDD5|#9A3412", "#EDE9FE|#5B21B6", "#DCFCE7|#166534", "#DBEAFE|#1E40AF", "#FEF3C7|#92400E", "#CCFBF1|#115E59", "#FFE4E6|#9F1239", "#F3E8FF|#6B21A8", "#E0F2FE|#075985"];
function matCorPlan(nome) {
  // Cada planejador cadastrado na ferramenta ganha uma cor diferente (ordem alfabética dos nomes já usados).
  const todos = [...new Set((estado.dados?.matProg || []).map(x => normItem(String(x.dados?.planejador || "").trim())).filter(Boolean))].sort();
  const i = todos.indexOf(normItem(String(nome || "").trim()));
  if (i >= 0) return MAT_CORES_PLAN[i % MAT_CORES_PLAN.length];
  let h = 0; for (const ch of normItem(nome || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return MAT_CORES_PLAN[h % MAT_CORES_PLAN.length];
}
const matEstPlan = n => { const [f, t] = matCorPlan(n).split("|"); return `--c:${f};--t:${t}`; };
function matTagPlan(r, ed) {
  const n = String(r.dados.planejador || "").trim();
  const tag = n ? `<span class="mt-plan" style="${matEstPlan(n)}">${esc(n)}</span>` : (ed ? `<span class="mt-plan vazio">＋ planejador</span>` : "");
  return ed ? `<button type="button" class="mt-plan-bt" title="Trocar o planejador" onclick="matEditarPlan('${r.id}')">${tag}</button>` : tag;
}
function matEditarPlan(id) {
  const r = matAchar(id); if (!r || !matPodeMontar(r.semana)) return;
  const nomes = [...new Set([...(estado.dados?.matProg || []).map(x => String(x.dados?.planejador || "").trim()), ...(estado.dados?.perfis || []).map(p => p.nome)].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  dialogo("Planejador", `<div class="mt-plan-lista">${nomes.map(n => `<button type="button" class="mt-plan-bt" onclick="document.getElementById('mtPlan').value=this.dataset.n" data-n="${esc(n)}"><span class="mt-plan" style="${matEstPlan(n)}">${esc(n)}</span></button>`).join("")}</div>
    <label>Nome<input id="mtPlan" value="${esc(r.dados.planejador || "")}" placeholder="Escolha acima ou digite"></label>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => { matCampo(id, "planejador", val("mtPlan").trim()); } }]);
}
/** Sobe (-1) ou desce (+1) a linha entre os itens visíveis (respeita o filtro de Disciplina) e renumera a ordem da semana. */
function matMover(id, dir) {
  const sem = matSemana(), fD = estado.matDisc || "";
  const todos = matItens(sem), vis = fD ? todos.filter(r => normItem(r.dados.disciplina) === normItem(fD)) : todos;
  if (!matPodeMontar(sem)) return;
  const iv = vis.findIndex(r => r.id === id), viz = vis[iv + dir];
  if (iv < 0 || !viz) return;
  const a = todos.findIndex(r => r.id === id), b = todos.findIndex(r => r.id === viz.id);
  [todos[a], todos[b]] = [todos[b], todos[a]];
  const regs = todos.map((r, i) => (Number(r.dados.ordem) === i + 1 ? null : (() => { const c = matCopia(r); c.dados.ordem = i + 1; return c; })())).filter(Boolean);
  if (regs.length) matGravar(regs);
}
function matExcluir(id) {
  const r = matAchar(id); if (!r || !matPodeMontar(r.semana) || !matMeu(r)) return;
  dialogo("Excluir item", `<p>Excluir o item ${matItens(r.semana).indexOf(r) + 1}${r.dados.responsavel ? " (" + esc(r.dados.responsavel) + ")" : ""} da programação de materiais?</p>`, [
    { texto: "Cancelar" },
    { texto: "Excluir", classe: "perigo", acao: async () => {
      const { error } = await sb.from("mat_prog").delete().eq("id", id);
      if (error) return aviso(matErro(error));
      estado.dados.matProg = estado.dados.matProg.filter(x => x.id !== id); desenhar(); aviso("Item excluído.");
    } }]);
}
/** Copia as linhas da semana anterior (sem os dias e sem os avanços) para a semana aberta. */
function matCopiarAnterior() { matCopiarDe(addDias(matSemana(), -7), matSemana()); }
/** Copia os itens da semana [de] (sem os dias e sem os avanços) para a semana [sem]. */
function matCopiarDe(de, sem) {
  if (!matPodeMontar(sem)) return aviso("Semana vigente ou passada: a programação só pode ser colocada em semana futura.");
  const ant = matItens(de), ja = matItens(sem);
  if (!ant.length) return aviso(`A semana ${nomeSemana(de).replace("Sem_", "")} não tem itens.`);
  const base = Math.max(0, ...ja.map(r => Number(r.dados.ordem) || 0));
  const regs = ant.map((r, i) => ({ id: novoId(), semana: sem, dados: { ...r.dados, ordem: base + i + 1, dias: MAT_DIAS.map(() => ({})), obs: "", criado_por: estado.perfil?.nome || estado.perfil?.email || "" } }));
  matGravar(regs).then(ok => { if (ok) aviso(`${regs.length} item(ns) copiado(s). Digite o que sai em cada dia.`); });
}
/** PDF no modelo da planilha (A3 deitado, título na faixa azul, um retângulo por dia com PROG. e REAL.). */
function matPdf() {
  if (!window.jspdf) return alert("Não foi possível carregar o gerador de PDF (sem internet?).");
  const sem = matSemana(), fD = estado.matDisc || "";
  const itens = matItens(sem).filter(r => !fD || normItem(r.dados.disciplina) === normItem(fD));
  const doc = new jspdf.jsPDF({ orientation: "landscape", unit: "pt", format: "a3" }), W = doc.internal.pageSize.getWidth();
  const numSem = nomeSemana(sem).replace("Sem_", "");
  doc.setFontSize(8); doc.text(new Date().toLocaleDateString("pt-BR"), 20, 20); doc.text("PLANEJAMENTO", W / 2, 20, { align: "center" });
  const titulo = `PROGRAMAÇÃO SEMANAL DE MATERIAIS${estado.obra?.nome ? " - " + String(estado.obra.nome).toUpperCase() : ""} - SEM${numSem}${fD ? " • " + fD : ""}`;
  const realTxt = d => { if (!matTemDia(d)) return ""; const x = matPctDia(d); return `PROG.: ${matNum(matProgDia(d))}    REAL.: ${x == null ? "—" : matNum(x * matProgDia(d))}`; };
  const corDia = d => { const x = matPctDia(d); return !matTemDia(d) ? null : x == null ? [238, 242, 255] : x >= 1 ? [220, 252, 231] : x > 0 ? [254, 243, 199] : [254, 226, 226]; };
  const tot = itens.reduce((a, r) => { const c = matConta(r); a.p += c.p; a.r += c.r; return a; }, { p: 0, r: 0 });
  const head = [[{ content: titulo, colSpan: 1 + MAT_CAMPOS.length + 3 + MAT_DIAS.length + 2, styles: { fillColor: [31, 42, 68], textColor: [255, 255, 255], fontSize: 13, halign: "left" } }],
    [{ content: "ITEM", rowSpan: 2 }, ...MAT_CAMPOS.map(([, n]) => ({ content: n, rowSpan: 2 })), { content: "AVANÇO", rowSpan: 2 }, "P", "R", ...MAT_DIAS.map(d => ({ content: d, styles: {} })), { content: "OBSERVAÇÃO", rowSpan: 2 }, { content: "PENDÊNCIAS DA SEMANA", rowSpan: 2 }],
    [String(tot.p), String(tot.r), ...MAT_DIAS.map((_, k) => ({ content: curta(addDias(sem, k)), styles: {} }))]];
  const body = itens.map((r, i) => {
    const c = matConta(r);
    return [String(i + 1), ...MAT_CAMPOS.map(([k]) => r.dados[k] || ""), pct(c.av) + (c.avAt != null && c.avAt > c.av + 1e-9 ? `\n${pct(c.avAt)} c/ atraso` : ""), String(c.p), String(c.r),
      ...MAT_DIAS.map((_, k) => { const d = matDia(r, k), f = corDia(d); return { content: [d.de ? `↪ de ${matRotDia(d.de.sem, d.de.k)}` : "", d.p || "", realTxt(d), d.sai ? `↪ ${matNum(d.sai.q)} p/ ${(t => t ? matRotDia(t.semana, d.sai.k) : "?")(matAchar(d.sai.id))}` : ""].filter(Boolean).join("\n"), styles: f ? { fillColor: f } : {} }; }), r.dados.obs || "", matGruposPend(r).map(g => { const c = causaDoTexto(g.p.t), D = MAT_DC(); return `${D[g.d0]}${g.d1 > g.d0 ? "–" + D[g.d1] : ""}: ${[c.causa, c.texto].filter(Boolean).join(" - ")}${g.p.s ? " (" + g.p.s + ")" : ""}`; }).join("\n")];
  });
  const larg = [32, 80, 70, 60, 80, 75, 48, 22, 22, ...MAT_DIAS.map(() => 120), 100, 150], fator = (W - 40) / larg.reduce((a, b) => a + b, 0);
  doc.autoTable({ head, body, startY: 30, margin: { left: 20, right: 20 }, theme: "grid",
    styles: { fontSize: 7.5, textColor: [31, 42, 68], halign: "center", valign: "middle", lineColor: [218, 220, 224], lineWidth: 0.6, cellPadding: 4, minCellHeight: 34 },
    headStyles: { fillColor: [31, 42, 68], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 7.5, minCellHeight: 14 },
    columnStyles: Object.fromEntries(larg.map((w, i) => [i, { cellWidth: w * fator }])) });
  doc.save(`Programacao-materiais-SEM${numSem}${fD ? "-" + fD.replace(/[^\w]+/g, "_") : ""}.pdf`);
}

// ------------------------------------------------------------------ Pendências da semana (pedido do MARLON, 07/12/2026)
// Igual à coluna PENDÊNCIAS DA SEMANA da Semanal: etiquetas por dia com a causa colorida e o status, "falta justificar" nos
// dias com REAL. abaixo do PROG. sem pendência, ＋ para lançar em vários dias e a lista da semana para editar/apagar.
// Gravadas no item: dados.pend = 5 × { t: "[Causa] texto", r: responsável, d: data da tratativa, s: status }.
const MAT_DC = () => DIAS.slice(0, MAT_DIAS.length);
const matPend = (r, k) => (r.dados.pend || [])[k] || null;
function matGruposPend(r) {
  const g = [], ig = x => [x.t, x.r, x.d, x.s].join("|");
  for (let k = 0; k < MAT_DIAS.length; k++) {
    const p = matPend(r, k); if (!p) continue;
    const u = g[g.length - 1];
    if (u && u.d1 === k - 1 && ig(u.p) === ig(p)) u.d1 = k; else g.push({ d0: k, d1: k, p });
  }
  return g;
}
/** Dias com REAL. abaixo do PROG. (lançado, ou o dia já passou) e sem pendência. O dia vigente só entra depois das 18h. */
function matDiasSemJust(r) {
  const hj = hoje();
  return MAT_DIAS.map((_, k) => k).filter(k => {
    const d = matDia(r, k); if (!matTemDia(d) || matPend(r, k) || diaAindaAberto(addDias(r.semana, k))) return false;
    const x = matPctDia(d), lanc = x != null;
    return (lanc || addDias(r.semana, k) < hj) && (x || 0) < 1;
  });
}
function matCelPend(r) {
  const gs = matGruposPend(r), falta = matDiasSemJust(r), pode = matPodeAvanco() && matMeu(r), D = MAT_DC();
  const et = g => { const c = causaDoTexto(g.p.t), dia = D[g.d0] + (g.d1 > g.d0 ? "–" + D[g.d1] : ""), res = /RESOLV|CONCLU/i.test(g.p.s || "");
    const dica = [dia, c.causa, c.texto, g.p.r ? "Resp.: " + g.p.r : "", g.p.d ? "Tratativa: " + dataBR(g.p.d) : "", g.p.s || ""].filter(Boolean).join(" • ");
    return `<button type="button" class="et-pend ${res ? "res" : ""}" style="--c:${corCausa(c.causa)}" title="${esc(dica)}" onclick="event.stopPropagation();matPendSemana('${r.id}')"><b>${dia}</b>${esc(c.causa || "Pendência")} <span class="st">${ICONE_ST(g.p.s)}</span></button>`; };
  const txt = gs.length === 1 ? (c => `<div class="pend-txt">${esc(c.texto)}${gs[0].p.r ? ` • Resp.: ${esc(gs[0].p.r)}` : ""}${gs[0].p.d ? ` • até ${dataBR(gs[0].p.d)}` : ""}</div>`)(causaDoTexto(gs[0].p.t)) : "";
  return `<td class="mt-pend">${gs.length || falta.length ? "" : `<span class="mudo">Sem pendências</span> `}<div class="pend-et">${gs.map(et).join("")}
    ${falta.length && pode ? `<button type="button" class="et-pend falta" title="REAL. abaixo do PROG. e sem pendência: toque para justificar" onclick="matNovaPend('${r.id}',[${falta.join(",")}])"><b>${falta.length > 2 ? falta.length + " dias" : falta.map(k => D[k]).join(", ")}</b>falta justificar</button>` : ""}
    ${pode ? `<button type="button" class="et-mais" title="Lançar pendência (escolha os dias)" onclick="matNovaPend('${r.id}')">＋</button>` : ""}</div>${txt}</td>`;
}
// Causas próprias da entrega de material em área industrial (pedido do MARLON, 07/12/2026), no lugar das da Semanal.
const MAT_CAUSAS = ["Material não encontrado", "Material em separação", "Aguardando RM / requisição", "Fornecedor / compra atrasada",
  "Material avariado / não conforme", "Área interditada", "Equipamento em manutenção", "Liberação / PT / segurança",
  "Acesso bloqueado / frente ocupada", "Sem transporte (caminhão)", "Sem içamento (munck / guindaste)",
  "Almoxarifado fechado / sem conferente", "Clima / chuva", "Parada da planta / emergência", "Outros"];
try { Object.assign(COR_CAUSA, {
  "Material não encontrado": "#8E24AA", "Material em separação": "#F9A825", "Aguardando RM / requisição": "#5E35B1",
  "Fornecedor / compra atrasada": "#6D4C41", "Material avariado / não conforme": "#AD1457", "Área interditada": "#C62828",
  "Equipamento em manutenção": "#D84315", "Acesso bloqueado / frente ocupada": "#00838F", "Sem transporte (caminhão)": "#1565C0",
  "Sem içamento (munck / guindaste)": "#EF6C00", "Almoxarifado fechado / sem conferente": "#455A64", "Parada da planta / emergência": "#B71C1C" }); } catch (e) {}
const matCamposPend = (p, causa) => `${chipsCausa("fCausaD", causa, MAT_CAUSAS, "Causa da não entrega")}
    <label>O que aconteceu<textarea id="fPendD" rows="3" placeholder="Ex.: caminhão não liberado, material não localizado, RM pendente…">${esc(p.texto || "")}</textarea></label>
    <label>Responsável pela tratativa<input id="fRespD" list="dl-mat-resp" value="${esc(p.r || "")}"></label>
    <label>Data da tratativa<input id="fDataD" type="date" onchange="this.value && escolherChipValor('fStatusD', 'RESOLVIDA')" value="${esc(p.d || "")}"></label>
    <div class="rotulo">Status</div>
    <div class="chips" id="fStatusD" data-v="${esc(p.s || "PENDENTE")}">${STATUS_PEND.map(x => `<button type="button" class="chip ${x === (p.s || "PENDENTE") ? "sel" : ""}" onclick="escolherChip(this)">${x}</button>`).join("")}</div>`;
const matLerPend = () => { const tx = val("fPendD").trim(), c = document.getElementById("fCausaD")?.dataset.v || "";
  return { t: tx || c ? comCausa(c, tx) : "", r: val("fRespD").trim(), d: val("fDataD"), s: document.getElementById("fStatusD")?.dataset.v || "" }; };
function matGravarPend(id, dias, p) {
  const r = matAchar(id); if (!r) return;
  const n = matCopia(r), arr = MAT_DIAS.map((_, k) => (n.dados.pend || [])[k] || null);
  dias.forEach(k => { arr[k] = p && (p.t || p.r || p.d || p.s) ? { ...p } : null; });
  n.dados.pend = arr.some(Boolean) ? arr : [];
  matGravar(n).then(ok => { if (ok) aviso(p ? `Pendência salva em ${dias.map(k => MAT_DC()[k]).join(", ")}.` : "Pendência apagada."); });
}
/** Lançar pendência em um ou mais dias (mesma janela da Semanal). */
function matNovaPend(id, diasPre = []) {
  const r = matAchar(id); if (!r || !matPodeAvanco() || !matMeu(r)) return;
  if (diasPre.length === 1 && matPend(r, diasPre[0])) return matPendDia(id, diasPre[0]);
  const falta = new Set(matDiasSemJust(r)), D = MAT_DC();
  dialogo(`Nova pendência • item ${matItens(r.semana).indexOf(r) + 1}`, `
    <div class="rotulo">Em quais dias? (pode marcar mais de um)</div>
    <div class="dias-pend" id="fDiasP" style="grid-template-columns:repeat(${MAT_DIAS.length},1fr)">${D.map((d, k) => `<button type="button" class="dia-pend ${diasPre.includes(k) ? "on" : ""} ${matPend(r, k) ? "tem" : ""} ${falta.has(k) ? "falta" : ""}" data-d="${k}" onclick="this.classList.toggle('on')">${d}<small>${curta(addDias(r.semana, k))}${matPend(r, k) ? " • tem" : falta.has(k) ? " • !" : ""}</small></button>`).join("")}</div>
    <p class="mudo" style="font-size:12px;margin:4px 0 0">Dia com "tem" já tem pendência: marcar troca pela nova. "!" = REAL. abaixo do PROG. sem justificativa.</p>
    ${matCamposPend({}, "")}`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const dias = [...document.querySelectorAll("#fDiasP .dia-pend.on")].map(b => Number(b.dataset.d));
      if (!dias.length) { aviso("Marque pelo menos um dia."); return false; }
      const p = matLerPend(); if (!p.t) { aviso("Escolha a causa ou escreva o que aconteceu."); return false; }
      matGravarPend(id, dias, p);
    } }]);
}
/** Editar ou apagar a pendência de um dia. */
function matPendDia(id, k) {
  const r = matAchar(id); if (!r) return;
  const p = matPend(r, k) || {}, c = causaDoTexto(p.t), d = matDia(r, k);
  dialogo(`Pendência • ${MAT_DC()[k]} ${curta(addDias(r.semana, k))}`, `
    <p style="margin-top:0"><b>${esc(d.p || "Item " + (matItens(r.semana).indexOf(r) + 1))}</b><br><span class="mudo">PROG. ${matTemDia(d) ? matNum(matProgDia(d)) : "—"} • REAL. ${matPctDia(d) == null ? "—" : matNum(matPctDia(d) * matProgDia(d))}</span></p>
    ${matCamposPend({ ...p, texto: c.texto }, c.explicita ? c.causa : "")}`, [
    { texto: "Cancelar" },
    ...(matPend(r, k) ? [{ texto: "Apagar", acao: () => matGravarPend(id, [k], null) }] : []),
    { texto: "Salvar", classe: "primario", acao: () => { matGravarPend(id, [k], matLerPend()); } }]);
}
/** Lista da semana, dia a dia (mesma da Semanal): cada dia abre a edição. */
function matPendSemana(id) {
  const r = matAchar(id); if (!r) return;
  const pode = matPodeAvanco() && matMeu(r), D = MAT_DC();
  const lin = D.map((dn, k) => { const iso = addDias(r.semana, k), p = matPend(r, k), c = p ? causaDoTexto(p.t) : null;
    return `<div class="lp-dia"><div class="lp-d"><b>${dn}</b><small>${curta(iso)}</small></div><div class="lp-c">${p ? `<span class="et-pend ${/RESOLV|CONCLU/i.test(p.s || "") ? "res" : ""}" style="--c:${corCausa(c.causa)}">${esc(c.causa || "Pendência")} <span class="st">${ICONE_ST(p.s)}</span></span>
      <div class="lp-t">${esc(c.texto)}</div><div class="mudo" style="font-size:12px">${[p.r ? "Resp.: " + esc(p.r) : "", p.d ? "tratativa " + dataBR(p.d) : "", esc(p.s || "")].filter(Boolean).join(" • ")}</div>` : `<span class="mudo">—</span>`}</div>
      ${pode ? `<button class="bt-txt" onclick="document.getElementById('dlg').close();setTimeout(()=>${p ? `matPendDia('${id}',${k})` : `matNovaPend('${id}',[${k}])`},0)">${p ? "Editar" : "Lançar"}</button>` : ""}</div>`; }).join("");
  dialogo(`Pendências da semana • item ${matItens(r.semana).indexOf(r) + 1}`, `<div class="lista-pend-sem">${lin}</div>`,
    pode ? [{ texto: "＋ Adicionar pendência", acao: () => { setTimeout(() => matNovaPend(id), 0); } }, { texto: "Fechar", classe: "primario" }] : [{ texto: "Fechar", classe: "primario" }]);
}
