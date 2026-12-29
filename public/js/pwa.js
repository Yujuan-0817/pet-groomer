// Installing the game as an app, playing offline, and sharing.
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let offer = null;

export const install = {
  onChange: null,
  get ready() { return !!offer; },
  // iPhones and iPads never offer an install button, so tell people where theirs is.
  hint: iOS && !standalone ? 'To install, tap Share in your browser, then Add to Home Screen.' : '',
  async prompt() { const o = offer; if (!o) return; offer = null; this.onChange?.(); o.prompt(); await o.userChoice; },
};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; install.onChange?.(); });
addEventListener('appinstalled', () => { offer = null; install.onChange?.(); });

/* The worker (sw.js) only exists in the built site, so nothing is cached while you edit files in public/. */
export function registerWorker(canReload) {
  if (!('serviceWorker' in navigator)) return;
  const updating = !!navigator.serviceWorker.controller; let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating && !done && canReload()) { done = true; location.reload(); } });
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(reg => {
    const check = () => reg.update().catch(() => { });      // register() alone doesn't look for a new version
    if (updating) check(); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }, () => { });
  if (standalone) navigator.storage?.persist?.().catch(() => { });     // ask the browser not to clear saved progress
}

export async function sharePicture(dataUrl, name) {
  const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), c => c.charCodeAt(0)), file = new File([bytes], name, { type: 'image/jpeg' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') throw e; } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export const shareGame = navigator.share ? () => navigator.share({ title: document.title, text: 'Muddy pets go in. Fluffy pets come out.', url: location.origin }).catch(() => { }) : null;
