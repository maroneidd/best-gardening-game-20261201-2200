// Tiny WebAudio sounds, synthesised at run time: no audio files, no network. A short
// blip for planting, a falling sweep for the watering can, a bright arpeggio for the
// harvest, a coin tick for a sale and a chime when the day ends.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(freq, at, dur, type, gain) {
    const audio = ensure();
    if (audio === null) return;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0.0001, audio.currentTime + at);
    amp.gain.exponentialRampToValueAtTime(gain, audio.currentTime + at + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + at + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(audio.currentTime + at);
    osc.stop(audio.currentTime + at + dur + 0.05);
  }

  function sweep(from, to, dur) {
    const audio = ensure();
    if (audio === null) return;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(from, audio.currentTime);
    osc.frequency.exponentialRampToValueAtTime(to, audio.currentTime + dur);
    amp.gain.setValueAtTime(0.0001, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + 0.05);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(audio.currentTime);
    osc.stop(audio.currentTime + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    plant() { tone(420, 0, 0.12, 'triangle', 0.15); },
    water() { sweep(900, 300, 0.35); },
    harvest() { tone(523, 0, 0.12, 'triangle', 0.15); tone(659, 0.09, 0.12, 'triangle', 0.15); tone(784, 0.18, 0.2, 'triangle', 0.15); },
    sell() { tone(880, 0, 0.08, 'square', 0.08); tone(1174, 0.07, 0.14, 'square', 0.08); },
    day() { tone(392, 0, 0.15, 'sine', 0.12); tone(523, 0.14, 0.25, 'sine', 0.12); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.12, 0.25, 'triangle', 0.15)); },
  };
}
