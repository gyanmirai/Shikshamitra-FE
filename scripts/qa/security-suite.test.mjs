import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { collectFiles, verifyResults } from './security-suite.mjs';

const auth = resolve('src/auth-token.test.ts');
const login = resolve('src/auth-sign-in.test.ts');
const expected = new Set([auth, login]);

function suite(name, ...statuses) {
  return { name, status: 'passed', assertionResults: statuses.map((status) => ({ status })) };
}

test('includes explicit files and all tests in the requested directory', () => {
  const files = collectFiles(['src/auth-token.test.ts', 'src/screens/security/user']);
  assert.ok(files.has(auth));
  assert.ok(files.has(resolve('src/screens/security/user/support-access.test.tsx')));
  assert.throws(() => collectFiles(['src/auth-token.test.ts', 'src/nonexistent.test.ts']));
  assert.throws(() => collectFiles([]));
});

test('requires every file and every case to pass', () => {
  const first = suite(auth, 'passed');
  const second = suite(login, 'passed', 'passed');
  const check = (testResults) => verifyResults(expected, { success: true, testResults });
  assert.equal(check([first, second]), 3);
  for (const invalid of [
    [],
    [first],
    [first, first],
    [first, suite(login)],
    [first, { ...second, status: 'failed' }],
    ...['pending', 'skipped', 'todo', 'failed'].map((status) => [
      first,
      suite(login, 'passed', status),
    ]),
  ]) {
    assert.throws(() => check(invalid));
  }
  assert.throws(() => verifyResults(expected, { success: false, testResults: [first, second] }));
});
