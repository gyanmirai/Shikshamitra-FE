'use client';

import { useLayoutEffect } from 'react';
import Portal from '@mui/material/Portal';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';

import { Iconify } from '../iconify';
import { StyledToaster } from './styles';
import { toasterClasses } from './classes';
import { resolveToastPosition } from '../toast/toast-preferences';
import { clearScopedToasts, setToastVisibleLimit } from '../toast';
import { useToastPreferences } from '../toast/toast-preferences-provider';

// ----------------------------------------------------------------------

export function Snackbar({ id }: { id?: string }) {
  const { preferences } = useToastPreferences();
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down('sm'));
  const position = resolveToastPosition(preferences.position, theme.direction, narrow);
  const centered = position === 'middle-center';
  // Sonner stacks from an edge. Center its front toast and keep the stack below it.
  const topOffset = centered
    ? 'calc(50% - var(--front-toast-height, 0px) / 2)'
    : 'max(16px, env(safe-area-inset-top))';

  useLayoutEffect(() => {
    if (!id) setToastVisibleLimit(narrow ? 1 : 4);
  }, [id, narrow]);

  useLayoutEffect(() => {
    if (!id) return undefined;
    return () => clearScopedToasts(id);
  }, [id]);

  return (
    <Portal disablePortal={Boolean(id)}>
      <StyledToaster
        id={id}
        expand
        gap={1}
        closeButton
        offset={{
          top: topOffset,
          right: 'max(16px, env(safe-area-inset-right))',
          bottom: 'max(16px, env(safe-area-inset-bottom))',
          left: 'max(16px, env(safe-area-inset-left))',
        }}
        mobileOffset={{
          top: topOffset,
          bottom: 'max(16px, env(safe-area-inset-bottom))',
          left: 16,
          right: 16,
        }}
        duration={preferences.displayTimeMs ?? Infinity}
        visibleToasts={4}
        position={centered ? 'top-center' : position}
        dir={theme.direction}
        className={toasterClasses.root}
        toastOptions={{
          unstyled: true,
          closeButtonAriaLabel: 'Dismiss notification',
          classNames: {
            toast: toasterClasses.toast,
            icon: toasterClasses.icon,
            // content
            content: toasterClasses.content,
            title: toasterClasses.title,
            description: toasterClasses.description,
            // button
            actionButton: toasterClasses.actionButton,
            cancelButton: toasterClasses.cancelButton,
            closeButton: toasterClasses.closeButton,
            // state
            default: toasterClasses.default,
            info: toasterClasses.info,
            error: toasterClasses.error,
            success: toasterClasses.success,
            warning: toasterClasses.warning,
          },
        }}
        icons={{
          loading: <span className={toasterClasses.loadingIcon} />,
          info: <Iconify className={toasterClasses.iconSvg} icon="solar:info-circle-bold" />,
          success: <Iconify className={toasterClasses.iconSvg} icon="solar:check-circle-bold" />,
          warning: <Iconify className={toasterClasses.iconSvg} icon="solar:danger-triangle-bold" />,
          error: <Iconify className={toasterClasses.iconSvg} icon="solar:danger-bold" />,
        }}
      />
    </Portal>
  );
}
