// ------------------------------------------------------------------ Barra lateral recolhível (pedido do MARLON, 21/11/2026)
/**
 * Menu do sistema inteiro, no Início e dentro das ferramentas (modelo das imagens que o MARLON enviou):
 * - Recolhida: só os ícones. O nome aparece num balão ao parar o mouse.
 * - Clicar no logo do VÉRTICE expande a barra e mostra o nome VÉRTICE ao lado do ícone (e recolhe de novo).
 * - As ferramentas ficam na barra (não mais em cartões no meio do Início). Clicar numa ferramenta abre as telas
 *   dela logo abaixo, com uma linha guia; com a barra recolhida, as telas aparecem num painel ao lado do ícone.
 *   Ferramenta de uma tela só (Cronograma, Milestones) abre direto.
 * - Acesso pela hierarquia: só aparecem as ferramentas que a conta abre (FERR_PAPEIS, ferrVisiveis); "Em breve"
 *   aparece apagada e não abre. Configurações: Contas e acessos e Permissões só para o administrador; Minha conta e senha,
 *   Tema claro / escuro e Sair para todos (02/12/2026).
 * - Celular (até 700px): a barra some e abre por cima da tela pelo botão ☰ do topo.
 * Guarda neste navegador se a barra fica expandida (vertice_lateral) e quais ferramentas estão abertas (vertice_lat_grupos).
 */
const LAT_CHAVE = "vertice_lateral", LAT_GRUPOS = "vertice_lat_grupos";
const LAT_CEL = window.matchMedia("(max-width: 700px)");
const ICONE_SETA_LAT = `<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>`;
const ICONE_RECOLHER = `<svg viewBox="0 0 24 24"><path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/></svg>`;
const ICONE_TEMA = `<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>`;

function latLer(ch, padrao) { try { const v = localStorage.getItem(ch); return v == null ? padrao : v; } catch (e) { return padrao; } }
function latGravar(ch, v) { try { localStorage.setItem(ch, v); } catch (e) {} }
const latExpandida = () => LAT_CEL.matches || latLer(LAT_CHAVE, "0") === "1";
function latGrupos() {
  if (!estado.latGrupos) { let l = []; try { l = JSON.parse(latLer(LAT_GRUPOS, "[]")); } catch (e) {} estado.latGrupos = new Set(Array.isArray(l) ? l : []); }
  return estado.latGrupos;
}

/** Telas de uma ferramenta que esta conta vê (mesmo filtro do menu de antes). */
const TELAS_CRON = new Set(["cronograma", "cronacoes", "cronpainel"]);
// Na ordem das telas da ferramenta (o 6WLA leva Cronograma e Milestones no fim, pedido do MARLON, 01/12/2026).
const telasDaFerr = f => (f?.telas || []).map(k => MENU.find(m => m[0] === k)).filter(m => m && !SUB_ABAS[m[0]] && (([k]) => (!["equipe", "wlaconfig", "wlainterf"].includes(k) || ehGerente()) && !(ehCliente() && SEM_CLIENTE.has(k)) && !telaFechadaTec(k)
  && (!TELAS_CRON.has(k) || ehGerente() || nivelFerr("cronograma") >= 1) && (k !== "marcos" || ehGerente() || nivelFerr("milestones") >= 1) && (k !== "materiais" || nivelFerr("materiais") >= 1) && (!TELA_DONA[k] || podeFerramenta(TELA_DONA[k])))(m))
  // Ordem do menu = ordem da ferramenta (6WLA: Lookahead… Cartilha, depois Cronograma, Plano de ação Cron., Painel do Cronograma).
  .sort((a, b) => (f?.telas || []).indexOf(a[0]) - (f?.telas || []).indexOf(b[0]));
/** Ferramentas da barra: as que a conta vê e pode abrir; as "Em breve" vão para o fim. */
function ferrDaLateral() {
  const vis = ferrVisiveis().filter(f => ehBreve(f) || podeFerramenta(f.k));
  return vis.filter(f => !ehBreve(f)).concat(vis.filter(ehBreve));
}

const TELAS_CFG_FERR = new Set(["config", "wlaconfig"]);
function desenharLateral() {
  const nav = document.getElementById("lateral"); if (!nav || !estado.perfil) return;
  fecharFlyLateral();
  const exp = latExpandida(), grupos = latGrupos();
  // Ao entrar numa ferramenta, as telas dela ficam abertas na barra.
  if (estado.ferramenta && estado.ferramenta !== estado.latUltima) {
    if (!["inicio", "config"].includes(estado.ferramenta)) grupos.add(estado.ferramenta);
    estado.latUltima = estado.ferramenta;
  }
  document.body.classList.toggle("lat-exp", exp && !LAT_CEL.matches);
  nav.classList.toggle("exp", exp);
  const noInicio = estado.ferramenta === "inicio" && !estado.cfgInicio;
  const sub = (fk, k, t, ativo, acao) => `<button class="lat-sub-it ${ativo ? "ativo" : ""}" onclick="${acao}" data-dica="${esc(t)}">${ICONES[k] || ""}<span>${esc(t)}</span></button>`;
  const grupo = f => {
    // As telas de configuração das ferramentas ficam só em Configurações (pedido do MARLON, 20/12/2026).
    const breve = ehBreve(f), telas = breve ? [] : telasDaFerr(f).filter(([k]) => !TELAS_CFG_FERR.has(k)), atual = estado.ferramenta === f.k;
    const varias = telas.length > 1, aberto = varias && grupos.has(f.k);
    const acao = breve ? `abrirFerramenta('${f.k}')` : `clicarFerrLateral('${f.k}', this)`;
    return `<div class="lat-grupo ${aberto ? "aberto" : ""} ${atual ? "atual" : ""} ${breve ? "breve" : ""}" data-f="${f.k}">
      <button class="lat-item" onclick="${acao}" data-dica="${esc(f.nome)}${breve ? " · Em breve" : ""}" ${varias ? `aria-expanded="${aberto}"` : ""}>
        <i>${ICONES_FERR[f.k] || ""}</i><span class="lat-txt">${esc(f.nome)}</span>${breve ? `<em class="lat-breve">Em breve</em>` : varias ? `<b class="lat-seta">${ICONE_SETA_LAT}</b>` : ""}</button>
      ${varias ? `<div class="lat-sub">${telas.map(([k, t], i) => ((k === "cronograma" || k === "marcos" || TELAS_SEPARADAS.has(k) || (k === "config" && f.k === "programacao" && telas.some(([t]) => TELA_DONA[t]))) && i ? `<i class="lat-sub-sep"></i>` : "") + sub(f.k, k, t, atual && abaDoMenu(estado.aba) === k, `abrirTelaLateral('${f.k}','${k}')`)).join("")}</div>` : ""}
    </div>`;
  };
  // Configurações é um item único, sem submenu: abre a página com as abas em linha (Tema e Sair ficam lá dentro) — pedido do MARLON, 02/12/2026.
  const cfg = opcoesCfg().length ? `<button class="lat-item ${estado.cfgInicio ? "ativo" : ""}" onclick="fecharLateralCel();abrirConfigLateral(estado.cfgInicio || opcoesCfg()[0].k)" data-dica="Configurações"><i>${ICONES.config}</i><span class="lat-txt">Configurações</span></button>` : "";
  const nome = estado.perfil.nome || estado.perfil.email || "";
  nav.innerHTML = `
    <div class="lat-topo">
      <button class="lat-logo" onclick="alternarLateral()" data-dica="${exp ? "Recolher menu" : "Expandir menu"}" aria-label="${exp ? "Recolher menu" : "Expandir menu"}" aria-expanded="${exp}">${LOGO.replace(/id="lg"/, 'id="lgLat"').replace("url(#lg)", "url(#lgLat)")}<b class="lat-nome">V<span>É</span>RTICE${MARCA_SUFIXO}</b></button>
      <button class="lat-recolher" onclick="${LAT_CEL.matches ? "fecharLateralCel()" : "alternarLateral()"}" title="${LAT_CEL.matches ? "Fechar menu" : "Recolher menu"}" aria-label="Recolher menu">${LAT_CEL.matches ? "✕" : ICONE_RECOLHER}</button>
    </div>
    <div class="lat-rolagem">
      <button class="lat-item ${noInicio ? "ativo" : ""}" onclick="fecharLateralCel();irInicio()" data-dica="Início"><i>${ICONES_FERR.inicio}</i><span class="lat-txt">Início</span></button>
      <div class="lat-tit"><span>Ferramentas</span></div>
      ${ferrDaLateral().map(grupo).join("")}
    </div>
    <div class="lat-rodape">
      <div id="latOffline" class="lat-offline"></div>
      ${cfg}
      <!-- Tema e Sair ficam dentro de Configurações; o botão Atualizar saiu (o MARLON usa F5) — pedido de 02/12/2026. -->
      <div class="lat-conta" data-dica="${esc(nome)} · ${esc(nomeTipoConta(estado.perfil))}"><i class="lat-av">${iniciaisConta(nome)}</i><span class="lat-txt"><b>${esc(String(nome).split("@")[0])}</b><small>${PAPEIS[estado.perfil.papel] || ""}</small></span></div>
    </div>`;
  if (typeof OFF !== "undefined") OFF.desenharStatus(); // sem internet / enviar / instalar app no PC
}

/** "Atualizado às 10:10" (antes no canto do topo): fica embaixo do botão Atualizar. */
function atualizadoTxt() {
  const em = estado.dados?.em; if (!em) return "Atualizar";
  return (estado.carregando ? "Atualizando… " : "") + "Atualizado às " + em.toLocaleTimeString("pt-BR", { timeStyle: "short" });
}
function alternarLateral() {
  if (LAT_CEL.matches) return fecharLateralCel();
  latGravar(LAT_CHAVE, latExpandida() ? "0" : "1"); esconderDicaLateral(); desenharLateral();
  setTimeout(ajustarGrades, 220); // as grades com rolagem própria se ajustam à nova largura
}
/** Clique numa ferramenta: expandida, abre/fecha as telas; recolhida, mostra o painel ao lado. Uma tela só: abre direto. */
function clicarFerrLateral(k, bt) {
  const f = k === "config" ? { k: "config", nome: "Configurações" } : FERRAMENTAS.find(x => x.k === k);
  const telas = k === "config" ? opcoesCfg() : telasDaFerr(f);
  if (k !== "config" && telas.length <= 1) { fecharLateralCel(); return abrirFerramenta(k); }
  if (!latExpandida()) return abrirFlyLateral(k, bt);
  const g = latGrupos(); g.has(k) ? g.delete(k) : g.add(k);
  latGravar(LAT_GRUPOS, JSON.stringify([...g]));
  const el = bt.closest(".lat-grupo"); el.classList.toggle("aberto", g.has(k)); bt.setAttribute("aria-expanded", g.has(k));
}
function abrirTelaLateral(fk, tela) {
  fecharFlyLateral(); fecharLateralCel();
  if (tela === "config") return abrirConfigInicio("prog:" + (estado.cfgAba || "cadastros"));
  if (tela === "wlaconfig") return abrirConfigInicio("wla:cores");
  estado.cfgInicio = null; estado.ferramenta = fk; trocarAba(tela);
}
function abrirConfigLateral(k) { fecharFlyLateral(); fecharLateralCel(); abrirConfigInicio(k); }

// ---- Painel ao lado do ícone (barra recolhida)
function abrirFlyLateral(k, bt) {
  const ja = document.getElementById("latFly");
  if (ja && ja.dataset.f === k) return fecharFlyLateral();
  fecharFlyLateral(); esconderDicaLateral();
  const grupo = bt.closest(".lat-grupo"), sub = grupo.querySelector(".lat-sub"); if (!sub) return;
  const tit = k === "config" ? "Configurações" : (FERRAMENTAS.find(x => x.k === k) || {}).nome;
  const fly = document.createElement("div");
  fly.id = "latFly"; fly.className = "lat-fly"; fly.dataset.f = k; fly.setAttribute("role", "menu");
  fly.innerHTML = `<div class="lat-fly-tit">${esc(tit || "")}</div><div class="lat-sub">${sub.innerHTML}</div>`;
  document.body.appendChild(fly);
  const r = bt.getBoundingClientRect(), h = fly.offsetHeight;
  fly.style.left = (r.right + 10) + "px";
  fly.style.top = Math.max(8, Math.min(r.top - 6, window.innerHeight - h - 8)) + "px";
  bt.classList.add("fly-aberto");
}
function fecharFlyLateral() {
  document.getElementById("latFly")?.remove();
  document.querySelectorAll(".lat-item.fly-aberto").forEach(b => b.classList.remove("fly-aberto"));
}
document.addEventListener("mousedown", e => { if (!e.target.closest("#latFly, .lat-item")) fecharFlyLateral(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") { fecharFlyLateral(); fecharLateralCel(); } });
window.addEventListener("resize", fecharFlyLateral);

// ---- Balão com o nome (barra recolhida)
function mostrarDicaLateral(el) {
  if (latExpandida() || document.getElementById("latFly")) return;
  let d = document.getElementById("latDica");
  if (!d) { d = document.createElement("div"); d.id = "latDica"; d.className = "lat-dica"; document.body.appendChild(d); }
  d.textContent = el.dataset.dica; const r = el.getBoundingClientRect();
  d.style.left = (r.right + 10) + "px"; d.style.top = (r.top + r.height / 2) + "px"; d.hidden = false;
}
function esconderDicaLateral() { const d = document.getElementById("latDica"); if (d) d.hidden = true; }
document.addEventListener("mouseover", e => {
  const el = e.target.closest?.(".lateral [data-dica]");
  if (el) mostrarDicaLateral(el); else esconderDicaLateral();
});

// ---- Celular: a barra abre por cima da tela
function abrirLateralCel() { document.body.classList.add("lat-cel-aberta"); desenharLateral(); }
function fecharLateralCel() { document.body.classList.remove("lat-cel-aberta"); }
LAT_CEL.addEventListener?.("change", () => { fecharLateralCel(); desenharLateral(); });

// ---- Tamanho da barra lateral e dos ícones (Configurações › Barra lateral; pedido do MARLON, 17/12/2026). Fica neste aparelho.
const TAM_LAT_PADRAO = { rec: 76, exp: 284, ico: 22 };
const TAM_LAT_LIM = { rec: [56, 160], exp: [200, 420], ico: [14, 44] };
function tamLateral() { try { return { ...TAM_LAT_PADRAO, ...JSON.parse(localStorage.getItem("vertice_lat_tam") || "{}") }; } catch (e) { return { ...TAM_LAT_PADRAO }; } }
function aplicarTamLateral() {
  const t = tamLateral(), st = document.documentElement.style;
  st.setProperty("--lat-w-rec", t.rec + "px"); st.setProperty("--lat-w-exp", t.exp + "px"); st.setProperty("--lat-ico", t.ico + "px");
}
function mudarTamLateral(k, v) {
  const t = tamLateral(), [a, b] = TAM_LAT_LIM[k]; t[k] = Math.max(a, Math.min(b, Math.round(Number(v) || TAM_LAT_PADRAO[k])));
  try { localStorage.setItem("vertice_lat_tam", JSON.stringify(t)); } catch (e) {}
  aplicarTamLateral(); const o = document.getElementById("latTam_" + k); if (o) o.textContent = t[k] + " px";
  if (typeof ajustarGrades === "function") ajustarGrades();
}
function padraoTamLateral() { try { localStorage.removeItem("vertice_lat_tam"); } catch (e) {} aplicarTamLateral(); desenhar(); }
function areaConfigLateral() {
  const t = tamLateral(), linha = (k, rot, dica) => { const [a, b] = TAM_LAT_LIM[k];
    return `<label class="cfg-lat-linha"><span>${rot}<small>${dica}</small></span><input type="range" min="${a}" max="${b}" step="1" value="${t[k]}" oninput="mudarTamLateral('${k}',this.value)"><b id="latTam_${k}">${t[k]} px</b></label>`; };
  return `<fieldset class="paleta cfg-lat"><legend>Barra lateral</legend>
    ${linha("rec", "Largura recolhida", "só os ícones")}${linha("exp", "Largura aberta", "ícones com os nomes")}${linha("ico", "Tamanho dos ícones", "das ferramentas")}
    <p class="mudo">Mude e veja na hora. Vale só para este computador ou celular.</p><button class="bt-sec" onclick="padraoTamLateral()">Voltar ao padrão</button></fieldset>`;
}
aplicarTamLateral();
