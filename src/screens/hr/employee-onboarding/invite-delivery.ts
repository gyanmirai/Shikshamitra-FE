import { shikshaMitraToast } from 'src/components/toast';

export const copyToClipboard = async (value: string, label: string, isCurrent: () => boolean) => {
  if (!isCurrent()) return false;
  try {
    await navigator.clipboard.writeText(value);
    if (!isCurrent()) return false;
    shikshaMitraToast.success({ message: `${label} copied` });
    return true;
  } catch {
    if (!isCurrent()) return false;
    shikshaMitraToast.warning({ message: `${label} could not be copied` });
    return false;
  }
};

export const buildPublicLink = (path: string) =>
  typeof window === 'undefined' ? path : `${window.location.origin}${path}`;

export const showInviteEmailDeliveryToast = (
  emailDeliverySucceeded: boolean,
  successMessage: string,
  failureMessage: string,
  emailDeliveryMessage?: string | null
) => {
  if (emailDeliverySucceeded) {
    shikshaMitraToast.success({ message: successMessage });
    return;
  }

  shikshaMitraToast.warning({ message: emailDeliveryMessage || failureMessage });
};
