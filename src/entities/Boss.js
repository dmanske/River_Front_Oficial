// ============================================================
// Boss — chefe spawnado pela GameScene no lugar da ponte comum
// a cada `boss.everyNSectors` setores.
//
// Cada encontro usa a próxima VARIANTE de GAME_CONFIG.boss.variants
// (nome, cor do casco e perfil de ataque próprios), então o segundo
// chefe não é o primeiro com mais vida.
//
// Entra pelo topo, trava em `holdY` e luta em 3 fases por
// fração de vida (ver GAME_CONFIG.boss):
//   FASE 1 — ESCOLTAS: duas torres laterais disparam tiros
//     mirados (mesmo padrão do WARSHIP).
//   FASE 2 — ENXAME DE MÍSSEIS: salvas de mísseis teleguiados
//     (mesmo projétil homing do tipo MISSILE), torres mais lentas.
//   FASE 3 — NÚCLEO EXPOSTO: núcleo visível e mais vulnerável,
//     cortina de tiros em leque para desviar.
// O dano é aplicado via CollisionSystem (playerProjectiles ×
// bossGroup) chamando takeDamage(); a morte dispara uma
// sequência de explosões e delega a conclusão do setor para
// GameScene.onBossDefeated().
// ============================================================

import { GAME_CONFIG } from '../config.js';
import themeManager from '../systems/ThemeManager.js';

export default class Boss {
  constructor(scene) {
    this.scene = scene;
    this.cfg = GAME_CONFIG.boss;
    this.active = false;
    this.state = 'idle'; // 'entering' | 'fighting' | 'dying'
    this.phase = 1;
    this.hp = 0;
    this.maxHp = 0;
    this.driftDir = 1;

    this.sprite = scene.physics.add.image(-300, -300, 'boss-hull')
      .setDepth(10)
      .setActive(false)
      .setVisible(false);
    this.sprite.bossRef = this;
    this.sprite.body.enable = false;
    scene.bossGroup.add(this.sprite);

    // Núcleo (fase 3): some/aparece sobre o casco, pulsa suavemente
    this.core = scene.add.image(-300, -300, 'boss-core')
      .setDepth(11).setActive(false).setVisible(false);
    // O núcleo é o ponto fraco: no neon ele pulsa com halo próprio,
    // deixando óbvio onde atirar na fase 3.
    themeManager.applyGlow(this.core, 0xff5252, 2.4, 0);

    this.nextFireAt = 0;
    this.nextFireAtB = 0;
    this.nextSalvoAt = 0;
    this.missilesLeft = 0;
    this.nextMissileShotAt = 0;
    this.nextFanAt = 0;
  }

  /**
   * Ativa o chefe no topo da tela, acima do canal.
   * `encounter` é o número do encontro (1º, 2º, 3º…) e escolhe a variante.
   */
  activate(x, y, encounter = 1) {
    const variants = this.cfg.variants;
    this.variant = variants[(Math.max(1, encounter) - 1) % variants.length];

    const hpMult = this.scene.difficulty ? this.scene.difficulty.getHpMult() : 1;
    this.maxHp = Math.round(this.cfg.hp * hpMult * this.variant.hpMult);
    this.hp = this.maxHp;
    this.phase = 1;
    this.active = true;
    this.state = 'entering';
    this.driftDir = Math.random() < 0.5 ? -1 : 1;

    this.sprite
      .setPosition(x, y)
      .setActive(true)
      .setVisible(true)
      .setAlpha(1)
      .setTint(this.variant.tint);
    this.sprite.body.enable = true;
    this.sprite.body.setSize(this.cfg.bodySize.w, this.cfg.bodySize.h);
    this.sprite.body.reset(x, y);
    this.sprite.body.setImmovable(true);

    this.core.setPosition(x, y).setActive(true).setVisible(false).setAlpha(0);

    this.nextFireAt = 0;
    this.nextFireAtB = 0;
    this.nextSalvoAt = 0;
    this.missilesLeft = 0;
    this.nextFanAt = 0;

    this.scene.hud.showBossBar(this.variant.name);
    this.scene.hud.announce(`CHEFE: ${this.variant.name}`, '#ff5252', 1800);
    return this;
  }

  /** Cadência das torres já com o perfil da variante. */
  get fireRateMs() {
    return this.cfg.fireRateMs * this.variant.fireRateMult;
  }

  /** Atualização por frame, chamada pela GameScene enquanto `active`. */
  update(dt, time, scrollSpeed) {
    if (!this.active) return;
    const s = this.sprite;

    if (this.state === 'entering') {
      s.y += Math.min(scrollSpeed, this.cfg.enterSpeed) * dt;
      if (s.y >= this.cfg.holdY) {
        s.y = this.cfg.holdY;
        this.state = 'fighting';
        this.nextFireAt = time + 900;
        this.nextFireAtB = time + 900 + this.fireRateMs / 2;
        this.nextSalvoAt = time + this.cfg.missileCooldownMs;
        this.nextFanAt = time + this.cfg.fanCooldownMs;
      }
    } else if (this.state === 'fighting') {
      const bounds = this.scene.level.getRiverBoundsAt(s.y);
      const half = this.cfg.bodySize.w / 2 - 14;
      s.x += this.driftDir * this.cfg.driftSpeed * this.variant.driftMult * dt;
      if (s.x < bounds.left + half) { s.x = bounds.left + half; this.driftDir = 1; }
      if (s.x > bounds.right - half) { s.x = bounds.right - half; this.driftDir = -1; }

      this.updatePhaseAttacks(time);
      if (this.phase === 3) {
        this.core.setAlpha(0.7 + Math.sin(time / 160) * 0.3);
      }
    }

    this.core.setPosition(s.x, s.y);
  }

  /** Decide a fase pela fração de vida e roteia os ataques. */
  updatePhaseAttacks(time) {
    const frac = this.hp / this.maxHp;
    const newPhase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    if (newPhase !== this.phase) this.enterPhase(newPhase);

    if (this.phase === 1) this.updatePhase1(time);
    else if (this.phase === 2) this.updatePhase2(time);
    else this.updatePhase3(time);
  }

  enterPhase(n) {
    this.phase = n;
    if (n === 2) {
      this.scene.hud.announce('MÍSSEIS ARMADOS', '#ff5252', 1300);
    } else if (n === 3) {
      this.scene.hud.announce('NÚCLEO EXPOSTO', '#ff5252', 1300);
      this.core.setVisible(true);
      this.sprite.setTint(0xffc8c8);  // núcleo exposto: casco esquenta
    }
  }

  /** FASE 1 — torres laterais, tiro mirado escalonado (como o WARSHIP). */
  updatePhase1(time) {
    const cfg = this.cfg;
    if (time >= this.nextFireAt) {
      this.nextFireAt = time + this.fireRateMs;
      this.fireAimedFrom(-cfg.gunOffset, time);
    }
    if (time >= this.nextFireAtB) {
      this.nextFireAtB = time + this.fireRateMs;
      this.fireAimedFrom(cfg.gunOffset, time);
    }
  }

  /** FASE 2 — mísseis teleguiados em salvas; torres mais lentas. */
  updatePhase2(time) {
    const cfg = this.cfg;
    if (time >= this.nextFireAt) {
      this.nextFireAt = time + this.fireRateMs * 1.6;
      this.fireAimedFrom(this.driftDir >= 0 ? -cfg.gunOffset : cfg.gunOffset, time);
    }

    if (this.missilesLeft > 0) {
      if (time >= this.nextMissileShotAt) {
        this.missilesLeft -= 1;
        this.nextMissileShotAt = time + cfg.missileGapMs;
        this.fireMissile();
      }
    } else if (time >= this.nextSalvoAt) {
      this.missilesLeft = cfg.missileSalvoCount + this.variant.missileSalvoBonus;
      this.nextMissileShotAt = time;
      this.nextSalvoAt = time + cfg.missileCooldownMs;
    }
  }

  /** FASE 3 — núcleo exposto: torres rápidas + leque de tiros para desviar. */
  updatePhase3(time) {
    const cfg = this.cfg;
    if (time >= this.nextFireAt) {
      this.nextFireAt = time + this.fireRateMs * 0.8;
      this.fireAimedFrom(-cfg.gunOffset, time);
    }
    if (time >= this.nextFireAtB) {
      this.nextFireAtB = time + this.fireRateMs * 0.8;
      this.fireAimedFrom(cfg.gunOffset, time);
    }
    if (time >= this.nextFanAt) {
      this.nextFanAt = time + cfg.fanCooldownMs;
      this.fireFan();
    }
  }

  /** Tiro mirado a partir de um canhão lateral (offsetX relativo ao casco). */
  fireAimedFrom(offsetX, time) {
    const player = this.scene.player;
    if (!player || !player.alive) return;

    const cfg = this.cfg;
    const spread = this.scene.difficulty ? this.scene.difficulty.getAimSpread() : 0.12;
    const speedMult = this.scene.difficulty ? this.scene.difficulty.getEnemySpeedMult() : 1;
    const dmgMult = this.scene.difficulty ? this.scene.difficulty.getDamageMult() : 1;

    const x = this.sprite.x + offsetX;
    const y = this.sprite.y + 14;
    const ang = Math.atan2(player.y - y, player.x - x) + Phaser.Math.FloatBetween(-spread, spread);
    const speed = cfg.projectileSpeed * speedMult;

    this.scene.fireEnemyProjectile(
      x, y, Math.cos(ang) * speed, Math.sin(ang) * speed,
      Math.round(cfg.projectileDamage * dmgMult),
    );
    this.scene.audio.playSfx('sfx-enemy-shot');
  }

  /** Míssil teleguiado disparado do centro do casco. */
  fireMissile() {
    const player = this.scene.player;
    if (!player || !player.alive) return;

    const cfg = this.cfg;
    const dmgMult = this.scene.difficulty ? this.scene.difficulty.getDamageMult() : 1;
    const x = this.sprite.x;
    const y = this.sprite.y + 10;
    const ang = Math.atan2(player.y - y, player.x - x);

    this.scene.fireEnemyProjectile(
      x, y, Math.cos(ang) * cfg.missileSpeed, Math.sin(ang) * cfg.missileSpeed,
      Math.round(cfg.missileDamage * dmgMult),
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

  /** Leque de tiros não-teleguiados para desviar (fase 3). */
  fireFan() {
    const cfg = this.cfg;
    const dmgMult = this.scene.difficulty ? this.scene.difficulty.getDamageMult() : 1;
    const speedMult = this.scene.difficulty ? this.scene.difficulty.getEnemySpeedMult() : 1;
    const speed = cfg.projectileSpeed * 0.85 * speedMult;
    const x = this.sprite.x;
    const y = this.sprite.y + 20;
    const base = Math.PI / 2; // para baixo
    const n = cfg.fanShotCount + this.variant.fanShotBonus;

    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const ang = base - cfg.fanSpreadRad / 2 + cfg.fanSpreadRad * t;
      this.scene.fireEnemyProjectile(
        x, y, Math.cos(ang) * speed, Math.sin(ang) * speed,
        Math.round(cfg.projectileDamage * dmgMult),
      );
    }
    this.scene.audio.playSfx('sfx-enemy-shot');
  }

  /** Aplica dano. Retorna true quando o chefe é finalmente destruído. */
  takeDamage(amount) {
    if (!this.active || this.state !== 'fighting') return false;

    const mult = this.phase === 3 ? this.cfg.coreDamageMult : 1;
    this.hp -= amount * mult;
    this.scene.hud.updateBossBar(Math.max(0, this.hp / this.maxHp));

    // O flash volta para a cor da variante (ou para o tom da fase 3)
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(60, () => {
      if (!this.active || this.state !== 'fighting') return;
      this.sprite.setTint(this.phase === 3 ? 0xffc8c8 : this.variant.tint);
    });

    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
      return true;
    }
    return false;
  }

  /** Sequência de morte: várias explosões, depois delega à GameScene. */
  die() {
    this.state = 'dying';
    this.sprite.body.enable = false;
    const x = this.sprite.x;
    const y = this.sprite.y;
    this.scene.hud.hideBossBar();

    this.scene.time.addEvent({
      delay: 180,
      repeat: 5,
      callback: () => {
        this.scene.explode(
          x + Phaser.Math.Between(-56, 56),
          y + Phaser.Math.Between(-32, 32),
          1.4,
        );
        this.scene.audio.playSfx('sfx-explosion');
      },
    });

    this.scene.time.delayedCall(1200, () => {
      this.scene.explode(x, y, 3);
      this.scene.audio.playSfx('sfx-explosion-big');
      this.deactivate();
      this.scene.onBossDefeated(x, y);
    });
  }

  /** Devolve o chefe ao estado inativo (fica pronto para o próximo encontro). */
  deactivate() {
    this.active = false;
    this.state = 'idle';
    this.sprite.setActive(false).setVisible(false).setPosition(-300, -300);
    this.core.setActive(false).setVisible(false).setPosition(-300, -300);
  }
}
