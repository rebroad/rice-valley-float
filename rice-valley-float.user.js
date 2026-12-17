// ==UserScript==
// @name         Rice Valley Float
// @namespace    https://github.com/rebroad/rice-valley-float
// @version      1.2.0
// @description  Fly freely above Rice Valley. E rises, Q descends and WASD steers.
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
    let flight = null;
    let landing = null;
    const held = code => Number(keys.has(code));
    const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'KeyC']);

    function steer(state, dt) {
      const right = held('KeyD') - held('KeyA');
      const forward = held('KeyW') - held('KeyS');
      const hurry = held('ShiftLeft') || held('ShiftRight');
      const speed = held('KeyC') ? 0.96 : hurry ? 4.87 : 2.41;
      const step = speed * dt / Math.max(1, Math.hypot(right, forward));
      const sin = Math.sin(state.yaw);
      const cos = Math.cos(state.yaw);
      flight.x += (right * cos + forward * sin) * step;
      flight.z += (right * sin - forward * cos) * step;
    }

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
    show('Float 1.2  ·  E rise  /  Q descend  ·  WASD fly', 4200);

    const clear = () => keys.clear();
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    window.addEventListener('keyup', e => keys.delete(e.code), true);
    window.addEventListener('keydown', e => {
      const vertical = e.code === 'KeyE' || e.code === 'KeyQ';
      if (!vertical && !movement.has(e.code)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing ||
          e.target?.closest?.('input, textarea, select, [contenteditable]')) return;
      const state = ctrl.state();
      if (state.paused || state.guided) return;
      keys.add(e.code);
      if (vertical) e.preventDefault();
    }, true);
    // Pausing stops the game's frame loop, so clear held input separately.
    new MutationObserver(() => {
      if (document.body.dataset.play !== 'walk') clear();
    }).observe(document.body, { attributes: true, attributeFilter: ['data-play'] });

    ctrl.update = function (dt, ...args) {
      // Capture the position before the native walking step to avoid doubling
      // the first frame of movement when taking off with WASD already held.
      const start = !flight && held('KeyE') ? ctrl.state() : null;
      const result = update.call(this, dt, ...args);
      const state = ctrl.state();
      if (state.guided || state.place !== place) {
        height = 0;
        flight = landing = null;
        place = state.place;
        clear();
        return result;
      }
      if (state.paused) return result;
      const seconds = Number.isFinite(dt) ? Math.min(0.1, Math.max(0, dt)) : 0;
      const direction = held('KeyE') - held('KeyQ');
      if (direction > 0) {
        if (!flight) flight = { x: start.x, z: -start.s };
        landing = null;
      }
      if (!flight) return result;

      if (!landing) {
        steer(state, seconds);
        height = Math.min(ceiling, Math.max(0, height + direction * 3 * seconds));
        if (height < 1e-8 && direction < 0) {
          height = 0;
          const distance = Math.hypot(flight.x - state.x, flight.z + state.s);
          if (distance < 0.05) {
            flight = null;
            show('Grounded');
            return result;
          }
          // The native controller knows which ground is legal. Ease back to
          // its live position instead of teleporting or stranding the player.
          landing = { ...flight, t: 0, duration: Math.min(3, 0.4 + distance / 9) };
          show('Returning to path  ·  E to cancel', landing.duration * 1000);
        } else if (direction) {
          show('Float  ·  +' + height.toFixed(1) + ' m');
        }
      }
      if (landing) {
        landing.t += seconds / landing.duration;
        if (landing.t >= 1) {
          flight = landing = null;
          show('Grounded');
          return result;
        }
        const t = landing.t;
        const blend = t * t * (3 - 2 * t);
        flight.x = landing.x + (state.x - landing.x) * blend;
        flight.z = landing.z + (-state.s - landing.z) * blend;
      }

      // Use the unanimated eye and look angles. The native camera contains
      // a walking bounce, a pitch oscillation and a roll even after stopping.
      camera.position.set(flight.x, state.eye + height, flight.z);
      camera.rotation.set(state.pitch, -state.yaw, 0, 'YXZ');
      return result;
    };
    ctrl[installed] = true;
  }
  connect();
})();
