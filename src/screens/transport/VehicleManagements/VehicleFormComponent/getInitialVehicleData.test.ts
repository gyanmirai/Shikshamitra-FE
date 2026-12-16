import { it, expect } from 'vitest';

import { buildVehicleCompliance } from './vehicle-compliance';
import { getInitialVehicleData } from './getInitialVehicleData';
import { vehicleValidationSchema } from './vehicleValidationSchema';

it('allows editing the basic details of a newly registered vehicle with optional fields blank', async () => {
  const values = getInitialVehicleData({
    id: 'vehicle-1',
    registrationNo: 'MH12AB1234',
    vehicleNo: 'BUS-07',
    schoolAssignedNo: 'FLEET-42',
    vehicleTypeId: 'bus-type',
    seatingCapacity: 36,
    fuelTypeId: 'diesel-fuel-type',
    ownershipType: 'SchoolOwned',
  });

  expect(values).toMatchObject({
    vehicleNo: 'BUS-07',
    schoolAssignedNo: 'FLEET-42',
    vehicleCompany: '',
    model: '',
    yearOfManufacture: '',
    vehicleColor: '',
    owner: '',
  });
  await expect(vehicleValidationSchema[0].validate(values)).resolves.toBeDefined();
  await expect(
    vehicleValidationSchema[0].validate({ ...values, yearOfManufacture: '26' })
  ).rejects.toThrow('Year must be 4 digits');
});

it('preserves legacy owner text and reads all saved nested compliance details', () => {
  const values = getInitialVehicleData({
    owner: 'A.B. Transport & Co.',
    compliance: {
      insuranceCompany: 'Secure Insurance',
      policyNo: 'POL-12',
      insuranceIssueDate: '2026-01-10T00:00:00Z',
      insuranceExpiryDate: '2027-01-10T00:00:00Z',
      coverageAmount: 0,
      pucCertificateNo: 'PUC-12',
      pucIssueDate: '2026-01-11T00:00:00Z',
      pucExpiryDate: '2027-01-11T00:00:00Z',
      fitnessCertificateNo: 'FIT-12',
      fitnessIssueDate: '2026-01-12T00:00:00Z',
      fitnessExpiryDate: '2027-01-12T00:00:00Z',
      roadTaxReceiptNo: 'TAX-12',
      roadTaxIssueDate: '2026-01-13T00:00:00Z',
    },
  });

  expect(values).toMatchObject({
    owner: 'A.B. Transport & Co.',
    insuranceCompany: 'Secure Insurance',
    policyNo: 'POL-12',
    coverageAmount: 0,
    pucCertificateNo: 'PUC-12',
    fitnessCertificateNo: 'FIT-12',
    roadTaxReceiptNo: 'TAX-12',
  });
  expect(values.insuranceIssueDate?.format('YYYY-MM-DD')).toBe('2026-01-10');
  expect(buildVehicleCompliance(values)).toMatchObject({
    insuranceIssueDate: '2026-01-10T00:00:00.000Z',
    insuranceExpiryDate: '2027-01-10T00:00:00.000Z',
    pucIssueDate: '2026-01-11T00:00:00.000Z',
    pucExpiryDate: '2027-01-11T00:00:00.000Z',
    fitnessIssueDate: '2026-01-12T00:00:00.000Z',
    fitnessExpiryDate: '2027-01-12T00:00:00.000Z',
    roadTaxIssueDate: '2026-01-13T00:00:00.000Z',
    coverageAmount: 0,
  });
});
