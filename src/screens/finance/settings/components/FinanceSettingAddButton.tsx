import type { ReactNode } from 'react';

import Button from '@mui/material/Button';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';

export function FinanceSettingAddButton({
  children,
  disabled,
  onClick,
}: {
  children: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      disabled={disabled}
      onClick={onClick}
      size="small"
      color="inherit"
      variant="contained"
      startIcon={<Iconify icon={GlobalIcons.addIcon} />}
    >
      {children}
    </Button>
  );
}
