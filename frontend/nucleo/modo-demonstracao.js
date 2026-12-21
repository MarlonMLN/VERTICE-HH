// ------------------------------------------------------------------ Modo demonstração
// Entra sem servidor, com dados de exemplo gerados na hora. Nada é gravado em lugar nenhum.
function dadosDemo() {
  const seg = segundaDe(hoje());
  const dia = (base, n) => { const d = new Date(base + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const agora = new Date().toISOString();
  const perfis = [
    { id: "demo-admin", email: "teste@vertice.app", nome: "Usuário Teste (demonstração)", matricula: "TESTE", papel: "admin", ativo: true, criado_em: agora },
    { id: "demo-cliente", email: "cliente@exemplo.com", nome: "Cliente (demonstração)", matricula: "", papel: "cliente", disciplina: "", ativo: true, criado_em: agora },
    { id: "demo-producao", email: "producao@exemplo.com", nome: "Produção (demonstração)", matricula: "", papel: "producao", disciplina: "", ativo: true, criado_em: agora },
    { id: "demo-medicao", email: "medicao@exemplo.com", nome: "Técnico de medição (demonstração)", matricula: "", papel: "medicao", disciplina: "", ativo: true, criado_em: agora },
    { id: "demo-qualidade", email: "qualidade@exemplo.com", nome: "Qualidade (demonstração)", matricula: "", papel: "qualidade", disciplina: "", ativo: true, criado_em: agora },
    { id: "demo-supervisora", email: "supervisao.suprimentos@exemplo.com", nome: "Supervisora Lúcia (demonstração)", matricula: "", papel: "sup_supervisor", disciplina: "", ativo: true, criado_em: agora },
    { id: "demo-comprador", email: "comprador@exemplo.com", nome: "Comprador Felipe (demonstração)", matricula: "", papel: "sup_comprador", disciplina: "", ativo: true, criado_em: agora },
    { id: "demo-tecnico", email: "tecnico@exemplo.com", nome: "Técnica Bruna (demonstração)", matricula: "20118", papel: "tecnico", disciplina: "Elétrica", ativo: true, criado_em: agora },
    { id: "demo-1", email: "joao.silva@exemplo.com", nome: "João Silva", matricula: "10231", papel: "apropriador", ativo: true, criado_em: agora },
    { id: "demo-2", email: "ana.souza@exemplo.com", nome: "Ana Souza", matricula: "10477", papel: "apropriador", ativo: true, criado_em: agora },
    { id: "demo-3", email: "carlos.lima@exemplo.com", nome: "Carlos Lima", matricula: "10512", papel: "apropriador", ativo: false, criado_em: agora }
  ];
  const base = [
    ["ATV-0101", "Montagem de estrutura metálica do transportador TR-01", "DE-3010", "Estrutura", "Área 310", "CWP-31", 42, "t", "EM_EXECUCAO", 55, "demo-1"],
    ["ATV-0102", "Montagem de chutes e calhas", "DE-3010", "Mecânica", "Área 310", "CWP-31", 18, "t", "LIBERADA", 20, "demo-1"],
    ["ATV-0205", "Lançamento de cabos de força 0,6/1 kV", "DE-3120", "Elétrica", "Área 320", "CWP-32", 3200, "m", "EM_EXECUCAO", 40, "demo-2"],
    ["ATV-0206", "Montagem de eletrocalhas", "DE-3120", "Elétrica", "Área 320", "CWP-32", 640, "m", "EM_EXECUCAO", 65, "demo-2"],
    ["ATV-0310", "Tubulação de água de processo 6\"", "DE-3300", "Tubulação", "Área 330", "CWP-33", 280, "m", "PROGRAMADA", 10, "demo-1"],
    ["ATV-0311", "Instalação de instrumentos de campo", "DE-3300", "Instrumentação", "Área 330", "CWP-33", 36, "un", "BLOQUEADA", 0, "demo-2"],
    ["ATV-0401", "Alinhamento de bombas", "DE-3400", "Mecânica", "Área 340", "CWP-34", 6, "un", "CONCLUIDA", 100, "demo-1"],
    ["ATV-0402", "Teste de estanqueidade", "DE-3400", "Tubulação", "Área 340", "CWP-34", 4, "un", "NAO_INICIADA", 0, "demo-2"]
  ];
  const atividades = base.map(([codigo, descricao, projeto_codigo, disciplina, area, cwp, qt, unidade, status, percentual, usuario_id], i) => ({
    id: "demo-a" + i, codigo, descricao, projeto_codigo, disciplina, area, cwp, inicio_planejado: dia(seg, -20 + i * 2), termino_planejado: dia(seg, 10 + i * 3),
    quantidade_prevista: qt, unidade, percentual, status, usuario_id, atualizado_em: agora, recebido_em: agora
  }));
  const producao = [];
  atividades.forEach((a, i) => {
    if (a.status === "NAO_INICIADA" || a.status === "BLOQUEADA") return;
    for (let d = 0; d < 14; d += 1 + (i % 2)) {
      const q = Math.round(a.quantidade_prevista * (0.02 + ((i * 7 + d) % 5) / 100) * 10) / 10;
      producao.push({ id: `demo-p${i}-${d}`, atividade_id: a.id, atividade_codigo: a.codigo, atividade_descricao: a.descricao, projeto_codigo: a.projeto_codigo, unidade: a.unidade,
        data: dia(seg, -d), quantidade: q, hh: 8 * (3 + (i + d) % 4), efetivo: 3 + (i + d) % 4, observacao: d % 4 === 0 ? "Frente liberada pela segurança às 8h" : "", usuario_id: a.usuario_id, atualizado_em: agora, recebido_em: agora });
    }
  });
  const paginas = [1, 2, 3].map(n => ({ id: "demo-pg" + n, projeto_codigo: ["DE-3010", "DE-3120", "DE-3300"][n - 1], projeto_titulo: ["Transportador TR-01", "Rede de cabos 320", "Água de processo"][n - 1],
    documento: "Planta geral", revisao: "B", pagina: n, total_paginas: 4, anotacoes: 3 + n, imagem: `demo/${n}.svg`, usuario_id: n === 2 ? "demo-2" : "demo-1", atualizado_em: dia(seg, -n) + "T15:00:00Z", recebido_em: agora }));
  let nId = 0;
  const L = (atividade, und, supervisor, encarregado, prog, real, extra = {}) => ({ t: "a", id: "demo-atv-" + (++nId), edt: extra.edt || "", desenho: extra.desenho || "", ativo: extra.ativo || "", disciplina: extra.disciplina || "", tipo: extra.tipo || "Montagem", atividade, und, supervisor, encarregado,
    pendencia: extra.pendencia || "", responsavel: extra.responsavel || "", data_retirada: extra.data_retirada || "", status: extra.status || "", ...(extra.pend_dias ? { pend_dias: extra.pend_dias } : {}), prog, real });
  const hojeIdx = Math.min(6, Math.max(0, Math.round((new Date(hoje() + "T12:00:00") - new Date(seg + "T12:00:00")) / 864e5)));
  const r = (v, f) => v.map((x, i) => i <= hojeIdx && x ? Math.round(x * f * 10) / 10 : null);
  const linhas = [
    { t: "r", nivel: 1, titulo: "MONTAGEM ELETROMECÂNICA — USINA", prog: [0, 0, 0, 0, 0, 0, 0], real: [0, 0, 0, 0, 0, 0, 0] },
    { t: "r", nivel: 2, titulo: "Área 310 — Transportador TR-01", prog: [0, 0, 0, 0, 0, 0, 0], real: [0, 0, 0, 0, 0, 0, 0] },
    L("Montagem de estrutura metálica do TR-01", "t", "Marcos Pereira", "José Santos", [3, 3, 3, 3, 3, 1.5, 0], r([3, 3, 3, 3, 3, 1.5, 0], 1.05), { edt: "1.1", desenho: "DE-3010", ativo: "TR-01", disciplina: "Estrutura" }),
    L("Montagem de chutes e calhas", "t", "Marcos Pereira", "José Santos", [0, 1.5, 1.5, 1.5, 1.5, 0, 0], r([0, 1.5, 1.5, 1.5, 1.5, 0, 0], 1), { edt: "1.2", desenho: "DE-3010", ativo: "TR-01", disciplina: "Mecânica", pend_dias: [{ t: "[Topografia] Aguardando levantamento dos eixos do chute", r: "Topografia", s: "RESOLVIDA" }, { t: "[RNC / SIT] SIT-045 aberta: furação divergente na calha", r: "Engenharia", s: "EM TRATATIVA" }, { t: "[RNC / SIT] Aguardando resposta da SIT-045", r: "Engenharia", s: "PENDENTE" }, null, null, null, null] }),
    { t: "r", nivel: 2, titulo: "Área 320 — Rede elétrica", prog: [0, 0, 0, 0, 0, 0, 0], real: [0, 0, 0, 0, 0, 0, 0] },
    L("Lançamento de cabos de força 0,6/1 kV", "m", "Paula Rocha", "Rafael Costa", [250, 250, 250, 250, 250, 120, 0], r([250, 250, 250, 250, 250, 120, 0], 0.8), { edt: "2.1", desenho: "DE-3120", ativo: "CCM-32", disciplina: "Elétrica", pendencia: "Bobinas de cabo 3x95 mm² ainda não entregues no almoxarifado", responsavel: "Suprimentos", data_retirada: dia(seg, 2), status: "EM TRATATIVA" }),
    L("Montagem de eletrocalhas", "m", "Paula Rocha", "Rafael Costa", [60, 60, 60, 60, 60, 0, 0], r([60, 60, 60, 60, 60, 0, 0], 1.1), { edt: "2.2", desenho: "DE-3120", ativo: "CCM-32", disciplina: "Elétrica", pend_dias: [{ t: "[Metodologia] Equipe relocada para a frente do TR-01", r: "Paula Rocha", s: "RESOLVIDA" }, { t: "[Material] Falta de suportes de eletrocalha", r: "Suprimentos", s: "EM TRATATIVA" }, { t: "[Material] Suportes ainda não chegaram", r: "Suprimentos", s: "PENDENTE" }, null, null, null, null] }),
    { t: "r", nivel: 2, titulo: "Área 330 — Água de processo", prog: [0, 0, 0, 0, 0, 0, 0], real: [0, 0, 0, 0, 0, 0, 0] },
    L("Tubulação de água de processo 6\"", "m", "Marcos Pereira", "Luiz Alves", [20, 20, 20, 20, 20, 0, 0], r([20, 20, 20, 20, 20, 0, 0], 0.7), { edt: "3.1", desenho: "DE-3300", ativo: "LP-330", disciplina: "Tubulação", pendencia: "Liberação da PT de trabalho a quente", responsavel: "Segurança", data_retirada: dia(seg, -1), status: "PENDENTE" })
  ];
  const programacoes_campo = [0, -7].map((off, k) => ({ id: dia(seg, off), inicio: dia(seg, off), semana: nomeSemana(dia(seg, off)), atividades: 5,
    dados: { revisao: "demo" + k, origem: "tablet", editado_por: "João Silva", linhas: normalizarLinhas(k === 0 ? linhas : linhas.map(l => ({ ...l, real: l.prog.map(v => v ? Math.round(v * 0.85 * 10) / 10 : null) }))) }, usuario_id: "demo-1", atualizado_em: agora, recebido_em: agora }));
  const comentarios = [
    { id: "cm1", atividade_id: "demo-atv-3", semana: seg, autor_id: "demo-admin", autor_nome: "Usuário Teste (demonstração)", texto: "Cliente não concorda com o avanço de terça: pediu conferência da medição do trecho 2.", resposta_de: null, resolvido: false, criado_em: agora },
    { id: "cm2", atividade_id: "demo-atv-3", semana: seg, autor_id: "demo-tecnico", autor_nome: "Técnica Bruna (demonstração)", texto: "Medição refeita com o encarregado: corrigido para 230 m.", resposta_de: "cm1", resolvido: false, criado_em: agora }];
  const justificativas = [{ atividade_id: "demo-atv-5", dia: seg, texto: "Chuva forte pela manhã: frente parada até 10h.", autor_id: "demo-tecnico", autor_nome: "Técnica Bruna (demonstração)", atualizado_em: agora }];
  const alertas_exclusao = [{ id: "demo-alerta1", por_id: "demo-tecnico", por_nome: "Técnica Bruna (demonstração)", semana: null, semana_nome: "Sem 48", tipo: "atividade", cod: "ELE-009",
    descricao: "Lançamento de cabos de controle", disciplina: "Elétrica", criado_em: agora, visto: false }];
  return { perfis_fotos: [], alertas_exclusao, perfis, atividades_campo: atividades, producao, paginas_pintadas: paginas, programacoes_campo, espelho: espelhoDemo(seg), comentarios, justificativas, cronogramas: cronogramaDemo(seg, dia),
    informacoes_obra: [
      { id: "demo-i1", titulo: "PGU - Parada geral da usina", data: dia(seg, 8), texto: "Parada geral de 7 dias. Frentes da área 310 só com liberação do cliente durante a parada.", fonte: "Cliente", importante: true, atualizado_em: agora },
      { id: "demo-i2", titulo: "Visita da gerência do cliente", data: dia(seg, 3), texto: "Apresentar o avanço da semana na reunião das 9h.", fonte: "Cliente", importante: false, atualizado_em: agora }],
    sup_itens: supDemo(dia, seg),
    med_itens: typeof medDemo === "function" ? medDemo(agora) : [],
    pull_itens: typeof ppDemo === "function" ? ppDemo(dia, seg, agora) : [],
    fluxo_vinculos: [],
    memoria_itens: typeof moDemo === "function" ? moDemo(agora) : [],
    cabos_itens: typeof cbDemo === "function" ? cbDemo(agora) : [],
    compromissos: [
      { id: "demo-cp1", tipo: "compromisso", autor: "demo-admin", atualizado_em: agora, dados: { titulo: "Reunião diária de produção", tipo: "Reunião", data: dia(seg, 0), ini: "07:30", fim: "08:00", rep: "util", local: "Sala de reunião do canteiro", part: "Produção, Planejamento, Segurança", link: "https://teams.microsoft.com/l/meetup-join/19%3ameeting_demo%40thread.v2/0", criado_por: "Usuário Teste (demonstração)" } },
      { id: "demo-cp2", tipo: "compromisso", autor: "demo-admin", atualizado_em: agora, dados: { titulo: "Reunião semanal de planejamento com o cliente", tipo: "Reunião com cliente", data: dia(seg, 2), ini: "14:00", fim: "15:30", rep: "semanal", local: "On-line", part: "Cliente, Planejamento, Gerência", link: "https://teams.microsoft.com/l/meetup-join/19%3ameeting_demo2%40thread.v2/0", desc: "Pauta: avanço da semana, 6WLA, restrições abertas e marcos do mês.", criado_por: "Usuário Teste (demonstração)" } },
      { id: "demo-cp3", tipo: "compromisso", autor: "demo-tecnico", atualizado_em: agora, dados: { titulo: "Inspeção da LP-330 com a Qualidade", tipo: "Visita / inspeção", data: dia(seg, 3), ini: "09:00", fim: "11:00", local: "Área 330", part: "Técnica Bruna, Qualidade", criado_por: "Técnica Bruna (demonstração)" } },
      { id: "demo-cp4", tipo: "compromisso", autor: "demo-admin", atualizado_em: agora, dados: { titulo: "Entrega da estrutura do TR-01", tipo: "Entrega / prazo", data: dia(seg, 9), diaTodo: true, local: "TR-01", criado_por: "Usuário Teste (demonstração)" } }],
    sala_guerra: [
      { id: "demo-sg1", tipo: "acao", autor: "demo-admin", atualizado_em: agora, dados: { num: 1, oque: "Liberar PT de trabalho a quente da LP-330", resp: "Segurança", empresa: "PAREX", disc: "TUBULAÇÃO", area: "Área 330", origem: "Reunião diária", prior: "Alta", status: "Em andamento", criado: dia(seg, -3), prazo: dia(seg, -1), hist: [{ em: dia(seg, -2), por: "Usuário Teste", txt: "Aguardando assinatura do cliente." }] } },
      { id: "demo-sg2", tipo: "acao", autor: "demo-admin", atualizado_em: agora, dados: { num: 2, oque: "Entregar suportes de eletrocalha na frente da CCM-32", resp: "Suprimentos", empresa: "PAREX", disc: "ELÉTRICA", area: "CCM-32", origem: "6WLA / restrição", prior: "Alta", status: "Aguardando terceiros", criado: dia(seg, -2), prazo: dia(seg, 3) } },
      { id: "demo-sg3", tipo: "acao", autor: "demo-producao", atualizado_em: agora, dados: { num: 3, oque: "Mobilizar mais um guindauto para o TR-01", resp: "Marcos Pereira", empresa: "Produção", disc: "ESTRUTURAS METÁLICAS", area: "TR-01", origem: "Sala de guerra", prior: "Média", status: "A fazer", criado: dia(seg, 0), prazo: dia(seg, 5) } },
      { id: "demo-sg4", tipo: "acao", autor: "demo-admin", atualizado_em: agora, dados: { num: 4, oque: "Responder a SIT-045 (furação da calha)", resp: "Engenharia", empresa: "PAREX", disc: "CALDEIRARIA", area: "TR-01", origem: "Qualidade", prior: "Média", status: "Concluída", criado: dia(seg, -6), prazo: dia(seg, -2), concluida: dia(seg, -2) } }],
    ef_itens: [],
    mat_prog: [
      ["Ana Souza", "LOCALIZAR", "RADIER", "Rafael Costa", "Mecânica", ["TR-132 (PROTEÇÃO LATERAL DO ESTICAMENTO)", "", "", "", ""], [100]],
      ["Ana Souza", "GERAR RM", "RADIER", "Rafael Costa", "Mecânica", ["", "TR-131 (MATERIAL DOS MONTANTES DA GUIA)", "", "", ""], [null, 50]],
      ["João Silva", "ALMOXARIFADO", "CCM-32", "José Santos", "Elétrica", ["Suportes de eletrocalha conforme lista", "Suportes de eletrocalha conforme lista", "", "", ""], [100, 0]],
      ["João Silva", "DIVERSOS", "TR-01", "Luiz Alves", "Elétrica", ["", "", "Cabos 3x95 mm² (2 bobinas)", "Terminais e prensa-cabos", ""], []]
    ].map(([planejador, saida, entrega, responsavel, disciplina, ps, rs], i) => ({ id: "demo-mat" + i, semana: seg, atualizado_em: agora,
      dados: { ordem: i + 1, planejador, saida, entrega, responsavel, disciplina, obs: i === 1 ? "Aguardando RM no sistema" : "", dias: ps.map((p, k) => (rs[k] == null ? (p ? { p, qp: i === 1 ? 2 : 1 } : {}) : { p, qp: i === 1 ? 2 : 1, qr: (i === 1 ? 2 : 1) * rs[k] / 100, nota: rs[k] === 0 ? "Caminhão não liberado" : "" })) } })),
    wla_itens: [
      { id: "c:EST-002", tipo: "check", dados: { id_ativ: "EST-002", nome: "Montagem das treliças T3 e T4", v: { eng_planoderigging: 3, mat_entregue: 2 }, obs: "Plano de rigging do guindaste de 160 t em revisão." }, atualizado_em: agora },
      { id: "c:TUB-002", tipo: "check", dados: { id_ativ: "TUB-002", nome: "Teste hidrostático da linha LP-330", v: { qua_procedimentos: 2 }, obs: "" }, atualizado_em: agora },
      { id: "demo-w1", tipo: "acao", dados: { id_ativ: "EST-002", ativo: "PRÉDIO DE CTs", atividade: "Montagem das treliças T3 e T4", oque: "Aprovar o plano de rigging do guindaste de 160 t", quem: "Thiago Martins", empresa: "PAREX", quando: dia(seg, 2), m6: "Método", setor: "Engenharia", tipo: "Engenharia - Plano de rigging/trabalho?", disc: "ESTRUTURAS METÁLICAS", farol: "Impeditivo", crit: "eng_planoderigging" }, atualizado_em: agora },
      { id: "demo-w2", tipo: "acao", dados: { id_ativ: "EST-002", ativo: "PRÉDIO DE CTs", atividade: "Montagem das treliças T3 e T4", oque: "Entregar os parafusos das ligações na frente", quem: "Maicon", empresa: "PAREX", quando: dia(seg, -3), m6: "Material", setor: "Materiais", tipo: "Materiais - Entregue?", disc: "ESTRUTURAS METÁLICAS", farol: "Não impeditivo", crit: "mat_entregue" }, atualizado_em: agora },
      { id: "demo-w3", tipo: "acao", dados: { id_ativ: "TUB-002", ativo: "", atividade: "Teste hidrostático da linha LP-330", oque: "Emitir o procedimento do teste hidrostático", quem: "Marcos Issa", empresa: "VALE", quando: dia(seg, -6), concluida: dia(seg, -7), m6: "Medida", setor: "Qualidade", tipo: "Qualidade - Procedimentos ?", disc: "TUBULAÇÃO", farol: "Concluído" }, atualizado_em: agora }],
    marcos_entregas: [
      { id: "demo-m1", id_cron: "EST-001", descricao_cron: "Montagem da estrutura metálica do TR-01", disc: "ESTRUTURAS METÁLICAS", entrega: "Estrutura do TR-01 liberada para a mecânica", semana: dia(seg, 7), status: "andamento", atualizado_em: agora },
      { id: "demo-m2", id_cron: "TUB-003", descricao_cron: "Suportação da tubulação de utilidades", disc: "TUBULAÇÃO", entrega: "Suportes prontos para o teste", semana: dia(seg, -7), status: "concluida", atualizado_em: agora },
      { id: "demo-m3", id_cron: "TUB-002", descricao_cron: "Teste hidrostático da linha LP-330", disc: "TUBULAÇÃO", entrega: "Linha LP-330 testada e aprovada", semana: dia(seg, 14), status: "programada", cor: "amarelo", atualizado_em: agora },
      { id: "demo-m4", id_cron: "EST-002", descricao_cron: "Montagem das treliças T3 e T4", disc: "ESTRUTURAS METÁLICAS", entrega: "Treliças T3/T4 montadas", semana: dia(seg, -7), status: "nao_executada", atualizado_em: agora }] };
}

/** Cronograma de exemplo do modo demonstração (linha de base × tendência), com atrasos de vários tamanhos. */
function cronogramaDemo(seg, dia) {
  const d = n => diaDe(dia(seg, n));
  const A = (id, nome, iLB, fLB, i, f, pct, folga, extra = {}) => ({ id, nome, iniLB: d(iLB), fimLB: d(fLB), ini: d(i), fim: d(f), pct, folga, ...extra });
  const atividades = [
    { id: "EST", nome: "ESTRUTURAS METÁLICAS", res: true, nivel: 1, disc: "ESTRUTURAS METÁLICAS", iniLB: d(-40), fimLB: d(30), ini: d(-38), fim: d(52) },
    A("EST-001", "Montagem da estrutura metálica do TR-01", -40, 5, -38, 27, 55, -4, { nivel: 2, disc: "ESTRUTURAS METÁLICAS", ativo: "TR-01" }),
    A("EST-002", "Montagem das treliças T3 e T4", -10, 20, -6, 26, 20, 3, { pred: ["EST-001"], nivel: 2, disc: "ESTRUTURAS METÁLICAS", ativo: "PRÉDIO DE CTs" }),
    A("EST-003", "Torqueamento e inspeção das ligações", 10, 30, 22, 52, 0, 0, { pred: ["EST-002"], nivel: 2, disc: "ESTRUTURAS METÁLICAS" }),
    A("EST-M01", "Término de completação mecânica TR-01", 30, 30, 52, 52, 0, 0, { pred: ["EST-003"], nivel: 2, disc: "ESTRUTURAS METÁLICAS" }),
    { id: "TUB", nome: "TUBULAÇÃO", res: true, nivel: 1, disc: "TUBULAÇÃO", iniLB: d(-20), fimLB: d(40), ini: d(-20), fim: d(46) },
    A("TUB-001", "Tubulação de água de processo 6\"", -20, 12, -18, 20, 35, 6, { nivel: 2, disc: "TUBULAÇÃO", ativo: "TR-01" }),
    A("TUB-002", "Teste hidrostático da linha LP-330", 14, 22, 21, 25, 0, 12, { pred: ["TUB-001"], nivel: 2, disc: "TUBULAÇÃO" }),
    A("TUB-003", "Suportação da tubulação de utilidades", -15, -2, -15, 1, 80, 9, { nivel: 2, disc: "TUBULAÇÃO" }),
    A("TUB-M01", "Término de completação mecânica Linha LP-330", 22, 22, 25, 25, 0, 12, { pred: ["TUB-002"], nivel: 2, disc: "TUBULAÇÃO" }),
    A("TUB-M02", "Término da suportação de utilidades", -2, -2, 1, 1, 100, 9, { nivel: 2, disc: "TUBULAÇÃO" }),
    { id: "ELE", nome: "ELÉTRICA", res: true, nivel: 1, disc: "ELÉTRICA", iniLB: d(-30), fimLB: d(45), ini: d(-30), fim: d(48) },
    A("ELE-001", "Lançamento de cabos de força 0,6/1 kV", -30, 10, -28, 31, 40, -2, { nivel: 2, disc: "ELÉTRICA", resp: "Paula Rocha", ativo: "PRÉDIO DE CTs" }),
    A("ELE-002", "Montagem de eletrocalhas", -25, 5, -25, 8, 65, 4, { nivel: 2, disc: "ELÉTRICA" }),
    A("ELE-003", "Montagem dos painéis do CCM-32", -5, 15, -5, 15, 30, 10, { pred: ["ELE-002"], nivel: 2, disc: "ELÉTRICA", ativo: "CCM-32" }),
    A("ELE-004", "Aterramento da subestação", -45, -10, -45, -12, 100, 15, { nivel: 2, disc: "ELÉTRICA" })
  ];
  const agora = new Date().toISOString();
  return [{ id: "demo-admin", dados: { arquivo: "Cronograma TR126 (exemplo).xlsx", atividades: atividades.filter(a => a.disc !== "ELÉTRICA"), colunas: { id: "ID", nome: "Nome da tarefa", iniLB: "Início da linha de base", fimLB: "Término da linha de base", ini: "Início", fim: "Término", pct: "% concluída", folga: "Folga total" } }, importado_em: agora },
    { id: "demo-tecnico", dados: { arquivo: "Cronograma Elétrica.xlsx", atividades: atividades.filter(a => a.disc === "ELÉTRICA") }, importado_em: agora }];
}

// Cadastros do tablet de demonstração (mesmas tabelas e campos do app), para as telas Dashboard, Projetos, Notas, Efetivo...
function espelhoDemo(segIso) {
  const s = diaDe(segIso), t = Date.now(), h = diaDe(hoje());
  const pastas = [["pa1", null, "Área 310 — Transportadores"], ["pa2", null, "Área 320 — Elétrica"], ["pa3", "pa1", "Estrutura metálica"], ["pa4", null, "Área 330/340 — Utilidades"]]
    .map(([id, parentId, nome]) => ({ id, parentId, nome, createdAt: t, updatedAt: t }));
  const projetos = [["pj1", "pa3", "DE-3010", "Transportador TR-01 — planta geral", "Estrutura", "Área 310", "C"], ["pj2", "pa3", "DE-3011", "Transportador TR-01 — detalhes de ligação", "Estrutura", "Área 310", "A"],
    ["pj3", "pa2", "DE-3120", "Rede de cabos da área 320", "Elétrica", "Área 320", "B"], ["pj4", "pa4", "DE-3300", "Água de processo — isométricos", "Tubulação", "Área 330", "B"], ["pj5", "pa4", "DE-3400", "Casa de bombas", "Mecânica", "Área 340", "A"]]
    .map(([id, pastaId, codigo, titulo, disciplina, area, rev]) => ({ id, pastaId, codigo, titulo, descricao: "", disciplina, area, revisaoAtual: rev, contrato: "CT-045/2026", arquivado: 0, createdAt: t, updatedAt: t }));
  const documentos = [], revisoes = [];
  projetos.forEach((p, i) => {
    documentos.push({ id: "dc" + i, projetoId: p.id, titulo: "Desenho " + p.codigo, principal: 1, createdAt: t, updatedAt: t });
    const revs = ["A", "B", "C"].slice(0, "ABC".indexOf(p.revisaoAtual) + 1);
    revs.forEach((r, k) => revisoes.push({ id: `rv${i}${k}`, documentoId: "dc" + i, revisao: r, arquivo: "", nomeOriginal: `${p.codigo}_REV${r}.pdf`, tamanhoBytes: 2.4e6 + i * 4e5 + k * 1e5, sha256: "",
      paginas: 3 + i % 3, ultimaPagina: 0, vigente: k === revs.length - 1 ? 1 : 0, importadoEm: t - (revs.length - k) * 864e6, updatedAt: t }));
  });
  documentos.push({ id: "dcx", projetoId: "pj1", titulo: "Lista de materiais", principal: 0, createdAt: t, updatedAt: t });
  revisoes.push({ id: "rvx", documentoId: "dcx", revisao: "0", arquivo: "", nomeOriginal: "LM-3010.pdf", tamanhoBytes: 380000, sha256: "", paginas: 2, ultimaPagina: 0, vigente: 1, importadoEm: t - 3e8, updatedAt: t });
  const supervisores = [{ id: "sp1", nome: "Marcos Pereira", matricula: "8801", disciplina: "Mecânica", ativo: 1, updatedAt: t }, { id: "sp2", nome: "Paula Rocha", matricula: "8802", disciplina: "Elétrica", ativo: 1, updatedAt: t }];
  const encarregados = [["en1", "José Santos", "Estrutura", "sp1", "E-01"], ["en2", "Rafael Costa", "Elétrica", "sp2", "E-02"], ["en3", "Luiz Alves", "Tubulação", "sp1", "E-03"], ["en4", "Sérgio Melo", "Mecânica", "sp1", "E-04"]]
    .map(([id, nome, disciplina, supervisorId, equipe], i) => ({ id, nome, matricula: "77" + (10 + i), disciplina, supervisorId, equipe, ativo: 1, updatedAt: t }));
  const categorias_profissionais = ["Montador", "Eletricista", "Encanador", "Soldador", "Ajudante", "Mecânico montador"].map((nome, i) => ({ id: "ct" + (i + 1), nome, ativo: i === 5 ? 0 : 1 }));
  const nomes = ["Antônio Ribeiro", "Bruno Teixeira", "Cláudio Nunes", "Daniel Moura", "Edson Farias", "Fábio Gomes", "Gilberto Cruz", "Hélio Barros", "Igor Pacheco", "Jonas Prado", "Kleber Dias", "Leandro Pires", "Márcio Reis", "Nélson Vieira"];
  const funcoes = ["Montador", "Montador", "Soldador", "Ajudante", "Eletricista", "Eletricista", "Ajudante", "Encanador", "Encanador", "Ajudante", "Mecânico montador", "Montador", "Eletricista", "Ajudante"];
  const colaboradores = nomes.map((nome, i) => { const e = encarregados[[0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 0, 1, 3][i]];
    return { id: "cb" + i, matricula: String(20100 + i * 7), nome, codigoEquipe: e.equipe, funcao: funcoes[i], tipo: funcoes[i] === "Ajudante" ? "Indireto" : "Direto", disciplina: e.disciplina, statusRh: i === 6 ? "Férias" : "Ativo",
      supervisorId: e.supervisorId, encarregadoId: e.id, area: "", observacoes: "", turno: i % 5 === 4 ? "Noturno" : "Diurno", ativo: i === 6 ? 0 : 1, updatedAt: t }; });
  const indices_produtividade = [["ix1", "EST-001", "Montagem de estrutura metálica leve/média", "Estrutura", "t", 18, "HH_POR_UNIDADE"], ["ix2", "MEC-010", "Montagem de chutes e calhas", "Mecânica", "t", 22, "HH_POR_UNIDADE"],
    ["ix3", "ELE-021", "Lançamento de cabos de força até 95 mm²", "Elétrica", "m", 0.35, "HH_POR_UNIDADE"], ["ix4", "ELE-030", "Montagem de eletrocalha perfurada", "Elétrica", "m", 1.1, "UNIDADE_POR_HH"],
    ["ix5", "TUB-006", "Montagem de tubulação aço carbono 6\"", "Tubulação", "m", 2.4, "HH_POR_UNIDADE"], ["ix6", "INS-002", "Instalação de instrumento de campo", "Instrumentação", "un", 6, "HH_POR_UNIDADE"],
    ["ix7", "MEC-050", "Alinhamento de conjunto motor-bomba", "Mecânica", "un", 16, "HH_POR_UNIDADE"], ["ix8", "TUB-090", "Teste hidrostático/estanqueidade por linha", "Tubulação", "un", 12, "HH_POR_UNIDADE"],
    ["ix9", "CIV-003", "Grauteamento de base", "Civil", "m³", 30, "HH_POR_UNIDADE"]]
    .map(([id, codigo, descricao, disciplina, unidade, valor, tipo], i) => ({ id, codigo, descricao, disciplina, unidade, valor, tipo, fonte: i === 8 ? "Histórico obra 2024" : "Padrão da empresa rev. 3", validade: i === 8 ? h - 30 : h + 300, observacoes: "", ativo: i === 8 ? 0 : 1, updatedAt: t }));
  const A = [ // seq, descrição, projeto, disciplina, área, encarregado, supervisor, início, término, qtd, und, %, efetivo, índice, status, edt
    [101, "Montagem de estrutura metálica do transportador TR-01", "pj1", "Estrutura", "Área 310", "en1", "sp1", -14, 11, 42, "t", 55, 6, "ix1", "EM_EXECUCAO", "1.1"],
    [102, "Montagem de chutes e calhas", "pj2", "Mecânica", "Área 310", "en4", "sp1", -3, 18, 18, "t", 20, 4, "ix2", "LIBERADA", "1.2"],
    [205, "Lançamento de cabos de força 0,6/1 kV", "pj3", "Elétrica", "Área 320", "en2", "sp2", -10, 15, 3200, "m", 40, 5, "ix3", "EM_EXECUCAO", "2.1"],
    [206, "Montagem de eletrocalhas", "pj3", "Elétrica", "Área 320", "en2", "sp2", -12, 4, 640, "m", 65, 3, "ix4", "EM_EXECUCAO", "2.2"],
    [310, "Tubulação de água de processo 6\"", "pj4", "Tubulação", "Área 330", "en3", "sp1", 0, 24, 280, "m", 10, 4, "ix5", "PROGRAMADA", "3.1"],
    [311, "Instalação de instrumentos de campo", "pj4", "Instrumentação", "Área 330", "en3", "sp1", 7, 28, 36, "un", 0, 2, "ix6", "BLOQUEADA", "3.2"],
    [401, "Alinhamento de bombas", "pj5", "Mecânica", "Área 340", "en4", "sp1", -20, -6, 6, "un", 100, 2, "ix7", "CONCLUIDA", "4.1"],
    [402, "Teste de estanqueidade", "pj5", "Tubulação", "Área 340", "en3", "sp1", -9, -2, 4, "un", 25, 2, "ix8", "EM_EXECUCAO", "4.2"],
    [403, "Grauteamento das bases das bombas", "pj5", "Civil", "Área 340", null, null, 14, 20, 3, "m³", 0, 0, null, "NAO_INICIADA", "4.3"]
  ];
  const atividades = A.map(([seq, descricao, projetoId, disciplina, area, encarregadoId, supervisorId, i0, i1, q, unidade, pc, ef, indiceId, status, edt], k) => ({
    id: "at" + seq, seq, projetoId, descricao, disciplina, area, cwp: "CWP-" + String(seq).slice(0, 2), encarregadoId, supervisorId, inicioPlanejado: s + i0, terminoPlanejado: s + i1,
    quantidadePrevista: q, unidade, percentualConcluido: pc, efetivoPrevisto: ef, indiceId, observacoes: "", status, prioridade: 0, createdAt: t, updatedAt: t, edt, tipo: "Montagem", ponderacao: 100,
    pendencia: seq === 311 ? "Instrumentos ainda não entregues pelo fornecedor" : seq === 205 ? "Bobinas 3x95 mm² em falta no almoxarifado" : "", responsavelTratativa: seq === 311 ? "Suprimentos" : "",
    dataRetirada: null, statusPendencia: seq === 311 ? "PENDENTE" : "" }));
  const alocacoes_efetivo = [["at101", "en1", "ct1", 4, s - 14, s + 11], ["at101", "en1", "ct4", 2, s - 14, s + 11], ["at205", "en2", "ct2", 3, s - 10, s + 15], ["at206", "en2", "ct2", 2, s - 12, s + 4],
    ["at310", "en3", "ct3", 2, s, s + 24], ["at102", "en4", "ct6", 2, s - 3, s + 18]]
    .map(([atividadeId, encarregadoId, categoriaId, quantidade, inicio, fim], i) => ({ id: "al" + i, atividadeId, encarregadoId, categoriaId, quantidade, horasDia: 8.8, inicio, fim, dias: Painel.dias(inicio, fim, { dias: 5 }), updatedAt: t }));
  const indisponibilidades = [{ id: "in1", encarregadoId: "en2", data: s + 2, hhIndisponiveis: 17.6, motivo: "Treinamento NR-10 (2 eletricistas)" }, { id: "in2", encarregadoId: "en1", data: s - 3, hhIndisponiveis: 8.8, motivo: "Exame periódico" }];
  const registros_producao = [];
  atividades.forEach((a, k) => {
    if (!["EM_EXECUCAO", "CONCLUIDA"].includes(a.status)) return;
    for (let d = a.inicioPlanejado; d <= Math.min(h, a.terminoPlanejado); d++) {
      if (dsIso(d) > 5) continue;
      const dur = Painel.dias(a.inicioPlanejado, a.terminoPlanejado, { dias: 5 }) || 1, ix = indices_produtividade.find(i => i.id === a.indiceId);
      const q = Math.round(a.quantidadePrevista / dur * (0.75 + ((k * 7 + d) % 5) / 10) * 10) / 10;
      const hhp = ix ? (ix.tipo === "UNIDADE_POR_HH" ? q / ix.valor : q * ix.valor) : 8;
      registros_producao.push({ id: `rp${k}-${d}`, atividadeId: a.id, data: d, quantidadeExecutada: q, hhConsumidas: Math.round(hhp * (0.9 + (k % 3) * 0.12) * 10) / 10, efetivoReal: a.efetivoPrevisto, observacao: (d % 4 === 0) ? "Frente liberada pela segurança às 8h" : "", updatedAt: t });
    }
  });
  const relatorios = [[12, "Montagem da treliça T3 do TR-01", "pj1", "at101", "en1", "sp1", -2, "FINALIZADO"], [13, "Lançamento de cabos — trecho CCM-32 a MCC-02", "pj3", "at205", "en2", "sp2", -1, "RASCUNHO"],
    [11, "Alinhamento das bombas B-401 A/B", "pj5", "at401", "en4", "sp1", -8, "FINALIZADO"]]
    .map(([numero, titulo, projetoId, atividadeId, encarregadoId, supervisorId, d, status]) => ({ id: "rl" + numero, numero, titulo, projetoId, contrato: "CT-045/2026", data: s + d, disciplina: "", area: projetos.find(p => p.id === projetoId).area,
      responsavel: "João Silva", encarregadoId, supervisorId, atividadeId, descricao: "Registro fotográfico do avanço da frente de serviço.", observacoes: numero === 13 ? "Faltam as fotos do trecho final." : "", status, createdAt: t, updatedAt: t }));
  const fotos = []; relatorios.forEach((r, i) => { for (let k = 0; k < 4 - i; k++) fotos.push({ id: `ft${i}${k}`, relatorioId: r.id, ordem: k, arquivo: "", legenda: ["Vista geral da frente", "Detalhe da ligação", "Equipe em atividade", "Conferência final"][k], observacao: "", atividadeId: r.atividadeId, dataHora: t - k * 36e5 }); });
  // Notas: traços como os da caneta (frações da largura/altura da folha A4).
  const traco = (x0, y0, larg, ondas, cor = 0xFF111111 | 0) => { const pts = []; for (let i = 0; i <= 40; i++) { const f = i / 40; pts.push(`${(x0 + f * larg).toFixed(4)},${(y0 + Math.sin(f * Math.PI * ondas) * 0.006 + (i % 3) * 0.0012).toFixed(4)}`); } return ["n" + Math.random().toString(36).slice(2, 8), 0, "CANETA", cor, "0.00350", t, "", pts.join(";")].join("\t"); };
  const linhas = (y0, n, cor) => Array.from({ length: n }, (_, i) => traco(0.08, y0 + i * 0.034, 0.5 + ((i * 37) % 30) / 100, 14 + i * 3, cor));
  const notas = [
    { id: "nt1", ativo: "TR-01", tinta: [...linhas(0.1, 6), ["r1", 0, "RETANGULO", 0xFFEF507F | 0, "0.00400", t, "", "0.06,0.33;0.70,0.42"].join("\t"), ...linhas(0.36, 2, 0xFFD93025 | 0)].join("\n"), autor: "João Silva", createdAt: t - 864e5, updatedAt: t - 3e6 },
    { id: "nt2", ativo: "CCM-32", tinta: [...linhas(0.1, 4, 0xFF0149D1 | 0), ["s1", 0, "SETA", 0xFF0149D1 | 0, "0.00400", t, "", "0.15,0.30;0.55,0.24"].join("\t"), ["tx", 0, "TEXTO", 0xFF111111 | 0, "0.00400", t, encodeURIComponent("Confirmar bitola com a engenharia"), "0.08,0.36"].join("\t")].join("\n"), autor: "Ana Souza", createdAt: t - 2 * 864e5, updatedAt: t - 864e5 },
    { id: "nt3", ativo: "TR-01", tinta: [...linhas(0.1, 3), ["m1", 0, "MARCA_TEXTO", 0xFFFFD54F | 0, "0.00600", t, "", "0.08,0.168;0.5,0.168"].join("\t")].join("\n"), autor: "João Silva", createdAt: t - 5 * 864e5, updatedAt: t - 5 * 864e5 },
    { id: "nt4", ativo: "B-401", tinta: linhas(0.1, 5).join("\n"), autor: "João Silva", createdAt: t - 9 * 864e5, updatedAt: t - 9 * 864e5 }
  ];
  const tabelas = { pastas, projetos, documentos, revisoes, supervisores, encarregados, colaboradores, categorias_profissionais, alocacoes_efetivo, indisponibilidades,
    indices_produtividade, atividades, registros_producao, relatorios, fotos, notas, config: [{ jornada: 8.8, diasPorSemana: 5 }] };
  const agora = new Date().toISOString();
  return Object.entries(tabelas).map(([tabela, dados]) => ({ tabela, usuario_id: "demo-1", dados, atualizado_em: agora, recebido_em: agora }));
}

function imagemDemo(n) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 841 595"><rect width="841" height="595" fill="#fff"/><g stroke="#9aa" fill="none" stroke-width="1.5">` +
    `<rect x="30" y="30" width="781" height="535"/><path d="M80 120h680M80 220h680M80 320h680M80 420h680M200 80v440M420 80v440M640 80v440"/></g>` +
    `<path d="M120 ${150 + n * 30} C 260 ${90 + n * 20}, 380 ${300 - n * 10}, 560 ${200 + n * 25}" stroke="#0149D1" stroke-width="6" fill="none" stroke-linecap="round"/>` +
    `<rect x="${300 + n * 40}" y="350" width="160" height="70" fill="#FF5D92" fill-opacity=".35"/><text x="50" y="560" font-family="Arial" font-size="18" fill="#555">Página ${n} · exemplo do modo demonstração</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

/** Colunas pedidas no select (como o Supabase): "a, b, apelido:dados->>campo, x:dados->obj". "*" ou nada = linha inteira. */
function projetarDemo(rows, cols) {
  const lista = String(cols || "*").split(",").map(x => x.trim()).filter(Boolean);
  if (!lista.length || lista.includes("*")) return rows;
  const campos = lista.map(c => { const m = /^(?:(\w+):)?(\w+)(?:(->>?)(\w+))?$/.exec(c) || []; return { nome: m[1] || m[4] || m[2], col: m[2], op: m[3], chave: m[4] }; });
  return rows.map(r => Object.fromEntries(campos.map(f => {
    let v = r[f.col]; if (f.op) { v = v == null ? null : v[f.chave]; if (f.op === "->>" && v != null) v = typeof v === "object" ? JSON.stringify(v) : String(v); }
    return [f.nome, v ?? null];
  })));
}
function clienteDemo() {
  const banco = dadosDemo();
  const consulta = tabela => {
    let linhas = (banco[tabela] || []).slice(), mudanca = null, filtros = [], de = 0, ate = Infinity, gravar = null, apagar = false, colunas = null;
    const q = {
      select(cols) { colunas = cols; return q; },
      eq(c, v) { filtros.push([c, v]); return q; },
      in(c, vs) { filtros.push([c, vs, "in"]); return q; },
      gte(c, v) { filtros.push([c, v, "gte"]); return q; },
      order(c, o = {}) { const asc = o.ascending !== false; linhas.sort((a, b) => String(a[c] ?? "").localeCompare(String(b[c] ?? "")) * (asc ? 1 : -1)); return q; },
      range(a, b) { de = a; ate = b; return q; },
      limit(n) { de = 0; ate = n - 1; return q; },
      update(m) { mudanca = m; return q; },
      upsert(m) { gravar = JSON.parse(JSON.stringify(m)); return q; },
      insert(m) { gravar = [].concat(JSON.parse(JSON.stringify(m))).map(x => ({ id: x.id || x.email || novoId(), ...x })); return q; },
      delete() { apagar = true; return q; },
      maybeSingle() { return q.then(r => ({ data: r.data[0] || null, error: null })); },
      then(ok, erro) {
        const t = banco[tabela] = banco[tabela] || [];
        if (gravar) {
          const chave = x => x.id ?? `${x.atividade_id}|${x.dia}`;
          for (const g of [].concat(gravar)) { const i = t.findIndex(x => chave(x) === chave(g)); g.recebido_em = new Date().toISOString(); if (i >= 0) t[i] = g; else t.push(g); }
          return Promise.resolve({ data: null, error: null }).then(ok, erro);
        }
        let r = linhas.filter(l => filtros.every(([c, v, op]) => op === "in" ? v.includes(l[c]) : op === "gte" ? String(l[c] ?? "") >= String(v) : l[c] === v));
        if (apagar) { banco[tabela] = t.filter(x => !r.includes(x)); return Promise.resolve({ data: null, error: null }).then(ok, erro); }
        if (mudanca) r.forEach(l => Object.assign(l, mudanca));
        return Promise.resolve({ data: projetarDemo(JSON.parse(JSON.stringify(r.slice(de, ate + 1))), colunas), error: null }).then(ok, erro);
      }
    };
    return q;
  };
  // Funções do banco (editar e excluir conta) no modo demonstração.
  const rpc = async (nome, a) => {
    const P = banco.perfis, eu = DEMO === "tecnico" ? "demo-tecnico" : "demo-admin", p = P.find(x => x.id === a.alvo);
    if (!p) return { data: null, error: { message: "Conta não encontrada." } };
    if (nome === "excluir_conta") { if (p.id === eu) return { data: null, error: { message: "O administrador não pode excluir a própria conta." } }; banco.perfis = P.filter(x => x !== p); return { data: "excluida", error: null }; }
    if (nome === "editar_conta") {
      Object.assign(p, { nome: a.novo_nome ?? p.nome, matricula: a.nova_matricula ?? p.matricula, disciplina: a.nova_disciplina ?? p.disciplina });
      if (p.id !== eu) { if (a.novo_ativo != null) p.ativo = a.novo_ativo; if (a.novo_papel) p.papel = a.novo_papel; }
      return { data: null, error: null };
    }
    return { data: null, error: { message: "Função desconhecida." } };
  };
  return {
    from: consulta, rpc,
    storage: { from: () => ({ createSignedUrls: async caminhos => ({ data: caminhos.map(c => ({ path: c, signedUrl: imagemDemo(Number(c.replace(/\D/g, "")) || 1) })) }),
      upload: async () => ({ data: {}, error: null }), remove: async () => ({ data: [], error: null }), createSignedUrl: async () => ({ data: { signedUrl: "about:blank" }, error: null }) }) },
    auth: {
      getSession: async () => ({ data: { session: { demo: true } } }),
      getUser: async () => ({ data: { user: { id: DEMO === "tecnico" ? "demo-tecnico" : DEMO === "cliente" ? "demo-cliente" : DEMO === "producao" ? "demo-producao" : DEMO === "qualidade" ? "demo-qualidade" : DEMO === "medicao" ? "demo-medicao" : DEMO === "sup_supervisor" ? "demo-supervisora" : DEMO === "sup_comprador" ? "demo-comprador" : "demo-admin" } } }),
      signOut: async () => { try { sessionStorage.removeItem("vertice_demo"); } catch (e) {} }
    }
  };
}

function entrarDemo(papel = "admin") {
  try { sessionStorage.setItem("vertice_demo", papel); } catch (e) {}
  DEMO = papel; sb = clienteDemo();
  carregarPerfil();
}
