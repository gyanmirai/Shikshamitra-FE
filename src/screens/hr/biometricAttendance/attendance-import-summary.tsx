import type { AttendanceImportDetail } from 'src/redux/hr/attendanceImportApi';

import dayjs from 'dayjs';
import { varAlpha } from 'src/theme/styles';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import {
  Box,
  Grid,
  Paper,
  Stack,
  Collapse,
  Skeleton,
  Typography,
  CardContent,
} from '@mui/material';
import { InfoItem } from 'src/screens/academic/homework-assignment-management/homeworkCreation/component/viewHomeworkDetails';
import {
  Person,
  Numbers,
  FilePresent,
  ErrorOutline,
  CalendarMonth,
  CheckCircleOutline,
} from '@mui/icons-material';

export const ImportDetailSkeleton = () => (
  <Box>
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 2,
        mb: 2,
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          p: 1.5,
          borderBottom: '1px dashed',
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Box>
          <Skeleton variant="text" width={140} height={28} />
          <Skeleton variant="text" width={220} height={20} />
        </Box>
      </Box>

      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        <Grid container spacing={3}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Grid key={i} size={{ xs: 12, sm: 6, md: 3 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Skeleton variant="circular" width={40} height={40} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width="60%" height={16} />
                  <Skeleton variant="text" width="80%" height={22} />
                </Box>
              </Stack>
            </Grid>
          ))}
        </Grid>
      </CardContent>
    </Paper>

    <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
      <Skeleton variant="text" width={140} height={28} />
      <Skeleton variant="rounded" width={90} height={32} />
    </Stack>

    <Stack direction="row" spacing={2} mb={1}>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} variant="text" width={80} height={18} />
      ))}
    </Stack>

    <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gap: 1,
          px: 2,
          py: 1.2,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.neutral',
        }}
      >
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} variant="text" width="70%" height={18} />
        ))}
      </Box>
      {Array.from({ length: 6 }).map((_row, i) => (
        <Box
          key={i}
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: 1,
            px: 2,
            py: 1.2,
            borderBottom: '1px solid',
            borderColor: 'divider',
            '&:last-child': { borderBottom: 'none' },
          }}
        >
          {Array.from({ length: 7 }).map((_col, j) => (
            <Skeleton key={j} variant="text" width={j === 0 ? '90%' : '60%'} height={20} />
          ))}
        </Box>
      ))}
    </Paper>
  </Box>
);

export function AttendanceImportSummary({ detail }: { detail: AttendanceImportDetail }) {
  const summaryOpen = useBoolean(false);
  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 2,
        boxShadow: (theme) =>
          `0 0 2px 0 ${varAlpha(theme.palette.grey['500Channel'], 0.2)}, 0 12px 24px -4px ${varAlpha(theme.palette.grey['500Channel'], 0.12)}`,
        mb: 2,
      }}
    >
      <Box
        component="button"
        type="button"
        aria-expanded={summaryOpen.value}
        aria-label="Import summary"
        onClick={summaryOpen.onToggle}
        sx={{
          width: '100%',
          border: 0,
          textAlign: 'left',
          font: 'inherit',
          '&:focus-visible': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: -2,
          },
          p: 1.5,
          borderBottom: summaryOpen.value ? '1px dashed' : 'none',
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          bgcolor: (theme) => varAlpha(theme.palette.primary.mainChannel, 0.02),
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
            Import Summary
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Details of this attendance import
          </Typography>
        </Box>
        <Box component="span" sx={{ display: 'flex' }}>
          <Iconify
            icon={summaryOpen.value ? 'eva:chevron-up-fill' : 'eva:chevron-down-fill'}
            width={20}
          />
        </Box>
      </Box>

      <Collapse in={summaryOpen.value} unmountOnExit>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoItem
                icon={<CalendarMonth />}
                label="Imported At"
                value={dayjs(detail.importedAt).format('DD MMM YYYY, hh:mm A')}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoItem
                icon={<Person />}
                label="Imported By"
                value={detail.importedByName}
                iconColor="warning.main"
                iconBgColor={(theme) => varAlpha(theme.palette.warning.mainChannel, 0.08)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoItem
                icon={<CalendarMonth />}
                label="Payroll Month"
                value={detail.payrollMonth ? dayjs(detail.payrollMonth).format('MMM YYYY') : '—'}
                iconColor="info.main"
                iconBgColor={(theme) => varAlpha(theme.palette.info.mainChannel, 0.08)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoItem
                icon={<Numbers />}
                label="Total Rows"
                value={String(detail.totalRows)}
                iconColor="text.secondary"
                iconBgColor={(theme) => varAlpha(theme.palette.grey['500Channel'], 0.08)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoItem
                icon={<CheckCircleOutline />}
                label="Valid Rows"
                value={String(detail.validRows)}
                iconColor="success.main"
                iconBgColor={(theme) => varAlpha(theme.palette.success.mainChannel, 0.08)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoItem
                icon={<ErrorOutline />}
                label="Invalid Rows"
                value={String(detail.invalidRows)}
                iconColor="error.main"
                iconBgColor={(theme) => varAlpha(theme.palette.error.mainChannel, 0.08)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoItem
                icon={<FilePresent />}
                label="Created"
                value={String(detail.createdCount)}
                iconColor="primary.main"
                iconBgColor={(theme) => varAlpha(theme.palette.primary.mainChannel, 0.08)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoItem
                icon={<FilePresent />}
                label="Replaced"
                value={String(detail.replacedCount)}
                iconColor="secondary.main"
                iconBgColor={(theme) => varAlpha(theme.palette.secondary.mainChannel, 0.08)}
              />
            </Grid>
          </Grid>
        </CardContent>
      </Collapse>
    </Paper>
  );
}
