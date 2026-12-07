import type { RefObject, ReactNode, KeyboardEventHandler } from 'react';

import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Dialog from '@mui/material/Dialog';
import Popper from '@mui/material/Popper';
import Tooltip from '@mui/material/Tooltip';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import IconButton from '@mui/material/IconButton';
import DialogTitle from '@mui/material/DialogTitle';
import ClickAwayListener from '@mui/material/ClickAwayListener';

type Props = {
  compact: boolean;
  label: string;
  open: boolean;
  panelId: string;
  anchor: RefObject<HTMLDivElement | null>;
  searchField: ReactNode;
  results: ReactNode;
  onOpen: () => void;
  onClose: () => void;
  handleKey: KeyboardEventHandler<HTMLElement>;
};

export function PeopleSearchLayout({
  compact,
  label,
  open,
  panelId,
  anchor,
  searchField,
  results,
  onOpen,
  onClose,
  handleKey,
}: Props) {
  if (compact)
    return (
      <>
        <Tooltip title={label}>
          <IconButton
            aria-label={label}
            aria-haspopup="dialog"
            onClick={onOpen}
            data-slot="people-search"
            sx={{ width: 44, height: 44, flexShrink: 0 }}
          >
            <Iconify icon={GlobalIcons.search} />
          </IconButton>
        </Tooltip>
        <Dialog
          fullScreen
          open={open}
          onClose={onClose}
          onKeyDown={handleKey}
          aria-labelledby={`${panelId}-title`}
        >
          <DialogTitle
            id={`${panelId}-title`}
            sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1 }}
          >
            <IconButton
              aria-label="Close people search"
              onClick={onClose}
              sx={{ width: 44, height: 44 }}
            >
              <Iconify icon={GlobalIcons.back} />
            </IconButton>
            Search People
          </DialogTitle>
          <Box sx={{ px: 2, pb: 2 }}>{searchField}</Box>
          <Box sx={{ px: 1, overflowY: 'auto' }}>{results}</Box>
        </Dialog>
      </>
    );

  return (
    <ClickAwayListener onClickAway={onClose}>
      <Box
        ref={anchor}
        data-slot="people-search"
        onKeyDown={handleKey}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) onClose();
        }}
        sx={{ width: 240, flexShrink: 0 }}
      >
        {searchField}
        <Popper
          open={open}
          anchorEl={anchor.current}
          placement="bottom-end"
          disablePortal
          modifiers={[{ name: 'offset', options: { offset: [0, 8] } }]}
          sx={{ width: 'min(440px, calc(100vw - 24px))', zIndex: 1 }}
        >
          <Paper
            elevation={8}
            sx={{ border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}
          >
            {results}
          </Paper>
        </Popper>
      </Box>
    </ClickAwayListener>
  );
}
