import { getSession } from 'next-auth/react';

const MAX_HANDOFF_MS = 30_000;

type Lookup = {
  path: string;
  started: number;
  channel: BroadcastChannel;
  response: ReturnType<typeof getSession>;
  timeout: number;
};

let pending: Lookup | undefined;

// Auth.js supports a missing channel, but can't subscribe when the browser
// exposes the constructor and denies access to it.
export function openSessionChannel() {
  if (typeof BroadcastChannel === 'undefined') return null;
  try {
    return new BroadcastChannel('next-auth');
  } catch {
    return undefined;
  }
}

function detach() {
  const entry = pending;
  if (entry) {
    pending = undefined;
    window.clearTimeout(entry.timeout);
    window.removeEventListener('pagehide', discardHrSession);
  }
  return entry;
}

export function discardHrSession() {
  detach()?.channel.close();
}

export function startHrSession() {
  if (pending) return;
  const channel = openSessionChannel();
  if (!channel) return;

  // Listen before sending the request, including while the layout downloads.
  channel.onmessage = discardHrSession;
  window.addEventListener('pagehide', discardHrSession);
  const response = getSession({ broadcast: false });
  pending = {
    path: window.location.pathname,
    started: Date.now(),
    channel,
    response,
    timeout: window.setTimeout(discardHrSession, MAX_HANDOFF_MS),
  };
  response.catch(() => {
    if (pending?.response === response) discardHrSession();
  });
}

// Hand the same listener to the mounting provider so queued changes aren't lost.
export function takeHrSession() {
  const entry = detach();
  if (!entry) return undefined;
  if (entry.path !== window.location.pathname || Date.now() - entry.started >= MAX_HANDOFF_MS) {
    entry.channel.close();
    return undefined;
  }
  return entry;
}
