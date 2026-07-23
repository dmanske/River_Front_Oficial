// ============================================================
// MenuScene — tela inicial: título centralizado, Jogar,
// seleção de dificuldade, Configurações, Como Jogar, recorde
// e créditos, sobre um fundo animado de água e sobrevoos.
// ============================================================

import { GAME_CONFIG } from '../config.js';
import saveManager from '../systems/SaveManager.js';
import audioManager from '../systems/AudioManager.js';

const C = GAME_CONFIG.colors;

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    audioManager.init(this);

    this.overlay = null; // painel modal aberto (configurações/ajuda)
    this.buildBackground();
    this.buildTitle();
    this.buildMenu();
    this.buildFooter();
    this.startAmbientAnimations();
  }

  // ----------------------------------------------------------
  // Fundo: gradiente escuro + espuma descendo + sobrevoos
  // ----------------------------------------------------------
  buildBackground() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x0a1a30, 0x0a1a30, 0x050d1a, 0x050d1a, 1);
    g.fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);
    // Brilho ciano difuso no centro
    g.fillStyle(0x00e5ff, 0.045);
    g.fillCircle(GAME_CONFIG.width / 2, 300, 260);

    // Espuma à deriva (pool simples atualizado no update)
    this.foamPool = [];
    for (let i = 0; i < 14; i++) {
      const foam = this.add.image(
        Phaser.Math.Between(0, GAME_CONFIG.width),
        Phaser.Math.Between(0, GAME_CONFIG.height),
        'foam'
      ).setAlpha(0.5);
      foam.speed = Phaser.Math.Between(20, 60);
      this.foamPool.push(foam);
    }
  }

  startAmbientAnimations() {
    // Aeronaves cruzam o céu do menu de tempos em tempos
    this.time.addEvent({
      delay: 5200,
      loop: true,
      callback: () => this.flybyPlane(),
    });
    this.time.delayedCall(1200, () => this.flybyPlane());
  }

  flybyPlane() {
    const fromLeft = Math.random() < 0.5;
    const y = Phaser.Math.Between(120, 420);
    const plane = this.add.image(fromLeft ? -40 : GAME_CONFIG.width + 40, y, 'player')
      .setScale(0.55)
      .setAlpha(0.35)
      .setAngle(fromLeft ? 90 : -90);
    this.tweens.add({
      targets: plane,
      x: fromLeft ? GAME_CONFIG.width + 60 : -60,
      duration: Phaser.Math.Between(3500, 5200),
      ease: 'Sine.easeInOut',
      onComplete: () => plane.destroy(),
    });
  }

  // ----------------------------------------------------------
  // Título centralizado (nome vem de GAME_CONFIG — troca fácil)
  // ----------------------------------------------------------
  buildTitle() {
    const cx = GAME_CONFIG.width / 2;

    this.titleText = this.add.text(cx, 150, GAME_CONFIG.title, {
      fontFamily: '"Segoe UI", Arial, sans-serif',
      fontSize: '58px',
      fontStyle: 'bold',
      color: '#00e5ff',
      stroke: '#050d1a',
      strokeThickness: 6,
    }).setOrigin(0.5);
    this.titleText.setShadow(0, 0, '#00e5ff', 18, true, true);

    this.add.text(cx, 205, GAME_CONFIG.subtitle, {
      fontFamily: '"Segoe UI", Arial, sans-serif',
      fontSize: '26px',
      color: '#ffd54f',
      letterSpacing: 10,
    }).setOrigin(0.5);

    // Linhas decorativas
    const g = this.add.graphics();
    g.lineStyle(2, C.cyan, 0.6);
    g.lineBetween(cx - 190, 235, cx + 190, 235);
    g.fillStyle(C.cyan, 1);
    g.fillTriangle(cx - 196, 235, cx - 186, 231, cx - 186, 239);
    g.fillTriangle(cx + 196, 235, cx + 186, 231, cx + 186, 239);

    // Pulso discreto do título
    this.tweens.add({
      targets: this.titleText,
      scale: { from: 1, to: 1.03 },
      duration: 1600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Recorde
    const hs = saveManager.data.highScore;
    this.add.text(cx, 262, hs > 0 ? `RECORDE: ${hs.toLocaleString('pt-BR')}` : 'Nenhum recorde ainda — boa primeira missão!', {
      fontFamily: '"Segoe UI", Arial, sans-serif',
      fontSize: '16px',
      color: hs > 0 ? '#2ecc71' : '#9fb3c8',
    }).setOrigin(0.5);
  }

  // ----------------------------------------------------------
  // Botões do menu
  // ----------------------------------------------------------
  buildMenu() {
    const cx = GAME_CONFIG.width / 2;

    this.makeButton(cx, 340, 240, 54, 'JOGAR', () => this.startGame(), { primary: true, fontSize: 24 });

    // Seleção de dificuldade
    this.add.text(cx, 420, 'DIFICULDADE', {
      fontFamily: '"Segoe UI", Arial, sans-serif',
      fontSize: '14px',
      color: '#9fb3c8',
    }).setOrigin(0.5);

    this.diffButtons = {};
    const keys = Object.keys(GAME_CONFIG.difficulties);
    keys.forEach((key, i) => {
      const x = cx + (i - 1) * 130;
      this.diffButtons[key] = this.makeButton(x, 458, 120, 40,
        GAME_CONFIG.difficulties[key].label,
        () => this.selectDifficulty(key),
        { fontSize: 16 });
    });
    this.refreshDifficultyButtons();

    this.makeButton(cx, 540, 240, 46, 'CONFIGURAÇÕES', () => this.openSettings(), { fontSize: 17 });
    this.makeButton(cx, 598, 240, 46, 'COMO JOGAR', () => this.openHelp(), { fontSize: 17 });
  }

  buildFooter() {
    const cx = GAME_CONFIG.width / 2;
    this.add.text(cx, 910, `${GAME_CONFIG.title}: ${GAME_CONFIG.subtitle} — MVP`, {
      fontFamily: '"Segoe UI", Arial, sans-serif',
      fontSize: '13px',
      color: '#9fb3c8',
    }).setOrigin(0.5);
    this.add.text(cx, 932, 'Arte placeholder procedural • sem assets externos', {
      fontFamily: '"Segoe UI", Arial, sans-serif',
      fontSize: '12px',
      color: '#5a6a7a',
    }).setOrigin(0.5);
  }

  selectDifficulty(key) {
    saveManager.setDifficulty(key);
    this.refreshDifficultyButtons();
  }

  refreshDifficultyButtons() {
    const current = saveManager.data.difficulty;
    Object.entries(this.diffButtons).forEach(([key, btn]) => {
      btn.setToggleState(key === current);
    });
  }

  startGame() {
    this.scene.start('Game', { difficulty: saveManager.data.difficulty });
  }

  // ----------------------------------------------------------
  // Fábrica de botões (retângulo + texto + estados visuais)
  // ----------------------------------------------------------
  makeButton(x, y, w, h, label, onClick, opts = {}) {
    const container = this.add.container(x, y);
    const bg = this.add.graphics();
    const text = this.add.text(0, 0, label, {
      fontFamily: '"Segoe UI", Arial, sans-serif',
      fontSize: `${opts.fontSize || 18}px`,
      fontStyle: 'bold',
      color: opts.primary ? '#050d1a' : '#ffffff',
    }).setOrigin(0.5);

    let toggleActive = false;

    const draw = (state) => {
      bg.clear();
      const primary = opts.primary;
      let fill = primary ? C.cyan : 0x0e2438;
      let alpha = 1;
      let lineAlpha = primary ? 1 : 0.55;

      if (state === 'hover') { lineAlpha = 1; if (!primary) fill = 0x16344e; }
      if (state === 'down') { fill = primary ? 0x00b8cc : 0x0a1a2c; }
      if (state === 'active') { fill = 0x16344e; lineAlpha = 1; }

      bg.fillStyle(fill, alpha);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
      bg.lineStyle(2, C.cyan, lineAlpha);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
    };
    draw('normal');

    container.add([bg, text]);
    container.setSize(w, h);
    container.setInteractive({ useHandCursor: true });

    container.on('pointerover', () => draw('hover'));
    container.on('pointerout', () => draw(toggleActive ? 'active' : 'normal'));
    container.on('pointerdown', () => draw('down'));
    container.on('pointerup', () => {
      draw(toggleActive ? 'active' : 'hover');
      audioManager.playSfx('ui-click');
      onClick();
    });

    // API extra para botões de seleção (dificuldade) e labels dinâmicos
    container.setToggleState = (isActive) => {
      toggleActive = isActive;
      draw(isActive ? 'active' : 'normal');
    };
    container.setLabel = (newLabel) => text.setText(newLabel);

    return container;
  }

  // ----------------------------------------------------------
  // Painéis modais (Configurações / Como Jogar)
  // ----------------------------------------------------------
  makePanel(titleText, height) {
    this.closeOverlay(); // garante um painel por vez

    const cx = GAME_CONFIG.width / 2;
    const cy = GAME_CONFIG.height / 2;
    const container = this.add.container(0, 0).setDepth(100);

    const dim = this.add.rectangle(cx, cy, GAME_CONFIG.width, GAME_CONFIG.height, 0x000000, 0.72)
      .setInteractive(); // bloqueia cliques no fundo
    const panel = this.add.graphics();
    panel.fillStyle(0x0a1a30, 0.98);
    panel.fillRoundedRect(cx - 230, cy - height / 2, 460, height, 14);
    panel.lineStyle(2, C.cyan, 0.7);
    panel.strokeRoundedRect(cx - 230, cy - height / 2, 460, height, 14);

    const title = this.add.text(cx, cy - height / 2 + 34, titleText, {
      fontFamily: '"Segoe UI", Arial, sans-serif',
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#00e5ff',
    }).setOrigin(0.5);

    container.add([dim, panel, title]);
    this.overlay = container;
    return { container, cx, cy };
  }

  closeOverlay() {
    if (this.overlay) {
      this.overlay.destroy();
      this.overlay = null;
    }
  }

  openSettings() {
    const { container, cx, cy } = this.makePanel('CONFIGURAÇÕES', 620);
    const top = cy - 250;
    let row = 0;
    const rowY = (i) => top + i * 50;

    const label = (text, i) => this.add.text(cx - 205, rowY(i), text, {
      fontFamily: '"Segoe UI", Arial, sans-serif', fontSize: '16px', color: '#ffffff',
    }).setOrigin(0, 0.5);

    // Linha de volume com steppers [−] valor [+]
    const volumeRow = (name, key, i) => {
      const value = this.add.text(cx + 68, rowY(i), '', {
        fontFamily: '"Segoe UI", Arial, sans-serif', fontSize: '16px', color: '#ffd54f',
      }).setOrigin(0.5);
      const refresh = () => {
        value.setText(`${Math.round(saveManager.data.settings[key] * 100)}%`);
        audioManager.refreshMusicVolume();
      };
      const step = (delta) => {
        const cur = saveManager.data.settings[key];
        saveManager.setSetting(key, Phaser.Math.Clamp(Math.round((cur + delta) * 10) / 10, 0, 1));
        refresh();
      };
      container.add([label(name, i), value,
        this.makeSmallStepper(cx + 12, rowY(i), '−', () => step(-0.1)),
        this.makeSmallStepper(cx + 124, rowY(i), '+', () => step(0.1)),
      ]);
      refresh();
    };

    // Linha de toggle (LIGADO/DESLIGADO)
    const toggleRow = (name, key, i) => {
      const value = this.add.text(0, 0, '', {
        fontFamily: '"Segoe UI", Arial, sans-serif', fontSize: '13px', fontStyle: 'bold',
      }).setOrigin(0.5);
      const refresh = () => {
        const on = saveManager.data.settings[key];
        value.setText(on ? 'LIGADO' : 'DESLIGADO');
        value.setColor(on ? '#2ecc71' : '#9fb3c8');
      };
      const btn = this.makeButton(cx + 68, rowY(i), 112, 32, '', () => {
        saveManager.setSetting(key, !saveManager.data.settings[key]);
        audioManager.applyMute();
        refresh();
      }, { fontSize: 13 });
      btn.add(value); // texto centrado dentro do botão
      container.add([label(name, i), btn]);
      refresh();
    };

    volumeRow('Volume geral', 'masterVolume', row++);
    volumeRow('Música', 'musicVolume', row++);
    volumeRow('Efeitos sonoros', 'sfxVolume', row++);
    toggleRow('Mudo', 'muted', row++);
    toggleRow('Reduzir tremor', 'reduceShake', row++);
    toggleRow('Reduzir partículas', 'reduceParticles', row++);
    toggleRow('Disparo automático', 'autoFire', row++);

    // Apagar dados com confirmação em duas etapas
    let armed = false;
    let armTimer = null;
    const eraseBtn = this.makeButton(cx, rowY(row) + 16, 250, 40, 'APAGAR DADOS SALVOS', () => {
      if (!armed) {
        armed = true;
        eraseBtn.setLabel('CONFIRMAR EXCLUSÃO?');
        armTimer = this.time.delayedCall(2500, () => {
          armed = false;
          eraseBtn.setLabel('APAGAR DADOS SALVOS');
        });
        return;
      }
      if (armTimer) armTimer.remove();
      saveManager.eraseAll();
      this.scene.restart();
    }, { fontSize: 15 });
    container.add(eraseBtn);

    container.add(this.makeButton(cx, cy + 268, 200, 44, 'FECHAR', () => this.closeOverlay(), { primary: true, fontSize: 16 }));
  }

  makeSmallStepper(x, y, symbol, onClick) {
    const btn = this.add.container(x, y);
    const bg = this.add.graphics();
    bg.fillStyle(0x16344e, 1);
    bg.fillCircle(0, 0, 16);
    bg.lineStyle(2, C.cyan, 0.7);
    bg.strokeCircle(0, 0, 16);
    const t = this.add.text(0, -1, symbol, {
      fontFamily: '"Segoe UI", Arial, sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#00e5ff',
    }).setOrigin(0.5);
    btn.add([bg, t]);
    btn.setSize(32, 32);
    btn.setInteractive({ useHandCursor: true });
    btn.on('pointerup', onClick);
    return btn;
  }

  openHelp() {
    const { container, cx, cy } = this.makePanel('COMO JOGAR', 560);
    const lines = [
      ['PILOTAR', 'A / D ou ← / → (também WASD)'],
      ['ACELERAR', 'W ou ↑  •  DESACELERAR: S ou ↓'],
      ['DISPARAR', 'Barra de espaço'],
      ['BOMBA', 'Shift esquerdo'],
      ['PAUSAR', 'Esc ou P   •   SOM: M'],
      ['', ''],
      ['NO CELULAR', 'Joystick à esquerda, botões à direita.'],
      ['', ''],
      ['OBJETIVO', 'Avance pelo rio, destrua inimigos,'],
      ['', 'gerencie o combustível e derrube a ponte'],
      ['', 'para concluir o setor.'],
      ['', ''],
      ['DICA', 'Sem combustível o motor falha:'],
      ['', 'colete as cápsulas verdes!'],
    ];

    const textObjs = lines.map(([k, v], i) => {
      const y = cy - 236 + i * 30;
      const keyText = this.add.text(cx - 200, y, k, {
        fontFamily: '"Segoe UI", Arial, sans-serif', fontSize: '15px',
        fontStyle: 'bold', color: '#ffd54f',
      }).setOrigin(0, 0.5);
      const valText = this.add.text(cx - 88, y, v, {
        fontFamily: '"Segoe UI", Arial, sans-serif', fontSize: '15px', color: '#ffffff',
      }).setOrigin(0, 0.5);
      return [keyText, valText];
    }).flat();

    container.add(textObjs);
    container.add(this.makeButton(cx, cy + 236, 200, 44, 'FECHAR', () => this.closeOverlay(), { primary: true, fontSize: 16 }));
  }

  update(time, delta) {
    // Espuma do menu desce continuamente e retorna ao topo
    const dt = delta / 1000;
    for (const foam of this.foamPool) {
      foam.y += foam.speed * dt;
      if (foam.y > GAME_CONFIG.height + 20) {
        foam.y = -20;
        foam.x = Phaser.Math.Between(0, GAME_CONFIG.width);
      }
    }
  }
}
