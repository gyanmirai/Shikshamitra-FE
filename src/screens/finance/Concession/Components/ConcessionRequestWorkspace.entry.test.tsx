import { useFormik } from 'formik';
import { Provider } from 'react-redux';
import { it, vi, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, fireEvent } from '@testing-library/react';

import ConcessionRequestWorkspace from './ConcessionRequestWorkspace';
import { policy, context } from '../../../../../e2e/fixtures/concession-request-ui/data';
import RequestEnteredInstallments, {
  RequestEnteredAllowance,
} from './ConcessionSteps/RequestEnteredInstallments';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const theme = createTheme(defaultSettings);
const store = configureStore({ reducer: { confirmPopup: () => ({ isChanges: true }) } });

function Editor({
  startSelected = true,
  maximum = policy.maximumFixedAmount,
  percentage = false,
}: {
  startSelected?: boolean;
  maximum?: number | null;
  percentage?: boolean;
}) {
  const heads = [
    { feeHeadId: 'tuition', feeHeadName: 'School tuition', amount: 5000 },
    { feeHeadId: 'school', feeHeadName: 'School fees', amount: 5000 },
  ];
  const requestContext = {
    ...context,
    eligibleDueFees: heads.flatMap((head) =>
      context.eligibleDueFees.map((line) => ({
        ...line,
        feeHeadId: head.feeHeadId,
        feeHeadName: head.feeHeadName,
        dueFeeId: `${head.feeHeadId}-${line.dueFeeId}`,
      }))
    ),
  };
  const requestPolicy = {
    ...policy,
    calculationMethod: percentage ? ('Percentage' as const) : ('FixedAmount' as const),
    maximumFixedAmount: maximum,
    maximumPercentage: 100,
  };
  const formik = useFormik({
    initialValues: {
      concessionTypeId: 'sibling',
      selectedFeeHeads: { sibling: startSelected ? heads.map((head) => head.feeHeadId) : [] },
      dueFeeEntries: {},
    },
    onSubmit: () => undefined,
  });
  return (
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <ConcessionRequestWorkspace
          policyFields={<span>Policy</span>}
          feeHeads={heads}
          installments={requestContext.eligibleDueFees}
          selectedIds={formik.values.selectedFeeHeads.sibling}
          onToggle={(id) =>
            formik.setFieldValue(
              'selectedFeeHeads.sibling',
              formik.values.selectedFeeHeads.sibling.includes(id)
                ? formik.values.selectedFeeHeads.sibling.filter((value) => value !== id)
                : [...formik.values.selectedFeeHeads.sibling, id]
            )
          }
          allowance={
            <RequestEnteredAllowance
              formik={formik}
              requestContext={requestContext}
              policy={requestPolicy}
            />
          }
          renderFeeValueFields={(feeHeadId, breakdownFooter) => (
            <RequestEnteredInstallments
              formik={formik}
              requestContext={requestContext}
              policy={requestPolicy}
              feeHeadId={feeHeadId}
              guided
              breakdownFooter={breakdownFooter}
            />
          )}
        />
      </ThemeProvider>
    </Provider>
  );
}

it('guides fee selection and makes the selected fee ready for entry', async () => {
  render(<Editor startSelected={false} />);
  expect(screen.getByText('Select a fee to see its impact here.')).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Enter the Concession' })).not.toBeInTheDocument();
  const fees = screen.getByRole('list', { name: 'Eligible fee heads' });
  const toggle = within(fees).getByRole('button', { name: 'School tuition' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(within(fees).queryByRole('checkbox')).toBeNull();
  expect(screen.queryByRole('tablist')).toBeNull();

  await act(async () => fireEvent.click(toggle));

  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(toggle).toHaveAccessibleDescription('Included');
  expect(screen.getByText('1 selected fee')).toBeVisible();
  const editor = within(fees).getByRole('region', { name: 'School tuition' });
  expect(editor.id).toBe(toggle.getAttribute('aria-controls'));
  expect(
    within(editor).getByRole('button', { name: 'Partial concession', pressed: true })
  ).toBeVisible();
  expect(within(editor).queryByRole('button', { name: /^(Remove|Include) fee$/ })).toBeNull();
  expect(within(editor).getByRole('textbox', { name: 'Total concession amount' })).toBeVisible();
  expect(
    within(editor).getByRole('button', { name: 'View installment breakdown' })
  ).toHaveAttribute('aria-expanded', 'false');
  expect(within(fees).queryByRole('region', { name: 'School fees' })).not.toBeInTheDocument();
});

it('requires Apply before entering the full eligible amount and covers each installment', async () => {
  render(<Editor maximum={5500} />);
  const editor = within(screen.getByRole('region', { name: 'School tuition' }));
  const amount = editor.getByRole('textbox', { name: 'Total concession amount' });
  fireEvent.change(amount, { target: { value: '150' } });
  fireEvent.click(editor.getByRole('button', { name: 'Total concession' }));
  const applyTotal = editor.getByRole('button', { name: 'Apply total concession' });
  expect(editor.getByRole('status', { name: 'Concession request allowance' })).toHaveTextContent(
    /Entered\s*₹\s*0/
  );
  expect(applyTotal).toHaveTextContent('Apply');
  expect(applyTotal).toBeEnabled();
  await act(async () => fireEvent.click(applyTotal));
  expect(editor.getByRole('status', { name: 'Concession request allowance' })).toHaveTextContent(
    /Entered\s*₹\s*5,000/
  );
  fireEvent.click(editor.getByRole('button', { name: 'View installment breakdown' }));
  const breakdown = within(editor.getByRole('table', { name: 'Installment concessions table' }));
  expect(breakdown.getByRole('columnheader', { name: 'Eligible' })).toBeVisible();
  expect(breakdown.queryByRole('columnheader', { name: 'Concession amount' })).toBeNull();
  expect(breakdown.queryByRole('textbox', { name: /Half-Yearly [12].*amount/ })).toBeNull();
  expect(editor.queryByRole('button', { name: /^(Remove|Include) fee$/ })).toBeNull();

  fireEvent.click(editor.getByRole('button', { name: 'Partial concession' }));
  expect(breakdown.getByRole('columnheader', { name: 'Concession amount' })).toBeVisible();
  const installments = breakdown.getAllByRole('textbox', { name: /Half-Yearly [12].*amount/ });
  expect(installments).toHaveLength(2);
  installments.forEach((field) => {
    expect(field).toHaveValue('₹ 2,500');
    expect(field).toBeEnabled();
  });
  expect(editor.getByRole('textbox', { name: 'Total concession amount' })).toHaveValue('₹ 150');
});

it.each([false, true])(
  'blocks total coverage beyond the request allowance (percentage=%s)',
  (percentage) => {
    render(<Editor percentage={percentage} />);
    const editor = within(screen.getByRole('region', { name: 'School tuition' }));
    fireEvent.click(editor.getByRole('button', { name: 'Total concession' }));
    const applyTotal = editor.getByRole('button', { name: 'Apply total concession' });
    expect(applyTotal).toBeDisabled();
    expect(applyTotal).toHaveAccessibleDescription(/remaining policy allowance/);
  }
);

it('shows one fee editor and shares the fixed request maximum across fees', async () => {
  render(<Editor />);
  const fees = within(screen.getByRole('list', { name: 'Eligible fee heads' }));
  const tuitionCard = fees.getByRole('region', { name: 'School tuition' });
  const allowance = within(tuitionCard).getByRole('status', {
    name: 'Concession request allowance',
  });
  expect(allowance).toHaveTextContent('Maximum concession allowed');
  expect(fees.queryByRole('region', { name: 'School fees' })).toBeNull();
  fireEvent.click(within(tuitionCard).getByRole('button', { name: 'Enter by installment' }));
  const tuition = within(tuitionCard).getByRole('textbox', { name: /Half-Yearly 1.*amount/ });
  await act(async () => fireEvent.change(tuition, { target: { value: '750' } }));
  expect(allowance).toHaveTextContent(/Entered\s*₹\s*750/);

  const tuitionToggle = fees.getByRole('button', { name: 'School tuition' });
  const schoolToggle = fees.getByRole('button', { name: 'School fees' });
  fireEvent.click(schoolToggle);
  expect(tuitionToggle).toHaveAttribute('aria-expanded', 'false');
  const schoolCard = fees.getByRole('region', { name: 'School fees' });
  expect(within(schoolCard).getByRole('status')).toHaveTextContent(/Entered\s*₹\s*750/);
  fireEvent.click(within(schoolCard).getByRole('button', { name: 'Enter by installment' }));
  const school = within(schoolCard).getByRole('textbox', { name: /Half-Yearly 1.*amount/ });
  expect(school).toHaveAccessibleDescription(/Available for this installment: ₹\s*250/);
  fireEvent.change(school, { target: { value: '251' } });
  expect(school).toHaveValue('');
  await act(async () => fireEvent.change(school, { target: { value: '250' } }));
  expect(school).toHaveValue('₹ 250');
  expect(within(schoolCard).queryByRole('button', { name: /^(Remove|Include) fee$/ })).toBeNull();
  fireEvent.click(tuitionToggle);
  expect(tuition).toHaveValue('₹ 750');
  expect(tuition).toBeVisible();
});

it('keeps bulk drafts and checked installments when switching methods and fees', async () => {
  render(<Editor />);
  const tuitionCard = screen.getByRole('region', { name: 'School tuition' });
  const editor = within(tuitionCard);
  const total = () => editor.getByRole('textbox', { name: 'Total concession amount' });
  fireEvent.change(total(), { target: { value: '150' } });
  expect(editor.queryByRole('textbox', { name: 'Amount per installment' })).toBeNull();
  fireEvent.click(editor.getByRole('button', { name: 'View installment breakdown' }));
  const targetName = /Select Half-Yearly 1.*for bulk actions/;
  fireEvent.click(editor.getByRole('checkbox', { name: targetName }));
  fireEvent.click(editor.getByRole('button', { name: 'Same per installment' }));
  expect(editor.getByRole('textbox', { name: 'Amount per installment' })).toBeVisible();
  expect(editor.queryByRole('textbox', { name: 'Total concession amount' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'School tuition' }));
  expect(screen.getByRole('button', { name: 'School tuition' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  expect(screen.getByText('2 selected fees')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'School fees' }));
  expect(screen.getByRole('region', { name: 'School fees' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'School tuition' }));
  fireEvent.click(editor.getByRole('button', { name: 'Split a total' }));
  expect(total()).toHaveValue('₹ 150');
  expect(editor.getByRole('checkbox', { name: targetName })).not.toBeChecked();
});
