/**
 * Aproveitamento TOTAL da tela (REGRA FORTE do MARLON, 17 e 18/12/2026): abre o sistema em modo demonstração (administrador,
 * estilo P6), passa por TODAS as ferramentas, telas e abas e falha se alguma deixar faixa vazia embaixo (>30 px) ou fizer
 * a página rolar.
 * Uso: node testes/web/teste-tela-toda.js <pasta-com-bibliotecas>   (W=1366 H=768 para outro tamanho de janela)
 */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const raiz = path.resolve(__dirname, "../../frontend/index.html");
const libs = path.resolve(process.argv[2] || "libs"), W = +(process.env.W||1600), H = +(process.env.H||900), SHOT = process.env.SHOT;
(async () => {
  const nav = await chromium.launch();
  const p = await nav.newPage({ viewport: { width: W, height: H } });
  const erros = [], falhas = []; p.on("pageerror", e => erros.push(e.message));
  const arqs = fs.readdirSync(libs);
  await p.route("**/*", r => { const u = r.request().url(); if (u.startsWith("file:")) return r.continue();
    const n = u.split("?")[0].split("/").pop(); if (arqs.includes(n)) return r.fulfill({ path: path.join(libs, n), contentType: "application/javascript" });
    return r.fulfill({ status: 404, body: "" }); });
  await p.addInitScript(() => { sessionStorage.setItem("vertice_demo", "admin"); if (window.__h) localStorage.setItem("vertice_p6_det_h", window.__h); });
  await p.goto("file://" + raiz); await p.waitForTimeout(2500);
  const ferrs = await p.evaluate(() => [...FERRAMENTAS.filter(f => !ehBreve(f) && podeFerramenta(f.k)).map(f => [f.k, f.telas]), ["config", FERR_CONFIG.telas]]);
  const medir = async (rot) => {
    await p.waitForTimeout(500);
    const m = await p.evaluate(() => {
      const c = document.getElementById("conteudo"), H = innerHeight, cr = c.getBoundingClientRect(), cs = getComputedStyle(c);
      const filhos = [...c.children].filter(e => e.offsetParent && !["fixed","absolute"].includes(getComputedStyle(e).position));
      const fundo = Math.max(0, ...filhos.map(e => e.getBoundingClientRect().bottom));
      return { sobra: Math.round(Math.max(H - 24 - cr.bottom, cr.bottom - parseFloat(cs.paddingBottom) - fundo)), rola: document.scrollingElement.scrollHeight - H };
    });
    const flag = (m.sobra > 30 ? " ←VAZIO" : "") + (m.rola > 2 ? " ←ROLA" : "");
    console.log(`${rot.padEnd(45)} sobra=${m.sobra} rola=${m.rola}${flag}`);
    if (flag) falhas.push(rot + flag);
    if (SHOT && flag) await p.screenshot({ path: `/tmp/aud/${rot.replace(/[^\w]+/g, "_")}.png` });
  };
  for (const [k, telas] of ferrs) {
    for (const t of telas) {
      await p.evaluate(([k, t]) => { abrirFerramenta(k); trocarAba(t); }, [k, t]);
      await p.waitForTimeout(400);
      await medir(`${k}/${t}`);
      const abas = await p.evaluate(() => [...document.querySelectorAll("#abasTopo button, #conteudo .abas-pagina button")].map((b, i) => [i, b.textContent.trim()]));
      for (const [i, nome] of abas.slice(1)) {
        try { await p.evaluate(([k,t,i]) => { const bs = [...document.querySelectorAll("#abasTopo button, #conteudo .abas-pagina button")]; bs[i]?.click(); }, [k,t,i]);
          await medir(`${k}/${t}/${nome.slice(0,25)}`); } catch (e) { console.log("erro", e.message); }
        await p.evaluate(([k, t]) => { abrirFerramenta(k); trocarAba(t); }, [k, t]); await p.waitForTimeout(200);
      }
    }
  }
  if (erros.length) console.log("ERROS JS:", [...new Set(erros)].slice(0,10));
  await nav.close();
  if (falhas.length || erros.length) { console.error("\nTelas sem aproveitamento total:\n- " + falhas.join("\n- ")); process.exit(1); }
  console.log("\nOK: todas as telas ocupam a janela inteira, sem faixa vazia e sem a página rolar.");
})();
