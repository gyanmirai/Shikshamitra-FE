import type { AlertProps } from '@mui/material';

import { toast } from 'sonner';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import { safeHrText } from 'src/screens/hr/recovery/hr-failure';
import { isHrRecoveryVisible } from 'src/screens/hr/recovery/hr-recovery-events';
import {
  formatPermissionDenied,
  isPermissionDeniedMessage,
  isGenericPermissionMessage,
} from 'src/utils/permission-denied';

import { ToastCard } from './toast-card';
import { toasterClasses } from '../snackbar/classes';
import { createToastQueue } from './toast-queue';
import { createToastLifecycle } from './toast-lifecycle';
import { getToastPresentation, defaultToastPreferences } from './toast-preferences';
import { getActiveToastPreferences } from './toast-preferences-store';

import type { ToastAction } from './toast-card';

const getToastAlertSx = (permissionDenied = false, compact = false): AlertProps['sx'] => ({
  display: 'flex',
  flexWrap: compact ? 'nowrap' : 'wrap',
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
    py: 0.25,
    ...(permissionDenied && {
      '& button': { minWidth: 44, minHeight: 44 },
    }),
  },
});

const toastLayout = {
  className: toasterClasses.custom,
  style: {
    width: 'fit-content',
    maxWidth: 'min(420px, calc(100vw - 32px))',
    minHeight: 52,
    height: 'auto',
  },
};

type ToastId = string | number;
type Severity = 'info' | 'success' | 'warning' | 'error';
type ToastOptions<Message = React.ReactNode> = {
  message: Message;
  alertProps?: AlertProps | ((id: ToastId) => AlertProps);
  toasterId?: string;
  dedupeKey?: string;
  action?: ToastAction;
  compact?: boolean;
};

type InfoToastOptions = ToastOptions<React.ReactNode | ((id: ToastId) => React.ReactNode)>;

const queue = createToastQueue(4);
let sequence = 0;

function dismiss(id?: ToastId) {
  const result = toast.dismiss(id);
  if (id === undefined) queue.clear();
  else queue.release(id);
  return result;
}

export const setToastVisibleLimit = queue.setVisibleLimit;
export const clearScopedToasts = (scope: string) => queue.clearScope(scope, toast.dismiss);
export const clearPreviousRouteToastActions = (path: string) =>
  queue.removeActionsFromPreviousRoutes(path, toast.dismiss);

function showToast(
  severity: Severity,
  {
    message,
    alertProps,
    toasterId,
    dedupeKey,
    action,
    compact,
  }: ToastOptions<React.ReactNode | ((id: ToastId) => React.ReactNode)>
) {
  if (severity === 'error' && isHrRecoveryVisible()) return 'hr-recovery-dialog';
  if (
    severity === 'error' &&
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/hr/') &&
    typeof message === 'string'
  ) {
    message =
      safeHrText(message) ?? 'The request could not be completed. Review the form and try again.';
  }
  if (severity === 'error' && typeof message === 'string' && isGenericPermissionMessage(message)) {
    message = formatPermissionDenied();
  }
  const permissionDenied =
    severity === 'error' && typeof message === 'string' && isPermissionDeniedMessage(message);
  const identity = dedupeKey ?? (permissionDenied ? `permission:${String(message)}` : undefined);
  const id = `managed-toast:${(sequence += 1)}`;
  return queue.add({
    id,
    scope: toasterId,
    dedupeKey: identity,
    actionPath: action && typeof window !== 'undefined' ? window.location.pathname : undefined,
    show: () =>
      displayToast(id, severity, { message, alertProps, toasterId, action, compact }, permissionDenied),
  });
}

function displayToast(
  id: ToastId,
  severity: Severity,
  { message, alertProps, toasterId, action, compact }: InfoToastOptions,
  permissionDenied: boolean
) {
  const savedPreferences = getActiveToastPreferences();
  const preferences = compact
    ? {
        ...savedPreferences,
        buttonMode: 'none' as const,
        displayTimeMs: savedPreferences.displayTimeMs ?? defaultToastPreferences.displayTimeMs,
      }
    : savedPreferences;
  const presentation = getToastPresentation(preferences, Boolean(action));
  const lifecycle = createToastLifecycle();

  toast.custom(
    () => {
      const resolvedMessage = typeof message === 'function' ? message(id) : message;
      const overrides = typeof alertProps === 'function' ? alertProps(id) : alertProps;
      return (
        <ToastCard
          key={id}
          message={
            <>
              {permissionDenied && <AlertTitle>Access required</AlertTitle>}
              {resolvedMessage}
            </>
          }
          buttonMode={preferences.buttonMode}
          durationMs={presentation.duration}
          lifecycle={lifecycle}
          action={action}
          alertProps={{
            severity: permissionDenied ? 'warning' : severity,
            variant: permissionDenied ? 'standard' : 'filled',
            sx: getToastAlertSx(permissionDenied, compact),
            ...overrides,
          }}
          onDismiss={() => dismiss(id)}
        />
      );
    },
    {
      toasterId,
      ...toastLayout,
      ...(compact && {
        style: {
          ...toastLayout.style,
          width: 'max-content',
          maxWidth: 'min(520px, calc(100vw - 32px))',
        },
      }),
      id,
      duration: Infinity,
      dismissible: !presentation.showAction,
      onDismiss: () => queue.release(id),
    }
  );
}

export const shikshaMitraToast = {
  show: ({ severity = 'info', ...request }: ToastOptions & { severity?: Severity }) => {
    const id = showToast(severity, request);
    return { dismiss: () => dismiss(id) };
  },
  dismiss,
  error: (request: ToastOptions) => showToast('error', request),
  success: (request: ToastOptions) => showToast('success', request),
  info: (request: InfoToastOptions) => showToast('info', request),
  // The workflow owns the deadline and controls when the Undo window closes.
  undo: (render: (id: ToastId) => React.ReactElement) =>
    toast.custom(
      (id) => (
        <Alert severity="info" variant="filled" sx={getToastAlertSx()}>
          {render(id)}
        </Alert>
      ),
      { ...toastLayout, duration: Infinity, dismissible: false }
    ),
  warning: (request: ToastOptions) => showToast('warning', request),
  promise: <Result,>(
    promise: Promise<Result>,
    {
      pending,
      success,
      error,
    }: { pending?: React.ReactNode; success?: React.ReactNode; error?: React.ReactNode }
  ) => toast.promise(promise, { loading: pending, success, error }),
};
