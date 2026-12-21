/**
 * Autorização "Editar a própria programação" (caixinha por conta): o técnico marcado corrige descrição e PROG. das
 * atividades da disciplina dele também na semana vigente. Semanas passadas e exclusão continuam travadas.
 * Uso:  node testes/web/teste-editor-prog.js [pasta-com-bibliotecas]   (mesma pasta do teste-fumaca.js)
 */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const raiz = path.resolve(__dirname, "../../frontend/index.html");
const libs = process.argv[2] ? path.resolve(process.argv[2]) : null;

(async () => {
  const navegador = await chromium.launch(), erros = [];
  const ok = (cond, txt) => { console.log(`${cond ? "✓" : "✗"} ${txt}`); if (!cond) erros.push(txt); };
  const abrir = async papel => {
    const pagina = await (await navegador.newContext({ viewport: { width: 1500, height: 900 } })).newPage();
    pagina.on("pageerror", e => erros.push(e.message));
    if (libs) {
      const arquivos = fs.readdirSync(libs, { recursive: true }).map(String);
      await pagina.route("**/*", rota => {
        const url = rota.request().url(); if (url.startsWith("file:")) return rota.continue();
        const achado = arquivos.find(a => path.basename(a) === url.split("?")[0].split("/").pop());
        return achado ? rota.fulfill({ path: path.join(libs, achado), contentType: "application/javascript" }) : rota.fulfill({ status: 404, body: "" });
      });
    }
    await pagina.addInitScript(p => sessionStorage.setItem("vertice_demo", p), papel);
    await pagina.goto("file://" + raiz); await pagina.waitForTimeout(2000);
    return pagina;
  };

  // ---- Administrador: a caixinha na conta
  const adm = await abrir("admin");
  const c = await adm.evaluate(async () => {
    const abre = async () => { dialogoEditarConta("demo-tecnico"); await new Promise(r => setTimeout(r, 200)); };
    const salva = async () => { [...document.querySelectorAll("#dlg button")].find(b => b.textContent.trim() === "Salvar").click(); await new Promise(r => setTimeout(r, 700)); };
    const p = () => estado.dados.perfis.find(x => x.id === "demo-tecnico"), o = {};
    await abre(); o.antes = document.getElementById("eEdProg").checked; document.getElementById("eEdProg").checked = true; await salva();
    o.gravou = extraConta(p(), "editar_prog") && !extraConta(p(), "apresentador");
    await abre(); o.depois = document.getElementById("eEdProg").checked; o.apres = document.getElementById("eApres").checked;
    document.getElementById("eEdProg").checked = false; await salva();
    o.tirou = !extraConta(p(), "editar_prog");
    return o;
  });
  ok(c.antes === false && c.gravou && c.depois && !c.apres, "Editar conta: caixinha grava, reabre marcada e não mexe no Apresentador");
  ok(c.tirou, "Editar conta: desmarcar volta ao normal");

  // ---- Técnico da Elétrica na semana vigente
  const tec = await abrir("tecnico");
  const estadoDe = v => tec.evaluate(async v => {
    await sb.from("permissoes").upsert({ id: "conta:demo-tecnico", niveis: {}, extras: v ? { editar_prog: true } : {} });
    await carregar(true); trocarAba("programacao"); trocarSub("semanal"); await new Promise(r => setTimeout(r, 500));
    estado.prog.inicio = semanaVigente(); desenhar(); await new Promise(r => setTimeout(r, 300));
    const L = estado.prog.linhas, m = L.findIndex(l => l.t === "a" && l.disciplina === "Elétrica");
    const prog = document.getElementById(`d${m}_0`);
    dialogoAtividade(m); await new Promise(r => setTimeout(r, 200));
    const fs = document.querySelector("#dlg fieldset"), r = { prog: !!prog && !prog.disabled, dlg: !!fs && !fs.disabled,
      tirar: [...document.querySelectorAll("#dlg button")].some(b => /Tirar/.test(b.textContent)) };
    if (r.dlg) { document.getElementById("fAtv").value = "DESCRIÇÃO CORRIGIDA"; [...document.querySelectorAll("#dlg button")].find(b => b.textContent.trim() === "Salvar").click(); await new Promise(r => setTimeout(r, 300)); }
    else [...document.querySelectorAll("#dlg button")].find(b => /Cancelar|Salvar/.test(b.textContent))?.click();
    r.desc = L[m].atividade;
    const n = L.length; removerLinha(m); r.naoExcluiu = estado.prog.linhas.length === n;
    r.passada = semanaTravadaEdicao(addDias(semanaVigente(), -7)); r.futura = semanaTravadaEdicao(addDias(semanaVigente(), 7));
    return r;
  }, v);
  let r = await estadoDe(false);
  ok(!r.prog && !r.dlg && r.desc !== "DESCRIÇÃO CORRIGIDA", "técnico comum: semana vigente travada (PROG. e descrição)");
  r = await estadoDe(true);
  ok(r.prog && r.dlg && r.desc === "DESCRIÇÃO CORRIGIDA", "técnico autorizado: edita PROG. e descrição na semana vigente");
  ok(!r.tirar && r.naoExcluiu, "técnico autorizado continua sem excluir atividades");
  ok(r.passada && !r.futura, "semana passada continua travada; futura livre");

  await navegador.close();
  if (erros.length) { console.error("\nErros:\n- " + erros.join("\n- ")); process.exit(1); }
  console.log("\nOK: editar a própria programação.");
})();
