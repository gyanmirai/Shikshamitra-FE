import { toDateOnly } from 'src/utils/date-only';

import type { IVehiclePayload, VehicleCompliance } from '../Components/type';

function certificateDate(value: IVehiclePayload['insuranceIssueDate']) {
  const date = toDateOnly(value);
  return date ? `${date}T00:00:00.000Z` : null;
}

export function buildVehicleCompliance(
  values: Pick<IVehiclePayload, keyof VehicleCompliance>
): VehicleCompliance {
  return {
    insuranceCompany: values.insuranceCompany?.trim() || null,
    policyNo: values.policyNo?.trim() || null,
    insuranceIssueDate: certificateDate(values.insuranceIssueDate),
    insuranceExpiryDate: certificateDate(values.insuranceExpiryDate),
    coverageAmount: values.coverageAmount ?? null,
    pucCertificateNo: values.pucCertificateNo?.trim() || null,
    pucIssueDate: certificateDate(values.pucIssueDate),
    pucExpiryDate: certificateDate(values.pucExpiryDate),
    fitnessCertificateNo: values.fitnessCertificateNo?.trim() || null,
    fitnessIssueDate: certificateDate(values.fitnessIssueDate),
    fitnessExpiryDate: certificateDate(values.fitnessExpiryDate),
    roadTaxReceiptNo: values.roadTaxReceiptNo?.trim() || null,
    roadTaxIssueDate: certificateDate(values.roadTaxIssueDate),
  };
}
