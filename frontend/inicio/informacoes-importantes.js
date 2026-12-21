// ------------------------------------------------------------------ Informações importantes da obra (pedido do MARLON, 17/11/2026)
/**
 * Informações que o cliente passa (ex.: data da PGU, parada geral da usina), renovado pelo
 * administrador. As marcadas como importantes aparecem também numa bolha no canto inferior direito do Início;
 * a bolha fecha e vira uma barrinha na lateral, que reabre ao clicar. Tabela "informacoes_obra" (informacoes-obra.sql):
 * todas as contas leem, só o administrador grava.
 */
const infosObra = () => (estado.dados?.infos || []).slice();
/** Dias até a data (negativo = já passou). */
function diasAte(iso) {
  if (!iso) return null;
  const a = new Date(iso.slice(0, 10) + "T12:00:00"), h = new Date(hoje() + "T12:00:00");
  return Math.round((a - h) / 864e5);
}
function contagemInfo(iso) {
  const d = diasAte(iso); if (d == null) return "";
  return d === 0 ? "é hoje" : d === 1 ? "amanhã" : d > 1 ? `faltam ${d} dias` : d === -1 ? "foi ontem" : `há ${-d} dias`;
}
/** Ordem: as de data futura (mais perto primeiro), depois as sem data, por último as que já passaram. */
function infosOrdenadas(so) {
  const grupo = x => { const d = diasAte(x.data); return d == null ? 1 : d >= 0 ? 0 : 2; };
  return infosObra().filter(x => !so || x.importante).sort((a, b) => grupo(a) - grupo(b)
    || (grupo(a) === 2 ? String(b.data).localeCompare(String(a.data)) : String(a.data || "").localeCompare(String(b.data || "")))
    || String(b.atualizado_em || "").localeCompare(String(a.atualizado_em || "")));
}
const textoInfo = t => esc(t || "").replace(/\n/g, "<br>");

/** Cartão do Dashboard. */
function cartaoInformacoes() {
  const adm = ehGerente() && !document.body.classList.contains("apresentando"), l = infosOrdenadas(false);
  if (!l.length && !adm) return "";
  const item = x => {
    const d = diasAte(x.data), passou = d != null && d < 0;
    return `<div class="info-item ${x.importante ? "imp" : ""} ${passou ? "passou" : ""}">
      <div class="info-data">${x.data ? `<b>${dataBR(x.data)}</b><span>${contagemInfo(x.data)}</span>` : `<span>sem data</span>`}</div>
      <div class="info-txt"><div><b>${esc(x.titulo || "(sem título)")}</b>${x.importante ? ` <span class="info-selo">★ Importante</span>` : ""}</div>
        ${x.texto ? `<div>${textoInfo(x.texto)}</div>` : ""}
        <div class="mudo info-rod">Informado por: ${esc(x.fonte || "Cliente")}${x.atualizado_em ? ` • atualizado em ${new Date(x.atualizado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}` : ""}</div></div>
      ${adm ? `<div class="info-acoes"><button class="bt-ic" title="Editar" onclick="dialogoInfo('${esc(x.id)}')">✏️</button><button class="bt-ic" title="Excluir" onclick="excluirInfo('${esc(x.id)}')">🗑️</button></div>` : ""}</div>`;
  };
  return `<div class="cartao info-obra"><div class="info-cab"><div><h3>📌 Informações importantes da obra</h3>
      <span class="mudo">Renovadas conforme as informações passadas pelo cliente. As marcadas com ★ aparecem no balão do Início.</span></div>
      ${adm ? `<button class="primario" onclick="dialogoInfo()">＋ Nova informação</button>` : ""}</div>
    ${estado.dados?.faltaInfos && adm ? `<p class="erro" style="margin:8px 0 0">Falta criar a tabela no banco: rode o arquivo <b>backend/supabase/informacoes-obra.sql</b> no SQL Editor do Supabase.</p>` : ""}
    ${l.length ? `<div class="info-lista">${l.map(item).join("")}</div>` : `<p class="mudo" style="margin:8px 0 0">Nenhuma informação cadastrada. Ex.: data da PGU (parada geral da usina), liberação de área, visita do cliente.</p>`}</div>`;
}

function dialogoInfo(id) {
  if (!ehGerente()) return aviso("Só o administrador cadastra as informações da obra.");
  const x = infosObra().find(i => i.id === id) || { fonte: "Cliente", importante: true };
  dialogo(id ? "Editar informação" : "Nova informação importante", `
    <label>Título<input id="inTit" value="${esc(x.titulo || "")}" placeholder="Ex.: PGU - Parada geral da usina"></label>
    <label>Data (opcional)<input type="date" id="inData" value="${esc((x.data || "").slice(0, 10))}"></label>
    <label>Descrição<textarea id="inTxt" rows="4" placeholder="Ex.: Parada de 24/11 a 28/11. Frentes da área 310 liberadas só durante a parada.">${esc(x.texto || "")}</textarea></label>
    <label>Informado por<input id="inFonte" value="${esc(x.fonte || "Cliente")}"></label>
    <label class="op-imp"><input type="checkbox" id="inImp" ${x.importante ? "checked" : ""}> <span><b>Importante</b>: mostrar na bolha do canto da tela para todas as contas</span></label>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const titulo = val("inTit").trim(); if (!titulo) { aviso("Coloque um título."); return false; }
      gravarInfo({ id: x.id || novoId(), titulo, data: val("inData") || null, texto: val("inTxt").trim(), fonte: val("inFonte").trim() || "Cliente",
        importante: !!document.getElementById("inImp")?.checked, atualizado_em: new Date().toISOString() });
    } }
  ]);
}
const erroTabelaInfo = e => /informacoes_obra|relation|schema cache|does not exist/i.test(e?.message || "")
  ? "Falta criar a tabela no banco: rode backend/supabase/informacoes-obra.sql no SQL Editor do Supabase." : traduzir(e?.message || String(e));
async function gravarInfo(reg) {
  const { error } = await sb.from("informacoes_obra").upsert(reg);
  if (error) return aviso(erroTabelaInfo(error));
  const l = infosObra().filter(i => i.id !== reg.id); l.push(reg);
  estado.dados.infos = l; estado.dados.faltaInfos = false;
  aviso("Informação salva. Todas as contas veem na próxima atualização."); desenhar();
}
async function excluirInfo(id) {
  const x = infosObra().find(i => i.id === id); if (!x || !ehGerente()) return;
  if (!confirm(`Excluir a informação "${x.titulo}"?`)) return;
  const { error } = await sb.from("informacoes_obra").delete().eq("id", id);
  if (error) return aviso(erroTabelaInfo(error));
  estado.dados.infos = infosObra().filter(i => i.id !== id); aviso("Informação excluída."); desenhar();
}

// ---- Bolha no canto inferior direito (todas as telas)
const CHAVE_BOLHA = "vertice_bolha_info";
/** Assinatura das importantes: se mudar (nova ou editada), a bolha volta a abrir sozinha. */
const assinaturaBolha = l => l.map(x => x.id + "@" + (x.atualizado_em || "")).join("|");
function bolhaFechada(l) { try { return localStorage.getItem(CHAVE_BOLHA) === assinaturaBolha(l); } catch (e) { return false; } }
function fecharBolhaInfo(sim) {
  try { if (sim) localStorage.setItem(CHAVE_BOLHA, assinaturaBolha(infosOrdenadas(true))); else localStorage.removeItem(CHAVE_BOLHA); } catch (e) {}
  if (!sim) estado.bolhaAberta = true; else estado.bolhaAberta = false;
  desenharBolhaInfo();
}
function desenharBolhaInfo() {
  let el = document.getElementById("bolhaInfo");
  const l = estado.perfil && estado.dados ? infosOrdenadas(true) : [];
  // Só no Início do sistema; dentro das ferramentas o balão não aparece (pedido do MARLON, 18/11/2026).
  if (!l.length || document.body.classList.contains("apresentando") || estado.ferramenta !== "inicio" || estado.cfgInicio) { el?.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "bolhaInfo"; document.body.appendChild(el); }
  const fechada = estado.bolhaAberta ? false : bolhaFechada(l);
  if (fechada) {
    el.className = "bolha-info fechada";
    el.innerHTML = `<button class="bolha-aba" onclick="fecharBolhaInfo(false)" title="Abrir as informações importantes">📌<span>${l.length}</span></button>`;
    return;
  }
  el.className = "bolha-info";
  el.innerHTML = `<div class="bolha-cab"><b>📌 Importante</b><button class="bolha-x" onclick="fecharBolhaInfo(true)" title="Fechar (fica uma barrinha no canto para reabrir)" aria-label="Fechar">✕</button></div>
    <div class="bolha-lista">${l.map(x => `<div class="bolha-item">
      <b>${esc(x.titulo || "")}</b>${x.data ? `<span class="bolha-data">${dataBR(x.data)} • ${contagemInfo(x.data)}</span>` : ""}
      ${x.texto ? `<div class="bolha-txt">${textoInfo(x.texto)}</div>` : ""}</div>`).join("")}</div>`;
}
