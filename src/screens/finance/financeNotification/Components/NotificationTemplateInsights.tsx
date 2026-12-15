import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';

type Template = { recipient: { isEnable: boolean }[] };

export function NotificationTemplateInsights({ templates }: { templates: Template[] }) {
  const rules = templates.flatMap((template) => template.recipient);
  const enabled = rules.filter((rule) => rule.isEnable).length;
  const status = [
    ['Enabled', enabled],
    ['Disabled', rules.length - enabled],
  ] as const;
  return (
    <FinanceInsights
      inHeader
      title="Notification Template Insights"
      description="Sample notification templates and recipient rules in the current tab."
      counts={[['Event templates', templates.length], ...status]}
      comparison={{ title: 'Sample Recipient Rules by Status', counts: status }}
    />
  );
}
