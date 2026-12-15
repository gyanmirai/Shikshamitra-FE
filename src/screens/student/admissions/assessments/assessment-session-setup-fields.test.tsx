import type { AssessmentScope } from 'src/redux/student/admissions/admission-assessment-types';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { it, vi, expect } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { sessionSetupInitialValues } from './assessment-session-setup-model';
import { AssessmentSessionSetupFields } from './assessment-session-setup-fields';

import type { SessionSetupValues } from './assessment-session-setup-model';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/form-section-card', () => ({
  FormSectionCard: ({ children }: any) => <section>{children}</section>,
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, disabled, value }: any) => (
    <select
      aria-label={label}
      disabled={disabled}
      value={Array.isArray(value) ? value[0] : value}
      onChange={() => {}}
    >
      <option value={Array.isArray(value) ? value[0] : value}>{label}</option>
    </select>
  ),
}));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({ label, disabled }: any) => <input aria-label={label} disabled={disabled} />,
  TimePicker: ({ label, disabled, slotProps }: any) => (
    <input aria-label={label} disabled={disabled} onBlur={slotProps.textField.onBlur} />
  ),
  DateTimePicker: ({ label, disabled, slotProps }: any) => (
    <input aria-label={label} disabled={disabled} onBlur={slotProps.textField.onBlur} />
  ),
}));
vi.mock('src/components/custom-numeric-format', () => ({
  default: ({ label, disabled, value }: any) => (
    <input aria-label={label} disabled={disabled} value={value} onChange={() => {}} />
  ),
}));

const scopes: AssessmentScope[] = [
  {
    admissionOfferingId: 'offering',
    workflowStageDefinitionId: 'stage',
    offeringName: 'Class 1',
    className: 'Class 1',
    stageName: 'Entrance exam',
    workflowDefinitionId: 'workflow',
    workflowVersion: 3,
    schedulingEnabled: true,
  },
];
function Fields({
  identityLocked,
  roomOptions = [],
  pipeline = false,
  scheduled = false,
}: {
  identityLocked: boolean;
  roomOptions?: any[];
  pipeline?: boolean;
  scheduled?: boolean;
}) {
  const formik = useFormik<SessionSetupValues>({
    initialValues: {
      ...sessionSetupInitialValues(),
      name: 'Existing session',
      offeringIds: ['offering'],
      stageIds: { offering: 'stage' },
      ...(scheduled
        ? { startsAt: dayjs('2035-01-15T03:00:00Z'), endsAt: dayjs('2035-01-15T04:00:00Z') }
        : {}),
    },
    validateOnChange: false,
    onSubmit: () => {},
  });
  return (
    <>
      <output data-testid="schedule-touched">{JSON.stringify(formik.touched)}</output>
      <AssessmentSessionSetupFields
        formik={formik}
        scopes={scopes}
        rooms={roomOptions}
        interviewers={[]}
        bookedCount={0}
        disabled={false}
        identityLocked={identityLocked}
        pipeline={pipeline}
      />
    </>
  );
}
it('reuses room and schedule fields in Pipeline without editable class or stage selectors', () => {
  render(<Fields identityLocked={false} pipeline />);
  expect(screen.queryByRole('combobox', { name: 'Classes' })).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: /Select Assessment/ })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Date')).toBeInTheDocument();
  expect(screen.getByLabelText('Starts at')).toBeDisabled();
  expect(screen.getByRole('combobox', { name: /Institute room/ })).toBeInTheDocument();
});
it('locks existing session identity before the first booking without disabling ordinary details', async () => {
  render(<Fields identityLocked />);
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
  expect(screen.getByRole('combobox', { name: 'Assessment type' })).toBeDisabled();
  expect(screen.getByRole('combobox', { name: 'Classes' })).toBeDisabled();
  expect(screen.queryByRole('combobox', { name: /Select Assessment/ })).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: /Slot Name/ })).toBeEnabled();
  expect(screen.getByLabelText('Starts at')).toBeEnabled();
});
it('permits selecting type and Offering/stage identity for a new unbooked session', async () => {
  render(<Fields identityLocked={false} />);
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
  expect(screen.getByRole('combobox', { name: 'Assessment type' })).toBeEnabled();
  expect(screen.getByRole('combobox', { name: 'Classes' })).toBeEnabled();
  expect(screen.queryByRole('combobox', { name: /Select Assessment/ })).not.toBeInTheDocument();
});

it.each([false, true])(
  'refreshes loaded rooms, searches buildings and fills capacity (Pipeline: %s)',
  async (pipeline) => {
    const room = {
      id: 'r1',
      roomName: 'A002',
      buildingName: 'Main Academic Block',
      buildingId: 'b',
      floorName: 'Ground Floor',
      floorId: 'f',
      capacity: 40,
    };
    const { rerender } = render(<Fields identityLocked={false} pipeline={pipeline} />);
    await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
    rerender(<Fields identityLocked={false} roomOptions={[room]} pipeline={pipeline} />);
    const input = screen.getByRole('combobox', { name: 'Institute room' });
    fireEvent.change(input, { target: { value: 'Main Academic' } });
    fireEvent.focus(input);
    const option = await screen.findByRole('option', { name: 'A002 Ground Floor 40 Seats' });
    fireEvent.click(option);
    await waitFor(() => expect(input).toHaveValue('A002'));
    expect(screen.getByLabelText(pipeline ? 'Capacity' : 'Session capacity')).toHaveValue('40');
    const roomCapacity = screen.getByRole('textbox', { name: 'Room Capacity' });
    expect(roomCapacity).toHaveValue('40 seats');
    expect(roomCapacity).toHaveAttribute('readonly');
    expect(screen.getByText('Main Academic Block / Ground Floor')).toBeInTheDocument();
  }
);

it.each([false, true])(
  'marks the bound schedule field touched for nameless picker-section blur (separate: %s)',
  async (pipeline) => {
    render(<Fields identityLocked={false} pipeline={pipeline} scheduled />);
    await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
    fireEvent.blur(screen.getByLabelText('Starts at'));
    await waitFor(() =>
      expect(screen.getByTestId('schedule-touched')).toHaveTextContent('"startsAt":true')
    );
    fireEvent.blur(screen.getByLabelText('Ends at'));
    await waitFor(() =>
      expect(screen.getByTestId('schedule-touched')).toHaveTextContent('"endsAt":true')
    );
  }
);
