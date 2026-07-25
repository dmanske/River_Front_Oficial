// ============================================================
// TextureFactory — gera TODAS as texturas do jogo conforme o
// tema visual ativo (ver src/systems/ThemeManager.js).
//
// Cada tema tem seu módulo de arte:
//   src/systems/textures/retroArt.js — pixel art 8-bit
//   src/systems/textures/neonArt.js  — vetorial luminoso
//
// Os dois módulos produzem exatamente o MESMO conjunto de
// chaves, nas mesmas dimensões, para que nada mais no jogo
// precise saber qual tema está ativo.
//
// Trocar de tema: apagar as chaves antigas e chamar generate()
// de novo (a MenuScene faz isso e reinicia a cena).
// ============================================================

import themeManager, { THEMED_TEXTURE_KEYS } from './ThemeManager.js';
import buildRetroArt from './textures/retroArt.js';
import buildNeonArt from './textures/neonArt.js';

export const EXPLOSION_ANIM = 'explosion-anim';

export default class TextureFactory {
  constructor(scene) {
    this.scene = scene;
  }

  // ----------------------------------------------------------
  // API entregue aos módulos de arte
  // ----------------------------------------------------------

  /** Desenha com Graphics e registra como textura (substitui a antiga). */
  make(key, width, height, drawFn) {
    const textures = this.scene.textures;
    if (textures.exists(key)) textures.remove(key);
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });
    drawFn(g);
    g.generateTexture(key, width, height);
    g.destroy();
  }

  /** Registra uma textura a partir de um PNG já carregado (chave `atari-*`). */
  copy(key, srcKey) {
    const textures = this.scene.textures;
    if (!textures.exists(srcKey)) return false;
    if (textures.exists(key)) textures.remove(key);
    textures.addImage(key, textures.get(srcKey).getSourceImage());
    return true;
  }

  /**
   * Cria uma textura repintando a SILHUETA de outra: mantém o canal
   * alpha do original e troca a cor por completo.
   *
   * É assim que a escolha de cor do avião retrô funciona sem redesenhar
   * nada — os sprites do Atari são de 1 bit com transparência, então a
   * silhueta é exata. Não daria com `setTint`, que multiplica: o jato é
   * amarelo (sem canal azul), e multiplicar nunca produziria preto.
   *
   * `color` é uma string CSS ('#242424').
   */
  recolorSilhouette(key, srcKey, color) {
    const textures = this.scene.textures;
    if (!textures.exists(srcKey)) return false;

    const src = textures.get(srcKey).getSourceImage();
    if (textures.exists(key)) textures.remove(key);

    const canvasTex = textures.createCanvas(key, src.width, src.height);
    if (!canvasTex) return false;
    const ctx = canvasTex.getContext();
    ctx.clearRect(0, 0, src.width, src.height);
    ctx.drawImage(src, 0, 0);
    // 'source-in' pinta apenas onde já havia alpha — a silhueta
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, src.width, src.height);
    ctx.globalCompositeOperation = 'source-over';
    canvasTex.refresh();
    return true;
  }

  /**
   * Pinta um mapa de pixels: `rows` são linhas de caracteres e
   * `palette` mapeia cada caractere para uma cor (ou null/ausente
   * para transparente). Cada caractere vira um bloco de `scale`
   * pixels — é o que dá o aspecto 8-bit autêntico.
   */
  pxMap(g, rows, palette, scale) {
    rows.forEach((row, gy) => {
      let gx = 0;
      while (gx < row.length) {
        const color = palette[row[gx]];
        if (color === undefined || color === null) { gx += 1; continue; }
        // Agrupa caracteres iguais em um só fillRect (menos chamadas)
        let run = 1;
        while (gx + run < row.length && row[gx + run] === row[gx]) run += 1;
        g.fillStyle(color, 1);
        g.fillRect(gx * scale, gy * scale, run * scale, scale);
        gx += run;
      }
    });
  }

  // ----------------------------------------------------------
  // Geração
  // ----------------------------------------------------------

  /** Apaga as texturas temáticas para permitir a regeneração. */
  clear() {
    const textures = this.scene.textures;
    THEMED_TEXTURE_KEYS.forEach((key) => {
      if (textures.exists(key)) textures.remove(key);
    });
  }

  /** Gera todas as texturas do tema ativo e (re)cria a animação de explosão. */
  generate() {
    const build = themeManager.isRetro ? buildRetroArt : buildNeonArt;
    build(this);
    this.applyFilter();
    this.buildExplosionAnim();
  }

  /**
   * Filtro de amostragem por tema: NEAREST mantém os blocos do
   * pixel art duros ao escalar; LINEAR suaviza as curvas do neon.
   * Aplicado por textura (e não via `pixelArt` global) para que a
   * troca de tema não exija recarregar a página.
   */
  applyFilter() {
    const mode = themeManager.isRetro
      ? Phaser.Textures.FilterMode.NEAREST
      : Phaser.Textures.FilterMode.LINEAR;
    const textures = this.scene.textures;
    THEMED_TEXTURE_KEYS.forEach((key) => {
      if (textures.exists(key)) textures.get(key).setFilter(mode);
    });
  }

  /** A animação precisa ser recriada: ela referencia os frames por textura. */
  buildExplosionAnim() {
    const anims = this.scene.anims;
    if (anims.exists(EXPLOSION_ANIM)) anims.remove(EXPLOSION_ANIM);
    anims.create({
      key: EXPLOSION_ANIM,
      frames: [{ key: 'explosion1' }, { key: 'explosion2' }, { key: 'explosion3' }],
      frameRate: 14,
      repeat: 0,
    });
  }
}
