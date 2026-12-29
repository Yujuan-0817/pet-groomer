// A small second renderer that takes the photos: customer cards, goal looks, the album and shop pictures.
import * as THREE from 'three';
const BG = [['#ffd0c2', '#ffb3a2'], ['#c5ebff', '#97d6f7'], ['#ffeaa6', '#ffd75f'], ['#d7ccff', '#b9a6f7'], ['#c9f2e2', '#97dfc5']];
let r, scene, cam, floor, back; const B3 = new THREE.Box3(), C = new THREE.Vector3(), SZ = new THREE.Vector3();
function init() {
  r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.toneMapping = THREE.NeutralToneMapping; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, .1, 60);
  scene.add(new THREE.HemisphereLight('#f7faff', '#ffe6d2', 2.5)); const d = new THREE.DirectionalLight('#fff4e4', 2); d.position.set(3, 6, 6); scene.add(d);
  floor = new THREE.Mesh(new THREE.CircleGeometry(1.75, 48), new THREE.MeshBasicMaterial()); floor.rotation.x = -Math.PI / 2; scene.add(floor);
}
export function shot(obj, { bg = 0, angle = -.5, size = 300, pitch = .16, pet = null, pad = 1.12, zoom = null } = {}) {
  if (!r) init(); const par = obj.parent, p = obj.position.clone(), q = obj.quaternion.clone(), sc = obj.scale.clone(), hint = pet?.u.uHint.value; if (pet) pet.u.uHint.value = 0;
  r.setSize(size, size, false); const [a, b] = BG[bg % BG.length]; scene.background = new THREE.Color(a); floor.material.color.set(b); floor.visible = !!pet; scene.add(obj); obj.position.set(0, 0, 0); obj.rotation.set(0, angle, 0); obj.scale.setScalar(1);
  let R; if (pet) { const P = pet.geo.attributes.position.array; let top = 0, lo = 0, hi = 0; for (let i = 0; i < P.length; i += 3) { if (P[i + 1] > top) top = P[i + 1]; if (P[i + 2] < lo) lo = P[i + 2]; if (P[i + 2] > hi) hi = P[i + 2]; } if (pet.outfit.head) top += .22; C.set(0, top / 2, 0); R = Math.max(top * .56, (hi - lo) * .44, .95); }
  else { obj.updateMatrixWorld(true); B3.setFromObject(obj); B3.getCenter(C); B3.getSize(SZ); R = SZ.length() * .46; }
  if (zoom) { C.set(...zoom.at); R = zoom.r; }
  const d = R * pad / Math.tan(12 * Math.PI / 180); cam.position.set(C.x, C.y + Math.sin(pitch) * d, C.z + Math.cos(pitch) * d); cam.lookAt(C); r.render(scene, cam); const url = r.domElement.toDataURL('image/jpeg', .86);
  obj.removeFromParent(); if (par) par.add(obj); obj.position.copy(p); obj.quaternion.copy(q); obj.scale.copy(sc); if (pet) pet.u.uHint.value = hint; return url;
}
export const bgCount = BG.length;
