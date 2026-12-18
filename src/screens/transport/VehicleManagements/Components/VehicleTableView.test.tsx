import { it, vi, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { defaultSettings } from 'src/components/settings/config-settings';

import { VehicleStatusType } from './type';
import VehicleTableView from './VehicleTableView';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => ({
    data: {
      data: [
        { id: 'active', regNo: 'REG12', status: VehicleStatusType.Active },
        { id: 'inactive', regNo: 'REG13', status: VehicleStatusType.Inactive },
      ],
    },
  }),
}));

it('left-aligns the vehicle actions and uses status-specific icons', () => {
  renderWithTransportYear(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <VehicleTableView onEdit={vi.fn()} onView={vi.fn()} />
    </ThemeProvider>
  );

  const active = screen.getByRole('button', { name: 'Change status for REG12' });
  const inactive = screen.getByRole('button', { name: 'Change status for REG13' });
  expect(active.querySelector('[data-icon]')).toHaveAttribute(
    'data-icon',
    'mdi:pause-circle-outline'
  );
  expect(inactive.querySelector('[data-icon]')).toHaveAttribute(
    'data-icon',
    'mdi:check-circle-outline'
  );
  expect(active.parentElement?.parentElement).toHaveStyle({ justifyContent: 'flex-start' });
  expect(inactive.parentElement?.parentElement).toHaveStyle({ justifyContent: 'flex-start' });
});
