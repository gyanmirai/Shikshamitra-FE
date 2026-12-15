// Earlier setup screens suggested a type, stage name, and formatted date as the session name.
const generatedSessionName =
  /^(?:School exam|Individual interview|Group interview) · (.+) · (?:\d{2}\/\d{2}\/\d{4}|\d{2}-\d{2}-\d{4}|\d{2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4})$/;

export function formatAssessmentSlotName(name?: string | null) {
  return name ? (generatedSessionName.exec(name)?.[1] ?? name) : '';
}
