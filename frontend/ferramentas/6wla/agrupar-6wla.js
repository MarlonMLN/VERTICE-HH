// VÉRTICE · 6WLA: "Agrupar por" no estilo do Group & Sort do Primavera P6 (pedido do MARLON, 26/11/2026):
// EDT (hierarquia do cronograma), Disciplina, Prioridade, Situação ou Semana de início, com uma linha de grupo
// (contagem, datas e % médio). A planilha exportada segue o mesmo agrupamento (exportar-6wla.js). Sem Gantt (MARLON não quer Gantt no 6WLA).

const WLA_GRUPOS = [["edt", "EDT (hierarquia)"], ["disc", "Disciplina"], ["prio", "Prioridade"], ["sit", "Situação"], ["semana", "Semana de início"]];
const lerPrefWla = (k, pad) => { try { return localStorage.getItem(k) || pad; } catch (e) { return pad; } };
const wlaGrupo = () => estado.wlaGrupo || (estado.wlaGrupo = lerPrefWla("vertice_wla_grupo", "edt"));
function wlaMudarGrupo(v) { estado.wlaGrupo = v; try { localStorage.setItem("vertice_wla_grupo", v); } catch (e) {} desenhar(); }

/** Linhas do Lookahead na ordem da tela: hierarquia do cronograma ou agrupadas (P6 Group & Sort). */
function wlaMontarLinhas(lista, fonte, oc = wlaColsOcultas()) {
  const g = wlaGrupo();
  if (g !== "edt") return { lin: wlaAgrupar(lista, g), arv: true };
  const arv = fonte.l.some(a => a.res) && !oc.has("_arv");
  return { lin: arv ? wlaArvore(lista, fonte.l) : lista, arv };
}
function wlaAgrupar(lista, g) {
  const S = wlaSemanas(), chave = a => {
    if (g === "disc") return a.dsc || "(sem disciplina)";
    if (g === "prio") return a.prio || "(sem prioridade)";
    if (g === "sit") return WLA_SIT[a.sit]?.t || "-";
    const s = S.find(x => (a.ini ?? a.fim) >= x.ini && (a.ini ?? a.fim) <= x.fim);
    return s ? `${s.rot} · ${s.txt}` : (a.ini ?? a.fim) < S[0].ini ? "Antes da S1 (em andamento ou atrasadas)" : "Depois da S6";
  };
  const ordem = g === "disc" ? (x, y) => ordemDiscWla(x) - ordemDiscWla(y) || x.localeCompare(y, "pt-BR")
    : g === "sit" ? (x, y) => Object.values(WLA_SIT).findIndex(s => s.t === x) - Object.values(WLA_SIT).findIndex(s => s.t === y)
    : g === "semana" ? (x, y) => (x.startsWith("Antes") ? -1 : x.startsWith("Depois") ? 99 : +x.slice(1, 2)) - (y.startsWith("Antes") ? -1 : y.startsWith("Depois") ? 99 : +y.slice(1, 2))
    : (x, y) => x.localeCompare(y, "pt-BR", { numeric: true });
  const m = new Map(); lista.forEach(a => { const k = chave(a); (m.get(k) || m.set(k, []).get(k)).push(a); });
  const min = v => { const x = v.filter(n => n != null); return x.length ? Math.min(...x) : null; }, max = v => { const x = v.filter(n => n != null); return x.length ? Math.max(...x) : null; };
  const semV = k => k.startsWith("(") ? 1 : 0; // "(sem prioridade)" e afins vão para o fim
  return [...m.keys()].sort((x, y) => semV(x) - semV(y) || ordem(x, y)).flatMap(k => {
    const l = m.get(k), pcts = l.map(a => a.pctT).filter(x => x != null);
    const grp = { id: "g:" + g + ":" + normItem(k).replace(/[^A-Z0-9]+/g, "_"), _res: true, _grp: true, res: true, nivel: 0, _anc: [], nome: `${k} (${l.length})`,
      dsc: g === "disc" ? k : "", disc: g === "disc" ? k : "", prio: g === "prio" ? k : "", ini: min(l.map(a => a.ini)), fim: max(l.map(a => a.fim)),
      iniLB: min(l.map(a => a.iniLB)), fimLB: max(l.map(a => a.fimLB)), pctT: pcts.length ? pcts.reduce((s, x) => s + x, 0) / pcts.length : null,
      pct: l.reduce((s, a) => s + (a.pct || 0), 0) / l.length, status: " " };
    return [grp, ...l.map(a => ({ ...a, nivel: 1, _anc: [grp] }))];
  });
}
