import { it, expect, describe } from 'vitest';

import { buildStopSaveBody } from './stop-save-body';
import { selectStopGooglePlace } from './stop-google-place-draft';
import { stopManagementValidationSchema } from './StopManagementValidation';
import { getStopManagementInitialValues } from './StopManagementInitialValuse';

import type { IStopData } from './type';

describe('stop drafts', () => {
  it('saves a Google Place ID without carrying fields from the previous location', async () => {
    const existing = {
      id: 'stop-1',
      stopName: 'Main Gate Pickup',
      landmark: 'Previous landmark',
      addressLine1: 'Previous address',
      pinCode: '395007',
      zoneId: 'East',
      approxKmFromSchool: 5,
      latitude: 21.25,
      longitude: 72.8,
      description: 'Wait at the gate.',
      googlePlaceId: 'previous-place-id',
    } as IStopData;
    const manual = getStopManagementInitialValues(undefined, existing);
    const linked = selectStopGooglePlace(manual, 'selected-place-id');
    expect(linked.approxKmFromSchool).toBeNull();

    const calculated = { ...linked, approxKmFromSchool: 4.5 };
    expect(buildStopSaveBody(calculated, existing)).toMatchObject({
      stopName: 'Main Gate Pickup',
      googlePlaceId: 'selected-place-id',
      landmark: '',
      addressLine1: null,
      pinCode: null,
      latitude: null,
      longitude: null,
      zoneId: 'East',
      approxKmFromSchool: 4.5,
      description: 'Wait at the gate.',
    });
    await expect(stopManagementValidationSchema.isValid(calculated)).resolves.toBe(true);
    expect(buildStopSaveBody(manual, existing)).not.toHaveProperty('googlePlaceId');
    expect(buildStopSaveBody({ ...manual, googlePlaceId: null }, existing)).toHaveProperty(
      'googlePlaceId',
      null
    );
    expect(selectStopGooglePlace(manual, 'previous-place-id')).toBe(manual);
    await expect(
      stopManagementValidationSchema.validateAt('landmark', { ...linked, googlePlaceId: null })
    ).rejects.toThrow('Enter a landmark');
  });

  it('omits the legacy fare from standalone stop edits and new stops', () => {
    const initial = getStopManagementInitialValues('Citylight Circle');
    const savedStop = { amount: 0 } as IStopData;

    expect(buildStopSaveBody(initial)).not.toHaveProperty('amount');
    expect(buildStopSaveBody(initial, savedStop)).not.toHaveProperty('amount');
  });

  it('preserves saved zero values, PIN, instructions and coordinates', () => {
    const stop = {
      approxKmFromSchool: 0,
      pinCode: '012345',
      description: 'Wait by the library gate',
      latitude: 0,
      longitude: 72.8,
    } as unknown as IStopData;

    expect(getStopManagementInitialValues(undefined, stop)).toMatchObject({
      approxKmFromSchool: 0,
      pincode: '012345',
      description: 'Wait by the library gate',
      coordinates: { latitude: 0, longitude: 72.8 },
    });
  });

  it('uses readable field messages for invalid names, landmarks and distances', async () => {
    const schema = stopManagementValidationSchema;

    await expect(schema.validateAt('stopName', { stopName: 'A' })).rejects.toThrow(
      'Stop name must be at least 2 characters.'
    );
    await expect(schema.validateAt('landmark', { landmark: 'B' })).rejects.toThrow(
      'Landmark must be at least 2 characters.'
    );
    await expect(
      schema.validateAt('approxKmFromSchool', { approxKmFromSchool: -1 })
    ).rejects.toThrow('Enter a distance of 0 km or more.');
  });

  it('requires both coordinates when either is entered and allows a complete pair', async () => {
    const draft = {
      stopName: 'Citylight Circle',
      landmark: 'Near the library',
      approxKmFromSchool: 0,
      zone: 'Central',
    };

    await expect(
      stopManagementValidationSchema.validate({
        ...draft,
        coordinates: { latitude: 21.17, longitude: '' },
      })
    ).rejects.toMatchObject({ path: 'coordinates.longitude' });
    await expect(
      stopManagementValidationSchema.validate({
        ...draft,
        coordinates: { latitude: 0, longitude: 72.8 },
      })
    ).resolves.toBeDefined();
  });
});
