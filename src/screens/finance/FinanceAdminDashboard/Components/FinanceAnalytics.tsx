import type {
  FinanceDashboardWork,
  FinanceDashboardActivity,
  FinanceDashboardBalances,
  FinanceDashboardScope,
  FinanceDashboardAcademicClass,
} from 'src/redux/finance/financeDashboardApi';
import type { GrantedPermission } from 'src/utils/permissions';
import type {
  FinanceReportOption,
  FinanceReportExport,
  FinanceReportOptions,
} from 'src/redux/finance/reports/financeReportsApi';
import type { FinanceAuditEvent } from 'src/redux/finance/audit/financeAuditApi';
import type { ReactNode } from 'react';

import dayjs from 'dayjs';
import Link from 'next/link';
import { useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { Box, Grid, Stack, Button, Tab, Paper, Typography, ButtonGroup } from '@mui/material';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Chart, useChart } from 'src/components/chart';
import { EmptyContent } from 'src/components/empty-content';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import { PaymentMethodLabels } from 'src/enums/finance-payment-method';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import type { IFeeStructure } from '../../settings/FeeStructure/type';
import type { Metric } from '../../FinanceRoleDashboard/FinanceRoleMetrics';
import type { FinanceSetupSummary } from './FinanceOverview';
import type { FinanceAnalyticsSection } from '../finance-phase2-model';

import { formatDashboardMoney } from '../finance-dashboard-format';
import {
  academicFinanceGroups,
  availableFinanceAnalyticsSections,
  percentOf,
} from '../finance-phase2-model';
import { collectionsViewPermission } from '../finance-dashboard-links';
import {
  incomeViewPermission,
  expenseViewPermission,
  structureAssignmentViewPermission,
} from '../finance-dashboard-routing';
import { MetricGrid } from '../../FinanceRoleDashboard/FinanceRoleMetrics';
import { FinanceReportBuilder } from '../../FinanceReports/Components/FinanceReportBuilder';
import { phaseOneReports } from '../../FinanceReports/finance-report-catalog';
import { FinanceAssignmentCoverage } from './FinanceAssignmentCoverage';
import { FinanceStructureMappingDialog } from './FinanceStructureMappingDialog';

type ChartSeries = { name: string; data: (number | null)[] };

function FinanceChartPanel({
  title,
  icon,
  description,
  categories,
  series,
  money = true,
  tableMode = false,
  chartType = 'bar',
  stacked = false,
  horizontal = false,
  controls,
  tableSeries,
  correctionColors = false,
}: {
  title: string;
  icon: string;
  description: string;
  categories: string[];
  series: ChartSeries[];
  money?: boolean;
  tableMode?: boolean;
  chartType?: 'bar' | 'line' | 'donut';
  stacked?: boolean;
  horizontal?: boolean;
  controls?: ReactNode;
  tableSeries?: ChartSeries[];
  correctionColors?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const theme = useTheme();
  const format = money ? formatDashboardMoney : fNumber;
  const colors = correctionColors
    ? [theme.palette.info.light, theme.palette.warning.light]
    : [
        theme.palette.primary.main,
        theme.palette.warning.main,
        theme.palette.info.main,
        theme.palette.success.main,
        theme.palette.secondary.main,
      ];
  const options = useChart({
    colors,
    chart: { toolbar: { show: false }, zoom: { enabled: false }, stacked },
    labels: categories,
    plotOptions: { bar: { horizontal, columnWidth: '48%' } },
    xaxis: { categories, tickAmount: categories.length > 7 ? 6 : undefined },
    yaxis: horizontal
      ? {}
      : { labels: { formatter: format }, title: { text: money ? 'Amount (INR)' : 'Requests' } },
    dataLabels: { enabled: false },
    tooltip: { y: { formatter: format } },
    legend: { show: chartType !== 'donut' && series.length > 1 },
  });
  const rows = categories.map((category, index) => ({
    id: String(index),
    category,
    ...Object.fromEntries(
      (tableSeries ?? series).map((item, seriesIndex) => [`series${seriesIndex}`, item.data[index]])
    ),
  }));
  const hasData =
    rows.length > 0 && series.some((item) => item.data.some((value) => value != null));
  const table = (
    <CustomizableTable
      tableId={`finance-analytics-${title.toLowerCase().replace(/\W+/g, '-')}`}
      tableTitle={title}
      variant="embedded"
      columns={[
        { id: 'category', label: 'Category', minWidth: 160, rowHeader: true },
        ...(tableSeries ?? series).map((item, index) => ({
          id: `series${index}`,
          label: item.name,
          align: 'right' as const,
          minWidth: 120,
          render: (value: number | null) => (value == null ? '—' : format(value)),
        })),
      ]}
      data={rows}
      showExport={false}
      searchableFields={['category']}
      wrapperProps={{ sx: { minWidth: 0, boxShadow: 'none' } }}
    />
  );

  return (
    <FormSectionCard
      title={title}
      icon={icon}
      descriptionTooltip={description}
      action={
        <Button
          size="small"
          color="inherit"
          onClick={() => setOpen(true)}
          disabled={!hasData || tableMode}
        >
          View data
        </Button>
      }
      sx={{ height: 1, minWidth: 0 }}
    >
      {controls}
      {hasData ? (
        tableMode ? (
          table
        ) : (
          <Chart
            type={chartType}
            series={chartType === 'donut' ? series[0].data.map((value) => value ?? 0) : series}
            options={options}
            height={260}
          />
        )
      ) : (
        <EmptyContent title="No data for the selected context" sx={{ py: 4 }} />
      )}
      {hasData && !tableMode && chartType === 'donut' && (
        <Stack spacing={0.75}>
          {categories.map((label, index) => (
            <Stack
              key={label}
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              gap={1}
            >
              <Stack direction="row" alignItems="center" gap={0.75}>
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: 0.5,
                    bgcolor: colors[index % colors.length],
                  }}
                />
                <Typography variant="caption">{label}</Typography>
              </Stack>
              <Typography variant="subtitle2">
                {series[0].data[index] == null ? '—' : format(series[0].data[index]!)}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}
      {open && (
        <CustomDialog
          open
          handleClose={() => setOpen(false)}
          title={title}
          titleIcon={<Iconify icon={icon} width={24} />}
          titleInfo={description}
          maxWidth="md"
          hasForm={false}
          guardUnsavedChanges={false}
        >
          <DialogScrollContent scrollBarProps={{ ariaLabel: `${title} data` }}>
            {table}
          </DialogScrollContent>
        </CustomDialog>
      )}
    </FormSectionCard>
  );
}

type FinanceAnalyticsProps = {
  activity?: FinanceDashboardActivity;
  annualActivity?: FinanceDashboardActivity;
  balances?: FinanceDashboardBalances | null;
  previousBalances?: FinanceDashboardBalances | null;
  work?: FinanceDashboardWork[];
  overviewWork?: FinanceDashboardWork[];
  section: FinanceAnalyticsSection;
  onSectionChange: (section: FinanceAnalyticsSection) => void;
  scope: FinanceDashboardScope;
  permissions: GrantedPermission[] | undefined;
  setup: FinanceSetupSummary;
  structures: IFeeStructure[];
  reports: FinanceReportOption[];
  reportOptions?: FinanceReportOptions;
  onReportQueued: () => void;
  academicYearId: string;
  scopeKey: string;
  academicClasses: FinanceDashboardAcademicClass[];
  exports: FinanceReportExport[];
  audit: FinanceAuditEvent[];
  currentYearLabel: string;
  previousYearLabel?: string;
  yearFrom: string;
  yearTo: string;
  from: string;
  to: string;
};

type Panel = Omit<Parameters<typeof FinanceChartPanel>[0], 'tableMode'>;
const { fees } = financePermissions;

export function FinanceAnalytics({
  activity,
  annualActivity,
  balances,
  previousBalances,
  overviewWork,
  section,
  onSectionChange,
  scope,
  permissions,
  setup,
  structures,
  reports,
  reportOptions,
  onReportQueued,
  academicYearId,
  scopeKey,
  academicClasses,
  exports,
  audit,
  currentYearLabel,
  previousYearLabel,
  yearFrom,
  yearTo,
  from,
  to,
}: FinanceAnalyticsProps) {
  const [tableMode, setTableMode] = useState(false);
  const [measure, setMeasure] = useState<'assigned' | 'collected' | 'outstanding'>('collected');
  const [selectedReport, setSelectedReport] = useState<FinanceReportOption>();
  const [selectedStructure, setSelectedStructure] = useState<IFeeStructure>();
  const [correctionFilter, setCorrectionFilter] = useState('All');
  const can = (permission: string) => hasGrantedPermission(permissions, permission);
  const detail = balances?.details;
  const groups = academicFinanceGroups(balances, scope);
  const heads = detail?.feeHeads ?? [];
  const aging = balances?.overdueAging ?? [];
  const methods = activity?.paymentMethods ?? [];
  const months = Array.from(
    {
      length: Math.max(
        0,
        dayjs(yearTo).startOf('month').diff(dayjs(yearFrom).startOf('month'), 'month') + 1
      ),
    },
    (_, index) => dayjs(yearFrom).startOf('month').add(index, 'month').format('YYYY-MM')
  );
  const monthLabels = months.map((month) => dayjs(`${month}-01`).format('MMM YY'));
  const schedule = new Map(detail?.months?.map((row) => [row.name, row.assigned]));
  const receiptMonths = new Map<string, number>();
  annualActivity?.days.forEach((row) => {
    const key = row.date.slice(0, 7);
    receiptMonths.set(key, (receiptMonths.get(key) ?? 0) + row.amount);
  });
  const cumulative = (values: Map<string, number>, available: boolean) => {
    let total = 0;
    return months.map((month) => {
      total += values.get(month) ?? 0;
      return available ? total : null;
    });
  };
  const ledger = new Map(
    annualActivity?.accountMonths?.map((row) => [
      dayjs()
        .year(row.year)
        .month(row.month - 1)
        .format('YYYY-MM'),
      row,
    ])
  );
  const income = months.map((month) =>
    annualActivity?.confirmedIncome == null || !annualActivity.accountMonths
      ? null
      : (ledger.get(month)?.income ?? 0)
  );
  const expenses = months.map((month) =>
    annualActivity?.confirmedExpenses == null || !annualActivity.accountMonths
      ? null
      : (ledger.get(month)?.expenses ?? 0)
  );
  const incomeCategories = (activity?.accountCategories ?? []).filter((row) => row.income != null);
  const expenseCategories = (activity?.accountCategories ?? []).filter(
    (row) => row.expenses != null
  );
  const refund = overviewWork?.find((row) => row.kind === 'refundPayment');
  const corrections = [
    {
      label: 'Concession',
      applied: detail?.concessionsApplied,
      pending: detail?.pendingConcessions,
      permission: fees.concessionActions.view,
      href: financePaths.fees.concessions,
    },
    {
      label: 'Waiver',
      applied: detail?.waiversApplied,
      pending: detail?.pendingWaivers,
      permission: collectionsViewPermission,
      href: financePaths.fees.collections,
    },
    {
      label: 'Charge',
      applied: detail?.chargesPosted,
      pending: detail?.pendingCharges,
      permission: fees.chargeActions.view,
      href: financePaths.fees.charges,
    },
    {
      label: 'Adjustment',
      applied: detail?.adjustmentsApplied,
      pending: detail?.pendingAdjustments,
      permission: fees.adjustmentActions.view,
      href: financePaths.fees.adjustments,
    },
    {
      label: 'Refund',
      applied: activity?.paidRefunds,
      pending: refund?.amount,
      permission: fees.refundActions.view,
      href: financePaths.feeRefund,
    },
  ].filter((row) => can(row.permission));
  const years = [
    { label: currentYearLabel, balance: balances },
    ...(previousYearLabel ? [{ label: previousYearLabel, balance: previousBalances }] : []),
  ];
  const panels: Record<string, Panel> = {
    target: {
      title: 'Collections vs Target',
      icon: 'mdi:chart-line',
      description:
        'Cumulative confirmed receipts compared with net assigned fee installments scheduled through each month of this academic year.',
      categories: monthLabels,
      series: [
        {
          name: 'Confirmed collections',
          data: cumulative(
            receiptMonths,
            annualActivity?.confirmedFees != null && !annualActivity.collectionsUnavailable
          ),
        },
        { name: 'Scheduled demand', data: cumulative(schedule, !!detail?.months) },
      ],
    },
    recovery: {
      title: 'Academic Fee Recovery',
      icon: 'mdi:account-group-outline',
      description:
        'Applied principal and outstanding balance grouped by board, medium or class using the selected filters.',
      categories: groups.map((group) => group.name),
      series: [
        { name: 'Collected', data: groups.map((group) => group.collected) },
        { name: 'Outstanding', data: groups.map((group) => group.outstanding) },
      ],
      stacked: true,
      horizontal: true,
      tableSeries: [
        { name: 'Assigned', data: groups.map((group) => group.assigned) },
        { name: 'Collected', data: groups.map((group) => group.collected) },
        { name: 'Outstanding', data: groups.map((group) => group.outstanding) },
        { name: 'Overdue', data: groups.map((group) => group.overdue) },
      ],
    },
    heads: {
      title: 'Fee Category Contribution',
      icon: 'mdi:chart-donut',
      description: 'Net assigned, collected or outstanding fee principal by fee head.',
      categories: heads.map((row) => row.name),
      series: [
        {
          name:
            measure === 'assigned'
              ? 'Assigned demand'
              : measure === 'collected'
                ? 'Collected fees'
                : 'Outstanding fees',
          data: heads.map((row) => row[measure]),
        },
      ],
      horizontal: true,
      tableSeries: [
        { name: 'Assigned', data: heads.map((row) => row.assigned) },
        { name: 'Collected', data: heads.map((row) => row.collected) },
        { name: 'Outstanding', data: heads.map((row) => row.outstanding) },
      ],
      controls: !tableMode && (
        <CustomSelect
          name="categoryMeasure"
          label="Measure"
          size="small"
          options={[
            { value: 'assigned', label: 'Assigned demand' },
            { value: 'collected', label: 'Collected fees' },
            { value: 'outstanding', label: 'Outstanding fees' },
          ]}
          value={measure}
          onChange={(value) => setMeasure(value as typeof measure)}
        />
      ),
    },
    aging: {
      title: 'Overdue Aging',
      icon: 'mdi:calendar-clock-outline',
      description: 'Current unpaid overdue fees grouped by days overdue.',
      categories: aging.map((row) =>
        row.maximumDaysOverdue == null
          ? `${row.minimumDaysOverdue}+ days`
          : `${row.minimumDaysOverdue}–${row.maximumDaysOverdue} days`
      ),
      series: [{ name: 'Overdue fees', data: aging.map((row) => row.outstanding) }],
    },
    accounts: {
      title: 'Income & Expense Trend',
      icon: 'mdi:chart-box-outline',
      description:
        'Confirmed Accounts income and expenses by month of the authorized academic year.',
      categories: monthLabels,
      series: [
        { name: 'Income', data: income },
        { name: 'Expenses', data: expenses },
      ],
      tableSeries: [
        { name: 'Income', data: income },
        { name: 'Expenses', data: expenses },
        {
          name: 'Net movement',
          data: income.map((value, index) =>
            value == null || expenses[index] == null ? null : value - expenses[index]!
          ),
        },
      ],
    },
    channels: {
      title: 'Payment Channel Mix',
      icon: 'mdi:credit-card-outline',
      description:
        'Amounts received through each confirmed payment method during the selected period.',
      categories: methods.map((row) => PaymentMethodLabels[row.method]),
      series: [{ name: 'Payment amount', data: methods.map((row) => row.amount) }],
      chartType: 'donut',
    },
    corrections: {
      title: 'Financial Corrections',
      icon: 'mdi:cash-refund',
      description:
        'Recorded academic-year correction amounts and pending requests; paid refunds reflect the selected period.',
      categories: corrections.map((row) => row.label),
      series: [
        { name: 'Applied / posted / paid', data: corrections.map((row) => row.applied ?? null) },
        { name: 'Pending / review', data: corrections.map((row) => row.pending ?? null) },
      ],
      stacked: true,
      horizontal: true,
      correctionColors: true,
    },
    comparison: {
      title: 'Academic-Year Comparison',
      icon: 'mdi:chart-box-outline',
      description:
        'Authorized fee demand, applied principal and current unpaid balances for the current and preceding academic year.',
      categories: ['Assigned fees', 'Collections', 'Outstanding', 'Overdue'],
      series: years.map((row) => ({
        name: row.label,
        data: [
          row.balance?.details?.assigned ?? null,
          row.balance?.details?.collected ?? null,
          row.balance?.outstanding ?? null,
          row.balance?.overdue ?? null,
        ],
      })),
      horizontal: true,
    },
    monthly: {
      title: 'Monthly Fee Recovery',
      icon: 'mdi:chart-bar',
      description: 'Applied principal and outstanding fees grouped by installment due month.',
      categories: (detail?.months ?? []).map((row) => dayjs(`${row.name}-01`).format('MMM YY')),
      series: [
        { name: 'Collected', data: (detail?.months ?? []).map((row) => row.collected) },
        { name: 'Outstanding', data: (detail?.months ?? []).map((row) => row.outstanding) },
      ],
      stacked: true,
    },
    verification: {
      title: 'Payment Verification',
      icon: 'mdi:clipboard-check-outline',
      description:
        'Confirmed collections and provisional fee receipt amounts for the selected period.',
      categories: ['Confirmed', 'Awaiting verification'],
      series: [
        {
          name: 'Amount',
          data: [activity?.confirmedFees ?? null, activity?.pendingVerificationAmount ?? null],
        },
      ],
    },
    income: {
      title: 'Income Breakdown',
      icon: 'mdi:cash-plus',
      description: 'Confirmed income by recorded transaction category in the activity period.',
      categories: incomeCategories.map((row) => row.name),
      series: [{ name: 'Income', data: incomeCategories.map((row) => row.income) }],
      horizontal: true,
    },
    expenses: {
      title: 'Expense Breakdown',
      icon: 'mdi:cash-minus',
      description: 'Confirmed expenses by recorded transaction category in the activity period.',
      categories: expenseCategories.map((row) => row.name),
      series: [{ name: 'Expenses', data: expenseCategories.map((row) => row.expenses) }],
      horizontal: true,
    },
    net: {
      title: 'Net Movement',
      icon: 'mdi:finance',
      description: 'Confirmed income less confirmed expenses by month.',
      categories: monthLabels,
      series: [
        {
          name: 'Net movement',
          data: income.map((value, index) =>
            value == null || expenses[index] == null ? null : value - expenses[index]!
          ),
        },
      ],
      chartType: 'line',
    },
  };
  const feeAllowed = can(collectionsViewPermission);
  const incomeAllowed = can(incomeViewPermission);
  const expenseAllowed = can(expenseViewPermission);
  const assignmentAllowed = can(structureAssignmentViewPermission);
  const structureAllowed = can(fees.settings.feeStructureActions.view);
  const reportsAllowed = can(financePermissions.reports);
  const auditAllowed = can(financePermissions.auditTrail);
  const isVisible = (key: string) => {
    if (key === 'accounts') return incomeAllowed || expenseAllowed;
    if (key === 'income') return incomeAllowed;
    if (key === 'expenses') return expenseAllowed;
    if (key === 'net') return incomeAllowed && expenseAllowed;
    if (key === 'corrections') return corrections.length > 0;
    return feeAllowed;
  };
  const sections = availableFinanceAnalyticsSections(permissions);
  const selected = sections.some((item) => item.id === section)
    ? section
    : (sections[0]?.id ?? 'fees');
  const chartKeys: Partial<Record<FinanceAnalyticsSection, string[]>> = {
    fees: [
      'target',
      'recovery',
      'heads',
      'aging',
      'channels',
      'verification',
      'comparison',
      'monthly',
    ],
    accounts: ['income', 'expenses', 'accounts', 'net', 'corrections'],
  };
  const chartWidths: Record<string, number> = {
    target: 8,
    recovery: 4,
    heads: 7,
    aging: 5,
    accounts: 8,
    channels: 7,
    verification: 5,
    corrections: 12,
    comparison: 5,
    monthly: 7,
    net: 4,
  };
  const panelWidth = (key: string) => tableMode ? 12 : (chartWidths[key] ?? 6);
  const metrics: Metric[] = [
    ...(feeAllowed
      ? [
          {
            title: 'Collection Efficiency',
            amount: percentOf(detail?.collected, detail?.assigned),
            percent: true,
            icon: 'mdi:chart-box-outline',
            info: 'Applied fee principal divided by net assigned demand.',
          },
          {
            title: 'Outstanding Fees',
            amount: balances?.outstanding,
            icon: 'mdi:cash-clock',
            info: 'Current unpaid fees in the academic scope.',
          },
        ]
      : []),
    ...(incomeAllowed
      ? [
          {
            title: 'Accounts Income',
            amount: activity?.confirmedIncome,
            icon: 'mdi:cash-plus',
            info: 'Confirmed income in the activity period.',
          },
        ]
      : []),
    ...(expenseAllowed
      ? [
          {
            title: 'Accounts Expenses',
            amount: activity?.confirmedExpenses,
            icon: 'mdi:cash-minus',
            info: 'Confirmed expenses in the activity period.',
          },
        ]
      : []),
  ];
  const assignmentMetrics: Metric[] = [
    ...(assignmentAllowed
      ? [
          {
            title: 'Eligible Students',
            amount: setup.eligible,
            count: true,
            icon: 'mdi:account-group-outline',
            info: 'Students eligible for assignment in the selected academic scope.',
            href: financePaths.fees.structureAssign,
          },
          {
            title: 'Students Assigned',
            amount: setup.assigned,
            count: true,
            icon: 'mdi:clipboard-check-outline',
            info: 'Eligible students with an assigned fee structure.',
            href: financePaths.fees.structureAssign,
          },
          {
            title: 'Missing Assignments',
            amount: setup.missing,
            count: true,
            icon: 'mdi:clipboard-alert-outline',
            info: 'Eligible students without a fee structure.',
            href: `${financePaths.fees.structureAssign}?status=unassigned`,
          },
          {
            title: 'Structure Coverage',
            amount: percentOf(setup.assigned, setup.eligible),
            percent: true,
            icon: 'mdi:account-cog-outline',
            info: 'Percentage of eligible students assigned a fee structure.',
            href: financePaths.fees.structureAssign,
          },
        ]
      : []),
    ...(structureAllowed
      ? [
          {
            title: 'Fee Structures',
            amount: setup.structures,
            count: true,
            icon: 'mdi:receipt-text-outline',
            info: 'Authorized fee structure configurations for the academic year.',
            href: financePaths.fees.settings.feeStructure,
          },
        ]
      : []),
  ];
  if (!sections.length) return <EmptyContent title="No available finance analytics" />;
  return (
    <Stack spacing={1.5}>
      <Paper variant="outlined" sx={{ p: 1, borderRadius: 2 }}>
        <CustomTabs
          value={selected}
          onChange={(_event, value: FinanceAnalyticsSection) => onSectionChange(value)}
          guardUnsavedChanges={false}
          density="compact"
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          aria-label="Finance analytics sections"
          sx={{ '& .MuiTabs-indicator': { display: 'none' } }}
          slotProps={{
            flexContainer: { gap: 1 },
            tab: { gap: 0.75, minWidth: 'auto', borderRadius: 1, color: 'text.secondary' },
            selected: { color: 'text.primary', bgcolor: 'action.selected' },
          }}
        >
          {sections.map((item) => (
            <Tab
              key={item.id}
              id={`finance-analytics-tab-${item.id}`}
              aria-controls={`finance-analytics-panel-${item.id}`}
              value={item.id}
              label={item.title}
              iconPosition="start"
              icon={<Iconify icon={item.icon} width={18} aria-hidden />}
            />
          ))}
        </CustomTabs>
      </Paper>
      <Stack
        role="tabpanel"
        id={`finance-analytics-panel-${selected}`}
        aria-labelledby={`finance-analytics-tab-${selected}`}
        spacing={1.5}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          gap={1}
        >
          <Typography variant="h6">Finance Analytics</Typography>
          {chartKeys[selected]?.some(isVisible) && (
            <ButtonGroup size="small" color="inherit" aria-label="Analytics display">
              <Button
                variant={!tableMode ? 'contained' : 'outlined'}
                aria-pressed={!tableMode}
                onClick={() => setTableMode(false)}
                startIcon={<Iconify icon="mdi:chart-box-outline" width={18} />}
              >
                Chart view
              </Button>
              <Button
                variant={tableMode ? 'contained' : 'outlined'}
                aria-pressed={tableMode}
                onClick={() => setTableMode(true)}
                startIcon={<Iconify icon="mdi:table" width={18} />}
              >
                Table view
              </Button>
            </ButtonGroup>
          )}
        </Stack>
        {selected === 'fees' && feeAllowed && (
          <MetricGrid
            showDetailIcons={false}
            metrics={[
              ...metrics.filter((metric) => !metric.title.startsWith('Accounts')),
              {
                title: 'Confirmed Collections',
                amount: activity?.confirmedFees,
                icon: 'mdi:cash-multiple',
                info: 'Confirmed fee receipt amount in the activity period.',
                href: financePaths.fees.collections,
              },
              {
                title: 'Confirmed Receipts',
                amount: activity?.receiptCount,
                count: true,
                icon: 'mdi:receipt-text-outline',
                info: 'Confirmed receipt count within the activity period.',
              },
              {
                title: 'Pending Verification',
                amount: activity?.pendingVerificationAmount,
                icon: 'mdi:calendar-clock-outline',
                info: 'Amount on provisional receipts awaiting verification.',
              },
              {
                title: 'Payment Methods',
                amount: methods.length,
                count: true,
                icon: 'mdi:credit-card-outline',
                info: 'Distinct confirmed payment channels in the activity period.',
              },
            ]}
          />
        )}
        {selected === 'accounts' && (incomeAllowed || expenseAllowed) && (
          <MetricGrid
            showDetailIcons={false}
            metrics={[
              ...metrics.filter((metric) => metric.title.startsWith('Accounts')),
              ...(incomeAllowed && expenseAllowed
                ? [
                    {
                      title: 'Accounts Net Movement',
                      amount: activity?.netMovement,
                      icon: 'mdi:finance',
                      info: 'Confirmed income less confirmed expenses for the activity period.',
                    },
                  ]
                : []),
            ]}
          />
        )}
        {selected === 'accounts' && corrections.length > 0 && (
          <MetricGrid
            showDetailIcons={false}
            metrics={corrections.flatMap((row) => [
              {
                title: `${row.label} Applied / Paid`,
                amount: row.applied,
                icon: 'mdi:clipboard-check-outline',
                info: 'Recorded confirmed amount for this workflow.',
              },
              {
                title: `${row.label} Pending`,
                amount: row.pending,
                icon: 'mdi:clipboard-alert-outline',
                info: 'Recorded amount awaiting action.',
              },
            ])}
          />
        )}
        {selected === 'setup' && assignmentMetrics.length > 0 && (
          <FormSectionCard
            title="Fee Structure Assignment Coverage"
            icon="mdi:account-cog-outline"
            descriptionTooltip="Current eligible student assignment totals."
          >
            <MetricGrid metrics={assignmentMetrics} showDetailIcons={false} />
          </FormSectionCard>
        )}
        <Grid container spacing={1.5} alignItems="stretch">
          {(chartKeys[selected] ?? []).filter(isVisible).map((key) => (
            <Grid key={key} size={{ xs: 12, md: panelWidth(key) }}>
              <FinanceChartPanel {...panels[key]} tableMode={tableMode} />
            </Grid>
          ))}
          {selected === 'accounts' && corrections.length > 0 && (
            <Grid size={12}>
              <FormSectionCard
                title="Financial Event Register"
                icon="mdi:clipboard-text-clock-outline"
                descriptionTooltip="Recorded workflow amounts and the corresponding finance submodule registers."
              >
                <CustomSelect
                  name="correctionFilter"
                  label="Workflow"
                  size="small"
                  options={['All', ...corrections.map((row) => row.label)].map((value) => ({
                    value,
                    label: value,
                  }))}
                  value={correctionFilter}
                  onChange={(value) => setCorrectionFilter(String(value))}
                />
                <CustomizableTable
                  tableId="finance-dashboard-event-register"
                  tableTitle="Financial workflows"
                  variant="embedded"
                  columns={[
                    { id: 'label', label: 'Workflow', rowHeader: true },
                    {
                      id: 'applied',
                      label: 'Applied / posted / paid',
                      align: 'right',
                      render: (value: number | null) =>
                        value == null ? '—' : formatDashboardMoney(value),
                    },
                    {
                      id: 'pending',
                      label: 'Pending / review',
                      align: 'right',
                      render: (value: number | null) =>
                        value == null ? '—' : formatDashboardMoney(value),
                    },
                    {
                      id: 'href',
                      label: 'Details',
                      render: (value: string) => (
                        <Button component={Link} href={value} size="small" color="inherit">
                          Open register
                        </Button>
                      ),
                    },
                  ]}
                  data={corrections
                    .filter((row) => correctionFilter === 'All' || row.label === correctionFilter)
                    .map((row) => ({ ...row, id: row.label }))}
                  showExport={false}
                  searchableFields={['label']}
                />
              </FormSectionCard>
            </Grid>
          )}
          {selected === 'fees' && feeAllowed && can(`${fees.invoicesAndReceipts}.View`) && (
            <Grid size={12}>
              <FormSectionCard
                title="Receipt Register"
                icon="mdi:receipt-text-outline"
                descriptionTooltip="Open the receipt register to inspect individual records and their verification status."
                action={
                  <Button
                    component={Link}
                    href={financePaths.fees.invoicesAndReceipts}
                    size="small"
                    color="inherit"
                  >
                    Open receipts
                  </Button>
                }
              >
                <Stack direction="row" flexWrap="wrap" gap={1}>
                  {reports.some((report) => report.id === phaseOneReports[4]) && (
                    <Button
                      variant="outlined"
                      color="inherit"
                      onClick={() =>
                        setSelectedReport(
                          reports.find((report) => report.id === phaseOneReports[4])
                        )
                      }
                    >
                      Preview scoped receipt register
                    </Button>
                  )}
                  <Button
                    component={Link}
                    variant="outlined"
                    color="inherit"
                    href={financePaths.fees.invoicesAndReceipts}
                  >
                    Inspect receipts
                  </Button>
                </Stack>
              </FormSectionCard>
            </Grid>
          )}
          {selected === 'setup' && structureAllowed && (
            <Grid size={12}>
              <FormSectionCard
                title="Fee Structures & Policy Mapping"
                icon="mdi:clipboard-list-outline"
                descriptionTooltip="Policy configuration is attached to each fee structure."
                action={
                  <Button
                    component={Link}
                    href={financePaths.fees.settings.feeStructure}
                    size="small"
                    color="inherit"
                  >
                    Open structures
                  </Button>
                }
              >
                <CustomizableTable
                  tableId="finance-dashboard-structures"
                  tableTitle="Fee structures"
                  variant="embedded"
                  columns={[
                    { id: 'name', label: 'Fee structure', rowHeader: true },
                    { id: 'boardName', label: 'Board' },
                    { id: 'mediumName', label: 'Medium' },
                    { id: 'configuredClasses', label: 'Configured classes', align: 'right' },
                    {
                      id: 'id',
                      label: 'Linked policies',
                      render: (id: string) => (
                        <Button
                          size="small"
                          color="inherit"
                          onClick={() =>
                            setSelectedStructure(structures.find((row) => row.id === id))
                          }
                        >
                          Inspect
                        </Button>
                      ),
                    },
                  ]}
                  data={structures}
                  showExport={false}
                  searchableFields={['name']}
                />
              </FormSectionCard>
            </Grid>
          )}
          {selected === 'setup' && assignmentAllowed && academicClasses.length > 0 && (
            <Grid size={12}>
              <FinanceAssignmentCoverage
                classes={academicClasses}
                scope={scope}
                academicYearId={academicYearId}
                scopeKey={scopeKey}
              />
            </Grid>
          )}
          {selected === 'setup' && (assignmentAllowed || structureAllowed) && (
            <Grid size={12}>
              <FormSectionCard
                title="Finance Master Data"
                icon="mdi:clipboard-list-outline"
                descriptionTooltip="Inspect authorized fee configuration within the finance setup modules."
              >
                <Stack direction="row" flexWrap="wrap" gap={1}>
                  {[
                    {
                      label: 'Fee categories',
                      permission: fees.settings.feeCategoryActions.view,
                      href: financePaths.fees.settings.feeCategory,
                    },
                    {
                      label: 'Fee heads',
                      permission: `${fees.settings.feeHead}.View`,
                      href: financePaths.fees.settings.feeHead,
                    },
                    {
                      label: 'Payment terms',
                      permission: fees.settings.paymentTermActions.view,
                      href: financePaths.fees.settings.paymentTerms,
                    },
                    {
                      label: 'Concession types',
                      permission: fees.settings.concessionTypeActions.view,
                      href: financePaths.fees.settings.concessionType,
                    },
                    {
                      label: 'Charge categories',
                      permission: fees.settings.chargeCategoryActions.view,
                      href: financePaths.fees.settings.chargeCategory,
                    },
                  ]
                    .filter((item) => can(item.permission))
                    .map((item) => (
                      <Button
                        key={item.label}
                        component={Link}
                        href={item.href}
                        variant="outlined"
                        color="inherit"
                        startIcon={<Iconify icon="mdi:clipboard-list-outline" width={18} />}
                      >
                        {item.label}
                      </Button>
                    ))}
                </Stack>
              </FormSectionCard>
            </Grid>
          )}
          {selected === 'setup' && reportsAllowed && (
            <>
              <Grid size={12}>
                <FormSectionCard
                  title="Report Library"
                  icon="mdi:chart-box-outline"
                  descriptionTooltip="Report types available to your finance account. Preview or export a report using the shared report builder."
                  action={
                    <Button
                      component={Link}
                      href={financePaths.reports}
                      size="small"
                      color="inherit"
                    >
                      Open reports
                    </Button>
                  }
                >
                  <CustomizableTable
                    tableId="finance-dashboard-report-library"
                    tableTitle="Available reports"
                    variant="embedded"
                    columns={[
                      { id: 'label', label: 'Report', rowHeader: true },
                      {
                        id: 'id',
                        label: 'Action',
                        render: (id: string) => (
                          <Button
                            size="small"
                            color="inherit"
                            onClick={() =>
                              setSelectedReport(reports.find((report) => report.id === id))
                            }
                          >
                            Preview report
                          </Button>
                        ),
                      },
                    ]}
                    data={reports}
                    showExport={false}
                    searchableFields={['label']}
                  />
                </FormSectionCard>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <FormSectionCard
                  title="Export History"
                  icon="mdi:download-outline"
                  descriptionTooltip="Recent report exports belonging to your account."
                >
                  <CustomizableTable
                    tableId="finance-dashboard-report-exports"
                    tableTitle="Exports"
                    variant="embedded"
                    columns={[
                      { id: 'reportType', label: 'Report', rowHeader: true },
                      { id: 'format', label: 'Format' },
                      { id: 'status', label: 'Status' },
                      {
                        id: 'createdAt',
                        label: 'Created',
                        render: (value: string) => dayjs(value).format('DD MMM YYYY'),
                      },
                    ]}
                    data={exports.map((row) => ({ ...row, id: row.jobId }))}
                    showExport={false}
                    searchableFields={['reportType', 'status']}
                  />
                </FormSectionCard>
              </Grid>
            </>
          )}
          {selected === 'setup' && auditAllowed && (
            <Grid size={12}>
              <FormSectionCard
                title="Audit Activity"
                icon="mdi:clipboard-text-clock-outline"
                descriptionTooltip="Recent authorized audit events within the selected activity period."
                action={
                  <Button
                    component={Link}
                    href={financePaths.auditTrail}
                    size="small"
                    color="inherit"
                  >
                    Open audit trail
                  </Button>
                }
              >
                <CustomizableTable
                  tableId="finance-dashboard-audit"
                  tableTitle="Audit events"
                  variant="embedded"
                  columns={[
                    { id: 'subModuleDisplayName', label: 'Module', rowHeader: true },
                    { id: 'actionLabel', label: 'Action' },
                    { id: 'actorDisplayName', label: 'Performed by' },
                    { id: 'occurredAtDisplay', label: 'Date' },
                  ]}
                  data={audit}
                  showExport={false}
                  searchableFields={['subModuleDisplayName', 'actionLabel']}
                />
              </FormSectionCard>
            </Grid>
          )}
        </Grid>
      </Stack>
      {selectedReport && reportOptions && (
        <CustomDialog
          open
          handleClose={() => setSelectedReport(undefined)}
          title={selectedReport.label}
          titleIcon={<Iconify icon="mdi:chart-box-outline" width={24} />}
          titleInfo="Preview and export the selected finance report."
          maxWidth="xl"
          hasForm={false}
          guardUnsavedChanges={false}
        >
          <DialogScrollContent scrollBarProps={{ ariaLabel: 'Finance report builder' }}>
            <FinanceReportBuilder
              report={selectedReport}
              options={reportOptions}
              defaultYear={academicYearId}
              defaultScope={{
                boardId: scope.boardId,
                mediumId: scope.mediumId,
                classIds: scope.classId ? [scope.classId] : undefined,
                divisionIds: scope.divisionId ? [scope.divisionId] : undefined,
              }}
              defaultDateRange={from && to ? [dayjs(from), dayjs(to)] : undefined}
              onQueued={onReportQueued}
            />
          </DialogScrollContent>
        </CustomDialog>
      )}
      {selectedStructure && (
        <FinanceStructureMappingDialog
          structure={selectedStructure}
          onClose={() => setSelectedStructure(undefined)}
        />
      )}
    </Stack>
  );
}
