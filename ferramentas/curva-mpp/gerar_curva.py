"""Gera a Curva S (homem-hora) e a curva de quantidades por disciplina a partir do .mpp do MS Project.

Pedido do MARLON (09/12/2026): a Curva S do VÉRTICE tem que bater com o Excel "CURVA PLAN", que usa o
TRABALHO (homem-hora) distribuído no tempo pelo MS Project, com a linha de base 5 (LB5), o trabalho real e o
trabalho de tendência (trabalho real + trabalho restante). As quantidades (ton / m) vêm dos recursos do tipo
Material do cronograma (Montagem de Estrutura Metálica, Lançamento de Cabos...).

Uso (precisa de Java e do pacote mpxj 13.x: pip install "mpxj==13.12.0"):
    python gerar_curva.py cronograma.mpp saida.xlsx [numero_da_linha_de_base=5]

A planilha de saída tem:
  - "Curva VÉRTICE": a aba que o VÉRTICE importa (6WLA › Painel do Cronograma › Importar curva);
  - "Curva S": semanas com LB, Real e Tendência em horas e em % acumulado;
  - "Quantidades": uma tabela por recurso material (previsto LB, tendência, real e acumulados);
  - "Próximas semanas": o que cada disciplina tem previsto montar nas próximas 8 semanas.
"""
import collections
import datetime as dt
import math
import sys

import jpype
import mpxj  # noqa: F401  (registra o jar do MPXJ no classpath)
from openpyxl import Workbook
from openpyxl.chart import LineChart, Reference
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

DISC = [  # recurso material -> disciplina do VÉRTICE (ordem fixa dos blocos N1)
    ("Montagem de Estrutura Metálica", "ESTRUTURAS METÁLICAS"),
    ("Montagem de Caldeiraria", "CALDEIRARIA"),
    ("Montagem de Equipamentos", "EQUIPAMENTOS"),
    ("Fabricação de Tubulação", "TUBULAÇÃO"),
    ("Montagem de Tubulação", "TUBULAÇÃO"),
    ("Montagem de Eletrodutos", "ELÉTRICA"),
    ("Montagem de Leitos", "ELÉTRICA"),
    ("Lançamento de Cabos", "ELÉTRICA"),
]
HH = "Homem Hora"


def domingo(d):
    return d - dt.timedelta(days=(d.weekday() + 1) % 7)


def horas(dur):
    v = float(dur.getDuration())
    return v * {"h": 1, "m": 1 / 60, "d": 8, "w": 40, "mo": 160}.get(str(dur.getUnits()), 1)


def somar(acc, itens):
    """Soma os trechos do trabalho distribuído no tempo em semanas (domingo a sábado)."""
    if itens is None:
        return
    for it in itens:
        tot = horas(it.getTotalAmount())
        if not tot or not math.isfinite(tot):
            continue
        s = dt.datetime.fromisoformat(str(it.getStart()))
        f = dt.datetime.fromisoformat(str(it.getFinish()))
        span = (f - s).total_seconds()
        if span <= 0:
            acc[domingo(s.date())] += tot
            continue
        cur = s
        while cur < f:
            fimSem = dt.datetime.combine(domingo(cur.date()) + dt.timedelta(days=7), dt.time())
            nx = min(fimSem, f)
            acc[domingo(cur.date())] += tot * (nx - cur).total_seconds() / span
            cur = nx


def ler(mpp, lb):
    jpype.startJVM("-Xmx8g")
    from net.sf.mpxj.reader import UniversalProjectReader

    p = UniversalProjectReader().read(mpp)
    status = p.getProjectProperties().getStatusDate()
    status = dt.date.fromisoformat(str(status)[:10]) if status else dt.date.today()
    rec, unid = {}, {}
    for r in p.getResources():
        if r.getName():
            unid[str(r.getName())] = str(r.getMaterialLabel() or "h") if str(r.getType()) == "Material" else "h"
    for a in p.getResourceAssignments():
        r, t = a.getResource(), a.getTask()
        if r is None or t is None or t.getSummary():
            continue
        d = rec.setdefault(str(r.getName()), {k: collections.Counter() for k in ("lb", "real", "rest")})
        somar(d["lb"], a.getTimephasedBaselineWork(lb) if lb else a.getTimephasedBaselineWork(0))
        somar(d["real"], a.getTimephasedActualWork())
        somar(d["rest"], a.getTimephasedWork())
    return status, rec, unid


def series(d, semStatus):
    """LB, Real e Tendência por semana. Real fica até a semana do status; o que o MS Project lançou de real depois
    dela entra na semana do status. Tendência = real até o status e trabalho restante depois (o restante
    lançado antes do status entra na semana seguinte)."""
    lb = dict(d["lb"])
    real = collections.Counter()
    for s, v in d["real"].items():
        real[min(s, semStatus)] += v
    rest = collections.Counter()
    prox = semStatus + dt.timedelta(days=7)
    for s, v in d["rest"].items():
        rest[max(s, prox)] += v
    tend = collections.Counter(real)
    for s, v in rest.items():
        tend[s] += v
    return lb, dict(real), dict(tend)


def main():
    mpp, saida = sys.argv[1], sys.argv[2]
    nlb = int(sys.argv[3]) if len(sys.argv) > 3 else 5
    status, rec, unid = ler(mpp, nlb)
    semStatus = domingo(status)
    todas = sorted({s for d in rec.values() for c in d.values() for s in c})
    semanas = [todas[0] + dt.timedelta(days=7 * i) for i in range((todas[-1] - todas[0]).days // 7 + 1)]
    nomes = [HH] + [n for n, _ in DISC if n in rec]
    S = {n: series(rec[n], semStatus) for n in nomes}

    wb = Workbook()
    cab = PatternFill("solid", fgColor="1F2A44")
    branco = Font(color="FFFFFF", bold=True)

    # ---- Aba que o VÉRTICE importa
    ws = wb.active
    ws.title = "Curva VÉRTICE"
    ws.append(["Recurso", "Disciplina", "Unidade", "Série", "Status"] + semanas)
    disc = dict(DISC)
    for n in nomes:
        for k, nome in zip(range(3), ("LB", "Real", "Tendência")):
            ws.append([n, disc.get(n, "GERAL"), unid.get(n, "h"), nome, status] + [round(S[n][k].get(s, 0), 4) or None for s in semanas])
    for c in ws[1]:
        c.fill, c.font = cab, branco
    for c in range(6, 6 + len(semanas)):
        ws.cell(1, c).number_format = "dd/mm/yy"
    ws.cell(2, 5).number_format = "dd/mm/yy"

    # ---- Curva S (homem-hora)
    lb, real, tend = S[HH]
    totLB, totT = sum(lb.values()), sum(tend.values())
    cs = wb.create_sheet("Curva S")
    cs.append(["Semana", "Início (domingo)", "LB (h)", "Real (h)", "Tendência (h)", "% LB acum.", "% Real acum.", "% Tend. acum.", "Desvio (p.p.)"])
    aL = aR = aT = 0
    for s in semanas:
        aL += lb.get(s, 0); aR += real.get(s, 0); aT += tend.get(s, 0)
        sem = (s + dt.timedelta(days=4)).isocalendar()  # semana da quinta-feira
        pr = aR / totT if s <= semStatus else None
        cs.append([f"S{sem[1]:02d}-{str(sem[0])[2:]}", s, round(lb.get(s, 0), 2), round(real.get(s, 0), 2) if s <= semStatus else None,
                   round(tend.get(s, 0), 2), aL / totLB, pr, aT / totT, (pr - aL / totLB) * 100 if pr is not None else None])
    for r in cs.iter_rows(min_row=2):
        r[1].number_format = "dd/mm/yy"
        for c in r[5:8]:
            c.number_format = "0.00%"
        r[8].number_format = "0.00"
    for c in cs[1]:
        c.fill, c.font = cab, branco
    ch = LineChart(); ch.title = "Curva S (homem-hora) — LB%d x Real x Tendência" % nlb; ch.height, ch.width = 11, 30
    ch.add_data(Reference(cs, min_col=6, max_col=8, min_row=1, max_row=len(semanas) + 1), titles_from_data=True)
    ch.set_categories(Reference(cs, min_col=1, min_row=2, max_row=len(semanas) + 1))
    ch.y_axis.number_format = "0%"
    cs.add_chart(ch, "K2")

    # ---- Quantidades por recurso material
    q = wb.create_sheet("Quantidades")
    q.append(["Disciplina", "Recurso", "Unidade", "Semana", "Início (domingo)", "Prev. LB", "Prev. LB acum.", "Tendência", "Tend. acum.", "Real", "Real acum."])
    for n, d in DISC:
        if n not in S:
            continue
        lb, real, tend = S[n]
        aL = aR = aT = 0
        for s in semanas:
            aL += lb.get(s, 0); aT += tend.get(s, 0)
            if s <= semStatus:
                aR += real.get(s, 0)
            if not (lb.get(s) or tend.get(s) or real.get(s)):
                continue
            sem = (s + dt.timedelta(days=4)).isocalendar()
            q.append([d, n, unid.get(n), f"S{sem[1]:02d}-{str(sem[0])[2:]}", s, round(lb.get(s, 0), 2), round(aL, 2), round(tend.get(s, 0), 2), round(aT, 2),
                      round(real.get(s, 0), 2) if s <= semStatus else None, round(aR, 2) if s <= semStatus else None])
    for r in q.iter_rows(min_row=2):
        r[4].number_format = "dd/mm/yy"
    for c in q[1]:
        c.fill, c.font = cab, branco
    q.auto_filter.ref = q.dimensions

    # ---- Próximas 8 semanas: quantidade prevista a montar (tendência) e a da LB
    p8 = wb.create_sheet("Próximas semanas", 0)
    prox = [semStatus + dt.timedelta(days=7 * i) for i in range(1, 9)]
    p8.append([f"Quantidades previstas a montar por semana — status {status:%d/%m/%Y} (tendência do cronograma; entre parênteses, a LB{nlb})"])
    p8.append(["Disciplina", "Recurso", "Unidade", "Total LB", "Real acum.", "Saldo"] +
              [f"S{(s + dt.timedelta(days=4)).isocalendar()[1]:02d} ({s:%d/%m})" for s in prox])
    for n, d in DISC:
        if n not in S:
            continue
        lb, real, tend = S[n]
        tot, rac = sum(lb.values()), sum(real.values())
        p8.append([d, n, unid.get(n), round(tot, 2), round(rac, 2), round(tot - rac, 2)] +
                  [f"{tend.get(s, 0):,.2f} ({lb.get(s, 0):,.2f})".replace(",", "X").replace(".", ",").replace("X", ".") for s in prox])
    p8["A1"].font = Font(bold=True, size=12)
    for c in p8[2]:
        c.fill, c.font = cab, branco
        c.alignment = Alignment(wrap_text=True, vertical="center")
    for i in range(1, 6 + len(prox) + 1):
        p8.column_dimensions[get_column_letter(i)].width = 30 if i == 2 else 18
    wb.save(saida)
    print(f"status {status} · semana do status {semStatus} · LB{nlb} {totLB:,.0f} h · real {sum(S[HH][1].values()):,.0f} h · tendência {totT:,.0f} h")


if __name__ == "__main__":
    main()
