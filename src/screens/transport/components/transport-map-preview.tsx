'use client';

import type { ReactNode } from 'react';

import { createPortal } from 'react-dom';
import { Box, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { useState, useCallback } from 'react';
import { Iconify } from 'src/components/iconify';
import CustomDialog from 'src/components/customDialog';

export const fullScreenMapLayout = '[data-transport-map-full-screen] &';

interface TransportMapPreviewProps {
  title: string;
  children: ReactNode;
  available?: boolean;
}

export default function TransportMapPreview({
  title,
  children,
  available = true,
}: TransportMapPreviewProps) {
  const [open, setOpen] = useState(false);
  const [content] = useState(() =>
    typeof document === 'undefined' ? null : document.createElement('div')
  );
  // Moving one stable portal preserves the map instance and its search session.
  const placeContent = useCallback(
    (target: HTMLDivElement | null) => {
      if (target && content && content.parentNode !== target) target.append(content);
    },
    [content]
  );

  return (
    <>
      {available && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            aria-haspopup="dialog"
            startIcon={<Iconify icon={GlobalIcons.fullPreview} />}
            onClick={() => setOpen(true)}
          >
            Full screen
          </Button>
        </Box>
      )}
      <Box ref={open ? undefined : placeContent} />
      {open && (
        <CustomDialog
          fullScreen
          open
          hasForm={false}
          guardUnsavedChanges={false}
          title={title}
          titleIcon={<Iconify icon={GlobalIcons.transportMap} />}
          closeButtonLabel="Exit full screen"
          handleClose={() => setOpen(false)}
          paperProps={{ sx: { borderRadius: 0 } }}
        >
          <Box
            ref={placeContent}
            data-transport-map-full-screen
            sx={{ flex: 1, minHeight: 0, overflow: 'auto', '& > div': { height: 1 } }}
          />
        </CustomDialog>
      )}
      {content && createPortal(children, content)}
    </>
  );
}
