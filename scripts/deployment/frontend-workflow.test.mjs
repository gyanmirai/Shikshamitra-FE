import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { load } = createRequire(import.meta.url)('js-yaml');
const yaml = (path) => load(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
const workflow = yaml('.github/workflows/deploy.yml');
const { build, deploy } = workflow.jobs;

test('main pushes only build and deploy requires a manual main run', () => {
  assert.deepEqual(workflow.on, { push: { branches: ['main'] }, workflow_dispatch: null });
  assert.equal(workflow.concurrency['cancel-in-progress'], false);
  // Type, test and documentation checks run locally before merging.
  assert.deepEqual(Object.keys(workflow.jobs).sort(), ['build', 'deploy']);
  assert.equal(build.if, "github.ref == 'refs/heads/main'");
  assert.equal(build.needs, undefined);
  assert.ok(!build['continue-on-error']);
  assert.ok(!build.steps.some((step) => step.uses?.startsWith('azure/webapps-deploy')));
  assert.equal(
    deploy.if,
    "github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch'"
  );
  assert.deepEqual(deploy.needs, ['build']);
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
