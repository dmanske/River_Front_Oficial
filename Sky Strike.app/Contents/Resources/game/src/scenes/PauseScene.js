// ============================================================
// PauseScene — overlay sobre a GameScene pausada.
// Continuar, reiniciar, som e voltar ao menu. ESC/P retomam.
// ============================================================

import viewport from '../systems/Viewport.js';
import saveManager from '../systems/SaveManager.js';
import audioManager from '../systems/AudioManager.js';
import textButton from '../ui/textButton.js';
import themeManager from '../systems/ThemeManager.js';

export default class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  init(data) {
    this.difficulty = (data && data.difficulty) || saveManager.data.difficulty;
  }

  create() {
    audioManager.init(this);
    themeManager.applyToCamera(this.cameras.main);
    // Dimensões REAIS da tela: o painel precisa cobrir o mundo
    // inteiro, que em telas largas é maior que a coluna de jogo.
    const W = viewport.W;
    const H = viewport.H;

    this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.62);
    this.add.rectangle(W / 2, H / 2, 360, 496, 0x0a1628, 0.96)
      .setStrokeStyle(2, themeManager.ui.accent, 0.7);

    this.add.text(W / 2, H / 2 - 205, 'PAUSADO', {
      fontFamily: themeManager.font, fontSize: '32px', fontStyle: 'bold', color: themeManager.ui.accentText,
    }).setOrigin(0.5);

    textButton(this, W / 2, H / 2 - 125, 'CONTINUAR', () => this.resumeGame());
    textButton(this, W / 2, H / 2 - 59, 'REINICIAR', () => this.restartGame());

    // Grava o setor atual e volta ao menu, de onde a missão pode ser
    // retomada depois pelo botão CONTINUAR MISSÃO
    textButton(this, W / 2, H / 2 + 7, 'SALVAR E SAIR', () => this.saveAndQuit(), {
      color: 0x2ecc71,
    });

    this.muteButton = textButton(this, W / 2, H / 2 + 73, '', () => this.toggleMute());
    this.updateMuteLabel();

    textButton(this, W / 2, H / 2 + 139, 'MENU PRINCIPAL', () => this.goToMenu(), {
      color: 0x9fb3c8,
    });

    this.add.text(W / 2, H / 2 + 201, 'ESC ou P para continuar', {
      fontFamily: themeManager.font, fontSize: '13px', color: '#9fb3c8',
    }).setOrigin(0.5);

    // Listeners desta cena: removidos no shutdown (sem duplicação)
    this.input.keyboard.on('keydown-ESC', () => this.resumeGame());
    this.input.keyboard.on('keydown-P', () => this.resumeGame());
  }

  updateMuteLabel() {
    this.muteButton.setLabel(saveManager.data.settings.muted ? 'SOM: DESLIGADO' : 'SOM: LIGADO');
  }

  toggleMute() {
    audioManager.toggleMute();
    this.updateMuteLabel();
  }

  resumeGame() {
    this.scene.resume('Game');
    this.scene.stop();
  }

  restartGame() {
    this.scene.stop('Game'); // encerra a partida pausada
    this.scene.start('Game', { difficulty: this.difficulty }); // fecha esta cena e recria a partida
  }

  /**
   * Grava a partida e volta ao menu. A GameScene só monta o estado; as
   * trocas de cena ficam aqui, porque a partida está pausada e não deve
   * ser ela a orquestrar a transição.
   */
  saveAndQuit() {
    const game = this.scene.get('Game');
    if (game && typeof game.saveRun === 'function') game.saveRun();
    this.scene.stop('Game');
    this.scene.start('Menu');
  }

  goToMenu() {
    this.scene.stop('Game');
    this.scene.start('Menu');
  }
}
