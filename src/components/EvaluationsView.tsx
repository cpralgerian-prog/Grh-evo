import React, { useMemo, useState } from 'react';
import { Download, Eye, Plus, Trash2, X } from 'lucide-react';
import { EVALUATION_CRITERIA } from '../data/seedData';
import type {
  Employee,
  EvaluationRecord,
  EvaluationScores,
} from '../types/domain';
import {
  calculateWeightedScore,
  classifyGrade,
  generateEvaluationsCsv,
} from '../utils/evaluation';
import { triggerFileDownload } from '../utils/storage';

interface EvaluationsViewProps {
  employees: Employee[];
  evaluations: EvaluationRecord[];
  preselectedEmployeeId?: string;
  onClearPreselected: () => void;
  onAddEvaluation: (record: Omit<EvaluationRecord, 'id'>) => void;
  onDeleteEvaluation: (id: string) => void;
  onViewReport: (evaluation: EvaluationRecord) => void;
}

const DEFAULT_SCORES: EvaluationScores = {
  discipline: 14,
  customerService: 14,
  financialAccuracy: 14,
  digitalServices: 14,
  securityCompliance: 14,
  teamwork: 14,
};

const GRADE_TEXT_COLOR: Record<string, string> = {
  emerald: 'text-emerald-700',
  blue: 'text-[#0F3D73]',
  slate: 'text-slate-700',
  amber: 'text-amber-700',
  rose: 'text-rose-700',
};

export const EvaluationsView: React.FC<EvaluationsViewProps> = ({
  employees,
  evaluations,
  preselectedEmployeeId,
  onClearPreselected,
  onAddEvaluation,
  onDeleteEvaluation,
  onViewReport,
}) => {
  const [showForm, setShowForm] = useState(Boolean(preselectedEmployeeId));
  const [employeeId, setEmployeeId] = useState(
    preselectedEmployeeId || employees[0]?.id || '',
  );
  const [period, setPeriod] = useState('الثلاثي الرابع 2026');
  const [evaluator, setEvaluator] = useState('قابض مكتب البريد');
  const [notes, setNotes] = useState('');
  const [scores, setScores] = useState<EvaluationScores>(DEFAULT_SCORES);
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  React.useEffect(() => {
    if (preselectedEmployeeId) {
      setEmployeeId(preselectedEmployeeId);
      setShowForm(true);
      onClearPreselected();
    }
  }, [preselectedEmployeeId, onClearPreselected]);

  const liveTotal = useMemo(() => calculateWeightedScore(scores), [scores]);
  const liveGrade = useMemo(() => classifyGrade(liveTotal), [liveTotal]);
  const employeeMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees],
  );

  const filteredEvaluations = useMemo(() => {
    const sorted = [...evaluations].sort((a, b) => b.date.localeCompare(a.date));
    if (gradeFilter === 'all') return sorted;
    if (gradeFilter === 'needsTraining') {
      return sorted.filter((ev) => classifyGrade(ev.totalScore).needsTraining);
    }
    return sorted.filter((ev) => classifyGrade(ev.totalScore).label === gradeFilter);
  }, [evaluations, gradeFilter]);

  const handleScoreChange = (key: keyof EvaluationScores, value: string) => {
    const num = Number(value);
    setScores((prev) => ({
      ...prev,
      [key]: Number.isFinite(num) ? Math.max(0, Math.min(20, num)) : 0,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) {
      setFormError('يرجى اختيار العامل المراد تقييمه.');
      return;
    }
    if (!period.trim() || !evaluator.trim()) {
      setFormError('يرجى تحديد فترة التقييم واسم المقيّم.');
      return;
    }

    onAddEvaluation({
      employeeId,
      period: period.trim(),
      date: new Date().toISOString().slice(0, 10),
      evaluator: evaluator.trim(),
      scores: { ...scores },
      totalScore: liveTotal,
      notes: notes.trim(),
    });

    setShowForm(false);
    setScores(DEFAULT_SCORES);
    setNotes('');
    setFormError('');
  };

  const handleExportCsv = () => {
    const csv = generateEvaluationsCsv(employees, evaluations);
    triggerFileDownload(csv, 'algerie-poste-evaluations.csv', 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            تقييم أداء العمال
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            تنقيط دوري وفق 6 معايير مهنية موزونة من 20 مع اقتراح التكوينات تلقائياً.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>تصدير Excel (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!employeeId && employees[0]) setEmployeeId(employees[0].id);
              setShowForm(true);
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B2E59] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>تقييم جديد</span>
          </button>
        </div>
      </div>

      {/* Evaluation Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">استمارة تقييم الأداء</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                أي معيار تقل علامته عن 12/20 يُحوَّل تلقائياً إلى توصية تكوين في لوحة المتابعة.
              </p>
            </div>
            <button
              type="button"
              aria-label="إغلاق استمارة التقييم"
              onClick={() => setShowForm(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {formError && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="eval-employee" className="block text-sm font-medium text-slate-800 mb-1">
                العامل *
              </label>
              <select
                id="eval-employee"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
              >
                {employees.length === 0 && <option value="">أضف عاملاً أولاً</option>}
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} — {emp.matricule}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="eval-period" className="block text-sm font-medium text-slate-800 mb-1">
                فترة التقييم *
              </label>
              <input
                id="eval-period"
                type="text"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
              />
            </div>

            <div>
              <label htmlFor="eval-evaluator" className="block text-sm font-medium text-slate-800 mb-1">
                اسم أو صفة المقيّم *
              </label>
              <input
                id="eval-evaluator"
                type="text"
                value={evaluator}
                onChange={(e) => setEvaluator(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {EVALUATION_CRITERIA.map((criterion) => {
              const score = scores[criterion.key];
              return (
                <div
                  key={criterion.key}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor={`score-${criterion.key}`}
                      className="text-sm font-medium text-slate-900"
                    >
                      {criterion.label}{' '}
                      <span className="text-xs font-normal text-slate-500 tabular-nums">
                        ({Math.round(criterion.weight * 100)}%)
                      </span>
                    </label>
                    <p className="mt-0.5 text-xs text-slate-500">{criterion.description}</p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <input
                      type="range"
                      aria-label={`شريط تنقيط ${criterion.label}`}
                      min={0}
                      max={20}
                      step={0.5}
                      value={score}
                      onChange={(e) => handleScoreChange(criterion.key, e.target.value)}
                      className="w-32 sm:w-40 accent-[#0F3D73] cursor-pointer"
                    />
                    <input
                      id={`score-${criterion.key}`}
                      type="number"
                      min={0}
                      max={20}
                      step={0.5}
                      dir="ltr"
                      value={score}
                      onChange={(e) => handleScoreChange(criterion.key, e.target.value)}
                      className="w-16 min-h-[38px] rounded-md border border-slate-300 px-2 py-1 text-center font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-[#0F3D73] focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-end">
            <div className="lg:col-span-8">
              <label htmlFor="eval-notes" className="block text-sm font-medium text-slate-800 mb-1">
                ملاحظات وتوصيات
              </label>
              <textarea
                id="eval-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظات نوعية حول نقاط القوة وفرص التحسين..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
              />
            </div>

            <div className="lg:col-span-4 flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <p className="text-xs text-slate-500">المعدل النهائي المحسوب</p>
                <p className={`mt-0.5 text-sm font-semibold ${GRADE_TEXT_COLOR[liveGrade.tone]}`}>
                  {liveGrade.label}
                </p>
              </div>
              <span dir="ltr" className="font-mono text-2xl font-bold text-[#0F3D73] tabular-nums">
                {liveTotal.toFixed(2)}/20
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0F3D73] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0B2E59] cursor-pointer"
            >
              حفظ التقييم
            </button>
          </div>
        </form>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {[
          { id: 'all', label: 'الكل' },
          { id: 'ممتاز', label: 'ممتاز' },
          { id: 'جيد جداً', label: 'جيد جداً' },
          { id: 'جيد', label: 'جيد' },
          { id: 'needsTraining', label: 'يحتاج تكوين' },
        ].map((item) => {
          const active = gradeFilter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setGradeFilter(item.id)}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* History table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filteredEvaluations.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-600">
            لا توجد تقييمات في هذا التصنيف حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">العامل</th>
                  <th className="px-4 py-3">الفترة</th>
                  <th className="px-4 py-3">التاريخ</th>
                  <th className="px-4 py-3">المعدل</th>
                  <th className="px-4 py-3">التقدير</th>
                  <th className="px-4 py-3 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredEvaluations.map((ev) => {
                  const emp = employeeMap.get(ev.employeeId);
                  const grade = classifyGrade(ev.totalScore);
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{emp?.fullName ?? 'عامل محذوف'}</div>
                        <div className="text-xs text-slate-500">{emp?.office ?? ''}</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">{ev.period}</td>
                      <td dir="ltr" className="px-4 py-3.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap text-right">
                        {ev.date}
                      </td>
                      <td dir="ltr" className="px-4 py-3.5 font-mono text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap text-right">
                        {ev.totalScore.toFixed(2)} / 20
                      </td>
                      <td className={`px-4 py-3.5 text-xs font-medium whitespace-nowrap ${GRADE_TEXT_COLOR[grade.tone]}`}>
                        {grade.label}
                      </td>
                      <td className="px-4 py-3.5 text-left whitespace-nowrap">
                        {confirmDeleteId === ev.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteEvaluation(ev.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-md bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 cursor-pointer"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onViewReport(ev)}
                              className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-[#0F3D73] hover:bg-slate-100 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>البطاقة</span>
                            </button>
                            <button
                              type="button"
                              aria-label="حذف التقييم"
                              onClick={() => setConfirmDeleteId(ev.id)}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
