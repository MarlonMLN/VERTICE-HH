/**
 * Teste de fumaça do sistema web (frontend/): abre em modo demonstração (dados de exemplo, sem servidor),
 * passa por todas as abas do menu e falha se aparecer qualquer erro de JavaScript.
 *
 * Uso:  node testes/web/teste-fumaca.js [pasta-com-bibliotecas]
 *   - precisa do Playwright (npm i -D playwright) e do Chromium dele;
 *   - sem internet, passe uma pasta com as bibliotecas (supabase.min.js, xlsx.bundle.js, jspdf...) para servir no lugar das CDNs.
 */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");

const raiz = path.resolve(__dirname, "../../frontend/index.html");
const libs = process.argv[2] ? path.resolve(process.argv[2]) : null;

(async () => {
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1500, height: 900 } });
  const erros = [];
  pagina.on("pageerror", e => erros.push(e.message));
  if (libs) {
    // Serve as bibliotecas da pasta local; qualquer outro endereço externo responde vazio.
    const arquivos = fs.readdirSync(libs, { recursive: true }).map(String);
    await pagina.route("**/*", rota => {
      const url = rota.request().url();
      if (url.startsWith("file:")) return rota.continue();
      const nome = url.split("?")[0].split("/").pop();
      const achado = arquivos.find(a => path.basename(a) === nome);
      if (achado) return rota.fulfill({ path: path.join(libs, achado), contentType: "application/javascript" });
      return rota.fulfill({ status: 404, body: "" });
    });
  }
  await pagina.addInitScript(() => sessionStorage.setItem("vertice_demo", "admin"));
  await pagina.goto("file://" + raiz);
  await pagina.waitForTimeout(2500);
  // Início (tela de entrada do sistema) e depois todas as telas de todas as ferramentas.
  const inicio = await pagina.evaluate(() => estado.ferramenta === "inicio" && !!document.querySelector(".ini-zz") && !!document.querySelector("#lateral .lat-grupo"));
  console.log(`${inicio ? "✓" : "✗"} início`); if (!inicio) erros.push("o sistema não abriu no Início");
  const abas = await pagina.evaluate(() => MENU.map(x => x[0]));
  for (const aba of abas) {
    await pagina.evaluate(a => trocarAba(a), aba);
    await pagina.waitForTimeout(700);
    const vazio = await pagina.evaluate(() => !document.querySelector("#app")?.textContent.trim());
    console.log(`${vazio ? "✗" : "✓"} ${aba}`);
    if (vazio) erros.push(`aba ${aba} ficou em branco`);
  }
  await navegador.close();
  if (erros.length) { console.error("\nErros:\n- " + erros.join("\n- ")); process.exit(1); }
  console.log(`\nOK: ${abas.length} abas sem erro.`);
})();
