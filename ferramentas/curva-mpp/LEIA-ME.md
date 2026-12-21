# Curva S e curva de quantidades a partir do .mpp

`gerar_curva.py` lê o cronograma do MS Project (.mpp) e gera a planilha que o VÉRTICE importa em
6WLA › Painel do Cronograma › **Importar curva** (aba "Curva VÉRTICE").

```
pip install "mpxj==13.12.0" openpyxl   # precisa de Java
python ferramentas/curva-mpp/gerar_curva.py cronograma.mpp saida.xlsx 5
```

- Curva S = trabalho do recurso "Homem Hora" distribuído por semana (domingo a sábado): LB5, real e tendência.
- Quantidades = recursos do tipo Material (ton / m) por semana, com a disciplina do VÉRTICE.
- O botão também aceita a planilha "CURVA PLAN" da obra (abas TP e Base Cronograma).
