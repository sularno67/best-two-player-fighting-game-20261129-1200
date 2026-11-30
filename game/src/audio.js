// Synthesised sound: every effect is a short WebAudio oscillator burst, so
// the game ships no audio files and makes no network request. The context
// is created lazily on the first user gesture, as browsers require.

/** Create the sound board; every method is safe to call before any gesture. */
export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** Unlock the context from a click or key press. */
  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume();
  }

  /** One short tone: frequency slide, gain envelope, then silence. */
  function blip(freqFrom, freqTo, seconds, type, volume) {
    if (!ensure() || context.state !== 'suspended' && context.state !== 'running') return;
    if (context.state !== 'running') return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  /** A short burst of filtered noise, for impacts. */
  function thud(seconds, volume) {
    if (!ensure() || context.state !== 'running') return;
    const now = context.currentTime;
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock,
    swing() { blip(320, 180, 0.08, 'square', 0.25); },
    hit() { thud(0.12, 0.9); blip(180, 60, 0.12, 'sawtooth', 0.5); },
    block() { blip(520, 340, 0.07, 'triangle', 0.4); },
    jump() { blip(240, 520, 0.12, 'sine', 0.3); },
    dash() { blip(700, 260, 0.09, 'sine', 0.25); },
    special() { blip(140, 720, 0.28, 'sawtooth', 0.4); thud(0.18, 0.5); },
    round() { blip(440, 440, 0.09, 'square', 0.4); blip(660, 660, 0.14, 'square', 0.4); },
    ko() { thud(0.5, 1.0); blip(220, 40, 0.5, 'sawtooth', 0.6); },
    win() {
      blip(523, 523, 0.12, 'square', 0.35);
      setTimeout(() => blip(659, 659, 0.12, 'square', 0.35), 120);
      setTimeout(() => blip(784, 784, 0.22, 'square', 0.4), 240);
    },
  };
}
