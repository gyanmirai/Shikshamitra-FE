import { it, expect, describe } from 'vitest';
import { RouteType } from 'src/enums/route-type-options';
import { TransportStatus } from 'src/enums/trasnport-status';

import {
  getRequestStops,
  hasRequestStops,
  buildRequestBody,
  initialRequestValues,
  validateApprovalFields,
} from './request-workflow';

import type { ITransportApplicationPayload } from './type';

const pickup = { id: 'stop-1', stopName: 'Station' };
const drop = { id: 'stop-2', stopName: 'Library' };
const member = { studentId: 'student-1' } as ITransportApplicationPayload;

describe('transport request selection', () => {
  it('defaults to a shared pickup and drop stop and sends it for both directions', () => {
    const values = { ...initialRequestValues(member), pickupStop: pickup, dropStop: drop };

    expect(values.sameStop).toBe(true);
    expect(getRequestStops(values)).toEqual({ pickup, drop: pickup });
    expect(buildRequestBody(values)).toMatchObject({
      pickupType: RouteType.both,
      requestedPickupStopId: pickup.id,
      requestedDropStopId: pickup.id,
    });
  });

  it('requires both stops when Both uses separate stops, while allowing an unmatched hold', () => {
    const values = {
      ...initialRequestValues(member),
      pickupStop: pickup,
      sameStop: false,
      landmark: '  राम मंदिर, Sector 2  ',
    };

    expect(hasRequestStops(values)).toBe(false);
    expect(validateApprovalFields(values, false)).toEqual({ dropStop: 'Select a drop stop' });
    expect(buildRequestBody(values, { holdReason: 'Waiting for a route' })).toMatchObject({
      initialStatus: TransportStatus.Hold,
      remarks: 'Waiting for a route',
      landmark: 'राम मंदिर, Sector 2',
      requestedPickupStopId: pickup.id,
      requestedDropStopId: undefined,
      preferredRouteId: undefined,
    });
  });

  it('ignores pickup when the employee only needs drop service', () => {
    const values = {
      ...initialRequestValues({ ...member, memberType: 1, employeeId: 'staff-1' }),
      service: RouteType.drop,
      pickupStop: pickup,
      dropStop: drop,
      routeId: 'route-1',
      startDate: '2026-12-21',
    };

    expect(validateApprovalFields(values, true)).toEqual({});
    expect(buildRequestBody(values)).toMatchObject({
      employeeId: 'staff-1',
      studentId: undefined,
      requestedPickupStopId: undefined,
      requestedDropStopId: drop.id,
      preferredRouteId: 'route-1',
      requestedStartDate: '2026-12-21',
    });
  });

  it('restores both directional selections and supports requests saved with the legacy stop field', () => {
    const separateStops = initialRequestValues({
      ...member,
      pickupType: 'Both',
      requestedPickupStopId: pickup.id,
      requestedPickupStopName: pickup.stopName,
      requestedDropStopId: drop.id,
      requestedDropStopName: drop.stopName,
    });
    const legacy = initialRequestValues({
      ...member,
      pickupType: 'Evening',
      requestedStopId: drop.id,
      requestedStopName: drop.stopName,
    });

    expect(separateStops.sameStop).toBe(false);
    expect(getRequestStops(separateStops)).toEqual({ pickup, drop });
    expect(getRequestStops(legacy)).toEqual({ pickup: null, drop });
  });

  it('preserves the selected Place ID without saving Google-resolved coordinates', () => {
    const values = initialRequestValues({
      ...member,
      requestedGooglePlaceId: 'place-1',
      requestedLatitude: 21.17,
      requestedLongitude: 72.83,
    });

    expect(buildRequestBody(values)).toMatchObject({
      requestedGooglePlaceId: 'place-1',
      requestedLatitude: null,
      requestedLongitude: null,
    });
  });
});
