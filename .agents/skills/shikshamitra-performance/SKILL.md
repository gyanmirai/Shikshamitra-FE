---
name: shikshamitra-performance
description: >-
  Use when planning, implementing, or reviewing ShikshaMitra frontend changes
  that affect Next.js routes, React rendering, RTK Query, page loading,
  bundles, or responsiveness.
---

# ShikshaMitra Frontend Performance

Plan for the first useful screen and the actions users wait for.

## Plan before implementation

- Identify the affected route, user action, or endpoint. Trace the path through the browser, API, and database as applicable. List what must finish before the user sees useful content or completes the action.
- For a new feature, plan what loads first, which requests depend on each other, and how much data each request can return. For an existing performance issue, capture a baseline and locate the largest delay before choosing a fix.
- Match verification to the change. A small UI edit needs a focused check for added requests or rendering work. A new dashboard, large list, or latency fix needs measurement on representative data.
- Preserve authorization, tenant isolation, UserScope, audit records, transaction guarantees, and existing API contracts.

## Frontend guidance

Follow the installed Next.js docs, the frontend repo's agent guide, and the existing screen and API patterns. [Frontend AGENTS.md](../../../AGENTS.md) · [Frontend patterns](../shikshamitra-fe-patterns/SKILL.md)

| Area | Guidance |
| --- | --- |
| Next.js and React | Keep client boundaries narrow where the auth and Redux setup permits. Use route loading states or Suspense boundaries where secondary content can load independently of the main screen. |
| Requests | Start independent critical requests together. Reuse the owning module's RTK Query endpoints and cache behavior. Skip requests until inputs are ready, debounce server-backed search, and invalidate the records or lists a mutation affects. Verify that tenant or account switches clear or isolate scoped results. |
| Lists and dashboards | Use server-side filtering, sorting, and pagination for large datasets. Request server-calculated totals for the full filtered dataset. Load optional tabs, drawers, and details when needed. Consider virtualization when rendering a bounded page still causes a measurable delay. |
| JavaScript and rendering | Defer heavy charts, editors, and export libraries outside the first user action. Keep React state close to where it is used. Use the React Profiler to justify memoization for rendering bottlenecks. Measure bundle changes with tooling compatible with the repo's Webpack production build. |
| Verification | Use a production build for timing comparisons. Measure the change using time to useful content, critical request count, transferred JavaScript, or interaction delay. Check representative desktop and mobile conditions. |

When real-user data is available, use the Core Web Vitals benchmarks at the 75th percentile for mobile and desktop separately. Aim for LCP ≤ 2.5 s, INP ≤ 200 ms, and CLS ≤ 0.1. On authenticated screens, also time the action users wait for, such as opening a roster or applying a filter. [Next.js production guide](https://nextjs.org/docs/app/guides/production-checklist) · [RTK Query cache behavior](https://redux.js.org/toolkit/rtk-query/usage/cache-behavior) · [Core Web Vitals](https://web.dev/articles/vitals)

## Definition of done

- For a performance improvement, report comparable before-and-after measurements, the bottleneck, and the change that addressed it.
- For a new performance-sensitive feature, measure the critical flow against its target. Check relevant risks such as duplicate requests, incorrect pagination totals, and stale data after account switching.
- For a cross-layer change, trace the browser action to the measured API. Mocked Playwright tests can confirm request behavior. Use a production-like API run to verify latency. Follow the repo's final browser smoke-test rule when browser validation is in scope.
- If evidence is unavailable, report the observation or missing measurement and its impact on the result.

### Example

For a new employee directory, load the first page and visible filters on entry. Fetch employee details when the user opens a row. Verify initial request count, time to the first usable page on representative data, filtered totals, and scoped results after account switching.
