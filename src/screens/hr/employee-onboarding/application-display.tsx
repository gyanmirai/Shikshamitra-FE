import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';

import dayjs from 'dayjs';
import { Chip } from '@mui/material';

import { getEmployeeApplicationStatusColor, getEmployeeApplicationStatusLabel } from './status';

export const formatDate = (value?: string | null) => {
  if (!value) {
    return '-';
  }

  const parsedDate = dayjs(value);

  return parsedDate.isValid() ? parsedDate.format('DD MMM YYYY') : '-';
};

export function StatusChip({ status }: { status: EmployeeApplication['status'] }) {
  return (
    <Chip
      size="small"
      label={getEmployeeApplicationStatusLabel(status)}
      color={getEmployeeApplicationStatusColor(status)}
      variant="outlined"
    />
  );
}
