"""Gera as imagens do conteúdo de demonstração (formas abstratas nas cores do Wolf Press, sem direitos de terceiros)
e grava worker/demo-imagens.ts com elas em base64. Uso: python3 -I scripts/gerar-imagens-demo.py"""

import base64
import io
import pathlib
import random

from PIL import Image, ImageDraw, ImageFilter

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CORES = ["#3c6e91", "#2a4f6a", "#e0b43c", "#efd98a", "#eceae4", "#44474f", "#8a3b2b", "#5eead4"]
NOMES = ["cidade", "mar", "campo", "oficina", "luz", "livros", "produto-1", "produto-2", "produto-3", "equipe"]


def imagem(semente: int) -> bytes:
    r = random.Random(semente)
    fundo, *resto = r.sample(CORES, 4)
    im = Image.new("RGB", (1200, 800), fundo)
    d = ImageDraw.Draw(im)
    for _ in range(7):
        cor = r.choice(resto)
        x, y, t = r.randint(-200, 1200), r.randint(-200, 800), r.randint(120, 520)
        if r.random() < 0.5:
            d.ellipse((x, y, x + t, y + t), fill=cor)
        else:
            d.rectangle((x, y, x + t * 1.4, y + t * 0.6), fill=cor)
    im = im.filter(ImageFilter.GaussianBlur(6))
    b = io.BytesIO()
    im.save(b, "WEBP", quality=70, method=6)
    return b.getvalue()


linhas = ["// Gerado por scripts/gerar-imagens-demo.py: imagens próprias do conteúdo de demonstração (WebP 1200×800).",
          "export const IMAGENS_DEMO: Record<string, string> = {"]
total = 0
for i, nome in enumerate(NOMES):
    dados = imagem(i + 1)
    total += len(dados)
    linhas.append(f'  "{nome}": "{base64.b64encode(dados).decode()}",')
linhas.append("};")
(RAIZ / "worker/demo-imagens.ts").write_text("\n".join(linhas) + "\n")
print(f"{len(NOMES)} imagens, {total // 1024} KB")
