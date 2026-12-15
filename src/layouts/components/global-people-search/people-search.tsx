import type { MouseEvent, KeyboardEvent } from 'react';
import type { PeopleSearchScope } from 'src/redux/people-search-api';

import { useId, useRef, useState, useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

import { usePeopleSearch } from './use-people-search';
import { PeopleSearchField } from './people-search-field';
import { PeopleSearchLayout } from './people-search-layout';
import { PeopleSearchResults } from './people-search-results';

export type PeopleSearchProps = {
  owner: string;
  canSeeStudents: boolean;
  canSeeStaff: boolean;
  compact: boolean;
  academicYearId?: string;
};

export function PeopleSearch({
  owner,
  canSeeStudents,
  canSeeStaff,
  compact,
  academicYearId,
}: PeopleSearchProps) {
  const pathname = usePathname();
  const routeKey = `${pathname}?${useSearchParams()?.toString() ?? ''}`;
  const panelId = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [openRoute, setOpenRoute] = useState<string | null>(null);
  const open = openRoute === routeKey;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PeopleSearchScope>('all');
  const showFilters = canSeeStudents && canSeeStaff;
  const scope = showFilters ? filter : canSeeStudents ? 'students' : 'staff';
  const result = usePeopleSearch(owner, open, query, scope, academicYearId);
  const label = showFilters
    ? 'Search students or staff'
    : canSeeStudents
      ? 'Search students'
      : 'Search staff';

  useEffect(() => {
    function activate(event: globalThis.KeyboardEvent) {
      const { target } = event;
      if (
        compact ||
        event.key !== '/' ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        !(target instanceof HTMLElement) ||
        target.closest('input, textarea, select, [contenteditable], [role="dialog"]')
      )
        return;
      event.preventDefault();
      setOpenRoute(routeKey);
      field.current?.focus();
    }
    window.addEventListener('keydown', activate);
    return () => window.removeEventListener('keydown', activate);
  }, [compact, routeKey]);

  const openSearch = () => {
    setOpenRoute(routeKey);
  };
  const closeSearch = () => {
    setOpenRoute(null);
  };
  const updateQuery = (value: string) => {
    openSearch();
    setQuery(value);
  };
  const clearQuery = () => {
    setQuery('');
    field.current?.focus();
  };
  const select = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      !event.defaultPrevented &&
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey
    ) {
      closeSearch();
    }
  };
  const handleKey = (event: KeyboardEvent<HTMLElement>) => {
    if (!open) {
      if (event.target === field.current && (event.key === 'ArrowDown' || event.key === 'Enter')) {
        event.preventDefault();
        setOpenRoute(routeKey);
      }
      return;
    }
    if (event.key === 'Escape' && !compact) {
      event.preventDefault();
      closeSearch();
      field.current?.focus();
      return;
    }
    if (
      !['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key) ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const panel = document.getElementById(panelId);
    const rows = Array.from(
      panel?.querySelectorAll<HTMLAnchorElement>('[data-people-result]') ?? []
    );
    const focusedIndex = rows.indexOf(document.activeElement as HTMLAnchorElement);
    if (!rows.length || (focusedIndex < 0 && event.target !== field.current)) return;
    if (event.key === 'Enter') {
      const row = focusedIndex >= 0 ? rows[focusedIndex] : rows.length === 1 ? rows[0] : undefined;
      if (row) {
        event.preventDefault();
        row.click();
      }
      return;
    }
    event.preventDefault();
    if (event.key === 'ArrowDown') rows[Math.min(focusedIndex + 1, rows.length - 1)].focus();
    else (rows[focusedIndex - 1] ?? field.current)?.focus();
  };

  const searchField = (
    <PeopleSearchField
      label={label}
      query={query}
      compact={compact}
      panelId={panelId}
      open={open}
      inputRef={field}
      onOpen={openSearch}
      onQueryChange={updateQuery}
      onClear={clearQuery}
    />
  );
  const results = (
    <PeopleSearchResults
      id={panelId}
      showFilters={showFilters}
      compact={compact}
      scope={scope}
      onFilter={setFilter}
      onSelect={select}
      onClear={clearQuery}
      {...result}
    />
  );

  return (
    <PeopleSearchLayout
      compact={compact}
      label={label}
      open={open}
      panelId={panelId}
      anchor={anchor}
      searchField={searchField}
      results={results}
      onOpen={openSearch}
      onClose={closeSearch}
      handleKey={handleKey}
    />
  );
}
