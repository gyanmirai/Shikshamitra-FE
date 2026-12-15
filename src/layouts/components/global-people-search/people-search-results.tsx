import type { MouseEventHandler } from 'react';
import type { PeopleSearchScope } from 'src/redux/people-search-api';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { EmptyContent } from 'src/components/empty-content';

import { PeopleSearchResultGroups } from './people-search-result-groups';

import type { usePeopleSearch } from './use-people-search';

const filters = [
  { value: 'all', label: 'All' },
  { value: 'students', label: 'Students' },
  { value: 'staff', label: 'Staff' },
] as const;

const searchCopy = {
  all: {
    empty: 'No matches found',
    hint: 'Enter a name, GR number or staff ID to search.',
    next: 'Try a different name, GR number or staff ID.',
  },
  students: {
    empty: 'No students found',
    hint: 'Enter a name or GR number to search.',
    next: 'Try a different name or GR number.',
  },
  staff: {
    empty: 'No staff found',
    hint: 'Enter a name or staff ID to search.',
    next: 'Try a different name or staff ID.',
  },
};

type Props = ReturnType<typeof usePeopleSearch> & {
  id: string;
  showFilters: boolean;
  compact: boolean;
  scope: PeopleSearchScope;
  onFilter: (scope: PeopleSearchScope) => void;
  onSelect: MouseEventHandler<HTMLAnchorElement>;
  onClear: () => void;
};

export function PeopleSearchResults({
  id,
  showFilters,
  compact,
  scope,
  onFilter,
  onSelect,
  onClear,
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
  const copy = searchCopy[scope];
  const count = groups[0].items.length + groups[1].items.length;
  const noMatches = Boolean(matches) && count === 0;

  const status = !hasQuery
    ? copy.hint
    : failed
      ? 'People search is unavailable.'
      : waiting
        ? 'Searching…'
        : noMatches
          ? copy.empty
          : `${count} ${count === 1 ? 'match' : 'matches'} shown`;

  return (
    <Stack id={id} role="region" aria-label="People search results" sx={{ flex: 1, minHeight: 0 }}>
      {showFilters && (
        <Box
          sx={{ flexShrink: 0, px: 1.5, py: 1, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          <Stack
            direction="row"
            role="group"
            aria-label="Filter people"
            sx={{
              width: 'fit-content',
              p: 0.5,
              gap: 0.5,
              borderRadius: 1.5,
              bgcolor: 'background.neutral',
            }}
          >
            {filters.map(({ value, label }) => (
              <Button
                key={value}
                size="small"
                aria-pressed={scope === value}
                onClick={() => onFilter(value)}
                sx={{
                  minWidth: 48,
                  minHeight: compact ? 44 : 32,
                  px: 1.5,
                  color: 'text.secondary',
                  '&[aria-pressed=true]': {
                    bgcolor: 'background.paper',
                    color: 'text.primary',
                    boxShadow: 1,
                  },
                }}
              >
                {label}
              </Button>
            ))}
          </Stack>
        </Box>
      )}
      <Box
        aria-busy={waiting}
        sx={{
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          maxHeight: compact ? undefined : 'min(440px, calc(100dvh - 160px))',
          px: 1,
          py: 0.75,
        }}
      >
        <Typography
          component="div"
          role="status"
          variant={count ? 'caption' : 'body2'}
          color="text.secondary"
          sx={
            noMatches
              ? {
                  position: 'absolute',
                  width: '1px',
                  height: '1px',
                  overflow: 'hidden',
                  clipPath: 'inset(50%)',
                  whiteSpace: 'nowrap',
                }
              : { px: 1, py: 0.75 }
          }
        >
          {status}
        </Typography>
        {noMatches && (
          <EmptyContent
            title={<span aria-hidden>{copy.empty}</span>}
            description={copy.next}
            action={
              <Button
                size="small"
                variant="outlined"
                onClick={onClear}
                sx={{ mt: 1.5, minHeight: compact ? 44 : 32 }}
              >
                Clear search
              </Button>
            }
            slotProps={{ img: { maxWidth: compact ? 144 : 120 } }}
            sx={{ height: 'auto', py: compact ? 3 : 2 }}
          />
        )}
        {waiting && (
          <Stack aria-hidden sx={{ px: 1, pb: 1 }} spacing={0.5}>
            <Skeleton variant="rounded" height={48} />
            <Skeleton variant="rounded" height={48} />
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
            px: 2,
            py: 1,
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.neutral',
          }}
        >
          ↑ ↓ Navigate · Enter Open · Esc Close
        </Typography>
      )}
    </Stack>
  );
}
