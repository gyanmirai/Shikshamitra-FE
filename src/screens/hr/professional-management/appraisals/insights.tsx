import type { Breakdown, AppraisalYearReport } from 'src/redux/hr/appraisal-insights-api';

import { useState } from 'react';
import { useAppraisalInsightsQuery } from 'src/redux/hr/appraisal-insights-api';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Box,
  Alert,
  Stack,
  Table,
  Button,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  DialogActions,
  LinearProgress,
  TableContainer,
} from '@mui/material';

import { downloadReport } from './report-csv';
import { useStaffSessionOwner } from '../../staff-self-service/use-staff-session-owner';

function BreakdownTable({ title, rows }: { title: string; rows: Breakdown[] }) {
  if (!rows.length) return null;
  return (
    <TableContainer>
      <Table size="small" aria-label={title}>
        <TableHead>
          <TableRow>
            {[title, 'Total', 'Completed', 'Pending', 'Overdue', 'Disputed', 'Mean / 5'].map(
              (label, i) => (
                <TableCell align={i ? 'right' : 'left'} key={label}>
                  {label}
                </TableCell>
              )
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow key={i}>
              <TableCell component="th" scope="row" sx={{ overflowWrap: 'anywhere' }}>
                {row.name}
              </TableCell>
              {[
                row.total,
                row.completed,
                row.total - row.completed,
                row.overdue,
                row.disputed,
                row.average?.toFixed(2) ?? 'N/A',
              ].map((value, index) => (
                <TableCell
                  align="right"
                  key={index}
                  sx={{ color: index === 3 && row.overdue ? 'warning.dark' : 'text.primary' }}
                >
                  {value}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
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
  const {summary} = current;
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
      <TableContainer>
        <Table size="small" aria-label="Yearly development">
          <TableHead>
            <TableRow>
              <TableCell>Academic year</TableCell>
              <TableCell align="right">Plans completed</TableCell>
              {current.verifiedCpdMinutes != null && (
                <TableCell align="right">Verified school CPD hours</TableCell>
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {years.map((year, i) => (
              <TableRow key={i}>
                <TableCell>{year.year}</TableCell>
                <TableCell align="right">
                  {year.completedPlans} of {year.plans}
                </TableCell>
                {year.verifiedCpdMinutes != null && (
                  <TableCell align="right">{(year.verifiedCpdMinutes / 60).toFixed(1)}</TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {names.size > 0 && (
        <>
          <Typography variant="subtitle1">Competency scores by year</Typography>
          <Typography variant="caption" color="text.secondary">
            Means out of 5 for criteria with matching names. Check the guidance and weights before
            comparing different rubrics.
          </Typography>
          <TableContainer>
            <Table size="small" aria-label="Competency scores">
              <TableHead>
                <TableRow>
                  <TableCell>Criterion</TableCell>
                  {years.map((year, i) => (
                    <TableCell align="right" key={i}>
                      {year.year}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {Array.from(names, ([key, name]) => (
                  <TableRow key={key}>
                    <TableCell sx={{ overflowWrap: 'anywhere' }}>{name}</TableCell>
                    {scores.map((year, i) => (
                      <TableCell align="right" key={i}>
                        {year.get(key)?.toFixed(2) ?? 'N/A'}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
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
        ) : (
          <LinearProgress aria-label="Loading appraisal report" />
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
