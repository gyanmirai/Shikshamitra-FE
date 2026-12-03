'use client';

import { usePathname } from 'next/navigation';
import { Box, Paper, Skeleton, Stack, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { ApplicationWorkspaceSkeleton } from 'src/screens/student/admissions/application-detail/application-workspace-skeleton';
import OnboardingConfigurationSkeleton from 'src/screens/student/onboarding/onboarding-configuration-skeleton';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';

function PageHeading({ width = 280 }: { width?: number }) {
  return <Stack spacing={0.5} sx={{ mb: 1 }}><Skeleton variant="text" width={width} height={32} /><Skeleton variant="text" width="min(100%, 440px)" height={24} /></Stack>;
}

function TablePageSkeleton({ columns = 6, rows = 8, filters = true }: { columns?: number; rows?: number; filters?: boolean }) {
  return (
    <Stack spacing={1} role="status" aria-label="Loading Student screen" aria-busy sx={{ minWidth: 0, ...skeletonReducedMotionSx }}>
      <PageHeading />
      {filters && <Paper variant="outlined" sx={{ p: 1 }}><Stack direction="row" spacing={1}><Skeleton variant="rounded" width={300} height={36} /><Skeleton variant="rounded" width={110} height={36} /><Skeleton variant="rounded" width={90} height={36} /></Stack></Paper>}
      <Paper variant="outlined" sx={{ overflow: 'hidden', flex: 1 }}>
        <Table size="small" aria-label="Student screen loading table">
          <TableHead><TableRow>{Array.from({ length: columns }, (_, index) => <TableCell key={index}><Skeleton width={`${55 + (index % 3) * 12}%`} /></TableCell>)}</TableRow></TableHead>
          <TableBody>{Array.from({ length: rows }, (_, row) => <TableRow key={row}>{Array.from({ length: columns }, (_, column) => <TableCell key={column}><Skeleton width={`${60 + ((row + column) % 3) * 12}%`} /></TableCell>)}</TableRow>)}</TableBody>
        </Table>
      </Paper>
    </Stack>
  );
}

function ReportPageSkeleton() {
  return (
    <Stack spacing={1} role="status" aria-label="Loading Student Reports" aria-busy sx={{ minWidth: 0, ...skeletonReducedMotionSx }}>
      <Skeleton variant="rounded" width={280} height={40} />
      <Skeleton variant="rounded" width={440} height={40} />
      <Paper variant="outlined" sx={{ p: 2, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 2 }}>
        {Array.from({ length: 24 }, (_, index) => <Skeleton key={index} variant="rounded" height={18} sx={{ width: '100%' }} />)}
      </Paper>
    </Stack>
  );
}

function DashboardSkeleton() {
  return (
    <Stack spacing={2} role="status" aria-label="Loading Student dashboard" aria-busy sx={{ minWidth: 0, ...skeletonReducedMotionSx }}>
      <PageHeading />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' }, gap: 2 }}>
        {Array.from({ length: 4 }, (_, index) => <Paper key={index} variant="outlined" sx={{ p: 2 }}><Skeleton variant="text" width="55%" /><Skeleton variant="text" width="35%" height={38} /></Paper>)}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr' }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2 }}><Skeleton variant="text" width={180} height={28} /><Skeleton variant="rounded" height={240} /></Paper>
        <Paper variant="outlined" sx={{ p: 2 }}><Skeleton variant="text" width={150} height={28} />{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} height={38} />)}</Paper>
      </Box>
    </Stack>
  );
}

function FormPageSkeleton() {
  return (
    <Stack spacing={2} role="status" aria-label="Loading Student form" aria-busy sx={{ minWidth: 0, ...skeletonReducedMotionSx }}>
      <PageHeading />
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Skeleton variant="text" width={180} height={28} sx={{ mb: 1 }} />
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
          {Array.from({ length: 8 }, (_, index) => <Skeleton key={index} variant="rounded" height={48} />)}
        </Box>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }}><Skeleton variant="text" width={150} height={28} /><Skeleton variant="rounded" height={120} /></Paper>
    </Stack>
  );
}

export default function Loading() {
  const pathname = usePathname() ?? '/student';
  const path = pathname.replace(/\/$/, '');

  if (path === '/student/reports' || path === '/student/records/reports') return <ReportPageSkeleton />;
  if (path === '/student/profile' || path === '/student/records/directory') return <TablePageSkeleton columns={6} rows={10} filters />;
  if (path === '/student/dashboard' || path === '/student/overview') return <DashboardSkeleton />;
  if (path === '/student/onboarding' || path === '/student/onboarding/setup') {
    return <OnboardingConfigurationSkeleton settings={false} embedded={false} />;
  }
  if (path === '/student/onboarding/settings' || path.startsWith('/student/onboarding/settings/')) {
    return <OnboardingConfigurationSkeleton settings embedded={false} />;
  }
  if (path.startsWith('/student/admissions/applications/') || path.startsWith('/student/admissions/pipeline/applications/')) {
    return <ApplicationWorkspaceSkeleton layout="cards" label="Loading Admission Workspace" />;
  }
  if (path.startsWith('/student/admissions/inquiries/') || path.startsWith('/student/admissions/applicants/')) return <ApplicationWorkspaceSkeleton layout="form" label="Loading Admission Details" />;
  if (path.includes('/settings/') || path.endsWith('/setting') || path.endsWith('/settings')) return <FormPageSkeleton />;
  if (path.startsWith('/student/admissions')) return <TablePageSkeleton columns={5} rows={7} filters />;
  if (path.startsWith('/student/attendance/take-attendance')) return <TablePageSkeleton columns={7} rows={8} filters />;
  if (path.startsWith('/student/attendance/')) return <TablePageSkeleton columns={5} rows={7} filters />;
  if (path.startsWith('/student/records/birthdays') || path.startsWith('/student/records/houses')) return <TablePageSkeleton columns={5} rows={8} filters />;
  if (path.startsWith('/student/records/')) return <TablePageSkeleton columns={6} rows={7} filters />;
  if (path === '/student/certificates' || path === '/student/student-i-card' || path === '/student/student-sibling') return <TablePageSkeleton columns={5} rows={8} filters />;
  if (path.startsWith('/student/upload-')) return <FormPageSkeleton />;

  return <TablePageSkeleton columns={4} rows={6} filters={false} />;
}
