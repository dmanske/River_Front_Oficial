// ============================================================
// SaveManager — persistência local com validação e tolerância
// a erros (modo privado, JSON corrompido, campos ausentes).
// ============================================================

import { GAME_CONFIG } from '../config.js';

// Formato da partida salva. Ao mudar os campos, incremente: saves de
// formato diferente são descartados em vez de retomados quebrados.
const RUN_VERSION = 2;

/** Quantos lugares o placar guarda. */
export const SCORE_SLOTS = 5;

/** Limite do nome do piloto (cabe na largura do painel de recordes). */
export const PILOT_NAME_MAX = 10;

/** Deixa o nome em maiúsculas, sem excessos, com um padrão se vier vazio. */
export function sanitizePilotName(raw) {
  const clean = String(raw == null ? '' : raw)
    .toUpperCase()
    .replace(/[^A-Z0-9 .\-]/g, '')   // só o que o placar sabe desenhar
    .trim()
    .slice(0, PILOT_NAME_MAX);
  return clean || 'PILOTO';
}

/** Gera o objeto de save padrão (também usado para "apagar dados"). */
function defaultData() {
  return {
    version: GAME_CONFIG.save.version,
    highScore: 0,
    // Placar dos melhores voos, do maior para o menor (ver SCORE_SLOTS).
    // `highScore` continua existindo como atalho do primeiro lugar.
    scores: [],
    lastPilotName: '',   // pré-preenche o campo de nome na próxima vez
    difficulty: GAME_CONFIG.defaultDifficulty,
    tutorialDone: false,
    settings: {
      masterVolume: 0.8,
      musicVolume: 0.7,
      sfxVolume: 0.9,
      muted: false,
      reduceShake: false,
      reduceParticles: false,
      autoFire: false,
      visualTheme: 'retro',      // ver src/systems/ThemeManager.js
      aircraftRetro: 'yellow',   // escolha de aeronave por tema
      aircraftNeon: 'interceptor',
      twoPlayers: false,       // modo alternado de dois jogadores
    },
    stats: {
      gamesPlayed: 0,
      bestDistance: 0,
      bestCombo: 0,
      enemiesDestroyed: 0,
      bossesDefeated: 0,
      bridgesDestroyed: 0,
      fuelCollected: 0,
      totalPlayTimeMs: 0,
      shotsFired: 0,
      shotsHit: 0,
      objectivesCompleted: 0,
    },
    // Partida em andamento, para retomar depois. null = nenhuma.
    // Sempre gravada no INÍCIO de um setor (ver GameScene.captureRunState).
    run: null,
  };
}

/** Número finito >= min, senão fallback. */
function num(value, fallback, min = 0) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;
}

/** Booleano estrito, senão fallback. */
function bool(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

/** Volume no intervalo 0..1, senão fallback. */
function vol(value, fallback) {
  return num(value, fallback) <= 1 ? num(value, fallback) : fallback;
}

/**
 * Valida o placar. Se o save for de uma versão anterior (que só tinha
 * `highScore`), converte esse número num primeiro lugar, para o recorde
 * antigo não ser perdido na atualização.
 */
function validateScores(scores, legacyHighScore) {
  const list = Array.isArray(scores) ? scores : [];
  const clean = list
    .filter((e) => e && typeof e === 'object')
    .map((e) => ({
      name: sanitizePilotName(e.name),
      score: Math.max(0, Math.floor(num(e.score, 0))),
      sector: Math.max(1, Math.floor(num(e.sector, 1, 1))),
      difficulty: Object.prototype.hasOwnProperty.call(GAME_CONFIG.difficulties, e.difficulty)
        ? e.difficulty
        : GAME_CONFIG.defaultDifficulty,
      at: num(e.at, 0),
    }))
    .filter((e) => e.score > 0);

  // Save antigo: só existia um número solto
  const legacy = Math.floor(num(legacyHighScore, 0));
  if (clean.length === 0 && legacy > 0) {
    clean.push({
      name: 'PILOTO',
      score: legacy,
      sector: 1,
      difficulty: GAME_CONFIG.defaultDifficulty,
      at: 0,
    });
  }

  return clean.sort((a, b) => b.score - a.score).slice(0, SCORE_SLOTS);
}

/**
 * Valida a partida salva campo por campo. Um save corrompido (ou de uma
 * versão antiga do jogo) é descartado em vez de quebrar a partida:
 * retornar null simplesmente esconde o botão CONTINUAR.
 */
function validatePlayerState(st) {
  if (!st || typeof st !== 'object') return null;
  const mods = st.mods && typeof st.mods === 'object' ? st.mods : {};
  return {
    sector: Math.max(1, Math.floor(num(st.sector, 1, 1))),
    score: Math.max(0, Math.floor(num(st.score, 0))),
    lives: Phaser.Math.Clamp(Math.floor(num(st.lives, 0)), 0, 99),
    nextExtraLifeScore: Math.max(0, Math.floor(num(st.nextExtraLifeScore, GAME_CONFIG.player.extraLifeEvery))),
    hp: Math.max(1, num(st.hp, GAME_CONFIG.player.maxHp, 1)),
    maxHp: Math.max(1, num(st.maxHp, GAME_CONFIG.player.maxHp, 1)),
    maxFuel: Math.max(1, num(st.maxFuel, GAME_CONFIG.player.maxFuel, 1)),
    bombs: Math.max(0, Math.floor(num(st.bombs, 0))),
    mods: {
      damageMult: num(mods.damageMult, 1, 0.1),
      fuelMaxMult: num(mods.fuelMaxMult, 1, 0.1),
      drainMult: num(mods.drainMult, 1, 0.1),
      hpBonus: Math.floor(num(mods.hpBonus, 0)),
      fireRateMult: num(mods.fireRateMult, 1, 0.1),
      projSpeedMult: num(mods.projSpeedMult, 1, 0.1),
      luckMult: num(mods.luckMult, 1, 0.1),
    },
    upgradeStacks: st.upgradeStacks && typeof st.upgradeStacks === 'object' ? st.upgradeStacks : {},
    kills: Math.floor(num(st.kills, 0)),
    shotsFired: Math.floor(num(st.shotsFired, 0)),
    shotsHit: Math.floor(num(st.shotsHit, 0)),
    fuelCollected: num(st.fuelCollected, 0),
    bridgesDestroyed: Math.floor(num(st.bridgesDestroyed, 0)),
    bossesDefeated: Math.floor(num(st.bossesDefeated, 0)),
    objectivesCompleted: Math.floor(num(st.objectivesCompleted, 0)),
    deaths: Math.floor(num(st.deaths, 0)),
    bestCombo: Math.max(1, Math.floor(num(st.bestCombo, 1, 1))),
    playTimeMs: num(st.playTimeMs, 0),
  };
}

/**
 * Valida a partida salva. Um save corrompido, ou de um formato antigo,
 * é descartado em vez de retomado quebrado: devolver null simplesmente
 * esconde o botão CONTINUAR MISSÃO.
 *
 * O formato guarda um ARRAY de jogadores (um item no modo solo), para
 * que o modo alternado de dois jogadores use o mesmo caminho.
 */
function validateRun(run) {
  if (!run || typeof run !== 'object') return null;
  if (run.version !== RUN_VERSION) return null;
  if (!Object.prototype.hasOwnProperty.call(GAME_CONFIG.difficulties, run.difficulty)) return null;
  if (!Array.isArray(run.players) || run.players.length === 0) return null;

  const players = run.players.map(validatePlayerState);
  // Ao menos o jogador da vez precisa ser válido e ter avião
  const current = Phaser.Math.Clamp(Math.floor(num(run.current, 0)), 0, players.length - 1);
  if (!players[current] || players[current].lives <= 0) return null;

  return {
    version: RUN_VERSION,
    difficulty: run.difficulty,
    savedAt: num(run.savedAt, 0),
    twoPlayers: bool(run.twoPlayers, false),
    current,
    players,
  };
}

class SaveManager {
  constructor() {
    this.data = defaultData();
    this.available = true; // localStorage pode estar indisponível (modo privado)
  }

  /** Carrega e valida o save. Sempre termina com um objeto utilizável. */
  load() {
    let raw = null;
    try {
      raw = window.localStorage.getItem(GAME_CONFIG.save.key);
    } catch (err) {
      this.available = false;
    }

    if (raw) {
      let parsed = null;
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        parsed = null; // JSON corrompido → volta ao padrão
      }
      if (parsed && typeof parsed === 'object') {
        this.data = this.validate(parsed);
      }
    }
    return this.data;
  }

  /** Mescla o save lido sobre os padrões, validando cada campo. */
  validate(saved) {
    const d = defaultData();
    const s = saved.settings || {};
    const st = saved.stats || {};

    return {
      version: d.version, // versão é sempre a do código (migrações futuras aqui)
      highScore: Math.floor(num(saved.highScore, d.highScore)),
      scores: validateScores(saved.scores, saved.highScore),
      lastPilotName: typeof saved.lastPilotName === 'string'
        ? saved.lastPilotName.slice(0, PILOT_NAME_MAX)
        : d.lastPilotName,
      difficulty: Object.prototype.hasOwnProperty.call(GAME_CONFIG.difficulties, saved.difficulty)
        ? saved.difficulty
        : d.difficulty,
      tutorialDone: bool(saved.tutorialDone, d.tutorialDone),
      settings: {
        masterVolume: vol(s.masterVolume, d.settings.masterVolume),
        musicVolume: vol(s.musicVolume, d.settings.musicVolume),
        sfxVolume: vol(s.sfxVolume, d.settings.sfxVolume),
        muted: bool(s.muted, d.settings.muted),
        reduceShake: bool(s.reduceShake, d.settings.reduceShake),
        reduceParticles: bool(s.reduceParticles, d.settings.reduceParticles),
        autoFire: bool(s.autoFire, d.settings.autoFire),
        // Aceita apenas strings; a validação fina dos ids é do ThemeManager
        visualTheme: typeof s.visualTheme === 'string' ? s.visualTheme : d.settings.visualTheme,
        aircraftRetro: typeof s.aircraftRetro === 'string' ? s.aircraftRetro : d.settings.aircraftRetro,
        aircraftNeon: typeof s.aircraftNeon === 'string' ? s.aircraftNeon : d.settings.aircraftNeon,
        twoPlayers: bool(s.twoPlayers, d.settings.twoPlayers),
      },
      stats: {
        gamesPlayed: Math.floor(num(st.gamesPlayed, 0)),
        bestDistance: num(st.bestDistance, 0),
        bestCombo: Math.floor(num(st.bestCombo, 0)),
        enemiesDestroyed: Math.floor(num(st.enemiesDestroyed, 0)),
        bossesDefeated: Math.floor(num(st.bossesDefeated, 0)),
        bridgesDestroyed: Math.floor(num(st.bridgesDestroyed, 0)),
        fuelCollected: num(st.fuelCollected, 0),
        totalPlayTimeMs: num(st.totalPlayTimeMs, 0),
        shotsFired: Math.floor(num(st.shotsFired, 0)),
        shotsHit: Math.floor(num(st.shotsHit, 0)),
        objectivesCompleted: Math.floor(num(st.objectivesCompleted, 0)),
      },
      run: validateRun(saved.run),
    };
  }

  /** Persiste o estado atual. Falhas são silenciosas por design. */
  save() {
    if (!this.available) return;
    try {
      window.localStorage.setItem(GAME_CONFIG.save.key, JSON.stringify(this.data));
    } catch (err) {
      this.available = false;
    }
  }

  /** Apaga todos os dados salvos e restaura os padrões em memória. */
  eraseAll() {
    this.data = defaultData();
    if (this.available) {
      try {
        window.localStorage.removeItem(GAME_CONFIG.save.key);
      } catch (err) {
        this.available = false;
      }
    }
  }

  // ---------- Atalhos de escrita já com save() ----------
  setHighScore(score) {
    if (score > this.data.highScore) {
      this.data.highScore = Math.floor(score);
      this.save();
      return true;
    }
    return false;
  }

  // ---------- Placar de recordes ----------

  /** Os melhores voos, do maior para o menor. */
  get scores() {
    return this.data.scores;
  }

  /**
   * Essa pontuação entra no placar? Serve para decidir se vale pedir o
   * nome do piloto ANTES de gravar — pedir nome para uma pontuação que
   * não entra seria só atrito.
   */
  qualifiesForScores(score) {
    if (score <= 0) return false;
    if (this.data.scores.length < SCORE_SLOTS) return true;
    return score > this.data.scores[this.data.scores.length - 1].score;
  }

  /**
   * Registra um voo no placar. Retorna a posição (1 = primeiro lugar)
   * ou 0 se não entrou.
   */
  addScore(entry) {
    const clean = {
      name: sanitizePilotName(entry.name),
      score: Math.max(0, Math.floor(num(entry.score, 0))),
      sector: Math.max(1, Math.floor(num(entry.sector, 1, 1))),
      difficulty: Object.prototype.hasOwnProperty.call(GAME_CONFIG.difficulties, entry.difficulty)
        ? entry.difficulty
        : GAME_CONFIG.defaultDifficulty,
      at: Date.now(),
    };
    if (clean.score <= 0) return 0;

    this.data.scores.push(clean);
    this.data.scores.sort((a, b) => b.score - a.score);
    this.data.scores = this.data.scores.slice(0, SCORE_SLOTS);

    // `highScore` acompanha o primeiro lugar (usado no menu e no fim de jogo)
    this.data.highScore = this.data.scores[0].score;
    this.data.lastPilotName = clean.name;
    this.save();

    const position = this.data.scores.indexOf(clean) + 1;
    return position > 0 ? position : 0;
  }

  setDifficulty(key) {
    if (Object.prototype.hasOwnProperty.call(GAME_CONFIG.difficulties, key)) {
      this.data.difficulty = key;
      this.save();
    }
  }

  setSetting(key, value) {
    if (Object.prototype.hasOwnProperty.call(this.data.settings, key)) {
      this.data.settings[key] = value;
      this.save();
    }
  }

  setTutorialDone() {
    this.data.tutorialDone = true;
    this.save();
  }

  // ---------- Partida em andamento ----------

  /** Existe partida salva para retomar? */
  get hasRun() {
    return !!this.data.run;
  }

  /** A partida salva (ou null). */
  get run() {
    return this.data.run;
  }

  /** Grava a partida em andamento. `state` vem de GameScene.captureRunState. */
  saveRun(state) {
    this.data.run = { ...state, version: RUN_VERSION, savedAt: Date.now() };
    this.save();
  }

  /** Descarta a partida salva (fim de jogo ou novo início). */
  clearRun() {
    this.data.run = null;
    this.save();
  }

  /** Soma contadores de estatísticas da partida no acumulado salvo. */
  addStats(partial) {
    const s = this.data.stats;
    s.gamesPlayed += partial.gamesPlayed || 0;
    s.enemiesDestroyed += partial.enemiesDestroyed || 0;
    s.bossesDefeated += partial.bossesDefeated || 0;
    s.bridgesDestroyed += partial.bridgesDestroyed || 0;
    s.fuelCollected += partial.fuelCollected || 0;
    s.totalPlayTimeMs += partial.totalPlayTimeMs || 0;
    s.shotsFired += partial.shotsFired || 0;
    s.shotsHit += partial.shotsHit || 0;
    s.objectivesCompleted += partial.objectivesCompleted || 0;
    if (partial.bestDistance > s.bestDistance) s.bestDistance = partial.bestDistance;
    if (partial.bestCombo > s.bestCombo) s.bestCombo = partial.bestCombo;
    this.save();
  }
}

// Singleton compartilhado por todas as cenas
const saveManager = new SaveManager();
export default saveManager;
