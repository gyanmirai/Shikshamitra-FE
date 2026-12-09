export const toastPositions = [
  'top-start',
  'top-center',
  'top-end',
  'middle-center',
  'bottom-start',
  'bottom-center',
  'bottom-end',
] as const;

export const toastButtonModes = ['none', 'ok-only', 'cancel-only', 'ok-and-cancel'] as const;

export const toastDisplayTimes = [5000, 10000, 15000, null] as const;

export type ToastPosition = (typeof toastPositions)[number];
export type ToastButtonMode = (typeof toastButtonModes)[number];

export type ToastPreferences = {
  position: ToastPosition;
  buttonMode: ToastButtonMode;
  displayTimeMs: (typeof toastDisplayTimes)[number];
};

export const defaultToastPreferences: ToastPreferences = {
  position: 'bottom-end',
  buttonMode: 'ok-and-cancel',
  displayTimeMs: 5000,
};

export function resolveToastPosition(
  position: ToastPosition,
  direction: 'ltr' | 'rtl',
  narrow = false
): 'middle-center' | `${'top' | 'bottom'}-${'left' | 'center' | 'right'}` {
  if (position === 'middle-center') return position;

  const edge = position.startsWith('top') ? 'top' : 'bottom';
  if (narrow || position.endsWith('center')) return `${edge}-center`;

  const isLeft = position.endsWith('start') === (direction === 'ltr');
  return `${edge}-${isLeft ? 'left' : 'right'}`;
}

export function getToastPresentation(preferences: ToastPreferences, hasAction: boolean) {
  const ok = preferences.buttonMode === 'ok-only' || preferences.buttonMode === 'ok-and-cancel';
  const cancel =
    preferences.buttonMode === 'cancel-only' || preferences.buttonMode === 'ok-and-cancel';
  const showAction = ok && hasAction;

  return {
    ok,
    cancel,
    close: !cancel,
    showAction,
    duration: showAction ? Infinity : (preferences.displayTimeMs ?? Infinity),
  };
}
