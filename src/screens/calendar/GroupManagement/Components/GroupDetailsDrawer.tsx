import { useId } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Scrollbar } from 'src/components/scrollbar';
import CustomDialog from 'src/components/customDialog';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { useGetGroupByIdQuery } from 'src/redux/calendar/GroupManagement/groupManagementApi';
import { Box, Alert, Stack, Button, Drawer, Skeleton, IconButton, Typography } from '@mui/material';

import { GroupAudienceTable } from './GroupAudienceTable';
import { GroupInclusionRules, useGroupInclusionConditions } from './GroupInclusionRules';

import type { IGroup } from './type';

function GroupRulesContent({
  group,
  previewOpen,
  onClosePreview,
}: {
  group: IGroup;
  previewOpen: boolean;
  onClosePreview: () => void;
}) {
  const conditions = useGroupInclusionConditions(group);

  return (
    <>
      <GroupInclusionRules group={group} {...conditions} />
      <CustomDialog
        open={previewOpen}
        handleClose={onClosePreview}
        title="Audience Preview"
        titleInfo="Everyone included in this group by its rules or by direct selection."
        closeButtonLabel="Close audience preview"
        closeOnBackdropClick
        hasForm={false}
        guardUnsavedChanges={false}
        fullWidth
        maxWidth="lg"
        paperProps={{
          sx: {
            height: '100%',
            '& > [data-dialog-body]': { maxHeight: '100% !important' },
          },
        }}
      >
        <Box sx={{ display: 'flex', flex: 1, minHeight: 0, minWidth: 0, p: 2, overflow: 'hidden' }}>
          {previewOpen && <GroupAudienceTable groupId={group.id} active />}
        </Box>
      </CustomDialog>
    </>
  );
}

export default function GroupDetailsDrawer({
  group,
  onClose,
}: {
  group: IGroup;
  onClose: () => void;
}) {
  const titleId = useId();
  const preview = useBoolean();
  const { currentData, isFetching, error, refetch } = useGetGroupByIdQuery(
    { id: group.id },
    { refetchOnMountOrArgChange: true }
  );
  const title = currentData?.name || group.name;
  const permissionError = error && 'status' in error && [401, 403].includes(Number(error.status));
  const details = permissionError ? undefined : currentData;

  return (
    <Drawer
      open
      anchor="right"
      onClose={onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          sx: {
            width: { xs: '100%', sm: 'min(760px, 92vw)' },
            maxWidth: '100%',
            display: 'flex',
            flexDirection: 'column',
            bgcolor: 'background.paper',
            backgroundImage: 'none',
            overflow: 'hidden',
          },
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.5}
        sx={{ px: 2, py: 1.5, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" gap={0.25} flexWrap="wrap">
            <Typography id={titleId} component="h2" variant="h6" sx={{ overflowWrap: 'anywhere' }}>
              {title}
            </Typography>
            <InfoTooltipIcon
              compact
              title="Review the group's saved rules. Use Preview audience to see everyone included."
              label="Group information"
            />
          </Stack>
        </Box>
        <IconButton size="small" aria-label="Close group details" onClick={onClose}>
          <Iconify icon={GlobalIcons.cancel} width={20} />
        </IconButton>
      </Stack>

      <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
        <Box sx={{ p: { xs: 2, sm: 3 } }}>
          {isFetching && !details ? (
            <Stack spacing={1.5} aria-label="Loading group details" aria-busy="true">
              <Skeleton variant="rounded" height={180} />
              <Skeleton variant="rounded" height={132} />
            </Stack>
          ) : details ? (
            <GroupRulesContent
              key={details.id}
              group={details}
              previewOpen={preview.value}
              onClosePreview={preview.onFalse}
            />
          ) : (
            <Alert
              severity={permissionError ? 'warning' : 'error'}
              action={
                permissionError ? undefined : (
                  <Button color="inherit" size="small" startIcon={<Iconify icon={GlobalIcons.refresh} />} onClick={refetch}>
                    Retry
                  </Button>
                )
              }
            >
              {permissionError ? 'You do not have access to these group details.' : 'Unable to load group details.'}
            </Alert>
          )}
        </Box>
      </Scrollbar>

      {details && (
        <Stack
          direction="row"
          justifyContent="flex-end"
          sx={{ flexShrink: 0, px: 2, py: 1.5, borderTop: 1, borderColor: 'divider' }}
        >
          <Button
            type="button"
            size="small"
            variant="contained"
            color="inherit"
            aria-haspopup="dialog"
            startIcon={<Iconify icon={GlobalIcons.eye} />}
            onClick={preview.onTrue}
          >
            Preview audience
          </Button>
        </Stack>
      )}
    </Drawer>
  );
}
