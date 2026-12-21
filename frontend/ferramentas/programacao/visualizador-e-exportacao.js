// ------------------------------------------------------------------ Visualizador com zoom (páginas do projeto)
const V = { lista: [], i: 0, z: 1, base: 1 };
function abrirVisor(lista, i = 0) {
  V.lista = lista.filter(p => estado.dados.urls[p.imagem]); if (!V.lista.length) return aviso("Esta página ainda não tem imagem no servidor.");
  V.i = Math.max(0, Math.min(i, V.lista.length - 1));
  if (!visor.open) visor.showModal();
  mostrarPaginaVisor();
}
function mostrarPaginaVisor() {
  const p = V.lista[V.i], url = estado.dados.urls[p.imagem], img = document.getElementById("visorImg");
  document.getElementById("visorLink").href = url;
  document.getElementById("visorTxt").textContent = `${p.projeto_codigo} · ${p.documento || ""} Rev. ${p.revisao} · pág. ${p.pagina}/${p.total_paginas} · ${nomeDe(p.usuario_id)} · ${dataHora(p.atualizado_em)}`;
  document.getElementById("vPag").textContent = `${V.i + 1}/${V.lista.length}`;
  document.getElementById("vAnt").disabled = V.i === 0; document.getElementById("vProx").disabled = V.i >= V.lista.length - 1;
  img.onload = () => ajustarVisor();
  img.src = url; if (img.complete && img.naturalWidth) ajustarVisor();
}
function paginaVisor(passo) { const j = V.i + passo; if (j < 0 || j >= V.lista.length) return; V.i = j; mostrarPaginaVisor(); }
/** Zoom 100% = página inteira na tela. */
function ajustarVisor() {
  const img = document.getElementById("visorImg"), area = document.getElementById("visorArea");
  if (!img.naturalWidth) return;
  V.base = Math.min((area.clientWidth - 16) / img.naturalWidth, (area.clientHeight - 16) / img.naturalHeight);
  V.z = 1; aplicarZoom(); area.scrollLeft = 0; area.scrollTop = 0;
}
function aplicarZoom() {
  const img = document.getElementById("visorImg"), area = document.getElementById("visorArea");
  const w = img.naturalWidth * V.base * V.z, h = img.naturalHeight * V.base * V.z;
  img.style.width = w + "px"; img.style.height = h + "px";
  img.style.marginTop = Math.max(8, (area.clientHeight - h) / 2) + "px"; img.style.marginBottom = "8px";
  document.getElementById("vZoom").textContent = Math.round(V.z * 100) + "%";
}
/** Muda o zoom mantendo parado o ponto (cx, cy) da área (padrão: o centro). */
function zoomVisor(fator, cx, cy) {
  const area = document.getElementById("visorArea"), img = document.getElementById("visorImg");
  const novo = Math.max(0.5, Math.min(8, V.z * fator)); if (novo === V.z) return;
  cx ??= area.clientWidth / 2; cy ??= area.clientHeight / 2;
  const x = (area.scrollLeft + cx - img.offsetLeft) / img.offsetWidth, y = (area.scrollTop + cy - img.offsetTop) / img.offsetHeight;
  V.z = novo; aplicarZoom();
  area.scrollLeft = img.offsetLeft + x * img.offsetWidth - cx; area.scrollTop = img.offsetTop + y * img.offsetHeight - cy;
}
(function ligarVisor() {
  const area = document.getElementById("visorArea"); if (!area) return;
  const pts = new Map(); let dist0 = 0, z0 = 1, arr = null;
  const pos = e => { const r = area.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  area.addEventListener("wheel", e => { e.preventDefault(); const [x, y] = pos(e); zoomVisor(e.deltaY < 0 ? 1.15 : 1 / 1.15, x, y); }, { passive: false });
  area.addEventListener("dblclick", e => { const [x, y] = pos(e); zoomVisor(V.z < 2 ? 2.5 / V.z : 1 / V.z, x, y); });
  area.addEventListener("pointerdown", e => {
    pts.set(e.pointerId, [e.clientX, e.clientY]); area.setPointerCapture(e.pointerId);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; dist0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = V.z; arr = null; }
    else arr = { x: e.clientX, y: e.clientY, l: area.scrollLeft, t: area.scrollTop };
    area.classList.add("arrastando");
  });
  area.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && dist0) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = area.getBoundingClientRect();
      zoomVisor(z0 * d / dist0 / V.z, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
    } else if (arr) { area.scrollLeft = arr.l - (e.clientX - arr.x); area.scrollTop = arr.t - (e.clientY - arr.y); }
  });
  const fim = e => { pts.delete(e.pointerId); if (pts.size < 2) dist0 = 0; if (!pts.size) { arr = null; area.classList.remove("arrastando"); } };
  area.addEventListener("pointerup", fim); area.addEventListener("pointercancel", fim);
  document.addEventListener("keydown", e => { if (!visor.open) return; if (e.key === "ArrowRight") paginaVisor(1); if (e.key === "ArrowLeft") paginaVisor(-1); if (e.key === "+" || e.key === "=") zoomVisor(1.25); if (e.key === "-") zoomVisor(1 / 1.25); });
  window.addEventListener("resize", () => { if (visor.open) ajustarVisor(); });
})();

/** Páginas do projeto [codigo] que chegaram do tablet (por documento, revisão e página). */
function paginasDoProjeto(codigo) {
  const n = normDisc(codigo);
  return (estado.dados?.paginas || []).filter(x => normDisc(x.projeto_codigo) === n && estado.dados.urls[x.imagem])
    .sort((a, b) => String(a.documento).localeCompare(String(b.documento)) || String(b.revisao).localeCompare(String(a.revisao)) || a.pagina - b.pagina);
}
/**
 * Abre o projeto direto da programação (coluna DESENHO da Semanal, projeto da Tabela): o PDF de Projetos no visor de
 * marcação (marca-texto, balões, cotas…; ver marcar-projeto.js). Sem PDF, as páginas que vieram do tablet; sem nada, um aviso.
 */
function abrirProjetoProg(projetoId, codigo) {
  const pj = projetoId ? mapa(T("projetos"))[projetoId] : T("projetos").find(p => normDisc(p.codigo) === normDisc(codigo));
  const cod = pj?.codigo || codigo;
  const g = acharDocDoDesenho(cod) || (pj && codigo && acharDocDoDesenho(codigo));
  if (g) return marcarProjeto(g);
  const pags = paginasDoProjeto(cod);
  if (pags.length) return abrirVisor(pags, 0);
  avisoDesenhoNaoEncontrado(cod || "");
}

/** Papéis que esta conta pode dar: só o administrador, e ele dá administrador, técnico ou apropriador. */
const papeisQuePosso = () => ehDono() ? ["admin", "tecnico", "medicao", "apropriador", "producao", "qualidade", "cliente", "sup_supervisor", "sup_comprador"] : [];
function listaDisciplinas() {
  const v = new Set((estado.dados?.perfis || []).map(p => p.disciplina).filter(Boolean));
  try { atividadesTablet().forEach(a => a.disciplina && v.add(a.disciplina)); } catch (e) {}
  return `<datalist id="dl-disc">${[...v].sort().map(x => `<option value="${esc(x)}">`).join("")}</datalist>`;
}
function abaEquipe(perfis) {
  const ordem = { admin: 0, gerente: 0, tecnico: 1, apropriador: 2, producao: 3, qualidade: 3, medicao: 1, sup_supervisor: 3, sup_comprador: 3, cliente: 4 };
  return `<div class="cartao"><div class="topo-tabela"><span class="mudo"><b>Administrador</b>: acesso total (vê tudo, cria, edita e exclui contas e programações).
      <b>Técnico</b>: trabalha nas disciplinas liberadas na conta dele. <b>Apropriador</b>: lança os avanços no tablet.
      <b>Produção</b>, <b>Qualidade</b>, <b>Técnico de medição</b> e <b>Cliente</b>: cada um com as ferramentas do seu tipo. Use o e-mail corporativo de cada pessoa.
      O que cada tipo de conta faz em cada ferramenta (sem acesso, só visualizar, visualizar e baixar, lançar avanço ou acesso total) fica em
      <button class="link" onclick="abrirConfigInicio('permissoes')">Configurações › Permissões</button>.</span></div>
    <div class="tabela"><table><thead><tr><th>Nome</th><th>Matrícula</th><th>E-mail</th><th>Papel</th><th>Disciplinas</th><th>Permissões</th><th>Situação</th><th>Desde</th>${ehDono() ? "<th></th>" : ""}</tr></thead><tbody>
    ${perfis.slice().sort((x, y) => (ordem[x.papel] ?? 9) - (ordem[y.papel] ?? 9) || String(x.nome).localeCompare(String(y.nome))).map(p => { const eu = p.id === estado.perfil.id;
      return `<tr><td>${esc(p.nome)}${eu ? ` <span class="mudo">(você)</span>` : ""}</td><td>${esc(p.matricula)}</td><td>${esc(p.email)}</td>
      <td><span class="etiqueta">${esc(nomeTipoConta(p))}</span>${!ehAdminPerm(p) && extraConta(p, "apresentador") ? ` <span class="etiqueta ok" title="Vê todas as disciplinas; só altera as dela">Apresentador</span>` : ""}${p.papel === "tecnico" && extraConta(p, "editar_prog") ? ` <span class="etiqueta ok" title="Corrige descrição e PROG. da própria disciplina também na semana vigente">Edita programação</span>` : ""}</td><td>${p.papel === "tecnico" ? esc(p.disciplina || "Todas") : "Todas"}</td>
      <td>${ehAdminPerm(p) ? "Acesso total" : permContaPersonalizada(p.id) ? `<span class="etiqueta perm-pers" title="${esc(permResumoConta(p))}">Próprias</span>` : `<span class="mudo">Modelo do tipo</span>`}</td>
      <td>${p.ativo ? "Ativa" : `<span class="ruim">Bloqueada</span>`}</td><td class="mudo">${dataBR(p.criado_em)}</td>
      ${ehDono() ? `<td style="white-space:nowrap"><button class="link" onclick="dialogoEditarConta('${p.id}')">Editar</button>
        ${eu ? "" : `<button class="link" style="color:var(--danger)" onclick="excluirConta('${p.id}')">Excluir</button>`}</td>` : ""}</tr>`; }).join("")}
    </tbody></table></div>${listaDisciplinas()}</div>`;
}

/** Caixinha "Apresentador" dos diálogos de conta (pedido do MARLON, 15/12/2026). */
const campoApresentador = (id, on) => `<label class="linha-check"><input type="checkbox" id="${id}" ${on ? "checked" : ""} ${estado.faltaPerm ? "disabled" : ""}> <b>Apresentador</b></label>
    <p class="mudo" style="font-size:13px;margin-top:0">Vê a programação de todas as disciplinas, mas só altera e dá avanço nas disciplinas marcadas acima (marque pelo menos uma). Não muda nada para administrador, cliente e técnico de medição.</p>`;
/** Extras da conta com a caixinha aplicada: só guarda o que é diferente do modelo do tipo. */
function extrasApresentador(extras, tipo, on, k = "apresentador") {
  const x = { ...(extras || {}) }; delete x[k];
  if (on !== extraDoTipo(tipo, k)) x[k] = on;
  return x;
}
/** Caixinha "Editar a própria programação" (pedido do MARLON, 15/12/2026): ver ehEditorProg() em contas-e-acessos.js. */
const campoEditorProg = (id, on) => `<label class="linha-check"><input type="checkbox" id="${id}" ${on ? "checked" : ""} ${estado.faltaPerm ? "disabled" : ""}> <b>Editar a própria programação</b></label>
    <p class="mudo" style="font-size:13px;margin-top:0">Só para técnico: corrige a descrição, o PROG. e os demais campos das atividades das disciplinas marcadas acima também na semana vigente. Continua sem excluir atividades e sem alterar semanas passadas.</p>`;
/** Extras da conta com as duas caixinhas (Apresentador e Editar a própria programação). */
const extrasDasCaixas = (extras, tipo, apres, edProg) => extrasApresentador(extrasApresentador(extras, tipo, apres), tipo, edProg, "editar_prog");

/** Cria a conta já com papel e disciplina: grava o convite e cadastra o e-mail com a senha inicial (sem chave secreta). */
function dialogoCriarConta() {
  const pode = papeisQuePosso();
  if (!pode.length) return aviso("Só o administrador cria contas.");
  dialogo("Criar conta", `
    <label>Nome *<input id="cNome"></label>
    <div class="duas"><label>E-mail *<input id="cEmail" type="email" autocomplete="off"></label><label>Matrícula<input id="cMat"></label></div>
    <div class="duas"><label>Papel<select id="cPapel">${pode.map(k => `<option value="${k}" ${k === "tecnico" ? "selected" : ""}>${PAPEIS[k]}</option>`).join("")}${opcoesSetores()}</select></label>
      <span></span></div>
    ${campoDiscs("cDisc", "")}
    ${campoApresentador("cApres", false)}
    ${campoEditorProg("cEdProg", false)}
    <label>Senha inicial * (mínimo 6 caracteres; a pessoa pode trocar depois)<input id="cSenha" type="text" autocomplete="off"></label>
    <p class="mudo" style="font-size:13px">O que a conta faz em cada ferramenta segue o tipo escolhido (Configurações › Permissões).</p>
    <p class="mudo" style="font-size:13px">Se o Supabase pedir confirmação de e-mail, a pessoa recebe um e-mail e precisa confirmar antes de entrar.</p>${listaDisciplinas()}`, [
    { texto: "Cancelar" },
    { texto: "Criar conta", classe: "primario", acao: () => {
      const c = { nome: val("cNome").trim(), email: val("cEmail").trim().toLowerCase(), matricula: val("cMat").trim(), ...papelESetor(val("cPapel")), disciplina: lerDiscs("cDisc"), senha: val("cSenha"), apresentador: !!document.getElementById("cApres")?.checked, editar_prog: !!document.getElementById("cEdProg")?.checked };
      if (!c.nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) { aviso("Informe o nome e um e-mail válido."); return false; }
      if (c.senha.length < 6) { aviso("A senha inicial precisa de pelo menos 6 caracteres."); return false; }
      if ((estado.dados?.perfis || []).some(p => String(p.email).toLowerCase() === c.email)) { aviso("Já existe uma conta com esse e-mail. Mude o papel e a disciplina na tabela."); return false; }
      criarConta(c);
    } }
  ]);
  document.getElementById("dlg").classList.add("largo");
}
async function criarConta(c) {
  aviso("Criando a conta…");
  const { error: e1 } = await sb.from("convites").upsert({ email: c.email, nome: c.nome, matricula: c.matricula, papel: c.papel, disciplina: c.disciplina });
  if (e1) return aviso("Não foi possível criar: " + traduzir(e1.message));
  let novoIdConta = null;
  if (DEMO) {
    novoIdConta = "demo-" + novoId();
    await sb.from("perfis").upsert({ id: novoIdConta, email: c.email, nome: c.nome, matricula: c.matricula, papel: c.papel, disciplina: c.disciplina, ativo: true, criado_em: new Date().toISOString() });
  } else {
    // Cliente separado: cadastrar não pode trocar a sessão de quem está criando.
    const outro = supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE, { auth: { persistSession: false, autoRefreshToken: false, storageKey: "vertice-cadastro" } });
    const { data: d2, error: e2 } = await outro.auth.signUp({ email: c.email, password: c.senha, options: { data: { nome: c.nome, matricula: c.matricula } } });
    if (e2) { await sb.from("convites").delete().eq("email", c.email); return aviso("Não foi possível criar: " + traduzir(e2.message)); }
    novoIdConta = d2?.user?.id || null;
  }
  // Setor criado em Configurações › Permissões: a conta nasce com o papel do tipo base e fica ligada ao setor.
  let ePerm = null;
  // Caixinhas Apresentador e Editar a própria programação: marcadas, gravam na conta; desmarcadas, a conta segue o tipo.
  const tc = c.setor || c.papel, extras = { ...(c.apresentador ? extrasApresentador({}, tc, true) : {}), ...(c.editar_prog ? extrasApresentador({}, tc, true, "editar_prog") : {}) };
  if (c.setor || Object.keys(extras).length) {
    ePerm = novoIdConta ? await gravarPermConta(novoIdConta, c.papel, { niveis: {}, extras }, c.setor) : { message: "o servidor não devolveu o id da conta nova; abra Editar na conta e escolha o setor e as opções Apresentador / Editar a própria programação." };
    await carregarPermissoes();
  }
  await carregar(true);
  aviso(`Conta de ${c.setor ? nomeTipo(c.setor) : PAPEIS[c.papel]} criada para ${c.nome}. Passe o e-mail e a senha inicial para a pessoa.` + (ePerm ? ` Atenção: o setor ou as opções Apresentador / Editar a própria programação não foram salvos (${traduzir(ePerm.message)}).` : ""));
}

/** Disciplinas conhecidas (contas e atividades), para marcar as que o técnico pode programar. */
function discsConhecidas() {
  const v = new Map(), por = x => { const t = String(x || "").trim(), k = normDisc(t); if (k && !v.has(k)) v.set(k, t); };
  (estado.dados?.perfis || []).forEach(p => String(p.disciplina || "").split(/[,;]/).forEach(por));
  try { atividadesTablet().forEach(a => por(a.disciplina)); } catch (e) {}
  return [...v.values()].sort((a, b) => a.localeCompare(b));
}
/** Sigla da WBS de uma disciplina pela ordem de Configurações (ex.: EST). */
function siglaDisc(n) { const i = casaBloco(n); return i >= 0 ? ordemBlocos()[i].sigla : siglaPadrao(n); }
/**
 * Disciplinas cadastradas em Configurações, cada uma com caixa de seleção e a sigla da WBS (pedido do MARLON, 14/11/2026).
 * Marque uma ou mais para o técnico; nenhuma marcada = todas. Disciplina já liberada que saiu do cadastro continua marcada.
 */
function campoDiscs(id, valor) {
  const sel = discsDe(valor);
  let todas = discsCadastradas(); if (!todas.length) todas = discsConhecidas();
  // Disciplinas da estrutura da programação (Configurações) entram também, mesmo que faltem no cadastro
  // (ex.: ELÉTRICA não aparecia na lista ao criar conta — pedido do MARLON, 24/11/2026).
  try { ordemBlocos().forEach(o => { if (!todas.some(t => normDisc(t) === normDisc(o.nome) || siglaDisc(t) === o.sigla)) todas.push(o.nome); }); } catch (e) {}
  const extras = String(valor || "").split(/[,;]/).map(x => x.trim()).filter(x => x && !todas.some(t => normDisc(t) === normDisc(x)));
  const pos = n => { const i = ordemBlocos().findIndex(o => o.sigla === siglaDisc(n)); return i < 0 ? 999 : i; };
  const l = [...todas, ...extras].map((d, k) => [d, k]).sort((a, b) => pos(a[0]) - pos(b[0]) || a[1] - b[1]).map(x => x[0]);
  return `<div class="rotulo" style="margin-top:8px">Disciplinas do técnico (marque uma ou mais; nenhuma marcada = todas)</div>
    <div class="lista-discs" id="${id}">${l.map(d => `<label class="disc-l"><input type="checkbox" data-d="${esc(d)}" ${sel.includes(normDisc(d)) ? "checked" : ""}><span>${esc(d)}</span><span class="sig">${esc(siglaDisc(d))}-001</span></label>`).join("")
      || `<p class="mudo">Nenhuma disciplina cadastrada. Cadastre em Configurações › Cadastros › Disciplinas.</p>`}</div>`;
}
function lerDiscs(id) {
  return [...document.querySelectorAll(`#${id} input[type=checkbox]:checked`)].map(b => b.dataset.d).join(", ");
}

/** Editar conta (só o administrador): nome, matrícula, papel, disciplinas e acesso. */
function dialogoEditarConta(id) {
  const p = (estado.dados.perfis || []).find(x => x.id === id); if (!p) return;
  const eu = id === estado.perfil.id;
  const opcoes = eu ? `<option value="admin">Administrador</option>`
    : ["admin", "tecnico", "medicao", "apropriador", "producao", "qualidade", "cliente", "sup_supervisor", "sup_comprador"].map(k => `<option value="${k}" ${!setorDaConta(id) && (p.papel === "gerente" ? "admin" : p.papel) === k ? "selected" : ""}>${PAPEIS[k]}</option>`).join("") + opcoesSetores(setorDaConta(id));
  dialogo("Editar conta", `
    <div class="duas"><label>Nome *<input id="eNome" value="${esc(p.nome || "")}"></label><label>Matrícula<input id="eMat" value="${esc(p.matricula || "")}"></label></div>
    <label>E-mail<input value="${esc(p.email || "")}" disabled></label>
    <div class="duas"><label>Papel<select id="ePapel" ${eu ? "disabled" : ""}>${opcoes}</select></label><span></span></div>
    ${campoDiscs("eDisc", p.disciplina)}
    ${eu ? "" : campoApresentador("eApres", !ehAdminPerm(p) && extraConta(p, "apresentador"))}
    ${eu ? "" : campoEditorProg("eEdProg", !ehAdminPerm(p) && extraConta(p, "editar_prog"))}
    <p class="mudo" style="font-size:13px">O que a conta faz em cada ferramenta segue o tipo escolhido (Configurações › Permissões).</p>
    ${eu ? "" : `<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="eAtivo" ${p.ativo ? "checked" : ""} style="width:auto"> Conta ativa (desmarque para bloquear o acesso)</label>`}
    <p class="mudo" style="font-size:13px">O e-mail é o login da pessoa e não muda aqui. Para trocar o e-mail, crie uma conta nova e exclua esta.</p>${listaDisciplinas()}`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const nome = val("eNome").trim(); if (!nome) { aviso("Informe o nome."); return false; }
      const ps = eu ? null : papelESetor(val("ePapel")), papel = ps ? ps.papel : null;
      salvarConta({ alvo: id, novo_nome: nome, nova_matricula: val("eMat").trim(), novo_papel: papel, nova_disciplina: lerDiscs("eDisc"), novo_ativo: eu ? null : document.getElementById("eAtivo").checked },
        { papel: papel || p.papel, perm: { niveis: { ...(permLinha("conta:" + id)?.niveis || {}) }, extras: eu ? {} : extrasDasCaixas(permLinha("conta:" + id)?.extras, val("ePapel"), !!document.getElementById("eApres")?.checked, !!document.getElementById("eEdProg")?.checked) }, setor: ps ? ps.setor : setorDaConta(id) });
    } }
  ]);
  document.getElementById("dlg").classList.add("largo");
}
const erroFuncao = e => /could not find the function|function .* does not exist/i.test(e.message || "")
  ? `o servidor não achou a função (${e.message}). Rode o arquivo contas-funcoes.sql no SQL Editor do projeto mfjfitzmjfvqwqsiglmw e espere 1 minuto.` : traduzir(e.message);
const semFuncao = e => /could not find the function|function .* does not exist|schema cache/i.test(e?.message || "");
async function salvarConta(a, perm) {
  let { error } = await sb.rpc("editar_conta", a);
  if (error && semFuncao(error)) {
    // Banco sem a função nova: grava direto na tabela de contas (a regra do banco só deixa o administrador mudar as outras contas).
    const m = { nome: a.novo_nome, matricula: a.nova_matricula, disciplina: a.nova_disciplina };
    if (a.alvo !== estado.perfil.id) { if (a.novo_papel) m.papel = a.novo_papel; if (a.novo_ativo != null) m.ativo = a.novo_ativo; }
    const r = await sb.from("perfis").update(m).eq("id", a.alvo).select("id");
    error = r.error || (!(r.data || []).length ? { message: "o servidor não deixou alterar esta conta (rode o arquivo contas-funcoes.sql no SQL Editor do projeto mfjfitzmjfvqwqsiglmw)." } : null);
  }
  if (error) return aviso("Não foi possível salvar: " + erroFuncao(error));
  // Permissões próprias da conta (Configurações › Permissões é o modelo do tipo).
  const ePerm = perm ? await gravarPermConta(a.alvo, perm.papel, perm.perm, perm.setor) : null;
  await carregar(true);
  aviso(ePerm ? "Conta atualizada, mas as permissões não foram salvas: " + (/permissoes|relation|schema cache/i.test(ePerm.message) ? "falta rodar o arquivo permissoes.sql no Supabase." : traduzir(ePerm.message)) : "Conta atualizada.");
}
async function excluirConta(id) {
  const p = (estado.dados.perfis || []).find(x => x.id === id); if (!p) return;
  if (!confirm(`Excluir a conta de ${p.nome || p.email} (${p.email})? A pessoa não consegue mais entrar. Se ela já tiver lançamentos, a conta é bloqueada e o histórico fica guardado.`)) return;
  let { data, error } = await sb.rpc("excluir_conta", { alvo: id });
  if (error && semFuncao(error)) {
    // Banco sem a função nova: bloqueia a conta (a pessoa não entra mais); apagar de vez precisa da função no banco.
    const r = await sb.from("perfis").update({ ativo: false }).eq("id", id).select("id");
    if (!r.error && (r.data || []).length) { await carregar(true); return aviso(`A conta de ${p.nome || p.email} foi bloqueada (não entra mais). Para apagar de vez, rode o arquivo contas-funcoes.sql no SQL Editor do projeto mfjfitzmjfvqwqsiglmw.`); }
    error = r.error || { message: "o servidor não deixou alterar esta conta." };
  }
  if (error) return aviso("Não foi possível excluir: " + erroFuncao(error));
  await carregar(true);
  aviso(data === "desativada" ? `${p.nome || p.email} já tinha lançamentos: a conta foi bloqueada e o histórico ficou guardado.` : `Conta de ${p.nome || p.email} excluída.`);
}


// ------------------------------------------------------------------ Exportação (CSV para Excel)
function exportar(tipo) {
  const r = filtrar();
  const n = v => String(Number(v) || 0).replace(".", ",");
  let cab, linhas;
  if (tipo === "atividades") {
    cab = ["Código", "Descrição", "Projeto", "Disciplina", "Área", "CWP", "Início planejado", "Término planejado", "Qtd prevista", "Unidade", "Executado no período", "Executado total", "% físico", "Status", "Apropriador", "Atualizado em"];
    linhas = r.atividades.map(a => [a.codigo, a.descricao, a.projeto_codigo, a.disciplina, a.area, a.cwp, dataBR(a.inicio_planejado), dataBR(a.termino_planejado), n(a.quantidade_prevista), a.unidade, n(a.noPeriodo), n(a.executado), n(a.percentual), statusTxt(a.status), nomeDe(a.usuario_id), dataHora(a.atualizado_em)]);
  } else {
    cab = ["Data", "Atividade", "Descrição", "Projeto", "Quantidade", "Unidade", "HH", "Efetivo", "Observação", "Apropriador"];
    linhas = r.producao.map(p => [dataBR(p.data), p.atividade_codigo, p.atividade_descricao, p.projeto_codigo, n(p.quantidade), p.unidade, n(p.hh), p.efetivo, p.observacao, nomeDe(p.usuario_id)]);
  }
  const csv = "﻿" + [cab, ...linhas].map(l => l.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `planobra_${tipo}_${estado.filtros.de}_a_${estado.filtros.ate}.csv`;
  a.click();
}

// ------------------------------------------------------------------ PDF pela impressão do navegador (Prog. x Real e Dashboard)
/** Logotipo dos PDFs (Configurações › Cabeçalho dos relatórios). Sem o da conta, o último que alguém gravou. */
function logoRelatorio() {
  const c = cfgConta();
  if (c.logo !== undefined) return c.logo || "";
  const r = (estado.dados?.cadastrosWeb || []).filter(x => x.tabela === "config" && x.dados && "logo" in x.dados).pop();
  return r?.dados.logo || "";
}
/**
 * Abre o conteúdo numa janela limpa (tema claro, sem botões) com o logotipo e o cabeçalho, e chama a impressão:
 * no destino, "Salvar como PDF". Leva as folhas de estilo da página (no site elas são arquivos, não <style>).
 */
function imprimirPdf(titulo, corpo, { orientacao = "landscape", css = "", sub = "", folha = 0 } = {}) {
  const w = window.open("", "_blank");
  if (!w) { aviso("O navegador bloqueou a janela do PDF. Libere pop-ups para este site."); return null; }
  // As regras vão escritas na janela (a janela nova não carrega os arquivos .css relativos); folha de outro site (fontes) vai por link.
  const estilos = [...document.styleSheets].map(sh => {
    try { return `<style>${[...sh.cssRules].map(r => r.cssText).join("\n")}</style>`; }
    catch (e) { return sh.href ? `<link rel="stylesheet" href="${esc(sh.href)}">` : ""; }
  }).join("");
  const cf = cfgConta(), logo = logoRelatorio();
  const linha2 = [cf.empresa, cf.contrato, sub].filter(Boolean).map(esc).join(" • ");
  w.document.write(`<!doctype html><html lang="pt-BR" data-tema="claro"><head><meta charset="utf-8"><title>${esc(titulo)}</title>${estilos}
    <style>html,body{background:#fff!important;color:#111} body{margin:0;padding:0 2px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .pdf-cab{display:flex;align-items:center;gap:16px;border-bottom:3px solid #1F2A44;padding:4px 0 8px;margin-bottom:12px}
      .pdf-cab img{max-height:54px;max-width:190px;object-fit:contain} .pdf-cab h1{font-size:20px;margin:0;color:#1F2A44} .pdf-cab p{margin:3px 0 0;color:#555;font-size:12px}
      .pdf-cab .pdf-data{margin-left:auto;text-align:right;font-size:11px;color:#666}
      button, select, input, .bt-ic, .menu { display: none !important; }
      .cartao, .prc, .kpis > *, svg { break-inside: avoid; } .cartao { box-shadow: none !important; }
      @page { size: A4 ${orientacao}; margin: 8mm; } ${css}</style></head>
    <body>${folha ? `<div class="pdf-folha" style="width:${folha}px;zoom:${(orientacao === "portrait" ? 718 : 1065) / folha};margin:0 auto">` : "<div>"}<div class="pdf-cab">${logo ? `<img src="${logo}" alt="Logotipo">` : ""}<div><h1>${esc(titulo)}</h1>${linha2 ? `<p>${linha2}</p>` : ""}</div>
      <div class="pdf-data">Gerado em ${esc(new Date().toLocaleString("pt-BR"))}<br>VÉRTICE</div></div>
    <div id="conteudo" class="pdf-corpo">${corpo}</div></div>
    <script>window.addEventListener("load", function () {
      // Folha com largura fixa: se o conteúdo for mais largo (ex.: SÁB, DOM e o total da semana), alarga e reduz o zoom para caber.
      var f = document.querySelector(".pdf-folha");
      if (f) { f.style.zoom = 1; var w = Math.max(parseFloat(f.style.width) || 0, f.scrollWidth, document.getElementById("conteudo").scrollWidth); f.style.width = w + "px"; f.style.zoom = ${orientacao === "portrait" ? 718 : 1065} / w; }
      setTimeout(function () { window.focus(); window.print(); }, 350); });<\/script></body></html>`);
  w.document.close();
  return w;
}
/** Prog. x Real em PDF (para mandar por e-mail): todas as disciplinas abertas, com os dias em cada cartão. */
function pdfProgReal() {
  const P = semanaDeTrabalho(); if (!P) return aviso("Nenhuma programação para exportar.");
  estado.prImprimindo = true; let html;
  try { html = tabelaProgReal(P); } finally { estado.prImprimindo = false; }
  // Retrato e compacto (pedido do MARLON, 17/11/2026): a folha é desenhada com 1040 px e reduzida para caber no A4 em pé.
  // A janela fica estreita, então as regras de celular (≤900 px) são desfeitas aqui para manter o layout do computador.
  // A folha alarga até a largura da tabela (com SÁB, DOM e o total; ver imprimirPdf) para nada ficar cortado à direita
  // (MARLON, 01/12/2026), e a rolagem vira conteúdo normal: área com rolagem não passa de uma página na impressão e cortava o fim.
  imprimirPdf(`Prog. x Real • ${rotuloSemana(P)}`, `<div class="pr-rolagem">${html}</div>`, { orientacao: "portrait", folha: 1040,
    css: `.pr-rolagem{overflow:visible!important;max-height:none!important;height:auto!important} .pr-rolagem table{min-width:0!important}
      .prc-lista{max-height:none!important;overflow:visible!important} .prc-fixo{display:none!important} .prc-cab-cel{display:table-row-group!important}
      .prc-cabeca{break-after:avoid;gap:8px} .prc-hero{padding:8px 12px} .prc-kpis{grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:6px} .prc-kpis>div{padding:6px 10px}
      .prc{break-inside:avoid;margin:0 0 6px!important;padding:6px 8px!important} .prc-corpo{grid-template-columns:minmax(0,1fr) 190px!important;gap:8px;margin-top:6px}
      .prc-tab table{table-layout:fixed!important;min-width:0!important} .prc-tab col.c-rot{width:40%!important} .prc-tab col.c-tot{width:70px!important} .prc-tab td,.prc-tab th{padding-top:3px!important;padding-bottom:3px!important}
      .prc-anel{width:120px;height:120px} .prc-num{height:120px} .prc-lado{padding:8px}
      header.prc-topo{display:flex!important;flex-wrap:nowrap!important;position:relative!important;top:auto!important;padding:4px 10px!important} .prc-topo h3{font-size:18px!important}
      .prc-topo .prc-seta,.prc-topo .prc-tipos{display:none!important} .pdf-cab{margin-bottom:8px}` });
}
/** Dashboard em PDF só com os indicadores gerais (pedido do MARLON): KPIs, curva S geral, Paretos e histórico; sem filtros, sem os cartões e as curvas por disciplina. */
function pdfDashboard() {
  const p = programacaoAtual(); if (!p) return;
  const linhas = linhasDaDisciplina(filtrarLinhas(p), estado.dashDisc), dia = estado.dia ?? diaPadrao(p);
  const div = document.createElement("div");
  div.innerHTML = `<div class="kpis">${kpisProg(p, linhas, dia)}</div>${curvasS(p, linhas)}${cartaoOfensores(p)}${cartaoParetoPendencias(p)}${cartaoHistorico(p)}`;
  div.querySelectorAll(".curvas-disc, label, details, button, select, input").forEach(el => el.remove());
  imprimirPdf(`Dashboard • ${rotuloSemana(p)}`, div.innerHTML, { sub: `${estado.dashDisc ? "Disciplina: " + estado.dashDisc + " • " : ""}Dia ${DIAS[dia]} ${curta(addDias(p.inicio, dia))}`,
    css: `.kpis{break-after:avoid}` });
}
