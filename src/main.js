// ============================================================
// SKY STRIKE: RIVER FRONT — ponto de entrada
// Cria a instância do Phaser com todas as cenas registradas.
// Requer um servidor local (ES Modules não rodam via file://).
// ============================================================

import { GAME_CONFIG } from './config.js';
import viewport from './systems/Viewport.js';
import BootScene from './scenes/BootScene.js';
import PreloadScene from './scenes/PreloadScene.js';
import MenuScene from './scenes/MenuScene.js';
import GameScene from './scenes/GameScene.js';
import PauseScene from './scenes/PauseScene.js';
import UpgradeScene from './scenes/UpgradeScene.js';
import GameOverScene from './scenes/GameOverScene.js';

// Cenas que podem ser simplesmente remontadas quando a janela muda de
// proporção — são estáticas, então reiniciar é mais seguro (e mais
// simples) do que reposicionar cada elemento na mão.
const RESTARTABLE_ON_RESIZE = ['Menu', 'Pause', 'Upgrade', 'GameOver'];

const phaserConfig = {
  type: Phaser.AUTO, // WebGL com fallback para Canvas
  parent: 'game-container',
  // A largura vem do Viewport: ela acompanha a proporção da janela para
  // que o FIT preencha a tela inteira, sem barras laterais. A altura é
  // fixa, e é ela que define a escala visual de tudo.
  width: viewport.W,
  height: viewport.H,
  backgroundColor: GAME_CONFIG.colors.bg,
  scale: {
    // FIT com a proporção já casada com a da janela = tela cheia sem
    // corte. ENVELOP encheria também, mas cortaria a HUD; RESIZE
    // amarraria a escala ao pixel físico, quebrando o layout.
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

  wireViewportResize(game);
});

/**
 * Mantém o mundo do tamanho da janela.
 *
 * Redimensionar (ou entrar/sair de tela cheia) muda a proporção, então a
 * largura lógica é recalculada e o Scale Manager é avisado. O debounce
 * evita recalcular a cada pixel durante o arrasto da borda da janela.
 */
function wireViewportResize(game) {
  let pending = null;

  const apply = () => {
    pending = null;
    if (!viewport.compute()) return; // proporção praticamente igual

    game.scale.resize(viewport.W, viewport.H);

    game.scene.getScenes(true).forEach((scene) => {
      viewport.applyPhysicsBounds(scene);
      if (scene.cameras && scene.cameras.main) {
        scene.cameras.main.setSize(viewport.W, viewport.H);
      }
      // A cena de jogo se reajusta sem reiniciar (a partida não pode
      // ser perdida por um redimensionamento); as demais remontam.
      if (typeof scene.handleViewportResize === 'function') {
        scene.handleViewportResize();
      } else if (RESTARTABLE_ON_RESIZE.includes(scene.scene.key)) {
        scene.scene.restart();
      }
    });
  };

  const schedule = () => {
    if (pending) clearTimeout(pending);
    pending = setTimeout(apply, 140);
  };

  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  game.scale.on('fullscreenchange', schedule);
}
