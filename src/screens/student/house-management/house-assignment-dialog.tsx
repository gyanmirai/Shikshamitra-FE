import type {
  House,
  HouseAssignment,
  HouseAssignmentPreview,
} from 'src/redux/student/house-management/house-management-types';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { useRef, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Alert,
  Stack,
  Table,
  Button,
  TableRow,
  Checkbox,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  DialogActions,
  FormControlLabel,
} from '@mui/material';

import { HousePicker } from './house-pickers';
import { assignmentInput } from './house-management-model';
import { useHouseCloseGuard } from './use-house-close-guard';

type Props = {
  academicMediumId: string;
  divisionId: string;
  divisionLabel?: string;
  canAssignEntireDivision?: boolean;
  enrollmentIds: string[];
  assignedEnrollmentIds?: string[];
  initialMode?: 'assign' | 'remove';
  onClose: () => void;
  onPreview: (input: HouseAssignment) => Promise<HouseAssignmentPreview>;
  onCommit: (input: HouseAssignment & { previewToken: string }) => Promise<void>;
};
type AssignmentFormValues = {
  mode: 'assign' | 'remove';
  entireDivision: boolean;
  includeAssigned: boolean;
  house: House | null;
};

const validationSchema = Yup.object({
  house: Yup.mixed<House>()
    .nullable()
    .when('mode', {
      is: 'assign',
      then: (field) => field.required('Choose a destination house.'),
    }),
});

export default function HouseAssignmentDialog({
  academicMediumId,
  divisionId,
  divisionLabel,
  canAssignEntireDivision = false,
  enrollmentIds,
  assignedEnrollmentIds = [],
  initialMode = 'assign',
  onClose,
  onPreview,
  onCommit,
}: Props) {
  const closed = useRef(false);
  const submitting = useRef(false);
  const requestVersion = useRef(0);
  const [reviewed, setReviewed] = useState<{
    input: HouseAssignment;
    result: HouseAssignmentPreview;
  } | null>(null);
  const preview = reviewed?.result;
  const changes = reviewed
    ? reviewed.result.students.filter(
        (student) => (student.houseId ?? null) !== reviewed.input.houseId
      )
    : [];
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const [assignmentBlocker, setAssignmentBlocker] = useState('');
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
      requestVersion.current += 1;
    };
  }, []);
  const closeDraft = () => {
    closed.current = true;
    requestVersion.current += 1;
    onClose();
  };
  const submit = async ({ mode, entireDivision, includeAssigned, house }: AssignmentFormValues) => {
    if (submitting.current || closed.current) return;
    const assigning = mode === 'assign';
    if (assigning && !house) return;
    if (reviewed && !changes.length) return;
    const ids = assigning
      ? includeAssigned
        ? [...new Set([...enrollmentIds, ...assignedEnrollmentIds])]
        : enrollmentIds.filter((id) => !assignedEnrollmentIds.includes(id))
      : enrollmentIds;
    if (!entireDivision && !ids.length) {
      setAssignmentBlocker('Select “Move students who already have a house” to continue.');
      return;
    }
    if (ids.length > 500) {
      setAssignmentBlocker('Select up to 500 students per change.');
      return;
    }
    submitting.current = true;
    requestVersion.current += 1;
    const version = requestVersion.current;
    setBusy(true);
    setWriting(Boolean(preview));
    setAssignmentBlocker('');
    try {
      if (reviewed) {
        await onCommit({ ...reviewed.input, previewToken: reviewed.result.previewToken });
        if (version === requestVersion.current) closeDraft();
      } else {
        const input: HouseAssignment =
          entireDivision && house
            ? {
                academicMediumId,
                divisionId,
                houseId: house.id,
                targetScope: 'division',
                includeAssigned,
              }
            : assignmentInput(
                academicMediumId,
                divisionId,
                mode === 'remove' ? '' : house!.id,
                ids
              );
        const result = await onPreview(input);
        if (version !== requestVersion.current) return;
        if (
          assigning &&
          !includeAssigned &&
          result.students.some((student) => student.houseId && student.houseId !== input.houseId)
        ) {
          setAssignmentBlocker(
            'House membership changed. Close this dialog and select students again.'
          );
          return;
        }
        setReviewed({ input, result });
      }
    } catch (failure) {
      if (version !== requestVersion.current) return;
      setReviewed(null);
      const problem = parseApiProblemDetail(failure);
      if (problem.errorCode === 'Students:HouseManagement:NoEligibleStudents') {
        setAssignmentBlocker(
          includeAssigned
            ? 'No eligible students in this division need the selected house change.'
            : 'There are no unassigned students. Select “Move students who already have a house” to move current members.'
        );
      } else if (problem.errorCode === 'Students:HouseManagement:AssignmentLimitExceeded') {
        setAssignmentBlocker(
          'This change exceeds 500 students. Use Selected students to assign a smaller group.'
        );
      } else {
        shikshaMitraToast.error({
          message:
            problem.errorCode === 'Students:HouseManagement:StalePreview'
              ? 'The roster or house membership changed. Preview the change again.'
              : problem.detail,
        });
      }
    } finally {
      if (version === requestVersion.current) {
        submitting.current = false;
        setBusy(false);
        setWriting(false);
      }
    }
  };
  const form = useFormik<AssignmentFormValues>({
    initialValues: {
      mode: initialMode,
      entireDivision: false,
      includeAssigned: false,
      house: null,
    },
    validationSchema,
    onSubmit: submit,
  });
  const { mode, entireDivision, includeAssigned, house } = form.values;
  const assigning = mode === 'assign';
  const canIncludeAssigned = assigning && (entireDivision || assignedEnrollmentIds.length > 0);
  const destinationError =
    form.submitCount > 0 && typeof form.errors.house === 'string' ? form.errors.house : undefined;
  const { close, confirmation } = useHouseCloseGuard(
    form.dirty || Boolean(reviewed),
    writing,
    closeDraft
  );
  return (
    <>
      <CustomDialog
        open
        maxWidth="sm"
        title="Change House Membership"
        titleInfo="Review who will change houses and which House Leader roles will be cleared."
        guardUnsavedChanges={false}
        handleClose={close}
        disableClose={writing}
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            event.stopPropagation();
            form.handleSubmit();
          },
        }}
      >
        <DialogScrollContent>
          <FormBusyRegion busy={busy} label={preview ? 'Saving changes…' : 'Preparing preview…'}>
            <Stack spacing={2}>
              {!preview && (
                <FormSectionCard
                  title="Membership Change"
                  icon={GlobalIcons.assigned}
                  descriptionTooltip="Each change applies within one division. The preview shows the students affected."
                >
                  {entireDivision ? (
                    <Typography variant="subtitle2">
                      {divisionLabel || 'Entire division'}
                    </Typography>
                  ) : (
                    <>
                      <Typography variant="body2">
                        Selected students: {fNumber(enrollmentIds.length)}
                      </Typography>
                      <CustomSelect
                        label="Change"
                        value={mode}
                        options={[
                          { value: 'assign', label: 'Assign or move to a house' },
                          { value: 'remove', label: 'Remove from house' },
                        ]}
                        disabled={Boolean(preview || busy)}
                        onChange={(value) => {
                          form.setFieldValue('mode', value);
                          setAssignmentBlocker('');
                        }}
                      />
                    </>
                  )}
                  {canAssignEntireDivision && assigning && (
                    <FormControlLabel
                      control={<Checkbox size="small" checked={entireDivision} />}
                      label="Apply to the entire division"
                      disabled={busy}
                      onChange={(_, checked) => {
                        form.setValues({
                          ...form.values,
                          entireDivision: checked,
                          includeAssigned: false,
                        });
                        setAssignmentBlocker('');
                      }}
                    />
                  )}
                  {assigning && (
                    <ShakingTextField error={Boolean(destinationError)}>
                      <HousePicker
                        academicMediumId={academicMediumId}
                        value={house}
                        onChange={(value) => {
                          form.setFieldValue('house', value);
                          setAssignmentBlocker('');
                        }}
                        required
                        label="Destination house"
                        disabled={Boolean(preview || busy)}
                        error={Boolean(destinationError)}
                        helperText={destinationError}
                      />
                    </ShakingTextField>
                  )}
                  {canIncludeAssigned && (
                    <FormControlLabel
                      control={<Checkbox size="small" checked={includeAssigned} />}
                      label="Move students who already have a house"
                      disabled={busy}
                      onChange={(_, checked) => {
                        form.setFieldValue('includeAssigned', checked);
                        setAssignmentBlocker('');
                      }}
                    />
                  )}
                  {assignmentBlocker && <Alert severity="info">{assignmentBlocker}</Alert>}
                </FormSectionCard>
              )}
              {preview && (
                <FormSectionCard
                  title="Review Changes"
                  icon={GlobalIcons.eye}
                  descriptionTooltip="Check each student’s current house and the change that will be made. Division leaders keep their roles."
                >
                  <Stack direction="row" justifyContent="space-between" gap={2}>
                    <Stack sx={{ minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary">
                        New house
                      </Typography>
                      <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                        {preview.targetHouseName || 'Unassigned'}
                      </Typography>
                    </Stack>
                    <Stack sx={{ textAlign: 'right', flexShrink: 0 }}>
                      <Typography variant="caption" color="text.secondary">
                        Students affected
                      </Typography>
                      <Typography variant="subtitle2">{fNumber(changes.length)}</Typography>
                    </Stack>
                  </Stack>
                  {preview.clearedHouseLeaders.length > 0 && (
                    <Alert severity="warning">
                      <Stack spacing={0.5}>
                        {preview.clearedHouseLeaders.map((student) => (
                          <Typography key={student.enrollmentId} variant="body2">
                            {student.studentName} will no longer lead{' '}
                            {student.houseName || 'their current house'}.
                          </Typography>
                        ))}
                      </Stack>
                    </Alert>
                  )}
                  {changes.length ? (
                    <Table
                      size="small"
                      aria-label="Affected students"
                      sx={{
                        '& th, & td': { whiteSpace: 'normal', overflowWrap: 'anywhere', px: 1 },
                      }}
                    >
                      <TableHead>
                        <TableRow>
                          <TableCell>Student</TableCell>
                          <TableCell>Current house</TableCell>
                          <TableCell>Change</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {changes.map((student) => (
                          <TableRow key={student.enrollmentId}>
                            <TableCell component="th" scope="row">
                              {student.studentName}
                            </TableCell>
                            <TableCell>{student.houseName || 'Unassigned'}</TableCell>
                            <TableCell>
                              {mode === 'remove' ? 'Remove' : student.houseId ? 'Move' : 'Assign'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <Alert severity="info">No house memberships need to change.</Alert>
                  )}
                </FormSectionCard>
              )}
            </Stack>
          </FormBusyRegion>
        </DialogScrollContent>
        <DialogActions sx={{ flexWrap: 'wrap' }}>
          <Button
            size="small"
            type="button"
            variant="outlined"
            color="inherit"
            disabled={writing}
            onClick={close}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          {preview && (
            <Button
              size="small"
              type="button"
              variant="outlined"
              color="inherit"
              disabled={busy}
              onClick={() => setReviewed(null)}
              startIcon={<Iconify icon={GlobalIcons.edit} />}
            >
              Revise
            </Button>
          )}
          <LoadingButton
            size="small"
            type="submit"
            variant="contained"
            color={preview && !assigning ? 'error' : 'inherit'}
            loading={busy}
            disabled={busy || Boolean(preview && !changes.length)}
            startIcon={
              <Iconify
                icon={
                  preview ? (assigning ? GlobalIcons.submit : GlobalIcons.delete) : GlobalIcons.eye
                }
              />
            }
          >
            {preview ? (assigning ? 'Confirm change' : 'Remove from house') : 'Preview change'}
          </LoadingButton>
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}
