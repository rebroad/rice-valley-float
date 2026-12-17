// Run with node test.cjs. No browser, game files, or dependencies required.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(__dirname + '/rice-valley-float.user.js', 'utf8');
const listeners = {};
const on = (name, fn) => { listeners[name] = fn; };
const state = { place: 0, paused: false, guided: false };
let ground = 2;
const camera = { position: { y: ground } };
const ctrl = {
  state: () => state,
  update(dt) {
    assert.equal(this, ctrl);
    if (!state.paused) camera.position.y = ground;
    return dt;
  }
};
const body = { dataset: { play: 'walk' }, appendChild() {} };
const context = vm.createContext({
  window: { addEventListener: on },
  document: { body, addEventListener: on, createElement: () => ({ style: {} }) },
  MutationObserver: class { constructor(cb) { listeners.mode = cb; } observe() {} },
  clearTimeout() {}, setTimeout(fn) { listeners.timer = fn; }, console
});
vm.runInContext(source, context);
context.window.valley = { camera, ctrl };
listeners.timer();
const wrapped = ctrl.update;
vm.runInContext(source, context);
assert.equal(ctrl.update, wrapped);
const down = (key, extra = {}) => listeners.keydown({ code: 'Key' + key, preventDefault() {}, ...extra });
const up = key => listeners.keyup({ code: 'Key' + key });
const tick = (frames, fps = 60) => {
  for (let i = 0; i < frames; i++) assert.equal(ctrl.update(1 / fps), 1 / fps);
};
const check = expected => assert.ok(Math.abs(camera.position.y - ground - expected) < 1e-8);
down('E', { ctrlKey: true }); tick(30); check(0);
down('E'); tick(60); check(3);
up('E'); ground += 2; tick(600); check(3);
down('E'); down('Q'); tick(10); check(3);
up('E'); tick(30, 30); check(0); tick(10); check(0); up('Q');
down('E'); tick(660); check(30);
listeners.blur(); down('Q'); tick(60); check(27);
state.paused = true; body.dataset.play = 'paused'; listeners.mode(); tick(10); check(27);
state.paused = false; tick(60); check(27);
state.guided = true; tick(1); check(0);
down('E'); state.guided = false; tick(10); check(0);
down('E'); tick(30); check(1.5);
state.place = 1; tick(10); check(0);
down('E'); listeners.visibilitychange(); tick(5); check(0);
console.log('Rice Valley Float tests passed');
