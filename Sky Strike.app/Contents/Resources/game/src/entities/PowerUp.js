// ============================================================
// PowerUp — itens coletáveis do MVP: cápsula de combustível
// e disparo duplo. Boia suavemente e desce com o mundo.
// ============================================================

import { GAME_CONFIG } from '../config.js';
import themeManager from '../systems/ThemeManager.js';

export const POWERUP_TYPES = {
  // O depósito de combustível é uma instalação fixa e ALTA: a hitbox
  // esticada é o que dá tempo de sobrevoo para reabastecer (ver
  // GAME_CONFIG.fuel.depotBody). Também não balança.
  FUEL: {
    texture: 'fuel',
    label: '+COMBUSTÍVEL',
    body: GAME_CONFIG.fuel.depotBody,
    display: GAME_CONFIG.fuel.depotDisplay,
    static: true,
    hp: GAME_CONFIG.fuel.depotHp,
  },
  DOUBLE_SHOT: {
    texture: 'powerup-double',
    label: 'DISPARO DUPLO',
    body: { w: 26, h: 26 },
    static: false,
    hp: 1,
  },
};

export default class PowerUp extends Phaser.Physics.Arcade.Image {
  constructor(scene, x, y) {
    super(scene, x, y, 'fuel');
    this.type = 'FUEL';
    this.baseX = x;
    this.seed = Math.random() * 100;
    this.pulseTween = null;
    // Halo no tema neon. Aplicado aqui (e não no spawn) porque o objeto
    // vem de um pool: adicionar o efeito a cada reativação empilharia
    // uma passada de post-FX por spawn.
    themeManager.applyGlow(this, 0x2ecc71, 1.6, 0);
  }

  spawn(x, y, type) {
    const cfg = POWERUP_TYPES[type];
    this.type = type;
    this.baseX = x;
    this.hp = cfg.hp;
    this.clearTint();
    this.setTexture(cfg.texture);

    // stopPulse ANTES de definir a escala: ele reseta setScale(1), e o
    // sprite vem reciclado do pool — podia estar pulsando como outro tipo.
    this.stopPulse();

    // O depósito é desenhado maior que a textura, em múltiplo inteiro,
    // para o pixel art não borrar.
    this.setScale(1);
    if (cfg.display) this.setDisplaySize(cfg.display.w, cfg.display.h);

    this.setPosition(x, y);
    this.setActive(true).setVisible(true);
    this.body.enable = true;
    this.body.setSize(cfg.body.w, cfg.body.h);
    this.body.reset(x, y);

    // Pulso de "pegue-me" — só nos coletáveis; o depósito é uma
    // instalação e escalar a hitbox atrapalharia o sobrevoo.
    if (!cfg.static) {
      this.pulseTween = this.scene.tweens.add({
        targets: this,
        scale: { from: 1, to: 1.18 },
        duration: 420,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    return this;
  }

  /** Balanço lateral decorativo (a descida é feita pela cena). */
  wobble(time) {
    if (POWERUP_TYPES[this.type].static) return; // depósito não balança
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
