import type { ReactNode, ReactElement } from 'react';
import type { MenuListProps } from '@mui/material/MenuList';

import { styled } from '@mui/material/styles';
import MenuItem from '@mui/material/MenuItem';
import MenuList from '@mui/material/MenuList';
import { useState, Children, useEffect, forwardRef, cloneElement, isValidElement } from 'react';

import { SearchHeader } from './search-header';

type OptionProps = {
  children?: ReactNode;
  primary?: ReactNode;
  secondary?: ReactNode;
  title?: string;
  label?: ReactNode;
  role?: string;
  selected?: boolean;
  'aria-label'?: string;
  'aria-selected'?: string;
  'data-value'?: unknown;
};

type Props = MenuListProps & { ownerState?: { open?: boolean } };

export const SelectMenuList = styled(MenuList)({ outline: 0 });

function optionText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(optionText).join(' ');
  if (!isValidElement<OptionProps>(node)) return '';

  const { children, primary, secondary, title, label, 'aria-label': accessibleLabel } = node.props;
  return [
    accessibleLabel,
    title,
    optionText(children),
    optionText(primary),
    optionText(secondary),
    optionText(label),
  ]
    .filter(Boolean)
    .join(' ');
}

function isGroupHeading(child: ReactElement<OptionProps>) {
  return Boolean((child.type as { muiSkipListHighlight?: boolean }).muiSkipListHighlight);
}

function filterOptions(children: ReactNode, query: string) {
  const filtered: ReactNode[] = [];
  let heading: ReactElement<OptionProps> | undefined;
  let headingShown = false;

  Children.toArray(children).forEach((child) => {
    if (!isValidElement<OptionProps>(child)) return;
    if (isGroupHeading(child)) {
      heading = child;
      headingShown = false;
      return;
    }

    const matches = (optionText(child) || String(child.props['data-value'] ?? ''))
      .toLocaleLowerCase()
      .includes(query);
    const matchesGroup = heading && optionText(heading).toLocaleLowerCase().includes(query);
    if (
      matches ||
      matchesGroup ||
      child.props.selected ||
      child.props['aria-selected'] === 'true'
    ) {
      if (heading && !headingShown) {
        filtered.push(heading);
        headingShown = true;
      }
      filtered.push(child);
    }
  });

  return filtered;
}

export const SearchableMenuList = forwardRef<HTMLUListElement, Props>(
  ({ children, ownerState, ...props }, ref) => {
    const [query, setQuery] = useState('');
    const [label, setLabel] = useState<string>();
    const isSelect = props.role === 'listbox';
    const isChoiceMenu = Children.toArray(children).some(
      (child) => isValidElement<OptionProps>(child) && child.props.selected !== undefined
    );
    const hasSearchHeader = Children.toArray(children).some(
      (child) => isValidElement(child) && child.type === SearchHeader
    );
    const searchable = (isSelect || isChoiceMenu) && !hasSearchHeader;
    const open = ownerState?.open ?? true;
    const { id: listId, 'aria-labelledby': labelledBy, 'aria-label': accessibleLabel } = props;

    useEffect(() => {
      if (!searchable) return;
      if (!open) {
        setQuery('');
        return;
      }

      const labelText = labelledBy
        ?.split(' ')
        .map((id) => document.getElementById(id)?.textContent?.trim())
        .filter(Boolean)
        .join(' ');
      const trigger = Array.from(document.querySelectorAll<HTMLElement>('[role="combobox"]')).find(
        (element) => element.getAttribute('aria-controls') === listId
      );
      const fieldLabel = labelText || accessibleLabel || trigger?.getAttribute('aria-label');
      setLabel(fieldLabel?.replace(/\s*\*$/, '') || undefined);
    }, [searchable, open, listId, labelledBy, accessibleLabel]);

    if (!searchable) {
      return (
        <SelectMenuList {...props} ref={ref}>
          {children}
        </SelectMenuList>
      );
    }

    const normalizedQuery = query.trim().toLocaleLowerCase();
    const options = Children.toArray(children).map((child) =>
      isValidElement<OptionProps>(child) && isGroupHeading(child)
        ? cloneElement(child, { role: 'presentation', 'aria-selected': undefined })
        : child
    );
    const visibleOptions = normalizedQuery ? filterOptions(options, normalizedQuery) : options;

    return (
      <SelectMenuList
        {...props}
        ref={ref}
        autoFocus={false}
        autoFocusItem={false}
        sx={[
          {
            minWidth: 160,
            maxHeight: 'min(320px, calc(100dvh - 96px))',
            overflowY: 'auto',
            scrollbarWidth: 'thin',
            '& .MuiMenuItem-root': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
          },
          ...(Array.isArray(props.sx) ? props.sx : [props.sx]),
        ]}
      >
        {open && <SearchHeader label={label} value={query} onChange={setQuery} />}
        {Children.count(visibleOptions) ? (
          visibleOptions
        ) : (
          <MenuItem disabled role={isSelect ? 'option' : 'menuitem'}>
            {normalizedQuery ? 'No results found' : 'No options available'}
          </MenuItem>
        )}
      </SelectMenuList>
    );
  }
);
SearchableMenuList.displayName = 'SearchableMenuList';
