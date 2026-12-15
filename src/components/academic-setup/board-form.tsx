import { LoadingButton } from '@mui/lab';
import { skipToken } from '@reduxjs/toolkit/query';
import { useGetBoardEditImpactQuery } from 'src/redux/board/boardApi';
import { Alert, Stack, Button, Typography, AlertTitle, DialogActions } from '@mui/material';

import { Iconify } from '../iconify';
import { useBoardForm } from './use-board-form';
import { ConfirmDialog } from '../confirm-dialog';
import { BoardNameField } from './board-name-field';
import { BoardDateFields } from './board-date-fields';
import { DialogScrollContent } from '../customDialog';
import { AcademicFormSection } from './academic-form-section';
import { useAcademicFormClose } from './academic-form-close-context';
import { AcademicFormActionIcon } from './academic-form-action-icon';

import type { BoardFormProps } from './board-form-model';

export const BoardForm = (props: BoardFormProps) => {
  const { editData, academicYear, academicYearId, boards, handleClose } = props;
  const impact = useGetBoardEditImpactQuery(editData?.id ?? skipToken, {
    refetchOnMountOrArgChange: true,
  });
  const { formik, confirm, yearStart, yearEnd, onSubmit, saving } = useBoardForm(props, () => {
    impact.refetch();
  });
  const usages = impact.currentData;
  const checkingUsage = impact.isFetching || impact.isLoading;
  const usageUnavailable = impact.isError || (!checkingUsage && !usages);
  const inUse = Boolean(usages?.length);
  const requestClose = useAcademicFormClose(formik.dirty && !inUse, saving, handleClose);

  if (editData && (checkingUsage || usageUnavailable || inUse)) {
    return (
      <>
        <DialogScrollContent>
          {checkingUsage ? (
            <Typography role="status" variant="body2">
              Checking board usage…
            </Typography>
          ) : usageUnavailable ? (
            <Alert severity="error" variant="outlined">
              Could not check where this board is used. Try again to continue.
            </Alert>
          ) : (
            <Stack spacing={2}>
              <Alert severity="warning" variant="outlined">
                <AlertTitle>This board is in use and cannot be edited</AlertTitle>
                Remove or reassign the board&apos;s uses before editing it.
              </Alert>
              <Stack spacing={0.75}>
                <Typography component="h3" variant="subtitle2">
                  Used In
                </Typography>
                <Stack
                  component="ul"
                  role="list"
                  aria-label="Board usage"
                  sx={{
                    listStyle: 'none',
                    m: 0,
                    px: 1.5,
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 1,
                  }}
                >
                  {usages?.map(({ label, count }) => (
                    <Stack
                      key={label}
                      component="li"
                      direction="row"
                      spacing={2}
                      sx={{
                        py: 1,
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        '& + &': { borderTop: 1, borderColor: 'divider' },
                      }}
                    >
                      <Typography variant="body2">{label}</Typography>
                      <Typography variant="subtitle2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {count.toLocaleString()}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              </Stack>
            </Stack>
          )}
        </DialogScrollContent>
        <DialogActions>
          <Button variant="outlined" size="small" onClick={requestClose}>
            Close
          </Button>
          {!checkingUsage && usageUnavailable && (
            <Button variant="contained" size="small" onClick={() => impact.refetch()}>
              Retry
            </Button>
          )}
        </DialogActions>
      </>
    );
  }

  return (
    <>
      <ConfirmDialog
        open={confirm.value}
        onClose={confirm.onFalse}
        title={editData ? 'Update' : 'Create'}
        content={`Are you sure you want to ${editData ? 'update' : 'create'} this education board?`}
        action={
          <LoadingButton
            variant="contained"
            loading={saving}
            onClick={onSubmit}
            startIcon={<AcademicFormActionIcon action="confirm" />}
          >
            Confirm
          </LoadingButton>
        }
      />
      <DialogScrollContent>
        <AcademicFormSection kind="board">
          <Stack spacing={2}>
            {(yearStart || yearEnd) && (
              <Alert
                severity="info"
                variant="outlined"
                icon={<Iconify icon="solar:calendar-bold-duotone" width={18} />}
              >
                <Typography variant="caption" sx={{ display: 'block', fontWeight: 600 }}>
                  Academic Year:{' '}
                  {academicYear?.name || `${yearStart?.format('YYYY')}-${yearEnd?.format('YYYY')}`}
                </Typography>
                {yearStart && yearEnd && (
                  <Typography variant="caption" sx={{ display: 'block', mt: 0.25 }}>
                    Allowed date range:{' '}
                    <b>
                      {yearStart.format('DD-MM-YYYY')} to {yearEnd.format('DD-MM-YYYY')}
                    </b>
                    . Board dates must fall within this range.
                  </Typography>
                )}
              </Alert>
            )}
            <BoardNameField
              value={formik.values.board}
              onChange={(value) => formik.setFieldValue('board', value)}
              customName={formik.values.customName}
              onCustomNameChange={(value) => formik.setFieldValue('customName', value)}
              customNameError={formik.touched.customName ? formik.errors.customName : undefined}
              boards={boards}
              academicYearId={String(academicYearId)}
              editingBoardId={editData?.id}
              error={formik.touched.board && Boolean(formik.errors.board)}
              helperText={formik.touched.board ? formik.errors.board : undefined}
            />
            <BoardDateFields formik={formik} yearStart={yearStart} yearEnd={yearEnd} />
          </Stack>
        </AcademicFormSection>
      </DialogScrollContent>
      <DialogActions>
        <Button
          variant="outlined"
          size="small"
          onClick={requestClose}
          disabled={saving}
          startIcon={<AcademicFormActionIcon action="cancel" />}
        >
          Cancel
        </Button>
        <LoadingButton
          loading={saving}
          variant="contained"
          size="small"
          type="submit"
          startIcon={<AcademicFormActionIcon action="submit" />}
          onClick={() => formik.submitForm()}
        >
          Submit
        </LoadingButton>
      </DialogActions>
    </>
  );
};
