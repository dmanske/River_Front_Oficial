// ============================================================
// UpgradeScene — overlay de melhorias sobre a GameScene pausada.
// Aberta ao concluir um setor (ponte destruída): sorteia 3
// opções do pool em config.upgrades e aplica a escolhida.
// Seleção por clique ou teclas 1/2/3; ao escolher, a partida
// retoma imediatamente (sem tela de carregamento).
// ============================================================

import viewport from '../systems/Viewport.js';
import { GAME_CONFIG } from '../config.js';
import audioManager from '../systems/AudioManager.js';
import textButton from '../ui/textButton.js';
import themeManager from '../systems/ThemeManager.js';

export default class UpgradeScene extends Phaser.Scene {
  constructor() {
    super('Upgrade');
  }

  create() {
    audioManager.init(this);
    themeManager.applyToCamera(this.cameras.main);
    // A cena é reaproveitada (não recriada) a cada setor concluído: sem
    // isto, "chosen" ficava true da vez anterior e travava a seleção.
    this.chosen = false;
    // Dimensões REAIS da tela: o painel precisa cobrir o mundo
    // inteiro, que em telas largas é maior que a coluna de jogo.
    const W = viewport.W;
    const H = viewport.H;
    const game = this.scene.get('Game');

    this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.62);
    this.add.rectangle(W / 2, H / 2, 440, 470, 0x0a1628, 0.96)
      .setStrokeStyle(2, GAME_CONFIG.colors.green, 0.7);

    this.add.text(W / 2, H / 2 - 196, 'SETOR CONCLUÍDO', {
      fontFamily: themeManager.font, fontSize: '24px', fontStyle: 'bold', color: '#2ecc71',
    }).setOrigin(0.5);
    this.add.text(W / 2, H / 2 - 162, 'Escolha uma melhoria (1/2/3)', {
      fontFamily: themeManager.font, fontSize: '14px', color: '#9fb3c8',
    }).setOrigin(0.5);

    // ---------- Sorteia as opções disponíveis ----------
    const offers = this.rollOffers(game);

    if (offers.length === 0) {
      // Tudo no máximo: não há o que oferecer — retoma direto
      this.resumeGame(game);
      return;
    }

    offers.forEach((upg, i) => {
      const y = H / 2 - 92 + i * 108;
      const stacks = game.upgradeStacks[upg.id] || 0;
      const suffix = upg.id !== 'bomb' && stacks > 0 ? ` (nv ${stacks + 1})` : '';

      textButton(this, W / 2, y, `${i + 1}. ${upg.label}${suffix}`, () => this.choose(game, upg.id), {
        width: 380, height: 56, fontSize: 18, color: 0x2ecc71,
      });
      this.add.text(W / 2, y + 40, upg.desc, {
        fontFamily: themeManager.font, fontSize: '13px', color: '#9fb3c8',
      }).setOrigin(0.5);

      // Listeners desta cena: removidos no shutdown (sem duplicação)
      this.input.keyboard.on(`keydown-${['ONE', 'TWO', 'THREE'][i]}`, () => this.choose(game, upg.id));
    });
  }

  /** Sorteia 3 melhorias distintas que ainda podem ser oferecidas. */
  rollOffers(game) {
    const available = GAME_CONFIG.upgrades.pool.filter((u) => game.canOfferUpgrade(u.id));
    Phaser.Utils.Array.Shuffle(available);
    return available.slice(0, GAME_CONFIG.upgrades.choicesPerSector);
  }

  choose(game, id) {
    if (this.chosen) return; // protege contra clique+tecla simultâneos
    this.chosen = true;
    game.applyUpgrade(id);
    game.audio.playSfx('sfx-powerup');
    this.resumeGame(game);
  }

  resumeGame(game) {
    this.scene.resume('Game');
    this.scene.stop();
  }
}
