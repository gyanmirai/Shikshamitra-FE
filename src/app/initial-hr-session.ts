import { getSession } from 'next-auth/react';

const MAX_HANDOFF_MS = 30_000;

type SessionRead = {
  path: string;
  started: number;
  channel: BroadcastChannel;
  response: ReturnType<typeof getSession>;
  controller?: AbortController;
};

type Lookup = SessionRead & { timeout: number };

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
  const entry = detach();
  entry?.channel.close();
  entry?.controller?.abort();
}

export function startHrSession() {
  if (pending) return;
  const script = document.getElementById('hr-session-start') as
    | (HTMLScriptElement & { takeSession?: () => SessionRead })
    | null;
  const read = script?.takeSession?.();
  const path = window.location.pathname;
  const started = read?.started ?? Date.now();
  const remaining = MAX_HANDOFF_MS - (Date.now() - started);
  if (read && (path !== read.path || remaining <= 0)) {
    read.channel.close();
    read.controller?.abort();
    return;
  }
  const channel = read?.channel ?? openSessionChannel();
  if (!channel) return;

  // Listen before sending the request, including while the layout downloads.
  channel.onmessage = discardHrSession;
  window.addEventListener('pagehide', discardHrSession);
  const response = read?.response ?? getSession({ broadcast: false });
  pending = {
    path,
    started,
    channel,
    response,
    controller: read?.controller,
    timeout: window.setTimeout(discardHrSession, remaining),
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
    entry.controller?.abort();
    return undefined;
  }
  return entry;
}
