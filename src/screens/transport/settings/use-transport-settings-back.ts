import { useRouter } from 'src/routes/hooks';
import { transportPaths } from 'src/constants/transport-menu';
import { guardStudentNavigation } from 'src/hooks/academic-context-change';

export function useTransportSettingsBack(destination = transportPaths.settings.root) {
  const router = useRouter();

  return () => {
    const proceed = () => router.push(destination);
    if (!guardStudentNavigation(proceed)) proceed();
  };
}
