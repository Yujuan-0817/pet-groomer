// Builds soft cartoon pets as one smooth mesh whose coat can be cut, washed, dyed and dried.
import * as THREE from 'three';
import { BREEDS, DYES } from './data.js';

export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- noise ---------- */
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function vnoise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const L = (a, b, c) => hash(i + a, j + b, k + c);
  return lerp(lerp(lerp(L(0, 0, 0), L(1, 0, 0), u), lerp(L(0, 1, 0), L(1, 1, 0), u), v), lerp(lerp(L(0, 0, 1), L(1, 0, 1), u), lerp(L(0, 1, 1), L(1, 1, 1), u), v), w);
}
function tuftNoise(x, y, z) {           // rounded clumps: 1 at a clump's middle, 0 in the creases
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
    const X = i + a, Y = j + b, Z = k + c;
    const dx = X + hash(X, Y, Z) - x, dy = Y + hash(X + 57, Y, Z) - y, dz = Z + hash(X, Y + 91, Z) - z, d = dx * dx + dy * dy + dz * dz;
    if (d < m) m = d;
  }
  return Math.sqrt(clamp(1 - m * 1.15));
}

/* ---------- signed distance shapes ---------- */
function ell(p, r, x, y, z) {
  const dx = (x - p[0]) / r[0], dy = (y - p[1]) / r[1], dz = (z - p[2]) / r[2];
  const k0 = Math.sqrt(dx * dx + dy * dy + dz * dz), a = dx / r[0], b = dy / r[1], c = dz / r[2], k1 = Math.sqrt(a * a + b * b + c * c);
  return k1 < 1e-5 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
}
function dist(q, x, y, z) {
  if (q.t === 0) return ell(q.p, q.r, x, y, z);
  const { a, b, ra, rb, sq } = q, px = x - a[0], py = y - a[1], pz = (z - a[2]) / sq, bx = b[0] - a[0], by = b[1] - a[1], bz = (b[2] - a[2]) / sq;
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)), dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
  return (Math.sqrt(dx * dx + dy * dy + dz * dz) - lerp(ra, rb, h)) * sq;
}
function field(prims, x, y, z) {
  let d = 9;
  for (const q of prims) {
    const e = dist(q, x, y, z), k = q.k || .12, h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * .25;
  }
  return d;
}
const flip = p => [-p[0], p[1], p[2]];
const expand = list => list.flatMap(q => !q.m ? [q] : [q, q.t === 1 ? { ...q, a: flip(q.a), b: flip(q.b) } : { ...q, p: flip(q.p) }]);

/* ---------- mesh a breed once, then share it ---------- */
const cache = new Map();
export function baseFor(id) {
  if (cache.has(id)) return cache.get(id);
  const B = BREEDS[id], prims = expand(B.prims), paint = expand(B.paint), S = .042;
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const q of prims) for (const [p, r] of q.t ? [[q.a, [q.ra, q.ra, q.ra]], [q.b, [q.rb, q.rb, q.rb]]] : [[q.p, q.r]])
    for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a] - r[a] - .14); hi[a] = Math.max(hi[a], p[a] + r[a] + .14); }
  const N = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / S) + 1), [nx, ny, nz] = N, sx = 1, sy = nx, sz = nx * ny;
  const g = new Float32Array(nx * ny * nz);
  for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[n++] = field(prims, lo[0] + i * S, lo[1] + j * S, lo[2] + k * S);
  const look = (x, y, z) => {
    const i = Math.round((x - lo[0]) / S), j = Math.round((y - lo[1]) / S), k = Math.round((z - lo[2]) / S);
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 1 : g[i + j * sy + k * sz];
  };
  // surface nets
  const vid = new Int32Array(g.length).fill(-1), P = [], idx = [], co = [0, 1, sy, 1 + sy, sz, 1 + sz, sy + sz, 1 + sy + sz];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = i + j * sy + k * sz; let m = 0;
    for (let e = 0; e < 8; e++) if (g[c + co[e]] < 0) m |= 1 << e;
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, n = 0;
    for (let e = 0; e < 8; e++) for (let a = 1; a < 8; a <<= 1) if (!(e & a)) {
      const f = e | a, u = g[c + co[e]], v = g[c + co[f]]; if ((u < 0) === (v < 0)) continue;
      const t = u / (u - v);
      X += (e & 1) + (a === 1 ? t : 0); Y += (e >> 1 & 1) + (a === 2 ? t : 0); Z += (e >> 2 & 1) + (a === 4 ? t : 0); n++;
    }
    vid[c] = P.length / 3; P.push(lo[0] + (i + X / n) * S, lo[1] + (j + Y / n) * S, lo[2] + (k + Z / n) * S);
  }
  const st = [sx, sy, sz];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const c = i + j * sy + k * sz, inside = g[c] < 0;
    for (let a = 0; a < 3; a++) {
      if (inside === (g[c + st[a]] < 0)) continue;
      const b = st[(a + 1) % 3], d = st[(a + 2) % 3], q = [vid[c - b - d], vid[c - d], vid[c], vid[c - b]];
      if (inside) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const n = P.length / 3, keys = Object.keys(B.coats[0]), K = keys.length;
  const base = { id, B, n, P: new Float32Array(P), D: new Float32Array(n * 3), idx: new Uint32Array(idx), F: new Float32Array(n), R: new Uint8Array(n), W: new Float32Array(n), edge: new Uint8Array(n), head: new Float32Array(n), tail: new Float32Array(n), T: new Float32Array(n), M: new Float32Array(n), open: new Uint8Array(n), mix: new Float32Array(n * K), keys, prims, look };
  const eps = .02, dirs = [];
  for (let e = 0; e < 3; e++) for (let a = 0; a < 8; a++) { const t = a / 8 * 6.283 + e, c = [.2, .5, .85][e]; dirs.push([Math.cos(t) * Math.cos(c), Math.sin(c), Math.sin(t) * Math.cos(c)]); }
  const eyeP = [B.eye[0], B.eye[1]];
  const D = new Float32Array(prims.length);
  let tailZ = 0; for (const q of prims) if (q.tl) tailZ = Math.min(tailZ, (q.p || q.a)[2]);
  base.tailPivot = tailZ + .15;
  for (let v = 0; v < n; v++) {
    let x = base.P[v * 3], y = base.P[v * 3 + 1], z = base.P[v * 3 + 2], gx, gy, gz;
    for (let it = 0; it < 2; it++) {
      gx = field(prims, x + eps, y, z) - field(prims, x - eps, y, z); gy = field(prims, x, y + eps, z) - field(prims, x, y - eps, z); gz = field(prims, x, y, z + eps) - field(prims, x, y, z - eps);
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (!it) { const d = clamp(field(prims, x, y, z), -.04, .04); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    base.P.set([x, y, z], v * 3);
    let dm = 9; for (let q = 0; q < prims.length; q++) { D[q] = dist(prims[q], x, y, z); if (D[q] < dm) dm = D[q]; }
    let fur = 0, fs = 0, hw = 0, tw = 0, cs = 0; const rd = [9, 9, 9, 9];
    for (let q = 0; q < prims.length; q++) {
      const pr = prims[q], w = Math.exp(-(D[q] - dm) / .045), cw = Math.exp(-(D[q] - dm) / .018), hw1 = Math.exp(-(D[q] - dm) / .08);
      fur += pr.f * w; fs += w; if (pr.h) hw += hw1; else if (pr.tl) tw += hw1; else cs += hw1;
      base.mix[v * K + keys.indexOf(pr.c)] += cw; if (D[q] < rd[pr.g]) rd[pr.g] = D[q];
    }
    const hs = hw + tw + cs; base.head[v] = sstep(.1, .9, hw / hs); base.tail[v] = tw / hs * clamp((base.tailPivot + .1 - z) / .45);
    let r = 0; for (let a = 1; a < 4; a++) if (rd[a] < rd[r]) r = a; base.R[v] = r;
    const r2 = Math.min(...rd.filter((_, a) => a !== r)); base.edge[v] = r2 - rd[r] < .13 ? 1 : 0;
    fur /= fs; let cw = 0; for (let a = 0; a < K; a++) cw += base.mix[v * K + a]; for (let a = 0; a < K; a++) base.mix[v * K + a] /= cw;
    const tint = (key, t) => { const o = v * K, c = keys.indexOf(key); for (let a = 0; a < K; a++) base.mix[o + a] *= 1 - t; base.mix[o + c] += t; };
    if (B.stripes && r !== 1 && y > .45) tint('stripe', sstep(.25, .55, Math.sin(z * 15 + Math.abs(x) * 5 + (r === 3 ? y * 12 : 0))) * sstep(.45, .75, y) * .9);
    if (B.stripes && r === 1 && gy > .35 && z < 1.1 && y < 1.98) tint('stripe', sstep(.3, .6, Math.cos(x * 21)) * sstep(.35, .7, gy) * .9);
    for (const m of paint) {
      if (m.front && gz < .15) continue; if (m.only && (r === 2 || base.mix[v * K + keys.indexOf('ear')] > .5)) continue;
      const u = Math.hypot((x - m.p[0]) / m.r[0], (y - m.p[1]) / m.r[1], (z - m.p[2]) / m.r[2]); if (u < 1.12) tint(m.c, sstep(1.1, .92, u));
    }
    if (r === 1 && gz > 0) {                       // keep the face readable
      const e = Math.hypot(Math.abs(x) - eyeP[0], y - eyeP[1]); fur *= sstep(.08, B.fringe ? .24 : .3, e);
      fur *= sstep(.05, .28, Math.hypot(x, y - B.nose[1] + .05));
    }
    fur *= clamp(look(x + gx * fur * 1.5, y + gy * fur * 1.5, z + gz * fur * 1.5) / (fur * 1.5 + 1e-4), .25, 1);
    if (y < .12) fur *= .2;
    base.F[v] = fur;
    const droop = clamp(fur * 2.4, 0, .7), dy = gy - droop, dl = Math.hypot(gx, dy, gz) || 1; base.D.set([gx / dl, dy / dl, gz / dl], v * 3);
    const tf = B.tuft; base.T[v] = tuftNoise(x * tf + 9, y * tf + 5, z * tf + 7);
    base.M[v] = vnoise(x * 11 + 3, y * 11, z * 11) * .7 + vnoise(x * 5, y * 5 + 9, z * 5) * .5;
    let seen = 0;
    if (gy > -.55 && y > .05) for (const d of dirs) {
      if (gx * d[0] + gy * d[1] + gz * d[2] < .25) continue; let ok = 1;
      for (let t = .12; t < 1.1; t += .09) if (look(x + gx * .03 + d[0] * t, y + gy * .03 + d[1] * t, z + gz * .03 + d[2] * t) < .01) { ok = 0; break; }
      if (ok) { seen = 1; break; }
    }
    base.W[v] = seen;
    base.open[v] = r === 1 && gz > 0 && (Math.hypot(Math.abs(x) - eyeP[0], y - eyeP[1]) < .24 || Math.hypot(x, y - B.nose[1] + .04) < .24) ? 0 : 1;
  }
  // spread-out sample points: foam bubbles sit on these, and album photos are stored on them
  const rand = rng(7), order = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = rand() * (i + 1) | 0;[order[i], order[j]] = [order[j], order[i]]; }
  const smp = []; for (const v of order) {
    const x = base.P[v * 3], y = base.P[v * 3 + 1], z = base.P[v * 3 + 2]; if (y < .04) continue; let ok = 1;
    for (const s of smp) { const a = base.P[s * 3] - x, b = base.P[s * 3 + 1] - y, c = base.P[s * 3 + 2] - z; if (a * a + b * b + c * c < .021) { ok = 0; break; } } if (ok) smp.push(v);
  }
  base.smp = smp; base.near = new Uint16Array(n);
  for (let v = 0; v < n; v++) {
    let m = 9, b = 0; const x = base.P[v * 3], y = base.P[v * 3 + 1], z = base.P[v * 3 + 2];
    for (let s = 0; s < smp.length; s++) { const o = smp[s] * 3, a = base.P[o] - x, c = base.P[o + 1] - y, d = base.P[o + 2] - z, q = a * a + c * c + d * d + (base.R[smp[s]] !== base.R[v] ? .05 : 0); if (q < m) { m = q; b = s; } } base.near[v] = b;
  }
  cache.set(id, base); return base;
}

/* ---------- shader: head turns, tail wag, breathing, wet shine, hint colours ---------- */
const BEND = `
uniform mat4 uHead; uniform float uTail, uTailZ, uBreath;
vec3 bend(vec3 p, float h, float t){
  p.xz *= 1. + uBreath * smoothstep(.2,.8,p.y) * (1.-h);
  float a = uTail*t; vec2 q = vec2(p.x, p.z-uTailZ); q = mat2(cos(a), sin(a), -sin(a), cos(a))*q; p.x=q.x; p.z=q.y+uTailZ;
  return mix(p, (uHead*vec4(p,1.)).xyz, h);
}
`;
function furMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute float aHead,aTail,aWet; attribute vec3 aNeed; varying float vWet; varying vec3 vNeed, vP;' + BEND + s.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, mat3(uHead)*objectNormal, aHead));')
      .replace('#include <begin_vertex>', 'vec3 transformed = bend(position, aHead, aTail); vWet=aWet; vNeed=aNeed; vP=position;');
    s.fragmentShader = 'uniform float uTime,uHint; varying float vWet; varying vec3 vNeed, vP;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= 1. - .3*vWet;
        float pu = uHint*(.62+.22*sin(uTime*4.5)); float st = smoothstep(.35,.5,abs(fract((vP.x*.6+vP.y+vP.z*.6)*4.5)-.5)*2.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05,.36,.95), pu*smoothstep(.3,.7,vNeed.x)*st);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.62,.02), pu*smoothstep(.3,.7,vNeed.y)*.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95,.12,.2), pu*smoothstep(.3,.7,vNeed.z)*.8);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor,.22,vWet*.85);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rim = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); totalEmissiveRadiance += diffuseColor.rgb*(rim*rim*rim)*.38*(1.-vWet*.6);');
  };
  m.customProgramCacheKey = () => 'fur'; return m;
}
function depthMaterial(u) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'attribute float aHead,aTail;' + BEND + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = bend(position, aHead, aTail);'); };
  m.customProgramCacheKey = () => 'furdepth'; return m;
}
function followMaterial(u, o) {          // foam and knots ride on the coat
  const m = new THREE.MeshStandardMaterial(o);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec2 iB;' + BEND + s.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed,1.); mvPosition = instanceMatrix*mvPosition; mvPosition.xyz = bend(mvPosition.xyz, iB.x, iB.y); mvPosition = modelViewMatrix*mvPosition; gl_Position = projectionMatrix*mvPosition;`);
  };
  m.customProgramCacheKey = () => 'follow'; return m;
}

const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const MUD = lin('#7a5238'), FOAM = lin('#ffffff'), DYE = DYES.map(d => lin(d.hex));
const smooth = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .35, ...o });
const DARK = smooth('#2c1d38', { roughness: .18 }), GLINT = new THREE.MeshBasicMaterial({ color: '#ffffff' }), PINK = smooth('#ff8f9c', { roughness: .4 });
const SPH = new THREE.SphereGeometry(1, 20, 14), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), ZAX = new THREE.Vector3(0, 0, 1), YAX = new THREE.Vector3(0, 1, 0);

export class Pet {
  constructor(id, coat = 0, seed = 1) {
    const b = this.base = baseFor(id), n = b.n; this.id = id; this.B = b.B; this.coat = coat % b.B.coats.length; this.seed = seed;
    const pal = b.keys.map(k => lin(b.B.coats[this.coat][k])), K = b.keys.length;
    this.C = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) for (let a = 0; a < K; a++) { const w = b.mix[v * K + a]; if (w) for (let c = 0; c < 3; c++) this.C[v * 3 + c] += w * pal[a][c]; }
    for (const k of ['len', 'wet', 'dirt', 'foam', 'mess', 'dye', 'soaped']) this[k] = new Float32Array(n);
    this.dyeC = new Uint8Array(n).fill(255); this.len.fill(1);
    const g = this.geo = new THREE.BufferGeometry(), at = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s));
    at('position', new Float32Array(n * 3), 3); at('normal', new Float32Array(n * 3), 3); at('color', new Float32Array(n * 3), 3);
    at('aHead', b.head, 1); at('aTail', b.tail, 1); at('aWet', this.wet, 1); at('aNeed', new Float32Array(n * 3), 3);
    g.setIndex(new THREE.BufferAttribute(b.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 3.2); g.boundingBox = new THREE.Box3(new THREE.Vector3(-2, -.1, -2.4), new THREE.Vector3(2, 3, 2));
    this.u = { uHead: { value: new THREE.Matrix4() }, uTail: { value: 0 }, uTailZ: { value: b.tailPivot }, uBreath: { value: 0 }, uTime: { value: 0 }, uHint: { value: 0 } };
    this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.rig);
    this.mesh = new THREE.Mesh(g, furMaterial(this.u)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.customDepthMaterial = depthMaterial(this.u); this.mesh.frustumCulled = false; this.rig.add(this.mesh);
    this.face = new THREE.Group(); this.face.matrixAutoUpdate = false; this.rig.add(this.face);
    this.outfit = {}; this.happy = 0; this.look = { x: 0, y: 0, tx: 0, ty: 0 }; this.blink = 2; this.t = Math.random() * 9; this.excite = 0;
    this.refresh(); this.normals(); this.buildFace(); this.buildNails();
  }
  /* coat */
  refresh(list) {
    const b = this.base, P = b.P, D = b.D, pos = this.geo.attributes.position.array, col = this.geo.attributes.color.array, n = list ? list.length : b.n;
    for (let i = 0; i < n; i++) {
      const v = list ? list[i] : i, o = v * 3, me = this.mess[v], T = b.T[v], wet = this.wet[v];
      const L = b.F[v] * this.len[v] * (1 - .62 * wet) * lerp(.6 + .4 * T, .25 + .95 * b.M[v], me);
      pos[o] = P[o] + D[o] * L; pos[o + 1] = P[o + 1] + D[o + 1] * L; pos[o + 2] = P[o + 2] + D[o + 2] * L;
      const sh = 1 - (1 - T) * .26 * Math.min(1, b.F[v] * this.len[v] * 6) - me * .12 * b.M[v], di = this.dirt[v], dy = this.dye[v], fo = this.foam[v] * (b.open[v] ? .75 : .12), dc = DYE[this.dyeC[v]];
      for (let c = 0; c < 3; c++) { let k = this.C[o + c]; if (dc) k = lerp(k, dc[c] * (.72 + .28 * k), dy * .92); k = lerp(k * sh, MUD[c], di * .88); col[o + c] = lerp(k, FOAM[c], fo); }
    }
    const a = this.geo.attributes; a.position.needsUpdate = a.color.needsUpdate = a.aWet.needsUpdate = true;
  }
  normals() {
    const p = this.geo.attributes.position.array, N = this.geo.attributes.normal.array, I = this.base.idx; N.fill(0);
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
    }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    this.geo.attributes.normal.needsUpdate = true;
  }
  makeDirty(amount = 1) {
    const b = this.base, s = this.seed % 97, r = rng(this.seed);
    for (let v = 0; v < b.n; v++) {
      const x = b.P[v * 3] + s, y = b.P[v * 3 + 1], z = b.P[v * 3 + 2];
      const q = vnoise(x * 2.6, y * 2.6, z * 2.6) * .75 + vnoise(x * 7, y * 7, z * 7) * .3 + (.5 - y * .32);
      this.dirt[v] = sstep(.62, .8, q) * amount; this.mess[v] = b.F[v] > .02 ? amount : amount * .3;
    }
    // knots
    const cand = b.smp.filter(v => b.W[v] && b.F[v] > .03 && b.P[v * 3 + 1] > .3), pick = []; let guard = 0;
    while (pick.length < 10 && guard++ < 300 && cand.length) { const v = cand[r() * cand.length | 0], o = v * 3; if (pick.every(w => Math.hypot(b.P[o] - b.P[w * 3], b.P[o + 1] - b.P[w * 3 + 1], b.P[o + 2] - b.P[w * 3 + 2]) > .42)) pick.push(v); }
    this.knots = pick.map(v => ({ v, hp: 1, a: r() * 6 }));
    this.refresh(); this.normals(); this.placeKnots();
  }
  placeKnots() {
    if (!this.knots) return;
    if (!this.knotMesh) {
      const g = new THREE.SphereGeometry(1, 14, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { V1.fromBufferAttribute(p, i); const k = .72 + .5 * vnoise(V1.x * 3 + 9, V1.y * 3 + 9, V1.z * 3 + 9); p.setXYZ(i, V1.x * k, V1.y * k, V1.z * k); } g.computeVertexNormals();
      const m = this.knotMesh = new THREE.InstancedMesh(g, followMaterial(this.u, { roughness: 1 }), this.knots.length); m.frustumCulled = false; m.castShadow = true; this.rig.add(m); this.bendAttr(m, this.knots.map(k => k.v));
      this.knots.forEach((k, i) => m.setColorAt(i, new THREE.Color(this.C[k.v * 3] * .3 + .03, this.C[k.v * 3 + 1] * .24 + .015, this.C[k.v * 3 + 2] * .24 + .02)));
    }
    this.knots.forEach((k, i) => { const s = k.hp > 0 ? .06 + .07 * k.hp : 0; this.at(k.v, .02, V1); M4.compose(V1, Q.setFromAxisAngle(YAX, k.a + k.hp * 3), V2.set(s, s, s)); this.knotMesh.setMatrixAt(i, M4); }); this.knotMesh.instanceMatrix.needsUpdate = true;
  }
  bendAttr(m, vs) { const a = new Float32Array(vs.length * 2); vs.forEach((v, i) => { a[i * 2] = this.base.head[v]; a[i * 2 + 1] = this.base.tail[v]; }); m.geometry.setAttribute('iB', new THREE.InstancedBufferAttribute(a, 2)); }
  at(v, off, out) { const p = this.geo.attributes.position.array, D = this.base.D, o = v * 3; return out.set(p[o] + D[o] * off, p[o + 1] + D[o + 1] * off, p[o + 2] + D[o + 2] * off); }
  placeFoam() {
    const sm = this.base.smp;
    if (!this.foamMesh) {
      const m = this.foamMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), followMaterial(this.u, { color: '#ffffff', roughness: .35, emissive: '#dff1ff', emissiveIntensity: .22 }), sm.length); m.frustumCulled = false; m.receiveShadow = true; this.rig.add(m); this.bendAttr(m, sm);
    }
    let any = 0; for (let i = 0; i < sm.length; i++) {
      const v = sm[i], f = this.foam[v] * this.base.open[v], s = f > .06 ? f * (.085 + .075 * hash(i, 3, 1)) : 0; if (s) any = 1; this.at(v, s * .3, V1); M4.makeScale(s, s * .9, s); M4.setPosition(V1); this.foamMesh.setMatrixAt(i, M4);
    }
    this.foamMesh.visible = !!any; this.foamMesh.instanceMatrix.needsUpdate = true;
  }
  setNeed(fn) { const a = this.geo.attributes.aNeed, N = a.array; if (fn) for (let v = 0; v < this.base.n; v++) fn(v, N, v * 3); else N.fill(0); a.needsUpdate = true; }
  /* find the coat's surface from a point inside, looking outward */
  skin(o, d, fur = 1) {
    let t = 0; const x = () => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; for (let i = 0; i < 70; i++) { const s = field(this.base.prims, ...x()); if (s > -.004) break; t += Math.max(.006, -s * .7); }
    const p = x(); let m = 9, f = 0; const B = this.base; for (const v of B.smp) { const q = (B.P[v * 3] - p[0]) ** 2 + (B.P[v * 3 + 1] - p[1]) ** 2 + (B.P[v * 3 + 2] - p[2]) ** 2; if (q < m) { m = q; f = B.F[v] * this.len[v] * .9; } }
    t += f * fur; return new THREE.Vector3(...x());
  }
  outside(o, d) { let t = 0; for (let i = 0; i < 60; i++) { const s = field(this.base.prims, o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (s < .002) break; t += s * .8; } const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], e = .02, f = (a, b, c) => field(this.base.prims, p[0] + a, p[1] + b, p[2] + c); return { p: new THREE.Vector3(...p), n: new THREE.Vector3(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)).normalize() }; }
  /* face */
  buildFace() {
    const B = this.B, add = (geo, mat, p, s, n, par = this.face) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); m.scale.set(...s); if (n) m.quaternion.setFromUnitVectors(ZAX, n); par.add(m); return m; };
    const small = B.group === 'Small pet' ? .85 : 1; this.eyes = []; this.smiles = [];
    for (const s of [1, -1]) {
      const h = this.outside([B.eye[0] * s, B.eye[1], 2.4], [0, 0, -1]), n = h.n.clone().lerp(ZAX, .45).normalize(), g = new THREE.Group(); g.position.copy(h.p); g.quaternion.setFromUnitVectors(ZAX, n); this.face.add(g);
      add(SPH, DARK, new THREE.Vector3(0, 0, .005), [.098 * small, .122 * small, .05], null, g); add(SPH, GLINT, new THREE.Vector3(.032, .045, .046), [.032, .036, .014], null, g); add(SPH, GLINT, new THREE.Vector3(-.034, -.042, .044), [.016, .017, .008], null, g);
      const sm = new THREE.Mesh(new THREE.TorusGeometry(.085 * small, .02, 8, 16, Math.PI), DARK); sm.position.copy(h.p).addScaledVector(n, .025); sm.quaternion.copy(g.quaternion); sm.visible = false; this.face.add(sm);
      this.eyes.push(g); this.smiles.push(sm);
      const ck = this.outside([B.eye[0] * s * 1.5, B.eye[1] - .17, 2.4], [0, 0, -1]); if (ck.p.z > .3 && ck.n.z > .25) add(new THREE.CircleGeometry(.07, 20), new THREE.MeshBasicMaterial({ color: '#ff8f9c', transparent: true, opacity: .42, depthWrite: false }), ck.p.clone().addScaledVector(ck.n, .012 + this.near(ck.p)), [1, .7, 1], ck.n);
    }
    const [nx, ny, nr] = B.nose, noseMat = B.pink ? PINK : DARK;
    for (const s of nx ? [1, -1] : [1]) { const h = this.outside([nx * s, ny, 2.6], [0, 0, -1]); add(SPH, noseMat, h.p, [nr * 1.15, nr * .85, nr * .8], null); if (nr > .05) add(SPH, GLINT, h.p.clone().add(new THREE.Vector3(-.02, nr * .4, nr * .62)), [nr * .26, nr * .15, nr * .12]); }
    for (const s of [1, -1]) { const h = this.outside([.058 * s, ny - nr - .055, 2.6], [0, 0, -1]), m = new THREE.Mesh(new THREE.TorusGeometry(.058, .013, 6, 14, Math.PI), DARK); m.position.copy(h.p).addScaledVector(h.n, .006); m.quaternion.setFromUnitVectors(ZAX, h.n.lerp(ZAX, .5).normalize()); m.rotateZ(Math.PI); this.face.add(m); }
    { const h = this.outside([0, ny - nr - .13, 2.6], [0, 0, -1]); this.tongue = add(SPH, PINK, h.p, [.05, .06, .022], h.n); this.tongue.visible = false; }
    if (B.whiskers) for (const s of [1, -1]) for (const k of [0, 1]) { const h = this.outside([.2 * s, ny - .06 - k * .06, 2.6], [0, 0, -1]), m = new THREE.Mesh(new THREE.CapsuleGeometry(.008, .26, 3, 6), GLINT); m.position.copy(h.p).add(new THREE.Vector3(.13 * s, .01 - k * .02, .03)); m.rotation.set(0, 0, Math.PI / 2 + s * (.16 - k * .3)); this.face.add(m); }
    if (B.horns) for (const s of [1, -1]) {
      const gold = smooth('#ffe0a0', { roughness: .5 }), c = B.horns === 'curl' ? [[.27, 1.72, .56], [.46, 1.88, .5], [.62, 1.76, .52], [.58, 1.6, .6]] : [[.24, 1.9, .42], [.3, 2.08, .36], [.32, 2.24, .22]];
      const cv = new THREE.CatmullRomCurve3(c.map(p => new THREE.Vector3(p[0] * s, p[1], p[2]))), g = new THREE.TubeGeometry(cv, 18, .085, 10), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 11) / 18, a = cv.getPointAt(t), k = 1 - t * .82; p.setXYZ(i, a.x + (p.getX(i) - a.x) * k, a.y + (p.getY(i) - a.y) * k, a.z + (p.getZ(i) - a.z) * k); } g.computeVertexNormals(); const m = new THREE.Mesh(g, gold); m.castShadow = true; this.face.add(m);
      const e = cv.getPointAt(1); add(SPH, gold, e, [.02, .02, .02]);
    }
    if (B.wings) { this.wings = []; for (const s of [1, -1]) {
      const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.1, .5, .5, .75, .85, .62); sh.quadraticCurveTo(.72, .42, .74, .26); sh.quadraticCurveTo(.55, .28, .48, .06); sh.quadraticCurveTo(.3, .14, .22, -.08); sh.quadraticCurveTo(.08, -.08, 0, 0);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .03, bevelSize: .025, bevelThickness: .025, bevelSegments: 3 }), smooth(this.B.coats[this.coat].inner, { roughness: .6 })); m.castShadow = true; const g = new THREE.Group(); g.position.set(.34 * s, 1.14, -.18); m.scale.set(s, 1, 1); if (s < 0) m.material.side = THREE.DoubleSide; g.add(m); this.rig.add(g); this.wings.push(g); } }
  }
  near(p) { let m = 9, f = 0; const B = this.base; for (const v of B.smp) { const q = (B.P[v * 3] - p.x) ** 2 + (B.P[v * 3 + 1] - p.y) ** 2 + (B.P[v * 3 + 2] - p.z) ** 2; if (q < m) { m = q; f = B.F[v] * this.len[v]; } } return f; }
  buildNails() {
    const q = this.B.prims.filter(p => p.c === 'paw')[0], lx = q.p[0], z = q.p[2], rx = q.r[0], rz = q.r[2]; this.nails = [];
    const g = new THREE.ConeGeometry(.036, .2, 10); g.translate(0, .1, 0); const mat = smooth('#f4ead9', { roughness: .4 });
    for (const s of [1, -1]) for (const k of [-1, 0, 1]) { const m = new THREE.Mesh(g, mat); m.position.set(lx * s + k * rx * .52, .1, z + rz * (k ? .8 : .93)); m.rotation.set(Math.PI / 2 + .32, 0, -k * .22); m.scale.y = .38; this.rig.add(m); this.nails.push({ m, long: false }); }
  }
  growNails() { for (const n of this.nails) { n.long = true; n.m.scale.y = 1; } }
  /* life */
  update(dt, calm = 0) {
    this.t += dt; const t = this.t, u = this.u; u.uTime.value = t; u.uBreath.value = Math.sin(t * 2.1) * .012; this.excite = Math.max(0, this.excite - dt * .5); this.happy = Math.max(0, this.happy - dt);
    const wag = this.happy > 0 || this.excite > 0; u.uTail.value = Math.sin(t * (wag ? 13 : 3.2)) * (wag ? .5 : .16);
    const L = this.look; if (Math.random() < dt * .5) { L.tx = (Math.random() - .5) * (calm ? .14 : .7); L.ty = (Math.random() - .5) * (calm ? .06 : .24); } const k = 1 - Math.exp(-dt * 4); L.x += (L.tx - L.x) * k; L.y += (L.ty - L.y) * k;
    const np = this.B.neck, e = this._e ||= new THREE.Euler(); e.set(L.y, L.x, Math.sin(t * 1.3) * .015 + (this.happy > 0 ? Math.sin(t * 7) * .05 : 0)); const H = u.uHead.value; H.makeRotationFromEuler(e); V1.set(np[0], np[1], np[2]); V2.copy(V1).applyMatrix4(H); H.setPosition(V1.x - V2.x, V1.y - V2.y, V1.z - V2.z); this.face.matrix.copy(H); this.face.matrixWorldNeedsUpdate = true;
    this.blink -= dt; if (this.blink < -.12) this.blink = 1.5 + Math.random() * 3.5; const smile = this.happy > 0; this.eyes.forEach(g => { g.visible = !smile; g.scale.y = this.blink < 0 ? .12 : 1; }); this.smiles.forEach(m => m.visible = smile); this.tongue.visible = smile && this.B.group === 'Dog';
    this.rig.position.y = this.excite > 0 ? Math.abs(Math.sin(t * 9)) * .16 * this.excite : 0; if (this.wings) this.wings.forEach((g, i) => g.rotation.set(0, (i ? -1 : 1) * (.55 + Math.sin(t * (wag ? 14 : 2.4)) * (wag ? .3 : .08)), 0)); if (this.prop) this.prop.rotation.y += dt * (wag ? 16 : 5);
  }
  /* outfit */
  wear(id, color) {
    const slot = SLOT[id]; this.unwear(slot); const g = makeAccessory(this, id, color); (slot === 'neck' ? this.rig : this.face).add(g); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.outfit[slot] = { id, color, g };
  }
  unwear(slot) { const o = this.outfit[slot]; if (!o) return; o.g.removeFromParent(); o.g.traverse(m => m.geometry?.dispose()); delete this.outfit[slot]; if (slot === 'head') this.prop = null; }
  refit() { for (const s of Object.keys(this.outfit)) { const { id, color } = this.outfit[s]; this.wear(id, color); } }
  softenDye() {        // feather the hard edge of finished dye work
    const B = this.base, I = B.idx; for (let k = 0; k < 2; k++) { const s = new Float32Array(B.n), c = new Uint8Array(B.n), old = this.dyeC.slice(); for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]], m = this.dye[t[0]] + this.dye[t[1]] + this.dye[t[2]], from = t.find(v => old[v] < 9); for (const v of t) { s[v] += m; c[v] += 3; if (from !== undefined && this.dyeC[v] > 8) this.dyeC[v] = old[from]; } } for (let v = 0; v < B.n; v++) if (c[v]) this.dye[v] = s[v] / c[v]; }
  }
  /* compact record for the album */
  record() {
    const B = this.base; let s = ''; for (const v of B.smp) s += String.fromCharCode(48 + Math.round(this.len[v] * 9)) + (this.dye[v] > .4 && this.dyeC[v] < 9 ? this.dyeC[v] : '-');
    return { b: this.id, c: this.coat, s, o: Object.values(this.outfit).map(o => [o.id, o.color]) };
  }
  static from(r) {
    const p = new Pet(r.b, r.c), B = p.base;
    if (r.s && r.s.length === B.smp.length * 2) {
      for (let v = 0; v < B.n; v++) { const i = B.near[v] * 2, d = r.s[i + 1]; p.len[v] = (r.s.charCodeAt(i) - 48) / 9; if (d !== '-') { p.dyeC[v] = +d; p.dye[v] = 1; } }
      for (let k = 0; k < 3; k++) { const s = new Float32Array(B.n), c = new Float32Array(B.n), I = B.idx; for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], e = I[i + 2], m = p.len[a] + p.len[b] + p.len[e]; s[a] += m; s[b] += m; s[e] += m; c[a] += 3; c[b] += 3; c[e] += 3; } for (let v = 0; v < B.n; v++) if (c[v]) p.len[v] = s[v] / c[v]; }
      p.refresh(); p.normals();
    }
    for (const [id, c] of r.o || []) p.wear(id, c); return p;
  }
  dispose() { this.root.removeFromParent(); this.root.traverse(o => { if (o.isMesh && o.geometry !== SPH) o.geometry.dispose(); }); this.mesh.material.dispose(); }
}

/* ---------- accessories, fitted to each pet's own shape ---------- */
export const SLOT = { bow: 'head', party: 'head', daisy: 'head', propeller: 'head', crown: 'head', glasses: 'face', bandana: 'neck', collar: 'neck', cape: 'neck' };
const cloth = hex => new THREE.MeshStandardMaterial({ color: hex, roughness: .75, side: THREE.DoubleSide });
function ring(pet, off) {
  const [x, y, z, tilt] = pet.B.neck, out = [], c = Math.cos(tilt), s = Math.sin(tilt);
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, r = Math.cos(a), f = Math.sin(a), d = [r, -f * s * .62, f * c / Math.max(.6, Math.hypot(c, s * .62))], l = Math.hypot(...d), dd = d.map(q => q / l), p = pet.skin([x, y, z], dd); out.push(p.add(new THREE.Vector3(...dd).multiplyScalar(off))); }
  for (let k = 0; k < 5; k++) { const q = out.map(p => p.clone()); out.forEach((p, i) => p.copy(q[i]).multiplyScalar(2).add(q[(i + 1) % 40]).add(q[(i + 39) % 40]).multiplyScalar(.25)); } return out;
}
function drape(pet, from, drop, back) {      // a cloth panel that hangs off the collar and rests on the coat
  const n = from.length, R = 9, p = [], idx = [];
  const cx = 0, cz = pet.B.prims[0].p[2];
  for (let j = 0; j <= R; j++) for (let i = 0; i < n; i++) {
    const t = j / R, u = i / (n - 1) * 2 - 1, a = from[i], w = back ? 1 + t * .25 : (1 - t * .97), v = new THREE.Vector3(a.x * w, a.y - (back ? t * drop * .55 : t * drop), a.z + (back ? -t * drop : t * .05));
    const o = [v.x * .2, pet.B.prims[0].p[1], back ? Math.min(v.z, cz + .3) * .8 : cz], d = [v.x - o[0], v.y - o[1], v.z - o[2]], l = Math.hypot(...d), s = pet.skin(o, d.map(q => q / l)), ls = Math.hypot(s.x - o[0], s.y - o[1], s.z - o[2]);
    const k = Math.max(ls + .05, back ? 0 : l * .96) / l; v.set(o[0] + d[0] * k, o[1] + d[1] * k, o[2] + d[2] * k); if (!j) v.copy(a); p.push(v.x, v.y, v.z);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function makeAccessory(pet, id, hex) {
  const g = new THREE.Group(), M = cloth(hex), B = pet.B, m = (geo, mat = M, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], par = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); par.add(o); return o; };
  const gold = smooth('#ffc93c', { metalness: .35, roughness: .3 }), white = smooth('#ffffff', { roughness: .6 });
  if (SLOT[id] === 'neck') {
    const pts = ring(pet, id === 'collar' ? .03 : .045), tube = (r) => m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 80, r, 8, true));
    const front = pts[10], back = pts[30];
    if (id === 'collar') { tube(.05); const b = m(new THREE.SphereGeometry(.1, 18, 14), gold, [front.x, front.y - .1, front.z + .06]); m(new THREE.TorusGeometry(.1, .014, 6, 20), gold, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], b); m(new THREE.SphereGeometry(.024, 8, 8), DARK, [0, -.05, .085], [0, 0, 0], [1, 1, 1], b); }
    if (id === 'bandana') { tube(.055); m(drape(pet, pts.slice(3, 18), .46, false)); const k = back; m(new THREE.SphereGeometry(.08, 12, 10), M, [k.x, k.y, k.z - .02]); m(new THREE.ConeGeometry(.07, .22, 8), M, [k.x + .11, k.y - .07, k.z - .05], [0, 0, 2.2], [1, 1, .5]); m(new THREE.ConeGeometry(.07, .22, 8), M, [k.x - .11, k.y - .07, k.z - .05], [0, 0, -2.2], [1, 1, .5]); }
    if (id === 'cape') { tube(.05); m(drape(pet, pts.slice(21, 40), Math.min(1, B.prims[0].r[2] * 1.35), true)); m(new THREE.SphereGeometry(.085, 14, 10), gold, [front.x, front.y, front.z + .03], [0, 0, 0], [1, 1, .5]); }
    return g;
  }
  if (id === 'glasses') {
    const p = pet.eyes.map(e => e.position); const z = Math.max(p[0].z, p[1].z) + .1, r = Math.max(.15, B.eye[0] * .72); for (const e of p) { m(new THREE.TorusGeometry(r, .024, 10, 30), M, [e.x, e.y, z]); m(new THREE.CircleGeometry(r, 26), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: .22, roughness: .05 }), [e.x, e.y, z]); }
    m(new THREE.TorusGeometry(.05, .02, 8, 14, Math.PI), M, [0, p[0].y + .02, z]); for (const s of [1, -1]) { const L = .42; m(new THREE.CapsuleGeometry(.018, L, 4, 8), M, [(B.eye[0] + r) * s, p[0].y + .02, z - L / 2], [Math.PI / 2, 0, 0]); } return g;
  }
  const hp = B.prims.find(q => q.h).p, side = id === 'bow' ? .34 : 0, tz = id === 'bow' ? .22 : .08, d = new THREE.Vector3(side, 1, tz).normalize(), top = pet.skin(hp, d.toArray(), id === 'daisy' ? .3 : .55);
  g.position.copy(top); g.quaternion.setFromUnitVectors(YAX, d);
  if (id === 'bow') { for (const s of [1, -1]) { m(SPH.clone(), M, [.16 * s, .05, 0], [0, 0, s * .35], [.17, .115, .07]); m(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(.72), roughness: .8 }), [.12 * s, .05, .045], [0, 0, s * .3], [.07, .05, .04]); } m(new THREE.SphereGeometry(.07, 14, 10), M, [0, .05, .03]); }
  if (id === 'party') { m(new THREE.ConeGeometry(.2, .46, 28), M, [0, .2, 0]); for (let i = 0; i < 9; i++) { const t = i / 9, a = i * 2.4, r = .2 * (1 - (t * .75 + .1)) + .005; m(new THREE.SphereGeometry(.026, 8, 8), white, [Math.cos(a) * r, -.03 + .46 * (t * .75 + .1), Math.sin(a) * r]); } m(new THREE.IcosahedronGeometry(.07, 1), gold, [0, .44, 0]); }
  if (id === 'crown') { m(new THREE.CylinderGeometry(.21, .19, .12, 26, 1, true), new THREE.MeshStandardMaterial({ color: '#ffc93c', metalness: .35, roughness: .3, side: THREE.DoubleSide }), [0, .05, 0]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; m(new THREE.ConeGeometry(.058, .15, 8), gold, [Math.cos(a) * .2, .17, Math.sin(a) * .2]); m(new THREE.SphereGeometry(.028, 10, 8), M, [Math.cos(a) * .205, .255, Math.sin(a) * .205]); m(new THREE.SphereGeometry(.026, 10, 8), M, [Math.cos(a + .5) * .205, .05, Math.sin(a + .5) * .205]); } }
  if (id === 'propeller') { m(new THREE.SphereGeometry(.27, 26, 12, 0, 6.283, 0, 1.45), M, [0, -.05, 0], [0, 0, 0], [1, .8, 1]); m(new THREE.CylinderGeometry(.2, .23, .035, 22, 1, false, -1, 2), white, [0, -.04, .16], [.1, 0, 0], [1, 1, 1.2]); m(new THREE.CylinderGeometry(.014, .014, .14, 8), DARK, [0, .22, 0]); const p = new THREE.Group(); p.position.y = .3; g.add(p); for (const s of [1, -1]) m(SPH.clone(), s > 0 ? gold : smooth('#ff7059'), [.14 * s, 0, 0], [s * .35, 0, 0], [.14, .014, .045], p); pet.prop = p; }
  if (id === 'daisy') { const n = 9; const ds = [], fr = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, r = Math.min(.34, hp[0] + B.prims.find(q => q.h).r[0] * .62), dir = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r).add(top), v = dir.clone().sub(new THREE.Vector3(...hp)).normalize(), at = pet.skin(hp, v.toArray(), .5), f = new THREE.Group(); ds.push(at.distanceTo(new THREE.Vector3(...hp))); fr.push([f, v]); f.quaternion.setFromUnitVectors(YAX, v); g.add(f); for (let k = 0; k < 6; k++) { const b = k / 6 * 6.283; m(new THREE.SphereGeometry(1, 8, 6), i % 3 ? white : M, [Math.cos(b) * .055, .02, Math.sin(b) * .055], [0, -b, 0], [.045, .016, .03], f); } m(new THREE.SphereGeometry(.034, 10, 8), gold, [0, .03, 0], [0, 0, 0], [1, .7, 1], f); } const md = [...ds].sort((a, b) => a - b)[n >> 1]; fr.forEach(([f, v], i) => f.position.set(...hp).addScaledVector(v, Math.min(ds[i], md * 1.12)).sub(top)); g.quaternion.identity(); }
  return g;
}
