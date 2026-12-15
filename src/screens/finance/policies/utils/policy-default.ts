type ActivePolicyListQuery = {
  currentData?: { items: { isDefault?: boolean }[] };
  isFetching?: boolean;
  isError?: boolean;
};

// Each policy list sorts the active academic-year default first without an explicit sort.
// An unfinished or failed lookup does not establish that the default is missing.
export function willBecomeDefaultAutomatically(query: ActivePolicyListQuery): boolean {
  const policies = query.currentData?.items;
  return Boolean(policies && !query.isFetching && !query.isError && !policies[0]?.isDefault);
}
