import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function collectFiles(targets) {
  if (!targets.length) throw new Error('Specify at least one security test file or directory.');
  const files = new Set();
  for (const target of targets) {
    const path = resolve(target);
    const candidates = statSync(path).isDirectory()
      ? readdirSync(path, { recursive: true }).map((file) => join(path, file))
      : [path];
    const matches = candidates.filter(
      (file) => /\.test\.tsx?$/.test(file) && statSync(file).isFile()
    );
    if (!matches.length) throw new Error('No security tests found in ' + target);
    matches.forEach((file) => files.add(file));
  }
  return files;
}

export function verifyResults(expected, report) {
  if (report.success !== true) throw new Error('Vitest did not finish successfully.');
  const missing = new Set(expected);
  let count = 0;
  for (const suite of report.testResults) {
    if (!missing.delete(resolve(suite.name))) throw new Error('Unexpected suite ' + suite.name);
    const cases = suite.assertionResults;
    if (
      suite.status !== 'passed' ||
      !Array.isArray(cases) ||
      !cases.length ||
      cases.some((item) => item.status !== 'passed')
    ) {
      throw new Error('Incomplete or failing security tests in ' + suite.name);
    }
    count += cases.length;
  }
  if (missing.size) throw new Error('Missing security results for ' + [...missing].join(', '));
  return count;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const expected = collectFiles(args.filter((arg) => !arg.startsWith('--')));
  const dir = mkdtempSync(join(process.env.RUNNER_TEMP || tmpdir(), 'security-suite-'));
  try {
    const report = join(dir, 'results.json');
    const run = spawnSync(
      process.execPath,
      [
        resolve('node_modules/vitest/vitest.mjs'),
        'run',
        ...args,
        '--reporter=default',
        '--reporter=json',
        '--outputFile.json=' + report,
      ],
      { stdio: 'inherit' }
    );
    if (run.error) throw run.error;
    if (run.status !== 0) throw new Error('Security suite failed.');
    const count = verifyResults(expected, JSON.parse(readFileSync(report, 'utf8')));
    console.log(count + ' passing cases in ' + expected.size + ' required files.');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
