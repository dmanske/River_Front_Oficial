// ============================================================
// GameScene — a partida. Conecta mundo (LevelGenerator), jogador,
// inimigos, projéteis, power-ups, ponte, HUD, dificuldade e
// entrada (teclado + touch). Todas as regras de pontuação, dano,
// combustível e progressão de setor vivem aqui.
//
// Reinício: sempre via scene.start('Game'). Como a cena inteira
// é recriada, nada se acumula entre partidas (sem listeners ou
// inimigos duplicados).
// ============================================================

import { GAME_CONFIG, BIOMES, biomeForSector } from '../config.js';
import saveManager from '../systems/SaveManager.js';
import audioManager from '../systems/AudioManager.js';
import themeManager from '../systems/ThemeManager.js';
import viewport from '../systems/Viewport.js';
import LevelGenerator from '../systems/LevelGenerator.js';
import DifficultyManager from '../systems/DifficultyManager.js';
import EnemySpawner from '../systems/EnemySpawner.js';
import CollisionSystem from '../systems/CollisionSystem.js';
import Player from '../entities/Player.js';
import Enemy from '../entities/Enemy.js';
import Projectile from '../entities/Projectile.js';
import PowerUp, { POWERUP_TYPES } from '../entities/PowerUp.js';
import Bridge from '../entities/Bridge.js';
import Boss from '../entities/Boss.js';
import HUD from '../ui/HUD.js';
import MobileControls from '../ui/MobileControls.js';
import ScreenEffects from '../ui/ScreenEffects.js';

const MAX_ENEMIES_PER_TYPE = 8;

// Melhorias no estado zero. Fica fora do create porque applyPlayerState
// precisa RESETAR as melhorias ao trocar de jogador: sem uma base limpa,
// o jogador 2 herdaria os multiplicadores do jogador 1.
const BASE_MODS = {
  damageMult: 1,
  fuelMaxMult: 1,
  drainMult: 1,
  hpBonus: 0,
  fireRateMult: 1,
  projSpeedMult: 1,
  luckMult: 1,
};

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    // Retomar uma partida salva: o estado é aplicado no fim do create
    this.resumeState = (data && data.resume && saveManager.run) ? saveManager.run : null;

    // Dois jogadores alternados: cada um tem aviões, pontuação e
    // melhorias próprios, e a vez passa quando o atual perde um avião.
    this.twoPlayers = this.resumeState
      ? !!this.resumeState.twoPlayers
      : !!(data && data.twoPlayers);

    this.difficultyKey = (this.resumeState && this.resumeState.difficulty)
      || (data && data.difficulty)
      || saveManager.data.difficulty
      || GAME_CONFIG.defaultDifficulty;
  }

  // ==========================================================
  // Criação
  // ==========================================================
  create() {
    this.audio = audioManager;
    audioManager.init(this);
    themeManager.applyToCamera(this.cameras.main);

    // ---------- Estado da partida ----------
    this.state = 'playing'; // 'playing' | 'dying'
    this.score = 0;
    this.sector = 1;
    this.kills = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.fuelCollected = 0;
    this.bridgesDestroyed = 0;
    this.bossesDefeated = 0;
    this.deaths = 0;
    this.scrollSpeed = GAME_CONFIG.scroll.cruiseSpeed;
    this.fuelEmptySince = null;
    this.lowFuelWarned = false;
    this.fuelBeepAccum = 0;   // degrau do bipe grave de reabastecimento
    this.startTime = this.time.now;
    this.nextFireAt = 0;
    this.emitterCount = 0;
    this.bombKeyWasDown = false;

    // ---------- Combo de abates ----------
    this.combo = { chain: 0, expiresAt: 0, max: 1 };

    // ---------- Melhorias da partida (UpgradeScene) ----------
    // Multiplicadores aplicados em arma, combustível, vida e drops
    this.mods = { ...BASE_MODS };
    this.upgradeStacks = {};

    // ---------- Objetivo de missão do setor ----------
    this.objectivesCompleted = 0;
    this.mission = this.buildMission(this.sector);

    // ---------- Mundo e dificuldade ----------
    // O bioma acompanha o setor (ver biomeForSector em config.js)
    this.level = new LevelGenerator(this, biomeForSector(this.sector));
    this.difficulty = new DifficultyManager(this.difficultyKey);

    // ---------- Ponte ----------
    this.bridge = null;
    this.bridgeCompleted = false;
    this.bridgeDistance = GAME_CONFIG.bridge.firstSectorDist;
    this.bridgeGroup = this.physics.add.group();

    // ---------- Chefe (substitui a ponte a cada N setores) ----------
    this.boss = null;
    this.bossGroup = this.physics.add.group();

    // ---------- Grupos físicos estáveis (overlaps registrados 1×) ----------
    this.enemyGroup = this.physics.add.group();

    // ---------- Pools ----------
    this.playerProjectiles = this.physics.add.group({
      classType: Projectile,
      maxSize: GAME_CONFIG.weapon.maxPlayerProjectiles,
      runChildUpdate: false,
    });
    this.enemyProjectiles = this.physics.add.group({
      classType: Projectile,
      maxSize: GAME_CONFIG.enemyProjectiles.maxActive,
      runChildUpdate: false,
    });
    this.powerUps = this.physics.add.group({
      classType: PowerUp,
      maxSize: 8,
      runChildUpdate: false,
    });

    // ---------- Inimigos (wrappers com pool por tipo) ----------
    this.enemies = [];
    this.enemyPool = { BOAT: [], HELI: [], JET: [], BALLOON: [], TURRET: [], MISSILE: [], WARSHIP: [] };

    // ---------- Jogador ----------
    this.player = new Player(this, viewport.cx, GAME_CONFIG.player.y);
    this.player.invulnerableUntil = this.time.now + 2000; // graça de spawn

    // ---------- Interface e sistemas ----------
    this.hud = new HUD(this);
    this.spawner = new EnemySpawner(this);
    this.collisionSystem = new CollisionSystem(this);

    // ---------- Entrada unificada ----------
    this.inputState = {
      left: false, right: false, up: false, down: false,
      firing: false, bombPressed: false,
      joyX: 0, joyY: 0, touchFiring: false,
    };
    this.setupKeyboard();
    this.mobileControls = new MobileControls(this, this.inputState);

    // ---------- Camada de tela do tema ----------
    // Criada depois da HUD para os efeitos ficarem entre o mundo e a
    // interface. No tema retrô não gera objeto nenhum (tema limpo).
    this.screenFx = new ScreenEffects(this);

    // ---------- Combustível garantido ----------
    this.nextFuelDist = GAME_CONFIG.fuel.firstDepotMaxDist;

    // ---------- Tutorial (apenas na primeira partida) ----------
    this.tutorial = { active: false, index: 0, timer: null };
    if (!saveManager.data.tutorialDone) this.startTutorial();

    // ---------- Vidas (como no original: 3 aviões + 1 a cada 10.000 pts) ----------
    this.lives = GAME_CONFIG.player.startLives;
    this.nextExtraLifeScore = GAME_CONFIG.player.extraLifeEvery;

    // Turnos. Com um jogador existe um slot só e nada nunca troca.
    this.currentSlot = 0;
    this.playerSlots = this.twoPlayers
      ? [null, this.freshPlayerState()]   // slot 0 é o jogador em cena
      : [null];

    // ---------- Pontos por sobrevivência ----------
    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (this.state === 'playing') this.addScore(GAME_CONFIG.score.survivalPerSec);
      },
    });

    // ---------- Partida retomada ----------
    // Aplicado por último: sobrescreve o estado recém-criado
    this.priorPlayTimeMs = 0;
    if (this.resumeState) {
      this.applyRunState(this.resumeState);
    } else {
      saveManager.clearRun(); // nova partida invalida o save anterior
      this.hud.announce('SETOR 1', '#00e5ff', 1200);
      this.hud.announce(this.level.biome.label.toUpperCase(), '#9fb3c8', 1400);
      this.hud.announce(this.mission.text, '#9fb3c8', 1600);
    }

    // ---------- Pausa automática ao perder o foco ----------
    // Sem isto, trocar de aba ou dar alt-tab deixava o avião voando
    // sozinho — você voltava morto. Os listeners são do jogo (globais,
    // sobrevivem à cena), então precisam ser removidos no shutdown ou
    // se acumulariam a cada reinício de partida.
    this.autoPause = () => {
      if (this.state === 'playing' && this.scene.isActive()) this.pauseGame();
    };
    this.game.events.on('blur', this.autoPause);
    this.game.events.on('hidden', this.autoPause);

    this.events.once('shutdown', () => {
      audioManager.stopAll();
      this.game.events.off('blur', this.autoPause);
      this.game.events.off('hidden', this.autoPause);
    });
  }

  /** Soma pontos e concede um avião extra a cada marco de pontuação. */
  addScore(amount) {
    this.score += amount;
    while (this.score >= this.nextExtraLifeScore) {
      this.nextExtraLifeScore += GAME_CONFIG.player.extraLifeEvery;
      this.lives += 1; // avião extra de verdade, como no original
      this.audio.playSectorBonus();
      this.hud.announce('AVIÃO EXTRA!', '#ffd54f', 1800);
      if (this.player.alive) {
        this.hud.popup(this.player.x, this.player.y - 40, '+1 AVIÃO', '#ffd54f');
      }
    }
  }

  /** Motor mais agudo/alto ao acelerar, mais grave/baixo ao desacelerar; some ao morrer. */
  updateEngineSound() {
    const CFG = GAME_CONFIG.scroll;
    const frac = Phaser.Math.Clamp((this.scrollSpeed - CFG.minSpeed) / (CFG.maxSpeed - CFG.minSpeed), 0, 1);
    const alive = this.player.alive && this.state === 'playing';
    if (alive) {
      audioManager.updateEngineSpeed(frac);
    } else {
      audioManager.stopEngine();
    }
  }

  setupKeyboard() {
    const K = Phaser.Input.Keyboard.KeyCodes;
    const kb = this.input.keyboard;
    this.keys = {
      left: [kb.addKey(K.A), kb.addKey(K.LEFT)],
      right: [kb.addKey(K.D), kb.addKey(K.RIGHT)],
      up: [kb.addKey(K.W), kb.addKey(K.UP)],
      down: [kb.addKey(K.S), kb.addKey(K.DOWN)],
      fire: [kb.addKey(K.SPACE)],
      bomb: [kb.addKey(K.SHIFT)],
    };
    // Eventos de cena: removidos automaticamente no shutdown
    kb.on('keydown-ESC', () => this.pauseGame());
    kb.on('keydown-P', () => this.pauseGame());
    kb.on('keydown-ENTER', () => this.skipTutorial());
    kb.on('keydown-M', () => {
      const muted = audioManager.toggleMute();
      this.hud.announce(muted ? 'SOM DESLIGADO' : 'SOM LIGADO', '#9fb3c8', 700);
    });
    // Tela cheia também durante a partida (o navegador exige gesto do usuário)
    kb.on('keydown-F', () => {
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
    });
  }

  // ==========================================================
  // Loop principal
  // ==========================================================
  update(time, delta) {
    const dt = Math.min(delta / 1000, 0.05); // protege contra saltos de frame
    const CFG = GAME_CONFIG;

    this.pollInput();
    this.difficulty.setSceneTime(time - this.startTime);

    // ---------- Velocidade de rolagem (acelera/desacelera suave) ----------
    let target = CFG.scroll.cruiseSpeed;
    if (this.inputState.up) target = CFG.scroll.maxSpeed;
    else if (this.inputState.down) target = CFG.scroll.minSpeed;
    if (this.state !== 'playing') target = CFG.scroll.minSpeed * 0.5;

    const accel = CFG.scroll.accel * dt;
    this.scrollSpeed += Phaser.Math.Clamp(target - this.scrollSpeed, -accel, accel);
    this.updateEngineSound();

    // ---------- Mundo ----------
    this.level.update(dt, this.scrollSpeed);

    // ---------- Jogador ----------
    this.player.update(dt, this.inputState);
    this.player.recoverRecoil(dt); // recuo visual da arma volta ao normal sozinho

    if (this.state === 'playing') {
      this.updateFuel(dt, time);
      this.checkBankCollision();
      this.updateWeapon(time);
      this.updateBomb();
      this.spawner.update(time);
      this.updateBridge(dt);
      this.maybeSpawnFuel();

      if (this.boss) {
        this.boss.update(dt, time, this.scrollSpeed);
        if (!this.boss.active) this.boss = null;
      }
    }

    // ---------- Combo: a cadeia expira fora da janela ----------
    if (this.combo.chain > 0 && time > this.combo.expiresAt) this.resetCombo();

    // ---------- Entidades ----------
    for (const enemy of this.enemies) {
      if (enemy.active) enemy.update(dt, time, this.scrollSpeed);
    }

    this.playerProjectiles.getChildren().forEach((p) => p.checkOutOfBounds(viewport.W, viewport.H));
    this.enemyProjectiles.getChildren().forEach((p) => {
      p.checkOutOfBounds(viewport.W, viewport.H);
      if (p.active && p.homing) this.steerHomingMissile(p, dt, time);
    });
    this.updatePowerUps(dt, time);

    // ---------- HUD ----------
    this.hud.update({
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      fuel: this.player.fuel,
      maxFuel: this.player.maxFuel,
      score: Math.floor(this.score),
      sector: this.sector,
      bombs: this.player.bombs,
      doubleShotFraction: this.player.hasDoubleShot(time)
        ? (this.player.doubleShotUntil - time) / CFG.weapon.doubleShotMs
        : 0,
      lowFuel: this.player.alive && this.player.fuel <= CFG.fuel.lowFuelWarnAt,
      mission: this.missionDisplay(),
      biome: this.level.biome.label,
      lives: this.lives,
      oneHitKill: this.difficulty.oneHitKill,
      turnLabel: this.twoPlayers ? this.currentPlayerLabel : '',
      rival: this.twoPlayers ? this.rivalSummary() : null,
      time,
    });
  }

  /** Lê o teclado e combina com o estado vindo dos controles touch. */
  pollInput() {
    const s = this.inputState;
    const k = this.keys;
    const down = (list) => list.some((key) => key.isDown);

    s.left = down(k.left) || s.joyX < -0.35;
    s.right = down(k.right) || s.joyX > 0.35;
    s.up = down(k.up) || s.joyY < -0.5;
    s.down = down(k.down) || s.joyY > 0.5;
    s.firing = down(k.fire) || s.touchFiring;

    // Bomba por teclado: dispara uma vez por apertada (edge)
    const bombDown = down(k.bomb);
    if (bombDown && !this.bombKeyWasDown) s.bombPressed = true;
    this.bombKeyWasDown = bombDown;
  }

  // ==========================================================
  // Combustível
  // ==========================================================
  updateFuel(dt, time) {
    const CFG = GAME_CONFIG;
    const f = CFG.fuel;

    // Consumo proporcional à velocidade (acelerar gasta mais)
    const frac = (this.scrollSpeed - CFG.scroll.minSpeed)
      / (CFG.scroll.maxSpeed - CFG.scroll.minSpeed);
    const drain = Phaser.Math.Linear(f.drainMin, f.drainMax, frac)
      * this.difficulty.getFuelDrainMult()
      * this.mods.drainMult; // melhoria de consumo
    this.player.fuel = Math.max(0, this.player.fuel - drain * dt);

    // Reabastecimento contínuo enquanto sobrevoa o galão (igual ao River Raid do Atari)
    if (this.isOverFuelThisFrame) {
      this.isOverFuelThisFrame = false;
      const speedFrac = Phaser.Math.Clamp((this.scrollSpeed - CFG.scroll.minSpeed) / (CFG.scroll.maxSpeed - CFG.scroll.minSpeed), 0, 1);
      // Taxa proporcional ao tanque: devagar enche tudo, acelerado quase nada
      const refuelRate = this.player.maxFuel
        * Phaser.Math.Linear(f.refuelTankPerSecSlow, f.refuelTankPerSecFast, speedFrac);

      const gained = this.player.addFuel(refuelRate * dt);
      this.fuelCollected += gained;

      // Bipes no padrão do original: graves acompanhando o ponteiro
      // subir, agudos repetindo quando o tanque enche.
      // O limiar é o tanque INTEIRO (não 95%), senão os últimos por cento
      // enchiam em silêncio e o aviso de "cheio" vinha antes da hora.
      const isFull = this.player.fuel >= this.player.maxFuel - 0.01;
      this.fuelBeepAccum = this.audio.updateFuelBeeps(
        isFull ? 'full' : 'filling',
        time,
        this.fuelBeepAccum + gained / this.player.maxFuel,
      );
    } else {
      this.fuelBeepAccum = this.audio.updateFuelBeeps('off', time);
    }

    if (this.player.fuel <= 0) {
      if (this.fuelEmptySince === null) {
        this.fuelEmptySince = time;
        this.hud.announce('SEM COMBUSTÍVEL!', '#ff5252', 1500);
        this.audio.playSfx('sfx-fuel-alert');
      } else if (time - this.fuelEmptySince >= CFG.player.fuelEmptyCrashMs) {
        this.player.crash();
        this.onPlayerDeath();
      }
      return;
    }

    this.fuelEmptySince = null;
    if (!this.lowFuelWarned && this.player.fuel <= f.lowFuelWarnAt) {
      this.lowFuelWarned = true;
      this.audio.startFuelWarning();
    } else if (this.player.fuel > f.lowFuelWarnAt + 10) {
      this.lowFuelWarned = false;
      this.audio.stopFuelWarning();
    }
  }

  /** Depósitos de combustível garantidos por distância percorrida. */
  maybeSpawnFuel() {
    if (this.level.distance < this.nextFuelDist) return;
    const f = GAME_CONFIG.fuel;
    this.nextFuelDist = this.level.distance
      + f.depotMaxSpacing * Phaser.Math.FloatBetween(0.8, 1.1);
    this.spawnPowerUp(this.level.randomXInRiver(40, 60), -30, 'FUEL');
  }

  // ==========================================================
  // Colisão com as margens (analítica)
  // ==========================================================
  // Margem é uma "parede macia": a aeronave nunca entra na terra;
  // raspar nela causa dano (uma vez por janela de invulnerabilidade)
  // e devolve o avião para dentro do canal.
  checkBankCollision() {
    if (!this.player.alive) return;
    const b = this.level.getRiverBoundsAt(this.player.y);
    const half = GAME_CONFIG.player.bodySize.w / 2;
    const margin = GAME_CONFIG.river.margin;
    const minX = b.left + margin + half;
    const maxX = b.right - margin - half;

    let hitBank = false;
    if (this.player.x < minX) {
      this.player.sprite.x = minX;
      this.player.vx = Math.abs(this.player.vx) * 0.3; // recuo para dentro do rio
      hitBank = true;
    } else if (this.player.x > maxX) {
      this.player.sprite.x = maxX;
      this.player.vx = -Math.abs(this.player.vx) * 0.3;
      hitBank = true;
    }

    // Ilha central: é terra no meio do rio. Raspar nela custa igual à
    // margem, e o avião é empurrado para o canal mais próximo — ou
    // seja, atravessar a ilha nunca é atalho.
    if (!hitBank && b.island) {
      const islandMinX = b.island.left - margin - half;  // limite do canal esquerdo
      const islandMaxX = b.island.right + margin + half; // limite do canal direito
      if (this.player.x > islandMinX && this.player.x < islandMaxX) {
        const toLeft = this.player.x - islandMinX;
        const toRight = islandMaxX - this.player.x;
        if (toLeft <= toRight) {
          this.player.sprite.x = Math.max(minX, islandMinX);
          this.player.vx = -Math.abs(this.player.vx) * 0.3;
        } else {
          this.player.sprite.x = Math.min(maxX, islandMaxX);
          this.player.vx = Math.abs(this.player.vx) * 0.3;
        }
        hitBank = true;
      }
    }

    if (hitBank) this.damagePlayer(GAME_CONFIG.player.bankCrashDamage);
  }

  // ==========================================================
  // Arma e bomba
  // ==========================================================
  updateWeapon(time) {
    const autoFire = saveManager.data.settings.autoFire;
    if (!this.inputState.firing && !autoFire) return;
    if (!this.player.alive || time < this.nextFireAt) return;

    const w = GAME_CONFIG.weapon;
    // Melhorias: cadência maior = intervalo menor
    this.nextFireAt = time + w.fireRateMs * this.mods.fireRateMult;

    const double = this.player.hasDoubleShot(time);
    const offsets = double ? [-w.doubleShotSpread, w.doubleShotSpread] : [0];
    const damage = Math.round(w.damage * this.mods.damageMult);
    const speed = w.projectileSpeed * this.mods.projSpeedMult;

    for (const off of offsets) {
      const proj = this.playerProjectiles.get();
      if (!proj) break; // pool cheio: tiros são descartados
      proj.fire(this.player.x + off, this.player.y - 20, 0, -speed, damage, true);
      this.shotsFired += 1;
    }

    this.player.applyRecoil(); // recuo visual (recupera no update)
    this.audio.playSfx('sfx-shot');
  }

  updateBomb() {
    if (!this.inputState.bombPressed) return;
    this.inputState.bombPressed = false; // consumido sempre (teclado ou touch)
    if (!this.player.alive || !this.player.useBomb()) return;

    this.cameras.main.flash(GAME_CONFIG.bomb.flashMs, 255, 255, 200);
    if (!saveManager.data.settings.reduceShake) this.cameras.main.shake(200, 0.01);

    for (const enemy of this.enemies) {
      if (enemy.active) this.hitEnemy(enemy, GAME_CONFIG.bomb.damage);
    }
    if (this.boss && this.boss.active) this.boss.takeDamage(GAME_CONFIG.bomb.damage);
    this.enemyProjectiles.getChildren().forEach((p) => p.deactivate());
    this.audio.playSfx('sfx-explosion-big');
  }

  // ==========================================================
  // Inimigos: spawn, dano e morte
  // ==========================================================
  spawnEnemy(type, x, y, opts = {}) {
    let enemy = this.enemyPool[type].find((e) => !e.active);
    if (!enemy) {
      if (this.enemyPool[type].length >= MAX_ENEMIES_PER_TYPE) return null;
      enemy = new Enemy(this, type);
      this.enemyGroup.add(enemy.sprite);
      this.enemyPool[type].push(enemy);
      this.enemies.push(enemy);
    }
    return enemy.activate(x, y, opts);
  }

  fireEnemyProjectile(x, y, vx, vy, damage, opts = {}) {
    const proj = this.enemyProjectiles.get();
    if (!proj) return;
    proj.fire(x, y, vx, vy, damage, false, opts);
  }

  /** Míssil teleguiado: gira em direção ao jogador com taxa
   *  limitada e expira após o tempo de vida configurado. */
  steerHomingMissile(p, dt, time) {
    if (time > p.expireAt) { p.deactivate(); return; }

    const player = this.player;
    if (player && player.alive) {
      const current = Math.atan2(p.body.velocity.y, p.body.velocity.x);
      const wanted = Math.atan2(player.y - p.y, player.x - p.x);
      const diff = Phaser.Math.Angle.Wrap(wanted - current);
      const maxTurn = p.turnRate * dt;
      const ang = current + Phaser.Math.Clamp(diff, -maxTurn, maxTurn);
      p.setVelocity(Math.cos(ang) * p.homingSpeed, Math.sin(ang) * p.homingSpeed);
    }
    p.rotation = Math.atan2(p.body.velocity.y, p.body.velocity.x) + Math.PI / 2;
  }

  /** Dano em inimigo (projétil ou bomba). Morte gera pontos e drops. */
  hitEnemy(enemy, amount) {
    if (!enemy.active) return;
    if (!enemy.takeDamage(amount)) return;

    const x = enemy.sprite.x;
    const y = enemy.sprite.y;
    enemy.deactivate();

    // ---------- Combo: abate dentro da janela estende a cadeia ----------
    this.combo.chain += 1;
    this.combo.expiresAt = this.time.now + GAME_CONFIG.combo.windowMs;
    const mult = Math.min(1 + this.combo.chain, GAME_CONFIG.combo.maxMult);
    if (mult > this.combo.max) this.combo.max = mult;
    this.hud.setCombo(mult);
    this.onComboReached(mult);

    const points = enemy.cfg.score * mult;
    this.explode(x, y, enemy.type === 'WARSHIP' ? 1.6 : 1);
    this.addScore(points);
    this.kills += 1;
    this.hud.popup(x, y, `+${points}${mult > 1 ? ` ×${mult}` : ''}`, '#ffd54f');
    this.audio.playSfx('sfx-explosion');
    this.maybeDropPowerUp(x, y, enemy.cfg.dropChance);

    // ---------- Objetivo de abates ----------
    if (this.mission.type === 'kills' && !this.mission.done) {
      this.mission.progress += 1;
      if (this.mission.progress >= this.mission.target) this.completeMission();
    }
  }

  /** Zera a cadeia de combo (dano recebido ou janela expirada). */
  resetCombo() {
    this.combo.chain = 0;
    this.hud.setCombo(0);
  }

  // ==========================================================
  // Callbacks do CollisionSystem
  // ==========================================================
  onPlayerProjectileHitsEnemy(proj, enemy) {
    proj.deactivate();
    this.shotsHit += 1;
    this.hitEnemy(enemy, proj.damage);
  }

  onPlayerProjectileHitsRock(proj, rock) {
    proj.deactivate();
    this.shotsHit += 1;
    rock.hp -= proj.damage;
    rock.setTintFill(0xffffff);
    // Restaura a cor do bioma: clearTint() sozinho apagaria o rockTint
    const rockTint = this.level.biome.rockTint;
    this.time.delayedCall(50, () => { if (rock.active) rock.setTint(rockTint); });

    if (rock.hp <= 0) {
      const x = rock.x;
      const y = rock.y;
      this.level.rocks.killAndHide(rock);
      rock.body.enable = false;
      this.explode(x, y, 0.7);
      this.addScore(GAME_CONFIG.river.rockScore);
      this.hud.popup(x, y, `+${GAME_CONFIG.river.rockScore}`, '#9fb3c8');
      this.audio.playSfx('sfx-explosion');
    }
  }

  onPlayerProjectileHitsBridge(proj, module) {
    proj.deactivate();
    this.shotsHit += 1;
    if (this.bridge) this.bridge.damageModule(module, proj.damage);
  }

  onPlayerProjectileHitsBoss(proj, boss) {
    proj.deactivate();
    this.shotsHit += 1;
    boss.takeDamage(proj.damage);
  }

  onPlayerContactsBoss(boss) {
    this.damagePlayer(GAME_CONFIG.boss.contactDamage);
  }

  onEnemyProjectileHitsPlayer(proj) {
    proj.deactivate();
    this.damagePlayer(proj.damage);
  }

  onEnemyContactsPlayer(enemy) {
    const x = enemy.sprite.x;
    const y = enemy.sprite.y;
    const damage = enemy.cfg.contactDamage;
    // O inimigo se destrói no contato, mas não concede pontos
    enemy.deactivate();
    this.explode(x, y, 0.8);
    this.damagePlayer(damage);
  }

  onRockContactsPlayer(rock) {
    this.level.rocks.killAndHide(rock);
    rock.body.enable = false;
    this.explode(rock.x, rock.y, 0.8);
    this.damagePlayer(GAME_CONFIG.player.obstacleDamage);
  }

  // Bater na ponte destrói o módulo atingido e custa vida pesada,
  // em vez de morte instantânea — dá para "abrir caminho" na pancada.
  onBridgeContactsPlayer(module) {
    if (!this.player.alive) return;
    if (module && module.active && this.bridge) {
      this.bridge.damageModule(module, 999);
    }
    this.damagePlayer(GAME_CONFIG.player.bridgeContactDamage);
  }

  // Destruir o depósito vale pontos, como no original. À queima-roupa
  // (sobrevoando) um tiro basta; de longe exige fogo deliberado.
  // Ver GAME_CONFIG.fuel.depotHp para o porquê dos dois regimes.
  onPlayerProjectileHitsPowerUp(proj, powerUp) {
    proj.deactivate();
    this.shotsHit += 1;

    const pointBlank = this.isPlayerOver(powerUp);
    powerUp.hp -= pointBlank ? powerUp.hp : proj.damage;
    if (powerUp.hp > 0) {
      powerUp.setTintFill(0xffffff);
      this.time.delayedCall(50, () => { if (powerUp.active) powerUp.clearTint(); });
      return;
    }

    const x = powerUp.x;
    const y = powerUp.y;
    const score = powerUp.type === 'FUEL' ? GAME_CONFIG.fuel.depotScore : 80;
    powerUp.deactivate();
    this.explode(x, y, 0.7);
    this.audio.playExplosion(false);
    this.addScore(score);
    this.hud.popup(x, y, `+${score}`, '#ffd54f');
  }

  /** O avião está sobrepondo este item agora? (mesma checagem do overlap) */
  isPlayerOver(powerUp) {
    if (!this.player.alive) return false;
    const pb = GAME_CONFIG.player.bodySize;
    const ib = POWERUP_TYPES[powerUp.type].body;
    return Math.abs(this.player.x - powerUp.x) < (pb.w + ib.w) / 2
      && Math.abs(this.player.y - powerUp.y) < (pb.h + ib.h) / 2;
  }

  onPlayerCollectsPowerUp(powerUp) {
    if (!this.player.alive) return;
    const type = powerUp.type;

    if (type === 'FUEL') {
      // Sobrevoando o depósito de combustível: ativa a flag de abastecimento contínuo no frame atual
      this.isOverFuelThisFrame = true;
    } else if (type === 'DOUBLE_SHOT') {
      powerUp.deactivate();
      this.player.addDoubleShot(GAME_CONFIG.weapon.doubleShotMs);
      this.hud.popup(powerUp.x, powerUp.y, POWERUP_TYPES.DOUBLE_SHOT.label, '#ffd54f');
      this.audio.playSfx('sfx-powerup');
    }
  }

  /** Dano no jogador com feedback (flash, tremor, som). */
  damagePlayer(amount) {
    if (!this.player.alive || this.player.isInvulnerable(this.time.now)) return;
    // Modo Clássico: qualquer toque é fatal, independente da quantia
    const lethal = this.difficulty.oneHitKill ? this.player.maxHp : amount;
    const died = this.player.takeDamage(lethal);

    this.resetCombo();              // receber dano quebra a cadeia de combo
    this.onMissionRelevantDamage(); // e derruba o objetivo de "sem dano"
    this.audio.playSfx('sfx-player-hit');
    this.cameras.main.flash(120, 255, 60, 60);
    if (!saveManager.data.settings.reduceShake) {
      this.cameras.main.shake(GAME_CONFIG.fx.cameraShakeMs, GAME_CONFIG.fx.cameraShakeIntensity);
    }
    if (died) this.onPlayerDeath();
  }

  // ==========================================================
  // Power-ups
  // ==========================================================
  maybeDropPowerUp(x, y, chance) {
    if (Math.random() >= chance * this.mods.luckMult) return; // melhoria de sorte
    // Combustível vem apenas dos depósitos fixos do rio (maybeSpawnFuel),
    // como no River Raid original — inimigos dropam só o disparo duplo.
    this.spawnPowerUp(x, y, 'DOUBLE_SHOT');
  }

  spawnPowerUp(x, y, type) {
    const pu = this.powerUps.get();
    if (!pu) return;
    pu.spawn(
      // Itens nascem dentro da coluna de jogo: fora dela o avião
      // não alcança, e o coletável seria um engodo.
      Phaser.Math.Clamp(x, viewport.playLeft + 40, viewport.playRight - 40),
      Phaser.Math.Clamp(y, -30, viewport.H - 200),
      type,
    );
  }

  updatePowerUps(dt, time) {
    const magnetR2 = GAME_CONFIG.powerUps.magnetRadius ** 2;
    this.powerUps.getChildren().forEach((pu) => {
      if (!pu.active) return;

      pu.y += this.scrollSpeed * dt; // desce com o mundo
      pu.wobble(time);

      // Ímã suave ao passar perto — só para coletáveis instantâneos;
      // o depósito de combustível fica fixo no rio (abastece por sobrevoo)
      if (this.player.alive && pu.type !== 'FUEL') {
        const dx = this.player.x - pu.x;
        const dy = this.player.y - pu.y;
        if (dx * dx + dy * dy < magnetR2) {
          pu.baseX += dx * 2.2 * dt;
          pu.y += dy * 2.2 * dt;
        }
      }

      if (pu.y > viewport.H + 40) pu.deactivate();
    });
  }

  // ==========================================================
  // Ponte e progressão de setor
  // ==========================================================
  updateBridge(dt) {
    if (!this.bridge && !this.boss && this.level.distance >= this.bridgeDistance) {
      if (this.isBossSector()) {
        this.spawnBoss();
      } else {
        this.bridge = new Bridge(this, -50);
        this.bridgeCompleted = false;
        this.hud.announce('PONTE À FRENTE', '#ffd54f', 1300);
        this.audio.playSfx('sfx-bridge-warning');
      }
    }

    if (!this.bridge) return;
    const anyActive = this.bridge.update(dt, this.scrollSpeed);
    if (!anyActive) {
      const escaped = !this.bridgeCompleted;
      this.bridge = null;
      if (escaped) {
        // Passou pela brecha em vez de derrubar a ponte: o setor não
        // fecha, então nada de bônus nem de melhoria. A próxima ponte
        // vem logo — e o objetivo do setor é considerado perdido, para
        // que fugir não seja mais vantajoso que lutar.
        this.bridgeDistance = this.level.distance + GAME_CONFIG.bridge.escapeRetryDist;
        this.mission.failed = true;
        this.hud.announce('PONTE INTACTA — SETOR NÃO CONCLUÍDO', '#ff5252', 1600);
      }
    }
  }

  // ==========================================================
  // Chefe — substitui a ponte comum a cada `boss.everyNSectors`
  // setores (ver src/entities/Boss.js para as 3 fases da luta).
  // ==========================================================
  isBossSector() {
    return this.sector % GAME_CONFIG.boss.everyNSectors === 0;
  }

  // ==========================================================
  // Salvar / retomar partida
  //
  // O save é sempre tirado no INÍCIO de um setor: assim retomar é
  // simplesmente "recomeçar este setor", o mesmo caminho já usado
  // pelo checkpoint de morte. Não há necessidade de serializar
  // inimigos, projéteis ou a geometria do rio.
  // ==========================================================

  /** Fotografia do progresso permanente da partida. */
  /** Estado inicial de um jogador que ainda não voou. */
  freshPlayerState() {
    return {
      sector: 1,
      score: 0,
      lives: GAME_CONFIG.player.startLives,
      nextExtraLifeScore: GAME_CONFIG.player.extraLifeEvery,
      hp: GAME_CONFIG.player.maxHp,
      maxHp: GAME_CONFIG.player.maxHp,
      maxFuel: GAME_CONFIG.player.maxFuel,
      bombs: GAME_CONFIG.player.startBombs,
      mods: { ...BASE_MODS },
      upgradeStacks: {},
      kills: 0,
      shotsFired: 0,
      shotsHit: 0,
      fuelCollected: 0,
      bridgesDestroyed: 0,
      bossesDefeated: 0,
      objectivesCompleted: 0,
      deaths: 0,
      bestCombo: 1,
      playTimeMs: 0,
    };
  }

  /** Resumo do outro jogador, para a HUD mostrar os dois placares. */
  rivalSummary() {
    const other = this.playerSlots[1 - this.currentSlot];
    if (!other) return null;
    return { label: `J${2 - this.currentSlot}`, score: other.score, lives: other.lives };
  }

  /** Rótulo do jogador da vez (1 ou 2). */
  get currentPlayerLabel() {
    return `JOGADOR ${this.currentSlot + 1}`;
  }

  /**
   * Passa a vez no modo de dois jogadores.
   *
   * Regras, como no fliperama: quem perdeu um avião guarda o estado e
   * senta; se o outro ainda tem avião, ele assume de onde parou. Se o
   * outro já acabou, quem perdeu continua sozinho. A partida só termina
   * quando os DOIS ficam sem aviões.
   *
   * Retorna true se a partida deve continuar.
   */
  passTurn() {
    // Guarda o jogador que acabou de cair
    this.playerSlots[this.currentSlot] = this.capturePlayerState();

    const other = 1 - this.currentSlot;
    const otherState = this.playerSlots[other];
    const otherHasPlanes = otherState && otherState.lives > 0;
    const selfHasPlanes = this.lives > 0;

    if (!otherHasPlanes && !selfHasPlanes) return false; // fim de jogo

    if (otherHasPlanes) {
      this.currentSlot = other;
      this.applyPlayerState(otherState);
    }
    // Se só o atual tem avião, ele segue: nada a trocar.
    return true;
  }

  /** Fotografia do progresso do jogador ATUAL. */
  capturePlayerState() {
    return {
      sector: this.sector,
      score: Math.floor(this.score),
      lives: this.lives,
      nextExtraLifeScore: this.nextExtraLifeScore,
      // Vida atual é preservada; o combustível é reposto ao retomar,
      // porque o setor recomeça do zero em distância
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      maxFuel: this.player.maxFuel,
      bombs: this.player.bombs,
      mods: { ...this.mods },
      upgradeStacks: { ...this.upgradeStacks },
      kills: this.kills,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      fuelCollected: this.fuelCollected,
      bridgesDestroyed: this.bridgesDestroyed,
      bossesDefeated: this.bossesDefeated,
      objectivesCompleted: this.objectivesCompleted,
      deaths: this.deaths,
      bestCombo: this.combo.max,
      playTimeMs: this.elapsedPlayTime(),
    };
  }

  /**
   * Fotografia da PARTIDA: dificuldade, de quem é a vez e o estado de
   * cada jogador. Com um jogador o array tem um item só — assim o mesmo
   * formato serve para os dois modos.
   */
  captureRunState() {
    const slots = this.playerSlots.slice();
    slots[this.currentSlot] = this.capturePlayerState();
    return {
      difficulty: this.difficultyKey,
      twoPlayers: this.twoPlayers,
      current: this.currentSlot,
      players: slots,
    };
  }

  /** Grava o progresso (chamado ao virar setor, ao renascer e ao pausar). */
  saveRun() {
    if (!this.player.alive && this.lives <= 0) return; // partida acabada
    saveManager.saveRun(this.captureRunState());
  }

  /** Tempo de voo acumulado, somando sessões anteriores da mesma partida. */
  elapsedPlayTime() {
    return (this.time.now - this.startTime) + this.priorPlayTimeMs;
  }

  /** Restaura uma partida salva sobre a cena já construída. */
  /**
   * Coloca em cena o estado de UM jogador: pontuação, aviões, melhorias
   * e o setor onde parou. É o mesmo caminho do checkpoint de morte, da
   * retomada de save e da troca de turno — os três são "recomeçar este
   * setor com este estado".
   */
  applyPlayerState(s) {
    this.sector = s.sector;
    this.score = s.score;
    this.lives = s.lives;
    this.nextExtraLifeScore = s.nextExtraLifeScore;
    this.kills = s.kills;
    this.shotsFired = s.shotsFired;
    this.shotsHit = s.shotsHit;
    this.fuelCollected = s.fuelCollected;
    this.bridgesDestroyed = s.bridgesDestroyed;
    this.bossesDefeated = s.bossesDefeated;
    this.objectivesCompleted = s.objectivesCompleted;
    this.deaths = s.deaths;
    this.combo.max = s.bestCombo;
    this.priorPlayTimeMs = s.playTimeMs;

    this.mods = { ...BASE_MODS, ...s.mods };
    this.upgradeStacks = { ...s.upgradeStacks };

    // Melhorias de tanque/blindagem já estão embutidas nos máximos
    this.player.maxHp = s.maxHp;
    this.player.maxFuel = s.maxFuel;
    this.player.hp = Math.min(s.hp, s.maxHp);
    this.player.fuel = s.maxFuel; // tanque cheio: o setor recomeça
    this.player.bombs = s.bombs;

    // Mundo e dificuldade no ponto do setor salvo
    this.difficulty.setSector(this.sector);
    this.level.setBiome(biomeForSector(this.sector));
    this.mission = this.buildMission(this.sector);
    this.bridgeDistance = this.sectorDistance(this.sector);
  }

  /** Restaura uma partida salva (um ou dois jogadores). */
  applyRunState(run) {
    this.twoPlayers = !!run.twoPlayers;
    this.playerSlots = run.players.slice();
    this.currentSlot = Math.min(run.current, this.playerSlots.length - 1);
    this.applyPlayerState(this.playerSlots[this.currentSlot]);

    this.hud.announce('MISSÃO RETOMADA', '#2ecc71', 1400);
    this.hud.announce(`SETOR ${this.sector}`, '#00e5ff', 1200);
    this.hud.announce(this.level.biome.label.toUpperCase(), '#9fb3c8', 1400);
    this.hud.announce(this.mission.text, '#9fb3c8', 1600);
  }

  /** Distância que um setor ocupa (cresce a cada setor). */
  sectorDistance(sector) {
    return GAME_CONFIG.bridge.firstSectorDist
      * Math.pow(GAME_CONFIG.bridge.sectorDistGrowth, Math.max(1, sector) - 1);
  }

  spawnBoss() {
    if (!this._bossInstance) this._bossInstance = new Boss(this);
    const x = this.level.randomXInRiver(80, 70);
    // Nº do encontro (1º, 2º, 3º…) — escolhe a variante do chefe
    const encounter = this.bossesDefeated + 1;
    this.boss = this._bossInstance.activate(x, -120, encounter);
  }

  onBossDefeated(x, y) {
    this.boss = null;
    this.bossesDefeated += 1;
    this.hud.popup(x, y, `+${GAME_CONFIG.boss.score}`, '#ffd54f');
    this.completeSector(GAME_CONFIG.boss.score, 'CHEFE DERROTADO');
  }

  onBridgeModuleDown(x, y) {
    this.explode(x, y, 1.2);
    this.addScore(GAME_CONFIG.bridge.moduleScore);
    this.hud.popup(x, y, `+${GAME_CONFIG.bridge.moduleScore}`, '#ffd54f');
    this.audio.playSfx('sfx-explosion-big');
    if (!saveManager.data.settings.reduceShake) this.cameras.main.shake(140, 0.006);
  }

  onBridgeDown() {
    this.bridgeCompleted = true;
    this.bridgesDestroyed += 1;
    this.completeSector(GAME_CONFIG.score.sectorBonus);
  }

  /** Fluxo comum de fim de setor (ponte destruída ou chefe derrotado). */
  completeSector(bonus, label = 'SETOR CONCLUÍDO') {
    this.addScore(bonus);

    // Objetivos que só se resolvem ao fechar o setor (sobreviver / sem dano)
    this.resolveEndOfSectorMission();

    this.sector += 1;
    this.difficulty.setSector(this.sector);
    this.mission = this.buildMission(this.sector);

    // Novo setor = novo bioma. Os segmentos já desenhados mantêm a
    // paleta antiga, então a paisagem se transforma conforme o rio
    // rola, sem corte seco.
    const nextBiome = biomeForSector(this.sector);
    const biomeChanged = nextBiome !== this.level.biomeId;
    if (biomeChanged) this.level.setBiome(nextBiome);

    // Cada setor recomeça com um trecho calmo, para a virada de
    // bioma não cair direto no meio de uma onda.
    this.level.startGracePeriod();

    this.hud.announce(label, '#2ecc71', 1600);
    this.hud.announce(`SETOR ${this.sector}`, '#00e5ff', 1200);
    if (biomeChanged) {
      this.hud.announce(BIOMES[nextBiome].label.toUpperCase(), '#ffd54f', 1400);
    }
    this.hud.announce(this.mission.text, '#9fb3c8', 1600);
    this.audio.playSfx('sfx-sector');

    // Próxima ponte um pouco mais distante
    this.bridgeDistance = this.level.distance + this.sectorDistance(this.sector);

    // Setor virado é o ponto natural de gravação
    this.saveRun();

    // Pausa e abre a escolha de melhoria (overlay sobre a partida)
    this.time.delayedCall(1000, () => {
      if (this.state !== 'playing') return;
      this.pauseGameplay();
      this.scene.launch('Upgrade');
    });
  }

  // ==========================================================
  // Objetivo de missão — um por setor, alternando entre 4 tipos:
  //   kills    — destruir N inimigos
  //   combo    — alcançar um multiplicador de combo
  //   noDamage — concluir o setor sem levar dano (o mais difícil)
  //   survive  — concluir o setor vivo
  // Cumprir dá pontos e reparo (ver GAME_CONFIG.missions).
  // ==========================================================
  buildMission(sector) {
    // Setor 1 é sempre de abates: é o objetivo mais didático
    const types = ['kills', 'combo', 'noDamage', 'survive'];
    const type = sector === 1 ? 'kills' : types[(sector - 1) % types.length];

    const base = { type, progress: 0, done: false, failed: false };

    if (type === 'kills') {
      const target = sector === 1 ? 10 : 10 + 3 * sector;
      return { ...base, target, text: `Destrua ${target} inimigos` };
    }
    if (type === 'combo') {
      const target = Math.min(3 + Math.floor(sector / 2), GAME_CONFIG.combo.maxMult);
      return { ...base, target, text: `Alcance combo x${target}` };
    }
    if (type === 'noDamage') {
      return { ...base, target: 1, text: 'Conclua o setor sem levar dano' };
    }
    return { ...base, target: 1, text: 'Sobreviva e conclua o setor' };
  }

  /** Marca o objetivo como cumprido e entrega a recompensa. */
  completeMission() {
    if (this.mission.done || this.mission.failed) return;
    const cfg = GAME_CONFIG.missions;

    this.mission.done = true;
    this.objectivesCompleted += 1;

    const healed = this.player.heal(Math.round(this.player.maxHp * cfg.rewardHealFraction));
    this.addScore(cfg.rewardScore);

    this.hud.announce('OBJETIVO CUMPRIDO', '#2ecc71', 1300);
    const reward = healed > 0
      ? `+${cfg.rewardScore} PTS  +${healed} VIDA`
      : `+${cfg.rewardScore} PTS`;
    this.hud.popup(this.player.x, this.player.y - 40, reward, '#2ecc71');
    this.audio.playSfx('sfx-powerup');
  }

  /** Objetivos que exigem chegar ao fim do setor são resolvidos aqui. */
  resolveEndOfSectorMission() {
    const m = this.mission;
    if (m.done || m.failed) return;
    if (m.type === 'survive' || m.type === 'noDamage') this.completeMission();
  }

  /** Um objetivo de "sem dano" é perdido no primeiro dano recebido. */
  onMissionRelevantDamage() {
    const m = this.mission;
    if (m.type !== 'noDamage' || m.done || m.failed) return;
    m.failed = true;
    this.hud.announce('OBJETIVO PERDIDO', '#ff5252', 1100);
  }

  /** Progresso de combo (chamado quando o multiplicador sobe). */
  onComboReached(mult) {
    const m = this.mission;
    if (m.type !== 'combo' || m.done || m.failed) return;
    m.progress = Math.max(m.progress, mult);
    if (m.progress >= m.target) this.completeMission();
  }

  /** Linha curta do objetivo exibida no topo da HUD. */
  missionDisplay() {
    const m = this.mission;
    if (m.done) return '✓ OBJETIVO CUMPRIDO';
    if (m.failed) return '✗ OBJETIVO PERDIDO';
    if (m.type === 'kills' || m.type === 'combo') {
      return `OBJETIVO: ${m.text} (${m.progress}/${m.target})`;
    }
    return `OBJETIVO: ${m.text}`;
  }

  // ==========================================================
  // Melhorias (aplicadas pela UpgradeScene ao concluir setor)
  // ==========================================================

  /** A melhoria ainda pode ser oferecida nesta partida? */
  canOfferUpgrade(id) {
    if (id === 'bomb') return this.player.bombs < GAME_CONFIG.upgrades.maxBombs;
    // No Clássico qualquer toque mata, então BLINDAGEM não faria nada:
    // oferecê-la seria roubar uma das três escolhas do jogador.
    if (id === 'hp' && this.difficulty.oneHitKill) return false;
    const entry = GAME_CONFIG.upgrades.pool.find((u) => u.id === id);
    return (this.upgradeStacks[id] || 0) < entry.maxStacks;
  }

  /** Aplica a melhoria escolhida e registra o stack. */
  applyUpgrade(id) {
    const mods = this.mods;
    const p = this.player;
    this.upgradeStacks[id] = (this.upgradeStacks[id] || 0) + 1;

    if (id === 'damage') {
      mods.damageMult += 0.10;
    } else if (id === 'fuelMax') {
      mods.fuelMaxMult += 0.15;
      p.maxFuel = Math.round(GAME_CONFIG.player.maxFuel * mods.fuelMaxMult);
      p.fuel = Math.min(p.fuel, p.maxFuel); // clamp do valor atual
    } else if (id === 'drain') {
      mods.drainMult = Math.max(0.6, mods.drainMult - 0.10);
    } else if (id === 'hp') {
      mods.hpBonus += 20;
      p.maxHp = GAME_CONFIG.player.maxHp + mods.hpBonus;
      p.hp = Math.min(p.hp + 20, p.maxHp); // cura 20 respeitando o novo máximo
    } else if (id === 'fireRate') {
      mods.fireRateMult = Math.max(0.6, mods.fireRateMult - 0.10);
    } else if (id === 'projSpeed') {
      mods.projSpeedMult += 0.15;
    } else if (id === 'bomb') {
      p.bombs = Math.min(p.bombs + 1, GAME_CONFIG.upgrades.maxBombs);
    } else if (id === 'luck') {
      mods.luckMult += 0.15;
    }

    const entry = GAME_CONFIG.upgrades.pool.find((u) => u.id === id);
    this.hud.announce(entry.label, '#2ecc71', 1100);
  }

  // ==========================================================
  // Explosões em 3 camadas (emitter descartável com teto de
  // simultâneos; todos respeitam a opção reduzir partículas)
  // ==========================================================
  explode(x, y, scale = 1) {
    const reduced = saveManager.data.settings.reduceParticles;
    const fx = GAME_CONFIG.fx;

    // Sprite de explosão retro 8-bit de 3 quadros (explosion1 -> explosion2 -> explosion3)
    if (this.anims.exists('explosion-anim')) {
      const expSprite = this.add.sprite(x, y, 'explosion1')
        .setDepth(22)
        .setScale(1.4 * scale);
      expSprite.play('explosion-anim');
      expSprite.once('animationcomplete', () => expSprite.destroy());
    }

    // Camada 1: flash central (brilho aditivo, vida curta)
    if (this.emitterCount < fx.maxEmitters) {
      this.emitterCount += 1;
      const flash = this.add.particles(x, y, 'particle-dot', {
        speed: { min: 0, max: 30 * scale },
        lifespan: { min: 120, max: 220 },
        scale: { start: 2.2 * scale, end: 0 },
        alpha: { start: 0.9, end: 0 },
        tint: [0xffffff, 0xfff2b0],
        blendMode: 'ADD',
        emitting: false,
      });
      flash.setDepth(21);
      flash.explode(reduced ? 1 : 3, x, y);
      this.time.delayedCall(300, () => {
        this.emitterCount -= 1;
        flash.destroy();
      });
    }

    // Camada 2: estilhaços radiais com gravidade leve
    if (this.emitterCount < fx.maxEmitters) {
      this.emitterCount += 1;
      const shards = this.add.particles(x, y, 'particle-dot', {
        speed: { min: 60 * scale, max: 220 * scale },
        angle: { min: 0, max: 360 },
        gravityY: 140,
        lifespan: { min: 260, max: 560 },
        scale: { start: 0.7 * scale, end: 0 },
        alpha: { start: 1, end: 0 },
        tint: [0xffd54f, 0xff8c42, 0xff5252],
        blendMode: 'ADD',
        emitting: false,
      });
      shards.setDepth(20);
      const count = reduced ? fx.explosionShardsReduced : fx.explosionShards;
      shards.explode(Math.round(count * scale), x, y);
      this.time.delayedCall(900, () => {
        this.emitterCount -= 1;
        shards.destroy();
      });
    }

    // Camada 3: fumaça subindo e desvanecendo
    if (this.emitterCount < fx.maxEmitters) {
      this.emitterCount += 1;
      const smoke = this.add.particles(x, y, 'smoke', {
        speedY: { min: -60, max: -25 },
        speedX: { min: -15, max: 15 },
        lifespan: { min: 500, max: 800 },
        scale: { start: 0.8 * scale, end: 1.6 * scale },
        alpha: { start: 0.35, end: 0 },
        emitting: false,
      });
      smoke.setDepth(19);
      smoke.explode(reduced ? 1 : Phaser.Math.Between(2, 4), x, y);
      this.time.delayedCall(1000, () => {
        this.emitterCount -= 1;
        smoke.destroy();
      });
    }
  }

  // ==========================================================
  // Tutorial
  // ==========================================================
  startTutorial() {
    this.tutorial.active = true;
    this.tutorial.index = 0;
    this.hud.tipBg.setInteractive();
    this.hud.tipBg.on('pointerdown', () => this.skipTutorial());
    this.showTutorialTip();
  }

  showTutorialTip() {
    const tips = GAME_CONFIG.tutorial.tips;
    if (this.tutorial.index >= tips.length || this.state !== 'playing') {
      this.endTutorial();
      return;
    }
    this.hud.showTip(`${tips[this.tutorial.index]}  (ENTER/toque pula)`);
    this.tutorial.timer = this.time.delayedCall(GAME_CONFIG.tutorial.tipDurationMs, () => {
      this.tutorial.index += 1;
      this.showTutorialTip();
    });
  }

  skipTutorial() {
    if (!this.tutorial.active) return;
    if (this.tutorial.timer) this.tutorial.timer.remove();
    this.endTutorial();
  }

  endTutorial() {
    if (!this.tutorial.active) return;
    this.tutorial.active = false;
    this.hud.hideTip();
    saveManager.setTutorialDone();
  }

  // ==========================================================
  // Morte, pausa e fim de jogo
  // ==========================================================
  onPlayerDeath() {
    if (this.state === 'dying') return;
    this.state = 'dying';
    this.skipTutorial();

    this.lives -= 1;
    this.deaths += 1;
    this.explode(this.player.x, this.player.y, 2);
    this.audio.playSfx('sfx-explosion-big');
    if (!saveManager.data.settings.reduceShake) this.cameras.main.shake(350, 0.02);

    // ---------- Dois jogadores: passa a vez ----------
    if (this.twoPlayers) {
      const before = this.currentSlot;
      if (this.passTurn()) {
        const changed = this.currentSlot !== before;
        this.hud.announce(
          changed ? `VEZ DO ${this.currentPlayerLabel}` : `${this.currentPlayerLabel} CONTINUA`,
          '#ffd54f', 1500,
        );
        this.time.delayedCall(1800, () => this.respawnAtCheckpoint());
        return;
      }
      this.time.delayedCall(1500, () => this.finishGame());
      return;
    }

    // ---------- Um jogador: continua da última ponte ----------
    if (this.lives > 0) {
      this.hud.announce(
        this.lives === 1 ? 'ÚLTIMO AVIÃO!' : `AVIÕES: ${this.lives}`,
        '#ff5252', 1400,
      );
      this.time.delayedCall(1600, () => this.respawnAtCheckpoint());
      return;
    }

    this.time.delayedCall(1500, () => this.finishGame());
  }

  /**
   * Recomeça o setor atual — o equivalente ao "volta da última ponte"
   * do original. Progresso permanente (pontuação, setor, melhorias,
   * bombas) é mantido; o que estava em campo é limpo e a distância
   * até a próxima ponte volta a ser um setor inteiro.
   */
  respawnAtCheckpoint() {
    if (!this.scene.isActive()) return;

    this.clearBattlefield();

    // Estado volátil da tentativa anterior
    this.fuelEmptySince = null;
    this.lowFuelWarned = false;
    this.audio.stopFuelWarning();
    this.audio.stopFuelBeeps();
    this.fuelBeepAccum = 0;
    this.resetCombo();
    this.scrollSpeed = GAME_CONFIG.scroll.cruiseSpeed;
    this.nextFireAt = 0;
    this.isOverFuelThisFrame = false;

    // Objetivo do setor recomeça junto com o setor
    this.mission = this.buildMission(this.sector);

    // Trecho calmo e próxima ponte a um setor inteiro de distância
    this.level.startGracePeriod(GAME_CONFIG.river.graceDist);
    this.bridgeDistance = this.level.distance + this.sectorDistance(this.sector);
    this.nextFuelDist = this.level.distance + GAME_CONFIG.fuel.firstDepotMaxDist;
    // Sem isto, o avião novo já nascia dentro da próxima onda
    this.spawner.nextSpawnAt = this.time.now + 2500;

    this.player.revive();
    this.state = 'playing';
    this.saveRun(); // grava o setor com o avião a menos

    if (this.twoPlayers) this.hud.announce(this.currentPlayerLabel, '#ffd54f', 1000);
    this.hud.announce(`SETOR ${this.sector}`, '#00e5ff', 1200);
    this.hud.announce(this.mission.text, '#9fb3c8', 1500);
  }

  /** Remove tudo que estava em campo (inimigos, tiros, itens, ponte, chefe). */
  clearBattlefield() {
    for (const enemy of this.enemies) enemy.deactivate();
    this.enemyProjectiles.getChildren().forEach((p) => p.deactivate());
    this.playerProjectiles.getChildren().forEach((p) => p.deactivate());
    this.powerUps.getChildren().forEach((pu) => pu.deactivate());

    if (this.boss) {
      this.boss.deactivate();
      this.boss = null;
      this.hud.hideBossBar();
    }

    this.bridgeGroup.getChildren().forEach((m) => {
      if (!m.active) return;
      this.bridgeGroup.killAndHide(m);
      m.body.enable = false;
    });
    this.bridge = null;
    this.bridgeCompleted = false;

    this.level.rocks.getChildren().forEach((rock) => {
      if (!rock.active) return;
      this.level.rocks.killAndHide(rock);
      rock.body.enable = false;
    });
  }

  finishGame() {
    const playTime = this.elapsedPlayTime();
    const finalScore = Math.floor(this.score);
    // O placar é gravado pela GameOverScene, que é quem colhe o nome do
    // piloto. Aqui só decidimos SE ela vai pedir o nome.
    saveManager.clearRun(); // a partida acabou: nada a retomar

    // Resultado de cada jogador (no modo de um, o array tem um item)
    const slots = this.playerSlots.slice();
    slots[this.currentSlot] = this.capturePlayerState();
    const results = slots
      .filter(Boolean)
      .map((st, i) => ({ label: `JOGADOR ${i + 1}`, ...st }));

    // As estatísticas acumuladas somam os DOIS jogadores: são da conta
    // da máquina, não de um piloto específico.
    saveManager.addStats({
      gamesPlayed: 1,
      bestDistance: Math.floor(this.level.distance),
      enemiesDestroyed: results.reduce((n, r) => n + r.kills, 0),
      bossesDefeated: results.reduce((n, r) => n + r.bossesDefeated, 0),
      bridgesDestroyed: results.reduce((n, r) => n + r.bridgesDestroyed, 0),
      fuelCollected: results.reduce((n, r) => n + r.fuelCollected, 0),
      totalPlayTimeMs: playTime,
      shotsFired: results.reduce((n, r) => n + r.shotsFired, 0),
      shotsHit: results.reduce((n, r) => n + r.shotsHit, 0),
      bestCombo: results.reduce((n, r) => Math.max(n, r.bestCombo), 0),
      objectivesCompleted: results.reduce((n, r) => n + r.objectivesCompleted, 0),
    });

    this.scene.start('GameOver', {
      score: finalScore,
      highScore: saveManager.data.highScore,
      twoPlayers: this.twoPlayers,
      results,
      distance: Math.floor(this.level.distance),
      sector: this.sector,
      kills: this.kills,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      accuracy: this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0,
      maxCombo: this.combo.max,
      deaths: this.deaths,
      bridgesDestroyed: this.bridgesDestroyed,
      bossesDefeated: this.bossesDefeated,
      fuelCollected: Math.floor(this.fuelCollected),
      timeMs: playTime,
      missionDone: this.mission.done,
      objectivesCompleted: this.objectivesCompleted,
      difficulty: this.difficultyKey,
    });
  }

  pauseGame() {
    if (this.state !== 'playing' || !this.scene.isActive()) return;
    this.pauseGameplay();
    this.scene.launch('Pause', { difficulty: this.difficultyKey });
  }

  /** Pausa a cena E os sons contínuos (motor, reabastecimento, alerta de
   *  combustível) — eles são objetos à parte que, senão, continuariam
   *  tocando/loopando mesmo com o update() da cena congelado. */
  pauseGameplay() {
    audioManager.stopAll();
    this.lowFuelWarned = false; // refaz o gatilho de borda do alerta ao retomar, se o combustível continuar baixo
    this.scene.pause();
  }

  // ==========================================================
  // Redimensionamento da janela / tela cheia
  // ==========================================================
  /**
   * Reajusta a partida a uma tela de largura diferente SEM reiniciar.
   * Entrar em tela cheia no meio de um setor não pode custar o
   * progresso, então nada aqui recria a cena: o rio é reposicionado
   * e repintado, e a interface é reancorada.
   *
   * Chamado por main.js (ver wireViewportResize).
   */
  handleViewportResize() {
    if (this.level) this.level.handleResize();
    if (this.hud) this.hud.handleResize();
    if (this.screenFx) this.screenFx.handleResize();

    // Os controles touch são ancorados nas bordas da tela: reconstruí-los
    // é mais simples (e menos sujeito a erro) que mover cada peça.
    if (this.mobileControls && this.mobileControls.visible) {
      this.mobileControls.rebuild();
    }

    // O avião pode ter ficado fora da coluna nova
    if (this.player && this.player.alive) {
      this.player.sprite.x = Phaser.Math.Clamp(
        this.player.sprite.x, viewport.playLeft + 18, viewport.playRight - 18,
      );
    }
  }
}
