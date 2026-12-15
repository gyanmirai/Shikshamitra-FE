export function sumCollectionPageAmount<Row, Key extends keyof Row>(
  rows: readonly Row[],
  field: Key
): number | undefined {
  let total = 0;
  for (const row of rows) {
    const amount = row[field];
    if (typeof amount !== 'number' || !Number.isFinite(amount)) return undefined;
    total += amount;
  }
  return total;
}
