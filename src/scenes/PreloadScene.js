// ============================================================
// PreloadScene — fábrica de texturas placeholder.
// Nenhum asset externo é necessário: tudo é desenhado com
// Phaser.Graphics e convertido em textura reutilizável.
// Para usar arte final depois, basta carregar arquivos com as
// mesmas chaves antes da geração (o jogo usa o que existir).
// ============================================================

import audioManager from '../systems/AudioManager.js';
import { generateSynthAudio } from '../systems/SynthAudio.js';

export default class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload() {
    // Carrega os sons de 8-bit autênticos
    this.load.audio('sfx-shot', 'assets/audio/sfx-shot.wav');
    this.load.audio('sfx-powerup', 'assets/audio/sfx-powerup.wav');
    this.load.audio('sfx-explosion', 'assets/audio/sfx-explosion.wav');
    this.load.audio('sfx-explosion-big', 'assets/audio/sfx-explosion-big.wav');
    this.load.audio('sfx-engine', 'assets/audio/sfx-engine.wav');
    this.load.audio('sfx-fuel-alert', 'assets/audio/sfx-fuel-alert.wav');
    this.load.audio('sfx-tank-filled', 'assets/audio/sfx-tank-filled.wav');

    // Carrega os sprites de 8-bit originais do River Raid
    this.load.image('player', 'assets/images/jetfighter.png');
    this.load.image('boat', 'assets/images/ship.png');
    this.load.image('heli', 'assets/images/helicopter.png');
    this.load.image('fuel', 'assets/images/fuel.png');
    this.load.image('proj-player', 'assets/images/bullet.png');
    this.load.image('explosion1', 'assets/images/explosion1.png');
    this.load.image('explosion2', 'assets/images/explosion2.png');
    this.load.image('explosion3', 'assets/images/explosion3.png');
  }

  async create() {
    audioManager.init(this);

    // Animação de explosão retro de 3 quadros
    if (!this.anims.exists('explosion-anim')) {
      this.anims.create({
        key: 'explosion-anim',
        frames: [
          { key: 'explosion1' },
          { key: 'explosion2' },
          { key: 'explosion3' },
        ],
        frameRate: 14,
        repeat: 0,
      });
    }

    this.generateTextures();
    try {
      await generateSynthAudio(this); // sons sintetizados; falha aqui = jogo segue mudo
    } catch (err) {
      // Web Audio indisponível ou bloqueado: nenhum problema, AudioManager já tolera isso
    }
    this.scene.start('Menu');
  }

  /** Desenha com Graphics e registra como textura, se ainda não existir. */
  makeTexture(key, width, height, drawFn) {
    if (this.textures.exists(key)) return; // respeita arte final carregada
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    drawFn(g);
    g.generateTexture(key, width, height);
    g.destroy();
  }

  generateTextures() {
    this.makePlayer();
    this.makeShadow();
    this.makeBoat();
    this.makeHeli();
    this.makeTurret();
    this.makeMissileLauncher();
    this.makeWarship();
    this.makeBoss();
    this.makeProjectiles();
    this.makeRock();
    this.makePowerUps();
    this.makeBridge();
    this.makeNature();
    this.makeParticles();
    this.makeIcons();
  }

  // ---------- Aeronave do jogador (48×48, apontando para cima) ----------
  makePlayer() {
    this.makeTexture('player', 48, 48, (g) => {
      // Asas varridas (camada de baixo)
      g.fillStyle(0x3a5a78, 1);
      g.fillTriangle(20, 16, 3, 37, 21, 31);   // esquerda
      g.fillTriangle(28, 16, 45, 37, 27, 31);  // direita
      // Estabilizadores traseiros
      g.fillStyle(0x2e4a64, 1);
      g.fillTriangle(19, 34, 11, 45, 21, 41);
      g.fillTriangle(29, 34, 37, 45, 27, 41);
      // Fuselagem
      g.fillStyle(0xbfd7ea, 1);
      g.fillTriangle(24, 2, 30, 30, 24, 43);
      g.fillTriangle(24, 2, 18, 30, 24, 43);
      // Contorno tecnológico
      g.lineStyle(1.5, 0x00e5ff, 0.9);
      g.strokeTriangle(24, 2, 30, 30, 24, 43);
      g.strokeTriangle(24, 2, 18, 30, 24, 43);
      // Canopy
      g.fillStyle(0x00e5ff, 0.95);
      g.fillEllipse(24, 16, 7, 12);
      g.fillStyle(0xffffff, 0.7);
      g.fillEllipse(23, 13, 3, 5);
      // Brilho dos motores
      g.fillStyle(0xffa040, 1);
      g.fillCircle(20, 42, 2.5);
      g.fillCircle(28, 42, 2.5);
    });
  }

  // ---------- Sombra suave reutilizável ----------
  makeShadow() {
    this.makeTexture('shadow', 48, 20, (g) => {
      g.fillStyle(0x000000, 0.3);
      g.fillEllipse(24, 10, 44, 14);
    });
  }

  // ---------- Barco-patrulha (56×42) ----------
  makeBoat() {
    this.makeTexture('boat', 56, 42, (g) => {
      // Casco
      g.fillStyle(0x4a5a4a, 1);
      g.fillRoundedRect(3, 12, 50, 22, 8);
      g.lineStyle(2, 0x2a352a, 1);
      g.strokeRoundedRect(3, 12, 50, 22, 8);
      // Convés
      g.fillStyle(0x5f705c, 1);
      g.fillRoundedRect(8, 14, 40, 8, 3);
      // Cabine de comando
      g.fillStyle(0x6b7d68, 1);
      g.fillRoundedRect(20, 3, 17, 13, 3);
      g.fillStyle(0x9fd4e8, 0.9); // vigia
      g.fillRect(23, 6, 11, 4);
      // Canhão dianteiro
      g.fillStyle(0x2a352a, 1);
      g.fillRect(45, 19, 9, 4);
      g.fillCircle(45, 21, 3.5);
      // Esteira de espuma na popa
      g.lineStyle(2, 0xffffff, 0.35);
      g.lineBetween(4, 36, 12, 39);
      g.lineBetween(10, 36, 20, 40);
    });
  }

  // ---------- Helicóptero de ataque (46×40) + hélice ----------
  makeHeli() {
    this.makeTexture('heli', 46, 40, (g) => {
      // Cauda
      g.fillStyle(0x5a4a3a, 1);
      g.fillRect(31, 16, 13, 6);
      g.fillTriangle(43, 13, 43, 25, 38, 19); // estabilizador
      // Corpo
      g.fillStyle(0x6b5a41, 1);
      g.fillEllipse(19, 20, 32, 21);
      g.lineStyle(2, 0x3a2f22, 1);
      g.strokeEllipse(19, 20, 32, 21);
      // Cockpit
      g.fillStyle(0x9fd4e8, 0.9);
      g.fillEllipse(9, 19, 10, 12);
      // Metralhadora ventral
      g.fillStyle(0x3a2f22, 1);
      g.fillRect(14, 29, 10, 3);
      // Patins
      g.lineStyle(2, 0x2a2018, 1);
      g.lineBetween(8, 33, 8, 36);
      g.lineBetween(28, 33, 28, 36);
      g.lineBetween(4, 36, 33, 36);
      // Mast rotor
      g.fillStyle(0x2a2018, 1);
      g.fillRect(17, 7, 4, 6);
    });

    // Hélice gira por rotação do sprite (60×10)
    this.makeTexture('heli-rotor', 60, 10, (g) => {
      g.fillStyle(0x222222, 0.85);
      g.fillRoundedRect(1, 3, 58, 4, 2);
      g.fillStyle(0xffd54f, 0.9); // pontas sinalizadas
      g.fillRect(1, 3, 5, 4);
      g.fillRect(54, 3, 5, 4);
      g.fillStyle(0x444444, 1);
      g.fillCircle(30, 5, 4);
    });
  }

  // ---------- Torre terrestre (base 44×44 + canhão 40×12) ----------
  makeTurret() {
    this.makeTexture('turret-base', 44, 44, (g) => {
      g.fillStyle(0x3c3c46, 1);
      g.fillCircle(22, 22, 20);
      g.lineStyle(2, 0x22222a, 1);
      g.strokeCircle(22, 22, 20);
      g.fillStyle(0x55555f, 1);
      g.fillCircle(22, 22, 13);
      // Parafusos
      g.fillStyle(0x22222a, 1);
      g.fillCircle(10, 10, 2);
      g.fillCircle(34, 10, 2);
      g.fillCircle(10, 34, 2);
      g.fillCircle(34, 34, 2);
      // Anel de alerta
      g.lineStyle(2, 0xffd54f, 0.7);
      g.strokeCircle(22, 22, 17);
    });

    this.makeTexture('turret-barrel', 40, 12, (g) => {
      g.fillStyle(0x2a2a33, 1);
      g.fillRect(7, 3, 29, 6);
      g.fillStyle(0x1a1a20, 1);
      g.fillRect(33, 1, 6, 10); // boca do canhão
      g.fillStyle(0x55555f, 1);
      g.fillCircle(8, 6, 5); // pivô
    });
  }

  // ---------- Lançador de mísseis (56×48, veículo terrestre) ----------
  makeMissileLauncher() {
    this.makeTexture('missile-launcher', 56, 48, (g) => {
      // Esteiras
      g.fillStyle(0x22222a, 1);
      g.fillRoundedRect(4, 34, 48, 10, 5);
      g.fillStyle(0x3a3a44, 1);
      for (let x = 8; x < 50; x += 8) g.fillCircle(x, 39, 3);
      // Chassi
      g.fillStyle(0x5c4a3a, 1);
      g.fillRoundedRect(6, 22, 44, 14, 4);
      g.lineStyle(2, 0x33291f, 1);
      g.strokeRoundedRect(6, 22, 44, 14, 4);
      // Tubo de lançamento (apontado para baixo, direção do jogador)
      g.fillStyle(0x3a3a44, 1);
      g.fillRoundedRect(20, 2, 16, 26, 3);
      g.lineStyle(2, 0x22222a, 1);
      g.strokeRoundedRect(20, 2, 16, 26, 3);
      // Ogiva visível na boca do tubo
      g.fillStyle(0xff5252, 1);
      g.fillTriangle(28, 30, 23, 22, 33, 22);
      // Luz de alerta no teto
      g.fillStyle(0xffd54f, 1);
      g.fillCircle(12, 25, 3);
      g.fillStyle(0xffffff, 0.7);
      g.fillCircle(11, 24, 1.2);
    });

    // Linha pontilhada de mira (esticada em runtime entre o
    // lançador e o jogador; tingida de vermelho pelo Enemy)
    this.makeTexture('telegraph-line', 4, 64, (g) => {
      g.fillStyle(0xffffff, 1);
      for (let y = 0; y < 64; y += 12) g.fillRect(0, y, 4, 7);
    });
  }

  // ---------- Navio blindado (90×70, casco grande com 2 torres) ----------
  makeWarship() {
    this.makeTexture('warship', 90, 70, (g) => {
      // Casco imponente
      g.fillStyle(0x4a5666, 1);
      g.fillRoundedRect(4, 6, 82, 58, 14);
      g.lineStyle(2, 0x2a333e, 1);
      g.strokeRoundedRect(4, 6, 82, 58, 14);
      // Proa reforçada (fundo do sprite = frente do navio)
      g.fillStyle(0x3c4654, 1);
      g.fillTriangle(8, 64, 82, 64, 45, 52);
      // Convés
      g.fillStyle(0x5a6878, 1);
      g.fillRoundedRect(14, 14, 62, 40, 8);
      // Torre de comando
      g.fillStyle(0x6b7a8c, 1);
      g.fillRoundedRect(34, 28, 22, 14, 3);
      g.fillStyle(0x9fd4e8, 0.9); // vigias
      g.fillRect(38, 31, 14, 3);
      // Duas torres de canhão (frente e ré)
      g.fillStyle(0x2a333e, 1);
      g.fillCircle(45, 18, 7);
      g.fillCircle(45, 52, 7);
      g.fillStyle(0x1a2027, 1);
      g.fillRect(42, 8, 3, 10);   // cano da torre dianteira
      g.fillRect(48, 8, 3, 10);
      g.fillRect(42, 52, 3, 12);  // cano da torre traseira
      g.fillRect(48, 52, 3, 12);
      // Faixas de advertência nas laterais
      g.fillStyle(0xffd54f, 0.85);
      g.fillRect(6, 20, 3, 10);
      g.fillRect(6, 40, 3, 10);
      g.fillRect(81, 20, 3, 10);
      g.fillRect(81, 40, 3, 10);
    });
  }

  // ---------- Chefe TITAN DREADNOUGHT (130×86, casco maciço) ----------
  makeBoss() {
    this.makeTexture('boss-hull', 130, 86, (g) => {
      // Casco principal
      g.fillStyle(0x3c4654, 1);
      g.fillRoundedRect(4, 8, 122, 68, 16);
      g.lineStyle(3, 0x1e252e, 1);
      g.strokeRoundedRect(4, 8, 122, 68, 16);
      // Proa reforçada
      g.fillStyle(0x2e3742, 1);
      g.fillTriangle(10, 76, 120, 76, 65, 60);
      // Convés central
      g.fillStyle(0x4e5c6c, 1);
      g.fillRoundedRect(18, 16, 94, 48, 10);
      // Torre de comando
      g.fillStyle(0x5f6e80, 1);
      g.fillRoundedRect(50, 30, 30, 20, 4);
      g.fillStyle(0xff5252, 0.9); // vigias vermelhas
      g.fillRect(55, 34, 20, 4);
      // Torres laterais (fase 1)
      g.fillStyle(0x1e252e, 1);
      g.fillCircle(20, 42, 11);
      g.fillCircle(110, 42, 11);
      g.fillStyle(0x11161c, 1);
      g.fillRect(8, 38, 12, 4);
      g.fillRect(110, 38, 12, 4);
      // Tubos de míssil (fase 2)
      g.fillStyle(0x2a333e, 1);
      g.fillRoundedRect(38, 12, 14, 16, 3);
      g.fillRoundedRect(78, 12, 14, 16, 3);
      // Faixas de advertência
      g.fillStyle(0xffd54f, 0.85);
      g.fillRect(6, 24, 4, 14);
      g.fillRect(6, 50, 4, 14);
      g.fillRect(120, 24, 4, 14);
      g.fillRect(120, 50, 4, 14);
    });

    // Núcleo exposto (fase 3): pulsa por escala/alpha no update do Boss
    this.makeTexture('boss-core', 36, 36, (g) => {
      g.fillStyle(0xff5252, 0.35);
      g.fillCircle(18, 18, 17);
      g.fillStyle(0xff8a5c, 0.9);
      g.fillCircle(18, 18, 11);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(18, 18, 5);
    });
  }

  // ---------- Projéteis ----------
  makeProjectiles() {
    // Projétil do jogador: dardo ciano (6×18)
    this.makeTexture('proj-player', 6, 18, (g) => {
      g.fillStyle(0x00e5ff, 0.55);
      g.fillRoundedRect(0, 0, 6, 18, 3);
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(2, 2, 2, 14, 1);
    });

    // Projétil inimigo: orbe incandescente (10×10)
    this.makeTexture('proj-enemy', 10, 10, (g) => {
      g.fillStyle(0xff5252, 0.5);
      g.fillCircle(5, 5, 5);
      g.fillStyle(0xff8a5c, 1);
      g.fillCircle(5, 5, 3);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(5, 5, 1.5);
    });

    // Míssil teleguiado (8×16, desenhado apontando para cima;
    // a rotação acompanha a velocidade no update da GameScene)
    this.makeTexture('proj-missile', 8, 16, (g) => {
      g.fillStyle(0xdfe6ee, 1); // corpo
      g.fillRoundedRect(2, 4, 4, 9, 2);
      g.fillStyle(0xff5252, 1); // ogiva
      g.fillTriangle(4, 0, 2, 5, 6, 5);
      g.fillStyle(0x2a333e, 1); // aletas
      g.fillTriangle(2, 13, 0, 16, 2, 11);
      g.fillTriangle(6, 13, 8, 16, 6, 11);
      g.fillStyle(0xffa040, 1); // chama do motor
      g.fillRect(3, 13, 2, 3);
    });
  }

  // ---------- Rocha do rio (52×44) ----------
  makeRock() {
    this.makeTexture('rock', 52, 44, (g) => {
      const pts = [
        { x: 8, y: 36 }, { x: 4, y: 20 }, { x: 16, y: 6 }, { x: 34, y: 2 },
        { x: 48, y: 14 }, { x: 44, y: 32 }, { x: 30, y: 42 }, { x: 14, y: 40 },
      ];
      g.fillStyle(0x6b7c85, 1);
      g.fillPoints(pts, true);
      g.lineStyle(2, 0x424e55, 1);
      g.strokePoints(pts, true);
      // Fendas e brilho
      g.lineStyle(1.5, 0x424e55, 0.9);
      g.lineBetween(16, 8, 24, 22);
      g.lineBetween(24, 22, 40, 26);
      g.lineStyle(1.5, 0x9fb3bc, 0.8);
      g.lineBetween(18, 7, 30, 4);
      g.lineBetween(10, 20, 18, 10);
    });
  }

  // ---------- Power-ups ----------
  makePowerUps() {
    // Cápsula de combustível (30×30)
    this.makeTexture('fuel', 30, 30, (g) => {
      g.fillStyle(0x2ecc71, 0.35);
      g.fillCircle(15, 15, 14);
      g.fillStyle(0x1e8449, 1);
      g.fillRoundedRect(5, 7, 20, 16, 8);
      g.lineStyle(2, 0x2ecc71, 1);
      g.strokeRoundedRect(5, 7, 20, 16, 8);
      // Cruz branca de suprimento
      g.fillStyle(0xffffff, 1);
      g.fillRect(13, 10, 4, 10);
      g.fillRect(9, 13, 12, 4);
    });

    // Disparo duplo (30×30): hexágono com dois canhões
    this.makeTexture('powerup-double', 30, 30, (g) => {
      g.fillStyle(0xffd54f, 0.3);
      g.fillCircle(15, 15, 14);
      const hex = [
        { x: 15, y: 3 }, { x: 25, y: 9 }, { x: 25, y: 21 },
        { x: 15, y: 27 }, { x: 5, y: 21 }, { x: 5, y: 9 },
      ];
      g.fillStyle(0x8a6d1a, 1);
      g.fillPoints(hex, true);
      g.lineStyle(2, 0xffd54f, 1);
      g.strokePoints(hex, true);
      // Duplo canhão
      g.fillStyle(0xffffff, 1);
      g.fillRect(10, 10, 3, 11);
      g.fillRect(17, 10, 3, 11);
      g.fillStyle(0x00e5ff, 1);
      g.fillRect(10, 8, 3, 3);
      g.fillRect(17, 8, 3, 3);
    });
  }

  // ---------- Módulo de ponte (100×44) ----------
  makeBridge() {
    this.makeTexture('bridge-module', 100, 44, (g) => {
      // Estrutura principal
      g.fillStyle(0x4a5568, 1);
      g.fillRect(0, 8, 100, 28);
      g.lineStyle(2, 0x2a3440, 1);
      g.strokeRect(1, 9, 98, 26);
      // Treliça em X
      g.lineStyle(2, 0x2a3440, 0.9);
      g.lineBetween(0, 36, 25, 8);
      g.lineBetween(25, 36, 50, 8);
      g.lineBetween(50, 36, 75, 8);
      g.lineBetween(75, 36, 100, 8);
      g.lineBetween(0, 8, 25, 36);
      g.lineBetween(25, 8, 50, 36);
      g.lineBetween(50, 8, 75, 36);
      g.lineBetween(75, 8, 100, 36);
      // Faixas de advertência no tabuleiro
      for (let x = 0; x < 100; x += 16) {
        g.fillStyle(x % 32 === 0 ? 0xffd54f : 0x2a3440, 0.9);
        g.fillRect(x, 8, 16, 5);
      }
      // Pilares laterais
      g.fillStyle(0x39424f, 1);
      g.fillRect(0, 0, 7, 44);
      g.fillRect(93, 0, 7, 44);
    });
  }

  // ---------- Natureza (bioma floresta) + espuma da água ----------
  makeNature() {
    this.makeTexture('tree', 40, 48, (g) => {
      g.fillStyle(0x5a4028, 1);
      g.fillRect(17, 33, 6, 13);
      g.fillStyle(0x14401f, 1);
      g.fillCircle(20, 20, 14);
      g.fillCircle(10, 26, 9);
      g.fillCircle(30, 26, 9);
      g.fillStyle(0x2e7d46, 0.9);
      g.fillCircle(17, 15, 8);
      g.fillCircle(26, 22, 6);
    });

    this.makeTexture('bush', 32, 22, (g) => {
      g.fillStyle(0x14401f, 1);
      g.fillCircle(9, 14, 8);
      g.fillCircle(20, 11, 9);
      g.fillCircle(27, 16, 6);
      g.fillStyle(0x2e7d46, 0.8);
      g.fillCircle(18, 8, 5);
    });

    // Espuma à deriva no rio (64×10, animada por alpha/scroll)
    this.makeTexture('foam', 64, 10, (g) => {
      g.fillStyle(0xffffff, 0.22);
      g.fillRoundedRect(0, 1, 64, 4, 2);
      g.fillStyle(0xffffff, 0.13);
      g.fillRoundedRect(10, 6, 44, 3, 1.5);
    });
  }

  // ---------- Partículas ----------
  makeParticles() {
    // Ponto suave (tingido em runtime para explosões/rastros)
    this.makeTexture('particle-dot', 16, 16, (g) => {
      g.fillStyle(0xffffff, 0.25);
      g.fillCircle(8, 8, 7);
      g.fillStyle(0xffffff, 0.6);
      g.fillCircle(8, 8, 4.5);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(8, 8, 2.5);
    });

    // Fumaça (24×24)
    this.makeTexture('smoke', 24, 24, (g) => {
      g.fillStyle(0x888888, 0.28);
      g.fillCircle(12, 12, 10);
      g.fillStyle(0x777777, 0.2);
      g.fillCircle(8, 9, 6);
      g.fillCircle(16, 15, 7);
    });
  }

  // ---------- Ícones de HUD ----------
  makeIcons() {
    // Bomba (24×24)
    this.makeTexture('bomb-icon', 24, 24, (g) => {
      g.fillStyle(0x22222a, 1);
      g.fillCircle(12, 14, 8);
      g.lineStyle(2, 0x55555f, 1);
      g.strokeCircle(12, 14, 8);
      g.lineStyle(2, 0x8a6d1a, 1);
      g.lineBetween(16, 8, 20, 4); // pavio
      g.fillStyle(0xffd54f, 1);    // faísca
      g.fillCircle(21, 3, 2.5);
      g.fillStyle(0xffffff, 0.5);
      g.fillCircle(9, 11, 2.5);
    });

    // Marcador de HUD (losango ciano, usado em avisos)
    this.makeTexture('hud-diamond', 16, 16, (g) => {
      g.fillStyle(0x00e5ff, 1);
      g.fillTriangle(8, 0, 16, 8, 8, 16);
      g.fillTriangle(8, 0, 0, 8, 8, 16);
      g.fillStyle(0x050d1a, 1);
      g.fillTriangle(8, 4, 12, 8, 8, 12);
      g.fillTriangle(8, 4, 4, 8, 8, 12);
    });
  }
}
