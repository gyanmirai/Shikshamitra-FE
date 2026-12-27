import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { result as inventory } from './check-ui-consistency.mjs';
import { columnInventory } from './column-inventory.mjs';
import {
  columnCapabilityMatrix as matrix,
  columnCapabilityIssues as issues,
  pendingProjectionGaps,
} from './check-column-capabilities.mjs';

test('every discovered column definition/call site has a capability entry or an explicit dynamic schema', () => {
  assert.deepEqual(inventory.violations, []);
  assert.deepEqual(issues, []);
  assert.deepEqual(pendingProjectionGaps, []);
  assert.equal(matrix.length, columnInventory.length);
  for (const table of matrix) {
    assert.ok(table.columns.length || table.schema, `${table.file}#${table.owner} is unresolved`);
    for (const column of table.columns) {
      assert.equal(typeof column.id, 'string');
      if (column.constraint) {
        assert.ok(
          [
            'payroll-approval-staff',
            'issued-monthly-payslips',
            'hr-leave-year-end-items',
            'payroll-monthly-workbench-table',
          ].includes(table.table) ||
            columnInventory.some((item) => item.tag === 'PilotTable' && item.id === table.table)
        );
      } else if (!column.exception) {
        assert.ok(column.sort, `${table.table}.${column.id} cannot sort`);
        assert.ok(column.filter, `${table.table}.${column.id} cannot filter`);
      } else {
        assert.equal(column.sort, false);
        assert.equal(column.filter, false);
      }
    }
  }
});

test('only the attendance draft remarks editor is excluded from row queries and export', () => {
  const table = matrix.find((entry) => entry.table === 'import-detail-preview-table');
  const editors = table.columns.filter((column) => column.exception);
  assert.deepEqual(
    editors.map((column) => column.id),
    ['remarks']
  );
  assert.equal(editors[0].export, false);
  assert.equal(editors[0].sort, false);
  assert.equal(editors[0].filter, false);
  assert.ok(table.columns.some((column) => column.id === 'attendanceStatus' && column.filter));
});

test('directory, Register and I-card data columns use complete-result capabilities, with action exceptions', () => {
  const expected = {
    'employee-table': [
      'fullName',
      'roleValue',
      'organization',
      'shiftName',
      'mobileNo',
      'email',
      'isTeaching',
      'doi',
      'dob',
      'genderValue',
      'statusValue',
    ],
    'hr-attendance-register': [
      'employeeName',
      'present',
      'exceptions',
      'employeeGroup',
      'department',
      'editability',
    ],
    'employee-icard-selection-table': ['fullName', 'designation', 'readiness'],
  };
  for (const [id, fields] of Object.entries(expected)) {
    const table = matrix.find((entry) => entry.table === id);
    assert.ok(table, id);
    assert.deepEqual(
      table.columns.filter((column) => !column.exception).map((column) => column.id),
      fields
    );
    for (const column of table.columns.filter((entry) => !entry.exception))
      assert.equal(column.sort, 'global before pagination');
    if (id === 'employee-icard-selection-table') {
      assert.ok(table.exportPolicy.includes('generic table export is prohibited'));
      for (const column of table.columns) assert.equal(column.export, false);
    }
  }
  const directory = matrix.find((table) => table.table === 'employee-table');
  assert.equal(directory.columns.find((column) => column.id === 'dob').filter, 'date');
  assert.equal(directory.columns.find((column) => column.id === 'isTeaching').filter, 'enum');
  assert.equal(directory.columns.find((column) => column.id === 'actions').export, false);
});

test('numeric/date ESI fields and formerly invisible salary tables remain in the column audit', () => {
  for (const kind of ['earning', 'deduction']) {
    const table = matrix.find((entry) => entry.table === `hr-${kind}-components`);
    assert.ok(table?.columns.some((column) => column.id === `${kind}ComponentName`));
    assert.ok(table.columns.some((column) => column.id === `${kind}Type`));
  }
  const esi = matrix.find((table) => table.table === 'esi-policy-table');
  for (const id of ['employeeRate', 'employerRate', 'ceiling'])
    assert.equal(esi.columns.find((column) => column.id === id).filter, 'number');
  assert.equal(esi.columns.find((column) => column.id === 'effectiveFrom').filter, 'date');
  for (const id of [
    'payroll-workbench-earnings',
    'payroll-workbench-deductions',
    'payroll-workbench-employer-contributions',
  ]) {
    const table = matrix.find((entry) => entry.table === id);
    assert.deepEqual(
      table.columns.map((column) => column.id),
      ['name', 'amount']
    );
    assert.equal(table.columns[1].filter, 'number');
  }
  assert.equal(matrix.filter((table) => table.exception).length, 2);
});

const dataColumns = (id) => {
  const table = matrix.find((entry) => entry.table === id);
  assert.ok(table, id);
  return table.columns.filter((c) => !c.exception);
};

test('shift status is a named server field and approval details cannot use generic export', () => {
  const status = dataColumns('hr-attendance-shift-management').find((c) => c.id === 'isActive');
  assert.equal(status.sort, 'global before pagination');
  assert.equal(status.filter, 'enum');
  assert.notEqual(status.declaredSort, false);
  assert.notEqual(status.declaredFilter, false);
  assert.deepEqual(
    status.enumOptions.map((o) => o.value),
    ['Active', 'Inactive']
  );
  assert.equal(status.export, 'same global criteria, visible ordered fields');
  const approval = dataColumns('payroll-approval-staff');
  assert.deepEqual(
    approval.map((c) => c.id),
    [
      'staff',
      'section',
      'decision',
      'totalWorkingDays',
      'presentDays',
      'halfWorkingDays',
      'leave',
      'payableDays',
      'totalEarnings',
      'totalDeduction',
      'netPay',
    ]
  );
  assert.deepEqual(
    approval.filter((column) => column.pagedSort).map((column) => column.id),
    ['staff', 'payableDays', 'netPay']
  );
  assert.ok(
    approval.every((c) => !c.filter && c.export === false && c.sort === 'complete local population')
  );
});

test('approval progress filters displayed steps without enabling generic export', () => {
  const progress = dataColumns('payroll-approval-progress');
  assert.deepEqual(
    progress.map(({ id, filter }) => [id, filter]),
    [
      ['stage', 'string'],
      ['staffCount', 'number'],
      ['reviewer', 'string'],
      ['status', 'enum'],
    ]
  );
  assert.ok(progress.every((c) => c.sort === 'complete local population' && c.export === false));
});

test('payroll and settlement use only the criteria implemented by the paged endpoints', () => {
  const register = dataColumns('payroll-monthly-workbench-table');
  const ids = (columns) => columns.map((c) => c.id);
  const fields = JSON.parse(fs.readFileSync('src/screens/hr/hooks/hr-table-fields.json', 'utf8'));
  assert.deepEqual(ids(register), fields['payroll-monthly-workbench-table']);
  assert.deepEqual(ids(register.filter((c) => c.sort)), [
    'employeeName',
    'payableDays',
    'netSalary',
    'netPayDelta',
  ]);
  assert.deepEqual(ids(register.filter((c) => c.filter)), ['issueFilter', 'status']);
  assert.ok(register.every((c) => c.sort === false || c.sort === 'global before pagination'));
  const issued = dataColumns('issued-monthly-payslips');
  assert.deepEqual(ids(issued), ['employeeName', 'monthYear', 'issuedAt', 'isPaid']);
  assert.ok(issued.every((c) => !c.sort && !c.filter && !c.export && c.declaredSort === false));
  const settlement = dataColumns('hr-leave-year-end-items');
  assert.deepEqual(ids(settlement.filter((c) => !c.sort)), ['issues']);
  assert.ok(
    settlement.every(
      (c) => c.filter === false && c.export === 'settlement download with current criteria'
    )
  );
});

test('teacher and school CPD variants retain their scoped fields without page-only operations', () => {
  const claim = ['activity', 'provider', 'completedOn', 'status', 'creditedMinutes'];
  const schemas = {
    'teacher-cpd-verification': ['teacherName', ...claim],
    'teacher-cpd-claims': claim,
    'teacher-pilot-growth': ['teacherName', 'status', 'dueOn', 'followUpDueOn'],
    'teacher-pilot-members': ['teacherName', 'mentorName', 'closed'],
    'school-cpd-population': ['name', 'code', 'startsOn', 'endsOn'],
    'my-school-cpd': claim,
    'school-cpd-records': ['name', ...claim],
    'school-cpd-progress': [
      'name',
      'code',
      'creditedMinutes',
      'boardMinutes',
      'schoolMinutes',
      'openItems',
    ],
  };
  const wrapper = columnInventory.find((item) => item.owner === 'PilotTable');
  assert.equal(wrapper.props.showExport, '{false}');
  assert.equal(wrapper.props.isSearch, '{false}');
  const consumers = columnInventory.filter((item) => item.tag === 'PilotTable');
  assert.deepEqual(consumers.map((item) => item.id).sort(), Object.keys(schemas).sort());
  for (const item of consumers) {
    assert.ok(item.props.title && item.routes.length);
    const columns = dataColumns(item.id);
    assert.deepEqual(
      columns.map((c) => c.id),
      schemas[item.id]
    );
    assert.ok(columns.every((c) => !c.sort && !c.filter && !c.export));
  }
});

test('appraisals use global staff criteria and numeric report fields with a dedicated CSV', () => {
  const staff = matrix.find((table) => table.table === 'hr-staff-appraisals');
  assert.deepEqual(
    staff.columns.map((column) => column.id),
    ['employeeName', 'cycleName', 'reviewerName', 'endsOn', 'status']
  );
  assert.deepEqual(
    staff.columns.map((column) => column.filter),
    ['string', 'string', 'string', 'date', 'enum']
  );
  for (const column of staff.columns) {
    assert.equal(column.sort, 'global before pagination');
    assert.equal(column.export, false);
  }
  const reports = matrix.filter((table) => table.file.endsWith('/appraisals/insights.tsx'));
  assert.equal(reports.length, 3);
  for (const report of reports) {
    assert.ok(report.columns.length >= 2);
    for (const column of report.columns.slice(1)) {
      assert.equal(column.filter, 'number');
      assert.equal(column.sort, 'complete local population');
      assert.equal(column.export, false);
    }
  }
});
