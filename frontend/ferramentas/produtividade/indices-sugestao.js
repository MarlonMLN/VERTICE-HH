// ------------------------------------------------------------------ Índice sugerido pela atividade (pedido do MARLON, 14/12/2026)
/**
 * O sistema lê o texto da atividade da Programação e sugere o índice de produtividade e a ponderação, casando com a
 * biblioteca de Índices de Produtividade. Sem IA: só regras de texto, explicadas abaixo. Nada é gravado sozinho:
 * a sugestão aparece na coluna ÍNDICE/PONDERAÇÃO em itálico, marcada "sugerido", e só vale (HH, Painel, curvas)
 * depois de confirmada, uma a uma (tocando na célula) ou em lote na semana (chip "✨ N índices sugeridos").
 * Atividade que já tem índice escolhido à mão nunca recebe sugestão (nada é sobrescrito).
 *
 * REGRAS DE ATRIBUIÇÃO (em ordem):
 *  1. Mesma atividade já confirmada: se uma atividade com o mesmo serviço (verbo), material, formação e unidade já tem
 *     índice confirmado em qualquer semana, sugere o MESMO índice com a MESMA ponderação usada nela.
 *  2. Biblioteca, só da disciplina da atividade (mesma regra da lista "escolher"), e só índices ativos.
 *  3. Unidade: a unidade do índice tem de ser a da atividade (m com m, un com und…). Índice de outra unidade não é
 *     sugerido, porque a HH não seria calculada; aparece só como "mais próximo" na revisão.
 *  4. Serviço (verbo): LANÇAMENTO ↔ Lançar, INTERLIGAÇÃO/LIGAÇÃO ↔ Interligar, MONTAGEM/INSTALAÇÃO ↔ Montar, TESTE ↔
 *     Testar, DESMONTAGEM ↔ Desmontar. O verbo vem do texto da atividade (ou do TIPO, se o texto não tiver). Verbos
 *     diferentes nunca casam (interligação de cabo não usa índice de lançamento).
 *  5. Material: as palavras da descrição do índice (ex.: CABO, CONTROLE) precisam estar no começo do texto da
 *     atividade (o trecho "DO … PARA …", tags e códigos entre parênteses não contam). Mais da metade das palavras
 *     da descrição, ou do "Atividade" do índice sem o verbo (ex.: "Montar Leito" → LEITO).
 *  6. Formação do cabo: "1 x 3 x 1,5" casa com "1x3x#1,5mm²" (o "1 x" do começo é opcional: "3 x 2,5" = "1x3x#2,5").
 *     Se as duas têm formação e os números diferem, não casa. Marcas como BL, PE, C (blindado, terra…) desempatam.
 *     Medidas soltas (Ø 1", 400mm, 208 W) também contam: a do índice presente no texto soma, ausente desconta.
 *  7. Pontos: material (até 60) + formação igual (40, ou 30 sem as marcas) + TIPO igual ao "Atividade" do índice (20)
 *     + verbo igual (10) + palavras a mais em comum. Fica o maior; se outro índice de VALOR diferente ficar a menos de
 *     8 pontos, a confiança cai para "conferir".
 *  8. Ponderação: a padrão do índice escolhido (regra 1: a da atividade igual já confirmada).
 */
const PD_SUG_PARE = new Set(["DE", "DA", "DO", "DAS", "DOS", "E", "EM", "NO", "NA", "NOS", "NAS", "COM", "PARA", "POR", "A", "O", "AS", "OS", "AO", "TIPO", "MM", "MM²", "MM2", "ELET", "ELETRICA", "MEC", "MECANICA"]);
const PD_SUG_VERBOS = [
  ["LANC", /^(LANCAMENTOS?|LANCAR|LANCADOS?|PUXAR|PUXAMENTO|PUXADA)$/],
  ["INTER", /^(INTERLIGACAO|INTERLIGACOES|INTERLIGAR|LIGACAO|LIGACOES|LIGAR|CONEXAO|CONEXOES|CONECTAR|TERMINACAO|CONECTORIZACAO)$/],
  ["MONT", /^(MONTAGEM|MONTAGENS|MONTAR|INSTALACAO|INSTALACOES|INSTALAR|FIXACAO|FIXAR)$/],
  ["TESTE", /^(TESTES?|TESTAR|MEGAGEM|MEGAR|COMISSIONAMENTO|ENSAIOS?)$/],
  ["DESM", /^(DESMONTAGEM|DESMONTAR|REMOCAO|REMOVER|RETIRADA|RETIRAR|DEMOLICAO)$/]
];
const pdSugVerboDe = palavra => (PD_SUG_VERBOS.find(([, r]) => r.test(palavra)) || [""])[0];

/** Formação de cabo do texto: números (1x3x1,5 → [1,3,1.5]) e marcas (BL, PE, C…). */
function pdSugFormacao(t) {
  let s = pdNorm(t).replace(/#/g, "").replace(/MM[²2]/g, "").replace(/\s*[X×]\s*(?=[\d#(])/g, "X").replace(/(\d)\s*[X×]\s*/g, "$1X")
    .replace(/\s*\+\s*/g, "+").replace(/\s*\((BL|PE|SHD|NC|T|C|P)\)/g, "+$1");
  const m = s.match(/\d+(?:[.,]\d+)?[A-Z+()0-9,]*X\d[0-9A-Z,.+()X]*/);
  if (!m) return null;
  const partes = m[0].split(/X(?=\d)/), nums = [], marcas = new Set();
  partes.forEach(p => { const n = p.match(/^\d+(?:[.,]\d+)?/); if (n) nums.push(String(Number(n[0].replace(",", ".")))); (p.slice(n ? n[0].length : 0).match(/[A-Z]+/g) || []).forEach(x => x !== "AWG" && marcas.add(x)); });
  if (nums.length < 2) return null;
  const chave = (nums.length === 3 && nums[0] === "1" ? nums.slice(1) : nums).join("x");
  return { chave, marcas: [...marcas].sort().join("+") };
}
/** Começo útil do texto da atividade: sem "– DO … PARA …", sem códigos entre parênteses e sem tags. */
function pdSugCabeca(t) {
  const seg = pdNorm(t).split(/\s[-–—]\s/), fica = [];
  for (const s of seg) { if (fica.length && /^(DO|DA|DE|DOS|DAS|ENTRE)\s/.test(s)) break; fica.push(s); }
  return fica.join(" ").replace(/\([^)]*\)/g, " ");
}
const pdSugPalavras = t => [...new Set(String(t).replace(/\S*\d\S*/g, " ").replace(/[^A-Z ]/g, " ").split(/\s+/).filter(w => w.length >= 2 && !PD_SUG_PARE.has(w)))];
/** Medidas soltas (fora da formação): 1 1/2", 400mm, 208 W, 0,48 kV → ["1 1/2", "400", "208", "0.48"]. */
const pdSugMedidas = t => [...new Set((String(t).match(/\d+(?:[.,]\d+)?(?:\s+\d+\/\d+|\/\d+)?/g) || []).map(x => x.replace(",", ".").replace(/\s+/g, " ")))];
/** Leitura da atividade: verbo, palavras do material e formação. */
function pdSugLer(texto, tipo) {
  const cab = pdSugCabeca(texto), pal = pdSugPalavras(cab);
  let verbo = ""; for (const w of pal) { verbo = pdSugVerboDe(w); if (verbo) break; }
  if (!verbo) for (const w of pdSugPalavras(pdNorm(tipo))) { verbo = pdSugVerboDe(w); if (verbo) break; }
  const form = pdSugFormacao(cab);
  return { verbo, pal: pal.filter(w => !pdSugVerboDe(w)), form, med: form ? [] : pdSugMedidas(cab) };
}
/** Leitura de um índice da biblioteca (guardada por índice, refeita quando a biblioteca muda). */
let pdSugCacheIdx = new Map();
function pdSugLerIdx(x) {
  const k = x.id + "|" + x.desc + "|" + x.tipoAtv; let r = pdSugCacheIdx.get(k); if (r) return r;
  const d = pdNorm(x.desc), f = pdSugFormacao(d), semForm = d.replace(/\d[\d,.]*\s*[X×].*$/, " ");
  const palD = pdSugPalavras(semForm).filter(w => !pdSugVerboDe(w)), palT = pdSugPalavras(pdNorm(x.tipoAtv));
  let verbo = ""; for (const w of [...palT, ...pdSugPalavras(d)]) { verbo = pdSugVerboDe(w); if (verbo) break; }
  r = { verbo, palD: palD.length ? palD : palT.filter(w => !pdSugVerboDe(w)), palT: palT.filter(w => !pdSugVerboDe(w)), form: f, med: f ? [] : pdSugMedidas(d) };
  pdSugCacheIdx.set(k, r); return r;
}
const pdSugAssin = (a, und) => [a.verbo, [...a.pal].sort().join(" "), a.form ? a.form.chave + "/" + a.form.marcas : "", pdUnd(und)].join("|");
const pdSugIdx = x => ({ id: x.id, cod: x.cod, valor: Number(x.valor), forma: x.forma, und: x.und, desc: x.desc, tipoAtv: x.tipoAtv, disc: x.disc, pond: x.pond ?? 1 });

/** Atividades já confirmadas (regra 1): assinatura → índice e ponderação mais usados. */
let pdSugHist = null;
function pdSugHistorico() {
  const assin = pdItens().length + "|" + (pdItens()[0]?.atualizado_em || "");
  if (pdSugHist?.assin === assin) return pdSugHist.m;
  const cont = new Map(), libAtiva = new Set(pdIndices().filter(x => x.dados?.ativo !== false).map(x => x.id));
  pdDoTipo("vinculo").forEach(v => {
    const d = v.dados; if (!d?.idx || !d.atividade || !libAtiva.has(d.idx.id)) return;
    const k = pdSugAssin(pdSugLer(d.atividade, ""), d.idx.und), c = cont.get(k) || new Map(), kk = d.idx.id + "|" + d.pond;
    c.set(kk, { idx: d.idx, pond: Number(d.pond ?? d.idx.pond ?? 1), n: (c.get(kk)?.n || 0) + 1, atividade: d.atividade }); cont.set(k, c);
  });
  const m = new Map(); cont.forEach((c, k) => m.set(k, [...c.values()].sort((a, b) => b.n - a.n)[0]));
  pdSugHist = { assin, m }; return m;
}

/**
 * Sugestão para uma linha: { ix, pond, conf: "alta"|"conferir", motivo } ou { ix: null, motivo, perto } quando nada
 * casa. dd = disciplina da linha ({ nome, bloco }).
 */
function pdSugerirIndice(l, dd) {
  const und = l.und || (estado.tabelaSem ? comTabela(l, estado.tabelaSem).und : "") || "";
  if (!l.atividade || String(und).trim() === "%") return { ix: null, motivo: "Atividade em % ou sem texto" };
  const a = pdSugLer(l.atividade, l.tipo), ua = pdUnd(und);
  const h = pdSugHistorico().get(pdSugAssin(a, und));
  if (h) return { ix: h.idx, pond: h.pond, conf: "alta", motivo: `Igual à atividade já confirmada "${String(h.atividade).slice(0, 80)}"` };
  const cands = [], perto = [], outroServ = [], tipoL = pdNorm(l.tipo), palA = new Set(a.pal);
  pdIndicesDaDisc(dd, l).forEach(x => {
    const r = pdSugLerIdx(x), outro = a.verbo && r.verbo && a.verbo !== r.verbo;
    if (!r.palD.length) return;
    const cobD = r.palD.filter(w => palA.has(w)).length / r.palD.length, cobT = r.palT.length ? r.palT.filter(w => palA.has(w)).length / r.palT.length : 0;
    const cob = Math.max(cobD, 0.8 * cobT);
    if (cob <= 0.5) return;
    let pts = 60 * cob;
    if (r.form && a.form) {
      if (r.form.chave !== a.form.chave) return;
      pts += r.form.marcas === a.form.marcas ? 40 : 30;
    } else if (r.form || a.form) pts -= 10;
    if (r.med.length) { const medA = new Set(a.med); r.med.forEach(n => { pts += medA.has(n) ? 8 : a.med.length ? -15 : -3; }); }
    if (tipoL && pdNorm(x.tipoAtv) === tipoL) pts += 20;
    if (a.verbo && r.verbo === a.verbo) pts += 10;
    pts += 2 * r.palT.filter(w => palA.has(w)).length - 3 * r.palD.filter(w => !palA.has(w)).length;
    const ui = pdUnd(x.und);
    (outro ? outroServ : ua && ui && ua !== ui ? perto : cands).push({ x, pts });
  });
  const ord = l2 => l2.sort((p, q) => q.pts - p.pts || String(p.x.cod).localeCompare(String(q.x.cod), "pt-BR", { numeric: true }));
  ord(cands); ord(perto); ord(outroServ);
  const SERV = { LANC: "lançamento", INTER: "interligação", MONT: "montagem", TESTE: "teste", DESM: "desmontagem" };
  if (!cands.length && !perto.length && outroServ.length) {
    const p = outroServ[0].x;
    return { ix: null, perto: pdSugIdx(p), motivo: `Na biblioteca este material só tem índice de ${SERV[pdSugLerIdx(p).verbo]} (${p.tipoAtv}, ${p.und}); falta um de ${SERV[a.verbo]} em ${und || "—"}. Cadastre em Índices de Produtividade.` };
  }
  if (!cands.length) {
    const p = perto[0]?.x;
    return { ix: null, perto: p ? pdSugIdx(p) : null, motivo: p ? `Na biblioteca o índice mais próximo é de outra unidade (${p.und}, atividade em ${und || "—"}): ${p.tipoAtv} — ${p.desc}`
      : `Nenhum índice da biblioteca casa com "${[SERV[a.verbo] || "", ...a.pal.slice(0, 4).map(w => w.toLowerCase()), a.form ? a.form.chave : ""].filter(Boolean).join(" ")}"` };
  }
  const m = cands[0], dif = cands.find(c => c !== m && Number(c.x.valor) !== Number(m.x.valor));
  const conf = dif && m.pts - dif.pts < 8 ? "conferir" : "alta";
  const pq = ["mesmo material", a.form && pdSugLerIdx(m.x).form ? "mesma formação" : "", tipoL && pdNorm(m.x.tipoAtv) === tipoL ? "mesmo TIPO" : "", a.verbo ? "mesmo serviço" : ""].filter(Boolean).join(" · ");
  return { ix: pdSugIdx(m.x), pond: m.x.pond ?? 1, conf, motivo: pq + (conf === "conferir" ? ` · também parecido: ${dif.x.cod} (${num(Number(dif.x.valor), 4)})` : "") };
}

// ---- Sugestões da semana aberta (guardadas até a programação, a biblioteca ou os vínculos mudarem)
let pdSugSem = null;
function pdSugestoesSemana() {
  const P = estado.prog; if (!P?.linhas) return new Map();
  const assin = [P.id, P.linhas.length, P.linhas.map(l => l.id + (l.atividade || "").length + (l.und || "") + (l.tipo || "")).join(","), pdItens().length, pdItens()[0]?.atualizado_em || ""].join("|");
  if (pdSugSem?.assin === assin) return pdSugSem.m;
  const m = new Map(); let blocos = []; let ob = [];
  try { blocos = blocoDasLinhas(P.linhas); } catch (e) {}
  try { ob = ordemBlocos(); } catch (e) {}
  pdSugCacheIdx = new Map();
  if (pdIndices().length) P.linhas.forEach((l, i) => {
    if (l.t !== "a" || !l.id || pdItem("v:" + l.id) || pdIndiceDaAtividade(l) || !pdPodeVincular(l)) return;
    const b = blocos[i] ?? -1;
    m.set(l.id, { i, ...pdSugerirIndice(l, { nome: (b >= 0 ? ob[b]?.nome : "") || l.disciplina || "", bloco: b }) });
  });
  pdSugSem = { assin, m }; return m;
}
const pdSugDaLinha = l => { const s = l?.id ? pdSugestoesSemana().get(l.id) : null; return s?.ix ? s : null; };

/** Chip da barra da Programação: quantas sugestões esperam revisão. */
function pdChipSugestoes() {
  let n = 0; try { pdSugestoesSemana().forEach(s => { if (s.ix) n++; }); } catch (e) { return ""; }
  return n ? `<span class="chip-av pd-sug-chip" onclick="pdRevisarSugestoes()" title="O sistema leu as atividades e sugeriu índice e ponderação. Toque para revisar e confirmar.">✨ ${n} índice(s) sugerido(s)</span>` : "";
}

/** Revisão em lote: marca/desmarca e confirma; as sem índice aparecem com o motivo. */
function pdRevisarSugestoes() {
  const P = estado.prog, todas = [...pdSugestoesSemana().values()], sug = todas.filter(s => s.ix), sem = todas.filter(s => !s.ix);
  estado.pdSugL = sug;
  if (!sug.length && !sem.length) return aviso("Nenhuma atividade sem índice nesta semana.");
  const lin = s => P.linhas[s.i] || {};
  dialogo("Índices sugeridos pela atividade", `<p style="margin-top:0">O sistema leu o texto de cada atividade (serviço, material, formação e unidade) e casou com a biblioteca de Índices de Produtividade.
      Desmarque o que não serve; para trocar, toque em <b>Trocar</b>. Atividades que já têm índice não aparecem aqui.</p>
    ${sug.length ? `<div class="barra-filtro"><label class="chip-filtro"><input type="checkbox" checked onchange="document.querySelectorAll('#dlg input[data-sug]').forEach(e=>e.checked=this.checked)"> Marcar todas</label>
      <label class="chip-filtro"><input type="checkbox" onchange="document.querySelectorAll('#dlg tr.pd-sug-conferir input[data-sug]').forEach(e=>e.checked=!this.checked)"> Deixar de fora as "conferir"</label></div>
    <div class="tabela pd-sug-rev" style="max-height:46vh"><table class="pd-tab"><thead><tr><th></th><th>Atividade</th><th>Und</th><th>Índice sugerido</th><th class="n">Índice</th><th class="n">Pond.</th><th>Confiança</th><th></th></tr></thead><tbody>
    ${sug.map((s, k) => `<tr class="${s.conf === "conferir" ? "pd-sug-conferir" : ""}"><td><input type="checkbox" data-sug="${k}" checked></td><td class="pd-desc">${esc(lin(s).atividade)}</td><td>${esc(lin(s).und || "")}</td>
      <td class="pd-desc"><b>${esc(s.ix.cod)}</b> — ${esc(s.ix.desc)}<div class="mudo">${esc(s.motivo)}</div></td><td class="n">${num(Number(s.ix.valor), 4)} ${esc(pdUIdx(s.ix))}</td><td class="n">${pdPct(s.pond)}</td>
      <td>${s.conf === "conferir" ? `<span class="pd-sug-conf c">conferir</span>` : `<span class="pd-sug-conf">alta</span>`}</td><td><a href="#" class="pd-escolher" onclick="event.preventDefault();fecharDialogo();pdEscolherIndice(${s.i})">Trocar</a></td></tr>`).join("")}</tbody></table></div>` : ""}
    ${sem.length ? `<details ${sug.length ? "" : "open"} class="pd-sug-sem"><summary>${sem.length} atividade(s) sem índice compatível na biblioteca</summary>
      <div class="tabela" style="max-height:30vh"><table class="pd-tab"><thead><tr><th>Atividade</th><th>Und</th><th>Por quê</th><th></th></tr></thead><tbody>
      ${sem.map(s => `<tr><td class="pd-desc">${esc(lin(s).atividade)}</td><td>${esc(lin(s).und || "")}</td><td class="pd-desc mudo">${esc(s.motivo)}</td><td><a href="#" class="pd-escolher" onclick="event.preventDefault();fecharDialogo();pdEscolherIndice(${s.i})">Escolher</a></td></tr>`).join("")}</tbody></table></div>
      <p class="mudo">Para estas, cadastre o índice que falta em Índices de Produtividade (ex.: "Interligar Cabo de Controle" em und) e a sugestão aparece sozinha.</p></details>` : ""}`,
    [{ texto: sug.length ? "Cancelar" : "Fechar" }, ...(sug.length ? [{ texto: "Confirmar marcados", classe: "primario", acao: () => {
      const marc = [...document.querySelectorAll("#dlg input[data-sug]:checked")].map(e => estado.pdSugL[Number(e.dataset.sug)]);
      if (!marc.length) { aviso("Nada marcado."); return false; }
      pdConfirmarSugestoes(marc);
    } }] : [])]);
  document.getElementById("dlg").classList.add("largo");
}
/** Grava as sugestões como vínculos confirmados (mesmo registro da escolha à mão; origem "sugestao"). */
function pdConfirmarSugestoes(l) {
  const P = estado.prog, por = estado.perfil?.nome || estado.perfil?.email || "", em = new Date().toISOString();
  let blocos = [], ob = []; try { blocos = blocoDasLinhas(P.linhas); ob = ordemBlocos(); } catch (e) {}
  const regs = l.map(s => { const lin = P.linhas[s.i]; if (!lin?.id || pdItem("v:" + lin.id)) return null;
    return { id: "v:" + lin.id, tipo: "vinculo", disciplina: ob[blocos[s.i]]?.nome || lin.disciplina || "", dados: { atv: lin.id, atividade: lin.atividade, idx: s.ix, pond: s.pond, por, em, auto: "sugestao" } }; }).filter(Boolean);
  if (!regs.length) return aviso("Nada para confirmar (as atividades já têm índice).");
  return pdGravar(regs).then(ok => ok && aviso(`${regs.length} índice(s) confirmado(s). Valem em todas as semanas de cada atividade.`));
}
/** "Não sugerir para esta atividade": grava um vínculo sem índice, que bloqueia a sugestão (Tirar o índice desfaz). */
function pdRecusarSugLinha(i) {
  const l = estado.prog?.linhas[i]; if (!l?.id) return;
  pdGravar({ id: "v:" + l.id, tipo: "vinculo", disciplina: l.disciplina || "", dados: { atv: l.id, atividade: l.atividade, idx: null, semIndice: true, por: estado.perfil?.nome || estado.perfil?.email || "", em: new Date().toISOString() } })
    .then(ok => ok && aviso("Sem sugestão para esta atividade. Para voltar, toque na célula ÍNDICE › Tirar o índice."));
}
