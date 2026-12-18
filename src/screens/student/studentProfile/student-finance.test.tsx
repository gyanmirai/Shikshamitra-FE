import { useState } from 'react';
import { mswServer } from 'src/test/mswServer';
import { http, delay, HttpResponse } from 'msw';
import userEvent from '@testing-library/user-event';
import { screen, within } from '@testing-library/react';
import { it, vi, expect, beforeAll, beforeEach } from 'vitest';
import { FeeCollectionStatusType } from 'src/enums/fee-collection-type';

import {
  studentProfile,
  profileNavigation,
  renderProfileComponent,
} from './student-profile-test-fixture';

let Finance: typeof import('./finance').default;

beforeAll(async () => {
  ({ default: Finance } = await import('./finance'));
});

vi.mock(
  'src/screens/finance/InvoiceAndReceipt/Components/ReceiptManagement/Components/ReceiptPreviewDialog',
  () => ({
    default: ({ receiptId }: { receiptId: string }) => (
      <div role="dialog">Saved receipt {receiptId}</div>
    ),
  })
);

const collectionsView = 'Finance.Fees.FeeCollections.View';
const structureView = 'Finance.Fees.StructureAssign.View';
const receiptsView = 'Finance.Fees.InvoiceReceipt.View';
const year = 'ad400005-0000-4000-8000-000000000001';
const previousYear = 'ad400005-0000-4000-8000-000000000002';
const feesPath = '*/api/fee-collections/:studentId/fee-details';
const assignmentPath = '*/api/student-fee-structure/student/:studentId';
const student = {
  ...studentProfile,
  recordsAccess: 'Full' as const,
  academicYearId: year,
  enrollmentHistory: [
    { id: 'record-1', academicYearId: year, academicYearName: '2026-2027', isActive: true },
  ],
};

const overview = {
  totalFee: 48000,
  netFee: 45000,
  paidFee: 30000,
  pendingFee: 15000,
  overdueFee: 5000,
  concessionAmount: 3000,
};
const payment = {
  paymentId: 'payment-1',
  receiptNumber: 'REC-0142',
  date: '2026-11-16',
  amount: 30000,
  paymentMethods: [],
  status: FeeCollectionStatusType.Paid,
  receipts: [
    { receiptId: 'saved-1', receiptNumber: 'REC-0142', scope: 'Fee', hasPdf: true },
    { receiptId: 'unsaved-1', receiptNumber: 'REC-0143', scope: 'Fee', hasPdf: false },
  ],
};
const charge = {
  chargeId: 'charge-1',
  name: 'Late fee',
  amount: 1000,
  paidAmount: 0,
  pendingAmount: 800,
  waivedAmount: 200,
  status: FeeCollectionStatusType.Pending,
};
const feeHead = {
  feeHeadId: 'head-1',
  feeHeadName: 'Tuition fee',
  amount: 48000,
  paidAmount: 30000,
  pendingAmount: 15000,
  concessionAmount: 3000,
  status: FeeCollectionStatusType.Overdue,
};
const feeResponse = (overrides: object = {}) =>
  HttpResponse.json({
    student: { id: student.studentId },
    feeOverview: overview,
    feeHeads: [feeHead],
    charges: [charge],
    payments: [payment],
    concessions: [
      {
        concessionRequestConcessionTypeId: 'concession-1',
        concessionTypeName: 'Merit concession',
        amount: 3000,
      },
    ],
    ...overrides,
  });

beforeEach(() => {
  profileNavigation.query = '?view=finance&search=Kabir';
});

it('keeps the charges and assigned structure cards visible with scoped loading feedback', async () => {
  mswServer.use(
    http.get(feesPath, async () => {
      await delay(350);
      return feeResponse();
    }),
    http.get(assignmentPath, async () => {
      await delay(200);
      return HttpResponse.json({
        studentId: student.studentId,
        academicYearId: year,
        structureName: 'Class fees',
      });
    })
  );
  renderProfileComponent(<Finance student={student} />, [collectionsView, structureView]);

  const charges = screen.getByRole('heading', { name: 'Additional charges' }).closest('section')!;
  const structure = screen
    .getByRole('heading', { name: 'Assigned fee structure' })
    .closest('section')!;
  expect(within(charges).getByRole('status', { name: 'Loading additional charges' })).toBeVisible();
  expect(within(charges).queryByText('Pending charges')).not.toBeInTheDocument();
  expect(
    within(structure).getByRole('status', { name: 'Loading assigned fee structure' })
  ).toBeVisible();
  expect(await within(charges).findByText('Late fee')).toBeVisible();
  expect(await within(structure).findByText('Class fees')).toBeVisible();
});

it('shows the assigned structure and canonical fee statement for the profile year without a year subtitle', async () => {
  const reads = vi.fn(({ request }: { request: Request }) => {
    expect(new URL(request.url).searchParams.get('academicYearId')).toBe(year);
    return feeResponse();
  });
  mswServer.use(
    http.get(feesPath, reads),
    http.get(assignmentPath, ({ request }) => {
      expect(new URL(request.url).searchParams.get('academicYearId')).toBe(year);
      return HttpResponse.json({
        studentId: student.studentId,
        academicYearId: year,
        structureName: 'Class 3 Regular Fees',
        assignment: { registrationJoiningDate: '2026-08-17T00:00:00Z' },
      });
    })
  );
  renderProfileComponent(<Finance student={student} />, [collectionsView, structureView]);

  expect(await screen.findByText('Class 3 Regular Fees')).toBeVisible();
  const summary = screen.getByRole('tabpanel', { name: 'Fee Summary' });
  expect(within(summary).queryByText('Academic year 2026-2027')).not.toBeInTheDocument();
  const schoolFees = within(summary)
    .getByRole('heading', { name: 'School fees' })
    .closest('section');
  expect(schoolFees).toHaveTextContent(
    /Total fees.*48,000.*Concession.*-.*3,000.*Fees after deductions.*45,000.*Paid so far.*-.*30,000.*Pending fees.*15,000/
  );
  expect(within(schoolFees!).getByText(/Includes.*5,000 overdue/)).toBeVisible();
  const structure = within(summary)
    .getByRole('heading', { name: 'Assigned fee structure' })
    .closest('section');
  expect(structure).toHaveTextContent('Class 3 Regular Fees');
  expect(structure).toHaveTextContent(/Actual joining date\s*17\/08\/2026/i);
  const charges = within(summary)
    .getByRole('heading', { name: 'Additional charges' })
    .closest('section');
  expect(within(charges!).getByText(/800/)).toBeVisible();
  expect(within(charges!).getByText('Late fee')).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Open fee collections' })).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('tab', { name: 'Fee Breakdown' }));
  expect(await screen.findByText('Tuition fee')).toBeVisible();
  expect(screen.getByText('Late fee')).toBeVisible();
  expect(screen.getByText('Merit concession')).toBeVisible();
  expect(screen.queryByText('Academic year 2026-2027')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Open fee collections' })).not.toBeInTheDocument();
  expect(reads).toHaveBeenCalledTimes(1);
});

it.each([
  ['Finance View', [], 'Full'],
  ['full Student Records access', [collectionsView], 'Summary'],
] as const)('does not fetch fees without %s', async (_, grants, recordsAccess) => {
  const read = vi.fn(() => feeResponse());
  mswServer.use(http.get(feesPath, read));
  renderProfileComponent(<Finance student={{ ...student, recordsAccess }} />, [...grants]);
  expect(await screen.findByText(/you don’t have access/i)).toBeVisible();
  expect(read).not.toHaveBeenCalled();
  expect(screen.queryByRole('link', { name: 'Open fee collections' })).not.toBeInTheDocument();
});

it('labels an empty scoped record, and checks assignment access independently', async () => {
  const readAssignment = vi.fn();
  mswServer.use(
    http.get(feesPath, () =>
      feeResponse({
        feeOverview: { totalFee: 0, paidFee: 0, pendingFee: 0 },
        feeHeads: [],
        charges: [],
        payments: [],
        concessions: [],
      })
    ),
    http.get(assignmentPath, readAssignment)
  );
  renderProfileComponent(<Finance student={student} />, [collectionsView]);
  expect(await screen.findByText('No fee activity for this academic year.')).toBeVisible();
  expect(readAssignment).not.toHaveBeenCalled();
});

it('retries a failed fee read and shows the saved joining date before assignment', async () => {
  const read = vi
    .fn()
    .mockImplementationOnce(() => new HttpResponse(null, { status: 500 }))
    .mockImplementationOnce(() => feeResponse());
  mswServer.use(
    http.get(feesPath, read),
    http.get(assignmentPath, () =>
      HttpResponse.json({ error: { code: 'Finance:Assignment:NotAssigned' } }, { status: 400 })
    ),
    http.post('*/api/student-fee-structure/contexts', async ({ request }) => {
      expect(await request.json()).toMatchObject({
        studentIds: [student.studentId],
        academicYearId: year,
      });
      return HttpResponse.json([
        { studentId: student.studentId, academicYearId: year, joiningDate: '2026-08-17T00:00:00Z' },
      ]);
    })
  );
  renderProfileComponent(<Finance student={student} />, [collectionsView, structureView]);
  expect(await screen.findByRole('alert')).toHaveTextContent('Fee details could not be loaded');
  expect(screen.queryByRole('link', { name: 'Open fee collections' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('No fee structure assigned')).toBeVisible();
  expect(await screen.findByText('17/08/2026')).toBeVisible();
  expect(screen.getByText(/15,000/)).toBeVisible();
});

it('retrieves the new year before showing balances', async () => {
  mswServer.use(
    http.get(feesPath, async ({ request }) => {
      if (new URL(request.url).searchParams.get('academicYearId') === previousYear) {
        await delay(200);
        return feeResponse({ feeOverview: { ...overview, pendingFee: 8500 } });
      }
      return feeResponse();
    })
  );
  function ChangeYear() {
    const [academicYearId, setYear] = useState(year);
    return (
      <>
        <button type="button" onClick={() => setYear(previousYear)}>
          Change year
        </button>
        <Finance student={{ ...student, academicYearId }} />
      </>
    );
  }
  renderProfileComponent(<ChangeYear />, [collectionsView]);
  expect(await screen.findByText(/15,000/)).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Change year' }));
  expect(screen.queryByText(/15,000/)).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Open fee collections' })).not.toBeInTheDocument();
  expect(await screen.findByText(/8,500/)).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Open fee collections' })).not.toBeInTheDocument();
});

it.each([true, false])('checks receipt preview grant separately (%s)', async (canViewReceipts) => {
  profileNavigation.query += '&financeSection=payments';
  mswServer.use(http.get(feesPath, () => feeResponse()));
  renderProfileComponent(<Finance student={student} />, [
    collectionsView,
    ...(canViewReceipts ? [receiptsView] : []),
  ]);
  expect(await screen.findByText('REC-0142')).toBeVisible();
  expect(screen.queryByText('Academic year 2026-2027')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Open fee collections' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Preview receipt REC-0143' })
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Download receipt REC-0143' })
  ).not.toBeInTheDocument();
  const preview = screen.queryByRole('button', { name: 'Preview receipt REC-0142' });
  if (canViewReceipts) {
    expect(preview).toBeInTheDocument();
    await userEvent.click(preview!);
    expect(await screen.findByRole('dialog')).toHaveTextContent('Saved receipt saved-1');
  } else {
    expect(preview).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Download receipt REC-0142' })
    ).not.toBeInTheDocument();
  }
});

it.each([
  ['breakdown', 'Fee heads table', 'No fee heads for this academic year.'],
  ['payments', 'Payment History table', 'No payments recorded.'],
])('keeps the empty %s table inside its profile panel', async (section, name, emptyText) => {
  profileNavigation.query += `&financeSection=${section}`;
  mswServer.use(
    http.get(feesPath, () =>
      feeResponse({ feeHeads: [], charges: null, payments: null, concessions: null })
    )
  );
  renderProfileComponent(<Finance student={student} />, [collectionsView]);

  const table = await screen.findByRole('table', { name });
  expect(within(table).getByText(emptyText)).toBeVisible();
});
