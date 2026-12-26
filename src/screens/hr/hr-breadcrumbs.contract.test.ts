/* eslint-disable import/no-extraneous-dependencies, no-restricted-syntax, no-continue */
import dayjs from 'dayjs';
import ts from 'typescript';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { it, vi, expect, describe } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { hrReportPaths } from 'src/constants/hr-report-paths';
import { hrPaths, payrollDocumentPages } from 'src/constants/hr-menus';

import { salaryStructureHref } from './payroll/structure/salary-editor-navigation';

type Crumb = { name: string; href?: string; onClick?: () => void };
const root = process.cwd();
const screenRoot = 'src/screens/hr/';
const appRoot = 'src/app/(auth-route)/hr/';
const walk = (dir: string): string[] =>
  readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(`${dir}${entry.name}/`) : [`${dir}${entry.name}`]
  );

// Inspect the actual props used by each screen, including its loading/error branches.
// Evaluate only the isolated breadcrumb expression, never the owning screen or its API calls.
function trails(file: string, context: Record<string, unknown> = {}): Crumb[][] {
  const source = ts.createSourceFile(
    file,
    readFileSync(path.join(root, file), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const expressions: ts.Expression[] = [];
  const declarations = new Map<string, ts.Expression>();
  let staffTitle = '';
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === 'staffEditorTitle') {
      staffTitle = node.getText(source);
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      declarations.set(node.name.text, node.initializer);
    }
    if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      node.tagName.getText(source) === 'CustomBreadcrumbs'
    ) {
      const prop = node.attributes.properties.find(
        (attr) => ts.isJsxAttribute(attr) && attr.name.getText(source) === 'links'
      );
      if (
        prop &&
        ts.isJsxAttribute(prop) &&
        prop.initializer &&
        ts.isJsxExpression(prop.initializer) &&
        prop.initializer.expression
      )
        expressions.push(prop.initializer.expression);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return expressions.map((expression) => {
    const resolved = ts.isIdentifier(expression) ? declarations.get(expression.text) : expression;
    if (!resolved) throw new Error(`Missing links in ${file}`);
    const heading = declarations.get('staffFormHeading');
    const prelude = heading
      ? `${staffTitle}
         const isEditForm = ${declarations.get('isEditForm')?.getText(source)};
         const staffFormHeading = ${heading.getText(source)};`
      : '';
    const code = ts.transpile(`${prelude}\n(${resolved.getText(source)})`, {
      target: ts.ScriptTarget.ES2022,
    });
    return runInNewContext(code, {
      hrPaths,
      hrReportPaths,
      ancestors: [],
      heading: 'HR Dashboard',
      own: false,
      pageTitle: 'Leave Center',
      isSelfMode: false,
      isSelfContext: false,
      isCreate: false,
      readOnly: false,
      formEmployee: null,
      rehire: false,
      form: { onFalse: () => {} },
      template: null,
      navigation: { requestNavigation: (navigate: () => void) => navigate() },
      requestedEditId: '',
      candidateName: 'Review Candidate',
      busy: false,
      returnHref: `${hrPaths.employee.onboarding}?page=2`,
      onBack: () => {},
      goBack: () => {},
      handleClose: () => {},
      detailCloseHandler: { current: () => {} },
      employeeId: 'staff-123',
      salaryStructureHref,
      month: dayjs('2026-10-01'),
      selectedMonthKey: '2026-10',
      canOpenOverview: true,
      currentTabLabel: 'Work Calendars',
      currentWorkspace: { value: 'reviews', label: 'Reviews' },
      view: 'history',
      templateArea: false,
      isDesign: false,
      title: 'Reports',
      chooserHref: `${hrReportPaths.choose}?category=staff`,
      savedId: null,
      dialog: { onFalse: () => {} },
      isViewMode: false,
      MY_LEAVE_PATH: '/my-leave',
      viewCalendarView: { onFalse: () => {} },
      ...context,
    }) as Crumb[];
  });
}

const pages = [...walk(appRoot)].filter((file) => file.endsWith('/page.tsx'));
const routePatterns = pages.map((file) => {
  const route = file
    .replace('src/app/(auth-route)', '')
    .replace(/\/\([^/]+\)/g, '')
    .replace(/\/page.tsx$/, '');
  return new RegExp(`^${route.replace(/\[[^\]]+\]/g, '[^/]+')}/?$`);
});

describe('HR breadcrumb route contract', () => {
  for (const file of [...walk(screenRoot), ...walk(appRoot)].filter(
    (name) => name.endsWith('.tsx') && !name.includes('.test.')
  )) {
    const source = readFileSync(path.join(root, file), 'utf8');
    if (!source.includes('<CustomBreadcrumbs')) continue;
    it(`${file} has navigable ancestors, no artificial root, and current-page text`, () => {
      expect(source).not.toContain('HR/Staff');
      for (const links of trails(file)) {
        expect(links.length).toBeGreaterThan(0);
        expect(links.map((link) => link.name)).not.toContain('Staff');
        expect(new Set(links.map((link) => link.name)).size).toBe(links.length);
        expect(links.at(-1)?.href).toBeUndefined();
        expect(links.at(-1)?.onClick).toBeUndefined();
        const destinations = links.flatMap((link) => (link.href ? [link.href] : []));
        expect(new Set(destinations).size).toBe(destinations.length);
        for (const ancestor of links.slice(0, -1)) {
          expect(Boolean(ancestor.href || ancestor.onClick)).toBe(true);
          if (ancestor.href?.startsWith('/hr/')) {
            const pathname = ancestor.href.split('?')[0];
            expect(
              routePatterns.some((pattern) => pattern.test(pathname)),
              ancestor.href
            ).toBe(true);
          }
        }
      }
    });
  }

  it('matches the verified Run Payroll hierarchy and overview destination', () => {
    const file = `${screenRoot}payroll/run-payroll/runPayroll.tsx`;
    expect(trails(file)).toEqual([
      [
        { name: 'Payroll Management', href: '/hr/payroll?month=2026-10' },
        { name: 'Run Payroll' },
      ],
    ]);
    expect(trails(file, { canOpenOverview: false })).toEqual([[{ name: 'Run Payroll' }]]);
  });

  it.each(Object.values(payrollDocumentPages).map(({ title }) => title))(
    'retains the selected payroll month in the %s breadcrumb',
    (title) => {
      expect(trails(`${screenRoot}payroll/payslip-generation/index.tsx`, { title })[0]).toEqual([
        { name: 'Payroll Management', href: '/hr/payroll?month=2026-10' },
        { name: title },
      ]);
    }
  );

  it.each([
    ['new', true, false, 'Create'],
    ['template-123', false, false, 'Edit'],
    ['template-123', false, true, 'View'],
  ])(
    'keeps salary template %s meaningful without exposing its ID',
    (_id, isCreate, readOnly, current) => {
      const links = trails(`${screenRoot}payroll/setting/salary-template-editor.tsx`, {
        isCreate,
        readOnly,
      })[0];
      expect(links.map((link) => link.name)).toEqual([
        'Payroll Management',
        'Salary Templates',
        current,
      ]);
      expect(links[1].href).toBe('/hr/payroll/setting/salary-templates');
    }
  );

  it('retains the staff-specific salary return destination', () => {
    const links = trails(`${screenRoot}payroll/structure/salary-editor-screen.tsx`)[0];
    expect(links).toEqual([
      { name: 'Payroll Management', href: '/hr/payroll' },
      { name: 'Staff Salaries', href: '/hr/payroll/structure?employeeId=staff-123' },
      { name: 'Set Up Salary' },
    ]);
  });

  it('shows the I-card list as its current location without a sibling Directory ancestor', () => {
    expect(trails(`${screenRoot}i-card/index.tsx`)).toEqual([[{ name: 'Staff I-Card' }]]);
  });

  it('keeps Document Types independent of its sibling Staff Directory', () => {
    expect(trails(`${screenRoot}setting/index.tsx`)[0]).toEqual([{ name: 'Document Types' }]);
  });

  it.each([
    [null, 'Create Staff I-Card'],
    [{ id: 'template-123', name: 'Review Template' }, 'Update Staff I-Card'],
  ])(
    'describes I-card create/update state and reuses the existing return callback',
    (template, current) => {
      const handleClose = vi.fn();
      const requestNavigation = vi.fn();
      const links = trails(`${screenRoot}i-card/employee-card-builder.tsx`, {
        template,
        handleClose,
        navigation: { requestNavigation },
      })[0];
      expect(links).toEqual([
        { name: 'Staff I-Card', onClick: expect.any(Function) },
        { name: current },
      ]);
      expect(links[0].href).toBeUndefined();
      links[0].onClick?.();
      expect(requestNavigation).toHaveBeenCalledExactlyOnceWith(handleClose);
    }
  );

  it('uses the permission-based landing page as the Performance ancestor', () => {
    const page = readFileSync(path.join(root, appRoot, 'professional-management/page.tsx'), 'utf8');
    expect(page).toContain(
      "from 'src/screens/hr/professional-management/pilot/teacher-pilot-landing'"
    );
    expect(page).toContain('export default TeacherPilotLanding');
  });

  it.each([
    'overview',
    'reviews',
    'cycles',
    'outcomes',
    'reports',
    'settings',
    'settings/setup',
    'setup',
  ])('redirects retired Performance route %s to the active landing page', (route) => {
    const page = path.join(root, appRoot, 'professional-management', route, 'page.tsx');
    expect(readFileSync(page, 'utf8')).toContain('redirect(hrPaths.professionalManagement.root)');
  });

  it.each(['My Work', 'CPD Verification', 'Development Setup'])(
    'keeps Performance Management as the ancestor for %s',
    (title) => {
      const links = trails(`${screenRoot}professional-management/pilot/teacher-pilot-ui.tsx`, {
        title,
      })[0];
      expect(links).toEqual([
        { name: 'Performance Management', href: hrPaths.professionalManagement.root },
        { name: title },
      ]);
    }
  );

  it.each([
    [false, 'School CPD', { name: 'Performance Management', href: hrPaths.professionalManagement.root }],
    [true, 'My training', { name: 'Dashboard', href: '/dashboard' }],
  ])('follows the owning route hierarchy for %s / %s', (own, heading, ancestor) => {
    const links = trails(
      `${screenRoot}professional-management/school-cpd/cpd-workspace.tsx`,
      { own, heading }
    )[0];
    expect(links).toEqual([ancestor, { name: heading }]);
  });

  it.each([
    [null, '', 'Add Staff'],
    [null, 'staff-123', 'Update Staff'],
    [
      { id: 'staff-123', fullName: 'Review Candidate' },
      'staff-123',
      'Update Staff (Review Candidate)',
    ],
  ])(
    'describes staff create/edit state while data loads',
    (formEmployee, requestedEditId, current) => {
      const links = trails(`${screenRoot}employee/employee.tsx`, {
        formEmployee,
        requestedEditId,
      })[0];
      expect(links.map((link) => link.name)).toEqual(['Staff Directory', current]);
      expect(links[0].onClick).toBeTypeOf('function');
    }
  );

  it('shows rehire separately from updating the previous period', () => {
    const links = trails(`${screenRoot}employee/employee.tsx`, { rehire: true })[0];
    expect(links.map((link) => link.name)).toEqual(['Staff Directory', 'Rehire Staff']);
  });

  it('includes the nested ESIC policies location', () => {
    const links = trails(
      `${appRoot}(Payroll-Management)/payroll/setting/statutory-schemes/page.tsx`,
      { view: 'policies' }
    )[0];
    expect(links).toEqual([
      { name: 'Payroll Management', href: '/hr/payroll' },
      { name: 'Statutory Schemes', href: '/hr/payroll/setting/statutory-schemes' },
      { name: 'ESIC Policies' },
    ]);
  });

  it('shows loaded onboarding application context after its guarded list ancestor', () => {
    const links = trails(`${screenRoot}employee-onboarding/application-detail.tsx`)[1];
    expect(links.map((link) => link.name)).toEqual([
      'Staff Onboarding',
      'Review Candidate Application',
    ]);
    expect(links[0].onClick).toBeTypeOf('function');
  });

  it.each(['history', 'templates', 'choose', 'generate', 'design', 'result'])(
    'handles the %s report route including deep links',
    (view) => {
      const title = {
        history: 'Reports',
        templates: 'Report templates',
        choose: 'Choose report template',
        generate: 'Report options',
        design: 'Edit template',
        result: 'Generated report',
      }[view];
      const links = trails(`${screenRoot}reports/workspace/ReportHeader.tsx`, {
        view,
        title,
        isDesign: view === 'design',
        templateArea: ['design', 'templates'].includes(view),
      })[0];
      expect(links.at(-1)).toEqual({ name: title });
      if (view !== 'history') expect(links[0]).toEqual({ name: 'Reports', href: '/hr/reports' });
      if (view === 'generate') expect(links[1].href).toBe('/hr/reports/generate?category=staff');
    }
  );

  it('preserves self-service navigation outside the HR context', () => {
    const links = trails(`${screenRoot}leave-request/apply-leave.tsx`, { isSelfMode: true });
    expect(links[1]).toEqual([{ name: 'Dashboard', href: '/dashboard/' }, { name: 'My Leave' }]);
    expect(links[0].map((link) => link.name)).toEqual(['Dashboard', 'My Leave', 'Leave Calendar']);
  });
});
