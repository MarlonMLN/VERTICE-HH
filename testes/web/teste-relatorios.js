/**
 * Teste de ponta a ponta da Qualidade e da Central de Relatórios (modo demonstração, sem servidor).
 * Confere os fluxos principais (inclusive a Biblioteca da Qualidade com pastas e subpastas), a integração entre os módulos, a exportação (PDF, PPTX, DOCX), a preservação dos
 * dados (lixeira, cópia no navegador, tela antiga do tablet) e a tela de celular (sem rolagem para o lado).
 * Os registros criados aqui existem só na memória da página de teste.
 *
 * Uso:  node testes/web/teste-relatorios.js [pasta-com-bibliotecas]
 *   - precisa do Playwright e do Chromium dele;
 *   - sem internet, passe uma pasta com as bibliotecas das CDNs (supabase.min.js, jspdf, xlsx, jszip.min.js,
 *     index.umd.js do docx, pptxgen.bundle.js…) para servir no lugar delas.
 * Sai com código 1 se alguma conferência falhar ou se aparecer erro de JavaScript.
 */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os");

const raiz = path.resolve(__dirname, "../../frontend/index.html");
const libs = process.argv[2] ? path.resolve(process.argv[2]) : null;
const falhas = [], ok = (cond, nome) => { console.log(`${cond ? "✓" : "✗"} ${nome}`); if (!cond) falhas.push(nome); };

(async () => {
  const navegador = await chromium.launch();
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage(), erros = [];
  p.on("pageerror", e => erros.push(e.message));
  if (libs) {
    const arquivos = fs.readdirSync(libs, { recursive: true }).map(String);
    await p.route("**/*", rota => {
      const url = rota.request().url();
      if (/^(file|data|blob):/.test(url)) return rota.continue();
      const nome = url.split("?")[0].split("/").pop(), achado = arquivos.find(a => path.basename(a) === nome);
      if (achado) return rota.fulfill({ path: path.join(libs, achado), contentType: "application/javascript" });
      return rota.fulfill({ status: 404, body: "" });
    });
  }
  await p.addInitScript(() => { sessionStorage.setItem("vertice_demo", "admin"); window.confirm = () => true; });
  await p.goto("file://" + raiz); await p.waitForTimeout(2500);
  const ev = (f, a) => p.evaluate(f, a), espera = ms => p.waitForTimeout(ms);
  const baixar = async (fn, arg) => { const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 30000 }), ev(fn, arg)]); const f = path.join(os.tmpdir(), "vertice-" + dl.suggestedFilename()); await dl.saveAs(f); return f; };
  // Foto de teste desenhada na hora (não é dado da obra)
  await ev(() => { window.fotoTeste = (cor, txt) => { const c = document.createElement("canvas"); c.width = 800; c.height = 600; const g = c.getContext("2d"); g.fillStyle = cor; g.fillRect(0, 0, 800, 600);
    g.fillStyle = "#fff"; g.font = "60px sans-serif"; g.fillText(txt, 120, 320); return new Promise(r => c.toBlob(b => r(new File([b], txt + ".png", { type: "image/png" })), "image/png")); }; });

  // ---- Qualidade: SIT com fotos e validação
  await ev(async () => { estado.ferramenta = "qualidade"; trocarAba("qlsit"); await new Promise(r => setTimeout(r, 300));
    dialogoQl("sit"); const set = (k, v) => document.getElementById("qf_" + k).value = v;
    set("disciplina", "TUBULAÇÃO"); set("local", "Local de teste"); set("atividade", "Atividade de teste"); set("responsavel", "Pessoa A"); set("abertura", "2026-11-10"); set("prazo", "2026-11-12");
    await qlEnviarAnexos([await fotoTeste("#3a8", "FOTO 1"), await fotoTeste("#a53", "FOTO 2")], "evid"); await salvarQl();
    dialogoQl("sit", qlTipo("sit")[0].id); document.getElementById("qf_status").value = "Aprovada"; await salvarQl();
    window._erroAprovar = document.getElementById("qf_erro").textContent; document.getElementById("dlg").close(); });
  ok(await ev(() => qlTipo("sit").length === 1 && qlTipo("sit")[0].dados.anexos.length === 2), "Qualidade: SIT com 2 fotos");
  ok(!!(await ev(() => window._erroAprovar)), "Qualidade: não aprova SIT sem data de conclusão");
  await ev(async () => { await qlAbrirRncDaSit(qlTipo("sit")[0].id); await new Promise(r => setTimeout(r, 300)); const set = (k, v) => document.getElementById("qf_" + k).value = v;
    set("descricao", "Descrição de teste"); set("responsavel", "Pessoa B"); set("prazo", "2026-12-30"); set("status", "Encerrada"); await salvarQl();
    window._erroEncerrar = document.getElementById("qf_erro").textContent; set("status", "Em tratativa"); await salvarQl(); });
  ok(!!(await ev(() => window._erroEncerrar)) && await ev(() => qlTipo("rnc").length === 1), "Qualidade: RNC não encerra sem requisitos e fica ligada à SIT");

  // ---- Biblioteca da Qualidade: pastas fixas, subpastas, anexos, versões, mover e lixeira
  await ev(async () => { estado.ferramenta = "qualidade"; trocarAba("qlbib"); await new Promise(r => setTimeout(r, 200));
    window.pdfTeste = nome => new File(["%PDF-1.4\n% arquivo de teste\n"], nome, { type: "application/pdf" }); });
  ok(await ev(() => ["SIT", "RNC", "Relatórios"].every(n => [...document.querySelectorAll(".qb-lado .nf-pasta span")].some(s => s.textContent === n))), "Biblioteca da Qualidade: pastas SIT, RNC e Relatórios");
  const novaPasta = (nome, pai) => ev(async ([nome, pai]) => { dialogoQbPasta(null, pai); document.getElementById("qbp_nome").value = nome; await qbSalvarPasta(null);
    const e = document.getElementById("qbp_erro")?.textContent || ""; if (document.getElementById("dlg").open) document.getElementById("dlg").close(); return e; }, [nome, pai]);
  await novaPasta("Subpasta A", "sit");
  const idA = await ev(() => qbFilhas("sit")[0]?.id);
  await novaPasta("Subpasta B", idA);
  const idB = await ev(id => qbFilhas(id)[0]?.id, idA);
  ok(!!idA && !!idB && await ev(([a, b]) => qbTexto(b) === "SIT › Subpasta A › Subpasta B", [idA, idB]), "Biblioteca da Qualidade: subpasta dentro de subpasta");
  ok(!!(await novaPasta("subpasta a", "sit")), "Biblioteca da Qualidade: não repete nome de pasta no mesmo lugar");
  await ev(async b => { dialogoQbDoc(null, pdfTeste("Procedimento de teste.pdf"), b); await qbSalvarDoc(null); }, idB);
  await ev(async () => { dialogoQbVarios([pdfTeste("Arquivo 1.pdf"), pdfTeste("Arquivo 2.pdf"), new File(["x"], "fora.exe")], "rnc"); await qbSalvarVarios(); });
  ok(await ev(b => qbDocsEm(new Set([b])).length === 1 && qbDocsEm(new Set(["rnc"])).map(d => d.dados.codigo).sort().join() === "QLD-002,QLD-003", idB), "Biblioteca da Qualidade: anexar em subpasta e vários de uma vez");
  await ev(async b => { qbAbrir(b); await new Promise(r => setTimeout(r, 100)); await qbSalvarVersao(qbDocsEm(new Set([b]))[0].id, pdfTeste("Procedimento rev1.pdf"), "Revisão de teste"); }, idB);
  ok(await ev(b => { const d = qbDocsEm(new Set([b]))[0]; return d.dados.atual === 2 && d.dados.versoes.length === 2; }, idB), "Biblioteca da Qualidade: nova versão guarda a anterior");
  ok(await ev(a => { qbAbrir(a); return !!document.querySelector(".qb-lin-pasta") && document.querySelector(".qb-cam").textContent.includes("Subpasta A"); }, idA), "Biblioteca da Qualidade: tela da subpasta com a pasta de dentro");
  ok(await ev(async ([a, b]) => { dialogoQbPasta(a); document.getElementById("qbp_pai").innerHTML += `<option value="${b}">x</option>`; document.getElementById("qbp_pai").value = b; await qbSalvarPasta(a);
    const e = document.getElementById("qbp_erro").textContent; document.getElementById("dlg").close(); return !!e && qlReg(a).dados.pai === "sit"; }, [idA, idB]), "Biblioteca da Qualidade: pasta não entra nela mesma");
  await ev(async a => { const d = qbDocsEm(new Set(["rnc"]))[0]; await qbMoverDoc(d.id, "rel"); }, idA);
  ok(await ev(() => qbDocsEm(new Set(["rel"])).length === 1 && qbDocsEm(new Set(["rnc"])).length === 1), "Biblioteca da Qualidade: mover documento de pasta");
  await ev(async a => { await qbPastaParaLixeira(a); }, idA);
  ok(await ev(a => !qbAtiva(a) && qbLixeira().length === 1 && qbDocsEm(qbDescendentes("sit")).length === 0, idA), "Biblioteca da Qualidade: pasta vai para a lixeira com o que tem dentro");
  await ev(async a => { await qbRestaurar(a); }, idA);
  ok(await ev(([a, b]) => qbAtiva(a) && qbAtiva(b) && qbDocsEm(new Set([b])).length === 1 && !qbLixeira().length, [idA, idB]), "Biblioteca da Qualidade: pasta restaurada com subpastas e documentos");

  // ---- Central de Relatórios: novo relatório com cada fonte de dados
  await ev(async () => { estado.ferramenta = "relatorios"; trocarAba("rlcentral"); await rlCarregar(true); });
  const fontes = await ev(() => rlFontesDados().map(f => f.k));
  ok(["programacao", "ql-resumo", "qualidade"].every(k => fontes.includes(k)), "Relatórios: todas as fontes de dados para o administrador");
  for (const k of fontes) {
    const r = await ev(async k => { if (estado.rlEd) await rlEdFechar(); dialogoRlNovo(k); document.getElementById("rln_tit").value = "Teste " + k; document.getElementById("rln_org").value = k;
      const q = document.getElementById("rln_qlq"); if (q) q.value = "todos"; await rlCriar(); return estado.rlEd ? estado.rlEd.d.laminas.length : document.getElementById("rln_erro")?.textContent; }, k);
    ok(typeof r === "number" && r >= 2, `Relatórios: criado a partir de "${k}" (${r} lâminas)`);
  }
  // Fotos da SIT copiadas para o relatório
  ok(await ev(() => rlTipo("relatorio").find(x => x.dados.titulo === "Teste qualidade")?.dados.laminas.some(L => L.elementos.filter(e => e.t === "imagem" && e.arquivo).length === 2)), "Relatórios: lâmina da SIT com as 2 fotos");

  // ---- Editor
  await ev(async () => { if (estado.rlEd) await rlEdFechar(); dialogoRlNovo(); document.getElementById("rln_tit").value = "Relatório do editor"; await rlCriar(); });
  ok(await ev(() => !!document.getElementById("rlEd") && !!document.querySelector("#rlLams .rl-th") && !!document.querySelector("#rlFolha")), "Editor: miniaturas e lâmina na tela");
  await ev(async () => { RL_LAYOUTS.forEach(([k]) => rlEdNovaLamina(k)); rlEdIr(4); await rlEdInserirFotos([await fotoTeste("#246", "FOTO A")]); });
  ok(await ev(() => rlEdLam().elementos.some(e => e.t === "imagem" && e.arquivo)), "Editor: foto entra na caixa de foto");
  await ev(() => { const t = rlEdLam().elementos.find(e => e.t === "texto"); rlEdEditarTexto(t.id); const dom = document.querySelector(`#rlFolha .rl-el[data-el="${t.id}"] .rl-tx`); dom.innerText = "Linha 1\nLinha 2"; dom.blur(); });
  ok(await ev(() => rlEdLam().elementos.find(e => e.t === "texto").texto === "Linha 1\nLinha 2"), "Editor: texto editado na lâmina");
  await ev(() => { const L = estado.rlEd.d.laminas.find(L => L.elementos.some(e => e.t === "grafico")); rlEdIr(estado.rlEd.d.laminas.indexOf(L)); rlEdColarGrafico(L.elementos.find(e => e.t === "grafico").id, "A\t10\nB\t20,5"); });
  ok(await ev(() => rlEdLam().elementos.find(e => e.t === "grafico").dados[1].val === 20.5), "Editor: gráfico colado do Excel (vírgula decimal)");
  // mover com o mouse e desfazer
  const caixa = await p.locator("#rlFolha .rl-grafico").boundingBox(), antes = await ev(() => rlEdLam().elementos.find(e => e.t === "grafico").x);
  await p.mouse.move(caixa.x + 40, caixa.y + 40); await p.mouse.down(); await p.mouse.move(caixa.x + 90, caixa.y + 60, { steps: 5 }); await p.mouse.up();
  const depois = await ev(() => rlEdLam().elementos.find(e => e.t === "grafico").x); await ev(() => rlEdDesfazer());
  ok(depois > antes && await ev(() => rlEdLam().elementos.find(e => e.t === "grafico").x) === antes, "Editor: arrastar e desfazer");
  await ev(() => { const n = estado.rlEd.d.laminas.length; rlEdOcultar(1); rlEdDupLam(2); rlEdMoverLam(3, 0); window._nLam = [n, estado.rlEd.d.laminas.length, rlVisiveis(estado.rlEd.d).length]; });
  const [n0, n1, nv] = await ev(() => window._nLam); ok(n1 === n0 + 1 && nv === n1 - 1, "Editor: ocultar, duplicar e mover lâminas");
  await ev(() => rlEdOrient("p")); ok(await ev(() => estado.rlEd.d.orient === "p"), "Editor: troca para retrato");
  // Dados da obra dentro do editor
  await ev(async () => { rlEdDadosObra(); document.querySelector("input[name=rlfd][value=ql-resumo]").checked = true; await rlEdInserirDados(); });
  ok(await ev(() => estado.rlEd.d.laminas.some(L => L.elementos.some(e => e.t === "texto" && e.texto === "Qualidade: SITs e RNCs"))), "Editor: dados da Qualidade inseridos");
  await ev(() => rlEdSalvar(true)); await espera(200);
  ok(await ev(() => !estado.rlEd.sujo && rlReg(estado.rlEd.id).dados.laminas.length === estado.rlEd.d.laminas.length), "Editor: relatório salvo");
  // Apresentação
  await ev(() => rlApresentar(null, 0)); await espera(300); await p.keyboard.press("ArrowRight"); await espera(100);
  ok(await ev(() => document.getElementById("rlShowN")?.textContent.startsWith("2 /")), "Apresentação: seta avança");
  await p.keyboard.press("Escape"); await espera(200); ok(await ev(() => !document.getElementById("rlShow")), "Apresentação: Esc sai");
  // Exportação nas duas orientações
  for (const o of ["p", "l"]) {
    await ev(o => rlEdOrient(o), o);
    for (const f of ["pdf", "pptx", "docx"]) {
      const arq = await baixar(f => rlExportar(null, f), f), b = fs.readFileSync(arq);
      ok(f === "pdf" ? b.slice(0, 5).toString() === "%PDF-" : b.slice(0, 2).toString() === "PK", `Exportação ${f.toUpperCase()} (${o === "p" ? "retrato" : "paisagem"}, ${Math.round(b.length / 1024)} KB)`);
    }
  }
  // Modelo da empresa importado de um DOCX exportado (logotipo e cabeçalho)
  await ev(async () => { await rlEdFechar(); trocarAba("rlmodelos"); dialogoRlModelo(); Object.assign(estado.rlModEd, { nome: "Modelo de teste", primaria: "#7A1F2B" }, await rlLogoPng(await fotoTeste("#7A1F2B", "LOGO")));
    await rlSalvarModelo(null); const r = rlTipo("relatorio").find(x => x.dados.titulo === "Relatório do editor"); rlAbrir(r.id); rlEdMudar(d => d.modeloId = rlTipo("modelo")[0].id, "lMp"); });
  const docx = await baixar(() => rlExportar(null, "docx"));
  const lido = await ev(async b64 => { const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return rlLerModelo(new File([bin], "m.docx"), "docx"); }, fs.readFileSync(docx).toString("base64"));
  ok(!!lido.logo && lido.cabecalho === "Relatório do editor", "Modelos: importar DOCX lê logotipo e cabeçalho");

  // ---- Preservação dos dados
  await ev(async () => { await rlEdFechar(); const r = rlTipo("relatorio").find(x => x.dados.titulo === "Relatório do editor"); await rlParaLixeira(r.id); });
  ok(await ev(() => rlItens().some(x => x.dados.titulo === "Relatório do editor" && x.excluido_em)), "Lixeira: relatório continua guardado");
  await ev(async () => { const r = rlItens().find(x => x.dados.titulo === "Relatório do editor"); await rlRestaurar(r.id); });
  ok(await ev(() => rlTipo("relatorio").some(x => x.dados.titulo === "Relatório do editor")), "Lixeira: relatório restaurado");
  await ev(() => { const r = rlTipo("relatorio")[0], d = JSON.parse(JSON.stringify(r.dados)); d.titulo = "Recuperado do navegador";
    localStorage.setItem(RL_BKP(r.id), JSON.stringify({ em: Date.now() + 60000, d })); rlAbrir(r.id); });
  ok(await ev(() => estado.rlEd.d.titulo === "Recuperado do navegador"), "Cópia do navegador recuperada ao reabrir");
  await ev(async () => { await rlEdFechar(); trocarAba("relatorios"); }); await espera(300);
  ok(await ev(() => estado.aba === "relatorios" && !!document.getElementById("conteudo").textContent.trim()), "Fotográficos do tablet continuam na Central");

  // ---- Celular: nenhuma tela rola para o lado
  await p.setViewportSize({ width: 390, height: 844 });
  for (const [ferr, aba] of [["relatorios", "rlcentral"], ["relatorios", "rlmodelos"], ["qualidade", "qlsit"], ["qualidade", "qlrnc"], ["qualidade", "qlbib"]]) {
    await ev(([f, a]) => { estado.ferramenta = f; trocarAba(a); }, [ferr, aba]); await espera(300);
    ok(await ev(() => document.scrollingElement.scrollWidth <= window.innerWidth + 1), `Celular: ${aba} sem rolagem lateral`);
  }
  await ev(() => { estado.ferramenta = "relatorios"; trocarAba("rlcentral"); rlAbrir(rlTipo("relatorio")[0].id); }); await espera(400);
  ok(await ev(() => document.scrollingElement.scrollWidth <= window.innerWidth + 1), "Celular: editor de lâminas sem rolagem lateral");

  ok(!erros.length, "sem erros de JavaScript" + (erros.length ? ": " + erros.join(" | ") : ""));
  await navegador.close();
  console.log(falhas.length ? `\nFALHOU: ${falhas.length} conferência(s).` : "\nOK: todas as conferências passaram.");
  process.exit(falhas.length ? 1 : 0);
})();
