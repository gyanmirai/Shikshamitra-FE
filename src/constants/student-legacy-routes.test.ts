import { describe, expect, it, vi } from 'vitest';
import StudentSibling from 'src/app/(auth-route)/student/student-sibling/page';
import StudentSetting from 'src/app/(auth-route)/student/setting/page';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect }));

describe('legacy student route recovery', () => {
  it('opens the working Student List for old sibling bookmarks', () => {
    StudentSibling();
    expect(redirect).toHaveBeenCalledWith('/student/profile');
  });

  it('opens the working Records Settings workspace for old settings bookmarks', () => {
    StudentSetting();
    expect(redirect).toHaveBeenCalledWith('/student/records/settings');
  });
});
