// All sounds are synthesised, so there are no audio files to load.
let ctx, master, music, noiseBuf; const loops = {}; export const sound = { fx: true, music: true };
export function start() {
  if (ctx) { ctx.resume?.(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { ctx = new A(); } catch { return; }
  master = ctx.createGain(); master.gain.value = .5; master.connect(ctx.destination); music = ctx.createGain(); music.gain.value = sound.music ? .16 : 0; music.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  let step = 0, next = ctx.currentTime + .1; const tune = [0, 4, 7, 9, 7, 4, 2, 4, 5, 9, 12, 9, 7, 5, 4, 2, 0, 4, 7, 12, 11, 7, 9, 7, 5, 4, 2, 5, 4, 2, 0, null], bass = [0, 0, 5, 5, 0, 9, 5, 7];
  setInterval(() => { if (!sound.music || document.hidden) { next = ctx.currentTime + .1; return; } while (next < ctx.currentTime + .4) { const n = tune[step % 32]; if (n !== null && (step % 4 !== 3 || step % 3)) note(392 * 2 ** (n / 12), next, .32, .5, 'triangle', music); if (step % 4 === 0) note(98 * 2 ** (bass[(step >> 2) % 8] / 12), next, .5, .7, 'sine', music); step++; next += .235; } }, 120);
}
function note(f, t, len, v, type = 'sine', out = master, to) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); }
function puff(t, len, v, freq, q = 1, type = 'bandpass') { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + len); }
export function play(id, x = 0) {
  if (!ctx || !sound.fx) return; const t = ctx.currentTime;
  if (id === 'tap') note(620, t, .07, .25, 'triangle'); if (id === 'pop') note(420 + Math.random() * 200, t, .09, .35, 'sine', master, 900); if (id === 'snip') { puff(t, .05, .6, 4200, 3); puff(t + .06, .05, .5, 5200, 3); } if (id === 'miss') { note(260, t, .16, .3, 'triangle', master, 170); }
  if (id === 'step') [0, 4, 7, 12].forEach((n, i) => note(523 * 2 ** (n / 12), t + i * .07, .22, .3, 'triangle')); if (id === 'coin') [988, 1319].forEach((f, i) => note(f, t + i * .07, .2, .2, 'square')); if (id === 'win') [0, 4, 7, 12, 16, 19].forEach((n, i) => note(523 * 2 ** (n / 12), t + i * .1, .4, .28, 'triangle')); if (id === 'shutter') { puff(t, .06, .7, 2600, .8); puff(t + .09, .07, .6, 1800, .8); }
  if (id === 'star') note(660 * 2 ** (x * 2 / 12), t, .3, .3, 'triangle'); if (id === 'build') [0, 1, 2].forEach(i => { puff(t + i * .11, .06, .6, 900, 2); note(330 * (1 + i * .25), t + i * .11, .1, .3, 'triangle'); });
  if (id === 'voice') { const b = [[230, 150], [420, 250], [520, 760], [820, 1100], [560, 900]][x] || [400, 300]; note(b[0], t, .13, .3, x === 2 ? 'triangle' : 'sawtooth', master, b[1]); if (x !== 2) note(b[0] * 1.1, t + .18, .13, .25, 'sawtooth', master, b[1]); }
}
const LOOP = { brush: [2600, 1.2, .1], soap: [1500, 2.5, .14], rinse: [3400, .5, .2], dry: [700, .7, .3], clip: [0, 0, .06], dye: [1900, 2, .08], tonic: [5200, .8, .12] };
export function loop(id, on) {
  if (!ctx) return; for (const k in loops) if (k !== id || !on || !sound.fx) { const L = loops[k]; L.g.gain.setTargetAtTime(0, ctx.currentTime, .05); setTimeout(() => { try { L.s.stop(); } catch { } }, 300); delete loops[k]; } if (!on || !sound.fx || loops[id] || !LOOP[id]) return;
  const [f, q, v] = LOOP[id], g = ctx.createGain(); g.gain.value = 0; let s; if (id === 'clip') { s = ctx.createOscillator(); s.type = 'sawtooth'; s.frequency.value = 118; const lp = ctx.createBiquadFilter(); lp.frequency.value = 1300; s.connect(lp).connect(g); } else { s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(g); }
  g.connect(master); g.gain.setTargetAtTime(v, ctx.currentTime, .06); s.start(); loops[id] = { s, g };
}
export function setMusic(on) { sound.music = on; if (music) music.gain.setTargetAtTime(on ? .16 : 0, ctx.currentTime, .1); }
