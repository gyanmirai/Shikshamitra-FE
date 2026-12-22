import type { SystemStyleObject } from '@mui/system';
import type { Theme, AlertProps } from '@mui/material';

import { toast } from 'sonner';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import { safeHrText } from 'src/screens/hr/recovery/hr-failure';
import { isSessionRecoveryInProgress } from 'src/redux/auth/session-recovery';
import { isHrRecoveryVisible } from 'src/screens/hr/recovery/hr-recovery-events';
import {
  formatPermissionDenied,
  isPermissionDeniedMessage,
  isGenericPermissionMessage,
} from 'src/utils/permission-denied';

import { ToastCard } from './toast-card';
import { createToastQueue } from './toast-queue';
import { toasterClasses } from '../snackbar/classes';
import { createToastLifecycle } from './toast-lifecycle';
import { notificationDialogs } from './notification-dialog-store';
import { getActiveToastPreferences } from './toast-preferences-store';
import {
  alternateToasterId,
  getToastPresentation,
  resolveToastPosition,
  resolveNotificationRule,
  defaultToastPreferences,
} from './toast-preferences';

import type { ToastAction } from './toast-card';
import type { ToastPreferences, NotificationSeverity } from './toast-preferences';

const getToastAlertSx = (
  permissionDenied = false,
  compact = false
): SystemStyleObject<Theme> => ({
  display: 'flex',
  ...(compact && { flexWrap: 'nowrap' }),
  alignItems: 'center',
  width: 'fit-content',
  maxWidth: '100%',
  minHeight: 52,
  boxSizing: 'border-box',
  '& .MuiAlert-icon': {
    flexShrink: 0,
    alignItems: 'center',
  },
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
type Severity = NotificationSeverity;
type ToastOptions<Message = React.ReactNode> = {
  message: Message;
  alertProps?: AlertProps | ((id: ToastId) => AlertProps);
  toasterId?: string;
  dedupeKey?: string;
  action?: ToastAction;
  compact?: boolean;
  /** Keep bottom-aligned workspace actions reachable while feedback is displayed. */
  avoidBottomActions?: boolean;
};

type InfoToastOptions = ToastOptions<React.ReactNode | ((id: ToastId) => React.ReactNode)>;

const queue = createToastQueue(4);
let sequence = 0;
let direction: 'ltr' | 'rtl' = 'ltr';
let narrow = false;

export function setToastViewport(nextDirection: 'ltr' | 'rtl', nextNarrow: boolean) {
  direction = nextDirection;
  narrow = nextNarrow;
  queue.setVisibleLimit(narrow ? 1 : 4);
}

function dismiss(id?: ToastId) {
  notificationDialogs.dismiss(id);
  const result = toast.dismiss(id);
  if (id === undefined) queue.clear();
  else queue.release(id);
  return result;
}

export const setToastVisibleLimit = queue.setVisibleLimit;
export function clearScopedToasts(scope: string) {
  notificationDialogs.clearScope(scope);
  queue.clearScope(scope, toast.dismiss);
}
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
    compact: requestedCompact,
    avoidBottomActions,
  }: ToastOptions<React.ReactNode | ((id: ToastId) => React.ReactNode)>
) {
  if (severity === 'error' && isSessionRecoveryInProgress()) return 'session-recovery';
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
  const saved = getActiveToastPreferences();
  const rule = resolveNotificationRule(saved, severity);
  const hasCustomActions =
    action || typeof alertProps === 'function' || alertProps?.action || alertProps?.onClose;
  const financeSuccess = severity === 'success' && !hasCustomActions &&
    typeof window !== 'undefined' && /^\/finance(?:\/|$)/.test(window.location.pathname);
  const compact = requestedCompact || financeSuccess;
  if (!compact && rule.presentation === 'dialog' && !hasCustomActions && typeof message !== 'function') {
    return notificationDialogs.enqueue({
      id,
      title: permissionDenied ? 'Access required' : undefined,
      message,
      severity: permissionDenied ? 'warning' : severity,
      position: rule.dialogPosition,
      buttonMode: rule.dialogButtonMode,
    }, toasterId, identity);
  }
  const preferences: ToastPreferences = hasCustomActions ? {
    ...saved,
    buttonMode: action && !getToastPresentation(saved, true).ok ? 'ok-and-cancel' : saved.buttonMode,
  } : {
    position: rule.toastPosition,
    buttonMode: rule.toastButtonMode,
    displayTimeMs: rule.toastDisplayTimeMs,
  };
  if (avoidBottomActions && preferences.position.startsWith('bottom-')) {
    preferences.position = 'top-center';
  }
  return queue.add({
    id,
    scope: toasterId,
    dedupeKey: identity,
    actionPath: action && typeof window !== 'undefined' ? window.location.pathname : undefined,
    show: () =>
      displayToast(
        id,
        severity,
        { message, alertProps, toasterId, action, compact },
        preferences,
        permissionDenied
      ),
  });
}

function displayToast(
  id: ToastId,
  severity: Severity,
  { message, alertProps, toasterId, action, compact }: InfoToastOptions,
  savedPreferences: ToastPreferences,
  permissionDenied: boolean
) {
  const preferences: ToastPreferences = compact && !action
    ? {
        ...savedPreferences,
        buttonMode: 'none',
        displayTimeMs: savedPreferences.displayTimeMs ?? defaultToastPreferences.displayTimeMs,
      }
    : savedPreferences;
  const presentation = getToastPresentation(preferences, Boolean(action));
  const lifecycle = createToastLifecycle();
  const position = resolveToastPosition(preferences.position, direction, narrow);
  const centered = position === 'middle-center';

  toast.custom(
    () => {
      const resolvedMessage = typeof message === 'function' ? message(id) : message;
      const overrides = typeof alertProps === 'function' ? alertProps(id) : alertProps;
      const sx = overrides?.sx;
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
            ...overrides,
            sx: [getToastAlertSx(permissionDenied, compact), ...(Array.isArray(sx) ? sx : [sx])],
          }}
          onDismiss={() => dismiss(id)}
        />
      );
    },
    {
      toasterId: centered ? alternateToasterId(toasterId) : toasterId,
      position: centered ? 'top-center' : position,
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
