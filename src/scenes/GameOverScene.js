// ============================================================
// GameOverScene — estatísticas da partida, recorde e ações.
// Recebe os dados via init (vindos de GameScene.finishGame).
// ============================================================

import viewport from '../systems/Viewport.js';
import { GAME_CONFIG } from '../config.js';
import audioManager from '../systems/AudioManager.js';
import textButton from '../ui/textButton.js';
import themeManager from '../systems/ThemeManager.js';
import saveManager, { PILOT_NAME_MAX, sanitizePilotName } from '../systems/SaveManager.js';

// Caracteres que o placar sabe desenhar (mesmo conjunto do sanitizador)
const NAME_CHARS = /^[A-Za-z0-9 .\-]$/;

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  init(data) {
    this.stats = data || {};
  }

  create() {
    audioManager.init(this);
    themeManager.applyToCamera(this.cameras.main);

    // Dimensões REAIS da tela: o painel precisa cobrir o mundo
    // inteiro, que em telas largas é maior que a coluna de jogo.
    const W = viewport.W;
    const H = viewport.H;
    const s = this.stats;

    this.add.rectangle(W / 2, H / 2, W, H, GAME_CONFIG.colors.bg, 1);
    this.add.rectangle(W / 2, H / 2, 430, 800, 0x0a1628, 0.96)
      .setStrokeStyle(2, GAME_CONFIG.colors.red, 0.6);

    this.add.text(W / 2, 110, 'FIM DE JOGO', {
      fontFamily: themeManager.font, fontSize: '36px', fontStyle: 'bold', color: '#ff5252',
    }).setOrigin(0.5);

    // Selo de recorde (pisca discretamente)
    this.recordBadge = this.add.text(W / 2, 154, '', {
      fontFamily: themeManager.font, fontSize: '20px', fontStyle: 'bold', color: '#ffd54f',
    }).setOrigin(0.5).setVisible(false);

    this.add.text(W / 2, 200, `${(s.score || 0).toLocaleString('pt-BR')}`, {
      fontFamily: themeManager.font, fontSize: '46px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5);
    this.add.text(W / 2, 238, `RECORDE  ${(s.highScore || 0).toLocaleString('pt-BR')}`, {
      fontFamily: themeManager.font, fontSize: '15px', color: '#9fb3c8',
    }).setOrigin(0.5);

    // ---------- Estatísticas detalhadas da partida ----------
    const rows = [
      ['OBJETIVO DO SETOR', s.missionDone ? 'CONCLUÍDO' : 'NÃO CONCLUÍDO', s.missionDone ? '#2ecc71' : '#ff5252'],
      ['OBJETIVOS CUMPRIDOS', `${s.objectivesCompleted || 0}`],
      ['DISTÂNCIA', `${((s.distance || 0) / 1000).toFixed(1)} km`],
      ['SETOR ALCANÇADO', `${s.sector || 1}`],
      ['AVIÕES PERDIDOS', `${s.deaths || 0}`],
      ['INIMIGOS DESTRUÍDOS', `${s.kills || 0}`],
      ['PONTES DESTRUÍDAS', `${s.bridgesDestroyed || 0}`],
      ['CHEFES DERROTADOS', `${s.bossesDefeated || 0}`],
      ['COMBO MÁXIMO', `x${s.maxCombo || 1}`],
      ['TIROS (ACERTOS/DISPAROS)', `${s.shotsHit || 0}/${s.shotsFired || 0}`],
      ['PRECISÃO', `${s.accuracy || 0}%`],
      ['COMBUSTÍVEL COLETADO', `+${s.fuelCollected || 0}`],
      ['TEMPO DE VOO', this.formatTime(s.timeMs || 0)],
    ];

    // Espaçamento de 35px: com 13 linhas, a última fica em 712 e não
    // encosta no botão de JOGAR NOVAMENTE (que começa em 734)
    rows.forEach(([label, value, color], i) => {
      const y = 292 + i * 35;
      this.add.text(W / 2 - 190, y, label, {
        fontFamily: themeManager.font, fontSize: '13px', color: '#9fb3c8',
      }).setOrigin(0, 0.5);
      this.add.text(W / 2 + 190, y, value, {
        fontFamily: themeManager.font, fontSize: '13px', fontStyle: 'bold', color: color || '#ffffff',
      }).setOrigin(1, 0.5);
    });

    // ---------- Ações ----------
    this.playAgainBtn = textButton(this, W / 2, 760, 'JOGAR NOVAMENTE', () => {
      this.scene.start('Game', { difficulty: s.difficulty });
    });
    this.menuBtn = textButton(this, W / 2, 828, 'MENU PRINCIPAL', () => {
      this.scene.start('Menu');
    }, { color: 0x9fb3c8 });

    // ---------- Resultado dos dois jogadores ----------
    if (s.twoPlayers && s.results && s.results.length > 1) this.showVersusResult();

    // Fila de recordes: cada jogador que se qualificar entra na vez dele,
    // do maior para o menor, como no fliperama.
    this.pending = (s.results || [{ label: '', score: s.score, sector: s.sector }])
      .slice()
      .sort((a, b) => b.score - a.score);
    this.nextPilotPrompt();
  }

  /** Placar lado a lado e quem venceu, no modo de dois jogadores. */
  showVersusResult() {
    const W = viewport.W;
    const [a, b] = this.stats.results;
    const winner = a.score === b.score ? null : (a.score > b.score ? a : b);

    this.add.text(W / 2, 258, `J1  ${a.score.toLocaleString('pt-BR')}      J2  ${b.score.toLocaleString('pt-BR')}`, {
      fontFamily: themeManager.font, fontSize: '16px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5);
    this.add.text(W / 2, 278, winner ? `${winner.label} VENCE` : 'EMPATE', {
      fontFamily: themeManager.font, fontSize: '14px', fontStyle: 'bold', color: '#ffd54f',
    }).setOrigin(0.5);
  }

  /**
   * Pede o nome do próximo da fila que se qualifica. A qualificação é
   * checada na hora, porque gravar o primeiro pode tirar o segundo do
   * placar.
   */
  nextPilotPrompt() {
    while (this.pending.length > 0) {
      const entry = this.pending.shift();
      if (saveManager.qualifiesForScores(entry.score)) {
        this.askPilotName(entry);
        return;
      }
    }
    // Ninguém mais na fila: libera a tela
    this.playAgainBtn.setVisible(true);
    this.menuBtn.setVisible(true);
    this.showRecordBadge();
  }

  showRecordBadge() {
    const scores = saveManager.scores;
    const isFirst = scores.length > 0 && scores[0].score === (this.stats.score || 0);
    if (!isFirst) return;
    this.recordBadge.setText('★ NOVO RECORDE! ★').setVisible(true);
    this.tweens.add({
      targets: this.recordBadge, alpha: 0.35, duration: 500, yoyo: true, repeat: -1,
    });
  }

  // ==========================================================
  // Entrada do nome do piloto (só quando a pontuação entra no placar)
  //
  // Digitação por teclado, com um botão que abre o campo do sistema
  // como alternativa — é o que faz funcionar também no celular, onde
  // não existe teclado físico para capturar.
  // ==========================================================
  askPilotName(entry) {
    this.currentEntry = entry;
    const W = viewport.W;
    const H = viewport.H;
    const cx = W / 2;
    const cy = H / 2;

    this.pilotName = saveManager.data.lastPilotName || '';
    this.nameConfirmed = false;

    // Trava as ações da tela até o nome ser confirmado, para não sair
    // sem gravar o recorde
    this.playAgainBtn.setVisible(false);
    this.menuBtn.setVisible(false);

    const panel = this.add.container(0, 0).setDepth(200);
    panel.add(this.add.rectangle(cx, cy, W, H, 0x000000, 0.8).setInteractive());
    const box = this.add.rectangle(cx, cy, 440, 300, 0x0a1628, 0.98)
      .setStrokeStyle(2, GAME_CONFIG.colors.yellow, 0.9);
    panel.add(box);

    const quem = entry.label ? `${entry.label} — ` : '';
    panel.add(this.add.text(cx, cy - 112, `★ ${quem}ENTROU NO PLACAR ★`, {
      fontFamily: themeManager.font, fontSize: '20px', fontStyle: 'bold', color: '#ffd54f',
    }).setOrigin(0.5));
    panel.add(this.add.text(cx, cy - 80, `${entry.score.toLocaleString('pt-BR')} pontos`, {
      fontFamily: themeManager.font, fontSize: '15px', color: '#9fb3c8',
    }).setOrigin(0.5));
    panel.add(this.add.text(cx, cy - 44, 'NOME DO PILOTO', {
      fontFamily: themeManager.font, fontSize: '14px', color: '#ffffff',
    }).setOrigin(0.5));

    // Campo: moldura + texto + cursor piscando
    panel.add(this.add.rectangle(cx, cy - 2, 300, 46, 0x050d1a, 1)
      .setStrokeStyle(2, themeManager.ui.accent, 0.8));
    this.nameText = this.add.text(cx, cy - 2, '', {
      fontFamily: themeManager.font, fontSize: '26px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5);
    panel.add(this.nameText);

    this.nameHint = this.add.text(cx, cy + 34, `Digite e aperte ENTER  •  até ${PILOT_NAME_MAX} letras`, {
      fontFamily: themeManager.font, fontSize: '12px', color: '#9fb3c8',
    }).setOrigin(0.5);
    panel.add(this.nameHint);

    panel.add(textButton(this, cx - 78, cy + 92, 'DIGITAR', () => this.promptPilotName(), {
      width: 140, height: 42, fontSize: 15,
    }));
    panel.add(textButton(this, cx + 78, cy + 92, 'CONFIRMAR', () => this.confirmPilotName(), {
      width: 140, height: 42, fontSize: 15, color: GAME_CONFIG.colors.green,
    }));

    this.namePanel = panel;
    this.refreshNameField();

    // Cursor piscando (o tween só mexe no texto do cursor)
    this.cursorOn = true;
    this.cursorTimer = this.time.addEvent({
      delay: 450,
      loop: true,
      callback: () => { this.cursorOn = !this.cursorOn; this.refreshNameField(); },
    });

    this.input.keyboard.on('keydown', this.onNameKey, this);
  }

  onNameKey(event) {
    if (this.nameConfirmed) return;
    if (event.key === 'Enter') { this.confirmPilotName(); return; }
    if (event.key === 'Backspace') {
      this.pilotName = this.pilotName.slice(0, -1);
      this.refreshNameField();
      return;
    }
    if (NAME_CHARS.test(event.key) && this.pilotName.length < PILOT_NAME_MAX) {
      this.pilotName += event.key.toUpperCase();
      this.refreshNameField();
    }
  }

  /** Campo do sistema — caminho para celular, onde não há teclado físico. */
  promptPilotName() {
    const typed = window.prompt('Nome do piloto:', this.pilotName);
    if (typed === null) return; // cancelou
    this.pilotName = sanitizePilotName(typed);
    this.refreshNameField();
  }

  refreshNameField() {
    if (!this.nameText) return;
    const cursor = this.cursorOn && this.pilotName.length < PILOT_NAME_MAX ? '_' : '';
    this.nameText.setText(this.pilotName + cursor);
  }

  confirmPilotName() {
    if (this.nameConfirmed) return;
    this.nameConfirmed = true;

    const entry = this.currentEntry;
    const position = saveManager.addScore({
      name: this.pilotName,          // vazio vira 'PILOTO' no sanitizador
      score: entry.score,
      sector: entry.sector,
      difficulty: this.stats.difficulty,
    });

    if (this.cursorTimer) this.cursorTimer.remove();
    this.input.keyboard.off('keydown', this.onNameKey, this);
    this.namePanel.destroy();

    if (position === 1) {
      this.recordBadge.setText('★ NOVO RECORDE! ★').setVisible(true);
    } else if (position > 1 && !this.recordBadge.visible) {
      this.recordBadge.setText(`${position}º LUGAR NO PLACAR`).setVisible(true);
    }
    audioManager.playSectorBonus();

    // Próximo da fila (no modo de dois jogadores) ou libera a tela
    this.nextPilotPrompt();
  }

  formatTime(ms) {
    const total = Math.floor(ms / 1000);
    const min = Math.floor(total / 60);
    const sec = `${total % 60}`.padStart(2, '0');
    return `${min}:${sec}`;
  }
}
