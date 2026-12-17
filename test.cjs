// Run with node test.cjs. No browser, game files, or dependencies required.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(__dirname + '/rice-valley-float.user.js', 'utf8');
const listeners = {};
const on = (name, fn) => { listeners[name] = fn; };
const state = { place: 0, paused: false, guided: false };
let ground = 2;
Object.assign(state, { x: 0, s: 0, yaw: 0, pitch: 0.2, eye: ground });
const camera = {
  position: { y: ground, set(x, y, z) { Object.assign(this, { x, y, z }); } },
  rotation: { set(...angles) { this.angles = angles; } }
};
const ctrl = {
  state: () => state,
  update(dt) {
    assert.equal(this, ctrl);
    if (!state.paused) {
      // Simulate a path boundary with bob, pitch and roll.
      state.eye = ground;
      camera.position.set(state.x, ground + 0.01, -state.s);
      camera.rotation.set(state.pitch + 0.01, -state.yaw, 0.02, 'YXZ');
    }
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
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b);
const check = expected => near(camera.position.y, ground + (expected || 0.01));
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
// Block walking completely. Flight should still respond in camera space.
down('W'); tick(10); near(camera.position.z, 0);
down('E'); tick(60); up('E'); up('W'); check(3);
near(camera.position.z, -2.41);
assert.deepEqual(camera.rotation.angles, [0.2, -0, 0, 'YXZ']);
tick(120); near(camera.position.z, -2.41); check(3);
state.yaw = Math.PI / 2;
down('W'); down('D'); tick(30, 30); up('W'); up('D');
near(camera.position.x, 2.41 / Math.SQRT2);
near(camera.position.z, -2.41 + 2.41 / Math.SQRT2);
assert.deepEqual(camera.rotation.angles, [0.2, -Math.PI / 2, 0, 'YXZ']);
down('Q'); tick(60); up('Q');
assert.ok(camera.position.x > 0); // No snap at ground level.
down('E'); tick(30); up('E'); check(1.5);
assert.ok(camera.position.x > 0); // Cancel return.
down('Q'); tick(120); up('Q'); check(0);
near(camera.position.x, 0); near(camera.position.z, 0);
assert.equal(camera.rotation.angles[2], 0.02);
console.log('Rice Valley Float tests passed');

{
  let now = 0, paused = false, fail = false;
  const events = {};
  const listen = (type, cb) => { events[type] = cb; };
  const page = {
    location: { hostname: 'sunwind-cycling-h7k9.tokengremlin.chatgpt.site' },
    addEventListener: listen
  };
  const env = vm.createContext({
    window: page, EventTarget, performance: { now: () => now },
    document: {
      body, addEventListener: listen, createElement: () => ({ style: {} }),
      querySelector: () => null,
      querySelectorAll: () => paused ? [{ textContent: 'Resume ride', getClientRects: () => [1] }] : []
    },
    setTimeout() {}, clearTimeout() {}
  });
  vm.runInContext(source, env);
  const scene = { isScene: true };
  const bike = {
    parent: scene, visible: true, children: [{}, {}], position: { y: 1 },
    getWorldPosition() {}, updateMatrixWorld() {},
    traverse(fn) { for (let i = 0; i < 10; i++) fn({ isMesh: true }); }
  };
  scene.children = [bike];
  const view = {
    isPerspectiveCamera: true, updateMatrixWorld() {},
    position: { y: 4, clone: () => ({
      distanceTo: () => 5, project() { Object.assign(this, { x: 0, y: -0.7, z: 0.9 }); }
    }) }
  };
  const renderer = {
    isWebGLRenderer: true, domElement: { id: 'scene' }, getRenderTarget: () => ({ texture: {} }),
    render() {
      assert.equal(this, renderer);
      if (fail) throw Error('render failed');
      return [view.position.y, bike.position.y];
    }
  };
  const observe = () => page.__THREE_DEVTOOLS__.dispatchEvent(
    Object.assign(new Event('observe'), { detail: renderer }));
  observe();
  const wrappedRender = renderer.render;
  vm.runInContext(source, env);
  observe();
  assert.equal(renderer.render, wrappedRender);
  function frame(count = 1) {
    let result;
    while (count--) {
      now += 100;
      result = renderer.render(scene, view);
      assert.deepEqual([view.position.y, bike.position.y], [4, 1]);
    }
    return result;
  }
  const press = code => events.keydown({ code, preventDefault() {} });
  assert.deepEqual(frame(), [4, 1]);
  press('KeyE');
  // Sunwind can render to a texture before a fullscreen pass.
  now += 50;
  assert.deepEqual(renderer.render(scene, { isOrthographicCamera: true }), [4, 1]);
  now -= 50;
  frame(10).forEach((value, i) => near(value, [7, 4][i]));
  events.keyup({ code: 'KeyE' });
  near(frame(5)[0], 7);
  press('KeyE');
  assert.deepEqual(frame(120), [34, 31]);
  events.blur();
  paused = true;
  press('KeyQ');
  assert.deepEqual(frame(3), [34, 31]);
  paused = false;
  fail = true;
  assert.throws(() => frame(), /render failed/);
  assert.deepEqual([view.position.y, bike.position.y], [4, 1]);
  fail = false;
  press('KeyQ');
  assert.deepEqual(frame(110), [4, 1]);
  console.log('Sunwind Float tests passed');
}
