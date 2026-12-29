/** A quiet, warm pad. Built on first use, because browsers only allow audio after a click. */
let ctx: AudioContext | null = null;
let gain: GainNode | null = null;
let on = false;

export function toggleSound(): boolean {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      gain = ctx.createGain();
      gain.gain.value = 0;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 460;
      const sway = ctx.createOscillator();
      const depth = ctx.createGain();
      sway.frequency.value = 0.07;
      depth.gain.value = 170;
      sway.connect(depth).connect(low.frequency);
      sway.start();
      gain.connect(low).connect(ctx.destination);
      // Fmaj9, each voice slightly detuned against itself
      [174.61, 220, 261.63, 329.63, 392].forEach((f) =>
        [-3, 3].forEach((cents) => {
          const o = ctx!.createOscillator();
          o.type = 'triangle';
          o.frequency.value = f;
          o.detune.value = cents;
          o.connect(gain!);
          o.start();
        })
      );
    }
    void ctx.resume();
    on = !on;
    gain!.gain.setTargetAtTime(on ? 0.018 : 0, ctx.currentTime, on ? 0.8 : 0.25);
  } catch {
    on = false;
  }
  return on;
}
