import type { GrantedPermission } from 'src/utils/permissions';
import type {
  TransportDashboardTarget,
  TransportDashboardDirection,
  TransportDashboardTaskCategory,
  TransportDashboardTaskPriority,
} from 'src/redux/transport/dashboard-phase2-api';

import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import {
  transportPaths,
  transportPermissions,
  registerVehiclePermission,
  transportSeatingPermissions,
  transportRequestPermissions,
  transportAttendancePermissions,
  transportPricingModelPermissions,
} from 'src/constants/transport-menu';

import { routeSetupHref, routeSummaryHref } from '../RouteManagement/route-planning-paths';

export const dashboardTabs = ['today', 'analytics', 'tasks'] as const;
export type DashboardTab = (typeof dashboardTabs)[number];

export const taskCategories: Record<TransportDashboardTaskCategory, string> = {
  attendance: 'Attendance',
  requests: 'Member Management',
  seating: 'Seat Allocation',
  routes: 'Routes & Stops',
  vehicles: 'Vehicles',
  staff: 'Transport Staff',
  pricing: 'Pricing Model',
};

export const taskCategoryIcons: Record<TransportDashboardTaskCategory, string> = {
  attendance: 'mdi:calendar-check-outline',
  requests: 'mdi:clipboard-text-outline',
  seating: 'mdi:seat-passenger',
  routes: 'mdi:map-marker-path',
  vehicles: 'mdi:bus',
  staff: 'mdi:badge-account-outline',
  pricing: 'mdi:cash-multiple',
};

export const taskPriorities: {
  id: TransportDashboardTaskPriority;
  label: string;
  color: 'error' | 'warning' | 'default';
}[] = [
  { id: 'overdue', label: 'Overdue', color: 'error' },
  { id: 'dueToday', label: 'Due today', color: 'warning' },
  { id: 'pending', label: 'Other pending', color: 'default' },
];

export const dashboardDirections: { value: TransportDashboardDirection; label: string }[] = [
  { value: 'Both', label: 'Both' },
  { value: 'Pickup', label: 'Pickup' },
  { value: 'Drop', label: 'Drop' },
];

export const dashboardLiveOptions = {
  pollingInterval: 60000,
  skipPollingIfUnfocused: true,
  refetchOnFocus: true,
  refetchOnReconnect: true,
  refetchOnMountOrArgChange: true,
} as const;

export function dashboardHref(path: string, filters: Record<string, string | null | undefined>) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  return params.size ? `${path}?${params}` : path;
}

export function dashboardAccess(permissions: GrantedPermission[]) {
  const navigation = (permission: string) => hasNavigationPermission(permissions, permission);
  const grant = (permission: string) => hasGrantedPermission(permissions, permission);
  return {
    dashboard: navigation(transportPermissions.dashboard),
    requests: navigation(transportPermissions.applicationManagement),
    reviewRequests: grant(transportRequestPermissions.write),
    attendance: grant(transportAttendancePermissions.view),
    markAttendance: grant(transportAttendancePermissions.write),
    routes: navigation(transportPermissions.routeManagement),
    editRoutes: grant('Transport.RouteManagement.Add'),
    stops: navigation(transportPermissions.stopManagement),
    vehicles: navigation(transportPermissions.vehicleManagement),
    editVehicles: grant(transportPermissions.vehicleManagement),
    registerVehicle: grant(registerVehiclePermission),
    staff: navigation(transportPermissions.driverManagement),
    editStaff: grant(transportPermissions.driverManagement),
    seating: navigation(transportSeatingPermissions.view),
    assignSeats: grant(transportSeatingPermissions.write),
    pricing: grant(transportPricingModelPermissions.view),
    editPricing: grant(transportPricingModelPermissions.write),
  };
}

export type DashboardAccess = ReturnType<typeof dashboardAccess>;

export function targetDestination(
  target: TransportDashboardTarget | null | undefined,
  access: DashboardAccess,
  queue?: string
): { href: string; label: string } | undefined {
  if (!target) return undefined;
  const { id, kind, routeId, scheduledTripId, assignmentId, stopId, direction, date, section } =
    target;
  switch (kind) {
    case 'request':
      return access.requests && id
        ? {
            href: dashboardHref(transportPaths.applicationManagement, {
              requestId: id,
              action: access.reviewRequests && queue === 'pending-requests' ? 'review' : 'view',
            }),
            label:
              access.reviewRequests && queue === 'pending-requests'
                ? 'Review request'
                : 'View request',
          }
        : undefined;
    case 'attendance':
      return access.attendance && (scheduledTripId || id)
        ? {
            href: dashboardHref(transportPaths.attendance, {
              tripId: scheduledTripId || id,
              direction: direction === 'Both' ? undefined : direction,
              date,
              attention: queue === 'unmarked-attendance' ? 'unmarked' : undefined,
              stopId,
            }),
            label: access.markAttendance ? 'Take attendance' : 'View attendance',
          }
        : undefined;
    case 'seating':
      return access.seating && (routeId || id)
        ? {
            href: dashboardHref(transportPaths.seatingArrangement, {
              routeId: routeId || id,
              tripId: scheduledTripId,
              direction,
              date,
              assignmentId: assignmentId ?? (routeId && id !== routeId ? id : undefined),
            }),
            label: access.assignSeats ? 'Assign seat' : 'View seats',
          }
        : undefined;
    case 'route':
      return access.routes && (routeId || id)
        ? {
            href:
              access.editRoutes && (queue === 'assignment-gaps' || queue === 'fare-pending')
                ? routeSetupHref((routeId || id)!)
                : routeSummaryHref((routeId || id)!),
            label:
              access.editRoutes && (queue === 'assignment-gaps' || queue === 'fare-pending')
                ? 'Edit route'
                : 'View route',
          }
        : undefined;
    case 'vehicle':
      return access.vehicles && id
        ? {
            href: dashboardHref(transportPaths.vehicleManagement, {
              vehicleId: id,
              section:
                section && ['maintenance', 'compliance', 'documents'].includes(section)
                  ? section
                  : undefined,
              action:
                access.editVehicles && queue
                  ? section === 'maintenance'
                    ? 'maintenance'
                    : section === 'documents' || section === 'compliance'
                      ? 'edit'
                      : undefined
                  : undefined,
            }),
            label:
              access.editVehicles && queue
                ? section === 'maintenance'
                  ? 'Add maintenance record'
                  : section === 'documents'
                    ? 'Upload document'
                    : section === 'compliance'
                      ? 'Update compliance'
                      : 'View vehicle'
                : section === 'maintenance'
                  ? 'View maintenance'
                  : 'View vehicle',
          }
        : undefined;
    case 'staff':
      return access.staff && id
        ? {
            href: dashboardHref(transportPaths.driverManagement, {
              staffId: id,
              action: access.editStaff && queue === 'expired-licences' ? 'edit' : undefined,
            }),
            label:
              access.editStaff && queue === 'expired-licences' ? 'Update licence' : 'View staff',
          }
        : undefined;
    case 'pricing':
      return access.pricing
        ? {
            href: transportPaths.settings.feeConfiguration,
            label: access.editPricing ? 'Configure pricing' : 'View pricing',
          }
        : undefined;
    case 'stop':
      return access.stops
        ? { href: transportPaths.stopManagement, label: 'View stops' }
        : undefined;
    default:
      return undefined;
  }
}

export function dashboardQuickActions(access: DashboardAccess) {
  return [
    access.attendance &&
      access.markAttendance && {
        label: 'Take attendance',
        icon: 'mdi:calendar-check-outline',
        href: transportPaths.attendance,
      },
    access.requests && {
      label: access.reviewRequests ? 'Review requests' : 'View requests',
      icon: 'mdi:clipboard-text-outline',
      href: dashboardHref(transportPaths.applicationManagement, { status: 'Pending' }),
    },
    access.seating &&
      access.assignSeats && {
        label: 'Assign seats',
        icon: 'mdi:seat-passenger',
        href: transportPaths.seatingArrangement,
      },
    access.vehicles &&
      access.registerVehicle && {
        label: 'Register vehicle',
        icon: 'mdi:bus',
        href: dashboardHref(transportPaths.vehicleManagement, { register: '1' }),
      },
    access.routes &&
      access.editRoutes && {
        label: 'Create route',
        icon: 'mdi:map-marker-path',
        href: routeSetupHref(),
      },
    access.vehicles &&
      access.editVehicles && {
        label: 'Maintenance record',
        icon: 'mdi:wrench-outline',
        href: transportPaths.vehicleManagement,
      },
  ].filter((action): action is { label: string; icon: string; href: string } => Boolean(action));
}
