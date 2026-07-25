// ============================================================
// Enemy — classe base reutilizável dos inimigos do MVP.
// Cada tipo (BOAT, HELI, TURRET) é configurado em config.js:
// vida, velocidade, dano, padrão de movimento, padrão de tiro,
// pontos e chance de drop. O wrapper segura o sprite físico e
// acessórios visuais (rotor do helicóptero, canhão da torre).
// ============================================================

import viewport from '../systems/Viewport.js';
import { GAME_CONFIG } from '../config.js';

const TEXTURES = {
  BOAT: 'boat',
  HELI: 'heli',
  JET: 'jet',
  BALLOON: 'balloon',
  TURRET: 'turret-base',
  MISSILE: 'missile-launcher',
  WARSHIP: 'warship',
};

// Quanto da velocidade de rolagem cada tipo absorve
// (1 = desce com o mundo; <1 = "paira" e demora mais para sair)
const SCROLL_FACTOR = {
  BOAT: 1,
  HELI: 0.35,
  JET: 1,        // + diveSpeed próprio: desce muito mais rápido
  BALLOON: 0.55, // flutua: fica mais tempo em cena que o resto
  TURRET: 1,
  MISSILE: 1,
  WARSHIP: 1,
};

export default class Enemy {
  constructor(scene, type) {
    this.scene = scene;
    this.type = type;
    this.cfg = GAME_CONFIG.enemies[type];
    this.active = false;

    this.sprite = scene.physics.add.image(-200, -200, TEXTURES[type])
      .setDepth(8)
      .setActive(false)
      .setVisible(false);
    this.sprite.enemyRef = this; // usado pelos callbacks de colisão
    this.sprite.body.enable = false;

    // Acessórios visuais por tipo
    this.rotor = null;
    this.barrel = null;
    this.telegraph = null;
    if (type === 'HELI') {
      this.rotor = scene.add.image(-200, -200, 'heli-rotor')
        .setDepth(9).setActive(false).setVisible(false);
    } else if (type === 'TURRET') {
      this.barrel = scene.add.image(-200, -200, 'turret-barrel')
        .setDepth(9).setActive(false).setVisible(false);
    } else if (type === 'MISSILE') {
      // Linha pontilhada de mira, exibida antes do disparo do míssil
      this.telegraph = scene.add.image(-200, -200, 'telegraph-line')
        .setDepth(7).setOrigin(0.5, 0).setTint(0xff5252)
        .setActive(false).setVisible(false);
    }

    // Estado de comportamento
    this.hp = 0;
    this.driftDir = 1;
    this.side = 1;
    this.state = 'entering';
    this.targetX = 0;
    this.nextFireAt = 0;
    this.nextFireAtB = 0;      // segunda torre do WARSHIP
    this.telegraphUntil = 0;   // fim da mira do MISSILE
    this.burstLeft = 0;
    this.nextBurstShotAt = 0;
    this.bobSeed = Math.random() * 100;
  }

  /** Ativa (ou reutiliza) o inimigo. opts: { side } para HELI/TURRET. */
  activate(x, y, opts = {}) {
    // Blindagem leve (barco, helicóptero, caça) ignora a rampa de vida:
    // eles morrem com um tiro em QUALQUER setor, como no original.
    // Aplicar +12% por setor aqui devolveria o segundo tiro já no setor
    // 2, e de forma invisível — o jogador só sentiria a arma "piorando".
    const hpMult = (this.cfg.lightArmor || !this.scene.difficulty)
      ? 1
      : this.scene.difficulty.getHpMult();
    this.hp = Math.round(this.cfg.hp * hpMult);
    this.active = true;
    this.side = opts.side || 1;
    this.driftDir = Math.random() < 0.5 ? -1 : 1;
    // Tipos que não atiram (o caça) não têm fireRateMs
    this.nextFireAt = this.cfg.fireRateMs
      ? this.scene.time.now + this.cfg.fireRateMs * Phaser.Math.FloatBetween(0.6, 1.2)
      : Infinity;
    this.burstLeft = 0;

    this.sprite
      .setPosition(x, y)
      .setActive(true)
      .setVisible(true)
      .setAlpha(1)
      .clearTint();
    this.sprite.body.enable = true;
    this.sprite.body.setSize(this.cfg.bodySize.w, this.cfg.bodySize.h);
    this.sprite.body.reset(x, y);

    if (this.type === 'HELI') {
      // Entra pela lateral mirando um ponto próximo ao jogador
      this.state = 'entering';
      const playerX = this.scene.player ? this.scene.player.x : viewport.cx;
      this.targetX = Phaser.Math.Clamp(
        playerX + Phaser.Math.Between(-120, 120),
        viewport.playLeft + 60, viewport.playRight - 60,
      );
      this.rotor.setPosition(x, y).setActive(true).setVisible(true);
    } else if (this.type === 'TURRET') {
      this.barrel.setPosition(x, y).setActive(true).setVisible(true);
    } else if (this.type === 'JET') {
      this.sprite.setAngle(0);
    } else if (this.type === 'BALLOON') {
      this.sprite.setAngle(0);
    } else if (this.type === 'MISSILE') {
      this.state = 'idle';
      this.telegraphUntil = 0;
    } else if (this.type === 'WARSHIP') {
      // Segunda torre escalonada em meio ciclo
      this.nextFireAtB = this.nextFireAt + this.cfg.fireRateMs / 2;
    }
    return this;
  }

  // ----------------------------------------------------------
  // Atualização por frame (chamada pela GameScene)
  // ----------------------------------------------------------
  update(dt, time, scrollSpeed) {
    if (!this.active) return;

    const speedMult = this.scene.difficulty ? this.scene.difficulty.getEnemySpeedMult() : 1;
    this.sprite.y += scrollSpeed * SCROLL_FACTOR[this.type] * dt;

    if (this.type === 'BOAT') this.updateBoat(dt, speedMult);
    else if (this.type === 'HELI') this.updateHeli(dt, time, speedMult);
    else if (this.type === 'JET') this.updateJet(dt, speedMult);
    else if (this.type === 'BALLOON') this.updateBalloon(dt, time, speedMult);
    else if (this.type === 'TURRET') this.updateTurret();
    else if (this.type === 'MISSILE') this.updateMissileLauncher(time);
    else if (this.type === 'WARSHIP') this.updateWarship(dt, time, speedMult);

    // Saiu da tela por baixo → volta ao pool
    if (this.sprite.y > viewport.H + 80) {
      this.deactivate();
      return;
    }

    // Disparo principal (BOAT/TURRET; os demais tipos têm lógica própria)
    if ((this.type === 'BOAT' || this.type === 'TURRET')
      && time >= this.nextFireAt && this.sprite.y > 20 && this.sprite.y < viewport.H - 160) {
      this.fireAimed(time);
    }

    // Acessórios acompanham o corpo
    if (this.rotor) {
      this.rotor.setPosition(this.sprite.x, this.sprite.y);
      this.rotor.rotation += 22 * dt;
    }
    if (this.barrel) {
      this.barrel.setPosition(this.sprite.x, this.sprite.y);
    }
  }

  /** Barco-patrulha: deriva lateral entre as margens, tiro mirado. */
  updateBoat(dt, speedMult) {
    const s = this.sprite;
    const bounds = this.scene.level.getRiverBoundsAt(s.y);
    s.x += this.driftDir * this.cfg.driftSpeed * speedMult * dt;
    if (s.x < bounds.left + 26) { s.x = bounds.left + 26; this.driftDir = 1; }
    if (s.x > bounds.right - 26) { s.x = bounds.right - 26; this.driftDir = -1; }
    this.avoidIsland(bounds, 26);
  }

  /**
   * Embarcações não atravessam a ilha: ao encostar nela, são jogadas
   * de volta para o canal em que estavam e invertem a deriva.
   */
  avoidIsland(bounds, halfHull) {
    if (!bounds.island) return;
    const s = this.sprite;
    const minX = bounds.island.left - halfHull;
    const maxX = bounds.island.right + halfHull;
    if (s.x <= minX || s.x >= maxX) return; // já está num canal

    if (s.x - minX <= maxX - s.x) {
      s.x = minX;
      this.driftDir = -1;
    } else {
      s.x = maxX;
      this.driftDir = 1;
    }
  }

  /** Helicóptero: entra pela lateral, persegue parcialmente, rajadas. */
  updateHeli(dt, time, speedMult) {
    const s = this.sprite;
    const player = this.scene.player;

    if (this.state === 'entering') {
      const dir = Math.sign(this.targetX - s.x);
      s.x += dir * 220 * dt;
      if (Math.abs(this.targetX - s.x) < 12) this.state = 'tracking';
    } else if (player && player.alive) {
      // Perseguição parcial: aproxima-se do x do jogador sem colar
      const delta = player.x - s.x;
      const step = Phaser.Math.Clamp(delta, -1, 1) * this.cfg.trackSpeed * speedMult * dt;
      s.x += step;
      // Balanço vertical sutil para dar vida
      s.y += Math.sin(time / 420 + this.bobSeed) * 12 * dt;
    }

    // Rajadas: dispara burstCount tiros com pequeno intervalo
    if (this.burstLeft > 0 && time >= this.nextBurstShotAt) {
      this.burstLeft -= 1;
      this.nextBurstShotAt = time + this.cfg.burstGapMs;
      if (this.active) this.fireAimed(time, false);
    } else if (time >= this.nextFireAt && s.y > 40 && s.y < viewport.H - 200) {
      this.nextFireAt = time + this.cfg.fireRateMs;
      this.burstLeft = this.cfg.burstCount;
      this.nextBurstShotAt = time;
    }
  }

  /**
   * Balão: atravessa o canal de lado, subindo e descendo de leve. Não
   * atira nem persegue — vale pontos e vira obstáculo no caminho.
   */
  updateBalloon(dt, time, speedMult) {
    const s = this.sprite;
    const bounds = this.scene.level.getRiverBoundsAt(s.y);
    s.x += this.driftDir * this.cfg.driftSpeed * speedMult * dt;
    if (s.x < bounds.left + 20) { s.x = bounds.left + 20; this.driftDir = 1; }
    if (s.x > bounds.right - 20) { s.x = bounds.right - 20; this.driftDir = -1; }

    // Flutuação vertical em volta da linha de rolagem
    s.y += Math.sin(time / 1000 * this.cfg.bobFreq + this.bobSeed)
      * this.cfg.bobAmplitude * dt;
  }

  /**
   * Caça: mergulha pela tela bem mais rápido que a rolagem e corrige
   * o rumo em direção ao jogador. Não atira — o perigo é o impacto.
   */
  updateJet(dt, speedMult) {
    const s = this.sprite;
    s.y += this.cfg.diveSpeed * speedMult * dt;

    const player = this.scene.player;
    if (player && player.alive) {
      const delta = player.x - s.x;
      s.x += Phaser.Math.Clamp(delta, -1, 1) * this.cfg.trackSpeed * speedMult * dt;
    }
    // Inclina levemente para o lado em que está corrigindo
    s.angle = Phaser.Math.Clamp((s.x - (player ? player.x : s.x)) * -0.25, -20, 20);
  }

  /** Torre terrestre: fincada no terreno, só o canhão acompanha o jogador.
   *  O X é o do spawn — recalcular por frame fazia a torre "escorregar"
   *  de lado conforme o rio serpenteia. */
  updateTurret() {
    const s = this.sprite;
    const player = this.scene.player;
    if (player && this.barrel) {
      const ang = Math.atan2(player.y - s.y, player.x - s.x);
      this.barrel.rotation = ang;
    }
  }

  /** Lançador de mísseis: gruda na margem, mira com telegraph
   *  visual e então dispara um míssil teleguiado. */
  updateMissileLauncher(time) {
    const s = this.sprite;
    const player = this.scene.player;
    if (!player || !player.alive) {
      this.state = 'idle';
      this.hideTelegraph();
      return;
    }

    const dist = Phaser.Math.Distance.Between(s.x, s.y, player.x, player.y);
    const inWindow = s.y > 80 && s.y < viewport.H - 200 && dist < this.cfg.lockRange;

    if (this.state === 'idle' && inWindow && time >= this.nextFireAt) {
      this.state = 'telegraph';
      this.telegraphUntil = time + this.cfg.telegraphMs;
    }

    if (this.state === 'telegraph') {
      this.showTelegraph(player, time);
      if (time >= this.telegraphUntil) {
        this.state = 'idle';
        this.hideTelegraph();
        this.nextFireAt = time + this.cfg.fireRateMs;
        this.fireMissile(player);
      }
    }
  }

  /** Linha pontilhada piscando entre o lançador e o jogador. */
  showTelegraph(player, time) {
    if (!this.telegraph) return;
    const s = this.sprite;
    const ang = Math.atan2(player.y - s.y, player.x - s.x);
    const dist = Phaser.Math.Distance.Between(s.x, s.y, player.x, player.y);
    this.telegraph
      .setPosition(s.x, s.y)
      .setRotation(ang + Math.PI / 2)
      .setScale(1, dist / 64)
      .setAlpha(Math.sin(time / 90) > 0 ? 0.75 : 0.25)
      .setVisible(true);
  }

  hideTelegraph() {
    if (this.telegraph) this.telegraph.setVisible(false);
  }

  /** Dispara o míssil teleguiado (guiado pela GameScene). */
  fireMissile(player) {
    const cfg = this.cfg;
    const dmgMult = this.scene.difficulty ? this.scene.difficulty.getDamageMult() : 1;
    const ang = Math.atan2(player.y - this.sprite.y, player.x - this.sprite.x);
    this.scene.fireEnemyProjectile(
      this.sprite.x,
      this.sprite.y,
      Math.cos(ang) * cfg.missileSpeed,
      Math.sin(ang) * cfg.missileSpeed,
      Math.round(cfg.projectileDamage * dmgMult),
      {
        homing: true,
        texture: 'proj-missile',
        turnRate: cfg.missileTurnRate,
        speed: cfg.missileSpeed,
        lifeMs: cfg.missileLifeMs,
      },
    );
    this.scene.audio.playSfx('sfx-enemy-shot');
  }

  /** Navio blindado: deriva lenta no rio e duas torres com
   *  cadências independentes (escalonadas em meio ciclo). */
  updateWarship(dt, time, speedMult) {
    const s = this.sprite;
    const bounds = this.scene.level.getRiverBoundsAt(s.y);
    s.x += this.driftDir * this.cfg.driftSpeed * speedMult * dt;
    if (s.x < bounds.left + 52) { s.x = bounds.left + 52; this.driftDir = 1; }
    if (s.x > bounds.right - 52) { s.x = bounds.right - 52; this.driftDir = -1; }
    this.avoidIsland(bounds, 52);

    if (s.y > 60 && s.y < viewport.H - 160) {
      if (time >= this.nextFireAt) {
        this.nextFireAt = time + this.cfg.fireRateMs;
        this.fireAimed(time, false, -this.cfg.gunOffset);
      }
      if (time >= this.nextFireAtB) {
        this.nextFireAtB = time + this.cfg.fireRateMs;
        this.fireAimed(time, false, this.cfg.gunOffset);
      }
    }
  }

  /** Tiro mirado no jogador com dispersão configurável por dificuldade. */
  fireAimed(time, resetTimer = true, offsetX = 0) {
    const player = this.scene.player;
    if (!player || !player.alive) return;
    if (resetTimer) this.nextFireAt = time + this.cfg.fireRateMs;

    const spread = this.scene.difficulty ? this.scene.difficulty.getAimSpread() : 0.12;
    const speedMult = this.scene.difficulty ? this.scene.difficulty.getEnemySpeedMult() : 1;
    const dmgMult = this.scene.difficulty ? this.scene.difficulty.getDamageMult() : 1;

    const ang = Math.atan2(player.y - this.sprite.y, player.x - (this.sprite.x + offsetX))
      + Phaser.Math.FloatBetween(-spread, spread);
    const speed = this.cfg.projectileSpeed * speedMult;

    this.scene.fireEnemyProjectile(
      this.sprite.x + offsetX,
      this.sprite.y + 10,
      Math.cos(ang) * speed,
      Math.sin(ang) * speed,
      Math.round(this.cfg.projectileDamage * dmgMult),
    );
    this.scene.audio.playSfx('sfx-enemy-shot');
  }

  // ----------------------------------------------------------
  // Dano e desativação
  // ----------------------------------------------------------

  /** Aplica dano com flash de impacto. Retorna true se destruído. */
  takeDamage(amount) {
    if (!this.active) return false;
    this.hp -= amount;
    if (this.hp <= 0) return true;

    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(60, () => {
      if (this.active) this.sprite.clearTint();
    });
    return false;
  }

  /** Devolve ao pool (sem explosão — isso é responsabilidade da cena). */
  deactivate() {
    if (!this.active) return;
    this.active = false;
    this.burstLeft = 0;
    this.state = 'idle';
    this.sprite.body.enable = false;
    this.sprite.setActive(false).setVisible(false).setPosition(-200, -200);
    if (this.rotor) this.rotor.setActive(false).setVisible(false).setPosition(-200, -200);
    if (this.barrel) this.barrel.setActive(false).setVisible(false).setPosition(-200, -200);
    this.hideTelegraph();
  }
}
