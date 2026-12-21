// ------------------------------------------------------------------ Marcar projeto pela Programação (pedido do MARLON, 21/11/2026)
// Clicar no código da coluna DESENHO (Semanal) ou do projeto (Tabela) abre o PDF do projeto no mesmo visor de marcação
// da Medição: caneta, marca-texto, formas, balões de comentário com seta, texto e cota.
// O PDF vem de Projetos (revisão mais nova; o que o tablet enviou ou o que foi enviado pelo web). As marcações ficam na
// tabela projeto_marcas (backend/supabase/projeto-marcas.sql), uma linha por conta dona + código + revisão, em
// coordenadas da folha (pontos do PDF), sem mexer no arquivo. Desenho que não está em Projetos mostra um aviso claro.

/** Código comparável: só letras e números, em maiúsculas (DF-EB-1000KN-M-88148-E-500203 = df eb 1000kn…). */
const chaveDesenho = t => normDisc(t).replace(/[^A-Z0-9]/g, "");
const pjmId = (dono, cod, rev) => [dono || "-", String(cod || "").toUpperCase(), String(rev ?? "0")].join("|");

/** Documento de Projetos com o código do desenho: igual, pelo nome do arquivo, ou um código começando pelo outro. */
function docDoDesenho(codigo) {
  const k = chaveDesenho(codigo); if (!k) return null;
  const gs = documentosAgrupados();
  return gs.find(g => chaveDesenho(g.codigo) === k)
    || gs.find(g => g.revs.some(f => chaveDesenho(codigoDoArquivo(f.nome)) === k))
    || (k.length >= 6 && gs.find(g => { const c = chaveDesenho(g.codigo); return c.length >= 6 && (c.startsWith(k) || k.startsWith(c)); }))
    || null;
}
/** Procura na conta em uso; o administrador procura também nos projetos dos outros tablets (Programação compilada). */
function acharDocDoDesenho(codigo) {
  const codigos = String(codigo || "").split(/[;\n]+|\s\/\s|,\s/).map(x => x.trim()).filter(Boolean);
  if (!codigos.length) return null;
  const busca = () => { for (const c of codigos) { const g = docDoDesenho(c); if (g) return g; } return null; };
  let g = busca(); if (g || !ehAdmin()) return g;
  const orig = estado.tablet;
  try { for (const t of tablets()) { if (t === orig) continue; estado.tablet = t; g = busca(); if (g) return g; } }
  finally { estado.tablet = orig; }
  return null;
}
/** Quem marca: o dono do documento e o administrador. Cliente só vê. */
const podeMarcarProjeto = f => !!estado.perfil && !progSoLe() && (ehGerente() || !f.dono || f.dono === meuId());

/** Sem a tabela projeto_marcas no banco, as marcações ficam guardadas neste navegador até o SQL ser rodado. */
const pjmLocalChave = id => "vertice_pjm_" + id;
const pjmLocalLer = id => { try { return JSON.parse(localStorage.getItem(pjmLocalChave(id)) || "null"); } catch (e) { return null; } };
const pjmLocalGravar = (id, v) => { try { localStorage.setItem(pjmLocalChave(id), JSON.stringify(v)); return true; } catch (e) { return false; } };
const pjmSemTabela = m => /projeto_marcas|does not exist|schema cache|relation/i.test(m || "");

async function marcarProjeto(g, revId, pag) {
  const f = (revId && g.revs.find(x => x.id === revId)) || g.atual; if (!f) return;
  return abrirMarcacao({ id: pjmId(f.dono, g.codigo, f.rev), codigo: g.codigo, revisao: f.rev, dono: f.dono,
    nome: nomeDocRev(f) + (g.titulo ? " · " + g.titulo : ""), pdf: true, paginas: f.paginas || 1, pag, pode: podeMarcarProjeto(f), url: () => urlDoArquivo(f) });
}
/** Abre um desenho no visor de marcação; as marcações do web ficam na tabela projeto_marcas com o id dado. */
async function abrirMarcacao(o) {
  const id = o.id;
  let reg = null, falta = false;
  try {
    const { data, error } = await sb.from("projeto_marcas").select("*").eq("id", id);
    if (error) throw error;
    reg = (data || [])[0] || null;
  } catch (e) {
    falta = pjmSemTabela(e?.message);
    if (!falta) aviso(traduzir(e?.message || String(e)));
  }
  // Marcações guardadas no navegador (de quando o banco ainda não tinha a tabela) entram junto e sobem no próximo salvamento.
  const local = pjmLocalLer(id);
  let marcas = reg?.marcas || {};
  if (local?.marcas && (!reg || String(local.em || "") > String(reg.atualizado_em || ""))) marcas = local.marcas;
  // marcas._tam = tamanho da folha em que as formas foram gravadas (o tablet grava no tamanho da imagem da página).
  const tam = Array.isArray(marcas._tam) ? marcas._tam.map(Number) : null;
  marcas = pjmSemMeta(marcas);
  let avisouLocal = false;
  await mvAbrir({ nome: o.nome, codigo: o.codigo, codigoDoc: o.codigoDoc, revisao: o.revisao, paginaPdf: o.paginaPdf, pdf: o.pdf !== false, paginas: o.paginas || 1, pag: Number(o.pag) || 1, marcas, pode: o.pode,
    url: o.url,
    aoCarregar: () => { if (o.pdf === false && tam && tam[0] > 0 && tam[1] > 0) pjmReescalar(tam); },
    salvar: async (marcas, n) => {
      const em = new Date().toISOString();
      // Imagem (página do Caderno): grava junto o tamanho da folha, para o tablet converter as formas.
      if (o.pdf === false) marcas = { ...marcas, _tam: [MV.W, MV.H] };
      // _pc: gravação do PC (vale como está). Sem _pc o banco trata como tablet, que só acrescenta (tablet-so-inclui.sql).
      marcas = { ...marcas, _pc: em };
      const { error } = await sb.from("projeto_marcas").upsert({ id, codigo: o.codigo, revisao: String(o.revisao ?? "0"), dono_id: o.dono || null, marcas, n,
        atualizado_por: meuId() || null, atualizado_em: em });
      if (!error) { try { localStorage.removeItem(pjmLocalChave(id)); } catch (e) {} return true; }
      if (pjmSemTabela(error.message)) {
        const ok = pjmLocalGravar(id, { marcas, em });
        if (!avisouLocal) { avisouLocal = true; aviso("Marcações guardadas só neste navegador: para salvar no servidor, rode backend/supabase/projeto-marcas.sql no SQL Editor do Supabase."); }
        return ok;
      }
      aviso(/row-level security|violates row/i.test(error.message || "") ? "O banco recusou: só o dono do projeto e o administrador marcam este desenho." : traduzir(error.message));
      return false;
    } });
  if (falta) aviso("Falta rodar backend/supabase/projeto-marcas.sql no Supabase: até lá as marcações ficam só neste navegador.");
}

/** Tira as chaves de controle (_tam…) antes de abrir no visor, que só espera as páginas. */
const pjmSemMeta = m => Object.fromEntries(Object.entries(m || {}).filter(([k]) => !String(k).startsWith("_")));
/** Formas gravadas numa folha de outro tamanho (ex.: imagem do tablet com outra resolução): ajusta ao tamanho aberto. */
function pjmReescalar(tam) {
  const sx = MV.W / tam[0], sy = MV.H / tam[1];
  if (!isFinite(sx) || !isFinite(sy) || (Math.abs(sx - 1) < 1e-3 && Math.abs(sy - 1) < 1e-3)) return;
  Object.values(MV.marcas).forEach(l => (l || []).forEach(s => {
    s.pts = (s.pts || []).map(p => [p[0] * sx, p[1] * sy]);
    ["esp", "fs", "w"].forEach(k => { if (s[k] != null) s[k] *= sx; });
    if (s.h != null) s.h *= sy;
  }));
  mvDesenharFormas(); mvPainel();
}

/** Desenho da Programação que não está em Projetos: aviso claro e, para quem pode, o atalho para enviar o PDF. */
function avisoDesenhoNaoEncontrado(cod) {
  const podeEnviar = (ehAdmin() && !ehCliente()) || estado.perfil?.papel === "tecnico";
  dialogo("Desenho não encontrado no Caderno de Projeto", `
    <p style="margin-top:0">O desenho <b>${esc(cod)}</b> ainda não está no <b>Caderno de Projeto</b>, então não há PDF para abrir e marcar.</p>
    <p class="mudo" style="font-size:13px">${podeEnviar ? `Envie o PDF com o nome começando pelo código (ex.: <b>${esc(cod)}_R0.pdf</b>) ou importe no tablet e sincronize. Depois é só clicar de novo no código.` : "Peça ao técnico da disciplina ou ao administrador para enviar o PDF no Caderno de Projeto."}</p>`,
    [{ texto: "Fechar" }, ...(podeEnviar ? [{ texto: "📥 Enviar PDF", classe: "primario", acao: () => { setTimeout(dialogoEnviarPdf, 50); } }] : [])]);
}

/**
 * Caderno (pedido do MARLON, 24/11/2026): clicar na página pintada abre a página no visor de marcação, para marcar,
 * pôr cota e balão de anotações. As marcações ficam em projeto_marcas (id "cad|<página>").
 * 26/11/2026: o app do tablet passou a enviar as marcações como objetos (no mesmo registro "cad|<página>") e a página
 * limpa (<imagem>_base.jpg). Com a página limpa, o visor abre sobre ela e as marcações do tablet ficam editáveis:
 * mover, mudar, apagar; o tablet recebe de volta na próxima sincronização (vale a última edição).
 * Sem a página limpa (tablet com app antigo), a base continua sendo a imagem com as marcações do tablet desenhadas.
 */
async function marcarPaginaCaderno(i) {
  const p = filtrar().paginas[i]; if (!p) return;
  const url = estado.dados.urls?.[p.imagem];
  if (!url) {
    // Sem a imagem do tablet: abre o PDF de Projetos (sem as marcações do tablet).
    const g = acharDocDoDesenho(p.projeto_codigo || p.documento);
    if (!g) return avisoDesenhoNaoEncontrado(p.projeto_codigo || p.documento);
    const rev = g.revs.find(f => String(f.rev ?? "") === String(p.revisao ?? "").trim());
    return marcarProjeto(g, rev?.id, p.pagina);
  }
  const pode = !!estado.perfil && !progSoLe() && (ehGerente() || p.usuario_id === meuId());
  const limpa = await urlPaginaLimpa(p);
  abrirMarcacao({ id: "cad|" + p.id, codigo: p.projeto_codigo, codigoDoc: p.projeto_codigo || p.documento, paginaPdf: p.pagina, revisao: p.revisao, dono: p.usuario_id,
    nome: `${p.projeto_codigo || p.documento || "Desenho"} · Rev. ${p.revisao ?? "0"} · pág. ${p.pagina}/${p.total_paginas}`
      + (limpa ? "" : " (marcações do tablet fixas: atualize o app do tablet para editar)"),
    pdf: false, paginas: 1, pag: 1, pode, url: () => limpa || estado.dados.urls?.[p.imagem] || url });
}
/** Página limpa que o app novo do tablet envia (sem as marcações desenhadas); null se ainda não existe. */
async function urlPaginaLimpa(p) {
  if (DEMO || !p?.imagem) return null;
  const caminho = String(p.imagem).replace(/\.jpe?g$/i, "") + "_base.jpg";
  if (estado.dados.urls?.[caminho]) return estado.dados.urls[caminho];
  try {
    const { data, error } = await sb.storage.from("paginas").createSignedUrl(caminho, 3600);
    if (error || !data?.signedUrl) return null;
    (estado.dados.urls = estado.dados.urls || {})[caminho] = data.signedUrl;
    return data.signedUrl;
  } catch (e) { return null; }
}
