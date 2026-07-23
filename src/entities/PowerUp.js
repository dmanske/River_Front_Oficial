// ============================================================
// PowerUp — itens coletáveis do MVP: cápsula de combustível
// e disparo duplo. Boia suavemente e desce com o mundo.
// ============================================================

import { GAME_CONFIG } from '../config.js';

export const POWERUP_TYPES = {
  FUEL: { texture: 'fuel', label: '+COMBUSTÍVEL' },
  DOUBLE_SHOT: { texture: 'powerup-double', label: 'DISPARO DUPLO' },
};

export default class PowerUp extends Phaser.Physics.Arcade.Image {
  constructor(scene, x, y) {
    super(scene, x, y, 'fuel');
    this.type = 'FUEL';
    this.baseX = x;
    this.seed = Math.random() * 100;
    this.pulseTween = null;
  }

  spawn(x, y, type) {
    this.type = type;
    this.baseX = x;
    this.setTexture(POWERUP_TYPES[type].texture);
    this.setPosition(x, y);
    this.setActive(true).setVisible(true);
    this.body.enable = true;
    this.body.setSize(26, 26);
    this.body.reset(x, y);

    // Pulso de "pegue-me"
    this.stopPulse();
    this.pulseTween = this.scene.tweens.add({
      targets: this,
      scale: { from: 1, to: 1.18 },
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    return this;
  }

  /** Balanço lateral decorativo (a descida é feita pela cena). */
  wobble(time) {
    this.x = this.baseX + Math.sin(time / 380 + this.seed) * GAME_CONFIG.powerUps.bobPixels;
  }

  stopPulse() {
    if (this.pulseTween) {
      this.pulseTween.stop();
      this.pulseTween = null;
      this.setScale(1);
    }
  }

  deactivate() {
    if (!this.active) return;
    this.stopPulse();
    this.body.enable = false;
    this.setActive(false).setVisible(false);
  }
}
