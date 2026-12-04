const contactRelationships = ['father', 'mother', 'guardian'] as const;
type ContactRelationship = (typeof contactRelationships)[number];
const savedContactObject = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
const savedContactText = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;
export const savedAdult = (data: Record<string, unknown>, relationship: ContactRelationship) =>
  savedContactObject(data[`${relationship}Details`]);
function hasSavedAdult(data: Record<string, unknown>, relationship: ContactRelationship) {
  const adult = savedAdult(data, relationship);
  return ['fullName', 'email', 'contactNo'].some((field) => savedContactText(adult?.[field]));
}
export function mainContactRelationship(data: Record<string, unknown>): ContactRelationship | '' {
  const saved = data.mainContactRelationship;
  if (saved)
    return contactRelationships.includes(saved as ContactRelationship) &&
      hasSavedAdult(data, saved as ContactRelationship)
      ? (saved as ContactRelationship)
      : '';
  const parents = (['father', 'mother'] as const).filter((relationship) =>
    hasSavedAdult(data, relationship)
  );
  if (parents.length === 1) return parents[0];
  return parents.length === 0 && hasSavedAdult(data, 'guardian') ? 'guardian' : '';
}
