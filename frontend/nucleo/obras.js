// ------------------------------------------------------------------ Empresas e obras (VÉRTICE SaaS, pedido do MARLON 03/12/2026)
/**
 * Cada empresa tem suas obras, e cada conta só enxerga a empresa dela (regras do banco: backend/supabase/multi-empresa.sql).
 * - O seletor no topo mostra a obra aberta (só com 2 obras ou mais; com uma só, nada aparece no topo). Trocar de obra recarrega a página: o banco passa a devolver só os dados dela.
 * - A obra escolhida fica neste navegador (vertice_obra) e vai em toda chamada ao banco no cabeçalho "x-obra"
 *   (tema-e-base.js cria o cliente com ele). Cada aba pode estar numa obra; o tablet continua na obra padrão da conta.
 * - O administrador cria e renomeia obras, renomeia a empresa e escolhe a obra padrão de cada conta (a do tablet).
 * - Banco sem o multi-empresa.sql (função minhas_obras não existe): nada aparece e tudo funciona como antes.
 */
const OBRA_CHAVE = "vertice_obra";
function obraGuardada() { try { return localStorage.getItem(OBRA_CHAVE) || ""; } catch (e) { return ""; } }
function guardarObra(id) { try { if (id) localStorage.setItem(OBRA_CHAVE, id); else localStorage.removeItem(OBRA_CHAVE); } catch (e) {} }

/** Lê as obras da conta. Devolve false quando a conta ainda não está em nenhuma empresa (não pode entrar). */
async function carregarObras() {
  estado.obras = null; estado.obra = null;
  if (DEMO || !sb) return true;
  const { data, error } = await sb.rpc("minhas_obras");
  if (error) { if (obraGuardada()) guardarObra(""); return true; } // banco ainda sem empresas/obras: segue como sempre
  estado.obras = data || [];
  estado.obra = estado.obras.find(o => o.atual) || null;
  // Obra guardada que não vale mais (apagada, de outra empresa) ou igual à padrão: some do navegador.
  const g = obraGuardada();
  if (g && (!estado.obra || estado.obra.id !== g || estado.obra.padrao)) guardarObra(estado.obra && !estado.obra.padrao ? estado.obra.id : "");
  if ("empresa_id" in (estado.perfil || {}) && !estado.perfil.empresa_id) return false;
  desenharSeletorObra();
  return true;
}

function desenharSeletorObra() {
  const el = document.getElementById("seletorObra"); if (!el) return;
  const obras = estado.obras || [], atual = estado.obra;
  // Uma obra só: não precisa de seletor (o administrador gerencia as obras em Configurações › Minha empresa).
  if (!atual || obras.length < 2) { el.innerHTML = ""; return; }
  const item = o => `<button class="${o.id === atual.id ? "sel" : ""}" onclick="fecharMenus();trocarObra('${o.id}')">${ICONE_OBRA}<span>${esc(o.nome)}${o.padrao ? ` <small class="obra-padrao">padrão</small>` : ""}</span></button>`;
  el.innerHTML = `<div class="menu seletor-obra"><button class="bt-obra" onclick="alternarMenu(this)" title="${esc(atual.empresa_nome)} · trocar de obra">
      ${ICONE_OBRA}<span class="obra-txt"><small>${esc(atual.empresa_nome)}</small><b>${esc(atual.nome)}</b></span><span class="obra-seta">▾</span></button>
    <div class="menu-lista"><div class="menu-tit">Obras de ${esc(atual.empresa_nome)}</div>${obras.map(item).join("")}
      ${ehGerente() ? `<hr><button onclick="fecharMenus();dialogoObras()">${ICONE_ENG_OBRA}<span>Gerenciar obras…</span></button>` : ""}
    </div></div>`;
}
const ICONE_OBRA = `<svg class="ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6"/></svg>`;
const ICONE_ENG_OBRA = `<svg class="ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;

/** Abre outra obra nesta aba: guarda a escolha e recarrega (cada tela relê tudo já da obra nova). */
function trocarObra(id) {
  if (estado.obra && id === estado.obra.id) return;
  if (estado.prog?.sujo && !confirm("Há alterações não salvas na programação. Trocar de obra mesmo assim?")) return;
  const o = (estado.obras || []).find(x => x.id === id);
  guardarObra(o && o.padrao ? "" : id);
  location.reload();
}

/** Janela do administrador: obras da empresa (criar, renomear), nome da empresa e obra padrão de cada conta. */
async function dialogoObras() {
  if (!ehGerente()) return;
  const [{ data: obras }, { data: contas }] = await Promise.all([
    sb.from("obras").select("id,nome,codigo,criado_em").eq("ativo", true).order("criado_em"),
    sb.from("perfis").select("id,nome,email,papel,obra_padrao,ativo").order("nome")
  ]);
  const lista = obras || [], primeira = lista[0]?.id;
  const opcoes = sel => lista.map(o => `<option value="${o.id}" ${o.id === sel ? "selected" : ""}>${esc(o.nome)}</option>`).join("");
  const corpo = `
    <fieldset class="paleta"><legend>Empresa</legend>
      <label>Nome da empresa<input id="obEmpresa" value="${esc(estado.obra?.empresa_nome || "")}"></label>
    </fieldset>
    <fieldset class="paleta"><legend>Obras</legend>
      <div class="obras-lista">${lista.map(o => `<div class="obra-linha">${ICONE_OBRA}<input data-obra="${o.id}" value="${esc(o.nome)}" aria-label="Nome da obra">${o.id === estado.obra?.id ? `<small>aberta</small>` : ""}</div>`).join("")}</div>
      <label>Nova obra<input id="obNova" placeholder="Nome da obra nova (deixe vazio para não criar)"></label>
    </fieldset>
    <fieldset class="paleta"><legend>Obra padrão de cada conta</legend>
      <p class="dica">É a obra que o tablet da conta usa e a que abre no primeiro acesso ao sistema web.</p>
      <div class="obras-contas">${(contas || []).filter(c => c.ativo).map(c => `<label><span>${esc(c.nome || c.email)} <small>${esc(PAPEIS[c.papel] || c.papel)}</small></span>
        <select data-conta="${c.id}" data-antes="${c.obra_padrao || primeira || ""}">${opcoes(c.obra_padrao || primeira)}</select></label>`).join("")}</div>
    </fieldset>`;
  dialogo("Obras da empresa", corpo, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => { salvarObras(lista); return false; } }
  ]);
  document.getElementById("dlg").classList.add("largo");
}

async function salvarObras(lista) {
  const dlg = document.getElementById("dlg"), erros = [];
  const falhou = (e) => { if (e) erros.push(e.message || String(e)); };
  const emp = val("obEmpresa").trim();
  if (emp && emp !== estado.obra?.empresa_nome) falhou((await sb.rpc("renomear_empresa", { p_nome: emp })).error);
  for (const inp of dlg.querySelectorAll("input[data-obra]")) {
    const o = lista.find(x => x.id === inp.dataset.obra), nome = inp.value.trim();
    if (o && nome && nome !== o.nome) falhou((await sb.rpc("salvar_obra", { p_id: o.id, p_nome: nome })).error);
  }
  const nova = val("obNova").trim();
  if (nova) falhou((await sb.rpc("salvar_obra", { p_id: null, p_nome: nova })).error);
  for (const s of dlg.querySelectorAll("select[data-conta]")) {
    if (s.value && s.value !== s.dataset.antes) falhou((await sb.rpc("definir_obra_padrao", { p_conta: s.dataset.conta, p_obra: s.value })).error);
  }
  if (erros.length) return aviso("Não foi possível salvar: " + erros[0]);
  dlg.close();
  aviso(nova ? `Obra "${nova}" criada. Escolha no seletor do topo para abrir.` : "Obras salvas.");
  await carregarObras();
}
