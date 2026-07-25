// ============================================================
// HUD — vida, combustível, pontuação, setor, bombas, arma,
// objetivo, combo, avisos centrais, dicas do tutorial, barra de
// chefe e popups de pontuação.
//
// O combustível é mostrado UMA vez, na barra clássica do rodapé
// (E —— FUEL —— F), que é a assinatura do River Raid. A coluna
// da esquerda cuida de vida, arma e bombas.
//
// Só as barras são redesenhadas por frame.
// ============================================================

import { GAME_CONFIG } from '../config.js';
import themeManager from '../systems/ThemeManager.js';

const C = GAME_CONFIG.colors;

// Quantos aviões cabem como ícone antes de virar "+N"
const MAX_LIFE_ICONS = 5;

export default class HUD {
  constructor(scene) {
    this.scene = scene;
    this.font = themeManager.font;
    // No retrô as barras são retângulos duros; no neon, arredondados
    this.barRadius = themeManager.current.roundedUi ? 3 : 0;
    this.container = scene.add.container(0, 0).setDepth(100).setScrollFactor(0);

    // ---------- Coluna esquerda: vida, arma, aviões, bombas ----------
    this.hpLabel = this.makeText(16, 10, '', 11, '#9fb3c8', 0, 0);
    this.weaponText = this.makeText(16, 40, 'METRALHADORA', 12, '#9fb3c8', 0, 0);

    // Aviões restantes: miniaturas do próprio sprite do jogador,
    // como no painel do River Raid original.
    this.livesIcons = [];
    for (let i = 0; i < MAX_LIFE_ICONS; i++) {
      // setDisplaySize (e não setScale) porque o sprite do jogador tem
      // tamanhos diferentes nos dois temas — o ícone fica igual nos dois
      const icon = scene.add.image(24 + i * 18, 66, 'player')
        .setScrollFactor(0).setVisible(false);
      icon.setDisplaySize(16, 16);
      this.livesIcons.push(icon);
    }
    // Acima de MAX_LIFE_ICONS mostra "+N" em vez de encher a tela
    this.livesOverflow = this.makeText(24 + MAX_LIFE_ICONS * 18, 59, '', 12, '#ffd54f', 0, 0);

    this.bombIcon = scene.add.image(24, 96, 'bomb-icon').setScrollFactor(0);
    this.bombText = this.makeText(40, 88, '×1', 14, '#ffffff', 0, 0);

    // Barra de tempo do disparo duplo (abaixo das bombas)
    this.powerBarBg = scene.add.rectangle(16, 116, 120, 6, 0x000000, 0.5)
      .setOrigin(0, 0.5).setVisible(false);
    this.powerBarFill = scene.add.rectangle(16, 116, 120, 6, C.yellow, 1)
      .setOrigin(0, 0.5).setVisible(false);

    // ---------- Coluna direita: pontuação e setor ----------
    this.scoreText = this.makeText(GAME_CONFIG.width - 16, 12, '0', 22, '#ffffff', 1, 0);
    this.sectorText = this.makeText(GAME_CONFIG.width - 16, 40, 'SETOR 1', 13, '#00e5ff', 1, 0);
    this.biomeText = this.makeText(GAME_CONFIG.width - 16, 58, '', 11, '#9fb3c8', 1, 0);

    // ---------- Centro: objetivo, combo, avisos ----------
    this.missionText = this.makeText(GAME_CONFIG.width / 2, 12, '', 12, '#9fb3c8', 0.5, 0);

    this.comboText = this.makeText(GAME_CONFIG.width / 2, 56, '', 18, '#ffd54f', 0.5, 0)
      .setVisible(false).setStroke('#050d1a', 4);
    this.comboTween = null;

    this.lowFuelText = this.makeText(GAME_CONFIG.width / 2, 120, '⚠ COMBUSTÍVEL BAIXO', 16, '#ffd54f', 0.5, 0)
      .setVisible(false);

    // Barra de chefe (visível apenas durante a luta)
    this.bossNameText = this.makeText(GAME_CONFIG.width / 2, 88, '', 13, '#ff5252', 0.5, 0)
      .setVisible(false).setStroke('#050d1a', 3);
    this.bossBarBg = scene.add.rectangle(GAME_CONFIG.width / 2, 106, 304, 10, 0x000000, 0.6)
      .setStrokeStyle(1, C.red, 0.8).setVisible(false);
    this.bossBarFill = scene.add.rectangle(GAME_CONFIG.width / 2 - 150, 106, 300, 6, C.red, 1)
      .setOrigin(0, 0.5).setVisible(false);

    // Anúncio central (SETOR CONCLUÍDO, etc.)
    this.announceText = this.makeText(GAME_CONFIG.width / 2, 340, '', 30, '#00e5ff', 0.5, 0)
      .setVisible(false).setStroke('#050d1a', 6);
    this.announceQueue = [];
    this.announceBusy = false;

    // Caixa de dica do tutorial
    this.tipBg = scene.add.rectangle(GAME_CONFIG.width / 2, 660, 420, 40, 0x000000, 0.55)
      .setStrokeStyle(1, C.cyan, 0.6).setVisible(false);
    this.tipText = this.makeText(GAME_CONFIG.width / 2, 660, '', 16, '#ffffff', 0.5, 0)
      .setVisible(false).setWordWrapWidth(400);

    // Gráficos das barras (redesenhados no update)
    this.bars = scene.add.graphics();

    // ---------- Rodapé: medidor clássico E —— FUEL —— F ----------
    this.retroFuelBg = scene.add.rectangle(GAME_CONFIG.width / 2, GAME_CONFIG.height - 24, 380, 24, 0x000000, 0.85)
      .setStrokeStyle(2, C.green, 0.8);
    this.retroFuelLabelE = this.makeText(GAME_CONFIG.width / 2 - 170, GAME_CONFIG.height - 34, 'E', 14, '#ff5252', 0, 0);
    this.retroFuelLabelTitle = this.makeText(GAME_CONFIG.width / 2, GAME_CONFIG.height - 34, 'FUEL', 13, '#2ecc71', 0.5, 0);
    this.retroFuelLabelF = this.makeText(GAME_CONFIG.width / 2 + 160, GAME_CONFIG.height - 34, 'F', 14, '#2ecc71', 1, 0);

    this.container.add([
      this.retroFuelBg, this.retroFuelLabelE, this.retroFuelLabelTitle, this.retroFuelLabelF,
      this.scoreText, this.sectorText, this.biomeText, this.weaponText, this.hpLabel,
      ...this.livesIcons, this.livesOverflow,
      this.bombIcon, this.bombText, this.lowFuelText, this.announceText,
      this.comboText, this.missionText,
      this.bossNameText, this.bossBarBg, this.bossBarFill,
      this.tipBg, this.tipText, this.powerBarBg, this.powerBarFill, this.bars,
    ]);
  }

  makeText(x, y, content, size, color, originX = 0, originY = 0) {
    return this.scene.add.text(x, y, content, {
      fontFamily: this.font, fontSize: `${size}px`, color,
    }).setOrigin(originX, originY);
  }

  // ----------------------------------------------------------
  // Atualização por frame
  // ----------------------------------------------------------
  update(state) {
    // state: { hp, maxHp, fuel, maxFuel, score, sector, bombs,
    //          doubleShotFraction, lowFuel, mission, biome, time }
    const g = this.bars;
    g.clear();

    // Barra de vida
    const hpFrac = state.hp / state.maxHp;
    this.drawBar(g, 16, 22, 170, 12, hpFrac, this.barColor(hpFrac));
    this.hpLabel.setText(`VIDA ${Math.ceil(state.hp)}`);

    // Medidor de combustível do rodapé (único do jogo)
    const fuelFrac = state.fuel / state.maxFuel;
    const fuelBlink = state.lowFuel && Math.sin(state.time / 130) > 0;
    const barX = GAME_CONFIG.width / 2 - 145;
    const barY = GAME_CONFIG.height - 29;
    const barW = 290;
    const barH = 10;
    g.fillStyle(0x1a2a3a, 1);
    g.fillRect(barX, barY, barW, barH);
    g.fillStyle(state.lowFuel ? (fuelBlink ? C.red : C.yellow) : C.green, 1);
    g.fillRect(barX, barY, barW * Phaser.Math.Clamp(fuelFrac, 0, 1), barH);

    this.scoreText.setText(state.score.toLocaleString('pt-BR'));
    this.sectorText.setText(`SETOR ${state.sector}`);
    this.bombText.setText(`×${state.bombs}`);
    if (state.biome !== undefined) this.biomeText.setText(state.biome);
    if (state.lives !== undefined) this.setLives(state.lives);

    // Arma atual + tempo restante do disparo duplo
    if (state.doubleShotFraction > 0) {
      this.weaponText.setText('DISPARO DUPLO');
      this.weaponText.setColor('#ffd54f');
      this.powerBarBg.setVisible(true);
      this.powerBarFill.setVisible(true);
      this.powerBarFill.width = 120 * state.doubleShotFraction;
    } else {
      this.weaponText.setText('METRALHADORA');
      this.weaponText.setColor('#9fb3c8');
      this.powerBarBg.setVisible(false);
      this.powerBarFill.setVisible(false);
    }

    this.lowFuelText.setVisible(state.lowFuel && fuelBlink);

    // Objetivo da missão (linha curta)
    if (state.mission !== undefined) this.missionText.setText(state.mission);
  }

  drawBar(g, x, y, w, h, fraction, color) {
    const frac = Phaser.Math.Clamp(fraction, 0, 1);
    const r = this.barRadius;
    g.fillStyle(0x000000, 0.55);
    g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 1);
    g.fillStyle(0x1a2a3a, 1);
    g.fillRoundedRect(x, y, w, h, r);
    if (frac > 0) {
      g.fillStyle(color, 1);
      g.fillRoundedRect(x, y, Math.max(4, w * frac), h, r);
    }
  }

  barColor(fraction) {
    if (fraction > 0.5) return C.green;
    if (fraction > 0.25) return C.yellow;
    return C.red;
  }

  /**
   * Aviões restantes (o em voo NÃO é contado como reserva).
   * Acima de MAX_LIFE_ICONS o excedente vira "+N".
   */
  setLives(lives) {
    const spare = Math.max(0, lives - 1);
    const shown = Math.min(spare, MAX_LIFE_ICONS);
    this.livesIcons.forEach((icon, i) => icon.setVisible(i < shown));
    this.livesOverflow.setText(spare > MAX_LIFE_ICONS ? `+${spare - MAX_LIFE_ICONS}` : '');
  }

  // ----------------------------------------------------------
  // Anúncios centrais em fila (não se sobrepõem)
  // ----------------------------------------------------------
  announce(text, color = '#00e5ff', holdMs = 1400) {
    this.announceQueue.push({ text, color, holdMs });
    if (!this.announceBusy) this.nextAnnounce();
  }

  nextAnnounce() {
    const item = this.announceQueue.shift();
    if (!item) { this.announceBusy = false; return; }
    this.announceBusy = true;

    const t = this.announceText;
    t.setText(item.text).setColor(item.color).setVisible(true);
    t.setScale(0.6).setAlpha(0);
    this.scene.tweens.add({
      targets: t,
      scale: 1,
      alpha: 1,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.scene.time.delayedCall(item.holdMs, () => {
          this.scene.tweens.add({
            targets: t,
            alpha: 0,
            y: 300,
            duration: 320,
            onComplete: () => {
              t.setVisible(false).setY(340);
              this.nextAnnounce();
            },
          });
        });
      },
    });
  }

  // ----------------------------------------------------------
  // Dicas do tutorial
  // ----------------------------------------------------------
  showTip(text) {
    this.tipText.setText(text);
    this.tipBg.setVisible(true);
    this.tipText.setVisible(true);
    this.tipBg.setAlpha(0);
    this.tipText.setAlpha(0);
    this.scene.tweens.add({ targets: [this.tipBg, this.tipText], alpha: 1, duration: 200 });
  }

  hideTip() {
    this.scene.tweens.add({
      targets: [this.tipBg, this.tipText],
      alpha: 0,
      duration: 200,
      onComplete: () => {
        this.tipBg.setVisible(false);
        this.tipText.setVisible(false);
      },
    });
  }

  // ----------------------------------------------------------
  // Popup de pontuação flutuante (camada de UI)
  // ----------------------------------------------------------
  popup(x, y, text, color = '#ffffff') {
    const p = this.scene.add.text(x, y, text, {
      fontFamily: this.font, fontSize: '15px', fontStyle: 'bold', color,
      stroke: '#050d1a', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(95);
    this.scene.tweens.add({
      targets: p,
      y: y - 42,
      alpha: { from: 1, to: 0 },
      duration: 750,
      ease: 'Cubic.easeOut',
      onComplete: () => p.destroy(),
    });
  }

  // ----------------------------------------------------------
  // Combo de abates (some quando o multiplicador volta a 1)
  // ----------------------------------------------------------
  setCombo(mult) {
    if (mult > 1) {
      const label = `COMBO x${mult}`;
      if (this.comboText.text !== label) {
        this.comboText.setText(label);
        // Tween de escala discreto a cada aumento
        if (this.comboTween) this.comboTween.stop();
        this.comboText.setScale(1.3);
        this.comboTween = this.scene.tweens.add({
          targets: this.comboText, scale: 1, duration: 180, ease: 'Cubic.easeOut',
        });
      }
      this.comboText.setVisible(true);
    } else {
      this.comboText.setVisible(false);
    }
  }

  // ----------------------------------------------------------
  // Barra de chefe (controlada por src/entities/Boss.js)
  // ----------------------------------------------------------
  showBossBar(name) {
    this.bossNameText.setText(name).setVisible(true);
    this.bossBarBg.setVisible(true);
    this.bossBarFill.setVisible(true);
    this.updateBossBar(1);
  }

  updateBossBar(fraction) {
    const frac = Phaser.Math.Clamp(fraction, 0, 1);
    this.bossBarFill.width = 300 * frac;
  }

  hideBossBar() {
    this.bossNameText.setVisible(false);
    this.bossBarBg.setVisible(false);
    this.bossBarFill.setVisible(false);
  }
}
