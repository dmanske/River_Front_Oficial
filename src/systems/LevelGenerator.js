// ============================================================
// LevelGenerator — rio procedural por segmentos (esteira).
// Cada segmento desenha água, margens e decorações; rochas e
// espuma vivem em pools próprios. A colisão com as margens é
// analítica via getRiverBoundsAt(y) — nada de polígonos físicos.
// ============================================================

import { GAME_CONFIG, BIOMES, DEFAULT_BIOME } from '../config.js';
import viewport from './Viewport.js';
import themeManager from './ThemeManager.js';
import { paintSegment, paintWaterFx } from './RiverPainter.js';

const CFG = GAME_CONFIG.river;

// Decorações por segmento numa tela estreita. Em telas largas a margem
// é muito maior, então o pool cresce proporcionalmente — senão o
// terreno extra fica visivelmente vazio.
const BASE_DECOS = 3;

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
    // Posição da coluna de jogo quando o rio foi construído. Serve de
    // referência para reposicionar o traçado se a janela mudar de tamanho.
    this.builtPlayLeft = viewport.playLeft;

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
    const count = Math.ceil(viewport.H / segH) + 2;
    // O rio nasce no centro da COLUNA DE JOGO (que é o centro do mundo,
    // já que a coluna é centrada) — nunca no centro de uma tela larga
    // por acaso: é o mesmo ponto de partida em qualquer resolução.
    const cx = viewport.cx;

    // A tela nasce com o rio reto e largo (zona segura de partida)
    let bottomCenter = cx;
    let bottomWidth = CFG.startWidth;

    for (let i = 0; i < count; i++) {
      const y = viewport.H - (i + 1) * segH;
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
    // O rio deriva dentro da COLUNA DE JOGO, não da tela inteira. É isso
    // que mantém o balanceamento idêntico em qualquer resolução: numa
    // tela larga o jogador vê mais margem, mas o trecho navegável e a
    // amplitude da deriva continuam exatamente os mesmos.
    const minC = viewport.playLeft + width / 2 + 16;
    const maxC = viewport.playRight - width / 2 - 16;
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

    // Pool fixo de decorações por segmento (reutilizadas a cada reciclagem).
    // O tamanho acompanha a largura do mundo e a densidade do tema.
    const decorations = [];
    for (let i = 0; i < this.decoCount(); i++) {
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

  /** Quantas decorações por segmento, dada a largura do mundo e o tema. */
  decoCount() {
    const widthFactor = viewport.W / GAME_CONFIG.width; // 1 em tela estreita
    const density = themeManager.world.decoDensity || 1;
    return Math.min(10, Math.round(BASE_DECOS * widthFactor * density));
  }

  /** Contexto de pintura entregue ao RiverPainter. */
  paintContext(seg) {
    return { H: CFG.segmentHeight, W: viewport.W, biome: seg.biome };
  }

  // ----------------------------------------------------------
  // Desenho do segmento (coordenadas locais, topo = 0)
  //
  // A pintura em si mora no RiverPainter, que tem uma versão para
  // cada tema. Aqui ficam só a geometria e os seeds — assim os dois
  // estilos garantidamente descrevem o MESMO rio, e a colisão
  // analítica continua correspondendo ao que se vê.
  // ----------------------------------------------------------
  drawSegment(seg) {
    // O bioma é gravado no segmento: ao trocar de setor, os segmentos
    // antigos continuam com a paleta antiga e a transição acontece
    // naturalmente conforme eles são recicladas no topo.
    seg.biome = this.biome;

    // Seeds das manchas de terreno, sorteados a cada reciclagem
    seg.bankSeeds = seg.bankSeeds || [];
    for (let i = 0; i < 4; i++) {
      seg.bankSeeds[i] = { t: Math.random(), s: Math.random(), left: Math.random() < 0.5 };
    }

    paintSegment(seg.graphics, seg, this.paintContext(seg));
  }

  /**
   * Faixas de correnteza que escorrem dentro do segmento.
   * `phase` avança mais devagar que o mundo, então a água parece
   * ter fluxo próprio em vez de ser uma textura estática rolando.
   */
  drawWaterFx(seg, phase) {
    paintWaterFx(seg.waterFx, seg, this.paintContext(seg), phase);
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
      const W = viewport.W;
      const space = onLeft ? leftEdge - marginIn : W - rightEdge - marginIn;
      if (space < 34) { img.setVisible(false); return; } // margem estreita demais

      const x = onLeft
        ? Phaser.Math.Between(14, Math.max(15, leftEdge - marginIn))
        : Phaser.Math.Between(Math.min(W - 15, rightEdge + marginIn), W - 14);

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
    const recyclable = this.segments.filter((seg) => seg.y >= viewport.H);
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
      if (foam.y > viewport.H + 20) foam.setActive(false).setVisible(false);
    }
    this.rocks.getChildren().forEach((rock) => {
      if (!rock.active) return;
      rock.y += dy;
      rock.rotation += rock.spin * dt;
      if (rock.y > viewport.H + 50) {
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

  /** X sobre uma margem (para torres terrestres). side: -1 esq, 1 dir.
   *  Fica preso à COLUNA DE JOGO: uma torre na margem distante de um
   *  monitor largo estaria longe demais para ser uma ameaça real. */
  bankXAt(y, side, offset = 34) {
    const b = this.getRiverBoundsAt(y);
    if (side < 0) {
      return Math.max(viewport.playLeft + 24, b.left - offset);
    }
    return Math.min(viewport.playRight - 24, b.right + offset);
  }

  /**
   * Reajusta o rio a uma nova largura de mundo (redimensionamento da
   * janela / tela cheia). Recentra a deriva na coluna nova, repinta
   * tudo e refaz as decorações — o traçado do rio é preservado, só
   * reposicionado, para a partida não "pular" sob o jogador.
   */
  handleResize() {
    // O deslocamento é exatamente o quanto a coluna de jogo andou.
    // Derivar isso da média dos centros seria errado: o rio raramente
    // está centrado, e o traçado sairia torto a cada redimensionamento.
    const shift = viewport.playLeft - this.builtPlayLeft;
    this.builtPlayLeft = viewport.playLeft;

    this.segments.forEach((seg) => {
      seg.centerTop += shift;
      seg.centerBottom += shift;
      seg.islandCenterTop += shift;
      seg.islandCenterBottom += shift;
      // O pool de decorações pode ter ficado pequeno para a tela nova
      while (seg.decorations.length < this.decoCount()) {
        seg.decorations.push(
          this.scene.add.image(-100, -100, this.biome.decorations[0])
            .setDepth(2).setVisible(false),
        );
      }
      paintSegment(seg.graphics, seg, this.paintContext(seg));
      this.placeDecorations(seg);
    });
  }

}
