// Game data: breeds, tools, shop items, text.
// Every pet is sculpted from soft shapes: E = ellipsoid, C = tapered capsule.
// Shape options: c colour key, f longest fur, g region (0 body, 1 head, 2 legs, 3 tail),
// m mirrored left/right, h moves with the head, tl wags with the tail, k blend softness, sq flatten in z.
const E = (p, r, o) => ({ t: 0, p, r, ...o });
const C = (a, b, ra, rb, o) => ({ t: 1, a, b, ra, rb, sq: 1, ...o });

function quad(o) {
  const { bw = .5, bh = .47, bl = .72, by = .86, lr = .17, lx = .3, fz = .46, bz = -.46, fb = .1, fh = .06, fl = .06, chest = 'main', head: [hp, hr] } = o;
  return [
    E([0, by, 0], [bw, bh, bl], { c: 'main', f: fb, g: 0 }),
    E([0, by + .1, fz * .75], [bw * .9, bh, bl * .5], { c: chest, f: fb, g: 0, k: .16 }),
    C([lx, by - .12, fz], [lx, .16, fz], lr * 1.12, lr, { c: 'main', f: fl, g: 2, m: 1, k: .1 }),
    C([lx, by - .12, bz], [lx, .16, bz], lr * 1.3, lr, { c: 'main', f: fl, g: 2, m: 1, k: .12 }),
    E([lx, .125, fz + .07], [lr * 1.2, .13, lr * 1.4], { c: 'paw', f: 0, g: 2, m: 1, k: .05 }),
    E([lx, .125, bz + .07], [lr * 1.2, .13, lr * 1.4], { c: 'paw', f: 0, g: 2, m: 1, k: .05 }),
    E(hp, hr, { c: 'main', f: fh, g: 1, h: 1, k: .16 }),
  ];
}
const pointy = (x, y, z, len, r, f = .02, lean = .16) => C([x, y, z], [x + lean, y + len, z - .04], r, r * .3, { c: 'ear', f, g: 1, h: 1, m: 1, k: .07, sq: .5 });

export const BREEDS = {
  corgi: {
    name: 'Corgi', group: 'Dog', voice: 1,
    coats: [
      { main: '#f7b571', chest: '#fffaf2', muzzle: '#fffaf2', paw: '#fffaf2', ear: '#e58f3c', inner: '#ffc2b8', tail: '#f6b56d' },
      { main: '#5a4a52', chest: '#fffaf2', muzzle: '#fffaf2', paw: '#fffaf2', ear: '#4a3b44', inner: '#ffc2b8', tail: '#6d5a62' },
      { main: '#d9784f', chest: '#fff4e6', muzzle: '#fff4e6', paw: '#fff4e6', ear: '#c4663f', inner: '#ffc2b8', tail: '#e38f68' }],
    prims: [...quad({ by: .66, bl: .86, bw: .5, bh: .43, fz: .56, bz: -.56, lr: .165, fb: .15, fh: .07, fl: .07, chest: 'chest', head: [[0, 1.36, .74], [.58, .5, .5]] }),
      E([0, 1.2, 1.16], [.25, .19, .25], { c: 'muzzle', f: 0, g: 1, h: 1, k: .12 }),
      pointy(.32, 1.68, .68, .42, .2),
      E([0, .84, -.93], [.2, .19, .2], { c: 'tail', f: .16, g: 3, tl: 1, k: .08 })],
    paint: [{ p: [0, 1.62, 1.1], r: [.11, .5, .4], c: 'chest' }, { p: [0, .3, 0], r: [.44, .24, .9], c: 'chest' }, { p: [.42, 1.95, .8], r: [.13, .26, .3], c: 'inner', front: 1, m: 1 }],
    eye: [.25, 1.42], nose: [0, 1.3, .1], neck: [0, 1.0, .52, .75], clip: 1, tuft: 9,
  },
  tabby: {
    name: 'Tabby cat', group: 'Cat', voice: 2,
    coats: [
      { main: '#f5a65b', chest: '#fff3e2', muzzle: '#fff3e2', paw: '#fff3e2', ear: '#f0994a', inner: '#ffb9b0', tail: '#f5a65b', stripe: '#d97a32' },
      { main: '#a9a6b5', chest: '#f6f4fa', muzzle: '#f6f4fa', paw: '#f6f4fa', ear: '#9b98a8', inner: '#ffb9b0', tail: '#a9a6b5', stripe: '#747086' },
      { main: '#fbe3c4', chest: '#fffaf2', muzzle: '#fffaf2', paw: '#c9977a', ear: '#b98468', inner: '#ffb9b0', tail: '#c9977a', stripe: '#e9c49c' }],
    prims: [...quad({ by: .78, bl: .66, bw: .42, bh: .4, lr: .14, lx: .25, fz: .42, bz: -.42, fb: .06, fh: .04, fl: .03, head: [[0, 1.44, .56], [.6, .5, .48]] }),
      E([.12, 1.27, .98], [.16, .13, .13], { c: 'muzzle', f: 0, g: 1, h: 1, m: 1, k: .08 }),
      pointy(.34, 1.76, .5, .3, .2, 0, .08),
      C([0, .92, -.62], [0, 1.25, -1.02], .11, .11, { c: 'tail', f: .06, g: 3, tl: 1, k: .08 }),
      C([0, 1.25, -1.02], [.1, 1.72, -.96], .11, .12, { c: 'tail', f: .06, g: 3, tl: 1, k: .06 })],
    paint: [{ p: [0, .72, .62], r: [.28, .4, .3], c: 'chest' }, { p: [.4, 1.98, .62], r: [.13, .2, .3], c: 'inner', front: 1, m: 1 }],
    stripes: 1, eye: [.27, 1.48], nose: [0, 1.37, .07], pink: 1, whiskers: 1, neck: [0, 1.04, .42, .8], tuft: 12,
  },
  bunny: {
    name: 'Angora bunny', group: 'Small pet', voice: 3,
    coats: [
      { main: '#fff6ee', chest: '#ffffff', muzzle: '#ffffff', paw: '#ffffff', ear: '#fbe9dd', inner: '#ffb5c0', tail: '#ffffff' },
      { main: '#c9a68c', chest: '#f7eadf', muzzle: '#f7eadf', paw: '#f7eadf', ear: '#b8937a', inner: '#ffb5c0', tail: '#fffaf4' },
      { main: '#bdb8cc', chest: '#f3f1f8', muzzle: '#f3f1f8', paw: '#f3f1f8', ear: '#a9a3bb', inner: '#ffb5c0', tail: '#ffffff' }],
    prims: [...quad({ by: .6, bl: .6, bw: .5, bh: .47, lr: .14, lx: .28, fz: .42, bz: -.3, fb: .22, fh: .1, fl: .06, head: [[0, 1.24, .5], [.5, .46, .45]] }),
      E([.1, 1.08, .9], [.14, .12, .12], { c: 'muzzle', f: 0, g: 1, h: 1, m: 1, k: .08 }),
      C([.2, 1.6, .42], [.34, 2.32, .26], .13, .13, { c: 'ear', f: .03, g: 1, h: 1, m: 1, k: .06, sq: .55 }),
      E([0, .66, -.68], [.19, .19, .18], { c: 'tail', f: .16, g: 3, tl: 1, k: .05 })],
    paint: [{ p: [.29, 2.02, .4], r: [.09, .4, .24], c: 'inner', front: 1, m: 1 }],
    eye: [.25, 1.28], nose: [0, 1.17, .055], pink: 1, neck: [0, .88, .4, .7], clip: 1, tuft: 8,
  },
  pom: {
    name: 'Pomeranian', group: 'Dog', voice: 3,
    coats: [
      { main: '#ffc27a', chest: '#fff0d8', muzzle: '#fff0d8', paw: '#fff0d8', ear: '#f0a65a', inner: '#ffc2b8', tail: '#ffe0b3' },
      { main: '#fff8ef', chest: '#ffffff', muzzle: '#ffffff', paw: '#ffffff', ear: '#fbe6d4', inner: '#ffc2b8', tail: '#ffffff' },
      { main: '#8a6455', chest: '#d9b49c', muzzle: '#d9b49c', paw: '#d9b49c', ear: '#75503f', inner: '#e8a898', tail: '#a87c69' }],
    prims: [...quad({ by: .74, bl: .5, bw: .46, bh: .45, lr: .12, lx: .24, fz: .32, bz: -.3, fb: .28, fh: .2, fl: .06, chest: 'chest', head: [[0, 1.34, .44], [.46, .42, .4]] }),
      E([0, 1.22, .82], [.17, .14, .18], { c: 'muzzle', f: 0, g: 1, h: 1, k: .1 }),
      pointy(.25, 1.66, .4, .26, .13, .03, .07),
      E([0, 1.12, -.55], [.24, .3, .2], { c: 'tail', f: .26, g: 3, tl: 1, k: .1 })],
    paint: [{ p: [.3, 1.86, .5], r: [.08, .16, .2], c: 'inner', front: 1, m: 1 }],
    eye: [.19, 1.38], nose: [0, 1.29, .075], neck: [0, 1.0, .34, .7], clip: 1, tuft: 7,
  },
  cloudsheep: {
    name: 'Cloud sheep', group: 'Fantasy', voice: 4, unlock: 2,
    coats: [
      { main: '#f3f6ff', chest: '#ffffff', muzzle: '#8f7fb5', paw: '#7d6da3', ear: '#8f7fb5', inner: '#ffc2d4', tail: '#ffffff', face: '#a797cc' },
      { main: '#ffd9e6', chest: '#fff0f5', muzzle: '#b0708a', paw: '#a3627c', ear: '#b0708a', inner: '#ffc2d4', tail: '#fff0f5', face: '#c98aa2' },
      { main: '#c9e8ff', chest: '#e8f6ff', muzzle: '#5b7fa6', paw: '#4c7096', ear: '#5b7fa6', inner: '#ffc2d4', tail: '#ffffff', face: '#7599bf' }],
    prims: [...quad({ by: .84, bl: .62, bw: .5, bh: .46, lr: .12, lx: .27, fz: .36, bz: -.36, fb: .36, fh: 0, fl: .02, head: [[0, 1.38, .72], [.38, .42, .36]] }),
      E([0, 1.24, 1.02], [.2, .17, .14], { c: 'muzzle', f: 0, g: 1, h: 1, k: .1 }),
      E([0, 1.74, .6], [.34, .22, .28], { c: 'main', f: .26, g: 1, h: 1, k: .06 }),
      C([.32, 1.48, .66], [.68, 1.36, .66], .1, .07, { c: 'ear', f: 0, g: 1, h: 1, m: 1, k: .05, sq: .6 }),
      E([0, 1.0, -.68], [.17, .17, .15], { c: 'tail', f: .2, g: 3, tl: 1, k: .05 })],
    paint: [{ p: [0, 1.32, .86], r: [.42, .4, .4], c: 'face' }, { p: [.2, .3, .1], r: [.3, .3, .8], c: 'paw', m: 1 }],
    eye: [.2, 1.44], nose: [0, 1.3, .06], horns: 'curl', neck: [0, 1.06, .5, .9], clip: 1, tuft: 4.2,
  },
  poodle: {
    name: 'Poodle', group: 'Dog', voice: 1, unlock: 3,
    coats: [
      { main: '#e9b08e', chest: '#f3c6a8', muzzle: '#f3c6a8', paw: '#f3c6a8', ear: '#d9966f', inner: '#ffb9b0', tail: '#e9b08e' },
      { main: '#f7f3f0', chest: '#ffffff', muzzle: '#ffffff', paw: '#ffffff', ear: '#ece4df', inner: '#ffb9b0', tail: '#ffffff' },
      { main: '#6a5a66', chest: '#7e6c79', muzzle: '#7e6c79', paw: '#7e6c79', ear: '#5a4a56', inner: '#e8a898', tail: '#6a5a66' }],
    prims: [...quad({ by: 1.0, bl: .6, bw: .39, bh: .38, lr: .13, lx: .24, fz: .38, bz: -.38, fb: .2, fh: .1, fl: .16, head: [[0, 1.68, .6], [.4, .38, .38]] }),
      E([0, 1.56, 1.0], [.17, .15, .25], { c: 'muzzle', f: 0, g: 1, h: 1, k: .1 }),
      E([0, 2.02, .52], [.3, .2, .27], { c: 'main', f: .2, g: 1, h: 1, k: .1 }),
      C([.38, 1.78, .54], [.54, 1.24, .54], .13, .17, { c: 'ear', f: .16, g: 1, h: 1, m: 1, k: .05, sq: .7 }),
      C([0, 1.14, -.55], [0, 1.45, -.78], .07, .06, { c: 'tail', f: 0, g: 3, tl: 1, k: .05 }),
      E([0, 1.6, -.84], [.16, .16, .16], { c: 'tail', f: .18, g: 3, tl: 1, k: .03 })],
    paint: [], eye: [.18, 1.74], nose: [0, 1.65, .075], neck: [0, 1.32, .44, .7], clip: 1, tuft: 6.5,
  },
  guinea: {
    name: 'Guinea pig', group: 'Small pet', voice: 3, unlock: 4,
    coats: [
      { main: '#fff7ec', chest: '#f0a860', muzzle: '#fff7ec', paw: '#ffc9b5', ear: '#8a5f4c', inner: '#ffb5a6', tail: '#8a5f4c', patch: '#8a5f4c' },
      { main: '#e9b678', chest: '#fff4e4', muzzle: '#fff4e4', paw: '#ffc9b5', ear: '#c98f52', inner: '#ffb5a6', tail: '#fff4e4', patch: '#fff4e4' }],
    prims: [
      E([0, .56, -.2], [.56, .5, .74], { c: 'main', f: .2, g: 0 }),
      E([0, .76, .52], [.5, .48, .5], { c: 'main', f: .08, g: 1, h: 1, k: .3 }),
      E([0, .62, .94], [.24, .2, .16], { c: 'muzzle', f: 0, g: 1, h: 1, k: .12 }),
      E([.42, 1.04, .38], [.17, .15, .07], { c: 'ear', f: 0, g: 1, h: 1, m: 1, k: .05 }),
      E([.32, .11, .52], [.14, .11, .2], { c: 'paw', f: 0, g: 2, m: 1, k: .05 }),
      E([.36, .11, -.5], [.15, .11, .22], { c: 'paw', f: 0, g: 2, m: 1, k: .05 }),
      E([0, .62, -.86], [.24, .26, .16], { c: 'tail', f: .22, g: 3, tl: 1, k: .2 })],
    paint: [{ p: [.42, .86, .62], r: [.34, .5, .4], c: 'chest', only: 1 }, { p: [-.42, .8, -.1], r: [.5, .6, .34], c: 'patch', only: 1 }, { p: [.3, .8, -.66], r: [.5, .5, .3], c: 'chest', only: 1 }],
    eye: [.29, .88], nose: [0, .74, .06], pink: 1, neck: [0, .62, .2, .25], clip: 1, tuft: 7, paws: [.32, .52],
  },
  dragon: {
    name: 'Fluff dragon', group: 'Fantasy', voice: 4, unlock: 5,
    coats: [
      { main: '#86d9bb', chest: '#fff0b8', muzzle: '#a5e8cf', paw: '#6cc7a7', ear: '#6cc7a7', inner: '#ff9d86', tail: '#ff9d6e', mane: '#ff9d6e' },
      { main: '#b9a3f0', chest: '#ffe3ef', muzzle: '#cfbdf8', paw: '#a28ae0', ear: '#a28ae0', inner: '#ffd24d', tail: '#ffd873', mane: '#ffd873' },
      { main: '#ff9f96', chest: '#fff0dc', muzzle: '#ffb9b0', paw: '#f0857b', ear: '#f0857b', inner: '#8fd9f0', tail: '#8fd0f5', mane: '#8fd0f5' }],
    prims: [...quad({ by: .8, bl: .62, bw: .47, bh: .47, lr: .17, lx: .29, fz: .38, bz: -.38, fb: .05, fh: .02, fl: .02, head: [[0, 1.52, .56], [.55, .48, .46]] }),
      E([0, 1.36, .98], [.32, .2, .24], { c: 'muzzle', f: 0, g: 1, h: 1, k: .12 }),
      E([0, 1.96, .42], [.2, .18, .28], { c: 'mane', f: .2, g: 1, h: 1, k: .06 }),
      E([0, 1.2, -.02], [.4, .3, .34], { c: 'mane', f: .24, g: 0, k: .1 }),
      E([0, 1.2, -.44], [.24, .22, .3], { c: 'mane', f: .2, g: 0, k: .1 }),
      C([.42, 1.7, .4], [.82, 1.86, .3], .1, .04, { c: 'ear', f: 0, g: 1, h: 1, m: 1, k: .05, sq: .5 }),
      C([0, .74, -.55], [0, .5, -1.05], .26, .16, { c: 'main', f: .02, g: 0, k: .1 }),
      C([0, .5, -1.05], [0, .7, -1.36], .15, .09, { c: 'main', f: .02, g: 3, tl: 1, k: .06 }),
      E([0, .92, -1.44], [.16, .2, .16], { c: 'tail', f: .2, g: 3, tl: 1, k: .05 })],
    paint: [{ p: [0, .66, .56], r: [.34, .5, .36], c: 'chest' }],
    eye: [.26, 1.62], nose: [.09, 1.46, .03], horns: 'up', wings: 1, neck: [0, 1.1, .4, .75], clip: 1, tuft: 6,
  },
  persian: {
    name: 'Persian cat', group: 'Cat', voice: 2, unlock: 6,
    coats: [
      { main: '#d8d3e0', chest: '#f5f2f8', muzzle: '#f5f2f8', paw: '#f5f2f8', ear: '#c0b9cc', inner: '#ffb9b0', tail: '#e9e5ef' },
      { main: '#ffd9ae', chest: '#fff2df', muzzle: '#fff2df', paw: '#fff2df', ear: '#f2c08c', inner: '#ffb9b0', tail: '#ffe8cc' }],
    prims: [...quad({ by: .74, bl: .6, bw: .46, bh: .42, lr: .15, lx: .27, fz: .38, bz: -.36, fb: .28, fh: .15, fl: .1, chest: 'chest', head: [[0, 1.4, .5], [.55, .46, .42]] }),
      E([.11, 1.23, .86], [.16, .13, .12], { c: 'muzzle', f: 0, g: 1, h: 1, m: 1, k: .08 }),
      pointy(.36, 1.72, .46, .2, .16, .02, .06),
      C([0, .84, -.55], [0, 1.05, -.98], .17, .2, { c: 'tail', f: .24, g: 3, tl: 1, k: .08 }),
      C([0, 1.05, -.98], [.06, 1.42, -1.02], .2, .17, { c: 'tail', f: .24, g: 3, tl: 1, k: .08 })],
    paint: [{ p: [.41, 1.88, .56], r: [.09, .14, .2], c: 'inner', front: 1, m: 1 }],
    eye: [.25, 1.42], nose: [0, 1.33, .06], pink: 1, whiskers: 1, neck: [0, 1.0, .36, .75], clip: 1, tuft: 7,
  },
  sheepdog: {
    name: 'Sheepdog', group: 'Dog', voice: 0, unlock: 7,
    coats: [
      { main: '#8f98ab', chest: '#fbfaf8', muzzle: '#fbfaf8', paw: '#fbfaf8', ear: '#7a8397', inner: '#ffb9b0', tail: '#8f98ab', face: '#fbfaf8' },
      { main: '#b98d6b', chest: '#fff6ea', muzzle: '#fff6ea', paw: '#fff6ea', ear: '#a17556', inner: '#ffb9b0', tail: '#b98d6b', face: '#fff6ea' }],
    prims: [...quad({ by: .94, bl: .72, bw: .5, bh: .48, lr: .18, lx: .3, fz: .46, bz: -.46, fb: .32, fh: .24, fl: .18, chest: 'chest', head: [[0, 1.68, .68], [.52, .47, .46]] }),
      E([0, 1.5, 1.1], [.25, .19, .22], { c: 'muzzle', f: .03, g: 1, h: 1, k: .12 }),
      C([.44, 1.84, .6], [.62, 1.36, .62], .14, .16, { c: 'ear', f: .12, g: 1, h: 1, m: 1, k: .06, sq: .7 }),
      E([0, 1.12, -.82], [.18, .18, .2], { c: 'tail', f: .28, g: 3, tl: 1, k: .08 })],
    paint: [{ p: [0, 1.8, .95], r: [.46, .55, .42], c: 'face' }],
    eye: [.22, 1.74], nose: [0, 1.6, .1], fringe: 1, neck: [0, 1.26, .48, .75], clip: 1, tuft: 5.5,
  },
  moonfox: {
    name: 'Moon fox', group: 'Fantasy', voice: 2, unlock: 8,
    coats: [
      { main: '#8b98e6', chest: '#eef0ff', muzzle: '#eef0ff', paw: '#4b56a8', ear: '#4b56a8', inner: '#ffb3d1', tail: '#8b98e6', tip: '#ffe9a3', mark: '#ffe9a3' },
      { main: '#e58fb8', chest: '#fff3f8', muzzle: '#fff3f8', paw: '#b25c8a', ear: '#b25c8a', inner: '#ffe0b0', tail: '#e58fb8', tip: '#c9f0ff', mark: '#c9f0ff' }],
    prims: [...quad({ by: .8, bl: .6, bw: .4, bh: .38, lr: .13, lx: .24, fz: .4, bz: -.38, fb: .14, fh: .07, fl: .04, chest: 'chest', head: [[0, 1.48, .56], [.54, .45, .44]] }),
      E([0, 1.33, .98], [.17, .13, .22], { c: 'muzzle', f: 0, g: 1, h: 1, k: .13 }),
      pointy(.32, 1.76, .5, .52, .2, .02, .16),
      C([0, .9, -.5], [0, 1.4, -1.0], .12, .2, { c: 'tail', f: .16, g: 3, tl: 1, k: .06 }),
      E([0, 1.68, -1.06], [.17, .24, .17], { c: 'tip', f: .16, g: 3, tl: 1, k: .08 }),
      C([.05, .86, -.5], [.48, 1.14, -1.0], .1, .17, { c: 'tail', f: .15, g: 3, tl: 1, m: 1, k: .05 }),
      E([.66, 1.36, -1.06], [.16, .2, .16], { c: 'tip', f: .15, g: 3, tl: 1, m: 1, k: .08 })],
    paint: [{ p: [0, 1.78, .92], r: [.1, .13, .3], c: 'mark' }, { p: [.4, 2.02, .62], r: [.12, .3, .3], c: 'inner', front: 1, m: 1 }],
    eye: [.24, 1.52], nose: [0, 1.4, .06], neck: [0, 1.1, .42, .75], clip: 1, tuft: 8,
  },
};
export const START_BREEDS = ['corgi', 'tabby', 'bunny', 'pom'];

export const LEVELS = [0, 4, 12, 20, 29, 39, 50, 62, 80, 100];      // total stars for level 1, 2, 3...
export const REGIONS = ['body', 'head', 'legs', 'tail'];
export const LV = [.2, .58, 1];                                      // short, medium, fluffy

export const DYES = [
  { id: 'pink', name: 'Pink', hex: '#ff86b3' }, { id: 'coral', name: 'Coral', hex: '#ff7059' },
  { id: 'sunny', name: 'Yellow', hex: '#ffcf33' }, { id: 'mint', name: 'Mint', hex: '#5fd6ab' },
  { id: 'sky', name: 'Sky blue', hex: '#4fbaf2' }, { id: 'lilac', name: 'Lilac', hex: '#a987f0' }];

export const CUTS = [
  { name: 'Lion cut', t: [0, 2, 0, 2] }, { name: 'Teddy trim', t: [1, 1, 1, 2] },
  { name: 'Summer crop', t: [0, 0, 0, 0] }, { name: 'Puffball cut', t: [1, 2, 0, 2] },
  { name: 'Neat, even trim', t: [1, 1, 0, 1] }, { name: 'Big hairdo', t: [0, 2, 1, 2] }];

export const STEPS = {
  brush: { name: 'Brush', tip: 'Brush out every knot', prog: 'Tangles' },
  soap: { name: 'Shampoo', tip: 'Scrub up a full coat of foam', prog: 'Foam' },
  rinse: { name: 'Rinse', tip: 'Spray all the foam away', prog: 'Rinse' },
  dry: { name: 'Dry', tip: 'Blow-dry until fluffy', prog: 'Dry' },
  clip: { name: 'Clip', tip: 'Blue stripes need the short comb, yellow the medium', prog: 'Haircut' },
  nails: { name: 'Nails', tip: 'Tap a nail while the paw is still', prog: 'Nails' },
  dye: { name: 'Dye', tip: 'Pick the color and paint the marked fur', prog: 'Dye' },
  dress: { name: 'Dress up', tip: 'Add what the photo shows', prog: 'Outfit' },
};
export const ORDER = Object.keys(STEPS);

export const TOOLS = [
  { id: 'brush', name: 'Brush', perks: ['Paddle brush', 'Wide bristles', 'Silky glide', 'Tangle tamer'] },
  { id: 'soap', name: 'Shampoo sponge', perks: ['Plain sponge', 'Extra bubbles', 'Berry foam', 'Bubble machine'] },
  { id: 'rinse', name: 'Shower', perks: ['Garden sprayer', 'Rain shower', 'Wide spray', 'Splash park jet'] },
  { id: 'dry', name: 'Dryer', perks: ['Hand dryer', 'Quiet motor', 'Warm breeze', 'Whirlwind'] },
  { id: 'clip', name: 'Clippers', perks: ['Basic clippers', 'Sharp blade', 'Wide blade', 'Pro clippers'] },
  { id: 'nails', name: 'Nail clippers', perks: ['Basic snips', 'Soft grip', 'Calming handle', 'Steady paw'] },
  { id: 'treats', name: 'Treat jar', perks: ['3 treats per pet', '4 treats per pet', '5 treats per pet', '6 treats per pet'] }];
export const TOOL_COST = [60, 140, 260];

export const ACCESSORIES = [
  { id: 'bow', name: 'Bow', slot: 'head' }, { id: 'bandana', name: 'Bandana', slot: 'neck' }, { id: 'collar', name: 'Bell collar', slot: 'neck' },
  { id: 'party', name: 'Party hat', slot: 'head', cost: 40 }, { id: 'daisy', name: 'Daisy crown', slot: 'head', cost: 60 },
  { id: 'glasses', name: 'Round glasses', slot: 'face', cost: 75 }, { id: 'propeller', name: 'Propeller cap', slot: 'head', cost: 95, level: 3 },
  { id: 'cape', name: 'Hero cape', slot: 'neck', cost: 120, level: 4 }, { id: 'crown', name: 'Tiny crown', slot: 'head', cost: 160, level: 5 }];

export const DECOR = [
  { id: 'bunting', name: 'Bunting', cost: 45 }, { id: 'duck', name: 'Spring duck', cost: 60 },
  { id: 'sandbox', name: 'Sandbox', cost: 80 }, { id: 'seesaw', name: 'Seesaw', cost: 100 },
  { id: 'slide', name: 'Slide', cost: 140 }, { id: 'swings', name: 'Swings', cost: 170 },
  { id: 'picnic', name: 'Picnic table', cost: 120 }, { id: 'dome', name: 'Climbing dome', cost: 210 },
  { id: 'fountain', name: 'Splash fountain', cost: 260 }, { id: 'treehouse', name: 'Treehouse', cost: 380 }];

export const NAMES = ['Pickle', 'Waffles', 'Mochi', 'Pepper', 'Noodle', 'Olive', 'Bean', 'Peaches', 'Ziggy', 'Clover', 'Tofu', 'Maple', 'Button', 'Miso', 'Figgy', 'Pudding', 'Juno', 'Radish', 'Truffle', 'Sprout', 'Domino', 'Poppy', 'Gizmo', 'Marble'];
export const STORIES = [
  'Went down the slide and straight into a puddle.', 'Dug to the bottom of the sandbox. There was mud.',
  'Rolled all the way down the grassy hill.', 'Won the seesaw. Lost to the mud under it.',
  'Chased the sprinkler, then the flower bed.', 'Napped under the hedge and brought some of it back.',
  'Splashed through every puddle on the way here.', 'Helped plant the tulips. Then helped dig them up.'];
export const BIG_DAY = ['has a birthday party at the picnic table today.', 'is having a class photo taken by the swings.', 'is meeting a new friend at the park gate.', 'wants to look sharp for Grandma.', 'is entering the best-in-playground show.'];
