import { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import SettingDeleteDialog from 'src/screens/transport/settings/setting-delete-dialog';

import { profileYearId } from './student-profile-data';

export function SettingDeletionPreview() {
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const deleteDocument = async (concurrencyStamp: string) => {
    if (concurrencyStamp !== 'fixture-document-stamp') throw new Error('Unexpected review stamp');
    setDeleted(true);
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h6">Vehicle Documents (synthetic test fixture)</Typography>
      {deleted ? (
        <Typography>Fixture document deleted</Typography>
      ) : (
        <Button onClick={() => setOpen(true)}>Delete test document</Button>
      )}
      {open && (
        <SettingDeleteDialog
          target={{ id: 'fixture-document', academicYearId: profileYearId, kind: 'vehicle-document' }}
          label="Vehicle Document"
          onDelete={deleteDocument}
          onListRefresh={() => {}}
          onClose={() => setOpen(false)}
        />
      )}
    </Box>
  );
}
