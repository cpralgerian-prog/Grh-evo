import { getWilayaByCode } from '../data/algeriaWilayas';
import type { DispatchType, PostalDispatch } from '../types/domain';

export const DISPATCH_TYPES: DispatchType[] = [
  'بريد عادي',
  'بريد مسجل',
  'طرد بريدي',
  'إرسالية سريعة EMS',
  'إرسالية إدارية / مالية',
];

export type DispatchAlertSeverity = 'ok' | 'due_soon' | 'overdue' | 'critical' | 'delivered';

export interface EvaluatedDispatch extends PostalDispatch {
  elapsedDays: number;
  remainingDays: number;
  overdueDays: number;
  isOverdue: boolean;
  deliveredLateDays: number;
  severity: DispatchAlertSeverity;
  severityLabel: string;
  dueDate: string;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const yr = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const da = String(dt.getUTCDate()).padStart(2, '0');
  return `${yr}-${mo}-${da}`;
}

function diffDaysUtc(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const startMs = Date.UTC(sy, (sm || 1) - 1, sd || 1);
  const endMs = Date.UTC(ey, (em || 1) - 1, ed || 1);
  return Math.floor((endMs - startMs) / 86_400_000);
}

export function evaluateDispatch(
  dispatch: PostalDispatch,
  todayIso: string = getTodayIsoDate(),
): EvaluatedDispatch {
  const maxDays = Math.max(1, Math.round(dispatch.maxDurationDays || 1));
  const dueDate = addDaysIso(dispatch.dispatchedDate, maxDays);

  if (dispatch.status === 'مستلمة' || dispatch.status === 'مؤكدة التسليم') {
    const endDate = dispatch.deliveredDate || todayIso;
    const elapsedDays = Math.max(0, diffDaysUtc(dispatch.dispatchedDate, endDate));
    const deliveredLateDays = Math.max(0, elapsedDays - maxDays);
    return {
      ...dispatch,
      elapsedDays,
      remainingDays: 0,
      overdueDays: 0,
      isOverdue: false,
      deliveredLateDays,
      severity: 'delivered',
      severityLabel: deliveredLateDays > 0 ? `سُلّمت متأخرة (+${deliveredLateDays} يوم)` : 'سُلّمت ضمن المدة',
      dueDate,
    };
  }

  const elapsedDays = Math.max(0, diffDaysUtc(dispatch.dispatchedDate, todayIso));
  const remainingDays = maxDays - elapsedDays;
  const overdueDays = Math.max(0, elapsedDays - maxDays);
  const isOverdue = overdueDays > 0;

  let severity: DispatchAlertSeverity = 'ok';
  let severityLabel = 'ضمن المدة';

  if (isOverdue) {
    if (overdueDays >= 3) {
      severity = 'critical';
      severityLabel = `تأخير حرج (+${overdueDays} ${overdueDays === 1 ? 'يوم' : 'أيام'})`;
    } else {
      severity = 'overdue';
      severityLabel = `تعدّت المدة (+${overdueDays} ${overdueDays === 1 ? 'يوم' : 'أيام'})`;
    }
  } else if (remainingDays <= 1) {
    severity = 'due_soon';
    severityLabel = remainingDays === 0 ? 'تنتهي المهلة اليوم' : 'بقي يوم واحد';
  }

  return {
    ...dispatch,
    elapsedDays,
    remainingDays,
    overdueDays,
    isOverdue,
    deliveredLateDays: 0,
    severity,
    severityLabel,
    dueDate,
  };
}

export function evaluateDispatches(
  dispatches: PostalDispatch[],
  todayIso: string = getTodayIsoDate(),
): EvaluatedDispatch[] {
  return dispatches
    .map((d) => evaluateDispatch(d, todayIso))
    .sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      if (b.overdueDays !== a.overdueDays) return b.overdueDays - a.overdueDays;
      if (a.severity === 'due_soon' && b.severity !== 'due_soon') return -1;
      if (b.severity === 'due_soon' && a.severity !== 'due_soon') return 1;
      return b.dispatchedDate.localeCompare(a.dispatchedDate);
    });
}

export function getOverdueDispatches(
  dispatches: PostalDispatch[],
  todayIso: string = getTodayIsoDate(),
): EvaluatedDispatch[] {
  return evaluateDispatches(dispatches, todayIso).filter((d) => d.isOverdue);
}

export function filterDispatchesForWilaya(
  dispatches: PostalDispatch[],
  wilayaCode: string,
): PostalDispatch[] {
  return dispatches.filter(
    (d) => d.originWilayaCode === wilayaCode || d.destWilayaCode === wilayaCode,
  );
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateDispatchesCsv(
  dispatches: PostalDispatch[],
  todayIso: string = getTodayIsoDate(),
): string {
  const headers = [
    'رقم التتبع',
    'نوع الإرسالية',
    'ولاية الإرسال',
    'مكتب الإرسال',
    'ولاية الوصول',
    'مكتب الوصول',
    'تاريخ الإرسال',
    'المدة القصوى (أيام)',
    'تاريخ الاستحقاق',
    'الأيام المنقضية',
    'أيام التأخير',
    'الحالة',
    'التقييم الزمني',
    'ملاحظات',
  ];

  const evaluated = evaluateDispatches(dispatches, todayIso);
  const rows = evaluated.map((d) => {
    const originName = getWilayaByCode(d.originWilayaCode)?.name ?? d.originWilayaCode;
    const destName = getWilayaByCode(d.destWilayaCode)?.name ?? d.destWilayaCode;
    return [
      d.trackingCode,
      d.type,
      originName,
      d.originOffice,
      destName,
      d.destOffice,
      d.dispatchedDate,
      d.maxDurationDays,
      d.dueDate,
      d.elapsedDays,
      d.overdueDays,
      d.status,
      d.severityLabel,
      d.notes,
    ].map(escapeCsvCell).join(',');
  });

  return `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
}
