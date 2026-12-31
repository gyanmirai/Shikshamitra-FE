function property(value: unknown, key: string): unknown {
  return value && typeof value === 'object' && key in value
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

export function academicErrorText(error: unknown, ...path: string[]): string | undefined {
  const value = path.reduce<unknown>(property, error);
  return typeof value === 'string' ? value : undefined;
}
