import { useSearchParams } from 'next/navigation';
import { useUrlFilterValue } from 'src/hooks/use-url-filter-value';
import { guardAcademicContextChange } from 'src/hooks/academic-context-change';

// The client owns paging and filters. Keep the controls and shareable URL in sync
// without asking Next to render the route again on every keystroke.
export function useLibraryListLocation() {
  const location = useSearchParams();
  const [raw, setRaw] = useUrlFilterValue(location.toString());
  const params = new URLSearchParams(raw);
  const replace = (next: URLSearchParams) => {
    const query = next.toString();
    if (query === raw) return;
    const proceed = () => {
      const url = new URL(window.location.href);
      url.search = query;
      window.history.replaceState(null, '', url);
      setRaw(query);
    };
    if (!guardAcademicContextChange(proceed)) proceed();
  };
  return { params, replace };
}
