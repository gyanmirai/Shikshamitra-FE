import Stack from '@mui/material/Stack';
import { useState, useCallback } from 'react';
import Collapse from '@mui/material/Collapse';
import { useTheme } from '@mui/material/styles';

import { NavList } from './nav-list';
import { navSectionClasses } from '../classes';
import { navSectionCssVars } from '../css-vars';
import { NavUl, NavLi, Subheader } from '../styles';
import { InitialNavList } from '../initial-nav-list';

import type { NavGroupProps, NavSectionProps } from '../types';

// ----------------------------------------------------------------------

export function NavSectionVertical({
  sx,
  data,
  render,
  slotProps,
  enabledRootRedirect,
  cssVars: overridesVars,
  isSubLayout = false,
}: NavSectionProps) {
  const theme = useTheme();
  const cssVars = {
    ...navSectionCssVars.vertical(theme),
    ...overridesVars,
  };

  const [currentOpenMenu, setCurrentOpenMenu] = useState<{ action: string; depth: number }[]>([]);

  return (
    <Stack component="nav" className={navSectionClasses.vertical.root} sx={{ ...cssVars, ...sx }}>
      <InitialNavList singleItem={data?.length === 1 && data[0].items.length === 1}>
        {data?.map((group) => (
          <Group
            key={group.subheader ?? group.items[0].title}
            subheader={group.subheader}
            items={group.items}
            render={render}
            slotProps={slotProps}
            enabledRootRedirect={enabledRootRedirect}
            isSubLayout={isSubLayout}
            currentOpenMenu={currentOpenMenu}
            setCurrentOpenMenu={setCurrentOpenMenu}
          />
        ))}
      </InitialNavList>
    </Stack>
  );
}

// ----------------------------------------------------------------------

function Group({
  items,
  render,
  subheader,
  slotProps,
  enabledRootRedirect,
  isSubLayout = false,
  currentOpenMenu,
  setCurrentOpenMenu,
}: NavGroupProps) {
  const [open, setOpen] = useState(true);

  const handleToggle = useCallback(() => {
    setOpen((prev) => !prev);
  }, []);

  const renderContent = (
    <NavUl sx={{ gap: 'var(--nav-item-gap)' }}>
      {items.map((list) => (
        <NavList
          key={list.title}
          data={list}
          render={render}
          depth={1}
          slotProps={slotProps}
          enabledRootRedirect={enabledRootRedirect}
          isSubLayout={isSubLayout}
          currentOpenMenu={currentOpenMenu}
          setCurrentOpenMenu={setCurrentOpenMenu}
        />
      ))}
    </NavUl>
  );

  return (
    <NavLi>
      {subheader ? (
        <>
          <Subheader
            data-title={subheader}
            open={open}
            onClick={handleToggle}
            sx={slotProps?.subheader}
          >
            {subheader}
          </Subheader>

          <Collapse in={open}>{renderContent}</Collapse>
        </>
      ) : (
        renderContent
      )}
    </NavLi>
  );
}
