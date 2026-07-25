// ============================================================
// ScreenEffects — camada de tela por tema, desenhada acima do
// mundo e abaixo da HUD.
//
// Nenhum shader é usado: tudo é Graphics estático, então funciona
// igual em WebGL e no fallback Canvas.
//
//   RETRÔ — NADA. O tema retrô é a referência do jogo e mantém a
//     imagem limpa, exatamente como sempre foi. Todos os valores
//     de `screen` são zero, então esta classe não cria objeto
//     nenhum. Não adicione efeito de tela ao retrô.
//
//   NEON  — horizonte em grade (synthwave) ao fundo, halos
//     difusos nos cantos e vinheta. Sugere bloom sem custar uma
//     passada de post-processing.
//
// Depths: FUNDO fica atrás do cenário (-10) e o OVERLAY na frente
// do jogo (90), logo abaixo da HUD (100).
// ============================================================

import themeManager from '../systems/ThemeManager.js';
import viewport from '../systems/Viewport.js';

const DEPTH_BACKDROP = -10;
const DEPTH_OVERLAY = 90;

export default class ScreenEffects {
  /**
   * `opts.backdrop` liga a camada de fundo (horizonte em grade).
   * Só faz sentido onde NÃO há rio cobrindo a tela — ou seja, nos
   * menus. Em jogo o terreno é opaco e a grade nunca apareceria,
   * então desenhá-la ali seria puro desperdício de draw calls.
   */
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.opts = opts;
    this.objects = [];
    this.build();
  }

  build() {
    const screen = themeManager.screen;
    if (this.opts.backdrop && screen.gridFloor) this.buildGridFloor();
    if (screen.bloom > 0) this.buildBloom(screen);
    if (screen.vignette > 0) this.buildVignette(screen);
  }

  // ----------------------------------------------------------
  // NEON — horizonte em grade atrás do cenário
  // ----------------------------------------------------------
  /**
   * Grade em perspectiva ao fundo. Fica ATRÁS do rio, então só
   * aparece se algo do cenário for translúcido — o efeito prático é
   * um brilho estruturado vazando pelas beiradas, que dá profundidade
   * sem competir com a leitura do jogo.
   */
  buildGridFloor() {
    const W = viewport.W;
    const H = viewport.H;
    const accent = themeManager.ui.accent;
    const g = this.scene.add.graphics().setDepth(DEPTH_BACKDROP).setScrollFactor(0);

    // Céu: gradiente do azul profundo ao quase-preto
    g.fillGradientStyle(0x120a2e, 0x120a2e, 0x05070f, 0x05070f, 1);
    g.fillRect(0, 0, W, H);

    // Linha do horizonte com halo
    const horizon = H * 0.3;
    g.fillStyle(accent, 0.05);
    g.fillRect(0, horizon - 26, W, 52);
    g.lineStyle(2, accent, 0.35);
    g.lineBetween(0, horizon, W, horizon);

    // Fugas em perspectiva convergindo para o centro do horizonte
    g.lineStyle(1, accent, 0.12);
    const vanishX = W / 2;
    for (let i = -14; i <= 14; i++) {
      const x = vanishX + i * (W / 12);
      g.lineBetween(vanishX, horizon, x, H);
    }

    // Travessas com espaçamento crescente (sensação de distância)
    let y = horizon;
    let gap = 6;
    while (y < H) {
      g.lineStyle(1, accent, 0.1);
      g.lineBetween(0, y, W, y);
      y += gap;
      gap *= 1.28;
    }

    this.objects.push(g);
  }

  // ----------------------------------------------------------
  // NEON — halos difusos
  // ----------------------------------------------------------
  buildBloom(screen) {
    const W = viewport.W;
    const H = viewport.H;
    const accent = themeManager.ui.accent;
    const g = this.scene.add.graphics().setDepth(DEPTH_OVERLAY).setScrollFactor(0);
    // Modo ADD faz o halo somar luz em vez de lavar a cor por baixo
    g.setBlendMode(Phaser.BlendModes.ADD);

    const halos = [
      { x: W * 0.12, y: H * 0.16, r: W * 0.34 },
      { x: W * 0.88, y: H * 0.84, r: W * 0.3 },
    ];
    halos.forEach((h) => {
      // Três anéis concêntricos aproximam um degradê radial, que o
      // Graphics do Phaser não oferece direto
      for (let i = 3; i >= 1; i--) {
        g.fillStyle(accent, (screen.bloom * 0.055) / i);
        g.fillCircle(h.x, h.y, h.r * (i / 3));
      }
    });

    this.objects.push(g);
  }

  // ----------------------------------------------------------
  // Vinheta (só o neon; no retrô `vignette` é 0)
  // ----------------------------------------------------------
  buildVignette(screen) {
    const W = viewport.W;
    const H = viewport.H;
    const g = this.scene.add.graphics().setDepth(DEPTH_OVERLAY).setScrollFactor(0);

    // Escurecimento progressivo pelas quatro bordas. Bandas finas com
    // alpha crescente somam num degradê convincente e continuam
    // baratas (é um único Graphics estático).
    const bands = 16;
    const depth = Math.round(Math.min(W, H) * 0.22);
    for (let i = 0; i < bands; i++) {
      const t = 1 - i / bands;
      const alpha = screen.vignette * 0.055 * t;
      const inset = (depth / bands) * i;
      const thickness = depth / bands + 1;
      g.fillStyle(0x000000, alpha);
      g.fillRect(0, inset, W, thickness);              // topo
      g.fillRect(0, H - inset - thickness, W, thickness); // base
      g.fillRect(inset, 0, thickness, H);              // esquerda
      g.fillRect(W - inset - thickness, 0, thickness, H); // direita
    }

    this.objects.push(g);
  }

  /** Refaz a camada após redimensionamento (as dimensões mudaram). */
  handleResize() {
    this.destroy();
    this.build();
  }

  destroy() {
    this.objects.forEach((o) => o.destroy());
    this.objects = [];
  }
}
