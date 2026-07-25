// ============================================================
// GameOverScene — estatísticas da partida, recorde e ações.
// Recebe os dados via init (vindos de GameScene.finishGame).
// ============================================================

import viewport from '../systems/Viewport.js';
import { GAME_CONFIG } from '../config.js';
import audioManager from '../systems/AudioManager.js';
import textButton from '../ui/textButton.js';
import themeManager from '../systems/ThemeManager.js';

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
    if (s.isRecord) {
      const record = this.add.text(W / 2, 154, '★ NOVO RECORDE! ★', {
        fontFamily: themeManager.font, fontSize: '20px', fontStyle: 'bold', color: '#ffd54f',
      }).setOrigin(0.5);
      this.tweens.add({
        targets: record, alpha: 0.35, duration: 500, yoyo: true, repeat: -1,
      });
    }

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
    textButton(this, W / 2, 760, 'JOGAR NOVAMENTE', () => {
      this.scene.start('Game', { difficulty: s.difficulty });
    });
    textButton(this, W / 2, 828, 'MENU PRINCIPAL', () => {
      this.scene.start('Menu');
    }, { color: 0x9fb3c8 });
  }

  formatTime(ms) {
    const total = Math.floor(ms / 1000);
    const min = Math.floor(total / 60);
    const sec = `${total % 60}`.padStart(2, '0');
    return `${min}:${sec}`;
  }
}
