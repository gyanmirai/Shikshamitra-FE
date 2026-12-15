import { isRegistrationStepSection } from './form-dialog/form-step-groups';

type ContextField = {
  id: string;
  code: string;
  displayOrder: number;
  required: boolean;
  readOnly: boolean;
  requiredRuleJson?: string | null;
  inheritedFrom?: unknown;
};
type ContextSection = {
  id: string;
  code?: string;
  displayOrder: number;
  stepDisplayOrder?: number | null;
  sourceSectionCode?: string | null;
  fields: ContextField[];
};

/** Display projection only. Context never joins editable Registration definitions or answers. */
export function mergeInquiryContextSections<T extends ContextSection>(
  sections: T[],
  contextSections: T[] = []
): T[] {
  if (sections.some(isRegistrationStepSection)) {
    sections = sections.filter((section) => !isRegistrationStepSection(section));
  }
  const usesComposedOrder = [...sections, ...contextSections].some(
    (section) => section.sourceSectionCode
  );
  const compareComposedOrder = (left: T, right: T) =>
    (left.stepDisplayOrder ?? left.displayOrder) - (right.stepDisplayOrder ?? right.displayOrder) ||
    left.displayOrder - right.displayOrder;
  if (!contextSections.length)
    return usesComposedOrder ? [...sections].sort(compareComposedOrder) : sections;
  const result = new Map(
    sections.map((section) => [section.id, { ...section, fields: [...section.fields] }])
  );
  const sourceIds = new Set(
    sections
      .filter((section) => section.fields.some((field) => field.inheritedFrom))
      .map((section) => section.id)
  );
  contextSections.forEach((context) => {
    sourceIds.add(context.id);
    const current = result.get(context.id);
    const fields = new Map((current?.fields ?? []).map((field) => [field.id, field]));
    context.fields.forEach((field) =>
      fields.set(field.id, {
        ...field,
        readOnly: true,
        required: false,
        requiredRuleJson: undefined,
      })
    );
    result.set(context.id, {
      ...(current ?? context),
      fields: [...fields.values()].sort((left, right) => left.displayOrder - right.displayOrder),
    });
  });
  const merged = [...result.values()];
  if (usesComposedOrder) return merged.sort(compareComposedOrder);
  return merged.sort(
    (left, right) =>
      Number(!sourceIds.has(left.id)) - Number(!sourceIds.has(right.id)) ||
      left.displayOrder - right.displayOrder
  ) as T[];
}
