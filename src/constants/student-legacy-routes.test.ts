import { existsSync } from 'node:fs';
import { it, vi, expect, describe } from 'vitest';
import StudentSibling from 'src/app/(auth-route)/student/student-sibling/page';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect }));

describe('legacy student route recovery', () => {
  it('opens the working Student List for old sibling bookmarks', () => {
    StudentSibling();
    expect(redirect).toHaveBeenCalledWith('/student/profile');
  });

  it.each([
    'setting',
    'records/settings/changes',
    'records/settings/documents',
    'records/settings/transitions',
    'records/settings/access',
    'records/documents',
    'records/transitions',
  ])('retires the legacy Student route %s', (path) => {
    expect(existsSync(`src/app/(auth-route)/student/${path}/page.tsx`)).toBe(false);
  });
});
