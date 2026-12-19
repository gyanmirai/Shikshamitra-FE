import type { StopPricingContext } from 'src/redux/transport/vehicle-management/stop-management-api';

import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen, waitFor } from '@testing-library/react';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';

import { useStopEditor } from './use-stop-editor';
import { StopFareSection } from './stop-fare-section';

import type { IStopData } from '../Components/type';

const api = vi.hoisted(() => ({
  context: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('src/redux/transport/vehicle-management/stop-management-api', () => ({
  useGetStopPricingContextQuery: api.context,
  useGetStopZoneOptionsQuery: () => ({ currentData: ['West'] }),
  useCreateStopMutation: () => [api.create],
  useUpdateStopMutation: () => [api.update],
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));

const savedStop: IStopData = {
  id: 'stop-1',
  stopName: 'Lakeview Circle',
  landmark: 'Main Gate',
  zoneId: 'West',
  areaLocalityRoadName: '',
  amount: null,
  assignedStudents: 0,
  approxKmFromSchool: 3,
  status: 0,
  pincode: null,
};

const priceContext: StopPricingContext = {
  academicYearId: 'year-1',
  stopBased: true,
  feePeriod: 'Monthly',
  canEdit: true,
  effectiveFrom: '2026-12-18',
  stopFare: null,
  stopFareEffectiveFrom: null,
};

function FareForm({ stop }: { stop?: IStopData }) {
  const { form, pricing, pricingBlocked } = useStopEditor({
    stopName: savedStop.stopName,
    stop,
    onSaved: () => {},
  });

  return (
    <form noValidate onSubmit={form.handleSubmit}>
      <input aria-label="Landmark" {...form.getFieldProps('landmark')} />
      <input aria-label="Zone" {...form.getFieldProps('zone')} />
      <input
        aria-label="Distance"
        {...form.getFieldProps('approxKmFromSchool')}
        value={form.values.approxKmFromSchool ?? ''}
      />
      <StopFareSection form={form} pricing={pricing} />
      <button type="submit" disabled={pricingBlocked}>
        Submit
      </button>
    </form>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  api.context.mockReturnValue({ currentData: priceContext });
  api.create.mockReturnValue({ unwrap: async () => savedStop });
  api.update.mockReturnValue({ unwrap: async () => savedStop });
});

it('requires the configured period fare and saves one amount for the stop', async () => {
  const user = userEvent.setup();
  renderWithTransportYear(<FareForm />);
  const submit = screen.getByRole('button', { name: 'Submit' });
  const fare = screen.getByRole('textbox', { name: /monthly fare/i });
  expect(fare).toBeDisabled();
  expect(screen.getByText('Select a stop location to enter the fare.')).toBeVisible();
  await user.click(submit);
  expect(screen.queryByText('Enter the stop fare.')).not.toBeInTheDocument();
  await user.type(screen.getByLabelText('Landmark'), 'Main Gate');
  expect(fare).toBeEnabled();
  expect(fare).toBeRequired();
  await user.type(screen.getByLabelText('Zone'), 'West');
  await user.type(screen.getByLabelText('Distance'), '3');
  await user.click(submit);
  expect(await screen.findByText('Enter the stop fare.')).toBeVisible();
  expect(api.create).not.toHaveBeenCalled();

  await user.type(fare, '1500.25');
  await user.click(submit);
  await waitFor(() => expect(api.create).toHaveBeenCalledOnce());
  expect(api.create).toHaveBeenCalledWith(
    expect.objectContaining({
      body: expect.objectContaining({ stopFare: 1500.25, stopFareEffectiveFrom: '2026-12-18' }),
    })
  );
});

it.each(['Quarterly', 'Yearly'] as const)(
  'loads the saved %s fare and omits it on an unchanged save',
  async (feePeriod) => {
    const user = userEvent.setup();
    api.context.mockReturnValue({ currentData: { ...priceContext, feePeriod, stopFare: 0 } });
    renderWithTransportYear(<FareForm stop={savedStop} />);
    expect(screen.getByRole('textbox', { name: new RegExp(`${feePeriod} fare`, 'i') })).toHaveValue(
      '₹ 0'
    );
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(api.update).toHaveBeenCalledOnce());
    expect(api.update.mock.calls[0][0].body).not.toHaveProperty('stopFare');
  }
);

it('offers retry on pricing errors and hides the fare for other models', async () => {
  const user = userEvent.setup();
  api.context.mockReturnValue({ isError: true, refetch: api.refetch });
  const view = renderWithTransportYear(<FareForm />);
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  expect(api.refetch).toHaveBeenCalledOnce();

  api.context.mockReturnValue({ currentData: { ...priceContext, stopBased: false } });
  view.rerender(<FareForm stop={savedStop} />);
  expect(screen.queryByRole('textbox', { name: /fare/i })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
});

it('lets staff save an existing stop when the pricing query is unavailable', async () => {
  const user = userEvent.setup();
  api.context.mockReturnValue({ isError: true, refetch: api.refetch });
  renderWithTransportYear(<FareForm stop={savedStop} />);
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(api.update).toHaveBeenCalledOnce());
  expect(api.update.mock.calls[0][0].body).not.toHaveProperty('stopFare');
});
