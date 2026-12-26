import React, { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Database,
  Lock,
  Search,
  X,
} from 'lucide-react';
import { ALGERIA_WILAYAS } from '../data/algeriaWilayas';
import type { CloudWilayaConfig } from '../lib/cloudSync';
import { getDefaultWilayaUsername } from '../utils/auth';

interface CloudWilayaManagerProps {
  configs: CloudWilayaConfig[];
  isHrDirectorSession: boolean;
  seeding: boolean;
  onSeedCloud: () => Promise<void>;
  onSaveConfig: (config: CloudWilayaConfig) => Promise<void>;
}

export const CloudWilayaManager: React.FC<CloudWilayaManagerProps> = ({
  configs,
  isHrDirectorSession,
  seeding,
  onSeedCloud,
  onSaveConfig,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const shareUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const mergedList = useMemo<CloudWilayaConfig[]>(() => {
    const byCode = new Map(configs.map((c) => [c.wilayaCode, c]));
    return ALGERIA_WILAYAS.map((w) => {
      const existing = byCode.get(w.code);
      if (existing) return existing;
      return {
        wilayaCode: w.code,
        wilayaName: w.name,
        username: getDefaultWilayaUsername(w.code),
        assignedEmail: '',
        active: false,
      };
    });
  }, [configs]);

  const activeCount = useMemo(
    () => mergedList.filter((c) => c.active && c.assignedEmail.trim().length >= 3).length,
    [mergedList],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedList.filter((c) => {
      const isReady = c.active && c.assignedEmail.trim().length >= 3;
      if (filter === 'active' && !isReady) return false;
      if (filter === 'inactive' && isReady) return false;
      if (!q) return true;
      return (
        c.wilayaCode.includes(q) ||
        c.wilayaName.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.assignedEmail.toLowerCase().includes(q)
      );
    });
  }, [mergedList, search, filter]);

  const startEdit = (c: CloudWilayaConfig) => {
    setEditingCode(c.wilayaCode);
    setEditUsername(c.username);
    setEditEmail(c.assignedEmail);
    setEditActive(c.assignedEmail ? c.active : true);
    setError(null);
  };

  const handleSave = async (c: CloudWilayaConfig) => {
    setError(null);
    const cleanEmail = editEmail.trim().toLowerCase();
    const cleanUser = editUsername.trim();
    if (cleanUser.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(cleanUser)) {
      setError('اسم المستخدم يجب أن يكون 3 أحرف على الأقل (أحرف لاتينية/أرقام).');
      return;
    }
    if (editActive && (!cleanEmail || !cleanEmail.includes('@'))) {
      setError('لتفعيل الولاية عن بُعد، أدخل البريد الإلكتروني لحساب Google الخاص بمديرها.');
      return;
    }

    setSaving(true);
    try {
      await onSaveConfig({
        wilayaCode: c.wilayaCode,
        wilayaName: c.wilayaName,
        username: cleanUser,
        assignedEmail: cleanEmail,
        active: editActive,
      });
      setEditingCode(null);
    } catch {
      setError('تعذر حفظ إعدادات الولاية سحابياً.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Cloud className="h-5 w-5 text-[#0F3D73]" aria-hidden={true} />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              التفعيل السحابي عن بُعد — المديريات الولائية (58 ولاية)
            </h2>
            <p className="text-xs text-slate-500">
              فعّل أي ولاية وأسندها إلى حساب Google الخاص بمديرها لتدخل عن بُعد مع مزامنة فورية لبياناتها وإرسالياتها فقط.
            </p>
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 tabular-nums">
          ولايات مفعّلة عن بُعد:{' '}
          <strong className="text-[#0F3D73]">{activeCount} / 58</strong>
        </div>
      </div>

      {/* Share Link & Initial Cloud Seed bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/75 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
          <span className="font-medium">رابط المشاركة للولايات:</span>
          <span dir="ltr" className="inline-block rounded bg-white border border-slate-200 px-2.5 py-1 font-mono text-slate-800">
            {shareUrl}
          </span>
          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden={true} /> : <Copy className="h-3.5 w-3.5" aria-hidden={true} />}
            <span>{copiedLink ? 'تم النسخ' : 'نسخ الرابط'}</span>
          </button>
        </div>

        {isHrDirectorSession && configs.length === 0 && (
          <button
            type="button"
            disabled={seeding}
            onClick={() => void onSeedCloud()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0F3D73] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B2E59] disabled:opacity-60 cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" aria-hidden={true} />
            <span>{seeding ? 'جارٍ التهيئة...' : 'تهيئة البيانات الأساسية سحابياً (58 ولاية)'}</span>
          </button>
        )}
      </div>

      {!isHrDirectorSession && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-800">
          <Lock className="h-4 w-4 shrink-0" aria-hidden={true} />
          <span>تفعيل الولايات وتعديل الحسابات المخوّلة محصور بمدير الموارد البشرية.</span>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden={true} />
          <input
            type="search"
            aria-label="بحث في تفعيل الولايات"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم الولاية أو الرقم أو البريد..."
            className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pr-9 pl-3 text-xs text-slate-900 focus:border-[#0F3D73] focus:outline-none"
          />
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {[
            { id: 'all', label: 'الكل (58)' },
            { id: 'active', label: 'مفعّلة عن بُعد' },
            { id: 'inactive', label: 'غير مفعّلة' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as 'all' | 'active' | 'inactive')}
              className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
                filter === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 58 wilayas list */}
      <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-200">
        {filtered.map((c) => {
          const isEditing = editingCode === c.wilayaCode;
          const isReady = c.active && c.assignedEmail.trim().length >= 3;
          return (
            <div key={c.wilayaCode} className="px-5 py-3.5 hover:bg-slate-50/70 transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span dir="ltr" className="inline-block font-mono text-xs font-semibold text-slate-500">
                      {c.wilayaCode}
                    </span>
                    <span className="text-sm font-medium text-slate-900">
                      مديرية ولاية {c.wilayaName}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        isReady
                          ? 'text-emerald-700'
                          : c.assignedEmail && !c.active
                            ? 'text-rose-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {isReady ? 'مفعّلة عن بُعد' : c.assignedEmail && !c.active ? 'موقوفة' : 'غير مفعّلة'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    المعرّف:{' '}
                    <span dir="ltr" className="inline-block font-mono text-slate-800">{c.username}</span>
                    {c.assignedEmail && (
                      <>
                        <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                        البريد المخوّل:{' '}
                        <span dir="ltr" className="inline-block font-mono text-[#0F3D73]">{c.assignedEmail}</span>
                      </>
                    )}
                  </p>
                </div>

                {isHrDirectorSession && !isEditing && (
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    {isReady ? 'تعديل / إيقاف' : 'تفعيل عن بُعد'}
                  </button>
                )}
              </div>

              {isEditing && (
                <div className="mt-3 rounded-lg border border-[#0F3D73]/25 bg-blue-50/40 p-4 space-y-3">
                  {error && (
                    <p role="alert" className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
                      {error}
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`cw-user-${c.wilayaCode}`} className="block text-xs font-medium text-slate-700 mb-1">
                        اسم مستخدم الولاية (معرّف إداري)
                      </label>
                      <input
                        id={`cw-user-${c.wilayaCode}`}
                        type="text"
                        dir="ltr"
                        autoComplete="off"
                        value={editUsername}
                        onChange={(e) => setEditUsername(e.target.value)}
                        className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-left font-mono text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor={`cw-email-${c.wilayaCode}`} className="block text-xs font-medium text-slate-700 mb-1">
                        حساب Google الخاص بمدير هذه الولاية
                      </label>
                      <input
                        id={`cw-email-${c.wilayaCode}`}
                        type="email"
                        dir="ltr"
                        autoComplete="off"
                        placeholder="director.wilaya@gmail.com"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-left text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editActive}
                        onChange={(e) => setEditActive(e.target.checked)}
                        className="h-4 w-4 accent-[#0F3D73]"
                      />
                      <span>تفعيل الدخول والمزامنة الفورية لهذه الولاية</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSave(c)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0F3D73] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B2E59] disabled:opacity-60 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>{saving ? 'جارٍ الحفظ...' : 'حفظ وتفعيل'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCode(null)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>إلغاء</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
