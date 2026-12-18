import AuthRouteLayout from 'src/components/auth-route-layout';
import TransportSetupScreen from 'src/screens/transport/setup';

export const dynamic = 'force-dynamic';

export default function TransportSetupPage() {
  return <AuthRouteLayout><TransportSetupScreen /></AuthRouteLayout>;
}
