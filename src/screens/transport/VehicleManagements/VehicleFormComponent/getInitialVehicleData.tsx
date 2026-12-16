import { parseDateOnly } from 'src/utils/date-only';

import type { IVehiclePayload, VehicleEditData } from '../Components/type';

export const getInitialVehicleComplianceData = (editData?: VehicleEditData) => {
  const compliance = editData?.compliance ?? editData;
  const insurance = editData?.insurance;
  const puc = editData?.puc;
  const roadTax = editData?.roadTax;

  return {
    insuranceCompany: compliance?.insuranceCompany ?? insurance?.insuranceCompany ?? '',
    policyNo: compliance?.policyNo ?? insurance?.policyNo ?? '',
    insuranceIssueDate: parseDateOnly(compliance?.insuranceIssueDate ?? insurance?.issueDate),
    insuranceExpiryDate: parseDateOnly(compliance?.insuranceExpiryDate ?? insurance?.expiryDate),
    coverageAmount: compliance?.coverageAmount ?? insurance?.coverageAmount ?? null,
    pucCertificateNo: compliance?.pucCertificateNo ?? puc?.certificateNo ?? '',
    pucIssueDate: parseDateOnly(compliance?.pucIssueDate ?? puc?.issueDate),
    pucExpiryDate: parseDateOnly(compliance?.pucExpiryDate ?? puc?.expiryDate),
    fitnessCertificateNo: compliance?.fitnessCertificateNo ?? '',
    fitnessIssueDate: parseDateOnly(compliance?.fitnessIssueDate),
    fitnessExpiryDate: parseDateOnly(compliance?.fitnessExpiryDate),
    roadTaxReceiptNo: compliance?.roadTaxReceiptNo ?? roadTax?.receiptNo ?? '',
    roadTaxIssueDate: parseDateOnly(compliance?.roadTaxIssueDate ?? roadTax?.issueDate),
  };
};

export const getInitialVehicleData = (editData?: VehicleEditData): IVehiclePayload => ({
  id: editData?.id,
  registrationNo: editData?.registrationNo ?? '',
  vehicleName: editData?.vehicleName ?? '',
  vehicleNo: editData?.vehicleNo ?? '',
  vehicleType: editData?.vehicleTypeId ?? editData?.vehicleType ?? '',
  vehicleCompany: editData?.vehicleCompany ?? '',
  model: editData?.model ?? '',
  yearOfManufacture: editData?.yearOfManufacture ?? '',
  seatingCapacity: editData?.seatingCapacity ?? 0,
  vehicleColor: editData?.vehicleColor ?? '',
  schoolAssignedNo: editData?.schoolAssignedNo ?? editData?.schoolAssignedNumber ?? '',
  ownershipType: editData?.ownershipType,
  owner: editData?.owner ?? '',
  fuelType: editData?.fuelTypeId ?? editData?.fuelType ?? '',
  isAc: editData?.isAc ?? false,
  isNonAc: editData?.isNonAc ?? false,
  description: editData?.description ?? '',
  documents: [],
  ...getInitialVehicleComplianceData(editData),
});
