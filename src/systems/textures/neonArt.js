// ============================================================
// neonArt — tema 'neon': vetorial luminoso, 100% procedural.
//
// Regras da direção de arte:
//   • Formas com cantos arredondados e contornos finos.
//   • Contorno ciano (0x00e5ff) como assinatura em tudo que é
//     do jogador; laranja/vermelho no que é inimigo.
//   • Camadas de alpha para dar volume e brilho.
//   • Nenhum sprite externo é usado — nem os PNGs do Atari.
//
// Produz exatamente as mesmas chaves que retroArt.js.
// ============================================================

import themeManager from '../ThemeManager.js';

const CYAN = 0x00e5ff;
const RED = 0xff5252;
const ORANGE = 0xff8a5c;
const YELLOW = 0xffd54f;
const WHITE = 0xffffff;
const GLASS = 0x9fd4e8;

export default function buildNeonArt(f) {
  buildAircraft(f);
  buildGroundUnits(f);
  buildCapitalShips(f);
  buildProjectiles(f);
  buildWorldProps(f);
  buildPickups(f);
  buildEffects(f);
  buildIcons(f);
  buildDecorations(f);
}

// ------------------------------------------------------------
// Aeronaves e embarcações
// ------------------------------------------------------------
// Modelos de aeronave do tema neon (ver AIRCRAFT.neon em config.js).
// Todos 48×48, apontando para cima, com a mesma assinatura: fuselagem
// clara, contorno ciano e motores laranja. A diferença é só de silhueta —
// nenhum modelo tem vantagem de gameplay.
const PLAYER_MODELS = {
  // Caça de asas varridas — o modelo original do jogo
  interceptor: (g) => {
    g.fillStyle(0x3a5a78, 1);
    g.fillTriangle(20, 16, 3, 37, 21, 31);   // asa esquerda
    g.fillTriangle(28, 16, 45, 37, 27, 31);  // asa direita
    g.fillStyle(0x2e4a64, 1);
    g.fillTriangle(19, 34, 11, 45, 21, 41);  // estabilizadores
    g.fillTriangle(29, 34, 37, 45, 27, 41);
    g.fillStyle(0xbfd7ea, 1);                // fuselagem
    g.fillTriangle(24, 2, 30, 30, 24, 43);
    g.fillTriangle(24, 2, 18, 30, 24, 43);
    g.lineStyle(1.5, CYAN, 0.9);             // contorno tecnológico
    g.strokeTriangle(24, 2, 30, 30, 24, 43);
    g.strokeTriangle(24, 2, 18, 30, 24, 43);
    g.fillStyle(CYAN, 0.95);                 // canopy
    g.fillEllipse(24, 16, 7, 12);
    g.fillStyle(WHITE, 0.7);
    g.fillEllipse(23, 13, 3, 5);
    g.fillStyle(0xffa040, 1);                // motores
    g.fillCircle(20, 42, 2.5);
    g.fillCircle(28, 42, 2.5);
  },

  // Asa delta única, silhueta larga e baixa
  delta: (g) => {
    g.fillStyle(0x2e4a64, 1);
    g.fillTriangle(24, 3, 2, 44, 46, 44);    // asa cheia
    g.fillStyle(0x3a5a78, 1);
    g.fillTriangle(24, 9, 9, 42, 39, 42);
    g.fillStyle(0xbfd7ea, 1);                // espinha central
    g.fillTriangle(24, 4, 29, 42, 19, 42);
    g.lineStyle(1.5, CYAN, 0.9);
    g.strokeTriangle(24, 3, 2, 44, 46, 44);
    g.lineStyle(1, CYAN, 0.5);               // nervuras da asa
    g.lineBetween(24, 12, 8, 43);
    g.lineBetween(24, 12, 40, 43);
    g.fillStyle(CYAN, 0.95);                 // canopy
    g.fillEllipse(24, 17, 7, 11);
    g.fillStyle(WHITE, 0.7);
    g.fillEllipse(23, 14, 3, 4);
    g.fillStyle(0xffa040, 1);                // três motores
    g.fillCircle(24, 43, 2.6);
    g.fillCircle(16, 43, 2);
    g.fillCircle(32, 43, 2);
  },

  // Interceptador fino de asas avançadas (forward-swept)
  lance: (g) => {
    g.fillStyle(0x3a5a78, 1);
    g.fillTriangle(21, 34, 4, 20, 22, 26);   // asa esquerda, para frente
    g.fillTriangle(27, 34, 44, 20, 26, 26);  // asa direita
    g.fillStyle(0x2e4a64, 1);
    g.fillTriangle(20, 38, 13, 46, 22, 43);  // estabilizadores
    g.fillTriangle(28, 38, 35, 46, 26, 43);
    g.fillStyle(0xbfd7ea, 1);                // fuselagem agulha
    g.fillTriangle(24, 1, 28, 34, 24, 45);
    g.fillTriangle(24, 1, 20, 34, 24, 45);
    g.lineStyle(1.5, CYAN, 0.9);
    g.strokeTriangle(24, 1, 28, 34, 24, 45);
    g.strokeTriangle(24, 1, 20, 34, 24, 45);
    g.fillStyle(CYAN, 0.95);                 // canopy alongado
    g.fillEllipse(24, 15, 6, 15);
    g.fillStyle(WHITE, 0.7);
    g.fillEllipse(23, 11, 2.5, 6);
    g.fillStyle(0xffa040, 1);                // motor único
    g.fillCircle(24, 44, 3.2);
  },

  // Bimotor de fuselagem dupla, com cabine central suspensa
  twin: (g) => {
    g.fillStyle(0x2e4a64, 1);                // asa central
    g.fillRoundedRect(8, 26, 32, 8, 3);
    g.fillStyle(0x3a5a78, 1);                // canard dianteiro
    g.fillRoundedRect(13, 14, 22, 5, 2);
    g.fillStyle(0xbfd7ea, 1);                // duas fuselagens
    g.fillTriangle(13, 6, 17, 30, 13, 45);
    g.fillTriangle(13, 6, 9, 30, 13, 45);
    g.fillTriangle(35, 6, 39, 30, 35, 45);
    g.fillTriangle(35, 6, 31, 30, 35, 45);
    g.lineStyle(1.5, CYAN, 0.9);
    g.strokeTriangle(13, 6, 17, 30, 13, 45);
    g.strokeTriangle(13, 6, 9, 30, 13, 45);
    g.strokeTriangle(35, 6, 39, 30, 35, 45);
    g.strokeTriangle(35, 6, 31, 30, 35, 45);
    g.fillStyle(0x8fa8c0, 1);                // cápsula da cabine
    g.fillRoundedRect(19, 16, 10, 18, 5);
    g.lineStyle(1.5, CYAN, 0.9);
    g.strokeRoundedRect(19, 16, 10, 18, 5);
    g.fillStyle(CYAN, 0.95);                 // canopy
    g.fillEllipse(24, 22, 6, 9);
    g.fillStyle(WHITE, 0.7);
    g.fillEllipse(23, 20, 2.5, 4);
    g.fillStyle(0xffa040, 1);                // motor em cada fuselagem
    g.fillCircle(13, 44, 2.6);
    g.fillCircle(35, 44, 2.6);
  },
};

/**
 * Halo desenhado NA TEXTURA, em passadas de alpha decrescente.
 *
 * Post-FX de brilho é aplicado por objeto e custa uma passada de
 * render em cada um, então é reservado para poucos alvos (jogador,
 * núcleo do chefe, coletáveis). Para todo o resto, o halo assado na
 * textura entrega o mesmo efeito de graça — e funciona igual no
 * fallback Canvas, onde shaders não existem.
 */
function halo(g, color, drawShape) {
  [[7, 0.05], [4, 0.09], [2, 0.2]].forEach(([width, alpha]) => {
    g.lineStyle(width, color, alpha);
    drawShape(g);
  });
}

function buildAircraft(f) {
  // Modelo escolhido pelo jogador (ver AIRCRAFT.neon)
  const model = PLAYER_MODELS[themeManager.aircraft.id] || PLAYER_MODELS.interceptor;
  f.make('player', 48, 48, model);

  // Sombra difusa em camadas (o retrô usa um bloco duro de pixels)
  f.make('shadow', 48, 20, (g) => {
    g.fillStyle(0x000000, 0.12);
    g.fillEllipse(24, 10, 48, 18);
    g.fillStyle(0x000000, 0.2);
    g.fillEllipse(24, 10, 40, 13);
    g.fillStyle(0x000000, 0.28);
    g.fillEllipse(24, 10, 28, 9);
  });

  // Barco-patrulha (56×42) — casco escuro com contorno de ameaça
  f.make('boat', 56, 42, (g) => {
    halo(g, RED, (gg) => gg.strokeRoundedRect(3, 12, 50, 22, 8));
    g.fillStyle(0x1c2620, 1);
    g.fillRoundedRect(3, 12, 50, 22, 8);
    g.lineStyle(1.5, RED, 0.85);
    g.strokeRoundedRect(3, 12, 50, 22, 8);
    g.fillStyle(0x2c3a30, 1);
    g.fillRoundedRect(8, 14, 40, 8, 3);
    g.fillStyle(0x39493c, 1);
    g.fillRoundedRect(20, 3, 17, 13, 3);
    g.lineStyle(1, ORANGE, 0.7);
    g.strokeRoundedRect(20, 3, 17, 13, 3);
    g.fillStyle(GLASS, 0.85);
    g.fillRect(23, 6, 11, 4);
    g.fillStyle(0x101812, 1);
    g.fillRect(45, 19, 9, 4);
    g.fillStyle(ORANGE, 0.9);
    g.fillCircle(45, 21, 3);
    g.lineStyle(2, WHITE, 0.28);
    g.lineBetween(4, 36, 12, 39);
    g.lineBetween(10, 36, 20, 40);
  });

  // Helicóptero de ataque (46×40) + hélice
  f.make('heli', 46, 40, (g) => {
    halo(g, ORANGE, (gg) => gg.strokeEllipse(19, 20, 32, 21));
    g.fillStyle(0x241d16, 1);
    g.fillRect(31, 16, 13, 6);
    g.fillTriangle(43, 13, 43, 25, 38, 19);
    g.fillStyle(0x2b2318, 1);
    g.fillEllipse(19, 20, 32, 21);
    g.lineStyle(1.5, ORANGE, 0.85);
    g.strokeEllipse(19, 20, 32, 21);
    g.fillStyle(GLASS, 0.85);
    g.fillEllipse(9, 19, 10, 12);
    g.fillStyle(0x141009, 1);
    g.fillRect(14, 29, 10, 3);
    g.lineStyle(1.5, 0x6b5a41, 1);
    g.lineBetween(8, 33, 8, 36);
    g.lineBetween(28, 33, 28, 36);
    g.lineBetween(4, 36, 33, 36);
    g.fillStyle(0x141009, 1);
    g.fillRect(17, 7, 4, 6);
  });

  // Balão (32×44): envelope luminoso com gomos e cesta escura.
  f.make('balloon', 32, 44, (g) => {
    g.fillStyle(RED, 0.22);                       // halo
    g.fillEllipse(16, 15, 30, 30);
    g.fillStyle(0xc0392b, 1);                     // envelope
    g.fillEllipse(16, 15, 26, 27);
    g.fillStyle(YELLOW, 0.9);                     // gomos claros
    g.fillEllipse(16, 15, 9, 27);
    g.lineStyle(1.5, ORANGE, 0.9);                // contorno
    g.strokeEllipse(16, 15, 26, 27);
    g.lineStyle(1, 0x2a2018, 1);                  // cabos
    g.lineBetween(10, 27, 12, 33);
    g.lineBetween(22, 27, 20, 33);
    g.fillStyle(0x5c3b1a, 1);                     // cesta
    g.fillRoundedRect(11, 33, 10, 8, 2);
    g.lineStyle(1, 0x2a2018, 1);
    g.strokeRoundedRect(11, 33, 10, 8, 2);
  });

  // Caça inimigo (40×40) apontando para BAIXO: mergulha na direção do
  // jogador. Contorno vermelho para ler como ameaça, ao contrário do
  // ciano que marca tudo que é do jogador.
  f.make('jet', 40, 40, (g) => {
    g.fillStyle(0x6b7280, 1);                     // asas varridas
    g.fillTriangle(20, 24, 2, 6, 19, 14);
    g.fillTriangle(20, 24, 38, 6, 21, 14);
    g.fillStyle(0x565d68, 1);                     // estabilizadores
    g.fillTriangle(21, 6, 29, 0, 19, 3);
    g.fillTriangle(19, 6, 11, 0, 21, 3);
    g.fillStyle(0xc7cdd6, 1);                     // fuselagem
    g.fillTriangle(20, 38, 26, 10, 20, 2);
    g.fillTriangle(20, 38, 14, 10, 20, 2);
    g.lineStyle(1.5, RED, 0.9);                   // contorno de ameaça
    g.strokeTriangle(20, 38, 26, 10, 20, 2);
    g.strokeTriangle(20, 38, 14, 10, 20, 2);
    g.fillStyle(RED, 0.95);                       // canopy
    g.fillEllipse(20, 22, 7, 11);
    g.fillStyle(WHITE, 0.65);
    g.fillEllipse(20, 25, 3, 5);
    g.fillStyle(0xffa040, 1);                     // motores (na traseira, topo)
    g.fillCircle(17, 4, 2.4);
    g.fillCircle(23, 4, 2.4);
  });

  f.make('heli-rotor', 60, 10, (g) => {
    g.fillStyle(0x222222, 0.85);
    g.fillRoundedRect(1, 3, 58, 4, 2);
    g.fillStyle(YELLOW, 0.9);
    g.fillRect(1, 3, 5, 4);
    g.fillRect(54, 3, 5, 4);
    g.fillStyle(0x444444, 1);
    g.fillCircle(30, 5, 4);
  });
}

// ------------------------------------------------------------
// Unidades terrestres
// ------------------------------------------------------------
function buildGroundUnits(f) {
  f.make('turret-base', 44, 44, (g) => {
    g.fillStyle(0x3c3c46, 1);
    g.fillCircle(22, 22, 20);
    g.lineStyle(2, 0x22222a, 1);
    g.strokeCircle(22, 22, 20);
    g.fillStyle(0x55555f, 1);
    g.fillCircle(22, 22, 13);
    g.fillStyle(0x22222a, 1);
    g.fillCircle(10, 10, 2);
    g.fillCircle(34, 10, 2);
    g.fillCircle(10, 34, 2);
    g.fillCircle(34, 34, 2);
    g.lineStyle(2, YELLOW, 0.7);
    g.strokeCircle(22, 22, 17);
  });

  f.make('turret-barrel', 40, 12, (g) => {
    g.fillStyle(0x2a2a33, 1);
    g.fillRect(7, 3, 29, 6);
    g.fillStyle(0x1a1a20, 1);
    g.fillRect(33, 1, 6, 10);
    g.fillStyle(0x55555f, 1);
    g.fillCircle(8, 6, 5);
  });

  f.make('missile-launcher', 56, 48, (g) => {
    g.fillStyle(0x22222a, 1);
    g.fillRoundedRect(4, 34, 48, 10, 5);
    g.fillStyle(0x3a3a44, 1);
    for (let x = 8; x < 50; x += 8) g.fillCircle(x, 39, 3);
    g.fillStyle(0x5c4a3a, 1);
    g.fillRoundedRect(6, 22, 44, 14, 4);
    g.lineStyle(2, 0x33291f, 1);
    g.strokeRoundedRect(6, 22, 44, 14, 4);
    g.fillStyle(0x3a3a44, 1);
    g.fillRoundedRect(20, 2, 16, 26, 3);
    g.lineStyle(2, 0x22222a, 1);
    g.strokeRoundedRect(20, 2, 16, 26, 3);
    g.fillStyle(RED, 1);
    g.fillTriangle(28, 30, 23, 22, 33, 22);
    g.fillStyle(YELLOW, 1);
    g.fillCircle(12, 25, 3);
    g.fillStyle(WHITE, 0.7);
    g.fillCircle(11, 24, 1.2);
  });

  f.make('telegraph-line', 4, 64, (g) => {
    g.fillStyle(WHITE, 1);
    for (let y = 0; y < 64; y += 12) g.fillRect(0, y, 4, 7);
  });
}

// ------------------------------------------------------------
// Navio blindado e chefe
// ------------------------------------------------------------
function buildCapitalShips(f) {
  f.make('warship', 90, 70, (g) => {
    g.fillStyle(0x4a5666, 1);
    g.fillRoundedRect(4, 6, 82, 58, 14);
    g.lineStyle(2, 0x2a333e, 1);
    g.strokeRoundedRect(4, 6, 82, 58, 14);
    g.fillStyle(0x3c4654, 1);
    g.fillTriangle(8, 64, 82, 64, 45, 52);
    g.fillStyle(0x5a6878, 1);
    g.fillRoundedRect(14, 14, 62, 40, 8);
    g.fillStyle(0x6b7a8c, 1);
    g.fillRoundedRect(34, 28, 22, 14, 3);
    g.fillStyle(GLASS, 0.9);
    g.fillRect(38, 31, 14, 3);
    g.fillStyle(0x2a333e, 1);
    g.fillCircle(45, 18, 7);
    g.fillCircle(45, 52, 7);
    g.fillStyle(0x1a2027, 1);
    g.fillRect(42, 8, 3, 10);
    g.fillRect(48, 8, 3, 10);
    g.fillRect(42, 52, 3, 12);
    g.fillRect(48, 52, 3, 12);
    g.fillStyle(YELLOW, 0.85);
    g.fillRect(6, 20, 3, 10);
    g.fillRect(6, 40, 3, 10);
    g.fillRect(81, 20, 3, 10);
    g.fillRect(81, 40, 3, 10);
  });

  f.make('boss-hull', 130, 86, (g) => {
    g.fillStyle(0x3c4654, 1);
    g.fillRoundedRect(4, 8, 122, 68, 16);
    g.lineStyle(3, 0x1e252e, 1);
    g.strokeRoundedRect(4, 8, 122, 68, 16);
    g.fillStyle(0x2e3742, 1);
    g.fillTriangle(10, 76, 120, 76, 65, 60);
    g.fillStyle(0x4e5c6c, 1);
    g.fillRoundedRect(18, 16, 94, 48, 10);
    g.fillStyle(0x5f6e80, 1);
    g.fillRoundedRect(50, 30, 30, 20, 4);
    g.fillStyle(RED, 0.9);
    g.fillRect(55, 34, 20, 4);
    g.fillStyle(0x1e252e, 1);
    g.fillCircle(20, 42, 11);
    g.fillCircle(110, 42, 11);
    g.fillStyle(0x11161c, 1);
    g.fillRect(8, 38, 12, 4);
    g.fillRect(110, 38, 12, 4);
    g.fillStyle(0x2a333e, 1);
    g.fillRoundedRect(38, 12, 14, 16, 3);
    g.fillRoundedRect(78, 12, 14, 16, 3);
    g.fillStyle(YELLOW, 0.85);
    g.fillRect(6, 24, 4, 14);
    g.fillRect(6, 50, 4, 14);
    g.fillRect(120, 24, 4, 14);
    g.fillRect(120, 50, 4, 14);
  });

  f.make('boss-core', 36, 36, (g) => {
    g.fillStyle(RED, 0.35);
    g.fillCircle(18, 18, 17);
    g.fillStyle(ORANGE, 0.9);
    g.fillCircle(18, 18, 11);
    g.fillStyle(WHITE, 1);
    g.fillCircle(18, 18, 5);
  });
}

// ------------------------------------------------------------
// Projéteis
// ------------------------------------------------------------
function buildProjectiles(f) {
  // Traçante: o halo é assado na textura porque há até 30 projéteis
  // simultâneos — post-FX em cada um seria caro sem ganho visual.
  f.make('proj-player', 10, 24, (g) => {
    g.fillStyle(CYAN, 0.1);
    g.fillRoundedRect(0, 0, 10, 24, 5);
    g.fillStyle(CYAN, 0.22);
    g.fillRoundedRect(2, 1, 6, 22, 3);
    g.fillStyle(CYAN, 0.7);
    g.fillRoundedRect(3, 2, 4, 20, 2);
    g.fillStyle(WHITE, 1);
    g.fillRoundedRect(4, 3, 2, 18, 1);
  });

  f.make('proj-enemy', 14, 14, (g) => {
    g.fillStyle(RED, 0.12);
    g.fillCircle(7, 7, 7);
    g.fillStyle(RED, 0.35);
    g.fillCircle(7, 7, 5);
    g.fillStyle(ORANGE, 1);
    g.fillCircle(7, 7, 3);
    g.fillStyle(WHITE, 1);
    g.fillCircle(7, 7, 1.4);
  });

  f.make('proj-missile', 8, 16, (g) => {
    g.fillStyle(0xdfe6ee, 1);
    g.fillRoundedRect(2, 4, 4, 9, 2);
    g.fillStyle(RED, 1);
    g.fillTriangle(4, 0, 2, 5, 6, 5);
    g.fillStyle(0x2a333e, 1);
    g.fillTriangle(2, 13, 0, 16, 2, 11);
    g.fillTriangle(6, 13, 8, 16, 6, 11);
    g.fillStyle(0xffa040, 1);
    g.fillRect(3, 13, 2, 3);
  });
}

// ------------------------------------------------------------
// Cenário
// ------------------------------------------------------------
function buildWorldProps(f) {
  f.make('rock', 52, 44, (g) => {
    const pts = [
      { x: 8, y: 36 }, { x: 4, y: 20 }, { x: 16, y: 6 }, { x: 34, y: 2 },
      { x: 48, y: 14 }, { x: 44, y: 32 }, { x: 30, y: 42 }, { x: 14, y: 40 },
    ];
    g.fillStyle(0x6b7c85, 1);
    g.fillPoints(pts, true);
    g.lineStyle(2, 0x424e55, 1);
    g.strokePoints(pts, true);
    g.lineStyle(1.5, 0x424e55, 0.9);
    g.lineBetween(16, 8, 24, 22);
    g.lineBetween(24, 22, 40, 26);
    g.lineStyle(1.5, 0x9fb3bc, 0.8);
    g.lineBetween(18, 7, 30, 4);
    g.lineBetween(10, 20, 18, 10);
  });

  f.make('bridge-module', 100, 44, (g) => {
    g.fillStyle(0x4a5568, 1);
    g.fillRect(0, 8, 100, 28);
    g.lineStyle(2, 0x2a3440, 1);
    g.strokeRect(1, 9, 98, 26);
    g.lineStyle(2, 0x2a3440, 0.9);
    for (let x = 0; x < 100; x += 25) {
      g.lineBetween(x, 36, x + 25, 8);
      g.lineBetween(x, 8, x + 25, 36);
    }
    for (let x = 0; x < 100; x += 16) {
      g.fillStyle(x % 32 === 0 ? YELLOW : 0x2a3440, 0.9);
      g.fillRect(x, 8, 16, 5);
    }
    g.fillStyle(0x39424f, 1);
    g.fillRect(0, 0, 7, 44);
    g.fillRect(93, 0, 7, 44);
  });

  f.make('foam', 64, 10, (g) => {
    g.fillStyle(WHITE, 0.22);
    g.fillRoundedRect(0, 1, 64, 4, 2);
    g.fillStyle(WHITE, 0.13);
    g.fillRoundedRect(10, 6, 44, 3, 1.5);
  });
}

// ------------------------------------------------------------
// Coletáveis
// ------------------------------------------------------------
function buildPickups(f) {
  // Depósito de combustível: torre ALTA (32×56 nativo, exibido em 2×).
  // Mesmas dimensões do sprite original do Atari, para os dois temas se
  // comportarem igual. A altura é o que dá tempo de sobrevoo.
  f.make('fuel', 32, 56, (g) => {
    g.fillStyle(0x2ecc71, 0.22);          // halo
    g.fillRoundedRect(1, 3, 30, 50, 10);
    g.fillStyle(0x1e8449, 1);             // corpo do tanque
    g.fillRoundedRect(4, 6, 24, 44, 7);
    g.lineStyle(2, 0x2ecc71, 1);
    g.strokeRoundedRect(4, 6, 24, 44, 7);
    g.fillStyle(0x27ae60, 1);             // faixas de nível
    g.fillRect(4, 20, 24, 4);
    g.fillRect(4, 32, 24, 4);
    // "F" e "L" sugeridos em blocos, como no letreiro original
    g.fillStyle(WHITE, 1);
    g.fillRect(10, 10, 12, 3);
    g.fillRect(10, 10, 3, 8);
    g.fillRect(10, 38, 3, 8);
    g.fillRect(10, 43, 12, 3);
    g.fillStyle(CYAN, 0.9);               // bocal
    g.fillRect(13, 1, 6, 5);
  });

  f.make('powerup-double', 30, 30, (g) => {
    g.fillStyle(YELLOW, 0.3);
    g.fillCircle(15, 15, 14);
    const hex = [
      { x: 15, y: 3 }, { x: 25, y: 9 }, { x: 25, y: 21 },
      { x: 15, y: 27 }, { x: 5, y: 21 }, { x: 5, y: 9 },
    ];
    g.fillStyle(0x8a6d1a, 1);
    g.fillPoints(hex, true);
    g.lineStyle(2, YELLOW, 1);
    g.strokePoints(hex, true);
    g.fillStyle(WHITE, 1);
    g.fillRect(10, 10, 3, 11);
    g.fillRect(17, 10, 3, 11);
    g.fillStyle(CYAN, 1);
    g.fillRect(10, 8, 3, 3);
    g.fillRect(17, 8, 3, 3);
  });
}

// ------------------------------------------------------------
// Partículas e explosão (3 quadros de anel em expansão)
// ------------------------------------------------------------
function buildEffects(f) {
  f.make('particle-dot', 16, 16, (g) => {
    g.fillStyle(WHITE, 0.25);
    g.fillCircle(8, 8, 7);
    g.fillStyle(WHITE, 0.6);
    g.fillCircle(8, 8, 4.5);
    g.fillStyle(WHITE, 1);
    g.fillCircle(8, 8, 2.5);
  });

  f.make('smoke', 24, 24, (g) => {
    g.fillStyle(0x888888, 0.28);
    g.fillCircle(12, 12, 10);
    g.fillStyle(0x777777, 0.2);
    g.fillCircle(8, 9, 6);
    g.fillCircle(16, 15, 7);
  });

  f.make('explosion1', 32, 32, (g) => {
    g.fillStyle(YELLOW, 0.35);
    g.fillCircle(16, 16, 12);
    g.fillStyle(0xfff2b0, 0.8);
    g.fillCircle(16, 16, 8);
    g.fillStyle(WHITE, 1);
    g.fillCircle(16, 16, 4);
  });

  f.make('explosion2', 32, 32, (g) => {
    g.fillStyle(ORANGE, 0.28);
    g.fillCircle(16, 16, 16);
    g.lineStyle(5, YELLOW, 0.9);
    g.strokeCircle(16, 16, 11);
    g.fillStyle(WHITE, 0.85);
    g.fillCircle(16, 16, 3);
  });

  f.make('explosion3', 32, 32, (g) => {
    g.lineStyle(3, RED, 0.55);
    g.strokeCircle(16, 16, 15);
    g.lineStyle(2, ORANGE, 0.35);
    g.strokeCircle(16, 16, 10);
  });
}

// ------------------------------------------------------------
// Ícones de HUD
// ------------------------------------------------------------
function buildIcons(f) {
  f.make('bomb-icon', 24, 24, (g) => {
    g.fillStyle(0x22222a, 1);
    g.fillCircle(12, 14, 8);
    g.lineStyle(2, 0x55555f, 1);
    g.strokeCircle(12, 14, 8);
    g.lineStyle(2, 0x8a6d1a, 1);
    g.lineBetween(16, 8, 20, 4);
    g.fillStyle(YELLOW, 1);
    g.fillCircle(21, 3, 2.5);
    g.fillStyle(WHITE, 0.5);
    g.fillCircle(9, 11, 2.5);
  });

  f.make('hud-diamond', 16, 16, (g) => {
    g.fillStyle(CYAN, 1);
    g.fillTriangle(8, 0, 16, 8, 8, 16);
    g.fillTriangle(8, 0, 0, 8, 8, 16);
    g.fillStyle(0x050d1a, 1);
    g.fillTriangle(8, 4, 12, 8, 8, 12);
    g.fillTriangle(8, 4, 4, 8, 8, 12);
  });
}

// ------------------------------------------------------------
// Decorações de margem, uma dupla por bioma
// ------------------------------------------------------------
function buildDecorations(f) {
  // ----- Floresta -----
  f.make('deco-tree', 40, 48, (g) => {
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

  f.make('deco-bush', 32, 24, (g) => {
    g.fillStyle(0x14401f, 1);
    g.fillCircle(9, 15, 8);
    g.fillCircle(20, 12, 9);
    g.fillCircle(27, 17, 6);
    g.fillStyle(0x2e7d46, 0.8);
    g.fillCircle(18, 9, 5);
  });

  // ----- Deserto -----
  f.make('deco-cactus', 32, 48, (g) => {
    g.fillStyle(0x2e7d46, 1);
    g.fillRoundedRect(12, 6, 9, 40, 4);
    g.fillRoundedRect(3, 16, 7, 16, 3);
    g.fillRoundedRect(22, 12, 7, 20, 3);
    g.lineStyle(1.5, 0x63c98a, 0.7);
    g.strokeRoundedRect(12, 6, 9, 40, 4);
    g.fillStyle(0x9a7a3e, 1);
    g.fillEllipse(16, 46, 18, 5);
  });

  f.make('deco-dune', 48, 28, (g) => {
    g.fillStyle(0x9a7a3e, 1);
    g.fillEllipse(24, 22, 46, 18);
    g.fillStyle(0xc2a05a, 1);
    g.fillEllipse(22, 18, 34, 13);
    g.fillStyle(0xd9bc7a, 0.85);
    g.fillEllipse(20, 15, 18, 7);
  });

  // ----- Ártico -----
  f.make('deco-pine', 36, 48, (g) => {
    g.fillStyle(0x5a4028, 1);
    g.fillRect(16, 36, 5, 11);
    g.fillStyle(0x14401f, 1);
    g.fillTriangle(18, 2, 6, 22, 30, 22);
    g.fillTriangle(18, 14, 3, 38, 33, 38);
    g.fillStyle(WHITE, 0.85);
    g.fillTriangle(18, 2, 13, 11, 23, 11);
    g.fillTriangle(18, 14, 10, 26, 26, 26);
  });

  f.make('deco-ice', 40, 32, (g) => {
    g.fillStyle(0x6ea8c8, 0.5);
    g.fillCircle(20, 18, 15);
    const shard = [
      { x: 6, y: 28 }, { x: 12, y: 8 }, { x: 22, y: 3 },
      { x: 34, y: 12 }, { x: 32, y: 28 },
    ];
    g.fillStyle(0x9fd4e8, 1);
    g.fillPoints(shard, true);
    g.lineStyle(2, WHITE, 0.9);
    g.strokePoints(shard, true);
    g.fillStyle(WHITE, 0.7);
    g.fillTriangle(16, 22, 20, 8, 24, 22);
  });

  // ----- Industrial -----
  f.make('deco-silo', 32, 48, (g) => {
    g.fillStyle(0x4a4a52, 1);
    g.fillRoundedRect(5, 6, 22, 38, 6);
    g.lineStyle(2, 0x22222a, 1);
    g.strokeRoundedRect(5, 6, 22, 38, 6);
    g.fillStyle(YELLOW, 0.85);
    g.fillRect(5, 16, 22, 4);
    g.fillRect(5, 30, 22, 4);
    g.fillStyle(0x6a6a75, 1);
    g.fillRoundedRect(9, 2, 14, 6, 3);
  });

  f.make('deco-pipe', 44, 24, (g) => {
    g.fillStyle(0x4a4a52, 1);
    g.fillRoundedRect(2, 7, 40, 11, 5);
    g.lineStyle(2, 0x22222a, 1);
    g.strokeRoundedRect(2, 7, 40, 11, 5);
    g.fillStyle(0x6a6a75, 1);
    g.fillRect(11, 5, 4, 15);
    g.fillRect(29, 5, 4, 15);
  });

  // ----- Vulcânico -----
  f.make('deco-lavarock', 44, 36, (g) => {
    const pts = [
      { x: 5, y: 30 }, { x: 9, y: 12 }, { x: 22, y: 4 },
      { x: 38, y: 13 }, { x: 39, y: 30 },
    ];
    g.fillStyle(0x1a1418, 1);
    g.fillPoints(pts, true);
    g.lineStyle(2, 0x4a3038, 1);
    g.strokePoints(pts, true);
    g.lineStyle(2.5, 0xff5a20, 0.9);   // fendas incandescentes
    g.lineBetween(14, 26, 20, 14);
    g.lineBetween(20, 14, 30, 22);
    g.lineStyle(1.5, YELLOW, 0.7);
    g.lineBetween(21, 16, 27, 21);
  });

  f.make('deco-vent', 36, 36, (g) => {
    g.fillStyle(0x2a2024, 1);
    g.fillEllipse(18, 28, 32, 12);
    g.fillStyle(0xff5a20, 0.3);
    g.fillEllipse(18, 18, 20, 26);
    g.fillStyle(0xff8a3a, 0.75);
    g.fillEllipse(18, 20, 11, 18);
    g.fillStyle(0xffe070, 1);
    g.fillEllipse(18, 24, 6, 9);
  });

  // ----- Megacidade -----
  f.make('deco-building', 40, 56, (g) => {
    g.fillStyle(0x2a3040, 1);
    g.fillRoundedRect(5, 4, 30, 50, 3);
    g.lineStyle(2, 0x1c2230, 1);
    g.strokeRoundedRect(5, 4, 30, 50, 3);
    g.fillStyle(0x3e4a66, 1);
    g.fillRect(5, 4, 30, 4);
    // Janelas acesas em xadrez
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 3; col++) {
        const lit = (row + col) % 2 === 0;
        g.fillStyle(lit ? YELLOW : 0x18202c, lit ? 0.9 : 1);
        g.fillRect(9 + col * 9, 12 + row * 7, 6, 4);
      }
    }
  });

  f.make('deco-antenna', 28, 56, (g) => {
    g.lineStyle(2.5, 0x4a5468, 1);
    g.lineBetween(6, 54, 14, 6);   // pernas da torre
    g.lineBetween(22, 54, 14, 6);
    g.lineStyle(1.5, 0x3e4a66, 1); // travessas
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      const y = 50 - i * 9;
      const lx = Phaser.Math.Linear(6, 14, t);
      const rx = Phaser.Math.Linear(22, 14, t);
      g.lineBetween(lx, y, rx, y);
    }
    g.fillStyle(RED, 0.35);        // farol de topo com brilho
    g.fillCircle(14, 5, 6);
    g.fillStyle(RED, 1);
    g.fillCircle(14, 5, 3);
  });
}
