import dayjs from 'dayjs';

export function isSalaryComponentFixed(item: Record<string, unknown>): boolean {
  if (item?.earningType === 'FIXED' || item?.deductionType === 'FIXED') {
    return true;
  }
  if (item?.earningType === 'VARIABLE' || item?.deductionType === 'VARIABLE') {
    return false;
  }

  if (item?.calculationType === 0) return true;
  if (item?.calculationType === 1) return false;

  if (item?.earningType === undefined && item?.deductionType === undefined) {
    return !!item?.isFixed;
  }

  return false;
}

export function isPercentageSalaryComponent(item: Record<string, unknown>): boolean {
  return item?.calculationType === 1 || item?.calculationType === 'PERCENTAGE';
}

export function getSalaryComponentPayloadAmount(item: Record<string, unknown>): number | null {
  if (isPercentageSalaryComponent(item)) {
    return null;
  }

  return Number(item?.amount ?? 0);
}

function getYearMonth(value: dayjs.ConfigType): { year: string; month: string } | null {
  if (!value) return null;

  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{1,2})/);
    if (match) {
      const month = match[2].padStart(2, '0');
      const monthNumber = Number(month);
      if (monthNumber >= 1 && monthNumber <= 12) {
        return { year: match[1], month };
      }
    }
  }

  const parsed = dayjs(value);
  if (!parsed.isValid()) return null;

  return {
    year: parsed.format('YYYY'),
    month: parsed.format('MM'),
  };
}

export function toApplicableMonthPayload(value: dayjs.ConfigType): string | null {
  const yearMonth = getYearMonth(value);
  return yearMonth ? `${yearMonth.year}-${yearMonth.month}-01` : null;
}

export function formatApplicableMonthLabel(value: dayjs.ConfigType): string {
  const payload = toApplicableMonthPayload(value);
  return payload ? dayjs(payload).format('MMM YYYY') : '-';
}

export function isApplicableToMonth(value: dayjs.ConfigType, monthKey: string): boolean {
  const yearMonth = getYearMonth(value);
  return Boolean(yearMonth && `${yearMonth.year}-${yearMonth.month}` === monthKey);
}
