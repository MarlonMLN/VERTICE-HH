// ------------------------------------------------------------------ Permissões por ferramenta (pedido do MARLON, 27/11/2026)
/**
 * O administrador define o que cada conta faz em cada ferramenta, por tipo de conta (modelo) e, se quiser, por conta:
 *   0 Sem acesso · 1 Só visualizar · 2 Visualizar e baixar · 3 Lançar avanço (só Programação) · 4 Acesso total.
 * "Acesso total" = digitar, editar, importar e excluir na ferramenta (dentro das disciplinas da conta). Criar, editar e
 * excluir contas continua só do administrador: nenhum nível dá esse poder.
 * Os níveis ficam na tabela "permissoes" (linhas "papel:<tipo>" e "conta:<id>"); ferramenta sem valor = padrão abaixo.
 * O banco aplica a mesma regra (backend/supabase/permissoes.sql: nivel_ferr, pode_extra e as regras perm_* das tabelas).
 */
const NIVEIS_PERM = [
  { n: 0, curto: "Sem acesso", nome: "Sem acesso", desc: "A ferramenta não aparece para a conta." },
  { n: 1, curto: "Só ver", nome: "Só visualizar", desc: "Vê as telas, sem baixar, exportar nem alterar nada." },
  { n: 2, curto: "Ver e baixar", nome: "Visualizar e baixar", desc: "Vê e baixa ou exporta (Excel, PDF, PowerPoint), sem alterar nada." },
  { n: 3, curto: "Lançar", nome: "Lançar avanço", desc: "Programação e Prog. de materiais: vê, baixa e lança o realizado, pendências e justificativas; não monta a programação.", so: "programacao" },
  { n: 4, curto: "Total", nome: "Acesso total", desc: "Digita, edita, importa e exclui na ferramenta (nas disciplinas da conta). Na Programação: lança PROG. e REAL das suas atividades; montar a semana é só do administrador. Não cria contas." }
];
/** Tipos de conta que o administrador configura (o administrador tem sempre acesso total). */
const TIPOS_PERM = ["tecnico", "producao", "qualidade", "medicao", "cliente", "apropriador", "sup_supervisor", "sup_comprador"];
const TIPO_CURTO = { tecnico: "Técnico", producao: "Produção", qualidade: "Qualidade", medicao: "Téc. medição", cliente: "Cliente", apropriador: "Apropriador", sup_supervisor: "Supervisão sup.", sup_comprador: "Comprador" };
/**
 * Padrão do VÉRTICE (o que estava fixo no sistema até 26/11/2026). Igual a nivel_padrao() do permissoes.sql.
 * Ferramenta que não está na lista do tipo = 0 (sem acesso).
 */
const PERM_PADRAO = {
  // Técnico sem Mapa de Efetivo, Suprimentos, Pull Planning, Take Off e Relatórios (pedido do MARLON, 14/12/2026: a conta travava;
  // sem acesso, os dados dessas ferramentas nem são baixados). O administrador ainda pode liberar em Configurações › Permissões.
  tecnico: { programacao: 4, indices: 4, fluxo: 4, wla: 4, cronograma: 0, milestones: 4, pull: 0, salaguerra: 4, mapaefetivo: 0, suprimentos: 0, medicao: 4, takeoff: 0, relatorios: 0, compromissos: 4 },
  apropriador: { programacao: 3, suprimentos: 4, takeoff: 4, relatorios: 4, salaguerra: 4, compromissos: 4, fluxo: 4, pull: 4 },
  cliente: { programacao: 2, wla: 2, pull: 2, milestones: 2, salaguerra: 2 },
  medicao: { programacao: 2, wla: 2, pull: 2, milestones: 2, salaguerra: 2, medicao: 4 },
  producao: { programacao: 3, fluxo: 4, wla: 4, cronograma: 2, milestones: 4, pull: 4, salaguerra: 4, mapaefetivo: 4, compromissos: 4 },
  qualidade: { programacao: 2, fluxo: 2, wla: 2, cronograma: 2, milestones: 2, pull: 2, salaguerra: 2, mapaefetivo: 2, compromissos: 2 },
  // Equipe de suprimentos (02/12/2026): só a ferramenta Suprimentos (fluxo das SCs; o Mapa ela só vê).
  sup_supervisor: { suprimentos: 4 },
  sup_comprador: { suprimentos: 4 }
};
/** Permissões extras (sim/não), além do nível da ferramenta. */
const PERM_EXTRAS = [
  { k: "comentar", ferr: "programacao", nome: "Comentar nas atividades da Programação", desc: "Escreve comentários e responde (ex.: cliente discorda de um avanço).", padrao: ["tecnico", "cliente"] },
  // Conta apresentadora (pedido do MARLON, 15/12/2026): ver ehApresentador() em contas-e-acessos.js e backend/supabase/apresentador.sql.
  { k: "apresentador", ferr: "programacao", nome: "Apresentador", desc: "Vê a programação de todas as disciplinas; só altera e lança avanço nas disciplinas da própria conta.", padrao: [] },
  // Pedido do MARLON (15/12/2026): ver ehEditorProg() em contas-e-acessos.js. Sem SQL (o banco já deixa o técnico gravar as linhas dele).
  { k: "editar_prog", ferr: "programacao", nome: "Editar a própria programação", desc: "Só técnico: corrige descrição, PROG. e demais campos das atividades da própria disciplina também na semana vigente. Não exclui atividades nem mexe em semanas passadas.", padrao: [] }
];
/** Tabelas do banco de cada ferramenta e o nível que precisa para gravar nelas (a tela recusa antes do banco). */
const PERM_TABELAS = {
  programacoes_campo: ["programacao", 3], edicoes_atividade: ["programacao", 3], justificativas: ["programacao", 3], programacoes_versoes: ["programacao", 3],
  projeto_marcas: ["programacao", 3], projetos_web: ["programacao", 3], documentos_notas: ["programacao", 3],
  wla_itens: ["wla", 4], pull_itens: ["pull", 4], sala_guerra: ["salaguerra", 4], sup_itens: ["suprimentos", 4], ef_itens: ["mapaefetivo", 4],
  med_itens: ["medicao", 4], takeoff_itens: ["takeoff", 4], rel_itens: ["relatorios", 4], compromissos: ["compromissos", 4],
  fluxo_vinculos: ["fluxo", 4], cronogramas: ["cronograma", 4], marcos_entregas: ["milestones", 4]
  // prod_itens fica de fora de propósito: cada tipo de registro (índice, vínculo, justificativa, curva) tem a sua regra
  // (produtividade.sql, prod_pode_gravar), e as telas da Produtividade conferem o nível antes de gravar.
};

const ehAdminPerm = p => ["admin", "gerente"].includes(p?.papel);
const permLinha = id => (estado.permissoes || []).find(x => x.id === id);
/**
 * Setores criados pelo administrador (botão + no Modelo por tipo de conta, pedido do MARLON 27/11/2026). Cada setor é uma
 * linha "papel:s_<nome>" com nome, tipo base e os níveis de todas as ferramentas. A conta do setor fica no banco com o
 * papel do tipo base (que decide quais disciplinas ela vê) e a linha "conta:<id>" guarda o setor.
 */
const ehSetor = t => /^s_/.test(String(t || ""));
const setoresPerm = () => (estado.permissoes || []).filter(x => /^papel:s_/.test(x.id)).map(x => ({ k: x.id.slice(6), nome: x.nome || x.id.slice(8), base: x.base || "producao" }))
  .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
const setorDe = t => setoresPerm().find(x => x.k === t);
/** Tipo base de um tipo de conta (o próprio tipo, ou o tipo em que o setor se baseia). */
const baseDoTipo = t => ehSetor(t) ? setorDe(t)?.base || "producao" : t;
/** Todos os tipos configuráveis: os do VÉRTICE e os setores criados. */
const tiposPerm = () => [...TIPOS_PERM, ...setoresPerm().map(x => x.k)];
/** Setor da conta (vazio = segue o próprio papel). */
const setorDaConta = id => { const s = permLinha("conta:" + id)?.setor; return s && setorDe(s) ? s : ""; };
/** Nome do tipo de uma conta (o setor, se tiver). */
const nomeTipoConta = p => { const s = p && setorDaConta(p.id); return s ? setorDe(s).nome : PAPEIS[p?.papel] || p?.papel || ""; };
const nomeTipo = t => ehSetor(t) ? setorDe(t)?.nome || t : PAPEIS[t] || t;
const nivelValido = v => v !== undefined && v !== null && v !== "" && isFinite(Number(v));
/** Ferramentas que aparecem no menu de permissões, na ordem do Início. */
function permFerramentas() {
  let l = []; try { l = FERRAMENTAS.filter(f => !FERR_RETIRADAS.has(f.k) && !f.breve).map(f => ({ k: f.k, nome: f.nome, cor: f.cor })); } catch (e) {}
  // Prog. de materiais (tela da Programação) tem permissão própria, logo abaixo da Programação (pedido do MARLON, 07/12/2026).
  const ip = l.findIndex(f => f.k === "programacao");
  if (ip >= 0) l.splice(ip + 1, 0, { k: "materiais", nome: "Prog. de materiais", cor: l[ip].cor });
  return l;
}
const niveisDaFerr = k => NIVEIS_PERM.filter(n => !n.so || n.so === k || (n.so === "programacao" && k === "materiais"));
const nomeNivel = n => (NIVEIS_PERM.find(x => x.n === Number(n)) || NIVEIS_PERM[0]).nome;
function nivelPadrao(papel, k) { if (ehAdminPerm({ papel })) return 4; const pd = PERM_PADRAO[baseDoTipo(papel)]; return pd?.[k] ?? (k === "materiais" ? pd?.programacao : 0) ?? 0; }
/** Nível do modelo do tipo de conta (o que o administrador gravou ou, sem nada gravado, o padrão). */
function nivelDoTipo(papel, k) { if (ehAdminPerm({ papel })) return 4; const v = permLinha("papel:" + papel)?.niveis?.[k]; return nivelValido(v) ? Number(v) : k === "materiais" ? nivelDoTipo(papel, "programacao") : nivelPadrao(papel, k); }
/** Nível de uma conta: a personalização da conta, senão o modelo do tipo. */
function nivelConta(p, k) {
  if (!p) return 0; if (p.ativo === false) return 0; if (ehAdminPerm(p)) return 4;
  const v = permLinha("conta:" + p.id)?.niveis?.[k]; if (nivelValido(v)) return Number(v);
  // Prog. de materiais sem nível escolhido (nem na conta nem no tipo) = nível da Programação desta conta.
  if (k === "materiais") { const tp = setorDaConta(p.id) || p.papel, vt = permLinha("papel:" + tp)?.niveis?.materiais; return nivelValido(vt) ? Number(vt) : nivelConta(p, "programacao"); }
  return nivelDoTipo(setorDaConta(p.id) || p.papel, k);
}
const extraPadrao = (papel, e) => ehAdminPerm({ papel }) || !!PERM_EXTRAS.find(x => x.k === e)?.padrao.includes(baseDoTipo(papel));
function extraDoTipo(papel, e) { if (ehAdminPerm({ papel })) return true; const v = permLinha("papel:" + papel)?.extras?.[e]; return typeof v === "boolean" ? v : extraPadrao(papel, e); }
// "Comentar" segue SÓ o modelo do tipo/setor (Configurações › Permissões): ajuste antigo gravado na conta não vale mais
// (pedido do MARLON, 21/12/2026: a conta da Qualidade comentava com o tipo marcado "sem autorização").
const EXTRAS_SO_DO_TIPO = ["comentar"];
function extraConta(p, e) { if (!p) return false; if (ehAdminPerm(p)) return true; const v = EXTRAS_SO_DO_TIPO.includes(e) ? undefined : permLinha("conta:" + p.id)?.extras?.[e]; return typeof v === "boolean" ? v : extraDoTipo(setorDaConta(p.id) || p.papel, e); }
/** Nível da conta que está usando o sistema. */
// Módulo fora do plano da empresa (Gestão SaaS, nucleo/gestao-saas.js): nível 0 até para o administrador.
const nivelFerr = k => moduloBloqueado(k) ? 0 : nivelConta(estado.perfil, k);
/** A conta altera dados na ferramenta (acesso total). Na Programação, o nível 3 lança avanço (ver regraTrava). */
const podeEditarFerr = k => nivelFerr(k) >= 4;
/** A ferramenta é só leitura para esta conta (sem acesso total). */
const soLeFerr = k => !podeEditarFerr(k);
/** Programação: a conta não grava nada (só visualizar ou visualizar e baixar). */
const progSoLe = () => nivelFerr("programacao") <= 2;
/** A conta não grava em ferramenta nenhuma (como o cliente): a página inteira fica em modo leitura. */
const contaSoLeitura = () => !ehAdminPerm(estado.perfil) && !permFerramentas().some(f => nivelFerr(f.k) >= 3);

/** Lê as permissões gravadas (banco sem a tabela: vale o padrão de cada tipo). */
async function carregarPermissoes() {
  try {
    const { data, error } = await sb.from("permissoes").select("*");
    if (error) throw error;
    estado.permissoes = data || []; estado.faltaPerm = false;
    // Nome dos setores nas listas de papéis (etiquetas, Minha conta...).
    setoresPerm().forEach(x => { PAPEIS[x.k] = x.nome; });
  } catch (e) { estado.permissoes = estado.permissoes || []; estado.faltaPerm = true; }
}

// ------------------------------------------------------------------ Tela: Configurações › Permissões (só o administrador)
/** Rascunho da tela (o administrador muda vários campos e salva de uma vez). */
function permRascunho() {
  if (estado.permRasc) return estado.permRasc;
  const r = {};
  tiposPerm().forEach(t => {
    const l = permLinha("papel:" + t);
    r[t] = { niveis: { ...(l?.niveis || {}) }, extras: { ...(l?.extras || {}) } };
  });
  return estado.permRasc = r;
}
const permRascT = t => permRascunho()[t] || (permRascunho()[t] = { niveis: {}, extras: {} });
const permRascNivel = (t, k) => { const v = permRascT(t).niveis[k]; return nivelValido(v) ? Number(v) : k === "materiais" ? permRascNivel(t, "programacao") : nivelPadrao(t, k); };
const permRascExtra = (t, e) => { const v = permRascT(t).extras[e]; return typeof v === "boolean" ? v : extraPadrao(t, e); };
const permSujo = () => !!estado.permSujo;

/** Lista de níveis. padrao != null (diálogo da conta): primeira opção "Modelo do tipo" (valor ""). */
function selNivel(k, valor, attrs, padrao, curto) {
  const tem = valor !== "" && valor != null;
  return `<select class="perm-sel n${tem ? Number(valor) : "m"}" ${attrs}>${padrao != null ? `<option value="">Modelo do tipo: ${esc(nomeNivel(padrao))}</option>` : ""}
    ${niveisDaFerr(k).map(n => `<option value="${n.n}" ${tem && Number(valor) === n.n ? "selected" : ""}>${esc(curto ? n.curto : n.nome)}</option>`).join("")}</select>`;
}

function areaPermissoes() {
  if (!ehGerente()) return `<p class="mudo">Só o administrador abre as permissões.</p>`;
  const fs = permFerramentas(), r = permRascunho(), TP = tiposPerm();
  const cab = TP.map(t => `<th class="${ehSetor(t) ? "perm-setor" : ""}"><div class="perm-tipo">${esc(TIPO_CURTO[t] || nomeTipo(t))}${ehSetor(t) ? `
        <span class="perm-setor-bts"><button class="bt-ic" title="Renomear o setor" onclick="dialogoSetorPerm('${t}')">✏️</button><button class="bt-ic" title="Excluir o setor" onclick="excluirSetorPerm('${t}')">🗑️</button></span>` : ""}</div>
      ${ehSetor(t) ? `<small class="mudo perm-base">base: ${esc(TIPO_CURTO[baseDoTipo(t)] || "")}</small>` : ""}
      <select class="perm-todas" title="Aplicar um nível a todas as ferramentas deste tipo" onchange="permAplicarColuna('${t}',this.value);this.value=''">
        <option value="">Todas…</option>${NIVEIS_PERM.filter(n => !n.so).map(n => `<option value="${n.n}">${esc(n.nome)}</option>`).join("")}<option value="padrao">${ehSetor(t) ? "Igual ao tipo base" : "Voltar ao padrão"}</option></select></th>`).join("")
    + `<th class="perm-mais"><button class="perm-bt-mais" title="Adicionar setor" aria-label="Adicionar setor" onclick="dialogoSetorPerm()" ${estado.faltaPerm ? "disabled" : ""}>＋</button><small class="mudo">Setor</small></th>`;
  const linhas = fs.map(f => `<tr><th class="perm-ferr"><span class="perm-bola" style="background:${esc(f.cor || "#888")}"></span>${esc(f.nome)}</th>
      <td class="perm-adm"><span class="perm-chip n4">Total</span></td>
      ${TP.map(t => { const v = permRascNivel(t, f.k), mud = !ehSetor(t) && v !== nivelPadrao(t, f.k);
        return `<td class="${mud ? "perm-mudou" : ""}" title="${mud ? "Diferente do padrão do VÉRTICE (" + esc(nomeNivel(nivelPadrao(t, f.k))) + ")" : "Padrão do VÉRTICE"}">${selNivel(f.k, v, `onchange="permMudarNivel('${t}','${f.k}',this)" title="${esc(nomeNivel(v))}"`, null, true)}</td>`; }).join("")}<td></td></tr>`).join("");
  const extras = PERM_EXTRAS.map(x => `<tr class="perm-extra"><th class="perm-ferr">${esc(x.nome)}<small>${esc(x.desc)}</small></th><td class="perm-adm">✔</td>
      ${TP.map(t => `<td><label class="perm-ck"><input type="checkbox" ${permRascExtra(t, x.k) ? "checked" : ""} onchange="permMudarExtra('${t}','${x.k}',this.checked)"> Sim</label></td>`).join("")}<td></td></tr>`).join("");
  const contas = (estado.dados?.perfis || []).filter(p => !ehAdminPerm(p) && permContaPersonalizada(p.id));
  return `${estado.faltaPerm ? `<div class="aviso-banco">⚠️ Falta rodar o arquivo <b>permissoes.sql</b> no SQL Editor do Supabase. Até lá vale o padrão de cada tipo e não dá para salvar.</div>` : ""}
  <fieldset class="paleta"><legend>Níveis de acesso</legend>
    <div class="perm-legenda">${NIVEIS_PERM.map(n => `<div><span class="perm-chip n${n.n}">${esc(n.nome)}</span><span class="mudo">${esc(n.desc)}</span></div>`).join("")}</div>
    <p class="mudo" style="margin:0">Criar, editar e excluir contas é só do administrador; nenhum nível libera isso. Cada conta continua vendo só as disciplinas liberadas nela.
      O banco de dados segue as mesmas permissões (quem não tem acesso não lê nem grava, mesmo fora da tela).</p>
  </fieldset>
  <fieldset class="paleta"><legend>Modelo por tipo de conta</legend>
    <div class="perm-topo"><button class="primario" onclick="dialogoSetorPerm()" ${estado.faltaPerm ? "disabled" : ""}>＋ Adicionar setor</button></div>
    <p class="mudo" style="margin:0">Vale para todas as contas do tipo. Células em amarelo estão diferentes do padrão do VÉRTICE.
      Use o <b>＋</b> para criar um setor novo (ex.: Planejamento, Segurança): ele vira uma coluna aqui e uma opção de papel ao criar conta.</p>
    <div class="tabela perm-tabela"><table><thead><tr><th>Ferramenta</th><th><div class="perm-tipo">Admin.</div><small class="mudo">sempre</small></th>${cab}</tr></thead>
      <tbody>${linhas}${extras}
      <tr class="perm-extra"><th class="perm-ferr">Criar, editar e excluir contas</th><td class="perm-adm">✔</td>${TP.map(() => `<td class="mudo">Não</td>`).join("")}<td></td></tr></tbody></table></div>
    <div class="perm-acoes"><button class="primario" onclick="salvarPermissoesTipos()" ${estado.faltaPerm ? "disabled" : ""}>Salvar permissões</button>
      <button class="bt-sec" onclick="permDescartar()" ${permSujo() ? "" : "disabled"}>Desfazer alterações</button>
      <button class="bt-sec" onclick="permPadraoTudo()">Voltar tudo ao padrão do VÉRTICE</button>
      <span class="mudo">${permSujo() ? "Há alterações não salvas." : ""}</span></div>
  </fieldset>
  ${contas.length ? `<fieldset class="paleta"><legend>Contas com permissões próprias</legend>
    <div class="tabela"><table><thead><tr><th>Conta</th><th>Tipo</th><th>Diferente do modelo</th><th></th></tr></thead><tbody>
      ${contas.map(p => `<tr><td>${esc(p.nome || p.email)}</td><td>${esc(nomeTipoConta(p))}</td><td>${esc(permResumoConta(p))}</td>
        <td style="white-space:nowrap"><button class="link" onclick="permVoltarContaAoModelo('${p.id}')">Usar o modelo</button></td></tr>`).join("")}
      </tbody></table></div></fieldset>` : ""}`;
}
function permMudarNivel(t, k, sel) { permRascT(t).niveis[k] = Number(sel.value); estado.permSujo = true; desenhar(); }
function permMudarExtra(t, e, v) { permRascT(t).extras[e] = v; estado.permSujo = true; desenhar(); }
function permAplicarColuna(t, v) {
  if (!v) return;
  const r = permRascT(t);
  if (v === "padrao") { if (ehSetor(t)) { const b = baseDoTipo(t); permFerramentas().forEach(f => { r.niveis[f.k] = nivelDoTipo(b, f.k); }); PERM_EXTRAS.forEach(x => { r.extras[x.k] = extraDoTipo(b, x.k); }); } else { r.niveis = {}; r.extras = {}; } }
  else permFerramentas().forEach(f => { r.niveis[f.k] = Number(v) === 3 && !["programacao", "materiais"].includes(f.k) ? 2 : Number(v); });
  estado.permSujo = true; desenhar();
}
function permDescartar() { estado.permRasc = null; estado.permSujo = false; desenhar(); }
function permPadraoTudo() {
  if (!confirm("Voltar todos os tipos de conta ao padrão do VÉRTICE? (As contas com permissões próprias continuam como estão.) Depois clique em Salvar permissões.")) return;
  TIPOS_PERM.forEach(t => { permRascunho()[t] = { niveis: {}, extras: {} }; });
  estado.permSujo = true; desenhar();
}
/** Grava só o que é diferente do padrão (o resto segue o padrão do VÉRTICE). */
function limparPerm(papel, niveis, extras, base) {
  const n = {}, x = {};
  Object.entries(niveis || {}).forEach(([k, v]) => { if (nivelValido(v) && Number(v) !== base.nivel(k)) n[k] = Number(v); });
  Object.entries(extras || {}).forEach(([k, v]) => { if (typeof v === "boolean" && v !== base.extra(k)) x[k] = v; });
  return { niveis: n, extras: x };
}
async function salvarPermissoesTipos() {
  const r = permRascunho(), agora = new Date().toISOString();
  const regs = TIPOS_PERM.map(t => ({ id: "papel:" + t, ...limparPerm(t, permRascT(t).niveis, permRascT(t).extras, { nivel: k => nivelPadrao(t, k), extra: e => extraPadrao(t, e) }), atualizado_em: agora, atualizado_por: meuId() || null }));
  // Setor: grava os níveis de TODAS as ferramentas (o banco não volta ao tipo base para o que faltar).
  setoresPerm().forEach(x => { const l = permLinha("papel:" + x.k), n = {}, e = {};
    permFerramentas().forEach(f => { n[f.k] = permRascNivel(x.k, f.k); }); PERM_EXTRAS.forEach(q => { e[q.k] = permRascExtra(x.k, q.k); });
    regs.push({ id: l.id, nome: l.nome, base: l.base, niveis: n, extras: e, atualizado_em: agora, atualizado_por: meuId() || null }); });
  const { error } = await sb.from("permissoes").upsert(regs);
  if (error) return aviso("Não foi possível salvar as permissões: " + (/permissoes|relation|schema cache/i.test(error.message) ? "falta rodar o arquivo permissoes.sql no Supabase." : traduzir(error.message)));
  await carregarPermissoes(); estado.permRasc = null; estado.permSujo = false; desenhar();
  aviso("Permissões salvas. Valem para cada conta na próxima vez que ela abrir ou atualizar o sistema.");
}

// ------------------------------------------------------------------ Permissões de uma conta (Criar conta e Editar conta)
const permContaPersonalizada = id => { const l = permLinha("conta:" + id); return !!l && (Object.keys(l.niveis || {}).length > 0 || Object.keys(l.extras || {}).length > 0); };
function permResumoConta(p) {
  const l = permLinha("conta:" + p.id) || {}, fs = permFerramentas();
  const n = Object.entries(l.niveis || {}).map(([k, v]) => `${fs.find(f => f.k === k)?.nome || k}: ${nomeNivel(v)}`);
  const x = Object.entries(l.extras || {}).map(([k, v]) => `${PERM_EXTRAS.find(e => e.k === k)?.nome || k}: ${v ? "sim" : "não"}`);
  return [...n, ...x].join(" · ");
}
/** Grava (ou apaga, se tudo segue o modelo) as permissões próprias de uma conta. */
async function gravarPermConta(conta, papel, p, setor = "") {
  if (!conta) return null;
  p = p || { niveis: {}, extras: {} };
  const id = "conta:" + conta, vazio = !Object.keys(p.niveis).length && !Object.keys(p.extras).length && !setor;
  if (estado.faltaPerm) return vazio ? null : { message: "falta rodar o arquivo permissoes.sql no Supabase." };
  if (ehAdminPerm({ papel }) || vazio) {
    if (!permLinha(id)) return null;
    const { error } = await sb.from("permissoes").delete().eq("id", id);
    return error;
  }
  const { error } = await sb.from("permissoes").upsert({ id, niveis: p.niveis, extras: p.extras, setor: setor || null, atualizado_em: new Date().toISOString(), atualizado_por: meuId() || null });
  return error;
}
async function permVoltarContaAoModelo(conta) {
  const p = (estado.dados?.perfis || []).find(x => x.id === conta);
  const error = await gravarPermConta(conta, p?.papel, null, setorDaConta(conta)); // mantém o setor da conta
  if (error) return aviso("Não foi possível: " + traduzir(error.message));
  await carregarPermissoes(); desenhar(); aviso("A conta voltou a seguir o modelo do tipo.");
}

// ------------------------------------------------------------------ Setores (botão + do Modelo por tipo de conta)
const slugSetor = n => "s_" + String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30);
/** Novo setor (sem k) ou renomear (com k). */
function dialogoSetorPerm(k) {
  const x = k ? setorDe(k) : null;
  dialogo(x ? "Renomear setor" : "Adicionar setor", `
    <label>Nome do setor *<input id="spNome" value="${esc(x?.nome || "")}" placeholder="Ex.: Planejamento, Segurança, Engenharia"></label>
    ${x ? "" : `<label>Começar com as permissões de<select id="spBase">${TIPOS_PERM.map(t => `<option value="${t}" ${t === "producao" ? "selected" : ""}>${esc(PAPEIS[t] || t)}</option>`).join("")}</select></label>
    <p class="mudo" style="font-size:13px;margin:0">O setor copia os níveis desse tipo e depois você ajusta cada ferramenta na coluna nova. O tipo base também decide o que a conta enxerga:
      com base em Técnico, ela vê só as disciplinas liberadas na conta; com base em Produção, Qualidade ou Cliente, vê a obra inteira.</p>`}`, [
    { texto: "Cancelar" },
    { texto: x ? "Salvar" : "Adicionar", classe: "primario", acao: () => {
      const nome = val("spNome").trim();
      if (!nome) { aviso("Informe o nome do setor."); return false; }
      const dup = [...TIPOS_PERM.map(t => PAPEIS[t]), ...setoresPerm().filter(s => s.k !== k).map(s => s.nome)].some(n => normDisc(n) === normDisc(nome));
      if (dup) { aviso("Já existe um tipo de conta com esse nome."); return false; }
      gravarSetorPerm(k, nome, x ? x.base : val("spBase"));
    } }]);
}
async function gravarSetorPerm(k, nome, base) {
  const agora = new Date().toISOString();
  let reg;
  if (k) reg = { ...permLinha("papel:" + k), nome, atualizado_em: agora, atualizado_por: meuId() || null };
  else {
    let id = slugSetor(nome); if (id === "s_") id = "s_setor";
    for (let i = 2; permLinha("papel:" + id); i++) id = slugSetor(nome) + "_" + i;
    const n = {}, e = {};
    permFerramentas().forEach(f => { n[f.k] = nivelDoTipo(base, f.k); }); PERM_EXTRAS.forEach(q => { e[q.k] = extraDoTipo(base, q.k); });
    reg = { id: "papel:" + id, nome, base, niveis: n, extras: e, atualizado_em: agora, atualizado_por: meuId() || null };
  }
  delete reg.recebido_em;
  const { error } = await sb.from("permissoes").upsert(reg);
  if (error) return aviso("Não foi possível salvar o setor: " + (/permissoes|relation|schema cache|column/i.test(error.message) ? "falta rodar a versão nova do arquivo permissoes.sql no Supabase." : traduzir(error.message)));
  const rasc = estado.permRasc; await carregarPermissoes();
  if (rasc) { const t = reg.id.slice(6); if (!rasc[t]) rasc[t] = { niveis: { ...reg.niveis }, extras: { ...reg.extras } }; estado.permRasc = rasc; }
  desenhar(); aviso(k ? "Setor renomeado." : `Setor ${nome} criado. Ajuste os níveis na coluna nova e clique em Salvar permissões; ele já aparece ao criar conta.`);
}
async function excluirSetorPerm(k) {
  const x = setorDe(k); if (!x) return;
  const contas = (estado.permissoes || []).filter(l => /^conta:/.test(l.id) && l.setor === k);
  if (!confirm(`Excluir o setor ${x.nome}?` + (contas.length ? ` ${contas.length} conta(s) desse setor voltam a seguir o tipo ${PAPEIS[x.base] || x.base}.` : ""))) return;
  for (const c of contas) { const { recebido_em, ...r } = c; await sb.from("permissoes").upsert({ ...r, setor: null }); }
  const { error } = await sb.from("permissoes").delete().eq("id", "papel:" + k);
  if (error) return aviso("Não foi possível excluir: " + traduzir(error.message));
  if (estado.permRasc) delete estado.permRasc[k];
  delete PAPEIS[k];
  await carregarPermissoes(); desenhar(); aviso(`Setor ${x.nome} excluído.`);
}
/** Opções de papel nos diálogos de conta: os tipos do VÉRTICE e os setores criados. */
const opcoesSetores = sel => setoresPerm().map(x => `<option value="${x.k}" ${sel === x.k ? "selected" : ""}>${esc(x.nome)}</option>`).join("");
/** Valor do <select> de papel → papel gravado na conta (tipo base) e setor. */
const papelESetor = v => ehSetor(v) ? { papel: baseDoTipo(v), setor: v } : { papel: v, setor: "" };
