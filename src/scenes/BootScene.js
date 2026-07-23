// ============================================================
// BootScene — inicialização mínima antes de qualquer asset:
// carrega o save e encadeia para a PreloadScene.
// ============================================================

import saveManager from '../systems/SaveManager.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    saveManager.load();
    this.scene.start('Preload');
  }
}
