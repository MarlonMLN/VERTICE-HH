/**
 * Só no app instalado no PC (Edge/Chrome › Instalar VÉRTICE), pedido do MARLON 10/12/2026:
 *  - Abertura: o logo entra no centro da tela e, quando ele centraliza, o nome VÉRTICE sai de trás dele.
 *  - Botão "Atualizar app" no rodapé da barra lateral (busca a versão nova e recarrega).
 * No navegador comum nada disso aparece.
 */
const NO_APP_PC = (() => { try { return matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: window-controls-overlay)").matches || navigator.standalone === true; } catch (e) { return false; } })();
if (NO_APP_PC) {
  document.documentElement.classList.add("app-pc");
  const el = document.createElement("div");
  el.id = "aberturaApp"; el.setAttribute("aria-hidden", "true");
  // Fundo: o mesmo da tela de login, só com as formas e os arcos (pedido do MARLON 10/12/2026; desenho em ferramentas/fundo-abertura.svg).
  // O endereço fica aqui para o HTML único embutir a imagem.
  el.innerHTML = `<div class="ab-fundo" style="background-image:url('img/capa-fundo-abertura.webp')"></div><div class="ab-grupo"><div class="ab-logo">${LOGO.replace(/id="lg"/, 'id="lgAb"').replace("url(#lg)", "url(#lgAb)")}</div><div class="ab-nome"><b>V<span>É</span>RTICE${MARCA_SUFIXO}</b></div></div>`;
  document.body.appendChild(el);
  // Some sozinha no fim da animação (ou num clique, para quem tem pressa).
  const fechar = () => { el.classList.add("saindo"); setTimeout(() => el.remove(), 450); };
  const t = setTimeout(fechar, 2600);
  el.addEventListener("click", () => { clearTimeout(t); fechar(); });
}
/** Atualizar app: confere se há versão nova do sistema no servidor e recarrega a janela já com ela. */
async function atualizarAppPC() {
  if (navigator.onLine === false || (typeof OFF !== "undefined" && OFF.semRede)) return aviso("Sem internet: dá para atualizar o app quando a conexão voltar.");
  aviso("Atualizando o VÉRTICE…");
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.update(); reg.waiting?.postMessage("ativar"); }
    // As telas guardadas no PC são trocadas pelas do servidor na próxima abertura (rede primeiro).
    const c = await caches.open("vertice-app-v1");
    await Promise.all((await c.keys()).filter(r => new URL(r.url).origin === location.origin).map(r => c.delete(r)));
  } catch (e) {}
  setTimeout(() => location.reload(), 400);
}
