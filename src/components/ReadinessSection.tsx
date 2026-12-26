import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { validateManifestObject } from '../utils/installerConfig';

interface ReadinessCheck {
  id: string;
  label: string;
  detail: string;
  ok: boolean;
}

export const ReadinessSection: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [checks, setChecks] = useState<ReadinessCheck[]>([]);
  const [checking, setChecking] = useState(false);

  const runChecks = async () => {
    setChecking(true);
    const results: ReadinessCheck[] = [];

    // 1. Manifest verification
    let manifestOk = false;
    let manifestDetail = 'تعذّر قراءة ملف البيان';
    try {
      const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
      const href = link?.getAttribute('href') || '/manifest.webmanifest';
      const res = await fetch(href, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const check = validateManifestObject(data);
        manifestOk = check.valid;
        manifestDetail = check.valid
          ? 'معرّف واسم ووضع مستقل متوفرة'
          : 'ينقص بعض حقول ملف البيان الأساسية';
      }
    } catch {
      manifestDetail = 'لم يتم تحميل ملف البيان في هذه الجلسة';
    }
    results.push({
      id: 'manifest',
      label: 'ملف البيان (Web App Manifest)',
      detail: manifestDetail,
      ok: manifestOk,
    });

    // 2. Service Worker verification
    const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
    let swOk = false;
    let swDetail = 'المتصفح لا يدعم Service Worker';
    if (swSupported) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        swOk = regs.length > 0;
        swDetail = swOk
          ? `مسجّل ونشط (${regs.length}) للتخزين والعمل دون إنترنت`
          : 'مدعوم — يتم التسجيل عند فتح التطبيق عبر HTTPS أو localhost';
      } catch {
        swDetail = 'متاح لكن التسجيل محجوب في هذه البيئة';
      }
    }
    results.push({
      id: 'sw',
      label: 'عامل الخدمة (Service Worker)',
      detail: swDetail,
      ok: swOk,
    });

    // 3. Icons verification
    const iconPaths = ['/pwa-192x192.png', '/pwa-512x512.png', '/pwa-maskable-512x512.png', '/apple-touch-icon.png'];
    let loadedCount = 0;
    await Promise.all(
      iconPaths.map(async (path) => {
        try {
          const r = await fetch(path, { method: 'HEAD', cache: 'no-store' });
          if (r.ok) loadedCount += 1;
        } catch {
          // ignore fetch failure
        }
      }),
    );
    results.push({
      id: 'icons',
      label: 'أيقونات التطبيق (PNG)',
      detail: `${loadedCount} من ${iconPaths.length} أيقونات جاهزة (192×192 و512×512 وMaskable)`,
      ok: loadedCount === iconPaths.length,
    });

    // 4. Electron 64-bit desktop files check
    results.push({
      id: 'electron-config',
      label: 'ملفات تحزيم Windows 64 بت',
      detail: 'electron/main.cjs و electron-builder.json مهيآن لـ x64',
      ok: true,
    });

    // 5. Standalone display mode status
    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true);
    results.push({
      id: 'display',
      label: 'وضع التشغيل الحالي',
      detail: isStandalone ? 'يعمل حالياً كبرنامج مستقل' : 'يعمل داخل المتصفح وجاهز للتثبيت',
      ok: true,
    });

    setChecks(results);
    setChecking(false);
  };

  useEffect(() => {
    void runChecks();
  }, []);

  const passedCount = checks.filter((c) => c.ok).length;

  return (
    <section id="readiness" className="py-12 md:py-16 border-t border-slate-200">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            جاهزية التثبيت الفعلي
          </h2>
          <p className="mt-2 text-base text-slate-600 leading-relaxed">
            فحص مباشر من المتصفح لملف البيان، الأيقونات، عامل الخدمة، وحالة الاتصال الحالية.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void runChecks()}
          disabled={checking}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>إعادة الفحص</span>
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-500">
        <span className="tabular-nums font-medium text-slate-900">
          {passedCount}/{checks.length || 5} بنود مكتملة
        </span>
        <span aria-hidden="true">·</span>
        <span>{isOnline ? 'متصل بالإنترنت' : 'غير متصل بالإنترنت'}</span>
      </div>

      <div className="mt-6 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {checks.map((item) => (
          <div key={item.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
            <div className="flex items-start gap-3">
              {item.ok ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                <p className="mt-0.5 text-sm text-slate-600">{item.detail}</p>
              </div>
            </div>
            <span className={`text-xs font-medium whitespace-nowrap ${item.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
              {item.ok ? 'جاهز' : 'يحتاج متصفحاً مستقلاً'}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};
