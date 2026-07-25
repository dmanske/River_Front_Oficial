// ============================================================
// MenuScene — tela inicial: título, Jogar, seleção de dificuldade,
// seleção de ESTILO VISUAL, Configurações, Como Jogar, recorde e
// créditos, sobre um fundo animado de água e sobrevoos.
//
// Trocar o estilo visual regenera todas as texturas e reinicia
// esta cena (ver selectTheme), então o menu já aparece na arte
// nova — é a prévia do tema escolhido.
// ============================================================

import { GAME_CONFIG } from '../config.js';
import saveManager from '../systems/SaveManager.js';
import audioManager from '../systems/AudioManager.js';
import themeManager, { THEMES } from '../systems/ThemeManager.js';
import viewport from '../systems/Viewport.js';
import ScreenEffects from '../ui/ScreenEffects.js';
import TextureFactory from '../systems/TextureFactory.js';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  init(data) {
    // Sinalizado por selectTheme: a arte é refeita antes de montar a tela
    this.regenerateArt = !!(data && data.regenerateArt);
  }

  create() {
    if (this.regenerateArt) {
      const factory = new TextureFactory(this);
      factory.clear();
      factory.generate();
    }

    audioManager.init(this);
    themeManager.applyToCamera(this.cameras.main);

    // Atalhos do tema ativo, usados por toda a cena
    this.font = themeManager.font;
    this.ui = themeManager.ui;
    this.radius = themeManager.current.roundedUi ? 10 : 0;

    this.overlay = null; // painel modal aberto (configurações/ajuda)
    this.buildBackground();
    this.buildTitle();
    this.buildMenu();
    this.buildFooter();
    this.startAmbientAnimations();
  }

  // ----------------------------------------------------------
  // Fundo: base do tema + espuma descendo + sobrevoos
  //
  // O menu é a PRÉVIA do estilo escolhido, então recebe os mesmos
  // efeitos de tela do jogo. No retrô isso é nada (tema limpo); no
  // neon, grade synthwave e halos. Aqui não há rio cobrindo a tela,
  // por isso a camada de fundo do ScreenEffects é habilitada.
  // ----------------------------------------------------------
  buildBackground() {
    const g = this.add.graphics().setDepth(-20);

    if (themeManager.current.uiGlow) {
      // Neon: base arroxeada synthwave + halo difuso
      g.fillGradientStyle(0x1a0b34, 0x1a0b34, 0x05070f, 0x05070f, 1);
      g.fillRect(0, 0, viewport.W, viewport.H);
      g.fillStyle(this.ui.accent, 0.045);
      g.fillCircle(viewport.cx, 300, 260);
    } else {
      // Retrô: o gradiente original do menu, sem halo
      g.fillGradientStyle(0x0a1a30, 0x0a1a30, 0x050d1a, 0x050d1a, 1);
      g.fillRect(0, 0, viewport.W, viewport.H);
    }

    // No retrô não produz nada (todos os efeitos estão em zero)
    this.screenFx = new ScreenEffects(this, { backdrop: true });

    // Espuma à deriva (pool simples atualizado no update)
    this.foamPool = [];
    for (let i = 0; i < 14; i++) {
      const foam = this.add.image(
        Phaser.Math.Between(0, viewport.W),
        Phaser.Math.Between(0, viewport.H),
        'foam'
      ).setAlpha(0.5).setDepth(-15);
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
    const plane = this.add.image(fromLeft ? -40 : viewport.W + 40, y, 'player')
      .setScale(0.55)
      .setAlpha(0.35)
      .setAngle(fromLeft ? 90 : -90);
    this.tweens.add({
      targets: plane,
      x: fromLeft ? viewport.W + 60 : -60,
      duration: Phaser.Math.Between(3500, 5200),
      ease: 'Sine.easeInOut',
      onComplete: () => plane.destroy(),
    });
  }

  // ----------------------------------------------------------
  // Título centralizado (nome vem de GAME_CONFIG — troca fácil)
  // ----------------------------------------------------------
  buildTitle() {
    const cx = viewport.cx;

    this.titleText = this.add.text(cx, 138, GAME_CONFIG.title, {
      fontFamily: this.font,
      fontSize: '58px',
      fontStyle: 'bold',
      color: this.ui.accentText,
      stroke: '#050d1a',
      strokeThickness: 6,
    }).setOrigin(0.5);
    if (themeManager.current.uiGlow) {
      this.titleText.setShadow(0, 0, this.ui.accentText, 18, true, true);
    }

    this.add.text(cx, 190, GAME_CONFIG.subtitle, {
      fontFamily: this.font,
      fontSize: '26px',
      color: '#ffd54f',
    }).setOrigin(0.5);

    // Linhas decorativas
    const g = this.add.graphics();
    g.lineStyle(2, this.ui.accent, 0.6);
    g.lineBetween(cx - 190, 220, cx + 190, 220);
    g.fillStyle(this.ui.accent, 1);
    g.fillTriangle(cx - 196, 220, cx - 186, 216, cx - 186, 224);
    g.fillTriangle(cx + 196, 220, cx + 186, 216, cx + 186, 224);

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
    this.add.text(cx, 246, hs > 0 ? `RECORDE: ${hs.toLocaleString('pt-BR')}` : 'Nenhum recorde ainda — boa primeira missão!', {
      fontFamily: this.font,
      fontSize: '16px',
      color: hs > 0 ? '#2ecc71' : this.ui.dimText,
    }).setOrigin(0.5);
  }

  // ----------------------------------------------------------
  // Botões do menu
  // ----------------------------------------------------------
  buildMenu() {
    const cx = viewport.cx;

    // ---------- Jogar / retomar ----------
    // Com partida salva, CONTINUAR é a ação principal e NOVA MISSÃO fica
    // secundária, para não sobrescrever o progresso por engano.
    const run = saveManager.run;
    if (run) {
      const p = run.players[run.current] || run.players[0];
      const modo = run.twoPlayers ? '2 jogadores • ' : '';
      this.makeButton(cx, 290, 260, 48, 'CONTINUAR MISSÃO', () => this.continueRun(), { primary: true, fontSize: 20 });
      this.add.text(cx, 322, `${modo}Setor ${p.sector} • ${p.score.toLocaleString('pt-BR')} pts • ${p.lives} ${p.lives === 1 ? 'avião' : 'aviões'}`, {
        fontFamily: this.font, fontSize: '12px', color: this.ui.dimText,
      }).setOrigin(0.5);
      this.newGameArmed = false;
      this.newGameBtn = this.makeButton(cx - 62, 356, 116, 36, 'NOVA', () => this.confirmNewGame(), { fontSize: 13 });
      this.playersBtn = this.makeButton(cx + 62, 356, 116, 36, '', () => this.toggleTwoPlayers(), { fontSize: 13 });
    } else {
      this.makeButton(cx, 312, 240, 50, 'JOGAR', () => this.startGame(), { primary: true, fontSize: 24 });
      this.playersBtn = this.makeButton(cx, 358, 200, 34, '', () => this.toggleTwoPlayers(), { fontSize: 13 });
    }
    this.refreshPlayersLabel();

    // ---------- Dificuldade ----------
    // A fileira se adapta à quantidade de presets: com a entrada do
    // Clássico são 4, e posições fixas para 3 jogavam o último fora da tela.
    this.sectionLabel(cx, 392, 'DIFICULDADE');
    this.diffButtons = {};
    const diffKeys = Object.keys(GAME_CONFIG.difficulties);
    const diffW = Math.min(120, Math.floor(500 / diffKeys.length) - 6);
    const diffGap = diffW + 6;
    diffKeys.forEach((key, i) => {
      const x = cx + (i - (diffKeys.length - 1) / 2) * diffGap;
      this.diffButtons[key] = this.makeButton(x, 428, diffW, 40,
        GAME_CONFIG.difficulties[key].label,
        () => this.selectDifficulty(key),
        { fontSize: diffKeys.length > 3 ? 13 : 16 });
    });
    this.refreshDifficultyButtons();

    // ---------- Estilo visual ----------
    this.sectionLabel(cx, 488, 'ESTILO VISUAL');
    this.themeButtons = {};
    const themeKeys = Object.keys(THEMES);
    themeKeys.forEach((key, i) => {
      const x = cx + (i - (themeKeys.length - 1) / 2) * 190;
      this.themeButtons[key] = this.makeButton(x, 524, 180, 42,
        THEMES[key].label,
        () => this.selectTheme(key),
        { fontSize: 15 });
    });

    this.themeHint = this.add.text(cx, 554, themeManager.current.hint, {
      fontFamily: this.font, fontSize: '12px', color: this.ui.dimText,
    }).setOrigin(0.5);
    this.refreshThemeButtons();

    this.buildAircraftPicker(cx);

    // Duas colunas para caber sem empurrar o resto para fora da tela
    this.makeButton(cx - 62, 696, 116, 46, 'RECORDES', () => this.openScores(), { fontSize: 14 });
    this.makeButton(cx + 62, 696, 116, 46, 'AJUSTES', () => this.openSettings(), { fontSize: 14 });
    this.makeButton(cx, 744, 240, 46, 'COMO JOGAR', () => this.openHelp(), { fontSize: 17 });

    // Tela cheia. O navegador só permite entrar em tela cheia a partir
    // de um gesto do usuário, por isso é um botão (e a tecla F) em vez
    // de algo automático ao abrir o jogo.
    this.fullscreenBtn = this.makeButton(cx, 792, 240, 42, '', () => this.toggleFullscreen(), { fontSize: 15 });
    this.refreshFullscreenLabel();
    this.input.keyboard.on('keydown-F', () => this.toggleFullscreen());

    // Sair. Confirmação em duas etapas, como os outros botões sem volta.
    this.quitArmed = false;
    this.quitBtn = this.makeButton(cx, 840, 240, 42, 'SAIR', () => this.confirmQuit(), { fontSize: 15 });
  }

  // ----------------------------------------------------------
  // Recordes e Ficha do Piloto
  //
  // As estatísticas acumuladas já eram gravadas a cada partida, mas
  // nada no jogo as mostrava. Aqui elas ganham uma tela junto do placar.
  // ----------------------------------------------------------
  openScores() {
    const { container, cx, cy } = this.makePanel('RECORDES E FICHA', 700);
    const scores = saveManager.scores;
    const st = saveManager.data.stats;
    let y = cy - 300;

    // ---------- Placar ----------
    const header = (text, yy) => this.add.text(cx - 190, yy, text, {
      fontFamily: this.font, fontSize: '13px', fontStyle: 'bold', color: '#ffd54f',
    }).setOrigin(0, 0.5);
    container.add(header('MELHORES VOOS', y));
    y += 26;

    if (scores.length === 0) {
      container.add(this.add.text(cx, y + 10, 'Nenhum recorde ainda — voe alto.', {
        fontFamily: this.font, fontSize: '13px', color: this.ui.dimText,
      }).setOrigin(0.5));
      y += 40;
    } else {
      scores.forEach((entry, i) => {
        const line = y + i * 26;
        const gold = i === 0 ? '#ffd54f' : '#ffffff';
        container.add(this.add.text(cx - 190, line, `${i + 1}º`, {
          fontFamily: this.font, fontSize: '13px', fontStyle: 'bold', color: gold,
        }).setOrigin(0, 0.5));
        container.add(this.add.text(cx - 158, line, entry.name, {
          fontFamily: this.font, fontSize: '13px', color: gold,
        }).setOrigin(0, 0.5));
        container.add(this.add.text(cx + 74, line, entry.score.toLocaleString('pt-BR'), {
          fontFamily: this.font, fontSize: '13px', fontStyle: 'bold', color: gold,
        }).setOrigin(1, 0.5));
        const diff = GAME_CONFIG.difficulties[entry.difficulty];
        container.add(this.add.text(cx + 190, line, `set.${entry.sector} · ${diff ? diff.label : '—'}`, {
          fontFamily: this.font, fontSize: '11px', color: this.ui.dimText,
        }).setOrigin(1, 0.5));
      });
      y += scores.length * 26 + 16;
    }

    // ---------- Ficha do Piloto ----------
    container.add(header('FICHA DO PILOTO', y));
    y += 24;

    const accuracy = st.shotsFired > 0 ? Math.round((st.shotsHit / st.shotsFired) * 100) : 0;
    const rows = [
      ['Partidas jogadas', `${st.gamesPlayed}`],
      ['Tempo total de voo', this.formatDuration(st.totalPlayTimeMs)],
      ['Maior distância', `${(st.bestDistance / 1000).toFixed(1)} km`],
      ['Inimigos destruídos', `${st.enemiesDestroyed}`],
      ['Pontes derrubadas', `${st.bridgesDestroyed}`],
      ['Chefes derrotados', `${st.bossesDefeated}`],
      ['Objetivos cumpridos', `${st.objectivesCompleted}`],
      ['Melhor combo', `x${st.bestCombo}`],
      ['Precisão geral', `${accuracy}%  (${st.shotsHit}/${st.shotsFired})`],
      ['Combustível coletado', `${Math.floor(st.fuelCollected)}`],
    ];
    rows.forEach(([label, value], i) => {
      const line = y + i * 24;
      container.add(this.add.text(cx - 190, line, label, {
        fontFamily: this.font, fontSize: '12px', color: this.ui.dimText,
      }).setOrigin(0, 0.5));
      container.add(this.add.text(cx + 190, line, value, {
        fontFamily: this.font, fontSize: '12px', fontStyle: 'bold', color: '#ffffff',
      }).setOrigin(1, 0.5));
    });

    container.add(this.makeButton(cx, cy + 308, 200, 44, 'FECHAR', () => this.closeOverlay(), { primary: true, fontSize: 16 }));
  }

  /** Duração legível: usa horas só quando passa de uma hora. */
  formatDuration(ms) {
    const total = Math.floor(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}min`;
    if (m > 0) return `${m}min ${String(s).padStart(2, '0')}s`;
    return `${s}s`;
  }

  /**
   * Sair do jogo, em duas etapas para não fechar por clique acidental.
   */
  confirmQuit() {
    if (!this.quitArmed) {
      this.quitArmed = true;
      this.quitBtn.setLabel('CONFIRMAR SAÍDA?');
      this.time.delayedCall(2500, () => {
        this.quitArmed = false;
        if (this.quitBtn && this.quitBtn.active) this.quitBtn.setLabel('SAIR');
      });
      return;
    }
    this.quitGame();
  }

  /**
   * Encerra a sessão.
   *
   * Um jogo de navegador não controla a própria janela: `window.close()`
   * só funciona em abas abertas por script, e o navegador ignora a
   * chamada em silêncio no caso normal. Então a saída é em camadas:
   * larga a tela cheia, para o áudio, tenta fechar e — se a aba
   * continuar viva — mostra uma tela de despedida honesta em vez de
   * fingir que o botão não fez nada.
   */
  quitGame() {
    if (this.scale.isFullscreen) this.scale.stopFullscreen();
    audioManager.stopAll();

    try {
      window.close();
    } catch (err) {
      // Bloqueado pelo navegador: a tela de despedida cobre o caso
    }

    // Se a aba ainda existe no próximo frame, o fechamento foi negado
    this.time.delayedCall(150, () => {
      if (!this.scene.isActive()) return;
      this.showFarewell();
    });
  }

  /** Tela de despedida: o jogo para, e fechar a aba fica com o usuário. */
  showFarewell() {
    const { container, cx, cy } = this.makePanel('ATÉ A PRÓXIMA', 300);

    const hs = saveManager.data.highScore;
    const lines = [
      hs > 0 ? `Seu recorde: ${hs.toLocaleString('pt-BR')} pontos` : 'Volte para marcar seu primeiro recorde.',
      '',
      'O navegador não permite que a página feche a si mesma,',
      'então basta fechar esta aba.',
    ];

    lines.forEach((text, i) => {
      container.add(this.add.text(cx, cy - 66 + i * 24, text, {
        fontFamily: this.font,
        fontSize: i === 0 ? '16px' : '13px',
        color: i === 0 ? '#2ecc71' : this.ui.dimText,
      }).setOrigin(0.5));
    });

    container.add(this.makeButton(cx, cy + 96, 200, 44, 'VOLTAR', () => {
      this.closeOverlay();
    }, { primary: true, fontSize: 16 }));
  }

  toggleFullscreen() {
    if (this.scale.isFullscreen) this.scale.stopFullscreen();
    else this.scale.startFullscreen();
    // O evento de mudança chega no frame seguinte
    this.time.delayedCall(80, () => this.refreshFullscreenLabel());
  }

  refreshFullscreenLabel() {
    if (!this.fullscreenBtn) return;
    this.fullscreenBtn.setLabel(this.scale.isFullscreen ? 'SAIR DA TELA CHEIA  (F)' : 'TELA CHEIA  (F)');
  }

  /**
   * Escolha de aeronave: setas ‹ › em volta de uma prévia do sprite.
   * As opções mudam com o tema (cor no retrô, modelo no neon), por isso
   * um seletor com prévia em vez de uma fileira de botões — funciona com
   * qualquer quantidade de opções e mostra o que está sendo escolhido.
   */
  buildAircraftPicker(cx) {
    this.sectionLabel(cx, 584, 'AERONAVE');

    this.aircraftPreview = this.add.image(cx, 622, 'player');
    this.aircraftPreview.setDisplaySize(52, 52);

    this.aircraftName = this.add.text(cx, 658, '', {
      fontFamily: this.font, fontSize: '14px', fontStyle: 'bold', color: '#ffd54f',
    }).setOrigin(0.5);

    const options = themeManager.aircraftOptions;
    if (options.length > 1) {
      this.makeButton(cx - 92, 622, 44, 44, '‹', () => this.cycleAircraft(-1), { fontSize: 24 });
      this.makeButton(cx + 92, 622, 44, 44, '›', () => this.cycleAircraft(1), { fontSize: 24 });
    }
    this.refreshAircraft();
  }

  refreshAircraft() {
    const current = themeManager.aircraft;
    const options = themeManager.aircraftOptions;
    const index = options.findIndex((a) => a.id === current.id) + 1;
    this.aircraftName.setText(
      options.length > 1 ? `${current.label}  (${index}/${options.length})` : current.label,
    );
  }

  /** Troca a aeronave e regenera a arte para a prévia refletir a escolha. */
  cycleAircraft(step) {
    const next = themeManager.aircraftAtOffset(step);
    if (!themeManager.setAircraft(next.id)) return;
    this.scene.restart({ regenerateArt: true });
  }

  sectionLabel(x, y, text) {
    return this.add.text(x, y, text, {
      fontFamily: this.font, fontSize: '14px', color: this.ui.dimText,
    }).setOrigin(0.5);
  }

  buildFooter() {
    const cx = viewport.cx;
    this.add.text(cx, 910, `${GAME_CONFIG.title}: ${GAME_CONFIG.subtitle}`, {
      fontFamily: this.font,
      fontSize: '13px',
      color: this.ui.dimText,
    }).setOrigin(0.5);
    this.add.text(cx, 932, 'Homenagem a Carol Shaw e ao River Raid (1982)', {
      fontFamily: this.font,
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

  /** Troca o estilo visual: refaz as texturas e remonta o menu. */
  selectTheme(key) {
    if (!themeManager.set(key)) return; // já era o tema ativo
    this.closeOverlay();
    this.scene.restart({ regenerateArt: true });
  }

  refreshThemeButtons() {
    const current = themeManager.id;
    Object.entries(this.themeButtons).forEach(([key, btn]) => {
      btn.setToggleState(key === current);
    });
  }

  startGame() {
    this.scene.start('Game', {
      difficulty: saveManager.data.difficulty,
      twoPlayers: !!saveManager.data.settings.twoPlayers,
    });
  }

  /**
   * Alterna entre um e dois jogadores. A preferência fica nas settings
   * para o menu abrir do jeito que você deixou.
   */
  toggleTwoPlayers() {
    const atual = !!saveManager.data.settings.twoPlayers;
    saveManager.setSetting('twoPlayers', !atual);
    this.refreshPlayersLabel();
  }

  refreshPlayersLabel() {
    if (!this.playersBtn) return;
    const dois = !!saveManager.data.settings.twoPlayers;
    this.playersBtn.setLabel(dois ? '2 JOGADORES' : '1 JOGADOR');
  }

  /** Retoma a partida salva (a GameScene aplica o estado no create). */
  continueRun() {
    this.scene.start('Game', { resume: true });
  }

  /**
   * Começar de novo apaga a partida salva, então pede confirmação em
   * duas etapas — o mesmo padrão do "apagar dados".
   */
  confirmNewGame() {
    if (!this.newGameArmed) {
      this.newGameArmed = true;
      this.newGameBtn.setLabel('APAGAR PROGRESSO?');
      this.time.delayedCall(2500, () => {
        this.newGameArmed = false;
        if (this.newGameBtn && this.newGameBtn.active) this.newGameBtn.setLabel('NOVA MISSÃO');
      });
      return;
    }
    saveManager.clearRun();
    this.startGame();
  }

  // ----------------------------------------------------------
  // Fábrica de botões (retângulo + texto + estados visuais)
  // ----------------------------------------------------------
  makeButton(x, y, w, h, label, onClick, opts = {}) {
    const accent = this.ui.accent;
    const container = this.add.container(x, y);
    const bg = this.add.graphics();
    const text = this.add.text(0, 0, label, {
      fontFamily: this.font,
      fontSize: `${opts.fontSize || 18}px`,
      fontStyle: 'bold',
      color: opts.primary ? '#050d1a' : '#ffffff',
    }).setOrigin(0.5);

    let toggleActive = false;

    const draw = (state) => {
      bg.clear();
      const primary = opts.primary;
      let fill = primary ? accent : 0x0e2438;
      let lineAlpha = primary ? 1 : 0.55;

      if (state === 'hover') { lineAlpha = 1; if (!primary) fill = 0x16344e; }
      if (state === 'down') { fill = primary ? 0x00b8cc : 0x0a1a2c; }
      if (state === 'active') { fill = 0x16344e; lineAlpha = 1; }

      bg.fillStyle(fill, 1);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, this.radius);
      bg.lineStyle(2, accent, lineAlpha);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, this.radius);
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

    // API extra para botões de seleção (dificuldade/estilo) e labels dinâmicos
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

    const cx = viewport.cx;
    const cy = viewport.cy;
    const container = this.add.container(0, 0).setDepth(100);

    const dim = this.add.rectangle(cx, cy, viewport.W, viewport.H, 0x000000, 0.72)
      .setInteractive(); // bloqueia cliques no fundo
    const panel = this.add.graphics();
    panel.fillStyle(0x0a1a30, 0.98);
    panel.fillRoundedRect(cx - 230, cy - height / 2, 460, height, this.radius + 4);
    panel.lineStyle(2, this.ui.accent, 0.7);
    panel.strokeRoundedRect(cx - 230, cy - height / 2, 460, height, this.radius + 4);

    const title = this.add.text(cx, cy - height / 2 + 34, titleText, {
      fontFamily: this.font,
      fontSize: '22px',
      fontStyle: 'bold',
      color: this.ui.accentText,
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
      fontFamily: this.font, fontSize: '16px', color: '#ffffff',
    }).setOrigin(0, 0.5);

    // Linha de volume com steppers [−] valor [+]
    const volumeRow = (name, key, i) => {
      const value = this.add.text(cx + 68, rowY(i), '', {
        fontFamily: this.font, fontSize: '16px', color: '#ffd54f',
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
        fontFamily: this.font, fontSize: '13px', fontStyle: 'bold',
      }).setOrigin(0.5);
      const refresh = () => {
        const on = saveManager.data.settings[key];
        value.setText(on ? 'LIGADO' : 'DESLIGADO');
        value.setColor(on ? '#2ecc71' : this.ui.dimText);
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
    volumeRow('Efeitos sonoros', 'sfxVolume', row++);
    toggleRow('Mudo', 'muted', row++);
    toggleRow('Reduzir tremor', 'reduceShake', row++);
    toggleRow('Reduzir partículas', 'reduceParticles', row++);
    toggleRow('Disparo automático', 'autoFire', row++);

    // Estilo visual também acessível aqui (atalho para o do menu)
    const themeBtn = this.makeButton(cx + 68, rowY(row), 112, 32, '', () => {
      this.selectTheme(themeManager.nextId());
    }, { fontSize: 12 });
    themeBtn.setLabel(themeManager.current.label);
    container.add([label('Estilo visual', row), themeBtn]);
    row++;

    // Apagar dados com confirmação em duas etapas
    let armed = false;
    let armTimer = null;
    const eraseBtn = this.makeButton(cx, rowY(row) + 8, 250, 40, 'APAGAR DADOS SALVOS', () => {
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
      this.scene.restart({ regenerateArt: true });
    }, { fontSize: 15 });
    container.add(eraseBtn);

    container.add(this.makeButton(cx, cy + 268, 200, 44, 'FECHAR', () => this.closeOverlay(), { primary: true, fontSize: 16 }));
  }

  makeSmallStepper(x, y, symbol, onClick) {
    const btn = this.add.container(x, y);
    const bg = this.add.graphics();
    bg.fillStyle(0x16344e, 1);
    bg.fillCircle(0, 0, 16);
    bg.lineStyle(2, this.ui.accent, 0.7);
    bg.strokeCircle(0, 0, 16);
    const t = this.add.text(0, -1, symbol, {
      fontFamily: this.font, fontSize: '20px', fontStyle: 'bold', color: this.ui.accentText,
    }).setOrigin(0.5);
    btn.add([bg, t]);
    btn.setSize(32, 32);
    btn.setInteractive({ useHandCursor: true });
    btn.on('pointerup', onClick);
    return btn;
  }

  openHelp() {
    // Altura acompanha a lista: com a linha de SAIR, 560 encostava o
    // último texto no botão FECHAR.
    const { container, cx, cy } = this.makePanel('COMO JOGAR', 620);
    const lines = [
      ['PILOTAR', 'A / D ou ← / → (também WASD)'],
      ['ACELERAR', 'W ou ↑  •  DESACELERAR: S ou ↓'],
      ['DISPARAR', 'Barra de espaço'],
      ['BOMBA', 'Shift esquerdo'],
      ['PAUSAR', 'Esc ou P   •   SOM: M'],
      ['TELA CHEIA', 'F (a qualquer momento)'],
      ['SAIR', 'Botão SAIR no menu principal'],
      ['', ''],
      ['NO CELULAR', 'Joystick à esquerda, botões à direita.'],
      ['', ''],
      ['OBJETIVO', 'Avance pelo rio, destrua inimigos,'],
      ['', 'gerencie o combustível e derrube a ponte'],
      ['', 'para concluir o setor.'],
      ['', ''],
      ['DICA', 'Sobrevoe os depósitos FUEL para'],
      ['', 'reabastecer — devagar enche mais rápido.'],
    ];

    const textObjs = lines.map(([k, v], i) => {
      const y = cy - 268 + i * 30;
      const keyText = this.add.text(cx - 200, y, k, {
        fontFamily: this.font, fontSize: '15px',
        fontStyle: 'bold', color: '#ffd54f',
      }).setOrigin(0, 0.5);
      const valText = this.add.text(cx - 88, y, v, {
        fontFamily: this.font, fontSize: '15px', color: '#ffffff',
      }).setOrigin(0, 0.5);
      return [keyText, valText];
    }).flat();

    container.add(textObjs);
    container.add(this.makeButton(cx, cy + 272, 200, 44, 'FECHAR', () => this.closeOverlay(), { primary: true, fontSize: 16 }));
  }

  update(time, delta) {
    // Espuma do menu desce continuamente e retorna ao topo
    const dt = delta / 1000;
    for (const foam of this.foamPool) {
      foam.y += foam.speed * dt;
      if (foam.y > viewport.H + 20) {
        foam.y = -20;
        foam.x = Phaser.Math.Between(0, viewport.W);
      }
    }
  }
}
