// ============================================================
// EnemySpawner — decide quando e o que spawnar.
// Respeita o período de graça inicial, um teto de inimigos
// ativos e o desbloqueio progressivo de tipos (DifficultyManager).
// ============================================================

import viewport from './Viewport.js';

const MAX_ACTIVE = 10;

// Canal mínimo para o casco do navio blindado (84px) manobrar
const WARSHIP_MIN_CHANNEL = 200;

export default class EnemySpawner {
  constructor(scene) {
    this.scene = scene;
    this.nextSpawnAt = 2000; // primeiro spawn logo, mas intervalo dobrado na graça
  }

  update(time) {
    if (time < this.nextSpawnAt) return;

    const scene = this.scene;
    if (scene.boss && scene.boss.active) return; // luta de chefe: sem ondas normais
    let interval = scene.difficulty.getSpawnInterval() * Phaser.Math.FloatBetween(0.85, 1.2);
    if (scene.level.inGrace) interval *= 2.2; // começo calmo
    this.nextSpawnAt = time + interval;

    const activeCount = scene.enemies.reduce((n, e) => n + (e.active ? 1 : 0), 0);
    if (activeCount >= MAX_ACTIVE) return;

    this.spawnWave();
  }

  /** Sorteia o tipo disponível e posiciona o spawn. */
  spawnWave() {
    const scene = this.scene;

    // Navio blindado: raro, a partir do setor 2, no máximo 1 ativo e
    // só onde o canal comporta o casco (bifurcações são estreitas)
    if (scene.difficulty.warshipUnlocked
      && Math.random() < scene.difficulty.getWarshipChance()
      && scene.level.hasChannelWide(-90, WARSHIP_MIN_CHANNEL)) {
      const hasWarship = scene.enemies.some((e) => e.active && e.type === 'WARSHIP');
      if (!hasWarship) {
        scene.spawnEnemy('WARSHIP', scene.level.randomXInRiver(-90, 90), -90);
        return;
      }
    }

    // Pesos por repetição na lista: barco é a base, míssil é raro.
    // O caça tem peso 2 (~22% das ondas): com peso 1 ele quase nunca
    // aparecia, e ele é justamente o inimigo que muda a forma de jogar.
    const types = ['BOAT', 'BOAT', 'BOAT'];
    if (scene.difficulty.heliUnlocked) types.push('HELI', 'HELI');
    if (scene.difficulty.jetUnlocked) types.push('JET', 'JET');
    if (scene.difficulty.balloonUnlocked) types.push('BALLOON');
    if (scene.difficulty.turretUnlocked) types.push('TURRET');
    if (scene.difficulty.missileUnlocked) types.push('MISSILE');

    this.spawnOne(types[Phaser.Math.Between(0, types.length - 1)]);

    // Setores avançados podem mandar um reforço na mesma onda —
    // é a pressão que continua crescendo quando velocidade e
    // cadência já estão no teto (ver DifficultyManager).
    if (Math.random() < scene.difficulty.getExtraSpawnChance()) {
      this.spawnOne(types[Phaser.Math.Between(0, types.length - 1)], -180);
    }
  }

  /** Posiciona um inimigo do tipo dado, com deslocamento vertical opcional. */
  spawnOne(type, yOffset = 0) {
    const scene = this.scene;

    if (type === 'BOAT') {
      scene.spawnEnemy('BOAT', scene.level.randomXInRiver(60, 50), -60 + yOffset);
      // 30% de chance de uma patrulha em par
      if (Math.random() < 0.3) {
        scene.spawnEnemy('BOAT', scene.level.randomXInRiver(60, 50), -150 + yOffset);
      }
    } else if (type === 'HELI') {
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = side < 0 ? viewport.playLeft - 50 : viewport.playRight + 50;
      scene.spawnEnemy('HELI', x, Phaser.Math.Between(120, 320), { side });
    } else if (type === 'JET') {
      // Entra pelo topo e corrige o rumo sozinho (ver Enemy.updateJet).
      // O aviso ao jogador é a distância: ~2 s para sair da linha.
      const y = -50 + yOffset;
      const x = scene.level.randomXInRiver(y, 40);
      scene.spawnEnemy('JET', x, y);
      // Caças costumam vir em dupla, escalonados na vertical
      if (Math.random() < 0.35) {
        scene.spawnEnemy('JET', scene.level.randomXInRiver(y - 130, 40), y - 130);
      }
    } else if (type === 'BALLOON') {
      // Nasce numa borda do canal e atravessa para o outro lado
      const y = -40 + yOffset;
      const bounds = scene.level.getRiverBoundsAt(y);
      const fromLeft = Math.random() < 0.5;
      const x = fromLeft ? bounds.left + 24 : bounds.right - 24;
      scene.spawnEnemy('BALLOON', x, y);
    } else if (type === 'TURRET') {
      const side = Math.random() < 0.5 ? -1 : 1;
      const y = -40 + yOffset;
      scene.spawnEnemy('TURRET', scene.level.bankXAt(y, side, 30), y, { side });
    } else if (type === 'MISSILE') {
      const side = Math.random() < 0.5 ? -1 : 1;
      const y = -40 + yOffset;
      scene.spawnEnemy('MISSILE', scene.level.bankXAt(y, side, 30), y, { side });
    }
  }
}
