// ============================================================
// SKY STRIKE: RIVER FRONT — configuração central
// Todo número de gameplay, texto-chave e preset mora aqui.
// Para renomear o jogo, basta alterar `title`/`subtitle`.
// ============================================================

export const GAME_CONFIG = {
  // Identidade (usada no <title>, no menu e nos créditos)
  title: 'SKY STRIKE',
  subtitle: 'RIVER FRONT',

  // Resolução lógica (o Scale Manager adapta ao dispositivo)
  width: 540,
  height: 960,

  // Paleta da interface (cenários variam por bioma, ver BIOMES)
  colors: {
    bg: 0x050d1a,        // fundo escuro azulado
    cyan: 0x00e5ff,      // elementos tecnológicos
    green: 0x2ecc71,     // combustível e vida
    yellow: 0xffd54f,    // alertas
    red: 0xff5252,       // dano e perigo
    white: 0xffffff,     // textos principais
    dimWhite: 0x9fb3c8,  // textos secundários
  },

  // Aeronave do jogador
  player: {
    maxHp: 100,
    maxFuel: 100,
    startBombs: 1,
    // Vidas, como no River Raid original: 3 aviões e uma vida extra
    // a cada 10.000 pontos. Ao perder um avião você recomeça da
    // última ponte derrubada (ver GameScene.respawnAtCheckpoint).
    startLives: 3,
    extraLifeEvery: 10000,
    respawnInvulnerableMs: 2500,
    invulnerableMs: 1500,       // piscada de invulnerabilidade pós-dano
    lateralMaxSpeed: 250,       // px/s (controle fino: atravessa o canal em ~1,5s)
    lateralAccel: 1500,         // px/s² (chega à velocidade máxima em ~0,17s)
    lateralDrag: 2600,          // px/s² (para rápido ao soltar, sem deslizar)
    maxTiltDeg: 18,             // inclinação visual ao virar
    y: 800,                     // posição vertical fixa na tela
    bodySize: { w: 28, h: 34 }, // caixa de colisão (menor que o sprite, arcade-friendly)
    bankCrashDamage: 30,        // raspão na margem: dano + recuo (não fatal)
    obstacleDamage: 35,         // rochas/obstáculos no rio
    bridgeContactDamage: 50,    // abrir caminho na ponte na base da pancada
    fuelEmptyCrashMs: 3000,     // sem combustível: segundos até cair
  },

  // Rolagem do mundo (a "velocidade" da aeronave)
  scroll: {
    minSpeed: 120,
    cruiseSpeed: 200,
    maxSpeed: 320,
    accel: 140,                 // px/s² ao acelerar/desacelerar
  },

  // Arma principal (metralhadora) e disparo duplo
  weapon: {
    fireRateMs: 125,            // cadência (~8 tiros/s)
    projectileSpeed: 700,
    damage: 10,
    maxPlayerProjectiles: 30,   // limite simultâneo (pool)
    doubleShotMs: 20000,        // duração do power-up de disparo duplo
    doubleShotSpread: 10,       // offset lateral de cada canhão
  },

  // Bomba de área (Shift / botão dedicado)
  bomb: {
    damage: 150,
    flashMs: 250,
  },

  // Combustível — mecânica central
  // Balanceamento (tanque de 100): dreno interpolado entre drainMin
  // (desacelerando) e drainMax (acelerando) pela fração da velocidade.
  // Em cruzeiro a fração é 0,4 → dreno ≈1,71/s → ~58 s de voo.
  // Acelerando: 100/2,5 ≈ 40 s. Desacelerando: 100/1,18 ≈ 85 s.
  fuel: {
    drainMin: 1.18,             // /s desacelerando (≈85 s)
    drainMax: 2.5,              // /s acelerando (≈40 s)
    firstDepotMaxDist: 3000,    // 1º depósito garantido em ~15 s de voo
    depotMaxSpacing: 3800,      // espaçamento entre depósitos (≈15–21 s)
    lowFuelWarnAt: 25,          // alerta amarelo/vermelho na HUD

    // Reabastecimento por sobrevoo, em FRAÇÃO DO TANQUE por segundo
    // (proporcional ao tanque, então a melhoria TANQUE +15% não
    // torna o abastecimento pior).
    //
    // O ganho real depende do tempo de contato, que é a altura do
    // depósito + a do avião dividida pela velocidade de rolagem:
    //   devagar (120 px/s) → ~1,08 s × 100/s ≈ tanque cheio
    //   cruzeiro (200 px/s) → ~0,65 s ×  78/s ≈ metade do tanque
    //   acelerado (320 px/s) → ~0,41 s ×  45/s ≈ quase nada
    // É a escolha do River Raid: desacelerar para encher custa tempo
    // e te deixa exposto, mas é a única forma de completar o tanque.
    refuelTankPerSecSlow: 1.0,
    refuelTankPerSecFast: 0.45,
    // Depósito ALTO, como no original: é um marco no rio, não um item.
    // A altura não é só estética — é ela que dá o tempo de sobrevoo, e
    // é esse tempo que permite os bipes graves se repetirem enquanto o
    // ponteiro sobe (ver AudioManager, seção 4).
    depotBody: { w: 56, h: 96 },
    depotDisplay: { w: 64, h: 112 }, // 2× o sprite original de 32×56
    // O depósito pode ser destruído a tiros por 80 pontos, mas a
    // resistência depende de onde você atira:
    //   • EM CIMA dele (sobrevoando): 1 tiro basta. É o risco do
    //     reabastecimento — quem não solta o dedo do tiro perde o tanque.
    //   • DE LONGE: exige fogo deliberado (~6 tiros), então um disparo
    //     perdido no meio de uma onda não te custa o combustível.
    depotHp: 60,
    depotScore: 80,
  },

  // Pontuação
  score: {
    survivalPerSec: 5,
    sectorBonus: 1000,
  },

  // Objetivo de missão do setor. Cumprir agora RECOMPENSA de fato
  // (antes o objetivo era só um texto na HUD, sem efeito no jogo).
  missions: {
    rewardScore: 750,
    rewardHealFraction: 0.15,   // fração da vida máxima reparada
  },

  // Combo — abates em sequência dentro da janela multiplicam os pontos
  combo: {
    windowMs: 4000,             // tempo máximo entre abates para manter a cadeia
    maxMult: 10,                // multiplicador máximo (1 + cadeia)
  },

  // Melhorias oferecidas ao concluir um setor (UpgradeScene).
  // maxStacks limita quantas vezes cada melhoria pode ser escolhida
  // por partida (exceto 'bomb', limitada pelo máximo de bombas).
  upgrades: {
    choicesPerSector: 3,        // opções apresentadas por vez
    maxBombs: 5,
    pool: [
      { id: 'damage',    label: 'DANO +10%',       desc: 'Metralhadora mais forte',       maxStacks: 5 },
      { id: 'fuelMax',   label: 'TANQUE +15%',     desc: 'Combustível máximo maior',       maxStacks: 4 },
      { id: 'drain',     label: 'CONSUMO −10%',    desc: 'Motor mais eficiente',           maxStacks: 4 },
      { id: 'hp',        label: 'BLINDAGEM +20',   desc: 'Vida máxima +20 e reparo de 20', maxStacks: 3 },
      { id: 'fireRate',  label: 'CADÊNCIA +10%',   desc: 'Atira mais rápido',              maxStacks: 4 },
      { id: 'projSpeed', label: 'PROJÉTEIS +15%',  desc: 'Tiros mais velozes',             maxStacks: 3 },
      { id: 'bomb',      label: '+1 BOMBA',        desc: 'Carga extra de bomba',           maxStacks: 99 },
      { id: 'luck',      label: 'SORTE +15%',      desc: 'Mais power-ups dos inimigos',    maxStacks: 4 },
    ],
  },

  // Chefe — aparece no lugar da ponte comum a cada `everyNSectors`
  // setores. 3 fases por fração de vida (ver src/entities/Boss.js):
  // ESCOLTAS (100–66%) → ENXAME DE MÍSSEIS (66–33%) → NÚCLEO EXPOSTO (33–0%).
  boss: {
    everyNSectors: 3,
    hp: 900,
    score: 5000,
    contactDamage: 40,
    bodySize: { w: 130, h: 86 },
    holdY: 190,               // posição onde o chefe para para lutar
    enterSpeed: 90,           // px/s ao entrar (antes de travar em holdY)
    driftSpeed: 40,           // deslocamento lateral durante a luta

    // Fase 1 — torres laterais (mesmo padrão do WARSHIP)
    gunOffset: 46,
    fireRateMs: 1300,
    projectileSpeed: 260,
    projectileDamage: 14,

    // Fase 2 — enxame de mísseis teleguiados em salvas
    missileSpeed: 210,
    missileTurnRate: 2.3,
    missileLifeMs: 4500,
    missileDamage: 16,
    missileSalvoCount: 3,
    missileGapMs: 380,
    missileCooldownMs: 3600,

    // Fase 3 — núcleo exposto: cortina de tiros em leque + mais dano recebido
    coreDamageMult: 1.25,
    fanShotCount: 5,
    fanSpreadRad: 0.85,
    fanCooldownMs: 2400,

    // Variantes por encontro (cicla). Cada uma muda nome, cor do
    // casco e o perfil de ataque, então o 2º chefe não é o 1º com
    // mais vida. Os multiplicadores incidem sobre os valores acima.
    variants: [
      {
        name: 'TITAN DREADNOUGHT',
        tint: 0xffffff,
        hpMult: 1,
        fireRateMult: 1,
        fanShotBonus: 0,
        missileSalvoBonus: 0,
        driftMult: 1,
      },
      {
        name: 'HYDRA BATTERY',
        tint: 0xa8d8b0,            // casco esverdeado
        hpMult: 1.15,
        fireRateMult: 0.78,        // torres bem mais rápidas
        fanShotBonus: 2,           // leque mais largo
        missileSalvoBonus: 0,
        driftMult: 1.5,            // se move mais, difícil de fixar
      },
      {
        name: 'LEVIATHAN CARRIER',
        tint: 0xd0b0e8,            // casco arroxeado
        hpMult: 1.35,
        fireRateMult: 1.1,         // torres mais lentas…
        fanShotBonus: 1,
        missileSalvoBonus: 3,      // …mas salvas de mísseis enormes
        driftMult: 0.7,
      },
    ],
  },

  // Inimigos do MVP — vida, velocidade, dano, padrões e drops configuráveis
  //
  // BLINDAGEM LEVE (`lightArmor: true`): morre com UM tiro da
  // metralhadora e NÃO recebe a rampa de vida por setor. É o
  // comportamento do River Raid original, onde um tiro destruía
  // qualquer alvo, e é coerente com o princípio de difficultyRamp:
  // a dificuldade sobe por pressão, não por vida.
  //
  // Sem a isenção da rampa o conserto não duraria: com hp 10, o
  // +12% do setor 2 já levaria a vida a 11 e o barco voltaria a
  // exigir dois tiros — pior ainda, de forma invisível ao jogador.
  //
  // Alvos blindados (torre, lançador, navio, chefe) continuam com
  // vida alta E com a rampa: é neles que o poder de fogo importa.
  enemies: {
    BOAT: {
      hp: 10,
      lightArmor: true,
      score: 40,
      contactDamage: 25,
      fireRateMs: 2200,         // tiro mirado no jogador
      projectileSpeed: 260,
      projectileDamage: 10,
      driftSpeed: 30,           // movimento próprio lateral no rio
      dropChance: 0.12,
      bodySize: { w: 44, h: 30 },
    },
    HELI: {
      hp: 10,
      lightArmor: true,
      score: 60,
      contactDamage: 20,
      fireRateMs: 1800,         // tiros rápidos
      projectileSpeed: 320,
      projectileDamage: 12,
      trackSpeed: 80,           // perseguição parcial do x do jogador (px/s)
      burstCount: 3,            // tiros por rajada
      burstGapMs: 170,          // intervalo entre tiros da rajada
      patrolAmp: 90,            // amplitude do patrulhamento senoidal
      patrolFreq: 1.8,
      dropChance: 0.18,
      bodySize: { w: 38, h: 32 },
    },
    TURRET: {
      hp: 40,
      score: 200,
      contactDamage: 0,         // está nas margens; não encosta no jogador
      fireRateMs: 2600,
      projectileSpeed: 200,     // lento e forte
      projectileDamage: 20,
      dropChance: 0.2,
      bodySize: { w: 40, h: 40 },
    },
    // Lançador de mísseis: estático na margem, mira (telegraph)
    // e dispara um míssil teleguiado de giro limitado.
    MISSILE: {
      hp: 50,
      score: 300,
      contactDamage: 0,         // nas margens, como a TURRET
      lockRange: 430,           // distância para começar a mirar o jogador
      telegraphMs: 1700,        // aviso visual antes do disparo
      fireRateMs: 5200,         // recarga entre mísseis
      missileSpeed: 260,        // px/s
      missileTurnRate: 2.5,     // rad/s de giro do míssil teleguiado
      missileLifeMs: 4000,      // o míssil se autodestrói após esse tempo
      projectileDamage: 25,
      dropChance: 0.25,
      bodySize: { w: 44, h: 40 },
    },
    // Balão: alvo lento e valioso das seções avançadas do original.
    // Não atira e não persegue — é uma oportunidade de pontos que
    // atravessa o canal e obriga a decidir entre caçar ou desviar.
    BALLOON: {
      hp: 10,
      lightArmor: true,         // estoura com um tiro em qualquer setor
      score: 250,
      contactDamage: 30,
      driftSpeed: 55,           // atravessa o canal de lado
      bobAmplitude: 26,         // sobe e desce enquanto flutua
      bobFreq: 1.1,
      dropChance: 0.35,         // recompensa boa por acertar
      bodySize: { w: 30, h: 38 },
    },
    // Caça inimigo, como os jatos das seções avançadas do original:
    // desce MUITO mais rápido que a rolagem, não atira e persegue de
    // leve o x do jogador. A ameaça é a colisão — obriga a desviar em
    // vez de trocar tiro, o que nenhum outro inimigo exige.
    JET: {
      hp: 10,
      lightArmor: true,
      score: 100,               // mesma pontuação do jato original
      contactDamage: 40,
      diveSpeed: 300,           // px/s ADICIONAIS à rolagem do mundo
      trackSpeed: 90,           // correção lateral rumo ao jogador
      dropChance: 0.22,
      bodySize: { w: 32, h: 32 },
    },
    // Navio blindado: casco enorme, vida altíssima (~15× o BOAT),
    // duas torres com cadências independentes. No máximo 1 ativo.
    WARSHIP: {
      hp: 300,
      score: 1500,
      contactDamage: 50,
      fireRateMs: 2100,         // por torre (as duas são escalonadas)
      gunOffset: 26,            // distância lateral de cada torre ao centro
      projectileSpeed: 240,
      projectileDamage: 12,
      driftSpeed: 16,           // deslocamento lateral lento no rio
      dropChance: 0.6,          // drop de power-up bem mais generoso
      bodySize: { w: 84, h: 60 },
    },
  },

  // Projéteis inimigos (pool compartilhado)
  enemyProjectiles: {
    maxActive: 40,
  },

  // Ponte destrutível — fim de setor
  bridge: {
    modules: 4,
    moduleHp: 30,
    moduleScore: 250,
    contactDamage: 100,         // colidir com a ponte é fatal
    firstSectorDist: 15000,     // 1ª ponte ~60–90 s de voo
    sectorDistGrowth: 1.15,     // setores seguintes ficam mais longos
    escapeRetryDist: 6000,      // fugir pela brecha: nova ponte em ~30 s
  },

  // Geração do rio
  river: {
    segmentHeight: 120,
    minWidth: 190,              // canal navegável mínimo garantido
    maxWidth: 380,
    startWidth: 380,            // começa largo (graça inicial)
    widthDrift: 55,             // variação máx. de largura por segmento
    centerDrift: 70,            // variação máx. do centro por segmento
    margin: 12,                 // folga interna usada na colisão com margens
    rockChance: 0.22,           // por segmento (após a graça inicial)
    rockHp: 30,                 // rochas podem ser destruídas a tiro
    rockScore: 25,
    decorationChance: 0.8,
    graceDist: 4000,            // ~20 s de canal largo e calmo no início
    sectorGraceDist: 1800,      // trecho calmo ao entrar em cada novo setor

    // Ilhas — o rio se divide em DOIS canais e o jogador escolhe um
    // lado, como no River Raid original. Só nascem onde o rio é largo
    // o bastante para os dois canais continuarem navegáveis.
    islandChance: 0.16,          // por segmento gerado, fora da graça
    islandMinRiverWidth: 300,    // rio precisa ter ao menos isto
    islandMinChannel: 82,        // largura mínima garantida de CADA canal
    islandMinWidth: 60,          // ilha menor que isto não vale a pena
    islandMaxWidth: 150,
    islandMinSegments: 6,        // comprimento da ilha (em segmentos de 120px)
    islandMaxSegments: 10,
  },

  // Power-ups
  powerUps: {
    bobPixels: 6,
    magnetRadius: 70,           // atração suave ao passar perto
  },

  // Efeitos visuais (limites de partículas)
  fx: {
    explosionShards: 8,             // estilhaços por explosão (camada 2)
    explosionShardsReduced: 4,
    maxEmitters: 24,
    cameraShakeMs: 160,
    cameraShakeIntensity: 0.008,
  },

  // Dificuldades selecionáveis no menu
  difficulties: {
    RECRUTA: {
      label: 'Recruta',
      spawnIntervalMult: 1.35,  // menos inimigos
      enemySpeedMult: 0.9,
      enemyDamageMult: 0.7,
      enemyAimSpread: 0.22,     // mira inimiga mais errada (radianos)
      fuelDrainMult: 0.85,      // mais combustível
    },
    PILOTO: {
      label: 'Piloto',
      spawnIntervalMult: 1.0,
      enemySpeedMult: 1.0,
      enemyDamageMult: 1.0,
      enemyAimSpread: 0.12,
      fuelDrainMult: 1.0,
    },
    AS: {
      label: 'Ás',
      spawnIntervalMult: 0.75,  // mais formações
      enemySpeedMult: 1.15,
      enemyDamageMult: 1.3,
      enemyAimSpread: 0.05,     // mira quase perfeita
      fuelDrainMult: 1.1,
    },
    // Fidelidade ao River Raid de 1982: NÃO existe barra de vida.
    // Qualquer toque — tiro, inimigo, margem, ponte, rocha — derruba o
    // avião. Em troca a pressão de ondas é menor que a do Ás: o desafio
    // vem da precisão exigida, não da quantidade de inimigos.
    CLASSICO: {
      label: 'Clássico',
      spawnIntervalMult: 1.15,
      enemySpeedMult: 1.0,
      enemyDamageMult: 1.0,
      enemyAimSpread: 0.16,     // mira um pouco mais perdoada
      fuelDrainMult: 0.95,
      oneHitKill: true,
    },
  },
  defaultDifficulty: 'PILOTO',

  // Rampa de dificuldade dentro da partida (DifficultyManager).
  //
  // Princípio: a dificuldade sobe por PRESSÃO (mais inimigos, mais
  // rápidos, formações maiores), não por vida inflada. Por isso a
  // vida tem teto — sem ele, no setor 20 um barquinho levava 7 tiros
  // e o jogo virava uma esponja em vez de um desafio.
  difficultyRamp: {
    baseSpawnIntervalMs: 2400,
    minSpawnIntervalMs: 750,
    spawnIntervalPerSector: 0.85,  // multiplicador por setor concluído
    speedPerSector: 1.08,          // velocidade inimiga por setor
    maxSpeedMult: 1.7,
    hpPerSector: 0.12,             // +12% de vida por setor…
    maxHpMult: 2.2,                // …com teto de 2,2× (≈ setor 11)
    // Formações: a partir de certo setor, cada onda pode trazer um
    // inimigo extra — é aqui que a pressão continua subindo depois
    // que velocidade e cadência batem no teto.
    extraSpawnFromSector: 6,
    extraSpawnChancePerSector: 0.06,
    maxExtraSpawnChance: 0.55,
    heliAfterMs: 30000,            // helicópteros entram após 30 s
    jetAfterSector: 1,             // caças entram a partir do setor 2
    balloonAfterSector: 2,         // balões entram a partir do setor 3
    turretAfterSector: 1,          // torres entram a partir do setor 2
    missileAfterSector: 1,         // lançadores de míssil a partir do setor 2
    warshipAfterSector: 1,         // navio blindado a partir do setor 2
    warshipChance: 0.12,           // chance base por onda (no máximo 1 ativo)
    warshipChancePerSector: 0.015, // fica um pouco mais comum com o tempo
    maxWarshipChance: 0.28,
  },

  // Tutorial da primeira partida
  tutorial: {
    tipDurationMs: 3400,
    tips: [
      'Use A e D para pilotar.',
      'Segure W para acelerar.',
      'Pressione ESPAÇO para disparar.',
      'Colete combustível para continuar voando.',
      'Evite as margens e estruturas.',
      'Destrua a ponte para concluir o setor.',
    ],
  },

  // Persistência local
  save: {
    key: 'sky-strike-river-front:v1',
    version: 1,
  },
};

// ============================================================
// Biomas — os 6 cenários da campanha. Cada setor usa o próximo
// bioma de BIOME_ORDER (ciclando), então a paleta e as
// decorações de margem mudam a cada ponte derrubada.
//
// `decorations` são chaves de textura geradas pela TextureFactory
// nos DOIS estilos visuais (ver src/systems/textures/).
// ============================================================
export const BIOMES = {
  forest: {
    id: 'forest',
    label: 'Floresta Tropical',
    water: 0x15497a,
    waterDark: 0x0d3560,
    waterFoam: 0x4d9fd6,
    bank: 0x1e5c31,
    bankDark: 0x14401f,
    bankEdge: 0x2e7d46,
    rockTint: 0xffffff,
    decorations: ['deco-tree', 'deco-bush'],
  },
  desert: {
    id: 'desert', label: 'Deserto',
    water: 0x1a6a8a, waterDark: 0x0f4a66, waterFoam: 0x63b7d4,
    bank: 0xc2a05a, bankDark: 0x9a7a3e, bankEdge: 0xd9bc7a, rockTint: 0xd0b088,
    decorations: ['deco-cactus', 'deco-dune'],
  },
  arctic: {
    id: 'arctic', label: 'Região Ártica',
    water: 0x2a6a9e, waterDark: 0x1a4a76, waterFoam: 0x8fcbe8,
    bank: 0xdfe9f0, bankDark: 0xb5c6d4, bankEdge: 0xffffff, rockTint: 0xd8e8f4,
    decorations: ['deco-pine', 'deco-ice'],
  },
  industrial: {
    id: 'industrial', label: 'Zona Industrial',
    water: 0x2a4a4a, waterDark: 0x1a3333, waterFoam: 0x4d8080,
    bank: 0x4a4a52, bankDark: 0x34343c, bankEdge: 0x6a6a75, rockTint: 0xa8a8b0,
    decorations: ['deco-silo', 'deco-pipe'],
  },
  volcanic: {
    id: 'volcanic', label: 'Região Vulcânica',
    water: 0x8a2a1a, waterDark: 0x661d10, waterFoam: 0xe86a3a,
    bank: 0x2a2024, bankDark: 0x1a1418, bankEdge: 0x4a3038, rockTint: 0x8a6058,
    decorations: ['deco-lavarock', 'deco-vent'],
  },
  city: {
    id: 'city', label: 'Megacidade',
    water: 0x1a3a5e, waterDark: 0x10264a, waterFoam: 0x3a6a9e,
    bank: 0x2a3040, bankDark: 0x1c2230, bankEdge: 0x3e4a66, rockTint: 0x9098b0,
    decorations: ['deco-building', 'deco-antenna'],
  },
};

// ============================================================
// Aeronaves selecionáveis, por estilo visual.
//
// No retrô a escolha é de COR: o sprite original do Atari é de 1 bit
// com transparência, então recolorir a silhueta preserva o desenho
// exatamente (ver TextureFactory.recolorSilhouette).
//
// No neon a escolha é de MODELO: cada id tem um desenho próprio em
// neonArt.js. A diferença é puramente visual — nenhum modelo tem
// vantagem de gameplay, para não precisar rebalancear nada.
// ============================================================
export const AIRCRAFT = {
  retro: [
    { id: 'yellow', label: 'Amarelo', color: '#e8e84a' }, // cor original do Atari
    { id: 'black', label: 'Preto', color: '#000000' },
  ],
  neon: [
    { id: 'interceptor', label: 'Interceptor' },
    { id: 'delta', label: 'Delta' },
    { id: 'lance', label: 'Lança' },
    { id: 'twin', label: 'Bimotor' },
  ],
};

/** Ordem de visita dos biomas por setor (cicla ao chegar no fim). */
export const BIOME_ORDER = ['forest', 'desert', 'arctic', 'industrial', 'volcanic', 'city'];

export const DEFAULT_BIOME = 'forest';

/** Bioma do setor informado (setor 1 = primeiro da ordem). */
export function biomeForSector(sector) {
  return BIOME_ORDER[(Math.max(1, sector) - 1) % BIOME_ORDER.length];
}
