// Glass Recipe Hands-Free — pure-logic tests (node --test).
// Run from the app dir: node --test tests/app.test.js
const assert = require('assert');
const test = require('node:test');
const R = require('../app.js');

test('module exports expected surface', () => {
  assert.ok(R);
  assert.ok(Array.isArray(R.DEFAULT_STEPS) && R.DEFAULT_STEPS.length >= 3);
  assert.strictEqual(typeof R.createPlayer, 'function');
  assert.strictEqual(typeof R.keyToNav, 'function');
  assert.strictEqual(typeof R.formatStepTime, 'function');
});

test('formatStepTime formats seconds and clamps negatives', () => {
  assert.strictEqual(R.formatStepTime(0), '00:00');
  assert.strictEqual(R.formatStepTime(65), '01:05');
  assert.strictEqual(R.formatStepTime(125), '02:05');
  assert.strictEqual(R.formatStepTime(3599), '59:59');
  assert.strictEqual(R.formatStepTime(-3), '00:00');
  assert.strictEqual(R.formatProgress(2, 5), '2 / 5');
});

test('keyToNav maps keys to actions', () => {
  assert.strictEqual(R.keyToNav(' '), 'toggle');
  assert.strictEqual(R.keyToNav('Spacebar'), 'toggle');
  assert.strictEqual(R.keyToNav('Enter'), 'toggle');
  assert.strictEqual(R.keyToNav('ArrowRight'), 'next');
  assert.strictEqual(R.keyToNav('ArrowDown'), 'next');
  assert.strictEqual(R.keyToNav('ArrowLeft'), 'prev');
  assert.strictEqual(R.keyToNav('ArrowUp'), 'prev');
  assert.strictEqual(R.keyToNav('r'), 'repeat');
  assert.strictEqual(R.keyToNav('R'), 'repeat');
  assert.strictEqual(R.keyToNav('Escape'), 'reset');
  assert.strictEqual(R.keyToNav('a'), null);
  assert.strictEqual(R.keyToNav(null), null);
  assert.strictEqual(R.keyToNav(''), null);
});

test('player initial state and navigation bounds', () => {
  const p = R.createPlayer(R.DEFAULT_STEPS);
  assert.strictEqual(p.status, 'idle');
  assert.strictEqual(p.index, 0);
  assert.strictEqual(p.total(), R.DEFAULT_STEPS.length);
  assert.strictEqual(p.isFirst(), true);
  assert.strictEqual(p.isLast(), false);
  assert.strictEqual(p.current().text, R.DEFAULT_STEPS[0].text);

  p.next();
  assert.strictEqual(p.index, 1);
  p.next(); p.next(); p.next(); // 1->2->3->4
  assert.strictEqual(p.isLast(), true);
  p.next(); // clamp at last
  assert.strictEqual(p.index, R.DEFAULT_STEPS.length - 1);
  p.prev();
  assert.strictEqual(p.index, R.DEFAULT_STEPS.length - 2);
  p.goTo(100); // clamp
  assert.strictEqual(p.index, R.DEFAULT_STEPS.length - 1);
  p.goTo(-5); // clamp to 0
  assert.strictEqual(p.index, 0);
  assert.strictEqual(p.isFirst(), true);
});

test('step timer counts down and fires at zero', () => {
  const steps = [{ text: 'A', timer: 60 }, { text: 'B', timer: 0 }];
  const clk = R.manualClock(0);
  const p = R.createPlayer(steps, { autoAdvance: false }, clk);
  p.start(); // step 0, timer 60, stepDue = 60
  assert.strictEqual(p.current().text, 'A');

  clk.advance(30);
  let r = p.tick();
  assert.strictEqual(r.expired, false);
  assert.strictEqual(r.remaining, 30);
  assert.ok(Math.abs(r.fraction - 0.5) < 1e-9);

  clk.advance(30); // now 60 -> expire, but A is the only timed step and autoAdvance is false
  r = p.tick();
  assert.strictEqual(r.expired, true);
  assert.strictEqual(r.auto, false);
  assert.strictEqual(p.index, 0); // stays on A
  assert.strictEqual(p.history.length, 1);

  p.next(); // step B has no timer
  assert.strictEqual(p.currentRest().total, 0);
  assert.strictEqual(p.tick().expired, false);
});

test('timer fires on a step WITH a timer and advances when autoAdvance', () => {
  const steps = [{ text: 'A', timer: 0 }, { text: 'B', timer: 60 }, { text: 'C', timer: 0 }];
  const clk = R.manualClock(0);
  const p = R.createPlayer(steps, { autoAdvance: true }, clk);
  p.start();
  p.next(); // -> step B (timer 60) at epoch 0, stepDue = 60
  assert.strictEqual(p.current().text, 'B');
  assert.strictEqual(p.currentRest().total, 60);

  clk.advance(59);
  let r = p.tick();
  assert.strictEqual(r.expired, false);
  assert.strictEqual(r.remaining, 1);

  clk.advance(1); // now 60 -> expire, B is not last -> auto-advance to C
  r = p.tick();
  assert.strictEqual(r.expired, true);
  assert.strictEqual(r.auto, true);       // auto-advanced
  assert.strictEqual(p.index, 2);         // now on step C
  assert.strictEqual(p.history.length, 1);
  assert.strictEqual(p.history[0].text, 'B');
});

test('timer fires but does NOT auto-advance when autoAdvance is false', () => {
  const steps = [{ text: 'A', timer: 60 }, { text: 'B', timer: 0 }];
  const clk = R.manualClock(0);
  const p = R.createPlayer(steps, { autoAdvance: false }, clk);
  p.start();
  assert.strictEqual(p.index, 0);
  clk.advance(60);
  const r = p.tick();
  assert.strictEqual(r.expired, true);
  assert.strictEqual(r.auto, false);
  assert.strictEqual(p.index, 0);          // stayed on step A
  assert.strictEqual(p.history.length, 1);
});

test('repeat restarts the current step timer', () => {
  const steps = [{ text: 'A', timer: 60 }, { text: 'B', timer: 0 }];
  const clk = R.manualClock(0);
  const p = R.createPlayer(steps, { autoAdvance: false }, clk);
  p.start();
  clk.advance(20);
  assert.strictEqual(p.currentRest().remaining, 40);
  p.repeat(); // restart timer from now (epoch 20) -> stepDue = 80
  assert.strictEqual(p.currentRest().remaining, 60);
  clk.advance(30);
  assert.strictEqual(p.currentRest().remaining, 30);
});

test('currentRest is zeroed when idle or no timer', () => {
  const steps = [{ text: 'A', timer: 0 }];
  const clk = R.manualClock(0);
  const p = R.createPlayer(steps, {}, clk);
  let rest = p.currentRest(); // idle
  assert.strictEqual(rest.total, 0);
  assert.strictEqual(rest.fraction, 0);
  assert.strictEqual(rest.remaining, 0);

  p.start();
  rest = p.currentRest(); // active, no timer
  assert.strictEqual(rest.total, 0);
  assert.strictEqual(rest.remaining, 0);
  assert.strictEqual(rest.fraction, 0);
});

test('pause stops ticking; reset clears history', () => {
  const clk = R.manualClock(0);
  const p = R.createPlayer(null, { autoAdvance: true }, clk); // uses DEFAULT_STEPS
  p.start();
  p.next(); p.next();
  p.pause();
  assert.strictEqual(p.status, 'paused');
  clk.advance(60);
  assert.strictEqual(p.tick().expired, false); // paused -> no expiry
  assert.strictEqual(p.history.length, 0);
  p.reset();
  assert.strictEqual(p.index, 0);
  assert.strictEqual(p.status, 'idle');
  assert.strictEqual(p.history.length, 0);
});

test('toState / fromState round-trip including autoAdvance', () => {
  const clk = R.manualClock(0);
  const p = R.createPlayer(null, { autoAdvance: true }, clk);
  p.start(); p.next(); p.next();
  clk.advance(5);
  const snap = p.toState();
  assert.strictEqual(snap.index, 2);
  assert.strictEqual(snap.autoAdvance, true);

  const p2 = R.createPlayer(null, { autoAdvance: false }, clk);
  p2.fromState(snap);
  assert.strictEqual(p2.index, 2);
  assert.strictEqual(p2.autoAdvance, true);   // restored config
  assert.strictEqual(p2.history.length, 0);
  // steps preserved (DEFAULT_STEPS)
  assert.strictEqual(p2.total(), R.DEFAULT_STEPS.length);
});

test('privacy note present and non-medical', () => {
  assert.ok(/not medical advice/i.test(R.PRIVACY_NOTE));
});

test('formatHM returns an HH:MM string', () => {
  var out = R.formatHM(0);
  assert.strictEqual(out.length, 5);
  assert.strictEqual(out[2], ':');
  assert.ok(/\d{2}:\d{2}/.test(out));
});

 test('pause preserves remaining time across resume and saved state', () => {
  const clock = R.manualClock(0);
  const p = R.createPlayer([{text:'A', timer:60}], {}, clock).start();
  clock.advance(20); p.pause(); clock.advance(500);
  assert.equal(p.currentRest().remaining, 40);
  const restored = R.createPlayer(p.steps, {}, clock).fromState(p.toState()).start();
  assert.equal(restored.currentRest().remaining, 40);
  clock.advance(40); assert.equal(restored.tick().expired, true);
 });
 test('expiry fires once until repeat, including after state restore', () => {
  const clock = R.manualClock(0);
  const p = R.createPlayer([{text:'A', timer:1}], {}, clock).start();
  clock.advance(1); assert.equal(p.tick().expired, true);
  for (let i=0;i<10;i++) { clock.advance(1); assert.equal(p.tick().expired, false); }
  assert.equal(p.history.length, 1);
  const restored = R.createPlayer(p.steps, {}, clock).fromState(p.toState());
  assert.equal(restored.tick().expired, false);
  restored.repeat(); clock.advance(1); assert.equal(restored.tick().expired, true);
 });
 test('state validation rejects invalid indexes, status, deadline and history', () => {
  const p = R.createPlayer().fromState({index:NaN,status:'oops',stepDue:Infinity,history:[null,{}, {text:'A',t:1}]});
  assert.equal(p.index,0); assert.equal(p.status,'idle'); assert.equal(p.toState().stepDue,0);
  assert.equal(p.history.length,1); p.goTo(1.8); assert.equal(p.index,1);
 });
 test('restoring an active timer preserves its original deadline', () => {
  const clock = R.manualClock(0);
  const p = R.createPlayer([{text:'A',timer:60}], {}, clock).start();
  const state = p.toState(); clock.advance(20);
  p.fromState(state); assert.equal(p.currentRest().remaining,40);
 });
