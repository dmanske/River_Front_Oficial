// ============================================================
// CollisionSystem — registra TODOS os overlaps em um só lugar.
// Os callbacks apenas delegam para métodos da GameScene, que
// concentra as regras (pontos, explosões, dano, coleta).
// Os grupos são estáveis (criados no create da cena), então
// reiniciar a partida nunca duplica listeners.
// ============================================================

export default class CollisionSystem {
  constructor(scene) {
    const physics = scene.physics;
    const playerSprite = scene.player.sprite;

    // Projéteis do jogador × inimigos
    physics.add.overlap(scene.playerProjectiles, scene.enemyGroup, (proj, sprite) => {
      if (!proj.active || !sprite.enemyRef || !sprite.enemyRef.active) return;
      scene.onPlayerProjectileHitsEnemy(proj, sprite.enemyRef);
    });

    // Projéteis do jogador × rochas
    physics.add.overlap(scene.playerProjectiles, scene.level.rocks, (proj, rock) => {
      if (!proj.active || !rock.active) return;
      scene.onPlayerProjectileHitsRock(proj, rock);
    });

    // Projéteis do jogador × módulos da ponte
    physics.add.overlap(scene.playerProjectiles, scene.bridgeGroup, (proj, module) => {
      if (!proj.active || !module.active) return;
      scene.onPlayerProjectileHitsBridge(proj, module);
    });

    // Projéteis do jogador × chefe
    physics.add.overlap(scene.playerProjectiles, scene.bossGroup, (proj, bossSprite) => {
      if (!proj.active || !bossSprite.bossRef || !bossSprite.bossRef.active) return;
      scene.onPlayerProjectileHitsBoss(proj, bossSprite.bossRef);
    });

    // Projéteis do jogador × depósitos de combustível/powerups (destrutíveis como no River Raid original)
    physics.add.overlap(scene.playerProjectiles, scene.powerUps, (proj, powerUp) => {
      if (!proj.active || !powerUp.active) return;
      scene.onPlayerProjectileHitsPowerUp(proj, powerUp);
    });

    // A ordem dos argumentos do callback em sprite×grupo varia conforme
    // qual objeto é o grupo. Para não depender disso, pegamos sempre o
    // objeto que NÃO é o avião.
    const other = (a, b) => (a === playerSprite ? b : a);

    // Projéteis inimigos × jogador
    physics.add.overlap(scene.enemyProjectiles, playerSprite, (a, b) => {
      const proj = other(a, b);
      if (!proj.active) return;
      scene.onEnemyProjectileHitsPlayer(proj);
    });

    // Inimigos × jogador (contato)
    physics.add.overlap(scene.enemyGroup, playerSprite, (a, b) => {
      const enemySprite = other(a, b);
      if (!enemySprite.enemyRef || !enemySprite.enemyRef.active) return;
      scene.onEnemyContactsPlayer(enemySprite.enemyRef);
    });

    // Rochas × jogador
    physics.add.overlap(scene.level.rocks, playerSprite, (a, b) => {
      const rock = other(a, b);
      if (!rock.active) return;
      scene.onRockContactsPlayer(rock);
    });

    // Ponte × jogador (destrói o módulo + dano pesado)
    physics.add.overlap(scene.bridgeGroup, playerSprite, (a, b) => {
      const module = other(a, b);
      if (!module.active) return;
      scene.onBridgeContactsPlayer(module);
    });

    // Chefe × jogador (contato causa dano, mas não o destrói)
    physics.add.overlap(scene.bossGroup, playerSprite, (a, b) => {
      const bossSprite = other(a, b);
      if (!bossSprite.bossRef || !bossSprite.bossRef.active) return;
      scene.onPlayerContactsBoss(bossSprite.bossRef);
    });

    // Power-ups × jogador (abastecimento contínuo sobre o galão de combustível)
    physics.add.overlap(scene.powerUps, playerSprite, (a, b) => {
      const powerUp = other(a, b);
      if (!powerUp.active) return;
      scene.onPlayerCollectsPowerUp(powerUp);
    });
  }
}
