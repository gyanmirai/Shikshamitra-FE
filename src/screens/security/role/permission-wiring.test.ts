import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { it, expect, describe } from 'vitest';

const source = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
// Use ESLint's installed YAML parser without adding a production dependency.
const { load } = createRequire(import.meta.url)('js-yaml') as { load: (text: string) => unknown };
type Workflow = {
  on: Record<string, unknown>;
  permissions?: Record<string, string>;
  jobs: Record<
    string,
    {
      if: string;
      needs?: string[] | string;
      permissions?: Record<string, string>;
      steps?: { name?: string; run?: string; uses?: string; with?: Record<string, unknown> }[];
    }
  >;
};
const workflow = (name: string) => load(source(`.github/workflows/${name}.yml`)) as Workflow;

describe('permission security wiring', () => {
  it('keeps deployment manual and allows read-only checks on pull requests to main', () => {
    const deploy = workflow('deploy');
    const security = workflow('security-regression');
    expect(deploy.on).toEqual({ push: { branches: ['main'] }, workflow_dispatch: null });
    expect(Object.keys(deploy.jobs).toSorted()).toEqual(['build', 'deploy']);
    expect(deploy.jobs.deploy.needs).toEqual(['build']);
    expect(security.on).toEqual({ workflow_call: null, pull_request: { branches: ['main'] } });
    expect(security.permissions).toEqual({ contents: 'read' });
    expect(security.jobs['frontend-security'].needs).toBe('source-security');
    expect(JSON.stringify(security)).not.toContain('secrets.');
    expect(JSON.stringify(security.jobs['source-security'])).toContain('--redact=100');
    expect(JSON.stringify(security.jobs['frontend-security'])).toContain('--audit-level=high');
    const securityRun = security.jobs['frontend-security'].steps?.find(
      (step) => step.name === 'Run Security Regression'
    )?.run;
    const commands = security.jobs['frontend-security'].steps?.map((step) => step.run ?? '') ?? [];
    const runner = 'node scripts/qa/security-suite.mjs ';
    const suites = commands.filter((command) => command.startsWith(runner));
    expect(suites.length).toBeGreaterThanOrEqual(6);
    expect(commands.join('\n')).not.toContain('npx vitest run');
    expect(commands.join('\n')).toContain('scripts/qa/security-suite.test.mjs');
    expect(commands.join('\n')).toContain('eslint --quiet --no-ignore');
    expect(suites.join(' ')).toContain('src/screens/finance/ConcessionAdmin');
    expect(securityRun).toContain(runner);
    expect(securityRun).toContain('src/screens/security/role');
    expect(securityRun).toContain('src/utils/permissions.test.ts');
    const { deploy: staging, build } = deploy.jobs;
    expect(staging.if).toBe(
      "github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch'"
    );
    expect(build.if).toBe("github.ref == 'refs/heads/main'");
    Object.values(security.jobs).forEach((job) => {
      expect(job.if).toBe(
        "github.ref == 'refs/heads/main' || (github.event_name == 'pull_request' && github.base_ref == 'main')"
      );
      expect(job.permissions).toEqual({ contents: 'read' });
      const checkout = job.steps?.find((step) => step.uses?.startsWith('actions/checkout@'));
      expect(checkout?.with?.['persist-credentials']).toBe(false);
    });
  });

  it.each(['role', 'user'])(
    'retains the separate legacy %s dialogs and exact management guard',
    (provider) => {
      const screen = source(`src/screens/security/${provider}/index.tsx`);
      expect(screen).not.toMatch(/<PermissionDialog|<PermissionEditor|Permissions and visibility/);
      if (provider === 'role') {
        expect(screen).toContain('<RolePermissionDialogs');
        const dialogs = source('src/screens/security/role/role-permission-dialogs.tsx');
        expect(dialogs).toContain('providerName="R"');
        expect(dialogs).toContain("mode={visibility ? 'visibility' : 'actions'}");
        const actions = source('src/screens/security/role/role-row-actions.tsx');
        expect(actions).toContain(
          "hasGrantedPermission(permissions, 'AbpIdentity.Roles.ManagePermissions')"
        );
        expect(actions).toContain("onAction('visibility', role)");
        expect(actions).toContain("onAction('permissions', role)");
      } else {
        expect(screen).toContain('<PermissionAccessForm');
        expect(screen).toContain('providerName="U"');
        expect(screen).toContain('<VisibilityForm');
        expect(screen).toContain('providerName="U" mode="visibility"');
        expect(screen).toContain('<UserTable onAction={onAction}');
        expect(source('src/screens/security/user/user-table.tsx')).toContain('<UserRowActions');
        const actions = source('src/screens/security/user/user-row-actions.tsx');
        expect(actions).toContain(
          "hasGrantedPermission(permissions, 'AbpIdentity.Users.ManagePermissions')"
        );
        expect(actions).toContain("onAction('visibility', user)");
        expect(actions).toContain("onAction('permissions', user)");
      }
    }
  );

  it('keeps exact-action authorization free of aliases or development bypasses', () => {
    expect(source('src/utils/permissions.ts')).not.toMatch(
      /NODE_ENV|normalizeStudentPermission|LEGACY_PREFIX/
    );
  });
});
