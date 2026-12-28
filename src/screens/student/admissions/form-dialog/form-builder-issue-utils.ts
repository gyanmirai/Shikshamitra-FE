export function isJsonObject(value: string) {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed));
  } catch {
    return false;
  }
}

export function parseOptions(value?: string | null) {
  if (!value) return false;
  try {
    const parsed = JSON.parse(value) as unknown;
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      typeof (parsed as { source?: unknown }).source === 'string'
    )
      return true;
    if (!Array.isArray(parsed) || parsed.length === 0) return false;
    const values = new Set<string>();
    return parsed.every((item) => {
      const optionValue =
        typeof item === 'string'
          ? item
          : item &&
              typeof item === 'object' &&
              typeof (item as { value?: unknown }).value === 'string'
            ? (item as { value: string }).value
            : '';
      const optionLabel =
        item && typeof item === 'object' && 'label' in item
          ? (item as { label?: unknown }).label
          : undefined;
      if (
        !optionValue.trim() ||
        (optionLabel !== undefined && (typeof optionLabel !== 'string' || !optionLabel.trim())) ||
        values.has(optionValue.toLowerCase())
      )
        return false;
      values.add(optionValue.toLowerCase());
      return true;
    });
  } catch {
    return false;
  }
}

const ruleOperators = new Set([
  'equals',
  'notequals',
  'contains',
  'notcontains',
  'startswith',
  'endswith',
  'greaterthan',
  'greaterthanorequal',
  'lessthan',
  'lessthanorequal',
  'in',
  'notin',
  'isempty',
  'isnotempty',
]);

export function readRuleReferences(value?: string | null) {
  const fields: string[] = [];
  const conditions: { field: string; operator: string; value: unknown }[] = [];
  if (!value?.trim()) return { fields, conditions, valid: true };
  const visit = (node: unknown): boolean => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return false;
    const rule = node as Record<string, unknown>;
    if (typeof rule.operator !== 'string') return false;
    const operator = rule.operator.toLowerCase();
    if (Array.isArray(rule.conditions)) {
      return (
        ['all', 'any'].includes(operator) &&
        rule.conditions.length > 0 &&
        rule.conditions.every(visit)
      );
    }
    if (typeof rule.field !== 'string' || !rule.field.trim() || !ruleOperators.has(operator))
      return false;
    fields.push(rule.field);
    conditions.push({ field: rule.field, operator, value: rule.value });
    return ['isempty', 'isnotempty'].includes(operator) || 'value' in rule;
  };
  try {
    const valid = visit(JSON.parse(value));
    return { fields, conditions, valid };
  } catch {
    return { fields, conditions, valid: false };
  }
}

export function findRuleDependencyCycle(graph: Map<string, Set<string>>) {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  let cycle: { code: string; dependency: string } | undefined;
  const visit = (code: string): boolean => {
    if (visited.has(code)) return false;
    visiting.add(code);
    const found = [...(graph.get(code) ?? [])].some((dependency) => {
      if (visiting.has(dependency)) {
        cycle = { code, dependency };
        return true;
      }
      return visit(dependency);
    });
    visiting.delete(code);
    visited.add(code);
    return found;
  };
  [...graph.keys()].some(visit);
  return cycle;
}
