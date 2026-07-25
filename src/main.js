// ============================================================
// SKY STRIKE: RIVER FRONT — ponto de entrada
// Cria a instância do Phaser com todas as cenas registradas.
// Requer um servidor local (ES Modules não rodam via file://).
// ============================================================

import { GAME_CONFIG } from './config.js';
import BootScene from './scenes/BootScene.js';
import PreloadScene from './scenes/PreloadScene.js';
import MenuScene from './scenes/MenuScene.js';
import GameScene from './scenes/GameScene.js';
import PauseScene from './scenes/PauseScene.js';
import UpgradeScene from './scenes/UpgradeScene.js';
import GameOverScene from './scenes/GameOverScene.js';

const phaserConfig = {
  type: Phaser.AUTO, // WebGL com fallback para Canvas
  parent: 'game-container',
  width: GAME_CONFIG.width,
  height: GAME_CONFIG.height,
  backgroundColor: GAME_CONFIG.colors.bg,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // O filtro de textura é definido por TEMA, não aqui: ver
  // TextureFactory.applyFilter() e ThemeManager.applyToCamera().
  // Fixar `pixelArt: true` global serrilhava também a arte vetorial
  // do tema neon e impedia trocar de estilo sem recarregar a página.
  render: {
    antialias: true,
  },
  physics: {
    default: 'arcade',
    arcade: {
      debug: false, // ativar apenas para depuração de colisões
    },
  },
  fps: {
    target: 60,
  },
  scene: [BootScene, PreloadScene, MenuScene, GameScene, PauseScene, UpgradeScene, GameOverScene],
};

window.addEventListener('load', () => {
  // Phaser vem de vendor/phaser.min.js (ou do fallback CDN no index.html)
  const game = new Phaser.Game(phaserConfig);
  // Referência de depuração (usada por testes automatizados e pelo console)
  window.__game = game;
});
