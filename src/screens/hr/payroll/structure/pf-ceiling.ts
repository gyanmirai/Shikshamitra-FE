// Gross is only an upper bound before preview. The API resolves actual coverage wages.
export function pfCoverageCeiling(month?: string) {
  return month && month.slice(0, 7) < '2026-09' ? 15000 : 25000;
}
