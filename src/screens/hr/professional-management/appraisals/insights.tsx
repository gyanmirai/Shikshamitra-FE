import type { IColumn } from 'src/components/customizabaleTable/types';
import type { Breakdown, AppraisalYearReport } from 'src/redux/hr/appraisal-insights-api';

import { useState } from 'react';
import CustomizableTable from 'src/components/customizabaleTable';
import { useAppraisalInsightsQuery } from 'src/redux/hr/appraisal-insights-api';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Box,
  Alert,
  Stack,
  Button,
  Typography,
  DialogActions,
  LinearProgress,
} from '@mui/material';

import { downloadReport } from './report-csv';
import { useStaffSessionOwner } from '../../staff-self-service/use-staff-session-owner';

const reportTable = {
  variant: 'compact',
  isPagination: false,
  isShowedDense: false,
  wrapperProps: { sx: { flex: '0 0 auto' } },
  isSearch: false,
} as const;

const score = (value: unknown) => (typeof value === 'number' ? value.toFixed(2) : 'N/A');

function BreakdownTable({ title, rows }: { title: string; rows?: Breakdown[] }) {
  if (rows && !rows.length) return null;
  return (
    <CustomizableTable
      {...reportTable}
      showExport={false}
      tableId={`hr-appraisal-${title.toLowerCase().replace(' ', '-')}`}
      tableTitle={title}
      noDataText="No appraisals match this selection."
      isLoading={!rows}
      data={(rows ?? []).map((row) => ({ ...row, pending: row.total - row.completed }))}
      columns={[
        { id: 'name', label: title, rowHeader: true },
        { id: 'total', label: 'Total', filterType: 'number', align: 'right' },
        { id: 'completed', label: 'Completed', filterType: 'number', align: 'right' },
        { id: 'pending', label: 'Pending', filterType: 'number', align: 'right' },
        {
          id: 'overdue',
          label: 'Overdue',
          filterType: 'number',
          align: 'right',
          render: (value: number) =>
            value ? (
              <Box component="span" sx={{ color: 'warning.dark' }}>
                {value}
              </Box>
            ) : (
              0
            ),
        },
        { id: 'disputed', label: 'Disputed', filterType: 'number', align: 'right' },
        { id: 'average', label: 'Mean / 5', filterType: 'number', align: 'right', render: score },
      ]}
    />
  );
}

function Report({ years }: { years: AppraisalYearReport[] }) {
  const current = years[0];
  const names = new Map<string, string>();
  const scores = years.map(
    (year) =>
      new Map(
        year.competencies.map((row) => {
          const key = row.name.toUpperCase();
          if (!names.has(key)) names.set(key, row.name);
          return [key, row.average];
        })
      )
  );
  const { summary } = current;
  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h6">{current.year}</Typography>
        <Typography variant="body2" color="text.secondary">
          {summary.total
            ? `${summary.completed} of ${summary.total} reviews completed`
            : 'No reviews in your management scope for this year.'}
        </Typography>
        {!!summary.total && (
          <LinearProgress
            sx={{ mt: 1 }}
            variant="determinate"
            value={(summary.completed * 100) / summary.total}
          />
        )}
      </Box>
      <BreakdownTable title="Academic year" rows={years.map((item) => item.summary)} />
      <BreakdownTable title="Department" rows={current.departments} />
      <BreakdownTable title="Cycle" rows={current.cycles} />
      <Typography variant="caption" color="text.secondary">
        Completed reviews are acknowledged or resolved. Scores use final ratings only. Overdue
        reviews are pending after the cycle end date.
      </Typography>
      <Typography variant="subtitle1">Professional development</Typography>
      <CustomizableTable
        {...reportTable}
        showExport={false}
        tableId="hr-appraisal-development"
        tableTitle="Yearly development"
        noDataText="No development records for this year."
        data={years.map(({ year, completedPlans, plans, verifiedCpdMinutes }) => ({
          year,
          completedPlans,
          plans,
          hours: verifiedCpdMinutes == null ? null : Number((verifiedCpdMinutes / 60).toFixed(1)),
        }))}
        columns={[
          { id: 'year', label: 'Academic year', rowHeader: true },
          {
            id: 'completedPlans',
            label: 'Plans completed',
            filterType: 'number',
            align: 'right',
            render: (value, row) => `${value} of ${row.plans}`,
          },
          ...(current.verifiedCpdMinutes == null
            ? []
            : [
                {
                  id: 'hours',
                  label: 'Verified school CPD hours',
                  filterType: 'number',
                  align: 'right',
                  render: (value: unknown) =>
                    typeof value === 'number' ? value.toFixed(1) : 'N/A',
                } satisfies IColumn,
              ]),
        ]}
      />
      {names.size > 0 && (
        <>
          <Typography variant="subtitle1">Competency scores by year</Typography>
          <Typography variant="caption" color="text.secondary">
            Means out of 5 for criteria with matching names. Check the guidance and weights before
            comparing different rubrics.
          </Typography>
          <CustomizableTable
            {...reportTable}
            showExport={false}
            tableId="hr-appraisal-competencies"
            tableTitle="Competency scores"
            noDataText="No competency scores recorded."
            data={Array.from(names, ([key, name]) => ({
              name,
              ...Object.fromEntries(scores.map((year, i) => [`score${i}`, year.get(key) ?? null])),
            }))}
            columns={[
              { id: 'name', label: 'Criterion', rowHeader: true },
              ...years.map((year, i): IColumn => ({
                id: `score${i}`,
                label: year.year,
                align: 'right',
                filterType: 'number',
                render: score,
              })),
            ]}
          />
        </>
      )}
    </Stack>
  );
}

function ReportDialog({
  owner,
  academicYearId,
  close,
}: {
  owner: string;
  academicYearId: string;
  close: () => void;
}) {
  const query = useAppraisalInsightsQuery(
    { owner, academicYearId },
    { refetchOnMountOrArgChange: true }
  );
  const years = query.isError || query.isFetching ? undefined : query.currentData;
  return (
    <CustomDialog
      open
      fullWidth
      maxWidth="md"
      title="Appraisal report"
      hasForm={false}
      guardUnsavedChanges={false}
      handleClose={close}
    >
      <DialogScrollContent>
        {query.isError ? (
          <Alert severity="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
            Could not load the report. Check your access.
          </Alert>
        ) : years?.length ? (
          <Report years={years} />
        ) : years ? (
          <Alert severity="info">No appraisal data is available for this year.</Alert>
        ) : (
          <BreakdownTable title="Academic year" />
        )}
      </DialogScrollContent>
      <DialogActions>
        <Button onClick={close}>Close</Button>
        <Button
          variant="contained"
          disabled={!years?.length}
          onClick={() => years && downloadReport(years)}
        >
          Download CSV
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}

export function AppraisalInsights({ academicYearId }: { academicYearId: string }) {
  const [open, setOpen] = useState(false);
  const owner = useStaffSessionOwner();
  return (
    <>
      <Button
        variant="outlined"
        size="small"
        sx={{ alignSelf: 'flex-start' }}
        onClick={() => setOpen(true)}
      >
        Reports
      </Button>
      {owner && open && (
        <ReportDialog
          key={owner + academicYearId}
          owner={owner}
          academicYearId={academicYearId}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}
