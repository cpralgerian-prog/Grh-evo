import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ALGERIA_WILAYAS, getOfficesForWilaya, getWilayaByCode } from '../data/algeriaWilayas';
import type { DispatchType, PostalDispatch, PostalOffice } from '../types/domain';
import {
  DISPATCH_TYPES,
  evaluateDispatches,
  generateDispatchesCsv,
  getTodayIsoDate,
} from '../utils/dispatches';
import { triggerFileDownload } from '../utils/storage';

interface DispatchesViewProps {
  dispatches: PostalDispatch[];
  customOffices: Record<string, PostalOffice[]>;
  scopedWilayaCode?: string;
  canManage: boolean;
  canDelete: boolean;
  onAddDispatch: (dispatch: Omit<PostalDispatch, 'id'>) => void;
  onConfirmDelivered: (id: string) => void;
  onDeleteDispatch: (id: string) => void;
}

type FilterTab = 'all' | 'overdue' | 'due_soon' | 'in_transit' | 'delivered';

export const DispatchesView: React.FC<DispatchesViewProps> = ({
  dispatches,
  customOffices,
  scopedWilayaCode,
  canManage,
  canDelete,
  onAddDispatch,
  onConfirmDelivered,
  onDeleteDispatch,
}) => {
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add dispatch form state
  const today = getTodayIsoDate();
  const [trackingCode, setTrackingCode] = useState(() => `AP-2026-${Math.floor(1000 + Math.random() * 8999)}`);
  const [type, setType] = useState<DispatchType>('بريد مسجل');
  const [originWilayaCode, setOriginWilayaCode] = useState(scopedWilayaCode ?? '16');
  const [originOffice, setOriginOffice] = useState(() => {
    const list = getOfficesForWilaya(scopedWilayaCode ?? '16', customOffices);
    return list[1]?.name ?? list[0]?.name ?? '';
  });
  const [destWilayaCode, setDestWilayaCode] = useState(scopedWilayaCode === '31' ? '16' : '31');
  const [destOffice, setDestOffice] = useState(() => {
    const list = getOfficesForWilaya(scopedWilayaCode === '31' ? '16' : '31', customOffices);
    return list[1]?.name ?? list[0]?.name ?? '';
  });
  const [dispatchedDate, setDispatchedDate] = useState(today);
  const [maxDurationDays, setMaxDurationDays] = useState(3);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const originOfficesList = useMemo(
    () => getOfficesForWilaya(originWilayaCode, customOffices),
    [originWilayaCode, customOffices],
  );
  const destOfficesList = useMemo(
    () => getOfficesForWilaya(destWilayaCode, customOffices),
    [destWilayaCode, customOffices],
  );

  const evaluated = useMemo(() => evaluateDispatches(dispatches, today), [dispatches, today]);

  const overdueList = useMemo(() => evaluated.filter((d) => d.isOverdue), [evaluated]);
  const dueSoonCount = useMemo(
    () => evaluated.filter((d) => d.severity === 'due_soon').length,
    [evaluated],
  );
  const deliveredCount = useMemo(
    () => evaluated.filter((d) => d.severity === 'delivered').length,
    [evaluated],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evaluated.filter((d) => {
      if (filterTab === 'overdue' && !d.isOverdue) return false;
      if (filterTab === 'due_soon' && d.severity !== 'due_soon') return false;
      if (filterTab === 'in_transit' && d.status !== 'قيد الإرسال') return false;
      if (filterTab === 'delivered' && d.status === 'قيد الإرسال') return false;

      if (!q) return true;
      const originName = getWilayaByCode(d.originWilayaCode)?.name ?? '';
      const destName = getWilayaByCode(d.destWilayaCode)?.name ?? '';
      return (
        d.trackingCode.toLowerCase().includes(q) ||
        d.type.toLowerCase().includes(q) ||
        d.originOffice.toLowerCase().includes(q) ||
        d.destOffice.toLowerCase().includes(q) ||
        originName.toLowerCase().includes(q) ||
        destName.toLowerCase().includes(q)
      );
    });
  }, [evaluated, filterTab, search]);

  const handleOriginWilayaChange = (code: string) => {
    setOriginWilayaCode(code);
    const list = getOfficesForWilaya(code, customOffices);
    setOriginOffice(list[1]?.name ?? list[0]?.name ?? '');
  };

  const handleDestWilayaChange = (code: string) => {
    setDestWilayaCode(code);
    const list = getOfficesForWilaya(code, customOffices);
    setDestOffice(list[1]?.name ?? list[0]?.name ?? '');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!trackingCode.trim()) {
      setFormError('يرجى إدخال رقم تتبع الإرسالية.');
      return;
    }
    if (!originOffice.trim() || !destOffice.trim()) {
      setFormError('يرجى تحديد مكتب الإرسال ومكتب الوصول.');
      return;
    }
    if (!Number.isFinite(maxDurationDays) || maxDurationDays < 1) {
      setFormError('المدة القصوى يجب أن تكون يوماً واحداً على الأقل.');
      return;
    }

    onAddDispatch({
      trackingCode: trackingCode.trim(),
      type,
      originWilayaCode,
      originOffice: originOffice.trim(),
      destWilayaCode,
      destOffice: destOffice.trim(),
      dispatchedDate,
      maxDurationDays: Math.round(maxDurationDays),
      status: 'قيد الإرسال',
      notes: notes.trim(),
    });

    setTrackingCode(`AP-2026-${Math.floor(1000 + Math.random() * 8999)}`);
    setDispatchedDate(today);
    setNotes('');
    setShowForm(false);
  };

  const handleExportCsv = () => {
    const csv = generateDispatchesCsv(dispatches, today);
    triggerFileDownload(csv, `algerie-poste-dispatches-${today}.csv`, 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            الإرساليات وتنبيهات تجاوز المدة
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            متابعة الإرساليات والطرود البريدية بين الولايات ورصد أي إرسالية تعدّت المدة المحددة فوراً.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden={true} />
            <span>تصدير Excel (CSV)</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B2E59] cursor-pointer"
            >
              {showForm ? (
                <>
                  <X className="h-4 w-4" aria-hidden={true} />
                  <span>إغلاق النموذج</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden={true} />
                  <span>تسجيل إرسالية جديدة</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-xl border border-slate-200 overflow-hidden">
        <div className="bg-white p-5">
          <p className="text-sm text-slate-600">إجمالي الإرساليات</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">{evaluated.length}</p>
          <p className="mt-1 text-xs text-slate-500">
            {scopedWilayaCode ? `نطاق ولاية ${getWilayaByCode(scopedWilayaCode)?.name ?? ''}` : 'على المستوى الوطني (58 ولاية)'}
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-sm text-slate-600">تعدّت المدة (تنبيهات)</p>
          <p className={`mt-2 text-3xl font-bold tabular-nums ${overdueList.length > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {overdueList.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {overdueList.length > 0 ? 'تتطلب معالجة وتأكيد استلام عاجل' : 'لا توجد تأخيرات حالياً'}
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-sm text-slate-600">تقترب من المهلة</p>
          <p className="mt-2 text-3xl font-bold text-amber-700 tabular-nums">{dueSoonCount}</p>
          <p className="mt-1 text-xs text-slate-500">متبقٍ يوم واحد أو تنتهي اليوم</p>
        </div>

        <div className="bg-white p-5">
          <p className="text-sm text-slate-600">مستلمة ومؤكدة</p>
          <p className="mt-2 text-3xl font-bold text-emerald-700 tabular-nums">{deliveredCount}</p>
          <p className="mt-1 text-xs text-slate-500">إرساليات مُغلقة</p>
        </div>
      </div>

      {/* Add Dispatch Form */}
      {showForm && canManage && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#0F3D73]/25 bg-white p-5 sm:p-6 space-y-5"
        >
          <h2 className="text-base font-semibold text-slate-900">تسجيل إرسالية بريدية جديدة</h2>
          {formError && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="disp-code" className="block text-xs font-medium text-slate-700 mb-1">
                رقم التتبع
              </label>
              <input
                id="disp-code"
                type="text"
                dir="ltr"
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-left font-mono text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="disp-type" className="block text-xs font-medium text-slate-700 mb-1">
                نوع الإرسالية
              </label>
              <select
                id="disp-type"
                value={type}
                onChange={(e) => setType(e.target.value as DispatchType)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
              >
                {DISPATCH_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="disp-date" className="block text-xs font-medium text-slate-700 mb-1">
                تاريخ الإرسال
              </label>
              <input
                id="disp-date"
                type="date"
                dir="ltr"
                value={dispatchedDate}
                onChange={(e) => setDispatchedDate(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="disp-sla" className="block text-xs font-medium text-slate-700 mb-1">
                المدة القصوى المسموحة (أيام)
              </label>
              <input
                id="disp-sla"
                type="number"
                min={1}
                max={60}
                value={maxDurationDays}
                onChange={(e) => setMaxDurationDays(Number(e.target.value))}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="disp-origin-wilaya" className="block text-xs font-medium text-slate-700 mb-1">
                ولاية الإرسال
              </label>
              <select
                id="disp-origin-wilaya"
                value={originWilayaCode}
                disabled={Boolean(scopedWilayaCode)}
                onChange={(e) => handleOriginWilayaChange(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-100 focus:border-[#0F3D73] focus:outline-none"
              >
                {ALGERIA_WILAYAS.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.code} - {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="disp-origin-office" className="block text-xs font-medium text-slate-700 mb-1">
                مكتب الإرسال
              </label>
              <input
                id="disp-origin-office"
                type="text"
                list="disp-origin-offices"
                value={originOffice}
                onChange={(e) => setOriginOffice(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                required
              />
              <datalist id="disp-origin-offices">
                {originOfficesList.map((o) => (
                  <option key={o.id} value={o.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="disp-dest-wilaya" className="block text-xs font-medium text-slate-700 mb-1">
                ولاية الوصول
              </label>
              <select
                id="disp-dest-wilaya"
                value={destWilayaCode}
                onChange={(e) => handleDestWilayaChange(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
              >
                {ALGERIA_WILAYAS.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.code} - {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="disp-dest-office" className="block text-xs font-medium text-slate-700 mb-1">
                مكتب الوصول
              </label>
              <input
                id="disp-dest-office"
                type="text"
                list="disp-dest-offices"
                value={destOffice}
                onChange={(e) => setDestOffice(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                required
              />
              <datalist id="disp-dest-offices">
                {destOfficesList.map((o) => (
                  <option key={o.id} value={o.name} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="disp-notes" className="block text-xs font-medium text-slate-700 mb-1">
              ملاحظات (اختياري)
            </label>
            <input
              id="disp-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: محتوى الإرسالية أو سبب الأولوية..."
              className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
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
              حفظ الإرسالية
            </button>
          </div>
        </form>
      )}

      {/* Overdue Alert Banner */}
      {overdueList.length > 0 && (
        <section
          aria-label="تنبيهات الإرساليات التي تعدت المدة"
          className="rounded-xl border border-rose-200 bg-rose-50/70 overflow-hidden"
        >
          <div className="flex items-center gap-2 border-b border-rose-200 px-5 py-3.5 text-rose-800">
            <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden={true} />
            <h2 className="text-sm font-bold">
              تنبيه عاجل: توجد {overdueList.length} إرساليات تعدّت المدة المحددة
            </h2>
          </div>
          <div className="divide-y divide-rose-200/70">
            {overdueList.map((d) => {
              const originName = getWilayaByCode(d.originWilayaCode)?.name ?? d.originWilayaCode;
              const destName = getWilayaByCode(d.destWilayaCode)?.name ?? d.destWilayaCode;
              return (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="inline-block font-mono text-xs font-bold text-rose-900">
                        {d.trackingCode}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">{d.type}</span>
                      <span className="text-xs font-semibold text-rose-700">{d.severityLabel}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-700">
                      من <strong>{originName}</strong> ({d.originOffice}) إلى{' '}
                      <strong>{destName}</strong> ({d.destOffice}) · تاريخ الإرسال:{' '}
                      <span dir="ltr" className="inline-block font-mono">{d.dispatchedDate}</span> · المدة:{' '}
                      {d.maxDurationDays} أيام
                    </p>
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onConfirmDelivered(d.id)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>تأكيد الاستلام</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Dispatches Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden={true} />
            <input
              type="search"
              aria-label="بحث في الإرساليات"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث برقم التتبع أو الولاية أو المكتب..."
              className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pr-9 pl-3 text-xs text-slate-900 focus:border-[#0F3D73] focus:outline-none"
            />
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {[
              { id: 'all', label: 'الكل' },
              { id: 'overdue', label: `تعدّت المدة (${overdueList.length})` },
              { id: 'due_soon', label: `قريبة (${dueSoonCount})` },
              { id: 'in_transit', label: 'قيد الإرسال' },
              { id: 'delivered', label: 'مستلمة' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id as FilterTab)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  filterTab === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            <Package className="mx-auto h-7 w-7 text-slate-300 mb-2" aria-hidden={true} />
            <span>لا توجد إرساليات مطابقة للفلتر المحدد.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">رقم التتبع / النوع</th>
                  <th className="px-4 py-3">المسار (من ← إلى)</th>
                  <th className="px-4 py-3">الإرسال / المهلة</th>
                  <th className="px-4 py-3">الحالة الزمنية</th>
                  <th className="px-4 py-3 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((d) => {
                  const originName = getWilayaByCode(d.originWilayaCode)?.name ?? d.originWilayaCode;
                  const destName = getWilayaByCode(d.destWilayaCode)?.name ?? d.destWilayaCode;
                  return (
                    <tr
                      key={d.id}
                      className={
                        d.severity === 'critical'
                          ? 'bg-rose-50/40'
                          : d.severity === 'overdue'
                            ? 'bg-amber-50/35'
                            : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="px-5 py-3.5">
                        <div dir="ltr" className="font-mono text-xs font-bold text-[#0F3D73] text-right">
                          {d.trackingCode}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">{d.type}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <div>
                          <strong>{originName}</strong> · {d.originOffice}
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          ← <strong>{destName}</strong> · {d.destOffice}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        <div dir="ltr" className="font-mono text-right">{d.dispatchedDate}</div>
                        <div className="text-slate-500 mt-0.5 tabular-nums">
                          الحد: {d.maxDurationDays} أيام · الاستحقاق:{' '}
                          <span dir="ltr" className="inline-block font-mono">{d.dueDate}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            d.severity === 'critical' || d.severity === 'overdue'
                              ? 'text-rose-700'
                              : d.severity === 'due_soon'
                                ? 'text-amber-700'
                                : d.severity === 'delivered'
                                  ? 'text-emerald-700'
                                  : 'text-slate-700'
                          }`}
                        >
                          {d.isOverdue ? (
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden={true} />
                          ) : d.severity === 'due_soon' ? (
                            <Clock className="h-3.5 w-3.5" aria-hidden={true} />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                          )}
                          <span>{d.severityLabel}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-left whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {d.status === 'قيد الإرسال' && canManage && (
                            <button
                              type="button"
                              onClick={() => onConfirmDelivered(d.id)}
                              className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                            >
                              تأكيد الاستلام
                            </button>
                          )}
                          {canDelete && (
                            confirmDeleteId === d.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteDispatch(d.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                                >
                                  تأكيد
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-xs text-slate-500 hover:underline cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`حذف الإرسالية ${d.trackingCode}`}
                                onClick={() => setConfirmDeleteId(d.id)}
                                className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden={true} />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
