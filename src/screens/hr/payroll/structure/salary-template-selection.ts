import type { SalaryTemplate } from 'src/redux/hr/salary-template-api';

type SelectionInput = {
  templates: SalaryTemplate[];
  selectedTemplateId: string;
  sourceVersionId?: string | null;
  templateChangeAccepted: boolean;
};

// A saved template that is no longer available must not silently fall back to the school default.
export function salaryTemplateSelection({
  templates,
  selectedTemplateId,
  sourceVersionId,
  templateChangeAccepted,
}: SelectionInput) {
  const selectedTemplate = selectedTemplateId
    ? templates.find((template) => template.id === selectedTemplateId)
    : templates.find((template) => template.isDefault) || templates[0];
  const selectedVersion = selectedTemplate?.editableVersion;
  return {
    selectedTemplate,
    selectedVersion,
    templateChangeRequired: Boolean(
      sourceVersionId && sourceVersionId !== selectedVersion?.id && !templateChangeAccepted
    ),
  };
}
