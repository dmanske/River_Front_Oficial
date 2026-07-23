// ============================================================
// Projectile — projétil com pooling (serve jogador e inimigos,
// diferenciados pela textura e pela origem do disparo).
// ============================================================

export default class Projectile extends Phaser.Physics.Arcade.Image {
  constructor(scene, x, y) {
    super(scene, x, y, 'proj-player');
    this.damage = 10;
    this.fromPlayer = true;
  }

  /** (Re)dispara o projétil a partir do pool. */
  fire(x, y, vx, vy, damage, fromPlayer, opts = {}) {
    this.fromPlayer = fromPlayer;
    this.damage = damage;
    this.setTexture(opts.texture || (fromPlayer ? 'proj-player' : 'proj-enemy'));
    this.setPosition(x, y);
    this.setActive(true).setVisible(true);
    this.body.enable = true;
    this.body.reset(x, y);
    // Caixa de colisão ajustada ao dardo/orbe/míssil
    if (fromPlayer) this.body.setSize(6, 18);
    else if (opts.texture) this.body.setSize(8, 12);
    else this.body.setSize(10, 10);
    this.setVelocity(vx, vy);
    // Orbe inimigo gira lentamente para dar vida; míssil aponta na trajetória
    this.setAngularVelocity(fromPlayer || opts.homing ? 0 : 220);

    // Míssil teleguiado: a GameScene ajusta a velocidade a cada frame
    this.homing = !!opts.homing;
    this.turnRate = opts.turnRate || 0;      // rad/s de giro máximo
    this.homingSpeed = opts.speed || Math.hypot(vx, vy);
    this.expireAt = opts.lifeMs ? this.scene.time.now + opts.lifeMs : 0;
    if (this.homing) this.rotation = Math.atan2(vy, vx) + Math.PI / 2;
  }

  /** Devolve ao pool. */
  deactivate() {
    if (!this.active) return;
    this.setVelocity(0, 0);
    this.setAngularVelocity(0);
    this.homing = false;
    this.rotation = 0;
    this.body.enable = false;
    this.setActive(false).setVisible(false);
  }

  /** Desativa quando sai da tela (chamado no loop da cena). */
  checkOutOfBounds(width, height) {
    if (this.active && (this.y < -40 || this.y > height + 40 || this.x < -40 || this.x > width + 40)) {
      this.deactivate();
    }
  }
}
