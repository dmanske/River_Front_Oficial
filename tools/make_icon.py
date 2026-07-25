#!/usr/bin/env python3
"""
Gera o ícone do app a partir do sprite ORIGINAL do jatinho do Atari.

Por que em Python puro, sem PIL nem sips:
  • sips redimensiona com interpolação suave, o que borra pixel art —
    aqui a ampliação é por vizinho-mais-próximo, em múltiplo inteiro,
    então cada pixel do sprite de 1982 continua um quadrado nítido.
  • PIL/Pillow seria uma dependência a instalar. zlib e struct já vêm
    na biblioteca padrão, e um PNG RGBA é simples de escrever.

Saída: um .iconset pronto para o `iconutil` do macOS (ver make_app.sh).
"""

import os
import struct
import sys
import zlib

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SPRITE = os.path.join(RAIZ, 'assets', 'images', 'jetfighter.png')

# Cores do ícone: o jato amarelo do original sobre o azul do rio
JATO = (232, 232, 74)
FUNDO_TOPO = (10, 26, 48)
FUNDO_BASE = (5, 13, 26)
AGUA = (21, 73, 122)
AGUA_CLARA = (77, 159, 214)

# Tamanhos que o macOS pede num .iconset
TAMANHOS = [
    (16, 'icon_16x16.png'), (32, 'icon_16x16@2x.png'),
    (32, 'icon_32x32.png'), (64, 'icon_32x32@2x.png'),
    (128, 'icon_128x128.png'), (256, 'icon_128x128@2x.png'),
    (256, 'icon_256x256.png'), (512, 'icon_256x256@2x.png'),
    (512, 'icon_512x512.png'), (1024, 'icon_512x512@2x.png'),
]


# ------------------------------------------------------------------
# Leitura do PNG de 1 bit com paleta e transparência (o jetfighter)
# ------------------------------------------------------------------
def ler_mascara(caminho):
    """Devolve (largura, altura, mascara) — mascara[y][x] = True onde há avião."""
    dados = open(caminho, 'rb').read()
    if dados[:8] != b'\x89PNG\r\n\x1a\n':
        raise SystemExit(f'{caminho} não é um PNG')

    pos, idat, ihdr, trns = 8, b'', None, None
    while pos + 8 <= len(dados):
        tam = struct.unpack('>I', dados[pos:pos + 4])[0]
        tipo = dados[pos + 4:pos + 8]
        corpo = dados[pos + 8:pos + 8 + tam]
        if tipo == b'IHDR':
            ihdr = struct.unpack('>IIBBBBB', corpo)
        elif tipo == b'tRNS':
            trns = corpo
        elif tipo == b'IDAT':
            idat += corpo
        pos += 12 + tam

    largura, altura, prof, cor, _, _, entrelacado = ihdr
    if prof != 1 or cor != 3 or entrelacado:
        raise SystemExit('esperava PNG de 1 bit com paleta, sem entrelaçamento')

    # Índice transparente (tRNS de paleta: alpha por índice)
    indice_vazio = 0
    if trns:
        for i, alpha in enumerate(trns):
            if alpha == 0:
                indice_vazio = i
                break

    cru = zlib.decompress(idat)
    bytes_linha = (largura + 7) // 8
    mascara, anterior = [], bytearray(bytes_linha)
    p = 0
    for _ in range(altura):
        filtro = cru[p]
        linha = bytearray(cru[p + 1:p + 1 + bytes_linha])
        p += 1 + bytes_linha
        # Desfaz o filtro (bpp=1 byte para 1 bit por pixel)
        for i in range(bytes_linha):
            a = linha[i - 1] if i >= 1 else 0
            b = anterior[i]
            c = anterior[i - 1] if i >= 1 else 0
            if filtro == 1:
                linha[i] = (linha[i] + a) & 0xFF
            elif filtro == 2:
                linha[i] = (linha[i] + b) & 0xFF
            elif filtro == 3:
                linha[i] = (linha[i] + (a + b) // 2) & 0xFF
            elif filtro == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                pred = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                linha[i] = (linha[i] + pred) & 0xFF
        anterior = linha

        pixels = []
        for x in range(largura):
            bit = (linha[x // 8] >> (7 - (x % 8))) & 1
            pixels.append(bit != indice_vazio)
        mascara.append(pixels)

    return largura, altura, mascara


# ------------------------------------------------------------------
# Escrita de PNG RGBA
# ------------------------------------------------------------------
def escrever_png(caminho, largura, altura, pixels):
    """pixels: lista de linhas, cada uma com (r, g, b, a)."""
    cru = bytearray()
    for linha in pixels:
        cru.append(0)  # filtro None
        for (r, g, b, a) in linha:
            cru += bytes((r, g, b, a))

    def bloco(tipo, corpo):
        return (struct.pack('>I', len(corpo)) + tipo + corpo
                + struct.pack('>I', zlib.crc32(tipo + corpo) & 0xFFFFFFFF))

    with open(caminho, 'wb') as arq:
        arq.write(b'\x89PNG\r\n\x1a\n')
        arq.write(bloco(b'IHDR', struct.pack('>IIBBBBB', largura, altura, 8, 6, 0, 0, 0)))
        arq.write(bloco(b'IDAT', zlib.compress(bytes(cru), 9)))
        arq.write(bloco(b'IEND', b''))


def dentro_do_arredondado(x, y, tam, raio):
    """Máscara de canto arredondado, no espírito dos ícones do macOS."""
    for (cx, cy) in ((raio, raio), (tam - raio, raio),
                     (raio, tam - raio), (tam - raio, tam - raio)):
        if ((x < raio and cx == raio) or (x >= tam - raio and cx == tam - raio)) and \
           ((y < raio and cy == raio) or (y >= tam - raio and cy == tam - raio)):
            return (x - cx) ** 2 + (y - cy) ** 2 <= raio ** 2
    return True


def desenhar(tam, mascara, sw, sh):
    """Monta um ícone quadrado de `tam` px."""
    raio = max(2, int(tam * 0.22))
    # Escala inteira do sprite: ocupa ~62% do ícone, centralizado
    escala = max(1, int((tam * 0.62) // sw))
    largura_jato = sw * escala
    ox = (tam - largura_jato) // 2
    oy = (tam - sh * escala) // 2

    # Coluna do rio, com as margens escuras nas laterais
    faixa_ini = int(tam * 0.22)
    faixa_fim = int(tam * 0.78)

    # Traços de correnteza: posições relativas fixas (y, x, largura), para
    # o desenho ficar igual em todos os tamanhos. Ficam longe do centro
    # para não competir com o avião.
    tracos = [(0.13, 0.30, 0.13), (0.22, 0.58, 0.10),
              (0.79, 0.32, 0.11), (0.88, 0.55, 0.14)]
    espessura = max(1, tam // 40)

    linhas = []
    for y in range(tam):
        linha = []
        t = y / max(1, tam - 1)
        base = tuple(int(FUNDO_TOPO[i] + (FUNDO_BASE[i] - FUNDO_TOPO[i]) * t) for i in range(3))
        for x in range(tam):
            if not dentro_do_arredondado(x, y, tam, raio):
                linha.append((0, 0, 0, 0))
                continue

            cor = base
            if faixa_ini <= x < faixa_fim:
                cor = AGUA
                for (ry, rx, rw) in tracos:
                    ty = int(ry * tam)
                    if ty <= y < ty + espessura and int(rx * tam) <= x < int((rx + rw) * tam):
                        cor = AGUA_CLARA
                        break

            # Sprite por cima, vizinho-mais-próximo
            sx = (x - ox) // escala
            sy = (y - oy) // escala
            if 0 <= sx < sw and 0 <= sy < sh and mascara[sy][sx]:
                cor = JATO

            linha.append((cor[0], cor[1], cor[2], 255))
        linhas.append(linha)
    return linhas


def main():
    destino = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, 'AppIcon.iconset')
    os.makedirs(destino, exist_ok=True)

    sw, sh, mascara = ler_mascara(SPRITE)
    print(f'  sprite lido: {sw}x{sh} ({sum(sum(l) for l in mascara)} pixels de avião)')

    for tam, nome in TAMANHOS:
        escrever_png(os.path.join(destino, nome), tam, tam, desenhar(tam, mascara, sw, sh))
        print(f'  {nome:24} {tam}x{tam}')

    print(f'  iconset em: {destino}')


if __name__ == '__main__':
    main()
