// ==UserScript==
// @name         Rice Valley Float
// @namespace    https://github.com/rebroad/rice-valley-float
// @version      1.7.0
// @description  Float in Rice Valley and Sunwind Cycling. E rises, Q descends.
// @match        https://rain-in-the-rice-valley.cheekycress64.chatgpt.site/*
// @match        https://sunwind-cycling-h7k9.tokengremlin.chatgpt.site/*
// @run-at       document-start
// @grant        none
// @sandbox      raw
// @inject-into  page
// ==/UserScript==

(() => {
  'use strict';
  const installed = Symbol.for('rebroad.rice-valley-float');
  const riceValleyCeiling = 30;
  const sunwindCeiling = 100; // Floating castle spires reach about 80 m above world zero.
  let attempts = 0;

  function createHud() {
    const hud = document.createElement('div');
    hud.style.cssText = 'position:fixed;bottom:9%;left:50%;transform:translateX(-50%);' +
      'z-index:2147483647;pointer-events:none;background:#102821dc;color:#f2faef;' +
      'border-radius:20px;padding:8px 16px;font:14px system-ui;transition:opacity .25s';
    document.body.appendChild(hud);
    let timer;
    return function show(message, duration = 1300) {
      hud.textContent = message;
      hud.style.opacity = '1';
      clearTimeout(timer);
      timer = setTimeout(() => { hud.style.opacity = '0'; }, duration);
    };
  }

  function sunwind() {
    if (window[installed]) return;
    window[installed] = true;

    // Three.js announces the world before Sunwind builds the bicycle.
    // Wait for the rider reset below, when the animated rig is complete.
    const events = window.__THREE_DEVTOOLS__ ??= new EventTarget();
    let world;
    function observe({ detail }) {
      if (detail?.isScene && !world) world = detail;
    }
    events.addEventListener('observe', observe);

    function reflectBike() {
      const bike = world?.getObjectByName('Tourer')?.parent;
      if (!bike?.getObjectByName('Crank') || !bike.getObjectByName('Wheel')) {
        console.warn('Sunwind Float: bicycle unavailable for lake reflections.');
        return;
      }
      // The lake mirror sees layer 1. Keep the main camera's layer and
      // include every mesh, even the unnamed cape and nested front wheel.
      bike.traverse(part => {
        if (part.isMesh) part.layers.enable(1);
      });
    }

    // The inline module keeps its rider private. Catch its initial reset,
    // then immediately restore Object.assign. Never change the game source.
    const assign = Object.assign;
    function restore() {
      events.removeEventListener('observe', observe);
      if (Object.assign === capture) Object.assign = assign;
    }
    function capture(target, ...sources) {
      const result = assign(target, ...sources);
      if (sources.length === 1 && sources[0]?.cruise === false &&
          result.phase === 2.19 && result.odo === 0 && result.chimes === 0 &&
          result.trail === 0 && result.steer === 0 && result.off === 0 &&
          result.x === 0 && result.s === 0 && result.y === 0 && result.v === 0) {
        restore();
        attach(result);
        reflectBike();
      }
      return result;
    }
    Object.assign = capture;
    setTimeout(() => {
      if (Object.assign === capture) {
        restore();
        console.warn('Sunwind Float: rider not found. Reload with document-start enabled.');
      }
    }, 120000);

    function attach(rider) {
      const show = createHud();
      const keys = new Set();
      const clear = () => keys.clear();
      const paused = () => document.hidden || !document.getElementById('overlay')?.hidden;
      let altitude = null, launchY = 0;
      const reset = () => { altitude = null; clear(); };
      show('Float 1.7  ·  E rise  /  Q descend  ·  Pedal to move', 4200);

      window.addEventListener('blur', clear);
      document.addEventListener('visibilitychange', clear);
      window.addEventListener('keyup', e => keys.delete(e.code), true);
      window.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
            e.target?.closest?.('input, textarea, select, [contenteditable]')) return;
        if (['Escape', 'KeyP', 'Tab'].includes(e.code)) clear();
        if (paused()) return;
        if (e.code === 'KeyR') reset();
        if (e.code !== 'KeyE' && e.code !== 'KeyQ') return;
        e.preventDefault();
        e.stopImmediatePropagation(); // Q would also cycle graphics quality.
        if (!e.repeat) keys.add(e.code);
      }, true);
      document.addEventListener('click', e => {
        const button = e.target?.closest?.('button');
        if (!button) return;
        clear();
        if (/Restart ride|Return to trail/i.test(button.textContent)) reset();
      }, true);

      // Sunwind starts each 100 Hz drive step by assigning off, then
      // integrates velocity and position, resolves collisions and samples
      // the wheel heights. Keep the terrain samples for touchdown only.
      const dt = 0.01;
      let driving = false, correcting = false;
      let turnScale = 1, groundSpeed = 0;
      const state = {};
      function updateAltitude() {
        const direction = Number(keys.has('KeyE')) - Number(keys.has('KeyQ'));
        if (!direction) return;
        if (altitude === null) {
          if (direction < 0) return;
          launchY = altitude = state.y;
        }
        altitude = Math.min(launchY + sunwindCeiling, altitude + direction * 3 * dt);
        if (direction < 0 && altitude <= state.y + 1e-8) {
          altitude = null;
          show('Grounded');
        } else {
          show('Float  ·  ' + (altitude - state.y).toFixed(1) + ' m above ground');
        }
      }

      // Sunwind uses a local copy of the off-road factor, so changing
      // rider.off alone cannot remove the drag. Undo the game's extra
      // deceleration unless braking or stopped, then use that airspeed
      // for both coordinates (the game retained its local speed too).
      function airspeed(next) {
        const v = state.v;
        if (!state.off || rider.reverse || !next || !v) return next;
        const drag = state.off * (0.48 + 0.032 * v * v) * Math.sign(v);
        return Math.max(-2, Math.min(14.2, next + drag * dt));
      }

      for (const field of ['off', 'x', 's', 'v', 'grade', 'y', 'manual', 'steer']) {
        state[field] = rider[field];
        Object.defineProperty(rider, field, {
          configurable: true, enumerable: true,
          get() {
            if (altitude !== null) {
              if (field === 'y') return altitude;
              if (field === 'grade' || field === 'off') return 0;
              // Disable automatic road following. Explicit cruise still works.
              if (field === 'manual' && driving) return 1;
              // After smoothing steering, drive multiplies it by the local
              // ground speed to turn. Match the airspeed for that read.
              if (field === 'steer' && driving) return state.steer * turnScale;
            }
            return state[field];
          },
          set(value) {
            if (field === 'off') {
              driving = true;
              correcting = false;
              turnScale = 1;
              updateAltitude();
            } else if (field === 'grade' || field === 'y') {
              driving = correcting = false;
              if (field === 'y' && altitude !== null && value >= altitude - 1e-8) {
                altitude = null;
                show('Grounded');
              }
            } else if (correcting) {
              return;
            } else if (driving && altitude !== null) {
              if (field === 'v') {
                groundSpeed = value;
                value = airspeed(value);
              }
              if (field === 'steer') turnScale = groundSpeed ? state.v / groundSpeed : 1;
              if (field === 'x') value = state.x + Math.sin(rider.yaw) * state.v * dt;
              if (field === 's') {
                value = state.s + Math.cos(rider.yaw) * state.v * dt;
                correcting = true;
              }
            }
            state[field] = value;
          }
        });
      }
    }
  }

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
    const show = createHud();
    show('Float 1.7.0  ·  E rise  /  Q descend  ·  WASD fly', 4200);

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
        height = Math.min(riceValleyCeiling, Math.max(0, height + direction * 3 * seconds));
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
  if (window.location?.hostname === 'sunwind-cycling-h7k9.tokengremlin.chatgpt.site') {
    sunwind();
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', connect, { once: true });
  } else {
    connect();
  }
})();
