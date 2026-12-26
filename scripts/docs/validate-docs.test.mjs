import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const validator = fileURLToPath(new URL('./validate-docs.mjs', import.meta.url));

function fixture(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'frontend-docs-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const handbook = path.join(cwd, 'docs', 'testing');
  fs.mkdirSync(handbook, { recursive: true });
  for (const name of fs.readdirSync(new URL('../../docs/testing/', import.meta.url))) {
    if (name.endsWith('.md') || name.endsWith('.json')) {
      fs.writeFileSync(path.join(handbook, name), name.endsWith('.md') ? '# Test guide' : '{}');
    }
  }
  const validate = (...args) =>
    spawnSync(process.execPath, [validator, ...args], { cwd, encoding: 'utf8' });
  return { handbook, validate };
}

test('the shared handbook has its own structure and still checks references', (t) => {
  const { handbook, validate } = fixture(t);
  const valid = validate('--all-modules');
  assert.equal(valid.status, 0, valid.stderr);

  fs.unlinkSync(path.join(handbook, 'TEST_DATA_POLICY.md'));
  fs.writeFileSync(path.join(handbook, 'TEST_STRATEGY.md'), '[Policy](missing.md) `e2e/missing.ts`');
  const invalid = validate('--module', 'testing');
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /TEST_DATA_POLICY.md :: required file is missing/);
  assert.match(invalid.stderr, /missing testing handbook title/);
  assert.match(invalid.stderr, /broken link 'missing.md'/);
  assert.match(invalid.stderr, /e2e\/missing.ts/);
});

test('application modules still require their pages and metadata', (t) => {
  const { handbook, validate } = fixture(t);
  const moduleDir = path.join(handbook, '..', 'hr');
  fs.mkdirSync(moduleDir);
  fs.writeFileSync(path.join(moduleDir, 'testing.md'), '# HR checks');
  const result = validate('--all-modules');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /hr\/routes.md :: required file is missing/);
  assert.match(result.stderr, /hr\/testing.md :: missing required frontmatter/);
});
