import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { it, vi, expect } from 'vitest';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import AddMaintenanceForm from './AddMaintenanceForm';

const save = vi.hoisted(() => vi.fn());

vi.mock('src/redux/transport/vehicle-management/vehicleSettingsApi', () => ({
  useGetServiceTypeOptionsQuery: () => ({
    currentData: [
      { name: 'Oil change', defaultServiceIntervalDays: 90 },
      { name: 'General service', defaultServiceIntervalDays: 30 },
    ],
  }),
}));

vi.mock('src/redux/transport/vehicle-management/vehicle-management-api', () => ({
  useAddMaintenanceRecordMutation: () => [save, { isLoading: false }],
}));

vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: Dayjs | null;
    onChange: (value: Dayjs | null) => void;
  }) => (
    <input
      type="date"
      aria-label={label}
      value={value?.format('YYYY-MM-DD') ?? ''}
      onChange={(event) => onChange(event.target.value ? dayjs(event.target.value) : null)}
    />
  ),
}));

vi.mock('src/components/custom-select', () => ({
  default: ({
    label,
    options,
    value,
    onChange,
  }: {
    label: string;
    options: { value: string; label: string }[];
    value: string[];
    onChange: (value: string[]) => void;
  }) => (
    <select
      multiple
      aria-label={label}
      value={value}
      onChange={(event) =>
        onChange(Array.from(event.currentTarget.selectedOptions, (option) => option.value))
      }
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

vi.mock('src/components/custom-upload/custom-upload', () => ({ default: () => null }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: vi.fn() } }));

it('suggests the earliest interval, then saves the staff-entered date', async () => {
  save.mockReturnValue({ unwrap: () => Promise.resolve() });
  const serviceDate = dayjs().subtract(2, 'day');
  const manualDate = dayjs().add(45, 'day').format('YYYY-MM-DD');
  renderWithTransportYear(<AddMaintenanceForm open vehicleId="vehicle-1" onClose={vi.fn()} />);

  const servicePicker = screen.getByLabelText('Service Type *');
  const options = Array.from(servicePicker.querySelectorAll('option'));
  options.forEach((option) => {
    option.selected = true;
  });
  fireEvent.change(servicePicker);
  fireEvent.change(screen.getByLabelText('Service Date *'), {
    target: { value: serviceDate.format('YYYY-MM-DD') },
  });

  const nextDateField = screen.getByLabelText('Next Service Date');
  expect(nextDateField).toHaveValue(serviceDate.add(30, 'day').format('YYYY-MM-DD'));

  fireEvent.change(nextDateField, { target: { value: manualDate } });
  fireEvent.change(screen.getByLabelText('Service Date *'), {
    target: { value: serviceDate.add(1, 'day').format('YYYY-MM-DD') },
  });
  expect(nextDateField).toHaveValue(manualDate);
  fireEvent.change(screen.getByRole('textbox', { name: 'Service cost' }), {
    target: { value: '0' },
  });

  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  const { body } = save.mock.calls[0][0];
  expect(body.get('nextServiceDate')).toBe(manualDate);
  expect(body.get('serviceType')).toBe('Oil change, General service');
  expect(body.get('cost')).toBe('0');
});

it('keeps an explicitly cleared suggestion blank', async () => {
  save.mockClear().mockReturnValue({ unwrap: () => Promise.resolve() });
  const serviceDate = dayjs().subtract(2, 'day');
  renderWithTransportYear(<AddMaintenanceForm open vehicleId="vehicle-1" onClose={vi.fn()} />);

  const servicePicker = screen.getByLabelText('Service Type *');
  servicePicker.querySelectorAll('option')[0].selected = true;
  fireEvent.change(servicePicker);
  fireEvent.change(screen.getByLabelText('Service Date *'), {
    target: { value: serviceDate.format('YYYY-MM-DD') },
  });

  const nextDateField = screen.getByLabelText('Next Service Date');
  expect(nextDateField).toHaveValue(serviceDate.add(90, 'day').format('YYYY-MM-DD'));

  fireEvent.change(nextDateField, { target: { value: '' } });
  fireEvent.change(screen.getByLabelText('Service Date *'), {
    target: { value: serviceDate.add(1, 'day').format('YYYY-MM-DD') },
  });
  expect(nextDateField).toHaveValue('');

  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0][0].body.has('nextServiceDate')).toBe(false);
  expect(save.mock.calls[0][0].body.has('cost')).toBe(false);
});
