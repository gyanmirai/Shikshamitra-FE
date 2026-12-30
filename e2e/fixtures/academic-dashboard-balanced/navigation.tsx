import { useMemo, forwardRef, useSyncExternalStore } from 'react';

const subscribe = (notify: () => void) => {
  window.addEventListener('popstate', notify);
  return () => window.removeEventListener('popstate', notify);
};

function navigate(url: string, replace = false) {
  const target = new URL(url, window.location.href);
  if (!replace && target.href === window.location.href) return;
  window.history[replace ? 'replaceState' : 'pushState']({}, '', target.href);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

const router = {
  push: (url: string) => navigate(url),
  replace: (url: string) => navigate(url, true),
  back: () => window.history.back(),
  refresh: () => window.location.reload(),
};

export function useSearchParams() {
  const search = useSyncExternalStore(subscribe, () => window.location.search);
  return useMemo(() => new URLSearchParams(search), [search]);
}
export const usePathname = () => useSyncExternalStore(subscribe, () => window.location.pathname);
export const useRouter = () => router;
export const useParams = () => ({});

export default forwardRef<HTMLAnchorElement, React.ComponentProps<'a'>>(
  ({ children, href, onClick, ...props }, ref) => (
    <a
      ref={ref}
      href={href}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!href || event.defaultPrevented || event.button !== 0 || event.metaKey ||
            event.ctrlKey || event.shiftKey || event.altKey) return;
        const target = new URL(href, window.location.href);
        if (target.origin === window.location.origin && target.pathname === window.location.pathname) {
          event.preventDefault();
          navigate(target.href);
        }
      }}
    >
      {children}
    </a>
  )
);
