import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { load } = createRequire(import.meta.url)('js-yaml');
const yaml = (path) => load(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
const workflow = yaml('.github/workflows/deploy.yml');
const { build, typecheck, security, 'hr-tests': hrTests, deploy } = workflow.jobs;
const { scripts } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8')
);

test('main checks run on push and deploy requires a manual main run with passing checks', () => {
  assert.deepEqual(workflow.on, { push: { branches: ['main'] }, workflow_dispatch: null });
  assert.equal(workflow.concurrency['cancel-in-progress'], false);
  assert.deepEqual(Object.keys(workflow.jobs).sort(), [
    'build',
    'deploy',
    'hr-tests',
    'security',
    'typecheck',
  ]);
  for (const job of [build, typecheck, security, hrTests]) {
    assert.equal(job.if, "github.ref == 'refs/heads/main'");
  }
  assert.equal(
    deploy.if,
    "github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch'"
  );
  assert.deepEqual([...deploy.needs].sort(), ['build', 'hr-tests', 'security', 'typecheck']);
  for (const job of [build, typecheck, security, hrTests]) {
    assert.equal(job.needs, undefined);
    assert.ok(!job['continue-on-error']);
    assert.ok(!job.steps?.some((step) => step.uses?.startsWith('azure/webapps-deploy')));
  }
  const commands = typecheck.steps
    .map((step) => step.run)
    .filter(Boolean)
    .join('\n');
  assert.match(commands, /next typegen[\s\S]+npm run ts/);
  assert.ok(typecheck.steps.every((step) => !step['continue-on-error']));
});

test('every HR test shard and the shared security suite must pass before deployment', () => {
  assert.equal(security.uses, './.github/workflows/security-regression.yml');
  assert.deepEqual(security.permissions, { contents: 'read' });
  const { shard } = hrTests.strategy.matrix;
  assert.deepEqual(
    shard,
    shard.map((_, index) => index + 1)
  );
  const run = hrTests.steps.find((step) => step.run?.startsWith('npm run test:hr'));
  assert.equal(run.run, 'npm run test:hr -- --shard=${{ matrix.shard }}/${{ strategy.job-total }}');
  assert.ok(hrTests.steps.every((step) => !step['continue-on-error'] && !step.if));
  assert.ok(!scripts['test:hr'].includes('--passWithNoTests'));
  for (const path of [
    'src/screens/hr/',
    'src/redux/hr/',
    'src/redux/runPayroll/',
    'src/screens/public/employee-application/',
  ]) {
    assert.ok(scripts['test:hr'].includes(` ${path} `));
  }
});

test('Azure receives the zipped standalone app from the same run after the staging check', () => {
  const upload = build.steps.find((step) => step.uses?.startsWith('actions/upload-artifact@'));
  const download = deploy.steps.find((step) => step.uses?.startsWith('actions/download-artifact@'));
  const publish = deploy.steps.find((step) => step.uses?.startsWith('azure/webapps-deploy@'));
  assert.equal(download.with.name, upload.with.name);
  assert.equal(download.with['run-id'], undefined);
  assert.equal(publish.with.package, upload.with.path);
  assert.equal(upload.with['if-no-files-found'], 'error');
  const pack = build.steps.find((step) => step['working-directory'] === 'build/standalone');
  assert.ok(pack.run.includes("-x '.env' '.env.*'"));
  const config = deploy.steps.findIndex((step) => step.run === 'zip -q frontend.zip .env');
  assert.ok(deploy.steps.indexOf(download) < config && config < deploy.steps.indexOf(publish));
  const check = deploy.steps.findIndex((step) =>
    step.run?.includes('verify-leave-settlement-deploy-contract')
  );
  assert.ok(check >= 0 && check < deploy.steps.indexOf(publish));
  assert.ok(!deploy.steps[check]['continue-on-error']);
});

test('installed dependencies only skip npm ci for an exact runtime and lockfile cache hit', () => {
  const { steps } = yaml('.github/actions/frontend-dependencies/action.yml').runs;
  const restore = steps.find((step) => step.uses?.startsWith('actions/cache/restore@'));
  assert.equal(restore.with.path, 'node_modules');
  assert.equal(restore.with['restore-keys'], undefined);
  for (const input of [
    'runner.os',
    'runner.arch',
    'node-version',
    'package-lock.json',
    'package.json',
  ]) {
    assert.ok(restore.with.key.includes(input));
  }
  assert.equal(
    steps.find((step) => step.run?.startsWith('npm ci')).if,
    `steps.${restore.id}.outputs.cache-hit != 'true'`
  );
});
