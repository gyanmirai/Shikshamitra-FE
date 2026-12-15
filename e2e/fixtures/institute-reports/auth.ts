let tenantId = 'synthetic-school-one';

export function setFixtureSchool(nextTenantId: string) {
  tenantId = nextTenantId;
}

export async function getSession() {
  return {
    accessToken: `fixture-${tenantId}`,
    profile: { sub: 'synthetic-reporter', tenantid: tenantId },
  };
}

export async function signOut() {
  return null;
}

export function useSession() {
  return { data: null, status: 'unauthenticated' };
}
