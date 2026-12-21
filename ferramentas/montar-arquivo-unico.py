#!/usr/bin/env python3
"""
Monta o VERTICE-Sistema.html (arquivo único, abre com dois cliques, sem servidor) a partir de frontend/:
junta o CSS, o favicon e todos os arquivos JavaScript dentro de um HTML só.

Uso:  python3 ferramentas/montar-arquivo-unico.py [saída]
      (padrão: dist/VERTICE-Sistema.html)

O site (Netlify) publica a pasta frontend/ direto; este arquivo único é só para quem usa o HTML solto.
"""
import base64
import re
import sys
import urllib.parse
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
FRONT = RAIZ / "frontend"


def montar() -> str:
    html = (FRONT / "index.html").read_text(encoding="utf-8")

    def css(m):
        return "<style>\n" + (FRONT / m.group(1)).read_text(encoding="utf-8") + "</style>"

    def js(m):
        codigo = (FRONT / m.group(1)).read_text(encoding="utf-8")
        return f"<script>\n/* ==== {m.group(1)} ==== */\n" + codigo.replace("</script", "<\\/script") + "</script>"

    def icone(m):
        svg = (FRONT / m.group(1)).read_text(encoding="utf-8").strip()
        return f'<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,{urllib.parse.quote(svg, safe=" =:/,")}">'

    html = re.sub(r'<link rel="stylesheet" href="((?!https?:)[^"]+\.css)">', css, html)
    html = re.sub(r'<script src="((?!https?:)[^"]+\.js)"></script>', js, html)
    html = re.sub(r'<link rel="icon" type="image/svg\+xml" href="(img/[^"]+)">', icone, html)

    # Capas e imagens do Início (img/capa-*.webp, img/sobre-*.webp) entram no próprio arquivo, para o HTML solto abrir sem a pasta img/.
    def imagem(m):
        dados = base64.b64encode((FRONT / "img" / m.group(1)).read_bytes()).decode()
        return f"data:image/webp;base64,{dados}"

    html = re.sub(r'img/((?:capa|sobre)-[\w-]+\.webp)', imagem, html)
    # Logos (img/logo-*.png), usados no Excel da solicitação de compras.
    html = re.sub(r'img/(logo-[\w-]+\.png)', lambda m: "data:image/png;base64," + base64.b64encode((FRONT / "img" / m.group(1)).read_bytes()).decode(), html)
    return html


if __name__ == "__main__":
    saida = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "dist" / "VERTICE-Sistema.html"
    saida.parent.mkdir(parents=True, exist_ok=True)
    saida.write_text(montar(), encoding="utf-8")
    print(f"Gerado: {saida}")
