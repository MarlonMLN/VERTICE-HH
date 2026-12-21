// ------------------------------------------------------------------ Central de Relatórios: dados da obra nas lâminas
/**
 * Integração com os outros módulos (etapa 5). Cada fonte monta lâminas prontas com os dados daquele momento; as
 * lâminas guardam o que foi exibido (o relatório não muda sozinho se o módulo mudar depois) e continuam editáveis.
 *   Programação: PPC e IPC por disciplina da semana aberta (gráfico + tabela).
 *   Qualidade: resumo (indicadores de SIT e RNC, gráfico de pendências por disciplina, lista do que está em aberto)
 *     e registros com fotos (uma lâmina por SIT/RNC).
 * Só aparecem as fontes que a conta pode ver (mesmas regras de acesso de cada ferramenta).
 * Usado no "Novo relatório" (relatorios.js) e no botão "Dados da obra" do editor (editor-laminas.js).
 */
const RL_FONTES_DADOS = [
  { k: "programacao", nome: "Programação: PPC e IPC por disciplina (semana aberta)", origem: "programacao", pode: () => typeof programacaoAtual === "function" && !!estado.dados },
  { k: "ql-resumo", nome: "Qualidade: resumo de SITs e RNCs (indicadores e pendências)", origem: "qualidade", pode: () => typeof qlPode === "function" && qlPode() },
  { k: "qualidade", nome: "Qualidade: SITs e RNCs com fotos (uma lâmina por registro)", origem: "qualidade", pode: () => typeof qlPode === "function" && qlPode(), registros: true }
];
const rlFontesDados = () => RL_FONTES_DADOS.filter(f => { try { return !FERR_RETIRADAS.has(f.origem) && f.pode(); } catch (e) { return false; } });
/** Campo "Quais registros" (SIT/RNC), usado no Novo relatório e no Dados da obra. */
function rlCampoRegistrosQl(id, sel) {
  return sel ? `<p class="mudo">${sel.length} registro(s) escolhido(s) em Relatórios da Qualidade.</p>`
    : `<label>Quais registros<select id="${id}"><option value="abertos">SITs e RNCs em aberto</option><option value="todos">Todas as SITs e RNCs</option><option value="rnc">Só RNCs</option><option value="sit">Só SITs</option></select></label>`;
}
/** Lâminas de uma fonte. [qual] = filtro dos registros da Qualidade; [sel] = ids já escolhidos. */
async function rlLaminasDe(k, d, qual, sel) {
  if (k === "programacao") return rlLaminasProgramacao(d);
  if (k === "ql-resumo" || k === "qualidade") {
    if (!estado.ql) await qlCarregar();
    if (estado.ql?.falta) throw new Error("A Qualidade ainda não tem tabelas no banco: rode backend/supabase/qualidade.sql.");
    return k === "qualidade" ? rlLaminasQualidade(d, sel || rlSelQualidade(qual || "abertos")) : rlLaminasQlResumo(d);
  }
  throw new Error("Fonte de dados desconhecida.");
}

// ---- Peças comuns
const RL_M = 40, RL_TOPO = 70;
function rlLaminaTitulo(d, titulo, sub) {
  const [W] = RL_TAM[d.orient || "l"], L = { id: rlId(), oculta: false, elementos: [] };
  L.elementos.push(rlEl("texto", { x: RL_M, y: RL_TOPO, w: W - 2 * RL_M, h: 40, texto: titulo, tam: 24, negrito: true, cor: "primaria" }));
  if (sub) L.elementos.push(rlEl("texto", { x: RL_M, y: RL_TOPO + 38, w: W - 2 * RL_M, h: 24, texto: sub, tam: 13, cor: "#5B6B82" }));
  return L;
}
/** Tabela longa em várias lâminas (cabeçalho repetido), [porLamina] linhas em cada. */
function rlTabelaPaginada(d, titulo, sub, cab, linhas, porLamina) {
  const [W, H] = RL_TAM[d.orient || "l"], n = porLamina || (d.orient === "p" ? 22 : 13), out = [];
  for (let i = 0; i === 0 || i < linhas.length; i += n) {
    const parte = linhas.slice(i, i + n), L = rlLaminaTitulo(d, titulo + (i ? " (continuação)" : ""), sub), y = RL_TOPO + 72;
    const alt = Math.min(H - 46 - y - 8, 28 * (parte.length + 1));
    L.elementos.push(rlEl("tabela", { x: RL_M, y, w: W - 2 * RL_M, h: Math.max(56, alt), cab: true, tam: 11, linhas: [cab, ...(parte.length ? parte : [cab.map((_, c) => c ? "" : "Nenhum registro")])] }));
    out.push(L);
  }
  return out;
}
const rlHojeTxt = () => `Situação em ${dataBR(hoje())}`;

// ---- Qualidade: resumo
function rlLaminasQlResumo(d) {
  const sits = qlTipo("sit"), rncs = qlTipo("rnc"), todos = [...sits, ...rncs];
  if (!todos.length) throw new Error("Nenhuma SIT ou RNC cadastrada ainda.");
  const [W, H] = RL_TAM[d.orient || "l"], ret = d.orient === "p";
  const kp = l => [String(l.length), String(l.filter(qlAberto).length), String(l.filter(qlAtrasado).length), String(l.filter(x => !qlAberto(x)).length)];
  const L1 = rlLaminaTitulo(d, "Qualidade: SITs e RNCs", rlHojeTxt());
  const y = RL_TOPO + 72, tw = ret ? W - 2 * RL_M : 430;
  L1.elementos.push(rlEl("tabela", { x: RL_M, y, w: tw, h: 112, cab: true, tam: 12, linhas: [["", "Total", "Em aberto", "Atrasadas", "Encerradas"], ["SIT", ...kp(sits)], ["RNC", ...kp(rncs)]] }));
  // Pendências (em aberto) por disciplina
  const disc = {}; todos.filter(qlAberto).forEach(x => { const k = String(x.dados.disciplina || "Sem disciplina"); disc[k] = (disc[k] || 0) + 1; });
  const dados = Object.entries(disc).sort((a, b) => b[1] - a[1]).map(([rot, val]) => ({ rot, val }));
  const gx = ret ? RL_M : RL_M + tw + 24, gy = ret ? y + 136 : y, gw = W - RL_M - gx, gh = H - 46 - gy - 10;
  L1.elementos.push(rlEl("grafico", { x: gx, y: gy, w: gw, h: gh, tipo: "barras", titulo: "SITs e RNCs em aberto por disciplina", serie: "Em aberto", dados, valores: true }));
  // Status das RNCs (pizza) logo abaixo da tabela, na paisagem
  if (!ret && rncs.length) { const st = {}; rncs.forEach(x => st[x.dados.status] = (st[x.dados.status] || 0) + 1);
    L1.elementos.push(rlEl("grafico", { x: RL_M, y: y + 130, w: tw, h: H - 46 - (y + 130) - 10, tipo: "pizza", titulo: "RNCs por status", serie: "RNCs", dados: Object.entries(st).map(([rot, val]) => ({ rot, val })), valores: true })); }
  const abertos = todos.filter(qlAberto).sort((a, b) => String(a.dados.prazo || "9").localeCompare(String(b.dados.prazo || "9")));
  const linhas = abertos.map(x => [x.dados.num || "", x.tipo.toUpperCase(), x.dados.disciplina || "", String(x.dados[QL_DEF[x.tipo].desc] || "").slice(0, 90), x.dados.responsavel || "",
    (x.dados.prazo ? dataBR(x.dados.prazo) : "") + (qlAtrasado(x) ? " (atrasada)" : ""), x.dados.status || ""]);
  return [L1, ...rlTabelaPaginada(d, "SITs e RNCs em aberto", "Ordenadas pelo prazo · " + rlHojeTxt(), ["Nº", "Tipo", "Disciplina", "Descrição", "Responsável", "Prazo", "Status"], linhas)];
}

// ---- Botão "Dados da obra" no editor
function rlEdDadosObra() {
  const fs = rlFontesDados(); if (!fs.length) return aviso("Sua conta não tem acesso a dados de outras ferramentas.");
  dialogo("Inserir dados da obra", `<p class="mudo">As lâminas entram depois da lâmina ${estado.rlEd.i + 1}, com os dados de agora. Depois dá para editar normalmente.</p>
    <div class="rl-fontes">${fs.map((f, i) => `<label class="rl-p-ch"><input type="radio" name="rlfd" value="${f.k}" ${i ? "" : "checked"} onchange="document.getElementById('rlfd_ql').hidden=this.value!=='qualidade'"> ${esc(f.nome)}</label>`).join("")}</div>
    <div id="rlfd_ql" ${fs[0].k === "qualidade" ? "" : "hidden"}>${rlCampoRegistrosQl("rlfd_qlq")}</div><p class="erro-campo" id="rlfd_erro"></p>`,
    [{ texto: "Cancelar" }, { texto: "Inserir", classe: "primario", acao: () => { rlEdInserirDados(); return false; } }]);
}
async function rlEdInserirDados() {
  const k = document.querySelector("input[name=rlfd]:checked")?.value, e = document.getElementById("rlfd_erro"), ed = estado.rlEd; if (!k || !ed) return;
  e.textContent = "Montando as lâminas…";
  try {
    const ls = await rlLaminasDe(k, ed.d, val("rlfd_qlq"));
    if (!estado.rlEd || estado.rlEd !== ed) return;
    document.getElementById("dlg").close();
    rlEdMudar(d => d.laminas.splice(ed.i + 1, 0, ...ls), ""); ed.i++; ed.els = []; rlEdRedesenhar("t");
    aviso(`${ls.length} lâmina(s) inserida(s).`);
  } catch (x) { console.error(x); e.textContent = x.message || String(x); }
}
