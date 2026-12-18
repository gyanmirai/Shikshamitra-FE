import { forwardRef, useSyncExternalStore } from 'react';

function subscribe(callback: () => void) {
  window.addEventListener('popstate', callback);
  return () => window.removeEventListener('popstate', callback);
}
function location() { return window.location.pathname + window.location.search; }
export function usePathname() { return useSyncExternalStore(subscribe, location).split('?')[0]; }
export function useSearchParams() { return new URLSearchParams(useSyncExternalStore(subscribe, location).split('?')[1]); }
export function useParams() { return {}; }
function navigate(url: string, replace = false) {
  window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
export function useRouter() {
  return { push: (url: string) => navigate(url), replace: (url: string) => navigate(url, true), back: () => window.history.back(), refresh: () => window.location.reload() };
}
export default forwardRef<HTMLAnchorElement, React.ComponentProps<'a'>>(
  ({ children, href, onClick, ...props }, ref) => <a href={href} ref={ref} {...props} onClick={(event) => {
    onClick?.(event);
    if (href?.startsWith('/') && !event.defaultPrevented && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      navigate(href);
    }
  }}>{children}</a>
);
