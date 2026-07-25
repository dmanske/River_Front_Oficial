// ============================================================
// Bridge — ponte destrutível que fecha um setor.
// Feita de módulos independentes: cada módulo tem vida própria
// e pode cair separadamente (o jogador pode escapar por uma
// brecha, mas o setor só é concluído quando TODOS caem).
// Usa o grupo físico persistente da GameScene (bridgeGroup),
// pois os overlaps são registrados uma única vez no create.
// ============================================================

import viewport from '../systems/Viewport.js';
import { GAME_CONFIG } from '../config.js';

const MODULE_W = 100; // largura da textura bridge-module

export default class Bridge {
  constructor(scene, y) {
    this.scene = scene;
    this.allDown = false;
    this.group = scene.bridgeGroup;

    // Cobre o rio com uma pequena sobra nas margens.
    // A medição usa a MESMA altura do spawn: medir em outro y deixava a
    // ponte torta em relação à água onde o canal está curvando.
    const bounds = scene.level.getRiverBoundsAt(y);
    const span = bounds.width + 60;
    const n = Phaser.Math.Clamp(Math.round(span / MODULE_W), 3, 5);
    const startX = bounds.center - (n * MODULE_W) / 2 + MODULE_W / 2;

    for (let i = 0; i < n; i++) {
      const m = this.group.create(startX + i * MODULE_W, y, 'bridge-module');
      m.setDepth(6);
      // Leve variação entre módulos; guardada para restaurar após o flash de dano
      m.baseTint = i % 2 === 0 ? 0xffffff : 0xdfe6ee;
      m.setTint(m.baseTint);
      m.hp = GAME_CONFIG.bridge.moduleHp;
      m.bridgeRef = this;
      m.body.setSize(MODULE_W - 8, 40);
      m.body.setImmovable(true);
    }
  }

  /** Desce com o mundo. Retorna false quando não há mais nada ativo. */
  update(dt, scrollSpeed) {
    const dy = scrollSpeed * dt;
    let anyActive = false;

    this.group.getChildren().forEach((m) => {
      if (!m.active) return;
      m.y += dy;
      if (m.y > viewport.H + 60) {
        this.group.killAndHide(m);
        m.body.enable = false;
        return;
      }
      anyActive = true;
    });

    return anyActive;
  }

  /** Aplica dano a um módulo. Retorna true se o módulo caiu. */
  damageModule(module, amount) {
    if (!module.active || this.allDown) return false;

    module.hp -= amount;
    module.setTintFill(0xffffff);
    this.scene.time.delayedCall(60, () => {
      if (module.active) module.setTint(module.baseTint);
    });

    if (module.hp <= 0) {
      const x = module.x;
      const y = module.y;
      this.group.killAndHide(module);
      module.body.enable = false;
      this.scene.onBridgeModuleDown(x, y);
      this.checkAllDown();
      return true;
    }
    return false;
  }

  /** O setor só termina quando todos os módulos foram destruídos. */
  checkAllDown() {
    if (this.allDown) return;
    const remaining = this.group.getChildren().some((m) => m.active);
    if (!remaining) {
      this.allDown = true;
      this.scene.onBridgeDown();
    }
  }
}
