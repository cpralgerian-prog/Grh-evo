import React, { useState } from 'react';
import { Check, Cloud, Copy, LogOut, ShieldCheck } from 'lucide-react';
import { ALGERIA_WILAYAS } from '../data/algeriaWilayas';
import type { User } from 'firebase/auth';

interface CloudPendingClaimProps {
  firebaseUser: User;
  onClaimWilaya: (wilayaCode: string) => Promise<string | null>;
  onSignOut: () => Promise<void>;
}

export const CloudPendingClaim: React.FC<CloudPendingClaimProps> = ({
  firebaseUser,
  onClaimWilaya,
  onSignOut,
}) => {
  const [selectedCode, setSelectedCode] = useState('16');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const userEmail = firebaseUser.email ?? '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(userEmail);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const errMsg = await onClaimWilaya(selectedCode);
      if (errMsg) setError(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F3D73] text-white shrink-0">
            <Cloud className="h-5 w-5" aria-hidden={true} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">تفعيل الدخول إلى المديرية الولائية</h1>
            <p className="text-xs text-slate-500">ربط حسابك الموحّد بولايتك عبر المزامنة السحابية</p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-600">الحساب المسجّل:</span>
            <span dir="ltr" className="font-mono font-semibold text-[#0F3D73]">{userEmail}</span>
          </div>
          <p className="text-slate-500 leading-relaxed">
            أرسل هذا البريد إلى مدير الموارد البشرية ليقوم بتفعيل ولايتك، ثم اختر ولايتك أدناه واضغط «ربط والدخول».
          </p>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden={true} /> : <Copy className="h-3.5 w-3.5" aria-hidden={true} />}
            <span>{copied ? 'تم نسخ البريد' : 'نسخ البريد الإلكتروني'}</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleClaim(e)} className="space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="claim-wilaya-select" className="block text-sm font-medium text-slate-800 mb-1.5">
              اختر ولايتك المكلّف بها
            </label>
            <select
              id="claim-wilaya-select"
              value={selectedCode}
              onChange={(e) => setSelectedCode(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
            >
              {ALGERIA_WILAYAS.map((w) => (
                <option key={w.code} value={w.code}>
                  {w.code} - مديرية ولاية {w.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B2E59] disabled:opacity-60 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden={true} />
            <span>{submitting ? 'جارٍ التحقق...' : 'ربط حسابي والدخول إلى الولاية'}</span>
          </button>
        </form>

        <div className="pt-3 border-t border-slate-200 text-center">
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden={true} />
            <span>تسجيل الخروج أو اختيار حساب آخر</span>
          </button>
        </div>
      </div>
    </div>
  );
};
