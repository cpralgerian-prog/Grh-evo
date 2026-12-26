import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { EVALUATION_CRITERIA } from '../data/seedData';
import type { Employee, EvaluationRecord } from '../types/domain';
import { classifyGrade } from '../utils/evaluation';

interface EvaluationReportModalProps {
  evaluation: EvaluationRecord | null;
  employee: Employee | undefined;
  onClose: () => void;
}

export const EvaluationReportModal: React.FC<EvaluationReportModalProps> = ({
  evaluation,
  employee,
  onClose,
}) => {
  useEffect(() => {
    if (!evaluation) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [evaluation, onClose]);

  if (!evaluation) return null;

  const grade = classifyGrade(evaluation.totalScore);
  const weakCriteria = EVALUATION_CRITERIA.filter((c) => evaluation.scores[c.key] < 12);

  const modal = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] print:static print:bg-white print:p-0 print:backdrop-blur-none"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        dir="rtl"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl print:max-h-none print:max-w-none print:border-0 print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top action bar (hidden when printing) */}
        <div className="sticky top-0 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4 print:hidden">
          <h2 id="report-modal-title" className="text-base font-semibold text-slate-900">
            بطاقة تقييم الأداء الفردية
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F3D73] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B2E59] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>طباعة البطاقة</span>
            </button>
            <button
              type="button"
              aria-label="إغلاق بطاقة التقييم"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable report body */}
        <div className="p-6 sm:p-8 space-y-6 text-right">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F3D73] pb-4">
            <div>
              <p className="text-xs font-medium text-slate-500">مؤسسة بريد الجزائر · تقييم الموارد البشرية</p>
              <h3 className="mt-1 text-xl font-bold text-[#0F3D73]">
                بطاقة تقييم أداء العامل
              </h3>
            </div>
            <div className="text-sm text-slate-600">
              <div>
                الفترة: <strong className="text-slate-900">{evaluation.period}</strong>
              </div>
              <div className="mt-0.5 tabular-nums">
                التاريخ: <span dir="ltr" className="inline-block font-mono text-xs text-slate-900">{evaluation.date}</span>
              </div>
            </div>
          </div>

          {/* Employee info grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">الاسم واللقب</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{employee?.fullName ?? 'غير محدد'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">رقم التسجيل</dt>
              <dd dir="ltr" className="mt-0.5 font-mono text-xs font-semibold text-slate-900 text-right">
                {employee?.matricule ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">المنصب الوظيفي</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{employee?.role ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">مكتب البريد / الولاية</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {employee ? `${employee.office} · ${employee.wilaya}` : '—'}
              </dd>
            </div>
          </dl>

          {/* Criteria scores table */}
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">معيار التقييم</th>
                  <th className="px-3 py-2.5 text-center">الوزن</th>
                  <th className="px-3 py-2.5 text-center">العلامة (/20)</th>
                  <th className="px-4 py-2.5 text-left">النقطة الموزونة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {EVALUATION_CRITERIA.map((criterion) => {
                  const rawScore = evaluation.scores[criterion.key];
                  const weighted = (rawScore * criterion.weight).toFixed(2);
                  return (
                    <tr key={criterion.key}>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{criterion.label}</td>
                      <td className="px-3 py-2.5 text-center font-mono text-xs text-slate-600 tabular-nums">
                        {Math.round(criterion.weight * 100)}%
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {rawScore.toFixed(1)}
                      </td>
                      <td className="px-4 py-2.5 text-left font-mono text-xs text-slate-700 tabular-nums">
                        {weighted}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
                <tr>
                  <td colSpan={2} className="px-4 py-3 text-slate-900">
                    المعدل العام النهائي
                  </td>
                  <td className="px-3 py-3 text-center text-xs text-[#0F3D73]">{grade.label}</td>
                  <td dir="ltr" className="px-4 py-3 text-left font-mono text-base text-[#0F3D73] tabular-nums">
                    {evaluation.totalScore.toFixed(2)} / 20
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {weakCriteria.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">مجالات يُوصى بتعزيزها عبر التكوين:</p>
              <ul className="mt-1.5 list-disc list-inside space-y-1 text-xs">
                {weakCriteria.map((c) => (
                  <li key={c.key}>
                    {c.label} ({evaluation.scores[c.key]}/20)
                  </li>
                ))}
              </ul>
            </div>
          )}

          {evaluation.notes && (
            <div className="text-sm">
              <p className="font-semibold text-slate-900">ملاحظات وتوصيات المقيّم:</p>
              <p className="mt-1 leading-relaxed text-slate-700">{evaluation.notes}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-8 pt-6 border-t border-slate-200 text-xs text-slate-600">
            <div>
              <p className="font-medium text-slate-900">المسؤول المقيّم</p>
              <p className="mt-1">{evaluation.evaluator}</p>
              <div className="mt-8 border-b border-dashed border-slate-300 w-36" />
            </div>
            <div className="text-left">
              <p className="font-medium text-slate-900">توقيع العامل المعني</p>
              <p className="mt-1">{employee?.fullName ?? ''}</p>
              <div className="mt-8 mr-auto border-b border-dashed border-slate-300 w-36" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};
