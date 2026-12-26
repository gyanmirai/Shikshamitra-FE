import { preconnect } from 'react-dom';
import PayrollApprovalWorkflow from 'src/screens/hr/payroll/setting/payroll-approval-workflow';

export default function PayrollApprovalWorkflowPage() {
  // Establish the API connection while the workspace scripts load. Authorization
  // and settings requests still wait for the normal session and permission checks.
  const api = process.env.NEXT_PUBLIC_API_URL;
  if (api) preconnect(api, { crossOrigin: 'anonymous' });
  return <PayrollApprovalWorkflow />;
}
