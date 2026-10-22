const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const root = path.join(__dirname, '..');
test('build emits both pages and all relative assets under a nested path', () => {
  execFileSync('node', ['build.js'], {cwd:root});
  const dist = path.join(root,'dist');
  for (const name of ['index.html','demo.html']) {
    const html = fs.readFileSync(path.join(dist,name),'utf8');
    for (const [,ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      assert.ok(!ref.startsWith('/'),ref);
      assert.ok(fs.statSync(path.join(dist,ref)).isFile(),ref);
    }
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(dist,'manifest.json'),'utf8'));
  for (const icon of manifest.icons) assert.ok(fs.statSync(path.join(dist,icon.src)).isFile());
  const events = {};
  const context = {self:{registration:{scope:'https://example.invalid/nested/recipe/'},addEventListener:(type,fn)=>events[type]=fn}};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(dist,'sw.js'),'utf8'),context);
  for (const asset of context.ASSETS) {
    assert.ok(asset.startsWith('./'), asset);
    assert.ok(fs.existsSync(path.join(dist,asset)),asset);
    assert.ok(new URL(asset,context.self.registration.scope).pathname.startsWith('/nested/recipe/'));
  }
  assert.ok(events.install && events.fetch && events.activate);
});
