// ------------------------------------------------------------------ Login
async function iniciar() {
  let lembrado = null; try { lembrado = sessionStorage.getItem("vertice_demo"); } catch (e) {}
  // Link da Demonstração: endereço com ?demo (ou ?demo=cliente etc.) entra direto, sem conta e sem banco.
  const pedidoDemo = new URLSearchParams(location.search).get("demo");
  if (pedidoDemo !== null) lembrado = pedidoDemo || "admin";
  if (lembrado) return entrarDemo(["tecnico", "cliente", "producao", "qualidade", "medicao", "sup_supervisor", "sup_comprador"].includes(lembrado) ? lembrado : "admin");
  if (!sb && !SUPABASE_URL) return telaLogin("O banco do VÉRTICE HH ainda não foi ligado: falta pôr a URL e a chave do Supabase em nucleo/tema-e-base.js. Para conhecer o sistema, use o botão Testar sem conta.");
  if (!sb) return telaLogin("Sem conexão com a internet para falar com o servidor. Confira a internet e recarregue a página.");
  // Link de "Esqueci minha senha": o Supabase volta com a sessão de recuperação e pedimos a senha nova.
  try { sb.auth.onAuthStateChange(ev => { if (ev === "PASSWORD_RECOVERY") setTimeout(dialogoSenhaNova, 300); }); } catch (e) {}
  const { data } = await sb.auth.getSession();
  // "Manter conectado" desmarcado: a sessão vale só enquanto esta aba/janela do navegador estiver aberta.
  let manter = "1", nestaAba = null; try { manter = localStorage.getItem("vertice_manter") ?? "1"; nestaAba = sessionStorage.getItem("vertice_sessao"); } catch (e) {}
  if (data.session && manter === "0" && !nestaAba && !/type=recovery/.test(location.hash)) { await sb.auth.signOut(); return telaLogin(); }
  // Sem internet (app no PC): a sessão guardada não pôde ser renovada, mas a conta não saiu — entra com os dados do PC.
  if (data.session || (typeof OFF !== "undefined" && OFF.usuarioOffline())) await carregarPerfil(); else telaLogin();
}

/**
 * Tela de entrada (pedido do MARLON, 14/12/2026: "essa é a tela de login, coloque sem mudar nada"): fundo em gradiente
 * azul → roxo e um cartão com o painel azul de obra em blueprint à esquerda (img/capa-login-painel.webp: guindastes e estruturas,
 * recortado da imagem que ele mandou) com logo, BEM-VINDO DE VOLTA e textos, e o formulário de entrada à direita
 * (e-mail, senha com MOSTRAR, Manter conectado, Esqueci minha senha, Entrar, Criar conta e Ajuda).
 * No celular o painel fica em cima, mais baixo, e o formulário embaixo.
 */
const LOGO_LOGIN = `<svg class="lgn-logo" viewBox="0 0 108 108" aria-hidden="true"><defs><linearGradient id="lgnLg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color=COR_MARCA/><stop offset="1" stop-color=COR_MARCA/></linearGradient></defs><rect width="108" height="108" rx="22" fill="url(#lgnLg)"/><path d="M26 28H41L54 66L67 28H82L62.5 80H45.5Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`;
function telaLogin(msg = "") {
  document.body.classList.add("pg-login"); document.body.classList.remove("em-inicio");
  const manter = (() => { try { return localStorage.getItem("vertice_manter") !== "0"; } catch (e) { return true; } })();
  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  app.innerHTML = `
  <div class="lgn-fundo">
    <div class="lgn-cartao">
      <section class="lgn-azul" style="background-image:url(img/capa-login-painel.webp)">
        <div class="lgn-marca">${LOGO_LOGIN}<b>VÉRTICE${MARCA_SUFIXO}</b></div>
        <div class="lgn-boas">
          <h1>BEM-VINDO DE VOLTA</h1>
          <p class="lgn-sub">A SUA OBRA, NUM SÓ LUGAR</p>
          <p class="lgn-txt">Programação, RDO, suprimentos e diários ficam onde você deixou. Entre e continue de onde parou.</p>
        </div>
      </section>
      <section class="lgn-lado">
        <form id="lgForm" class="lgn-form" autocomplete="on" onsubmit="event.preventDefault();entrarLogin(this)">
          <h2>Entrar</h2>
          <p class="lgn-dica">Use o seu e-mail corporativo para voltar à sua obra.</p>
          <label class="lgn-campo">${ic('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/>')}
            <span><small>E-mail corporativo</small><input name="email" type="email" required autocomplete="username" placeholder="nome@empresa.com.br"></span></label>
          <label class="lgn-campo">${ic('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>')}
            <span><small>Senha</small><input name="senha" type="password" required minlength="6" autocomplete="current-password" placeholder="••••••••"></span>
            <button type="button" class="lgn-mostrar" onclick="mostrarSenhaLogin(this)">MOSTRAR</button></label>
          <div class="lgn-op"><label class="lgn-manter"><input type="checkbox" name="manter" ${manter ? "checked" : ""}> Manter conectado</label>
            <button type="button" class="lgn-link" onclick="esqueciSenha(this.form)">Esqueci minha senha</button></div>
          <button type="submit" class="lgn-entrar">Entrar</button>
          <button type="button" class="lgn-entrar lgn-testar" onclick="entrarDemo('admin')" title="Abre o sistema com dados de exemplo, sem conta. Nada é gravado.">Testar sem conta</button>
          <div class="lg-msg msg lgn-msg" role="status"></div>
          <p class="lgn-pe">Ainda não tem acesso? <button type="button" class="lgn-link" onclick="dialogoSolicitarAcesso()">Criar conta</button>
            <span>·</span> <button type="button" class="lgn-link" onclick="ajudaLogin()">Ajuda</button></p>
        </form>
      </section>
    </div>
  </div>`;
  // Aviso vindo do servidor (conta bloqueada, sem internet...): aparece embaixo do botão Entrar.
  if (msg) erroLogin(msg);
}
function mostrarSenhaLogin(bt) {
  const i = bt.parentElement.querySelector("input"); const ver = i.type === "password";
  i.type = ver ? "text" : "password"; bt.textContent = ver ? "OCULTAR" : "MOSTRAR";
}
function ajudaLogin() {
  dialogo("Ajuda para entrar", `<p><b>Primeiro acesso:</b> clique em Criar conta, crie sua senha e peça ao administrador da obra para liberar a sua conta.</p><p><b>Esqueceu a senha?</b> Digite o seu e-mail e clique em Esqueci minha senha; o link chega no seu e-mail.</p><p><b>Trocar a senha:</b> depois de entrar, em Configurações › Minha conta e senha.</p><p><b>Tablet:</b> o apropriador lança os avanços e marca os projetos pelo app VÉRTICE no tablet.</p><p><b>Não vê uma ferramenta?</b> Peça ao administrador para liberar em Configurações › Permissões.</p>`, [{ texto: "Fechar", classe: "primario" }]);
}
/** Mensagens da tela de entrada aparecem no formulário que está à vista (capa ou versão do celular). */
function msgLogin(t, cls = "") { document.querySelectorAll(".lg-msg.msg").forEach(m => { m.className = m.className.replace(/\b(erro|ok)\b/g, "").trim() + (cls ? " " + cls : ""); m.textContent = t; }); }
const erroLogin = t => msgLogin(t, "erro");
async function entrarLogin(form) {
  const email = form.email.value.trim(), senha = form.senha.value;
  msgLogin("Aguarde…");
  if (!sb) return erroLogin("Sem conexão com o servidor. Confira a internet e recarregue a página.");
  const { error } = await sb.auth.signInWithPassword({ email, password: senha });
  if (error) return erroLogin(traduzir(error.message));
  try { localStorage.setItem("vertice_manter", form.manter?.checked === false ? "0" : "1"); sessionStorage.setItem("vertice_sessao", "1"); } catch (e) {}
  fecharDialogoLogin();
  await carregarPerfil();
}
function fecharDialogoLogin() { const d = document.getElementById("dlg"); if (d?.open) d.close(); }
/** "Criar conta" (antes "Solicitar acesso"): cria o login (nome, e-mail, senha); o administrador libera a conta e as ferramentas do papel. */
function dialogoSolicitarAcesso() {
  fecharDialogoLogin();
  dialogo("Criar conta no VÉRTICE", `<p class="mudo" style="margin-top:0">Crie sua senha de acesso. Depois o administrador da obra libera a sua conta e as ferramentas do seu papel. A primeira conta do sistema vira administradora.</p>
    <label>Nome completo<input id="saNome" autocomplete="name"></label>
    <label>E-mail corporativo<input id="saEmail" type="email" autocomplete="username"></label>
    <label>Senha (mínimo 6 caracteres)<input id="saSenha" type="password" minlength="6" autocomplete="new-password"></label>
    <div class="lg-msg msg" role="status"></div>
    <p class="mudo lg-dlg-pe">Já tem conta? <button type="button" class="link" onclick="fecharDialogoLogin()">Entrar</button></p>`, [{ texto: "Cancelar" },
    { texto: "Criar conta", classe: "primario", acao: () => {
      const nome = val("saNome").trim(), email = val("saEmail").trim(), senha = val("saSenha");
      if (!nome || !email) { aviso("Preencha o nome e o e-mail."); return false; }
      if (senha.length < 6) { aviso("A senha precisa ter pelo menos 6 caracteres."); return false; }
      if (!sb) { aviso("Sem conexão com o servidor. Confira a internet e recarregue a página."); return false; }
      msgLogin("Aguarde…");
      sb.auth.signUp({ email, password: senha, options: { data: { nome } } }).then(async ({ data, error }) => {
        if (error) return erroLogin(traduzir(error.message));
        if (!data.session) return msgLogin("Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre com o seu e-mail e senha.", "ok");
        fecharDialogoLogin(); await carregarPerfil();
      });
      return false;
    } }]);
}
async function esqueciSenha(form) {
  const email = form?.email?.value.trim();
  if (!email) { erroLogin("Digite o seu e-mail acima e clique de novo em Esqueci minha senha."); form?.email?.focus(); return; }
  if (!sb?.auth?.resetPasswordForEmail) return erroLogin("Não foi possível falar com o servidor agora.");
  msgLogin("Aguarde…");
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) return erroLogin(traduzir(error.message));
  msgLogin(`Se ${email} tiver conta, chega um link para criar uma senha nova. Confira também a caixa de spam.`, "ok");
}
function dialogoSenhaNova() {
  dialogo("Criar senha nova", `<label>Senha nova (mínimo 6 caracteres)<input type="password" id="snNova" minlength="6" autocomplete="new-password"></label>
    <label>Repita a senha<input type="password" id="snRep" minlength="6" autocomplete="new-password"></label>`, [{ texto: "Cancelar" },
    { texto: "Salvar senha", classe: "primario", acao: () => {
      const a = val("snNova"), b = val("snRep");
      if (a.length < 6) { aviso("A senha precisa ter pelo menos 6 caracteres."); return false; }
      if (a !== b) { aviso("As duas senhas não são iguais."); return false; }
      sb.auth.updateUser({ password: a }).then(({ error }) => aviso(error ? traduzir(error.message) : "Senha nova salva."));
    } }]);
}
function traduzir(m) {
  const t = (m || "").toLowerCase();
  if (t.includes("failed to fetch") || t.includes("falha ao buscar") || t.includes("networkerror") || t.includes("load failed"))
    return "Não foi possível falar com o servidor. Confira se o projeto no Supabase está ativo (não pausado) e se o banco foi configurado.";
  if (t.includes("invalid login")) return "E-mail ou senha incorretos.";
  if (t.includes("not confirmed")) return "Confirme seu e-mail pelo link recebido e tente de novo.";
  if (t.includes("already registered")) return "Já existe uma conta com este e-mail.";
  if (t.includes("does not exist")) return "As tabelas ainda não foram criadas: rode o script supabase/schema.sql no SQL Editor do Supabase.";
  return m;
}

async function carregarPerfil() {
  let { data: u } = await sb.auth.getUser();
  if (!u.user && typeof OFF !== "undefined" && OFF.usuarioOffline()) u = { user: OFF.usuarioOffline() };
  if (!u.user) return telaLogin();
  if (typeof OFF !== "undefined" && !OFF.semRede) OFF.guardarUsuario(u.user);
  const { data, error } = await sb.from("perfis").select("*").eq("id", u.user.id).maybeSingle();
  if (error) return telaLogin(traduzir(error.message));
  if (!data || !data.ativo || !["admin", "gerente", "tecnico", "cliente", "producao", "qualidade", "medicao", "sup_supervisor", "sup_comprador"].includes(data.papel)) {
    await sb.auth.signOut();
    return telaLogin(data && !data.ativo ? "Esta conta está bloqueada. Fale com o administrador."
      : "Esta conta é de apropriador (tablet). Peça para o administrador mudar o papel para Técnico ou Administrador em Equipe e acessos.");
  }
  estado.perfil = data; estado.ferramenta = "inicio";
  // Empresa e obra (SaaS, 03/12/2026): conta que se cadastrou sem convite de nenhuma empresa não entra.
  if (!(await carregarObras())) {
    await sb.auth.signOut();
    return telaLogin("Sua conta ainda não está ligada a nenhuma empresa. Peça ao administrador da sua empresa um convite com este e-mail.");
  }
  // Licença da empresa (Gestão SaaS): suspensa, cancelada ou vencida fora da carência não entra.
  if (!(await carregarLicenca())) {
    await sb.auth.signOut();
    return telaLogin("O acesso da sua empresa ao VÉRTICE está suspenso ou a licença venceu. Fale com o administrador da sua empresa.");
  }
  document.body.classList.remove("pg-login");
  try { sessionStorage.setItem("vertice_sessao", "1"); } catch (e) {}
  // Permissões de cada ferramenta (Configurações › Permissões, pedido do MARLON 27/11/2026): a tela esconde o que a
  // conta não pode fazer e o cliente do banco recusa a gravação antes de chegar ao servidor.
  await carregarPermissoes();
  if (!ehGerente()) protegerPorPermissao();
  telaPrincipal();
  desenharSeletorObra();
  primeiroAcessoSenha();
  await carregar();
  // Atualiza sozinho, menos durante a edição da programação (não perde o que está sendo digitado) e enquanto a pessoa
  // está mexendo na tela (tecla ou toque nos últimos 20 s).
  // O editor de lâminas (Central de Relatórios) não é redesenhado enquanto está aberto: a atualização espera ele fechar.
  setInterval(() => { if (!document.hidden && !estado.carregando && !usuarioMexendo() && !estado.prog?.sujo && !estado.prog?.salvando && !document.getElementById("dlg").open && !(estado.rlEd && estado.aba === "rlcentral") && !(estado.moEd?.sujo && estado.aba === "monotas")) carregar(true); }, 60000);
}

/** Administrador: acesso total (vê tudo, cria, edita e exclui contas, exclui programação). "gerente" = papel antigo, vale como administrador. */
/** Cliente: vê tudo como o administrador (todas as programações, avanços, painéis) e pode exportar, mas não grava nada. */
const ehAdmin = () => ["admin", "gerente", "cliente", "medicao"].includes(estado.perfil?.papel);
/** Conta só visualização: o cliente e o técnico de medição. O técnico de medição (pedido do MARLON, 26/11/2026) vê e
 * baixa as ferramentas do cliente como o cliente (sem editar nem comentar) e trabalha por completo só na Medição. */
const ehCliente = () => ["cliente", "medicao"].includes(estado.perfil?.papel);
/** Conta de Produção (23/11/2026): vê a programação inteira e só lança avanço; não monta nem altera a programação. */
// A conta da Qualidade (pedido do MARLON, 24/11/2026) tem as mesmas permissões da Produção e abre também a Qualidade.
const ehProducao = () => ["producao", "qualidade"].includes(estado.perfil?.papel);
/** Só técnicos, administrador e cliente comentam na Programação; as outras contas só leem (pedido do MARLON, 25/11/2026). */
// Desde 27/11/2026 o administrador muda isso em Configurações › Permissões (extra "comentar"; padrão igual ao de antes).
const podeComentar = () => ehGerente() || (extraConta(estado.perfil, "comentar") && nivelFerr("programacao") >= 1);
/** Vê todas as linhas da programação: administrador, cliente (só olha) e Produção (só lança avanço). */
// A conta apresentadora (15/12/2026) também vê tudo, mas só altera as linhas dela: para alterar, use linhaMinha().
const veTudo = () => ehAdmin() || ehProducao() || ehApresentador();
/** Administrador de verdade (cria contas, exclui programação). O cliente não. */
const ehGerente = () => ["admin", "gerente"].includes(estado.perfil?.papel), ehDono = ehGerente;
const PAPEIS = { admin: "Administrador", gerente: "Administrador", tecnico: "Técnico", apropriador: "Apropriador (tablet)", cliente: "Cliente (só visualização)", producao: "Produção", qualidade: "Qualidade", medicao: "Técnico de medição",
  sup_supervisor: "Supervisão de suprimentos", sup_comprador: "Comprador (suprimentos)" };
/** Equipe de suprimentos (pedido do MARLON, 02/12/2026): a supervisão recebe as SCs enviadas pelos técnicos e destina um
 * comprador; o comprador posta no Fluig e atualiza o status. Só abrem a ferramenta Suprimentos (backend/supabase/fluxo-compras.sql). */
const ehSupEquipe = () => ["sup_supervisor", "sup_comprador"].includes(estado.perfil?.papel);
/** Quem destina as SCs aos compradores: a supervisão de suprimentos e o administrador. */
const ehSupSupervisao = () => estado.perfil?.papel === "sup_supervisor" || ehGerente();
