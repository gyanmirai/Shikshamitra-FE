export const AUTH_ERROR_CODE = {
  verificationRequired: 'verification_required',
  invalidVerification: 'invalid_verification',
  invalidCredentials: 'invalid_credentials',
  invalidSchoolCode: 'invalid_school_code',
  authenticationUnavailable: 'authentication_unavailable',
  passwordChangeRequired: 'password_change_required',
} as const;

export const getLoginErrorMessage = (code?: string) => {
  switch (code) {
    case AUTH_ERROR_CODE.invalidSchoolCode:
      return 'School code was not found. Please check it and try again.';
    case AUTH_ERROR_CODE.authenticationUnavailable:
      return 'The authentication service is unavailable. Please try again shortly.';
    case AUTH_ERROR_CODE.passwordChangeRequired:
      return 'Set a new password before signing in. Use Forgot password to receive a secure reset link.';
    case AUTH_ERROR_CODE.invalidVerification:
      return 'That code is invalid or has expired. Try a new code.';
    case AUTH_ERROR_CODE.invalidCredentials:
    default:
      return 'Invalid email, username, or password.';
  }
};
