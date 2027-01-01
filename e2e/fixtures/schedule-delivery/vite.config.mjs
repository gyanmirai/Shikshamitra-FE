import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(root, '../../..');
const scheduleId = 'qa-schedule';
const occurrenceKey = '2026-12-25';
const base = {
  recipientType: 'Employee',
  channel: 3,
  notificationType: 'Invited',
  lastAttemptAt: '2026-12-25T05:00:00Z',
};
const rows = [
  {
    ...base,
    id: 'sending-1',
    recipientName: 'Pending Parent',
    studentName: 'Pending Student',
    recipientType: 'ParentGuardian',
    className: 'Std 8',
    divisionName: '8-A',
    status: 'Sending',
    canRetry: false,
  },
  {
    ...base,
    id: 'sent-1',
    recipientName: 'Example Parent',
    studentName: 'Example Student',
    recipientType: 'ParentGuardian',
    className: 'Std 8',
    divisionName: '8-A',
    status: 'Sent',
    sentAt: base.lastAttemptAt,
    canRetry: false,
  },
  ...['One', 'Two', 'Three'].map((name) => ({
    ...base,
    id: `failed-${name.toLowerCase()}`,
    recipientName: `QA Retry ${name}`,
    studentName: `Example Student ${name}`,
    recipientType: 'ParentGuardian',
    className: 'Std 8',
    divisionName: '8-A',
    status: 'Failed',
    failureReason: 'Synthetic transient failure',
    canRetry: true,
  })),
  {
    ...base,
    id: 'uncertain',
    recipientName: 'QA Unconfirmed',
    status: 'Failed',
    failureReason: 'Acceptance could not be confirmed.',
    canRetry: false,
  },
];

function schedule() {
  return {
    id: scheduleId,
    title: 'QA Delivery Test',
    state: 'Completed',
    kind: 'Meeting',
    date: { key: occurrenceKey, start: '2026-12-25T05:30:00Z', end: '2026-12-25T06:00:00Z' },
    recurring: false,
    canManage: true,
    version: 'qa',
    invitees: rows.length,
    location: 'QA only',
    timeZone: 'Asia/Kolkata',
    allDay: false,
    deliveryOccurrenceKey: occurrenceKey,
    sendingCount: rows.filter((row) => row.status === 'Sending').length,
    sentCount: rows.filter((row) => row.status === 'Sent').length,
    failedCount: rows.filter((row) => row.status === 'Failed').length,
  };
}

const send = (res, code, payload) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
};

export default defineConfig({
  root,
  cacheDir: path.join(os.tmpdir(), 'shikshamitra-schedule-delivery-vite-cache'),
  publicDir: path.join(repo, 'public'),
  resolve: {
    alias: [
      { find: 'next/navigation', replacement: path.join(root, '../academic-setup/navigation.tsx') },
      { find: 'next/link', replacement: path.join(root, '../academic-setup/navigation.tsx') },
      { find: 'next-auth/react', replacement: path.join(root, '../academic-setup/auth.ts') },
      { find: 'src', replacement: path.join(repo, 'src') },
    ],
  },
  define: {
    'process.env': JSON.stringify({ NEXT_PUBLIC_API_URL: '', BUILD_STATIC_EXPORT: 'false' }),
  },
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 4330, strictPort: true, fs: { allow: [repo] } },
  plugins: [
    {
      name: 'synthetic-schedule-delivery-api',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const url = new URL(req.url, 'http://127.0.0.1:4330');
          const basePath = '/api/communication/schedules';
          if (!url.pathname.startsWith('/api/')) return next();
          if (req.method === 'GET' && url.pathname === '/api/communication/documents') {
            const name = { 'sample.pdf': 'Sports Schedule.pdf', 'consent.pdf': 'Consent & Details.pdf' }[url.searchParams.get('file')];
            if (!name) return send(res, 404, { detail: 'Unknown synthetic file.' });
            res.writeHead(200, { 'Content-Type': 'text/plain' });
            return res.end(`Synthetic document: ${name}`);
          }
          if (req.method === 'GET' && url.pathname === basePath) {
            return send(res, 200, {
              items: [schedule()],
              totalCount: 1,
              counts: { Completed: 1, All: 1 },
            });
          }
          const announcementDelivery = url.pathname === '/api/announcements/qa-announcement/deliveries';
          if (req.method === 'GET' && (url.pathname === `${basePath}/${scheduleId}/deliveries` || announcementDelivery)) {
            if (
              url.searchParams.get('academicYearId') !== 'qa-year' ||
              (!announcementDelivery && url.searchParams.get('occurrenceKey') !== occurrenceKey)
            ) {
              return send(res, 400, { detail: 'Incorrect occurrence context.' });
            }
            const status = url.searchParams.get('status');
            const search = (url.searchParams.get('search') || '').toLowerCase();
            const matching = rows.filter(
              (row) => row.status === status && (row.recipientName.toLowerCase().includes(search) || row.studentName?.toLowerCase().includes(search))
            );
            const first = Number(url.searchParams.get('skipCount') || 0);
            const pageSize = Number(url.searchParams.get('maxResultCount') || 10);
            return send(res, 200, {
              items: matching.slice(first, first + pageSize),
              totalCount: matching.length,
              retryableCount: rows.filter((row) => row.status === status && row.canRetry).length,
            });
          }
          if (
            req.method === 'POST' &&
            url.pathname === `${basePath}/${scheduleId}/deliveries/retry`
          ) {
            let raw = '';
            for await (const chunk of req) raw += chunk;
            const body = JSON.parse(raw);
            if (body.academicYearId !== 'qa-year' || body.occurrenceKey !== occurrenceKey) {
              return send(res, 400, { detail: 'Incorrect retry occurrence context.' });
            }
            const eligible = rows.filter(
              (row) =>
                row.status === 'Failed' &&
                row.canRetry &&
                (!body.attemptId || row.id === body.attemptId)
            );
            for (const row of eligible) {
              row.status = 'Sending';
              row.canRetry = false;
              row.failureReason = null;
              row.lastAttemptAt = new Date().toISOString();
            }
            setTimeout(() => {
              for (const row of eligible) {
                row.status = 'Sent';
                row.sentAt = new Date().toISOString();
              }
            }, 1200);
            console.log(
              `Synthetic retry: ${body.attemptId ?? 'all eligible'}; ${eligible.length} accepted`
            );
            return send(res, 200, eligible.length);
          }
          return send(res, 404, { detail: 'Unexpected fixture API request.' });
        });
      },
    },
  ],
});
