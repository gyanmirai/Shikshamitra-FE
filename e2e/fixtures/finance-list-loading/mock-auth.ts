const session = { profile: { sub: 'synthetic-viewer', role: ['staff'] } };
export const useSession = () => ({data: session, status: 'authenticated'});
export const getSession = async () => session;
export const signOut = async () => undefined;
