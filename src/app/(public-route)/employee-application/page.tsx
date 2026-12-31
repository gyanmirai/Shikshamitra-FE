import type { Metadata } from 'next';

import { EmployeeInvitation } from 'src/screens/public/employee-application';

export const metadata: Metadata = {
  title: 'Staff application',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function Page() {
  return <EmployeeInvitation />;
}
