'use strict';

// Attach the game UI once. Keyboard and pointer inputs are independent owners.
function installCakeControls({drive, playing, resize, help}) {
  const root = document.documentElement;
  const full = document.getElementById('full');
  const stage = document.getElementById('stage');
  const pad = document.getElementById('touch');
  const pressed = new Map();
  const mobile = () => navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches;

  function input(id, key) {
    if (key && !playing()) return;
    const prior = pressed.get(id);
    if (prior === key) return;
    pressed.delete(id);
    if (prior && ![...pressed.values()].includes(prior)) drive(prior, false);
    if (key) {
      pressed.set(id, key);
      drive(key, true);
    }
  }
  function clear() {
    const held = new Set(pressed.values());
    pressed.clear();
    for (const key of held) drive(key, false);
  }

  function cancel(e) { if (e.cancelable) e.preventDefault(); }
  const active = {passive:false, capture:true};
  // Safari can handle a second touch as a page gesture despite the viewport
  // declaration. Leave dialog scrolling and the rest of GamePodu alone.
  for (const name of ['gesturestart','gesturechange','gestureend','dblclick']) {
    document.addEventListener(name, e => {
      if (!e.target.closest?.('.dialog') || e.type !== 'dblclick') cancel(e);
    }, active);
  }
  document.addEventListener('touchmove', e => {
    if (e.touches.length > 1 || (playing() && !e.target.closest?.('.dialog'))) cancel(e);
  }, active);
  pad.addEventListener('contextmenu', cancel);
  pad.addEventListener('dragstart', cancel);

  const keyAt = el => el?.closest?.('button[data-key]')?.dataset.key;
  if (window.PointerEvent) {
    pad.addEventListener('pointerdown', e => {
      const key = keyAt(e.target);
      if (!key || !playing() || e.button !== 0) return;
      cancel(e);
      try { pad.setPointerCapture(e.pointerId); } catch {}
      input(e.pointerId, key);
    });
    // A thumb can slide across the two arrows while a second finger holds gas.
    pad.addEventListener('pointermove', e => {
      const held = pressed.get(e.pointerId);
      if (held !== 'left' && held !== 'right') return;
      const next = keyAt(document.elementFromPoint(e.clientX, e.clientY));
      if (next === 'left' || next === 'right') input(e.pointerId, next);
    });
    const release = e => input(e.pointerId);
    for (const name of ['pointerup','pointercancel']) window.addEventListener(name,release,true);
    pad.addEventListener('lostpointercapture', e => { if (e.target === pad) release(e); });
    // Suppress synthesized clicks and double-tap zoom on the driving pad.
    for (const name of ['touchstart','touchend']) pad.addEventListener(name,cancel,active);
  } else {
    for (const name of ['touchstart','touchend','touchcancel']) {
      pad.addEventListener(name, e => {
        cancel(e);
        for (const touch of e.changedTouches)
          input(touch.identifier, name === 'touchstart' ? keyAt(touch.target) : undefined);
      }, active);
    }
  }
  // Reallocate framebuffers only when the actual playing area changes.
  let pending = false, width = 0, height = 0, density = 0;
  function fit() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const w = stage.clientWidth, h = stage.clientHeight, dpr = window.devicePixelRatio;
      if (!w || !h || (width === w && height === h && density === dpr)) return;
      width = w; height = h; density = dpr;
      resize(w,h);
    });
  }
  window.addEventListener('resize',fit);
  window.visualViewport?.addEventListener('resize',fit);
  window.addEventListener('orientationchange', () => { clear(); fit(); });
  window.addEventListener('pagehide',clear);
  window.addEventListener('pageshow',fit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);

  const installed = () => navigator.standalone === true ||
    matchMedia('(display-mode:standalone)').matches ||
    (matchMedia('(display-mode:fullscreen)').matches && !current());
  const current = () => document.fullscreenElement || document.webkitFullscreenElement;
  const apple = /iPhone|iPod|iPad/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const supported = () => (root.requestFullscreen && document.fullscreenEnabled !== false) ||
    (root.webkitRequestFullscreen && document.webkitFullscreenEnabled !== false);
  let attempted = false;
  function sync() {
    const on = !!current();
    full.hidden = !on && (installed() || (!supported() && !mobile()));
    full.title = on ? 'Exit full screen' : 'Full screen';
    full.setAttribute('aria-label',full.title);
    full.setAttribute('aria-pressed',String(on));
    full.querySelector('use').setAttribute('href',on ? '#contract' : '#expand');
    fit();
  }
  async function enter(manual) {
    if (current() || installed()) return;
    attempted = true;
    if (supported()) {
      try {
        if (root.requestFullscreen) await root.requestFullscreen({navigationUI:'hide'});
        else await root.webkitRequestFullscreen();
        sync();
        return;
      } catch { /* Browser or OS declined this request. Keep the game playable. */ }
    }
    if (manual && !current()) help(apple);
  }
  full.addEventListener('click', async () => {
    if (!current()) return enter(true);
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else await document.webkitExitFullscreen();
    } finally { sync(); }
  });
  for (const name of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(name,sync);
  sync();
  return {
    input, clear,
    // Must run directly in the Play tap, before loading fonts or the 3D scene.
    onPlay() { if (mobile() && !attempted && !installed() && supported()) enter(false); }
  };
}
