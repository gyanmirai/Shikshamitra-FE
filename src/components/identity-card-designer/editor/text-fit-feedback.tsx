import { Stack, Alert, Button } from '@mui/material';

import type { IdentityCardElement, IdentityCardTextFitIssue } from '../types';

export function TextFitFeedback({ issue, side, element, disabled, onShowSide, onShrink }: {
  issue: IdentityCardTextFitIssue;
  side: IdentityCardTextFitIssue['side'];
  element?: IdentityCardElement;
  disabled?: boolean;
  onShowSide: () => void;
  onShrink: (element: IdentityCardElement) => void;
}) {
  const size = issue.smallerFontSize;
  return (
    <Alert severity="error" sx={{ '& .MuiAlert-message': { minWidth: 0 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={0.5} alignItems="baseline">
        <span style={{ overflowWrap: 'anywhere' }}>{issue.message}</span>
        {side !== issue.side ? (
          <Button color="inherit" size="small" onClick={onShowSide}>Show {issue.side}</Button>
        ) : size != null && element && !element.locked && (
          <Button
            color="inherit"
            size="small"
            disabled={disabled}
            sx={{ flexShrink: 0 }}
            onClick={() => onShrink({
              ...element,
              style: { ...element.style, fontSize: Math.floor(size * 100) / 100 },
            })}
          >
            Shrink to fit
          </Button>
        )}
      </Stack>
    </Alert>
  );
}
