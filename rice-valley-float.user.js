// ==UserScript==
// @name         Rice Valley Float
// @namespace    https://github.com/rebroad/rice-valley-float
// @version      1.0.0
// @description  Hold E to rise and Q to descend in Rain in the Rice Valley.
// @match        https://rain-in-the-rice-valley.cheekycress64.chatgpt.site/*
// @run-at       document-idle
// @grant        none
// @sandbox      raw
// @inject-into  page
// ==/UserScript==

(() => {
  'use strict';
  const installed = Symbol.for('rebroad.rice-valley-float');
  const ceiling = 30;
  let attempts = 0;

  function connect() {
    const game = window.valley;
    if (!game) {
      if (++attempts < 600) setTimeout(connect, 200);
      else console.warn('Rice Valley Float: game unavailable after two minutes.');
      return;
    }
    const { ctrl, camera } = game;
    if (typeof ctrl?.update !== 'function' || typeof ctrl.state !== 'function' ||
        !Number.isFinite(camera?.position?.y)) {
      console.warn('Rice Valley Float: unsupported game controller.');
      return;
    }
    if (ctrl[installed]) return;
    const update = ctrl.update;
    const keys = new Set();
    let height = 0;
    let place = ctrl.state().place;
    const hud = document.createElement('div');
    hud.style.cssText = 'position:fixed;bottom:9%;left:50%;transform:translateX(-50%);' +
      'z-index:2147483647;pointer-events:none;background:#102821dc;color:#f2faef;' +
      'border-radius:20px;padding:8px 16px;font:14px system-ui;transition:opacity .25s';
    document.body.appendChild(hud);
    let timer;
    function show(message, duration = 1300) {
      hud.textContent = message;
      hud.style.opacity = '1';
      clearTimeout(timer);
      timer = setTimeout(() => { hud.style.opacity = '0'; }, duration);
    }
    show('Float  ·  E rise  /  Q descend', 4200);

    const clear = () => keys.clear();
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    window.addEventListener('keyup', e => keys.delete(e.code), true);
    window.addEventListener('keydown', e => {
      if (e.code !== 'KeyE' && e.code !== 'KeyQ') return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing ||
          e.target?.closest?.('input, textarea, select, [contenteditable]')) return;
      const state = ctrl.state();
      if (state.paused || state.guided) return;
      keys.add(e.code);
      e.preventDefault();
    }, true);
    // Pausing stops the game's frame loop, so clear held input separately.
    new MutationObserver(() => {
      if (document.body.dataset.play !== 'walk') clear();
    }).observe(document.body, { attributes: true, attributeFilter: ['data-play'] });

    ctrl.update = function (dt, ...args) {
      const result = update.call(this, dt, ...args);
      const state = ctrl.state();
      if (state.guided || state.place !== place) {
        height = 0;
        place = state.place;
        clear();
      } else if (!state.paused) {
        const direction = Number(keys.has('KeyE')) - Number(keys.has('KeyQ'));
        if (direction && Number.isFinite(dt)) {
          const speed = 3;
          height = Math.min(ceiling, Math.max(0,
            height + direction * speed * Math.max(0, Math.min(dt, 0.1))));
          show(height === 0 ? 'Grounded' : 'Float  ·  +' + height.toFixed(1) + ' m');
        }
        // The game recomputes ground-level eye position before each draw.
        // Add the offset once, preserving walking animation and crouch.
        camera.position.y += height;
      }
      return result;
    };
    ctrl[installed] = true;
  }
  connect();
})();
