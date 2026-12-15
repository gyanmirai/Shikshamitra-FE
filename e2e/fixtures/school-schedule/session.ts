export async function getSession() {
  return {
    accessToken: 'test-school-schedule-token',
    expires: '2099-01-01T00:00:00Z',
    profile: { tenantid: 'test-school', sub: 'test-organizer', exp: 4070908800 },
  };
}

export async function signOut() {}
