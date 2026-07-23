// ============================================================
// SaveManager — persistência local com validação e tolerância
// a erros (modo privado, JSON corrompido, campos ausentes).
// ============================================================

import { GAME_CONFIG } from '../config.js';

/** Gera o objeto de save padrão (também usado para "apagar dados"). */
function defaultData() {
  return {
    version: GAME_CONFIG.save.version,
    highScore: 0,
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
    // Reservado para a fase 2 (progressão entre missões)
    progress: {
      sector: 1,
      upgrades: [],
    },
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
    const p = saved.progress || {};

    return {
      version: d.version, // versão é sempre a do código (migrações futuras aqui)
      highScore: Math.floor(num(saved.highScore, d.highScore)),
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
      progress: {
        sector: Math.max(1, Math.floor(num(p.sector, 1, 1))),
        upgrades: Array.isArray(p.upgrades) ? p.upgrades : [],
      },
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
