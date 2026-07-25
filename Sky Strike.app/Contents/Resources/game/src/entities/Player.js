// ============================================================
// Player — aeronave do jogador: movimento lateral com inércia,
// inclinação visual, vida, combustível, invulnerabilidade,
// rastro de partículas e bomba.
// ============================================================

import { GAME_CONFIG } from '../config.js';
import saveManager from '../systems/SaveManager.js';
import viewport from '../systems/Viewport.js';
import themeManager from '../systems/ThemeManager.js';

export default class Player {
  constructor(scene, x, y) {
    this.scene = scene;
    this.cfg = GAME_CONFIG.player;

    this.maxHp = this.cfg.maxHp;
    this.hp = this.maxHp;
    this.maxFuel = this.cfg.maxFuel;
    this.fuel = this.maxFuel;
    this.bombs = this.cfg.startBombs;

    this.vx = 0;
    this.alive = true;
    this.invulnerableUntil = 0;
    this.doubleShotUntil = 0;
    this.blinkTween = null;

    // Sombra projetada (dá sensação de altitude)
    this.shadow = scene.add.image(x + 7, y + 18, 'shadow')
      .setAlpha(0.45)
      .setDepth(5);

    // Sprite físico principal.
    // A escala base é guardada porque o recuo do tiro mexe em scaleY:
    // sem esta referência o avião voltaria a 1 e ficaria achatado.
    this.sprite = scene.physics.add.image(x, y, 'player').setDepth(10);
    this.baseScale = 48 / this.sprite.width; // sprites de 32px ficam em 1.5
    this.sprite.setScale(this.baseScale);
    this.sprite.body.setSize(this.cfg.bodySize.w, this.cfg.bodySize.h);
    this.sprite.setCollideWorldBounds(true);
    // Halo no tema neon (ignorado no retrô e no fallback Canvas). O
    // jogador é o único objeto permanente com post-FX: é o que garante
    // que ele nunca se perca de vista contra a água luminosa.
    themeManager.applyGlow(this.sprite, themeManager.ui.accent, 1.8, 0);

    // Rastro do motor (limitado e sensível à opção de reduzir partículas)
    const reduced = saveManager.data.settings.reduceParticles;
    this.trail = scene.add.particles(x, y + 22, 'particle-dot', {
      speed: { min: 8, max: 30 },
      angle: { min: 82, max: 98 },
      lifespan: reduced ? 220 : 380,
      scale: { start: 0.45, end: 0 },
      alpha: { start: 0.45, end: 0 },
      tint: 0x66ccff,
      frequency: reduced ? 90 : 35,
      quantity: 1,
      blendMode: 'ADD',
    });
    this.trail.setDepth(4);
    this.trail.startFollow(this.sprite, 0, 22);
  }

  get x() { return this.sprite.x; }
  get y() { return this.sprite.y; }

  isInvulnerable(time) {
    return time < this.invulnerableUntil;
  }

  /** Recuo visual do disparo: comprime o sprite a partir da escala base. */
  applyRecoil() {
    this.sprite.scaleY = this.baseScale * 0.9;
  }

  /** Volta suavemente à escala base após o recuo. */
  recoverRecoil(dt) {
    if (this.sprite.scaleY < this.baseScale) {
      this.sprite.scaleY = Math.min(this.baseScale, this.sprite.scaleY + this.baseScale * dt * 3);
    }
  }

  hasDoubleShot(time) {
    return time < this.doubleShotUntil;
  }

  // ----------------------------------------------------------
  // Movimento (input: { left, right }) — a "velocidade" vertical
  // é controlada pela cena via scrollSpeed.
  // ----------------------------------------------------------
  update(dt, input) {
    if (!this.alive) return;
    const cfg = this.cfg;

    if (input.left && !input.right) {
      this.vx -= cfg.lateralAccel * dt;
    } else if (input.right && !input.left) {
      this.vx += cfg.lateralAccel * dt;
    } else {
      // Inércia moderada: desacelera suavemente ao soltar
      const sign = Math.sign(this.vx);
      this.vx -= sign * Math.min(Math.abs(this.vx), cfg.lateralDrag * dt);
    }
    this.vx = Phaser.Math.Clamp(this.vx, -cfg.lateralMaxSpeed, cfg.lateralMaxSpeed);

    this.sprite.x += this.vx * dt;
    // Limites da COLUNA DE JOGO (as margens do rio são verificadas pela
    // cena). Em telas largas o mundo é maior, mas o avião não pode voar
    // sobre a margem distante: o alcance lateral é parte do balanceamento.
    const minX = viewport.playLeft + 18;
    const maxX = viewport.playRight - 18;
    if (this.sprite.x < minX) { this.sprite.x = minX; this.vx = 0; }
    if (this.sprite.x > maxX) { this.sprite.x = maxX; this.vx = 0; }

    // Inclinação visual proporcional à velocidade lateral
    const targetAngle = (this.vx / cfg.lateralMaxSpeed) * cfg.maxTiltDeg;
    this.sprite.angle = Phaser.Math.Linear(this.sprite.angle, targetAngle, Math.min(1, dt * 10));

    // Sombra acompanha com leve atraso angular
    this.shadow.setPosition(this.sprite.x + 7, this.sprite.y + 18);
    this.shadow.angle = this.sprite.angle * 0.5;
  }

  // ----------------------------------------------------------
  // Dano e morte
  // ----------------------------------------------------------

  /** Aplica cura / reparo de vida. Retorna a quantidade efetivamente curada. */
  heal(amount) {
    if (!this.alive) return 0;
    const oldHp = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return this.hp - oldHp;
  }

  /** Aplica dano respeitando invulnerabilidade. Retorna true se morreu. */
  takeDamage(amount) {
    if (!this.alive || this.isInvulnerable(this.scene.time.now)) return false;

    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) {
      this.die();
      return true;
    }

    this.invulnerableUntil = this.scene.time.now + this.cfg.invulnerableMs;
    this.startBlink();
    return false;
  }

  /** Dano fatal direto (queda sem combustível). */
  crash() {
    if (!this.alive) return;
    this.hp = 0;
    this.die();
  }

  startBlink(durationMs = this.cfg.invulnerableMs) {
    this.stopBlink();
    this.blinkTween = this.scene.tweens.add({
      targets: this.sprite,
      alpha: { from: 1, to: 0.25 },
      duration: 110,
      yoyo: true,
      repeat: Math.ceil(durationMs / 220),
      onComplete: () => this.sprite.setAlpha(1),
    });
  }

  stopBlink() {
    if (this.blinkTween) {
      this.blinkTween.stop();
      this.blinkTween = null;
      this.sprite.setAlpha(1);
    }
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    this.stopBlink();
    this.sprite.setVisible(false);
    this.sprite.body.enable = false;
    this.shadow.setVisible(false);
    this.trail.stop();
    // A explosão e o fim de jogo são tratados pela GameScene.
  }

  /**
   * Coloca um avião novo em voo, no centro do canal e com os tanques
   * cheios. Usado pelo checkpoint quando ainda há vidas — as
   * melhorias da partida (maxHp/maxFuel/bombas) são preservadas.
   */
  revive() {
    this.alive = true;
    this.hp = this.maxHp;
    this.fuel = this.maxFuel;
    this.vx = 0;
    this.doubleShotUntil = 0;
    this.stopBlink();

    const x = viewport.cx;
    this.sprite
      .setPosition(x, this.cfg.y)
      .setVisible(true)
      .setAlpha(1)
      .setAngle(0)
      .setScale(this.baseScale); // desfaz o recuo do tiro
    this.sprite.body.enable = true;
    this.sprite.body.reset(x, this.cfg.y);

    this.shadow.setPosition(x + 7, this.cfg.y + 18).setVisible(true);
    this.trail.start();

    // Piscada de invulnerabilidade para dar tempo de se situar
    this.invulnerableUntil = this.scene.time.now + this.cfg.respawnInvulnerableMs;
    this.startBlink(this.cfg.respawnInvulnerableMs);
  }

  // ----------------------------------------------------------
  // Recursos
  // ----------------------------------------------------------
  addFuel(amount) {
    const before = this.fuel;
    this.fuel = Math.min(this.maxFuel, this.fuel + amount);
    return this.fuel - before; // quanto realmente recuperou
  }

  addDoubleShot(durationMs) {
    this.doubleShotUntil = Math.max(this.scene.time.now, this.doubleShotUntil) + durationMs;
  }

  useBomb() {
    if (this.bombs <= 0) return false;
    this.bombs -= 1;
    return true;
  }

  destroy() {
    this.stopBlink();
    this.trail.destroy();
    this.shadow.destroy();
    this.sprite.destroy();
  }
}
