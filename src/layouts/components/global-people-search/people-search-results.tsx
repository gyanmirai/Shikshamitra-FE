import type { MouseEventHandler } from 'react';
import type { PeopleSearchScope } from 'src/redux/people-search-api';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';

import { PeopleSearchResultGroups } from './people-search-result-groups';

import type { usePeopleSearch } from './use-people-search';

const filters = [
  { value: 'all', label: 'All' },
  { value: 'students', label: 'Students' },
  { value: 'staff', label: 'Staff' },
] as const;

type Props = ReturnType<typeof usePeopleSearch> & {
  id: string;
  showFilters: boolean;
  compact: boolean;
  scope: PeopleSearchScope;
  onFilter: (scope: PeopleSearchScope) => void;
  onSelect: MouseEventHandler<HTMLAnchorElement>;
};

export function PeopleSearchResults({
  id,
  showFilters,
  compact,
  scope,
  onFilter,
  onSelect,
  matches,
  waiting,
  failed,
  retry,
  hasQuery,
}: Props) {
  const groups = [
    { key: 'students', label: 'Students', items: matches?.students ?? [] },
    { key: 'staff', label: 'Staff', items: matches?.staff ?? [] },
  ] as const;
  const searchHint = showFilters
    ? 'Enter a name, GR number or staff ID to search.'
    : scope === 'students'
      ? 'Enter a name or GR number to search.'
      : 'Enter a name or staff ID to search.';
  const count = groups[0].items.length + groups[1].items.length;

  return (
    <Stack id={id} role="region" aria-label="People search results" sx={{ minHeight: 0 }}>
      {showFilters && (
        <Stack
          direction="row"
          spacing={0.5}
          role="group"
          aria-label="Filter people"
          sx={{ px: 1, py: 1, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          {filters.map(({ value, label }) => (
            <Button
              key={value}
              size="small"
              aria-pressed={scope === value}
              onClick={() => onFilter(value)}
              sx={{
                px: 1.5,
                color: scope === value ? 'primary.dark' : 'text.secondary',
                bgcolor: scope === value ? 'action.selected' : undefined,
                ...(compact && { minHeight: 44 }),
              }}
            >
              {label}
            </Button>
          ))}
        </Stack>
      )}
      <Box
        aria-busy={waiting}
        sx={{
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          maxHeight: compact ? undefined : 'min(440px, calc(100dvh - 160px))',
          px: 0.75,
          py: 0.5,
        }}
      >
        <Box
          role="status"
          sx={{
            px: 1,
            py: count ? 0 : 1,
            ...(count && {
              position: 'absolute',
              width: '1px',
              height: '1px',
              overflow: 'hidden',
              clipPath: 'inset(50%)',
              whiteSpace: 'nowrap',
            }),
          }}
        >
          {!hasQuery
            ? searchHint
            : failed
              ? 'People search is unavailable.'
              : waiting
                ? 'Searching…'
                : count
                  ? `${count} ${count === 1 ? 'match' : 'matches'} shown`
                  : 'No matching people.'}
        </Box>
        {waiting && (
          <Stack aria-hidden sx={{ px: 1, pb: 1 }} spacing={0.5}>
            <Skeleton variant="rounded" height={40} />
            <Skeleton variant="rounded" height={40} />
          </Stack>
        )}
        {failed && (
          <Button size="small" onClick={retry} sx={{ m: 1 }}>
            Retry
          </Button>
        )}
        <PeopleSearchResultGroups groups={groups} onSelect={onSelect} />
        {(matches?.hasMoreStudents || matches?.hasMoreStaff) && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', px: 1, py: 0.75 }}
          >
            More matches are available. Refine your search by name or ID.
          </Typography>
        )}
      </Box>
      {!compact && count > 0 && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            display: 'block',
            px: 1.5,
            py: 0.75,
            borderTop: '1px solid',
            borderColor: 'divider',
          }}
        >
          ↑ ↓ Navigate · Enter Open · Esc Close
        </Typography>
      )}
    </Stack>
  );
}
