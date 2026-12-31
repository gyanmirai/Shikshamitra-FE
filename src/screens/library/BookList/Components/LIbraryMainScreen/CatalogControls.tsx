import { Box, Button, TextField } from '@mui/material';
import CustomSelect from 'src/components/custom-select';

import type { CatalogView } from './catalog-query';

const letters = ['ALL', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((value) => ({
  value,
  label: value === 'ALL' ? 'All' : value,
}));

export function CatalogControls({
  search,
  alphabet,
  view,
  update,
}: {
  search: string;
  alphabet: string;
  view: CatalogView;
  update: (changes: Record<string, string | number>) => void;
}) {
  const filterByLetter = (value: string) => update({ alphabet: value, page: 1 });

  return (
    <Box sx={{ p: 1, flexShrink: 0 }}>
      <Box
        sx={{
          display: 'grid',
          gap: 1,
          alignItems: 'start',
          gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 136px 136px', lg: '1fr 160px' },
        }}
      >
        <TextField
          fullWidth
          size="small"
          type="search"
          label="Search by title, author, or ISBN"
          value={search}
          onChange={(event) => update({ search: event.target.value, page: 1 })}
          sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}
        />
        <Box sx={{ display: { lg: 'none' } }}>
          <CustomSelect
            label="First letter"
            name="catalogAlphabet"
            value={alphabet}
            onChange={(value) => filterByLetter(String(value))}
            options={letters}
          />
        </Box>
        <CustomSelect
          label="View"
          name="catalogView"
          value={view}
          onChange={(value) => update({ view: String(value) })}
          options={[
            { value: 'list', label: 'List' },
            { value: 'cover', label: 'Cover' },
            { value: 'summary', label: 'Summary' },
          ]}
        />
      </Box>
      <Box
        role="group"
        aria-label="Filter books by first letter"
        sx={{ display: { xs: 'none', lg: 'flex' }, flexWrap: 'wrap', mt: 1 }}
      >
        {letters.map(({ value, label }) => (
          <Button
            key={value}
            type="button"
            size="small"
            color="inherit"
            aria-pressed={alphabet === value}
            variant={alphabet === value ? 'contained' : 'text'}
            onClick={() => filterByLetter(value)}
            sx={{ flex: 1, minWidth: 30 }}
          >
            {label}
          </Button>
        ))}
      </Box>
    </Box>
  );
}
