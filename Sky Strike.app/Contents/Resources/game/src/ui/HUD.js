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
import viewport from '../systems/Viewport.js';

const C = GAME_CONFIG.colors;

// Quantos aviões cabem como ícone antes de virar "+N"
const MAX_LIFE_ICONS = 5;

export default class HUD {
  constructor(scene) {
    this.scene = scene;
    this.font = themeManager.font;
    // No retrô as barras são retângulos duros; no neon, arredondados
    this.barRadius = themeManager.current.roundedUi ? 3 : 0;
    this.style = themeManager.hud;
    // A HUD é ancorada nas bordas REAIS da tela (não na coluna de jogo):
    // em monitores largos ficaria flutuando no meio do terreno.
    const W = viewport.W;
    const H = viewport.H;
    this.W = W;
    this.H = H;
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
    this.scoreText = this.makeText(W - 16, 12, '0', 22, '#ffffff', 1, 0);
    this.sectorText = this.makeText(W - 16, 40, 'SETOR 1', 13, '#00e5ff', 1, 0);
    this.biomeText = this.makeText(W - 16, 58, '', 11, '#9fb3c8', 1, 0);

    // ---------- Dois jogadores alternados ----------
    // Só aparecem quando o modo está ativo (ver GameScene.twoPlayers)
    this.turnText = this.makeText(viewport.W - 16, 76, '', 12, '#ffd54f', 1, 0)
      .setVisible(false);
    this.rivalText = this.makeText(viewport.W - 16, 94, '', 11, '#9fb3c8', 1, 0)
      .setVisible(false);

    // ---------- Centro: objetivo, combo, avisos ----------
    this.missionText = this.makeText(W / 2, 12, '', 12, '#9fb3c8', 0.5, 0);

    this.comboText = this.makeText(W / 2, 56, '', 18, '#ffd54f', 0.5, 0)
      .setVisible(false).setStroke('#050d1a', 4);
    this.comboTween = null;

    this.lowFuelText = this.makeText(W / 2, 120, '⚠ COMBUSTÍVEL BAIXO', 16, '#ffd54f', 0.5, 0)
      .setVisible(false);

    // Barra de chefe (visível apenas durante a luta)
    this.bossNameText = this.makeText(W / 2, 88, '', 13, '#ff5252', 0.5, 0)
      .setVisible(false).setStroke('#050d1a', 3);
    this.bossBarBg = scene.add.rectangle(W / 2, 106, 304, 10, 0x000000, 0.6)
      .setStrokeStyle(1, C.red, 0.8).setVisible(false);
    this.bossBarFill = scene.add.rectangle(W / 2 - 150, 106, 300, 6, C.red, 1)
      .setOrigin(0, 0.5).setVisible(false);

    // Anúncio central (SETOR CONCLUÍDO, etc.)
    this.announceText = this.makeText(W / 2, 340, '', 30, '#00e5ff', 0.5, 0)
      .setVisible(false).setStroke('#050d1a', 6);
    this.announceQueue = [];
    this.announceBusy = false;

    // Caixa de dica do tutorial
    this.tipBg = scene.add.rectangle(W / 2, 660, 420, 40, 0x000000, 0.55)
      .setStrokeStyle(1, C.cyan, 0.6).setVisible(false);
    this.tipText = this.makeText(W / 2, 660, '', 16, '#ffffff', 0.5, 0)
      .setVisible(false).setWordWrapWidth(400);

    // Gráficos das barras (redesenhados no update)
    this.bars = scene.add.graphics();

    // ---------- Rodapé: medidor clássico E —— FUEL —— F ----------
    // No retrô o painel é o original (0.85 / borda 0.8); no neon fica
    // mais translúcido para o brilho da barra dominar
    this.retroFuelBg = scene.add.rectangle(W / 2, H - 24, 380, 24, 0x000000, this.style.panelAlpha)
      .setStrokeStyle(2, C.green, this.style.glow ? 0.45 : 0.8);
    this.retroFuelLabelE = this.makeText(W / 2 - 170, H - 34, 'E', 14, '#ff5252', 0, 0);
    this.retroFuelLabelTitle = this.makeText(W / 2, H - 34, 'FUEL', 13, '#2ecc71', 0.5, 0);
    this.retroFuelLabelF = this.makeText(W / 2 + 160, H - 34, 'F', 14, '#2ecc71', 1, 0);

    // Só o neon ganha halo de texto; no retrô os números ficam chapados
    if (this.style.glow) {
      this.scoreText.setShadow(0, 0, '#00e5ff', 12, false, true);
      this.sectorText.setShadow(0, 0, '#00e5ff', 8, false, true);
      this.retroFuelLabelTitle.setShadow(0, 0, '#2ecc71', 8, false, true);
    }

    this.container.add([
      this.retroFuelBg, this.retroFuelLabelE, this.retroFuelLabelTitle, this.retroFuelLabelF,
      this.scoreText, this.sectorText, this.biomeText, this.weaponText, this.hpLabel,
      ...this.livesIcons, this.livesOverflow, this.turnText, this.rivalText,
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
    // No Modo Clássico não existe barra de vida — mostrar uma cheia que
    // nunca baixa seria mentira. O aviso ocupa o lugar dela.
    if (state.oneHitKill) {
      this.hpLabel.setText('CLÁSSICO — 1 TOQUE');
      this.hpLabel.setColor('#ff5252');
    } else {
      const hpFrac = state.hp / state.maxHp;
      this.drawBar(g, 16, 22, 170, 12, hpFrac, this.barColor(hpFrac));
      this.hpLabel.setText(`VIDA ${Math.ceil(state.hp)}`);
      this.hpLabel.setColor('#9fb3c8');
    }

    // Medidor de combustível do rodapé (único do jogo)
    const fuelFrac = state.fuel / state.maxFuel;
    const fuelBlink = state.lowFuel && Math.sin(state.time / 130) > 0;
    const barX = this.W / 2 - 145;
    const barY = this.H - 29;
    const barW = 290;
    const barH = 10;
    const fuelColor = state.lowFuel ? (fuelBlink ? C.red : C.yellow) : C.green;
    if (this.style.glow) {
      this.drawBarGlow(g, barX, barY, barW, barH, fuelFrac, fuelColor);
    } else {
      // Medidor original: dois retângulos chapados, sem moldura nem raio
      g.fillStyle(0x1a2a3a, 1);
      g.fillRect(barX, barY, barW, barH);
      g.fillStyle(fuelColor, 1);
      g.fillRect(barX, barY, barW * Phaser.Math.Clamp(fuelFrac, 0, 1), barH);
    }

    this.scoreText.setText(state.score.toLocaleString('pt-BR'));
    this.sectorText.setText(`SETOR ${state.sector}`);
    this.bombText.setText(`×${state.bombs}`);
    if (state.biome !== undefined) this.biomeText.setText(state.biome);
    if (state.lives !== undefined) this.setLives(state.lives);

    // Dois jogadores: de quem é a vez, e o placar do outro
    if (state.turnLabel) {
      this.turnText.setText(state.turnLabel).setVisible(true);
      if (state.rival) {
        this.rivalText.setText(
          `${state.rival.label}: ${state.rival.score.toLocaleString('pt-BR')}  (${state.rival.lives}✈)`,
        ).setVisible(true);
      }
    } else {
      this.turnText.setVisible(false);
      this.rivalText.setVisible(false);
    }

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

  /**
   * Barra de medidor. O retrô usa o desenho ORIGINAL (chapado, de
   * canto reto); o neon acrescenta halo e reflexo. Quem chama não
   * precisa saber qual tema está ativo.
   */
  drawBar(g, x, y, w, h, fraction, color) {
    if (this.style.glow) this.drawBarGlow(g, x, y, w, h, fraction, color);
    else this.drawBarPlain(g, x, y, w, h, fraction, color);
  }

  /** Barra original: fundo, trilha e preenchimento. Não mexer. */
  drawBarPlain(g, x, y, w, h, fraction, color) {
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

  /**
   * NEON — a mesma barra com halo e reflexo. O brilho é feito por
   * passadas de alpha (e não por post-FX) porque a barra é
   * redesenhada todo frame, e assim custa o mesmo no fallback Canvas.
   */
  drawBarGlow(g, x, y, w, h, fraction, color) {
    const frac = Phaser.Math.Clamp(fraction, 0, 1);
    const r = this.barRadius;

    g.fillStyle(0x000000, 0.5);
    g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 1);
    g.fillStyle(0x0d1a26, 0.9);
    g.fillRoundedRect(x, y, w, h, r);
    g.lineStyle(1, color, 0.22);
    g.strokeRoundedRect(x, y, w, h, r);

    if (frac <= 0) return;
    const fw = Math.max(4, w * frac);

    g.fillStyle(color, 0.16);
    g.fillRoundedRect(x - 3, y - 3, fw + 6, h + 6, r + 2);
    g.fillStyle(color, 0.28);
    g.fillRoundedRect(x - 1, y - 1, fw + 2, h + 2, r + 1);
    g.fillStyle(color, 1);
    g.fillRoundedRect(x, y, fw, h, r);
    // Reflexo na metade de cima: o que faz a barra parecer acesa
    g.fillStyle(0xffffff, 0.28);
    g.fillRoundedRect(x + 1, y + 1, fw - 2, Math.max(1, h * 0.35), r);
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

  // ----------------------------------------------------------
  // Redimensionamento da janela
  // ----------------------------------------------------------
  /**
   * Reancora o que depende da largura da tela. A coluna esquerda é
   * ancorada em x fixo, então não precisa de nada — só os elementos
   * centrados e os da direita se movem.
   */
  handleResize() {
    const W = viewport.W;
    const H = viewport.H;
    this.W = W;
    this.H = H;

    const right = [this.scoreText, this.sectorText, this.biomeText];
    right.forEach((t) => t.setX(W - 16));

    const centered = [
      this.missionText, this.comboText, this.lowFuelText, this.bossNameText,
      this.bossBarBg, this.announceText, this.tipBg, this.tipText,
      this.retroFuelBg, this.retroFuelLabelTitle,
    ];
    centered.forEach((o) => o.setX(W / 2));

    this.bossBarFill.setX(W / 2 - 150);
    this.retroFuelLabelE.setX(W / 2 - 170);
    this.retroFuelLabelF.setX(W / 2 + 160);

    // Os elementos do rodapé são posicionados a partir da base
    [this.retroFuelBg].forEach((o) => o.setY(H - 24));
    [this.retroFuelLabelE, this.retroFuelLabelTitle, this.retroFuelLabelF]
      .forEach((o) => o.setY(H - 34));
  }
}
