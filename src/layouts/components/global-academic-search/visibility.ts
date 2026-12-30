import { settingPath, securityPath } from 'src/routes/paths';

export const hidesAcademicContext = (pathname: string) =>
  [settingPath, securityPath].some((path) => pathname === path || pathname.startsWith(`${path}/`));
