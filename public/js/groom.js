// One grooming job: the customer's request, what each tool does to the coat, and the score.
import { BREEDS, START_BREEDS, CUTS, LV, DYES, NAMES, STORIES, BIG_DAY, ACCESSORIES, REGIONS } from './data.js';
import { Pet, rng, SLOT } from './pets.js';

const pick = (r, a) => a[r() * a.length | 0];
export const openBreeds = level => [...START_BREEDS, ...Object.keys(BREEDS).filter(b => BREEDS[b].unlock <= level)];

export function makeTicket(S, level, avoid = [], fresh) {
  const seed = (Math.random() * 1e9) | 0, r = rng(seed), n = S.groomed; let pool = openBreeds(level).filter(b => !avoid.some(t => t.breed === b)); if (fresh) pool = [fresh]; if (n === 0 && !avoid.length) pool = ['corgi'];
  const breed = pick(r, pool), B = BREEDS[breed], names = NAMES.filter(x => !avoid.some(t => t.name === x)), steps = ['soap', 'rinse', 'dry']; const first = n === 0;
  if (first || r() < .75) steps.unshift('brush'); const has = p => !first && r() < p;
  const cut = B.clip && n > 0 && r() < .72 ? r() * CUTS.length | 0 : -1; if (cut >= 0) steps.push('clip'); if (n > 1 && has(.5)) steps.push('nails');
  let dye = null; if (n > 2 && has(.42) && steps.length < 6) { const g = breed === 'guinea' ? 1 : pick(r, [3, 3, 1]); dye = { g, c: r() * DYES.length | 0 }; steps.push('dye'); } steps.push('dress'); if (steps.length > 7) steps.shift();
  const own = ACCESSORIES.filter(a => S.acc.includes(a.id)), a = pick(r, own), wear = [[a.id, r() * DYES.length | 0]]; if (!first && r() < .4) { const o = own.filter(x => x.slot !== a.slot); if (o.length) wear.push([pick(r, o).id, r() * DYES.length | 0]); }
  const feel = ['brush', 'soap', 'dry', 'clip'].filter(s => steps.includes(s)), hate = first ? null : pick(r, feel), love = pick(r, feel.filter(s => s !== hate));
  return { seed, breed, coat: r() * B.coats.length | 0, name: pick(r, names), story: pick(r, STORIES), day: pick(r, BIG_DAY), steps, cut, dye, wear, hate, love, bg: r() * 5 | 0 };
}
/* what the finished pet should look like */
export function goalPet(t) {
  const p = new Pet(t.breed, t.coat, t.seed), b = p.base; for (let v = 0; v < b.n; v++) { if (t.cut >= 0) p.len[v] = LV[CUTS[t.cut].t[b.R[v]]]; if (t.dye && b.R[v] === t.dye.g && dyeable(p, v)) { p.dye[v] = 1; p.dyeC[v] = t.dye.c; } } if (t.dye) p.softenDye(); p.refresh(); p.normals(); for (const [id, c] of t.wear) p.wear(id, DYES[c].hex); return p;
}
export function dirtyPet(t) { const p = new Pet(t.breed, t.coat, t.seed); p.makeDirty(1); if (!t.steps.includes('brush')) { p.mess.fill(0); p.knots.forEach(k => k.hp = 0); p.refresh(); p.normals(); p.placeKnots(); } if (t.steps.includes('nails')) p.growNails(); return p; }
const dyeable = (p, v) => p.base.open[v] && p.base.F[v] > .012;

const RAD = { brush: .31, soap: .35, rinse: .44, dry: .46, clip: .27, dye: .27, tonic: .32 };
export class Job {
  constructor(t, pet, S) {
    this.t = t; this.pet = pet; this.p = {}; t.steps.forEach(s => this.p[s] = 0); this.done = new Set(); this.up = S.tools; this.mood = Math.min(80, 60 + S.decor.length * 2); this.treats = 3 + (S.tools.treats || 0); this.stress = 0; this.guard = 0; this.dyeC = t.dye ? 0 : 0; this.miss = 0; this.over = 0; this.ev = [];
    const b = pet.base; this.wasWet = new Uint8Array(b.n); this.total = 0; for (let v = 0; v < b.n; v++) this.total += b.W[v]; this.tick = 0; this.target = t.cut >= 0 ? CUTS[t.cut].t.map(i => LV[i]) : null; this.nailT = 0; this.nailOK = true; this.measure();
  }
  lvl(id) { return this.up[id] || 0; }
  radius(tool) { return RAD[tool] * (1 + .13 * this.lvl(tool === 'tonic' ? 'clip' : tool)); }
  /* a, b: stroke ends in the pet's own space */
  stroke(tool, a, b, moved, dt) {
    const P = this.pet, B = P.base, pos = P.geo.attributes.position.array, R = this.radius(tool), R2 = R * R, pw = 1 + .22 * this.lvl(tool === 'tonic' ? 'clip' : tool), hit = [], abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, L2 = abx * abx + aby * aby + abz * abz || 1e-9; let work = 0, last = -1;
    for (let v = 0; v < B.n; v++) {
      const o = v * 3, x = pos[o] - a.x, y = pos[o + 1] - a.y, z = pos[o + 2] - a.z; let h = (x * abx + y * aby + z * abz) / L2; h = h < 0 ? 0 : h > 1 ? 1 : h; const dx = x - abx * h, dy = y - aby * h, dz = z - abz * h, d2 = dx * dx + dy * dy + dz * dz; if (d2 > R2) continue;
      const f = Math.min(1, (1 - d2 / R2) * 2.2); let ch = 0;
      if (tool === 'brush') { if (P.mess[v] > 0) { P.mess[v] = Math.max(0, P.mess[v] - moved * 4.4 * f * pw); ch = 1; } }
      else if (tool === 'soap') { if (P.foam[v] < 1) { P.foam[v] = Math.min(1, P.foam[v] + moved * 3.1 * f * pw); P.soaped[v] = Math.max(P.soaped[v], P.foam[v]); ch = 1; } if (P.dirt[v] > .22) { P.dirt[v] = Math.max(.22, P.dirt[v] - moved * 2.4 * f * pw); ch = 1; } }
      else if (tool === 'rinse') { if (P.foam[v] > 0 || P.wet[v] < 1 || P.dirt[v] > 0 && P.soaped[v] > .3) { P.foam[v] = Math.max(0, P.foam[v] - dt * 5 * f * pw); P.wet[v] = Math.min(1, P.wet[v] + dt * 6 * f); this.wasWet[v] = 1; if (P.soaped[v] > .3) P.dirt[v] = Math.max(0, P.dirt[v] - dt * 5 * f); ch = 1; } }
      else if (tool === 'dry') { if (P.wet[v] > 0) { P.wet[v] = Math.max(0, P.wet[v] - dt * 2.9 * f * pw); ch = 1; } }
      else if (tool === 'clip') { const g = LV[this.guard]; if (P.wet[v] < .4 && B.F[v] > .015 && P.len[v] > g) { P.len[v] = Math.max(g, P.len[v] - dt * 5.5 * f * pw * (this.target && this.target[B.R[v]] > g + .1 && P.len[v] <= this.target[B.R[v]] + .05 ? .22 : 1)); ch = 1; } }
      else if (tool === 'tonic') { if (P.len[v] < 1 && B.F[v] > .015) { P.len[v] = Math.min(1, P.len[v] + dt * 2 * f * pw); ch = 1; } }
      else if (tool === 'dye' && dyeable(P, v)) { if (this.dyeC < 0) { if (P.dye[v] > 0) { P.dye[v] = Math.max(0, P.dye[v] - dt * 5 * f); ch = 1; } } else if (P.dyeC[v] !== this.dyeC) { if (f > .3) { P.dyeC[v] = this.dyeC; P.dye[v] = .3; ch = 1; } } else if (P.dye[v] < 1) { P.dye[v] = Math.min(1, P.dye[v] + dt * 7 * f); ch = 1; } }
      if (ch) { hit.push(v); work++; if (d2 < R2 * .4) last = v; }
    }
    if (tool === 'brush' && P.knots) for (const k of P.knots) if (k.hp > 0) { const o = k.v * 3, d = Math.hypot(pos[o] - b.x, pos[o + 1] - b.y, pos[o + 2] - b.z); if (d < R + .06) { k.hp -= moved * .85 * pw; work++; if (k.hp <= 0) { k.hp = 0; this.ev.push(['knot', k.v]); } this.knotDirty = true; } }
    if (hit.length) { P.refresh(hit); this.coat = true; } if (tool === 'soap' || tool === 'rinse') this.foamDirty = true; return { work, v: last };
  }
  /* refresh the slower things a few times a second */
  frame(dt, tool, using) {
    const P = this.pet; this.tick += dt; this.nailT += dt;
    if (using && tool === this.t.hate) { this.stress += dt * .2; if (this.stress >= 1) { this.stress = .35; this.mood = Math.max(0, this.mood - 12); this.ev.push(['upset']); } } else this.stress = Math.max(0, this.stress - dt * .45);
    if (using && tool === this.t.love) this.mood = Math.min(100, this.mood + dt * 1.6);
    if (this.coat && (this.nrm = !this.nrm)) { P.normals(); this.coat = false; } if (this.foamDirty) { P.placeFoam(); this.foamDirty = false; } if (this.knotDirty) { P.placeKnots(); this.knotDirty = false; }
    if (this.tick > .14) { this.tick = 0; this.measure(tool); }
  }
  measure(tool) {
    const P = this.pet, B = P.base, W = B.W, T = this.total; let br = 0, so = 0, ri = 0, dr = 0, cn = 0, cd = 0, ov = 0, all = 0, dn = 0, dd = 0; const tg = this.target, D = this.t.dye;
    for (let v = 0; v < B.n; v++) { const w = W[v]; if (!w) continue; if (P.mess[v] < .15) br++; if (P.soaped[v] > .45) { so++; if (P.foam[v] < .12) ri++; } if (this.wasWet[v] && P.wet[v] < .18) dr++; if (tg && !B.edge[v] && B.F[v] > .03) { const g = tg[B.R[v]], f = B.F[v]; all += f; if (g < 1) { cn += f; if (P.len[v] <= g + .08) cd += f; } if (P.len[v] < g - .16) ov += f; } if (D && B.R[v] === D.g && !B.edge[v] && dyeable(P, v)) { dn++; if (P.dyeC[v] === D.c && P.dye[v] > .5) dd++; } }
    const p = this.p, set = (k, x) => { if (k in p) p[k] = this.done.has(k) && k !== 'clip' ? 1 : Math.min(1, x); }; const kn = P.knots ? P.knots.reduce((s, k) => s + 1 - k.hp, 0) / (P.knots.length || 1) : 1;
    set('brush', br / T * .6 + kn * .4); set('soap', so / T); set('rinse', ri / T); set('dry', dr / T); this.over = all ? ov / all : 0; set('clip', cn ? cd / cn : 0); set('dye', dn ? dd / dn : 0); set('nails', P.nails.filter(n => n.cut).length / 6);
    if ('dress' in p) { let m = 0; for (const [id, c] of this.t.wear) { const o = P.outfit[SLOT[id]]; if (o?.id === id) m += .6 + (o.color === DYES[c].hex ? .4 : 0); } p.dress = m / this.t.wear.length; }
    this.hints(tool);
    const need = { brush: .93, soap: .92, rinse: .93, dry: .92, clip: .9, dye: .88, nails: 1, dress: .99 };
    for (const s of this.t.steps) if (!this.done.has(s) && p[s] >= need[s] && (s !== 'rinse' || this.done.has('soap')) && (s !== 'dry' || this.done.has('rinse')) && (s !== 'clip' || this.over < .12)) { this.complete(s); this.done.add(s); p[s] = 1; this.mood = Math.min(100, this.mood + 5); this.ev.push(['step', s]); }
  }
  complete(s) {        // tidy the last few hard-to-reach spots
    const P = this.pet, B = P.base; for (let v = 0; v < B.n; v++) { if (s === 'brush') P.mess[v] = 0; if (s === 'soap') { P.foam[v] = 1; P.soaped[v] = 1; P.dirt[v] = Math.min(P.dirt[v], .2); } if (s === 'rinse') { P.foam[v] = 0; P.dirt[v] = 0; P.wet[v] = 1; this.wasWet[v] = 1; } if (s === 'dry') P.wet[v] = 0; if (s === 'clip') { const g = this.target[B.R[v]]; if (P.len[v] > g || B.edge[v]) P.len[v] = g; } if (s === 'dye' && B.R[v] === this.t.dye.g && dyeable(P, v)) { P.dye[v] = 1; P.dyeC[v] = this.t.dye.c; } }
    if (s === 'dye') P.softenDye();
    if (s === 'brush' && P.knots) { P.knots.forEach(k => k.hp = 0); P.placeKnots(); } P.refresh(); P.normals(); if (s === 'soap' || s === 'rinse') P.placeFoam(); if (s === 'clip' || s === 'dry') P.refit();
  }
  hints(tool) {
    const P = this.pet, B = P.base, p = this.p; let fn = null; const tg = this.target;
    if ((tool === 'clip' || tool === 'tonic') && tg && !this.done.has('clip')) fn = (v, N, o) => { const g = tg[B.R[v]], f = B.F[v] > .03, l = P.len[v], more = f && g < 1 && l > g + .08; N[o] = more && g < .4 ? 1 : 0; N[o + 1] = more && g > .4 ? 1 : 0; N[o + 2] = f && !B.edge[v] && l < g - .16 ? 1 : 0; };
    else if (tool === 'dye' && this.t.dye && !this.done.has('dye')) { const D = this.t.dye; fn = (v, N, o) => { N[o] = B.R[v] === D.g && dyeable(P, v) && !(P.dyeC[v] === D.c && P.dye[v] > .5) ? 1 : 0; N[o + 1] = N[o + 2] = 0; }; }
    else if (tool in p && p[tool] > .6 && !this.done.has(tool)) { const t = { brush: v => P.mess[v] > .15, soap: v => P.soaped[v] < .45, rinse: v => P.soaped[v] > .45 && P.foam[v] > .12, dry: v => P.wet[v] > .18 }[tool]; if (t) fn = (v, N, o) => { N[o + 1] = t(v) ? 1 : 0; N[o] = N[o + 2] = 0; }; }
    if (fn) { P.setNeed(fn); this.hinting = true; } else if (this.hinting) { P.setNeed(null); this.hinting = false; } P.u.uHint.value = fn ? 1 : 0;
  }
  nailPhase() { const calm = 1.7 + .5 * this.lvl('nails'), c = calm + 1.25, x = this.nailT % c; return x < calm ? { ok: true, k: x / calm } : { ok: false, k: (x - calm) / 1.25 }; }
  cutNail(n) { if (n.cut || !n.long) return null; if (this.nailPhase().ok) { n.cut = true; n.m.scale.y = .38; return true; } this.miss++; this.mood = Math.max(0, this.mood - 7); return false; }
  treat() { if (!this.treats) return false; this.treats--; this.mood = Math.min(100, this.mood + 13); this.stress = 0; return true; }
  score() {
    const p = this.p, rows = [], cl = ['brush', 'soap', 'rinse', 'dry'].filter(s => s in p); rows.push(['Clean coat', cl.reduce((a, s) => a + p[s], 0) / cl.length, .36]);
    if ('clip' in p) rows.push(['Haircut', Math.max(0, p.clip - this.over * 1.4), .25]); if ('nails' in p) rows.push(['Nails', Math.max(0, p.nails - this.miss * .12), .12]); const st = ['dye', 'dress'].filter(s => s in p); rows.push([st.length > 1 ? 'Color and outfit' : 'Outfit', st.reduce((a, s) => a + p[s], 0) / st.length, .18]); rows.push(['Mood', this.mood / 100, .16]);
    const w = rows.reduce((a, r) => a + r[2], 0), x = rows.reduce((a, r) => a + r[1] * r[2], 0) / w, stars = x > .925 ? 5 : x > .8 ? 4 : x > .6 ? 3 : x > .35 ? 2 : 1, coins = Math.round((14 + this.t.steps.length * 7) * (.35 + .65 * x)), tip = stars === 5 ? 12 : stars === 4 ? 5 : 0; return { rows, x, stars, coins, tip };
  }
}
export const regionName = i => ['body', 'head', 'legs', 'tail'][i];
