// VÉRTICE · Paleta de cores pronta (pedido do MARLON, 26/11/2026): ao clicar em qualquer campo de cor do sistema
// abre uma janela com cores e tons prontos (como no Office), as usadas por último, código HEX e "Mais cores…"
// (o seletor do navegador). Vale para todos os <input type="color">; para manter o seletor padrão num campo, use data-nativo.
const PALETA_BASE = ["#FFFFFF", "#000000", "#1F2A44", "#1762FD", "#54C2D9", "#2E7D32", "#F9A825", "#E65100", "#C62828", "#7B1FA2"];
const PALETA_PADRAO = ["#C00000", "#FF0000", "#FFC000", "#FFFF00", "#92D050", "#00B050", "#00B0F0", "#0070C0", "#002060", "#7030A0"];
const PALETA_PASTEL = ["#C9F0C9", "#C8F6F6", "#D2D2F7", "#FFF0C4", "#F6D8E7", "#E4E4E4", "#FDE8E8", "#E6F4EA", "#EAF1FF", "#FFF1E0"];
const corHex = c => { let h = String(c || "").trim().replace("#", ""); if (h.length === 3) h = h.split("").map(x => x + x).join(""); return /^[0-9a-f]{6}$/i.test(h) ? "#" + h.toUpperCase() : null; };
/** Mistura a cor com branco (t > 0, clarear) ou preto (t < 0, escurecer). */
function corTom(hex, t) {
  const n = parseInt(hex.slice(1), 16), rgb = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t)));
  return "#" + rgb.map(v => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}
/** Coluna de tons de uma cor do tema: clara → escura (branco e preto viram tons de cinza). */
function paletaTons(c) {
  if (c === "#FFFFFF") return [-0.05, -0.15, -0.25, -0.35, -0.5].map(t => corTom(c, t));
  if (c === "#000000") return [0.5, 0.35, 0.25, 0.15, 0.05].map(t => corTom(c, t));
  return [0.8, 0.6, 0.4, -0.25, -0.5].map(t => corTom(c, t));
}
function paletaRecentes() { try { return (JSON.parse(localStorage.getItem("vertice_cores_recentes") || "[]") || []).map(corHex).filter(Boolean).slice(0, 10); } catch (e) { return []; } }
function paletaGuardarRecente(c) { try { localStorage.setItem("vertice_cores_recentes", JSON.stringify([c, ...paletaRecentes().filter(x => x !== c)].slice(0, 10))); } catch (e) {} }
let paletaAlvo = null;
function fecharPaleta() { const p = document.getElementById("paletaCores"); if (p) { try { p.hidePopover?.(); } catch (e) {} p.remove(); } paletaAlvo = null; }
function aplicarPaleta(c) {
  const el = paletaAlvo, hex = corHex(c); if (!el || !hex) return;
  el.value = hex.toLowerCase(); paletaGuardarRecente(hex);
  el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  fecharPaleta();
}
function abrirPaleta(el) {
  fecharPaleta(); paletaAlvo = el;
  const atual = corHex(el.value) || "#000000", rec = paletaRecentes();
  const q = (c, extra = "") => `<button type="button" class="pal-q ${c === atual ? "atual" : ""}" style="--c:${c}" title="${c}" data-cor="${c}"${extra}></button>`;
  const p = document.createElement("div"); p.id = "paletaCores"; p.className = "paleta-cores"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Escolher cor");
  if (p.showPopover) p.setAttribute("popover", "manual");
  p.innerHTML = `<div class="pal-tit">Cores do tema</div><div class="pal-grade pal-base">${PALETA_BASE.map(c => q(c)).join("")}</div>
    <div class="pal-grade pal-tons">${[0, 1, 2, 3, 4].map(i => PALETA_BASE.map(c => q(paletaTons(c)[i])).join("")).join("")}</div>
    <div class="pal-tit">Cores padrão</div><div class="pal-grade">${PALETA_PADRAO.map(c => q(c)).join("")}</div>
    <div class="pal-tit">Tons suaves (bons para fundo)</div><div class="pal-grade">${PALETA_PASTEL.map(c => q(c)).join("")}</div>
    ${rec.length ? `<div class="pal-tit">Usadas por último</div><div class="pal-grade">${rec.map(c => q(c)).join("")}</div>` : ""}
    <div class="pal-rodape"><span class="pal-amostra" style="--c:${atual}"></span><input class="pal-hex" value="${atual}" maxlength="7" aria-label="Código HEX" title="Código HEX (ex.: #1762FD) · Enter aplica">
      <button type="button" class="bt-sec pal-ok">OK</button><button type="button" class="bt-txt pal-mais" title="Abre o seletor de cor do navegador">Mais cores…</button></div>`;
  p.addEventListener("click", e => {
    const b = e.target.closest("[data-cor]"); if (b) return aplicarPaleta(b.dataset.cor);
    if (e.target.closest(".pal-ok")) return aplicarPaleta(p.querySelector(".pal-hex").value);
    if (e.target.closest(".pal-mais")) { const alvo = el; fecharPaleta(); try { alvo.showPicker(); } catch (er) { alvo.dataset.nativo = "1"; alvo.click(); delete alvo.dataset.nativo; } }
  });
  p.addEventListener("mouseover", e => { const b = e.target.closest("[data-cor]"); if (b) p.querySelector(".pal-amostra").style.setProperty("--c", b.dataset.cor); });
  const hx = p.querySelector(".pal-hex");
  hx.addEventListener("input", () => { const h = corHex(hx.value); if (h) p.querySelector(".pal-amostra").style.setProperty("--c", h); hx.classList.toggle("ruim", !h); });
  hx.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); aplicarPaleta(hx.value); } });
  // Dentro de um diálogo aberto a janela fica dentro dele (o resto da página fica bloqueado enquanto o diálogo está aberto).
  (el.closest("dialog[open]") || document.body).appendChild(p);
  if (p.showPopover) p.showPopover();
  const r = el.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  let x = r.left, y = r.bottom + 6;
  if (x + w > innerWidth - 8) x = Math.max(8, innerWidth - w - 8);
  if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 6);
  p.style.left = x + "px"; p.style.top = y + "px";
  (p.querySelector(".pal-q.atual") || p.querySelector(".pal-q"))?.focus();
}
document.addEventListener("click", e => {
  const el = e.target.closest?.('input[type="color"]');
  if (el && !el.dataset.nativo && !el.disabled) { e.preventDefault(); abrirPaleta(el); return; }
  const p = document.getElementById("paletaCores"); if (p && !p.contains(e.target)) fecharPaleta();
}, true);
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.getElementById("paletaCores")) { e.stopPropagation(); e.preventDefault(); fecharPaleta(); } }, true);
addEventListener("resize", () => fecharPaleta());
document.addEventListener("scroll", e => { const p = document.getElementById("paletaCores"); if (p && !p.contains(e.target)) fecharPaleta(); }, true);
