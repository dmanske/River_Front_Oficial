// ============================================================
// SynthAudio — sintetiza os efeitos sonoros e o zumbido do motor
// via Web Audio API (OfflineAudioContext), registrando os
// AudioBuffers resultantes diretamente no cache de áudio da cena
// — nas mesmas chaves que o AudioManager já espera (sfx-shot,
// sfx-engine, etc.). Nenhum arquivo externo: o som, assim como
// os gráficos, é gerado em tempo de execução.
//
// Estilo minimalista (inspirado no Atari 2600 original, que não
// tinha trilha musical durante o jogo — só zumbido de motor e
// bipes curtos, limitação do chip de som da época): sem música em
// loop, só efeitos secos + um drone contínuo de motor cujo tom e
// volume a GameScene varia com a velocidade (setRate/setVolume).
//
// Para usar áudio real depois, basta carregar arquivos com as
// mesmas chaves antes desta função rodar (ela respeita o cache).
// ============================================================

const SAMPLE_RATE = 44100;
const OAC = typeof OfflineAudioContext !== 'undefined'
  ? OfflineAudioContext
  : (typeof window !== 'undefined' ? window.webkitOfflineAudioContext : undefined);

/** Renderiza uma cena de áudio offline e devolve o AudioBuffer resultante. */
function render(duration, build) {
  const ctx = new OAC(1, Math.ceil(duration * SAMPLE_RATE), SAMPLE_RATE);
  build(ctx);
  return ctx.startRendering();
}

// ----------------------------------------------------------
// Blocos de som
// -------------------------------------/** Tom com ataque suave (sem clique) e decaimento exponencial. */
function tone(ctx, {
  dest = ctx.destination, freq, endFreq, type = 'square', start = 0,
  duration = 0.1, level = 0.3, attack = 0.006, filterFreq = null,
}) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), start + duration);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(level, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  let node = osc;
  if (filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.6;
    osc.connect(filter);
    node = filter;
  }
  node.connect(g).connect(dest);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Tom retro com atualização de frequência em degraus de 60 Hz (estilo Atari 2600 TIA). */
function steppedTone(ctx, {
  dest = ctx.destination, freqStart, freqEnd, type = 'square', start = 0,
  duration = 0.1, level = 0.3, attack = 0.002, steps = 8,
}) {
  const osc = ctx.createOscillator();
  osc.type = type;
  
  const stepDur = duration / steps;
  for (let i = 0; i < steps; i++) {
    const f = freqStart + (freqEnd - freqStart) * (i / Math.max(1, steps - 1));
    osc.frequency.setValueAtTime(f, start + i * stepDur);
  }

  const g = ctx.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(level, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(g).connect(dest);
  osc.start(start);
  osc.stop(start + duration + 0.01);
}

/** Ruído granulado retro (sample-and-hold lo-fi, estilo explosão Atari TIA). */
function retroNoise(ctx, {
  dest = ctx.destination, start = 0, duration = 0.3, level = 0.5,
  sampleHoldStep = 20, attack = 0.002,
}) {
  const size = Math.max(1, Math.ceil(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let val = 0;
  for (let i = 0; i < size; i++) {
    if (i % sampleHoldStep === 0) {
      val = Math.random() * 2 - 1;
    }
    data[i] = val;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(level, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  src.connect(g).connect(dest);
  src.start(start);
  src.stop(start + duration + 0.01);
}

// ---------- Efeitos sonoros (estilo Atari 2600 / River Raid) ----------
const SFX = {
  'ui-click': {
    duration: 0.05,
    build: (ctx) => steppedTone(ctx, {
      freqStart: 1200, freqEnd: 800, type: 'square', duration: 0.04, level: 0.2, steps: 2,
    }),
  },
  'sfx-shot': {
    duration: 0.08,
    build: (ctx) => steppedTone(ctx, {
      freqStart: 2600, freqEnd: 900, type: 'square', duration: 0.08, level: 0.32, steps: 6,
    }),
  },
  'sfx-enemy-shot': {
    duration: 0.12,
    build: (ctx) => steppedTone(ctx, {
      freqStart: 1400, freqEnd: 440, type: 'sawtooth', duration: 0.1, level: 0.24, steps: 6,
    }),
  },
  'sfx-explosion': {
    duration: 0.4,
    build: (ctx) => retroNoise(ctx, { duration: 0.38, level: 0.5, sampleHoldStep: 22 }),
  },
  'sfx-explosion-big': {
    duration: 0.75,
    build: (ctx) => {
      retroNoise(ctx, { duration: 0.7, level: 0.6, sampleHoldStep: 40 });
      steppedTone(ctx, { freqStart: 160, freqEnd: 35, type: 'sawtooth', duration: 0.5, level: 0.35, steps: 10 });
    },
  },
  'sfx-powerup': {
    duration: 0.24,
    build: (ctx) => {
      // Reabastecimento rápido em série do River Raid (6 chirps agudos subindo)
      for (let i = 0; i < 6; i++) {
        steppedTone(ctx, {
          freqStart: 1100, freqEnd: 1700, type: 'square', start: i * 0.04, duration: 0.03, level: 0.26, steps: 3,
        });
      }
    },
  },
  'sfx-player-hit': {
    duration: 0.22,
    build: (ctx) => {
      retroNoise(ctx, { duration: 0.14, level: 0.5, sampleHoldStep: 15 });
      steppedTone(ctx, { freqStart: 320, freqEnd: 70, type: 'sawtooth', duration: 0.18, level: 0.3, steps: 6 });
    },
  },
  'sfx-fuel-alert': {
    duration: 0.42,
    build: (ctx) => {
      tone(ctx, { freq: 920, type: 'square', duration: 0.12, level: 0.26, start: 0 });
      tone(ctx, { freq: 920, type: 'square', duration: 0.12, level: 0.26, start: 0.22 });
    },
  },
  'sfx-bridge-warning': {
    duration: 0.6,
    build: (ctx) => {
      [0, 0.15, 0.3, 0.45].forEach((start, i) => tone(ctx, {
        freq: i % 2 === 0 ? 580 : 420, type: 'square', duration: 0.12, level: 0.28, start,
      }));
    },
  },
  'sfx-sector': {
    duration: 0.65,
    build: (ctx) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => tone(ctx, {
        freq, type: 'square', duration: 0.12, level: 0.28, start: i * 0.1,
      }));
    },
  },
};

// ---------- Zumbido contínuo do motor ----------
// Duas parciais (70 Hz e 105 Hz) somadas e filtradas. Para fechar o
// loop sem clique é preciso mais que só um número inteiro de ciclos:
// o filtro passa-baixa começa "zerado" e leva um instante para entrar
// em regime — se a costura usasse o início do render, o ponto de
// loop não bateria com o final (regime permanente) e geraria um tique
// a cada repetição. Por isso renderizamos alguns ciclos de aquecimento
// e descartamos o começo, guardando só o trecho final (já em regime).
const ENGINE_CYCLE = 0.2;          // 70 Hz × 0,2 s = 14 ciclos; 105 Hz × 0,2 s = 21 ciclos (ambos exatos)
const ENGINE_WARMUP_CYCLES = 6;

function buildEngineGraph(ctx) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1100;
  filter.connect(ctx.destination);

  const fundamental = ctx.createOscillator();
  fundamental.type = 'sawtooth';
  fundamental.frequency.value = 70;
  const g1 = ctx.createGain();
  g1.gain.value = 0.22;
  fundamental.connect(g1).connect(filter);
  fundamental.start(0);

  const overtone = ctx.createOscillator();
  overtone.type = 'square';
  overtone.frequency.value = 105;
  const g2 = ctx.createGain();
  g2.gain.value = 0.08;
  overtone.connect(g2).connect(filter);
  overtone.start(0);
}

/** Recorta os últimos `tailDuration` segundos de um AudioBuffer já renderizado. */
function sliceTail(buffer, tailDuration) {
  const tailSamples = Math.round(tailDuration * buffer.sampleRate);
  const startSample = buffer.length - tailSamples;
  const out = new AudioBuffer({
    length: tailSamples, numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate,
  });
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    out.getChannelData(ch).set(buffer.getChannelData(ch).subarray(startSample, startSample + tailSamples));
  }
  return out;
}

async function renderEngineLoop() {
  const totalDuration = ENGINE_CYCLE * (ENGINE_WARMUP_CYCLES + 1);
  const full = await render(totalDuration, buildEngineGraph);
  return sliceTail(full, ENGINE_CYCLE);
}

/** Gera (se preciso) e registra todos os áudios sintetizados no cache da cena. */
export async function generateSynthAudio(scene) {
  if (!OAC) return; // navegador sem suporte a Web Audio: segue em silêncio
  if (!scene.sound || typeof scene.sound.context === 'undefined') return; // backend não é WebAudio

  const jobs = Object.entries(SFX).map(async ([key, def]) => {
    if (scene.cache.audio.exists(key)) return; // respeita arte/áudio final já carregado
    const buffer = await render(def.duration, def.build);
    scene.cache.audio.add(key, buffer);
  });

  jobs.push((async () => {
    if (scene.cache.audio.exists('sfx-engine')) return;
    scene.cache.audio.add('sfx-engine', await renderEngineLoop());
  })());

  await Promise.all(jobs);
}
