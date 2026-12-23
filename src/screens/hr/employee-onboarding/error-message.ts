function errorFields(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

export function getOnboardingErrorMessage(error: unknown, fallback: string): string {
  const response = errorFields(error);
  const data = errorFields(response.data);
  const messages = [
    errorFields(data.error).message,
    data.detail,
    data.message,
    data.title,
    response.error,
    response.message,
  ];
  return (
    messages.find((value): value is string => typeof value === 'string' && !!value.trim()) ??
    fallback
  );
}
