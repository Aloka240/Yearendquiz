let sharedAudioCtx: AudioContext | null = null;
let pendingUnlockCallback: (() => void) | null = null;
let lastScorecardPlayedAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function clearPendingUnlockListener() {
  if (!pendingUnlockCallback || typeof window === "undefined") return;
  window.removeEventListener("pointerdown", pendingUnlockCallback);
  window.removeEventListener("keydown", pendingUnlockCallback);
  pendingUnlockCallback = null;
}

function queuePlayOnFirstGesture(playFn: () => void) {
  if (typeof window === "undefined") return;
  clearPendingUnlockListener();

  const handler = () => {
    clearPendingUnlockListener();
    playFn();
  };
  pendingUnlockCallback = handler;
  window.addEventListener("pointerdown", handler, { once: true, passive: true });
  window.addEventListener("keydown", handler, { once: true, passive: true });
}

/**
 * Unlocks Web Audio during a user gesture (including iOS Safari's silent-buffer
 * unlock) so sounds play cleanly after async navigation/fetch.
 */
export function unlockCelebrationAudio(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    // Play a 1-sample silent buffer to firmly unlock audio on iOS Safari.
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore blocked audio contexts.
  }
}

function scheduleChampionSound(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.24, now);
  master.connect(ctx.destination);

  // 1. Subtle rising buildup sweep (triangle wave + gentle filter swell)
  const buildupOsc = ctx.createOscillator();
  const buildupGain = ctx.createGain();
  const buildupFilter = ctx.createBiquadFilter();

  buildupOsc.type = "triangle";
  buildupOsc.frequency.setValueAtTime(293.66, now); // D4
  buildupOsc.frequency.exponentialRampToValueAtTime(523.25, now + 0.31); // C5

  buildupFilter.type = "lowpass";
  buildupFilter.frequency.setValueAtTime(480, now);
  buildupFilter.frequency.exponentialRampToValueAtTime(1900, now + 0.31);

  buildupGain.gain.setValueAtTime(0.001, now);
  buildupGain.gain.linearRampToValueAtTime(0.32, now + 0.27);
  buildupGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

  buildupOsc.connect(buildupFilter);
  buildupFilter.connect(buildupGain);
  buildupGain.connect(master);

  buildupOsc.start(now);
  buildupOsc.stop(now + 0.35);

  // Soft filtered air swell during buildup
  const noiseLen = Math.floor(ctx.sampleRate * 0.32);
  const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = noiseBuf;

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "bandpass";
  noiseFilter.frequency.setValueAtTime(600, now);
  noiseFilter.frequency.exponentialRampToValueAtTime(2600, now + 0.3);
  noiseFilter.Q.value = 1.6;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, now);
  noiseGain.gain.linearRampToValueAtTime(0.09, now + 0.26);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

  noiseSrc.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(master);
  noiseSrc.start(now);
  noiseSrc.stop(now + 0.33);

  // 2. Warm champion release chime (quick upward C major sparkle)
  const releaseStart = now + 0.32;
  const notes = [
    { freq: 523.25, delay: 0, peak: 0.44, dur: 0.58 }, // C5
    { freq: 659.25, delay: 0.055, peak: 0.36, dur: 0.62 }, // E5
    { freq: 783.99, delay: 0.11, peak: 0.38, dur: 0.68 }, // G5
    { freq: 1046.5, delay: 0.165, peak: 0.42, dur: 0.78 }, // C6
  ];

  for (const note of notes) {
    const t = releaseStart + note.delay;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const g = ctx.createGain();
    const og = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(note.freq, t);

    overtone.type = "triangle";
    overtone.frequency.setValueAtTime(note.freq * 2, t);
    og.gain.setValueAtTime(0.12, t);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(note.peak, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, t + note.dur);

    osc.connect(g);
    overtone.connect(og);
    og.connect(g);
    g.connect(master);

    osc.start(t);
    overtone.start(t);
    osc.stop(t + note.dur + 0.02);
    overtone.stop(t + note.dur + 0.02);
  }
}

function scheduleScorecardRevealSound(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  const warmth = ctx.createBiquadFilter();
  warmth.type = "lowpass";
  warmth.frequency.setValueAtTime(1950, now);
  warmth.Q.value = 0.7;

  master.gain.setValueAtTime(0.28, now);
  master.connect(warmth);
  warmth.connect(ctx.destination);

  const playTone = (
    freq: number,
    startOffset: number,
    duration: number,
    peak: number,
    harmonicGain = 0.18,
  ) => {
    const t = now + startOffset;
    const body = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const env = ctx.createGain();
    const hEnv = ctx.createGain();

    body.type = "sine";
    body.frequency.setValueAtTime(freq, t);

    harmonic.type = "triangle";
    harmonic.frequency.setValueAtTime(freq * 2, t);
    hEnv.gain.setValueAtTime(harmonicGain, t);
    hEnv.gain.exponentialRampToValueAtTime(0.001, t + duration * 0.45);

    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(peak, t + 0.016);
    env.gain.exponentialRampToValueAtTime(0.001, t + duration);

    body.connect(env);
    harmonic.connect(hEnv);
    hEnv.connect(env);
    env.connect(master);

    body.start(t);
    harmonic.start(t);
    body.stop(t + duration + 0.03);
    harmonic.stop(t + duration + 0.03);
  };

  // Beat 1: poised warm pickup (G4 + D5 fifth — "ready...")
  playTone(392.0, 0.0, 0.38, 0.36, 0.14);
  playTone(587.33, 0.04, 0.34, 0.25, 0.12);

  // Beat 2: grounded triumphant resolution chord (C major 9 — "finished & proud")
  playTone(261.63, 0.2, 1.15, 0.34, 0.09);
  playTone(392.0, 0.22, 1.05, 0.26, 0.11);
  playTone(493.88, 0.24, 1.0, 0.22, 0.11);
  playTone(523.25, 0.26, 1.1, 0.4, 0.16);
  playTone(659.25, 0.28, 1.08, 0.3, 0.14);
}

function playWhenUnlocked(scheduler: (ctx: AudioContext) => void): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === "running") {
      clearPendingUnlockListener();
      scheduler(ctx);
      return;
    }

    // Attempt resume (succeeds if called inside or right after a user gesture).
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === "running") {
          clearPendingUnlockListener();
          scheduler(ctx);
        } else {
          queuePlayOnFirstGesture(() => playWhenUnlocked(scheduler));
        }
      })
      .catch(() => {
        queuePlayOnFirstGesture(() => playWhenUnlocked(scheduler));
      });
  } catch {
    // Gracefully skip audio on unsupported devices.
  }
}

/**
 * Plays a tiny champion chime on "Check Score": soft rising buildup (~0.32s)
 * followed by a warm bell-like release chord (~0.75s).
 */
export function playChampionSound(): void {
  playWhenUnlocked(scheduleChampionSound);
}

/**
 * Distinct, dignified "completed / champion results" cadence for viewing
 * the scorecard or Hall of Fame (~1.25s warm felt-piano resolution).
 * If blocked by browser autoplay policy (e.g. hard page refresh), automatically
 * plays once on the user's very first tap/click.
 */
export function playScorecardRevealSound(): void {
  const nowMs = Date.now();
  // Prevent double-firing when triggered on link click and again on page mount.
  if (nowMs - lastScorecardPlayedAt < 1800) {
    return;
  }
  lastScorecardPlayedAt = nowMs;
  playWhenUnlocked(scheduleScorecardRevealSound);
}
