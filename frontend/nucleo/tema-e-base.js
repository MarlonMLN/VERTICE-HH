// Tela clara / escura / automática: preferência deste navegador.
const TEMAS = [["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]];
function temaAtual() { try { return localStorage.getItem("vertice_tema") || "auto"; } catch (e) { return "auto"; } }
function aplicarTema(t) {
  if (t === "auto") document.documentElement.removeAttribute("data-tema"); else document.documentElement.setAttribute("data-tema", t);
  document.querySelectorAll(".bt-tema").forEach(b => { b.innerHTML = iconeTema(t); b.title = "Tela: " + TEMAS.find(x => x[0] === t)[1] + " (toque para trocar)"; });
}
function trocarTema() {
  const i = TEMAS.findIndex(x => x[0] === temaAtual()), t = TEMAS[(i + 1) % TEMAS.length][0];
  try { localStorage.setItem("vertice_tema", t); } catch (e) {}
  aplicarTema(t); if (typeof aviso === "function") aviso("Tela: " + TEMAS.find(x => x[0] === t)[1]);
}
function iconeTema(t) {
  const p = t === "claro" ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
    : t === "escuro" ? '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'
    : '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>';
  return `<svg viewBox="0 0 24 24">${p}</svg>`;
}
aplicarTema(temaAtual());
// Logotipo (mesmo desenho do ícone do app).
const LOGO = `<svg class="logo" viewBox="0 0 108 108" aria-hidden="true"><defs><linearGradient id="lg" x2="1" y2="1"><stop offset="0" stop-color=COR_MARCA/><stop offset="1" stop-color=COR_MARCA/></linearGradient></defs><rect width="108" height="108" rx="24" fill="url(#lg)"/><path d="M26 28H41L54 66L67 28H82L62.5 80H45.5Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`;

// Configuração do projeto Supabase do VÉRTICE (antigo PlanObra). A chave "publishable" é pública por natureza:
// o acesso aos dados é controlado pelas regras do banco (somente administradores leem tudo).
//
// Ambientes (pedido do MARLON, 02/12/2026): Produção, Desenvolvimento e Demonstração.
// - Produção: o site vertice-obras.netlify.app (e o arquivo VERTICE-Sistema.html) usam o banco real.
// - Desenvolvimento: o site do branch "dev" (dev--vertice-obras.netlify.app), as prévias dos PRs (deploy-preview-N--...)
//   e o computador local usam o 2º projeto Supabase, quando ele estiver preenchido abaixo. Enquanto estiver vazio,
//   tudo continua no banco da Produção, como antes.
// - Demonstração: qualquer endereço com ?demo (ou ?demo=cliente, tecnico, producao, qualidade, medicao) entra no modo
//   demonstração, com dados fictícios e sem gravar nada (nucleo/modo-demonstracao.js).
const AMBIENTES = {
  // VÉRTICE HH: banco próprio (Supabase novo, separado do VÉRTICE). Preencher com a URL e a chave "publishable" do projeto.
  producao: { url: "", chave: "" },
  desenvolvimento: { url: "", chave: "" } // preencher com a URL e a chave "publishable" do projeto Supabase de desenvolvimento
};
function ambienteDoEndereco(h = location.hostname) {
  return /^(dev|desenvolvimento)--|^deploy-preview-\d+--/.test(h) || h === "localhost" || h === "127.0.0.1" ? "desenvolvimento" : "producao";
}
const AMBIENTE = AMBIENTES[ambienteDoEndereco()].url ? ambienteDoEndereco() : "producao";
const SUPABASE_URL = AMBIENTES[AMBIENTE].url;
const SUPABASE_CHAVE = AMBIENTES[AMBIENTE].chave;
if (AMBIENTE === "desenvolvimento") {
  document.title = "[DEV] " + document.title;
  document.addEventListener("DOMContentLoaded", () => {
    const t = document.createElement("div");
    t.className = "faixa-ambiente"; t.textContent = "DESENVOLVIMENTO · banco de testes";
    t.style.cssText = "position:fixed;left:50%;bottom:6px;transform:translateX(-50%);z-index:99999;pointer-events:none;background:#E5007E;color:#fff;font:700 11px/1 system-ui,sans-serif;letter-spacing:.06em;padding:5px 10px;border-radius:10px";
    document.body.appendChild(t);
  });
}
// Obra aberta nesta aba (seletor do topo, nucleo/obras.js): vai em toda chamada ao banco no cabeçalho "x-obra".
// Vazio = obra padrão da conta (o banco decide), como no tablet.
const OBRA_ABERTA = (() => { try { return localStorage.getItem("vertice_obra") || ""; } catch (e) { return ""; } })();
let sb = (typeof supabase !== "undefined" && SUPABASE_URL)
  ? supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE, { global: { ...(OBRA_ABERTA ? { headers: { "x-obra": OBRA_ABERTA } } : {}),
    // Sem internet (app no PC, 10/12/2026): leituras vêm da cópia guardada no PC e gravações vão para a fila (nucleo/offline.js).
    ...(typeof OFF !== "undefined" ? { fetch: OFF.fetch } : {}) } }) : null;
let DEMO = false;

const app = document.getElementById("app");
const visor = document.getElementById("visor");
const estado = {
  perfil: null, aba: "programacao", sub: "semanal", tablet: null, busca: {}, dados: null, erro: null, carregando: false,
  filtros: { de: diasAtras(30), ate: hoje(), usuario: "", busca: "" },
  semana: null, dia: null, diaSemana: null, prog: null, ordem: "manual", ordemDesc: false, filtrosProg: { busca: "", supervisor: "", encarregado: "" }
};

// Data de hoje no fuso do aparelho (toISOString é UTC: depois das 21h em Brasília já dava o dia seguinte).
function hoje() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
/** Dia vigente antes das 18h (hora local): ainda não cobra "falta justificar" (pedido do MARLON, 11/12/2026). */
function diaAindaAberto(iso) { return iso === hoje() && new Date().getHours() < 18; }
function diasAtras(n) { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
/**
 * Padrão do VÉRTICE (pedido do MARLON, 13/12/2026): todo valor e percentual com duas casas depois da vírgula (1.234,50).
 * Só índices com mais casas (ex.: 0,1234) mantêm as dele. Contagens de coisas (itens, pessoas, linhas) usam numInt.
 */
function num(v, casas = 2) { return (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, casas) }); }
/** Contagem (itens, linhas, pessoas, registros): número inteiro. */
function numInt(v) { return Math.round(Number(v) || 0).toLocaleString("pt-BR"); }
function dataBR(iso) { if (!iso) return ""; const [a, m, d] = iso.slice(0, 10).split("-"); return `${d}/${m}/${a}`; }
function dataHora(iso) { return iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : ""; }
