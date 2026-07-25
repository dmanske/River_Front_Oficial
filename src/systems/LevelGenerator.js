// ============================================================
// LevelGenerator — rio procedural por segmentos (esteira).
// Cada segmento desenha água, margens e decorações; rochas e
// espuma vivem em pools próprios. A colisão com as margens é
// analítica via getRiverBoundsAt(y) — nada de polígonos físicos.
// ============================================================

import { GAME_CONFIG, BIOMES, DEFAULT_BIOME } from '../config.js';

const CFG = GAME_CONFIG.river;

export default class LevelGenerator {
  constructor(scene, biomeId = DEFAULT_BIOME) {
    this.scene = scene;
    this.setBiome(biomeId);
    this.segments = [];
    this.distance = 0;         // px percorridos
    this.spawnAcc = 0;         // acumulador para spawn de rochas/espuma
    this.foamPool = [];
    // Fim do trecho calmo atual: canal largo e sem rochas. Vale no
    // início da partida e no início de cada setor (startGracePeriod).
    this.graceUntil = CFG.graceDist;
    // Ilha em construção (bifurcação do rio). null = canal único.
    this.island = null;

    // Pool de rochas (obstáculos físicos dentro do rio)
    this.rocks = scene.physics.add.group({ maxSize: 12 });

    this.buildInitialRiver();
  }

  setBiome(biomeId) {
    this.biomeId = biomeId;
    this.biome = BIOMES[biomeId] || BIOMES[DEFAULT_BIOME];
  }

  /** Trecho calmo: canal largo, sem rochas. */
  get inGrace() {
    return this.distance < this.graceUntil;
  }

  /** Abre um novo trecho calmo a partir daqui (usado ao virar o setor). */
  startGracePeriod(distance = CFG.sectorGraceDist) {
    this.graceUntil = this.distance + distance;
  }

  // ----------------------------------------------------------
  // Construção inicial: cobre a tela inteira + folga acima
  // ----------------------------------------------------------
  buildInitialRiver() {
    const segH = CFG.segmentHeight;
    const count = Math.ceil(GAME_CONFIG.height / segH) + 2;
    const cx = GAME_CONFIG.width / 2;

    // A tela nasce com o rio reto e largo (zona segura de partida)
    let bottomCenter = cx;
    let bottomWidth = CFG.startWidth;

    for (let i = 0; i < count; i++) {
      const y = GAME_CONFIG.height - (i + 1) * segH;
      const drift = i === 0 ? { center: bottomCenter, width: bottomWidth } : this.driftValues(bottomCenter, bottomWidth, true);
      const seg = this.createSegment(y, drift.center, drift.width, bottomCenter, bottomWidth);
      this.segments.push(seg);
      bottomCenter = drift.center;
      bottomWidth = drift.width;
    }
  }

  /** Próximo centro/largura respeitando deriva suave e limites. */
  driftValues(fromCenter, fromWidth, gentle = false) {
    const factor = gentle ? 0.3 : 1;
    let width = fromWidth + Phaser.Math.Between(-CFG.widthDrift, CFG.widthDrift) * factor;
    // Com ilha em campo o rio não pode estreitar: os dois canais
    // precisam continuar navegáveis
    const minWidth = this.island ? CFG.islandMinRiverWidth : CFG.minWidth;
    width = Phaser.Math.Clamp(width, minWidth, CFG.maxWidth);

    let center = fromCenter + Phaser.Math.Between(-CFG.centerDrift, CFG.centerDrift) * factor;
    // Garante que o rio caiba na tela com uma margem mínima de terra
    const minC = width / 2 + 16;
    const maxC = GAME_CONFIG.width - width / 2 - 16;
    center = Phaser.Math.Clamp(center, minC, maxC);

    return { center, width };
  }

  /**
   * Geometria da ilha no topo do próximo segmento.
   * A ilha nasce com largura 0, engorda até o meio e afina de novo
   * (forma de lente), então o rio se abre em dois canais e fecha
   * suavemente. Retorna width 0 quando não há ilha.
   */
  nextIslandValues(riverCenter, riverWidth) {
    // Ilha ativa: avança um passo no perfil de largura
    if (this.island) {
      this.island.index += 1;
      if (this.island.index >= this.island.total) {
        this.island = null;
        return { center: riverCenter, width: 0 };
      }
      const t = this.island.index / (this.island.total - 1); // 0 → 1
      // sen²: pontas bem mais suaves que um seno puro (que abria a
      // ilha em ~48° no primeiro segmento) e miolo mais cheio
      const shape = Math.sin(Math.PI * t) ** 2;              // 0 → 1 → 0
      return { center: riverCenter, width: this.island.maxWidth * shape };
    }

    // Sem ilha: avalia se vale abrir uma nova
    if (this.inGrace) return { center: riverCenter, width: 0 };
    // Durante a luta de chefe o canal fica livre
    if (this.scene.boss && this.scene.boss.active) return { center: riverCenter, width: 0 };
    if (riverWidth < CFG.islandMinRiverWidth) return { center: riverCenter, width: 0 };
    if (Math.random() >= CFG.islandChance) return { center: riverCenter, width: 0 };

    // A ilha só pode ocupar o que sobra depois de garantir os dois canais
    const maxWidth = Math.min(CFG.islandMaxWidth, riverWidth - 2 * CFG.islandMinChannel);
    if (maxWidth < CFG.islandMinWidth) return { center: riverCenter, width: 0 };

    this.island = {
      index: 0,
      total: Phaser.Math.Between(CFG.islandMinSegments, CFG.islandMaxSegments),
      maxWidth,
    };
    return { center: riverCenter, width: 0 }; // ponta de montante da ilha
  }

  createSegment(y, centerTop, widthTop, centerBottom, widthBottom) {
    // Duas camadas: `graphics` é estática (água + margens, redesenhada
    // só na reciclagem) e `waterFx` é redesenhada por frame com uma
    // fase deslizante, o que faz a correnteza parecer fluir.
    const graphics = this.scene.add.graphics().setDepth(0);
    graphics.y = y;
    const waterFx = this.scene.add.graphics().setDepth(1);
    waterFx.y = y;

    // Pool fixo de decorações por segmento (reutilizadas a cada reciclagem)
    const decorations = [];
    for (let i = 0; i < 3; i++) {
      const img = this.scene.add.image(-100, -100, this.biome.decorations[0])
        .setDepth(2).setVisible(false);
      decorations.push(img);
    }

    const seg = {
      y, graphics, waterFx, decorations,
      centerTop, widthTop, centerBottom, widthBottom,
      // Ilha central: width 0 nas duas pontas = canal único
      islandCenterTop: centerTop, islandWidthTop: 0,
      islandCenterBottom: centerBottom, islandWidthBottom: 0,
      streakSeeds: [Math.random(), Math.random(), Math.random()],
      biome: this.biome,
    };
    this.drawSegment(seg);
    this.placeDecorations(seg);
    return seg;
  }

  // ----------------------------------------------------------
  // Desenho do segmento (coordenadas locais, topo = 0)
  // ----------------------------------------------------------
  drawSegment(seg) {
    const g = seg.graphics;
    const H = CFG.segmentHeight;
    // O bioma é gravado no segmento: ao trocar de setor, os segmentos
    // antigos continuam com a paleta antiga e a transição acontece
    // naturalmente conforme eles são recicladas no topo.
    seg.biome = this.biome;
    const b = seg.biome;
    g.clear();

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
      { x: rt, y: 0 }, { x: GAME_CONFIG.width, y: 0 },
      { x: GAME_CONFIG.width, y: H + 1 }, { x: rb, y: H + 1 },
    ], true);

    // Sombreamento interno da margem (profundidade)
    g.fillStyle(b.bankDark, 0.55);
    g.fillPoints([{ x: lt - 14, y: 0 }, { x: lt, y: 0 }, { x: lb, y: H + 1 }, { x: lb - 14, y: H + 1 }], true);
    g.fillPoints([{ x: rt, y: 0 }, { x: rt + 14, y: 0 }, { x: rb + 14, y: H + 1 }, { x: rb, y: H + 1 }], true);

    // Manchas de terreno: quebram a cor chapada da margem e dão
    // textura ao bioma. Os seeds são sorteados a cada reciclagem.
    seg.bankSeeds = seg.bankSeeds || [];
    for (let i = 0; i < 4; i++) {
      seg.bankSeeds[i] = { t: Math.random(), s: Math.random(), left: Math.random() < 0.5 };
    }
    seg.bankSeeds.forEach((patch, i) => {
      const t = patch.t;
      const edge = patch.left
        ? Phaser.Math.Linear(lt, lb, t)
        : Phaser.Math.Linear(rt, rb, t);
      const room = patch.left ? edge - 6 : GAME_CONFIG.width - edge - 6;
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

    this.drawIsland(seg, g, H, b);
  }

  /** Massa de terra central que divide o rio em dois canais. */
  drawIsland(seg, g, H, b) {
    if (seg.islandWidthTop <= 0 && seg.islandWidthBottom <= 0) return;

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

  /**
   * Faixas de correnteza que escorrem dentro do segmento.
   * `phase` avança mais devagar que o mundo, então a água parece
   * ter fluxo próprio em vez de ser uma textura estática rolando.
   */
  drawWaterFx(seg, phase) {
    const g = seg.waterFx;
    const H = CFG.segmentHeight;
    g.clear();
    g.lineStyle(2, seg.biome.waterFoam, 0.2);

    for (let i = 0; i < 3; i++) {
      const yy = (((i / 3) * H) + phase) % H;
      const t = yy / H;
      const xl = Phaser.Math.Linear(seg.centerTop - seg.widthTop / 2, seg.centerBottom - seg.widthBottom / 2, t) + 16;
      const xr = Phaser.Math.Linear(seg.centerTop + seg.widthTop / 2, seg.centerBottom + seg.widthBottom / 2, t) - 16;
      if (xr - xl <= 40) continue;
      const x1 = xl + seg.streakSeeds[i] * (xr - xl) * 0.6;
      g.lineBetween(x1, yy, x1 + 26 + seg.streakSeeds[i] * 28, yy + 3);
    }
  }

  /** Árvores/arbustos nas margens (nunca dentro do rio). */
  placeDecorations(seg) {
    const H = CFG.segmentHeight;
    const textures = this.biome.decorations;

    seg.decorations.forEach((img) => {
      if (textures.length === 0 || Math.random() > CFG.decorationChance) {
        img.setVisible(false);
        return;
      }
      const yLocal = Math.random() * H;
      const t = yLocal / H;
      const leftEdge = Phaser.Math.Linear(seg.centerTop - seg.widthTop / 2, seg.centerBottom - seg.widthBottom / 2, t);
      const rightEdge = Phaser.Math.Linear(seg.centerTop + seg.widthTop / 2, seg.centerBottom + seg.widthBottom / 2, t);

      const onLeft = Math.random() < 0.5;
      const marginIn = 26; // distância mínima da água
      const space = onLeft ? leftEdge - marginIn : GAME_CONFIG.width - rightEdge - marginIn;
      if (space < 34) { img.setVisible(false); return; } // margem estreita demais

      const x = onLeft
        ? Phaser.Math.Between(14, Math.max(15, leftEdge - marginIn))
        : Phaser.Math.Between(Math.min(GAME_CONFIG.width - 15, rightEdge + marginIn), GAME_CONFIG.width - 14);

      img.setTexture(textures[Phaser.Math.Between(0, textures.length - 1)]);
      img.setPosition(x, seg.y + yLocal);
      img.setScale(Phaser.Math.FloatBetween(0.8, 1.3));
      img.setVisible(true);
    });
  }

  // ----------------------------------------------------------
  // Rolagem e reciclagem
  // ----------------------------------------------------------
  update(dt, scrollSpeed) {
    const dy = scrollSpeed * dt;
    this.distance += dy;
    this.spawnAcc += dy;

    const segH = CFG.segmentHeight;

    // Move segmentos e decorações; a correnteza é redesenhada com fase
    const phase = (this.distance * 0.45) % segH;
    for (const seg of this.segments) {
      seg.y += dy;
      seg.graphics.y = seg.y;
      seg.waterFx.y = seg.y;
      this.drawWaterFx(seg, phase);
      for (const img of seg.decorations) {
        if (img.visible) img.y += dy;
      }
    }

    // Recicla o que saiu pela base: vira o novo topo.
    // Os candidatos são coletados ANTES de mexer na lista — reordenar
    // this.segments no meio do próprio laço pulava segmentos.
    const recyclable = this.segments.filter((seg) => seg.y >= GAME_CONFIG.height);
    if (recyclable.length > 0) {
      for (const seg of recyclable) {
        const top = this.topSegment();
        const drift = this.driftValues(top.centerTop, top.widthTop, this.inGrace);
        seg.centerBottom = top.centerTop;
        seg.widthBottom = top.widthTop;
        seg.centerTop = drift.center;
        seg.widthTop = drift.width;

        // A ilha se encadeia igual ao canal: a base do novo segmento
        // é o topo do que estava mais acima, garantindo continuidade
        seg.islandCenterBottom = top.islandCenterTop;
        seg.islandWidthBottom = top.islandWidthTop;
        const isle = this.nextIslandValues(drift.center, drift.width);
        seg.islandCenterTop = isle.center;
        seg.islandWidthTop = isle.width;

        seg.y = top.y - segH;
        seg.graphics.y = seg.y;
        this.drawSegment(seg);
        this.placeDecorations(seg);
      }
      // Reordena uma única vez, mantendo a lista crescente em y
      this.segments.sort((a, b2) => a.y - b2.y);
    }

    // Espuma e rochas descem com o mundo
    for (const foam of this.foamPool) {
      if (!foam.active) continue;
      foam.y += dy;
      if (foam.y > GAME_CONFIG.height + 20) foam.setActive(false).setVisible(false);
    }
    this.rocks.getChildren().forEach((rock) => {
      if (!rock.active) return;
      rock.y += dy;
      rock.rotation += rock.spin * dt;
      if (rock.y > GAME_CONFIG.height + 50) {
        this.rocks.killAndHide(rock);
        rock.body.enable = false; // igual aos outros caminhos de destruição
      }
    });

    // A cada novo segmento de altura, tenta spawnar conteúdo
    if (this.spawnAcc >= segH) {
      this.spawnAcc -= segH;
      this.spawnAmbient();
    }
  }

  /** Segmento mais acima (menor y). */
  topSegment() {
    let top = this.segments[0];
    for (const seg of this.segments) if (seg.y < top.y) top = seg;
    return top;
  }

  /** Spawn de espuma decorativa e rochas (fora da graça inicial). */
  spawnAmbient() {
    const top = this.topSegment();
    const spawnY = top.y + CFG.segmentHeight / 2;

    // Espuma decorativa
    let foam = this.foamPool.find((f) => !f.active);
    if (!foam && this.foamPool.length < 12) {
      foam = this.scene.add.image(0, 0, 'foam').setDepth(2).setActive(false).setVisible(false);
      this.foamPool.push(foam);
    }
    if (foam) {
      foam.setPosition(this.randomXInRiver(spawnY, 40), spawnY)
        .setActive(true).setVisible(true)
        .setAlpha(Phaser.Math.FloatBetween(0.3, 0.7))
        .setScale(Phaser.Math.FloatBetween(0.6, 1.4))
        .setTint(this.biome.waterFoam); // acompanha a água do bioma
    }

    // Rochas: nunca na zona de graça e nunca fechando o canal
    if (!this.inGrace && Math.random() < CFG.rockChance) {
      // Reusa uma rocha morta do pool ou cria uma nova (create respeita o maxSize)
      const rock = this.rocks.getFirstDead(false) || this.rocks.create(0, 0, 'rock');
      if (rock) {
        const x = this.randomXInRiver(spawnY, CFG.minWidth * 0.35);
        rock.setDepth(3);
        rock.setTexture('rock')
          .setPosition(x, spawnY)
          .setActive(true)
          .setVisible(true)
          .setScale(Phaser.Math.FloatBetween(0.7, 1.1))
          .setTint(this.biome.rockTint); // pedra do bioma (areia, gelo, basalto…)
        rock.spin = Phaser.Math.FloatBetween(-0.4, 0.4);
        rock.hp = CFG.rockHp;   // vida para ser destruída por projéteis
        rock.body.enable = true; // rochas recicladas chegam com o corpo desligado
        rock.body.setCircle(18, 8, 4);
        rock.body.reset(x, spawnY);
      }
    }
  }

  // ----------------------------------------------------------
  // Consultas de geometria do rio
  // ----------------------------------------------------------

  /** Limites navegáveis em uma altura y da tela. */
  getRiverBoundsAt(y) {
    let seg = this.segments[0];
    for (const s of this.segments) {
      if (y >= s.y && y <= s.y + CFG.segmentHeight) { seg = s; break; }
      if (y < s.y) { seg = s; break; } // acima do primeiro: usa o mais próximo
      seg = s;                          // abaixo do último: usa o mais baixo
    }
    const t = Phaser.Math.Clamp((y - seg.y) / CFG.segmentHeight, 0, 1);
    const center = Phaser.Math.Linear(seg.centerTop, seg.centerBottom, t);
    const width = Phaser.Math.Linear(seg.widthTop, seg.widthBottom, t);

    // Ilha: quando presente, o trecho entre island.left e island.right
    // é TERRA, e o rio ali são dois canais separados.
    const islandWidth = Phaser.Math.Linear(seg.islandWidthTop, seg.islandWidthBottom, t);
    let island = null;
    if (islandWidth > 8) {
      const islandCenter = Phaser.Math.Linear(seg.islandCenterTop, seg.islandCenterBottom, t);
      island = {
        left: islandCenter - islandWidth / 2,
        right: islandCenter + islandWidth / 2,
        center: islandCenter,
        width: islandWidth,
      };
    }

    return { left: center - width / 2, right: center + width / 2, center, width, island };
  }

  /**
   * Os canais navegáveis em uma altura y: um só, ou dois se houver
   * ilha. `margin` é a folga interna exigida em cada borda.
   */
  channelsAt(y, margin = 30) {
    const b = this.getRiverBoundsAt(y);
    if (!b.island) {
      return [{ left: b.left + margin, right: b.right - margin }]
        .filter((c) => c.right > c.left);
    }
    return [
      { left: b.left + margin, right: b.island.left - margin },
      { left: b.island.right + margin, right: b.right - margin },
    ].filter((c) => c.right > c.left);
  }

  /** X aleatório dentro do rio na altura y, respeitando uma margem.
   *  Com ilha, sorteia um dos canais com peso pela largura. */
  randomXInRiver(y, margin = 30) {
    let channels = this.channelsAt(y, margin);
    if (channels.length === 0) {
      // Nenhum canal comporta a margem pedida. Cai para o centro do
      // canal mais largo — nunca para o centro do rio, que com ilha
      // seria justamente sobre a terra.
      channels = this.channelsAt(y, 0);
      if (channels.length === 0) return this.getRiverBoundsAt(y).center;
      const widest = channels.reduce((a, c) => (c.right - c.left > a.right - a.left ? c : a));
      return (widest.left + widest.right) / 2;
    }

    const total = channels.reduce((sum, c) => sum + (c.right - c.left), 0);
    let pick = Math.random() * total;
    for (const c of channels) {
      const w = c.right - c.left;
      if (pick < w) return Phaser.Math.Between(c.left, c.right);
      pick -= w;
    }
    const last = channels[channels.length - 1];
    return Phaser.Math.Between(last.left, last.right);
  }

  /** Existe algum canal com pelo menos `width` px de largura em y?
   *  Usado para não spawnar cascos grandes em bifurcações estreitas. */
  hasChannelWide(y, width) {
    return this.channelsAt(y, 0).some((c) => c.right - c.left >= width);
  }

  /** X sobre uma margem (para torres terrestres). side: -1 esq, 1 dir. */
  bankXAt(y, side, offset = 34) {
    const b = this.getRiverBoundsAt(y);
    if (side < 0) {
      return Math.max(24, b.left - offset);
    }
    return Math.min(GAME_CONFIG.width - 24, b.right + offset);
  }

}
