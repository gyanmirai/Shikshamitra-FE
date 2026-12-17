import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Box, Button, Tooltip, ButtonBase, Typography, DialogActions } from '@mui/material';

import StudentPhotoAvatar from '../components/student-photo-avatar';
import { StudentRecordPhotoDialog } from '../records/student-record-photo-dialog';

export function StudentProfilePhotoAction({
  studentId,
  hasPhoto,
  name,
  initials,
  canChangePhoto,
}: {
  studentId: string;
  hasPhoto?: boolean;
  name: string;
  initials: string;
  canChangePhoto: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<'preview' | 'edit' | null>(null);
  const editAction = hasPhoto === undefined ? 'Manage' : hasPhoto ? 'Replace' : 'Upload';
  const label = hasPhoto ? 'View photo' : `${editAction} photo`;
  const close = () => {
    setDialog(null);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  const avatar = (
    <StudentPhotoAvatar
      studentId={studentId}
      hasPhoto={hasPhoto === true}
      alt={name}
      sx={{ width: 40, height: 40, bgcolor: 'background.neutral', color: 'text.secondary' }}
    >
      {initials}
    </StudentPhotoAvatar>
  );
  if (!hasPhoto && !canChangePhoto) return avatar;

  return (
    <>
      <Tooltip title={label}>
        <ButtonBase
          ref={trigger}
          type="button"
          aria-label={label}
          aria-haspopup="dialog"
          onClick={() => setDialog(hasPhoto ? 'preview' : 'edit')}
          sx={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
          }}
        >
          {avatar}
          <Box
            component="span"
            sx={{
              position: 'absolute',
              insetInlineEnd: 0,
              bottom: 0,
              display: 'grid',
              placeItems: 'center',
              width: 18,
              height: 18,
              borderRadius: '50%',
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              color: 'text.primary',
            }}
          >
            <Iconify icon={hasPhoto ? GlobalIcons.image : 'mdi:camera-outline'} width={12} aria-hidden />
          </Box>
        </ButtonBase>
      </Tooltip>
      {dialog === 'preview' && hasPhoto && (
        <CustomDialog
          open
          title="Student Photo"
          maxWidth="xs"
          hasForm={false}
          guardUnsavedChanges={false}
          handleClose={close}
        >
          <DialogScrollContent>
            <StudentPhotoAvatar
              studentId={studentId}
              hasPhoto
              alt={`Photo of ${name}`}
              variant="rounded"
              showPhotoSkeleton
              sx={{
                width: 1,
                height: 'min(50dvh, 400px)',
                bgcolor: 'background.neutral',
                color: 'text.secondary',
                '& img': { objectFit: 'contain' },
                '& .MuiSkeleton-root': { borderRadius: 'inherit' },
              }}
            >
              <Typography variant="body2">Photo unavailable</Typography>
            </StudentPhotoAvatar>
          </DialogScrollContent>
          {canChangePhoto && (
            <DialogActions>
              <Button
                type="button"
                size="small"
                variant="contained"
                startIcon={<Iconify icon="mdi:camera-outline" width={18} />}
                onClick={() => setDialog('edit')}
              >
                Replace photo
              </Button>
            </DialogActions>
          )}
        </CustomDialog>
      )}
      {dialog === 'edit' && canChangePhoto && (
        <StudentRecordPhotoDialog
          studentId={studentId}
          title={`${editAction} Photo`}
          onClose={close}
        />
      )}
    </>
  );
}
