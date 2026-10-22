// Glass Recipe Hands-Free — M2 voice command parser tests (node --test).
// Run from the app dir: node --test tests/recipe-voice.test.js
const assert = require('assert');
const test = require('node:test');
const RF = require('../app.js');

test('M2 voice surface exported', () => {
  ['VOICE_COMMANDS', 'parseVoiceCommand', 'isVoiceCommand', 'normalizeVoice'].forEach(function (k) {
    assert.ok(RF[k] != null, 'missing ' + k);
  });
  assert.ok(Array.isArray(RF.VOICE_COMMANDS) && RF.VOICE_COMMANDS.length >= 4);
});

test('normalizeVoice lowercases + strips punctuation/extra spaces', () => {
  assert.strictEqual(RF.normalizeVoice('  Next,  Step!  '), 'next step');
  assert.strictEqual(RF.normalizeVoice('Go...'), 'go');
  assert.strictEqual(RF.normalizeVoice(null), '');
  assert.strictEqual(RF.normalizeVoice(''), '');
});

test('parseVoiceCommand maps utterances to nav actions', () => {
  assert.strictEqual(RF.parseVoiceCommand('next').action, 'next');
  assert.strictEqual(RF.parseVoiceCommand('let us begin').action, 'start');
  assert.strictEqual(RF.parseVoiceCommand('go back to the last step').action, 'prev');
  assert.strictEqual(RF.parseVoiceCommand('repeat that').action, 'repeat');
  assert.strictEqual(RF.parseVoiceCommand('start over').action, 'reset');
  assert.strictEqual(RF.parseVoiceCommand('resume').action, 'start');
  assert.strictEqual(RF.parseVoiceCommand('  OnWaRd ').match, 'onward');
});

test('parseVoiceCommand returns null action for non-commands', () => {
  assert.strictEqual(RF.parseVoiceCommand('mash the avocado').action, null);
  assert.strictEqual(RF.parseVoiceCommand('').action, null);
  assert.strictEqual(RF.parseVoiceCommand('xyz nonsense').action, null);
});

test('parseVoiceCommand preserves raw + exposes match', () => {
  var r = RF.parseVoiceCommand('Please go to the NEXT step');
  assert.strictEqual(r.action, 'next');
  assert.strictEqual(r.match, 'next');
  assert.strictEqual(r.raw, 'please go to the next step');
});

test('isVoiceCommand mirrors parseVoiceCommand', () => {
  assert.strictEqual(RF.isVoiceCommand('next'), true);
  assert.strictEqual(RF.isVoiceCommand('start over'), true);
  assert.strictEqual(RF.isVoiceCommand('mash avocado'), false);
  assert.strictEqual(RF.isVoiceCommand(''), false);
});

test('commands require whole words and explicit pause/resume are idempotent actions', () => {
  for (const text of ['mango', 'backyard', 'stopping', 'stepper']) assert.equal(RF.parseVoiceCommand(text).action, null);
  assert.equal(RF.parseVoiceCommand('pause').action, 'pause');
  assert.equal(RF.parseVoiceCommand('resume').action, 'start');
  assert.equal(RF.parseVoiceCommand('onward').action, 'next');
});
