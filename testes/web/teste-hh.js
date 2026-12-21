/**
 * Teste do VÉRTICE HH: abre em modo demonstração, confere a cor mais clara e a ferramenta HH no
 * Início, passa por todas as telas do HH (e as abas de cada uma), edita na grade (Take Off, Pessoas e um controle),
 * lança execução, cria um controle em branco e importa planilhas de exemplo geradas aqui (plano de mobilização,
 * take off e controle de reforços). Falha com qualquer erro de JavaScript. Este repositório é só o VÉRTICE HH, então
 * o endereço sem nada já abre o HH.
 *
 * Uso:  node testes/web/teste-hh.js [pasta-com-bibliotecas] [pasta-para-imagens]
 *   - precisa do Playwright; sem o Chromium dele, usa o Google Chrome instalado (CHROME=/caminho/do/chrome);
 *   - sem internet, passe a pasta com supabase.min.js, xlsx.bundle.js, jspdf… (igual ao teste-fumaca.js).
 */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os");

const raiz = path.resolve(__dirname, "../../frontend/index.html");
const libs = process.argv[2] ? path.resolve(process.argv[2]) : null;
const fotos = process.argv[3] ? path.resolve(process.argv[3]) : null;
const erros = [], ok = (c, t) => { console.log(`${c ? "✓" : "✗"} ${t}`); if (!c) erros.push(t); };

async function abrir(navegador, hh) {
  const pagina = await navegador.newPage({ viewport: { width: 1500, height: 900 }, acceptDownloads: true });
  pagina.on("pageerror", e => erros.push((hh ? "[HH] " : "[VÉRTICE] ") + e.message));
  if (libs) {
    const arquivos = fs.readdirSync(libs, { recursive: true }).map(String);
    await pagina.route("**/*", rota => {
      const url = rota.request().url();
      if (url.startsWith("file:")) return rota.continue();
      const nome = url.split("?")[0].split("/").pop(), achado = arquivos.find(a => path.basename(a) === nome);
      if (achado) return rota.fulfill({ path: path.join(libs, achado), contentType: "application/javascript" });
      return rota.fulfill({ status: 404, body: "" });
    });
  }
  await pagina.addInitScript(() => { sessionStorage.setItem("vertice_demo", "admin"); localStorage.setItem("vertice_abertura_vista", "1"); });
  await pagina.goto("file://" + raiz + (hh ? "?hh" : ""));
  await pagina.waitForTimeout(2500);
  return pagina;
}
const foto = async (p, nome) => { if (fotos) await p.screenshot({ path: path.join(fotos, nome + ".png") }); };

/** Planilhas de exemplo no formato das planilhas da obra (gera com o próprio XLSX da página). */
async function planilhas(p, pasta) {
  const b64 = await p.evaluate(() => {
    const wb = (abas) => { const w = XLSX.utils.book_new(); Object.entries(abas).forEach(([n, l]) => XLSX.utils.book_append_sheet(w, XLSX.utils.aoa_to_sheet(l), n)); return XLSX.write(w, { type: "base64", bookType: "xlsx" }); };
    return {
      mob: wb({ "PLA.MOBI.HH-REVISADO": [["PLANO DE MOBILIZAÇÃO DE MÃO DE OBRA"], ["ITEM", "MAT.", "NOME", "FUNÇÃO", "LIDER", "MOD", "LOCAL", "DESTINAÇÃO EQUIPE", "STATUS", "ADM / NOTURNO"],
          [1, 58597, "RENILDO TESTE", "TECNICO PLANEJAMENTO", "APOIO", "MOI", "NO SITE", "HH", "EM CAMPO", "ADM"], [2, 57336, "BENEDITO TESTE", "ENCARREGADO ANDAIME", "BENEDITO", "MOD", "NO SITE", "HH", "EM CAMPO", "ADM"],
          [3, 57337, "DARLI TESTE", "MONTADOR ANDAIME", "BENEDITO", "MOD", "NO SITE", "HH", "EM CAMPO - TRANSFERIDO", "NOTURNO"]],
        "HH - POR FUNÇÃO": [["TABELA PREV. / REAL HH"], ["FUNÇÃO", "PREVISTO", "REAL", "MOD / MOI", "DIFERENÇA", "OBSERVAÇÕES"], ["MONTADOR ANDAIME", 64, 43, "MOD", -21, ""], ["SOLDADOR MIG", 44, 34, "MOD", -10, "JUSTIFICÁVEL"]] }),
      to: wb({ "Tarefas": [["EDT", "Nome da tarefa", "Início", "Término", "% concluída", "MECÂNICO MONTADOR", "SOLDADORES", "PINTORES"],
          ["9.1", "Reforço teste A", "2026-12-01", "2026-12-12", 0.5, 4, 12, 1], ["9.2", "Reforço teste B", "2026-12-14", "2026-12-20", 0, 2, 8, ""]] }),
      ref: wb({ "Base de dados": [["CONTROLE DE REFORÇOS"], [], [], [], ["ENGENHARIA", "TIPO", "OS", "SO", "OF", "TAG DA PEÇA", "DESCRIÇÃO", "QUANTIDADE", "PESO UNITÁRIO", "PESO TOTAL", "(t)", "FILA", "ELEVAÇÃO", "EIXO", "PRIORIDADE", "SALDO EM SISTEMA", "PESO EM SISTEMA", "DATA REALIZADO CORTE SEMANAL", "QTD MONTADA"],
          ["ATKINS", "REFORÇO", 2596, 2, 90686, "02A-606A", "NERVURA", 20, 1.957, 39.14, 0.039, "CD", "EL+ 508.600", "10'->10", "PRIORIDADE I", 20, 39.14, "2026-10-29", 20],
          ["BRAFER", "ESPERA", 2596, 3, 90962, "03ED01A5617E", "CHAPA", 2, 1.1756, 2.35, 0.002, "AB", "537800", "", "", 2, 2.35, "", 0]] })
    };
  });
  const arq = {}; Object.entries(b64).forEach(([k, v]) => { arq[k] = path.join(pasta, k + ".xlsx"); fs.writeFileSync(arq[k], Buffer.from(v, "base64")); });
  return arq;
}
/** Clica no botão que abre a escolha de arquivo, entrega o arquivo e confirma o diálogo de importação. */
async function importar(p, botao, arquivo) {
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.evaluate(b => [...document.querySelectorAll("button")].find(x => x.textContent.includes(b)).click(), botao)]);
  await fc.setFiles(arquivo); await p.waitForTimeout(900);
  await p.evaluate(() => [...document.querySelectorAll("#dlg .dlg-botoes button")].find(b => /Importar/.test(b.textContent)).click());
  await p.waitForTimeout(900);
}

(async () => {
  let navegador;
  try { navegador = await chromium.launch(); } catch (e) { navegador = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" }); }
  // VÉRTICE HH (sem ?hh: este sistema é sempre o HH)
  const p = await abrir(navegador, false);
  const info = await p.evaluate(() => ({ cor: getComputedStyle(document.documentElement).getPropertyValue("--marca").trim(), primeira: ferrVisiveis()[0]?.k, titulo: document.title,
    botao: getComputedStyle(document.querySelector("button.primario") || document.body).backgroundColor, nome: document.querySelector(".lat-nome")?.textContent }));
  ok(/#192575/i.test(info.cor), `VÉRTICE HH com a cor mais clara (${info.cor})`);
  ok(info.primeira === "hh", "ferramenta HH em primeiro no Início");
  ok(/VÉRTICE HH/.test(info.titulo) && /HH/.test(info.nome || ""), `nome VÉRTICE HH (${info.titulo} · ${info.nome})`);
  await foto(p, "01-inicio");
  await p.evaluate(() => abrirFerramenta("hh")); await p.waitForTimeout(800);
  const telas = await p.evaluate(() => FERRAMENTAS.find(f => f.k === "hh").telas);
  for (const t of telas) {
    await p.evaluate(a => trocarAba(a), t); await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({ h: (document.querySelector("#cab")?.innerText || "").split("\n")[0], n: document.querySelector("#conteudo").innerText.length, erro: !!document.querySelector("#conteudo .erro") }));
    ok(r.h && r.n > 50 && !r.erro, `tela ${t}: ${r.h}`); await foto(p, "tela-" + t);
  }
  // Abas internas
  for (const a of ["pessoas", "funcoes", "lider"]) { await p.evaluate(x => { trocarAba("hhmao"); hhMaoTrocar(x); }, a); await p.waitForTimeout(300); ok(!(await p.evaluate(() => !!document.querySelector("#conteudo .erro"))), "mão de obra › " + a); await foto(p, "mao-" + a); }
  const painel = await p.evaluate(() => { const C = hhCalc(); return { orc: C.orc, ganho: C.ganho, gasto: C.gasto, campo: C.ef.campo, ctrl: C.H.ctrls.length }; });
  ok(painel.orc > 0 && painel.ganho > 0 && painel.gasto > 0 && painel.campo > 0 && painel.ctrl === 1, `cálculos do painel (orçado ${painel.orc}, ganho ${painel.ganho.toFixed(1)}, gasto ${painel.gasto.toFixed(1)}, em campo ${painel.campo})`);
  // Função com outro nome no take off: SOLDADORES (cronograma) = SOLDADOR MIG (efetivo)
  ok(await p.evaluate(() => !!hhCalc().orcF["SOLDADOR MIG"] && !hhCalc().orcF["SOLDADORES"]), "SOLDADORES do take off somado em SOLDADOR MIG");
  // Atividade ligada ao controle: avanço vem do controle filtrado
  const lig = await p.evaluate(() => { const a = hhDados().ativs.find(x => x.dados.ctrl); const r = hhCalc().ativ.get(a.id); return { origem: r.origem, pct: r.pct }; });
  ok(lig.origem === "controle" && lig.pct > 0 && lig.pct <= 1, `avanço da atividade vindo do controle (${(lig.pct * 100).toFixed(1)}%)`);

  // Controle: abrir, abas, editar na grade (QTD EXECUTADA), lançar execução
  await p.evaluate(() => { trocarAba("hhctrl"); hhAbrirCtrl(hhDados().ctrls[0].id); }); await p.waitForTimeout(400);
  for (const a of ["itens", "lancar", "painel", "campos"]) { await p.evaluate(x => hhCtrlTrocarAba(x), a); await p.waitForTimeout(300); ok(!(await p.evaluate(() => !!document.querySelector("#conteudo .erro"))), "controle › " + a); await foto(p, "ctrl-" + a); }
  const antes = await p.evaluate(() => hhCtrlResumo(hhDados().ctrls[0]).exec);
  await p.evaluate(() => hhCtrlTrocarAba("itens")); await p.waitForTimeout(300);
  const item = await p.evaluate(async () => { const c = hhDados().ctrls[0], it = hhCtrlItens(c.id).find(i => hhItemNums(c, i).saldo > 0); await PG_ADAPT.hhctrl.gravar([{ id: it.id, k: "_exec", v: String(hhItemNums(c, it).prev) }]); return it.id; });
  const depois = await p.evaluate(() => hhCtrlResumo(hhDados().ctrls[0]).exec);
  ok(depois > antes, `QTD EXECUTADA digitada na grade (${antes} → ${depois})`);
  await p.evaluate(() => hhCtrlTrocarAba("lancar")); await p.waitForTimeout(300);
  await p.evaluate(() => { const i = document.querySelector(".hh-lq"); i.value = "1"; }); await p.evaluate(() => hhLancarSalvar()); await p.waitForTimeout(300);
  ok((await p.evaluate(() => hhCtrlResumo(hhDados().ctrls[0]).exec)) === depois + 1, "lançar execução com data");
  // Take Off: editar HH de uma função e o avanço
  await p.evaluate(() => trocarAba("hhto")); await p.waitForTimeout(300);
  const to = await p.evaluate(async () => { const a = hhDados().ativs.find(x => !x.dados.ctrl); const antes = hhCalc().ativ.get(a.id).tot;
    await PG_ADAPT.hhto.gravar([{ id: a.id, k: "hh:SOLDADOR MIG", v: "10" }, { id: a.id, k: "pct", v: "50" }]); const r = hhCalc().ativ.get(a.id); return { antes, depois: r.tot, pct: r.pct }; });
  ok(Math.abs(to.depois - to.antes - 10) < 1e-6 && to.pct === 0.5, "Take Off: HH por função e % na grade");
  const nova = await p.evaluate(async () => { const id = await PG_ADAPT.hhto.criar({ nome: "Atividade nova do teste", "hh:AJUDANTE": "16", inicio: "22/12/2026", fim: "24/12/2026" }); return hhCalc().ativ.get(id)?.tot; });
  ok(nova === 16, "Take Off: atividade nova pela linha em branco");
  // Programação: horas digitadas (falta = 0) mudam o realizado
  await p.evaluate(() => trocarAba("hhprog")); await p.waitForTimeout(300);
  const ap = await p.evaluate(async () => { const s = segundaDe(hoje()), antes = hhCalc().porSemana.get(s).real; const inp = document.querySelector(".hh-apr input.hh-h"); inp.value = "0"; await hhHoraMudou(inp); return { antes, depois: hhCalc().porSemana.get(s).real }; });
  ok(ap.depois <= ap.antes, `apropriação: falta lançada (${ap.antes} → ${ap.depois} h)`);
  await foto(p, "prog-depois");
  // Pessoas: criar pela grade
  const pes = await p.evaluate(async () => { hhMaoTrocar("pessoas"); trocarAba("hhmao"); const id = await PG_ADAPT.hhmao.criar({ nome: "pessoa do teste", funcao: "soldador mig", mat: "99999" }); return hhReg(id)?.dados; });
  ok(pes?.nome === "PESSOA DO TESTE" && pes.tipo === "MOD" && pes.status === "EM CAMPO", "Mão de obra: pessoa nova pela grade");

  // Controle novo em branco + importações das planilhas
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "hh-")), arq = await planilhas(p, pasta);
  await p.evaluate(() => { trocarAba("hhctrl"); hhFecharCtrl(); hhNovoCtrl(); });
  await p.fill("#hhcNome", "Suportes (teste)"); await p.selectOption("#hhcMod", "branco");
  await p.evaluate(() => [...document.querySelectorAll("#dlg .dlg-botoes button")].find(b => b.textContent === "Criar").click()); await p.waitForTimeout(500);
  await importar(p, "Importar Excel", arq.ref);
  const imp = await p.evaluate(() => { const c = hhCtrlAtual(); return { campos: hhCampos(c).length, itens: hhCtrlItens(c.id).length, exec: hhCtrlResumo(c).exec, qtd: c.dados.qtd, peso: c.dados.peso }; });
  ok(imp.campos >= 15 && imp.itens === 2 && imp.exec === 20 && imp.qtd && imp.peso, `controle em branco: campos e itens vindos do Excel (${imp.campos} campos, ${imp.itens} itens, executado ${imp.exec})`);
  await foto(p, "ctrl-importado");
  // Reforços no modelo: importa reconhecendo as colunas
  const refId = await p.evaluate(() => hhDados().ctrls.find(c => c.dados.modelo === "reforcos").id);
  await p.evaluate(id => hhAbrirCtrl(id), refId); await p.waitForTimeout(300);
  const n0 = await p.evaluate(id => hhCtrlItens(id).length, refId);
  await importar(p, "Importar Excel", arq.ref);
  ok((await p.evaluate(id => hhCtrlItens(id).length, refId)) === n0 + 2, "controle de reforços: importação pelos títulos da planilha");
  await p.evaluate(() => { trocarAba("hhmao"); }); await p.waitForTimeout(300);
  await importar(p, "Importar plano de mobilização", arq.mob);
  const mob = await p.evaluate(() => ({ benedito: hhDados().pessoas.find(x => x.dados.nome === "BENEDITO TESTE")?.dados, soldador: hhFuncReg("SOLDADOR MIG")?.dados.previsto }));
  ok(mob.benedito?.funcao === "ENCARREGADO ANDAIME" && mob.benedito.tipo === "MOD" && mob.soldador === 44, "plano de mobilização: pessoas e previsto por função");
  await p.evaluate(() => trocarAba("hhto")); await p.waitForTimeout(300);
  await importar(p, "Importar Excel", arq.to);
  const ti = await p.evaluate(() => { const a = hhDados().ativs.find(x => x.dados.nome === "Reforço teste A"); return a && { hh: a.dados.hh, pct: a.dados.pct, ini: a.dados.inicio }; });
  ok(ti && ti.hh["SOLDADORES"] === 12 && ti.pct === 50 && ti.ini === "2026-12-01", "take off: importação do Excel do Project (funções nas colunas)");
  await foto(p, "to-importado");
  // Exportações (Excel) não podem dar erro
  for (const fn of ["hhExportarMao()", "hhExportarTo()", "hhExportarSem()", "hhExportarHist()", `hhExportarCtrl('${refId}')`]) {
    const [d] = await Promise.all([p.waitForEvent("download", { timeout: 5000 }).catch(() => null), p.evaluate(f => eval(f), fn)]);
    ok(!!d, "exportar " + fn);
  }
  await navegador.close();
  if (erros.length) { console.log("\nFalhas:\n- " + erros.join("\n- ")); process.exit(1); }
  console.log("\nVÉRTICE HH: tudo certo.");
})().catch(e => { console.error(e); process.exit(1); });
