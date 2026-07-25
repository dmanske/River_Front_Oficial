// ============================================================
// Viewport — resolve o tamanho lógico do mundo em função da
// janela, para o jogo OCUPAR a tela inteira em vez de ficar
// numa faixa vertical com barras laterais.
//
// A ideia central: a ALTURA lógica é fixa (960) e a LARGURA é
// calculada a partir da proporção da janela. Como a proporção
// do mundo passa a bater com a da janela, o modo Scale.FIT
// escala sem sobrar barra nenhuma.
//
// O que NÃO muda é o gameplay. A largura extra é terra firme:
//
//   0 ─────────── playLeft ══════ playRight ─────────── W
//     └ margem larga ┘└ coluna de jogo ┘└ margem larga ┘
//                        (540 px)
//
// A "coluna de jogo" continua com 540 px: o rio nasce, deriva e
// é navegado exatamente como antes, então nenhum número de
// balanceamento precisa ser revisto. Em telas largas o jogador
// simplesmente vê mais margem dos dois lados.
//
// Todo posicionamento horizontal deve vir daqui — nunca mais de
// GAME_CONFIG.width, que agora significa apenas "largura da
// coluna de jogo".
// ============================================================

import { GAME_CONFIG } from '../config.js';

// Largura da coluna jogável (imutável: é o que preserva o balanceamento)
const PLAY_W = GAME_CONFIG.width;
// Altura lógica (imutável: define a escala de tudo na tela)
const H = GAME_CONFIG.height;

// Teto de largura do mundo. Sem ele, um monitor ultrawide geraria
// margens absurdas (e desenho de terreno desperdiçado). 1824 = 1,9×
// a altura, o que já cobre 16:9 e 16:10 sem barra.
const MAX_W = 1824;

class Viewport {
  constructor() {
    this.W = PLAY_W;
    this.H = H;
    this.compute();
  }

  /**
   * Recalcula a largura do mundo a partir da proporção da janela.
   * Retorna true se a largura mudou (o chamador decide o que refazer).
   */
  compute() {
    const winW = window.innerWidth || PLAY_W;
    const winH = window.innerHeight || H;
    const aspect = winW / winH;

    // Largura que faz a proporção do mundo bater com a da janela.
    // Arredondada para par: evita meio-pixel no centro da coluna.
    // (Math puro em vez de Phaser.Math: este módulo é avaliado na carga,
    //  antes de haver qualquer garantia de que o Phaser já exista.)
    let w = Math.round((H * aspect) / 2) * 2;
    w = Math.min(MAX_W, Math.max(PLAY_W, w));

    const changed = w !== this.W;
    this.W = w;
    return changed;
  }

  /** Largura da coluna jogável (constante). */
  get playW() {
    return PLAY_W;
  }

  /** Borda esquerda da coluna jogável, dentro do mundo. */
  get playLeft() {
    return (this.W - PLAY_W) / 2;
  }

  /** Borda direita da coluna jogável, dentro do mundo. */
  get playRight() {
    return this.playLeft + PLAY_W;
  }

  /** Centro horizontal — da coluna e do mundo (a coluna é centrada). */
  get cx() {
    return this.W / 2;
  }

  get cy() {
    return this.H / 2;
  }

  /** Quanto de margem extra existe de cada lado (0 em telas estreitas). */
  get overscan() {
    return this.playLeft;
  }

  /** Há margem extra a ser preenchida com terreno? */
  get isWide() {
    return this.overscan > 4;
  }

  /**
   * Converte uma coordenada pensada na coluna de jogo (0..540)
   * para a coordenada do mundo. Útil ao portar valores antigos.
   */
  inPlay(x) {
    return this.playLeft + x;
  }

  /** Ajusta os limites do mundo físico à largura atual. */
  applyPhysicsBounds(scene) {
    if (scene.physics && scene.physics.world) {
      scene.physics.world.setBounds(0, 0, this.W, this.H);
    }
  }
}

const viewport = new Viewport();
export default viewport;
