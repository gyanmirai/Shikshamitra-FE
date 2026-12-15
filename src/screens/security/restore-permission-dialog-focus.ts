export function restorePermissionDialogFocus(
  screen: HTMLElement | null,
  subjectId: string,
  action: 'permissions' | 'visibility'
) {
  requestAnimationFrame(() => {
    if (!screen?.isConnected) return;

    const search = screen.querySelector<HTMLInputElement>('input[data-security-directory-search]');
    const activeFilter = screen
      .querySelector('[data-security-directory-filter]')
      ?.getAttribute('data-security-directory-filter');
    if (search && search.value.trim() !== activeFilter) {
      // A debounced search can replace even a currently visible launcher after dismissal.
      search.focus({ preventScroll: true });
      return;
    }

    // A pending server search can replace the launcher while the dialog is open.
    const row = screen.querySelector(`tr[data-security-directory-id="${CSS.escape(subjectId)}"]`);
    const launcher = row?.querySelector<HTMLButtonElement>(
      `button[data-testid="table-action-${action}"]:not(:disabled)`
    );
    (launcher ?? search)?.focus({ preventScroll: true });
  });
}
