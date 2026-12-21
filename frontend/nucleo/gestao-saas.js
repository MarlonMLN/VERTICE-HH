// ------------------------------------------------------------------ VÉRTICE | Gestão SaaS (pedido do MARLON, 03/12/2026)
/**
 * Licença da empresa e painel do super administrador do VÉRTICE (banco: backend/supabase/saas-gestao.sql).
 * - minha_licenca: situação da empresa da conta (total, só leitura, bloqueada), plano, limites e módulos fora do plano.
 *   Módulo fora do plano some do menu (nivelFerr = 0) e o banco recusa leitura e gravação nele.
 * - Configurações › Minha empresa (administrador da empresa): plano, limites, situação e Gerenciar obras.
 * - Configurações › Gestão SaaS (só super administrador): empresas, licenças, módulos, situação, convite do
 *   administrador com link temporário de primeiro acesso, histórico e auditoria. Não mostra dados das obras dos clientes.
 * - Banco sem o saas-gestao.sql (função minha_licenca não existe): nada disso aparece e tudo funciona como antes.
 */
const SITUACOES_EMPRESA = { ativa: "Ativa", teste: "Em teste", suspensa: "Suspensa", cancelada: "Cancelada", vencida: "Vencida" };
const ACESSO_EMPRESA = { total: "Acesso total", leitura: "Só leitura (licença vencida, em carência)", bloqueado: "Bloqueada" };
const dataSaas = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "—";

/** Lê a licença da empresa da conta. Devolve false quando a empresa está bloqueada (a conta não entra). */
async function carregarLicenca() {
  estado.licenca = null;
  if (DEMO || !sb) return true;
  const { data, error } = await sb.rpc("minha_licenca");
  if (error || !data) return true; // banco ainda sem a Gestão SaaS: segue como sempre
  estado.licenca = data;
  if (data.acesso === "bloqueado" && !data.super_admin) return false;
  if (data.acesso === "leitura") setTimeout(() => aviso(`A licença da empresa venceu em ${dataSaas(data.vencimento)}: o sistema está só para consulta. Fale com o VÉRTICE para renovar.`), 1500);
  return true;
}
/** Módulo fora do plano da empresa (ou bloqueado pelo VÉRTICE). */
const moduloBloqueado = k => !!estado.licenca?.bloqueados?.includes(k);
const ehSuperAdmin = () => !!estado.licenca?.super_admin;

// ---------------------------------------------------------------- Configurações › Minha empresa
function areaMinhaEmpresa() {
  const l = estado.licenca, o = estado.obra;
  const lim = (n, max) => max == null ? `${n}` : `${n} de ${max}`;
  const nomes = Object.fromEntries((typeof FERRAMENTAS !== "undefined" ? FERRAMENTAS : []).map(f => [f.k, f.nome]));
  return `<div class="se-empresa">
    <fieldset class="paleta"><legend>Empresa</legend>
      <dl class="se-dados"><dt>Empresa</dt><dd>${esc(l?.empresa || o?.empresa_nome || "—")}</dd>
        ${l ? `<dt>Plano</dt><dd>${esc(l.plano || "—")}</dd>
        <dt>Situação</dt><dd><span class="se-sit se-${esc(l.status)}">${esc(SITUACOES_EMPRESA[l.status] || l.status)}</span> · ${esc(ACESSO_EMPRESA[l.acesso] || l.acesso)}</dd>
        <dt>Vencimento</dt><dd>${l.vencimento ? dataSaas(l.vencimento) : "Sem vencimento"}</dd>
        <dt>Usuários</dt><dd>${lim(l.usuarios + l.convites, l.limite_usuarios)} <small class="mudo">(contas ativas + convites pendentes)</small></dd>
        <dt>Obras</dt><dd>${lim(l.obras, l.limite_obras)}</dd>
        ${l.bloqueados?.length ? `<dt>Fora do plano</dt><dd>${l.bloqueados.map(k => esc(nomes[k] || k)).join(", ")}</dd>` : ""}` : ""}
      </dl>
      <p class="dica">Para mudar o plano, o vencimento ou os limites, fale com o VÉRTICE.</p>
    </fieldset>
    ${estado.obras ? `<fieldset class="paleta"><legend>Obras</legend>
      <p class="dica">Renomeie a empresa e as obras, crie obras novas e escolha a obra de cada conta (a do tablet).</p>
      <button class="primario" onclick="dialogoObras()">${ICONE_OBRA} Gerenciar obras…</button>
    </fieldset>` : ""}
  </div>`;
}

// ---------------------------------------------------------------- Configurações › Gestão SaaS (super administrador)
function areaGestaoSaas() {
  setTimeout(carregarGestaoSaas, 0);
  return `<div id="saasArea" class="saas"><p class="mudo">Carregando…</p></div>`;
}
async function carregarGestaoSaas() {
  const el = document.getElementById("saasArea"); if (!el) return;
  const [p, e] = await Promise.all([sb.rpc("saas_painel"), sb.rpc("saas_empresas")]);
  if (p.error || e.error) { el.innerHTML = `<p class="msg erro">${esc((p.error || e.error).message)}</p>`; return; }
  estado.saas = { painel: p.data, empresas: e.data || [], filtro: estado.saas?.filtro || "", busca: estado.saas?.busca || "" };
  desenharGestaoSaas();
}
function desenharGestaoSaas() {
  const el = document.getElementById("saasArea"); if (!el || !estado.saas) return;
  const { painel: p, empresas, filtro, busca } = estado.saas;
  const card = (n, t, f) => `<button class="saas-card ${filtro === f ? "sel" : ""}" onclick="filtrarSaas('${f}')"><b>${n ?? 0}</b><span>${t}</span></button>`;
  const q = busca.toLowerCase();
  const lista = empresas.filter(x => (!filtro || (filtro === "vencidas" ? x.acesso !== "total" && !["suspensa", "cancelada"].includes(x.status)
      : filtro === "suspensas" ? ["suspensa", "cancelada"].includes(x.status) : x.status === filtro))
    && (!q || [x.nome, x.nome_exibicao, x.cnpj, x.email_contato].some(v => (v || "").toLowerCase().includes(q))));
  const lim = (n, max) => max == null ? `${n}` : `${n}/${max}`;
  el.innerHTML = `
    <div class="saas-cards">${card(p.empresas, "Empresas", "")}${card(p.ativas, "Ativas", "ativa")}${card(p.teste, "Em teste", "teste")}
      ${card(p.vencidas, "Vencidas", "vencidas")}${card(p.suspensas, "Suspensas / canceladas", "suspensas")}
      <div class="saas-card info"><b>${p.vencendo ?? 0}</b><span>Vencem em 30 dias</span></div>
      <div class="saas-card info"><b>${p.usuarios ?? 0}</b><span>Usuários ativos</span></div>
      <div class="saas-card info"><b>${p.obras ?? 0}</b><span>Obras</span></div></div>
    <div class="saas-barra"><input type="search" placeholder="Buscar por nome, CNPJ ou e-mail" value="${esc(busca)}" oninput="estado.saas.busca=this.value;desenharGestaoSaas();this.focus();this.setSelectionRange(this.value.length,this.value.length)">
      <span class="espaco"></span><button class="primario" onclick="dialogoEmpresaSaas(null)">＋ Cadastrar empresa</button></div>
    <div class="saas-tabela"><table class="tabela-linhas"><thead><tr><th>Empresa</th><th>Plano</th><th>Situação</th><th>Vencimento</th><th>Usuários</th><th>Obras</th><th>Administrador</th></tr></thead>
      <tbody>${lista.map(x => `<tr onclick="dialogoEmpresaSaas('${x.id}')" title="Abrir a empresa">
        <td><b>${esc(x.nome_exibicao || x.nome)}</b>${x.nome_exibicao && x.nome_exibicao !== x.nome ? `<br><small class="mudo">${esc(x.nome)}</small>` : ""}</td>
        <td>${esc(x.plano || "—")}</td><td><span class="se-sit se-${esc(x.status)}">${esc(SITUACOES_EMPRESA[x.status] || x.status)}</span>${x.acesso !== "total" ? `<br><small class="mudo">${esc(ACESSO_EMPRESA[x.acesso])}</small>` : ""}</td>
        <td>${x.vencimento ? dataSaas(x.vencimento) : "—"}</td><td>${lim(x.usuarios + x.convites, x.limite_usuarios)}</td><td>${lim(x.obras, x.limite_obras)}</td>
        <td>${(x.admins || []).map(a => esc(a.nome || a.email)).join(", ") || `<small class="mudo">${x.convites ? "convite enviado" : "sem administrador"}</small>`}</td></tr>`).join("")
        || `<tr><td colspan="7" class="mudo">Nenhuma empresa.</td></tr>`}</tbody></table></div>
    <p class="dica">Por segurança, a Gestão SaaS mostra só cadastro, licença, quantidades e auditoria. Os dados das obras de cada empresa só a própria empresa vê.</p>`;
}
function filtrarSaas(f) { estado.saas.filtro = estado.saas.filtro === f ? "" : f; desenharGestaoSaas(); }

/** Ficha da empresa (p_id vazio = cadastrar empresa nova). */
async function dialogoEmpresaSaas(id) {
  let x = { status: "teste", modulos: (estado.saas?.painel?.modulos || []).map(m => m.codigo), limite_usuarios: 10, limite_obras: 1, carencia_dias: 15 };
  if (id) {
    const r = await sb.rpc("saas_empresa", { p_id: id });
    if (r.error) return aviso(r.error.message);
    x = r.data;
  }
  const v = k => esc(x[k] ?? "");
  const mods = (estado.saas?.painel?.modulos || []).map(m => `<label class="linha-check"><input type="checkbox" data-mod="${m.codigo}" ${(x.modulos || []).includes(m.codigo) ? "checked" : ""}> ${esc(m.nome)}</label>`).join("");
  const sit = s => `<button type="button" class="bt-sec ${x.status === s ? "sel" : ""}" onclick="mudarStatusSaas('${id}','${s}')">${SITUACOES_EMPRESA[s]}</button>`;
  const corpo = `
    <fieldset class="paleta"><legend>Cadastro</legend><div class="saas-grade">
      <label>Razão social<input id="seNome" value="${v("nome")}"></label>
      <label>Nome de exibição<input id="seExib" value="${v("nome_exibicao")}"></label>
      <label>CNPJ<input id="seCnpj" value="${v("cnpj")}"></label>
      <label>E-mail de contato<input id="seMail" type="email" value="${v("email_contato")}"></label>
      <label>Telefone<input id="seTel" value="${v("telefone")}"></label>
      ${id ? "" : `<label>Nome da primeira obra<input id="seObra" placeholder="Obra 1"></label>`}
      <label class="largo">Observações<textarea id="seObs" rows="2">${v("observacoes")}</textarea></label></div>
    </fieldset>
    <fieldset class="paleta"><legend>Licença</legend><div class="saas-grade">
      <label>Plano<input id="sePlano" value="${esc(x.plano || (id ? "" : "Teste"))}" placeholder="Básico, Profissional, Interno…"></label>
      <label>Vencimento<input id="seVenc" type="date" value="${id ? esc(x.vencimento || "") : ""}"></label>
      <label>Dias só leitura depois de vencer<input id="seCar" type="number" min="0" value="${v("carencia_dias")}"></label>
      <label>Limite de usuários<input id="seLimU" type="number" min="1" value="${v("limite_usuarios")}" placeholder="sem limite"></label>
      <label>Limite de obras<input id="seLimO" type="number" min="1" value="${v("limite_obras")}" placeholder="sem limite"></label>
      ${id ? `<label>Motivo da alteração<input id="seMot" placeholder="ex.: renovação anual"></label>` : ""}</div>
      ${id ? "" : `<p class="dica">Empresa nova entra em teste por 30 dias; deixe o vencimento vazio para usar esse prazo.</p>`}
      <div class="saas-mods"><b>Módulos liberados</b><div>${mods}</div></div>
    </fieldset>
    ${id ? `<fieldset class="paleta"><legend>Situação</legend>
      <p class="dica">Agora: <b>${esc(SITUACOES_EMPRESA[x.status] || x.status)}</b> · ${esc(ACESSO_EMPRESA[x.acesso] || "")}. Suspensa ou cancelada: ninguém da empresa entra. Nada é apagado.</p>
      <div class="saas-sit">${["ativa", "teste", "suspensa", "cancelada"].map(sit).join("")}</div>
    </fieldset>` : ""}
    <fieldset class="paleta"><legend>Administrador da empresa</legend>
      ${id && (x.admins || []).length ? `<p>${x.admins.map(a => `${esc(a.nome || "")} &lt;${esc(a.email)}&gt;`).join("<br>")}</p>` : ""}
      <p class="dica">O administrador recebe por e-mail um link de primeiro acesso (vale por pouco tempo; se vencer, envie de novo) e cria a própria senha ao entrar.</p>
      <div class="saas-grade"><label>E-mail do administrador<input id="seAdmMail" type="email"></label><label>Nome<input id="seAdmNome"></label></div>
      ${id ? `<button type="button" class="bt-sec" onclick="convidarAdminSaas('${id}')">Enviar convite</button>` : ""}
    </fieldset>
    ${id ? `<fieldset class="paleta"><legend>Obras (${(x.obras_lista || []).length})</legend>
      <p>${(x.obras_lista || []).map(o => esc(o.nome) + (o.ativo ? "" : " <small class='mudo'>(inativa)</small>")).join(" · ") || "—"}</p></fieldset>
    <fieldset class="paleta"><legend>Histórico da licença</legend><div class="saas-hist">${(x.historico || []).map(h => `<div><small>${new Date(h.criado_em).toLocaleString("pt-BR")}</small>
      <span>${esc(h.motivo || "")} · ${esc(h.plano || "")} · ${esc(SITUACOES_EMPRESA[h.status] || h.status)} · venc. ${dataSaas(h.vencimento)} · ${h.quantidade_usuarios_permitida ?? "∞"} usuários</span></div>`).join("") || "<p class='mudo'>Sem registros.</p>"}</div></fieldset>
    <fieldset class="paleta"><legend>Auditoria (últimas 100)</legend><div class="saas-hist">${(x.auditoria || []).map(a => `<div><small>${new Date(a.quando).toLocaleString("pt-BR")}</small>
      <span>${esc(a.quem || "sistema")} · ${esc(a.acao)} em ${esc(a.entidade)}${a.ip ? ` · IP ${esc(a.ip)}` : ""}</span></div>`).join("") || "<p class='mudo'>Sem registros.</p>"}</div></fieldset>` : ""}`;
  dialogo(id ? `Empresa: ${esc(x.nome_exibicao || x.nome)}` : "Cadastrar empresa", corpo, [
    { texto: "Fechar" },
    { texto: id ? "Salvar" : "Cadastrar", classe: "primario", acao: () => { salvarEmpresaSaas(id, x); return false; } }]);
  document.getElementById("dlg").classList.add("largo");
}

async function salvarEmpresaSaas(id, antes) {
  const num = k => val(k).trim();
  const d = { nome: val("seNome").trim(), nome_exibicao: val("seExib").trim(), cnpj: val("seCnpj").trim(), email_contato: val("seMail").trim(),
    telefone: val("seTel").trim(), observacoes: val("seObs"), obra: val("seObra").trim(), plano: val("sePlano").trim(),
    limite_usuarios: num("seLimU"), limite_obras: num("seLimO") };
  if (!d.nome) return aviso("Preencha a razão social.");
  const admMail = val("seAdmMail").trim(), admNome = val("seAdmNome").trim();
  if (!id && !admMail && !confirm("Cadastrar sem administrador? Você pode convidar depois, abrindo a empresa.")) return;
  const r = await sb.rpc("saas_salvar_empresa", { p_id: id, d });
  if (r.error) return aviso(r.error.message);
  const emp = r.data;
  const lic = { plano: d.plano, carencia_dias: num("seCar"), limite_usuarios: d.limite_usuarios, limite_obras: d.limite_obras,
    modulos: [...document.querySelectorAll("#dlg input[data-mod]:checked")].map(i => i.dataset.mod), motivo: id ? (val("seMot").trim() || "Licença alterada") : "Licença inicial" };
  if (id || val("seVenc")) lic.vencimento = val("seVenc");
  const mudou = !id || JSON.stringify([lic.plano, lic.vencimento ?? antes.vencimento ?? "", String(lic.carencia_dias), String(lic.limite_usuarios), String(lic.limite_obras), [...lic.modulos].sort()])
    !== JSON.stringify([antes.plano || "", antes.vencimento || "", String(antes.carencia_dias ?? ""), String(antes.limite_usuarios ?? ""), String(antes.limite_obras ?? ""), [...(antes.modulos || [])].sort()]);
  if (mudou) { const l = await sb.rpc("saas_salvar_licenca", { p_id: emp, d: lic }); if (l.error) return aviso(l.error.message); }
  if (!id && admMail && !(await convidarAdminSaas(emp, true))) return;
  document.getElementById("dlg").close();
  aviso(id ? "Empresa salva." : `Empresa "${d.nome}" cadastrada${admMail ? " e convite enviado ao administrador" : ""}.`);
  carregarGestaoSaas();
}

/** Convite do administrador: registra o convite no banco e manda o link temporário de primeiro acesso por e-mail. */
async function convidarAdminSaas(id, silencioso) {
  const email = val("seAdmMail").trim().toLowerCase(), nome = val("seAdmNome").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { aviso("Digite um e-mail válido para o administrador."); return false; }
  const r = await sb.rpc("saas_convidar_admin", { p_id: id, p_email: email, p_nome: nome });
  if (r.error) { aviso(r.error.message); return false; }
  const m = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname, data: { nome, primeiro_acesso: true } } });
  if (m.error) { aviso("Convite registrado, mas o e-mail não saiu: " + traduzir(m.error.message) + ". A pessoa pode entrar em Criar conta com esse e-mail."); return false; }
  if (!silencioso) { aviso(`Convite enviado para ${email}.`); dialogoEmpresaSaas(id); }
  return true;
}

async function mudarStatusSaas(id, status) {
  const motivo = ["suspensa", "cancelada"].includes(status) ? prompt(`Motivo para deixar a empresa ${SITUACOES_EMPRESA[status].toLowerCase()}? (ninguém da empresa entra enquanto isso; nada é apagado)`) : "";
  if (motivo === null) return;
  const r = await sb.rpc("saas_mudar_status", { p_id: id, p_status: status, p_motivo: motivo || "" });
  if (r.error) return aviso(r.error.message);
  aviso(`Situação: ${SITUACOES_EMPRESA[status]}.`);
  dialogoEmpresaSaas(id); carregarGestaoSaas();
}

/** Primeiro acesso pelo link do convite: a conta ainda não tem senha, então pedimos para criar. */
async function primeiroAcessoSenha() {
  try {
    const { data } = await sb.auth.getUser();
    if (!data?.user?.user_metadata?.primeiro_acesso) return;
    dialogo("Bem-vindo ao VÉRTICE", `<p>Crie a sua senha para os próximos acessos.</p>
      <label>Senha (mínimo 6 caracteres)<input type="password" id="paNova" minlength="6" autocomplete="new-password"></label>
      <label>Repita a senha<input type="password" id="paRep" minlength="6" autocomplete="new-password"></label>`, [
      { texto: "Salvar senha", classe: "primario", acao: () => {
        const a = val("paNova"), b = val("paRep");
        if (a.length < 6) { aviso("A senha precisa ter pelo menos 6 caracteres."); return false; }
        if (a !== b) { aviso("As duas senhas não são iguais."); return false; }
        sb.auth.updateUser({ password: a, data: { primeiro_acesso: false } }).then(({ error }) => aviso(error ? traduzir(error.message) : "Senha criada. Bom trabalho!"));
      } }]);
  } catch (e) {}
}
