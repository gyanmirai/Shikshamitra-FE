'use client';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { CalendarAuditAction, CALENDAR_AUDIT_ACTION_LABELS } from 'src/enums/academic-calendar';

/** Action icon + color mapping (kept consistent with the legacy screen). */
const ACTION_META: Record<
  CalendarAuditAction,
  {
    icon: string;
    colorKey: 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error' | 'default';
  }
> = {
  [CalendarAuditAction.CalendarCreated]: { icon: 'mdi:calendar-plus', colorKey: 'success' },
  [CalendarAuditAction.CalendarUpdated]: { icon: 'mdi:calendar-edit', colorKey: 'info' },
  [CalendarAuditAction.CalendarPublished]: { icon: 'mdi:publish', colorKey: 'primary' },
  [CalendarAuditAction.CalendarArchived]: { icon: 'mdi:archive', colorKey: 'warning' },
  [CalendarAuditAction.DayAdded]: { icon: 'mdi:calendar-check', colorKey: 'success' },
  [CalendarAuditAction.DayUpdated]: { icon: 'mdi:calendar-edit', colorKey: 'info' },
  [CalendarAuditAction.DayDeleted]: { icon: 'mdi:calendar-remove', colorKey: 'error' },
  [CalendarAuditAction.EmergencyClosureDeclared]: { icon: 'mdi:alert-octagon', colorKey: 'error' },
  [CalendarAuditAction.ImpactResolved]: { icon: 'mdi:check-circle', colorKey: 'success' },
  [CalendarAuditAction.OverrideApplied]: { icon: 'mdi:shield-check', colorKey: 'secondary' },
  [CalendarAuditAction.CalendarDeleted]: { icon: 'mdi:calendar-remove', colorKey: 'error' },
  [CalendarAuditAction.WorkingHourAdded]: { icon: 'mdi:clock-plus-outline', colorKey: 'success' },
  [CalendarAuditAction.WorkingHourUpdated]: { icon: 'mdi:clock-edit-outline', colorKey: 'info' },
  [CalendarAuditAction.WorkingHourDeleted]: { icon: 'mdi:clock-remove-outline', colorKey: 'error' },
  [CalendarAuditAction.SettingsUpdated]: { icon: 'mdi:cog-outline', colorKey: 'warning' },
};

export const getAuditActionAppearance = (action: CalendarAuditAction) =>
  ACTION_META[action] ?? { icon: 'mdi:history', colorKey: 'default' as const };

/** Action badge with icon + colored label. */
const AuditActionBadge = ({ action }: { action: CalendarAuditAction }) => {
  const meta = getAuditActionAppearance(action);
  const label = CALENDAR_AUDIT_ACTION_LABELS[action] ?? 'Unknown';
  return (
    <Label variant="soft" color={meta.colorKey} startIcon={<Iconify icon={meta.icon} width={16} />}>
      {label.charAt(0) + label.slice(1).toLowerCase()}
    </Label>
  );
};

export default AuditActionBadge;
