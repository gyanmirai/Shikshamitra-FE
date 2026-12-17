import dayjs from 'dayjs';
import { useEffect, useMemo } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomDialog from 'src/components/customDialog';
import { Alert, Box, Button, Typography } from '@mui/material';
import CustomTooltip from 'src/components/custom-tooltip';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { usePreviewAnnouncementMutation } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import EmailAudienceNotice from '../../components/EmailAudienceNotice';
import AnnouncementRemoveReasonForm from '../removePublishForm';
import { announcementPreviewRequest } from '../announcementPreviewRequest';

import type { ISchoolWiseAnnouncement } from '../type';

// ----------------------------------------------------------------------

interface Props {
  deleteDialog: {
    value: boolean;
    onFalse: () => void;
  };
  publishModal: {
    value: boolean;
    onFalse: () => void;
  };
  confirmDialog: {
    value: boolean;
    onFalse: () => void;
  };
  editingAnnouncement: ISchoolWiseAnnouncement | null;
  publishingAnnouncement: ISchoolWiseAnnouncement | null;
  removeAnnouncement: ISchoolWiseAnnouncement | null;
  isDeleteLoading: boolean;
  isPublishLoading: boolean;
  onDeleteCommit: () => void;
  onRemoveCommit: (reason: string) => Promise<void>;
  onPublishCommit: () => void;
  onCloseRemoveDialog: () => void; // Specific handler for remove dialog close
  onCloseDeleteDialog: () => void; // Specific handler for delete dialog close
  onClosePublishDialog: () => void; // Specific handler for publish dialog close
  onCloseGlobal: (_e: any, isSubmit?: boolean) => void; // For the form inside CustomDialog
}

export default function AnnouncementActionDialogs({
  deleteDialog,
  publishModal,
  confirmDialog,
  editingAnnouncement,
  publishingAnnouncement,
  removeAnnouncement,
  isDeleteLoading,
  isPublishLoading,
  onDeleteCommit,
  onRemoveCommit,
  onPublishCommit,
  onCloseRemoveDialog,
  onCloseDeleteDialog,
  onClosePublishDialog,
  onCloseGlobal,
}: Props) {
  const [preview, { data, isError, isLoading, originalArgs }] = usePreviewAnnouncementMutation();
  const emailRequest = useMemo(() => {
    if (!publishModal.value || !publishingAnnouncement) return null;
    const request = announcementPreviewRequest(
      publishingAnnouncement,
      publishingAnnouncement.academicYearId
    );
    return request?.channels.includes(CommunicationChannelType.Email) ? request : null;
  }, [publishModal.value, publishingAnnouncement]);
  const currentPreview = originalArgs === emailRequest ? data : undefined;
  useEffect(() => {
    if (!emailRequest) return undefined;
    const check = preview(emailRequest);
    return () => check.abort();
  }, [emailRequest, preview]);

  return (
    <>
      <ConfirmDialog
        open={deleteDialog.value}
        onClose={onCloseDeleteDialog}
        disableCancel={isDeleteLoading}
        title="Delete"
        content={
          <>
            Are you sure you want to delete the{' '}
            <strong>&apos;{editingAnnouncement?.title}&apos;</strong> announcement?
          </>
        }
        action={
          <Button
            variant="contained"
            color="error"
            size="small"
            loading={isDeleteLoading}
            onClick={onDeleteCommit}
          >
            Delete
          </Button>
        }
      />

      <ConfirmDialog
        icon="success"
        open={publishModal.value}
        onClose={onClosePublishDialog}
        disableCancel={isPublishLoading}
        title="Publish"
        content={
          <>
            Are you sure you want to publish{' '}
            <strong>&apos;{publishingAnnouncement?.title}&apos; </strong>announcement?
            {publishingAnnouncement?.endDate && (
              <>
                <br />
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  {(() => {
                    const now = dayjs();
                    const end = dayjs(publishingAnnouncement.endDate);
                    if (end.isSame(now, 'day')) {
                      const hours = end.diff(now, 'hour');
                      return `This announcement will be published for ${hours} hour${hours !== 1 ? 's' : ''} until ${end.format('MMM D, YYYY h:mm A')}.`;
                    }
                    const days = end.diff(now, 'day');
                    return `This announcement will be published for ${days} day${days !== 1 ? 's' : ''} until ${end.format('MMM D, YYYY h:mm A')}.`;
                  })()}
                </Typography>
              </>
            )}
            {emailRequest && (
              <Box sx={{ mt: 1 }}>
                {currentPreview?.email && <EmailAudienceNotice {...currentPreview.email} />}
                {currentPreview && !currentPreview.canSchedule && (
                  <Alert severity="error">
                    {currentPreview.issues.join(' ') ||
                      'Review the audience and delivery channels before publishing.'}
                  </Alert>
                )}
                {isError && originalArgs === emailRequest && (
                  <Alert
                    severity="error"
                    action={
                      <Button size="small" onClick={() => preview(emailRequest)}>
                        Retry
                      </Button>
                    }
                  >
                    Could not check email recipients.
                  </Alert>
                )}
                {isLoading && <Typography role="status">Checking email recipients…</Typography>}
              </Box>
            )}
          </>
        }
        action={
          <Button
            type="button"
            variant="contained"
            color="inherit"
            size="small"
            startIcon={<Iconify icon={GlobalIcons.publish} width={18} />}
            disabled={Boolean(emailRequest && !currentPreview?.canSchedule)}
            loading={isPublishLoading}
            loadingPosition="start"
            onClick={onPublishCommit}
          >
            Publish
          </Button>
        }
      />

      <CustomDialog
        open={confirmDialog.value}
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center">
            <Typography variant="h5">Remove announcement</Typography>
            <CustomTooltip
              arrow
              placement="right"
              sx={{ textAlign: 'justify' }}
              title="The announcement moves to Deleted and is removed from recipient inboxes."
            >
              <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
            </CustomTooltip>
          </Box>
        }
        handleClose={onCloseRemoveDialog}
        maxWidth="xs"
      >
        {removeAnnouncement && (
          <AnnouncementRemoveReasonForm
            key={removeAnnouncement.id}
            title={removeAnnouncement.title}
            onClose={onCloseGlobal}
            onRemove={onRemoveCommit}
          />
        )}
      </CustomDialog>
    </>
  );
}
