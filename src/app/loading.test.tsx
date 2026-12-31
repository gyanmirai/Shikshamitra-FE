import { it, vi, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import Loading from './loading';

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname }));
vi.mock('src/components/loading-screen', () => ({
  SplashScreen: () => <div role="status" aria-label="Loading ShikshaMitra" />,
}));

describe('Global route loading', () => {
  it.each(['/student/dashboard', '/student/dashboard/', '/student/reports'])(
    'uses application loading for %s before the workspace mounts',
    (path) => {
      usePathname.mockReturnValue(path);
      render(<Loading />);
      expect(screen.getByRole('status', { name: 'Loading ShikshaMitra' })).toBeVisible();
      expect(
        screen.queryByRole('status', { name: 'Loading student dashboard' })
      ).not.toBeInTheDocument();
    }
  );
});
