import { ALGERIA_WILAYAS } from '../data/algeriaWilayas';
import type { AuthSession, UserAccount } from '../types/domain';

export const MIN_PASSWORD_LENGTH = 6;
export const HR_DIRECTOR_ACCOUNT_ID = 'acc-hr-director';
export const DEFAULT_HR_USERNAME = 'admin.hr';

export function getWilayaAccountId(wilayaCode: string): string {
  return `acc-upw-${wilayaCode}`;
}

export function getDefaultWilayaUsername(wilayaCode: string): string {
  return `upw${wilayaCode}`;
}

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function generateSalt(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const payload = `${salt}:${password}`;
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const encoded = new TextEncoder().encode(payload);
    // Use iterated SHA-256 stretching with per-account random salt
    let digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    for (let i = 0; i < 4000; i += 1) {
      const combined = new Uint8Array(digest.byteLength + encoded.byteLength);
      combined.set(new Uint8Array(digest), 0);
      combined.set(encoded, digest.byteLength);
      digest = await globalThis.crypto.subtle.digest('SHA-256', combined);
    }
    return bytesToHex(digest);
  }
  throw new Error('Secure Web Crypto API is unavailable in this environment.');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function buildDefaultAccountsSkeleton(): UserAccount[] {
  const now = new Date().toISOString().slice(0, 10);
  const hrAccount: UserAccount = {
    id: HR_DIRECTOR_ACCOUNT_ID,
    username: DEFAULT_HR_USERNAME,
    passwordHash: '',
    passwordSalt: '',
    role: 'hr_director',
    displayName: 'مدير الموارد البشرية',
    active: true,
    updatedAt: now,
  };

  const wilayaAccounts: UserAccount[] = ALGERIA_WILAYAS.map((w) => ({
    id: getWilayaAccountId(w.code),
    username: getDefaultWilayaUsername(w.code),
    passwordHash: '',
    passwordSalt: '',
    role: 'upw_director',
    displayName: `مدير ولاية ${w.name}`,
    wilayaCode: w.code,
    active: true,
    updatedAt: now,
  }));

  return [hrAccount, ...wilayaAccounts];
}

export function ensureAllAccountsPresent(existing?: UserAccount[]): UserAccount[] {
  const skeleton = buildDefaultAccountsSkeleton();
  if (!Array.isArray(existing) || existing.length === 0) {
    return skeleton;
  }
  const byId = new Map(existing.map((acc) => [acc.id, acc]));
  return skeleton.map((def) => {
    const saved = byId.get(def.id);
    if (!saved) return def;
    return {
      ...def,
      ...saved,
      role: def.role,
      wilayaCode: def.wilayaCode,
    };
  });
}

export function isAccountConfigured(account?: UserAccount): boolean {
  return Boolean(account && account.passwordHash && account.passwordSalt);
}

export function hasConfiguredHrDirector(accounts: UserAccount[]): boolean {
  const hr = accounts.find((a) => a.id === HR_DIRECTOR_ACCOUNT_ID);
  return isAccountConfigured(hr);
}

export function findUsernameConflict(
  accounts: UserAccount[],
  candidateUsername: string,
  excludeAccountId: string,
): UserAccount | undefined {
  const norm = normalizeUsername(candidateUsername);
  if (!norm) return undefined;
  return accounts.find(
    (a) => a.id !== excludeAccountId && normalizeUsername(a.username) === norm,
  );
}

export async function createCredentialHash(password: string): Promise<{
  passwordHash: string;
  passwordSalt: string;
}> {
  const passwordSalt = generateSalt();
  const passwordHash = await hashPassword(password, passwordSalt);
  return { passwordHash, passwordSalt };
}

export async function verifyAccountPassword(
  account: UserAccount,
  plainPassword: string,
): Promise<boolean> {
  if (!isAccountConfigured(account) || !account.active) return false;
  const computed = await hashPassword(plainPassword, account.passwordSalt);
  return timingSafeEqual(computed, account.passwordHash);
}

export function toSession(account: UserAccount): AuthSession {
  return {
    accountId: account.id,
    username: account.username,
    displayName: account.displayName,
    role: account.role,
    wilayaCode: account.wilayaCode,
  };
}

export async function authenticateLocalAccount(
  accounts: UserAccount[],
  usernameInput: string,
  passwordInput: string,
): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const norm = normalizeUsername(usernameInput);
  if (!norm || !passwordInput) {
    return { ok: false, error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' };
  }

  const account = accounts.find((a) => normalizeUsername(a.username) === norm);
  if (!account) {
    return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
  }
  if (!account.active) {
    return { ok: false, error: 'هذا الحساب موقوف مؤقتاً من طرف مدير الموارد البشرية.' };
  }
  if (!isAccountConfigured(account)) {
    return {
      ok: false,
      error: 'لم يتم تعيين كلمة مرور لهذا الحساب بعد. يُرجى تفعيله من حساب مدير الموارد البشرية.',
    };
  }

  const valid = await verifyAccountPassword(account, passwordInput);
  if (!valid) {
    return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
  }

  return { ok: true, session: toSession(account) };
}
