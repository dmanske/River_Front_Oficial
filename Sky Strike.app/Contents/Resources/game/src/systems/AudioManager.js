// ============================================================
// AudioManager — Gerenciador de Áudio Híbrido Estilo River Raid (Atari 2600)
//
// Integração:
// 1. Áudio Autêntico (.wav): Carrega e executa os efeitos originais de 8-bit
//    (`bullet-8bit.wav`, `fuel-up-8bit.wav`, `explosion-8bit.wav`, `fuel-low-8bit.wav`, `engine-8bit.wav`)
//    extraídos diretamente da base de River Raid.
// 2. Síntese Procedural (Web Audio API): Fallback 100% autônomo sem arquivos externos
//    para quando o cache de áudio do Phaser não estiver pronto ou indisponível.
// ============================================================

import saveManager from './SaveManager.js';

// ---------- Bipes do depósito de combustível ----------
// Os bipes graves acompanham O PONTEIRO SUBINDO (um bipe por degrau do
// tanque), não o relógio: quem abastece mais ouve mais bipes, como no
// original. Com cadência puramente temporal cabiam só ~4 bipes, porque
// encher o tanque leva menos de um segundo.
// Os clipes tocam os 135 ms inteiros, com decaimento lento — não têm
// ataque curto seguido de silêncio (medido no envelope). Por isso o
// espaçamento mínimo é 160 ms: abaixo disso eles se sobrepõem e o
// resultado soa como zumbido contínuo, não como bipes distintos.
const FUEL_BEEP_FILL_STEP = 0.10;    // fração do tanque por bipe grave
const FUEL_BEEP_MIN_GAP_MS = 160;    // espaçamento mínimo entre bipes
// Com o tanque cheio nada mais entra, então aí a cadência é temporal.
const FUEL_BEEP_FULL_GAP_MS = 150;

class AudioManager {
  constructor() {
    this.scene = null;
    this.ctx = null;          // AudioContext da Web Audio API
    this.masterGain = null;   // Nó mestre de volume
    this.sfxGain = null;      // Nó de volume de efeitos

    // ---------- Estado do Motor ----------
    this.engineSound = null;  // Phaser Sound Object para sfx-engine.wav
    this.engineSource = null; // Fallback Web Audio API
    this.engineFilter = null;
    this.engineGain = null;
    this.isEnginePlaying = false;

    // ---------- Estado de Reabastecimento ----------
    // Bipes do depósito: 'off' | 'filling' | 'full'
    this.fuelBeepState = 'off';
    this.nextFuelBeepAt = 0;

    // ---------- Estado de Alerta de Combustível ----------
    this.fuelAlertSound = null; // Phaser Sound Object para sfx-fuel-alert.wav
    this.fuelWarningTimer = null; // Fallback Web Audio API
    this.isFuelWarningActive = false;

    // ---------- Buffer Reutilizável de Ruído Branco ----------
    this.noiseBuffer = null;
  }

  /** Inicializa e vincula o manager à cena ativa. */
  init(scene) {
    this.scene = scene;
    this.ensureAudioContext();
    this.applyMute();
  }

  /** Verifica se a chave de som existe no cache do Phaser. */
  has(key) {
    return !!(this.scene && this.scene.cache && this.scene.cache.audio && this.scene.cache.audio.exists(key));
  }

  /** Reproduz um clipe de áudio do cache do Phaser. */
  playClip(key, extra = {}) {
    if (this.isMuted) return false;
    if (this.has(key)) {
      this.scene.sound.play(key, { volume: this.sfxVolume, ...extra });
      return true;
    }
    return false;
  }

  /** Obtém ou inicializa o AudioContext da Web Audio API. */
  ensureAudioContext() {
    if (!this.ctx) {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      if (AudioCtxClass) {
        this.ctx = new AudioCtxClass();
        this.setupAudioGraph();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      const resume = () => {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        window.removeEventListener('pointerdown', resume);
        window.removeEventListener('keydown', resume);
      };
      window.addEventListener('pointerdown', resume);
      window.addEventListener('keydown', resume);
    }
    return this.ctx;
  }

  setupAudioGraph() {
    if (!this.ctx) return;
    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.updateVolumes();
  }

  get settings() {
    return saveManager.data.settings;
  }

  get isMuted() {
    return !!this.settings.muted;
  }

  get sfxVolume() {
    return this.settings.masterVolume * this.settings.sfxVolume;
  }

  updateVolumes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const masterVol = this.isMuted ? 0 : this.settings.masterVolume;
    const sfxVol = this.settings.sfxVolume;

    if (this.masterGain) this.masterGain.gain.setValueAtTime(masterVol, now);
    if (this.sfxGain) this.sfxGain.gain.setValueAtTime(sfxVol, now);
  }

  getNoiseBuffer() {
    if (!this.noiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 2.0;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return this.noiseBuffer;
  }

  // ============================================================
  // 1. MOTOR DO AVIÃO (Engine Hum)
  // Utiliza sfx-engine.wav com modulação de pitch e volume.
  // Fallback: Ruído branco filtrado com passa-baixas (Low-Pass Filter).
  // ============================================================
  startEngine() {
    if (this.isEnginePlaying || this.isMuted) return;
    this.isEnginePlaying = true;

    if (this.has('sfx-engine') && this.scene) {
      this.engineSound = this.scene.sound.add('sfx-engine', { loop: true, volume: 0 });
      this.engineSound.play();
      return;
    }

    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const buffer = this.getNoiseBuffer();
    if (!buffer) return;

    this.engineSource = ctx.createBufferSource();
    this.engineSource.buffer = buffer;
    this.engineSource.loop = true;

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.setValueAtTime(140, now);
    this.engineFilter.Q.setValueAtTime(2.0, now);

    this.engineGain = ctx.createGain();
    const vol = 0.28 * this.sfxVolume;
    this.engineGain.gain.setValueAtTime(vol, now);

    this.engineSource.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineSource.start(now);
  }

  updateEngineSpeed(speedRatio) {
    if (!this.isEnginePlaying) {
      if (!this.isMuted) this.startEngine();
      return;
    }
    const ratio = Math.max(0, Math.min(1, speedRatio));

    // Reprodução via Phaser Sound Object
    if (this.engineSound) {
      const vol = this.isMuted ? 0 : (0.18 + ratio * 0.16) * this.sfxVolume;
      this.engineSound.setVolume(vol);
      this.engineSound.setRate(0.8 + ratio * 0.6);
      return;
    }

    // Fallback Web Audio API
    if (this.ctx && this.engineFilter) {
      const now = this.ctx.currentTime;
      const cutoffFreq = 130 + ratio * 250;
      this.engineFilter.frequency.setTargetAtTime(cutoffFreq, now, 0.05);

      if (this.engineSource) {
        this.engineSource.playbackRate.setTargetAtTime(0.85 + ratio * 0.4, now, 0.05);
      }
    }
  }

  stopEngine() {
    if (!this.isEnginePlaying) return;
    this.isEnginePlaying = false;

    if (this.engineSound) {
      try {
        this.engineSound.stop();
        this.engineSound.destroy();
      } catch (e) {}
      this.engineSound = null;
    }

    if (this.engineSource) {
      try {
        this.engineSource.stop();
        this.engineSource.disconnect();
        this.engineFilter.disconnect();
        this.engineGain.disconnect();
      } catch (e) {}
    }
    this.engineSource = null;
    this.engineFilter = null;
    this.engineGain = null;
  }

  // ============================================================
  // 2. TIROS (Laser / Machine Gun)
  // Utiliza bullet-8bit.wav (sfx-shot.wav).
  // Fallback: Onda Quadrada (2200 Hz -> 350 Hz em 70ms).
  // ============================================================
  playShoot() {
    if (this.playClip('sfx-shot')) return;

    if (this.isMuted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.07;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2200, now);
    osc.frequency.exponentialRampToValueAtTime(350, now + duration);

    const gain = ctx.createGain();
    const vol = 0.35 * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + duration + 0.01);

    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  // ============================================================
  // 3. EXPLOSÃO (Inimigos, Vãos e Pontes)
  // Utiliza explosion-8bit.wav.
  // Fallback: Ruído Branco com filtro passa-baixas descendente.
  // ============================================================
  playExplosion(isBig = false) {
    const key = isBig ? 'sfx-explosion-big' : 'sfx-explosion';
    if (this.playClip(key)) return;

    if (this.isMuted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = isBig ? 0.65 : 0.35;

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer();

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const startCutoff = isBig ? 1800 : 1300;
    const endCutoff = isBig ? 45 : 70;
    filter.frequency.setValueAtTime(startCutoff, now);
    filter.frequency.exponentialRampToValueAtTime(endCutoff, now + duration);

    const gain = ctx.createGain();
    const vol = (isBig ? 0.55 : 0.4) * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    src.start(now);
    src.stop(now + duration + 0.01);

    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  // ============================================================
  // 4. REABASTECIMENTO (Fuel Depot)
  //
  // Padrão do River Raid original: sobrevoando o depósito toca um
  // BIPE GRAVE REPETIDO enquanto o tanque enche; quando enche de vez
  // e você continua sobre o depósito, os bipes passam a ser AGUDOS.
  // A troca de tom é o aviso de "cheio" — não existe um som único.
  //
  // Os dois clipes que temos são exatamente esse par (medido):
  //   sfx-powerup.wav      ~490 Hz  -> bipe grave (enchendo)
  //   sfx-tank-filled.wav ~1002 Hz  -> bipe agudo (cheio), uma oitava acima
  //
  // `updateFuelBeeps` é chamado todo frame pela GameScene com o estado
  // atual; a cadência dos bipes é decidida aqui.
  // ============================================================

  /** Um bipe curto. `high` = tanque cheio (tom uma oitava acima). */
  playFuelBeep(high) {
    if (this.isMuted) return;

    const key = high ? 'sfx-tank-filled' : 'sfx-powerup';
    if (this.playClip(key, { volume: this.sfxVolume * 0.5 })) return;

    // Fallback sintetizado: quadrada curta, mesma relação de oitava
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(high ? 1000 : 490, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }

  /**
   * Mantém os bipes do depósito.
   *
   * `state`      — 'off' (fora do depósito) | 'filling' | 'full'
   * `timeMs`     — tempo da cena (this.time.now)
   * `fillAccum`  — fração do tanque acumulada desde o último bipe grave
   *
   * Retorna o novo `fillAccum`, já descontando o que virou bipe. Quem
   * acumula é a GameScene (é ela que sabe quanto combustível entrou);
   * quem decide se toca é daqui.
   */
  updateFuelBeeps(state, timeMs, fillAccum = 0) {
    if (state === 'off' || this.isMuted) {
      this.stopFuelBeeps();
      return 0;
    }

    // Trocar de grave para agudo reinicia a cadência: assim a mudança
    // de tom cai no tempo certo e fica audível como "encheu".
    if (state !== this.fuelBeepState) {
      this.fuelBeepState = state;
      this.nextFuelBeepAt = 0;
    }

    if (timeMs < this.nextFuelBeepAt) return fillAccum;

    if (state === 'filling') {
      if (fillAccum < FUEL_BEEP_FILL_STEP) return fillAccum; // degrau ainda não completou
      this.nextFuelBeepAt = timeMs + FUEL_BEEP_MIN_GAP_MS;
      this.playFuelBeep(false);
      return fillAccum - FUEL_BEEP_FILL_STEP;
    }

    this.nextFuelBeepAt = timeMs + FUEL_BEEP_FULL_GAP_MS;
    this.playFuelBeep(true);
    return 0;
  }

  /** Silencia os bipes (sair do depósito, pausar, morrer). */
  stopFuelBeeps() {
    this.fuelBeepState = 'off';
    this.nextFuelBeepAt = 0;
  }

  /**
   * Som de coletar um power-up (disparo duplo, melhoria).
   * Antes eram 8 bipes em série — era o antigo som de reabastecimento
   * reaproveitado. Agora que o depósito tem os bipes próprios dele,
   * pegar um item é um bipe só.
   */
  playPickup() {
    if (this.playClip('sfx-powerup', { volume: this.sfxVolume * 0.7 })) return;

    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(700, now);
    osc.frequency.linearRampToValueAtTime(1250, now + 0.1);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }

  // ============================================================
  // 5. ALERTA DE COMBUSTÍVEL BAIXO (Fuel Warning)
  // Utiliza fuel-low-8bit.wav em loop.
  // Fallback: Beep pulsação quadrada de 880 Hz (90ms ON / 110ms OFF).
  // ============================================================
  startFuelWarning() {
    if (this.isFuelWarningActive || this.isMuted) return;
    this.isFuelWarningActive = true;

    if (this.has('sfx-fuel-alert') && this.scene) {
      this.fuelAlertSound = this.scene.sound.add('sfx-fuel-alert', { loop: true, volume: this.sfxVolume * 0.45 });
      this.fuelAlertSound.play();
      return;
    }

    const triggerBeep = () => {
      if (!this.isFuelWarningActive || this.isMuted) return;
      const ctx = this.ensureAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const duration = 0.09;

      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, now);

      const gain = ctx.createGain();
      const vol = 0.24 * this.sfxVolume;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(now);
      osc.stop(now + duration + 0.01);

      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    };

    triggerBeep();
    this.fuelWarningTimer = setInterval(triggerBeep, 200);
  }

  stopFuelWarning() {
    this.isFuelWarningActive = false;
    if (this.fuelAlertSound) {
      try {
        this.fuelAlertSound.stop();
        this.fuelAlertSound.destroy();
      } catch (e) {}
      this.fuelAlertSound = null;
    }

    if (this.fuelWarningTimer) {
      clearInterval(this.fuelWarningTimer);
      this.fuelWarningTimer = null;
    }
  }

  // ============================================================
  // EFEITOS ADICIONAIS DE GAMEPLAY E INTERFACE
  // ============================================================
  playPlayerHit() {
    if (this.isMuted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.22;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + duration);

    const gain = ctx.createGain();
    const vol = 0.35 * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + duration + 0.01);

    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  playSectorBonus() {
    if (this.isMuted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      const start = now + i * 0.1;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, start);

      const gain = ctx.createGain();
      const vol = 0.25 * this.sfxVolume;
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(start);
      osc.stop(start + 0.14);

      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    });
  }

  playClick() {
    if (this.isMuted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.04;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1300, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + duration);

    const gain = ctx.createGain();
    const vol = 0.2 * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + duration + 0.01);

    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  // ============================================================
  // COMPATIBILIDADE BACKWARDS COM PLAYSFX E PLAYMUSIC
  // ============================================================
  playSfx(key) {
    switch (key) {
      case 'sfx-shot':
        this.playShoot();
        break;
      case 'sfx-enemy-shot':
        this.playShoot();
        break;
      case 'sfx-explosion':
        this.playExplosion(false);
        break;
      case 'sfx-explosion-big':
        this.playExplosion(true);
        break;
      case 'sfx-powerup':
        this.playPickup();
        break;
      case 'sfx-player-hit':
        this.playPlayerHit();
        break;
      case 'sfx-fuel-alert':
        this.startFuelWarning();
        break;
      case 'sfx-sector':
        this.playSectorBonus();
        break;
      case 'ui-click':
        this.playClick();
        break;
      default:
        this.playClick();
        break;
    }
  }

  playMusic() {}
  stopMusic() {}

  stopAll() {
    this.stopEngine();
    this.stopFuelBeeps();
    this.stopFuelWarning();
  }

  applyMute() {
    this.updateVolumes();
  }

  toggleMute() {
    saveManager.setSetting('muted', !this.settings.muted);
    this.applyMute();
    return this.settings.muted;
  }
}

// Singleton compartilhado por todas as cenas
const audioManager = new AudioManager();
export default audioManager;
