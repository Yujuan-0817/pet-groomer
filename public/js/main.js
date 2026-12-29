// Jane's Playground: game loop, touch input and screens.
import * as THREE from 'three';
import { BREEDS, LEVELS, STEPS, ORDER, TOOLS, TOOL_COST, ACCESSORIES, DECOR, DYES, CUTS, REGIONS, LV } from './data.js';
import { Pet, baseFor, SLOT } from './pets.js';
import { buildWorld, buildDecor, buildJane, buildTools, Particles, PAL } from './world.js';
import { S, save } from './save.js';
import { install, registerWorker, sharePicture, shareGame } from './pwa.js';
import { shot } from './booth.js';
import { Job, makeTicket, goalPet, dirtyPet, openBreeds } from './groom.js';
import * as A from './audio.js';

const $ = id => document.getElementById(id), body = document.body, esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ic = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`, wait = ms => new Promise(r => setTimeout(r, ms)), calmMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;
const levelOf = n => { let l = 1; while (l < LEVELS.length && n >= LEVELS[l]) l++; return l; };

/* ---------- engine ---------- */
const canvas = $('view'), R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.toneMapping = THREE.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; let ratio = Math.min(devicePixelRatio || 1, 2);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 160), W = buildWorld(scene), jane = buildJane(), tools = buildTools(), fx = new Particles(scene); scene.add(jane); for (const k in tools) scene.add(tools[k]);
const view = { x: 0, y: 2, z: 20, tx: 0, ty: 1.2, tz: 0, ox: 0, oy: 0, yaw: 0, pitch: .2, zoom: 1, spin: -.45, spinV: 0, homeYaw: 0 };
let screen = 'title', dot, waiting = [], job = null, tool = null, W_ = 1, H_ = 1, clock = 0, dressPick = null;

function resize() { W_ = innerWidth; H_ = innerHeight; R.setPixelRatio(ratio); R.setSize(W_, H_, false); cam.aspect = W_ / H_; layout(); }
const free = { x: 0, y: 0, w: 1, h: 1 };
const side = () => matchMedia('(orientation:landscape) and (max-height:560px)').matches;
function layout() {               // the part of the screen that no control covers
  let l = 0, t = 0, r = W_, b = H_; if (screen === 'home') { const q = $('home').getBoundingClientRect(); t = 56; if (side()) r = q.left; else b = q.top; } if (screen === 'groom') { const d = $('dock').getBoundingClientRect(), tb = $('tools').getBoundingClientRect(); t = side() ? 50 : 70; if (side()) { r = tb.left; l = $('opts').children.length ? $('opts').getBoundingClientRect().right : 70; b = H_ - 40; } else b = d.top; body.style.setProperty('--dock', d.height + 'px'); }
  if (screen === 'title') { t = H_ * .3; b = H_ * .75; if (side()) { t = H_ * .24; b = H_ * .74; } } Object.assign(free, { x: l, y: t, w: Math.max(80, r - l), h: Math.max(80, b - t) });
}
addEventListener('resize', resize); new ResizeObserver(layout).observe($('dock')); new ResizeObserver(layout).observe($('home'));

const V = () => new THREE.Vector3(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), qa = new THREE.Quaternion(), m4 = new THREE.Matrix4();
function moveCamera(dt, snap) {
  const tan = Math.tan(cam.fov * Math.PI / 360), g = { x: 0, y: 1.2, z: 0 }; let wide, tall, pitch, yaw;
  if (screen === 'groom') { const nails = tool === 'nails', h = job.height; if (nails) { const n = job.pet.nails[0].m.position; g.y = .75; g.z = n.z * .8; wide = 1.35; tall = 1.1; pitch = .34; } else { g.y = .455 + h * .47; wide = Math.max(2.4, job.long * 1.14); tall = h + .55; pitch = view.pitch; } yaw = 0; }
  else { const narrow = free.w / free.h < 1.1; g.y = screen === 'title' ? 1.35 : 1.15; g.z = .8; wide = narrow ? 5.1 : 7; tall = narrow ? 4 : 3.7; pitch = .2; yaw = view.homeYaw + (calmMotion ? 0 : Math.sin(clock * .12) * .16); }
  const px = Math.min(free.w / wide, free.h / tall) * (screen === 'groom' ? view.zoom : 1), d = H_ / (2 * px * tan), k = snap ? 1 : 1 - Math.exp(-dt * 5);
  const to = { x: g.x + Math.sin(yaw) * Math.cos(pitch) * d, y: g.y + Math.sin(pitch) * d, z: g.z + Math.cos(yaw) * Math.cos(pitch) * d, tx: g.x, ty: g.y, tz: g.z, ox: W_ / 2 - (free.x + free.w / 2), oy: H_ / 2 - (free.y + free.h / 2) }; for (const i in to) view[i] += (to[i] - view[i]) * k;
  cam.position.set(view.x, Math.max(.4, view.y), view.z); cam.lookAt(view.tx, view.ty, view.tz); cam.setViewOffset(W_, H_, view.ox, view.oy, W_, H_);
}

/* ---------- screens ---------- */
function setScreen(s) { screen = s; body.dataset.screen = s; layout(); requestAnimationFrame(layout); }
let toastT; function toast(m, ms = 2000) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
let sheetClose = null, lastFocus = null;
function sheet(html, { cls = '', close = true, onClose } = {}) { lastFocus = document.activeElement; const c = $('card'); c.className = cls; c.innerHTML = (close ? `<button class="round x" aria-label="Close">${ic('i-close')}</button>` : '') + html; $('sheet').hidden = false; c.scrollTop = 0; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; c.focus({ preventScroll: true }); sheetClose = close ? () => { shut(); onClose?.(); } : null; c.querySelector('.x')?.addEventListener('click', () => { A.play('tap'); sheetClose?.(); }); return c; }
function shut() { $('sheet').hidden = true; $('card').innerHTML = ''; sheetClose = null; lastFocus?.focus?.({ preventScroll: true }); }
$('sheet').addEventListener('pointerdown', e => { if (e.target === $('sheet')) sheetClose?.(); });

function hud() { const l = levelOf(S.stars), a = LEVELS[l - 1], b = LEVELS[l]; $('lvName').innerHTML = `Level ${l}` + (b ? `<small>${S.stars}/${b}</small>` : ''); $('lvBar').style.width = (b ? (S.stars - a) / (b - a) * 100 : 100) + '%'; $('coins').textContent = S.coins; }
const SPOTS = [[-1.55, 2.75, .35], [0, 3.3, 0], [1.55, 2.75, -.35]];
async function fillQueue() {
  while (S.queue.length < 3) S.queue.push(makeTicket(S, levelOf(S.stars), S.queue, S.fresh)), S.fresh = null; const keep = waiting; waiting = [];
  for (let i = 0; i < 3; i++) { const t = S.queue[i]; let w = keep.find(k => k.t === t || k.t.seed === t.seed); if (!w) { const pet = dirtyPet(t); w = { t, pet, img: shot(pet.root, { pet, bg: t.bg }) }; scene.add(pet.root); await wait(0); } const [x, z, r] = SPOTS[i]; w.pet.root.position.set(x, .03, z); w.pet.root.rotation.set(0, r, 0); w.pet.root.scale.setScalar(.78); w.pet.root.visible = screen !== 'groom'; waiting.push(w); }
  for (const k of keep) if (!waiting.includes(k) && k.pet !== job?.pet) k.pet.dispose();
  $('queue').innerHTML = waiting.map((w, i) => `<button data-i="${i}"><img src="${w.img}" alt=""><b>${esc(w.t.name)}</b><small>${BREEDS[w.t.breed].name}</small></button>`).join(''); layout();
}
$('queue').addEventListener('click', e => { const b = e.target.closest('button'); if (b) openTicket(+b.dataset.i); });
function goHome() { setScreen('home'); hud(); waiting.forEach(w => w.pet.root.visible = true); jane.position.set(-.62, 0, -.1); jane.floor = .42; jane.rotation.y = .12; jane.wave = 1.6; dot.root.position.set(.68, .455, .05); dot.root.rotation.y = -.25; dot.root.scale.setScalar(.62); view.homeYaw = 0; }

const chips = t => `<ul class="list">${t.steps.filter(s => s !== 'rinse').map(s => `<li>${ic('t-' + s)}${s === 'soap' ? 'Bath' : STEPS[s].name}</li>`).join('')}</ul>`;
const colorName = c => DYES[c].name.toLowerCase(), accName = id => ACCESSORIES.find(a => a.id === id).name.toLowerCase();
const wish = t => { const w = t.wear.map(([id, c]) => id === 'crown' ? 'a tiny crown with ' + colorName(c) + ' gems' : 'a ' + colorName(c) + ' ' + accName(id)).join(' and '), x = []; if (t.cut >= 0) x.push('a ' + CUTS[t.cut].name.toLowerCase()); if (t.dye) x.push(`a ${colorName(t.dye.c)} ${REGIONS[t.dye.g]}`); x.push(w); return x.join(', '); };
function goalShot(w) { if (!w.goal) { const p = goalPet(w.t); w.goal = shot(p.root, { pet: p, bg: w.t.bg, size: 420 }); p.dispose(); } return w.goal; }
function openTicket(i) {
  A.play('tap'); const w = waiting[i]; if (!w) return; const t = w.t; w.pet.excite = 1; A.play('voice', BREEDS[t.breed].voice); goalShot(w);
  const c = sheet(`<div class="left"><h2>${esc(t.name)}</h2><p>${BREEDS[t.breed].name}</p><div class="duo"><figure><img src="${w.img}" alt="${esc(t.name)} right now, muddy"><figcaption>Now</figcaption></figure><figure><img src="${w.goal}" alt="Goal photo"><figcaption>Goal photo</figcaption></figure></div></div>
   <p class="story">${t.story} ${esc(t.name)} ${t.day}</p><p><b>Wants</b> ${wish(t)}.</p>${chips(t)}<div class="feel"><div>${ic('i-heart')}Loves ${LIKE[t.love]}</div>${t.hate ? `<div>${ic('i-nope')}Nervous about ${LIKE[t.hate]}. Take breaks.</div>` : ''}</div><div class="act"><button class="big" id="go">Start grooming</button></div>`, { cls: 'two' });
  c.querySelector('#go').onclick = () => { A.play('tap'); shut(); startJob(i); };
}
const LIKE = { brush: 'being brushed', soap: 'bubbles', dry: 'the dryer', clip: 'the clippers' };

/* ---------- a grooming job ---------- */
function startJob(i) {
  const w = waiting[i]; goalShot(w); w.i = i; const p = w.pet; p.root.removeFromParent(); W.seat.add(p.root); p.root.position.set(0, 0, 0); p.root.rotation.set(0, 0, 0); p.root.scale.setScalar(1); p.root.visible = true; waiting.forEach(q => { if (q !== w) q.pet.root.visible = false; });
  job = new Job(w.t, p, S); job.w = w; if (job.target) job.guard = job.target.includes(LV[1]) ? 1 : 0; const P = p.geo.attributes.position.array; let top = 0, z0 = 0, z1 = 0; for (let k = 0; k < P.length; k += 3) { if (P[k + 1] > top) top = P[k + 1]; if (P[k + 2] < z0) z0 = P[k + 2]; if (P[k + 2] > z1) z1 = P[k + 2]; } job.height = top; job.long = (z1 - z0) * .95; job.before = shot(p.root, { pet: p, bg: w.t.bg, size: 420 });
  jane.position.set(-2.75, 0, -1.5); jane.floor = 0; jane.rotation.y = .75; dot.root.position.set(2.5, 0, -1.7); dot.root.rotation.y = -.7; dot.root.scale.setScalar(.8); view.spin = -.45; view.spinV = 0; view.pitch = .2; view.zoom = 1;
  $('goalImg').src = w.goal; $('petName').textContent = w.t.name; dressPick = w.t.wear[0][0]; $('finish').classList.remove('ready'); $('finish').querySelector('span').textContent = 'Finish'; setScreen('groom');
  $('tools').innerHTML = w.t.steps.map((s, n) => `<button data-t="${s}" aria-label="${STEPS[s].name}" title="${STEPS[s].name}">${ic('t-' + s)}<span class="pb"><i></i></span></button>`).join(''); useTool(w.t.steps[0]); moodUI();
  if (!S.seen.spin) { S.seen.spin = 1; setTimeout(() => screen === 'groom' && toast('Drag the background to spin the roundabout', 3600), 3800); }
}
$('tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { A.play('tap'); useTool(b.dataset.t); } });
function useTool(id) {
  tool = id; clearTimeout(job.auto); stroke = null; A.loop(null, false); for (const b of $('tools').children) { const on = b.dataset.t === id; b.setAttribute('aria-pressed', on); } if (id === 'nails') { view.spin = Math.round(view.spin / (Math.PI * 2)) * Math.PI * 2; view.spinV = 0; job.nailT = 0; } view.face = id === 'dress'; if (id === 'dye' && job.t.dye && !job.done.has('dye')) job.dyeC = -2; job.measure(real()); options(); toolUI(); layout();
}
const real = () => tool === 'clip' && job.guard < 0 ? 'tonic' : tool;
function tip() {
  const t = job.t, d = job.done; let m = STEPS[tool].tip; if (t.steps.every(s => d.has(s))) m = 'All done. Tap Finish for the photo.'; else if (d.has(tool)) m = `${STEPS[tool].prog} finished`; else if (tool === 'rinse' && !d.has('soap')) m = 'Shampoo first, then rinse'; else if (tool === 'dry' && !d.has('rinse')) m = 'Rinse first, then dry'; else if (tool === 'clip' && !d.has('dry')) m = 'Dry the coat before clipping'; else if (tool === 'clip' && job.over > .12) m = 'Red fur is too short. Use Regrow on it.'; else if (tool === 'clip') { const g = job.target, a = g.includes(LV[0]), b = g.includes(LV[1]); m = a && b ? 'Blue stripes: Short. Yellow: Medium.' : a ? 'Cut the blue stripes with Short' : 'Cut the yellow fur with Medium'; } else if (tool === 'dye') m = `Paint the ${REGIONS[t.dye.g]} ${colorName(t.dye.c)}`; else if (tool === 'dress') m = 'Add ' + t.wear.map(([a, c]) => 'a ' + colorName(c) + ' ' + accName(a)).join(' and ');
  if (tool === 'nails' && !d.has('nails')) m = job.nailPhase().ok ? 'Paw is still. Tap a nail!' : 'Wiggling. Wait…'; if (job.stress > .45) m = `${t.name} is getting nervous. Take a break.`; const e = $('tip'); if (e.textContent !== m) e.textContent = m;
}
function options() {
  const o = $('opts'); let h = '';
  if (tool === 'clip') h = `<div class="row">${[['Short', 0, 'stripe', ''], ['Medium', 1, '', '--c:#ffb020'], ['Regrow', -1, '', '--c:#f0364d']].map(([n, g, c, s]) => `<button class="cb ${c}" style="${s}" data-g="${g}" aria-pressed="${job.guard === g}">${n}</button>`).join('')}</div>`;
  if (tool === 'dye') h = `<div class="row">${DYES.map((d, i) => `<button class="sw" style="background:${d.hex}" data-c="${i}" aria-label="${d.name}" aria-pressed="${job.dyeC === i}"></button>`).join('')}<button data-c="-1" aria-pressed="${job.dyeC === -1}">Wash off</button></div>`;
  if (tool === 'dress') { const out = job.pet.outfit, cur = dressPick && out[SLOT[dressPick]]?.id === dressPick ? out[SLOT[dressPick]].color : null; h = `<div class="row wide">${S.acc.map(a => `<button class="im" data-a="${a}" aria-label="${accName(a)}" aria-pressed="${out[SLOT[a]]?.id === a}"><img src="${accImg(a)}" alt=""></button>`).join('')}</div><div class="row">${DYES.map(d => `<button class="sw" style="background:${d.hex}" data-k="${d.hex}" aria-label="${d.name}" aria-pressed="${cur === d.hex}"></button>`).join('')}</div>`; }
  const sc = o.querySelector('.wide')?.scrollLeft; o.innerHTML = h; if (sc) o.querySelector('.wide') && (o.querySelector('.wide').scrollLeft = sc); layout();
}
$('opts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, p = job.pet; A.play('tap'); if (d.g) { job.guard = +d.g; job.hints(real()); } if (d.c) job.dyeC = +d.c;
  if (d.a) { const s = SLOT[d.a]; if (p.outfit[s]?.id === d.a && dressPick === d.a) p.unwear(s); else if (p.outfit[s]?.id !== d.a) { p.wear(d.a, lastColor); sparkle(p.outfit[s].g); } dressPick = d.a; } if (d.k) { lastColor = d.k; const s = SLOT[dressPick]; if (dressPick) { p.wear(dressPick, d.k); sparkle(p.outfit[s].g); } } job.measure(tool); options(); toolUI();
});
let lastColor = DYES[1].hex; const sparkle = o => { A.play('pop'); o.updateWorldMatrix(true, false); new THREE.Box3().setFromObject(o).getCenter(v4); fx.burst('star', v4, 7, 1.3, { size: .06, life: .7, color: PAL.yellow, g: -2, spin: 6 }); };
function toolUI() { const nx = job.t.steps.find(s => !job.done.has(s)); for (const b of $('tools').children) { const s = b.dataset.t; b.querySelector('i').style.width = job.p[s] * 100 + '%'; b.classList.toggle('done', job.done.has(s)); b.classList.toggle('next', s === nx && job.done.has(tool)); } if (!nx) { $('finish').classList.add('ready'); } tip(); }
function moodUI() { const m = job.mood; $('moodBar').style.width = m + '%'; $('moodBar').style.background = m > 60 ? '' : m > 35 ? PAL.yellow : PAL.red; $('moodFace').setAttribute('href', m > 60 ? '#i-happy' : m > 35 ? '#i-okay' : '#i-sad'); $('mood').classList.toggle('stress', job.stress > .45); $('treatN').textContent = job.treats; $('treat').disabled = !job.treats; }
$('treat').onclick = () => { if (!job.treat()) return; A.play('voice', job.pet.B.voice); const p = job.pet; p.happy = 1.7; p.excite = 1; hearts(6); moodUI(); };
const headAt = () => { const n = job.pet.B.neck; return v4.set(n[0], n[1] + .9, n[2] + .1).applyMatrix4(job.pet.root.matrixWorld); }, hearts = n => fx.burst('heart', headAt(), n, 1.2, { size: .1, life: 1.2, color: ['#ff6b5c', '#ff86b3'], g: .6, drag: 1.5, spin: 4 });
$('goal').onclick = () => { A.play('tap'); const t = job.t; sheet(`<h2>${esc(t.name)}</h2><div class="pics"><img src="${job.w.goal}" alt="Goal photo"></div><p><b>Wants</b> ${wish(t)}.</p>${t.cut >= 0 ? `<p>${CUTS[t.cut].name}: ${CUTS[t.cut].t.map((l, i) => REGIONS[i] + ' ' + ['short', 'medium', 'left fluffy'][l]).join(', ')}.</p>` : ''}<div class="act"><button class="big" id="ok">Back to grooming</button></div><div class="act" style="margin-top:0"><button class="big calm" id="quit">Send ${esc(t.name)} back to wait</button></div>`).addEventListener('click', e => { if (e.target.id === 'ok') { A.play('tap'); shut(); } if (e.target.id === 'quit') { shut(); quitJob(); } }); };
function quitJob() { const w = job.w; A.loop(null, false); hideTools(); w.pet.dispose(); job = null; tool = null; waiting = waiting.filter(q => q !== w); goHome(); fillQueue(); }
let finArm = 0;
$('finish').onclick = () => { const left = job.t.steps.filter(s => !job.done.has(s)); if (left.length && Date.now() - finArm > 3500) { finArm = Date.now(); A.play('tap'); $('finish').querySelector('span').textContent = 'Finish early?'; toast(`Still to do: ${left.map(s => STEPS[s].name.toLowerCase()).join(', ')}`, 3000); setTimeout(() => { if (job) $('finish').querySelector('span').textContent = 'Finish'; }, 3500); return; } finArm = 0; finishJob(); };

function finishJob() {
  A.loop(null, false); hideTools(); clearTimeout(job.auto); const j = job, t = j.t, p = j.pet; j.measure(null); p.u.uHint.value = 0; p.setNeed(null); p.foam.fill(0); p.wet.fill(0); p.refresh(); p.normals(); p.placeFoam(); p.refit();
  p.happy = 0; p.update(0); const after = shot(p.root, { pet: p, bg: t.bg, size: 420 }), r = j.score(), l0 = levelOf(S.stars), d = new Date(); A.play('shutter');
  S.coins += r.coins + r.tip; S.stars += r.stars; S.groomed++; S.album.unshift({ ...p.record(), n: t.name, st: r.stars, bg: t.bg, d: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }); S.album.length = Math.min(S.album.length, 30); const l1 = levelOf(S.stars), news = l1 > l0 ? unlocks(l1) : []; S.queue = S.queue.filter(q => q.seed !== t.seed); S.fresh = news.find(n => n.breed)?.breed || null; save();
  p.happy = 4; p.excite = 1; jane.wave = 3; view.face = true; if (r.stars > 3) for (let i = 0; i < 4; i++) setTimeout(() => fx.burst('star', headAt2(p), 9, 2, { size: .09, life: 1.2, color: [PAL.yellow, PAL.red, PAL.blue, PAL.mint], g: -3, spin: 7 }), i * 260); setTimeout(() => A.play('win'), 250);
  const say = ['', 'A quick once-over', 'A decent start', 'Looking good', 'Lovely work', 'Picture perfect'][r.stars];
  setTimeout(() => { sheet(`<div class="left"><h2 style="text-align:center;padding:0">${say}</h2><div class="stars" role="img" aria-label="${r.stars} out of 5 stars">${[1, 2, 3, 4, 5].map(i => `<svg class="${i > r.stars ? 'off' : ''}" style="animation-delay:${i * .14}s"><use href="#i-star"/></svg>`).join('')}</div><div class="duo"><figure><img src="${j.before}" alt="Before"><figcaption>Before</figcaption></figure><figure><img src="${after}" alt="After"><figcaption>After</figcaption></figure></div></div>
    <div class="score">${r.rows.map(([n, v]) => `<div>${n}<span class="bar"><i style="width:${Math.round(v * 100)}%;${v < .6 ? 'background:var(--red)' : ''}"></i></span></div>`).join('')}</div><div class="pay">${ic('i-coin')}+${r.coins + r.tip}${r.tip ? `<small>includes a ${r.tip} coin tip</small>` : ''}</div>${news.map(n => `<div class="news">${n.img ? `<img src="${n.img}" alt="">` : ''}<div><b>Level ${l1}: ${n.name}</b><p>${n.text}</p></div></div>`).join('')}<div class="act"><button class="big" id="next">Back to the playground</button></div>`, { cls: 'two', close: false }).querySelector('#next').onclick = () => { A.play('tap'); shut(); j.pet.dispose(); job = null; tool = null; waiting = waiting.filter(q => q !== j.w); goHome(); fillQueue(); if (news.length) A.play('step'); }; for (let i = 0; i < r.stars; i++) setTimeout(() => A.play('star', i), 200 + i * 140); }, 900);
}
const headAt2 = p => v4.set(0, p.B.neck[1] + 1, p.B.neck[2]).applyMatrix4(p.root.matrixWorld);
function unlocks(l) { const o = [], b = Object.keys(BREEDS).find(k => BREEDS[k].unlock === l); if (b) { const p = new Pet(b, 0); o.push({ breed: b, name: BREEDS[b].name, text: 'A new visitor is on the way.', img: shot(p.root, { pet: p, bg: l, size: 200 }) }); p.dispose(); } const a = ACCESSORIES.find(x => x.level === l); if (a) o.push({ name: a.name, text: 'Now in the shop.', img: accImg(a.id) }); if (!o.length) { S.coins += 60; o.push({ name: '60 bonus coins', text: 'A thank-you from the regulars.' }); } return o; }

/* ---------- shop and album ---------- */
const imgs = {}; function accImg(id) { if (!imgs[id]) { const p = new Pet('tabby', 1); p.wear(id, '#ff7059'); const g = p.outfit[SLOT[id]].g; g.updateMatrixWorld(); const h = new THREE.Group(); h.add(g); imgs[id] = shot(h, { bg: 1, angle: .3, pitch: id === 'collar' || id === 'bandana' ? .34 : .12, size: 180, pad: .82 }); p.dispose(); } return imgs[id]; }
function decorImg(id) { if (!imgs[id]) { const g = buildDecor(id), h = new THREE.Group(); g.position.set(0, 0, 0); g.rotation.y = 0; h.add(g); imgs[id] = shot(h, { bg: 1, angle: id === 'swings' || id === 'seesaw' || id === 'bunting' ? .35 : .6, pitch: .26, size: 260, pad: id === 'seesaw' || id === 'bunting' ? .85 : 1 }); } return imgs[id]; }
let tab = 'park';
function openShop(t = tab) {
  tab = t; const l = levelOf(S.stars), buy = (c, id, why) => why ? `<button class="buy" disabled>${why}</button>` : `<button class="buy" data-buy="${id}" ${S.coins < c ? 'disabled' : ''}>${ic('i-coin')}${c}</button>`; let g;
  if (tab === 'tools') g = TOOLS.map(x => { const n = S.tools[x.id] || 0; return `<article><div class="pic" style="background:#dff3ff">${ic(x.id === 'treats' ? 'i-treat' : 't-' + x.id)}</div><h3>${x.name}</h3><p>${x.perks[n]}${n < 3 ? `. Next: ${x.perks[n + 1].toLowerCase()}` : ''}</p><div class="pips">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>${n > 2 ? buy(0, '', 'Fully upgraded') : buy(TOOL_COST[n], x.id)}</article>`; }).join('');
  if (tab === 'park') g = DECOR.map(x => `<article><img src="${decorImg(x.id)}" alt=""><h3>${x.name}</h3><p>Pets arrive a little happier</p>${S.decor.includes(x.id) ? buy(0, '', 'Built') : buy(x.cost, x.id)}</article>`).join('');
  if (tab === 'wear') g = ACCESSORIES.map(x => `<article><img src="${accImg(x.id)}" alt=""><h3>${x.name}</h3><p>${x.slot === 'neck' ? 'Worn around the neck' : x.slot === 'face' ? 'Worn on the face' : 'Worn on the head'}</p>${S.acc.includes(x.id) ? buy(0, '', 'Owned') : x.level > l ? buy(0, '', `Level ${x.level}`) : buy(x.cost, x.id)}</article>`).join('');
  const sc = $('card').querySelector('.goods')?.scrollTop, same = $('card').dataset.tab === tab && !$('sheet').hidden; const c = sheet(`<h2>Shop</h2><div style="display:flex;align-items:center;gap:6px;margin-top:4px">${ic('i-coin')}<b>${S.coins} coins</b></div><div class="tabs" role="tablist">${[['park', 'Playground'], ['tools', 'Tools'], ['wear', 'Outfits']].map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${n}</button>`).join('')}</div><div class="goods">${g}</div>`, { cls: 'wide' }); c.dataset.tab = tab; if (same) { c.style.animation = 'none'; c.querySelector('.goods').scrollTop = sc || 0; }
}
$('card').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) { A.play('tap'); openShop(b.dataset.tab); return; } if (b.dataset.photo) { openPhoto(+b.dataset.photo); return; } const id = b.dataset.buy; if (!id) return;
  const T = TOOLS.find(x => x.id === id), D = tab === 'park' && DECOR.find(x => x.id === id), a = tab === 'wear' && ACCESSORIES.find(x => x.id === id), n = S.tools[id] || 0, cost = D ? D.cost : a ? a.cost : TOOL_COST[n]; if (S.coins < cost) return; S.coins -= cost; A.play('coin');
  if (D) { S.decor.push(id); save(); hud(); shut(); addDecor(id, true); toast(`${D.name} built`); return; } if (a) S.acc.push(id); else if (T) S.tools[id] = n + 1; save(); hud(); openShop();
});
function addDecor(id, pop) { if (W.decor.has(id)) return; const g = buildDecor(id); scene.add(g); W.decor.set(id, g); if (pop) { g.pop = 0; A.play('build'); view.homeYaw = -THREE.MathUtils.clamp(Math.atan2(g.position.x, Math.max(2, -g.position.z + 6)) * 1.1, -.75, .75); jane.wave = 2; fx.burst('star', v4.copy(g.position).setY(1.5), 16, 2.4, { size: .11, life: 1.2, color: [PAL.yellow, PAL.red, PAL.blue], g: -3, spin: 6 }); } }
let albumRun = 0;
const photoOf = (r, size) => { const p = Pet.from(r), u = shot(p.root, { pet: p, bg: r.bg, size }); p.dispose(); return u; };
async function openAlbum() {
  A.play('tap'); const run = ++albumRun; const c = sheet(`<h2>Album</h2><p>${S.groomed === 1 ? '1 pet' : S.groomed + ' pets'} groomed, ${S.stars} stars earned${S.album.length === 30 ? '. The newest 30 are kept.' : ''}</p><div class="goods photos">${S.album.map((r, i) => `<button data-photo="${i}"><div class="ph"></div><b>${esc(r.n)}</b><small>${r.st} ${r.st === 1 ? 'star' : 'stars'}</small></button>`).join('') || `<div class="empty"><h3>No photos yet</h3><p>Every pet you finish gets its picture here.</p></div>`}</div>`, { cls: 'wide' });
  for (const b of c.querySelectorAll('[data-photo]')) { await wait(16); if (run !== albumRun || !b.isConnected) return; const r = S.album[b.dataset.photo]; try { const im = new Image(); im.alt = `${r.n}, ${BREEDS[r.b].name}`; im.src = r.url ||= photoOf(r, 220); Object.defineProperty(r, 'url', { value: r.url, enumerable: false, configurable: true, writable: true }); b.querySelector('.ph')?.replaceWith(im); } catch { } }
}
function openPhoto(i) { A.play('tap'); const r = S.album[i], u = photoOf(r, 720); const c = sheet(`<h2>${esc(r.n)}</h2><p>${BREEDS[r.b].name}, ${new Date(...r.d.split('-').map((x, k) => k === 1 ? x - 1 : +x)).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</p><div class="pics"><img src="${u}" alt="${esc(r.n)} after grooming"></div><div class="stars">${[1, 2, 3, 4, 5].map(k => ic('i-star', k > r.st ? 'off' : '')).join('')}</div><div class="act"><button class="big" id="dl">Save picture</button><button class="big calm" id="bk">Back</button></div>`, { onClose: openAlbum }); c.querySelector('#bk').onclick = openAlbum; c.querySelector('#dl').onclick = async () => { try { await sharePicture(u, `${r.n}.jpg`); } catch { toast('The picture was not saved'); } }; }
$('shopBtn').onclick = () => { A.play('tap'); openShop(); }; $('albumBtn').onclick = openAlbum;
$('soundBtn').onclick = () => { A.play('tap'); const dr = () => { const c = sheet(`<h2>Settings</h2><div class="set"><button data-s="fx" aria-pressed="${S.opts.fx}">Sound effects</button><button data-s="music" aria-pressed="${S.opts.music}">Music</button></div>${install.hint ? `<p class="hint">${ic('i-share')}<span>${install.hint}</span></p>` : ''}${install.ready || shareGame ? `<div class="act">${install.ready ? '<button class="big" id="inst">Install the app</button>' : ''}${shareGame ? '<button class="big calm" id="shr">Share</button>' : ''}</div>` : ''}`); c.querySelector('#inst')?.addEventListener('click', () => { shut(); install.prompt(); }); c.querySelector('#shr')?.addEventListener('click', shareGame); c.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { S.opts[b.dataset.s] = !S.opts[b.dataset.s]; A.sound.fx = S.opts.fx; A.setMusic(S.opts.music); A.play('tap'); save(); soundIcon(); b.setAttribute('aria-pressed', S.opts[b.dataset.s]); }); }; dr(); };
const installUI = () => { $('installBtn').hidden = !install.ready; }; $('installBtn').onclick = () => install.prompt();
const soundIcon = () => $('soundIcon').setAttribute('href', S.opts.fx || S.opts.music ? '#i-sound' : '#i-mute');

/* ---------- touch ---------- */
let stroke = null, spinDrag = null; const fingers = new Map();
const aim = (x, y) => { ndc.set(x / W_ * 2 - 1, 1 - y / H_ * 2); ray.setFromCamera(ndc, cam); };
const onPet = (x, y, pet) => { aim(x, y); return ray.intersectObject(pet.mesh, false)[0]; };
canvas.addEventListener('pointerdown', e => {
  A.start(); try { canvas.setPointerCapture(e.pointerId); } catch { } fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; stroke = null; spinDrag = { two: 1, d: Math.hypot(a.x - b.x, a.y - b.y), z: view.zoom, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; } if (fingers.size > 2) return;
  if (screen === 'groom') {
    if (tool === 'nails') { let best = null, m = 46; for (const n of job.pet.nails) if (n.long && !n.cut) { nailAt(n, v1).project(cam); const d = Math.hypot((v1.x + 1) / 2 * W_ - e.clientX, (1 - v1.y) / 2 * H_ - e.clientY); if (d < m) { m = d; best = n; } } if (best) { snip(best); return; } }
    if (tool !== 'dress' && tool !== 'nails') { let h = null; for (const [dx, dy] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) if (h = onPet(e.clientX + dx, e.clientY + dy, job.pet)) break; if (h) { stroke = { id: e.pointerId, x: e.clientX, y: e.clientY, last: null, idle: 0 }; view.spinV = 0; return; } }
  }
  view.face = false; spinDrag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY; if (stroke?.id === e.pointerId) { stroke.x = e.clientX; stroke.y = e.clientY; return; } if (!spinDrag) return; let x = e.clientX, y = e.clientY;
  if (spinDrag.two && fingers.size === 2) { const [a, b] = [...fingers.values()]; view.zoom = THREE.MathUtils.clamp(spinDrag.z * Math.hypot(a.x - b.x, a.y - b.y) / spinDrag.d, .75, 1.9); x = (a.x + b.x) / 2; y = (a.y + b.y) / 2; } else if (spinDrag.two) return;
  const dx = x - spinDrag.x, dy = y - spinDrag.y; spinDrag.x = x; spinDrag.y = y; if (screen === 'groom') { if (tool === 'nails') return; view.spin += dx * .0085; view.spinV = dx * .0085 * 60; view.pitch = THREE.MathUtils.clamp(view.pitch + dy * .004, .02, .8); } else view.homeYaw = THREE.MathUtils.clamp(view.homeYaw - dx * .004, -.8, .8);
});
const up = e => { fingers.delete(e.pointerId); if (stroke?.id === e.pointerId) { stroke = null; A.loop(null, false); } if (spinDrag && !spinDrag.two && e.type === 'pointerup' && screen === 'home' && Math.hypot(e.clientX - spinDrag.sx, e.clientY - spinDrag.sy) < 8) tapHome(e.clientX, e.clientY); if (!fingers.size || spinDrag?.two) spinDrag = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
canvas.addEventListener('wheel', e => { if (screen === 'groom') view.zoom = THREE.MathUtils.clamp(view.zoom * Math.exp(-e.deltaY * .001), .75, 1.9); }, { passive: true });
function tapHome(x, y) { let b = -1, m = 99; waiting.forEach((w, i) => { const h = onPet(x, y, w.pet); if (h && h.distance < m) { m = h.distance; b = i; } }); if (b >= 0) return openTicket(b); if (onPet(x, y, dot)) { dot.happy = 1.6; dot.excite = 1; A.play('voice', 1); fx.burst('heart', v4.copy(dot.root.position).setY(1.9), 5, 1, { size: .09, life: 1.1, color: '#ff6b5c', g: .6, drag: 1.5, spin: 4 }); return; } aim(x, y); if (ray.intersectObject(jane, true)[0]) { jane.wave = 1.8; A.play('pop'); } }
for (const [id, s] of [['turnL', 1], ['turnR', -1]]) { const b = $(id); let h = 0; const go = () => { if (tool === 'nails') return; view.face = false; view.turn = s; h = performance.now(); }, no = () => { if (view.turn === s) { view.turn = 0; view.spinV = s * (performance.now() - h < 200 ? 3.4 : 1.2); } }; b.addEventListener('pointerdown', go); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, no); b.addEventListener('click', e => { if (e.detail === 0 && tool !== 'nails') view.spinV = s * 3.4; }); }
addEventListener('keydown', e => { if (e.key === 'Escape') sheetClose?.(); if (!$('sheet').hidden) { if (e.key === 'Tab') { const f = [...$('card').querySelectorAll('button:not(:disabled)')], i = f.indexOf(document.activeElement); if (f.length && (e.shiftKey ? i <= 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } return; } if (screen !== 'groom') return; if (e.key === 'ArrowLeft') view.spinV = 3; if (e.key === 'ArrowRight') view.spinV = -3; const b = $('tools').children[e.key - 1]; if (b) b.click(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { stroke = null; A.loop(null, false); } });

const nailAt = (n, out) => out.set(0, .13, 0).applyMatrix4(n.m.matrixWorld);
const rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.038, .053, 28), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, side: THREE.DoubleSide })); m.renderOrder = 9; m.visible = false; scene.add(m); return m; });
function snip(n) { const r = job.cutNail(n); nailAt(n, v1); if (r) { A.play('snip'); fx.burst('star', v1, 5, .7, { size: .035, life: .5, color: PAL.yellow, g: -2, spin: 6 }); if (job.nailT > 0) job.pet.happy = .5; } else if (r === false) { A.play('miss'); job.pet.excite = .5; toast('Oops, wait until the paw is still'); } job.measure(tool); toolUI(); moodUI(); }

/* ---------- the working tool ---------- */
const hideTools = () => { for (const k in tools) tools[k].visible = false; }; const hitN = V(), local = V(), localB = V(), furC = new THREE.Color();
function work(dt) {
  const p = job.pet, id = real(); if (!stroke || !tools[id]) { hideTools(); A.loop(null, false); return false; } const h = onPet(stroke.x, stroke.y, p); for (const k in tools) if (k !== id) tools[k].visible = false; const T = tools[id];
  if (!h) { stroke.last = null; T.visible = false; A.loop(id, id === 'rinse' || id === 'dry' || id === 'clip'); return false; }
  local.copy(h.point); p.mesh.worldToLocal(local); hitN.copy(h.face.normal).transformDirection(p.mesh.matrixWorld); let mv = 0; if (stroke.last) { mv = local.distanceTo(stroke.last); if (mv > 1.3) { stroke.last.copy(local); mv = 0; } } else stroke.last = local.clone(); const moving = mv > .002; stroke.idle = moving ? 0 : stroke.idle + dt;
  const need = id === 'rinse' || id === 'dry' || id === 'clip' || id === 'tonic' || id === 'dye' || moving; const blocked = id === 'dye' && job.dyeC < -1; const r = need && !blocked ? job.stroke(id, stroke.last, local, Math.min(mv, .5), dt) : { work: 0, v: -1 }; stroke.last.copy(local);
  if (blocked && !(stroke.told)) { stroke.told = 1; toast('Pick a color first'); } if (id === 'clip' && job.pet.wet[r.v < 0 ? 0 : r.v] > .4) tip();
  // place the tool on the coat, handle toward the lower right
  v2.copy(cam.position).sub(h.point).normalize(); const air = id === 'dry' || id === 'rinse' || id === 'tonic'; if (air) v1.set(.78, .4, .42).applyQuaternion(cam.quaternion).addScaledVector(hitN, .3).normalize(); else v1.copy(hitN).lerp(v2, .35).normalize(); const off = { dry: .75, rinse: .6, tonic: .5 }[id] || .03; T.position.copy(h.point).addScaledVector(v1, off); v3.set(air ? .25 : .62, air ? -1 : -.72, 0).applyQuaternion(cam.quaternion); v3.addScaledVector(v1, -v3.dot(v1)).normalize().negate(); v2.crossVectors(v3, v1).normalize(); m4.makeBasis(v2, v3, v1); qa.setFromRotationMatrix(m4); if (!T.visible) T.quaternion.copy(qa); else T.quaternion.slerp(qa, 1 - Math.exp(-dt * 14)); T.scale.setScalar(.82 * (job.height > 1.6 ? 1 : .85)); T.visible = true; if (id === 'clip' || id === 'dry') T.position.x += (Math.random() - .5) * .008; if (id === 'dye' && job.dyeC >= 0) tools.dye.tip.material.color.set(DYES[job.dyeC].hex);
  A.loop(id, id === 'rinse' || id === 'dry' || id === 'clip' || id === 'dye' || id === 'tonic' || stroke.idle < .12);
  const rate = calmMotion ? .35 : 1, chance = n => Math.random() < n * dt * rate;
  if (id === 'soap' && moving && chance(22)) fx.emit('ball', v4.copy(h.point).addScaledVector(hitN, .12), v3.set((Math.random() - .5) * .6, .5 + Math.random() * .5, (Math.random() - .5) * .6).addScaledVector(hitN, .4), { size: .03 + Math.random() * .045, life: 1.3, g: .25, drag: 1, color: '#e8f8ff' });
  if (id === 'rinse') for (let i = 0; i < 4; i++) if (chance(60)) { v4.copy(T.position); v2.set((Math.random() - .5) * .3, (Math.random() - .5) * .3, 0).applyQuaternion(T.quaternion); v4.add(v2); if (i < 2) fx.emit('ball', v4, v3.copy(v1).multiplyScalar(-5), { size: .022, life: off / 5, g: 0, color: '#7fd0f7', squash: 1.4 }); else fx.emit('ball', v2.add(h.point), v3.set((Math.random() - .5) * 2, Math.random() * 1.4, (Math.random() - .5) * 2).addScaledVector(hitN, 1), { size: .024, life: .6, g: -7, color: '#a5e0fb' }); }
  if (id === 'dry' && chance(36)) { v4.copy(T.position); v2.set((Math.random() - .5) * .25, (Math.random() - .5) * .25, 0).applyQuaternion(T.quaternion); fx.emit('ball', v4.add(v2), v3.copy(v1).multiplyScalar(-3.4), { size: .018, life: .3, g: 0, color: '#fff3d0', squash: .5 }); if (r.work && chance(300)) fx.emit('ball', v4.copy(h.point), v3.copy(hitN).multiplyScalar(1.2).add(v2.set(Math.random() - .5, .4, 0)), { size: .02, life: .5, g: -2, color: '#a5e0fb' }); }
  if ((id === 'clip' || id === 'brush') && r.v >= 0 && r.work > 3 && (id === 'clip' ? chance(40) : moving && chance(14))) { const o = r.v * 3; furC.setRGB(p.C[o], p.C[o + 1], p.C[o + 2]); fx.emit('ball', v4.copy(h.point).addScaledVector(hitN, .06), v3.set((Math.random() - .5) * 1.4, .7 + Math.random(), (Math.random() - .5) * 1.4).addScaledVector(hitN, .8), { size: id === 'clip' ? .04 + Math.random() * .035 : .022, life: 1.5, g: -2.6, drag: 1.6, color: furC.clone(), squash: .75, spin: 3 }); }
  if (id === 'tonic' && chance(26)) fx.emit('ball', v4.copy(T.position), v3.copy(v1).multiplyScalar(-1.6).add(v2.set((Math.random() - .5), (Math.random() - .5), 0)), { size: .02, life: .4, g: 0, color: '#d9ccff' });
  return r.work > 0 || moving;
}
function groomFrame(dt) {
  const using = work(dt), p = job.pet, was = job.stress > .45; job.frame(dt, real(), using && !!stroke);
  for (const [k, a] of job.ev.splice(0)) {
    if (k === 'knot') { A.play('pop'); p.at(a, .05, v4).applyMatrix4(p.mesh.matrixWorld); fx.burst('ball', v4, 6, 1.1, { size: .03, life: .8, color: '#6b4632', g: -4 }); }
    if (k === 'upset') { A.play('miss'); A.play('voice', p.B.voice); p.excite = .7; stroke = null; toast(`${job.t.name} needs a breather`); }
    if (k === 'step') { A.play('step'); p.happy = 1.2; p.excite = .8; hearts(3); fx.burst('star', headAt(), 10, 1.8, { size: .075, life: 1, color: [PAL.yellow, PAL.mint, PAL.blue], g: -2.5, spin: 6 }); toolUI(); const j = job, nx = j.t.steps.find(s => !j.done.has(s)); if (tool === 'dress') options(); if (nx && a === tool) j.auto = setTimeout(() => { if (job === j && tool === a) useTool(nx); }, a === 'dress' ? 900 : 650); }
  }
  uiT -= dt; if (uiT < 0) { uiT = .16; toolUI(); moodUI(); } if (view.turn) { view.spinV = 0; view.spin += view.turn * dt * 2.3; } if (!spinDrag) { view.spin += view.spinV * dt; view.spinV *= Math.exp(-dt * 3.4); if (tool === 'nails' || view.face) { const h = Math.round(view.spin / 6.28319) * 6.28319 - (view.face ? .4 : 0); view.spin += (h - view.spin) * (1 - Math.exp(-dt * 6)); } }
  const ph = job.nailPhase(), show = tool === 'nails'; p.nails.forEach((n, i) => { const g = rings[i]; g.visible = show && n.long && !n.cut; if (g.visible) { nailAt(n, g.position); g.quaternion.copy(cam.quaternion); g.scale.setScalar(ph.ok ? 1 + Math.sin(clock * 9) * .08 : .62); g.material.color.set(ph.ok ? '#18a874' : '#ff4a3a'); } }); p.root.rotation.z = show && !ph.ok ? Math.sin(clock * 34) * .035 : 0; p.root.rotation.y = show && !ph.ok ? Math.sin(clock * 27) * .05 : 0;
}
let uiT = 0;

/* ---------- loop ---------- */
let prev = 0, slow = 0, frames = 0;
export function step(dt) {
  clock += dt; if (screen === 'groom' && job && $('sheet').hidden) groomFrame(dt); else if (screen !== 'groom') { hideTools(); rings.forEach(r => r.visible = false); if (!spinDrag) view.spin *= Math.exp(-dt * 2); } W.table.rotation.y = screen === 'groom' ? view.spin : view.spin * .3; moveCamera(dt);
  jane.tick(clock, dt); dot.update(dt); waiting.forEach(w => { if (w.pet.root.visible && w.pet !== job?.pet) w.pet.update(dt); }); if (job) job.pet.update(dt, !!stroke || tool === 'nails'); W.clouds.position.x = Math.sin(clock * .012) * 9;
  for (const [id, g] of W.decor) { const a = g.anim; if (a?.swing && !calmMotion) a.swing.forEach((s, i) => s.rotation.x = Math.sin(clock * 1.7 + i * 1.9) * .24); if (a?.see) a.see.rotation.z = Math.sin(clock * .8) * .17; if (a?.bob) { a.bob.rotation.x = Math.sin(clock * 2.3) * .09; } if (a?.spray && Math.random() < dt * 26) { fx.emit('ball', v4.copy(a.spray).add(g.position), v3.set((Math.random() - .5) * 1.5, 2.6, (Math.random() - .5) * 1.5), { size: .045, life: 1.1, g: -6, color: '#9fdcfb' }); } if (g.pop !== undefined) { g.pop += dt * 1.7; const x = Math.min(1, g.pop); g.scale.setScalar(Math.max(.01, 1 - Math.pow(2, -9 * x) * Math.cos(x * 11))); if (x === 1) { g.scale.setScalar(1); delete g.pop; } } }
  fx.update(dt);
}
function loop(now) { requestAnimationFrame(loop); if (document.hidden || window.game.paused) { prev = now; return; } const raw = (now - prev) / 1000, dt = Math.min(.05, raw); prev = now; step(dt); R.render(scene, cam);
  if (screen !== 'title' && raw < .5) { frames++; slow += raw; if (frames === 90) { const a = slow / 90; frames = slow = 0; if (a > .026 && ratio > 1) { ratio = Math.max(1, ratio - .35); resize(); } else if (a > .034 && R.shadowMap.enabled && ratio <= 1) { W.sun.castShadow = false; } } } }

/* ---------- start ---------- */
(async () => {
  const bar = (x, t) => { $('load').style.width = x + '%'; if (t) $('loadText').textContent = t; }; bar(30, 'Mowing the grass'); resize(); await wait(20);
  dot = new Pet('corgi', 1, 5); dot.wear('bandana', '#ff7059'); scene.add(dot.root); S.decor.forEach(id => addDecor(id)); A.sound.fx = S.opts.fx; A.sound.music = S.opts.music; soundIcon(); goHome(); setScreen('title'); bar(55, 'Waking up the pets'); await wait(20); await fillQueue(); bar(90); moveCamera(0, true); step(.016); R.render(scene, cam); requestAnimationFrame(t => { prev = t; loop(t); });
  bar(100); const b = $('play'); $('loadText').textContent = S.groomed ? 'Keep playing' : 'Play'; b.disabled = false; b.classList.add('go'); window.ready = true; dispatchEvent(new Event('game-ready')); b.onclick = () => { A.start(); A.play('step'); goHome(); fillQueue(); };
  install.onChange = installUI; installUI(); registerWorker(() => screen === 'title');
})().catch(e => { console.error(e); window.failed(); });
window.game = { S, scene, view, get job() { return job; }, get tool() { return tool; }, get screen() { return screen; }, step, render: () => R.render(scene, cam), useTool, cam, waiting: () => waiting, openTicket, openShop, addDecor, fillQueue, hud };
