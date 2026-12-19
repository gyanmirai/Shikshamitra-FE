import { FamilyFields } from './FamilyFields';
import { PayrollFields } from './PayrollFields';
import { CertificateFields } from './CertificateFields';
import { InformationFields } from './InformationFields';
import { WorkExperienceFields } from './WorkExperienceFields';
import { AssignReportingManager } from './AssignReportingManager';
import { AdditionalDetailsFields } from './AdditionalDetailsFields';
import { AcademicPermissionFields } from './AcademicPermissionFields';

import type { FieldsType } from './types';

export const allFields: FieldsType[][] = [
  InformationFields,
  FamilyFields,
  AdditionalDetailsFields,
  CertificateFields,
  WorkExperienceFields,
  PayrollFields,
  AssignReportingManager,
  AcademicPermissionFields,
];
