import { lazy, Suspense, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { mapBookDto } from 'src/redux/library/library-adapters';
import { BookDeleteDialog } from 'src/screens/library/BookList/BookDeleteDialog';
import { useBookDeletion } from 'src/screens/library/BookList/useBookDeletion';
import { CommunicationSettingDecision } from 'src/screens/communication/settings/CommunicationSetting/CommunicationSettingDecision';

import type { IBook } from 'src/screens/library/BookManagement/Components/type';
import type { CommunicationSetting } from 'src/redux/communication/setting/catalogSettingsApi';

const FinanceChargeCategory = lazy(() => import('src/screens/finance/settings/ChargeCategory/ChargeCategory'));

const fixtureBook = mapBookDto({ id: 'fixture-book', title: 'Fixture book', numberOfCopies: 1 }) as IBook;
const fixtureAnnouncement: CommunicationSetting = {
  id: 'fixture-announcement-type', name: 'Fixture announcements',
  isActive: true, isDefault: true, canDelete: true,
};

function LibraryDeletionPreview() {
  const deletion = useBookDeletion(true);
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h6">All Books (synthetic fixture)</Typography>
      <Button onClick={() => deletion.open(fixtureBook)}>Delete test book</Button>
      <BookDeleteDialog deletion={deletion} />
    </Box>
  );
}

function CommunicationDeletionPreview() {
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h6">Announcement Types (synthetic fixture)</Typography>
      {deleted ? (
        <Typography>Fixture announcement type deleted</Typography>
      ) : (
        <Button onClick={() => setOpen(true)}>Delete test announcement type</Button>
      )}
      {open && (
        <CommunicationSettingDecision
          kind="announcement-types"
          decision={{ row: fixtureAnnouncement, action: 'delete' }}
          title="Announcement Type"
          canChooseReplacement
          onClose={() => setOpen(false)}
          onFailure={() => {}}
          onSuccess={() => { setOpen(false); setDeleted(true); }}
        />
      )}
    </Box>
  );
}

export function AsyncDeletionPreview() {
  const kind = new URLSearchParams(window.location.search).get('kind');
  if (kind === 'library') return <LibraryDeletionPreview />;
  if (kind === 'communication') return <CommunicationDeletionPreview />;
  return (
    <Box sx={{ height: '100dvh', p: 2 }}>
      <Suspense fallback={<Typography>Loading charge category fixture…</Typography>}>
        <FinanceChargeCategory />
      </Suspense>
    </Box>
  );
}
