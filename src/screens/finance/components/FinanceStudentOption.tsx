import type { Key, HTMLAttributes } from 'react';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

type StudentOption = {
  name?: string | null;
  grNo?: string | number | null;
  grNumber?: string | number | null;
  rollNo?: string | number | null;
};

export function renderFinanceStudentOptionLabel({ name, grNo, grNumber, rollNo }: StudentOption) {
  const gr = grNo ?? grNumber;
  const numbers = [
    gr != null && gr !== '' ? `GR: ${gr}` : '',
    rollNo != null && rollNo !== '' ? `Roll no.: ${rollNo}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const suffix = numbers ? `${name ? ' · ' : ''}${numbers}` : '';

  return (
    <Box
      component="span"
      title={`${name ?? ''}${suffix}`}
      sx={{
        display: 'flex',
        flex: '1 1 auto',
        alignItems: 'baseline',
        minWidth: 0,
        whiteSpace: 'nowrap',
        gap: 0.5,
      }}
    >
      <Typography component="span" variant="inherit" noWrap>
        {name}
      </Typography>
      {suffix && (
        <Typography
          component="span"
          variant="inherit"
          color="text.secondary"
          noWrap
          sx={{ flexShrink: 0, maxWidth: '100%' }}
        >
          {suffix}
        </Typography>
      )}
    </Box>
  );
}

export function renderFinanceStudentOption(
  { key, ...props }: HTMLAttributes<HTMLLIElement> & { key: Key },
  option: StudentOption
) {
  return (
    <li key={key} {...props}>
      {renderFinanceStudentOptionLabel(option)}
    </li>
  );
}
