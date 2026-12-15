import { redirect } from 'next/navigation';
import { hrPaths } from 'src/constants/hr-menus';

export default function RetiredPerformanceRoute() {
  redirect(hrPaths.professionalManagement.root);
}
