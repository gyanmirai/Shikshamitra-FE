// The router waits for the global error boundary before it can hydrate any
// provider. Include the tiny boundary in the entry instead of a late request.
import './app/global-error';
import { isHrWorkspace } from './constants/hr-workspace';
import { startHrSession, discardHrSession } from './app/initial-hr-session';

// Run before hydration on a direct HR document only. Client transitions already
// have a mounted SessionProvider, and public pages must not start a private read.
if (isHrWorkspace(window.location.pathname)) startHrSession();

export function onRouterTransitionStart() {
  discardHrSession();
}
