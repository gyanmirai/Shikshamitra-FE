import { attendanceTrackingPath } from 'src/constants/hr-workspace';

// This runs while parsing a direct register document, before even the Next.js
// runtime arrives. Only constant code goes into HTML. Keep the response in a
// closure until client instrumentation takes ownership of the same listener.
const source = `(() => {
  const path = location.pathname;
  if (path !== '${attendanceTrackingPath}' && path !== '${attendanceTrackingPath}/') return;
  const script = document.currentScript;
  if (!script || !window.BroadcastChannel) return;
  let channel;
  try { channel = new BroadcastChannel('next-auth'); } catch { return; }
  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(discard, 30000);
  function detach() {
    delete script.takeSession;
    clearTimeout(timeout);
    window.removeEventListener('pagehide', discard);
  }
  function discard() {
    detach();
    channel.close();
    controller.abort();
  }
  channel.onmessage = discard;
  window.addEventListener('pagehide', discard);
  const response = fetch('/api/auth/session', {
    headers: { 'Content-Type': 'application/json' },
    mode: 'same-origin', redirect: 'error', cache: 'no-store',
    signal: controller.signal, priority: 'high'
  }).then(r => {
    if (!r.ok) throw new Error('Unable to load the session');
    return r.json();
  });
  script.takeSession = () => {
    detach();
    return { path, started, channel, response, controller };
  };
  response.catch(() => { if (script.takeSession) discard(); });
})();`;

export function HrSessionScript() {
  if (process.env.NEXT_PUBLIC_BASE_PATH) return null;
  return <script id="hr-session-start" dangerouslySetInnerHTML={{ __html: source }} />;
}
