// ============================================================
// DifficultyManager — combina o preset escolhido no menu
// (Recruta/Piloto/Ás) com a rampa interna da partida (setores
// concluídos). A dificuldade cresce por variedade, velocidade
// e cadência — não apenas por vida dos inimigos.
// ============================================================

import { GAME_CONFIG } from '../config.js';

const RAMP = GAME_CONFIG.difficultyRamp;

export default class DifficultyManager {
  constructor(difficultyKey) {
    this.preset = GAME_CONFIG.difficulties[difficultyKey] || GAME_CONFIG.difficulties[GAME_CONFIG.defaultDifficulty];
    this.sector = 1;
  }

  setSector(n) {
    this.sector = Math.max(1, n);
  }

  /** Intervalo base entre spawns (ms), encurtando por setor. */
  getSpawnInterval() {
    const interval = RAMP.baseSpawnIntervalMs
      * this.preset.spawnIntervalMult
      * Math.pow(RAMP.spawnIntervalPerSector, this.sector - 1);
    return Math.max(RAMP.minSpawnIntervalMs, interval);
  }

  /** Multiplicador de velocidade dos inimigos e projéteis. */
  getEnemySpeedMult() {
    return Math.min(
      RAMP.maxSpeedMult,
      this.preset.enemySpeedMult * Math.pow(RAMP.speedPerSector, this.sector - 1),
    );
  }

  /** Multiplicador de dano dos projéteis inimigos. */
  getDamageMult() {
    return this.preset.enemyDamageMult;
  }

  /** Dispersão da mira inimiga (radianos). */
  getAimSpread() {
    return this.preset.enemyAimSpread;
  }

  /** Multiplicador do consumo de combustível. */
  getFuelDrainMult() {
    return this.preset.fuelDrainMult;
  }

  /** Modo Clássico: qualquer toque derruba o avião (sem barra de vida). */
  get oneHitKill() {
    return !!this.preset.oneHitKill;
  }

  /**
   * Vida dos inimigos: +12% por setor, mas com TETO.
   * Sem o teto, setores altos transformavam inimigos comuns em
   * esponjas de bala (o dano máximo do jogador é +50%), o que deixa
   * o jogo lento em vez de difícil.
   */
  getHpMult() {
    return Math.min(
      RAMP.maxHpMult,
      1 + RAMP.hpPerSector * (this.sector - 1),
    );
  }

  /**
   * Chance de a onda trazer um inimigo extra. É o que mantém a
   * pressão subindo depois que velocidade e cadência batem no teto.
   */
  getExtraSpawnChance() {
    if (this.sector < RAMP.extraSpawnFromSector) return 0;
    const steps = this.sector - RAMP.extraSpawnFromSector + 1;
    return Math.min(RAMP.maxExtraSpawnChance, steps * RAMP.extraSpawnChancePerSector);
  }

  /** Chance do navio blindado, crescendo devagar com os setores. */
  getWarshipChance() {
    return Math.min(
      RAMP.maxWarshipChance,
      RAMP.warshipChance + RAMP.warshipChancePerSector * (this.sector - 1),
    );
  }

  /** Helicópteros só entram depois dos primeiros segundos. */
  get heliUnlocked() {
    return this.sceneTimeMs >= RAMP.heliAfterMs;
  }

  /** Caças entram a partir do setor configurado. */
  get jetUnlocked() {
    return this.sector > RAMP.jetAfterSector;
  }

  /** Balões entram a partir do setor configurado. */
  get balloonUnlocked() {
    return this.sector > RAMP.balloonAfterSector;
  }

  /** Torres entram a partir do setor configurado. */
  get turretUnlocked() {
    return this.sector > RAMP.turretAfterSector;
  }

  /** Lançadores de míssil entram a partir do setor configurado. */
  get missileUnlocked() {
    return this.sector > RAMP.missileAfterSector;
  }

  /** Navio blindado entra a partir do setor configurado. */
  get warshipUnlocked() {
    return this.sector > RAMP.warshipAfterSector;
  }

  // Atualizado pela GameScene a cada frame (para heliUnlocked)
  setSceneTime(ms) {
    this.sceneTimeMs = ms;
  }
}
