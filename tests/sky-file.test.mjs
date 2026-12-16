import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {build} from '../scripts/build-sky-file.mjs';

test('double-click bonus matches the modules and embedded course assets', () => {
  const src = new URL('../js/sky-dash-file.js', import.meta.url);
  const code = readFileSync(src,'utf8').replaceAll('\r\n','\n');
  assert.ok(code === build(), 'Regenerate with node scripts/build-sky-file.mjs');
  const window = {};
  runInNewContext(code, {window, document:{currentScript:{src:src.href}}});
  assert.equal(typeof window.HBGSkyFile.mountSkyDash, 'function');
});
