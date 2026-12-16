import { useFormik } from 'formik';
import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, within } from '@testing-library/react';

import { buildRouteSetupValues } from './route-setup-model';
import { RouteEndpointFields } from './route-endpoint-fields';

const schoolGate = vi.hoisted(() => vi.fn());

vi.mock('react-redux', () => ({ useSelector: () => 'tenant-1' }));
vi.mock('src/redux/transport/vehicle-management/route-planning-api', () => ({
  useGetRouteSchoolGateQuery: schoolGate,
  useGetRouteStopOptionsQuery: () => ({
    currentData: [
      { id: 'main', stopName: 'Main Gate' },
      { id: 'bus', stopName: 'Bus Gate' },
    ],
  }),
}));

function EndpointForm() {
  const form = useFormik({
    initialValues: buildRouteSetupValues({
      serviceDirection: 'Both',
      routeEndpoints: {
        pickupEnd: { source: 'Stop', stopId: 'main', label: 'Main Gate' },
        dropStart: { source: 'Stop', stopId: 'bus', label: 'Bus Gate' },
      },
    }),
    onSubmit: vi.fn(),
  });
  return <RouteEndpointFields form={form} academicMediumId="medium-1" />;
}

beforeEach(() => schoolGate.mockReset());

it('keeps one school checkbox checked per direction and restores the replaced custom location', async () => {
  schoolGate.mockReturnValue({ currentData: { latitude: 21, longitude: 72 } });
  const user = userEvent.setup();
  render(<EndpointForm />);

  expect(screen.getAllByRole('checkbox')).toHaveLength(4);
  const chooseSchool = async (name: string) => {
    const checkbox = screen.getByRole('checkbox', {
      name: `Use saved school location for ${name.toLowerCase()}`,
    });
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(screen.getByRole('textbox', { name })).toHaveValue('School bus gate');
    expect(screen.queryByRole('combobox', { name })).not.toBeInTheDocument();
  };
  await chooseSchool('Pickup end point');
  await chooseSchool('Drop start point');
  await chooseSchool('Pickup start point');
  expect(screen.getByRole('checkbox', { name: /for pickup end point/i })).not.toBeChecked();
  expect(screen.getByRole('combobox', { name: 'Pickup end point' })).toHaveValue('Main Gate');
  expect(screen.getByRole('checkbox', { name: /for drop start point/i })).toBeChecked();
  await chooseSchool('Drop end point');
  expect(screen.getByRole('checkbox', { name: /for drop start point/i })).not.toBeChecked();
  expect(screen.getByRole('combobox', { name: 'Drop start point' })).toHaveValue('Bus Gate');
  expect(screen.getByRole('checkbox', { name: /for pickup start point/i })).toBeChecked();

  const pickupEnd = screen.getByRole('combobox', { name: 'Pickup end point' });
  expect(pickupEnd).toHaveValue('Main Gate');
  await user.click(pickupEnd);
  expect(
    screen.queryByRole('option', { name: 'Use saved school location' })
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('option', { name: 'Bus Gate' }));
  expect(pickupEnd).toHaveValue('Bus Gate');
  expect(screen.getByRole('textbox', { name: 'Pickup start point' })).toHaveValue(
    'School bus gate'
  );
  expect(screen.getByRole('textbox', { name: 'Drop end point' })).toHaveValue('School bus gate');
  expect(schoolGate).toHaveBeenCalledWith({ tenantId: 'tenant-1', academicMediumId: 'medium-1' });
});

it('shows how to continue when a school gate is missing and keeps the selected stop', async () => {
  schoolGate.mockReturnValue({ currentData: null });
  const user = userEvent.setup();
  render(<EndpointForm />);

  const drop = within(screen.getByRole('region', { name: 'Drop endpoints' }));
  const gate = drop.getByRole('checkbox', { name: /for drop start point/i });
  await user.click(gate);

  expect(gate).not.toBeChecked();
  expect(drop.getByText(/set the school location in transport settings/i)).toBeVisible();
  expect(drop.getByRole('combobox', { name: /drop start point/i })).toHaveValue('Bus Gate');
});
