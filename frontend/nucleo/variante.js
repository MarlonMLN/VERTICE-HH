// ------------------------------------------------------------------ VÉRTICE HH (pedido do MARLON, 21/12/2026)
/**
 * "Clone do VÉRTICE voltado a HH": o mesmo sistema (tema, layout e ícones iguais), só com a cor padrão um pouco mais
 * clara e com a ferramenta HH (mão de obra, histograma por função, take off com valores, programação e controles
 * genéricos) no começo do Início.
 *
 * Este é um sistema separado (repositório Vertice_HH, site e banco próprios), copiado do VÉRTICE.
 *
 * Este arquivo roda antes de todos os outros (index.html): os outros usam VARIANTE_HH, COR_MARCA e MARCA_SUFIXO.
 * A cor de todo o CSS vem da variável --marca (nucleo/estilos.css); aqui só fica a cor para o que o JS desenha
 * (logotipo, PDFs, gráficos em canvas).
 */
// No repositório Vertice_HH o sistema é sempre o VÉRTICE HH (sistema separado do VÉRTICE, pedido do MARLON 21/12/2026).
const VARIANTE_HH = true;
/** Cor padrão da marca: #0B1033 no VÉRTICE, #192575 (um pouco mais clara) no VÉRTICE HH. Igual à --marca do CSS. */
const COR_MARCA = VARIANTE_HH ? "#192575" : "#0B1033";
/** Texto que vai depois de "VÉRTICE" nos lugares em que o nome aparece (topo, menu, entrada, rodapé). */
const MARCA_SUFIXO = VARIANTE_HH ? " HH" : "";
if (VARIANTE_HH) {
  document.documentElement.setAttribute("data-variante", "hh");
  document.title = document.title.replace(/VÉRTICE/, "VÉRTICE HH");
  const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute("content", COR_MARCA);
}
