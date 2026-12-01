import type {
  StructureRecord,
  StructureCandidate,
  StructureCopyPolicy,
} from 'src/redux/finance/feeStructureWorkspace';

import { sanitizeFinanceName } from 'src/utils/finance-name';

import { structureCandidate, feeStructureNameMaxLength } from './feeStructureModel';

/** Preserve schedules and money; a new copy explicitly selects each master's current policy snapshot. */
export function copyStructureCandidate(
  source: StructureRecord,
  name: string,
  policies: StructureCopyPolicy[]
): StructureCandidate {
  const { concurrencyStamp, ...candidate } = structureCandidate(source);
  (['collection', 'refund', 'proration'] as const).forEach((family) => {
    const id = candidate[`${family}PolicyId`];
    if (!id) return;
    const policy = policies.find((item) => item.family === family && item.policyId === id);
    if (!policy?.currentVersionId || policy.error)
      throw new Error(
        `${family[0].toUpperCase()}${family.slice(1)} Policy: refresh and select an active current version before copying.`
      );
    candidate[`${family}PolicyVersionId`] = policy.currentVersionId;
  });
  return {
    ...candidate,
    // Structure-level concession attachments are retired; requests select their own policy.
    concessionPolicyId: null,
    concessionPolicyVersionId: null,
    concessionFeeHeadScope: 'EntireFeeStructure',
    concessionApplicableFeeHeadIds: [],
    name: name.trim(),
    feeHeads: candidate.feeHeads.map(({ id, ...line }) => line),
  };
}

export function availableCopyName(name: string, existingNames: string[]): string {
  const used = new Set(existingNames.map((item) => item.trim().toLocaleLowerCase()));
  const fitName = (value: string, length: number) =>
    value.slice(0, length).replace(/[\uD800-\uDBFF]$/, '').trimEnd();
  const base = fitName(sanitizeFinanceName(name).trim() || 'Fee Structure', feeStructureNameMaxLength);
  if (!used.has(base.toLocaleLowerCase())) return base;
  let index = 1;
  let candidate: string;
  do {
    const suffix = index === 1 ? ' copy' : ` copy ${index}`;
    candidate = `${fitName(base, feeStructureNameMaxLength - suffix.length)}${suffix}`;
    index += 1;
  } while (used.has(candidate.toLocaleLowerCase()));
  return candidate;
}
