import AuthRouteLayout from 'src/components/auth-route-layout';
import CommunicationSetupScreen from 'src/screens/communication/setup';

export const dynamic = 'force-dynamic';

export default function CommunicationSetupPage() {
  return (
    <AuthRouteLayout>
      <CommunicationSetupScreen />
    </AuthRouteLayout>
  );
}
