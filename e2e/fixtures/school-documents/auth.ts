let profile = { tenantid: 'school-a', sub: 'account-a' };

export function setFixtureAccount(owner: typeof profile) {
  profile = owner;
}

export async function getSession() {
  return { accessToken: 'synthetic-school-documents-token', profile };
}
export async function signOut() {
  return null;
}
export function useSession() {
  return { data: null, status: 'unauthenticated' };
}
