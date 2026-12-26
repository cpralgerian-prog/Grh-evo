import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import type { AppDataState } from '../types/domain';
import { generateEvaluationsCsv, validateBackupPayload } from '../utils/evaluation';
import { triggerFileDownload } from '../utils/storage';
import { PackageBuilderPanel } from './PackageBuilderPanel';
import { ReadinessSection } from './ReadinessSection';

interface SettingsBackupViewProps {
  data: AppDataState;
  onImportData: (newData: AppDataState) => void;
  onResetData: () => void;
}

export const SettingsBackupView: React.FC<SettingsBackupViewProps> = ({
  data,
  onImportData,
  onResetData,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExportJson = () => {
    const json = JSON.stringify(data, null, 2);
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(json, `algerie-poste-backup-${dateStamp}.json`, 'application/json;charset=utf-8');
    setFeedback({ type: 'ok', message: 'تم تنزيل نسخة احتياطية كاملة بصيغة JSON.' });
  };

  const handleExportCsv = () => {
    const csv = generateEvaluationsCsv(data.employees, data.evaluations);
    triggerFileDownload(csv, 'algerie-poste-evaluations.csv', 'text/csv;charset=utf-8');
    setFeedback({ type: 'ok', message: 'تم تصدير سجل التقييمات بصيغة Excel (CSV).' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!validateBackupPayload(parsed)) {
        setFeedback({ type: 'err', message: 'ملف النسخة الاحتياطية غير صالح أو تنسيقه غير مطابق.' });
        return;
      }
      onImportData(parsed);
      setFeedback({ type: 'ok', message: 'تم استعادة البيانات بنجاح.' });
    } catch {
      setFeedback({ type: 'err', message: 'تعذرت قراءة الملف. يرجى التأكد أنه ملف JSON صحيح.' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          التثبيت والنسخ الاحتياطي
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          حفظ البيانات محلياً على جهازك وتجهيز حزمة البرنامج للتثبيت على حاسوب 64 بت.
        </p>
      </div>

      {/* Local Backup & Export Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">النسخ الاحتياطي وتبادل البيانات</h2>
          <p className="mt-1 text-sm text-slate-600">
            تُحفظ جميع البيانات تلقائياً في جهازك وتعمل دون إنترنت. يمكنك تصدير نسخة احتياطية لنقلها إلى حاسوب آخر.
          </p>
        </div>

        {feedback && (
          <p
            role="status"
            className={`rounded-lg border px-3.5 py-2.5 text-sm ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.message}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B2E59] cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>تنزيل نسخة احتياطية (JSON)</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>تصدير التقييمات (CSV)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>استيراد نسخة احتياطية</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e)}
            className="sr-only"
          />
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-500 tabular-nums">
            {data.employees.length} عمال · {data.evaluations.length} تقييمات · {data.dispatches.length} إرساليات · {data.courses.length} دورات · {data.accounts.length} حساباً
          </div>

          {confirmReset ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-rose-700">استعادة البيانات النموذجية؟</span>
              <button
                type="button"
                onClick={() => {
                  onResetData();
                  setConfirmReset(false);
                  setFeedback({ type: 'ok', message: 'تمت إعادة ضبط البيانات إلى الوضع النموذجي.' });
                }}
                className="rounded-md bg-rose-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-800 cursor-pointer"
              >
                تأكيد
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إعادة ضبط البيانات التجريبية</span>
            </button>
          )}
        </div>
      </section>

      {/* Reuse 64-bit desktop installer builder & live PWA readiness checks */}
      <PackageBuilderPanel />
      <ReadinessSection />
    </div>
  );
};
