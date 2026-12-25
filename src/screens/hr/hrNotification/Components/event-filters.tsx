import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { Stack, Button, TextField, InputAdornment } from '@mui/material';

import { filters } from './event-rules';

function savedFilter(params: Pick<URLSearchParams, 'get'>) {
  return filters.find(({ value }) => value === params.get('eventState'))?.value ?? 'all';
}

export function useEventFilters() {
  const params = useSearchParams();
  // Next updates its search params in a transition. A controlled input needs each keystroke now.
  const [search, setSearch] = useState(() => params.get('eventSearch') ?? '');
  const [filter, setFilter] = useState(() => savedFilter(params));
  useEffect(() => {
    const restore = () => {
      const current = new URLSearchParams(window.location.search);
      setSearch(current.get('eventSearch') ?? '');
      setFilter(savedFilter(current));
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  const update = (text: string, state: string) => {
    setSearch(text);
    setFilter(state);
    const url = new URL(window.location.href);
    if (text) url.searchParams.set('eventSearch', text);
    else url.searchParams.delete('eventSearch');
    if (state !== 'all') url.searchParams.set('eventState', state);
    else url.searchParams.delete('eventState');
    window.history.replaceState(null, '', url);
  };
  return { search, filter, update, clear: () => update('', 'all') };
}

export function EventFilters({
  search,
  filter,
  update,
  clear,
}: ReturnType<typeof useEventFilters>) {
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5} alignItems={{ md: 'center' }}>
      <TextField
        size="small"
        type="search"
        label="Find an event or recipient group"
        value={search}
        onChange={(e) => update(e.target.value, filter)}
        sx={{ flex: 1 }}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Iconify icon={GlobalIcons.search} width={18} />
              </InputAdornment>
            ),
          },
        }}
      />
      <Stack
        direction="row"
        role="group"
        aria-label="Filter by saved delivery"
        alignItems="center"
        flexWrap="wrap"
        gap={0.5}
      >
        {filters.map(({ value, label }) => (
          <Button
            key={value}
            size="small"
            color={filter === value ? 'primary' : 'inherit'}
            variant={filter === value ? 'soft' : 'text'}
            aria-pressed={filter === value}
            onClick={() => update(search, value)}
          >
            {label}
          </Button>
        ))}
      </Stack>
      {(search || filter !== 'all') && (
        <Button size="small" color="inherit" onClick={clear}>
          Clear filters
        </Button>
      )}
    </Stack>
  );
}
