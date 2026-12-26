import React, { useMemo, useState } from 'react';
import { Building2, Plus, Search, UserPlus, X } from 'lucide-react';
import {
  ALGERIA_WILAYAS,
  CENTRAL_DIRECTORATES,
  getOfficesForWilaya,
} from '../data/algeriaWilayas';
import type { Employee, EvaluationRecord, PostalOffice } from '../types/domain';
import { classifyGrade, getLatestEvaluationForEmployee } from '../utils/evaluation';

interface OrgStructureViewProps {
  employees: Employee[];
  evaluations: EvaluationRecord[];
  customOffices: Record<string, PostalOffice[]>;
  canManageOrg: boolean;
  onAddOffice: (wilayaCode: string, office: Omit<PostalOffice, 'id'>) => void;
  onAddEmployeeInWilaya: (wilayaCode: string) => void;
}

const REGIONS: Array<'الكل' | 'الوسط' | 'الشرق' | 'الغرب' | 'الجنوب'> = [
  'الكل',
  'الوسط',
  'الشرق',
  'الغرب',
  'الجنوب',
];

const OFFICE_TYPES: PostalOffice['type'][] = [
  'مكتب فرعي',
  'مكتب مركزي',
  'قباضة رئيسية',
  'مركز فرز وتوزيع',
];

export const OrgStructureView: React.FC<OrgStructureViewProps> = ({
  employees,
  evaluations,
  customOffices,
  canManageOrg,
  onAddOffice,
  onAddEmployeeInWilaya,
}) => {
  const [regionFilter, setRegionFilter] = useState<'الكل' | 'الوسط' | 'الشرق' | 'الغرب' | 'الجنوب'>('الكل');
  const [search, setSearch] = useState('');
  const [selectedCode, setSelectedCode] = useState<string>('16');
  const [showAddOffice, setShowAddOffice] = useState(false);
  const [officeName, setOfficeName] = useState('');
  const [officeCode, setOfficeCode] = useState('');
  const [officeType, setOfficeType] = useState<PostalOffice['type']>('مكتب فرعي');
  const [officeError, setOfficeError] = useState('');

  const filteredWilayas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALGERIA_WILAYAS.filter((w) => {
      if (regionFilter !== 'الكل' && w.region !== regionFilter) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.code.includes(q) ||
        w.directorateName.toLowerCase().includes(q)
      );
    });
  }, [regionFilter, search]);

  const selectedWilaya = useMemo(
    () => ALGERIA_WILAYAS.find((w) => w.code === selectedCode) ?? ALGERIA_WILAYAS[15],
    [selectedCode],
  );

  const selectedOffices = useMemo(
    () => getOfficesForWilaya(selectedWilaya.code, customOffices),
    [selectedWilaya.code, customOffices],
  );

  const employeesByWilaya = useMemo(() => {
    const map = new Map<string, Employee[]>();
    for (const emp of employees) {
      const key = emp.wilayaCode || ALGERIA_WILAYAS.find((w) => w.name === emp.wilaya)?.code || '';
      const arr = map.get(key) ?? [];
      arr.push(emp);
      map.set(key, arr);
    }
    return map;
  }, [employees]);

  const selectedEmployees = employeesByWilaya.get(selectedWilaya.code) ?? [];

  const handleAddOfficeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!officeName.trim()) {
      setOfficeError('يرجى إدخال اسم المكتب البريدي.');
      return;
    }
    const generatedCode =
      officeCode.trim().toUpperCase() ||
      `${selectedWilaya.code}${String(selectedOffices.length + 10).padStart(3, '0')}`;
    onAddOffice(selectedWilaya.code, {
      name: officeName.trim(),
      code: generatedCode,
      type: officeType,
    });
    setOfficeName('');
    setOfficeCode('');
    setOfficeType('مكتب فرعي');
    setOfficeError('');
    setShowAddOffice(false);
  };

  const totalOffices = useMemo(
    () =>
      ALGERIA_WILAYAS.reduce(
        (acc, w) => acc + getOfficesForWilaya(w.code, customOffices).length,
        0,
      ),
    [customOffices],
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            الهيكل التنظيمي لبريد الجزائر
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            المديرية العامة والمديريات المركزية مع جميع المديريات الولائية (58 ولاية) والمكاتب التابعة لها.
          </p>
        </div>

        <div className="text-xs text-slate-600 tabular-nums">
          <strong className="font-semibold text-slate-900">6</strong> مديريات مركزية ·{' '}
          <strong className="font-semibold text-slate-900">58</strong> مديرية ولائية ·{' '}
          <strong className="font-semibold text-slate-900">{totalOffices}</strong> مكتب ووحدة
        </div>
      </div>

      {/* Central Directorates Level */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          المديرية العامة والمديريات المركزية
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CENTRAL_DIRECTORATES.map((dir) => {
            const isHR = dir.id === 'dir-hr';
            return (
              <article
                key={dir.id}
                className={`rounded-xl border p-4 bg-white ${
                  isHR ? 'border-[#0F3D73]' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 leading-snug">{dir.name}</h3>
                  {isHR && (
                    <span className="text-[11px] font-medium text-[#0F3D73] whitespace-nowrap shrink-0">
                      إشراف كامل
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs font-medium text-[#0F3D73]">{dir.headTitle}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{dir.scope}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* 58 Wilayas Directorates & Offices Master-Detail */}
      <section className="space-y-4 border-t border-slate-200 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            المديريات الولائية والمكاتب (58 ولاية)
          </h2>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {REGIONS.map((region) => {
              const active = regionFilter === region;
              return (
                <button
                  key={region}
                  type="button"
                  onClick={() => setRegionFilter(region)}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {region}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Wilaya list */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="p-3 border-b border-slate-200">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="بحث عن ولاية"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث برقم أو اسم الولاية..."
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pr-9 pl-3 py-1.5 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                />
              </div>
            </div>

            <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100">
              {filteredWilayas.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">لا توجد ولاية مطابقة.</p>
              ) : (
                filteredWilayas.map((w) => {
                  const active = w.code === selectedWilaya.code;
                  const empCount = (employeesByWilaya.get(w.code) ?? []).length;
                  const officeCount = getOfficesForWilaya(w.code, customOffices).length;
                  return (
                    <button
                      key={w.code}
                      type="button"
                      onClick={() => {
                        setSelectedCode(w.code);
                        setShowAddOffice(false);
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-right text-sm transition-colors cursor-pointer ${
                        active ? 'bg-[#0F3D73] text-white' : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          dir="ltr"
                          className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                            active ? 'text-[#F0B429]' : 'text-slate-500'
                          }`}
                        >
                          {w.code}
                        </span>
                        <span className="font-medium truncate">{w.name}</span>
                      </div>
                      <span
                        className={`text-xs tabular-nums shrink-0 ${
                          active ? 'text-white/80' : 'text-slate-500'
                        }`}
                      >
                        {officeCount} م · {empCount} ع
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Selected Wilaya detail */}
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F3D73]/10 text-[#0F3D73] shrink-0">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">
                      ولاية رقم <span dir="ltr" className="font-mono font-semibold text-slate-800">{selectedWilaya.code}</span> · المنطقة: {selectedWilaya.region}
                    </p>
                    <h3 className="mt-0.5 text-lg font-bold text-slate-900">
                      {selectedWilaya.directorateName}
                    </h3>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canManageOrg && (
                    <button
                      type="button"
                      onClick={() => setShowAddOffice((v) => !v)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إضافة مكتب</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAddEmployeeInWilaya(selectedWilaya.code)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F3D73] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B2E59] cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إضافة عامل</span>
                  </button>
                </div>
              </div>

              {showAddOffice && canManageOrg && (
                <form
                  onSubmit={handleAddOfficeSubmit}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-slate-900">
                      إضافة مكتب بريدي جديد في ولاية {selectedWilaya.name}
                    </h4>
                    <button
                      type="button"
                      aria-label="إغلاق"
                      onClick={() => setShowAddOffice(false)}
                      className="text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {officeError && (
                    <p role="alert" className="text-xs text-rose-700">{officeError}</p>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="new-office-name" className="block text-xs font-medium text-slate-700 mb-1">
                        اسم المكتب *
                      </label>
                      <input
                        id="new-office-name"
                        type="text"
                        value={officeName}
                        onChange={(e) => setOfficeName(e.target.value)}
                        placeholder="مثال: مكتب باب الزوار"
                        className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-office-code" className="block text-xs font-medium text-slate-700 mb-1">
                        رمز المكتب (اختياري)
                      </label>
                      <input
                        id="new-office-code"
                        type="text"
                        dir="ltr"
                        value={officeCode}
                        onChange={(e) => setOfficeCode(e.target.value)}
                        placeholder={`${selectedWilaya.code}010-BC`}
                        className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-office-type" className="block text-xs font-medium text-slate-700 mb-1">
                        نوع الوحدة
                      </label>
                      <select
                        id="new-office-type"
                        value={officeType}
                        onChange={(e) => setOfficeType(e.target.value as PostalOffice['type'])}
                        className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                      >
                        {OFFICE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="min-h-[36px] rounded-lg bg-[#0F3D73] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0B2E59] cursor-pointer"
                    >
                      حفظ المكتب
                    </button>
                  </div>
                </form>
              )}

              {/* Offices Table */}
              <div>
                <h4 className="text-sm font-semibold text-slate-900 mb-3">
                  المكاتب والوحدات التابعة ({selectedOffices.length})
                </h4>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-sm text-right">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">الرمز</th>
                        <th className="px-4 py-2.5">اسم الوحدة / المكتب</th>
                        <th className="px-4 py-2.5">التصنيف</th>
                        <th className="px-4 py-2.5 text-left">العمال</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {selectedOffices.map((off) => {
                        const offEmpCount = selectedEmployees.filter((e) => e.office === off.name).length;
                        return (
                          <tr key={off.id}>
                            <td dir="ltr" className="px-4 py-2.5 font-mono text-xs text-slate-600 text-right whitespace-nowrap">
                              {off.code}
                            </td>
                            <td className="px-4 py-2.5 font-medium text-slate-900">{off.name}</td>
                            <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">{off.type}</td>
                            <td className="px-4 py-2.5 text-left font-mono text-xs text-slate-800 tabular-nums">
                              {offEmpCount}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Employees in selected wilaya */}
              <div>
                <h4 className="text-sm font-semibold text-slate-900 mb-2">
                  عمال الولاية المسجّلين ({selectedEmployees.length})
                </h4>
                {selectedEmployees.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    لا يوجد عمال مسجّلون بعد في ولاية {selectedWilaya.name}. يمكنك إضافتهم من زر «إضافة عامل».
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {selectedEmployees.map((emp) => {
                      const latest = getLatestEvaluationForEmployee(emp.id, evaluations);
                      const grade = latest ? classifyGrade(latest.totalScore) : null;
                      return (
                        <li key={emp.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm">
                          <div>
                            <span className="font-medium text-slate-900">{emp.fullName}</span>
                            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                            <span className="text-xs text-slate-500">{emp.role} · {emp.office}</span>
                          </div>
                          {latest && grade ? (
                            <span dir="ltr" className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                              {latest.totalScore.toFixed(2)}/20
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">غير مقيّم</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
