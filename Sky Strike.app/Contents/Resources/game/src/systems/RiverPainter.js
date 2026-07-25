// ============================================================
// RiverPainter — desenha o rio e as margens no estilo do tema.
//
// Por que existe: o rio cobre praticamente a tela inteira. Antes
// os dois temas compartilhavam o mesmo desenho de terreno, então
// trocar de estilo só mudava os sprites — a leitura geral da
// imagem continuava idêntica.
//
//   RETRÔ — o desenho ORIGINAL, preservado intacto. É a referência
//     do jogo e não deve ser mexido.
//
//   NEON  — terra quase preta com linhas topográficas, água
//     escura em camadas translúcidas, linha d'água luminosa em
//     várias passadas de halo e grade synthwave escorrendo.
//
// A GEOMETRIA é a mesma nos dois casos (vem do LevelGenerator),
// então a colisão analítica com as margens continua válida —
// só a pintura muda.
// ============================================================

import themeManager from './ThemeManager.js';

const lerp = (a, b, t) => a + (b - a) * t;

/** Mistura duas cores 0xRRGGBB por um fator 0..1. */
function mix(colorA, colorB, t) {
  const a = Phaser.Display.Color.IntegerToColor(colorA);
  const b = Phaser.Display.Color.IntegerToColor(colorB);
  return Phaser.Display.Color.GetColor(
    Math.round(lerp(a.red, b.red, t)),
    Math.round(lerp(a.green, b.green, t)),
    Math.round(lerp(a.blue, b.blue, t)),
  );
}

/** Geometria do rio (e da ilha) numa fração t do segmento. */
function edgesAt(seg, t) {
  const center = lerp(seg.centerTop, seg.centerBottom, t);
  const width = lerp(seg.widthTop, seg.widthBottom, t);
  return { left: center - width / 2, right: center + width / 2, center, width };
}

function islandEdgesAt(seg, t) {
  const center = lerp(seg.islandCenterTop, seg.islandCenterBottom, t);
  const width = lerp(seg.islandWidthTop, seg.islandWidthBottom, t);
  return { left: center - width / 2, right: center + width / 2, center, width };
}

// ============================================================
// API
// ============================================================

/**
 * Pinta a camada estática do segmento (água + terra + ilha).
 * `ctx` = { H, W, biome }.
 */
export function paintSegment(g, seg, ctx) {
  g.clear();
  if (themeManager.isRetro) paintRetro(g, seg, ctx);
  else paintNeon(g, seg, ctx);
}

/**
 * Pinta a camada dinâmica (correnteza), redesenhada por frame com
 * `phase` deslizante para a água parecer ter fluxo próprio.
 */
export function paintWaterFx(g, seg, ctx, phase) {
  g.clear();
  if (themeManager.isRetro) fxRetro(g, seg, ctx, phase);
  else fxNeon(g, seg, ctx, phase);
}

// ============================================================
// RETRÔ — o desenho ORIGINAL do rio, preservado.
//
// Este é o traçado que o jogo sempre teve, movido para cá sem
// alteração de aparência. A única diferença em relação ao código
// antigo é que a terra vai até `ctx.W` (largura real do mundo) em
// vez de uma constante de 540 px — é o mínimo necessário para as
// margens cobrirem a tela inteira em monitores largos.
//
// Não "modernize" nada aqui: a fidelidade ao visual original é o
// propósito do tema.
// ============================================================
function paintRetro(g, seg, ctx) {
  const { H, W, biome: b } = ctx;

  const lt = seg.centerTop - seg.widthTop / 2;
  const rt = seg.centerTop + seg.widthTop / 2;
  const lb = seg.centerBottom - seg.widthBottom / 2;
  const rb = seg.centerBottom + seg.widthBottom / 2;

  // Água (base + centro mais profundo)
  g.fillStyle(b.water, 1);
  g.fillPoints([{ x: lt, y: 0 }, { x: rt, y: 0 }, { x: rb, y: H + 1 }, { x: lb, y: H + 1 }], true);
  g.fillStyle(b.waterDark, 0.5);
  const insetT = seg.widthTop * 0.18;
  const insetB = seg.widthBottom * 0.18;
  g.fillPoints([
    { x: lt + insetT, y: 0 }, { x: rt - insetT, y: 0 },
    { x: rb - insetB, y: H + 1 }, { x: lb + insetB, y: H + 1 },
  ], true);

  // Margens (terra)
  g.fillStyle(b.bank, 1);
  g.fillPoints([{ x: 0, y: 0 }, { x: lt, y: 0 }, { x: lb, y: H + 1 }, { x: 0, y: H + 1 }], true);
  g.fillPoints([
    { x: rt, y: 0 }, { x: W, y: 0 },
    { x: W, y: H + 1 }, { x: rb, y: H + 1 },
  ], true);

  // Sombreamento interno da margem (profundidade)
  g.fillStyle(b.bankDark, 0.55);
  g.fillPoints([{ x: lt - 14, y: 0 }, { x: lt, y: 0 }, { x: lb, y: H + 1 }, { x: lb - 14, y: H + 1 }], true);
  g.fillPoints([{ x: rt, y: 0 }, { x: rt + 14, y: 0 }, { x: rb + 14, y: H + 1 }, { x: rb, y: H + 1 }], true);

  // Manchas de terreno: quebram a cor chapada da margem e dão
  // textura ao bioma. Os seeds são sorteados a cada reciclagem.
  (seg.bankSeeds || []).forEach((patch, i) => {
    const t = patch.t;
    const edge = patch.left
      ? Phaser.Math.Linear(lt, lb, t)
      : Phaser.Math.Linear(rt, rb, t);
    const room = patch.left ? edge - 6 : W - edge - 6;
    if (room < 26) return;
    const w = 14 + patch.s * Math.min(40, room - 12);
    const x = patch.left ? edge - 6 - w : edge + 6;
    g.fillStyle(i % 2 === 0 ? b.bankDark : b.bankEdge, 0.22);
    g.fillRect(x, t * H, w, 10 + patch.s * 16);
  });

  // Borda viva (linha de contato água/terra)
  g.lineStyle(3, b.bankEdge, 0.85);
  g.lineBetween(lt, 0, lb, H + 1);
  g.lineBetween(rt, 0, rb, H + 1);

  paintRetroIsland(g, seg, ctx);
}

/** Massa de terra central que divide o rio em dois canais (original). */
function paintRetroIsland(g, seg, ctx) {
  if (seg.islandWidthTop <= 0 && seg.islandWidthBottom <= 0) return;
  const { H, biome: b } = ctx;

  const ilt = seg.islandCenterTop - seg.islandWidthTop / 2;
  const irt = seg.islandCenterTop + seg.islandWidthTop / 2;
  const ilb = seg.islandCenterBottom - seg.islandWidthBottom / 2;
  const irb = seg.islandCenterBottom + seg.islandWidthBottom / 2;

  // Corpo de terra
  g.fillStyle(b.bank, 1);
  g.fillPoints([
    { x: ilt, y: 0 }, { x: irt, y: 0 },
    { x: irb, y: H + 1 }, { x: ilb, y: H + 1 },
  ], true);

  // Miolo mais escuro, para não ficar um borrão chapado
  const insetT = seg.islandWidthTop * 0.3;
  const insetB = seg.islandWidthBottom * 0.3;
  g.fillStyle(b.bankDark, 0.5);
  g.fillPoints([
    { x: ilt + insetT, y: 0 }, { x: irt - insetT, y: 0 },
    { x: irb - insetB, y: H + 1 }, { x: ilb + insetB, y: H + 1 },
  ], true);

  // Borda viva nas duas margens da ilha
  g.lineStyle(3, b.bankEdge, 0.85);
  g.lineBetween(ilt, 0, ilb, H + 1);
  g.lineBetween(irt, 0, irb, H + 1);
}

/** Correnteza retrô: os mesmos riscos diagonais finos do original. */
function fxRetro(g, seg, ctx, phase) {
  const { H } = ctx;
  g.lineStyle(2, seg.biome.waterFoam, 0.2);

  for (let i = 0; i < 3; i++) {
    const yy = (((i / 3) * H) + phase) % H;
    const t = yy / H;
    const e = edgesAt(seg, t);
    const xl = e.left + 16;
    const xr = e.right - 16;
    if (xr - xl <= 40) continue;
    const x1 = xl + seg.streakSeeds[i] * (xr - xl) * 0.6;
    g.lineBetween(x1, yy, x1 + 26 + seg.streakSeeds[i] * 28, yy + 3);
  }
}

// ============================================================
// NEON — camadas translúcidas, halo e grade
// ============================================================
function paintNeon(g, seg, ctx) {
  const { H, W, biome: b } = ctx;

  const lt = seg.centerTop - seg.widthTop / 2;
  const rt = seg.centerTop + seg.widthTop / 2;
  const lb = seg.centerBottom - seg.widthBottom / 2;
  const rb = seg.centerBottom + seg.widthBottom / 2;

  // ---------- Terra: base quase preta ----------
  // O bioma entra como TINTE por cima, não como cor de base: assim o
  // deserto e o ártico continuam reconhecíveis, mas o conjunto fica
  // escuro o bastante para o brilho da água ser o que salta aos olhos.
  const ground = mix(b.bankDark, 0x05070c, 0.62);
  g.fillStyle(ground, 1);
  g.fillRect(0, 0, W, H + 1);
  g.fillStyle(b.bank, 0.16);
  g.fillRect(0, 0, W, H + 1);

  paintNeonContours(g, seg, ctx);

  // ---------- Água em camadas ----------
  const deep = mix(b.waterDark, 0x000308, 0.35);
  g.fillStyle(deep, 1);
  g.fillPoints([{ x: lt, y: 0 }, { x: rt, y: 0 }, { x: rb, y: H + 1 }, { x: lb, y: H + 1 }], true);

  // Três faixas concêntricas cada vez mais claras: sugere profundidade
  // e cria um "canal de luz" no meio do rio.
  for (let i = 1; i <= 3; i++) {
    const k = i / 4;
    const insetT = seg.widthTop * k * 0.5;
    const insetB = seg.widthBottom * k * 0.5;
    g.fillStyle(mix(b.water, b.waterFoam, k * 0.5), 0.2);
    g.fillPoints([
      { x: lt + insetT, y: 0 }, { x: rt - insetT, y: 0 },
      { x: rb - insetB, y: H + 1 }, { x: lb + insetB, y: H + 1 },
    ], true);
  }

  // ---------- Linha d'água luminosa ----------
  paintNeonEdgeGlow(g, b.waterFoam, [
    [lt, 0, lb, H + 1],
    [rt, 0, rb, H + 1],
  ]);

  paintNeonIsland(g, seg, ctx);
}

/**
 * Linhas topográficas na terra: paralelas à borda do mundo, com
 * alpha baixíssimo. Dão leitura de relevo sem clarear a margem —
 * é o que evita o "bloco de cor única" nas telas largas.
 */
function paintNeonContours(g, seg, ctx) {
  const { H, W, biome: b } = ctx;
  const spacing = 26;
  g.lineStyle(1, b.bankEdge, 0.1);
  for (let x = spacing; x < W; x += spacing) {
    g.lineBetween(x, 0, x, H + 1);
  }
  g.lineStyle(1, b.bankEdge, 0.07);
  for (let y = spacing; y < H; y += spacing) {
    g.lineBetween(0, y, W, y);
  }
}

/**
 * Halo em passadas: da mais larga e apagada para a mais fina e
 * intensa. É assim que se imita bloom sem depender de shader —
 * funciona igual em WebGL e no fallback Canvas.
 */
function paintNeonEdgeGlow(g, color, lines) {
  const passes = [
    { width: 14, alpha: 0.07 },
    { width: 8, alpha: 0.12 },
    { width: 4, alpha: 0.3 },
    { width: 1.5, alpha: 0.95 },
  ];
  passes.forEach((p) => {
    g.lineStyle(p.width, color, p.alpha);
    lines.forEach(([x1, y1, x2, y2]) => g.lineBetween(x1, y1, x2, y2));
  });
}

function paintNeonIsland(g, seg, ctx) {
  if (seg.islandWidthTop <= 0 && seg.islandWidthBottom <= 0) return;
  const { H, biome: b } = ctx;

  const ilt = seg.islandCenterTop - seg.islandWidthTop / 2;
  const irt = seg.islandCenterTop + seg.islandWidthTop / 2;
  const ilb = seg.islandCenterBottom - seg.islandWidthBottom / 2;
  const irb = seg.islandCenterBottom + seg.islandWidthBottom / 2;

  g.fillStyle(mix(b.bankDark, 0x05070c, 0.55), 1);
  g.fillPoints([
    { x: ilt, y: 0 }, { x: irt, y: 0 },
    { x: irb, y: H + 1 }, { x: ilb, y: H + 1 },
  ], true);
  g.fillStyle(b.bank, 0.18);
  g.fillPoints([
    { x: ilt, y: 0 }, { x: irt, y: 0 },
    { x: irb, y: H + 1 }, { x: ilb, y: H + 1 },
  ], true);

  paintNeonEdgeGlow(g, b.waterFoam, [
    [ilt, 0, ilb, H + 1],
    [irt, 0, irb, H + 1],
  ]);
}

/**
 * Correnteza neon: grade horizontal escorrendo (synthwave) mais
 * riscos longos de brilho. A grade é o que dá a sensação de
 * velocidade que o retrô resolve com blocos piscando.
 */
function fxNeon(g, seg, ctx, phase) {
  const { H, biome: b } = ctx;
  const gridGap = 30;

  // Grade: linhas atravessando a largura do rio, presas à água
  for (let i = 0; i * gridGap < H + gridGap; i++) {
    const yy = ((i * gridGap) + phase * 1.6) % (H + gridGap);
    if (yy > H) continue;
    const t = yy / H;
    const e = edgesAt(seg, t);
    const inset = 10;
    if (e.width <= inset * 2 + 8) continue;
    // Mais brilhante no meio do segmento: evita a leitura de "listras
    // iguais" e sugere um pulso descendo o rio
    const fade = 0.06 + 0.1 * Math.sin(Math.PI * t);
    g.lineStyle(1, b.waterFoam, fade);
    g.lineBetween(e.left + inset, yy, e.right - inset, yy);
  }

  // Riscos de brilho acompanhando a correnteza
  for (let i = 0; i < 3; i++) {
    const yy = (((i / 3) * H) + phase) % H;
    const t = yy / H;
    const e = edgesAt(seg, t);
    const xl = e.left + 16;
    const xr = e.right - 16;
    if (xr - xl <= 40) continue;
    const x1 = xl + seg.streakSeeds[i] * (xr - xl) * 0.6;
    const len = 30 + seg.streakSeeds[i] * 40;
    g.lineStyle(3, b.waterFoam, 0.08);
    g.lineBetween(x1, yy, x1 + len, yy + 4);
    g.lineStyle(1, 0xffffff, 0.3);
    g.lineBetween(x1 + 4, yy + 1, x1 + len - 6, yy + 4);
  }
}
