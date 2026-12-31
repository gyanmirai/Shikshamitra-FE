'use client';

import type { RootState } from 'src/redux/store';
import type { NavSectionProps } from 'src/components/nav-section';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { useSelector } from 'react-redux';
import Divider from '@mui/material/Divider';
import { useSession } from 'next-auth/react';
import { dashboardPath } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';
import { Skeleton, Typography } from '@mui/material';
import { styled, useTheme } from '@mui/material/styles';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useGetTenantByIdQuery } from 'src/redux/tenant/tenantApi';
import {
  useAcademicPickerDeferred,
  useWorkspaceReadsDeferred,
} from 'src/components/auth-route-layout/initial-workspace-reads';

import { HeaderSection } from './header-section';
// import { Searchbar } from '../components/searchbar';
import { MenuButton } from '../components/menu-button';
import { SignInButton } from '../components/sign-in-button';
import { AccountDrawer } from '../components/account-drawer';
import { SettingsButton } from '../components/settings-button';
import { SchoolBrandingLogo } from '../components/school-branding-logo';
import { GlobalPeopleSearch } from '../components/global-people-search';
import { NotificationsDrawer } from '../components/notifications-drawer';
import { type WorkspacesPopoverProps } from '../components/workspaces-popover';
import GlobalAcademicSearch from '../components/global-academic-search/route-aware-search';

import type { HeaderSectionProps } from './header-section';
import type { AccountDrawerProps } from '../components/account-drawer';
import type { ContactsPopoverProps } from '../components/contacts-popover';
import type { LanguagePopoverProps } from '../components/language-popover';

// ----------------------------------------------------------------------

const StyledDivider = styled('span')(({ theme }) => ({
  width: 1,
  height: 10,
  flexShrink: 0,
  display: 'none',
  position: 'relative',
  alignItems: 'center',
  flexDirection: 'column',
  marginLeft: theme.spacing(2.5),
  marginRight: theme.spacing(2.5),
  backgroundColor: 'currentColor',
  color: theme.vars.palette.divider,
  '&::before, &::after': {
    top: -5,
    width: 3,
    height: 3,
    content: '""',
    flexShrink: 0,
    borderRadius: '50%',
    position: 'absolute',
    backgroundColor: 'currentColor',
  },
  '&::after': { bottom: -5, top: 'auto' },
}));

// ----------------------------------------------------------------------

export type HeaderBaseProps = HeaderSectionProps & {
  onOpenNav: () => void;
  data?: {
    nav?: NavSectionProps['data'];
    account?: AccountDrawerProps['data'];
    langs?: LanguagePopoverProps['data'];
    contacts?: ContactsPopoverProps['data'];
    workspaces?: WorkspacesPopoverProps['data'];
  };
  slots?: {
    navMobile?: {
      topArea?: React.ReactNode;
      bottomArea?: React.ReactNode;
    };
  };
  slotsDisplay?: {
    signIn?: boolean;
    account?: boolean;
    helpLink?: boolean;
    settings?: boolean;
    purchase?: boolean;
    contacts?: boolean;
    searchbar?: boolean;
    workspaces?: boolean;
    menuButton?: boolean;
    localization?: boolean;
    notifications?: boolean;
  };
};

export function HeaderBase({
  sx,
  data,
  slots,
  slotProps,
  onOpenNav,
  layoutQuery,
  slotsDisplay: {
    signIn = true,
    account = true,
    helpLink = true,
    settings = true,
    purchase = true,
    contacts = true,
    // searchbar = true,
    workspaces = true,
    menuButton = true,
    localization = true,
    notifications = true,
  } = {},
  ...other
}: HeaderBaseProps) {
  const theme = useTheme();
  const session: any = useSession();
  const { data: user } = session;
  const deferred = useWorkspaceReadsDeferred();
  const deferPicker = useAcademicPickerDeferred();
  const isHost = useSelector(
    (state: RootState) => state.auth.sessionContext?.accountMode === 'host'
  );

  const { data: tenantData, isLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetTenantByIdQuery,
    params: user?.profile?.tenantid,
    options: {
      skip: deferred || !user?.profile?.tenantid,
    },
  });
  const schoolName = isHost ? 'Platform administrator' : tenantData?.extraProperties?.InstituteName;

  return (
    <HeaderSection
      sx={sx}
      layoutQuery={layoutQuery}
      slots={{
        ...slots,
        leftAreaStart: slots?.leftAreaStart,
        leftArea: (
          <>
            {slots?.leftAreaStart}

            {/* -- Menu button -- */}
            {menuButton && (
              <MenuButton
                data-slot="menu-button"
                onClick={onOpenNav}
                sx={{
                  mr: { xs: 0, sm: 1 },
                  ml: -1,
                  flexShrink: 0,
                  [theme.breakpoints.up(layoutQuery)]: { display: 'none' },
                }}
              />
            )}

            {/* -- Logo -- */}
            <SchoolBrandingLogo tenantId={!isHost ? user?.profile?.tenantid : undefined} />

            {/* -- Divider -- */}
            <StyledDivider data-slot="divider" />

            {/* -- Workspace popover -- */}
            {/* {workspaces && <WorkspacesPopover data-slot="workspaces" data={data?.workspaces} />} */}
            {deferred || isLoading ? (
              <Box sx={{ width: 200, display: { xs: 'none', sm: 'block' } }}>
                <Skeleton animation="wave" />
              </Box>
            ) : (
              <Typography
                fontWeight={600}
                noWrap
                title={schoolName}
                sx={{ ml: 1.5, minWidth: 0, display: { xs: 'none', sm: 'block' } }}
              >
                {schoolName}
              </Typography>
            )}

            {slots?.leftAreaEnd}
          </>
        ),
        rightArea: (
          <>
            {slots?.rightAreaStart}
            {/* {searchbar && <GlobalSearch />} */}
            <Box
              data-area="right"
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: { xs: 0, sm: 1.5 },
                flex: { xs: '0 1 auto', sm: '0 0 auto' },
                minWidth: 0,
                maxWidth: '100%',
              }}
            >
              {/* -- Help link -- */}
              {helpLink && (
                <Link
                  data-slot="help-link"
                  href={dashboardPath}
                  component={RouterLink}
                  color="inherit"
                  sx={{ typography: 'subtitle2' }}
                >
                  Need help?
                </Link>
              )}

              {workspaces && !isHost && (
                <>
                  <GlobalPeopleSearch />
                  {deferPicker ? (
                    <Skeleton variant="rounded" height={56} sx={{ width: { xs: 136, md: 200 } }} />
                  ) : (
                    <GlobalAcademicSearch />
                  )}
                </>
              )}
              {/* Search Module is temporarily hidden.
              {searchbar && (
                <Searchbar
                  data-slot="searchbar"
                  data={data?.nav}
                  sx={{ display: { xs: 'none', sm: 'flex' } }}
                />
              )} */}

              {/* -- Language popover -- */}
              {/* {localization && <LanguagePopover data-slot="localization" data={data?.langs} />} */}

              {/* -- Notifications popover -- */}
              {notifications &&
                (deferred ? (
                  <Skeleton variant="circular" width={40} height={40} />
                ) : (
                  <NotificationsDrawer />
                ))}

              {/* -- Contacts popover -- */}
              {/* {contacts && <ContactsPopover data-slot="contacts" data={data?.contacts} />} */}

              {notifications && settings && (
                <Divider
                  component="span"
                  orientation="vertical"
                  aria-hidden="true"
                  sx={{ height: 20, flexShrink: 0, mx: { sm: -0.75 } }}
                />
              )}

              {/* -- Settings button -- */}
              {settings && <SettingsButton data-slot="settings" />}

              {/* -- Account drawer -- */}
              {account && (
                <AccountDrawer
                  data-slot="account"
                  data={data?.account}
                  institutionName={isHost ? undefined : schoolName}
                />
              )}

              {/* -- Sign in button -- */}
              {signIn && <SignInButton />}

              {/* -- Purchase button -- */}
              {/* {purchase && (
                <Button
                  data-slot="purchase"
                  variant="contained"
                  rel="noopener"
                  target="_blank"
                  href={paths.minimalStore}
                  sx={{
                    display: 'none',
                    [theme.breakpoints.up(layoutQuery)]: { display: 'inline-flex' },
                  }}
                >
                  Purchase
                </Button>
              )} */}
            </Box>

            {slots?.rightAreaEnd}
          </>
        ),
      }}
      slotProps={slotProps}
      {...other}
    />
  );
}
