'use client';

import type {
  ServiceMilestone,
  ServiceMilestoneType,
  RecordServiceMilestone,
} from 'src/redux/hr/staff-service-book-api';

import { useState } from 'react';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import {
  Box,
  Alert,
  Stack,
  Button,
  MenuItem,
  Checkbox,
  TextField,
  DialogActions,
  FormControlLabel,
} from '@mui/material';
import {
  serviceMilestoneLabels,
  useGetStaffServiceDocumentsQuery,
  useRecordStaffServiceMilestoneMutation,
  useGetStaffServiceEvidenceVersionsQuery,
} from 'src/redux/hr/staff-service-book-api';

type Props = {
  employeeId: string;
  original?: ServiceMilestone;
  reviewType?: 11 | 12;
  exited: boolean;
  lastWorkingDay: string | null;
  today: string;
  onClose: () => void;
};

const serviceMessages: Record<string, string> = {
  'HR:ServiceBook:010003': 'This review or decision is already recorded. Check the service book before correcting it.',
  'HR:ServiceBook:010005': 'Enter a signed paper reference or select a staff document.',
  'HR:ServiceBook:010017': 'Record a permanent exit in Staff Status. The last working day cannot be changed here.',
  'HR:ServiceBook:010018': 'Complete the permanent exit in Staff Status before recording a clearance review.',
  'HR:ServiceBook:010019': 'Choose a review date from the last working day through today.',
  'HR:ServiceBook:010020': 'This employment period has ended. Check the last working day.',
};

const fieldGrid = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
  alignItems: 'start',
  gap: 2,
};

export default function StaffServiceMilestoneDialog({
  employeeId, original, onClose, reviewType, exited, lastWorkingDay, today,
}: Props) {
  const defaultType: ServiceMilestoneType = exited ? 9 : 1;
  const initialDraft = {
    type: original?.type ?? reviewType ?? defaultType,
    historical: original?.historical ?? false,
    joiningDate: original?.joiningDate ?? '',
    employmentBasis: original?.employmentBasis ?? '',
    roleOrPosting: original?.roleOrPosting ?? '',
    noticeDays: original?.noticeDays?.toString() ?? '',
    effectiveDate: original?.effectiveDate ?? (reviewType ? today : ''),
    decisionDate: original?.decisionDate ?? '',
    probationEndDate: original?.probationEndDate ?? '',
    historicalPeriodStart: original?.historicalPeriodStart ?? '',
    authority: original?.authority ?? '',
    summary: original?.summary ?? '',
    paperReference: original?.paperReference ?? '',
    correctionReason: '',
    documentId: '',
    documentVersionId: original?.documentVersionId ?? '',
  };
  const [draft, setDraft] = useState(initialDraft);
  const [requestId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState('');
  const [recordMilestone, save] = useRecordStaffServiceMilestoneMutation();
  const dirty = (Object.keys(initialDraft) as (keyof typeof initialDraft)[]).some(
    (field) => draft[field] !== initialDraft[field]
  );
  const { requestNavigation, confirmation } = useUnsavedNavigation(dirty, {
    blockNavigation: save.isLoading,
    renderConfirmation: renderUnsavedConfirmation,
  });
  const close = () => requestNavigation(onClose);
  const documentList = useGetStaffServiceDocumentsQuery(employeeId);
  const versions = useGetStaffServiceEvidenceVersionsQuery(
    { employeeId, documentId: draft.documentId },
    { skip: !draft.documentId }
  );
  const change = <K extends keyof typeof draft>(field: K, value: (typeof draft)[K]) =>
    setDraft((current) => ({ ...current, [field]: value }));
  const showProbationDate = draft.type === 1 || draft.type === 3;
  const showTerms = draft.type === 1 || draft.type === 6;
  const showPosting = draft.type === 1 || draft.type === 5;
  const isReview = draft.type === 11 || draft.type === 12;
  const isLiveExit = draft.type === 8 && !draft.historical;
  const needsEvidence = (isReview || draft.type === 10) && !draft.documentId && !draft.documentVersionId;
  const allowed = (type: number) => {
    if (original || reviewType) return type === draft.type;
    if (type === 8) return draft.historical;
    if (type >= 11) return false;
    return draft.historical || !exited || type === 9 || type === 10;
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (save.isLoading) return;
    setError('');
    const milestone: RecordServiceMilestone = {
      ...draft,
      requestId,
      effectiveDate: draft.effectiveDate || null,
      joiningDate: draft.type === 1 ? draft.joiningDate || null : null,
      employmentBasis: showTerms ? draft.employmentBasis || null : null,
      roleOrPosting: showPosting ? draft.roleOrPosting || null : null,
      noticeDays: showTerms && draft.noticeDays !== '' ? Number(draft.noticeDays) : null,
      decisionDate: draft.decisionDate || null,
      probationEndDate: showProbationDate ? draft.probationEndDate || null : null,
      historicalPeriodStart: draft.historical ? draft.historicalPeriodStart || null : null,
      paperReference: draft.paperReference || null,
      correctionReason: draft.correctionReason || null,
      documentId: draft.documentVersionId ? null : draft.documentId || null,
      documentVersionId: draft.documentVersionId || null,
      correctsEntryId: original?.id ?? null,
    };
    try {
      await recordMilestone({ employeeId, milestone }).unwrap();
      onClose();
    } catch (failure) {
      const problem = parseApiProblemDetail(failure);
      setError(serviceMessages[problem.errorCode ?? ''] || problem.detail || 'Could not record the milestone. Try again.');
    }
  };

  const dialog = (
    <CustomDialog
      open
      hasForm={false}
      maxWidth="md"
      title={original ? 'Correct service milestone' : reviewType ? 'Record clearance review' : 'Record service milestone'}
      titleInfo="Record what the school decided and where the signed evidence is kept."
      handleClose={close}
      disableClose={save.isLoading}
      guardUnsavedChanges={false}
    >
      <Stack component="form" onSubmit={submit} sx={{ overflow: 'hidden' }}>
        <DialogScrollContent>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            {isReview && (
              <Alert severity="info">
                Record the completed review with a document or paper reference. Leave out financial
                details and account numbers. This does not process a payment or return.
              </Alert>
            )}
            {!original && !reviewType && !exited && !draft.historical && (
              <Alert severity="info">
                Use Staff Status to record a permanent exit. An exit notice does not disable sign-in.
              </Alert>
            )}
            <FormSectionCard
              icon="mdi:clipboard-list-outline"
              title="Milestone Details"
              descriptionTooltip="Use the dates, authority and terms from the signed record."
            >
              <Box sx={fieldGrid}>
                <TextField
                  size="small"
                  select
                  label="Milestone"
                  value={draft.type}
                  disabled={!!original || !!reviewType || save.isLoading}
                  onChange={(event) =>
                    change('type', Number(event.target.value) as ServiceMilestoneType)
                  }
                >
                  {Object.entries(serviceMilestoneLabels).filter(([value]) => allowed(Number(value))).map(([value, label]) => (
                    <MenuItem key={value} value={Number(value)}>
                      {label}
                    </MenuItem>
                  ))}
                </TextField>
                <FormControlLabel
                  label="Historical record"
                  control={
                    <Checkbox
                      checked={draft.historical}
                      disabled={!!original || isReview || save.isLoading}
                      onChange={(_, checked) => setDraft({
                        ...draft,
                        historical: checked,
                        type: !checked && (draft.type === 8 || (exited && draft.type < 9)) ? defaultType : draft.type,
                      })}
                    />
                  }
                />
                {draft.historical && (
                  <TextField
                    size="small"
                    label="Prior employment start"
                    type="date"
                    value={draft.historicalPeriodStart}
                    slotProps={{ inputLabel: { shrink: true } }}
                    disabled={!!original || save.isLoading}
                    onChange={(event) => change('historicalPeriodStart', event.target.value)}
                  />
                )}
                <TextField
                  size="small"
                  label={draft.type === 8 ? 'Agreed last working day' : 'Effective date'}
                  type="date"
                  value={draft.effectiveDate}
                  required={!draft.historical}
                  disabled={save.isLoading || isLiveExit}
                  helperText={isLiveExit ? 'The exit date is fixed by Staff Status.' : undefined}
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: isReview
                      ? { min: lastWorkingDay ?? undefined, max: today }
                      : exited && !draft.historical && draft.type < 8 ? { max: lastWorkingDay ?? undefined } : {},
                  }}
                  onChange={(event) => change('effectiveDate', event.target.value)}
                />
                {draft.type === 1 && (
                  <TextField
                    size="small"
                    label="Joining date"
                    type="date"
                    value={draft.joiningDate}
                    disabled={save.isLoading}
                    slotProps={{ inputLabel: { shrink: true } }}
                    onChange={(event) => change('joiningDate', event.target.value)}
                  />
                )}
                {showTerms && (
                  <>
                    <TextField
                      size="small"
                      label="Employment basis"
                      value={draft.employmentBasis}
                      disabled={save.isLoading}
                      slotProps={{ htmlInput: { maxLength: 80 } }}
                      onChange={(event) => change('employmentBasis', event.target.value)}
                    />
                    <TextField
                      size="small"
                      label="Agreed notice days"
                      type="number"
                      value={draft.noticeDays}
                      disabled={save.isLoading}
                      slotProps={{ htmlInput: { min: 0, max: 3650, step: 1 } }}
                      onChange={(event) => change('noticeDays', event.target.value)}
                    />
                  </>
                )}
                {showPosting && (
                  <TextField
                    size="small"
                    label="Role or posting"
                    value={draft.roleOrPosting}
                    disabled={save.isLoading}
                    slotProps={{ htmlInput: { maxLength: 160 } }}
                    onChange={(event) => change('roleOrPosting', event.target.value)}
                  />
                )}
                <TextField
                  size="small"
                  label="School decision date"
                  type="date"
                  value={draft.decisionDate}
                  disabled={save.isLoading}
                  slotProps={{ inputLabel: { shrink: true } }}
                  onChange={(event) => change('decisionDate', event.target.value)}
                />
                {showProbationDate && (
                  <TextField
                    size="small"
                    label="Probation end date"
                    type="date"
                    value={draft.probationEndDate}
                    required={draft.type === 3 && !draft.historical}
                    disabled={save.isLoading}
                    slotProps={{ inputLabel: { shrink: true } }}
                    onChange={(event) => change('probationEndDate', event.target.value)}
                  />
                )}
                <TextField
                  size="small"
                  required
                  label="School authority"
                  value={draft.authority}
                  disabled={save.isLoading}
                  slotProps={{ htmlInput: { maxLength: 160 } }}
                  onChange={(event) => change('authority', event.target.value)}
                />
                <TextField
                  size="small"
                  required
                  multiline
                  minRows={2}
                  label="Summary"
                  value={draft.summary}
                  helperText="Keep confidential medical, disciplinary and identity details in their restricted records."
                  disabled={save.isLoading}
                  sx={{ gridColumn: '1 / -1' }}
                  slotProps={{ htmlInput: { maxLength: 1000 } }}
                  onChange={(event) => change('summary', event.target.value)}
                />
              </Box>
            </FormSectionCard>
            <FormSectionCard
              icon="mdi:file-document-outline"
              title={original ? 'Evidence and Correction' : 'Evidence'}
              descriptionTooltip="Link an approved scan or record the reference to the signed paper book."
            >
              <Box sx={fieldGrid}>
                <TextField
                  size="small"
                  label="Paper reference"
                  value={draft.paperReference}
                  required={needsEvidence}
                  disabled={save.isLoading}
                  slotProps={{ htmlInput: { maxLength: 240 } }}
                  onChange={(event) => change('paperReference', event.target.value)}
                />
                {documentList.isError && (
                  <Alert
                    severity="warning"
                    sx={{ gridColumn: '1 / -1' }}
                    action={<Button onClick={() => documentList.refetch()}>Retry</Button>}
                  >
                    Staff Documents could not be loaded. You can record a paper reference.
                  </Alert>
                )}
                <TextField
                  size="small"
                  select
                  label="Staff document"
                  value={draft.documentId}
                  disabled={save.isLoading || documentList.isError}
                  helperText={
                    !draft.documentId && draft.documentVersionId
                      ? 'The originally linked version will be retained.'
                      : needsEvidence ? 'Use a signed scan or enter a paper reference.' : 'Optional. Use an approved Staff Documents scan.'
                  }
                  onChange={(event) =>
                    setDraft({ ...draft, documentId: event.target.value, documentVersionId: '' })
                  }
                >
                  <MenuItem value="">No new document</MenuItem>
                  {documentList.currentData?.map((doc) => (
                    <MenuItem key={doc.documentId} value={doc.documentId}>
                      {doc.fileName}
                    </MenuItem>
                  ))}
                </TextField>
                {draft.documentId && (
                  <TextField
                    size="small"
                    select
                    label="Document version"
                    value={draft.documentVersionId}
                    disabled={save.isLoading || versions.isFetching || versions.isError}
                    onChange={(event) => change('documentVersionId', event.target.value)}
                  >
                    <MenuItem value="">Current version when saved</MenuItem>
                    {versions.currentData?.map((version) => (
                      <MenuItem key={version.id} value={version.id}>
                        {version.fileName} ({version.recordedAt.slice(0, 10)})
                        {version.current && ' · Current'}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                {versions.isError && (
                  <Alert
                    severity="error"
                    sx={{ gridColumn: '1 / -1' }}
                    action={<Button onClick={() => versions.refetch()}>Retry</Button>}
                  >
                    Unable to check this document’s version history.
                  </Alert>
                )}
                {original && (
                  <TextField
                    size="small"
                    required
                    label="Reason for correction"
                    value={draft.correctionReason}
                    disabled={save.isLoading}
                    sx={{ gridColumn: '1 / -1' }}
                    slotProps={{ htmlInput: { maxLength: 240 } }}
                    onChange={(event) => change('correctionReason', event.target.value)}
                  />
                )}
              </Box>
            </FormSectionCard>
          </Stack>
        </DialogScrollContent>
        <DialogActions sx={{ borderTop: 1, borderColor: 'divider' }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={close}
            disabled={save.isLoading}
          >
            Cancel
          </Button>
          <Button
            size="small"
            type="submit"
            variant="contained"
            loading={save.isLoading}
            disabled={!!draft.documentId && (versions.isFetching || versions.isError)}
          >
            {original ? 'Record correction' : reviewType ? 'Record review' : 'Record milestone'}
          </Button>
        </DialogActions>
      </Stack>
    </CustomDialog>
  );

  return (
    <>
      {dialog}
      {confirmation}
    </>
  );
}
