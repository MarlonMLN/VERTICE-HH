// ------------------------------------------------------------------ 6WLA · Six Week Lookahead (pedido do MARLON, 18/11/2026)
/**
 * Ferramenta 6WLA a partir da planilha "6WLA - SixWeekLookahead" do MARLON: lookahead de 6 semanas a partir da data de
 * status, checklist de restrições 6M+S por atividade (0 resolvido, 1 sem restrição, 2 ponto de atenção, 3 restrição),
 * plano de ação para remover as restrições e o painel (PCR, abertas, impeditivas, atrasadas, por responsável/setor/tipo).
 * Melhorias sobre a planilha: as atividades vêm do cronograma importado (sem copiar e colar), a liberação é calculada
 * sozinha, marcar 2/3 já cria a ação no plano, o farol/atraso é automático e a planilha antiga pode ser importada.
 * Tabela "wla_itens" (backend/supabase/6wla.sql): todas as contas leem; quem não é cliente grava.
 */
/** Critérios de restrição do 6WLA (6M+S), na ordem da planilha do MARLON (aba Config e Cartilha de restrições). */
const WLA_CRIT = [{"k": "eng_recebidosproje","m6": "MÉTODO","setor": "Engenharia","rot": "Recebidos/projetos?","perg": "Documentos recebidos pelo campo?","resp": "Eng. Responsável / Projetos","imp": "Execução sem base técnica → retrabalho","cart": "1 - Todos os projetos estão disponíveis no sistema?"},{"k": "eng_detalhamento","m6": "MÉTODO","setor": "Engenharia","rot": "Detalhamento?","perg": "Detalhamento emitido e aprovado?","resp": "PCP / Controle de Doc.","imp": "Frente parada por falta de referência","cart": "1 - O detalhamento dos projetos é suficiente para análise, planejamento e execução do projeto?\n2 - Existe revisão de projeto com necessidade de adequação do material?"},{"k": "eng_disponivelnaar","m6": "MÉTODO","setor": "Engenharia","rot": "Disponível na área?","perg": "Desenho disponível na área?","resp": "Técnico de Campo","imp": "Erro de execução / não conformidade","cart": "1 - Os projetos em sua última revisão estão disponíveis nas frentes de serviço?"},{"k": "eng_metodologiaexe","m6": "MÉTODO","setor": "Engenharia","rot": "Metodologia executiva?","perg": "Metodologia executiva definida?","resp": "Eng. Responsável","imp": "Improvisação → risco técnico e de segurança","cart": "1 - Foi definida a metodologia executiva?\n2 - Há necessidade de atividade de preparação para montagem? A preparação foi finalizada?\n3 - O conjunto da estrutura está pré-montado conforme pré requisitos para montagem?"},{"k": "eng_planoderigging","m6": "MÉTODO","setor": "Engenharia","rot": "Plano de rigging/trabalho?","perg": "Plano de rigging / trabalho elaborado?","resp": "Eng. Responsável / SSMA","imp": "Içamento sem plano → risco de acidente grave","cart": "1 - Temos o plano de rigging elaborado e assinado?\n2 - Os olhais para içamento foram soldados e realizados os ensaios para liberação?"},{"k": "eng_arealiberadape","m6": "MÉTODO","setor": "Engenharia","rot": "Área liberada p/ exec.?","perg": "Área liberada para execução?","resp": "Coordenação de Produção / Vale","imp": "Frente bloqueada → impacto de prazo","cart": "1 - Pode haver interferência com outros materiais já posicionados no local da montagem ou pátios de pré-montagem?\n2 - Pode haver interferência com outros equipamentos (munk, guindaste, TR's em operação)?\n3 - Temos espaço para pré-montar ou montar no Radier?\n4 - Tem atividade predecessora de outra contratada? A atividade foi finalizada?\n5 - Temos restrição de acesso para chegada dos equipamentos ou materiais?\n6 - Temos liberação da civil?\n7 - Temos liberação da área pela VALE ou outra contratada que já esteja atuando no local?"},{"k": "qua_procedimentos","m6": "MEDIDA","setor": "Qualidade","rot": "Procedimentos ?","perg": "Procedimentos de qualidade disponíveis?","resp": "Gestor de Qualidade","imp": "Execução fora do padrão → RNC","cart": "1 - Existe a necessidade de elaboração de protocolos?\n2 - Existe a necessidade de elaboração de procedimentos de execução?\n3 - Existe a necessidade de emissão de relatório topográfico?"},{"k": "qua_qualificacaomo","m6": "MEDIDA","setor": "Qualidade","rot": "Qualificação MOD?","perg": "MOD qualificada e registrada?","resp": "RH / Qualidade","imp": "Serviço não aceito pelo cliente","cart": "1 - Há necessidade de treinamentos para qualificação da mão de obra?"},{"k": "qua_sitrnc","m6": "MEDIDA","setor": "Qualidade","rot": "SIT / RNC?","perg": "SIT / RNC pendente de abertura/resposta?","resp": "Gestor de Qualidade","imp": "Bloqueio de avanço físico","cart": "1 - Existe não conformidade (RNC) aberta sem tratativa?\n2 - Existe SIT aberta e não respondida?"},{"k": "qua_laboratorio","m6": "MEDIDA","setor": "Qualidade","rot": "Laboratório?","perg": "Laboratório / ensaio programado?","resp": "Gestor de Qualidade","imp": "Atraso em aceite técnico","cart": "1 - Existe a necessidade de elaboração de relatório (ensaios não destrutivos, testes laboratoriais, etc)?"},{"k": "qua_moespecial","m6": "MEDIDA","setor": "Qualidade","rot": "MO especial?","perg": "MO especializada disponível?","resp": "RH / Produção","imp": "Serviço sem habilitação → invalidação","cart": "1 - Há necessidade de mobilização de equipe especializada?"},{"k": "mat_disponivel","m6": "MATERIAL","setor": "Materiais","rot": "Disponível?","perg": "Material disponível no almoxarifado?","resp": "Suprimentos / Almoxarifado","imp": "Parada de frente por falta de insumo","cart": "1 - Todo material está fornecido?\n2 - Material foi fornecido completo e conforme projeto?\n3 - Existe necessidade de adequação dos materiais fornecidos?"},{"k": "mat_localizado","m6": "MATERIAL","setor": "Materiais","rot": "Localizado?","perg": "Material localizado fisicamente no canteiro?","resp": "Técnico de Campo / Almox.","imp": "Perda de tempo de frente","cart": "1 - Todo o material foi identificado/encontrado nos pátios?"},{"k": "mat_cargaespecial","m6": "MATERIAL","setor": "Materiais","rot": "Carga especial?","perg": "Item com carga especial / sobre-dimensionado?","resp": "Logística / SSMA","imp": "Planejamento de transporte especial","cart": "1 - O processo logístico de movimentação das peças já foi definido?"},{"k": "mat_entregue","m6": "MATERIAL","setor": "Materiais","rot": "Entregue?","perg": "Material entregue e conferido?","resp": "Almoxarifado / PCP","imp": "Frente aberta sem insumo confirmado","cart": "1 - Todo material foi entregue na frente de serviço?"},{"k": "equ_ferrammanual","m6": "MÁQUINA","setor": "Equip. e Ferram.","rot": "Ferram. Manual?","perg": "Ferramentas manuais disponíveis e calibradas?","resp": "Almoxarifado / Manutenção","imp": "Improdutividade / retrabalho","cart": "1 - Haverá concorrência de ferramentas com outra atividade?\n2 - Há necessidade de aquisição de ferramenta específica?"},{"k": "equ_consumiveis","m6": "MÁQUINA","setor": "Equip. e Ferram.","rot": "Consumíveis?","perg": "Consumíveis disponíveis (eletrodo, disco…)?","resp": "Almoxarifado","imp": "Parada de serviço","cart": "1 - Temos estoque de consumíveis para atender a demanda da programação?"},{"k": "equ_equipamentos","m6": "MÁQUINA","setor": "Equip. e Ferram.","rot": "Equipamentos?","perg": "Equipamentos inspecionados e liberados?","resp": "Manutenção / SSMA","imp": "Risco de acidente / autuação","cart": "1 - A posição do guindaste permite a montagem? \n2 - Haverá concorrência de equipamentos com outra atividade?\n3 - Equipamentos estão disponíveis?\n4 - Equipamentos estão com a manutenção em dia permitindo sua utilização?"},{"k": "equ_dispositivos","m6": "MÁQUINA","setor": "Equip. e Ferram.","rot": "Dispositivos?","perg": "Dispositivos de içamento certificados?","resp": "SSMA / Manutenção","imp": "Içamento bloqueado","cart": "1 - Dispositivos para montagem estão fabricados e disponíveis?"},{"k": "mo_equipemob","m6": "MÃO DE OBRA","setor": "MO Direta","rot": "Equipe mob?","perg": "Equipe mobilizada e na área?","resp": "Coordenador de Produção / RH","imp": "Frente ociosa → custo sem produção","cart": "1 - Temos equipe disponível para executar a atividade conforme índice e quantidade programada?"},{"k": "mo_sobreposicao","m6": "MÃO DE OBRA","setor": "MO Direta","rot": "Sobreposição?","perg": "Sobreposição de frentes / conflito de recurso?","resp": "PCP / Coordenação","imp": "Perda de rendimento","cart": "1 - A atividade pode ter interferência com outras equipes?"},{"k": "mo_topografia","m6": "MÃO DE OBRA","setor": "MO Apoio","rot": "Topografia?","perg": "Topografia programada para o período?","resp": "PCP / Topografia","imp": "Locação errada → retrabalho","cart": "1 - Temos equipe de topografia disponível?"},{"k": "mo_andaimes","m6": "MÃO DE OBRA","setor": "MO Apoio","rot": "Andaimes?","perg": "Andaimes projetados, montados e inspecionados?","resp": "SSMA / Andaimista","imp": "Frente em altura bloqueada","cart": "1 - Necessário elaboração de projeto e montagem de andaimes?\n2 - Existe alguma interferência com andaimes montados?"},{"k": "mo_manutencao","m6": "MÃO DE OBRA","setor": "MO Apoio","rot": "Manutenção?","perg": "Equipe de manutenção de equipamentos disponível?","resp": "Manutenção","imp": "Equipamento parado → ociosidade de frente","cart": "1 - Temos equipe de manutenção disponível?"},{"k": "mei_autorlicenca","m6": "MEIO AMBIENTE","setor": "Meio Ambiente","rot": "Autor/Licença?","perg": "ART / Licença ambiental emitida?","resp": "SSMA / Meio Ambiente","imp": "Interdição por órgão ambiental","cart": "1 - Temos autorização e licença de meio ambiente?"},{"k": "mei_areadevivencia","m6": "MEIO AMBIENTE","setor": "Meio Ambiente","rot": "Área de vivência?","perg": "Área de vivência adequada e disponível?","resp": "SSMA","imp": "Não conformidade NR-18","cart": "1 - Temos área de vivência montada?"},{"k": "mei_coletaderesidu","m6": "MEIO AMBIENTE","setor": "Meio Ambiente","rot": "Coleta de Resíduos?","perg": "Coleta e destinação de resíduos planejadas?","resp": "SSMA / Meio Ambiente","imp": "Auto de infração ambiental","cart": "1 - Temos local para coleta de resíduos definido?"},{"k": "mei_kitmitigacao","m6": "MEIO AMBIENTE","setor": "Meio Ambiente","rot": "Kit Mitigação?","perg": "Kit de mitigação (derramamento) disponível?","resp": "SSMA","imp": "Passivo ambiental","cart": "1 - Temos Kit de mitigação disponível?"},{"k": "mei_avaliacaode5s","m6": "MEIO AMBIENTE","setor": "Meio Ambiente","rot": "Avaliação de 5S?","perg": "Avaliação de 5S da frente realizada?","resp": "Produção / SSMA","imp": "Ambiente inseguro / multa do cliente","cart": "1 - Local está atendendo requisitos de 5S?"},{"k": "seg_tstdisponivel","m6": "SEGURANÇA","setor": "Segurança","rot": "TST disponível ?","perg": "TST (Técnico de Segurança) disponível na área?","resp": "SSMA","imp": "Paralisação por DDS não realizado","cart": "1 - Temos técnico de segurança disponível?"},{"k": "seg_treinamentos","m6": "SEGURANÇA","setor": "Segurança","rot": "Treinamentos?","perg": "Treinamentos obrigatórios em dia (NRs)?","resp": "SSMA / RH","imp": "Trabalhador irregular → afastamento","cart": "1 - Mão de obra está treinada para execução das atividades?"},{"k": "seg_procedimentos","m6": "SEGURANÇA","setor": "Segurança","rot": "Procedimentos?","perg": "Procedimentos de segurança para a tarefa?","resp": "SSMA","imp": "Acidente / responsabilidade civil","cart": "1 - Existe procedimento de segurança para a atividade?"},{"k": "seg_planoespec","m6": "SEGURANÇA","setor": "Segurança","rot": "Plano espec?","perg": "Plano de trabalho especial elaborado?","resp": "SSMA / Eng. Responsável","imp": "Serviço de alto risco sem controle","cart": "1 - A forma de pré-montagem foi definida de forma a possibilitar a logística e montagem?"},{"k": "seg_acessorotogram","m6": "SEGURANÇA","setor": "Segurança","rot": "Acesso / Rotograma?","perg": "Acesso / Rotograma definido e sinalizado?","resp": "SSMA / Produção","imp": "Colisão / incidente de tráfego","cart": "1 - Rotograma foi elaborado?"},{"k": "seg_epiespecial","m6": "SEGURANÇA","setor": "Segurança","rot": "EPI especial?","perg": "EPI especial adquirido e entregue?","resp": "SSMA / Almoxarifado","imp": "Trabalho sem proteção adequada → acidente","cart": "1 - Existe necessidade de aquisição de EPI especial para atividade?"},{"k": "seg_ptsartbloqueio","m6": "SEGURANÇA","setor": "Segurança","rot": "PTS/ART/BLOQUEIO?","perg": "PTS / ART / Bloqueio emitidos?","resp": "SSMA / Eng. Responsável","imp": "Serviço iniciado sem permissão → embargo","cart": "1 - Todos os documentos de segurança e bloqueios foram feitos previamente à atividade?"},{"k": "seg_autoroperacao","m6": "SEGURANÇA","setor": "Segurança","rot": "Autor. Operação?","perg": "Autorização de Operação (Vale) obtida?","resp": "Coordenação / Vale","imp": "Embargo de serviço pelo cliente","cart": "1 - Precisa de comunicação ou aprovação de outros setores?"}];
const WLA_SETORES = ["Planejamento", "Produção", "Materiais", "Segurança", "Qualidade", "Logística", "Administrativo", "Engenharia", "VALE", "Gerência PAREX"];
const WLA_TIPOS = ["Cliente - Aprovação / De acordo recebido?", "Comissionamento - Completação mecânica?", "Comissionamento - Liberação para energização?", "Engenharia - Detalhamento?", "Engenharia - Disponivel na área?", "Engenharia - Metodologia executiva?", "Engenharia - Plano de rigger?", "Engenharia - Recebidos/projetos?", "Engenharia - Área liberada p/ exec.?", "Equip. e Ferram. - Consumiveis?", "Equip. e Ferram. - Dispositivos?", "Equip. e Ferram. - Equipamentos?", "Equip. e Ferram. - Ferram. Manual?", "Logística - Transporte interno disponível?", "Logística - Área de armazenamento disponível?", "MO Apoio - Andaimes?", "MO Apoio - Manutenção?", "MO Apoio - Topografia?", "MO Direta - Equipe mob?", "MO Direta - Sobreposição?", "Materiais - Carga especial?", "Materiais - Disponível?", "Materiais - Entregue?", "Materiais - Localizado?", "Meio Ambiente - Area de vivencia?", "Meio Ambiente - Autor/Licença?", "Meio Ambiente - Avaliação de 5S?", "Meio Ambiente - Coleta de Residuos?", "Meio Ambiente - Kit Mitigação?", "Planejamento - Atividade predecessora concluída?", "Planejamento - Interface entre disciplinas?", "Planejamento - Janela de parada liberada?", "Produção - Frente liberada?", "Produção - Interferência operacional?", "Qualidade - Laboratorio?", "Qualidade - MO especial?", "Qualidade - Procedimentos ?", "Qualidade - Qualificação MOD?", "Qualidade - SIT / RNC?", "Segurança - Acesso / Rotograma?", "Segurança - Autor. Operação?", "Segurança - EPI especial?", "Segurança - PTS/ART/Bloqueio?", "Segurança - Plano espec?", "Segurança - Procedimentos?", "Segurança - TST disponivel ?", "Segurança - Treinamentos?", "Tipo Restrição"];

const WLA_M6 = ["MÉTODO", "MEDIDA", "MATERIAL", "MÁQUINA", "MÃO DE OBRA", "MEIO AMBIENTE", "SEGURANÇA"];
/** 6M+S do plano de ação (como na planilha). */
const WLA_M6_ACAO = ["Método", "Medida", "Material", "Máquina", "Mão de Obra", "Meio Ambiente", "Segurança"];
const WLA_M6_DE = { "MÉTODO": "Método", "MEDIDA": "Medida", "MATERIAL": "Material", "MÁQUINA": "Máquina", "MÃO DE OBRA": "Mão de Obra", "MEIO AMBIENTE": "Meio Ambiente", "SEGURANÇA": "Segurança" };
/** Escala da planilha: 0 resolvido, 1 sem restrição, 2 ponto de atenção, 3 restrição. */
const WLA_VAL = { 0: { t: "Resolvido", c: "#1E88E5" }, 1: { t: "Sem restrição", c: "#2EAA4F" }, 2: { t: "Ponto de atenção", c: "#F5A800" }, 3: { t: "Restrição", c: "#E53935" } };
/** Desenho branco de cada status dentro do círculo: 0 bandeira, 1 ✓, 2 !, 3 ✕ (viewBox 0 0 24 24). */
const WLA_ICO = {
  0: `<path d="M8.5 18V6.2" stroke-width="2"/><path d="M9.3 6.4h7.6l-2 3.1 2 3.1H9.3z" fill="#fff" stroke-width="1"/>`,
  1: `<path d="M7.2 12.4l3.2 3.2 6.4-6.6" stroke-width="2.4"/>`,
  2: `<path d="M12 6.6v7" stroke-width="2.6"/><circle cx="12" cy="17.2" r="1.5" fill="#fff" stroke="none"/>`,
  3: `<path d="M8.4 8.4l7.2 7.2M15.6 8.4l-7.2 7.2" stroke-width="2.4"/>`
};
/** Status que o ícone do M mostra no Lookahead: restrição > atenção > resolvido > sem restrição.
 *  Assim a restrição que recebeu baixa no Plano de ação aparece com a bandeira azul (pedido do MARLON, 16/12/2026). */
const WLA_PESO = { 3: 3, 2: 2, 0: 1, 1: 0 };
const wlaPiorM6 = vs => vs.reduce((p, v) => (WLA_PESO[v] ?? 0) > (WLA_PESO[p] ?? 0) ? v : p, 1);
/** Ícone de status do 6WLA: círculo cheio na cor do status com o desenho branco dentro. */
const wlaIco = n => { const x = WLA_VAL[n] || WLA_VAL[1]; return `<svg class="wla-dot" viewBox="0 0 24 24" aria-label="${x.t}" style="--d:${x.c}"><circle cx="12" cy="12" r="12" fill="${x.c}"/><g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${WLA_ICO[n] || WLA_ICO[1]}</g></svg>`; };
const WLA_SIT = { liberada: { t: "Liberada", c: "#2E7D32", f: "#E6F4EA" }, atencao: { t: "Atenção", c: "#E65100", f: "#FFF1E0" }, travada: { t: "Não liberada", c: "#C62828", f: "#FDE8E8" } };
const WLA_FAROL = ["Impeditivo", "Não impeditivo", "Concluído"];

// ---- Dados (tabela wla_itens: tipo "check" = checklist da atividade, "acao" = plano de ação, "base"/"config")
// As ações do Plano de ação Cron. (origem "cron") ficam na mesma tabela, mas não são do plano do 6WLA.
const wlaItens = tipo => (estado.dados?.wla || []).filter(x => x.tipo === tipo && !(tipo === "acao" && x.dados?.origem === "cron"));
const wlaItem = id => (estado.dados?.wla || []).find(x => x.id === id);
const wlaCfg = () => wlaItem("config")?.dados || {};
/** Data de status = segunda-feira da S1. Padrão: a próxima segunda (a planilha olha da semana seguinte em diante). */
function wlaStatus() {
  const c = wlaCfg().status; if (c) return segundaDe(c);
  const s = segundaDe(hoje()); return isoDia(diaDe(s) + 7);
}
/** Semana ISO (AAAASS) de um dia. */
function semanaIsoWla(d) {
  const t = new Date(d * 864e5); const dia = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - dia + 3);
  const p = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); const n = 1 + Math.round(((t - p) / 864e5 - 3 + ((p.getUTCDay() + 6) % 7)) / 7);
  return { ano: t.getUTCFullYear(), n };
}
function wlaSemanas() {
  const s = diaDe(wlaStatus());
  return [0, 1, 2, 3, 4, 5].map(i => { const ini = s + 7 * i, w = semanaIsoWla(ini); return { i, rot: "S" + (i + 1), ini, fim: ini + 6, n: w.n, txt: `${dataBR(isoDia(ini)).slice(0, 5)} a ${dataBR(isoDia(ini + 4)).slice(0, 5)}` }; });
}
const wlaDisc = d => discDoTexto(d) || String(d || "").replace(/^\d+\s*-\s*/, "").trim();
/** Disciplinas que a conta vê no 6WLA: admin e cliente todas; técnico só as dele (vazio = todas). */
function wlaMinhas() {
  if (ehAdmin() || ehCliente()) return null;
  const s = new Set([...discsDaConta(meuId())].map(x => normDisc(discDoTexto(x) || x)));
  return s.size ? s : null;
}
/** Atividades do lookahead: a base importada da planilha 6WLA ou, sem ela, o cronograma importado na ferramenta Cronograma. */
function wlaFonte() {
  const b = wlaItem("base")?.dados;
  if (b?.atividades?.length) return { de: "planilha", arquivo: b.arquivo, em: b.em, l: b.atividades };
  // Com os resumos (res) para a tabela poder mostrar a hierarquia do cronograma.
  let l = []; try { l = cronogramasVisiveis(ehAdmin() ? TODAS : undefined).flatMap(c => (c.dados?.atividades || []).map(a => ({ ...a, disc: a.disc || (a.res ? "" : discDaConta(c.id)) }))); } catch (e) {}
  return { de: "cronograma", l: l.map(a => ({ id: String(a.id || a.wbs || a.nome), edt: a.wbs || "", nome: a.nome, disc: a.disc || "", tag: a.ativo || "", pct: a.pct ?? 0, iniLB: a.iniLB, fimLB: a.fimLB, ini: a.ini ?? a.iniLB, fim: a.fim ?? a.fimLB, resp: a.resp || "", nivel: a.nivel, res: !!a.res })) };
}
/** Valores do checklist de uma atividade (o que não foi marcado = 1, sem restrição). */
const wlaValores = id => wlaItem("c:" + id)?.dados?.v || {};
const acaoAberta = a => !a.dados.concluida && a.dados.farol !== "Concluído";
const prazoAcao = a => a.dados.reprog || a.dados.quando || "";
const acaoAtrasada = a => acaoAberta(a) && prazoAcao(a) && prazoAcao(a) < hoje();
function wlaAcoesDe(id) { return wlaItens("acao").filter(a => String(a.dados.id_ativ || "") === String(id)); }
/** Situação: restrição (3) ou ação impeditiva aberta = não liberada; ponto de atenção (2) ou ação aberta = atenção. */
function wlaSituacao(a, v = wlaValores(a.id)) {
  const vals = Object.values(v).map(Number), ac = wlaAcoesDe(a.id).filter(acaoAberta);
  if (vals.includes(3) || ac.some(x => x.dados.farol === "Impeditivo")) return "travada";
  if (vals.includes(2) || ac.length) return "atencao";
  return "liberada";
}
/** Atividades da janela de 6 semanas (não concluídas e com datas que tocam a janela), com semanas, valores e situação. */
/** tudo = true traz também as fora da janela (NP); cada uma vem com prog = está nas 6 semanas (coluna PROGRAMAR da planilha). */
function wlaJanela(tudo) {
  const S = wlaSemanas(), ini = S[0].ini, fim = S[5].fim, minhas = wlaMinhas(), f = wlaFonte();
  // PROG. = não concluída e começa até o fim da janela; a que já devia ter terminado (atrasada) fica na S1.
  const dentro = a => (a.pct ?? 0) < 100 && a.fim != null && (a.ini ?? a.fim) <= fim;
  return f.l.filter(a => !a.res && (tudo || dentro(a)))
    .filter(a => !minhas || minhas.has(normDisc(wlaDisc(a.disc))))
    .sort((a, b) => (a.ini ?? a.fim ?? 0) - (b.ini ?? b.fim ?? 0) || (a.fim ?? 0) - (b.fim ?? 0))
    .map(a => { const v = wlaValores(a.id), p = dentro(a); return { ...a, dsc: wlaDisc(a.disc), prog: p, sem: S.map(s => p && (((a.ini ?? a.fim) <= s.fim && a.fim >= s.ini) || (s.i === 0 && a.fim < ini))), v, sit: wlaSituacao(a, v),
      vencida: p && a.fim < ini, atrasada: a.fim != null && (a.pct ?? 0) < 100 && (a.fim < ini || (a.fimLB != null && a.fim > a.fimLB)) }; });
}
/** Faixas do filtro de % trabalho concluído do Lookahead. */
// "Ocultar os 100%" mostra tudo o que ainda não chegou a 100% (pedido do MARLON, 26/11/2026).
const FAIXAS_PCT_WLA = [{ k: "menos100", t: "Ocultar os 100%", ok: p => (p ?? 0) < 100 }, { k: "0", t: "0%", ok: p => (p ?? 0) === 0 }, { k: "1-25", t: "1% a 25%", ok: p => p > 0 && p <= 25 }, { k: "26-50", t: "26% a 50%", ok: p => p > 25 && p <= 50 },
  { k: "51-75", t: "51% a 75%", ok: p => p > 50 && p <= 75 }, { k: "76-99", t: "76% a 99%", ok: p => p > 75 && p < 100 }, { k: "100", t: "100%", ok: p => p >= 100 }];
const wlaProgF = () => (estado.wlaF || {}).prog || "PROG";
function wlaFiltrar(l) {
  const f = estado.wlaF || {}, q = normItem(f.q || "");
  const faixa = FAIXAS_PCT_WLA.find(x => x.k === f.pct);
  return l.filter(a => (!f.disc || a.dsc === f.disc) && (f.sem == null || f.sem === "" || a.sem[+f.sem]) && (!f.sit || a.sit === f.sit)
    && (!f.prio || (f.prio === "_vazio" ? !a.prio : a.prio === f.prio)) && (!faixa || faixa.ok(a.pctT))
    && (!q || normItem([a.id, a.edt, a.nome, a.tag, a.dsc].join(" ")).includes(q)));
}
function wlaFiltro(k, v) { (estado.wlaF = estado.wlaF || {})[k] = v; desenhar(); }

// ---- Indicadores
function wlaIndicadores(acoes = wlaItens("acao")) {
  const minhas = wlaMinhas(), A = acoes.filter(a => !minhas || !a.dados.disc || minhas.has(normDisc(wlaDisc(a.dados.disc))));
  const abertas = A.filter(acaoAberta), h = hoje();
  const vencidas = A.filter(a => a.dados.quando && a.dados.quando <= h), noPrazo = vencidas.filter(a => a.dados.concluida && a.dados.concluida <= a.dados.quando);
  return { A, total: A.length, abertas: abertas.length, imp: abertas.filter(a => a.dados.farol === "Impeditivo").length, atrasadas: A.filter(acaoAtrasada).length,
    concluidas: A.length - abertas.length, pcr: vencidas.length ? noPrazo.length / vencidas.length : null, vencidas: vencidas.length, noPrazo: noPrazo.length };
}
/** Cartão de indicador: número grande, nome e explicação; a cor fica só no ícone (sem faixa colorida na lateral). */
function kpiWla(t, v, sub, cor) {
  const n = normItem(t), ic = /SEM FRENTE/.test(n) ? "⏸" : /DIVIDID/.test(n) ? "⇆" : /EM FRENTE/.test(n) ? "▶" : /FRENTES/.test(n) ? "⌖" : /EFETIVO/.test(n) ? "Σ" : /PCR/.test(n) ? "%" : /ATRAS/.test(n) ? "⏱" : /NAO LIBER|TRAVAD|IMPEDIT/.test(n) ? "✕" : /ATENC/.test(n) ? "!" : /LIBERAD|CONCLU/.test(n) ? "✓" : /RESTRI|ABERTA/.test(n) ? "⚑" : "≡";
  return `<div class="wla-kpi" style="--kc:${cor || "var(--primary)"}"><span class="wla-kpi-ic">${ic}</span><div><b>${v}</b><span>${t}</span>${sub ? `<small>${sub}</small>` : ""}</div></div>`;
}
const pctWla = x => x == null ? "—" : num(x * 100, 1) + "%";
function wlaAvisoBanco() {
  return estado.dados?.faltaWla ? `<p class="erro cartao">Falta criar a tabela do 6WLA no banco: rode o arquivo <b>backend/supabase/6wla.sql</b> no SQL Editor do Supabase.</p>` : "";
}
function wlaAcoesTopo(extra = "") {
  const adm = ehGerente();
  return `${extra}${adm ? `<button class="bt-sec" onclick="dialogoWlaStatus()">📅 Data de status</button><button class="bt-sec" onclick="importarWla()">📥 Importar planilha 6WLA</button><button class="bt-sec" onclick="importarCronoWla()" title="Lê só o cronograma e atualiza % concluído e datas; análises (0/1/2/3) e ações não mudam">🔄 Importar só o cronograma</button>${typeof btsColaCron === "function" ? btsColaCron() : ""}` : ""}
    <button class="bt-sec" onclick="exportarWla()">📤 Exportar Excel</button>`;
}

// ---- Tela 1: Lookahead
function telaWla() {
  const S = wlaSemanas(), pf = wlaProgF(), tudo = wlaJanela(pf !== "PROG"), todas = tudo.filter(a => pf === "TODOS" || (pf === "NP" ? !a.prog : a.prog)), l = wlaFiltrar(todas), f = estado.wlaF || {}, fonte = wlaFonte();
  const n = k => todas.filter(a => a.sit === k).length, ver = podeEditarFerr("wla");
  const prios = [...new Set(todas.map(a => a.prio).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt", { numeric: true }));
  const discs = [...new Set(todas.map(a => a.dsc).filter(Boolean))].sort((a, b) => ordemDiscWla(a) - ordemDiscWla(b));
  const sub = `Data de status <b>${dataBR(wlaStatus())}</b> · S1 = ${S[0].txt} · janela até ${dataBR(isoDia(S[5].fim))} · fonte: ${fonte.de === "planilha" ? `planilha ${esc(fonte.arquivo || "")}` : "Cronograma"}`;
  if (!fonte.l.length) return { titulo: "6WLA · Lookahead de 6 semanas", sub, acoes: wlaAcoesTopo(), html: wlaAvisoBanco() + vazio("Sem atividades para o lookahead", "Importe o cronograma na ferramenta Cronograma ou a planilha 6WLA (botão Importar planilha 6WLA). As atividades das próximas 6 semanas aparecem aqui para a análise de restrições.") };
  const filtros = `<div class="wla-filtros cartao">
    <div class="wla-progsel"><span>Programar</span><div>${[["PROG", "PROG."], ["NP", "NP"], ["TODOS", "Todos"]].map(([k, t]) => `<button type="button" class="${pf === k ? "sel" : ""}" onclick="wlaFiltro('prog','${k}')" title="${k === "PROG" ? "Dentro das 6 semanas a partir da data de status" : k === "NP" ? "Não programadas: fora das 6 semanas ou concluídas" : "Todas as atividades"}">${t}</button>`).join("")}</div></div>
    <label>Disciplina<select onchange="wlaFiltro('disc',this.value)"><option value="">Todas</option>${discs.map(d => `<option ${f.disc === d ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>
    <label>Semana<select onchange="wlaFiltro('sem',this.value)"><option value="">Todas</option>${S.map(s => `<option value="${s.i}" ${String(f.sem) === String(s.i) ? "selected" : ""}>${s.rot} · ${s.txt}</option>`).join("")}</select></label>
    <label>Situação<select onchange="wlaFiltro('sit',this.value)"><option value="">Todas</option>${Object.entries(WLA_SIT).map(([k, s]) => `<option value="${k}" ${f.sit === k ? "selected" : ""}>${s.t}</option>`).join("")}</select></label>
    <label>Prioridade<select onchange="wlaFiltro('prio',this.value)"><option value="">Todas</option>${prios.map(p => `<option ${f.prio === p ? "selected" : ""}>${esc(p)}</option>`).join("")}<option value="_vazio" ${f.prio === "_vazio" ? "selected" : ""}>(sem prioridade)</option></select></label>
    <label>% trabalho concluído<select onchange="wlaFiltro('pct',this.value)"><option value="">Todos</option>${FAIXAS_PCT_WLA.map(x => `<option value="${x.k}" ${f.pct === x.k ? "selected" : ""}>${x.t}</option>`).join("")}</select></label>
    <label>Agrupar por<select onchange="wlaMudarGrupo(this.value)" title="Como no Group &amp; Sort do Primavera P6">${WLA_GRUPOS.map(([k, t]) => `<option value="${k}" ${wlaGrupo() === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="wla-busca">Buscar<input value="${esc(f.q || "")}" placeholder="ID, atividade, TAG" onchange="wlaFiltro('q',this.value)"></label>
    <span class="mudo">${l.length} de ${todas.length} atividades</span></div>`;
  const oc = wlaColsOcultas(), C = COLS_WLA.filter(c => c.fixa || !oc.has(c.k)), temRes = fonte.l.some(a => a.res), arv = wlaGrupo() !== "edt" || (temRes && !oc.has("_arv"));
  const cab = `<tr>${arv ? `<th class="wla-arv"></th>` : ""}${C.map(c => c.k === "sem" ? S.map(s => `<th class="wla-s ${s.i < 2 ? "blind" : ""}" title="${s.txt}${s.i < 2 ? " · janela de blindagem" : ""}">${s.rot}<small>${String(s.n).padStart(2, "0")}</small></th>`).join("")
    : `<th class="${c.k === "nome" ? "wla-col-atv" : ""}" ${c.dica ? `title="${c.dica}"` : ""}>${c.t}${c.k === "nome" ? `<span class="wla-redim" title="Arraste para ajustar a largura · duplo clique volta ao padrão" onpointerdown="larguraAtvWla(event)" ondblclick="larguraAtvWla(null)"></span>` : ""}</th>`).join("")}<th></th></tr>`;
  const MAX = 300, tar = l.slice(0, estado.wlaMais ? l.length : MAX), fech = wlaFechados();
  // Árvore como no Primavera: resumo recolhido (⊟/⊞) esconde tudo o que está abaixo dele.
  const agr = wlaGrupo() !== "edt", vis = arv ? wlaMontarLinhas(agr ? l : tar, fonte, oc).lin.slice(0, agr && !estado.wlaMais ? MAX : Infinity).filter(a => !(a._anc || []).some(p => fech.has(String(p.id)))) : tar;
  const nv0 = Math.min(...vis.map(a => nvWla(a))), nItem = new Map(vis.map((a, i) => [a, i + 1]));
  // Faixas coloridas à esquerda, uma por nível de resumo acima da linha (como o Primavera P6).
  const rn = x => Math.min(5, Math.max(0, nvWla(x) - nv0)), prof = arv ? Math.max(1, ...vis.map(a => (a._anc || []).length + (a._res ? 1 : 0))) : 0;
  const faixas = a => !arv ? "" : `<td class="wla-arv" style="min-width:${prof * 16}px"><div>${(a._anc || []).map(p => `<i class="wn${rn(p)}"></i>`).join("")}${a._res
    ? `<i class="wn${rn(a)} eu"><button type="button" title="${fech.has(String(a.id)) ? "Expandir" : "Recolher"}" onclick="event.stopPropagation();recolherRamoWla('${esc(String(a.id))}')">${fech.has(String(a.id)) ? "+" : "−"}</button></i>` : ""}</div></td>`;
  const linha = a => {
    if (a._res) return `<tr class="wla-res wla-rn${Math.min(5, Math.max(0, nvWla(a) - nv0))}">${faixas(a)}${C.map(c => c.k === "sem" ? S.map((s, i) => `<td class="wla-s ${i < 2 ? "blind b" + (i + 1) : ""}"></td>`).join("") : `<td class="${c.k === "nome" ? "wla-col-atv" : c.cl || ""}"${c.k === "nome" ? ` title="${esc(a.nome || "")}"` : ""}>${c.k === "item" ? nItem.get(a) : ["sit", "alerta", "m6", "acoes", "obs"].includes(c.k) ? "" : wlaCel(c.k, a)}</td>`).join("")}<td></td></tr>`;
    const s = WLA_SIT[a.sit], ac = wlaAcoesDe(a.id).filter(acaoAberta);
    const cel = c => {
      if (c.k === "sem") return a.sem.map((x, i) => `<td class="wla-s ${i < 2 ? "blind b" + (i + 1) : ""}">${x ? `<i class="wla-bar" style="--c:${s.c}"></i>` : ""}</td>`).join("");
      if (c.k === "item") return `<td class="num mudo">${nItem.get(a) || ""}</td>`;
      if (c.k === "sit") return `<td><span class="wla-sit" style="--c:${s.c};--f:${s.f}">${s.t}</span></td>`;
      if (c.k === "m6") return `<td class="wla-m6">${WLA_M6.map((m, mi) => { const mx = wlaPiorM6(WLA_CRIT.filter(k => k.m6 === m).map(k => a.v[k.k] ?? 1)); return `<button type="button" class="wla-dot-bt" title="${m}: ${WLA_VAL[mx].t} · clique para definir restrição, responsável e data" onclick="event.stopPropagation();dialogoWlaCheck(this.closest('tr').dataset.id,${mi})">${wlaIco(mx)}</button>`; }).join("")}</td>`;
      if (c.k === "acoes") return `<td>${ac.length ? `<b class="${ac.some(x => x.dados.farol === "Impeditivo") ? "ruim" : "laranja"}">${ac.length}</b>` : ""}</td>`;
      if (c.k === "nome") return `<td class="wla-col-atv" title="${esc(a.nome || "")}">${esc(a.nome)}</td>`; // como no Cronograma: uma linha, sem recuo (a árvore mostra o nível)
      if (c.k === "fim") return `<td class="${a.atrasada ? "ruim" : ""}" title="${a.vencida ? "Término já passou e a atividade não foi concluída" : a.fimLB != null ? "Término LB " + dataBR(isoDia(a.fimLB)) : ""}">${dtWla(a.fim)}${a.vencida ? " ⚠" : ""}</td>`;
      return `<td class="${c.cl || ""}">${wlaCel(c.k, a)}</td>`;
    };
    return `<tr class="wla-${a.sit}" data-id="${esc(a.id)}" onclick="dialogoWlaCheck(this.dataset.id)">${faixas(a)}${C.map(cel).join("")}
      <td><button class="bt-ic" title="${ver ? "Analisar restrições" : "Ver restrições"}">🔍</button></td></tr>`;
  };
  const html = wlaAvisoBanco() + filtros + `<div class="cartao wla-tab-box" style="${wlaCoresCss()}"><div class="wla-legenda">${[1, 2, 3, 0].map(n => `<span>${wlaIco(n)}${WLA_VAL[n].t}</span>`).join("")}<span class="mudo">· S1 e S2 = janela de blindagem (só entra o que está liberado)</span></div>
    <div class="wla-rolagem"><table class="wla-tab wla-look" style="zoom:${zoomWla()};${larguraAtv() ? `--wla-atv:${larguraAtv()}px` : ""}"><thead>${cab}</thead><tbody>${vis.map(linha).join("") || `<tr><td colspan="40" class="mudo">Nenhuma atividade com esses filtros.</td></tr>`}</tbody></table></div>
    <div class="wla-rodape"><span class="wla-zoom-mini" title="Zoom da tabela"><button onclick="mudarZoomWla(-1)" aria-label="Diminuir zoom">−</button><button class="pct" onclick="mudarZoomWla(0)" title="Voltar a 100%">${Math.round(zoomWla() * 100)}%</button><button onclick="mudarZoomWla(1)" aria-label="Aumentar zoom">+</button></span>
    ${l.length > tar.length ? `<button class="bt-sec" onclick="estado.wlaMais=true;desenhar()">Mostrar todas (${l.length})</button>` : ""}</div></div>`;
  return { titulo: "6WLA · Lookahead de 6 semanas", sub, acoes: wlaAcoesTopo(`<button class="bt-sec" onclick="dialogoWlaColunas()">▦ Colunas${oc.size ? ` (${COLS_WLA.filter(c => oc.has(c.k)).length} ocultas)` : ""}</button>`) + `<button class="bt-sec" onclick="exportarWlaPdf()" title="PDF do que está na tela (filtros e colunas), com o cabeçalho em todas as folhas">📄 Exportar PDF</button>`, html };
}
// ---- Colunas do Lookahead (as da planilha do cronograma) e ocultar/mostrar
const COLS_WLA = [
  { k: "item", t: "Item", dica: "Número da linha (atividades e resumos), para contar quantas linhas tem", cl: "num" },
  { k: "edt", t: "ID", dica: "EDT do cronograma", cl: "mono" }, { k: "id", t: "ID Exclusiva", cl: "mono" }, { k: "alerta", t: "Alerta Restrição" },
  { k: "nome", t: "Atividade", fixa: true }, { k: "disc", t: "Disciplina" }, { k: "tag", t: "TAG" }, { k: "prio", t: "Prioridades" },
  { k: "pctT", t: "% trabalho concluído", cl: "num" }, { k: "pct", t: "% Concluído", cl: "num" }, { k: "iniLB", t: "Início LB" }, { k: "fimLB", t: "Término LB" },
  { k: "ini", t: "Início" }, { k: "fim", t: "Término" },
  { k: "status", t: "Status da Atividade" }, { k: "sem", t: "Semanas S1 a S6" }, { k: "sit", t: "Situação" }, { k: "m6", t: "6M+S", dica: "Método, Medida, Material, Máquina, Mão de obra, Meio ambiente, Segurança" }, { k: "acoes", t: "Ações" },
  { k: "obs", t: "Observação", cl: "wla-col-obs", dica: "Ação / observação geral da análise de restrições" },
  { k: "prog", t: "Programar", dica: "PROG. = dentro das 6 semanas a partir da data de status; NP = não programada" }];
function wlaColsOcultas() { try { return new Set(JSON.parse(localStorage.getItem("vertice_wla_cols") || "[]")); } catch (e) { return new Set(estado.wlaOcultas || []); } }
function wlaGuardarCols(s) { estado.wlaOcultas = [...s]; try { localStorage.setItem("vertice_wla_cols", JSON.stringify([...s])); } catch (e) {} }
function wlaCol(k, ver) { const s = wlaColsOcultas(); ver ? s.delete(k) : s.add(k); wlaGuardarCols(s); desenhar(); }
function wlaColsTodas(ver) { wlaGuardarCols(ver ? new Set() : new Set(COLS_WLA.filter(c => !c.fixa).map(c => c.k))); desenhar(); dialogoWlaColunas(); }
function dialogoWlaColunas() {
  const oc = wlaColsOcultas(), ck = (k, t, fixa) => `<label class="wla-colck"><input type="checkbox" ${fixa ? "checked disabled" : oc.has(k) ? "" : "checked"} onchange="wlaCol('${k}',this.checked)">${t}</label>`;
  dialogo("Colunas do Lookahead", `<p class="mudo" style="margin-top:0">Desmarque para ocultar. Fica guardado neste navegador.</p>
    <div class="wla-colgrade">${COLS_WLA.map(c => ck(c.k, c.t, c.fixa)).join("")}</div>
    <hr style="border:0;border-top:1px solid var(--line);margin:12px 0">${ck("_arv", "Mostrar os resumos (hierarquia do cronograma)")}
    <p style="margin-bottom:0"><button class="bt-sec" onclick="wlaColsTodas(true)">Mostrar todas</button> <button class="bt-sec" onclick="wlaColsTodas(false)">Só Atividade</button></p>`, [{ texto: "Fechar", classe: "primario" }]);
}
const dtWla = d => d == null ? "" : dataBR(isoDia(d));
/** Status da atividade, sempre calculado pelo avanço e pelas datas (a coluna da planilha ficava velha:
 *  mostrava "Concluída" em atividades com 55–99%). Concluída só com 100%; sem avanço e começando depois da
 *  data de status = Tarefa futura; término antes da data de status ou depois da LB = Atrasada. */
function wlaStatusAtv(a) {
  const p = Math.max(Number(a.pct) || 0, Number(a.pctT) || 0);
  if (p >= 100) return "Concluída";
  const st = diaDe(wlaStatus());
  if (p <= 0 && a.ini != null && a.ini >= st) return "Tarefa futura";
  if ((a.fim != null && a.fim < st) || (a.fimLB != null && a.fim != null && a.fim > a.fimLB)) return "Atrasada";
  return p > 0 ? "Em andamento" : "No prazo";
}
/** Alerta de restrição calculado pela análise no sistema (sempre atualizado). */
const wlaAlerta = a => a.sit === "travada" ? "⚠ RESTRIÇÃO" : a.sit === "atencao" ? "⚠ REVISAR" : "";
function wlaCel(k, a) {
  switch (k) {
    case "prog": return a._res ? "" : a.prog ? `<b class="wla-prog">PROG.</b>` : `<span class="wla-np">NP</span>`;
    case "obs": return esc(wlaItem("c:" + a.id)?.dados?.obs || ""); case "nome": return esc(a.nome || ""); case "edt": return esc(a.edt || ""); case "id": return a._grp ? "" : esc(a.id || ""); case "disc": return esc(a.dsc ?? wlaDisc(a.disc)); case "tag": return esc(a.tag || ""); case "prio": return esc(a.prio || "");
    case "alerta": { const t = wlaAlerta(a); return t ? `<span class="wla-alerta ${a.sit}">${t}</span>` : ""; }
    case "pctT": return a.pctT == null ? "" : num(a.pctT, 0) + "%"; case "pct": return num(a.pct || 0, 0) + "%";
    case "iniLB": return dtWla(a.iniLB); case "fimLB": return dtWla(a.fimLB); case "ini": return dtWla(a.ini); case "fim": return dtWla(a.fim);
    case "status": { const t = wlaStatusAtv(a), n = normItem(t); return `<span class="wla-st ${/ATRAS/.test(n) ? "ruim" : /CONCLU/.test(n) ? "ok" : /PRAZO|ANDAMENT/.test(n) ? "prazo" : ""}">${esc(t)}</span>`; }
  }
  return "";
}
/** Resumos recolhidos na árvore do Lookahead (guardado no aparelho). */
function wlaFechados() { if (!estado.wlaFech) { let x = []; try { x = JSON.parse(localStorage.getItem("vertice_wla_fech") || "[]"); } catch (e) {} estado.wlaFech = new Set(x); } return estado.wlaFech; }
function recolherRamoWla(id) {
  const f = wlaFechados(); f.has(id) ? f.delete(id) : f.add(id);
  try { localStorage.setItem("vertice_wla_fech", JSON.stringify([...f])); } catch (e) {}
  desenhar();
}
/** Nível da estrutura; 0 é a linha do projeto (Id exclusiva 0) e vale como nível, não como vazio. */
const nvWla = (a, pad = 1) => { const n = Number(a.nivel); return a.nivel !== "" && a.nivel != null && Number.isFinite(n) ? n : pad; };
/** Põe os resumos (na ordem do cronograma) acima das atividades que aparecem, só os que têm alguma atividade visível. */
function wlaArvore(vis, todas) {
  const porId = new Map(vis.map(a => [String(a.id), a])), out = [], pilha = [], usados = new Set();
  for (const a of todas) {
    const n = nvWla(a);
    while (pilha.length && nvWla(pilha[pilha.length - 1]) >= n) pilha.pop();
    if (a.res) { pilha.push({ ...a, _res: true, _anc: pilha.slice() }); continue; }
    const t = porId.get(String(a.id)); if (!t || usados.has(t.id)) continue;
    t._anc = pilha.slice();
    pilha.forEach(p => { if (!p._saiu) { p._saiu = true; out.push(p); } });
    out.push(t); usados.add(t.id);
  }
  vis.forEach(t => { if (!usados.has(t.id)) out.push(t); });
  return out;
}
const ordemDiscWla = d => { const i = ["HH - NOVO ESCOPO", "ESTRUTURAS METÁLICAS", "CALDEIRARIA", "EQUIPAMENTOS - PRÉDIO E CTs", "EQUIPAMENTOS", "TUBULAÇÃO", "ELÉTRICA", "TAPAMENTO E COBERTURA"].indexOf(d); return i < 0 ? 99 : i; };

// ---- Análise de restrições de uma atividade (checklist 6M+S da cartilha)
// Marcou 2 ou 3: abre ali mesmo os campos da ação (quem, empresa, data de tratativa, onde, o quê) e a ação já nasce completa no Plano de ação.
const tipoCritWla = c => `${c.setor} - ${c.rot}`;
/** Ação aberta ligada a um critério (criada no sistema ou importada com o mesmo tipo de restrição). */
function wlaAcaoDoCrit(id, c) {
  const ab = wlaAcoesDe(id).filter(acaoAberta), t = normItem(tipoCritWla(c));
  return ab.find(x => x.dados.crit === c.k) || ab.find(x => normItem(x.dados.tipo || "") === t);
}
function dialogoWlaCheck(id, m6 = -1) {
  const a = wlaJanela().find(x => String(x.id) === String(id)) || wlaFonte().l.find(x => String(x.id) === String(id)); if (!a) return;
  const v = wlaValores(id), obs = wlaItem("c:" + id)?.dados?.obs || "", so = soLeFerr("wla"), ac = wlaAcoesDe(id), ind = wlaIndicadores();
  const dl = (idl, ops) => `<datalist id="${idl}">${[...new Set(ops.filter(Boolean))].sort().map(o => `<option value="${esc(o)}">`).join("")}</datalist>`;
  const trat = c => {
    const x = wlaAcaoDoCrit(id, c)?.dados || {}, k = c.k, dis = so ? "disabled" : "";
    return `<div class="wla-trat" data-k="${k}"><div class="wla-trat-g">
      <label>Responsável (quem)<input data-f="quem" list="wlQuens" value="${esc(x.quem || "")}" placeholder="${esc(c.resp)}" ${dis}></label>
      <label>Empresa<input data-f="empresa" list="wlEmps" value="${esc(x.empresa || "")}" ${dis}></label>
      <label>Data de tratativa<input type="date" data-f="quando" value="${esc(x.reprog || x.quando || "")}" ${dis}></label>
      <label>Onde<input data-f="onde" value="${esc(x.onde || a.tag || "")}" ${dis}></label></div>
      <label>O quê (ação para remover)<input data-f="oque" value="${esc(x.oque || c.perg.replace(/\?$/, ""))}" ${dis}></label></div>`;
  };
  const grupos = WLA_M6.map((m, mi) => `<fieldset class="wla-grupo" data-m="${mi}"><legend>${m}</legend>${WLA_CRIT.filter(c => c.m6 === m).map(c => {
    const x = v[c.k] ?? 1;
    return `<div class="wla-crit-b ${x === 2 || x === 3 ? "com-rest" : ""}"><div class="wla-crit"><div class="wla-crit-txt"><b>${esc(c.perg)}</b><small>${esc(c.setor)} · Remoção: ${esc(c.resp)} · Se não remover: ${esc(c.imp)}</small>
        ${c.cart ? `<details><summary>Perguntas da cartilha</summary><div>${esc(c.cart).replace(/\n/g, "<br>")}</div></details>` : ""}</div>
      <div class="wla-opcoes" data-k="${c.k}" data-v="${x}">${[1, 2, 3, 0].map(n => `<button type="button" class="${n === x ? "sel" : ""}" data-n="${n}" style="--c:${WLA_VAL[n].c}" ${so ? "disabled" : ""} onclick="marcarWla(this,${n})" title="${n} - ${WLA_VAL[n].t}">${wlaIco(n)}</button>`).join("")}</div></div>${trat(c)}</div>`;
  }).join("")}</fieldset>`).join("");
  const nRest = mi => WLA_CRIT.filter(c => c.m6 === WLA_M6[mi] && (v[c.k] === 2 || v[c.k] === 3)).length;
  const abas = `<div class="wla-abas-m6"><button type="button" class="${m6 < 0 ? "sel" : ""}" onclick="wlaAbaM6(this,-1)">Todos</button>${WLA_M6.map((m, mi) => `<button type="button" class="${m6 === mi ? "sel" : ""}" onclick="wlaAbaM6(this,${mi})">${WLA_M6_DE[m]}${nRest(mi) ? ` <b>${nRest(mi)}</b>` : ""}</button>`).join("")}</div>`;
  const acoesHtml = ac.length ? `<div class="wla-acs"><b>Plano de ação desta atividade</b>${ac.map(x => `<div class="wla-ac ${acaoAberta(x) ? "" : "ok"}"><span class="wla-farol f${WLA_FAROL.indexOf(x.dados.farol)}">${esc(x.dados.farol || "")}</span>${esc(x.dados.oque || "")}<small>${esc(x.dados.quem || "")}${prazoAcao(x) ? " · " + dataBR(prazoAcao(x)) : ""}</small></div>`).join("")}</div>` : "";
  dialogo(`${esc(a.id)} · ${esc(a.nome)}`, `<p class="mudo" style="margin-top:0">${esc(wlaDisc(a.disc))}${a.tag ? " · " + esc(a.tag) : ""} · ${a.ini != null ? dataBR(isoDia(a.ini)) : ""} a ${dataBR(isoDia(a.fim))} · ${num(a.pct || 0, 0)}% concluído</p>
    <div class="wla-legenda">${[1, 2, 3, 0].map(n => `<span>${wlaIco(n)}${n} - ${WLA_VAL[n].t}</span>`).join("")}</div>
    ${so ? "" : `<p class="mudo" style="font-size:13px;margin:6px 0">Marcou <b>2</b> ou <b>3</b>: preencha o responsável e a data de tratativa ali mesmo. A ação vai para o <b>Plano de ação</b> com todas as colunas preenchidas.</p>`}
    ${abas}<div class="wla-grupos" data-aba="${m6}">${grupos}</div>${acoesHtml}
    ${dl("wlQuens", ind.A.map(x => x.dados.quem))}${dl("wlEmps", ["PAREX", "VALE", ...ind.A.map(x => x.dados.empresa)])}
    <label>Ação / observação geral<textarea id="wlaObs" rows="2" ${so ? "disabled" : ""}>${esc(obs)}</textarea></label>`,
    so ? [{ texto: "Fechar" }] : [{ texto: "Cancelar" }, { texto: "Tudo sem restrição", acao: () => { document.querySelectorAll("#dlg .wla-grupos fieldset:not([hidden]) .wla-opcoes").forEach(o => marcarWla(o.querySelector("button"), 1)); return false; } },
      { texto: "Salvar", classe: "primario", acao: () => gravarWlaCheck(a, v) }]);
  document.getElementById("dlg").classList.add("largo");
  wlaAbaM6(null, m6);
}
function wlaAbaM6(b, mi) {
  document.querySelectorAll("#dlg .wla-abas-m6 button").forEach((x, i) => x.classList.toggle("sel", i === mi + 1));
  document.querySelectorAll("#dlg .wla-grupos fieldset").forEach(f => f.hidden = mi >= 0 && Number(f.dataset.m) !== mi);
}
function marcarWla(b, n) {
  const o = b.closest(".wla-opcoes"); o.dataset.v = n;
  o.querySelectorAll("button").forEach(x => x.classList.toggle("sel", Number(x.dataset.n) === n));
  const bl = o.closest(".wla-crit-b"); if (bl) { bl.classList.toggle("com-rest", n === 2 || n === 3); if (n === 2 || n === 3) bl.querySelector('[data-f="quem"]')?.focus(); }
}
/** Salva o checklist e cria/atualiza a ação de cada restrição (2/3) com responsável e data; o que voltou a 0/1 tem a ação concluída. */
function gravarWlaCheck(a, antes) {
  const v = {}, agora = new Date().toISOString(), regs = [], falta = [];
  document.querySelectorAll("#dlg .wla-opcoes").forEach(o => { const n = Number(o.dataset.v); if (n !== 1) v[o.dataset.k] = n; });
  const obs = val("wlaObs").trim();
  WLA_CRIT.forEach(c => {
    const n = v[c.k] ?? 1, ex = wlaAcaoDoCrit(a.id, c), bl = document.querySelector(`#dlg .wla-trat[data-k="${c.k}"]`);
    if (n === 2 || n === 3) {
      const g = f => (bl?.querySelector(`[data-f="${f}"]`)?.value || "").trim();
      if (!g("quem") || !g("quando")) { falta.push(c.perg); return; }
      const x = ex?.dados || {};
      const quando = x.quando && x.quando !== g("quando") ? x.quando : g("quando"), reprog = x.quando && x.quando !== g("quando") ? g("quando") : (x.reprog || "");
      regs.push({ id: ex?.id || novoId(), tipo: "acao", atualizado_em: agora, dados: { ...x, id_ativ: String(a.id), atividade: a.nome, ativo: a.tag || "", disc: a.disc || "",
        ini: a.ini != null ? isoDia(a.ini) : "", fim: a.fim != null ? isoDia(a.fim) : "", oque: g("oque") || c.perg.replace(/\?$/, ""), quem: g("quem").toUpperCase(), empresa: g("empresa").toUpperCase(),
        quando, reprog, onde: g("onde"), crit: c.k, m6: WLA_M6_DE[c.m6], setor: c.setor, tipo: tipoCritWla(c), farol: n === 3 ? "Impeditivo" : "Não impeditivo", criado: x.criado || hoje(), por: estado.perfil?.nome || "" } });
    } else if (ex && ((antes[c.k] ?? 1) === 2 || (antes[c.k] ?? 1) === 3)) {
      regs.push({ ...ex, atualizado_em: agora, dados: { ...ex.dados, concluida: hoje(), farol: "Concluído" } });
    }
  });
  if (falta.length) { aviso(`Falta responsável ou data de tratativa em: ${falta.slice(0, 3).join(" · ")}${falta.length > 3 ? ` (+${falta.length - 3})` : ""}`); return false; }
  const reg = { id: "c:" + a.id, tipo: "check", dados: { id_ativ: String(a.id), nome: a.nome, disc: a.disc || "", tag: a.tag || "", v, obs, por: estado.perfil?.nome || "" }, atualizado_em: agora };
  const novas = regs.filter(r => !wlaItem(r.id)).length, concl = regs.filter(r => r.dados.farol === "Concluído").length;
  gravarWlaItens([reg, ...regs]).then(ok => ok && aviso(`Análise salva.${novas ? ` ${novas} ação(ões) nova(s) no Plano de ação.` : ""}${regs.length - novas - concl > 0 ? ` ${regs.length - novas - concl} atualizada(s).` : ""}${concl ? ` ${concl} concluída(s).` : ""}`));
}
/** Grava (upsert) vários itens do 6WLA em lotes e atualiza a tela. */
async function gravarWlaItens(regs, silencioso) {
  for (let i = 0; i < regs.length; i += 300) {
    const { error } = await sb.from("wla_itens").upsert(regs.slice(i, i + 300));
    if (error) { const falta = /wla_itens|does not exist|schema cache|relation/i.test(error.message || ""); aviso(falta ? "Falta criar a tabela do 6WLA: rode backend/supabase/6wla.sql no SQL Editor do Supabase." : traduzir(error.message)); if (falta) { estado.dados.faltaWla = true; desenhar(); } return false; }
  }
  const ids = new Set(regs.map(r => r.id));
  estado.dados.wla = (estado.dados.wla || []).filter(x => !ids.has(x.id)).concat(regs);
  estado.dados.faltaWla = false;
  if (!silencioso) desenhar();
  return true;
}

// ---- Tela 2: Plano de ação
function telaWlaAcoes() {
  const ind = wlaIndicadores(), f = { sit: "todas" }, q = "", adm = podeEditarFerr("wla"); // filtros agora no menu de cada coluna (pedido do MARLON, 26/11/2026)
  let l = ind.A.filter(a => ({ abertas: acaoAberta(a), atrasadas: acaoAtrasada(a), imp: acaoAberta(a) && a.dados.farol === "Impeditivo", concl: !acaoAberta(a), todas: true })[f.sit || "abertas"])
    .filter(a => (!f.quem || a.dados.quem === f.quem) && (!f.empresa || a.dados.empresa === f.empresa) && (!f.disc || a.dados.disc === f.disc) && (!f.m6 || a.dados.m6 === f.m6))
    .filter(a => !q || normItem(Object.values(a.dados).join(" ")).includes(q));
  l.sort((a, b) => String(prazoAcao(a) || "9999").localeCompare(String(prazoAcao(b) || "9999")));
  const situacao = a => !acaoAberta(a) ? `<span class="wla-st ok">Concluída</span>` : acaoAtrasada(a) ? `<span class="wla-st atr">Atrasada</span>` : `<span class="wla-st prz">No prazo</span>`;
  const ocA = wlaColsOcultasA(), CA = COLS_WLA_A.filter(c => c.fixa || !ocA.has(c.k));
  const celA = (k, a) => { const d = a.dados; switch (k) {
    case "id": return `<td class="mono">${esc(d.id_ativ || "")}</td>`; case "ativo": return `<td>${esc(d.ativo || "")}</td>`; case "atv": return `<td class="wla-col-atv">${esc(d.atividade || "")}</td>`;
    case "oque": return `<td class="wla-col-oq">${esc(d.oque || "")}${d.obs ? `<small>${esc(d.obs)}</small>` : ""}</td>`; case "quem": return `<td>${esc(d.quem || "")}</td>`; case "empresa": return `<td>${esc(d.empresa || "")}</td>`;
    case "criado": return `<td class="wla-criada">${d.criado ? dataBR(d.criado) : ""}</td>`; case "quando": return `<td>${d.quando ? dataBR(d.quando) : ""}</td>`; case "reprog": return `<td>${d.reprog ? dataBR(d.reprog) : ""}</td>`;
    case "concl": return `<td>${d.concluida ? dataBR(d.concluida) : ""}</td>`; case "m6": return `<td>${esc(d.m6 || "")}</td>`; case "tipo": return `<td>${esc(d.tipo || "")}</td>`; case "disc": return `<td>${esc(wlaDisc(d.disc))}</td>`;
    case "farol": return `<td><span class="wla-farol f${WLA_FAROL.indexOf(d.farol)}">${esc(d.farol || "")}</span></td>`; case "sit": return `<td>${situacao(a)}</td>`; } return "<td></td>"; };
  const linha = a => { const idj = esc(a.id);
    return `<tr>${CA.map(c => celA(c.k, a)).join("")}
      <td class="wla-bts">${adm ? `${acaoAberta(a) ? `<button class="bt-ic" title="Concluir hoje" onclick="gravarWlaConcluir('${idj}')">✔️</button>` : ""}<button class="bt-ic" title="Editar" onclick="dialogoWlaAcao('${idj}')">✏️</button><button class="bt-ic" title="Excluir" onclick="excluirWlaAcao('${idj}')">🗑️</button>` : ""}</td></tr>`; };
  const html = wlaAvisoBanco() + `<div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab"><thead><tr>${CA.map(c => `<th class="${c.cl || ""}" ${c.dica ? `title="${c.dica}"` : ""}>${c.t}</th>`).join("")}<th></th></tr></thead>
    <tbody>${l.slice(0, estado.wlaMaisA ? l.length : 300).map(linha).join("") || `<tr><td colspan="16" class="mudo">Nenhuma ação com esses filtros.</td></tr>`}</tbody></table></div>
    ${l.length > 300 && !estado.wlaMaisA ? `<button class="bt-sec" style="margin-top:8px" onclick="estado.wlaMaisA=true;desenhar()">Mostrar todas (${l.length})</button>` : ""}</div>`;
  return { titulo: "6WLA · Plano de ação", sub: "Remoção das restrições: o quê, quem, quando. Prazo vencido sem conclusão = atrasada.", acoes: (adm ? `<button class="primario" onclick="dialogoWlaAcao()">＋ Nova ação</button>` : "") + wlaAcoesTopo(`<button class="bt-sec" onclick="dialogoWlaColunasA()">▦ Colunas${ocA.size ? ` (${COLS_WLA_A.filter(c => ocA.has(c.k)).length} ocultas)` : ""}</button>`), html };
}
// ---- Colunas do Plano de ação (ocultar/mostrar, guardado no aparelho)
const COLS_WLA_A = [{ k: "id", t: "ID" }, { k: "ativo", t: "Ativo" }, { k: "atv", t: "Atividade", cl: "wla-col-atv" }, { k: "oque", t: "O quê", cl: "wla-col-oq", fixa: true }, { k: "quem", t: "Quem" }, { k: "empresa", t: "Empresa" },
  { k: "criado", t: "Criada em", dica: "Preenchida automaticamente com o dia em que a ação foi criada" }, { k: "quando", t: "Quando" }, { k: "reprog", t: "Reprogramada" }, { k: "concl", t: "Concluída" },
  { k: "m6", t: "6M+S" }, { k: "tipo", t: "Tipo de restrição" }, { k: "disc", t: "Disciplina" }, { k: "farol", t: "Farol" }, { k: "sit", t: "Situação" }];
function wlaColsOcultasA() { try { return new Set(JSON.parse(localStorage.getItem("vertice_wla_cols_a") || "[]")); } catch (e) { return new Set(estado.wlaOcultasA || []); } }
function wlaGuardarColsA(s) { estado.wlaOcultasA = [...s]; try { localStorage.setItem("vertice_wla_cols_a", JSON.stringify([...s])); } catch (e) {} }
function wlaColA(k, ver) { const s = wlaColsOcultasA(); ver ? s.delete(k) : s.add(k); wlaGuardarColsA(s); desenhar(); }
function wlaColsTodasA(ver) { wlaGuardarColsA(ver ? new Set() : new Set(COLS_WLA_A.filter(c => !c.fixa).map(c => c.k))); desenhar(); dialogoWlaColunasA(); }
function dialogoWlaColunasA() {
  const oc = wlaColsOcultasA();
  dialogo("Colunas do Plano de ação", `<p class="mudo" style="margin-top:0">Desmarque para ocultar. Fica guardado neste navegador.</p>
    <div class="wla-colgrade">${COLS_WLA_A.map(c => `<label class="wla-colck"><input type="checkbox" ${c.fixa ? "checked disabled" : oc.has(c.k) ? "" : "checked"} onchange="wlaColA('${c.k}',this.checked)">${c.t}</label>`).join("")}</div>
    <p style="margin-bottom:0"><button class="bt-sec" onclick="wlaColsTodasA(true)">Mostrar todas</button> <button class="bt-sec" onclick="wlaColsTodasA(false)">Só O quê</button></p>`, [{ texto: "Fechar", classe: "primario" }]);
}
function dialogoWlaAcao(id) {
  if (soLeFerr("wla")) return;
  const x = wlaItem(id)?.dados || { farol: "Impeditivo", empresa: "" }, ind = wlaIndicadores();
  const dl = (idl, ops) => `<datalist id="${idl}">${[...new Set(ops.filter(Boolean))].sort().map(o => `<option value="${esc(o)}">`).join("")}</datalist>`;
  const atvs = wlaJanela(), criado = x.criado || hoje();
  dialogo(id ? "Editar ação" : "Nova ação do 6WLA", `
    <p class="mudo" style="margin:0 0 6px">Criada em <b>${dataBR(criado)}</b>${id ? "" : " (data de hoje, automática)"}</p>
    <div class="linha-campos"><label>ID da atividade<input id="waId" list="waIds" value="${esc(x.id_ativ || "")}" onchange="wlaPreencherAtv(this.value)"></label><label>Ativo / TAG<input id="waAtivo" value="${esc(x.ativo || "")}"></label></div>
    ${dl("waIds", atvs.map(a => String(a.id)))}
    <label>Atividade<input id="waAtv" value="${esc(x.atividade || "")}"></label>
    <label>O quê (restrição e ação para remover)<textarea id="waOque" rows="3">${esc(x.oque || "")}</textarea></label>
    <div class="linha-campos"><label>Quem<input id="waQuem" list="waQuens" value="${esc(x.quem || "")}"></label><label>Empresa<input id="waEmp" list="waEmps" value="${esc(x.empresa || "")}"></label><label>Onde<input id="waOnde" value="${esc(x.onde || "")}"></label></div>
    ${dl("waQuens", ind.A.map(a => a.dados.quem))}${dl("waEmps", ["PAREX", "VALE", ...ind.A.map(a => a.dados.empresa)])}
    <div class="linha-campos"><label>Quando (data prometida)<input type="date" id="waQuando" value="${esc(x.quando || "")}"></label><label>Reprogramada<input type="date" id="waReprog" value="${esc(x.reprog || "")}"></label><label>Concluída em<input type="date" id="waConcl" value="${esc(x.concluida || "")}"></label></div>
    <div class="linha-campos"><label>6M+S<select id="waM6">${WLA_M6_ACAO.map(o => `<option ${x.m6 === o ? "selected" : ""}>${o}</option>`).join("")}</select></label>
      <label>Setor<input id="waSetor" list="waSetores" value="${esc(x.setor || "")}"></label><label>Farol<select id="waFarol">${WLA_FAROL.map(o => `<option ${x.farol === o ? "selected" : ""}>${o}</option>`).join("")}</select></label></div>
    ${dl("waSetores", WLA_SETORES)}${dl("waTipos", WLA_TIPOS.concat(WLA_CRIT.map(c => `${c.setor} - ${c.rot}`)))}
    <div class="linha-campos"><label>Tipo de restrição<input id="waTipo" list="waTipos" value="${esc(x.tipo || "")}"></label><label>Disciplina<input id="waDisc" value="${esc(x.disc || "")}"></label></div>
    <label>Ação / observação<textarea id="waObs" rows="2">${esc(x.obs || "")}</textarea></label>`, [
    { texto: "Cancelar" },
    { texto: "Salvar", classe: "primario", acao: () => {
      const oque = val("waOque").trim(); if (!oque) { aviso("Descreva o quê."); return false; }
      const concl = val("waConcl");
      const d = { ...x, criado, id_ativ: val("waId").trim(), ativo: val("waAtivo").trim(), atividade: val("waAtv").trim(), oque, quem: val("waQuem").trim(), empresa: val("waEmp").trim(), onde: val("waOnde").trim(),
        quando: val("waQuando"), reprog: val("waReprog"), concluida: concl, m6: val("waM6"), setor: val("waSetor").trim(), farol: concl ? "Concluído" : val("waFarol") === "Concluído" ? "Não impeditivo" : val("waFarol"),
        tipo: val("waTipo").trim(), disc: val("waDisc").trim(), obs: val("waObs").trim() };
      if (!concl && val("waFarol") === "Concluído") { d.concluida = hoje(); d.farol = "Concluído"; }
      const idA = id || novoId(), rc = !x.concluida && x.farol !== "Concluído" ? checkResolvidoWla(idA, d) : null;
      gravarWlaItens([{ id: idA, tipo: "acao", dados: d, atualizado_em: new Date().toISOString() }, ...(rc ? [rc] : [])]).then(ok => ok && aviso(rc ? "Ação concluída: a restrição ficou como resolvida no Lookahead." : "Ação salva."));
    } }]);
  document.getElementById("dlg").classList.add("largo");
}
function wlaPreencherAtv(id) {
  const a = wlaFonte().l.find(x => String(x.id) === String(id).trim()); if (!a) return;
  const p = (k, v) => { const el = document.getElementById(k); if (el && !el.value) el.value = v || ""; };
  p("waAtv", a.nome); p("waAtivo", a.tag); p("waDisc", a.disc);
}
function gravarWlaConcluir(id) {
  const x = wlaItem(id); if (!x) return;
  const d = { ...x.dados, concluida: hoje(), farol: "Concluído" }, rc = checkResolvidoWla(id, d);
  gravarWlaItens([{ ...x, dados: d, atualizado_em: new Date().toISOString() }, ...(rc ? [rc] : [])]).then(ok => ok && aviso(rc ? "Ação concluída hoje: a restrição ficou com a bandeira azul (resolvida) no Lookahead." : "Ação concluída hoje (data de solução preenchida)."));
}
/** Baixa no Plano de ação (pedido do MARLON, 25/11/2026): a restrição daquela ação vira 0 = Resolvido no Lookahead,
 *  se não sobrar outra ação aberta do mesmo critério na atividade. Devolve o registro do checklist a gravar (ou null). */
function checkResolvidoWla(idAcao, d) {
  if (!d.id_ativ || (!d.concluida && d.farol !== "Concluído")) return null;
  const c = WLA_CRIT.find(k => k.k === d.crit) || WLA_CRIT.find(k => normItem(tipoCritWla(k)) === normItem(d.tipo || "")); if (!c) return null;
  const outra = wlaAcoesDe(d.id_ativ).some(a => a.id !== idAcao && acaoAberta(a) && (a.dados.crit === c.k || normItem(a.dados.tipo || "") === normItem(tipoCritWla(c))));
  const ck = wlaItem("c:" + d.id_ativ), v = { ...(ck?.dados?.v || {}) };
  if (outra || v[c.k] === 0) return null;
  v[c.k] = 0;
  const a = wlaFonte().l.find(x => String(x.id) === String(d.id_ativ)) || {};
  return { id: "c:" + d.id_ativ, tipo: "check", atualizado_em: new Date().toISOString(),
    dados: { id_ativ: String(d.id_ativ), nome: a.nome || d.atividade || "", disc: a.disc || d.disc || "", tag: a.tag || d.ativo || "", obs: "", ...(ck?.dados || {}), v, por: estado.perfil?.nome || "" } };
}
async function excluirWlaAcao(id) {
  const x = wlaItem(id); if (!x || !confirm(`Excluir a ação "${(x.dados.oque || "").slice(0, 60)}"?`)) return;
  const { error } = await sb.from("wla_itens").delete().eq("id", id);
  if (error) return aviso(traduzir(error.message));
  estado.dados.wla = estado.dados.wla.filter(i => i.id !== id); desenhar(); aviso("Ação excluída.");
}

// ---- Tela 3: Painel (o Dashboard da planilha)
// ---- Gráficos para leitura direta (pedido do MARLON, 18/11/2026: "direto até para um leigo")
/** Cartão de gráfico: pergunta no título, a resposta em uma frase e o gráfico logo abaixo. */
function cartaoGraf(titulo, frase, corpo, rodape) {
  return `<div class="cartao gl-cartao"><h3>${titulo}</h3>${frase ? `<p class="gl-frase">${frase}</p>` : ""}${corpo}${rodape ? `<p class="gl-rodape">${rodape}</p>` : ""}</div>`;
}
/** Barras deitadas, maior primeiro, com o número e a % escritos ao lado. */
function barrasGL(linhas, { cor = "#1762FD", total, max, vazio = "Nada para mostrar." } = {}) {
  const l = linhas.filter(x => x.n > 0); if (!l.length) return `<p class="mudo">${vazio}</p>`;
  const mx = max || Math.max(...l.map(x => x.n)), tot = total ?? l.reduce((s, x) => s + x.n, 0);
  return `<div class="gl-barras">${l.map(x => `<div class="gl-linha"><span class="gl-rot" title="${esc(x.t)}">${esc(x.t)}</span>
    <span class="gl-trilho"><i style="width:${Math.max(2, x.n / mx * 100)}%;background:${x.cor || cor}"></i></span>
    <b class="gl-val">${numInt(x.n)}${tot ? `<small>${num(x.n / tot * 100, 0)}%</small>` : ""}</b></div>`).join("")}</div>`;
}
/** Uma barra só dividida em partes (100%), com legenda grande: bom para "de cada 10, quantos…". */
function barraPartes(partes) {
  const tot = partes.reduce((s, p) => s + p.n, 0); if (!tot) return `<p class="mudo">Nada para mostrar.</p>`;
  return `<div class="gl-partes">${partes.filter(p => p.n).map(p => `<i style="flex:${p.n};background:${p.cor}" title="${esc(p.t)}: ${p.n}">${p.n / tot >= .08 ? num(p.n / tot * 100, 0) + "%" : ""}</i>`).join("")}</div>
    <div class="gl-leg">${partes.map(p => `<div><i style="background:${p.cor}"></i><b>${numInt(p.n)}</b><span>${esc(p.t)}</span></div>`).join("")}</div>`;
}
/** Colunas em pé (semanas/dias), empilhadas, com o total em cima de cada coluna. */
function colunasGL(cols, series, { linha } = {}) {
  const mx = Math.max(1, ...cols.map(c => c.v.reduce((s, x) => s + x, 0)), ...(linha ? cols.map(c => c.ref || 0) : [])) * (linha ? 1.12 : 1);
  return `<div class="gl-cols">${cols.map(c => { const t = c.v.reduce((s, x) => s + x, 0);
    return `<div class="gl-col"><b>${numInt(t)}</b><div class="gl-pilha" style="height:150px">${linha && c.ref ? `<span class="gl-ref" style="bottom:${c.ref / mx * 100}%" title="${linha}: ${numInt(c.ref)}"></span>` : ""}
      ${c.v.map((x, i) => x ? `<i style="height:${x / mx * 100}%;background:${series[i].cor}" title="${esc(series[i].t)}: ${numInt(x)}"></i>` : "").join("")}</div><span>${esc(c.t)}</span>${c.sub ? `<small>${esc(c.sub)}</small>` : ""}</div>`; }).join("")}</div>
    <div class="gl-leg pequena">${series.map(s => `<div><i style="background:${s.cor}"></i><span>${esc(s.t)}</span></div>`).join("")}${linha ? `<div><i class="gl-ref-leg"></i><span>${linha}</span></div>` : ""}</div>`;
}
const VERDE = "#2E9E5B", LARANJA = "#F08C1A", VERMELHO = "#E0413A", CINZA = "#B8C2CC", AZUL = "#1762FD";

function telaWlaPainel() {
  const ind = wlaIndicadores(), A = ind.A, ab = A.filter(acaoAberta), jan = wlaJanela(), S = wlaSemanas();
  // Agrupa sem diferenciar maiúsculas/acentos ("Thiago Martins" = "THIAGO MARTINS").
  const conta = (l, f) => { const m = new Map(); l.forEach(a => { const v = String(f(a) || "").trim() || "Sem informação", k = normItem(v); const x = m.get(k) || { t: v, n: 0 }; x.n++; m.set(k, x); }); return [...m.values()].sort((a, b) => b.n - a.n); };
  const pc = (a, b) => b ? num(a / b * 100, 0) + "%" : "0%";
  // 1) As próximas semanas estão liberadas?
  const sem = S.map(s => { const l = jan.filter(a => a.sem[s.i]); return { t: s.rot, sub: dataBR(isoDia(s.ini)).slice(0, 5), v: [l.filter(a => a.sit === "liberada").length, l.filter(a => a.sit === "atencao").length, l.filter(a => a.sit === "travada").length] }; });
  const s1 = sem[0], s1t = s1.v[0] + s1.v[1] + s1.v[2];
  const g1 = cartaoGraf("As próximas 6 semanas estão liberadas?",
    s1t ? `Na semana que vem (S1) há <b>${s1t}</b> atividades: <b class="gl-bom">${s1.v[0]} liberadas</b>${s1.v[2] ? ` e <b class="gl-ruim">${s1.v[2]} travadas</b>` : ""}${s1.v[1] ? `, ${s1.v[1]} com atenção` : ""}.` : "Nenhuma atividade na S1.",
    colunasGL(sem, [{ t: "Liberada", cor: VERDE }, { t: "Atenção", cor: LARANJA }, { t: "Travada", cor: VERMELHO }]), "Cada coluna é uma semana. Verde pode programar; vermelho precisa remover a restrição antes.");
  // 2) As restrições estão sendo resolvidas?
  const atr = ab.filter(acaoAtrasada).length;
  const g2 = cartaoGraf("As restrições estão sendo resolvidas?",
    `De <b>${A.length}</b> restrições registradas, <b class="gl-bom">${ind.concluidas} já foram removidas</b> (${pc(ind.concluidas, A.length)}). Faltam <b>${ab.length}</b>, sendo <b class="gl-ruim">${atr} atrasadas</b>.`,
    barraPartes([{ t: "Removidas", n: ind.concluidas, cor: VERDE }, { t: "Abertas no prazo", n: ab.length - atr, cor: LARANJA }, { t: "Abertas atrasadas", n: atr, cor: VERMELHO }]),
    `PCR (removidas até a data prometida): <b>${pctWla(ind.pcr)}</b>. Quanto mais perto de 100%, mais a equipe cumpre o que promete.`);
  // 3) Quem precisa agir?
  const resp = conta(ab, a => a.dados.quem).slice(0, 8), r1 = resp[0];
  const g3 = cartaoGraf("Quem tem mais restrições para resolver?",
    r1 ? `<b>${esc(r1.t)}</b> tem <b>${r1.n}</b> das ${ab.length} restrições abertas (${pc(r1.n, ab.length)}).` : "Nenhuma restrição aberta.",
    barrasGL(resp, { cor: VERMELHO, total: ab.length }), "Só as restrições ainda abertas, maior primeiro.");
  // 4) O que mais trava (6M+S)
  const m6 = conta(ab, a => a.dados.m6), m1 = m6[0];
  const g4 = cartaoGraf("O que mais trava as atividades?",
    m1 ? `A maior parte das restrições abertas é de <b>${esc(m1.t)}</b>: ${m1.n} de ${ab.length} (${pc(m1.n, ab.length)}).` : "Nenhuma restrição aberta.",
    barrasGL(m6, { cor: LARANJA, total: ab.length }), "Agrupado pelo 6M+S: Método, Medida, Material, Máquina, Mão de obra, Meio ambiente e Segurança.");
  // 5) Tipos que mais aparecem
  const tipos = conta(ab, a => a.dados.tipo).slice(0, 6), t1 = tipos[0];
  const g5 = cartaoGraf("Quais restrições mais se repetem?", t1 ? `A mais comum é <b>${esc(t1.t)}</b>, com ${t1.n} abertas.` : "Nenhuma restrição aberta.", barrasGL(tipos, { cor: "#7B3FC4", total: ab.length }));
  // 6) Empresa
  const emp = conta(ab, a => a.dados.empresa).slice(0, 6), e1 = emp[0];
  const g6 = cartaoGraf("De quem depende a solução?", e1 ? `<b>${esc(e1.t)}</b> responde por ${e1.n} das ${ab.length} restrições abertas (${pc(e1.n, ab.length)}).` : "Nenhuma restrição aberta.", barrasGL(emp, { cor: AZUL, total: ab.length }));
  const travadas = jan.filter(a => a.sit === "travada").length;
  const html = wlaAvisoBanco() + `<div class="wla-kpis">${kpiWla("Atividades travadas", travadas, "na janela de 6 semanas", "#C62828")}
    ${kpiWla("Restrições abertas", ind.abertas, `de ${ind.total} registradas`, "#E65100")}${kpiWla("Impeditivas abertas", ind.imp, "impedem a execução", "#C62828")}
    ${kpiWla("Atrasadas", ind.atrasadas, "passaram da data prometida", "#AD1457")}${kpiWla("PCR", pctWla(ind.pcr), "removidas até a data prometida", "#00838F")}</div>
    <div class="gl-grade">${g1}${g2}${g3}${g4}${g5}${g6}</div>`;
  return { titulo: "6WLA · Painel de restrições", sub: `Janela de ${dataBR(wlaStatus())} a ${dataBR(isoDia(S[5].fim))}`, acoes: wlaAcoesTopo(), html };
}

// ---- Tela 4: Cartilha e rotina
function telaWlaCartilha() {
  const rot = [["Segunda-feira, semana N", "Cada técnico filtra a sua disciplina no Lookahead e analisa as restrições das atividades S1 a S6."],
    ["Terça a quinta-feira, semana N", "Equipe de materiais concilia com o estoque; responsáveis atualizam o Plano de ação."],
    ["Sexta-feira, semana N", "Reunião de restrições: revisão item a item, farol e data prometida de cada ação."],
    ["Semana N+1 (blindagem)", "Resolução das pendências, compras e transportes. Na programação entra só o que está liberado."],
    ["Semana N+2", "Execução só com atividades liberadas; o que não foi removido volta para o Plano de ação."]];
  const html = `<div class="wla-grafs"><div class="cartao"><h3>Rotina semanal do 6WLA</h3>${rot.map(([d, t]) => `<div class="wla-rot"><b>${d}</b><span>${t}</span></div>`).join("")}
      <h3 style="margin-top:16px">Escala do checklist</h3><div class="wla-legenda">${[1, 2, 3, 0].map(n => `<span>${wlaIco(n)}${n} - ${WLA_VAL[n].t}</span>`).join("")}</div>
      <p class="mudo">Restrição (3) ou ação impeditiva aberta deixam a atividade <b>Não liberada</b>. Ponto de atenção (2) ou ação aberta não impeditiva = <b>Atenção</b>. PCR = restrições removidas até a data prometida ÷ restrições com data prometida já vencida.</p></div></div>
    <div class="cartao wla-tab-box"><div class="wla-rolagem"><table class="wla-tab"><thead><tr><th>6M+S</th><th>Setor</th><th class="wla-col-oq">Critério</th><th class="wla-col-oq">Perguntas da cartilha</th><th>Responsável pela remoção</th><th>Impacto se não removida</th></tr></thead>
    <tbody>${WLA_CRIT.map(c => `<tr><td>${c.m6}</td><td>${esc(c.setor)}</td><td class="wla-col-oq"><b>${esc(c.perg)}</b></td><td class="wla-col-oq"><small>${esc(c.cart).replace(/\n/g, "<br>")}</small></td><td>${esc(c.resp)}</td><td>${esc(c.imp)}</td></tr>`).join("")}</tbody></table></div></div>`;
  return { titulo: "6WLA · Cartilha de restrições", sub: "Perguntas de cada critério 6M+S, responsável pela remoção e impacto", html };
}

// ---- Data de status
function dialogoWlaStatus() {
  if (!ehGerente()) return;
  dialogo("Data de status do 6WLA", `<p class="mudo" style="margin-top:0">A janela de 6 semanas começa na segunda-feira desta data (S1).</p>
    <label>Data de status<input type="date" id="wlaSt" value="${esc(wlaStatus())}"></label>`, [{ texto: "Cancelar" },
    { texto: "Usar a próxima segunda", acao: () => { gravarWlaItens([{ id: "config", tipo: "config", dados: { ...wlaCfg(), status: "" }, atualizado_em: new Date().toISOString() }]); } },
    { texto: "Salvar", classe: "primario", acao: () => { const v = val("wlaSt"); if (!v) return false; gravarWlaItens([{ id: "config", tipo: "config", dados: { ...wlaCfg(), status: segundaDe(v) }, atualizado_em: new Date().toISOString() }]); } }]);
}

// ---- Configurações do 6WLA (admin): por enquanto, as cores de cada nível de tarefa resumo. Gravado no registro "config".
// Paleta padrão (pedido do MARLON, 01/12/2026): nível 0 azul-marinho #00007A, nível 1 laranja-vermelho e os níveis 2 a 5 em grafite, do mais escuro ao mais claro.
const CORES_WLA = [["#00007A", "Nível 0 (projeto)"], ["#FF3D10", "Nível 1"], ["#3C4048", "Nível 2"], ["#6E737C", "Nível 3"], ["#BFC3C9", "Nível 4"], ["#EDEEF0", "Nível 5 ou mais"]];
const FONTES_WLA = ["#FFFFFF", "#1B1B1B", "#FFFFFF", "#FFFFFF", "#1B1B1B", "#1B1B1B"];
const coresWla = () => CORES_WLA.map(([c], i) => /^#[0-9a-f]{6}$/i.test(wlaCfg().cores?.[i] || "") ? wlaCfg().cores[i] : c);
const FONTE_WLA = "#1B1B1B";
const fontesWla = () => CORES_WLA.map((_, i) => /^#[0-9a-f]{6}$/i.test(wlaCfg().fontes?.[i] || "") ? wlaCfg().fontes[i] : FONTES_WLA[i] || FONTE_WLA);
const wlaCoresCss = () => [...coresWla().map((c, i) => `--wc${i}:${c}`), ...fontesWla().map((c, i) => `--wf${i}:${c}`)].join(";");
/** Tela Configurações do 6WLA (abaixo da Cartilha na barra lateral, só admin). */
function telaWlaConfig() {
  if (!ehGerente()) return { titulo: "6WLA · Configurações", html: vazio("Só o administrador altera as configurações do 6WLA", "") };
  const cs = coresWla(), fs = fontesWla();
  const html = `<div class="cartao wla-cfg"><h3 style="margin-top:0">Cores dos níveis das tarefas resumo</h3>
    <p class="mudo" style="margin-top:0">Fundo e fonte de cada nível. Valem para a árvore e as linhas de resumo do Lookahead, para todos que acessam o 6WLA.</p>
    <div class="wla-cfg-cores">${CORES_WLA.map(([, t], i) => `<div class="wla-cfg-nivel"><span class="wla-cfg-amostra" id="wlaAm${i}" style="background:${cs[i]};color:${fs[i]}">${t}</span>
      <label title="Cor do fundo"><input type="color" id="wlaCor${i}" value="${cs[i]}" oninput="document.getElementById('wlaAm${i}').style.background=this.value"><small>Fundo</small></label>
      <label title="Cor da fonte"><input type="color" id="wlaFon${i}" value="${fs[i]}" oninput="document.getElementById('wlaAm${i}').style.color=this.value"><small>Fonte</small></label></div>`).join("")}</div>
    <p style="margin-bottom:0"><button class="bt-sec" onclick="salvarCoresWla(true)">Voltar à paleta padrão</button> <button class="primario" onclick="salvarCoresWla()">Salvar cores</button></p></div>
    ${cronDo6wla() ? (l => `<div class="cartao wla-cfg"><h3 style="margin-top:0">Severidade do atraso do cronograma</h3>
    <p class="mudo" style="margin-top:0">CRÍTICO: ≥ ${l.critico} dias ou no caminho crítico · ALTO: ≥ ${l.major} dias · BAIXO: qualquer atraso. Vale para o Cronograma, o Plano de ação Cron. e o Painel do Cronograma.</p>
    <p style="margin-bottom:0"><button class="bt-sec" onclick="dialogoLimitesCron('6wla')">Alterar severidade</button></p></div>`)({ ...LIMITES_CRON, ...(wlaCfg().limites || {}) }) : ""}`;
  return { titulo: "6WLA · Configurações", sub: "Ajustes do 6WLA que valem para todos", acoes: "", html };
}
function salvarCoresWla(padrao) {
  if (!ehGerente()) return;
  // "Voltar à paleta padrão": todos os níveis voltam à paleta padrão (CORES_WLA / FONTES_WLA).
  const { cores, fontes, paletas, ...d } = wlaCfg(), novo = padrao ? d : { ...d, cores: CORES_WLA.map((_, i) => val("wlaCor" + i)), fontes: CORES_WLA.map((_, i) => val("wlaFon" + i)) };
  gravarWlaItens([{ id: "config", tipo: "config", dados: novo, atualizado_em: new Date().toISOString() }]).then(ok => { if (ok) { aviso(padrao ? "Cores voltaram à paleta padrão." : "Cores dos níveis salvas."); desenhar(); } });
}
// Largura da coluna Atividade no Lookahead: arrastar a borda do cabeçalho (guardado no aparelho).
function larguraAtv() { try { return Number(localStorage.getItem("vertice_wla_larg_atv")) || 0; } catch (e) { return 0; } }
function larguraAtvWla(ev) {
  const tab = document.querySelector(".wla-look");
  if (!ev) { try { localStorage.removeItem("vertice_wla_larg_atv"); } catch (e) {} return desenhar(); }
  ev.preventDefault(); ev.stopPropagation();
  const th = ev.target.closest("th"), z = zoomWla(), x0 = ev.clientX, w0 = th.getBoundingClientRect().width / z;
  let w = w0;
  const mover = e => { w = Math.max(120, Math.min(1200, Math.round(w0 + (e.clientX - x0) / z))); tab.style.setProperty("--wla-atv", w + "px"); };
  const soltar = () => { document.removeEventListener("pointermove", mover); document.removeEventListener("pointerup", soltar); document.body.classList.remove("redimensionando");
    try { localStorage.setItem("vertice_wla_larg_atv", String(w)); } catch (e) {} };
  document.body.classList.add("redimensionando");
  document.addEventListener("pointermove", mover); document.addEventListener("pointerup", soltar);
}

// ---- Importar a planilha 6WLA do MARLON (abas de controle de restrições e PLANO DE AÇÃO)
const normCabWla = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();
function lerAbaRestricoes(pl) {
  let h = -1;
  for (let r = 0; r < Math.min(pl.length, 15); r++) { const t = (pl[r] || []).map(normCabWla); if (t.includes("atividade") && t.some(x => x.startsWith("recebidos"))) { h = r; break; } }
  if (h < 0) return null;
  const T = pl[h].map(normCabWla), col = (...ns) => { for (const n of ns) { const i = T.findIndex(x => x === n); if (i >= 0) return i; } for (const n of ns) { const i = T.findIndex(x => x.startsWith(n)); if (i >= 0) return i; } return -1; };
  const c = { edt: col("id"), uid: col("id exclusiva"), nome: col("atividade"), disc: col("disciplina"), tag: col("tag"), prio: col("prioridades"), pct: col("% concluido", "% trabalho concluido"), pctT: col("% trabalho concluido"), semIni: col("semana inicio"), semFim: col("semana termino"),
    iniLB: col("inicio lb"), fimLB: col("termino lb"), ini: col("inicio"), fim: col("termino"), status: col("status da atividade"), nivel: col("estrutura"), obs: col("acao observacao"), prog: col("programar") };
  const c0 = T.findIndex(x => x.startsWith("recebidos"));
  let status = null;
  for (let r = 0; r < h && !status; r++) (pl[r] || []).forEach((x, i) => { if (!status && /data de atualiza/i.test(String(x))) { const d = diaCron(pl[r][i + 1]); if (d != null) status = isoDia(d); } });
  const linhas = [];
  for (let r = h + 1; r < pl.length; r++) {
    const l = pl[r] || [], nome = String(l[c.nome] ?? "").trim(); if (!nome || /^nome da tarefa$/i.test(nome)) continue;
    const fr = x => { const n = Number(x); return x === "" || x == null || isNaN(n) ? null : n <= 1 ? Math.round(n * 1000) / 10 : n; }, sm = x => { const n = Number(x); return n > 190000 ? n : null; };
    const pr = Number(l[c.pct]), st = String(l[c.status] ?? "").trim();
    // Status "Concluída" da planilha vale mais que o % (há tarefas concluídas com 99%).
    const pct = /^conclu/i.test(st) ? 100 : isNaN(pr) ? 0 : pr <= 1 ? Math.round(pr * 1000) / 10 : pr;
    const v = {}; WLA_CRIT.forEach((k, i) => { const x = l[c0 + i]; if (x !== "" && x != null && Number(x) !== 1 && !isNaN(Number(x))) v[k.k] = Number(x); });
    linhas.push({ id: String(l[c.uid] ?? "").trim() || String(l[c.edt] ?? "").trim(), edt: String(l[c.edt] ?? "").trim(), nome, disc: String(l[c.disc] ?? "").trim(), tag: String(l[c.tag] ?? "").trim(),
      prio: String(l[c.prio] ?? "").trim(), pct, pctT: c.pctT >= 0 ? fr(l[c.pctT]) : null, semIni: c.semIni >= 0 ? sm(l[c.semIni]) : null, semFim: c.semFim >= 0 ? sm(l[c.semFim]) : null, iniLB: diaCron(l[c.iniLB]), fimLB: diaCron(l[c.fimLB]), ini: diaCron(l[c.ini]), fim: diaCron(l[c.fim]), status: String(l[c.status] ?? "").trim(),
      nivel: Number(l[c.nivel]), obs: c.obs >= 0 ? String(l[c.obs] ?? "").trim() : "", v });
  }
  // Tarefa resumo = a de baixo tem nível maior; o lookahead fica só com as tarefas.
  linhas.forEach((a, i) => { a.res = linhas[i + 1] && linhas[i + 1].nivel > a.nivel; });
  // Sem disciplina na linha: herda a do resumo de cima (como no cronograma).
  const pilha = [];
  linhas.forEach(a => { while (pilha.length && pilha[pilha.length - 1].n >= a.nivel) pilha.pop(); if (!a.disc) a.disc = pilha.map(p => p.d).reverse().find(Boolean) || discDoTexto(a.nome) || ""; if (a.res) pilha.push({ n: a.nivel, d: a.disc }); });
  return { status, linhas };
}
function lerAbaPlano(pl) {
  let h = -1;
  for (let r = 0; r < Math.min(pl.length, 15); r++) { const t = (pl[r] || []).map(normCabWla); if (t.includes("o que") && t.includes("quem")) { h = r; break; } }
  if (h < 0) return null;
  const T = pl[h].map(normCabWla), col = n => T.findIndex(x => x === n || x.startsWith(n));
  const c = { id: col("id exclusiva"), ativo: col("ativo"), atv: col("atividade"), ini: col("inicio tend"), fim: col("termino tend"), oque: col("o que"), quem: col("quem"), emp: col("empresa"), quando: col("quando"), criado: T.findIndex(x => x.startsWith("data cria")),
    reprog: col("reprogramada"), concl: col("data concluida"), onde: col("onde"), m6: T.findIndex(x => x === "6m s"), setor: col("setor"), tipo: col("tipo restricao"), disc: col("disciplina"), farol: col("farol"), obs: col("acao observacao") };
  const g = (l, k) => c[k] >= 0 ? l[c[k]] : "", tx = (l, k) => String(g(l, k) ?? "").trim(), dt = (l, k) => { const d = diaCron(g(l, k)); return d == null ? "" : isoDia(d); };
  const out = [];
  for (let r = h + 1; r < pl.length; r++) {
    const l = pl[r] || []; if (!tx(l, "oque") && !tx(l, "atv")) continue;
    out.push({ id_ativ: tx(l, "id"), ativo: tx(l, "ativo"), atividade: tx(l, "atv"), ini: dt(l, "ini"), fim: dt(l, "fim"), oque: tx(l, "oque"), quem: tx(l, "quem").toUpperCase(), empresa: tx(l, "emp").toUpperCase(),
      quando: dt(l, "quando"), criado: dt(l, "criado"), reprog: dt(l, "reprog"), concluida: dt(l, "concl"), onde: tx(l, "onde"), m6: tx(l, "m6"), setor: tx(l, "setor").replace("Egenharia", "Engenharia").replace("Genrência", "Gerência"),
      tipo: tx(l, "tipo").replace(/\s+/g, " "), disc: tx(l, "disc"), farol: tx(l, "farol") || "Impeditivo", obs: tx(l, "obs"), linha: r + 1 });
  }
  return out;
}
function importarWla() {
  if (!ehGerente()) return aviso("Só o administrador importa a planilha do 6WLA.");
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o leitor de Excel (sem internet?).");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xlsm,.xls";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    aviso("Lendo a planilha…");
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
      let rest = null, plano = null;
      for (const n of wb.SheetNames) {
        const pl = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" });
        if (!rest) { const x = lerAbaRestricoes(pl); if (x?.linhas.length) rest = { ...x, aba: n }; }
        if (!plano) { const x = lerAbaPlano(pl); if (x?.length) plano = { l: x, aba: n }; }
      }
      if (!rest && !plano) return aviso("Não encontrei a aba de controle de restrições nem a aba PLANO DE AÇÃO na planilha.");
      previaImportWla(f.name, rest, plano);
    } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}
function previaImportWla(arquivo, rest, plano) {
  const tarefas = rest ? rest.linhas.filter(a => !a.res) : [];
  // Base = o cronograma inteiro da planilha (concluídas também: aparecem em NP/Todos) + os resumos acima delas (para a tabela mostrar a hierarquia), na ordem da planilha.
  const base = [], pilha = [];
  (rest ? rest.linhas : []).forEach(a => {
    while (pilha.length && pilha[pilha.length - 1].a.nivel >= a.nivel) pilha.pop();
    if (a.res) { pilha.push({ a }); return; }
    pilha.forEach(p => { if (!p.ok) { p.ok = true; base.push(p.a); } }); base.push(a);
  });
  const checks = base.filter(a => !a.res && (Object.keys(a.v).length || a.obs));
  let temCron = false; try { temCron = cronogramasVisiveis(ehAdmin() ? TODAS : undefined).some(c => c.dados?.atividades?.length); } catch (e) {}
  dialogo("Importar planilha 6WLA", `<p style="margin-top:0">Arquivo: <b>${esc(arquivo)}</b></p>
    ${rest ? `<p>Aba <b>${esc(rest.aba)}</b>: <b>${tarefas.length}</b> atividades e ${base.length - tarefas.length} resumos entram no lookahead (PROG. = as das 6 semanas; NP/Todos mostram o resto); <b>${checks.length}</b> com análise de restrição (0, 2 ou 3).</p>
      ${rest.status ? `<p>Data de atualização da planilha: <b>${dataBR(rest.status)}</b> (vira a data de status).</p>` : ""}` : `<p class="erro">Não achei a aba de controle de restrições.</p>`}
    ${plano ? `<p>Aba <b>${esc(plano.aba)}</b>: <b>${plano.l.length}</b> ações do plano de ação.</p>` : `<p class="erro">Não achei a aba PLANO DE AÇÃO.</p>`}
    ${rest ? `<label class="op-imp"><input type="checkbox" id="wlaUsarBase" ${temCron ? "" : "checked"}> <span>Usar a lista de atividades da planilha no Lookahead${temCron ? ` (desmarcado = continua o <b>Cronograma</b> importado; entram só as análises e as ações)` : ""}</span></label>` : ""}
    <p class="mudo" style="font-size:13px">Substitui os dados do 6WLA importados antes (base, análises e plano de ação). As ações criadas no sistema continuam.</p>`, [
    { texto: "Cancelar" },
    { texto: "Importar", classe: "primario", acao: () => { const usar = document.getElementById("wlaUsarBase")?.checked !== false;
      gravarWlaImport(arquivo, rest, plano, base, usar ? checks : rest.linhas.filter(a => !a.res && (Object.keys(a.v).length || a.obs)), tarefas.length, usar); } }]);
}
async function gravarWlaImport(arquivo, rest, plano, base, checks, nTar = base.length, usarBase = true) {
  const agora = new Date().toISOString(), regs = [];
  const antigos = (estado.dados.wla || []).filter(x => x.tipo === "check" || (!usarBase && rest && x.tipo === "base") || (x.tipo === "acao" && x.dados.origem === "planilha")).map(x => x.id);
  if (rest) {
    if (usarBase) regs.push({ id: "base", tipo: "base", atualizado_em: agora, dados: { arquivo, em: agora, atividades: base.map(({ v, obs, ...a }) => { Object.keys(a).forEach(k => { if (a[k] == null || a[k] === "" || a[k] === false || Number.isNaN(a[k])) delete a[k]; }); return a; }) } });
    checks.forEach(a => regs.push({ id: "c:" + a.id, tipo: "check", atualizado_em: agora, dados: { id_ativ: a.id, nome: a.nome, disc: a.disc, tag: a.tag, v: a.v, obs: a.obs } }));
    if (rest.status) regs.push({ id: "config", tipo: "config", atualizado_em: agora, dados: { ...wlaCfg(), status: segundaDe(rest.status) } });
  }
  // Data de criação: a ação reimportada mantém a data que já tinha; a nova recebe o dia da importação.
  const criadas = new Map(wlaItens("acao").map(x => [x.id, x.dados.criado]));
  if (plano) plano.l.forEach((d, i) => { const id = "pl:" + i + ":" + (d.id_ativ || ""); regs.push({ id, tipo: "acao", atualizado_em: agora, dados: { ...d, origem: "planilha", criado: d.criado || criadas.get(id) || hoje() } }); });
  const novos = new Set(regs.map(r => r.id)), apagar = antigos.filter(id => !novos.has(id));
  for (let i = 0; i < apagar.length; i += 200) { const { error } = await sb.from("wla_itens").delete().in("id", apagar.slice(i, i + 200)); if (error) return aviso(traduzir(error.message)); }
  estado.dados.wla = (estado.dados.wla || []).filter(x => !apagar.includes(x.id));
  if (await gravarWlaItens(regs)) aviso(`Planilha importada: ${usarBase ? `${nTar} atividades na base` : "lookahead pelo Cronograma"}, ${checks.length} análises e ${plano ? plano.l.length : 0} ações.`);
}

// Zoom da tabela do Lookahead (pedido do MARLON, 25/11/2026): 50% a 150%, guardado no aparelho.
const ZOOMS_WLA = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5];
function zoomWla() { let z = 1; try { z = Number(localStorage.getItem("vertice_wla_zoom")) || 1; } catch (e) {} return ZOOMS_WLA.includes(z) ? z : 1; }
function mudarZoomWla(d) {
  const i = ZOOMS_WLA.indexOf(zoomWla()), z = d === 0 ? 1 : ZOOMS_WLA[Math.max(0, Math.min(ZOOMS_WLA.length - 1, i + d))];
  try { localStorage.setItem("vertice_wla_zoom", String(z)); } catch (e) {}
  desenhar();
}

// ---- Importar só o cronograma (pedido do MARLON, 25/11/2026): atualiza os avanços (% concluído e datas) do lookahead
// sem mexer nas análises de restrição nem no plano de ação. Aceita a planilha 6WLA (aba de controle de restrições) ou o
// Excel do MS Project / P6. Sem base da planilha, o lookahead vem da ferramenta Cronograma: importa lá.
function importarCronoWla() {
  if (!ehGerente()) return aviso("Só o administrador importa o cronograma do 6WLA.");
  if (wlaFonte().de === "cronograma") {
    aviso("O lookahead usa o Cronograma importado: escolha o Excel do MS Project / P6 para atualizar.");
    return importarCronograma();
  }
  if (typeof XLSX === "undefined") return aviso("Não foi possível carregar o leitor de Excel (sem internet?).");
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.xlsm,.xls";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    aviso("Lendo o cronograma…");
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
      let novo = null, de = "", status = null, soColunas = false;
      // Planilha com as colunas do cronograma (Id exclusiva, Nome da tarefa, Disciplina, TAG, Prioridades, % trabalho
      // concluído, Início/Término da Linha de Base, Início, Término): só essas entram.
      for (const n of wb.SheetNames) {
        const x = lerCronoColunas(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" }));
        if (x?.length) { novo = x; de = "aba " + n; soColunas = true; break; }
      }
      if (!novo) for (const n of wb.SheetNames) {
        const pl = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" });
        const x = lerAbaRestricoes(pl);
        if (x?.linhas.length) { novo = x.linhas; de = "planilha 6WLA, aba " + n; status = x.status; break; }
      }
      if (!novo) for (const n of wb.SheetNames) {
        const x = lerCronograma(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" }));
        if (!x.erro && x.atividades.length && (!novo || x.atividades.length > novo.length)) { novo = x.atividades.map(a => ({ id: a.id, edt: a.wbs || "", nome: a.nome, pct: a.pct, ini: a.ini, fim: a.fim, iniLB: a.iniLB, fimLB: a.fimLB, res: !!a.res, folga: a.folga, crit: a.crit, pred: a.pred, resp: a.resp })); de = "cronograma, aba " + n; }
      }
      if (!novo) return aviso("Não encontrei o cronograma na planilha (colunas de atividade, início e término).");
      previaCronoWla(f.name, de, novo, status, soColunas);
    } catch (e) { aviso("Não foi possível ler a planilha: " + (e.message || e)); }
  };
  inp.click();
}
/** Lê a planilha só com as colunas do cronograma. Sem a coluna Id exclusiva ou Nome da tarefa devolve null. */
function lerCronoColunas(pl) {
  let h = -1;
  for (let r = 0; r < Math.min(pl.length, 30); r++) { const t = (pl[r] || []).map(normCabWla); if (t.includes("id exclusiva") && t.includes("nome da tarefa")) { h = r; break; } }
  if (h < 0) return null;
  const T = pl[h].map(normCabWla), ex = n => T.indexOf(n), ini = n => T.findIndex(x => x.startsWith(n));
  // Com várias linhas de base (Início da linha de base, ...base5), vale a de número maior: é a vigente (a curva da obra usa a LB5).
  const lb = n => { let m = -1, k = -1; T.forEach((x, i) => { if (!x.startsWith(n)) return; const r = Number((/(\d+)\s*$/.exec(x) || [])[1] || 0); if (r > k) { k = r; m = i; } }); return m; };
  const c = { id: ex("id exclusiva"), nome: ex("nome da tarefa"), disc: ini("disciplina"), tag: ex("tag"), prio: ini("prioridades"), pctT: ini("% trabalho concluido"),
    iniLB: lb("inicio da linha de base"), fimLB: lb("termino da linha de base"), ini: ex("inicio"), fim: ex("termino"),
    trab: ex("trabalho"), trabR: ex("trabalho real"), trabLB: lb("trabalho da linha de base") };
  const tx = (l, k) => c[k] >= 0 ? String(l[c[k]] ?? "").trim() : "";
  const hr = x => { if (x === "" || x == null) return null; if (typeof x === "number") return x; const s = String(x).trim().toLowerCase(), n = Number(s.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); if (isNaN(n)) return null; return /dia|\bd\b/.test(s) ? n * 8 : /min/.test(s) ? n / 60 : n; }; // "1.234,5 hrs" → 1234,5 h
  const pc = x => { if (x === "" || x == null) return null; const n = Number(String(x).replace("%", "").replace(",", ".")); return isNaN(n) ? null : typeof x === "number" && n <= 1 ? Math.round(n * 1000) / 10 : n; };
  const out = [];
  for (let r = h + 1; r < pl.length; r++) {
    const l = pl[r] || [], id = tx(l, "id"), nome = tx(l, "nome"); if (!id && !nome) continue;
    out.push({ id, nome, disc: tx(l, "disc"), tag: tx(l, "tag"), prio: tx(l, "prio"), pctT: c.pctT >= 0 ? pc(l[c.pctT]) : null,
      iniLB: c.iniLB >= 0 ? diaCron(l[c.iniLB]) : null, fimLB: c.fimLB >= 0 ? diaCron(l[c.fimLB]) : null, ini: c.ini >= 0 ? diaCron(l[c.ini]) : null, fim: c.fim >= 0 ? diaCron(l[c.fim]) : null,
      trab: c.trab >= 0 ? hr(l[c.trab]) : null, trabR: c.trabR >= 0 ? hr(l[c.trabR]) : null, trabLB: c.trabLB >= 0 ? hr(l[c.trabLB]) : null });
  }
  return out;
}
function previaCronoWla(arquivo, de, novo, status, soColunas = false) {
  const b = wlaItem("base")?.dados, base = (b?.atividades || []).map(a => ({ ...a }));
  const chave = x => normItem(x || "");
  const porId = new Map(), porEdt = new Map(), porNome = new Map();
  novo.filter(a => !a.res).forEach(a => { if (a.id) porId.set(String(a.id), a); if (a.edt) porEdt.set(chave(a.edt), a); if (!porNome.has(chave(a.nome))) porNome.set(chave(a.nome), a); });
  const CAMPOS = soColunas ? ["nome", "disc", "tag", "prio", "pctT", "iniLB", "fimLB", "ini", "fim", "trab", "trabR", "trabLB"] : ["pct", "pctT", "ini", "fim", "iniLB", "fimLB", "status", "semIni", "semFim", "folga", "crit", "pred", "resp"];
  // Com a planilha de colunas, o casamento é pelo Id exclusiva (o nome só quando a linha não tem Id): as análises ficam presas ao Id.
  if (soColunas) { porNome.clear(); porEdt.clear(); novo.filter(a => !a.id).forEach(a => { if (!porNome.has(chave(a.nome))) porNome.set(chave(a.nome), a); }); }
  let achadas = 0, mudaram = 0; const usadas = new Set();
  base.forEach(a => {
    if (a.res && !soColunas) return;
    const n = porId.get(String(a.id)) || (a.edt && porEdt.get(chave(a.edt))) || porNome.get(chave(a.nome)); if (!n) return;
    if (!a.res) achadas++; usadas.add(n);
    let mudou = false;
    CAMPOS.forEach(k => { if (n[k] !== undefined && n[k] !== null && n[k] !== "" && n[k] !== a[k]) { a[k] = n[k]; mudou = true; } });
    // % trabalho concluído em 100% conclui a atividade no lookahead (a planilha não traz a coluna % Concluído).
    if (soColunas && !a.res && n.pctT >= 100 && (a.pct ?? 0) < 100) { a.pct = 100; mudou = true; }
    if (mudou) mudaram++;
  });
  // Linha do projeto (Id exclusiva 0, resumo geral do cronograma): se a base não tem, entra no topo como resumo de nível 0.
  const proj = soColunas && novo.find(a => a.id === "0");
  if (proj && !base.some(a => String(a.id) === "0")) { const { id, nome, disc, tag, prio, pctT, iniLB, fimLB, ini, fim, trab, trabR, trabLB } = proj; base.unshift(Object.fromEntries(Object.entries({ id, nome, disc, tag, prio, pctT, iniLB, fimLB, ini, fim, trab, trabR, trabLB, nivel: 0, res: true }).filter(([, v]) => v != null && v !== ""))); usadas.add(proj); mudaram++; }
  const tarefas = base.filter(a => !a.res).length, novas = novo.filter(a => !a.res && !usadas.has(a)).length;
  dialogo("Importar só o cronograma", `<p style="margin-top:0">Arquivo: <b>${esc(arquivo)}</b> (${esc(de)})</p>
    <p><b>${achadas}</b> de ${tarefas} atividades do 6WLA encontradas no cronograma; <b>${mudaram}</b> com avanço ou datas novas.</p>
    ${novas ? `<p class="mudo">${novas} atividade(s) do arquivo não existem no 6WLA e não entram (para trazer atividades novas, use Importar planilha 6WLA).</p>` : ""}
    ${status ? `<p>Data de atualização da planilha: <b>${dataBR(status)}</b> (vira a data de status).</p>` : ""}
    <p class="mudo" style="font-size:13px">${soColunas ? "Atualiza só Nome da tarefa, Disciplina, TAG, Prioridades, % trabalho concluído, Início/Término da Linha de Base, Início/Término e Trabalho / Trabalho real / Trabalho da linha de base (quando a planilha tem), pelo Id exclusiva." : "Atualiza só % concluído e datas."} As restrições já mapeadas (0/1/2/3) e o plano de ação não mudam.</p>`, [
    { texto: "Cancelar" },
    { texto: "Atualizar avanços", classe: "primario", acao: () => {
      if (!mudaram && !status) { aviso("Nada mudou: o cronograma está igual ao do 6WLA."); return; }
      // O mesmo arquivo atualiza as telas do Cronograma (Gantt, EAP, plano e painel), que leem esta base (pedido do MARLON, 01/12/2026).
      const agora = new Date().toISOString(), regs = [{ id: "base", tipo: "base", atualizado_em: agora, dados: { ...b, atividades: base, cronograma: { arquivo, em: agora } } }];
      if (status) regs.push({ id: "config", tipo: "config", atualizado_em: agora, dados: { ...wlaCfg(), status: segundaDe(status) } });
      gravarWlaItens(regs).then(ok => { if (ok) aviso(`Avanços atualizados: ${mudaram} atividade(s). O Cronograma do 6WLA já mostra as mesmas informações.`); });
    } }]);
}

// ---- Exportar: ver ferramentas/6wla/exportar-6wla.js (Excel no modelo da planilha, com DASHBOARD e gráficos)
