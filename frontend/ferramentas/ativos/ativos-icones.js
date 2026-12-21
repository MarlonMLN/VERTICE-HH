// ------------------------------------------------------------------ Ativos: ícones grandes dos instrumentos e equipamentos (pedido do MARLON, 17/12/2026)
/**
 * Modelos de ícones grandes (desenho 64×64, linhas na cor do VÉRTICE e detalhes em verde, vermelho e amarelo) para
 * representar, na ferramenta Ativos, cada instrumento ou equipamento do Take Off e cada tipo de ativo da obra.
 * O ícone de um item sai da DESCRIÇÃO / TIPO / TAG dele (primeira regra que combina, na ordem da lista); a PQ decide
 * quando nada combina (cabo, eletroduto, leito, luminária). O ícone do ativo sai do prefixo do nome (TR-, AL-, PN-, SE-...).
 * Para acrescentar um ícone: um objeto { k, nome, re, svg } em AT_ICONES (antes de um mais genérico) — usado nos cartões e na lista de itens.
 * Classes do desenho (ativos.css): a = preenchimento verde-claro, d = cor do traço, r = vermelho, y = amarelo, g = verde, s = cinza.
 */
const AT_ICONES = [
  { k: "desalinhamento", nome: "Chave de desalinhamento", re: /DESALINHAMENTO/,
    svg: `<rect x="6" y="38" width="52" height="8" rx="4" class="s"/><circle cx="10" cy="42" r="4"/><circle cx="54" cy="42" r="4"/><path d="M14 38h36M14 46h36"/>
      <rect x="22" y="8" width="20" height="16" rx="2" class="a"/><path d="M32 24v6"/><path d="M32 30l-8 8" stroke-width="3"/><circle cx="24" cy="38" r="2.5" class="y"/><circle cx="37" cy="16" r="2" class="g"/><path d="M26 13h6"/>` },
  { k: "emergencia_cabo", nome: "Chave de emergência (cabo de puxar)", re: /CHAVE DE EM|PULL CORD|CABO DE PUXAR/,
    svg: `<rect x="20" y="10" width="24" height="22" rx="2" class="a"/><path d="M32 32v4"/><path d="M26 20l12-6" stroke-width="3.2"/><circle cx="38" cy="14" r="2.6" class="r"/>
      <path d="M4 40c10 4 18 4 28 -4s18-8 28-4" stroke-dasharray="3 3"/><rect x="28" y="36" width="8" height="10" rx="2" class="r"/><path d="M24 26h4"/>` },
  { k: "nivel_portinhola", nome: "Chave de nível (portinhola)", re: /PORTINHOLA|CHAVE DE NIVEL/,
    svg: `<path d="M8 8h48l-14 26v22H22V34z" class="s"/><path d="M8 8l14 26M56 8L42 34"/><rect x="40" y="16" width="16" height="12" rx="2" class="a"/>
      <path d="M44 28l-6 14" stroke-width="3"/><path d="M38 42l-6 0" stroke-width="3"/><circle cx="52" cy="22" r="2" class="g"/><path d="M22 46h20" stroke-dasharray="2 3"/>` },
  { k: "rasgo", nome: "Detector de rasgo (rip cord)", re: /RASGO|RIP CORD/,
    svg: `<rect x="6" y="22" width="52" height="16" rx="3" class="s"/><path d="M6 22h52M6 38h52"/><path d="M10 30l5-5 5 10 5-10 5 10 5-10 5 10 5-10 5 5" class="nf" stroke="#E53935"/>
      <rect x="24" y="44" width="16" height="12" rx="2" class="a"/><path d="M32 38v6"/><circle cx="32" cy="50" r="2" class="g"/>` },
  { k: "esticamento", nome: "Sensor / detector de esticamento", re: /ESTICAMENTO|CELULA DE CARGA|TRANSDUTOR|CONTROLADOR DO ESTIC/,
    svg: `<circle cx="16" cy="32" r="9" class="s"/><circle cx="16" cy="32" r="3"/><path d="M25 32h14"/><path d="M39 24h8l4 8-4 8h-8z" class="a"/>
      <path d="M51 32h8"/><path d="M28 26l4-4 4 4M28 38l4 4 4-4"/><path d="M8 48h48" stroke-dasharray="4 3"/><path d="M14 52l-6-4 6-4M50 44l6 4-6 4"/>` },
  { k: "velocidade", nome: "Sensor de velocidade / vigia", re: /VELOCIDADE|VIGIA|ENCODER|ROTACAO/,
    svg: `<circle cx="24" cy="34" r="16" class="s"/><circle cx="24" cy="34" r="4" class="d"/><path d="M24 18v6M24 44v6M8 34h6M34 34h6M13 23l4 4M35 45l-4-4M13 45l4-4"/>
      <rect x="44" y="26" width="14" height="16" rx="2" class="a"/><path d="M44 34h-4" stroke="#0C9388"/><path d="M38 30c2 2 2 6 0 8" stroke="#0C9388"/><circle cx="51" cy="30" r="2" class="g"/>
      <path d="M24 14a20 20 0 0118 10" class="nf"/><path d="M42 20l0 4-4 0" class="nf"/>` },
  { k: "magnetico", nome: "Sensor magnético / fim de curso", re: /MAGNETICO|FIM DE CURSO|SENSOR DE POSICAO|CHAVE DE POSICAO|CHAVE DE CICLO|INDUTIVO|PROXIMIDADE/,
    svg: `<rect x="8" y="24" width="34" height="16" rx="3" class="a"/><path d="M14 24v16M20 24v16M26 24v16M32 24v16"/><rect x="42" y="27" width="8" height="10" rx="1" class="d"/>
      <circle cx="11" cy="20" r="2.5" class="g"/><path d="M8 32H2"/><path d="M54 24c3 4 3 12 0 16M58 20c5 6 5 18 0 24" stroke="#0C9388" class="nf"/><path d="M8 48h20" stroke-dasharray="3 3"/>` },
  { k: "nivel_tx", nome: "Transmissor de nível", re: /TRANSMISSOR DE NIVEL|RADAR|NIVEL CONTINUO|ULTRASSOM/,
    svg: `<path d="M10 24h44v32H10z" class="s"/><path d="M10 40h44" stroke="#0C9388" stroke-dasharray="4 3"/><rect x="24" y="6" width="16" height="12" rx="3" class="a"/><path d="M32 18v6"/>
      <path d="M26 28c4 3 8 3 12 0M24 33c5 4 11 4 16 0" stroke="#0C9388" class="nf"/><circle cx="36" cy="12" r="2" class="g"/><path d="M10 48h44" class="nf"/>` },
  { k: "sirene", nome: "Sirene / sinalizador audiovisual", re: /SIRENE|SINALIZADOR|AUDIO VISUAL|AUDIOVISUAL|BUZINA|GIROFLEX/,
    svg: `<rect x="10" y="40" width="44" height="14" rx="2" class="a"/><path d="M18 40V28a14 14 0 0128 0v12" class="y"/><path d="M24 30a8 8 0 018-8"/>
      <path d="M6 18l6 5M58 18l-6 5M32 4v8M14 8l4 6M50 8l-4 6" stroke="#E53935"/><circle cx="20" cy="47" r="2" class="d"/><path d="M28 47h18"/>` },
  { k: "botoeira_emerg", nome: "Botoeira de emergência", re: /BOTOEIRA DE EMERG|EMERGENCIA COGUMELO|BOTAO DE EMERG/,
    svg: `<rect x="12" y="14" width="40" height="42" rx="4" class="y"/><circle cx="32" cy="36" r="12" class="r"/><path d="M22 36h20" stroke-width="3"/><path d="M26 30h12"/>
      <path d="M20 14V8h24v6"/><path d="M26 58v4M38 58v4"/>` },
  { k: "botoeira", nome: "Botoeira de comando local", re: /BOTOEIRA|COMANDO LOCAL|CAIXA DE COMANDO/,
    svg: `<rect x="14" y="6" width="36" height="52" rx="4" class="a"/><circle cx="32" cy="18" r="6" class="g"/><circle cx="32" cy="34" r="6" class="r"/><rect x="26" y="44" width="12" height="8" rx="2" class="d"/>
      <path d="M32 44v-2M29 52h6" /><path d="M26 58v4M38 58v4"/>` },
  { k: "fumaca", nome: "Detector de fumaça e temperatura", re: /FUMACA|DETECTOR PONTUAL|DETECTOR TERMICO|TERMOVELOCIMETRICO/,
    svg: `<path d="M6 14h52"/><path d="M12 14v6a20 20 0 0040 0v-6" class="a"/><circle cx="32" cy="22" r="4" class="r"/><path d="M20 20h4M40 20h4"/>
      <path d="M22 50c-4-4 4-6 0-10M32 56c-4-4 4-6 0-10M42 50c-4-4 4-6 0-10" stroke="#9AA3B2" class="nf"/>` },
  { k: "acionador", nome: "Acionador manual", re: /ACIONADOR MANUAL|QUEBRE O VIDRO|ACIONADOR/,
    svg: `<rect x="10" y="8" width="44" height="48" rx="3" class="r"/><rect x="18" y="18" width="28" height="22" rx="2" fill="#fff"/><path d="M22 36l20-14" stroke="#E53935"/>
      <path d="M26 26h12"/><rect x="26" y="44" width="12" height="6" rx="1" fill="#fff"/>` },
  { k: "modulo_spci", nome: "Módulo endereçável (SPCI)", re: /MODULO|ISOLADOR|MONITOR ENDERECAVEL|RELE E CONTROLE|CONTROLE DE DESCARGA/,
    svg: `<rect x="12" y="10" width="40" height="44" rx="4" class="a"/><rect x="20" y="18" width="24" height="12" rx="2" class="d"/><circle cx="22" cy="42" r="3" class="r"/><circle cx="32" cy="42" r="3" class="g"/>
      <circle cx="42" cy="42" r="3" class="y"/><path d="M20 54v4M28 54v4M36 54v4M44 54v4"/>` },
  { k: "pressostato", nome: "Pressostato / comutador a pressão", re: /PRESSOSTATO|COMUTADOR A PRESSAO|MANOMETRO|PRESSAO/,
    svg: `<circle cx="32" cy="28" r="20" class="a"/><circle cx="32" cy="28" r="3" class="d"/><path d="M32 28l10-10" stroke="#E53935" stroke-width="3"/>
      <path d="M18 34l3-2M16 26h4M20 16l3 3M32 12v4M44 16l-3 3M48 26h-4" /><path d="M28 48h8v10h-8z" class="s"/><path d="M22 58h20"/>` },
  { k: "cilindro", nome: "Cabeça de comando / cilindro de agente", re: /CABECA DE COMANDO|CILINDRO|AGENTE|CO2|FM-200/,
    svg: `<path d="M22 18h20v38a4 4 0 01-4 4H26a4 4 0 01-4-4z" class="r"/><path d="M26 18v-4h12v4"/><rect x="24" y="4" width="16" height="10" rx="2" class="a"/>
      <path d="M40 9h10"/><circle cx="32" cy="36" r="5" fill="#fff"/><path d="M22 46h20"/>` },
  { k: "dio", nome: "Distribuidor óptico (DIO)", re: /OPTICO|FIBRA|DIO\b|D\.I\.O/,
    svg: `<rect x="6" y="20" width="52" height="20" rx="2" class="a"/><circle cx="14" cy="30" r="2.5" class="y"/><circle cx="22" cy="30" r="2.5" class="y"/><circle cx="30" cy="30" r="2.5" class="y"/>
      <circle cx="38" cy="30" r="2.5" class="y"/><path d="M46 26h8M46 34h8"/><path d="M14 40c0 10 10 6 14 14M22 40c0 8 14 8 18 14M30 40c0 6 18 6 22 14" stroke="#F5B700" class="nf"/>` },
  { k: "gateway", nome: "Gateway / rede de monitoramento", re: /GATEWAY|SWITCH|REDE|ROTEADOR|MONITORAMENTO/,
    svg: `<rect x="12" y="30" width="40" height="18" rx="3" class="a"/><circle cx="20" cy="39" r="2" class="g"/><circle cx="27" cy="39" r="2" class="g"/><path d="M34 39h12"/>
      <path d="M44 30V14"/><path d="M38 12a8 8 0 0112 0M34 8a14 14 0 0120 0" stroke="#0C9388" class="nf"/><path d="M20 48v8M44 48v8M14 56h36"/>` },
  { k: "tomada", nome: "Tomada / painel de tomadas", re: /TOMADA/,
    svg: `<rect x="10" y="8" width="44" height="48" rx="4" class="a"/><circle cx="32" cy="32" r="14" class="s"/><circle cx="26" cy="28" r="2.6" class="d"/><circle cx="38" cy="28" r="2.6" class="d"/>
      <circle cx="26" cy="37" r="2.6" class="d"/><circle cx="38" cy="37" r="2.6" class="d"/><circle cx="32" cy="23" r="2" class="g"/><path d="M46 14v8" stroke="#E53935" stroke-width="3"/>` },
  { k: "remota", nome: "Painel de remota / I/O", re: /REMOTA|I\/O|FLEX GUARD|FLEX IO|\bUR-/,
    svg: `<rect x="8" y="6" width="48" height="52" rx="3" class="a"/><path d="M8 18h48"/><rect x="14" y="24" width="6" height="18" rx="1" class="d"/><rect x="22" y="24" width="6" height="18" rx="1" class="d"/>
      <rect x="30" y="24" width="6" height="18" rx="1" class="d"/><rect x="38" y="24" width="6" height="18" rx="1" class="g"/><rect x="46" y="24" width="4" height="18" rx="1" class="y"/>
      <circle cx="14" cy="12" r="2" class="g"/><path d="M20 12h18"/><path d="M14 48h36M14 52h28"/>` },
  { k: "quadro_dist", nome: "Quadro de distribuição / iluminação", re: /QUADRO DE DISTRIBUICAO|PAINEL DE ILUMINAC|QUADRO DE LUZ|QDL|QD-/,
    svg: `<rect x="10" y="6" width="44" height="52" rx="3" class="a"/><path d="M32 6v52"/><circle cx="28" cy="32" r="2"/><path d="M38 14l-4 10h6l-4 10" stroke="#F5B700" stroke-width="3" class="nf"/>
      <path d="M16 16h10M16 22h10M16 28h10M16 40h10M16 46h10M38 42h10M38 48h10"/>` },
  { k: "caixa_juncao", nome: "Caixa de junção / derivação", re: /CAIXA DE JUNCAO|CAIXA DE DERIVACAO|CAIXA DE PASSAGEM|\bJB-|JUNCTION/,
    svg: `<rect x="10" y="10" width="44" height="40" rx="3" class="a"/><circle cx="15" cy="15" r="1.8" class="d"/><circle cx="49" cy="15" r="1.8" class="d"/><circle cx="15" cy="45" r="1.8" class="d"/><circle cx="49" cy="45" r="1.8" class="d"/>
      <rect x="18" y="24" width="28" height="10" rx="1" class="s"/><path d="M22 24v10M27 24v10M32 24v10M37 24v10M42 24v10"/><path d="M20 50v8M32 50v8M44 50v8" stroke-width="3"/>` },
  { k: "painel", nome: "Painel elétrico / pneumático", re: /PAINEL|PAINE |CUBICULO|CCM|INVERSOR|SOFT.?STARTER|RESISTOR/,
    svg: `<rect x="12" y="4" width="40" height="54" rx="3" class="a"/><path d="M12 14h40M46 30v8" /><circle cx="20" cy="9" r="2" class="g"/><circle cx="27" cy="9" r="2" class="r"/><circle cx="34" cy="9" r="2" class="y"/>
      <rect x="18" y="20" width="22" height="14" rx="1" class="s"/><path d="M18 42h22M18 47h22M18 52h16"/><path d="M16 58v4M48 58v4"/>` },
  { k: "lubrificacao", nome: "Sistema de lubrificação centralizada", re: /LUBRIFICACAO|GRAXA|LU-/,
    svg: `<rect x="8" y="14" width="22" height="34" rx="3" class="y"/><path d="M8 24h22"/><rect x="12" y="48" width="14" height="8" rx="1" class="d"/>
      <path d="M30 30h26M38 30v12M48 30v12M56 30v12" /><path d="M38 46c-2 3 0 5 0 5s2-2 0-5M48 46c-2 3 0 5 0 5s2-2 0-5M56 46c-2 3 0 5 0 5s2-2 0-5" class="y"/><path d="M14 10h10"/>` },
  { k: "uh", nome: "Unidade hidráulica", re: /UNIDADE HIDRAULICA|HIDRAULIC|UH-/,
    svg: `<rect x="6" y="34" width="52" height="22" rx="3" class="a"/><rect x="12" y="14" width="20" height="20" rx="3" class="s"/><path d="M15 18v12M19 18v12M23 18v12M27 18v12"/>
      <circle cx="46" cy="24" r="8" class="d"/><path d="M32 24h6M46 32v2"/><path d="M14 44h36" stroke="#0C9388"/><path d="M10 56v4M54 56v4"/>` },
  { k: "projetor", nome: "Projetor / refletor LED", re: /PROJETOR|REFLETOR/,
    svg: `<path d="M14 14h28l6 26H8z" class="a"/><path d="M12 22h32M10 30h36"/><path d="M28 40v10M18 56h20M28 50l-8 6M28 50l8 6"/>
      <path d="M52 16l8-4M54 26h8M52 36l8 4" stroke="#F5B700" stroke-width="3"/>` },
  { k: "poste", nome: "Poste de iluminação", re: /POSTE/,
    svg: `<path d="M24 60V14a6 6 0 016-6h16"/><path d="M40 8h16l-3 8H43z" class="y"/><path d="M44 20l-2 6M50 20v6M56 20l2 6" stroke="#F5B700"/><path d="M14 60h20"/><path d="M20 60v-6h8v6" class="s"/>` },
  { k: "luminaria", nome: "Luminária / luminária de emergência", re: /LUMINARIA|ILUMINACAO DE EMERG|LAMPADA|ARANDELA/,
    svg: `<path d="M32 4v10"/><rect x="8" y="14" width="48" height="14" rx="4" class="a"/><rect x="14" y="28" width="36" height="5" rx="2" class="y"/>
      <path d="M16 40l-4 10M32 40v12M48 40l4 10M24 40l-2 8M40 40l2 8" stroke="#F5B700"/>` },
  { k: "motor", nome: "Motor elétrico", re: /MOTOR|MOTORREDUTOR|ACIONAMENTO/,
    svg: `<rect x="10" y="18" width="34" height="28" rx="6" class="a"/><path d="M16 18v28M22 18v28M28 18v28M34 18v28"/><rect x="44" y="26" width="6" height="12" class="s"/><path d="M50 32h10"/>
      <rect x="20" y="10" width="12" height="8" rx="1" class="d"/><path d="M12 46l-2 10h40l-2-10"/>` },
  { k: "cabo", nome: "Cabo (lançamento e interligação)", re: /^$/, pq: ["cabos", "cabosforn"],
    svg: `<circle cx="24" cy="32" r="18" class="s"/><circle cx="24" cy="32" r="12"/><circle cx="24" cy="32" r="5" class="d"/><path d="M24 14c14 0 24 4 30 12s4 16 6 22"/>
      <rect x="54" y="46" width="8" height="10" rx="2" class="g"/>` },
  { k: "leito", nome: "Leito / eletrocalha", re: /LEITO|ELETROCALHA|PERFILADO/, pq: [],
    svg: `<path d="M4 24l20-12h36L40 24z" class="s"/><path d="M4 24v14l20-12V12M40 24v14l20-12V12M4 38h36"/><path d="M14 18l20 0M20 14h20M10 21h20" class="nf"/>
      <path d="M8 46l50 0" stroke="#0C9388" stroke-dasharray="4 3"/>` },
  { k: "eletroduto", nome: "Eletroduto (infraestrutura)", re: /ELETRODUTO|CONDULETE|UNIDUTE/, pq: ["infra", "infraforn"],
    svg: `<rect x="4" y="26" width="38" height="12" rx="6" class="a"/><path d="M42 28h4a10 10 0 0110 10v18M42 36h4a2 2 0 012 2v18" class="nf"/><path d="M48 56h8"/>
      <rect x="10" y="22" width="6" height="20" rx="1" class="d"/><rect x="28" y="22" width="6" height="20" rx="1" class="d"/>` },
  { k: "instrumento", nome: "Instrumento (genérico)", re: /SENSOR|DETECTOR|CHAVE|TRANSMISSOR|INSTRUMENTO/,
    svg: `<circle cx="32" cy="26" r="18" class="a"/><path d="M32 26l9-9" stroke="#E53935" stroke-width="3"/><circle cx="32" cy="26" r="3" class="d"/>
      <path d="M20 30h4M40 30h4M22 18l3 2M42 18l-3 2M32 10v4"/><rect x="26" y="44" width="12" height="8" class="s"/><path d="M32 52v8"/>` },
  { k: "equipamento", nome: "Equipamento (genérico)", re: /./,
    svg: `<rect x="10" y="14" width="44" height="36" rx="4" class="a"/><circle cx="32" cy="32" r="9" class="s"/><path d="M32 20v4M32 40v4M20 32h4M40 32h4M24 24l3 3M40 40l-3-3M24 40l3-3M40 24l-3 3"/>
      <circle cx="32" cy="32" r="3" class="d"/><path d="M16 50v6M48 50v6"/>` }
];
/** Ícones dos tipos de ativo (prefixo do nome do ativo). */
const AT_TIPOS_ATIVO = [
  { k: "TR", nome: "Transportador de correia", re: /^TR\b|^TR-|TRANSPORTADOR/,
    svg: `<circle cx="10" cy="38" r="6" class="d"/><circle cx="54" cy="22" r="6" class="d"/><path d="M8 32L52 16M12 44l44-16" stroke-width="2.6"/><path d="M8 32l0 0" />
      <path d="M20 30v14M32 26v14M44 22v14" /><path d="M16 48h8M28 44h8M40 40h8"/><path d="M22 26l4-6 6 4 4-6 6 3" class="s"/>` },
  { k: "AL", nome: "Alimentador", re: /^AL\b|^AL-|ALIMENTADOR/,
    svg: `<path d="M10 6h28l-6 16H16z" class="s"/><path d="M14 22h40" /><circle cx="14" cy="30" r="6" class="d"/><circle cx="50" cy="30" r="6" class="d"/><path d="M14 24h36M14 36h36" stroke-width="2.6"/>
      <path d="M22 44v10M42 44v10M18 54h28"/><path d="M38 18l6-4 4 6" stroke="#0C9388"/>` },
  { k: "PN", nome: "Peneira vibratória", re: /^PN\b|^PN-|PENEIRA/,
    svg: `<path d="M6 18l50 16v10L6 28z" class="a"/><path d="M6 23l50 16" stroke-dasharray="3 3"/><path d="M14 30v18M48 42v8M10 48h10M44 50h10"/><path d="M58 14l4-4M58 22l5-1M52 8l1-5" stroke="#0C9388"/>
      <circle cx="20" cy="18" r="3" class="s"/><circle cx="30" cy="21" r="2.5" class="s"/><circle cx="40" cy="25" r="3" class="s"/>` },
  { k: "SE", nome: "Subestação", re: /^SE\b|^SE-|SUBESTACAO/,
    svg: `<rect x="12" y="26" width="40" height="30" rx="2" class="a"/><path d="M20 26V14M32 26V8M44 26V14"/><path d="M14 14h12M26 8h12M38 14h12"/><circle cx="26" cy="40" r="7" class="s"/><circle cx="38" cy="40" r="7" class="s"/>
      <path d="M36 46l-4 6h6l-4 6" stroke="#F5B700" class="nf"/>` },
  { k: "ED", nome: "Edifício (estrutura metálica)", re: /^ED\b|^ED-|^EE-|EDIFICIO|SALA ELETRICA|PREDIO/,
    // Prédio de estrutura metálica (pedido do MARLON 17/12/2026: não a casinha): pórtico com tesoura no telhado,
    // pilares, vigas por pavimento e contraventamento em X.
    svg: `<path d="M8 20L32 8l24 12z" class="a"/><path d="M8 20h48M14 20l6-9M26 20l6-12 6 12M50 20l-6-9M20 11v9M44 11v9" stroke-width="1.8"/>
      <path d="M8 20v38M32 20v38M56 20v38" stroke-width="3.2"/><path d="M8 33h48M8 46h48M4 58h56" stroke-width="2.6"/>
      <path d="M8 20l24 13M32 20L8 33M32 46l24 12M56 46L32 58" stroke="#0C9388" stroke-width="1.6"/>
      <path d="M38 37h12v6H38z" class="s"/><path d="M12 49h12v6H12z" class="s"/>` },
  { k: "CT", nome: "Casa de transferência", re: /^CT\b|^CT-|CASA DE TRANSF/,
    svg: `<rect x="18" y="6" width="28" height="52" rx="1" class="a"/><path d="M18 20h28M18 34h28M18 48h28"/><path d="M2 14l16 8M62 40l-16 8" stroke-width="2.8"/><path d="M28 34l4 8 4-8" class="s"/>` },
  { k: "UR", nome: "Remota de campo", re: /^UR\b|^UR-|REMOTA/, icone: "remota" },
  { k: "UH", nome: "Unidade hidráulica", re: /^UH\b|^UH-/, icone: "uh" },
  { k: "LU", nome: "Lubrificação", re: /^LU\b|^LU-/, icone: "lubrificacao" },
  { k: "SEM", nome: "Sem ativo definido", re: /^\(SEM|^INDEFINIDO|^$/,
    svg: `<rect x="10" y="10" width="44" height="44" rx="6" class="s" stroke-dasharray="4 3"/><path d="M26 26a6 6 0 1112 0c0 4-6 5-6 9M32 42v1" stroke-width="3"/>` },
  { k: "OUTRO", nome: "Outro ativo", re: /./, icone: "equipamento" }
];
const atNorm = x => String(x ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
/** Desenho SVG de um ícone (o tamanho vem do CSS ou de [px]). */
function atSvg(svg, px, titulo) {
  return `<svg class="at-ic" viewBox="0 0 64 64"${px ? ` width="${px}" height="${px}"` : ""} aria-hidden="${titulo ? "false" : "true"}">${titulo ? `<title>${esc(titulo)}</title>` : ""}${svg}</svg>`;
}
const atIconeK = k => AT_ICONES.find(x => x.k === k) || AT_ICONES[AT_ICONES.length - 1];
/** Ícone do item do take-off: pela descrição/tipo/tag; se nada combinar, pela PQ (cabo, eletroduto); senão genérico. */
function atIconeItem(it) {
  if (it._ic) return atIconeK(it._ic);
  const txt = atNorm([it.desc, it.tipo2, it.tipo1, it.tipo, it.ctl?.tipo].filter(Boolean).join(" ")), tag = atNorm(it.tag);
  let ic = null;
  if (["cabos", "cabosforn"].includes(it.pq)) ic = atIconeK("cabo");
  else if (["infra", "infraforn"].includes(it.pq)) ic = /LEITO|ELETROCALHA|PERFILADO/.test(txt) ? atIconeK("leito") : atIconeK("eletroduto");
  else ic = AT_ICONES.find(x => x.re.source !== "^$" && (x.re.test(txt) || (x.k !== "equipamento" && x.k !== "instrumento" && x.re.test(tag)))) || atIconeK("equipamento");
  try { Object.defineProperty(it, "_ic", { value: ic.k, enumerable: false, configurable: true, writable: true }); } catch (e) {}
  return ic;
}
/** Tipo do ativo pelo prefixo do nome (TR-1310KN-126 → Transportador de correia). */
function atTipoAtivo(nome) {
  const n = atNorm(nome);
  return AT_TIPOS_ATIVO.find(t => t.re.test(n)) || AT_TIPOS_ATIVO[AT_TIPOS_ATIVO.length - 1];
}
const atSvgTipo = t => t.svg || atIconeK(t.icone).svg;
