# Uso: python3 testes/web/checa-xlsx.py arquivo.xlsx  (ordem dos elementos que o Excel exige; fora dela ele "repara" e apaga a aba)
"""Confere a ordem dos elementos de cada aba (CT_Worksheet) e se os XML do pacote são bem formados."""
import sys, zipfile, re
from xml.dom import minidom
ORDEM = ["sheetPr", "dimension", "sheetViews", "sheetFormatPr", "cols", "sheetData", "sheetCalcPr", "sheetProtection",
         "protectedRanges", "scenarios", "autoFilter", "sortState", "dataConsolidate", "customSheetViews", "mergeCells",
         "phoneticPr", "conditionalFormatting", "dataValidations", "hyperlinks", "printOptions", "pageMargins", "pageSetup",
         "headerFooter", "rowBreaks", "colBreaks", "customProperties", "cellWatches", "ignoredErrors", "smartTags", "drawing",
         "legacyDrawing", "legacyDrawingHF", "picture", "oleObjects", "controls", "webPublishItems", "tableParts", "extLst"]
z = zipfile.ZipFile(sys.argv[1]); ok = True
for n in z.namelist():
    if not n.endswith((".xml", ".rels")): continue
    t = z.read(n)
    try: d = minidom.parseString(t)
    except Exception as e: print("XML RUIM", n, e); ok = False; continue
    if n.startswith("xl/worksheets/sheet"):
        filhos = [c.localName for c in d.documentElement.childNodes if c.nodeType == 1]
        idx = [ORDEM.index(c) if c in ORDEM else -1 for c in filhos]
        if -1 in idx or idx != sorted(idx) or len(set(filhos)) != len(filhos):
            print("ORDEM ERRADA", n, filhos); ok = False
        else: print("ok", n, filhos)
        # células: fórmula com t="n" e <v> vazio é inválido
        for m in re.finditer(rb'<c r="([A-Z]+\d+)"([^>]*)>(.*?)</c>', t, re.S):
            attrs, body = m.group(2), m.group(3)
            if b't="str"' not in attrs and b't="s"' not in attrs and b't="inlineStr"' not in attrs and re.search(rb'<v></v>', body):
                print("  célula numérica com <v> vazio", n, m.group(1).decode()); ok = False
print("RESULTADO:", "OK" if ok else "PROBLEMAS")
