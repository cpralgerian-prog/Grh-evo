import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  label?: string;
  variant?: 'primary' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  label = 'تثبيت البرنامج',
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    if (variant === 'compact') return null;
    return (
      <div className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700">
        <Check className="h-4 w-4" aria-hidden="true" />
        <span>التطبيق مثبت ويعمل بوضع مستقل</span>
      </div>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonClass =
    variant === 'primary'
      ? 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0F3D73] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B2E59] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F3D73] whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#0F3D73] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B2E59] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F3D73] whitespace-nowrap shrink-0 cursor-pointer';

  const modalContent = showGuide ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      onClick={() => setShowGuide(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-guide-title"
        dir="rtl"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl text-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="install-guide-title" className="text-lg font-semibold text-slate-900">
            {isIOS ? 'التثبيت على iPhone أو iPad' : 'التثبيت على الحاسوب (64 بت)'}
          </h2>
          <button
            type="button"
            aria-label="إغلاق نافذة التثبيت"
            onClick={() => setShowGuide(false)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-700 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {isIOS ? (
          <ol className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700 list-decimal list-inside">
            <li>
              افتح زر <strong className="font-semibold text-slate-900">المشاركة (Share)</strong> في شريط Safari.
            </li>
            <li>
              مرّر للأسفل واختر <strong className="font-semibold text-slate-900">إضافة إلى الشاشة الرئيسية</strong>.
            </li>
            <li>
              اضغط <strong className="font-semibold text-slate-900">إضافة</strong> ليعمل التطبيق بنافذة مستقلة.
            </li>
          </ol>
        ) : (
          <div className="mt-4 space-y-4 text-sm leading-relaxed text-slate-700">
            <p>
              افتح هذا التطبيق في نافذة متصفح مستقلة (<strong className="font-semibold text-slate-900">Chrome</strong> أو{' '}
              <strong className="font-semibold text-slate-900">Microsoft Edge</strong>) لتثبيته مباشرة على حاسوبك:
            </p>
            <ol className="space-y-2.5 list-decimal list-inside">
              <li>
                انقر على أيقونة <strong className="font-semibold text-slate-900">التثبيت</strong> داخل شريط العنوان أعلى المتصفح.
              </li>
              <li>
                أو افتح قائمة المتصفح ثم اختر{' '}
                <strong className="font-semibold text-slate-900">التطبيقات</strong> ←{' '}
                <strong className="font-semibold text-slate-900">تثبيت هذا الموقع كتطبيق</strong>.
              </li>
              <li>
                لإنتاج ملف تثبيت مستقل بصيغة{' '}
                <span dir="ltr" className="inline-block font-mono text-xs text-slate-900">.exe</span>{' '}
                (64 بت)، استخدم قسم <strong className="font-semibold text-slate-900">حزمة 64 بت</strong> أدناه.
              </li>
            </ol>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-700 cursor-pointer"
          >
            حسناً
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>

      {modalContent && createPortal(modalContent, document.body)}
    </>
  );
};
