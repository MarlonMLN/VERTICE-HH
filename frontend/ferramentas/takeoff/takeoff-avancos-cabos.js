/**
 * Take Off › Lançamento de cabos › "📥 Importar avanços de cabos" (pedido do MARLON, 20/12/2026).
 * Lê o "Mapa de Controle de Cabos" (relatórios de inspeção e testes por TAG de cabo) e dá avanço nos cabos do Take Off.
 *
 * Regras (do MARLON):
 *  - SÓ dá avanço se o STATUS DO DOCUMENTO for APROVADO (correção, pendente, em emissão: nada muda).
 *  - Data base = data de emissão do 1º relatório APROVADO do cabo no mapa.
 *  - Interligação: se já está 100% (as duas pontas), não muda. Se não tem nada ou só uma ponta (50%), vai a 100% com data
 *    ANTERIOR à data de emissão (1 dia antes).
 *  - Lançamento: se já tem avanço e data, não muda. Senão, lança a quantidade toda com data ANTERIOR à da interligação (1 dia antes).
 *  - Testes: o relatório aprovado dá o teste (data = emissão, nº do relatório guardado). Teste já dado não muda.
 * Liga o mapa ao Take Off pelo TAG do cabo (só letras e números: "PS-1310KN-17-F01" = "PS1310KN17F01").
 * As funções de leitura e de cálculo não usam a tela, para o teste rodar sem navegador.
 */

/** Número de série do Excel ou texto dd/mm/aaaa → "aaaa-mm-dd" (ou ""). */
function acbData(v) {
  if (v == null || v === "") return "";
  if (typeof v === "number" && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5); return d.toISOString().slice(0, 10); }
  if (v instanceof Date && !isNaN(v)) return new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate())).toISOString().slice(0, 10);
  const m = String(v).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (!m) return /^\d{4}-\d{2}-\d{2}/.test(String(v)) ? String(v).slice(0, 10) : "";
  const a = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  return `${a}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}
/** Data ISO menos n dias. */
const acbMenos = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const acbBR = iso => iso ? iso.split("-").reverse().join("/") : "";
const acbTag = t => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const acbNorm = t => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toUpperCase();

/**
 * Lê o mapa: acha a linha de cabeçalho (TAG + STATUS DO DOCUMENTO) e, para cada coluna STATUS, usa a data de emissão
 * logo antes e o nº do relatório antes dela. Devolve { porTag: Map(tagNorm → { tag, rels: [{ rel, data, status, aprovado }] }), emissao, aba }.
 */
function acbLerMapa(X, wb) {
  for (const aba of wb.SheetNames) {
    const ws = wb.Sheets[aba]; if (!ws || !ws["!ref"]) continue;
    const linhas = X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
    let lc = -1, cTag = -1;
    for (let l = 0; l < Math.min(30, linhas.length) && lc < 0; l++) {
      const r = linhas[l] || [], i = r.findIndex(v => acbNorm(v) === "TAG");
      if (i >= 0 && r.some(v => acbNorm(v).startsWith("STATUS DO DOCUMENTO"))) { lc = l; cTag = i; }
    }
    if (lc < 0) continue;
    const cab = linhas[lc], grupos = [];
    cab.forEach((v, c) => { if (acbNorm(v).startsWith("STATUS DO DOCUMENTO") && c >= 2) grupos.push({ st: c, dt: c - 1, rel: c - 2 }); });
    // Data de atualização do mapa (perto de "Data de Atualização:"), só para mostrar.
    let emissao = "";
    for (let l = 0; l < lc && !emissao; l++) (linhas[l] || []).forEach((v, c) => { if (!emissao && /DATA DE ATUALIZACAO/.test(acbNorm(v))) { for (let k = l; k <= l + 2 && !emissao; k++) emissao = acbData((linhas[k] || [])[c]) || ""; } });
    const porTag = new Map();
    for (let l = lc + 1; l < linhas.length; l++) {
      const r = linhas[l] || [], tag = String(r[cTag] ?? "").trim(); if (!tag) continue;
      const rels = grupos.map(g => ({ rel: String(r[g.rel] ?? "").trim(), data: acbData(r[g.dt]), status: String(r[g.st] ?? "").replace(/\s+/g, " ").trim() }))
        .filter(x => x.data).map(x => ({ ...x, aprovado: acbNorm(x.status) === "APROVADO" }));
      const k = acbTag(tag), o = porTag.get(k) || { tag, rels: [] };
      o.rels.push(...rels); porTag.set(k, o);
    }
    return { porTag, emissao, aba };
  }
  return { porTag: new Map(), emissao: "", aba: "" };
}

/**
 * Aplica as regras nos itens de cabo. itens = cabos do Take Off; mapa = acbLerMapa(). Não altera os itens recebidos:
 * devolve { novos: [item alterado], semTag: [tags do mapa sem cabo no Take Off], semRel: [tags sem relatório APROVADO],
 * semQtd: [ids sem quantidade], cont: { lanc, inter, interMeia, teste, mantidos } }.
 */
function acbPlano(itens, mapa, quem, hojeIso, arquivo) {
  const idx = new Map(); itens.forEach(it => { const k = acbTag(it.tag); if (!k) return; (idx.get(k) || idx.set(k, []).get(k)).push(it); });
  const novos = [], semTag = [], semRel = [], semQtd = [], cont = { lanc: 0, inter: 0, interMeia: 0, teste: 0, mantidos: 0 };
  for (const [k, m] of mapa.porTag) {
    const its = idx.get(k); if (!its) { semTag.push(m.tag); continue; }
    const aprov = m.rels.filter(r => r.aprovado).sort((a, b) => a.data.localeCompare(b.data))[0];
    if (!aprov) { semRel.push(m.tag); continue; } // só avança com relatório APROVADO
    const base = aprov.data;
    for (const it of its) {
      const e = JSON.parse(JSON.stringify(it.e || {})), txt = [];
      // Interligação
      const ip = e.inter || {}, p1 = Number(ip.p1) === 1, p2 = Number(ip.p2) === 1;
      if (!(p1 && p2)) { e.inter = { ...ip, p1: 1, p2: 1, d: acbMenos(base, 1) }; txt.push(`interligação 100% em ${acbBR(e.inter.d)}${p1 || p2 ? " (estava 50%)" : ""}`); p1 || p2 ? cont.interMeia++ : cont.inter++; }
      // Lançamento
      const la = e.lanc || {}, tot = Number(it.base ?? it.qtd) || 0;
      if (!(Number(la.q) > 0 && la.d)) {
        if (tot > 0) { e.lanc = { ...la, q: tot, d: acbMenos(e.inter.d, 1) }; txt.push(`lançamento ${String(Math.round(tot * 100) / 100).replace(".", ",")} em ${acbBR(e.lanc.d)}`); cont.lanc++; }
        else semQtd.push(it.id);
      }
      // Testes (relatório aprovado)
      const te = e.teste || {};
      if (Number(te.q) !== 1) { e.teste = { ...te, q: 1, d: aprov.data, rel: { ...(te.rel || {}), "Nº RELATÓRIO": aprov.rel } }; txt.push(`teste aprovado ${aprov.rel} em ${acbBR(aprov.data)}`); cont.teste++; }
      if (!txt.length) { cont.mantidos++; continue; }
      novos.push({ ...it, e, hist: (it.hist || []).concat([{ em: hojeIso, por: quem, txt: `Mapa de cabos${arquivo ? ` (${arquivo})` : ""}: ${txt.join("; ")}` }]).slice(-40) });
    }
  }
  return { novos, semTag, semRel, semQtd, cont };
}

/** Botão da tela: escolhe o arquivo, mostra a prévia e grava depois do OK. */
function toImportarAvancosCabos() {
  if (!toPodeAdm()) return aviso("Só o administrador importa avanços.");
  if (typeof XLSX === "undefined") return aviso("A biblioteca do Excel ainda não carregou. Tente de novo em instantes.");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xlsm,.xls";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    aviso("Lendo o mapa de cabos…");
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: false });
      const mapa = acbLerMapa(XLSX, wb);
      if (!mapa.porTag.size) return aviso("Não achei o cabeçalho do mapa (colunas TAG e STATUS DO DOCUMENTO).");
      const t = toDados(), cabos = t.itens.filter(i => toPq(i.pq)?.regra === "cabos");
      acbPrevia(acbPlano(cabos, mapa, toEu(), hoje(), f.name), mapa, f.name);
    } catch (e) { console.error(e); aviso("Não consegui ler o mapa: " + (e.message || e)); }
  };
  inp.click();
}
function acbPrevia(p, mapa, arquivo) {
  const lista = (titulo, arr) => arr.length ? `<details><summary>${titulo} (${arr.length})</summary><p class="mono" style="max-height:160px;overflow:auto;white-space:normal">${arr.slice(0, 400).map(esc).join(", ")}</p></details>` : "";
  const linhas = p.novos.slice(0, 300).map(n => `<tr><td class="mono">${esc(n.id)}</td><td class="mono">${esc(n.tag || "")}</td><td>${esc(n.hist[n.hist.length - 1].txt.replace(/^Mapa de cabos( \([^)]*\))?: /, ""))}</td></tr>`).join("");
  dialogo("Importar avanços de cabos", `
    <p><b>${esc(arquivo)}</b>${mapa.emissao ? ` · atualizado em ${dataBR(mapa.emissao)}` : ""} · ${mapa.porTag.size} TAG(s) no mapa.</p>
    <p><b>${p.novos.length}</b> cabo(s) recebem avanço: ${p.cont.lanc} lançamento(s), ${p.cont.inter} interligação(ões) novas, ${p.cont.interMeia} de 50% para 100%, ${p.cont.teste} teste(s) aprovado(s).
      ${p.cont.mantidos} cabo(s) já estavam completos e não mudam.</p>
    <p class="mudo">Só entram os cabos com STATUS DO DOCUMENTO = APROVADO. Lançamento e interligação que já têm avanço e data não são alterados. Sem avanço, a interligação fica 1 dia antes da emissão do relatório e o lançamento 1 dia antes da interligação.</p>
    ${linhas ? `<div style="max-height:40vh;overflow:auto"><table class="tabela"><thead><tr><th>ID único</th><th>TAG</th><th>O que entra</th></tr></thead><tbody>${linhas}</tbody></table></div>` : ""}
    ${lista("TAGs do mapa que não existem no Take Off", p.semTag)}${lista("Cabos sem quantidade (lançamento não dado)", p.semQtd)}${lista("TAGs sem relatório APROVADO (não recebem avanço)", p.semRel)}`,
    [{ texto: "Cancelar" }, { texto: `Gravar ${p.novos.length} cabo(s)`, classe: "primario", acao: () => {
      if (!p.novos.length) return true;
      gravarTo(p.novos.map(toReg)).then(ok => { if (ok) { toTrocar(p.novos); desenhar(); aviso(`Avanço de ${p.novos.length} cabo(s) gravado pelo mapa de cabos.`); } });
      return true;
    } }]);
}

if (typeof module !== "undefined") module.exports = { acbLerMapa, acbPlano, acbData, acbMenos, acbTag };
