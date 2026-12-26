import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  ClipboardCheck,
  GraduationCap,
  Package,
  ShieldCheck,
} from 'lucide-react';
import { getWilayaByCode } from '../data/algeriaWilayas';
import type { AccessRole, ActiveView, AppDataState, EvaluationRecord } from '../types/domain';
import { getOverdueDispatches } from '../utils/dispatches';
import {
  buildTrainingRecommendations,
  classifyGrade,
  computeComplianceAlerts,
  computeOverallAverage,
  computeRoleStats,
} from '../utils/evaluation';
import { getRoleLabel } from '../utils/permissions';

interface DashboardViewProps {
  data: AppDataState;
  activeRole: AccessRole;
  canEvaluate: boolean;
  onNavigate: (view: ActiveView) => void;
  onStartEvaluation: (employeeId?: string) => void;
  onQuickEnroll: (employeeId: string, courseId: string) => void;
  onViewReport: (evaluation: EvaluationRecord) => void;
}

const GRADE_TEXT_COLOR: Record<string, string> = {
  emerald: 'text-emerald-700',
  blue: 'text-[#0F3D73]',
  slate: 'text-slate-700',
  amber: 'text-amber-700',
  rose: 'text-rose-700',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  activeRole,
  canEvaluate,
  onNavigate,
  onStartEvaluation,
  onQuickEnroll,
  onViewReport,
}) => {
  const overallAvg = useMemo(() => computeOverallAverage(data.evaluations), [data.evaluations]);
  const roleStats = useMemo(
    () => computeRoleStats(data.employees, data.evaluations),
    [data.employees, data.evaluations],
  );
  const recommendations = useMemo(
    () =>
      buildTrainingRecommendations(
        data.employees,
        data.evaluations,
        data.courses,
        data.enrollments,
      ),
    [data.employees, data.evaluations, data.courses, data.enrollments],
  );
  const complianceAlerts = useMemo(
    () => computeComplianceAlerts(data.employees, data.evaluations),
    [data.employees, data.evaluations],
  );
  const overdueDispatches = useMemo(
    () => getOverdueDispatches(data.dispatches),
    [data.dispatches],
  );

  const coveredWilayasCount = useMemo(
    () => new Set(data.employees.map((e) => e.wilayaCode || e.wilaya)).size,
    [data.employees],
  );
  const completedTrainings = data.enrollments.filter((e) => e.status === 'مكتمل').length;
  const recentEvaluations = [...data.evaluations]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const employeeMap = new Map(data.employees.map((e) => [e.id, e]));

  return (
    <div className="space-y-8">
      {/* Executive Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            <span className="font-medium text-[#0F3D73]">{getRoleLabel(activeRole)}</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>الهيكل الوطني (58 ولاية)</span>
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            لوحة القيادة — الموارد البشرية
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            رؤية شاملة لأداء العمال، التغطية الولائية، التكوين المستمر، وتنبيهات الرقابة والامتثال.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('org')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Building2 className="h-4 w-4" aria-hidden="true" />
            <span>الهيكل والولايات (58)</span>
          </button>
          {canEvaluate && (
            <button
              type="button"
              onClick={() => onStartEvaluation()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0B2E59] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              <span>تقييم عامل جديد</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-xl border border-slate-200 overflow-hidden">
        <div className="bg-white p-5">
          <p className="text-sm text-slate-600">إجمالي العمال والولايات</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">{data.employees.length}</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            موزّعون على {coveredWilayasCount} من 58 ولاية
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-sm text-slate-600">متوسط الأداء العام</p>
          <p className="mt-2 text-3xl font-bold text-[#0F3D73] tabular-nums" dir="ltr">
            <span className="inline-block w-full text-right">{overallAvg.toFixed(2)} / 20</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">{classifyGrade(overallAvg).label}</p>
        </div>

        <div className="bg-white p-5">
          <p className="text-sm text-slate-600">التكوينات المكتملة</p>
          <p className="mt-2 text-3xl font-bold text-emerald-700 tabular-nums">{completedTrainings}</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            من أصل {data.enrollments.length} تسجيلات
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-sm text-slate-600">إرساليات تعدّت المدة</p>
          <p
            className={`mt-2 text-3xl font-bold tabular-nums ${
              overdueDispatches.length > 0 ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {overdueDispatches.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {complianceAlerts.length} تنبيهات امتثال مفتوحة
          </p>
        </div>
      </div>

      {/* Overdue Dispatches Executive Alert Banner */}
      {overdueDispatches.length > 0 && (
        <section
          aria-label="تنبيه الإرساليات المتأخرة"
          className="rounded-xl border border-rose-200 bg-rose-50/75 overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-200 px-5 py-3.5">
            <div className="flex items-center gap-2 text-rose-800">
              <Package className="h-5 w-5 shrink-0" aria-hidden={true} />
              <h2 className="text-sm font-bold">
                تنبيهات الإرساليات التي تعدّت المدة ({overdueDispatches.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dispatches')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-800 hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>معالجة الإرساليات</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden={true} />
            </button>
          </div>
          <div className="divide-y divide-rose-200/60">
            {overdueDispatches.slice(0, 3).map((d) => {
              const originName = getWilayaByCode(d.originWilayaCode)?.name ?? d.originWilayaCode;
              const destName = getWilayaByCode(d.destWilayaCode)?.name ?? d.destWilayaCode;
              return (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div className="text-slate-800">
                    <span dir="ltr" className="inline-block font-mono font-bold text-rose-900 ml-2">
                      {d.trackingCode}
                    </span>
                    <span className="font-semibold">{d.type}</span>
                    <span className="mx-2 text-rose-300" aria-hidden="true">·</span>
                    <span>
                      {originName} ← {destName}
                    </span>
                  </div>
                  <span className="font-semibold text-rose-700 whitespace-nowrap">
                    {d.severityLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">أحدث التقييمات</h2>
            <button
              type="button"
              onClick={() => onNavigate('evaluations')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F3D73] hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>عرض الكل</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {recentEvaluations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">لا توجد تقييمات مسجّلة بعد.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-5 py-3">العامل</th>
                    <th className="px-4 py-3">الولاية</th>
                    <th className="px-4 py-3">المعدل</th>
                    <th className="px-4 py-3">التقدير</th>
                    <th className="px-4 py-3 text-left">البطاقة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {recentEvaluations.map((ev) => {
                    const emp = employeeMap.get(ev.employeeId);
                    const grade = classifyGrade(ev.totalScore);
                    return (
                      <tr key={ev.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-5 py-3">
                          <div className="font-medium text-slate-900">{emp?.fullName ?? 'عامل غير معروف'}</div>
                          <div className="text-xs text-slate-500">{emp?.role ?? ''}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {emp?.wilaya ?? '—'}
                        </td>
                        <td dir="ltr" className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap text-right">
                          {ev.totalScore.toFixed(2)} / 20
                        </td>
                        <td className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${GRADE_TEXT_COLOR[grade.tone]}`}>
                          {grade.label}
                        </td>
                        <td className="px-4 py-3 text-left whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onViewReport(ev)}
                            className="text-xs font-medium text-[#0F3D73] hover:underline cursor-pointer"
                          >
                            معاينة
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">متوسط الأداء حسب المنصب</h2>
          <p className="mt-1 text-xs text-slate-500">مقارنة أحدث معدل تقييم لكل فئة مهنية (من 20)</p>

          <div className="mt-5 space-y-4">
            {roleStats.map((stat) => {
              const pct = stat.averageScore !== null ? Math.min(100, (stat.averageScore / 20) * 100) : 0;
              return (
                <div key={stat.role} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-800">{stat.role}</span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {stat.employeeCount} {stat.employeeCount === 1 ? 'عامل' : 'عمال'} ·{' '}
                      <strong dir="ltr" className="inline-block font-mono text-slate-900">
                        {stat.averageScore !== null ? `${stat.averageScore.toFixed(2)}/20` : '—'}
                      </strong>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        stat.averageScore !== null && stat.averageScore < 12 ? 'bg-amber-600' : 'bg-[#0F3D73]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Compliance & Training Recommendations side-by-side */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">الرقابة والامتثال</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('governance')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F3D73] hover:underline whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>الصلاحيات والتدقيق</span>
            </button>
          </div>
          {complianceAlerts.length === 0 ? (
            <p className="p-5 text-sm text-slate-600">لا توجد تنبيهات امتثال حالية.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {complianceAlerts.slice(0, 4).map((alert) => (
                <div key={alert.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900">{alert.employeeName}</span>
                    <span
                      className={`text-xs font-semibold ${
                        alert.level === 'عاجل' ? 'text-rose-700' : 'text-amber-700'
                      }`}
                    >
                      {alert.level}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {alert.wilaya} · {alert.criterionLabel}{' '}
                    <span dir="ltr" className="inline-block font-mono font-semibold text-slate-900">
                      ({alert.score}/20)
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-[#D99B16]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">توصيات التكوين التلقائية</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('training')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F3D73] hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>برنامج التكوين</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {recommendations.length === 0 ? (
            <div className="p-6 text-sm text-slate-600">
              جميع المعايير الحالية فوق 12/20 — لا توجد حاجيات تكوين عاجلة.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {recommendations.slice(0, 4).map((rec) => (
                <div
                  key={`${rec.employeeId}-${rec.criterionKey}`}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {rec.employeeName}
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      <span className="text-xs font-normal text-slate-500">{rec.office}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      معيار <strong className="font-medium text-slate-800">{rec.criterionLabel}</strong>{' '}
                      <span dir="ltr" className="inline-block font-mono text-amber-700 font-semibold">
                        ({rec.score}/20)
                      </span>
                    </p>
                  </div>

                  {rec.alreadyEnrolled ? (
                    <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
                      مسجّل في الدورة
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onQuickEnroll(rec.employeeId, rec.courseId)}
                      className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      تسجيل في الدورة
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
