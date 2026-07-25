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
//
// IMPORTANTE — o tema não é só o conjunto de sprites. O bloco
// `world` abaixo comanda como o RIO e o TERRENO são pintados
// (ver src/systems/RiverPainter.js) e quais efeitos de tela
// entram (ver src/ui/ScreenEffects.js). O rio ocupa quase toda
// a tela: sem diferenciá-lo, trocar de tema mudava pouca coisa
// aos olhos do jogador, por mais que os sprites fossem outros.
// ============================================================

import saveManager from './SaveManager.js';
import { AIRCRAFT } from '../config.js';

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
    // ---- Direção de arte do mundo ----
    // O retrô é a REFERÊNCIA: nada aqui liga efeito nenhum. O rio, a
    // HUD e a tela são desenhados exatamente como sempre foram.
    world: {
      glowEdges: false,
      waterGrid: false,
      decoDensity: 1,
    },
    // ---- Efeitos de tela ---- (nenhum: imagem limpa, como no original)
    screen: {
      vignette: 0,
      bloom: 0,
      gridFloor: false,
    },
    // ---- HUD ---- (barras chapadas de canto reto, sem brilho)
    hud: {
      glow: false,
      panelAlpha: 0.85,
    },
  },
  neon: {
    id: 'neon',
    label: 'Neon Moderno',
    hint: 'Vetorial luminoso, grade synthwave e brilho',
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
    world: {
      waterGrid: true,    // grade luminosa escorrendo na água
      glowEdges: true,    // halo em várias passadas na linha d'água
      decoDensity: 1.2,
    },
    screen: {
      vignette: 0.5,
      bloom: 0.22,        // halos difusos nos cantos
      gridFloor: true,    // horizonte em grade atrás do cenário
    },
    hud: {
      glow: true,
      panelAlpha: 0.55,
    },
  },
};

export const DEFAULT_THEME = 'retro';

/** Chaves de textura geradas pela TextureFactory (limpas ao trocar de tema). */
export const THEMED_TEXTURE_KEYS = [
  'player', 'shadow', 'boat', 'heli', 'heli-rotor', 'jet', 'balloon',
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

  /** Direção de arte do mundo (rio, terreno, correnteza). */
  get world() {
    return this.current.world;
  }

  /** Efeitos de tela do tema (vinheta, bloom, grade de fundo). */
  get screen() {
    return this.current.screen;
  }

  /** Estilo da HUD do tema. */
  get hud() {
    return this.current.hud;
  }

  /**
   * Aplica brilho (post-FX) a um objeto, se o tema pedir e o
   * renderizador permitir.
   *
   * Só funciona em WebGL — no fallback Canvas o pipeline de FX não
   * existe e chamar `postFX` lançaria. Como o glow é enfeite e não
   * informação de jogo, ignorar em silêncio é o comportamento certo.
   *
   * Usado com parcimônia (jogador, núcleo do chefe, coletáveis): o
   * brilho é por objeto e custa uma passada de render em cada um.
   */
  applyGlow(obj, color, outerStrength = 2, innerStrength = 0) {
    if (!obj || !this.current.world.glowEdges) return false;
    const scene = obj.scene;
    if (!scene || !scene.renderer || scene.renderer.type !== Phaser.WEBGL) return false;
    if (!obj.postFX) return false;
    try {
      obj.postFX.addGlow(color, outerStrength, innerStrength);
      return true;
    } catch (err) {
      return false; // driver sem suporte ao pipeline: segue sem brilho
    }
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

  // ----------------------------------------------------------
  // Aeronave — a escolha é POR TEMA (cor no retrô, modelo no neon),
  // então trocar de estilo não descarta a preferência do outro.
  // ----------------------------------------------------------

  /** Lista de aeronaves disponíveis no tema ativo. */
  get aircraftOptions() {
    return AIRCRAFT[this.id] || [];
  }

  /** Chave de settings onde a escolha deste tema é guardada. */
  get aircraftSettingKey() {
    return this.isRetro ? 'aircraftRetro' : 'aircraftNeon';
  }

  /** Aeronave selecionada no tema ativo (sempre um item válido). */
  get aircraft() {
    const options = this.aircraftOptions;
    const saved = saveManager.data.settings[this.aircraftSettingKey];
    return options.find((a) => a.id === saved) || options[0];
  }

  /** Persiste a aeronave escolhida. Retorna true se mudou de verdade. */
  setAircraft(id) {
    const options = this.aircraftOptions;
    if (!options.some((a) => a.id === id) || id === this.aircraft.id) return false;
    saveManager.setSetting(this.aircraftSettingKey, id);
    return true;
  }

  /** Aeronave `step` posições adiante na lista (para as setas ‹ ›). */
  aircraftAtOffset(step) {
    const options = this.aircraftOptions;
    const i = options.findIndex((a) => a.id === this.aircraft.id);
    return options[(i + step + options.length) % options.length];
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
