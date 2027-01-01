import type { UserRecord } from 'src/redux/user/types';

export type { UserRecord } from 'src/redux/user/types';

export type UserAction = 'visibility' | 'permissions' | 'academic' | 'recovery';
export type UserActionHandler = (action: UserAction, user: UserRecord) => void;

export function getUserDisplayName(user: UserRecord) {
  return (
    [user.name?.trim(), user.surname?.trim()].filter(Boolean).join(' ') ||
    user.userName?.trim() ||
    user.email?.trim() ||
    'Unnamed user'
  );
}

export function getUserAccountLabel(user: UserRecord) {
  const displayName = getUserDisplayName(user);
  const userName = user.userName?.trim();
  return userName && userName !== displayName ? `${displayName} (${userName})` : displayName;
}
