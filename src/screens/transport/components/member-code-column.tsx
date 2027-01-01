import type { IColumn } from 'src/components/customizabaleTable/types';

import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

export const memberCodeHelp =
  'For students, shows GR No. when available or App No. otherwise. For staff, shows Employee Code.';

export function displayMemberCode(value: unknown): string {
  return typeof value === 'string' ? value.trim() || '—' : '—';
}

export const memberCodeColumn: IColumn = {
  id: 'memberCode',
  label: 'Member code',
  minWidth: 150,
  headerAction: (
    <InfoTooltipIcon label="Member code information" title={memberCodeHelp} compact />
  ),
  isFilter: false,
  isSort: false,
  render: (_, row) => displayMemberCode(row.memberCode),
  exportValue: displayMemberCode,
};
