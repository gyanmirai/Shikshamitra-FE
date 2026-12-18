import type { Theme } from '@mui/material/styles';

export function searchInputFocus(theme: Theme, error = false) {
  const { palette } = theme.vars ?? theme;
  return {
    borderColor: error ? palette.error.main : palette.primary.main,
    backgroundColor: palette.background.paper,
    boxShadow: `0 0 0 2px ${palette.action.focus}`,
  };
}
