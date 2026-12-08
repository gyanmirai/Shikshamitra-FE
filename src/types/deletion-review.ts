export type DeletionReviewItem = {
  kind: string;
  label: string;
  name: string;
  id: string;
  concurrencyStamp: string;
};

export type DeletionDependency = Omit<DeletionReviewItem, 'id' | 'concurrencyStamp'> & {
  id?: string | null;
  concurrencyStamp?: string | null;
  reason?: string | null;
  context?: { label: string; value: string } | null;
  canDelete: boolean;
};

export type DeletionReview = {
  target: DeletionReviewItem;
  canDelete: boolean;
  blockedReason?: string | null;
  dependencies: DeletionDependency[];
  records: { label: string; number?: string | null }[];
};
