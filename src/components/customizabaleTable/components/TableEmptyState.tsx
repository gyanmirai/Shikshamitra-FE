import type { ReactNode } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

import { EmptyContent } from '../../empty-content';

interface Props {
  noDataText: ReactNode;
  emptyAction?: ReactNode;
  emptyStatePresentation?: { icon: ReactNode; description?: string };
  tableWidth: number;
  searchTerm?: string;
  hasActiveFilters?: boolean;
  onClearCriteria?: () => void;
}

export default function TableEmptyState({
  noDataText,
  emptyAction,
  emptyStatePresentation,
  tableWidth,
  searchTerm = '',
  hasActiveFilters = false,
  onClearCriteria,
}: Props) {
  const stickyWidth = tableWidth || '100%';
  const normalizedSearchTerm = searchTerm.trim();
  const hasSearch = normalizedSearchTerm.length > 0;
  const isFilteredEmptyState = hasSearch || hasActiveFilters;
  const clearLabel =
    hasSearch && hasActiveFilters
      ? 'Clear search and filters'
      : hasSearch
        ? 'Clear search'
        : 'Clear filters';

  if (emptyStatePresentation) {
    const title = hasSearch
      ? `No results found for “${normalizedSearchTerm}”`
      : isFilteredEmptyState
        ? 'No results found'
        : noDataText;
    return (
      <Stack
        alignItems="center"
        justifyContent="center"
        spacing={0.75}
        sx={{ width: stickyWidth, position: 'sticky', left: 0, px: 2, py: 1.5 }}
      >
        <Box sx={{ color: 'text.secondary', flexShrink: 0 }} aria-hidden>
          {emptyStatePresentation.icon}
        </Box>
        <Typography variant="subtitle2" textAlign="center">
          {title}
        </Typography>
        <Typography variant="caption" color="text.secondary" textAlign="center">
          {isFilteredEmptyState
            ? 'Try different criteria or clear the active search and filters.'
            : emptyStatePresentation.description}
        </Typography>
        {isFilteredEmptyState && onClearCriteria ? (
          <Button variant="outlined" color="inherit" size="small" onClick={onClearCriteria}>
            {clearLabel}
          </Button>
        ) : !isFilteredEmptyState ? (
          emptyAction
        ) : null}
      </Stack>
    );
  }

  if (isFilteredEmptyState) {
    return (
      <EmptyContent
        slotProps={{ img: { maxWidth: { xs: 88, sm: 192 } } }}
        title={hasSearch ? `No results found for “${normalizedSearchTerm}”` : 'No results found'}
        description="Try different criteria or clear the active search and filters."
        action={
          onClearCriteria ? (
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              onClick={onClearCriteria}
              sx={{ mt: { xs: 1, sm: 2 } }}
            >
              {clearLabel}
            </Button>
          ) : null
        }
        sx={{ width: stickyWidth, position: 'sticky', left: 0, p: 0 }}
      />
    );
  }

  return (
    <EmptyContent
      slotProps={{ img: { maxWidth: { xs: 88, sm: 192 } } }}
      title={noDataText}
      action={emptyAction && <Box sx={{ mt: { xs: 1, sm: 2 } }}>{emptyAction}</Box>}
      sx={{ width: stickyWidth, position: 'sticky', left: 0, p: 0 }}
    />
  );
}
