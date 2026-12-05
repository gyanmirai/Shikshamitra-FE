import { formatNumber } from 'src/utils/formate_number';

export const formatDashboardMoney = (value: number) =>
  formatNumber(value, 'INR', { fractionDigits: 2 });

export const dashboardNumberSx = { fontVariantNumeric: 'tabular-nums lining-nums' };
