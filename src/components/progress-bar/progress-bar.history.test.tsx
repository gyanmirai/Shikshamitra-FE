import NProgress from 'nprogress';
import { it, vi, expect, afterEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { beginSessionRecovery, resetSessionRecovery } from 'src/redux/auth/session-recovery';

import { ProgressBar } from './progress-bar';

const fixture = vi.hoisted(() => ({ state: { confirmPopup: { isChanges: false } }, dispatch: vi.fn(), router: { back: vi.fn() } }));
vi.mock('react-redux', () => ({ useSelector: (select: any) => select(fixture.state), useDispatch: () => fixture.dispatch }));
vi.mock('src/routes/hooks', () => ({ useRouter: () => fixture.router, usePathname: () => '/security/role', useSearchParams: () => null }));
vi.mock('nprogress', () => ({ default: { configure: vi.fn(), start: vi.fn(), done: vi.fn() } }));
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); fixture.state.confirmPopup.isChanges = false; resetSessionRecovery(); window.sessionStorage.clear(); });

it('preserves Next router metadata in legacy history entries and cancelled global navigation', () => {
  const metadata = { __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: ['synthetic-route'] };
  window.history.replaceState(metadata, '', window.location.href);
  const pushState = vi.spyOn(window.history, 'pushState');
  const { rerender, unmount } = render(<ProgressBar />);
  expect(pushState).toHaveBeenCalledWith(metadata, document.title, window.location.href);
  fixture.state.confirmPopup.isChanges = true;
  vi.stubGlobal('confirm', vi.fn(() => false));
  rerender(<ProgressBar />);
  act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: metadata })); });
  expect(pushState).toHaveBeenLastCalledWith(metadata, document.title, window.location.href);
  expect(fixture.router.back).not.toHaveBeenCalled();
  unmount();
});

it('uses route skeletons for Finance and Student links and keeps progress elsewhere', () => {
  vi.mocked(NProgress.start).mockClear();
  render(
    <>
      <a href="/finance/settings/fee-category" onClick={(event) => event.preventDefault()}>
        Fee Category
      </a>
      <a href="/student/onboarding/setup" onClick={(event) => event.preventDefault()}>
        Student Setup
      </a>
      <a href="/academic" onClick={(event) => event.preventDefault()}>
        Academic
      </a>
      <ProgressBar />
    </>
  );

  fireEvent.click(screen.getByRole('link', { name: 'Fee Category' }));
  expect(NProgress.start).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('link', { name: 'Student Setup' }));
  expect(NProgress.start).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('link', { name: 'Academic' }));
  expect(NProgress.start).toHaveBeenCalledTimes(1);
});

it('does not reopen the dirty form browser prompt during forced session recovery', () => {
  fixture.state.confirmPopup.isChanges = true;
  const confirm = vi.fn(() => false);
  vi.stubGlobal('confirm', confirm);
  render(<ProgressBar />);
  beginSessionRecovery({ sub: 'user', tenantid: 'school' });
  act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
  const unload = new Event('beforeunload', { cancelable: true });
  expect(window.dispatchEvent(unload)).toBe(true);
  expect(confirm).not.toHaveBeenCalled();
});
