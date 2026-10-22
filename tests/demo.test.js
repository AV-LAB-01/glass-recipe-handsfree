const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function load(pathname, options = {}) {
  const elements = {};
  for (const [, id] of html.matchAll(/id="([^"]+)"/g)) {
    const classes = new Set();
    elements[id] = { hidden: id === 'demo-controls', style: {}, textContent: '', innerHTML: '', handlers: {},
      classList: { add: c => classes.add(c), remove: c => classes.delete(c), toggle: (c, v) => v ? classes.add(c) : classes.delete(c) },
      addEventListener(type, fn) { this.handlers[type] = fn; }
    };
  }
  const intervals = [];
  const events = {};
  const context = { location: {pathname}, document: {getElementById: id => elements[id], addEventListener: (type, fn) => events[type] = fn},
    navigator: {}, setInterval: fn => { intervals.push(fn); return intervals.length; }, setTimeout: () => {}, ...options };
  context.window = context; context.self = context;
  // A restricted browser may throw when merely accessing localStorage.
  Object.defineProperty(context, 'localStorage', {get() { throw new Error('Storage blocked'); }});
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'app.js'), 'utf8'), context);
  for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(script, context);
  return {elements, intervals, events, click: id => elements[id].handlers.click()};
}
test('demo loads without permissions/storage and all simulated timer controls work', () => {
  const {elements: el, click, intervals, events} = load('/nested/demo.html', { SpeechRecognition: function () { throw new Error('Must not request mic'); } });
  assert.equal(el['demo-controls'].hidden, false);
  assert.equal(el['voice-btn'].disabled, true);
  click('start-btn');
  for (let i=0;i<4;i++) click('next-btn');
  assert.equal(el.countdown.textContent, '03:00');
  click('advance-btn'); assert.equal(el.countdown.textContent, '02:00');
  click('start-btn'); click('advance-btn'); assert.equal(el.countdown.textContent, '02:00');
  click('start-btn'); click('advance-btn'); assert.equal(el.countdown.textContent, '01:00');
  click('advance-btn'); assert.equal(el.countdown.textContent, '00:00');
  const history = el.history.innerHTML;
  intervals[0](); intervals[0](); assert.equal(el.history.innerHTML, history);
  click('repeat-btn'); assert.equal(el.countdown.textContent, '03:00');
  click('auto-btn'); click('prev-btn'); assert.match(el['step-index'].textContent, /4 \/ 5/);
  events.keydown({target:{tagName:'BODY'},key:'ArrowLeft',preventDefault(){}});
  assert.match(el['step-index'].textContent, /3 \/ 5/);
  click('reset-btn'); assert.match(el['step-index'].textContent, /1 \/ 5/);
});
test('main page loads with unavailable optional APIs and hides demo controls', () => {
  const {elements} = load('/nested/index.html', {BroadcastChannel: function () {throw new Error('Blocked');}});
  assert.equal(elements['demo-controls'].hidden, true);
  assert.equal(elements['voice-btn'].disabled, true);
  assert.match(elements['step-index'].textContent, /1 \/ 5/);
});
test('voice start/pause/resume reach the player and permission errors clear the button', () => {
  let recognition;
  function SpeechRecognition() { recognition = this; this.start = () => {}; this.stop = () => {}; }
  const {elements, click} = load('/nested/index.html', {SpeechRecognition});
  assert.equal(recognition, undefined);
  click('voice-btn');
  function speak(text) { recognition.onresult({resultIndex:0,results:[[{transcript:text}]]}); }
  speak('start'); assert.equal(elements['start-btn'].textContent,'PAUSE');
  speak('pause'); speak('pause'); assert.equal(elements['start-btn'].textContent,'START');
  speak('resume'); speak('resume'); assert.equal(elements['start-btn'].textContent,'PAUSE');
  recognition.onerror(); recognition.onend(); assert.equal(elements['voice-btn'].textContent,'VOICE');
});
test('mobile viewport, flexible HUD and relative PWA paths are present', () => {
  assert.match(html, /width=device-width/);
  const css = fs.readFileSync(path.join(root,'styles.css'),'utf8');
  assert.match(css, /width: 100%; max-width: 600px/);
  const manifest = JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
  assert.equal(manifest.start_url,'./'); assert.equal(manifest.scope,'./');
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(!ref.startsWith('/'),ref);
    assert.ok(fs.existsSync(path.join(root,ref)),ref);
  }
});
