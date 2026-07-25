// ============================================================
// PreloadScene — carrega os assets e gera as texturas do tema.
//
// Os sprites originais do River Raid são carregados com o prefixo
// `atari-` e só entram em jogo no tema 'retro' (a TextureFactory
// os copia para as chaves lógicas). No tema 'neon' eles ficam
// ociosos e tudo é desenhado proceduralmente.
//
// Toda a arte vive em src/systems/textures/ — ver TextureFactory.
// ============================================================

import audioManager from '../systems/AudioManager.js';
import { generateSynthAudio } from '../systems/SynthAudio.js';
import TextureFactory from '../systems/TextureFactory.js';

export default class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload() {
    // Sons 8-bit
    this.load.audio('sfx-shot', 'assets/audio/sfx-shot.wav');
    this.load.audio('sfx-powerup', 'assets/audio/sfx-powerup.wav');
    this.load.audio('sfx-explosion', 'assets/audio/sfx-explosion.wav');
    this.load.audio('sfx-explosion-big', 'assets/audio/sfx-explosion-big.wav');
    this.load.audio('sfx-engine', 'assets/audio/sfx-engine.wav');
    this.load.audio('sfx-fuel-alert', 'assets/audio/sfx-fuel-alert.wav');
    this.load.audio('sfx-tank-filled', 'assets/audio/sfx-tank-filled.wav');

    // Sprites 8-bit originais (usados pelo tema 'retro')
    this.load.image('atari-jetfighter', 'assets/images/jetfighter.png');
    this.load.image('atari-ship', 'assets/images/ship.png');
    this.load.image('atari-helicopter', 'assets/images/helicopter.png');
    this.load.image('atari-fuel', 'assets/images/fuel.png');
    this.load.image('atari-bullet', 'assets/images/bullet.png');
    this.load.image('atari-explosion1', 'assets/images/explosion1.png');
    this.load.image('atari-explosion2', 'assets/images/explosion2.png');
    this.load.image('atari-explosion3', 'assets/images/explosion3.png');
  }

  async create() {
    audioManager.init(this);

    new TextureFactory(this).generate();

    try {
      await generateSynthAudio(this); // sons sintetizados; falha aqui = jogo segue mudo
    } catch (err) {
      // Web Audio indisponível ou bloqueado: AudioManager já tolera isso
    }
    this.scene.start('Menu');
  }
}
