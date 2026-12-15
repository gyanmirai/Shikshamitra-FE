import { useSyncExternalStore } from 'react';

export * from '../cash-management/mock-navigation';

// Keep the fixture's router snapshot separate from the browser URL, like the App Router.
let routerUrl = window.location.href;
window.addEventListener('popstate', () => {
  routerUrl = window.location.href;
});

window.history.replaceState({ __NA: true }, '');
for (const method of ['pushState', 'replaceState'] as const) {
  const updateHistory = window.history[method].bind(window.history);
  window.history[method] = (state, title, url) => {
    const internalWrite = state?.__NA || state?._N;
    updateHistory(internalWrite ? state : { ...state, __NA: true }, title, url);
    if (!internalWrite && url) window.dispatchEvent(new PopStateEvent('popstate'));
  };
}

const subscribe = (listener: () => void) => {
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
};
const useRouterUrl = () => new URL(useSyncExternalStore(subscribe, () => routerUrl));
export const usePathname = () => useRouterUrl().pathname;
export const useSearchParams = () => useRouterUrl().searchParams;
