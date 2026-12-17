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
  const events = {};
  const listen = (name, fn) => { events[name] = fn; };
  const overlay = { hidden: true };
  const context = vm.createContext({
    window: {
      location: { hostname: 'sunwind-cycling-h7k9.tokengremlin.chatgpt.site' },
      addEventListener: listen
    },
    document: {
      body, addEventListener: listen, createElement: () => ({ style: {} }),
      getElementById: () => overlay
    },
    EventTarget, setTimeout() {}, clearTimeout() {}, console
  });
  const run = code => vm.runInContext(code, context);
  const assign = run('Object.assign');
  run(source);
  run(source);
  assert.equal(run('Object.assign({}, { x: 8 }).x'), 8);
  // The world arrives before the bike exists. Only the complete bicycle
  // subtree should join the mirror layer, preserving all existing layers.
  function part(name, children = [], isMesh = true) {
    const node = {
      name, children, isMesh,
      layers: { mask: 1, enable(bit) { this.mask |= 1 << bit; } },
      traverse(fn) { fn(this); children.forEach(child => child.traverse(fn)); },
      getObjectByName(id) {
        if (name === id) return this;
        return children.map(child => child.getObjectByName(id)).find(Boolean);
      }
    };
    children.forEach(child => { child.parent = node; });
    return node;
  }
  const water = part('Lake');
  const world = part('World', [water], false);
  world.isScene = true;
  context.window.__THREE_DEVTOOLS__.dispatchEvent(
    Object.assign(new Event('observe'), { detail: world }));
  const wheel = part('Wheel'), fork = part('Fork', [wheel], false);
  const cape = part(''), rider = part('Portrait');
  rider.isSkinnedMesh = true;
  rider.layers.mask = 5;
  const rig = part('Bike', [part('Tourer'), part('Crank'), fork, rider, cape], false);
  world.children.push(rig);
  const bike = run('Object.assign({}, {x:0,s:0,y:0,v:0,yaw:0,manual:0,reverse:0,grade:0,steer:0,phase:2.19,odo:0,cruise:false,chimes:0,trail:0,off:0})');
  assert.equal(run('Object.assign'), assign);
  assert.deepEqual(rig.children.map(child => child.layers.mask), [3, 3, 1, 7, 3]);
  assert.equal(wheel.layers.mask, 3);
  assert.equal(water.layers.mask, 1);
  console.log('Sunwind reflection layer tests passed');
  const press = code => events.keydown({ code, preventDefault() {}, stopImmediatePropagation() {} });
  const release = code => events.keyup({ code });
  // Simulate one fixed step with a barrier that pushes back and slows the bike.
  function step(ground = 4, grade = 0, off = 1) {
    const v = bike.v;
    bike.off = off;
    const localSpeed = bike.v = 8 - off * (0.48 + 0.032 * v * v) * Math.sign(v) * 0.01;
    bike.steer = 0.25;
    if (bike.y > ground && bike.grade === 0 && bike.off === 0) {
      near(bike.steer * localSpeed, 0.25 * bike.v);
      assert.ok(bike.manual);
    }
    bike.x += 0.01;
    bike.s += 0.08;
    bike.x = 0;
    bike.s = 0;
    bike.v *= 0.5;
    bike.grade = grade;
    bike.y = ground;
  }
  step();
  assert.deepEqual([bike.x, bike.s, bike.v, bike.y], [0, 0, 4, 4]);
  press('KeyE');
  for (let i = 0; i < 100; i++) step();
  release('KeyE');
  near(bike.y, 7); near(bike.s, 8); near(bike.x, 0); near(bike.v, 8);
  step(); near(bike.y, 7);
  const start = bike.s;
  for (const [ground, grade, off] of [[5, 0.4, 1], [-9, -0.5, 0], [6, 0.7, 0.5]]) {
    step(ground, grade, off);
    near(bike.y, 7); near(bike.grade, 0); near(bike.off, 0); near(bike.v, 8);
  }
  near(bike.s - start, 0.24);
  bike.yaw = Math.PI / 2;
  step(); near(bike.x, 0.08);
  bike.yaw = 0;
  overlay.hidden = false;
  press('KeyQ'); step(); near(bike.y, 7);
  overlay.hidden = true;
  press('KeyE');
  for (let i = 0; i < 1900; i++) step();
  near(bike.y, 64); // Pass 60 m above the four-metre test terrain.
  for (let i = 0; i < 1500; i++) step();
  near(bike.y, 104);
  release('KeyE');
  step(); near(bike.y, 104);
  events.blur();
  press('KeyQ');
  for (let i = 0; i < 3334; i++) step();
  assert.deepEqual([bike.x, bike.s, bike.y], [0, 0, 4]);
  assert.ok(bike.v < 4); // Ground friction and the obstacle both apply.
  release('KeyQ');
  press('KeyE'); step(); press('KeyR'); step();
  near(bike.y, 4);
  press('KeyE'); step(); release('KeyE');
  step(-2, -0.2); near(bike.y, 4.03);
  press('KeyQ');
  for (let i = 0; i < 100; i++) step(-2, -0.2);
  release('KeyQ'); near(bike.y, 1.03); // Below launch, still above the valley.
  step(1.1, 0.25); near(bike.y, 1.1); near(bike.grade, 0.25);
  step(1.2, 0.3); near(bike.s, 0); near(bike.grade, 0.3);
  console.log('Sunwind bicycle physics tests passed');
}
