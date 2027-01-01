export const publicAdmissionsPaths = {
  registration: '/admission-registration',
} as const;

export const isPublicRegistration = (pathname: string) =>
  pathname === publicAdmissionsPaths.registration ||
  pathname === `${publicAdmissionsPaths.registration}/`;
