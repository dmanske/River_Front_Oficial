// ============================================================
// ThemeManager — estilo visual selecionável pelo jogador.
//
// O jogo tem DUAS direções de arte completas e coerentes:
//
//   'retro' — pixel art 8-bit fiel ao Atari 2600. Usa os sprites
//     originais (jetfighter/ship/helicopter/fuel/bullet/explosão)
//     e todo o resto é desenhado em blocos de pixel, com paleta
//     limitada e sem transparência gradual.
//
//   'neon'  — vetorial moderno: cantos arredondados, contornos
//     ciano luminosos, brilho aditivo e sombras suaves. Nenhum
//     sprite externo é usado; tudo é gerado proceduralmente.
//
// A troca regenera todas as texturas (ver TextureFactory) e
// reinicia a cena atual, então nada fica com arte misturada.
// ============================================================

import saveManager from './SaveManager.js';

export const THEMES = {
  retro: {
    id: 'retro',
    label: 'Retrô 8-bit',
    hint: 'Pixel art fiel ao Atari 2600',
    // Fonte monoespaçada: o que mais se aproxima de bitmap sem
    // depender de arquivo externo de fonte.
    font: '"Courier New", Courier, monospace',
    // A HUD do retrô é chapada, sem cantos arredondados nem sombra
    roundedUi: false,
    uiGlow: false,
    // Paleta de interface (cores do Atari: alto contraste)
    ui: {
      accent: 0x54b6ff,
      accentText: '#54b6ff',
      panel: 0x000000,
      panelAlpha: 1,
      text: '#ffffff',
      dimText: '#a8a8a8',
    },
  },
  neon: {
    id: 'neon',
    label: 'Neon Moderno',
    hint: 'Vetorial luminoso, contornos ciano',
    font: '"Segoe UI", Roboto, Arial, sans-serif',
    roundedUi: true,
    uiGlow: true,
    ui: {
      accent: 0x00e5ff,
      accentText: '#00e5ff',
      panel: 0x0a1628,
      panelAlpha: 0.96,
      text: '#ffffff',
      dimText: '#9fb3c8',
    },
  },
};

export const DEFAULT_THEME = 'retro';

/** Chaves de textura geradas pela TextureFactory (limpas ao trocar de tema). */
export const THEMED_TEXTURE_KEYS = [
  'player', 'shadow', 'boat', 'heli', 'heli-rotor',
  'turret-base', 'turret-barrel', 'missile-launcher', 'telegraph-line',
  'warship', 'boss-hull', 'boss-core',
  'proj-player', 'proj-enemy', 'proj-missile',
  'rock', 'fuel', 'powerup-double', 'bridge-module',
  'foam', 'particle-dot', 'smoke', 'bomb-icon', 'hud-diamond',
  'explosion1', 'explosion2', 'explosion3',
  // Decorações de margem (duas por bioma, ver BIOMES em config.js)
  'deco-tree', 'deco-bush', 'deco-cactus', 'deco-dune',
  'deco-pine', 'deco-ice', 'deco-silo', 'deco-pipe',
  'deco-lavarock', 'deco-vent', 'deco-building', 'deco-antenna',
];

class ThemeManager {
  /** Tema ativo (objeto de THEMES). */
  get current() {
    return THEMES[this.id];
  }

  /** Id do tema ativo, sempre válido. */
  get id() {
    const saved = saveManager.data.settings.visualTheme;
    return THEMES[saved] ? saved : DEFAULT_THEME;
  }

  get isRetro() {
    return this.id === 'retro';
  }

  /** Fonte do tema — usada por HUD, menus e popups. */
  get font() {
    return this.current.font;
  }

  /** Paleta de interface do tema. */
  get ui() {
    return this.current.ui;
  }

  /** Persiste o tema escolhido. Retorna true se mudou de verdade. */
  set(id) {
    if (!THEMES[id] || id === this.id) return false;
    saveManager.setSetting('visualTheme', id);
    return true;
  }

  /** Id do próximo tema no ciclo (para botão de alternância). */
  nextId() {
    const ids = Object.keys(THEMES);
    return ids[(ids.indexOf(this.id) + 1) % ids.length];
  }

  /**
   * Ajusta a câmera ao tema. O retrô fixa os sprites na grade de
   * pixels (sem subpixel), o que mantém os blocos nítidos; o neon
   * deixa o posicionamento livre para o movimento ficar suave.
   *
   * É feito por câmera (e não via `pixelArt` na config do jogo)
   * justamente para que a troca de tema funcione sem recarregar
   * a página.
   */
  applyToCamera(camera) {
    if (camera) camera.setRoundPixels(this.isRetro);
  }
}

const themeManager = new ThemeManager();
export default themeManager;
