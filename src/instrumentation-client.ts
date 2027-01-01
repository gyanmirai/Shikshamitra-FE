import { isHrWorkspace } from './constants/hr-workspace';
import { startHrSession, discardHrSession } from './app/initial-hr-session';

// Run before hydration on a direct HR document only. Client transitions already
// have a mounted SessionProvider, and public pages must not start a private read.
if (isHrWorkspace(window.location.pathname)) startHrSession();

export function onRouterTransitionStart() {
  discardHrSession();
}
