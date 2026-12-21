/**
 * Monitor de desempenho (pedido do MARLON, 21/12/2026): mede quanto o VÉRTICE leva para CONSULTAR o banco (cada tabela),
 * PROCESSAR os dados e APRESENTAR a tela. Fica só na memória do navegador (últimas 300 medições, nada vai ao banco).
 * Abrir: Configurações › "⏱ Desempenho" (administrador) ou Ctrl+Shift+D (qualquer conta). No console: verDesempenho().
 */
const DESEMP = { lista: [], max: 300 };
/** Guarda uma medição. tipo: consulta | processar | tela | carga | semana. */
function medirTempo(tipo, nome, ms, linhas) {
  DESEMP.lista.push({ em: Date.now(), tipo, nome, ms: Math.round(ms), linhas: linhas ?? null });
  if (DESEMP.lista.length > DESEMP.max) DESEMP.lista.splice(0, DESEMP.lista.length - DESEMP.max);
  if (ms > 3000) console.warn(`[VÉRTICE desempenho] ${tipo} "${nome}" levou ${(ms / 1000).toFixed(2)} s`);
}
/** Resumo por tipo + nome: última, média e pior das medições guardadas. */
function resumoDesempenho() {
  const m = new Map();
  DESEMP.lista.forEach(x => {
    const k = x.tipo + "|" + x.nome, r = m.get(k) || { tipo: x.tipo, nome: x.nome, n: 0, soma: 0, pior: 0, ult: 0, linhas: null, em: 0 };
    r.n++; r.soma += x.ms; r.pior = Math.max(r.pior, x.ms); r.ult = x.ms; r.em = x.em; if (x.linhas != null) r.linhas = x.linhas;
    m.set(k, r);
  });
  const ordem = { carga: 0, consulta: 1, semana: 2, processar: 3, tela: 4 };
  return [...m.values()].sort((a, b) => (ordem[a.tipo] ?? 9) - (ordem[b.tipo] ?? 9) || b.ult - a.ult);
}
function verDesempenho() { console.table(resumoDesempenho().map(r => ({ tipo: r.tipo, nome: r.nome, "última (ms)": r.ult, "média (ms)": Math.round(r.soma / r.n), "pior (ms)": r.pior, vezes: r.n, linhas: r.linhas }))); }
/** Janela com a tabela das medições. */
function abrirDesempenho() {
  const seg = ms => (ms / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " s";
  const nomeTipo = { carga: "Carga total", consulta: "Consulta ao banco", semana: "Semana buscada no banco", processar: "Processar dados", tela: "Apresentar a tela" };
  const linhas = resumoDesempenho().map(r => `<tr class="${r.ult > 3000 ? "desemp-lento" : ""}"><td>${nomeTipo[r.tipo] || r.tipo}</td><td>${esc(r.nome)}</td>
    <td class="num">${seg(r.ult)}</td><td class="num">${seg(r.soma / r.n)}</td><td class="num">${seg(r.pior)}</td><td class="num">${r.n}</td><td class="num">${r.linhas ?? ""}</td></tr>`).join("");
  const mem = performance.memory ? ` · memória da página ${(performance.memory.usedJSHeapSize / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} MB` : "";
  dialogo("⏱ Desempenho do VÉRTICE", `<p class="mudo">Tempos medidos neste navegador desde a entrada${mem}. Vermelho = mais de 3 s.</p>
    <div class="desemp-tab"><table class="desemp"><thead><tr><th>Etapa</th><th>O quê</th><th>Última</th><th>Média</th><th>Pior</th><th>Vezes</th><th>Linhas</th></tr></thead>
    <tbody>${linhas || `<tr><td colspan="7" class="mudo">Nenhuma medição ainda.</td></tr>`}</tbody></table></div>`,
    [{ texto: "Copiar", classe: "bt-sec", acao: () => { navigator.clipboard?.writeText(resumoDesempenho().map(r => [r.tipo, r.nome, r.ult, Math.round(r.soma / r.n), r.pior, r.n, r.linhas ?? ""].join("\t")).join("\n")); aviso("Tabela copiada."); return false; } },
     { texto: "Fechar" }]);
  document.getElementById("dlg")?.classList.add("largo");
}
document.addEventListener("keydown", e => { if (e.ctrlKey && e.shiftKey && (e.key === "D" || e.key === "d")) { e.preventDefault(); abrirDesempenho(); } });
// Tempo de cada desenho de tela (desenhar() é a função que monta a tela inteira; definida em menu-e-telas.js).
window.addEventListener("DOMContentLoaded", () => {
  if (typeof desenhar !== "function" || desenhar._medido) return;
  const original = desenhar;
  desenhar = function () {
    const t = performance.now(), r = original.apply(this, arguments);
    try { medirTempo("tela", (estado.ferramenta === "inicio" ? "Início" : estado.aba + (estado.sub ? " › " + estado.sub : "")), performance.now() - t); } catch (e) {}
    return r;
  };
  desenhar._medido = true;
});
