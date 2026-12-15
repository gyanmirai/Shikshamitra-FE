export const parseMoneyInPaise = (raw: string): number | null => {
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [rupees, fraction = ''] = raw.split('.');
  const paise = Number(`${rupees}${fraction.padEnd(2, '0')}`);
  return Number.isSafeInteger(paise) ? paise : null;
};

export const moneyCapacityInPaise = (amount: number): number | null => {
  if (!Number.isFinite(amount) || amount < 0) return null;
  const [rupees, fraction = ''] = String(amount).split('.');
  return parseMoneyInPaise(`${rupees}.${fraction.slice(0, 2).padEnd(2, '0')}`);
};

export const formatMoneyFromPaise = (amount: number): string => {
  const rupees = Math.floor(amount / 100);
  const fraction = String(amount % 100)
    .padStart(2, '0')
    .replace(/0+$/, '');
  return fraction ? `${rupees}.${fraction}` : String(rupees);
};

/** Splits a validated total across capacities in paise. The last eligible rows absorb rounding. */
export function distributeEqualPaise(total: number, capacities: number[]): number[] {
  const allocated = capacities.map(() => 0);
  let active = capacities.map((_, index) => index);
  let remaining = total;

  while (remaining > 0 && active.length) {
    const share = Math.floor(remaining / active.length);
    const capped = active.filter((index) => capacities[index] < share);
    if (capped.length) {
      capped.forEach((index) => {
        allocated[index] = capacities[index];
        remaining -= capacities[index];
      });
      active = active.filter((index) => capacities[index] >= share);
    } else {
      active.forEach((index) => {
        allocated[index] = share;
      });
      remaining -= share * active.length;
      for (let position = active.length - 1; position >= 0 && remaining > 0; position -= 1) {
        const index = active[position];
        const extra = Math.min(remaining, capacities[index] - allocated[index]);
        allocated[index] += extra;
        remaining -= extra;
      }
    }
  }

  return allocated;
}
