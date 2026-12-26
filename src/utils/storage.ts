import { INITIAL_SEED_DATA } from '../data/seedData';
import type { AppDataState } from '../types/domain';
import { ensureAllAccountsPresent } from './auth';
import { validateBackupPayload } from './evaluation';

const STORAGE_KEY = 'algerie_poste_eval_training_v1';

export function loadAppData(): AppDataState {
  if (typeof window === 'undefined') {
    return INITIAL_SEED_DATA;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_SEED_DATA;
    const parsed = JSON.parse(raw);
    if (validateBackupPayload(parsed)) {
      return {
        ...INITIAL_SEED_DATA,
        ...parsed,
        customOffices: parsed.customOffices ?? {},
        auditLogs: Array.isArray(parsed.auditLogs) && parsed.auditLogs.length > 0
          ? parsed.auditLogs
          : INITIAL_SEED_DATA.auditLogs,
        permissions: parsed.permissions ?? INITIAL_SEED_DATA.permissions,
        dispatches: Array.isArray(parsed.dispatches)
          ? parsed.dispatches
          : INITIAL_SEED_DATA.dispatches,
        accounts: ensureAllAccountsPresent(parsed.accounts),
      };
    }
    return INITIAL_SEED_DATA;
  } catch {
    return INITIAL_SEED_DATA;
  }
}

export function saveAppData(state: AppDataState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
