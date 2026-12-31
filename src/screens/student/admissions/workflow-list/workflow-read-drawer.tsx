'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdmissionWorkflow } from 'src/redux/student/admissions/admission-workflows-api';

import { useId, useState } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import CustomizableTable from 'src/components/customizabaleTable';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { useStudentDrawerExit } from 'src/screens/student/components/use-student-drawer-exit';
import { useGetAdmissionWorkflowQuery } from 'src/redux/student/admissions/admission-workflows-api';
import { useGetAdmissionOfferingsQuery } from 'src/redux/student/admissions/admission-offerings-api';
import {
  Box,
  Stack,
  Button,
  Drawer,
  Divider,
  Skeleton,
  IconButton,
  Typography,
} from '@mui/material';

import { STATUS_COLORS, STATUS_LABELS } from './workflow-columns';

type Props = {
  kind: 'preview' | 'usage';
  workflow: AdmissionWorkflow;
  canViewOfferings: boolean;
  onClose: () => void;
};

function DrawerLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Stack spacing={1} alignItems="flex-start">
      <Typography color="text.secondary" variant="body2">
        Data unavailable.
      </Typography>
      <StudentFeedback
        notificationKey={`workflow-read:${message}`}
        severity="error"
        presentation="toast"
        toastAction={
          <Button size="small" color="inherit" onClick={onRetry}>
            Retry
          </Button>
        }
      >
        {message}
      </StudentFeedback>
    </Stack>
  );
}

function JourneyPreview({ workflowId }: { workflowId: string }) {
  const query = useGetAdmissionWorkflowQuery(workflowId, { refetchOnMountOrArgChange: true });
  const workflow = query.currentData;

  if (query.isError)
    return (
      <DrawerLoadError message="Unable to load the journey preview." onRetry={query.refetch} />
    );
  if (!workflow || query.isFetching) {
    return (
      <Stack role="status" aria-label="Loading Journey Preview" spacing={1.5}>
        {[1, 2, 3].map((item) => (
          <Skeleton key={item} variant="rounded" height={76} />
        ))}
      </Stack>
    );
  }

  const stages = [...workflow.stages].sort((left, right) => left.displayOrder - right.displayOrder);
  return (
    <FormSectionCard
      icon="mdi:sitemap-outline"
      title="Admission Journey"
      aria-label="Admission Journey"
      descriptionTooltip="These stages are configured for the selected workflow version. Admission journeys start after inquiry."
      action={<Label>{stages.length} Stages</Label>}
    >
      <Typography variant="caption" color="text.secondary">
        Starts after inquiry
      </Typography>
      {stages.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No stages have been configured yet.
        </Typography>
      ) : (
        <Stack
          component="ol"
          aria-label="Journey Stage Sequence"
          spacing={1.25}
          sx={{ listStyle: 'none', p: 0, m: 0 }}
        >
          {stages.map((stage, index) => (
            <Stack
              key={stage.id}
              component="li"
              direction="row"
              alignItems="center"
              spacing={1.5}
              sx={{ position: 'relative', minWidth: 0 }}
            >
              <Box
                aria-hidden="true"
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  border: 1,
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                  typography: 'subtitle2',
                  flexShrink: 0,
                  zIndex: 1,
                }}
              >
                {index + 1}
              </Box>
              {workflow.transitions.some(
                (route) =>
                  route.isDefault &&
                  route.fromStageId === stage.id &&
                  route.toStageId === stages[index + 1]?.id
              ) && (
                <Box
                  aria-hidden="true"
                  sx={{
                    position: 'absolute',
                    left: 15,
                    top: '50%',
                    bottom: -32,
                    borderLeft: 1,
                    borderColor: 'divider',
                  }}
                />
              )}
              <Stack
                spacing={0.5}
                sx={{
                  flex: 1,
                  minWidth: 0,
                  p: 1.5,
                  borderRadius: 1.5,
                  bgcolor: 'background.neutral',
                }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  useFlexGap
                  flexWrap="wrap"
                  gap={0.5}
                >
                  <Typography component="h3" variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                    {stage.name}
                  </Typography>
                  {stage.isEntryStage && <Label color="info">Entry</Label>}
                  {stage.isTerminalStage && <Label>Final</Label>}
                </Stack>
                {stage.description && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ overflowWrap: 'anywhere' }}
                  >
                    {stage.description}
                  </Typography>
                )}
              </Stack>
            </Stack>
          ))}
        </Stack>
      )}
    </FormSectionCard>
  );
}

const offeringColumns: IColumn[] = [
  {
    id: 'name',
    label: 'Offering',
    minWidth: 144,
    isSort: false,
    isFilter: false,
    render: (value, row) => String(value || row.code || '—'),
  },
  { id: 'standardName', label: 'Class', minWidth: 85, isSort: false, isFilter: false },
  { id: 'boardName', label: 'Board', minWidth: 74, isSort: false, isFilter: false },
  { id: 'mediumName', label: 'Medium', minWidth: 90, isSort: false, isFilter: false },
  {
    id: 'isActive',
    label: 'Status',
    minWidth: 90,
    isSort: false,
    isFilter: false,
    render: (value) => (
      <Label color={value ? 'success' : 'default'}>{value ? 'Active' : 'Inactive'}</Label>
    ),
  },
];

function WorkflowUsage({
  workflow,
  canViewOfferings,
}: Pick<Props, 'workflow' | 'canViewOfferings'>) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const query = useGetAdmissionOfferingsQuery(
    {
      workflowDefinitionId: workflow.id,
      skipCount: page * rowsPerPage,
      maxResultCount: rowsPerPage,
    },
    { skip: !canViewOfferings, refetchOnMountOrArgChange: true }
  );
  const data = query.currentData;
  // The exact version must be present on every returned row, including on an older server.
  const invalidResponse = Boolean(
    data?.items.some((offering) => offering.workflowDefinitionId !== workflow.id)
  );
  const loadFailed = query.isError || invalidResponse;

  return (
    <>
      <FormSectionCard
        icon="mdi:school-outline"
        title="Linked Offerings"
        aria-label="Linked Offerings"
        descriptionTooltip="Offerings linked to this exact workflow version that you have permission to view."
        action={
          canViewOfferings && data && !loadFailed && !query.isFetching ? (
            <Label>{data.totalCount}</Label>
          ) : undefined
        }
      >
        {!canViewOfferings ? (
          <Typography variant="body2" color="text.secondary">
            You do not have permission to view linked offerings.
          </Typography>
        ) : loadFailed ? (
          <DrawerLoadError
            message="Unable to load linked offerings for this workflow."
            onRetry={query.refetch}
          />
        ) : !data || query.isFetching ? (
          <Stack role="status" aria-label="Loading Linked Offerings" spacing={1}>
            {[1, 2, 3].map((item) => (
              <Skeleton key={item} variant="rounded" height={44} />
            ))}
          </Stack>
        ) : (
          <>
            {data.totalCount < workflow.offeringCount && (
              <Typography variant="caption" color="text.secondary">
                Showing offerings within your permitted scope.
              </Typography>
            )}
            <CustomizableTable
              tableId="admission-workflow-linked-offerings"
              tableTitle="Linked Offerings"
              variant="embedded"
              columns={offeringColumns}
              data={data.items}
              showToolbar={false}
              isShowedDense={false}
              isPagination={data.totalCount > 10}
              serverSidePagination
              page={page}
              rowsPerPage={rowsPerPage}
              rowsPerPageOptions={[10, 25, 50]}
              totalCount={data.totalCount}
              onServerPagination={(nextPage, size) => {
                setPage(size === rowsPerPage ? nextPage - 1 : 0);
                setRowsPerPage(size);
              }}
              noDataText="No linked offerings."
            />
          </>
        )}
      </FormSectionCard>
      <FormSectionCard
        icon="mdi:file-document-outline"
        title="Applications"
        aria-label="Applications"
        descriptionTooltip="Total saved applications assigned to this workflow version, including existing applicants."
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
          <Typography variant="body2" color="text.secondary">
            Total Applications
          </Typography>
          <Typography variant="subtitle1">{workflow.applicationCount ?? '—'}</Typography>
        </Stack>
      </FormSectionCard>
    </>
  );
}

export function WorkflowReadDrawer({ kind, workflow, canViewOfferings, onClose }: Props) {
  const titleId = useId();
  const { closing, closeAfterExit, onExited } = useStudentDrawerExit();
  const title = kind === 'preview' ? 'Journey Preview' : 'Workflow Usage';
  const requestClose = () => closeAfterExit(onClose);

  return (
    <Drawer
      anchor="right"
      open={!closing}
      onClose={requestClose}
      onTransitionExited={onExited}
      PaperProps={{
        'aria-labelledby': titleId,
        inert: closing || undefined,
        sx: {
          width: { xs: 1, sm: kind === 'preview' ? 560 : 780 },
          maxWidth: 1,
          height: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="flex-start"
        justifyContent="space-between"
        spacing={2}
        sx={{ px: { xs: 2, sm: 3 }, py: 2, flexShrink: 0 }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography id={titleId} variant="h6" component="h2">
            {title}
          </Typography>
          <Stack
            direction="row"
            useFlexGap
            flexWrap="wrap"
            alignItems="center"
            gap={0.75}
            sx={{ mt: 1 }}
          >
            <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
              {workflow.name}
            </Typography>
            <Label color={STATUS_COLORS[workflow.status]}>{STATUS_LABELS[workflow.status]}</Label>
            <Label>Version {workflow.version}</Label>
            <InfoTooltipIcon
              label={`${title} information`}
              title={
                kind === 'preview'
                  ? 'Review the saved stages of this workflow version.'
                  : 'Review linked offerings and total applications using this workflow version.'
              }
            />
          </Stack>
        </Box>
        <IconButton
          aria-label={`Close ${title}`}
          onClick={requestClose}
          sx={{ width: 44, height: 44, flexShrink: 0 }}
        >
          <Iconify icon="mdi:close" width={22} />
        </IconButton>
      </Stack>
      <Divider />
      <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
        <Stack spacing={1.5} sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
          {kind === 'preview' ? (
            <JourneyPreview workflowId={workflow.id} />
          ) : (
            <WorkflowUsage workflow={workflow} canViewOfferings={canViewOfferings} />
          )}
        </Stack>
      </Scrollbar>
      <Divider />
      <Stack
        direction="row"
        justifyContent="flex-end"
        sx={{ px: { xs: 2, sm: 3 }, py: 1.5, flexShrink: 0 }}
      >
        <Button size="small" variant="outlined" color="inherit" onClick={requestClose}>
          Close
        </Button>
      </Stack>
    </Drawer>
  );
}
