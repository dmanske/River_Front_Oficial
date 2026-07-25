// ============================================================
// retroArt — tema 'retro': pixel art 8-bit fiel ao Atari 2600.
//
// Regras da direção de arte (o que mantém a coerência):
//   • Nada de cantos arredondados, gradientes ou alpha parcial.
//   • Tudo desenhado em BLOCOS de pixel via mapas de caracteres,
//     com um fator de escala inteiro por sprite.
//   • Paleta limitada e chapada (PAL abaixo), alto contraste.
//   • Os sprites originais do River Raid (jato, barco, helicóptero,
//     galão de combustível, bala, explosão) são usados como estão.
//
// Cada função recebe a fábrica (`f`) e usa f.make / f.pxMap / f.copy.
// ============================================================

import themeManager from '../ThemeManager.js';

// Paleta compartilhada — cores chapadas no espírito do 2600
const PAL = {
  black: 0x000000,
  dark: 0x2a2a2a,
  grey: 0x5a5a64,
  greyLt: 0x8a8a96,
  greyPale: 0xa8a8b4,
  steel: 0x3c4654,
  steelLt: 0x4a5666,
  steelPale: 0x6b7a8c,
  hullDark: 0x2a333e,
  gunmetal: 0x1a2027,
  green: 0x2c6e31,
  greenLt: 0x3f9142,
  greenDark: 0x1b4a1f,
  brown: 0x8a5a2b,
  brownDark: 0x5c3b1a,
  red: 0xd83a2a,
  redDark: 0x8a1a10,
  orange: 0xff8a3a,
  yellow: 0xf0c020,
  yellowLt: 0xffe070,
  blue: 0x3a6ea5,
  blueLt: 0x54b6ff,
  ice: 0x9fd4e8,
  iceDark: 0x6ea8c8,
  sand: 0xc2a05a,
  sandLt: 0xd9bc7a,
  white: 0xffffff,
  smoke: 0x8a8a8a,
  lava: 0xff5a20,
  cactus: 0x2e7d46,
};

export default function buildRetroArt(f) {
  buildOriginalSprites(f);
  buildGroundUnits(f);
  buildCapitalShips(f);
  buildProjectiles(f);
  buildWorldProps(f);
  buildEffects(f);
  buildIcons(f);
  buildDecorations(f);
}

// ------------------------------------------------------------
// Sprites originais (PNGs 8-bit). Se algum arquivo faltar, um
// desenho equivalente em pixel entra no lugar — o jogo nunca
// fica com textura ausente.
// ------------------------------------------------------------
function buildOriginalSprites(f) {
  // A cor do avião é escolhida pelo jogador (ver AIRCRAFT.retro): a
  // silhueta original é repintada, preservando o desenho de 1 bit.
  const aircraft = themeManager.aircraft;
  if (!f.recolorSilhouette('player', 'atari-jetfighter', aircraft.color)) {
    const fallback = Phaser.Display.Color.HexStringToColor(aircraft.color).color;
    f.make('player', 32, 32, (g) => f.pxMap(g, [
      '...jj...',
      '...jj...',
      '..jjjj..',
      'jjjjjjjj',
      'jjjjjjjj',
      '..jjjj..',
      '.jj..jj.',
      '.j....j.',
    ], { j: fallback }, 4));
  }

  if (!f.copy('boat', 'atari-ship')) {
    f.make('boat', 56, 42, (g) => f.pxMap(g, [
      '..............',
      '.....kkkk.....',
      '.....kkkk.....',
      '.gggggggggggg.',
      'gggggggggggggg',
      'rrrrrrrrrrrrrr',
      '..............',
    ], { k: PAL.dark, g: PAL.greenLt, r: PAL.red }, 4));
  }

  if (!f.copy('heli', 'atari-helicopter')) {
    f.make('heli', 46, 40, (g) => f.pxMap(g, [
      '..........',
      '.kkkkkkkk.',
      '...bbbb...',
      '..bbbbbb..',
      '.bbbbbbkk.',
      '..bbbb....',
      '...kk.....',
      '..........',
    ], { k: PAL.dark, b: PAL.brown }, 5));
  }

  // Depósito alto (32×56), do tamanho da hitbox de sobrevoo
  // Balão (32×44): envelope listrado e cesta. Alvo lento e valioso.
  f.make('balloon', 32, 44, (g) => f.pxMap(g, [
    '..rrrr..',
    '.rrwwrr.',
    'rrrwwrrr',
    'rrwwwwrr',
    'rrrwwrrr',
    '.rrwwrr.',
    '..rrrr..',
    '...kk...',
    '..bbbb..',
    '..bbbb..',
    '........',
  ], {
    r: PAL.red, w: PAL.yellowLt, k: PAL.dark, b: PAL.brownDark,
  }, 4));

  // Caça inimigo (40×40), desenhado apontando para BAIXO: ele mergulha
  // na direção do jogador. Cinza claro com núcleo vermelho para
  // destacar contra a água e ler como ameaça.
  f.make('jet', 40, 40, (g) => f.pxMap(g, [
    '.r....r.',
    '.rr..rr.',
    '..rrrr..',
    '..rwwr..',
    'rrrwwrrr',
    '.rrwwrr.',
    '..rrrr..',
    '...rr...',
  ], { r: PAL.greyPale, w: PAL.red }, 5));

  if (!f.copy('fuel', 'atari-fuel')) {
    f.make('fuel', 32, 56, (g) => f.pxMap(g, [
      'gggg',
      'gwwg',
      'gwgg',
      'gwwg',
      'gggg',
      'gwgg',
      'gwgg',
      'gwwg',
      'gggg',
      'gwwg',
      'gwgg',
      'gwwg',
      'gggg',
      'gwgg',
      'gwwg',
      'gggg',
    ], { g: PAL.greenDark, w: PAL.white }, 4));
  }

  if (!f.copy('proj-player', 'atari-bullet')) {
    f.make('proj-player', 6, 18, (g) => f.pxMap(g, [
      'ww', 'ww', 'ww', 'ww', 'ww', 'ww', 'ww', 'ww', 'ww',
    ], { w: PAL.white }, 3));
  }

  // Explosão de 3 quadros: blocos de pixel crescendo e esfriando
  const boom = (rows, palette) => (g) => f.pxMap(g, rows, palette, 4);
  if (!f.copy('explosion1', 'atari-explosion1')) {
    f.make('explosion1', 32, 32, boom([
      '........',
      '........',
      '..oooo..',
      '..owwo..',
      '..owwo..',
      '..oooo..',
      '........',
      '........',
    ], { o: PAL.orange, w: PAL.white }));
  }
  if (!f.copy('explosion2', 'atari-explosion2')) {
    f.make('explosion2', 32, 32, boom([
      '.r....r.',
      '..roor..',
      '.roooor.',
      'roowwoor',
      'roowwoor',
      '.roooor.',
      '..roor..',
      '.r....r.',
    ], { r: PAL.red, o: PAL.orange, w: PAL.yellowLt }));
  }
  if (!f.copy('explosion3', 'atari-explosion3')) {
    f.make('explosion3', 32, 32, boom([
      'r..rr..r',
      '.r.rr.r.',
      '..roor..',
      'rroooorr',
      'rroooorr',
      '..roor..',
      '.r.rr.r.',
      'r..rr..r',
    ], { r: PAL.redDark, o: PAL.red }));
  }
}

// ------------------------------------------------------------
// Unidades terrestres: torre e lançador de mísseis
// ------------------------------------------------------------
function buildGroundUnits(f) {
  f.make('turret-base', 44, 44, (g) => f.pxMap(g, [
    '...ddddd...',
    '..dgggggd..',
    '.dggGGGggd.',
    'dggGGGGGggd',
    'dgGGwwwGGgd',
    'dgGGwWwGGgd',
    'dgGGwwwGGgd',
    'dggGGGGGggd',
    '.dggGGGggd.',
    '..dgggggd..',
    '...ddddd...',
  ], {
    d: PAL.dark, g: PAL.grey, G: PAL.greyLt, w: PAL.steel, W: PAL.yellow,
  }, 4));

  f.make('turret-barrel', 40, 12, (g) => f.pxMap(g, [
    '..dd................',
    '.dggd.dddddddddddd..',
    'dgGGgddDDDDDDDDDDDk.',
    'dgGGgddDDDDDDDDDDDk.',
    '.dggd.dddddddddddd..',
    '..dd................',
  ], {
    d: PAL.dark, g: PAL.grey, G: PAL.greyLt, D: PAL.steel, k: PAL.black,
  }, 2));

  f.make('missile-launcher', 56, 48, (g) => f.pxMap(g, [
    '.....tttt.....',
    '....tTTTTt....',
    '....tTrrTt....',
    '....tTrrTt....',
    '....tTTTTt....',
    '....tTTTTt....',
    'ccccctttccccc.',
    'cCCCCCCCCCCCc.',
    'cCyCCCCCCCCCc.',
    'ccccccccccccc.',
    '.tttttttttttt.',
    '.tKtKtKtKtKtt.',
  ], {
    t: PAL.dark, T: PAL.grey, r: PAL.red, c: PAL.brownDark,
    C: PAL.brown, y: PAL.yellow, K: PAL.greyLt,
  }, 4));

  // Linha de mira: tracejado duro (8px aceso, 4px apagado)
  f.make('telegraph-line', 4, 64, (g) => {
    const rows = [];
    for (let i = 0; i < 16; i++) rows.push(i % 3 === 2 ? '.' : 'W');
    f.pxMap(g, rows, { W: PAL.white }, 4);
  });
}

// ------------------------------------------------------------
// Navio blindado e chefe
// ------------------------------------------------------------
function buildCapitalShips(f) {
  const shipPal = {
    h: PAL.hullDark, H: PAL.steelLt, g: PAL.steel, G: PAL.steelPale,
    C: PAL.greyPale, W: PAL.ice, y: PAL.yellow, K: PAL.gunmetal,
  };

  f.make('warship', 90, 70, (g) => f.pxMap(g, [
    '.....hhhhhhhh.....',
    '....hHHHHHHHHh....',
    '...hHHKKKKKKHHh...',
    '..hHHgGGGGGGgHHh..',
    '.yhHHgGGGGGGgHHhy.',
    '.yhHHgGCCCCGgHHhy.',
    '..hHHgGCWWCGgHHh..',
    '..hHHgGCCCCGgHHh..',
    '.yhHHgGGGGGGgHHhy.',
    '.yhHHgGGGGGGgHHhy.',
    '..hHHggggggggHHh..',
    '...hHHKKKKKKHHh...',
    '....hHHHHHHHHh....',
    '.....hhhhhhhh.....',
  ], shipPal, 5));

  f.make('boss-hull', 130, 85, (g) => f.pxMap(g, [
    '........hhhhhhhhhh........',
    '......hhHHHHHHHHHHhh......',
    '....hhHHHHHHHHHHHHHHhh....',
    '..hhHHHggggggggggggHHHhh..',
    '.hKKHHgGGGGGGGGGGGGgHHKKh.',
    '.hKKHHgGmmGGGGGGmmGgHHKKh.',
    '.yhHHHgGmmGGGGGGmmGgHHHhy.',
    '.yhHHHgGGGGCCCCGGGGgHHHhy.',
    '..hHHHgGGGCRRRRCGGGgHHHh..',
    '..hHHHgGGGCCCCCCGGGgHHHh..',
    '.yhHHHgGGGGGGGGGGGGgHHHhy.',
    '.yhHHHgGGGGGGGGGGGGgHHHhy.',
    '..hHHHggggggggggggggHHHh..',
    '...hhHHHHHHHHHHHHHHHHhh...',
    '.....hhHHHHHHHHHHHHhh.....',
    '.......hhHHHHHHHHhh.......',
    '.........hhhhhhhh.........',
  ], { ...shipPal, m: PAL.gunmetal, R: PAL.red }, 5));

  f.make('boss-core', 36, 36, (g) => f.pxMap(g, [
    '..rrrrr..',
    '.rRRRRRr.',
    'rRROOORRr',
    'rROOWOORr',
    'rROWWWOOr',
    'rROOWOORr',
    'rRROOORRr',
    '.rRRRRRr.',
    '..rrrrr..',
  ], {
    r: PAL.redDark, R: PAL.red, O: PAL.orange, W: PAL.white,
  }, 4));
}

// ------------------------------------------------------------
// Projéteis inimigos
// ------------------------------------------------------------
function buildProjectiles(f) {
  f.make('proj-enemy', 10, 10, (g) => f.pxMap(g, [
    '.rrr.',
    'rOOOr',
    'rOWOr',
    'rOOOr',
    '.rrr.',
  ], { r: PAL.redDark, O: PAL.red, W: PAL.yellowLt }, 2));

  f.make('proj-missile', 8, 16, (g) => f.pxMap(g, [
    '.rr.',
    '.rr.',
    '.WW.',
    'kWWk',
    'kWWk',
    '.WW.',
    'yYYy',
    '.yy.',
  ], {
    r: PAL.red, W: PAL.greyPale, k: PAL.dark, y: PAL.yellow, Y: PAL.yellowLt,
  }, 2));
}

// ------------------------------------------------------------
// Cenário: rocha, ponte, espuma, sombra, power-up, rotor
// ------------------------------------------------------------
function buildWorldProps(f) {
  f.make('rock', 52, 44, (g) => f.pxMap(g, [
    '....ggggg....',
    '..gggGGGgg...',
    '.ggGGGGGGgg..',
    'gggGGGGGGGgg.',
    'ggGGGGhGGGGgg',
    'ggGGGhGGGGGgg',
    'gggGGGGGGGgg.',
    '.ggGGGGGGgg..',
    '..gggGGGgg...',
    '...ggggggg...',
    '....ggggg....',
  ], { g: 0x424e55, G: 0x6b7c85, h: 0x9fb3bc }, 4));

  f.make('bridge-module', 100, 44, (g) => f.pxMap(g, [
    'kk.....................kk',
    'kkyyyykkkkyyyykkkkyyyykkk',
    'kkbbbbbbbbbbbbbbbbbbbbbkk',
    'kkbBBbbbBBbbbBBbbbBBbbbkk',
    'kkbbBBbBBbbbbbBBbBBbbbbkk',
    'kkbbbBBBbbbbbbbBBBbbbbbkk',
    'kkbbBBbBBbbbbbBBbBBbbbbkk',
    'kkbBBbbbBBbbbBBbbbBBbbbkk',
    'kkbbbbbbbbbbbbbbbbbbbbbkk',
    'kkyyyykkkkyyyykkkkyyyykkk',
    'kk.....................kk',
  ], {
    k: 0x39424f, b: 0x4a5568, B: PAL.hullDark, y: PAL.yellow,
  }, 4));

  // Espuma: traços duros (o alpha final é aplicado pelo LevelGenerator)
  f.make('foam', 64, 10, (g) => f.pxMap(g, [
    '................................',
    '.WW..WWW...WW..WWWW...WW..WWW...',
    '................................',
    '...WW...WWW...WW...WWW...WW.....',
    '................................',
  ], { W: PAL.ice }, 2));

  f.make('shadow', 48, 20, (g) => f.pxMap(g, [
    '...ssssss...',
    '.ssssssssss.',
    'ssssssssssss',
    '.ssssssssss.',
    '...ssssss...',
  ], { s: PAL.black }, 4));

  f.make('powerup-double', 30, 30, (g) => f.pxMap(g, [
    '...yyyy...',
    '..yYYYYy..',
    '.yYyyyyYy.',
    'yYyWyyWyYy',
    'yYyWyyWyYy',
    'yYyWyyWyYy',
    'yYyyyyyyYy',
    '.yYYYYYYy.',
    '..yYYYYy..',
    '...yyyy...',
  ], { y: 0x8a6d1a, Y: PAL.yellow, W: PAL.white }, 3));

  f.make('heli-rotor', 60, 10, (g) => f.pxMap(g, [
    '..............................',
    'yykkkkkkkkkkkkkkkkkkkkkkkkkkyy',
    'yykkkkkkkkkkkkKKkkkkkkkkkkkkyy',
    'yykkkkkkkkkkkkkkkkkkkkkkkkkkyy',
    '..............................',
  ], { y: PAL.yellow, k: PAL.dark, K: PAL.greyLt }, 2));
}

// ------------------------------------------------------------
// Partículas: quadrados duros, sem degradê
// ------------------------------------------------------------
function buildEffects(f) {
  f.make('particle-dot', 16, 16, (g) => f.pxMap(g, [
    '.WW.',
    'WWWW',
    'WWWW',
    '.WW.',
  ], { W: PAL.white }, 4));

  f.make('smoke', 24, 24, (g) => f.pxMap(g, [
    '..gg..',
    '.gggg.',
    'gggggg',
    'gggggg',
    '.gggg.',
    '..gg..',
  ], { g: PAL.smoke }, 4));
}

// ------------------------------------------------------------
// Ícones de HUD
// ------------------------------------------------------------
function buildIcons(f) {
  f.make('bomb-icon', 24, 24, (g) => f.pxMap(g, [
    '......y.',
    '.....y..',
    '..kkk...',
    '.kkkkk..',
    '.kWkkk..',
    '.kkkkk..',
    '..kkk...',
    '........',
  ], { y: PAL.yellow, k: PAL.dark, W: PAL.white }, 3));

  f.make('hud-diamond', 16, 16, (g) => f.pxMap(g, [
    '...cc...',
    '..cccc..',
    '.cc..cc.',
    'cc....cc',
    'cc....cc',
    '.cc..cc.',
    '..cccc..',
    '...cc...',
  ], { c: PAL.blueLt }, 2));
}

// ------------------------------------------------------------
// Decorações de margem, uma dupla por bioma (ver config BIOMES)
// ------------------------------------------------------------
function buildDecorations(f) {
  // ----- Floresta -----
  f.make('deco-tree', 40, 48, (g) => f.pxMap(g, [
    '...GGGG...',
    '..GGGGGG..',
    '.GGGGGGGG.',
    '.GGgggGGG.',
    'GGGgggGGGG',
    'GGGGGGGGGG',
    '.GGGGGGGG.',
    '..GGGGGG..',
    '...GGGG...',
    '....bb....',
    '....bb....',
    '....bb....',
  ], { G: PAL.green, g: PAL.greenLt, b: PAL.brownDark }, 4));

  f.make('deco-bush', 32, 24, (g) => f.pxMap(g, [
    '................',
    '.....GGGG.......',
    '...GGGGGGGG.....',
    '..GGGgggGGGGG...',
    '.GGGGgggGGGGGGG.',
    'GGGGGGGGGGGGGGGG',
    'GGGGGGGGGGGGGGGG',
    '.GGGGGGGGGGGGGG.',
    '..GGGGGGGGGGGG..',
    '....GGGGGGGG....',
    '................',
    '................',
  ], { G: PAL.greenDark, g: PAL.greenLt }, 2));

  // ----- Deserto -----
  f.make('deco-cactus', 32, 48, (g) => f.pxMap(g, [
    '........',
    '...CC...',
    '.C.CC.C.',
    '.C.CC.C.',
    '.CCCCCC.',
    '.CCCCCC.',
    '...CC...',
    '...CC...',
    '...CC...',
    '...CC...',
    '..dCCd..',
    '........',
  ], { C: PAL.cactus, d: PAL.brownDark }, 4));

  f.make('deco-dune', 48, 28, (g) => f.pxMap(g, [
    '............',
    '....ssss....',
    '..ssssssss..',
    '.sssSSSSsss.',
    'ssssSSSSssss',
    'ssssssssssss',
    '............',
  ], { s: PAL.sand, S: PAL.sandLt }, 4));

  // ----- Ártico -----
  f.make('deco-pine', 36, 48, (g) => f.pxMap(g, [
    '....P....',
    '...PPP...',
    '...PwP...',
    '..PPPPP..',
    '..PwwwP..',
    '.PPPPPPP.',
    '.PwwwwwP.',
    'PPPPPPPPP',
    '..PPPPP..',
    '....b....',
    '....b....',
    '...bbb...',
  ], { P: PAL.greenDark, w: PAL.white, b: PAL.brownDark }, 4));

  f.make('deco-ice', 40, 32, (g) => f.pxMap(g, [
    '..........',
    '....ii....',
    '..iiIIii..',
    '.iIIIIIIi.',
    'iIIIWWIIIi',
    'iIIIIIIIIi',
    '.iiiiiiii.',
    '..........',
  ], { i: PAL.iceDark, I: PAL.ice, W: PAL.white }, 4));

  // ----- Industrial -----
  f.make('deco-silo', 32, 48, (g) => f.pxMap(g, [
    '..mmmm..',
    '.mMMMMm.',
    'mMMMMMMm',
    'mMyyyyMm',
    'mMMMMMMm',
    'mMMMMMMm',
    'mMyyyyMm',
    'mMMMMMMm',
    'mMMMMMMm',
    'mmmmmmmm',
    '.dddddd.',
    '........',
  ], { m: PAL.dark, M: PAL.grey, y: PAL.yellow, d: PAL.black }, 4));

  f.make('deco-pipe', 44, 24, (g) => f.pxMap(g, [
    '...........',
    '.mmmmmmmmm.',
    'mMMMMMMMMMm',
    'mMMMMMMMMMm',
    '.mmmmmmmmm.',
    '...........',
  ], { m: PAL.dark, M: PAL.greyLt }, 4));

  // ----- Vulcânico -----
  f.make('deco-lavarock', 44, 36, (g) => f.pxMap(g, [
    '...........',
    '...vvvvv...',
    '..vvVVVvv..',
    '.vvVVVVVvv.',
    'vvVVLLLVVvv',
    'vvVVVLVVVvv',
    '.vvVVVVVvv.',
    '..vvvvvvv..',
    '...........',
  ], { v: 0x1a1418, V: 0x3a2a30, L: PAL.lava }, 4));

  f.make('deco-vent', 36, 36, (g) => f.pxMap(g, [
    '.........',
    '....L....',
    '...LOL...',
    '..vLOLv..',
    '.vvLOLvv.',
    '.vvLLLvv.',
    'vvvvvvvvv',
    'vvvvvvvvv',
    '.........',
  ], { v: 0x2a2024, L: PAL.lava, O: PAL.yellowLt }, 4));

  // ----- Megacidade -----
  f.make('deco-building', 40, 56, (g) => f.pxMap(g, [
    '..........',
    '..BBBBBB..',
    '.BBBBBBBB.',
    '.BwwBBwwB.',
    '.BBBBBBBB.',
    '.BwwBBwwB.',
    '.BBBBBBBB.',
    '.BwwBBwwB.',
    '.BBBBBBBB.',
    '.BwwBBwwB.',
    '.BBBBBBBB.',
    '.BBBBBBBB.',
    'bbbbbbbbbb',
    '..........',
  ], { B: 0x2a3040, w: PAL.yellowLt, b: 0x1c2230 }, 4));

  f.make('deco-antenna', 28, 56, (g) => f.pxMap(g, [
    '...r...',
    '...a...',
    '..aaa..',
    '..a.a..',
    '.aa.aa.',
    '.a...a.',
    '.aaaaa.',
    '.a...a.',
    'aa...aa',
    'a.....a',
    'aaaaaaa',
    'a.....a',
    'aa...aa',
    '.......',
  ], { r: PAL.red, a: PAL.grey }, 4));
}
