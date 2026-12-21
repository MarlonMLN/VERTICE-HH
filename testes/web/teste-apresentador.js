/**
 * Conta apresentadora (caixinha "Apresentador"): vê a programação de todas as disciplinas e só altera a dela.
 * Uso:  node testes/web/teste-apresentador.js [pasta-com-bibliotecas]   (mesma pasta do teste-fumaca.js)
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
  const marcar = (pg, id, v, disc) => pg.evaluate(async ([id, v, disc]) => {
    await sb.from("permissoes").upsert({ id: "conta:" + id, niveis: {}, extras: v ? { apresentador: true } : {} });
    if (disc) estado.perfil.disciplina = disc;
    await carregar(true); trocarAba("programacao"); trocarSub("semanal"); await new Promise(r => setTimeout(r, 500));
  }, [id, v, disc]);
  const retrato = pg => pg.evaluate(() => {
    const L = estado.prog.linhas, vis = new Set([...document.querySelectorAll("tr.atv[data-i]")].map(t => Number(t.dataset.i)));
    const livre = i => { const x = document.getElementById(`r${i}_0`); return !!x && !x.disabled; };
    return L.map((l, i) => ({ i, t: l.t, disc: l.disciplina, vis: vis.has(i), real: livre(i), pend: !!document.querySelector(`tr.atv[data-i="${i}"] .et-mais`),
      acoes: !!document.querySelector(`tr.atv[data-i="${i}"] .acoes-linha`) })).filter(x => x.t === "a");
  });

  // ---- Administrador: a caixinha na conta
  const adm = await abrir("admin");
  const c = await adm.evaluate(async () => {
    const abre = async () => { dialogoEditarConta("demo-tecnico"); await new Promise(r => setTimeout(r, 200)); };
    const salva = async () => { [...document.querySelectorAll("#dlg button")].find(b => b.textContent.trim() === "Salvar").click(); await new Promise(r => setTimeout(r, 700)); };
    const p = () => estado.dados.perfis.find(x => x.id === "demo-tecnico"), o = {};
    await abre(); o.antes = document.getElementById("eApres").checked; document.getElementById("eApres").checked = true; await salva();
    o.gravou = permLinha("conta:demo-tecnico")?.extras?.apresentador === true && extraConta(p(), "apresentador");
    await abre(); o.depois = document.getElementById("eApres").checked; document.getElementById("eApres").checked = false; await salva();
    o.tirou = !extraConta(p(), "apresentador") && !permLinha("conta:demo-tecnico");
    dialogoCriarConta(); await new Promise(r => setTimeout(r, 200));
    const põe = (id, v) => { document.getElementById(id).value = v; };
    põe("cNome", "Nova"); põe("cEmail", "nova@x.com"); põe("cSenha", "123456"); document.getElementById("cApres").checked = true;
    [...document.querySelectorAll("#dlg button")].find(b => b.textContent.trim() === "Criar conta").click(); await new Promise(r => setTimeout(r, 900));
    o.criada = extraConta(estado.dados.perfis.find(x => x.email === "nova@x.com"), "apresentador");
    return o;
  });
  ok(c.antes === false && c.gravou && c.depois, "Editar conta: marcar a caixinha grava e continua marcada ao reabrir");
  ok(c.tirou, "Editar conta: desmarcar volta ao normal");
  ok(c.criada, "Criar conta já como apresentador");

  // ---- Técnico da Elétrica
  const tec = await abrir("tecnico");
  await marcar(tec, "demo-tecnico", false);
  let r = await retrato(tec);
  ok(r.filter(x => x.vis).length > 0 && r.every(x => x.vis === (x.disc === "Elétrica")), "técnico comum continua vendo só a Elétrica");
  await marcar(tec, "demo-tecnico", true);
  r = await retrato(tec);
  const outras = r.filter(x => x.disc !== "Elétrica"), dele = r.filter(x => x.disc === "Elétrica");
  ok(r.every(x => x.vis) && outras.length > 0, `apresentador vê todas as atividades (${r.length}, ${outras.length} de outras disciplinas)`);
  ok(outras.every(x => !x.real && !x.pend && !x.acoes), "outras disciplinas: sem campo de avanço, sem pendência e sem ações");
  ok(dele.length > 0 && dele.every(x => x.real && x.pend), "Elétrica: avanço e pendência liberados");
  const g = await tec.evaluate(async ([o, m]) => {
    const L = estado.prog.linhas, foto = i => JSON.stringify([L[i].prog, L[i].real, L[i].pend_dias, L[i].pendencia, L[i].edt]), antes = foto(o), el = v => ({ value: v });
    mudarReal(o, 0, el("999")); mudarProg(o, 0, el("999")); gravarPendDia(L[o], 0, { t: "x" }); mudarCampo(o, "edt", "X"); const n = L.length; removerLinha(o);
    const q = { igual: foto(o) === antes && estado.prog.linhas.length === n, sujo: !!estado.prog.sujo, assist: atividadesComCodigo(estado.prog).every(a => a.l.disciplina === "Elétrica") };
    mudarReal(m, 0, el("12")); await gravarSemana();
    const { data } = await sb.from("programacoes_campo").select("*").eq("id", estado.prog.id).maybeSingle(), ls = data.dados.linhas;
    q.salvou = ls.find(l => l.id === L[m].id).real[0] === 12; q.outra = ls.find(l => l.id === L[o].id).por_id !== meuId();
    return q;
  }, [outras[0].i, dele[0].i]);
  ok(g.igual && !g.sujo, "chamar a edição direto numa linha de outra disciplina não muda nada");
  ok(g.assist, "assistente de pendências só oferece as atividades da Elétrica");
  ok(g.salvou && g.outra, "avanço da Elétrica é salvo; a linha de outra disciplina não recebe o nome dele");
  const mt = await tec.evaluate(async () => {
    trocarAba("materiais"); await new Promise(r => setTimeout(r, 500));
    const i = estado.dados.matProg, o = i.find(x => x.dados.disciplina !== "Elétrica"), m = i.find(x => x.dados.disciplina === "Elétrica");
    const n = matCopia(o); n.dados.obs = "hack"; const a = await matGravar(n), b = await matGravar((() => { const z = matCopia(m); z.dados.obs = "ok"; return z; })());
    const clica = r => !!document.querySelector(`tr[data-id="${r.id}"] .mt-dia.clica`);
    return { a, b, obs: matAchar(o.id).dados.obs, co: clica(o), cm: clica(m) };
  });
  ok(mt.a === false && mt.b === true && mt.obs !== "hack" && !mt.co && mt.cm, "Prog. de materiais: só altera os itens da disciplina dele");
  if (process.env.FOTO) { await tec.evaluate(() => { trocarAba("programacao"); trocarSub("semanal"); }); await tec.waitForTimeout(700); await tec.screenshot({ path: process.env.FOTO + "/semanal.png" });
    await adm.evaluate(() => dialogoEditarConta("demo-tecnico")); await adm.waitForTimeout(400); await adm.evaluate(() => { document.getElementById("eApres").checked = true; document.getElementById("eApres").scrollIntoView({ block: "center" }); }); await adm.screenshot({ path: process.env.FOTO + "/conta.png" }); }

  // ---- Produção: já via tudo e lançava em tudo; apresentadora, só na disciplina dela
  const pro = await abrir("producao");
  await marcar(pro, "demo-producao", false);
  r = await retrato(pro); ok(r.every(x => x.vis && x.real), "Produção comum continua lançando em todas");
  await marcar(pro, "demo-producao", true, "Tubulação");
  await pro.evaluate(async () => { estado.perfil.disciplina = "Tubulação"; desenhar(); });
  r = await retrato(pro); ok(r.every(x => x.vis && x.real === (x.disc === "Tubulação")), "Produção apresentadora vê tudo e só lança na Tubulação");

  await navegador.close();
  if (erros.length) { console.error("\nErros:\n- " + erros.join("\n- ")); process.exit(1); }
  console.log("\nOK: conta apresentadora.");
})();
