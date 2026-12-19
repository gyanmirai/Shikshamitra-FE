import type { KeyboardEvent } from 'react';

import { useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import {
  List,
  Paper,
  Stack,
  Popper,
  TextField,
  Typography,
  ListItemButton,
  InputAdornment,
} from '@mui/material';

import type { FormatField } from './announcementFormatTemplate';

export function AnnouncementFieldSuggestions({
  anchor,
  listId,
  search,
  fields,
  activeIndex,
  onSearch,
  onKeyDown,
  onInsert,
}: {
  anchor: HTMLElement;
  listId: string;
  search: string;
  fields: { key: FormatField; label: string }[];
  activeIndex: number;
  onSearch: (value: string) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onInsert: (field: FormatField) => void;
}) {
  useEffect(() => {
    anchor.ownerDocument
      .getElementById(`${listId}-${activeIndex}`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [anchor, listId, activeIndex]);

  return (
    <Popper
      open
      anchorEl={anchor}
      placement="bottom-start"
      container={() => anchor.closest('[role="dialog"]') ?? anchor.ownerDocument.body}
      sx={{ width: 400, maxWidth: 'calc(100vw - 32px)', zIndex: (theme) => theme.zIndex.modal + 1 }}
      modifiers={[
        { name: 'offset', options: { offset: [0, 6] } },
        { name: 'preventOverflow', options: { padding: 12 } },
        { name: 'flip', options: { padding: 12, fallbackPlacements: ['top-start'] } },
      ]}
    >
      <Paper id={`${listId}-popup`} elevation={8} sx={{ overflow: 'hidden', borderRadius: 1.5 }}>
        <Stack spacing={0.75} sx={{ p: 1 }}>
          <TextField
            size="small"
            fullWidth
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search announcement fields"
            inputProps={{ 'aria-label': 'Search announcement fields' }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Iconify icon={GlobalIcons.search} width={18} aria-hidden />
                  </InputAdornment>
                ),
              },
            }}
          />
          <List
            dense
            disablePadding
            id={listId}
            role="listbox"
            aria-label="Announcement fields"
            sx={{
              maxHeight: 'min(320px, 45vh)',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              minHeight: 0,
            }}
          >
            {fields.map(({ key, label }, index) => (
              <ListItemButton
                key={key}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                selected={index === activeIndex}
                tabIndex={-1}
                sx={{ minHeight: 36, borderRadius: 0.75, gap: 1, overflowWrap: 'anywhere' }}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onInsert(key)}
              >
                <Typography variant="body2" sx={{ minWidth: 0 }}>
                  {label}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    ml: 'auto',
                    flexShrink: 0,
                    maxWidth: '48%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  @{key}
                </Typography>
              </ListItemButton>
            ))}
            {!fields.length && (
              <Typography
                role="status"
                variant="body2"
                color="text.secondary"
                sx={{ px: 1.5, py: 1 }}
              >
                No matching fields
              </Typography>
            )}
          </List>
          <Typography variant="caption" color="text.secondary">
            Choose a field to replace the @ search.
          </Typography>
        </Stack>
      </Paper>
    </Popper>
  );
}
