/** Reject the entire diagnostic, including quoted JSON and common HTTP header formats. */
export const containsCredential = (text: string) =>
  /(?:bearer\s|(?:access|refresh|id)[_ -]?token|session[_ -]?cookie|(?:password|api[_ -]?key|client[_ -]?secret|authorization|cookie|token)["']?\s*[:=])/i.test(
    text
  );
