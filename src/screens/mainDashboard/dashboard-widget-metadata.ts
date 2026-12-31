import type { DashboardWidget } from './dashboard-types';

import { toSafeDashboardHref } from './dashboard-navigation';

type WidgetMetadata = Pick<DashboardWidget, 'owner' | 'drilldownUrl' | 'requiredPermissions'>;

// Modern responses deliberately omit links for some roles. Never restore those
// links from the local catalog. Legacy and mock payloads use registry metadata.
export function resolveWidgetMetadata<T extends WidgetMetadata>(
  widget: T,
  entry: WidgetMetadata,
  inferDrilldowns: boolean
): T {
  const source = inferDrilldowns ? entry : widget;
  return {
    ...widget,
    owner: source.owner ?? entry.owner,
    drilldownUrl: toSafeDashboardHref(source.drilldownUrl),
    requiredPermissions: source.requiredPermissions ?? entry.requiredPermissions,
  };
}
