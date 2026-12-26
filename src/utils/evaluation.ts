import { EVALUATION_CRITERIA } from '../data/seedData';
import type {
  AppDataState,
  CriterionKey,
  Employee,
  EvaluationRecord,
  EvaluationScores,
  JobRole,
  TrainingCourse,
  TrainingEnrollment,
} from '../types/domain';

export interface GradeInfo {
  label: string;
  tone: 'emerald' | 'blue' | 'slate' | 'amber' | 'rose';
  needsTraining: boolean;
}

export interface TrainingRecommendation {
  employeeId: string;
  employeeName: string;
  office: string;
  criterionKey: CriterionKey;
  criterionLabel: string;
  score: number;
  courseId: string;
  courseTitle: string;
  alreadyEnrolled: boolean;
}

export interface RolePerformanceStat {
  role: JobRole;
  employeeCount: number;
  averageScore: number | null;
}

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(20, Math.round(value * 100) / 100));
}

export function calculateWeightedScore(scores: EvaluationScores): number {
  let total = 0;
  for (const criterion of EVALUATION_CRITERIA) {
    const score = clampScore(scores[criterion.key] ?? 0);
    total += score * criterion.weight;
  }
  return Math.round(total * 100) / 100;
}

export function classifyGrade(score: number): GradeInfo {
  const s = clampScore(score);
  if (s >= 16) return { label: 'ممتاز', tone: 'emerald', needsTraining: false };
  if (s >= 14) return { label: 'جيد جداً', tone: 'blue', needsTraining: false };
  if (s >= 12) return { label: 'جيد', tone: 'slate', needsTraining: false };
  if (s >= 10) return { label: 'مقبول', tone: 'amber', needsTraining: true };
  return { label: 'يحتاج تكوين ومرافقة', tone: 'rose', needsTraining: true };
}

export function getLatestEvaluationForEmployee(
  employeeId: string,
  evaluations: EvaluationRecord[],
): EvaluationRecord | undefined {
  return evaluations
    .filter((ev) => ev.employeeId === employeeId)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

export function computeOverallAverage(evaluations: EvaluationRecord[]): number {
  if (evaluations.length === 0) return 0;
  const sum = evaluations.reduce((acc, ev) => acc + ev.totalScore, 0);
  return Math.round((sum / evaluations.length) * 100) / 100;
}

export function computeRoleStats(
  employees: Employee[],
  evaluations: EvaluationRecord[],
): RolePerformanceStat[] {
  const byRole = new Map<JobRole, { count: number; scores: number[] }>();
  for (const emp of employees) {
    const current = byRole.get(emp.role) ?? { count: 0, scores: [] };
    current.count += 1;
    const latest = getLatestEvaluationForEmployee(emp.id, evaluations);
    if (latest) {
      current.scores.push(latest.totalScore);
    }
    byRole.set(emp.role, current);
  }

  return Array.from(byRole.entries()).map(([role, info]) => ({
    role,
    employeeCount: info.count,
    averageScore:
      info.scores.length > 0
        ? Math.round((info.scores.reduce((a, b) => a + b, 0) / info.scores.length) * 100) / 100
        : null,
  }));
}

export function buildTrainingRecommendations(
  employees: Employee[],
  evaluations: EvaluationRecord[],
  courses: TrainingCourse[],
  enrollments: TrainingEnrollment[],
  threshold = 12,
): TrainingRecommendation[] {
  const recommendations: TrainingRecommendation[] = [];

  for (const emp of employees) {
    const latest = getLatestEvaluationForEmployee(emp.id, evaluations);
    if (!latest) continue;

    for (const criterion of EVALUATION_CRITERIA) {
      const score = latest.scores[criterion.key];
      if (score < threshold) {
        const course =
          courses.find((c) => c.id === criterion.linkedCourseId) ||
          courses.find((c) => c.linkedCriterion === criterion.key);
        if (!course) continue;

        const alreadyEnrolled = enrollments.some(
          (enr) => enr.employeeId === emp.id && enr.courseId === course.id && enr.status !== 'مكتمل',
        );

        recommendations.push({
          employeeId: emp.id,
          employeeName: emp.fullName,
          office: emp.office,
          criterionKey: criterion.key,
          criterionLabel: criterion.label,
          score,
          courseId: course.id,
          courseTitle: course.title,
          alreadyEnrolled,
        });
      }
    }
  }

  return recommendations.sort((a, b) => a.score - b.score);
}

export interface ComplianceAlert {
  id: string;
  employeeId: string;
  employeeName: string;
  wilaya: string;
  office: string;
  criterionLabel: string;
  score: number;
  level: 'عاجل' | 'متابعة';
}

export function computeComplianceAlerts(
  employees: Employee[],
  evaluations: EvaluationRecord[],
): ComplianceAlert[] {
  const alerts: ComplianceAlert[] = [];

  for (const emp of employees) {
    const latest = getLatestEvaluationForEmployee(emp.id, evaluations);
    if (!latest) continue;

    if (latest.scores.securityCompliance < 12) {
      alerts.push({
        id: `alert-sec-${emp.id}`,
        employeeId: emp.id,
        employeeName: emp.fullName,
        wilaya: emp.wilaya,
        office: emp.office,
        criterionLabel: 'احترام إجراءات الأمن والسلامة',
        score: latest.scores.securityCompliance,
        level: latest.scores.securityCompliance < 10 ? 'عاجل' : 'متابعة',
      });
    }

    if (latest.scores.financialAccuracy < 12) {
      alerts.push({
        id: `alert-fin-${emp.id}`,
        employeeId: emp.id,
        employeeName: emp.fullName,
        wilaya: emp.wilaya,
        office: emp.office,
        criterionLabel: 'الدقة في العمليات المالية و CCP',
        score: latest.scores.financialAccuracy,
        level: latest.scores.financialAccuracy < 10 ? 'عاجل' : 'متابعة',
      });
    }
  }

  return alerts.sort((a, b) => a.score - b.score);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateEvaluationsCsv(
  employees: Employee[],
  evaluations: EvaluationRecord[],
): string {
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const headers = [
    'رقم التسجيل',
    'الاسم واللقب',
    'المنصب',
    'مكتب البريد',
    'الولاية',
    'فترة التقييم',
    'تاريخ التقييم',
    ...EVALUATION_CRITERIA.map((c) => c.label),
    'المعدل العام (/20)',
    'التقدير',
    'المقيّم',
    'ملاحظات',
  ];

  const rows = evaluations.map((ev) => {
    const emp = empMap.get(ev.employeeId);
    const grade = classifyGrade(ev.totalScore);
    return [
      emp?.matricule ?? '',
      emp?.fullName ?? '',
      emp?.role ?? '',
      emp?.office ?? '',
      emp?.wilaya ?? '',
      ev.period,
      ev.date,
      ...EVALUATION_CRITERIA.map((c) => ev.scores[c.key]),
      ev.totalScore.toFixed(2),
      grade.label,
      ev.evaluator,
      ev.notes,
    ].map(escapeCsvCell).join(',');
  });

  // UTF-8 BOM ensures Arabic displays correctly in Microsoft Excel on Windows 64-bit
  return `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
}

export function validateBackupPayload(payload: unknown): payload is AppDataState {
  if (!payload || typeof payload !== 'object') return false;
  const obj = payload as Record<string, unknown>;
  if (
    !Array.isArray(obj.employees) ||
    !Array.isArray(obj.evaluations) ||
    !Array.isArray(obj.courses) ||
    !Array.isArray(obj.enrollments)
  ) {
    return false;
  }

  const validEmp = obj.employees.every(
    (e) =>
      e &&
      typeof e === 'object' &&
      typeof (e as Employee).id === 'string' &&
      typeof (e as Employee).fullName === 'string' &&
      typeof (e as Employee).matricule === 'string',
  );
  const validEval = obj.evaluations.every(
    (ev) =>
      ev &&
      typeof ev === 'object' &&
      typeof (ev as EvaluationRecord).id === 'string' &&
      typeof (ev as EvaluationRecord).employeeId === 'string' &&
      typeof (ev as EvaluationRecord).totalScore === 'number',
  );
  const validCourse = obj.courses.every(
    (c) =>
      c &&
      typeof c === 'object' &&
      typeof (c as TrainingCourse).id === 'string' &&
      typeof (c as TrainingCourse).title === 'string',
  );
  const validEnr = obj.enrollments.every(
    (enr) =>
      enr &&
      typeof enr === 'object' &&
      typeof (enr as TrainingEnrollment).id === 'string' &&
      typeof (enr as TrainingEnrollment).courseId === 'string' &&
      typeof (enr as TrainingEnrollment).employeeId === 'string',
  );

  return validEmp && validEval && validCourse && validEnr;
}
