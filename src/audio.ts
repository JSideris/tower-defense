// Short synthesized cues. A shared compressor keeps overlapping volleys comfortable.
import type { Effect } from "./game";
let ctx: AudioContext | undefined;
let output: DynamicsCompressorNode;
let enabled = true;
const last = new Map<string, number>();
export function soundOn() {
  return enabled;
}
export function unlock() {
  if (!enabled || !window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    output = ctx.createDynamicsCompressor();
    output.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
}
export function toggleSound() {
  enabled = !enabled;
  if (enabled) {
    unlock();
    cue("build");
  } else if (ctx) void ctx.suspend();
}
type Cue = Effect["type"] | "build" | "start" | "won" | "lost" | "ready";
export function cue(type: Cue, kind?: Effect["kind"]) {
  if (!ctx || !enabled) return;
  const now = ctx.currentTime;
  if (now - (last.get(type) ?? -1) < 0.065) return;
  last.set(type, now);
  function note(
    hz: number,
    end: number,
    duration: number,
    volume: number,
    wave: OscillatorType = "sine",
    delay = 0,
  ) {
    const t = now + delay,
      o = ctx!.createOscillator(),
      g = ctx!.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(output);
    o.start(t);
    o.stop(t + duration);
  }
  const melody = (notes: number[], pace = 0.14) =>
    notes.forEach((n, i) => {
      note(n, n, 0.75, 0.12, "triangle", i * pace);
      note(n * 2, n * 2, 0.36, 0.032, "sine", i * pace);
    });
  switch (type) {
    case "shot":
      if (kind === "mortar") note(115, 29, 0.31, 0.16, "triangle");
      else if (kind === "mage") note(560, 120, 0.21, 0.055);
      else if (kind === "frost") note(990, 1530, 0.23, 0.037);
      else note(640, 90, 0.095, 0.046, "triangle");
      break;
    case "death":
      note(165, 43, 0.14, 0.076, "triangle");
      break;
    case "heal":
      note(330, 660, 0.36, 0.055);
      break;
    case "breach":
    case "leak":
      note(140, 39, 0.45, 0.14, "sawtooth");
      break;
    case "build":
      note(185, 62, 0.19, 0.19, "triangle");
      note(370, 165, 0.12, 0.08, "triangle", 0.074);
      break;
    case "start":
      melody([196, 294, 392]);
      break;
    case "reward":
      melody([988, 1318], 0.08);
      break;
    case "ready":
      melody([392, 494, 587]);
      break;
    case "won":
      melody([294, 392, 494, 587, 784, 988, 1175]);
      break;
    case "lost":
      melody([294, 262, 220, 196, 147], 0.28);
      break;
  }
}
