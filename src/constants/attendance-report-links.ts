import { studentPaths } from './student-menu';

export function attendanceLiveRegisterHref(href: string = studentPaths.attendance.reports) {
  const [pathname] = href.split(/[?#]/, 1);
  if (pathname !== studentPaths.attendance.reports) return href;

  const url = new URL(href, 'https://student.invalid');
  url.searchParams.set('view', 'register');
  return `${url.pathname}${url.search}${url.hash}`;
}
