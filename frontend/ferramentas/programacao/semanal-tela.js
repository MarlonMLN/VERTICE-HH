// ------------------------------------------------------------------ Tela
function semanasOrdenadas() { return programacoes().slice().sort((a, b) => a.inicio.localeCompare(b.inicio)); }

function irSemana(passo) {
  const l = semanasOrdenadas(), i = l.findIndex(x => x.id === estado.prog?.id);
  const alvo = l[i + passo]; if (!alvo) return;
  trocarSemana(alvo.id);
}
async function trocarSemana(id) {
  if (estado.prog?.sujo) await gravarSemana();
  // Semana passada só baixa quando é escolhida (pedido do MARLON, 14/12/2026): mostra "Carregando…" e abre quando chegar.
  estado.semana = id; estado.prog = null; desenhar();
}

/** Técnico: a programação abre só para leitura; ele toca em Editar, mexe e posta (pedido do MARLON, 15/11/2026). */
// Desde 15/11/2026 o técnico não monta mais a programação (só o administrador): a grade fica aberta só para REAL e pendências.
const leituraTecnico = P => false;
function entrarEdicaoProg() { const P = semanaDeTrabalho(); if (!P) return; fecharMenus(); estado.editandoProg = P.id; desenhar(); }
function sairEdicaoProg() {
  const P = semanaDeTrabalho(); if (!P) return;
  const n = P.linhas.filter(l => l.rascunho && l.criado_por === meuId()).length;
  if (n && !confirm(`Você tem ${n} linha(s) em rascunho ainda não postadas. Elas ficam guardadas (só você vê) até você postar.\n\nSair da edição mesmo assim?`)) return;
  estado.editandoProg = null; desenhar();
}

/**
 * Botão "Adicionar" (ação principal da barra), com lista como o "Exportar e enviar": junta Adicionar atividades, Tarefa resumo,
 * Nova atividade, Nova programação, Importar, Versões e Excluir (pedido do MARLON, 17/11/2026). Boas práticas de barra de
 * ferramentas: um botão principal só, comandos parecidos no mesmo menu com títulos de seção, e o que apaga fica separado.
 */
function barraAdicionar(P, ler) {
  const it = [];
  if (P && !ler) it.push(`<div class="menu-tit">Nesta programação</div>
    <button onclick="fecharMenus();dialogoAdicionar()">${ic("listaMais")}Atividades da Tabela…</button>
    <button onclick="fecharMenus();dialogoResumo(-1)">${ic("mais")}Tarefa resumo…</button>
    <button onclick="fecharMenus();novaAtividadeCompleta(-1)">${ic("mais")}Nova atividade (cadastra na Tabela e programa)…</button><hr>`);
  it.push(`<div class="menu-tit">Programação da semana</div><button onclick="fecharMenus();abrirNovaSemana()">${ic("mais")}Nova programação…</button>`);
  if (!ler) it.push(`<button onclick="fecharMenus();escolherPlanilha()">${ic("importar")}Importar planilha do Excel (.xlsx ou .csv)</button>
    <button onclick="fecharMenus();dialogoColar()">${ic("colar")}Colar o que copiei no Excel</button>
    <button onclick="fecharMenus();baixarModeloProgramacao()">${ic("exportar")}Baixar modelo em branco da programação</button>`);
  // O menu ⋮ saiu (pedido do MARLON, 17/11/2026; ordem da barra: semana, Técnico, Adicionar, Exibir, Exportar e enviar, Assistente, ↶↷): versões e excluir ficam aqui, o excluir separado e em vermelho.
  if (P) it.push(`<button onclick="fecharMenus();dialogoVersoes()">${ic("salvar")}Versões salvas da semana…</button>`);
  if (P && ehGerente()) it.push(`<hr><button class="perigo" onclick="fecharMenus();excluirSemana()">${ic("lixo")}Excluir programação</button>`);
  return `<div class="menu"><button class="${ler ? "bt-sec" : "bt-pri"}" onclick="alternarMenu(this)" title="Adicionar atividades, tarefa resumo, nova programação ou importar do Excel">${ic("mais")}Adicionar${ic("setaBaixo")}</button><div class="menu-lista">${it.join("")}</div></div>`;
}
function abaProgramacao() {
  const P = semanaDeTrabalho(), ler = leituraTecnico(P), edT = false;
  const l = semanasOrdenadas(), i = P ? l.findIndex(x => x.id === P.id) : -1;
  const qtd = x => (x.dados?.linhas || []).filter(a => a.t === "a").length;
  // Topo igual ao modelo aprovado pelo MARLON (06/12/2026, imagem do modelo): uma linha baixa com título, semana ‹ › numa
  // pílula, Disciplina (as visões Tabela/Kanban/Pendências saíram em 10/12/2026); à direita os avisos (exclusões, salvo), Exibir, Exportar,
  // + Adicionar e o menu ⋯ (Assistente, desfazer e refazer).
  const avisos = P ? `<span class="avisos-sem">${ehApresentador() ? `<span class="chip-av" title="Esta conta vê todas as disciplinas e só altera e dá avanço em: ${esc(estado.perfil?.disciplina || "nenhuma disciplina marcada")}">👁 Apresentador</span>` : ""}${ler ? `<span class="chip-av aviso" title="Toque em ⋯ › Editar programação para mexer">modo leitura</span>` : ""}${ehGerente() ? painelAlertasExclusao() : ""}${typeof pdChipSugestoes === "function" ? pdChipSugestoes() : ""}<span id="statusGravacao" class="status-grav chip-av"></span></span>` : "";
  const mais = [
    ler ? `<button onclick="fecharMenus();entrarEdicaoProg()">✏️ Editar programação</button>` : "",
    progSoLe() ? "" : `<button onclick="fecharMenus();dialogoPendenciaAssistente()" title="Escreva numa frase quais atividades justificar, o dia e o texto, e ele preenche as pendências">✨ Assistente de pendências</button>`,
    ler ? "" : `<button onclick="fecharMenus();desfazer(-1)" ${podePassos().voltar ? "" : "disabled"}>↶ Desfazer (Ctrl+Z)</button><button onclick="fecharMenus();desfazer(1)" ${podePassos().avancar ? "" : "disabled"}>↷ Refazer (Ctrl+Y)</button>`
  ].filter(Boolean).join("");
  // Estilo P6 (conta admin): a barra vira só ícones (pedido do MARLON, 20/12/2026). Sem Apresentação com texto, Exportar,
  // + Adicionar e ⋯; Exibir e Assistente como ícones; desfazer, refazer e zoom ficam à direita da barra de ferramentas.
  if (typeof temaP6Ativo === "function" && temaP6Ativo()) return abaProgramacaoP6(P, ler, l, i, qtd, avisos);
  const barra = `${abasProgramacao("semanal")}<div class="barra-sem">
      <h2 class="tit-sem">Programação semanal</h2>
      <div class="pilula-sem"><button class="pil-seta" title="Programação anterior" onclick="irSemana(-1)" ${i > 0 ? "" : "disabled"}>‹</button>
        <div class="menu"><button class="pil-txt" onclick="alternarMenu(this)" ${l.length || P ? "" : "disabled"}>${P ? esc(rotuloSemana(P).replace(/\/\d{4}$/, "")) + (P.nova ? " (nova)" : "") : "Nenhuma programação salva"} ▾</button>
          <div class="menu-lista"><div class="menu-tit">Programações salvas</div>
          ${l.slice().reverse().map(x => `<button class="${x.id === P?.id ? "sel" : ""}" onclick="fecharMenus();trocarSemana('${x.id}')">${esc(rotuloSemana(x))} • ${qtd(x)} atividade(s)</button>`).join("")}</div></div>
        <button class="pil-seta" title="Próxima programação" onclick="irSemana(1)" ${i >= 0 && i < l.length - 1 ? "" : "disabled"}>›</button></div>
      ${P ? `<label class="pilula-sem pil-disc">Disciplina: <select onchange="estado.verDisc=this.value;desenhar()"><option value="">Todas</option>${discsDaSemana(P).map(x => `<option value="${x.i}" ${String(estado.verDisc) === String(x.i) ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</select></label>` : ""}
      <span class="espaco"></span>
      ${avisos}
      ${P ? botaoApresProg() : ""}
      ${P ? `<div class="menu"><button class="bt-sec" onclick="alternarMenu(this)" title="Agrupar pelos níveis das tarefas resumo (como o Mostrar nível de estrutura do MS Project) e escolher as colunas">Exibir ▾</button><div class="menu-lista">
        <div class="menu-tit">Agrupar: mostrar até</div>
        <button onclick="fecharMenus();mostrarNivel(1)">Nível 1 (só os resumos N1)</button><button onclick="fecharMenus();mostrarNivel(2)">Nível 2</button><button onclick="fecharMenus();mostrarNivel(3)">Nível 3 (todos os resumos)</button>
        <button onclick="fecharMenus();mostrarNivel(0)">Todas as atividades (desagrupar)</button><hr>
        <div class="menu-tit">Colunas</div><button onclick="fecharMenus();alternarPendencias()">${colsOcultas.has("PENDÊNCIAS POR DIA") ? "Mostrar" : "Ocultar"} coluna de pendências</button><button onclick="fecharMenus();dialogoColunas()">Mostrar ou ocultar colunas…</button><hr>
        <div class="menu-tit">Ver também</div><button onclick="fecharMenus();trocarSub('producao')">Apontamentos de produção</button></div></div>
      <div class="menu"><button class="bt-sec" onclick="alternarMenu(this)" title="Enviar o avanço do dia por e-mail e exportar a programação">Exportar ▾</button><div class="menu-lista">
        ${ehGerente() ? `<div class="menu-tit">Enviar</div><button onclick="fecharMenus();dialogoEnviarAvanco()">✉️ Enviar avanço do dia</button>` : ""}
        <div class="menu-tit">Exportar</div>
        <button onclick="fecharMenus();baixarExcel()">${ic("salvar")}Programação em Excel</button><button onclick="fecharMenus();baixarPdf()">${ic("salvar")}Programação em PDF</button>
        <button onclick="fecharMenus();pdfProgReal()">${ic("salvar")}Resumo em PDF</button>
        ${ehGerente() ? `<div class="menu-tit">Configurar</div><button onclick="fecharMenus();dialogoEmailCfg()">⚙️ E-mail do avanço do dia…</button><button onclick="abrirCoresSem()">🎨 Cores dos níveis…</button>` : ""}</div></div>` : ""}
      ${barraAdicionar(P, ler).replace(`${ic("mais")}Adicionar${ic("setaBaixo")}`, "+ Adicionar ▾")}
      ${mais ? `<div class="menu"><button class="bt-mais-sem" title="Mais opções" onclick="alternarMenu(this)">⋯</button><div class="menu-lista">${mais}</div></div>` : ""}
    </div>`;
  if (!P) return `<div class="tela-prog">${barra}${semProgramacao()}<div style="text-align:center;margin-top:16px"><button class="primario" onclick="abrirNovaSemana()">Nova programação</button></div></div>`;
  const ativ = P.linhas.filter(x => x.t === "a");
  setTimeout(mostrarStatus, 0);
  return `<div class="tela-prog">${barra}
    ${ehGerente() ? painelAguardando(P) : ""}
    ${ler ? "" : barraSelecao(P)}
    ${ativ.length || P.linhas.length ? `<div class="grade-prog${ler ? " trava" : ""}">${gradeSemana(P)}</div>${progRodapeZoom()}` :
      `<div class="cartao vazio"><b>Programação vazia</b><br>Crie uma tarefa resumo e, embaixo dela, escolha as atividades já cadastradas na Tabela.<br><br><button class="primario" onclick="dialogoResumo(-1)">Tarefa resumo</button> <button onclick="dialogoAdicionar()">Adicionar atividades</button></div>`}
  </div>`;
}

/** Topo da Semanal no estilo P6: semana, disciplina e os comandos como ícones (pedido do MARLON, 20/12/2026). */
const ICO_PROG_P6 = {
  exibir: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  assist: '<path d="M11 3l1.8 4.7 4.7 1.8-4.7 1.8L11 16l-1.8-4.7L4.5 9.5l4.7-1.8z"/><path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 7l9 6 9-6"/>',
  tabela: '<path d="M4 6h10M4 12h10M4 18h6"/><path d="M18 13v7M14.5 16.5h7"/>',
  resumo: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M8 13h12M8 18h9M5 9v9"/>',
  atividade: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/>',
  semana: '<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4M12 13v6M9 16h6"/>',
  importar: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M12 10v7M9 14l3 3 3-3"/>',
  colar: '<rect x="6" y="4" width="12" height="17" rx="1"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h4"/>',
  modelo: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 12h8M8 16h5"/>',
  versoes: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>'
};
function abaProgramacaoP6(P, ler, l, i, qtd, avisos) {
  const ico = k => icoP6(ICO_PROG_P6[k]);
  const bt = (k, tit, acao, cls = "") => `<button class="p6-ico ${cls}" title="${esc(tit)}" aria-label="${esc(tit)}" onclick="${acao}">${ico(k)}</button>`;
  const sep = `<i class="p6-sep"></i>`;
  // Comandos do antigo "+ Adicionar", um ícone para cada.
  const add = [];
  if (P && !ler) add.push(bt("tabela", "Adicionar atividades da Tabela", "dialogoAdicionar()"), bt("resumo", "Nova tarefa resumo", "dialogoResumo(-1)"),
    bt("atividade", "Nova atividade (cadastra na Tabela e programa)", "novaAtividadeCompleta(-1)"));
  add.push(bt("semana", "Nova programação", "abrirNovaSemana()"));
  if (!ler) add.push(bt("importar", "Importar planilha do Excel (.xlsx ou .csv)", "escolherPlanilha()"), bt("colar", "Colar o que copiei no Excel", "dialogoColar()"),
    bt("modelo", "Baixar modelo em branco da programação", "baixarModeloProgramacao()"));
  if (P) add.push(bt("versoes", "Versões salvas da semana", "dialogoVersoes()"));
  if (P && ehGerente()) add.push(bt("lixo", "Excluir programação", "excluirSemana()", "p6-ico-perigo"));
  // Exibir: o mesmo menu de antes, aberto por um ícone.
  const exibir = P ? `<div class="menu"><button class="p6-ico" onclick="alternarMenu(this)" title="Exibir: agrupar pelos níveis e escolher as colunas" aria-label="Exibir">${ico("exibir")}</button><div class="menu-lista">
        <div class="menu-tit">Agrupar: mostrar até</div>
        <button onclick="fecharMenus();mostrarNivel(1)">Nível 1 (só os resumos N1)</button><button onclick="fecharMenus();mostrarNivel(2)">Nível 2</button><button onclick="fecharMenus();mostrarNivel(3)">Nível 3 (todos os resumos)</button>
        <button onclick="fecharMenus();mostrarNivel(0)">Todas as atividades (desagrupar)</button><hr>
        <div class="menu-tit">Colunas</div><button onclick="fecharMenus();alternarPendencias()">${colsOcultas.has("PENDÊNCIAS POR DIA") ? "Mostrar" : "Ocultar"} coluna de pendências</button><button onclick="fecharMenus();dialogoColunas()">Mostrar ou ocultar colunas…</button><hr>
        <div class="menu-tit">Ver também</div><button onclick="fecharMenus();trocarSub('producao')">Apontamentos de produção</button></div></div>` : "";
  // Assistente como ícone: pendências e alterar várias atividades de uma vez (tipo, supervisor, encarregado).
  const ass = [
    P && !progSoLe() ? `<button onclick="fecharMenus();dialogoPendenciaAssistente()">✨ Assistente de pendências</button>` : "",
    P && !ler ? `<button onclick="fecharMenus();dialogoAlterarEmLote()">Tipo, supervisor e encarregado em várias atividades…</button>` : ""].filter(Boolean).join("");
  const assist = ass ? `<div class="menu"><button class="p6-ico" onclick="alternarMenu(this)" title="Assistente" aria-label="Assistente">${ico("assist")}</button><div class="menu-lista"><div class="menu-tit">Assistente</div>${ass}</div></div>` : "";
  const email = P && ehGerente() ? bt("email", "Enviar a programação (avanço do dia) por e-mail", "dialogoEnviarAvanco()") : "";
  const editar = ler ? bt("editar", "Editar programação", "entrarEdicaoProg()") : "";
  const barra = `${abasProgramacao("semanal")}<div class="barra-sem">
      <h2 class="tit-sem">Programação semanal</h2>
      <div class="pilula-sem"><button class="pil-seta" title="Programação anterior" onclick="irSemana(-1)" ${i > 0 ? "" : "disabled"}>‹</button>
        <div class="menu"><button class="pil-txt" onclick="alternarMenu(this)" ${l.length || P ? "" : "disabled"}>${P ? esc(rotuloSemana(P).replace(/\/\d{4}$/, "")) + (P.nova ? " (nova)" : "") : "Nenhuma programação salva"} ▾</button>
          <div class="menu-lista"><div class="menu-tit">Programações salvas</div>
          ${l.slice().reverse().map(x => `<button class="${x.id === P?.id ? "sel" : ""}" onclick="fecharMenus();trocarSemana('${x.id}')">${esc(rotuloSemana(x))} • ${qtd(x)} atividade(s)</button>`).join("")}</div></div>
        <button class="pil-seta" title="Próxima programação" onclick="irSemana(1)" ${i >= 0 && i < l.length - 1 ? "" : "disabled"}>›</button></div>
      ${P ? `<label class="pilula-sem pil-disc">Disciplina: <select onchange="estado.verDisc=this.value;desenhar()"><option value="">Todas</option>${discsDaSemana(P).map(x => `<option value="${x.i}" ${String(estado.verDisc) === String(x.i) ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</select></label>` : ""}
      <span class="espaco"></span>
      ${avisos}
      ${[editar + exibir + assist + email, add.join("")].filter(Boolean).join(sep)}
    </div>`;
  if (!P) return `<div class="tela-prog">${barra}${semProgramacao()}<div style="text-align:center;margin-top:16px"><button class="primario" onclick="abrirNovaSemana()">Nova programação</button></div></div>`;
  const ativ = P.linhas.filter(x => x.t === "a");
  setTimeout(mostrarStatus, 0);
  return `<div class="tela-prog">${barra}
    ${ehGerente() ? painelAguardando(P) : ""}
    ${ler ? "" : barraSelecao(P)}
    ${ativ.length || P.linhas.length ? `<div class="grade-prog${ler ? " trava" : ""}">${gradeSemana(P)}</div>${progRodapeZoom()}` :
      `<div class="cartao vazio"><b>Programação vazia</b><br>Crie uma tarefa resumo e, embaixo dela, escolha as atividades já cadastradas na Tabela.<br><br><button class="primario" onclick="dialogoResumo(-1)">Tarefa resumo</button> <button onclick="dialogoAdicionar()">Adicionar atividades</button></div>`}
  </div>`;
}

/**
 * Assistente › Tipo, supervisor e encarregado em várias atividades de uma vez (pedido do MARLON, 20/12/2026).
 * Marca as atividades (já vêm marcadas as que estão selecionadas na grade), escolhe o que mudar e aplica.
 * Campo em branco = não muda. O tipo segue a mesma regra da janela da atividade: só os cadastrados na disciplina
 * de cada atividade (os outros ficam como estavam e são avisados) e a unidade passa a ser a do tipo cadastrado.
 */
function dialogoAlterarEmLote() {
  const P = semanaDeTrabalho(); if (!P) return;
  if (!ehGerente() && semanaTravadaEdicao(P.inicio)) return aviso("Programação da semana vigente ou de semana passada: esta conta não pode alterar.");
  const dentro = escopoDisc(P.linhas, true), ks = chavesLinhas(P.linhas), sel = estado.selLinhas || new Set();
  const lista = linhasVisiveis(P).filter(({ l, i }) => l.t === "a" && dentro.has(i) && linhaMinha(l));
  if (!lista.length) return aviso("Nenhuma atividade desta programação pode ser alterada por esta conta.");
  const marcadaAntes = lista.some(({ i }) => sel.has(ks[i]));
  const item = ({ l, i }) => `<label class="item-atv" data-busca="${esc(semAcento([l.edt, l.atividade, l.tipo, l.supervisor, l.encarregado, l.disciplina, l.ativo].join(" ")))}">
      <input type="checkbox" data-i="${i}" ${!marcadaAntes || sel.has(ks[i]) ? "checked" : ""} onchange="contarLote()"><span><b>${esc(l.atividade || "")}</b><br>
      <span class="mudo">${esc([l.edt, l.disciplina, l.tipo, l.supervisor, l.encarregado].filter(Boolean).join(" • "))}</span></span></label>`;
  dialogo("Tipo, supervisor e encarregado em várias atividades", `
    <p class="mudo" style="margin-top:0">Marque as atividades e preencha só o que quer mudar. Campo em branco fica como está em cada atividade.</p>
    <div class="duas"><label>Tipo<input id="fLtTip" list="dl-tipo" placeholder="(não muda)"></label><span></span></div>
    <div class="duas"><label>Supervisor<input id="fLtSup" list="dl-supervisor" placeholder="(não muda)" ${LISTA_TODA}></label>
      <label>Encarregado<input id="fLtEnc" list="dl-encarregado" placeholder="(não muda)" ${LISTA_TODA} onchange="if(!val('fLtSup').trim())encarregadoMudou('fLtEnc','fLtSup',true)"></label></div>
    <div class="assist-barra"><span class="rotulo" style="margin:0" id="ltConta"></span>
      <span><button class="link" onclick="marcarLote(true)">marcar todas</button> • <button class="link" onclick="marcarLote(false)">desmarcar</button></span></div>
    <input id="fBuscaAtv" placeholder="Buscar por atividade, ID, tipo, supervisor, encarregado" oninput="filtrarItens(this.value)">
    <div class="lista-atv">${lista.map(item).join("")}</div>
    ${["tipo", "supervisor", "encarregado"].map(opcoesDe).join("")}`, [
    { texto: "Cancelar" },
    { texto: "Aplicar", classe: "primario", acao: () => aplicarLote(P) }]);
  contarLote();
}
function marcarLote(on) { document.querySelectorAll(".lista-atv label.item-atv").forEach(lb => { if (!lb.classList.contains("oculto")) lb.querySelector("input").checked = on; }); contarLote(); }
function contarLote() { const n = document.querySelectorAll(".lista-atv input[data-i]:checked").length, el = document.getElementById("ltConta"); if (el) el.textContent = `${n} atividade(s) marcada(s)`; }
function aplicarLote(P) {
  const idx = [...document.querySelectorAll(".lista-atv input[data-i]:checked")].map(c => Number(c.dataset.i));
  const tip = val("fLtTip").trim(), sup = val("fLtSup").trim(), enc = val("fLtEnc").trim();
  if (!idx.length) { aviso("Marque pelo menos uma atividade."); return false; }
  if (!tip && !sup && !enc) { aviso("Preencha o tipo, o supervisor ou o encarregado."); return false; }
  if (P !== semanaDeTrabalho()) { aviso("A programação mudou enquanto a janela estava aberta. Nada foi alterado."); return; }
  const recusadas = new Set(); let n = 0;
  idx.forEach(i => {
    const l = P.linhas[i]; if (!l || l.t !== "a") return;
    let mudou = false;
    if (tip) {
      const ok = tipoPermitido(l.disciplina, tip);
      if (ok === null) recusadas.add(l.disciplina || "sem disciplina");
      else { l.tipo = ok; const u = typeof unidadeDoTipo === "function" ? unidadeDoTipo(ok) : ""; if (u) l.und = u; mudou = true; }
    }
    if (sup) { l.supervisor = sup; mudou = true; }
    if (enc) { l.encarregado = enc; mudou = true; }
    if (mudou) n++;
  });
  if (n) alterou();
  aviso(`${n} atividade(s) alterada(s).` + (recusadas.size ? ` O tipo "${tip}" não está cadastrado para ${[...recusadas].join(", ")}: nessas atividades o tipo ficou como estava.` : ""));
}

function classificar(k) { estado.ordem = k; fecharMenus(); desenhar(); }
function chaveOrdem(l, k) { return k === "prog" ? somar(l.prog) : k === "real" ? somar(l.real) : String(l[k] || "").toLowerCase(); }


/**
 * Filtro por disciplina da Semanal (pedido do MARLON, 30/11/2026): mostra só o bloco N1 da disciplina escolhida, na ordem
 * fixa e sem mexer na organização. É só visual: nada é gravado. -1 = todas.
 */
function filtroDiscProg() {
  const v = estado.verDisc; if (v === undefined || v === null || v === "") return -1;
  const n = Number(v); return n >= 0 && n < ordemBlocos().length ? n : -1;
}
/** Bloco (posição na ordem das disciplinas) de cada linha: o N1 dá o bloco; N2/N3 com disciplina escolhida trocam o dele. */
function blocoDasLinhas(linhas) {
  const out = [], pilha = [];
  linhas.forEach((l, i) => {
    if (l.t === "r") {
      const nv = Number(l.nivel) || 1;
      while (pilha.length && pilha[pilha.length - 1].nv >= nv) pilha.pop();
      const pai = pilha.length ? pilha[pilha.length - 1].b : -1;
      let b;
      if (nv === 1) { const ab = []; for (let j = i + 1; j < linhas.length && !(linhas[j].t === "r" && (Number(linhas[j].nivel) || 1) === 1); j++) if (linhas[j].t === "a") ab.push(linhas[j]); b = blocoDoResumo(l, ab); }
      else b = discDoResumo(l) >= 0 ? discDoResumo(l) : pai;
      pilha.push({ nv, b }); out.push(b);
    } else out.push(pilha.length ? pilha[pilha.length - 1].b : casaBloco(l.disciplina));
  });
  return out;
}
/** Disciplinas que têm bloco nesta semana, na ordem fixa. */
function discsDaSemana(P) {
  const L = P?.linhas || [], bl = blocoDasLinhas(L), nome = new Map();
  // Nome como o técnico escreveu no N1 da semana (com acento); sem N1, o nome do cadastro.
  L.forEach((l, i) => { if (bl[i] >= 0 && !nome.has(bl[i]) && l.t === "r" && (Number(l.nivel) || 1) === 1) nome.set(bl[i], l.titulo); });
  bl.forEach(b => { if (b >= 0 && !nome.has(b)) nome.set(b, ordemBlocos()[b]?.nome || ""); });
  return ordemBlocos().map((o, i) => ({ i, nome: nome.get(i) })).filter(x => nome.has(x.i));
}
/** Linhas como aparecem: na ordem manual, com as tarefas resumo; classificada, só as atividades. */
function linhasVisiveis(P) {
  const esc0 = escopoDisc(P.linhas), blocos = blocoDasLinhas(P.linhas), fd = filtroDiscProg();
  const comIndice = P.linhas.map((l, i) => ({ l, i })).filter(x => esc0.has(x.i) && (fd < 0 || blocos[x.i] === fd));
  if (estado.ordem === "manual") return comIndice;
  const k = estado.ordem, d = estado.ordemDesc ? -1 : 1;
  return comIndice.filter(x => x.l.t === "a").sort((a, b) => {
    const x = chaveOrdem(a.l, k), y = chaveOrdem(b.l, k);
    return (typeof x === "number" ? x - y : x.localeCompare(y, "pt-BR")) * d || a.i - b.i;
  });
}

// Resumos recolhidos na Semanal (fica guardado neste navegador).
const recolhidos = new Set((() => { try { return JSON.parse(localStorage.getItem("vertice_recolhidos") || "[]"); } catch (e) { return []; } })());
function chaveResumo(l) { return (l.nivel || 1) + "|" + (l.titulo || ""); }
/**
 * Agrupar como o MS Project (Mostrar › Nível de estrutura): n = 1, 2 ou 3 recolhe os resumos desse nível
 * e abaixo, deixando os de cima abertos; n = 0 abre tudo. Depois, cada seta abre ou fecha um grupo só.
 */
function mostrarNivel(n) {
  fecharMenus();
  const P = semanaDeTrabalho(); if (!P) return;
  P.linhas.filter(l => l.t === "r").forEach(l => {
    const k = chaveResumo(l), nv = l.nivel || 1;
    if (n && nv >= n) recolhidos.add(k); else recolhidos.delete(k);
  });
  try { localStorage.setItem("vertice_recolhidos", JSON.stringify([...recolhidos])); } catch (e) {}
  // Agrupar só existe na ordem manual (com as tarefas resumo).
  if (estado.ordem !== "manual") { estado.ordem = "manual"; estado.ordemDesc = false; }
  desenhar();
}
function alternarResumo(i) {
  const k = chaveResumo(estado.prog.linhas[i]);
  if (recolhidos.has(k)) recolhidos.delete(k); else recolhidos.add(k);
  try { localStorage.setItem("vertice_recolhidos", JSON.stringify([...recolhidos])); } catch (e) {}
  desenhar();
}
/**
 * Largura das colunas da Semanal ajustável: arrastar a borda direita do cabeçalho; duplo clique volta ao automático.
 * A largura fica salva neste navegador (localStorage "vertice_larguras"), por coluna.
 */
const CHAVE_LARG = "vertice_larguras", LARG_DIA = 92;
function largurasSalvas() { try { return JSON.parse(localStorage.getItem(CHAVE_LARG) || "{}") || {}; } catch { return {}; } }
function salvarLarguras(o) { try { localStorage.setItem(CHAVE_LARG, JSON.stringify(o)); } catch {} }
function larguraColunas() {
  const t = document.querySelector("table.prog.app");
  if (!t) return;
  const ths = [...t.querySelectorAll("thead tr:first-child th[data-col]")], salvas = largurasSalvas();
  if (!ths.length) return;
  // Mede no automático e depois fixa: colunas não ajustadas ficam como estavam.
  // Colunas dos dias (SEG–DOM) têm largura fixa e igual, cabendo "000,000%"; não se ajustam à mão.
  const ehDia = th => th.classList.contains("dia-c");
  // Largura automática medida uma vez por semana aberta e guardada: medir a tabela inteira no automático a cada
  // redesenho (cada lançamento, cada atualização) travava a Semanal grande.
  const cache = estado._largAuto || (estado._largAuto = {}), ck = c => (estado.prog?.id || "") + "|" + c;
  // Medir com a tabela inteira no automático levava ~1 s numa semana com 600 atividades (21/12/2026): mede só com as
  // primeiras 60 atividades à mostra (classe .medindo), todas as colunas de uma vez, e guarda.
  if (ths.some(th => !cache[ck(th.dataset.col)])) {
    t.classList.add("medindo");
    ths.forEach(th => { cache[ck(th.dataset.col)] = cache[ck(th.dataset.col)] || th.getBoundingClientRect().width; });
    t.classList.remove("medindo");
  }
  const auto = th => cache[ck(th.dataset.col)];
  const w = ths.map(th => ehDia(th) ? LARG_DIA : th.classList.contains("farol-c") ? 22 : th.classList.contains("arv-c") ? Number(th.dataset.w) || 16 : th.classList.contains("acoes-c") ? 96 : Math.max(30, Math.round(salvas[th.dataset.col] || auto(th))));
  const cg = document.createElement("colgroup");
  w.forEach(x => { const c = document.createElement("col"); c.style.width = x + "px"; cg.appendChild(c); });
  t.prepend(cg);
  t.classList.add("fixa"); t.style.width = w.reduce((a, b) => a + b, 0) + "px";
  // Segunda linha do cabeçalho (SEG, TER…) fica logo abaixo da primeira, qualquer que seja a altura dela.
  const r1 = t.querySelector("thead tr:first-child th.n:not([rowspan])"), h1 = r1 ? Math.round(r1.getBoundingClientRect().height) : 24;
  t.querySelectorAll("thead tr:nth-child(2) th").forEach(th => { th.style.top = h1 + "px"; });
  ths.forEach((th, i) => {
    if (ehDia(th)) return;
    const h = document.createElement("span"); h.className = "alca-col"; h.title = "Arraste para ajustar a largura (duplo clique: automático)";
    h.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation();
      const col = cg.children[i], x0 = e.clientX, w0 = col.getBoundingClientRect().width || w[i], tw0 = t.getBoundingClientRect().width;
      h.setPointerCapture(e.pointerId); document.body.classList.add("arrastando-col");
      const mover = ev => { const nw = Math.max(30, Math.round(w0 + ev.clientX - x0)); col.style.width = nw + "px"; t.style.width = (tw0 - w0 + nw) + "px"; };
      const soltar = () => {
        h.removeEventListener("pointermove", mover); h.removeEventListener("pointerup", soltar); h.removeEventListener("pointercancel", soltar);
        document.body.classList.remove("arrastando-col");
        const o = largurasSalvas(); o[th.dataset.col] = parseInt(col.style.width, 10); salvarLarguras(o);
      };
      h.addEventListener("pointermove", mover); h.addEventListener("pointerup", soltar); h.addEventListener("pointercancel", soltar);
    });
    h.addEventListener("dblclick", e => { e.stopPropagation(); const o = largurasSalvas(); delete o[th.dataset.col]; salvarLarguras(o); estado._largAuto = {}; desenhar(); });
    th.appendChild(h);
  });
}

/**
 * A Semanal reflete a Tabela: o que estiver vazio na linha da semana (unidade, desenho, ativo, disciplina,
 * tipo, ID cronograma, supervisor, encarregado, descrição) vem do cadastro da atividade na Tabela.
 */
function mapaTabela() { try { return new Map(atividadesTablet().map(a => [a.id, a])); } catch (e) { return new Map(); } }
const CAMPOS_TABELA = [["und", "unidade"], ["desenho", "projetoCodigo"], ["ativo", "area"], ["disciplina", "disciplina"], ["tipo", "tipo"], ["edt", "edt"], ["supervisor", "supervisorNome"], ["encarregado", "encarregadoNome"], ["atividade", "descricao"]];
function comTabela(l, tab) {
  if (!l || l.t !== "a") return l;
  const a = tab.get(l.id);
  let r = l;
  if (a) for (const [k, ka] of CAMPOS_TABELA) {
    const v = a[ka];
    if (!String(l[k] ?? "").trim() && v != null && String(v).trim()) { if (r === l) r = { ...l }; r[k] = String(v); }
  }
  if (r.tipo && typeof tipoUndCadastrados === "function") { const c = tipoUndCadastrados(r.tipo, r.und); if (c.tipo !== r.tipo || c.und !== r.und) r = { ...r, tipo: c.tipo, und: c.und }; }
  return r;
}
function refletirTabela(linhas) { const tab = mapaTabela(); return (linhas || []).map(l => comTabela(l, tab)); }

/** Célula das colunas fixas da linha de atividade na Semanal. */
function celulaFixa(c, l, i, wbs) {
  switch (c) {
    case "EDT / WBS": return `<td rowspan="2" class="wbs">${esc(wbs)}${seloLinha(l)}</td>`;
    case "ID CRONOGRAMA": return `<td rowspan="2" class="edt"><input id="e${i}" value="${esc(l.edt)}" placeholder="ID" ${linhaMinha(l) ? "" : "disabled"} onchange="mudarCampo(${i},'edt',this.value.toUpperCase())"></td>`;
    // Número do projeto só aqui (não repete na descrição): clicar abre o projeto.
    case "DESENHO": return `<td rowspan="2">${l.desenho ? `<span class="link-des" role="button" onclick="abrirProjetoProg(null, this.dataset.c)" data-c="${esc(l.desenho)}" title="Abrir o projeto">${esc(l.desenho)}</span>` : ""}</td>`;
    case "ATIVO": return `<td rowspan="2">${esc(l.ativo)}</td>`;
    case "DISCIPLINA": return `<td rowspan="2">${esc(l.disciplina)}</td>`;
    case "TIPO": return `<td rowspan="2" class="esq">${esc(l.tipo)}</td>`;
    // Produção, Qualidade, apropriador e cliente não editam a atividade: tocar nela abre os comentários (no tablet não existe
    // passar o mouse por cima). Só técnicos, administrador e cliente comentam; os outros só leem (pedido do MARLON, 25/11/2026).
    case "ATIVIDADE": { const soCom = !ehGerente() && (nivelFerr("programacao") < 4 || !linhaMinha(l)), com = podeComentar();
      return `<td rowspan="2" class="larga clicavel" style="padding-left:${10 + 16 * l.recuo}px" onclick="${soCom ? `dialogoComentarios('${l.id}')` : `dialogoAtividade(${i})`}" title="${soCom ? (com ? "Toque para ver e fazer comentários" : "Toque para ver os comentários") : "Toque para editar a atividade"}">${esc(l.atividade) || "<i class='mudo'>sem descrição</i>"}
        <div class="linha-com">${seloComentarios(l.id)}${com ? `<button class="bt-com ${soCom ? "sempre" : ""}" title="Comentar nesta atividade" onclick="event.stopPropagation();dialogoComentarios('${l.id}')">💬 Comentar</button>` : ""}</div></td>`; }
    case "UND": return `<td rowspan="2" class="und">${esc(l.und)}</td>`;
    case "ÍNDICE": return pdCelulaIndice(l, i);
    case "PONDERAÇÃO DO ÍNDICE": return pdCelulaPond(l, i);
    case "HH PROG.": return pdCelulaHH(l);
    // Foto + "Fulano editou esta atividade" nesta coluna (pedido do MARLON, 25/11/2026).
    // Padrão do MARLON (25/11/2026): foto (ou iniciais) redonda, nome em negrito e, embaixo, a data e a hora da alteração.
    case "ALTERADO POR": { const quando = l.por_em || l.em;
      // Conta não administradora nunca vê o nome de OUTRO técnico (pedido do MARLON, 03/12/2026: o Renildo aparecia na conta do Ray).
      if (porDeOutroTecnico(l)) return `<td rowspan="2" class="por"></td>`;
      return `<td rowspan="2" class="por">${l.por ? `<div class="editou" title="${esc(l.por)} editou esta atividade">${avatarConta(l.por_id, l.por, 32)}<span><b>${esc(l.por)}</b>${quando ? `<small>${dataExtenso(quando)}</small>` : ""}</span></div>` : ""}</td>`; }
    case "SUPERVISOR": return `<td rowspan="2">${esc(l.supervisor)}</td>`;
    case "ENCARREGADO": return `<td rowspan="2">${esc(l.encarregado)}</td>`;
  }
  return "";
}
/**
 * Grade da Semanal (melhorias pedidas pelo MARLON em 06/12/2026):
 * - uma linha por atividade: PROG. (azul, pequeno) em cima e REAL (negrito) embaixo na mesma célula do dia;
 * - desenho, ativo, disciplina e tipo numa linha cinza embaixo da atividade (as colunas continuam em Exibir › Colunas);
 * - farol da atividade (bolinha) e coluna % SEM.;
 * - resumo com barra de % realizado e total por unidade: nunca soma t + m + %;
 * - as 7 colunas de pendências viraram uma, com uma etiqueta por dia (dialogoNovaPendencia / dialogoPendenciasSemana).
 */
const COLS_SUB = ["DESENHO", "ATIVO", "DISCIPLINA", "TIPO"];
/** Unidade da atividade para os totais ("" vira "—"). */
const undChave = l => String(l?.und || "").trim().toLowerCase() || "—";
/** Totais por unidade de uma lista de atividades: [{ und, p, r, l }] na ordem em que aparecem. */
function totaisPorUnidade(ativ) {
  const m = new Map();
  ativ.forEach(a => { const k = undChave(a); if (!m.has(k)) m.set(k, { und: String(a.und || "").trim() || "—", p: 0, r: 0, l: a, pd: vazio7().map(() => 0), rd: vazio7().map(() => 0) });
    const x = m.get(k); x.p += somar(a.prog); x.r += somar(a.real); for (let d = 0; d < 7; d++) { x.pd[d] += Number(a.prog[d]) || 0; x.rd[d] += Number(a.real[d]) || 0; } });
  return [...m.values()];
}
/** % realizado de uma lista: uma unidade = R ÷ P; unidades diferentes = média do % de cada atividade (cada uma pesa igual). */
function pctRealizado(ativ, d = null) {
  const pr = a => d == null ? [somar(a.prog), somar(a.real)] : [Number(a.prog[d]) || 0, Number(a.real[d]) || 0];
  const com = ativ.filter(a => pr(a)[0] > 0); if (!com.length) return null;
  if (totaisPorUnidade(com).length === 1) { const p = com.reduce((s, a) => s + pr(a)[0], 0), r = com.reduce((s, a) => s + pr(a)[1], 0); return r / p * 100; }
  return com.reduce((s, a) => s + pr(a)[1] / pr(a)[0], 0) / com.length * 100;
}
/**
 * % SEM. da atividade = REAL ÷ PROG. da semana. O campo "avanco" é uma cópia do % da Tabela/tablet no momento em que a
 * atividade entrou na semana (quase sempre 0) e não pode esconder o avanço lançado: só vale quando a semana não tem PROG.
 * (MARLON, 14/12/2026: atividade com 2,10 / 2,11 aparecia 0,00%).
 */
function pctSemAtv(l, tp = somar(l.prog), tr = somar(l.real)) {
  if (tp > 0) return tr / tp * 100;
  return l.avanco != null && l.avanco !== "" && Number.isFinite(Number(l.avanco)) ? Number(l.avanco) : null;
}
const corPctSem = v => v == null ? "" : v > 100.01 ? "#1F4E79" : v >= 90 ? "#1E7B3A" : v >= 75 ? "#BF8F00" : "#C00000";
/** Farol: verde cumpriu, amarelo abaixo em algum dia que já passou, vermelho nada realizado no que já devia ter sido feito. */
function farolAtv(l, P, hojeIso) {
  const tp = somar(l.prog), tr = somar(l.real); if (!(tp > 0)) return "";
  const passou = [0, 1, 2, 3, 4, 5, 6].filter(d => (Number(l.prog[d]) || 0) > 0 && addDias(P.inicio, d) <= hojeIso);
  if (tr >= tp) return `<span class="farol verde" title="Cumpriu o programado da semana"></span>`;
  if (!passou.length) return `<span class="farol cinza" title="Ainda não começou"></span>`;
  const pAte = passou.reduce((s, d) => s + (Number(l.prog[d]) || 0), 0), rAte = passou.reduce((s, d) => s + (Number(l.real[d]) || 0), 0);
  if (rAte >= pAte) return `<span class="farol verde" title="Em dia até hoje"></span>`;
  return rAte > 0 ? `<span class="farol amarelo" title="Abaixo do programado até hoje"></span>` : `<span class="farol vermelho" title="Nada realizado do que já estava programado"></span>`;
}
const ICONE_ST = s => /RESOLV|CONCLU/i.test(s || "") ? "✓" : /TRATATIVA|ANDAMENTO/i.test(s || "") ? "↻" : "●";
/** Pendências da semana de uma atividade, agrupando dias seguidos com o mesmo texto: [{ d0, d1, p }]. */
function gruposPend(l, P) {
  const g = [];
  for (let d = 0; d < 7; d++) {
    const p = pendDoDia(l, d, addDias(P.inicio, d)); if (!p) continue;
    const u = g[g.length - 1], ig = x => [x.t, x.r, x.d, x.s].join("|");
    if (u && u.d1 === d - 1 && ig(u.p) === ig(p)) u.d1 = d; else g.push({ d0: d, d1: d, p });
  }
  return g;
}
/** Dias abaixo do programado sem pendência (até hoje, ou já lançados). O dia vigente só entra depois das 18h. */
function diasSemJust(l, P, hojeIso) {
  return [0, 1, 2, 3, 4, 5, 6].filter(d => { const iso = addDias(P.inicio, d), pv = Number(l.prog[d]) || 0, v = l.real[d], lanc = v != null && v !== "";
    return pv > 0 && (Number(v) || 0) < pv && (iso <= hojeIso || lanc) && !diaAindaAberto(iso) && !pendDoDia(l, d, iso); });
}
function etiquetaPend(gp, i) {
  const c = causaDoTexto(gp.p.t), dia = DIAS[gp.d0] + (gp.d1 > gp.d0 ? "–" + DIAS[gp.d1] : ""), res = /RESOLV|CONCLU/i.test(gp.p.s || "");
  const dica = [dia, c.causa, c.texto, gp.p.r ? "Resp.: " + gp.p.r : "", gp.p.d ? "Tratativa: " + dataBR(gp.p.d) : "", gp.p.s || ""].filter(Boolean).join(" • ");
  return `<button type="button" class="et-pend ${res ? "res" : ""}" style="--c:${corCausa(c.causa)}" title="${esc(dica)}" onclick="event.stopPropagation();dialogoPendenciasSemana(${i})"><b>${dia}</b>${esc(c.causa || "Pendência")} <span class="st">${ICONE_ST(gp.p.s)}</span></button>`;
}
function celulaPendSemana(l, i, P, hojeIso) {
  const gs = gruposPend(l, P), falta = diasSemJust(l, P, hojeIso), pode = !progSoLe() && linhaMinha(l);
  const abertas = gs.filter(g => !/RESOLV|CONCLU/i.test(g.p.s || ""));
  const txt = gs.length === 1 ? (c => `<div class="pend-txt">${esc(c.texto)}${gs[0].p.r ? ` • Resp.: ${esc(gs[0].p.r)}` : ""}${gs[0].p.d ? ` • até ${dataBR(gs[0].p.d)}` : ""}</div>`)(causaDoTexto(gs[0].p.t)) : "";
  return `<td class="fin pend-sem">${gs.length || falta.length ? "" : `<span class="mudo">Sem pendências</span> `}<div class="pend-et">${gs.map(g => etiquetaPend(g, i)).join("")}
    ${falta.length && !pode && !progSoLe() ? `<span class="et-pend falta"><b>${falta.length > 2 ? falta.length + " dias" : falta.map(d => DIAS[d]).join(", ")}</b>falta justificar</span>` : falta.length ? `<button type="button" class="et-pend falta" title="REAL abaixo do programado e sem pendência: toque para justificar" onclick="dialogoNovaPendencia(${i},[${falta.join(",")}])"><b>${falta.length > 2 ? falta.length + " dias" : falta.map(d => DIAS[d]).join(", ")}</b>falta justificar</button>` : ""}
    ${pode ? `<button type="button" class="et-mais" title="Lançar pendência (escolha os dias)" onclick="dialogoNovaPendencia(${i})">＋</button>` : ""}</div>${abertas.length === gs.length ? txt : txt}</td>`;
}
/** Janela de lançar pendência em um ou mais dias (pedido do MARLON, 06/12/2026). Grava uma por dia em pend_dias, como antes. */
function dialogoNovaPendencia(i, diasPre = []) {
  const P = estado.prog, l = P?.linhas[i]; if (!l || l.t !== "a" || soVisualizaLinha(l)) return;
  const hojeIso = hoje(), tem = d => !!pendDoDia(l, d, addDias(P.inicio, d)), falta = new Set(diasSemJust(l, P, hojeIso));
  // Um dia só e já com pendência: abre a edição daquele dia. Vários dias marcados de uma vez (ex.: os que faltam justificar) abrem a janela nova.
  if (diasPre.length === 1 && tem(diasPre[0])) return dialogoPendenciaDia(i, diasPre[0]);
  dialogo(`Nova pendência • ${esc(l.atividade || "")}`, `
    <div class="rotulo">Em quais dias? (pode marcar mais de um)</div>
    <div class="dias-pend" id="fDiasP">${DIAS.map((d, k) => `<button type="button" class="dia-pend ${diasPre.includes(k) ? "on" : ""} ${tem(k) ? "tem" : ""} ${falta.has(k) ? "falta" : ""}" data-d="${k}" onclick="this.classList.toggle('on')">${d}<small>${curta(addDias(P.inicio, k))}${tem(k) ? " • tem" : falta.has(k) ? " • !" : ""}</small></button>`).join("")}</div>
    <p class="mudo" style="font-size:12px;margin:4px 0 0">Dia com "tem" já tem pendência: marcar troca pela nova. "!" = REAL abaixo do programado sem justificativa.</p>
    ${chipsCausa("fCausaD", "")}
    <label>O que aconteceu<textarea id="fPendD" rows="3" placeholder="Ex.: chuva, falta de material, frente não liberada…"></textarea></label>
    <label>Responsável pela tratativa<input id="fRespD" list="dl-responsavel">${opcoesDe("responsavel")}</label>
    <label>Data da tratativa<input id="fDataD" type="date" onchange="this.value && escolherChipValor('fStatusD', 'RESOLVIDA')"></label>
    <div class="rotulo">Status</div>
    <div class="chips" id="fStatusD" data-v="PENDENTE">${STATUS_PEND.map(x => `<button type="button" class="chip ${x === "PENDENTE" ? "sel" : ""}" onclick="escolherChip(this)">${x}</button>`).join("")}</div>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const dias = [...document.querySelectorAll("#fDiasP .dia-pend.on")].map(b => Number(b.dataset.d));
      if (!dias.length) { aviso("Marque pelo menos um dia."); return false; }
      const tx = val("fPendD").trim(), c = document.getElementById("fCausaD")?.dataset.v || "";
      if (!tx && !c) { aviso("Escolha a causa ou escreva o que aconteceu."); return false; }
      const p = { t: comCausa(c, tx), r: val("fRespD").trim(), d: val("fDataD"), s: document.getElementById("fStatusD")?.dataset.v || "" };
      dias.forEach(d => gravarPendDia(l, d, { ...p }));
      aviso(`Pendência salva em ${dias.map(d => DIAS[d]).join(", ")}.`);
    } }
  ]);
}
/** Lista da semana, dia a dia, de uma atividade: cada dia abre a edição (mudar status, texto ou apagar). */
function dialogoPendenciasSemana(i) {
  const P = estado.prog, l = P?.linhas[i]; if (!l || l.t !== "a") return;
  const pode = !progSoLe() && linhaMinha(l);
  const lin = DIAS.map((dn, d) => { const iso = addDias(P.inicio, d), p = pendDoDia(l, d, iso), c = p ? causaDoTexto(p.t) : null;
    return `<div class="lp-dia"><div class="lp-d"><b>${dn}</b><small>${curta(iso)}</small></div><div class="lp-c">${p ? `<span class="et-pend ${/RESOLV|CONCLU/i.test(p.s || "") ? "res" : ""}" style="--c:${corCausa(c.causa)}">${esc(c.causa || "Pendência")} <span class="st">${ICONE_ST(p.s)}</span></span>
      <div class="lp-t">${esc(c.texto)}</div><div class="mudo" style="font-size:12px">${[p.r ? "Resp.: " + esc(p.r) : "", p.d ? "tratativa " + dataBR(p.d) : "", esc(p.s || "")].filter(Boolean).join(" • ")}</div>` : `<span class="mudo">—</span>`}</div>
      ${pode ? `<button class="bt-txt" onclick="document.getElementById('dlg').close();setTimeout(()=>${p ? `dialogoPendenciaDia(${i},${d})` : `dialogoNovaPendencia(${i},[${d}])`},0)">${p ? "Editar" : "Lançar"}</button>` : ""}</div>`; }).join("");
  dialogo(`Pendências da semana • ${esc(l.atividade || "")}`, `<div class="lista-pend-sem">${lin}</div>`,
    pode ? [{ texto: "＋ Adicionar pendência", acao: () => { setTimeout(() => dialogoNovaPendencia(i), 0); } }, { texto: "Fechar", classe: "primario" }] : [{ texto: "Fechar", classe: "primario" }]);
}
/** Linha cinza embaixo da atividade com as colunas que estão ocultas (desenho, ativo, disciplina, tipo). */
function subLinhaAtv(l) {
  const des = colsOcultas.has("DESENHO") && l.desenho ? `<span class="link-des" role="button" onclick="event.stopPropagation();abrirProjetoProg(null, this.dataset.c)" data-c="${esc(l.desenho)}" title="Abrir o projeto">${esc(l.desenho)}</span>` : "";
  const resto = [colsOcultas.has("ATIVO") ? l.ativo : "", [colsOcultas.has("DISCIPLINA") ? l.disciplina : "", colsOcultas.has("TIPO") ? l.tipo : ""].filter(Boolean).join(" / ")].filter(Boolean).map(esc);
  const to = l.to?.id ? `<span class="to-link-prog" title="Ligada ao Take Off pelo ID único: o REAL lançado aqui entra sozinho no item">🔗 Take Off ${esc(l.to.id)}</span>` : "";
  const t = [des, ...resto, to].filter(Boolean).join(" • ");
  return t ? `<div class="sub-atv">${t}</div>` : "";
}
function gradeSemana(P) {
  const tabela = mapaTabela(); estado.tabelaSem = tabela;
  const hojeIso = hoje(), manual = estado.ordem === "manual";
  // Colunas fixas: ÍNDICE, PONDERAÇÃO e HH PROG. depois de UND, ALTERADO POR antes de SUPERVISOR e a coluna
  // estreita do farol antes de ATIVIDADE (modelo aprovado pelo MARLON, 06/12/2026). DISTRIB. (PROG./REAL.) fica no fim.
  // Ordem pedida pelo MARLON (07/12/2026): TIPO logo depois de ATIVIDADE; DESENHO, ATIVO e DISCIPLINA logo depois de HH PROG.
  const colsGrade = ["EDT / WBS", "ID CRONOGRAMA", "ATIVIDADE", "TIPO", "UND", ...COLS_PROD, "DESENHO", "ATIVO", "DISCIPLINA", "ALTERADO POR", ...CAB.slice(8)].filter(c => !colsOcultas.has(c));
  const iAtv = colsGrade.indexOf("ATIVIDADE"); if (iAtv >= 0) colsGrade.splice(iAtv, 0, "FAROL");
  const nFixas = colsGrade.length - 1; // sem DISTRIB.
  const arvOn = manual, profArv = arvOn ? Math.max(1, ...(() => { const pr = [], ds = []; (P.linhas || []).forEach(l => { if (l.t === "r") { const nv = Math.min(3, Math.max(1, Number(l.nivel) || 1)); while (pr.length && pr[pr.length - 1] >= nv) pr.pop(); pr.push(nv); ds.push(pr.length); } else ds.push(pr.length); }); return ds; })()) : 0;
  const comObs = !colsOcultas.has("OBSERVAÇÕES"), comPend = !colsOcultas.has("PENDÊNCIAS POR DIA");
  const nFin = (comObs ? 1 : 0) + (comPend ? 1 : 0);
  const thFixa = t => t === "FAROL" ? `<th rowspan="2" data-col="FAROL" class="farol-c" title="Farol da atividade"></th>` : `<th rowspan="2" data-col="${t}" class="${t === "ATIVIDADE" ? "larga" : t === "EDT / WBS" ? "wbs" : ""}">${t}</th>`;
  const cab = `<thead><tr>${arvOn ? `<th rowspan="2" data-col="ÁRVORE" class="arv-c" data-w="${profArv * 16}"></th>` : ""}${colsGrade.map(thFixa).join("")}
      ${DIAS.map((d, i) => `<th data-col="${d}" class="n dia-c ${i >= 5 ? "fds" : ""} ${addDias(P.inicio, i) === hojeIso ? "hojec" : ""}">${curta(addDias(P.inicio, i))}</th>`).join("")}<th rowspan="2" data-col="TOTAL SEMANA" class="n">TOTAL SEMANA</th><th rowspan="2" data-col="AVANÇO">% SEM.</th>${comObs ? `<th rowspan="2" data-col="OBSERVAÇÕES">OBSERVAÇÕES</th>` : ""}${comPend ? `<th rowspan="2" data-col="PENDÊNCIAS" class="pend-sem-c">PENDÊNCIAS DA SEMANA</th>` : ""}<th rowspan="2" data-col="AÇÕES" class="acoes-c" title="Marcar, mover e excluir a linha"></th></tr>
      <tr>${DIAS.map((d, i) => `<th class="n dia-c ${i >= 5 ? "fds" : ""} ${addDias(P.inicio, i) === hojeIso ? "hojec" : ""}">${d}</th>`).join("")}</tr></thead>`;
  aplicarCoresSemanal(); // cores dos resumos N1/N2/N3 (Configurações › Cores dos níveis)
  const ksSel = chavesLinhas(P.linhas), sel = estado.selLinhas || new Set();
  const marca = i => `<input type="checkbox" class="sel-linha" title="Marcar para mover junto com outras" ${sel.has(ksSel[i]) ? "checked" : ""} onchange="marcarLinha(${i}, this.checked)">`;
  const setas = (i, apagar) => `<div class="acoes-linha">${marca(i)}${manual && !progSoLe() ? `<button class="icone alca" title="Segure e arraste para mover (marque várias para arrastar todas juntas)" onpointerdown="arrastarLinha(event,${i})"><svg viewBox="0 0 12 20" width="10" height="18" aria-hidden="true"><path d="M6 1 1 7h10zM6 19l5-6H1z" fill="currentColor"/></svg></button>` : ""}<button class="icone" title="${apagar}" onclick="removerLinha(${i},'${esc(estado.prog?.id || "")}')">✕</button></div>`;
  // Técnico: numeração EDT/WBS e somas dos resumos só com as linhas da disciplina dele.
  const vis = linhasVisiveis(P), daDisc = !veTudo() ? new Map(normalizarLinhas(vis.map(x => x.l)).map((x, k) => [vis[k].i, x])) : null;
  // Atividades de cada resumo (para a barra de % e as pendências do grupo): todas as que estão abaixo dele, mesmo recolhidas.
  const filhos = new Map(), pilha = [];
  vis.forEach(({ l, i }) => {
    if (l.t === "r") { const nv = Number(l.nivel) || 1; while (pilha.length && pilha[pilha.length - 1].nv >= nv) pilha.pop(); filhos.set(i, []); pilha.push({ nv, i }); }
    else { const a = comTabela(l, tabela); pilha.forEach(p => filhos.get(p.i).push(a)); }
  });
  // Árvore de níveis à esquerda, como no Lookahead do 6WLA (pedido do MARLON, 06/12/2026): uma faixa com a cor de cada
  // resumo acima da linha; o resumo tem a sua faixa com o − / + de recolher.
  const ancArv = new Map(), pArv = [];
  vis.forEach(({ l, i }) => {
    if (l.t === "r") { const nv = Math.min(3, Math.max(1, Number(l.nivel) || 1)); while (pArv.length && pArv[pArv.length - 1] >= nv) pArv.pop(); ancArv.set(i, [...pArv]); pArv.push(nv); }
    else ancArv.set(i, [...pArv]);
  });
  const faixaArv = (i, res) => `<td rowspan="2" class="arv-td"><div>${(ancArv.get(i) || []).map(n => `<i class="sn${n}"></i>`).join("")}${res ? `<i class="sn${Math.min(3, Math.max(1, Number(res.nivel) || 1))} eu"><button type="button" title="${recolhidos.has(chaveResumo(res)) ? "Expandir o grupo" : "Recolher o grupo"}" onclick="event.stopPropagation();alternarResumo(${i})">${recolhidos.has(chaveResumo(res)) ? "+" : "−"}</button></i>` : ""}</div></td>`;
  // Tarefas resumo recolhidas: esconde tudo abaixo até o próximo resumo de nível igual ou maior.
  let nivelOculto = 0;
  const mostrar = manual ? vis.filter(({ l }) => {
    if (nivelOculto && l.t === "r" && (l.nivel || 1) <= nivelOculto) nivelOculto = 0;
    if (nivelOculto) return false;
    if (l.t === "r" && recolhidos.has(chaveResumo(l))) nivelOculto = l.nivel || 1;
    return true;
  }) : vis;
  // Apresentador: linhas de outras disciplinas aparecem só para ver (sem campos, botões nem ações).
  const minhas = ehApresentador() ? escopoDisc(P.linhas, true) : null;
  const linhasHtml = mostrar.map(({ l: l0, i }, k) => {
    const soVer = !!minhas && !minhas.has(i), trv = soVer ? " disabled" : "";
    const l = daDisc && l0.t === "r" ? daDisc.get(i) : comTabela(l0, tabela);
    const wbs = !manual ? String(k + 1) : daDisc ? daDisc.get(i).wbs : l.wbs;
    if (l.t === "r") {
      const fs = filhos.get(i) || [], pc = pctRealizado(fs), tot = somar(l.prog), real = somar(l.real);
      const fechado = recolhidos.has(chaveResumo(l));
      const gsAb = comPend ? fs.reduce((s, a) => s + gruposPend(a, P).filter(g => !/RESOLV|CONCLU/i.test(g.p.s || "")).length, 0) : 0;
      const gsRes = comPend ? fs.reduce((s, a) => s + gruposPend(a, P).filter(g => /RESOLV|CONCLU/i.test(g.p.s || "")).length, 0) : 0;
      return `<tr class="res n${l.nivel}" data-i="${i}">${arvOn ? faixaArv(i, l) : ""}<td rowspan="2" class="wbs"><div class="wbs-res">${arvOn ? "" : `<button class="seta-res ${fechado ? "fechada" : ""}" title="${fechado ? "Expandir o grupo" : "Recolher o grupo"}" aria-expanded="${!fechado}" onclick="alternarResumo(${i})"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`}<span>${esc(wbs)}</span></div>${seloLinha(l)}</td><td colspan="${nFixas - 1}" rowspan="2" class="titulo-res" style="padding-left:${10 + 16 * l.recuo}px" ${soVer ? "" : `onclick="dialogoResumo(${i})" title="Toque para editar"`}>
          <span class="nivel">N${l.nivel}</span> <b>${esc(l.titulo) || "<i>sem título</i>"}</b>${pc != null ? `<span class="barra-res" title="${pc2(pc)} realizado"><i style="width:${Math.min(100, pc)}%;background:${corPctSem(pc)}"></i></span><span class="pct-res">${pc2(pc)}</span>` : ""}<span class="qtd">${l.atividades || fs.length} atividade(s)</span>${soVer ? "" : (ehTecnico() ? `<button class="mais-res" title="Adicionar atividade nova fora da programação (conta só no IPC)" onclick="event.stopPropagation();adicionarExtraTecnico(${i})">` : `<button class="mais-res" title="Adicionar atividades neste grupo" onclick="event.stopPropagation();dialogoAdicionar(${i})">`) + "＋ atividades</button>"}</td>
        <td class="pr p">PROG.</td>${l.prog.map(v => `<td class="n">${fmt(v)}</td>`).join("")}<td class="n tot-res"><b>${dec2(tot)}</b></td>
        <td rowspan="2" class="avanco"><b>${tot ? pc2(real / tot * 100) : "—"}</b></td>${comObs ? `<td rowspan="2"></td>` : ""}${comPend ? `<td rowspan="2" class="pend-sem">${gsAb ? `<span class="cont-pend">${gsAb} aberta(s)</span>` : ""}${gsRes ? ` <span class="mudo">• ${gsRes} resolvida(s)</span>` : ""}</td>` : ""}<td rowspan="2" class="acoes-td">${soVer ? "" : setas(i, "Excluir resumo")}</td></tr>
        <tr class="res n${l.nivel}" data-i="${i}"><td class="pr r">REAL.</td>${l.real.map(v => `<td class="n">${fmt(v)}</td>`).join("")}<td class="n tot-res"><b>${dec2(real)}</b></td></tr>`;
    }
    const tp = somar(l.prog), tr = somar(l.real), pcA = pctSemAtv(l, tp, tr);
    const fixas = colsGrade.slice(0, -1).map(c => c === "FAROL" ? `<td rowspan="2" class="farol-td">${farolAtv(l, P, hojeIso)}</td>`
      : c === "ATIVIDADE" ? celulaFixa(c, l, i, wbs).replace(/(<td[^>]*>)([\s\S]*?)(\s*<div class="linha-com">)/, (m, a, t, b) => `${a}<span class="txt-atv" title="${esc(l.atividade || "")}">${t}</span>${subLinhaAtv(l)}${b}`)
      : celulaFixa(c, l, i, wbs)).join("");
    return `<tr class="atv${soVer ? " so-ver" : ""}" data-i="${i}">${arvOn ? faixaArv(i) : ""}${fixas}
      <td class="pr p">PROG.</td>${l.prog.map((v, d) => `<td class="dia ${v ? "cp" : "cv"} ${d === 6 ? "dom" : ""}"><input id="d${i}_${d}" inputmode="decimal" value="${fmtU(v, l)}"${trv} onchange="mudarProg(${i},${d},this)" onkeydown="teclaDia(event,${i},${d})"></td>`).join("")}
      <td class="n tp tot">${totU(tp, l)}</td>
      <td rowspan="2" class="avanco"><b style="color:${corPctSem(pcA)}">${pcA != null ? pc2(pcA) : "—"}</b></td>
      ${comObs ? `<td rowspan="2" class="fin ${soVer ? "obs" : "clicavel obs"}" ${soVer ? "" : `onclick="dialogoPendencia(${i})" title="Toque para escrever observações"`}>${esc(l.pendencia || "")}</td>` : ""}
      ${comPend ? celulaPendSemana(l, i, P, hojeIso).replace("<td ", `<td rowspan="2" `) : ""}<td rowspan="2" class="acoes-td">${soVer ? "" : setas(i, "Tirar desta programação")}</td></tr>
      <tr class="atv${soVer ? " so-ver" : ""}" data-i="${i}"><td class="pr r">REAL.</td>${l.real.map((v, d) => { const c = celulaRealInfo(l, i, d, P, hojeIso);
        const campo = `<input id="r${i}_${d}" inputmode="decimal" value="${fmtRealU(v, l)}"${trv} onchange="mudarReal(${i},${d},this)" onkeydown="teclaDia(event,${i},${d})">`;
        return `<td class="${c.cls}">${campo}${soVer ? "" : c.icone}</td>`; }).join("")}<td class="n tot ${(tp > 0 ? tr >= tp : tr > 0) ? "tr" : "tz"}" title="${tp > 0 ? (tr >= tp ? "Concluiu o programado" : "Abaixo do programado") : ""}">${totU(tr, l)}</td></tr>`;
  });
  // Abertura rápida (pedido do MARLON, 21/12/2026, "continua lento para abrir a programação"): ao abrir a tela, só as
  // primeiras linhas entram na hora (enchem a tela); o resto entra logo depois, em partes (semAnexarResto), sem travar.
  const corpo = semDividirLinhas(linhasHtml);
  const ativ = vis.map(x => x.l).filter(l => l.t === "a");
  const soma = (k, d) => ativ.reduce((s, a) => s + (Number(a[k][d]) || 0), 0);
  const rodape = `<tr class="rodape">${arvOn ? `<td rowspan="2" class="arv-td"></td>` : ""}<td colspan="${nFixas}" rowspan="2" class="dir">TOTAL DO DIA</td><td class="pr p">PROG.</td>${DIAS.map((_, d) => `<td class="n tp">${fmt(soma("prog", d))}</td>`).join("")}<td class="n tp">${dec2(ativ.reduce((s, a) => s + somar(a.prog), 0))}</td><td colspan="${nFin + 1}" rowspan="2"></td><td rowspan="2" class="acoes-td"></td></tr>
    <tr class="rodape"><td class="pr r">REAL.</td>${DIAS.map((_, d) => `<td class="n tr">${fmt(soma("real", d))}</td>`).join("")}<td class="n tr">${dec2(ativ.reduce((s, a) => s + somar(a.real), 0))}</td></tr>`;
  return `<table class="prog app sem2" style="zoom:${zoomProg()}">${cab}<tbody>${corpo}${rodape}</tbody></table>`;
}

/**
 * Renderização progressiva da Semanal: numa tela recém-aberta, devolve o HTML das primeiras SEM_LOTE_INI linhas e guarda
 * o resto em estado._semResto; desenhar() chama semAnexarResto() que põe o resto antes do TOTAL DO DIA, em lotes.
 * Redesenho da mesma tela (salvar, atualizar) desenha tudo de uma vez, para devolver a rolagem no mesmo lugar.
 */
const SEM_LOTE_INI = 70, SEM_LOTE = 120;
function semDividirLinhas(linhas) {
  estado._semResto = null;
  const id = semDividirLinhas.n = (semDividirLinhas.n || 0) + 1; // todo desenho novo cancela o lote que ainda estava entrando
  if (!estado._telaNova || linhas.length <= SEM_LOTE_INI + 20) return linhas.join("");
  estado._semResto = { linhas: linhas.slice(SEM_LOTE_INI), id };
  return linhas.slice(0, SEM_LOTE_INI).join("");
}
function semAnexarResto() {
  const r = estado._semResto; if (!r) return;
  estado._semResto = null;
  const passo = () => {
    if (semDividirLinhas.n !== r.id) return; // a tela foi redesenhada: o lote velho não entra
    const t = document.querySelector("#conteudo table.prog.app tbody"); if (!t) return;
    const lote = r.linhas.splice(0, SEM_LOTE).join(""), rod = t.querySelector("tr.rodape");
    if (rod) rod.insertAdjacentHTML("beforebegin", lote); else t.insertAdjacentHTML("beforeend", lote);
    if (r.linhas.length) setTimeout(passo, 0); else { r.fim = true; if (typeof ajustarGrades === "function") ajustarGrades(); }
  };
  setTimeout(passo, 0);
}
/** A Semanal ainda está pondo linhas na tela? (para quem precisa de uma linha que pode não ter entrado ainda) */
const semRestoPendente = () => !!estado._semResto;

// Zoom igual ao do 6WLA (rodapé − 100% +), guardado no aparelho (pedido do MARLON, 26/11/2026).
function zoomProg() { let z = 1; try { z = Number(localStorage.getItem("vertice_prog_zoom")) || 1; } catch (e) {} return ZOOMS_WLA.includes(z) ? z : 1; }
function mudarZoomProg(d) {
  const i = ZOOMS_WLA.indexOf(zoomProg()), z = d === 0 ? 1 : ZOOMS_WLA[Math.max(0, Math.min(ZOOMS_WLA.length - 1, i + d))];
  try { localStorage.setItem("vertice_prog_zoom", String(z)); } catch (e) {}
  desenhar();
}
const progRodapeZoom = () => `<div class="wla-rodape"><span class="wla-zoom-mini" title="Zoom da tabela"><button onclick="mudarZoomProg(-1)" aria-label="Diminuir zoom">−</button><button class="pct" onclick="mudarZoomProg(0)" title="Voltar a 100%">${Math.round(zoomProg() * 100)}%</button><button onclick="mudarZoomProg(1)" aria-label="Aumentar zoom">+</button></span></div>`;

/** Classe da célula REAL do dia e o ícone ! / ✎ de pendência (usado ao desenhar e ao atualizar só a linha). */
function celulaRealInfo(l, i, d, P, hojeIso) {
  const v = l.real[d], iso = addDias(P.inicio, d), pv = Number(l.prog[d]) || 0, lancado = v != null && v !== "", baixo = pv > 0 && (Number(v) || 0) < pv && (iso <= hojeIso || lancado), j = pendDoDia(l, d, iso);
  const dom = d === 6 ? " dom" : "";
  if (!(baixo || j)) return { cls: `dia ${lancado ? "cr" : "cv"}${dom}`, icone: "" };
  return { cls: `dia ${baixo ? "cb" : lancado ? "cr" : "cv"} baixo ${j ? "just" : "sem-just"}${dom}`,
    icone: `<i role="button" title="${j ? "Pendência do dia: " + esc(j.t) : "Abaixo do programado: toque para escrever a pendência do dia"}" onclick="dialogoNovaPendencia(${i},[${d}])">${j ? "✎" : "!"}</i>` };
}

/**
 * Lançar avanço sem redesenhar a tela inteira (técnicos reclamaram de travamento, 09/12/2026: cada número lançado
 * redesenhava as ~400 atividades, quase 1 s por célula). Atualiza só a atividade, os resumos acima dela e o TOTAL DO DIA;
 * a tela inteira é redesenhada quando a pessoa sai da grade.
 */
function atualizarLinhaNaTela(i) {
  const P = estado.prog, tab = document.querySelector("table.prog.sem2");
  const trs = tab ? tab.querySelectorAll(`tr.atv[data-i="${i}"]`) : [];
  if (!P || trs.length < 2) return false;
  const tabela = estado.tabelaSem || mapaTabela(), hojeIso = hoje(), l = comTabela(P.linhas[i], tabela);
  const tp = somar(l.prog), tr = somar(l.real), pcA = pctSemAtv(l, tp, tr);
  const [t1, t2] = trs;
  t1.querySelectorAll("td.dia").forEach((td, d) => { td.className = `dia ${l.prog[d] ? "cp" : "cv"}${d === 6 ? " dom" : ""}`; const inp = td.querySelector("input"); if (inp && inp !== document.activeElement) inp.value = fmtU(l.prog[d], l); });
  const totP = t1.querySelector("td.tot"); if (totP) totP.textContent = totU(tp, l);
  const av = t1.querySelector("td.avanco b"); if (av) { av.textContent = pcA != null ? pc2(pcA) : "—"; av.style.color = corPctSem(pcA); }
  const fa = t1.querySelector("td.farol-td"); if (fa) fa.innerHTML = farolAtv(l, P, hojeIso);
  const pend = t1.querySelector("td.pend-sem"); if (pend) pend.outerHTML = celulaPendSemana(l, i, P, hojeIso).replace("<td ", `<td rowspan="2" `);
  const por = t1.querySelector("td.por"); if (por) por.outerHTML = celulaFixa("ALTERADO POR", l, i, "");
  t2.querySelectorAll("td.dia").forEach((td, d) => {
    const c = celulaRealInfo(l, i, d, P, hojeIso), inp = td.querySelector("input");
    td.className = c.cls;
    if (inp && inp !== document.activeElement) inp.value = fmtRealU(l.real[d], l);
    const ic = td.querySelector("i"); if (ic) ic.remove();
    if (c.icone) td.insertAdjacentHTML("beforeend", c.icone);
  });
  const totR = t2.querySelector("td.tot");
  if (totR) { totR.textContent = totU(tr, l); totR.className = `n tot ${(tp > 0 ? tr >= tp : tr > 0) ? "tr" : "tz"}`; totR.title = tp > 0 ? (tr >= tp ? "Concluiu o programado" : "Abaixo do programado") : ""; }
  // Resumos acima (somas por dia, total, % e barra) e TOTAL DO DIA.
  const vis = linhasVisiveis(P), norm = !veTudo() ? normalizarLinhas(vis.map(x => x.l)) : null, porI = new Map(vis.map((x, k) => [x.i, norm ? norm[k] : x.l]));
  const pilha = [];
  for (const { l: x, i: k } of vis) {
    if (x.t === "r") { const nv = Number(x.nivel) || 1; while (pilha.length && pilha[pilha.length - 1].nv >= nv) pilha.pop(); pilha.push({ nv, i: k }); }
    if (k === i) break;
  }
  pilha.forEach(({ i: k }) => {
    const r = porI.get(k), rs = tab.querySelectorAll(`tr.res[data-i="${k}"]`); if (!r || rs.length < 2) return;
    const [r1, r2] = rs, tot = somar(r.prog), real = somar(r.real);
    const n1 = r1.querySelectorAll("td.n"), n2 = r2.querySelectorAll("td.n");
    for (let d = 0; d < 7; d++) { if (n1[d]) n1[d].textContent = fmt(r.prog[d]); if (n2[d]) n2[d].textContent = fmt(r.real[d]); }
    const b1 = r1.querySelector("td.tot-res b"), b2 = r2.querySelector("td.tot-res b"); if (b1) b1.textContent = dec2(tot); if (b2) b2.textContent = dec2(real);
    const a = r1.querySelector("td.avanco b"); if (a) a.textContent = tot ? pc2(real / tot * 100) : "—";
    const fim = fimDoGrupo(P.linhas, k), fs = vis.filter(x => x.i > k && x.i < fim && x.l.t === "a").map(x => comTabela(x.l, tabela)), pc = pctRealizado(fs);
    const barra = r1.querySelector(".barra-res i"), pr = r1.querySelector(".pct-res");
    if (barra && pc != null) { barra.style.width = Math.min(100, pc) + "%"; barra.style.background = corPctSem(pc); barra.parentElement.title = pc2(pc) + " realizado"; }
    if (pr && pc != null) pr.textContent = pc2(pc);
  });
  const rod = tab.querySelectorAll("tr.rodape"), ativ = vis.map(x => x.l).filter(x => x.t === "a");
  if (rod.length >= 2) [["prog", rod[0]], ["real", rod[1]]].forEach(([c, tr0]) => {
    const tds = tr0.querySelectorAll("td.n"), dias = [0, 1, 2, 3, 4, 5, 6].map(d => ativ.reduce((s, a) => s + (Number(a[c][d]) || 0), 0));
    dias.forEach((v, d) => { if (tds[d]) tds[d].textContent = fmt(v); });
    if (tds[7]) tds[7].textContent = dec2(ativ.reduce((s, a) => s + somar(a[c]), 0));
  });
  estado._gradeVelha = true; // colunas que dependem do PROG. (HH PROG.) e o resto se acertam ao sair da grade
  return true;
}
/** Depois de lançar avanço: redesenha a grade inteira só quando a pessoa sai dela (sem roubar o clique de um botão). */
let _ptrBaixo = false;
addEventListener("pointerdown", () => { _ptrBaixo = true; }, true);
addEventListener("pointerup", () => { _ptrBaixo = false; setTimeout(acertarGradeAoSair, 60); }, true);
addEventListener("focusout", e => { if (estado._gradeVelha && e.target?.closest?.("table.prog")) setTimeout(acertarGradeAoSair, 60); }, true);
function acertarGradeAoSair() {
  if (!estado._gradeVelha || _ptrBaixo) return;
  if (document.activeElement?.closest?.("table.prog") || document.getElementById("dlg")?.open) return;
  estado._gradeVelha = false;
  if (estado.aba === "programacao" && document.querySelector("table.prog.sem2")) desenhar();
}

function mudarCampo(i, campo, valor) { if (soVisualizaLinha(estado.prog.linhas[i])) return desenhar(); estado.prog.linhas[i][campo] = String(valor).trim(); alterou(); }

function mudarProg(i, d, el) {
  const l = estado.prog.linhas[i], t = el.value.trim(), v = lerCelula(t, l);
  if (soVisualizaLinha(l)) { el.value = fmtU(l.prog[d], l); return; }
  if (t && v == null && Number(t.replace("%", "").replace(",", ".")) !== 0) { el.value = fmtU(l.prog[d], l); return aviso("Número inválido."); }
  l.prog[d] = v;
  avancoSemRedesenhar(i, l);
}
/** Grava como sempre (alterou) mas, se a linha continua no mesmo lugar, só atualiza ela na tela. */
function avancoSemRedesenhar(i, l) {
  const id = l.id;
  alterou(false);
  if (!(id && estado.prog.linhas[i]?.id === id && atualizarLinhaNaTela(i))) redesenharMantendoFoco();
}

/** REAL lançado pelo web: vai para o tablet como apontamento de produção do dia. */
function mudarReal(i, d, el) {
  const P = estado.prog, l = P.linhas[i], t = el.value.trim(), v = lerCelula(t, l, true);
  if (soVisualizaLinha(l)) { el.value = fmtRealU(l.real[d], l); return; }
  if (t && (v == null || v < 0)) { el.value = fmtRealU(l.real[d], l); return aviso(v < 0 ? "O realizado não pode ser negativo." : "Número inválido."); }
  if (!l.id) { el.value = fmtRealU(l.real[d], l); return aviso("Salve a programação antes de lançar o realizado desta atividade."); }
  l.real[d] = v;
  l.por = estado.perfil?.nome || estado.perfil?.email || ""; l.por_id = meuId(); l.por_em = Date.now(); // quem alterou e quando
  P.realWeb = (P.realWeb || []).filter(e => !(e.id === l.id && e.d === d));
  P.realWeb.push({ id: l.id, d, v, em: new Date().toISOString() });
  avancoSemRedesenhar(i, l);
}

/**
 * Teclado nas células dos dias: Enter vai para o próximo dia do mesmo campo (como o "próximo" do teclado do tablet);
 * seta ↓ / ↑ vai para a mesma célula (mesmo dia, PROG. ou REAL.) da atividade de baixo / de cima (pedido do MARLON,
 * 09/12/2026); ← / → trocam de dia quando o cursor está no começo / fim do número.
 */
function teclaDia(e, i, d) {
  const el = e.target, pfx = el.id[0], ir = x => { if (!x) return; e.preventDefault(); x.focus(); try { x.select(); } catch (er) {} };
  if (e.key === "Enter") { e.preventDefault(); const todos = [...document.querySelectorAll("table.prog td.dia input")], k = todos.indexOf(el); return ir(todos[k + 1] || el); }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const col = [...document.querySelectorAll(`table.prog td.dia input[id^="${pfx}"][id$="_${d}"]`)], k = col.indexOf(el);
    return ir(col[k + (e.key === "ArrowDown" ? 1 : -1)]);
  }
  if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && el.selectionStart === el.selectionEnd) {
    const fim = e.key === "ArrowRight"; if (fim ? el.selectionEnd < el.value.length : el.selectionStart > 0) return;
    return ir(document.getElementById(`${pfx}${i}_${d + (fim ? 1 : -1)}`));
  }
}

/** Marcar várias linhas e mover todas de uma vez para depois de outra linha. */
function marcarLinha(i, on) {
  const P = estado.prog, k = chavesLinhas(P.linhas)[i], s = estado.selLinhas = estado.selLinhas || new Set();
  if (on) s.add(k); else s.delete(k);
  const b = document.getElementById("barraSel");
  if (b) b.outerHTML = barraSelecao(P); else desenhar();
}
function barraSelecao(P) {
  const n = estado.selLinhas?.size || 0;
  return `<div id="barraSel" class="barra-sel" ${n ? "" : "hidden"}><b>${n} linha(s) marcada(s)</b>
    <button class="primario" onclick="dialogoMover()">Mover para…</button><button onclick="dialogoAlterarEmLote()">Tipo, supervisor e encarregado…</button><button onclick="estado.selLinhas=new Set();desenhar()">Desmarcar</button></div>`;
}
function dialogoMover() {
  const P = estado.prog, ks = chavesLinhas(P.linhas), sel = estado.selLinhas || new Set(), dentro = escopoDisc(P.linhas, true);
  const rot = l => l.t === "r" ? `${l.wbs}  N${l.nivel} • ${l.titulo}` : `${l.wbs}  ${[l.edt, l.atividade].filter(Boolean).join(" • ")}`;
  const ops = P.linhas.map((l, i) => ({ l, i })).filter(x => dentro.has(x.i) && !sel.has(ks[x.i]));
  dialogo("Mover linhas marcadas", `
    <p class="mudo" style="margin-top:0">As ${sel.size} linha(s) marcada(s) entram logo depois da linha escolhida, na ordem em que estão.</p>
    <label>Colocar depois de<select id="fMoverPara"><option value="-1">No início da programação</option>
      ${ops.map(({ l, i }) => `<option value="${i}">${esc(rot(l))}</option>`).join("")}</select></label>`, [
    { texto: "Cancelar" },
    { texto: "Mover", classe: "primario", acao: () => moverMarcadas(Number(val("fMoverPara"))) }
  ]);
}
/**
 * Resumo nunca sai sozinho de cima das atividades dele (MARLON, 23/11/2026: na Sem 47 os resumos de Equipamentos
 * ficaram com 0 atividades e elas foram parar embaixo de Estruturas). Mover (arrastar ou "Mover para…") uma tarefa
 * resumo leva junto tudo o que está abaixo dela até o próximo resumo de nível igual ou menor.
 */
function comGrupos(linhas, idxs) {
  const s = new Set();
  idxs.forEach(i => { s.add(i); if (linhas[i]?.t === "r") for (let k = i + 1; k < fimDoGrupo(linhas, i); k++) s.add(k); });
  return [...s].sort((a, b) => a - b);
}
function moverMarcadas(depoisDe) {
  const P = estado.prog, ks = chavesLinhas(P.linhas), sel = estado.selLinhas || new Set();
  let alvo = depoisDe >= 0 ? P.linhas[depoisDe] : null;
  const grupo = new Set(comGrupos(P.linhas, P.linhas.map((_, i) => i).filter(i => sel.has(ks[i]))));
  if (alvo && grupo.has(depoisDe)) return aviso("Não dá para colocar as linhas dentro delas mesmas. Escolha outra linha.");
  const movidas = P.linhas.filter((_, i) => grupo.has(i)), resto = P.linhas.filter((_, i) => !grupo.has(i));
  if (!movidas.length) return;
  const pos = alvo ? resto.indexOf(alvo) + 1 : 0;
  resto.splice(pos, 0, ...movidas);
  P.linhas = resto; estado.selLinhas = new Set();
  alterou();
  aviso(`${movidas.length} linha(s) movida(s).`);
}

function moverLinha(i, passo) {
  const l = estado.prog.linhas, dentro = escopoDisc(l, true);
  let j = i + passo;
  while (j >= 0 && j < l.length && !dentro.has(j)) j += passo;
  if (j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]];
  alterou();
}

/**
 * Alça ▲▼: segura e arrasta a linha para cima ou para baixo (mouse ou dedo). Se a linha estiver marcada,
 * arrasta todas as marcadas juntas, na ordem em que estão. Uma linha azul mostra onde elas vão entrar.
 */
function arrastarLinha(ev, i) {
  if (progSoLe() || (ev.button != null && ev.button > 0)) return;
  ev.preventDefault();
  const P = estado.prog, ks = chavesLinhas(P.linhas), sel = estado.selLinhas || new Set();
  const grupo = comGrupos(P.linhas, sel.has(ks[i]) ? P.linhas.map((_, k) => k).filter(k => sel.has(ks[k])) : [i]);
  const corpo = ev.target.closest("table")?.tBodies[0] || ev.target.closest("tbody"), rolar = ev.target.closest(".grade-wrap, .tabela-wrap") || corpo?.closest("div");
  const trs = k => [...(corpo?.querySelectorAll(`tr[data-i="${k}"]`) || [])];
  grupo.forEach(k => trs(k).forEach(t => t.classList.add("arrastando")));
  document.body.classList.add("arrastando-linhas");
  let alvo = null;
  const limpar = () => corpo?.querySelectorAll(".solta-acima, .solta-abaixo").forEach(t => t.classList.remove("solta-acima", "solta-abaixo"));
  const mover = e => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("tr[data-i]");
    limpar(); alvo = null;
    // Perto da borda de cima/baixo da grade, rola sozinho.
    if (rolar) { const r = rolar.getBoundingClientRect(); if (e.clientY < r.top + 40) rolar.scrollTop -= 14; else if (e.clientY > r.bottom - 40) rolar.scrollTop += 14; }
    if (!el) return;
    const k = Number(el.dataset.i); if (grupo.includes(k)) return;
    const par = trs(k), cima = par[0].getBoundingClientRect().top, baixo = par[par.length - 1].getBoundingClientRect().bottom;
    const depois = e.clientY > (cima + baixo) / 2;
    alvo = { k, depois };
    (depois ? par[par.length - 1] : par[0]).classList.add(depois ? "solta-abaixo" : "solta-acima");
  };
  const soltar = () => {
    removeEventListener("pointermove", mover); removeEventListener("pointerup", soltar); removeEventListener("pointercancel", soltar);
    limpar(); document.body.classList.remove("arrastando-linhas");
    corpo?.querySelectorAll(".arrastando").forEach(t => t.classList.remove("arrastando"));
    if (alvo) moverLinhasPara(grupo, alvo.k, alvo.depois);
  };
  addEventListener("pointermove", mover); addEventListener("pointerup", soltar); addEventListener("pointercancel", soltar);
}
/** Tira as linhas [grupo] do lugar e põe antes (ou depois) da linha [k]. */
function moverLinhasPara(grupo, k, depois) {
  const P = estado.prog;
  grupo = comGrupos(P.linhas, grupo);
  if (grupo.includes(k)) return;
  let anc = P.linhas[k];
  // Solto "abaixo" de um resumo recolhido: vai depois do grupo inteiro dele (o que se vê na tela), não para dentro.
  if (depois && anc?.t === "r" && recolhidos.has(chaveResumo(anc))) {
    const fim = fimDoGrupo(P.linhas, k) - 1;
    if (grupo.includes(fim)) return;
    anc = P.linhas[fim];
  }
  const movidas = grupo.map(g => P.linhas[g]);
  const resto = P.linhas.filter((_, g) => !grupo.includes(g));
  resto.splice(resto.indexOf(anc) + (depois ? 1 : 0), 0, ...movidas);
  P.linhas = resto;
  if (grupo.length > 1) estado.selLinhas = new Set();
  alterou();
  if (grupo.length > 1) aviso(`${grupo.length} linha(s) movida(s).`);
}

function removerLinha(i, semId) {
  // Só apaga na semana em que o ✕ (ou a janela) foi aberto: se a tela já está em outra semana, não apaga nada.
  if (semId && estado.prog?.id !== semId) { aviso("A semana mudou na tela. Nada foi apagado: confira e tente de novo."); desenhar(); return; }
  const l = estado.prog?.linhas[i]; if (!l || soVisualizaLinha(l)) return;
  if (l.t === "a" && tecnicoNaoExclui()) return;
  if (!podeApagar(l)) return aviso("Esta linha já foi postada: só o administrador pode apagá-la. Fale com ele se precisar tirar.");
  if (l.t === "r") {
    // Diz para onde vão as atividades: sem o resumo, elas passam a ser do resumo de cima (MARLON, 23/11/2026).
    const L = estado.prog.linhas, n = L.slice(i + 1, fimDoGrupo(L, i)).filter(x => x.t === "a").length;
    let cima = null; for (let k = i - 1; k >= 0; k--) if (L[k].t === "r") { cima = L[k]; break; }
    if (!confirm(`Excluir o resumo "${l.titulo}"?` + (n ? `\n\nAs ${n} atividade(s) abaixo dele continuam na programação e passam para ${cima ? `o resumo "${cima.cod ? cima.cod + " " : ""}${cima.titulo}"` : "o início da semana, sem resumo"}. Para tirar as atividades também, exclua a disciplina ou retire as atividades antes.` : ""))) return;
  }
  if (l.t === "a" && !confirm(`Retirar a atividade "${l.atividade || l.edt || "sem descrição"}" desta programação?${somar(l.real) > 0 ? "\n\nEla já tem REAL lançado nesta semana." : ""}\n\nEla continua cadastrada na Tabela (excluir de vez só pela Tabela).`)) return;
  if (l.t === "a") guardarCadastroDaLinha(JSON.parse(JSON.stringify(l)));
  alertarExclusao(l, estado.prog); // o administrador recebe "Fulano excluiu a atividade X"
  estado.prog.linhas.splice(i, 1);
  alterou();
}

/**
 * Excluir do administrador (pedido do MARLON, 23/11/2026): escolhe entre apagar a programação inteira da semana ou só a
 * de uma disciplina (o bloco N1 dela e tudo abaixo). As outras disciplinas não mudam. Dá para voltar (↶) ou pelas
 * versões salvas da semana.
 */
function excluirSemana() {
  const P = semanaDeTrabalho() || estado.prog;
  if (!ehGerente()) return aviso("Só o administrador pode excluir uma programação inteira.");
  const blocos = blocosN1(P?.linhas || []).filter(b => b.linhas.length);
  if (blocos.length < 1) return excluirSemanaInteira();
  estado.blocosExcluir = blocos;
  const nAtv = b => b.linhas.filter(x => x.t === "a").length;
  dialogo("Excluir programação", `<p style="margin-top:0"><b>${esc(rotuloSemana(P))}</b>. O que você quer apagar?</p>
    <label class="op-imp"><input type="radio" name="fExc" value="tudo" checked> <span><b>Programação inteira</b> da semana (todas as disciplinas)</span></label>
    ${blocos.map((b, k) => `<label class="op-imp"><input type="radio" name="fExc" value="${k}"> <span>Só <b>${esc(nomeDisciplinaBloco(b))}</b> • ${nAtv(b)} atividade(s). As outras disciplinas continuam como estão.</span></label>`).join("")}
    <p class="mudo" style="font-size:13px">As atividades continuam cadastradas na Tabela e os avanços lançados no tablet continuam lá.</p>`, [
    { texto: "Cancelar" },
    { texto: "Excluir", classe: "perigo", acao: () => {
      const v = document.querySelector('input[name="fExc"]:checked')?.value || "tudo";
      setTimeout(() => v === "tudo" ? excluirSemanaInteira() : excluirDisciplinaDaSemana(estado.blocosExcluir[Number(v)]), 0);
    } }
  ]);
}
async function excluirDisciplinaDaSemana(b) {
  const P = semanaDeTrabalho(); if (!P || !b) return;
  const nome = nomeDisciplinaBloco(b), n = b.linhas.filter(x => x.t === "a").length;
  if (!confirm(`Excluir a programação de ${nome} da ${rotuloSemana(P)}? Saem ${n} atividade(s) e ${b.linhas.length - n} tarefa(s) resumo. As outras disciplinas continuam. Se errar, use Voltar (↶).`)) return;
  await guardarVersao(P, "antes de excluir a disciplina " + nome);
  const fora = new Set(b.linhas);
  P.linhas = P.linhas.filter(l => !fora.has(l));
  alterou();
  aviso(`${nome} foi excluída da ${P.semana.replace("_", " ")} (${n} atividade(s)). As outras disciplinas não mudaram.`);
}
async function excluirSemanaInteira() {
  const P = estado.prog;
  if (!confirm(`Excluir a programação ${rotuloSemana(P)}? As atividades e os avanços lançados no tablet continuam lá. Se o tablet ainda tiver essa semana, ela volta quando ele mudar algo nela.`)) return;
  clearTimeout(timerGravar);
  if (!P.nova) {
    const { error } = await sb.from("programacoes_campo").delete().eq("id", P.id);
    if (error) return aviso("Não foi possível excluir: " + traduzir(error.message));
  }
  estado.dados.programacoes = estado.dados.programacoes.filter(x => x.id !== P.id);
  estado.prog = null; estado.semana = null;
  desenhar();
}

/** Técnico: tira da semana todas as linhas dele (atividades e resumos que ele criou). As das outras contas ficam. Dá para voltar (↶). */
function excluirMinhaProgramacao() {
  if (tecnicoNaoExclui()) return;
  const P = semanaDeTrabalho(); if (!P) return;
  const todasMinhas = P.linhas.filter(l => !ehAdmin() && l.criado_por ? l.criado_por === meuId() : linhaMinha(l));
  const minhas = todasMinhas.filter(podeApagar), postadas = todasMinhas.length - minhas.length;
  const n = minhas.filter(l => l.t === "a").length;
  if (!n && !minhas.length) return aviso(postadas ? "A sua programação desta semana já foi postada: só o administrador pode apagá-la." : "Você não tem linhas nesta programação.");
  if (!confirm(`Excluir a sua programação da ${rotuloSemana(P)}? Saem ${n} atividade(s) e ${minhas.length - n} tarefa(s) resumo suas. As das outras contas continuam. Os avanços lançados no tablet continuam lá. Se errar, use Voltar (↶).`)) return;
  guardarVersao(P, "antes de excluir a programação de " + (estado.perfil.nome || estado.perfil.email));
  const fora = new Set(minhas);
  P.linhas = P.linhas.filter(l => !fora.has(l));
  alterou();
  aviso(`Seu rascunho foi excluído desta semana (${n} atividade(s)).${postadas ? ` As ${postadas} linha(s) já postadas continuam: só o administrador pode apagá-las.` : ""}`);
}

/** Técnico: o rascunho dele passa a fazer parte da programação compilada (o administrador vê). Depois disso, só o administrador apaga. */
function postarProgramacao() {
  const P = semanaDeTrabalho(); if (!P) return;
  const r = P.linhas.filter(l => l.rascunho && l.criado_por === meuId());
  if (!r.length) return aviso("Não há nada em rascunho para postar.");
  const n = r.filter(l => l.t === "a").length;
  // Primeira postagem da semana: fica esperando o administrador adicionar na compilada. Depois disso, o que o técnico
  // posta entra direto, no lugar em que ele colocou.
  const jaNaCompilada = P.linhas.some(l => l.criado_por === meuId() && !l.rascunho && !l.aguardando);
  if (!confirm(`Postar a sua programação da ${rotuloSemana(P)}? ${n} atividade(s) e ${r.length - n} tarefa(s) resumo.\n\n${jaNaCompilada ? "Elas entram na programação compilada no lugar em que você colocou." : "O administrador recebe a sua programação e adiciona na compilada."} A ordem que você deixou não é mudada pelo sistema.\n\nDepois de postada, só o administrador pode apagar atividades ou a programação.`)) return;
  r.forEach(l => { l.rascunho = false; if (!jaNaCompilada) { l.aguardando = true; l.postado_por = meuId(); } });
  estado.editandoProg = null;
  alterou();
  aviso(jaNaCompilada ? "Programação postada. Já está na compilada." : "Programação postada. Agora o administrador adiciona na compilada.");
}

/** Na tela, responsável e data da tratativa ficam dentro do campo da pendência (pedido do MARLON, 15/11/2026).
 * Excel e PDF continuam com as 4 colunas da planilha. */
/** Pendências por dia ficam na linha da semana: pend_dias = 7 × { t: "[Causa] texto", r: responsável, d: data da tratativa }. */
function pendDias(l) {
  let v = l.pend_dias;
  if (typeof v === "string") { try { v = v ? JSON.parse(v) : []; } catch (e) { v = []; } }
  const out = Array.isArray(v) ? v.slice(0, 7) : [];
  while (out.length < 7) out.push(null);
  return out.map(x => x && (x.t || x.r || x.d || x.s) ? x : null);
}
/** A do dia; sem ela, a justificativa antiga daquele dia (vira pendência ao editar). */
function pendDoDia(l, d, iso) {
  const p = pendDias(l)[d]; if (p) return p;
  const j = typeof justificativaDe === "function" && l.id ? justificativaDe(l.id, iso) : null;
  return j ? { t: j.texto, r: "", d: "", antiga: true } : null;
}
function dialogoPendenciaDia(i, d, causaVista = "") {
  const P = estado.prog, l = P.linhas[i]; if (!l || l.t !== "a") return;
  if (soVisualizaLinha(l)) return;
  const iso = addDias(P.inicio, d), p = pendDoDia(l, d, iso) || { t: "", r: "", d: "", s: "" }, cp = causaDoTexto(p.t), st = p.s || "";
  dialogo(`Pendência • ${DIAS[d]} ${curta(iso)}`, `
    <p style="margin-top:0"><b>${esc(l.atividade)}</b><br><span class="mudo">Programado ${num(Number(l.prog[d]) || 0, 2)} ${esc(l.und || "")} • realizado ${num(Number(l.real[d]) || 0, 2)} ${esc(l.und || "")}</span></p>
    ${chipsCausa("fCausaD", cp.explicita ? cp.causa : causaVista)}
    <label>Pendência / impacto do dia<textarea id="fPendD" rows="3" placeholder="Ex.: chuva, falta de material, frente não liberada…">${esc(cp.texto)}</textarea></label>
    <label>Responsável pela tratativa<input id="fRespD" list="dl-responsavel" value="${esc(p.r)}">${opcoesDe("responsavel")}</label>
    <label>Data da tratativa<input id="fDataD" type="date" onchange="this.value && escolherChipValor('fStatusD', 'RESOLVIDA')" value="${esc(p.d)}"></label>
    <div class="rotulo">Status</div>
    <div class="chips" id="fStatusD" data-v="${esc(st)}">${STATUS_PEND.map(x => `<button type="button" class="chip ${x === st ? "sel" : ""}" onclick="escolherChip(this)">${x}</button>`).join("")}</div>
    ${p.antiga ? `<p class="mudo" style="font-size:13px">Veio da justificativa do dia. Ao salvar, passa a ser a pendência deste dia.</p>` : ""}`, [
    { texto: "Cancelar" },
    { texto: "Apagar", acao: () => gravarPendDia(l, d, null) },
    { texto: "Salvar", classe: "primario", acao: () => {
      const tx = val("fPendD").trim(), c = document.getElementById("fCausaD")?.dataset.v || "";
      gravarPendDia(l, d, { t: tx || c ? comCausa(c, tx) : "", r: val("fRespD").trim(), d: val("fDataD"), s: document.getElementById("fStatusD")?.dataset.v || "" });
    } }
  ]);
}
function gravarPendDia(l, d, novo) {
  const v = linhaViva(l);
  if (v.i < 0) { aviso("Esta atividade saiu da programação enquanto a janela estava aberta. Nada foi salvo."); return; }
  if (soVisualizaLinha(v.l)) return;
  const arr = pendDias(v.l); arr[d] = novo && (novo.t || novo.r || novo.d || novo.s) ? novo : null;
  v.l.pend_dias = arr.some(Boolean) ? arr : [];
  alterou();
}
const COR_CAUSA = { "Material": "#8E24AA", "Mão de obra": "#1565C0", "Equipamento / ferramenta": "#D84315", "Projeto / engenharia": "#3949AB", "RNC / SIT": "#AD1457", "Topografia": "#558B2F", "Metodologia": "#263238",
  "Clima / chuva": "#00796B", "Liberação / PT / segurança": "#C62828", "Andaime": "#6D4C41", "Interferência / frente": "#EF6C00",
  "Cliente / fiscalização": "#5E35B1", "Atividade anterior": "#455A64", "Planejamento / produtividade": "#827717", "Outros": "#616161" };
const corCausa = c => COR_CAUSA[c] || "#616161";

/** Selo ao lado do código: rascunho (só o técnico vê) ou postada esperando o administrador. */
function seloLinha(l) {
  if (l.t === "a" && l.extra) return `<div class="selo-rasc selo-agu" title="Atividade fora da programação: conta só no IPC (não entra no PPC)">extra</div>`;
  if (!FLUXO_POSTAR) return "";
  if (l.rascunho) return `<div class="selo-rasc" title="Rascunho: só você vê até postar">rascunho</div>`;
  if (l.aguardando) return `<div class="selo-rasc selo-agu" title="Postada: esperando o administrador adicionar na compilada">postada</div>`;
  return "";
}

/** Administrador: programações postadas pelos técnicos que ainda não entraram na compilada, por técnico. */
function gruposAguardando(P) {
  const p = (estado.dados?.programacoes || []).find(x => x.id === P.id), ag = p?._aguardando || [];
  const g = new Map();
  ag.forEach(l => { const k = l.postado_por || l.criado_por || ""; if (!g.has(k)) g.set(k, []); g.get(k).push(l); });
  return [...g.entries()].map(([id, linhas]) => ({ id, linhas, nome: nomeConta(id) }));
}
function nomeConta(id) { const x = (estado.dados?.perfis || []).find(p => p.id === id); return x ? x.nome || x.email : "Técnico"; }
function painelAguardando(P) {
  const gs = gruposAguardando(P); if (!gs.length) return "";
  return `<div class="painel-agu"><b>Programações postadas pelos técnicos</b> <span class="mudo">(escolha o técnico e adicione; cada uma entra como um bloco, na ordem em que o técnico postou)</span>
    <div class="agu-lista">${gs.map(g => `<span class="agu-item">${esc(g.nome)} • ${g.linhas.filter(l => l.t === "a").length} atividade(s)
      <button class="bt-pri" onclick="incluirProgramacaoTecnico('${g.id}')">Adicionar</button></span>`).join("")}
    ${gs.length > 1 ? `<button class="bt-sec" onclick="incluirProgramacaoTecnico('')">Adicionar todas</button>` : ""}</div></div>`;
}
/** Coloca as linhas postadas do técnico (ou de todos, id vazio) na compilada: cada uma logo abaixo da linha em que o técnico
 * a colocou; sem essa linha, o bloco vai para o fim. Nada mais muda de lugar. */
function incluirProgramacaoTecnico(id) {
  const P = semanaDeTrabalho(); if (!P) return;
  const gs = gruposAguardando(P).filter(g => !id || g.id === id); if (!gs.length) return;
  const agora = Date.now(), ultimoDe = new Map();
  gs.forEach(g => g.linhas.forEach(l0 => {
    const { _ant, aguardando, ...l } = l0; l.em = agora;
    let pos = P.linhas.length;
    const ref = ultimoDe.get(_ant ?? "");
    if (ref && P.linhas.includes(ref)) pos = P.linhas.indexOf(ref) + 1;
    else if (_ant) { const at = P.linhas.map(chaveSimples).lastIndexOf(_ant); if (at >= 0) pos = at + 1; }
    P.linhas.splice(pos, 0, l); ultimoDe.set(_ant ?? "", l);
  }));
  const p = (estado.dados?.programacoes || []).find(x => x.id === P.id);
  const fora = new Set(gs.flatMap(g => g.linhas));
  if (p) p._aguardando = (p._aguardando || []).filter(l => !fora.has(l));
  P.ordemForcada = true; P.ordemEm = agora;
  alterou();
  aviso(gs.length === 1 ? `Programação de ${gs[0].nome} adicionada na compilada.` : `${gs.length} programações adicionadas na compilada.`);
}

/** Colunas da Semanal que podem ser ocultadas uma a uma (pedido do MARLON): de ATIVO a ENCARREGADO, observações e pendências. */
const COLS_PROD = ["ÍNDICE", "PONDERAÇÃO DO ÍNDICE", "HH PROG."];
const COLS_OCULTAVEIS = ["ID CRONOGRAMA", "DESENHO", "ATIVO", "DISCIPLINA", "TIPO", "ATIVIDADE", "UND", ...COLS_PROD, "ALTERADO POR", "SUPERVISOR", "ENCARREGADO", "OBSERVAÇÕES", "PENDÊNCIAS POR DIA"];
let colsOcultas = new Set((() => { try { return JSON.parse(localStorage.getItem("vertice_cols_ocultas") || "[]"); } catch (e) { return []; } })());
// Grade nova (06/12/2026): desenho, ativo, disciplina e tipo começam ocultos (vão na linha cinza embaixo da atividade). Só uma vez por navegador.
try { if (!localStorage.getItem("vertice_cols_v2")) { COLS_SUB.forEach(c => colsOcultas.add(c)); localStorage.setItem("vertice_cols_ocultas", JSON.stringify([...colsOcultas])); localStorage.setItem("vertice_cols_v2", "1"); } } catch (e) {}
function guardarColsOcultas() { try { localStorage.setItem("vertice_cols_ocultas", JSON.stringify([...colsOcultas])); } catch (e) {} }
/** Um clique em Exibir oculta ou mostra a coluna de pendências da semana (pedido do MARLON, 23/11/2026, para apresentar). */
function alternarPendencias() {
  if (colsOcultas.has("PENDÊNCIAS POR DIA")) colsOcultas.delete("PENDÊNCIAS POR DIA"); else colsOcultas.add("PENDÊNCIAS POR DIA");
  guardarColsOcultas(); desenhar();
}
function dialogoColunas() {
  fecharMenus();
  dialogo("Colunas da programação", `<p class="mudo" style="margin-top:0">Desmarque para ocultar. Fica guardado neste navegador.</p>
    ${COLS_OCULTAVEIS.map(c => `<label class="op-imp"><input type="checkbox" data-c="${c}" ${colsOcultas.has(c) ? "" : "checked"}> <span>${c}</span></label>`).join("")}`, [
    { texto: "Mostrar todas", acao: () => { colsOcultas = new Set(); try { localStorage.setItem("vertice_cols_ocultas", "[]"); } catch (e) {} desenhar(); } },
    { texto: "Aplicar", classe: "primario", acao: () => {
      colsOcultas = new Set([...document.querySelectorAll("input[data-c]")].filter(x => !x.checked).map(x => x.dataset.c));
      try { localStorage.setItem("vertice_cols_ocultas", JSON.stringify([...colsOcultas])); } catch (e) {} desenhar(); } }
  ]);
}

// ------------------------------------------------------------------ Assistente de pendências (pedido do MARLON, 16/11/2026)
/**
 * O usuário escreve o pedido numa frase ("justificar ELE-204 ao ELE-211 no dia 16/11/2026 com a descrição
 * "atividade impactada por chuva" tratativa dia 16/11/2026") e o assistente acha as atividades, o(s) dia(s), o texto,
 * a causa (etiqueta), o responsável, a data da tratativa e o status; mostra a prévia e grava a pendência de cada dia.
 * Não usa IA: lê a frase por regras, então funciona sem internet extra e sem custo.
 */
const EX_ASSIST = 'Justificar ELE-204 ao ELE-211 no dia 16/11/2026 com a descrição "atividade impactada por chuva" data de conclusão 18/11/2026 status em tratativa';
let assistLista = [];
function dialogoPendenciaAssistente() {
  const P = semanaDeTrabalho(); if (!P) return;
  assistLista = atividadesComCodigo(P);
  const discs = [...new Set(assistLista.map(a => a.l.disciplina || "").filter(Boolean))];
  const linhas = assistLista.map((a, k) => `<label class="assist-atv" data-disc="${esc(a.l.disciplina || "")}"><input type="checkbox" data-k="${k}" onchange="resumoAssistente()">
      <b>${esc(a.cod || "—")}</b><span>${esc(a.l.atividade || "")}</span><small>${esc(a.l.disciplina || "")}</small></label>`).join("");
  const dias = DIAS.map((d, k) => `<button type="button" class="chip" data-d="${k}" onclick="this.classList.toggle('sel');resumoAssistente()">${d}<small> ${curta(addDias(P.inicio, k))}</small></button>`).join("");
  dialogo("✨ Assistente de pendências", `
    <label>Escreva o pedido (o assistente preenche os campos abaixo; você pode ajustar antes de aplicar)
      <textarea id="assistTxt" rows="3" style="width:100%" placeholder='${esc(EX_ASSIST)}' oninput="lerFraseAssistente()"></textarea></label>
    <div class="mudo" style="font-size:12.5px;margin:-4px 0 10px"><button class="link" onclick="document.getElementById('assistTxt').value=EX_ASSIST;lerFraseAssistente()">usar o exemplo</button>
      • ou escolha direto: disciplina, atividades, dias, causa e status.</div>
    <div id="assistErros"></div>
    <div class="assist-grade">
      <div>
        <label>Disciplina<select id="assistDisc" onchange="filtrarAssistente()"><option value="">Todas</option>${discs.map(d => `<option>${esc(d)}</option>`).join("")}</select></label>
        <div class="assist-barra"><span class="rotulo" style="margin:0">Atividades</span>
          <span><button class="link" onclick="marcarAssistente(true)">marcar todas</button> • <button class="link" onclick="marcarAssistente(false)">desmarcar</button></span></div>
        <div class="assist-lista" id="assistLista">${linhas || `<p class="mudo">Nenhuma atividade nesta semana.</p>`}</div>
      </div>
      <div>
        <div class="rotulo">Dia(s) da pendência</div><div class="chips dia-prog" id="assistDias" style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${dias}</div>
        ${chipsCausa("assistCausa", "")}
        <label>Pendência / impacto<textarea id="assistTexto" rows="2" oninput="resumoAssistente()" placeholder="Ex.: atividade impactada por chuva"></textarea></label>
        <label>Responsável pela tratativa<input id="assistResp" list="dl-responsavel">${opcoesDe("responsavel")}</label>
        <label>Data de conclusão (tratativa)<input id="assistData" type="date"></label>
        <div class="rotulo">Status</div>
        <div class="chips" id="assistStatus" data-v="PENDENTE">${STATUS_PEND.map(x => `<button type="button" class="chip ${x === "PENDENTE" ? "sel" : ""}" onclick="escolherChip(this)">${x}</button>`).join("")}</div>
      </div>
    </div>
    <div id="assistResumo" style="margin-top:6px"></div>`, [
    { texto: "Cancelar" },
    { texto: "Aplicar nas pendências", classe: "primario", acao: () => aplicarAssistente() }]);
  document.getElementById("dlg").classList.add("largo");
  resumoAssistente();
}
const marcadasAssistente = () => [...document.querySelectorAll("#assistLista input[type=checkbox]")].filter(c => c.checked && c.closest(".assist-atv").style.display !== "none").map(c => assistLista[Number(c.dataset.k)]);
const diasAssistente = () => [...document.querySelectorAll("#assistDias .chip.sel")].map(b => Number(b.dataset.d));
function filtrarAssistente() {
  const d = document.getElementById("assistDisc").value;
  document.querySelectorAll("#assistLista .assist-atv").forEach(e => { e.style.display = !d || e.dataset.disc === d ? "" : "none"; });
  resumoAssistente();
}
function marcarAssistente(v) {
  document.querySelectorAll("#assistLista .assist-atv").forEach(e => { if (e.style.display !== "none") e.querySelector("input").checked = v; });
  resumoAssistente();
}
function escolherChipValor(id, v) {
  const g = document.getElementById(id); if (!g) return;
  g.querySelectorAll(".chip").forEach(c => c.classList.toggle("sel", c.textContent === v));
  g.dataset.v = v || "";
}
/** A frase preenche os campos (só os que ela traz). */
function lerFraseAssistente() {
  const P = semanaDeTrabalho(), frase = document.getElementById("assistTxt")?.value || "", errs = document.getElementById("assistErros");
  if (!P || !frase.trim()) { if (errs) errs.innerHTML = ""; resumoAssistente(); return; }
  const q = lerPedidoAssistente(frase, P), faltam = [], achadas = new Set();
  for (const c of q.codigos) {
    const k = assistLista.findIndex(a => numCod(a.cod) === numCod(c)), k2 = k >= 0 ? k : assistLista.findIndex(a => a.edt && numCod(a.edt) === numCod(c));
    if (k2 >= 0) achadas.add(k2); else faltam.push(c);
  }
  if (q.codigos.length) {
    const ds = new Set([...achadas].map(k => assistLista[k].l.disciplina || ""));
    document.getElementById("assistDisc").value = ds.size === 1 && [...ds][0] ? [...ds][0] : "";
    document.querySelectorAll("#assistLista input[type=checkbox]").forEach(c => { c.checked = achadas.has(Number(c.dataset.k)); });
    filtrarAssistente();
  }
  if (q.dias.length) document.querySelectorAll("#assistDias .chip").forEach(b => b.classList.toggle("sel", q.dias.includes(Number(b.dataset.d))));
  if (q.texto) document.getElementById("assistTexto").value = q.texto;
  if (q.causa) escolherChipValor("assistCausa", q.causa);
  if (q.resp) document.getElementById("assistResp").value = q.resp;
  if (q.trat) document.getElementById("assistData").value = q.trat;
  if (q.statusDito) escolherChipValor("assistStatus", q.status);
  const avisos = [...q.erros.filter(e => !/^Não achei (nenhum código|o dia|o texto)/.test(e)), ...(faltam.length ? [`Não achei nesta semana: ${faltam.join(", ")}.`] : [])];
  if (errs) errs.innerHTML = avisos.length ? `<div class="erro" style="margin-bottom:8px">${avisos.map(esc).join("<br>")}</div>` : "";
  resumoAssistente();
}
function resumoAssistente() {
  const el = document.getElementById("assistResumo"); if (!el) return;
  const at = marcadasAssistente(), ds = diasAssistente(), tx = (document.getElementById("assistTexto")?.value || "").trim();
  const ja = at.reduce((n, a) => n + ds.filter(d => pendDias(a.l)[d]?.t).length, 0);
  const falta = [!at.length && "marque as atividades", !ds.length && "escolha o(s) dia(s)", !tx && "escreva a pendência"].filter(Boolean);
  el.innerHTML = falta.length ? `<p class="mudo" style="margin:4px 0">Falta: ${falta.join(", ")}.</p>`
    : `<p style="margin:4px 0"><b>${at.length}</b> atividade(s) × <b>${ds.length}</b> dia(s) = <b>${at.length * ds.length}</b> pendência(s)${ja ? ` <span class="mudo">(${ja} já existe(m) e será(ão) substituída(s))</span>` : ""}.</p>`;
}
/** Lê a frase. Devolve { codigos, dias, texto, causa, resp, trat, status, erros }. */
function lerPedidoAssistente(frase, P) {
  const t = String(frase || "").replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'"), erros = [];
  const ano0 = Number(String(P.inicio).slice(0, 4));
  const iso = (d, m, a) => { let y = a ? Number(a) : ano0; if (y < 100) y += 2000; return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; };
  // Texto entre aspas (o que vai na pendência); o resto é o comando.
  const mq = /"([^"]+)"|'([^']+)'/.exec(t);
  let texto = mq ? (mq[1] || mq[2]).trim() : "", resto = mq ? t.slice(0, mq.index) + " " + t.slice(mq.index + mq[0].length) : t;
  if (!texto) { const md = /(?:descri[cç][aã]o|justificativa|texto|pend[eê]ncia)\s*[:\-]?\s*(.+?)(?=\s+(?:tratativa|data|conclus[aã]o|prazo|respons[aá]vel|causa|status|no dia|dia)\b|$)/i.exec(t); if (md) { texto = md[1].trim(); resto = t.replace(md[0], " "); } }
  // Status (antes de tirar a data, para "em tratativa dia 18/11" contar como EM TRATATIVA)
  const us = semAcentoU(resto);
  const mst = /STATUS\s*[:\-]?\s*(PENDENTE|EM TRATATIVA|EM ANDAMENTO|RESOLVID\w*|CONCLUID\w*|FINALIZAD\w*)/.exec(us);
  const stTxt = mst ? mst[1] : /RESOLVID|CONCLUID[AO]|FINALIZAD|SOLUCIONAD|ENCERRAD/.test(us) ? "RESOLVIDA" : /EM TRATATIVA|EM ANDAMENTO|TRATANDO/.test(us) ? "EM TRATATIVA" : /PENDENTE/.test(us) ? "PENDENTE" : "";
  const status = /RESOLVID|CONCLUID|FINALIZAD|SOLUCIONAD|ENCERRAD/.test(stTxt) ? "RESOLVIDA" : /TRATATIVA|ANDAMENTO|TRATANDO/.test(stTxt) ? "EM TRATATIVA" : "PENDENTE", statusDito = !!stTxt;
  // Data de conclusão / tratativa ("tratativa dia 18/11", "data de conclusão 18/11/2026", "prazo 18/11", "concluir até 18/11")
  const mt = /(?:data\s+(?:de|da)\s+)?(?:tratativa|conclus[aã]o|concluir|conclu[ií]d[ao]|prazo|retirada|previs[aã]o|t[eé]rmino|solu[cç][aã]o|at[eé])\s*(?:(?:para|em|no|o|dia|de|da|do|:|-|at[eé])\s*)*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i.exec(resto);
  const trat = mt ? iso(mt[1], mt[2], mt[3]) : "";
  if (mt) resto = resto.replace(mt[0], " ");
  // Responsável
  const mr = /respons[aá]vel\s*[:\-]?\s*([A-Za-zÀ-ú][\wÀ-ú .]*?)(?=\s*(?:,|;|\.|$|\b(?:causa|status|tratativa|data|conclus|prazo|dia|dias|no dia|em tratativa|pendente|resolvid)))/i.exec(resto);
  const resp = mr ? mr[1].trim() : "";
  if (mr) resto = resto.replace(mr[0], " ");
  const u = semAcentoU(resto);
  // Causa: a escrita no comando ("causa material") ou a deduzida do texto ("chuva" → Clima / chuva).
  let causa = CAUSAS.find(c => new RegExp("\\b" + semAcentoU(c).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&").replace(/\s*\\\/\s*/g, "\\s*\\/?\\s*") + "\\b").test(u)) || "";
  if (!causa) { const mc = /CAUSA\s*[:\-]?\s*([A-Z ]+)/.exec(u); if (mc) causa = CAUSAS.find(c => semAcentoU(c).startsWith(mc[1].trim().split(" ")[0])) || ""; }
  if (!causa && texto) causa = causaDoTexto(texto).causa || "";
  // Dias: datas da semana (dd/mm[/aaaa]), nomes (segunda, SEG...), hoje e ontem.
  const dias = new Set();
  for (const m of resto.matchAll(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g)) {
    const k = Math.round((new Date(iso(m[1], m[2], m[3]) + "T12:00:00") - new Date(P.inicio + "T12:00:00")) / 864e5);
    if (k >= 0 && k <= 6) dias.add(k); else erros.push(`O dia ${m[0]} não é desta semana (${dataBR(P.inicio)} a ${dataBR(addDias(P.inicio, 6))}).`);
  }
  [[/\bSEG(UNDA)?\b/, 0], [/\bTER(CA)?\b/, 1], [/\bQUA(RTA)?\b/, 2], [/\bQUI(NTA)?\b/, 3], [/\bSEX(TA)?\b/, 4], [/\bSAB(ADO)?\b/, 5], [/\bDOM(INGO)?\b/, 6]].forEach(([re, k]) => { if (re.test(semAcentoU(resto))) dias.add(k); });
  const kd = d => Math.round((new Date(d + "T12:00:00") - new Date(P.inicio + "T12:00:00")) / 864e5);
  if (/\bHOJE\b/.test(u) && kd(hoje()) >= 0 && kd(hoje()) <= 6) dias.add(kd(hoje()));
  if (/\bONTEM\b/.test(u) && kd(addDias(hoje(), -1)) >= 0 && kd(addDias(hoje(), -1)) <= 6) dias.add(kd(addDias(hoje(), -1)));
  // Códigos: faixas (ELE-204 ao ELE-211, ELE-204 a 211) e códigos soltos.
  const codigos = []; let r2 = resto.toUpperCase();
  r2 = r2.replace(/\b([A-Z][A-Z0-9]{0,5})-(\d{1,5})\s*(?:A|AO|ATE|ATÉ|À|-|–)\s*(?:([A-Z][A-Z0-9]{0,5})-)?(\d{1,5})\b/g, (all, p1, n1, p2, n2) => {
    if (p2 && p2 !== p1) { codigos.push(`${p1}-${n1}`, `${p2}-${n2}`); return " "; }
    const a = Number(n1), b = Number(n2), w = n1.length;
    if (b < a || b - a > 500) { erros.push(`Faixa ${p1}-${n1} a ${n2} não entendida.`); return " "; }
    for (let k = a; k <= b; k++) codigos.push(`${p1}-${String(k).padStart(w, "0")}`);
    return " ";
  });
  for (const m of r2.matchAll(/\b([A-Z][A-Z0-9]{0,5})-(\d{1,5})\b/g)) codigos.push(`${m[1]}-${m[2]}`);
  if (!codigos.length) erros.push("Não achei nenhum código de atividade (ex.: ELE-204 ou ELE-204 ao ELE-211).");
  if (!dias.size) erros.push("Não achei o dia (ex.: no dia 16/11/2026 ou segunda).");
  if (!texto) erros.push('Não achei o texto da pendência: escreva entre aspas, ex.: "atividade impactada por chuva".');
  return { codigos: [...new Set(codigos)], dias: [...dias].sort(), texto, causa, resp, trat, status, statusDito, erros };
}
/** Atividades da semana (que a conta pode alterar) com o código de cada uma. */
function atividadesComCodigo(P) {
  const d = escopoDisc(P.linhas, true), norm = normalizarLinhas(refletirTabela(P.linhas)), out = [];
  P.linhas.forEach((l, i) => { if (l.t === "a" && d.has(i)) out.push({ l, cod: String(norm[i]?.wbs || l.cod || "").toUpperCase(), edt: String(l.edt || "").toUpperCase() }); });
  return out;
}
const numCod = c => { const m = /^([A-Z0-9]+)-0*(\d+)$/.exec(c); return m ? m[1] + "-" + m[2] : c; };
function aplicarAssistente() {
  const at = marcadasAssistente(), ds = diasAssistente(), tx = (document.getElementById("assistTexto")?.value || "").trim();
  if (!at.length || !ds.length || !tx) { aviso("Ainda falta: marque as atividades, escolha o(s) dia(s) e escreva a pendência."); return false; }
  const c = document.getElementById("assistCausa")?.dataset.v || "", r = (document.getElementById("assistResp")?.value || "").trim(),
    dt = document.getElementById("assistData")?.value || "", st = document.getElementById("assistStatus")?.dataset.v || "PENDENTE";
  at.forEach(({ l }) => ds.forEach(d => gravarPendDia(l, d, { t: comCausa(c, tx), r, d: dt, s: st })));
  desenhar();
  aviso(`${at.length * ds.length} pendência(s) gravada(s) em ${at.length} atividade(s).`);
}
