import React, { useMemo, useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, Lock, Search, ShieldCheck, X } from 'lucide-react';
import type { UserAccount } from '../types/domain';
import {
  HR_DIRECTOR_ACCOUNT_ID,
  MIN_PASSWORD_LENGTH,
  findUsernameConflict,
  isAccountConfigured,
} from '../utils/auth';

interface AccountsManagerSectionProps {
  accounts: UserAccount[];
  canManageAccounts: boolean;
  onUpdateAccount: (
    accountId: string,
    payload: { username: string; newPassword?: string; active: boolean },
  ) => Promise<void>;
}

export const AccountsManagerSection: React.FC<AccountsManagerSectionProps> = ({
  accounts,
  canManageAccounts,
  onUpdateAccount,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'configured' | 'pending' | 'disabled'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const hrAccount = accounts.find((a) => a.id === HR_DIRECTOR_ACCOUNT_ID);
  const wilayaAccounts = useMemo(
    () => accounts.filter((a) => a.role === 'upw_director'),
    [accounts],
  );

  const configuredCount = useMemo(
    () => wilayaAccounts.filter((a) => isAccountConfigured(a) && a.active).length,
    [wilayaAccounts],
  );

  const filteredWilayas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wilayaAccounts.filter((acc) => {
      const configured = isAccountConfigured(acc);
      if (statusFilter === 'configured' && (!configured || !acc.active)) return false;
      if (statusFilter === 'pending' && configured) return false;
      if (statusFilter === 'disabled' && acc.active) return false;
      if (!q) return true;
      return (
        acc.displayName.toLowerCase().includes(q) ||
        acc.username.toLowerCase().includes(q) ||
        (acc.wilayaCode ?? '').includes(q)
      );
    });
  }, [wilayaAccounts, search, statusFilter]);

  const startEdit = (acc: UserAccount) => {
    setEditingId(acc.id);
    setEditUsername(acc.username);
    setEditPassword('');
    setEditActive(acc.active);
    setShowPass(false);
    setFormError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditPassword('');
    setFormError(null);
  };

  const handleSave = async (acc: UserAccount) => {
    setFormError(null);
    const cleanUser = editUsername.trim();
    if (cleanUser.length < 3) {
      setFormError('اسم المستخدم يجب أن يحتوي على 3 أحرف على الأقل.');
      return;
    }
    const conflict = findUsernameConflict(accounts, cleanUser, acc.id);
    if (conflict) {
      setFormError(`اسم المستخدم مستعمل مسبقاً لحساب: ${conflict.displayName}.`);
      return;
    }
    const isNewSetup = !isAccountConfigured(acc);
    if (isNewSetup && editPassword.length < MIN_PASSWORD_LENGTH) {
      setFormError(`لتفعيل الحساب، أدخل كلمة مرور من ${MIN_PASSWORD_LENGTH} أحرف على الأقل.`);
      return;
    }
    if (editPassword && editPassword.length < MIN_PASSWORD_LENGTH) {
      setFormError(`كلمة المرور الجديدة يجب أن تكون ${MIN_PASSWORD_LENGTH} أحرف على الأقل.`);
      return;
    }

    setSaving(true);
    try {
      await onUpdateAccount(acc.id, {
        username: cleanUser,
        newPassword: editPassword || undefined,
        active: acc.id === HR_DIRECTOR_ACCOUNT_ID ? true : editActive,
      });
      setEditingId(null);
      setEditPassword('');
    } catch {
      setFormError('تعذر حفظ بيانات الحساب. يرجى المحاولة مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  const renderEditRow = (acc: UserAccount) => (
    <div className="mt-3 rounded-lg border border-[#0F3D73]/25 bg-blue-50/40 p-4 space-y-3">
      {formError && (
        <p role="alert" className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
          {formError}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={`edit-user-${acc.id}`} className="block text-xs font-medium text-slate-700 mb-1">
            اسم المستخدم
          </label>
          <input
            id={`edit-user-${acc.id}`}
            type="text"
            dir="ltr"
            name={`poste-account-${acc.id}`}
            autoComplete="off"
            spellCheck={false}
            value={editUsername}
            onChange={(e) => setEditUsername(e.target.value)}
            className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-left text-slate-900 focus:border-[#0F3D73] focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor={`edit-pass-${acc.id}`} className="block text-xs font-medium text-slate-700 mb-1">
            {isAccountConfigured(acc) ? 'كلمة مرور جديدة (اتركها فارغة للإبقاء)' : 'تعيين كلمة المرور'}
          </label>
          <div className="relative">
            <input
              id={`edit-pass-${acc.id}`}
              type={showPass ? 'text' : 'password'}
              dir="ltr"
              autoComplete="new-password"
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              placeholder={`${MIN_PASSWORD_LENGTH}+ أحرف`}
              className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-left text-slate-900 focus:border-[#0F3D73] focus:outline-none"
            />
            <button
              type="button"
              aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              onClick={() => setShowPass((v) => !v)}
              className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              {showPass ? <EyeOff className="h-4 w-4" aria-hidden={true} /> : <Eye className="h-4 w-4" aria-hidden={true} />}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {acc.id !== HR_DIRECTOR_ACCOUNT_ID ? (
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={editActive}
              onChange={(e) => setEditActive(e.target.checked)}
              className="h-4 w-4 accent-[#0F3D73]"
            />
            <span>الحساب مفعّل ويُسمح له بتسجيل الدخول</span>
          </label>
        ) : (
          <span className="text-xs text-slate-500">حساب مدير الموارد البشرية نشط دائماً</span>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(acc)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0F3D73] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B2E59] disabled:opacity-60 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" aria-hidden={true} />
            <span>{saving ? 'جارٍ الحفظ...' : 'حفظ البيانات'}</span>
          </button>
          <button
            type="button"
            onClick={cancelEdit}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden={true} />
            <span>إلغاء</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-5 w-5 text-[#0F3D73]" aria-hidden={true} />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              حسابات الدخول — المدير والولايات (58 ولاية)
            </h2>
            <p className="text-xs text-slate-500">
              اسم مستخدم وكلمة مرور مستقلان لمدير الموارد البشرية ولكل مديرية وحدة ولائية على حدة.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 tabular-nums">
          ولايات مفعّلة:{' '}
          <strong className="text-[#0F3D73]">{configuredCount} / 58</strong>
        </div>
      </div>

      {!canManageAccounts && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-800">
          <Lock className="h-4 w-4 shrink-0" aria-hidden={true} />
          <span>تعديل أسماء المستخدمين وكلمات المرور محصور بحساب «مدير الموارد البشرية».</span>
        </div>
      )}

      {/* HR Director account card */}
      {hrAccount && (
        <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F3D73] text-white shrink-0">
                <ShieldCheck className="h-5 w-5" aria-hidden={true} />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">{hrAccount.displayName}</div>
                <div className="text-xs text-slate-600">
                  اسم المستخدم:{' '}
                  <span dir="ltr" className="inline-block font-mono font-semibold text-[#0F3D73]">
                    {hrAccount.username}
                  </span>
                  <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                  <span>
                    صلاحيات كاملة · آخر تحديث:{' '}
                    <span dir="ltr" className="inline-block font-mono">{hrAccount.updatedAt}</span>
                  </span>
                </div>
              </div>
            </div>
            {canManageAccounts && editingId !== hrAccount.id && (
              <button
                type="button"
                onClick={() => startEdit(hrAccount)}
                className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                تعديل حساب المدير
              </button>
            )}
          </div>
          {editingId === hrAccount.id && renderEditRow(hrAccount)}
        </div>
      )}

      {/* Search and filter bar for the 58 wilayas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden={true} />
          <input
            type="search"
            aria-label="بحث في حسابات الولايات"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث برقم الولاية أو الاسم أو اسم المستخدم..."
            className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pr-9 pl-3 text-xs text-slate-900 focus:border-[#0F3D73] focus:outline-none"
          />
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {[
            { id: 'all', label: 'الكل (58)' },
            { id: 'configured', label: 'مفعّل' },
            { id: 'pending', label: 'غير مفعّل' },
            { id: 'disabled', label: 'موقوف' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as 'all' | 'configured' | 'pending' | 'disabled')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 58 wilayas accounts list */}
      <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-200">
        {filteredWilayas.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">لا توجد ولايات مطابقة للبحث الحالي.</p>
        ) : (
          filteredWilayas.map((acc) => {
            const configured = isAccountConfigured(acc);
            const isEditing = editingId === acc.id;
            return (
              <div key={acc.id} className="px-5 py-3.5 hover:bg-slate-50/70 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="inline-block font-mono text-xs font-semibold text-slate-500">
                        {acc.wilayaCode}
                      </span>
                      <span className="text-sm font-medium text-slate-900">{acc.displayName}</span>
                      <span
                        className={`text-xs font-medium ${
                          !acc.active
                            ? 'text-rose-700'
                            : configured
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {!acc.active ? 'موقوف' : configured ? 'مفعّل بكلمة مرور' : 'بانتظار كلمة المرور'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      المستخدم:{' '}
                      <span dir="ltr" className="inline-block font-mono text-slate-800">
                        {acc.username}
                      </span>
                    </p>
                  </div>

                  {canManageAccounts && !isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(acc)}
                      className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      {configured ? 'تعديل / تغيير كلمة المرور' : 'تعيين كلمة المرور'}
                    </button>
                  )}
                </div>
                {isEditing && renderEditRow(acc)}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
