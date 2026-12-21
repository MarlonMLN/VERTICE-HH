/**
 * Teste da programação sob demanda (nucleo/semanas-sob-demanda.js): semanas passadas só baixam quando são selecionadas
 * ou quando uma tela de histórico (Gráficos) abre; a atualização automática não baixa semana que não mudou.
 *
 * Uso:  node testes/web/teste-semanas-sob-demanda.js [pasta-com-bibliotecas]   (mesma pasta do teste-fumaca.js)
 */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");

const raiz = path.resolve(__dirname, "../../frontend/index.html");
const libs = process.argv[2] ? path.resolve(process.argv[2]) : null;

(async () => {
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1500, height: 900 } });
  const erros = [], ok = (cond, txt) => { console.log(`${cond ? "✓" : "✗"} ${txt}`); if (!cond) erros.push(txt); };
  pagina.on("pageerror", e => erros.push(e.message));
  if (libs) {
    const arquivos = fs.readdirSync(libs, { recursive: true }).map(String);
    await pagina.route("**/*", rota => {
      const url = rota.request().url();
      if (url.startsWith("file:")) return rota.continue();
      const achado = arquivos.find(a => path.basename(a) === url.split("?")[0].split("/").pop());
      return achado ? rota.fulfill({ path: path.join(libs, achado), contentType: "application/javascript" }) : rota.fulfill({ status: 404, body: "" });
    });
  }
  await pagina.addInitScript(() => sessionStorage.setItem("vertice_demo", "admin"));
  await pagina.goto("file://" + raiz);
  await pagina.waitForTimeout(2500);

  // Mais 6 semanas passadas no banco de demonstração (cópias da semana anterior) e conta quantas semanas são baixadas.
  const r = await pagina.evaluate(async () => {
    const base = estado.dados.programacoes.slice().sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
    for (let k = 1; k <= 6; k++) {
      const ini = addDias(base.inicio, -7 * k);
      await sb.from("programacoes_campo").upsert({ ...JSON.parse(JSON.stringify(base)), id: ini, inicio: ini, semana: nomeSemana(ini), dados: { ...JSON.parse(JSON.stringify(base.dados)), revisao: "old" + k } });
    }
    window.__baixadas = [];
    const orig = semBaixar; semBaixar = async ids => { window.__baixadas.push(...ids); return orig(ids); };
    await carregar(true);
    const l = estado.dados.programacoes;
    return { total: l.length, parciais: l.filter(semanaParcial).length, baixadas: window.__baixadas.length };
  });
  ok(r.total === 8, `8 semanas no seletor (tem ${r.total})`);
  ok(r.parciais === 6, `6 semanas passadas só com o cabeçalho (tem ${r.parciais})`);
  ok(r.baixadas === 0, `nenhuma semana baixada de novo na atualização (baixou ${r.baixadas})`);

  // Atualização sem mudança no servidor: não baixa nada.
  const r2 = await pagina.evaluate(async () => { window.__baixadas = []; await carregar(true); return window.__baixadas.length; });
  ok(r2 === 0, `atualização automática sem mudança não baixa semanas (baixou ${r2})`);

  // Selecionar uma semana passada: baixa só ela e abre a grade.
  const r3 = await pagina.evaluate(async () => {
    trocarAba("programacao"); trocarSub("semanal");
    const alvo = estado.dados.programacoes.filter(semanaParcial)[2];
    window.__baixadas = [];
    await trocarSemana(alvo.id);
    for (let i = 0; i < 30 && semanaAbertaCarregando(); i++) await new Promise(r => setTimeout(r, 100));
    return { baixadas: window.__baixadas.slice(), alvo: alvo.id, aberta: estado.prog?.id, linhas: estado.prog?.linhas?.length || 0,
      grade: !!document.querySelector("table.prog"), parciais: estado.dados.programacoes.filter(semanaParcial).length };
  });
  ok(r3.baixadas.length === 1 && r3.baixadas[0] === r3.alvo, `selecionar semana passada baixa só ela (${r3.baixadas.join(",")})`);
  ok(r3.aberta === r3.alvo && r3.linhas > 0 && r3.grade, `semana passada abre com as linhas na grade (${r3.linhas} linhas)`);
  ok(r3.parciais === 5, `as outras continuam só com o cabeçalho (${r3.parciais})`);

  // Tela de histórico (Gráficos): baixa todas.
  const r4 = await pagina.evaluate(async () => {
    window.__baixadas = [];
    trocarSub("d_graficos");
    for (let i = 0; i < 30 && !historicoCompleto(); i++) await new Promise(r => setTimeout(r, 100));
    return { baixadas: window.__baixadas.length, completo: historicoCompleto() };
  });
  ok(r4.completo && r4.baixadas === 5, `Gráficos baixam o histórico que falta (${r4.baixadas} semanas)`);

  // Semanas baixadas ficam guardadas no navegador (IndexedDB): numa próxima carga, a mesma revisão não baixa de novo.
  const r5 = await pagina.evaluate(async () => {
    await new Promise(r => setTimeout(r, 300));
    const guardadas = await semIdbLerTudo(semDono());
    SEM.mem.clear(); SEM.idbLido = ""; SEM.historico = false; SEM.pedidas.clear(); window.__baixadas = [];
    await carregar(true);
    return { guardadas: guardadas.length, baixadas: window.__baixadas.length, parciais: estado.dados.programacoes.filter(semanaParcial).length };
  });
  ok(r5.guardadas === 8, `8 semanas guardadas no navegador (${r5.guardadas})`);
  ok(r5.baixadas === 0 && r5.parciais === 0, `com a cópia do navegador nada é baixado de novo (baixou ${r5.baixadas}, parciais ${r5.parciais})`);

  // Trisemanal (21/12/2026): das futuras, só a PRÓXIMA carrega na hora; as outras só quando escolhidas.
  const r6 = await pagina.evaluate(async () => {
    const l0 = estado.dados.programacoes.slice().sort((a, b) => b.inicio.localeCompare(a.inicio)), base = l0.find(p => !semanaParcial(p));
    const vig = segundaDe(hoje()), futuras = [1, 2, 3].map(k => addDias(vig, 7 * k));
    for (const ini of futuras) await sb.from("programacoes_campo").upsert({ ...JSON.parse(JSON.stringify(base)), id: ini, inicio: ini, semana: nomeSemana(ini), dados: { ...JSON.parse(JSON.stringify(base.dados)), revisao: "fut" + ini } });
    SEM.mem.clear(); SEM.idbLido = semDono(); SEM.historico = false; SEM.pedidas.clear(); SEM.cab = null; window.__baixadas = [];
    estado.semana = null; estado.prog = null;
    await carregar(true);
    const parcial = ini => semanaParcial(estado.dados.programacoes.find(p => p.inicio === ini));
    const antes = futuras.map(parcial);
    trocarSub("semanal"); await trocarSemana(futuras[2]);
    for (let i = 0; i < 30 && semanaAbertaCarregando(); i++) await new Promise(r => setTimeout(r, 100));
    return { antes, depois: parcial(futuras[2]), linhas: estado.prog?.linhas?.length || 0 };
  });
  ok(!r6.antes[0], "próxima semana carregada na hora");
  ok(r6.antes[1] && r6.antes[2], `semanas futuras além da próxima ficam só no banco (${r6.antes.join(",")})`);
  ok(!r6.depois && r6.linhas > 0, `escolher uma futura fora da trisemanal busca no banco (${r6.linhas} linhas)`);

  // Carregamento por módulo: na atualização de cada minuto, tabela de outra ferramenta (6WLA) vem do cache.
  const r7 = await pagina.evaluate(async () => {
    const lidas = [], orig = sb.from.bind(sb);
    sb.from = t => { lidas.push(t); return orig(t); };
    await carregar(true);
    sb.from = orig;
    return { wla: lidas.includes("wla_itens"), sup: lidas.includes("sup_itens"), prog: lidas.includes("programacoes_campo"), com: lidas.includes("comentarios") };
  });
  ok(!r7.wla && !r7.sup, "na Programação, 6WLA e Suprimentos não são relidos a cada minuto");
  ok(r7.prog && r7.com, "programação e comentários continuam sendo conferidos a cada minuto");
  const r8 = await pagina.evaluate(() => resumoDesempenho().filter(r => r.tipo === "consulta").length);
  ok(r8 > 5, `monitor de desempenho registrou as consultas (${r8})`);

  // Histórico de edições: a atualização de cada minuto só busca as novas e junta.
  const r9 = await pagina.evaluate(async () => {
    const antes = estado.dados.edicoes.length;
    await sb.from("edicoes_atividade").insert({ atividade_id: "teste-inc", campos: { x: 1 }, usuario_id: "demo-admin", editado_em: new Date().toISOString() });
    await carregar(true); await carregar(true);
    return { antes, depois: estado.dados.edicoes.length, uma: estado.dados.edicoes.filter(e => e.atividade_id === "teste-inc").length, so: resumoDesempenho().some(r => /só as novas/.test(r.nome)) };
  });
  ok(r9.depois === r9.antes + 1 && r9.uma === 1 && r9.so, `edições: só as novas entram, sem repetir (${r9.antes} → ${r9.depois})`);

  await navegador.close();
  if (erros.length) { console.error("\nErros:\n- " + erros.join("\n- ")); process.exit(1); }
  console.log("\nOK: programação sob demanda.");
})();
