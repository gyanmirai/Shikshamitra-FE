'use client';

import { GlobalIcons } from 'src/utils/icons';
import { Scrollbar } from 'src/components/scrollbar';
import { Alert, Stack, Button, Skeleton } from '@mui/material';
import { usePathname, useSearchParams } from 'next/navigation';
import { financePermissions } from 'src/constants/finance-menu';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { recordsQueryUrl } from 'src/screens/student/records/records-url-state';
import { useGetStudentFeeDetailsQuery } from 'src/redux/feeCollection/feeCollection';
import { useFinancePermissions } from 'src/screens/finance/hooks/useFinancePermissions';
import { StudentProfileSectionLayout } from 'src/components/studentProfile/student-profile-section-layout';

import { StudentFeePayments } from './student-fee-payments';
import { StudentFeeBreakdown } from './student-fee-breakdown';
import { StudentFinanceSummary } from './student-finance-summary';

import type { StudentTabsComponentType } from '.';

const views = [
  {
    value: 'summary',
    label: 'Fee Summary',
    icon: GlobalIcons.paymentSummary,
    help: 'Review the assigned fee structure and the remaining school fees and charges.',
  },
  {
    value: 'breakdown',
    label: 'Fee Breakdown',
    icon: GlobalIcons.admissionDetails,
    help: 'Review amounts by fee head, additional charges, late fees and concessions. Outstanding fees include upcoming and overdue installments.',
  },
  {
    value: 'payments',
    label: 'Payments & Receipts',
    icon: GlobalIcons.receiptIcon,
    help: 'Review recorded payments and linked saved receipts. Reversed transactions remain in the history.',
  },
] as const;

type FinanceSection = (typeof views)[number]['value'];

export default function Finance({ student }: StudentTabsComponentType) {
  const params = useSearchParams();
  const pathname = usePathname();
  const access = useFinancePermissions(financePermissions.fees.collections);
  const current = views.find((view) => view.value === params.get('financeSection')) ?? views[0];
  const context = { studentId: student.studentId, academicYearId: student.academicYearId ?? '' };
  const canRead = access.canView && student.recordsAccess === 'Full';
  const hasContext = Boolean(context.studentId && context.academicYearId);
  const query = useGetStudentFeeDetailsQuery(context, {
    skip: !canRead || !hasContext,
    refetchOnMountOrArgChange: true,
  });
  const status = query.error && 'status' in query.error ? query.error.status : undefined;
  const errorCode = query.error && parseApiProblemDetail(query.error).errorCode;
  const denied = status === 401 || status === 403 || errorCode === 'UserScope:AccessDenied';
  const data = query.currentData;
  const details =
    canRead && !query.isError && !query.isFetching && data?.student?.id === context.studentId
      ? data
      : undefined;
  const loading = !access.isReady || (!details && query.isFetching);
  const href = (section: FinanceSection) =>
    recordsQueryUrl(pathname, params.toString(), {
      view: 'finance',
      tab: undefined,
      financeSection: section,
    });

  const renderContent = () => {
    if (current.value === 'summary' && canRead && hasContext && !denied && (details || loading))
      return (
        <Scrollbar>
          <StudentFinanceSummary context={context} details={details} />
        </Scrollbar>
      );
    if (loading)
      return (
        <Stack
          role="status"
          aria-label="Loading fee details"
          spacing={2}
          sx={{ flex: 1, minHeight: 0 }}
        >
          <Skeleton width={240} />
          <Skeleton variant="rounded" sx={{ height: { xs: 190, lg: 1 }, flex: { lg: 1 } }} />
        </Stack>
      );
    if (!canRead || denied)
      return <Alert severity="info">You don’t have access to this student’s fee details.</Alert>;
    if (!hasContext)
      return <Alert severity="info">Select an academic year to see fee details.</Alert>;
    if (!details)
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={query.refetch}>
              Retry
            </Button>
          }
        >
          Fee details could not be loaded. Please try again.
        </Alert>
      );
    if (current.value === 'breakdown') return <StudentFeeBreakdown {...details} />;
    return <StudentFeePayments payments={details.payments} />;
  };

  return (
    <StudentProfileSectionLayout
      idPrefix="student-finance"
      label="Finance sections"
      tabs={views}
      current={current.value}
      href={href}
    >
      <FormSectionCard
        key={`${context.studentId}:${context.academicYearId}:${current.value}`}
        title={current.label}
        icon={current.icon}
        descriptionTooltip={current.help}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minWidth: 0,
          minHeight: { xs: 280, lg: 0 },
        }}
        contentSx={{ flex: 1, minHeight: 0 }}
      >
        {renderContent()}
      </FormSectionCard>
    </StudentProfileSectionLayout>
  );
}
