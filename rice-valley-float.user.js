// ==UserScript==
// @name         Rice Valley Float
// @namespace    https://github.com/rebroad/rice-valley-float
// @version      1.3.1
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
  const ceiling = 30;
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
    // Three.js r170 announces renderers during construction. Listen before
    // the game's module loads, sharing the event target with any inspector.
    const events = window.__THREE_DEVTOOLS__ ??= new EventTarget();
    if (events[installed]) return;
    events[installed] = true;
    events.addEventListener('observe', ({ detail: renderer }) => {
      if (!renderer?.isWebGLRenderer || renderer.domElement?.id !== 'scene' ||
          renderer[installed]) return;
      renderer[installed] = true;
      const show = createHud();
      show('Float 1.3.1  ·  E rise  /  Q descend  ·  Pedal to move', 4200);
      const keys = new Set();
      let height = 0, last = null, rider = null, retryAt = 0;
      const clear = () => { keys.clear(); last = null; };
      const paused = () => document.hidden ||
        !!document.querySelector('[aria-label="Resume ride"]')?.getClientRects().length ||
        !!Array.from(document.querySelectorAll('button')).some(button =>
          button.textContent.trim() === 'Resume ride' && button.getClientRects().length);

      window.addEventListener('blur', clear);
      document.addEventListener('visibilitychange', clear);
      window.addEventListener('keyup', e => keys.delete(e.code), true);
      window.addEventListener('keydown', e => {
        if (e.code === 'Escape') clear();
        if (e.code !== 'KeyE' && e.code !== 'KeyQ') return;
        if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
            e.target?.closest?.('input, textarea, select, [contenteditable]') || paused()) return;
        if (!keys.size) {
          last = performance.now();
          show(e.code === 'KeyE' ? 'Float  ·  Rising' : 'Float  ·  Descending');
        }
        keys.add(e.code);
        e.preventDefault();
      }, true);
      document.addEventListener('click', e => {
        const button = e.target?.closest?.('button');
        if (!button) return;
        clear();
        if (/Restart ride|Return to trail/i.test(button.textContent)) {
          height = 0;
          rider = null;
        }
      }, true);

      // The chase camera frames the bike near the bottom centre. Prefer
      // a detailed group with bicycle wheels over nearby roadside props.
      function findRider(scene, camera) {
        camera.updateMatrixWorld();
        const point = camera.position.clone();
        let best = null, score = -Infinity;
        for (const root of scene.children) {
          if (!root.visible || root.children.length < 2 || root.isLight) continue;
          root.getWorldPosition(point);
          const distance = point.distanceTo(camera.position);
          if (distance > 16 || distance < 0.1) continue;
          point.project(camera);
          if (point.z > 1 || point.z < -1 || Math.abs(point.x) > 0.45 ||
              point.y > 0.35 || point.y < -1.6) continue;
          let meshes = 0, wheels = 0;
          root.traverse(obj => {
            if (obj.isMesh) meshes++;
            if (obj.geometry?.type === 'TorusGeometry' &&
                obj.geometry.parameters.radius > 0.2) wheels++;
          });
          if (meshes < 6) continue;
          const rank = Math.min(wheels, 2) * 5 + Math.min(meshes, 60) / 20
            - 6 * Math.abs(point.x) - Math.abs(point.y + 0.65);
          if (rank > score) { best = root; score = rank; }
        }
        return best;
      }

      const render = renderer.render;
      renderer.render = function (scene, camera, ...args) {
        // Post-processing draws the ride into a texture first. The final
        // screen pass uses an orthographic camera and has no rider.
        if (!scene?.isScene || !camera?.isPerspectiveCamera || camera.isArrayCamera)
          return render.call(this, scene, camera, ...args);
        const now = performance.now();
        const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
        last = now;
        if (keys.size && paused()) clear();
        const direction = Number(keys.has('KeyE')) - Number(keys.has('KeyQ'));
        if (direction) {
          height = Math.max(0, Math.min(ceiling, height + direction * dt * 3));
          if (height < 1e-8) height = 0;
          show(height ? 'Float  ·  +' + height.toFixed(1) + ' m' : 'Grounded');
        }
        if (!height) return render.call(this, scene, camera, ...args);

        if (rider?.parent !== scene) rider = null;
        if (!rider && now >= retryAt) {
          rider = findRider(scene, camera);
          retryAt = now + 500;
        }
        // Restore exact simulation coordinates even if rendering fails.
        const cameraY = camera.position.y;
        const riderY = rider?.position.y;
        camera.position.y += height;
        if (rider) rider.position.y += height;
        try {
          return render.call(this, scene, camera, ...args);
        } finally {
          camera.position.y = cameraY;
          if (rider) rider.position.y = riderY;
          camera.updateMatrixWorld();
          rider?.updateMatrixWorld();
        }
      };
    });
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
    show('Float 1.3.1  ·  E rise  /  Q descend  ·  WASD fly', 4200);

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
  if (window.location?.hostname === 'sunwind-cycling-h7k9.tokengremlin.chatgpt.site') {
    sunwind();
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', connect, { once: true });
  } else {
    connect();
  }
})();
