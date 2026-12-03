import type { UserAccount } from '../types/app';

interface CredentialEntry {
  account: UserAccount;
  password: string;
}

const ACCOUNTS: CredentialEntry[] = [
  {
    account: {
      id: 'user-master',
      username: 'admin1',
      displayName: 'Master',
      role: 'master',
    },
    password: 'master1',
  },
  {
    account: {
      id: 'user-kasir',
      username: 'admin2',
      displayName: 'Kasir',
      role: 'kasir',
    },
    password: 'admin2',
  },
];

export function authenticateUser(username: string, password: string): UserAccount | null {
  const normalizedUsername = username.trim().toLowerCase();
  if (!normalizedUsername || !password) {
    return null;
  }

  const found = ACCOUNTS.find(
    (entry) => entry.account.username === normalizedUsername && entry.password === password
  );

  return found ? { ...found.account } : null;
}

export function canCancelRecord(user: UserAccount | null): boolean {
  return Boolean(user && (user.role === 'master' || user.role === 'kasir'));
}

export function canDeletePermanently(user: UserAccount | null): boolean {
  return Boolean(user && user.role === 'master');
}

export function canEditTariff(user: UserAccount | null): boolean {
  return Boolean(user && user.role === 'master');
}
