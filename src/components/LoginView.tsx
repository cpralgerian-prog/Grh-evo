import React, { useMemo, useState } from 'react';
import { Cloud, Eye, EyeOff, KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { ALGERIA_WILAYAS } from '../data/algeriaWilayas';
import type { AuthSession, UserAccount } from '../types/domain';
import {
  DEFAULT_HR_USERNAME,
  HR_DIRECTOR_ACCOUNT_ID,
  MIN_PASSWORD_LENGTH,
  authenticateLocalAccount,
  hasConfiguredHrDirector,
  isAccountConfigured,
} from '../utils/auth';

interface LoginViewProps {
  accounts: UserAccount[];
  onAuthenticated: (session: AuthSession) => void;
  onSetupHrDirector: (username: string, plainPassword: string) => Promise<void>;
  onCloudSignIn: () => Promise<string | null>;
}

export const LoginView: React.FC<LoginViewProps> = ({
  accounts,
  onAuthenticated,
  onSetupHrDirector,
  onCloudSignIn,
}) => {
  const needsSetup = !hasConfiguredHrDirector(accounts);
  const [authMode, setAuthMode] = useState<'cloud' | 'local'>('cloud');
  const [cloudLoading, setCloudLoading] = useState(false);

  // First-run setup state
  const [setupUsername, setSetupUsername] = useState(DEFAULT_HR_USERNAME);
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  // Login state
  const [selectedAccountId, setSelectedAccountId] = useState(HR_DIRECTOR_ACCOUNT_ID);
  const [username, setUsername] = useState(
    () => accounts.find((a) => a.id === HR_DIRECTOR_ACCOUNT_ID)?.username ?? DEFAULT_HR_USERNAME,
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const configuredWilayasCount = useMemo(
    () => accounts.filter((a) => a.role === 'upw_director' && isAccountConfigured(a)).length,
    [accounts],
  );

  const handleAccountPresetChange = (accId: string) => {
    setSelectedAccountId(accId);
    const acc = accounts.find((a) => a.id === accId);
    if (acc) {
      setUsername(acc.username);
    }
    setPassword('');
    setError(null);
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = setupUsername.trim();
    if (!cleanUser || cleanUser.length < 3) {
      setError('يجب أن يحتوي اسم المستخدم على 3 أحرف على الأقل.');
      return;
    }
    if (setupPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`يجب أن تتكون كلمة المرور من ${MIN_PASSWORD_LENGTH} أحرف على الأقل.`);
      return;
    }
    if (setupPassword !== setupConfirm) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setSubmitting(true);
    try {
      await onSetupHrDirector(cleanUser, setupPassword);
    } catch {
      setError('تعذر إعداد الحساب على هذا المتصفح. يرجى المحاولة مجدداً.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await authenticateLocalAccount(accounts, username, password);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onAuthenticated(result.session);
    } catch {
      setError('حدث خطأ أثناء التحقق من بيانات الدخول.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {/* Institutional Navy Brand Panel */}
        <section className="lg:col-span-5 bg-[#0F3D73] text-white p-8 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <img
                src="/pwa-192x192.png"
                alt="شعار بريد الجزائر"
                className="h-12 w-12 rounded-xl object-cover shrink-0 bg-white/10"
              />
              <div>
                <h1 className="text-lg font-bold leading-tight">بريد الجزائر</h1>
                <p className="text-xs text-blue-100">تقييم الأداء · التكوين · تتبع الإرساليات</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-2xl font-bold leading-snug">
                بوابة الدخول الموحّدة للهيكل الوطني
              </h2>
              <p className="text-sm leading-relaxed text-blue-100">
                دخول مستقل لمدير الموارد البشرية بصلاحيات كاملة، وحساب خاص لكل مديرية وحدة ولائية
                (58 ولاية) مع متابعة فورية لتنبيهات الإرساليات التي تعدّت المدة.
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-white/15 pt-5 text-xs text-blue-100">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#F0B429] shrink-0" aria-hidden={true} />
              <span>كلمات المرور محفوظة بصيغة مُشفّرة محلياً داخل الجهاز.</span>
            </div>
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#F0B429] shrink-0" aria-hidden={true} />
              <span className="tabular-nums">
                الولايات المفعّلة بحساب دخول: {configuredWilayasCount} من 58 ولاية
              </span>
            </div>
          </div>
        </section>

        {/* Auth Form Panel */}
        <section className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-6">
          {/* Cloud vs Local mode switcher */}
          <div className="inline-flex w-full rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('cloud');
                setError(null);
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                authMode === 'cloud'
                  ? 'bg-white text-[#0F3D73] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Cloud className="h-4 w-4" aria-hidden={true} />
              <span>دخول سحابي عن بُعد (58 ولاية)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('local');
                setError(null);
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                authMode === 'local'
                  ? 'bg-white text-[#0F3D73] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Lock className="h-4 w-4" aria-hidden={true} />
              <span>الوضع المحلي (جهاز واحد)</span>
            </button>
          </div>

          {authMode === 'cloud' ? (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#0F3D73]">مزامنة سحابية فورية — Firebase</p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  الدخول عن بُعد للمدير والولايات الـ 58
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  تتيح المزامنة السحابية لمدير الموارد البشرية تفعيل أي ولاية من مكتبه، بينما تدخل
                  كل مديرية ولائية بحساب Google الخاص بها لمتابعة عمالها وتنبيهات الإرساليات في
                  نفس الوقت.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
                >
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={cloudLoading}
                onClick={async () => {
                  setError(null);
                  setCloudLoading(true);
                  try {
                    const errMsg = await onCloudSignIn();
                    if (errMsg) setError(errMsg);
                  } finally {
                    setCloudLoading(false);
                  }
                }}
                className="flex w-full min-h-[48px] items-center justify-center gap-2.5 rounded-lg bg-[#0F3D73] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B2E59] disabled:opacity-60 cursor-pointer"
              >
                <Cloud className="h-4 w-4" aria-hidden={true} />
                <span>{cloudLoading ? 'جارٍ فتح نافذة الدخول...' : 'الدخول السحابي بحساب Google'}</span>
              </button>

              <ul className="space-y-2 text-xs text-slate-600 border-t border-slate-200 pt-4">
                <li>• لا يُشارَك حساب المدير مع الولايات — كل ولاية تُفعَّل بحسابها الخاص.</li>
                <li>• أي إرسالية تتجاوز مدتها تظهر فوراً عند المدير وعند ولاية الإرسال والوصول معاً.</li>
                <li>• للعمل دون إنترنت باسم مستخدم وكلمة مرور محلية، اختر «الوضع المحلي».</li>
              </ul>
            </div>
          ) : needsSetup ? (
            <form onSubmit={(e) => void handleSetupSubmit(e)} className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#0F3D73]">إعداد أول تشغيل</p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  إنشاء حساب مدير الموارد البشرية
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  عيّن اسم المستخدم وكلمة المرور الرئيسية للمدير. بعد الدخول يمكنك تفعيل وتخصيص
                  حساب وكلمة مرور لكل ولاية على حدة من صفحة «الصلاحيات والرقابة».
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
                >
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="setup-username" className="block text-sm font-medium text-slate-800 mb-1.5">
                  اسم مستخدم المدير (خاص بالبرنامج، وليس Gmail)
                </label>
                <input
                  id="setup-username"
                  type="text"
                  dir="ltr"
                  name="poste-hr-username"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="admin.hr"
                  value={setupUsername}
                  onChange={(e) => setSetupUsername(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 text-left focus:border-[#0F3D73] focus:outline-none"
                  required
                />
                <p className="mt-1 text-xs text-slate-500">
                  اختر أي اسم مستخدم خاص بك (مثال: <span dir="ltr" className="inline-block font-mono">admin.hr</span>) — لا يتطلب بريدك الإلكتروني أو Gmail.
                </p>
              </div>

              <div>
                <label htmlFor="setup-password" className="block text-sm font-medium text-slate-800 mb-1.5">
                  كلمة المرور ({MIN_PASSWORD_LENGTH} أحرف على الأقل)
                </label>
                <div className="relative">
                  <input
                    id="setup-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 text-left focus:border-[#0F3D73] focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden={true} /> : <Eye className="h-4 w-4" aria-hidden={true} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="setup-confirm" className="block text-sm font-medium text-slate-800 mb-1.5">
                  تأكيد كلمة المرور
                </label>
                <input
                  id="setup-confirm"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 text-left focus:border-[#0F3D73] focus:outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#0F3D73] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B2E59] disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="h-4 w-4" aria-hidden={true} />
                <span>{submitting ? 'جارٍ الحفظ...' : 'تفعيل حساب المدير والدخول'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#0F3D73]">تسجيل الدخول</p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  الدخول بحساب المدير أو الولاية
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  اختر الجهة لتعبئة اسم المستخدم تلقائياً أو اكتبه مباشرةً، ثم أدخل كلمة المرور.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
                >
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="account-picker" className="block text-sm font-medium text-slate-800 mb-1.5">
                  اختيار الجهة (المدير أو الولاية)
                </label>
                <select
                  id="account-picker"
                  value={selectedAccountId}
                  onChange={(e) => handleAccountPresetChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                >
                  <option value={HR_DIRECTOR_ACCOUNT_ID}>
                    مدير الموارد البشرية (صلاحيات كاملة · 58 ولاية)
                  </option>
                  {ALGERIA_WILAYAS.map((w) => {
                    const acc = accounts.find((a) => a.wilayaCode === w.code);
                    const statusSuffix = acc && isAccountConfigured(acc) ? '✓' : 'غير مفعّل';
                    return (
                      <option key={w.code} value={acc?.id ?? `acc-upw-${w.code}`}>
                        {w.code} - مديرية ولاية {w.name} ({statusSuffix})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label htmlFor="login-username" className="block text-sm font-medium text-slate-800 mb-1.5">
                  اسم المستخدم (خاص بالبرنامج، وليس Gmail)
                </label>
                <input
                  id="login-username"
                  type="text"
                  dir="ltr"
                  name="poste-local-username"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="admin.hr / upw16"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 text-left focus:border-[#0F3D73] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-800 mb-1.5">
                  كلمة المرور
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 text-left focus:border-[#0F3D73] focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden={true} /> : <Eye className="h-4 w-4" aria-hidden={true} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#0F3D73] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B2E59] disabled:opacity-60 cursor-pointer"
              >
                <Lock className="h-4 w-4" aria-hidden={true} />
                <span>{submitting ? 'جارٍ التحقق...' : 'دخول إلى النظام'}</span>
              </button>

              <p className="text-xs text-slate-500 leading-relaxed">
                يعمل النظام محلياً دون اتصال بالإنترنت. حسابات الولايات تُدار وتُفعَّل حصرياً من
                داخل حساب مدير الموارد البشرية.
              </p>
            </form>
          )}
        </section>
      </div>
    </div>
  );
};
