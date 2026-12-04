import type { AlertProps } from '@mui/material';

import { toast } from 'sonner';
import COLORS from 'src/theme/core/colors.json';
import { stylesMode } from 'src/theme/styles/utils';
import { safeHrText } from 'src/screens/hr/recovery/hr-failure';
import { Alert, styled, AlertTitle, alertClasses } from '@mui/material';
import { isHrRecoveryVisible } from 'src/screens/hr/recovery/hr-recovery-events';
import {
  formatPermissionDenied,
  isPermissionDeniedMessage,
  isGenericPermissionMessage,
} from 'src/utils/permission-denied';

const WarningToastAlert = styled(Alert)({
  [`${stylesMode.light}.${alertClasses.filled}.${alertClasses.colorWarning}`]: {
    backgroundColor: COLORS.toast.warningLightBackground,
  },
});

const getToastAlertSx = (permissionDenied = false): AlertProps['sx'] => ({
  display: 'flex',
  alignItems: 'center',
  width: 'fit-content',
  maxWidth: '100%',
  minHeight: 52,
  boxSizing: 'border-box',
  '& .MuiAlert-message': {
    flex: '0 1 auto',
    width: 'auto',
    minWidth: 0,
    maxWidth: '100%',
    overflowWrap: 'anywhere',
  },
  '& .MuiAlert-action': {
    alignItems: 'center',
    ...(permissionDenied && {
      '& button': { minWidth: 44, minHeight: 44 },
    }),
  },
});

const toastLayout = {
  style: {
    width: 'fit-content',
    maxWidth: 'min(420px, calc(100vw - 32px))',
    minHeight: 52,
    height: 'auto',
  },
};

type ToastOptions<Message = React.ReactNode> = {
  message: Message;
  alertProps?: AlertProps | ((t: string | number) => AlertProps);
  toasterId?: string;
};

export const shikshaMitraToast = {
  dismiss: (id?: string | number) => toast.dismiss(id),
  error: ({ message, alertProps, toasterId }: ToastOptions) => {
    // HR mutation failures already own persistent, accessible feedback. Do not announce
    // the same request again through legacy catch/helper toasts while that dialog is open.
    if (isHrRecoveryVisible()) return 'hr-recovery-dialog';
    if (
      typeof window !== 'undefined' &&
      window.location.pathname.startsWith('/hr/') &&
      typeof message === 'string'
    ) {
      message =
        safeHrText(message) ?? 'The request could not be completed. Review the form and try again.';
    }
    const resolvedMessage =
      typeof message === 'string' && isGenericPermissionMessage(message)
        ? formatPermissionDenied()
        : message;
    const permissionDenied =
      typeof resolvedMessage === 'string' && isPermissionDeniedMessage(resolvedMessage);
    return toast.custom(
      (t) => {
        if (typeof alertProps === 'function') {
          alertProps = alertProps(t);
        }
        return (
          <Alert
            severity={permissionDenied ? 'warning' : 'error'}
            variant={permissionDenied ? 'standard' : 'filled'}
            onClose={() => {
              toast.dismiss(t);
            }}
            sx={getToastAlertSx(permissionDenied)}
            {...alertProps}
          >
            {permissionDenied && <AlertTitle>Access required</AlertTitle>}
            {resolvedMessage}
          </Alert>
        );
      },
      {
        toasterId,
        ...toastLayout,
        ...(permissionDenied && {
          id: `permission:${toasterId ? `${toasterId}:` : ''}${String(resolvedMessage)}`,
          duration: 10000,
        }),
      }
    );
  },
  success: ({ message, alertProps, toasterId }: ToastOptions) => {
    const render = (t: string | number) => {
      if (typeof alertProps === 'function') {
        alertProps = alertProps(t);
      }
      return (
        <Alert
          severity="success"
          variant="filled"
          onClose={() => {
            toast.dismiss(t);
          }}
          sx={getToastAlertSx()}
          {...alertProps}
        >
          {message}
        </Alert>
      );
    };
    return toast.custom(render, { toasterId, ...toastLayout });
  },
  info: ({
    message,
    alertProps,
    toasterId,
  }: ToastOptions<React.ReactNode | ((t: string | number) => React.ReactNode)>) => {
    const render = (t: string | number) => {
      const resolvedMessage = typeof message === 'function' ? message(t) : message;
      if (typeof alertProps === 'function') {
        alertProps = alertProps(t);
      }
      return (
        <Alert
          severity="info"
          variant="filled"
          onClose={() => {
            toast.dismiss(t);
          }}
          sx={getToastAlertSx()}
          {...alertProps}
        >
          {resolvedMessage}
        </Alert>
      );
    };
    return toast.custom(render, { toasterId, ...toastLayout });
  },
  warning: ({ message, alertProps, toasterId }: ToastOptions) => {
    const render = (t: string | number) => {
      if (typeof alertProps === 'function') {
        alertProps = alertProps(t);
      }
      return (
        <WarningToastAlert
          severity="warning"
          variant="filled"
          onClose={() => {
            toast.dismiss(t);
          }}
          sx={getToastAlertSx()}
          {...alertProps}
        >
          {message}
        </WarningToastAlert>
      );
    };
    return toast.custom(render, { toasterId, ...toastLayout });
  },

  promise: (
    promise: Promise<any>,
    {
      pending,
      success,
      error,
    }: { pending?: React.ReactNode; success?: React.ReactNode; error?: React.ReactNode }
  ) =>
    toast.promise(promise, {
      loading: pending,
      success,
      error,
    }),
};
