import { useState } from 'react';
import { Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';

import { StudentRecordPhotoDialog } from '../records/student-record-photo-dialog';

export function StudentProfilePhotoAction({
  studentId,
  hasPhoto,
}: {
  studentId: string;
  hasPhoto?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const action = hasPhoto === undefined ? 'Manage' : hasPhoto ? 'Replace' : 'Upload';
  return (
    <>
      <Button
        size="small"
        color="inherit"
        variant="outlined"
        startIcon={<Iconify icon="mdi:camera-outline" />}
        onClick={() => setOpen(true)}
      >
        {action} photo
      </Button>
      {open && (
        <StudentRecordPhotoDialog
          studentId={studentId}
          title={`${action} Photo`}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
