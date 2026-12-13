import { useState } from 'react';
import { Alert, Button, Skeleton, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useGetSchoolDocumentQuery } from 'src/redux/InstituteSetup/schoolDocumentsApi';

import { DocumentView } from './document-view';
import { DocumentEditor } from './document-editor';
import { schoolDocumentError, schoolDocumentErrorStatus } from '../document-form';

export function DocumentRecord({
  id,
  mode,
  canDelete,
  onClose,
}: {
  id: string;
  mode: 'view' | 'edit';
  canDelete: boolean;
  onClose: () => void;
}) {
  const query = useGetSchoolDocumentQuery(id);
  const status = schoolDocumentErrorStatus(query.error);
  const unavailable = status === 401 || status === 403 || status === 404;
  const verified = query.status === 'fulfilled';
  const [requiresFreshAccess, setRequiresFreshAccess] = useState(false);
  // A later failed retry must not show the cached record once access has been lost.
  if (unavailable && !requiresFreshAccess) setRequiresFreshAccess(true);
  else if (verified && requiresFreshAccess) setRequiresFreshAccess(false);
  if (!query.currentData || unavailable || (requiresFreshAccess && !verified))
    return (
      <CustomDialog
        open
        hasForm={false}
        guardUnsavedChanges={false}
        title="School Document"
        titleInfo="Load the saved document details and attachments."
        handleClose={onClose}
        maxWidth="sm"
      >
        <DialogScrollContent>
          {query.isError ? (
            <Alert
              severity="error"
              action={
                <Button
                  color="inherit"
                  onClick={() => {
                    query.refetch();
                  }}
                >
                  Retry
                </Button>
              }
            >
              {schoolDocumentError(query.error)}
            </Alert>
          ) : (
            <Skeleton height={240} aria-label="Loading document details" />
          )}
        </DialogScrollContent>
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </CustomDialog>
    );
  return mode === 'edit' ? (
    <DocumentEditor document={query.currentData} canDelete={canDelete} onClose={onClose} />
  ) : (
    <DocumentView document={query.currentData} onClose={onClose} />
  );
}
