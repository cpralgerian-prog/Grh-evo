import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  ALGERIA_WILAYAS,
  getOfficesForWilaya,
  getWilayaByCode,
  getWilayaByName,
} from '../data/algeriaWilayas';
import { JOB_ROLES } from '../data/seedData';
import type {
  Employee,
  EvaluationRecord,
  JobRole,
  PostalOffice,
  TrainingEnrollment,
} from '../types/domain';
import { classifyGrade, getLatestEvaluationForEmployee } from '../utils/evaluation';

interface EmployeesViewProps {
  employees: Employee[];
  evaluations: EvaluationRecord[];
  enrollments: TrainingEnrollment[];
  customOffices: Record<string, PostalOffice[]>;
  preselectedWilayaCode?: string;
  onClearPreselectedWilaya: () => void;
  canManageEmployees: boolean;
  canDelete: boolean;
  canEvaluate: boolean;
  onAddEmployee: (employee: Omit<Employee, 'id'>) => void;
  onUpdateEmployee: (employee: Employee) => void;
  onDeleteEmployee: (id: string) => void;
  onEvaluateEmployee: (employeeId: string) => void;
}

function makeEmptyForm(wilayaCode = '16', customOffices: Record<string, PostalOffice[]> = {}): Omit<Employee, 'id'> {
  const wilaya = getWilayaByCode(wilayaCode) ?? ALGERIA_WILAYAS[15];
  const offices = getOfficesForWilaya(wilaya.code, customOffices);
  return {
    fullName: '',
    matricule: '',
    role: 'عون شباك',
    wilayaCode: wilaya.code,
    wilaya: wilaya.name,
    directorate: wilaya.directorateName,
    office: offices[1]?.name ?? offices[0]?.name ?? '',
    hireDate: new Date().toISOString().slice(0, 10),
  };
}

export const EmployeesView: React.FC<EmployeesViewProps> = ({
  employees,
  evaluations,
  enrollments,
  customOffices,
  preselectedWilayaCode,
  onClearPreselectedWilaya,
  canManageEmployees,
  canDelete,
  canEvaluate,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onEvaluateEmployee,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [wilayaFilter, setWilayaFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(Boolean(preselectedWilayaCode));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Employee, 'id'>>(() =>
    makeEmptyForm(preselectedWilayaCode || '16', customOffices),
  );
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedWilayaCode && canManageEmployees) {
      setEditingId(null);
      setForm(makeEmptyForm(preselectedWilayaCode, customOffices));
      setWilayaFilter(preselectedWilayaCode);
      setShowForm(true);
      onClearPreselectedWilaya();
    }
  }, [preselectedWilayaCode, canManageEmployees, customOffices, onClearPreselectedWilaya]);

  const currentWilayaCode =
    form.wilayaCode || getWilayaByName(form.wilaya)?.code || '16';
  const availableOffices = useMemo(
    () => getOfficesForWilaya(currentWilayaCode, customOffices),
    [currentWilayaCode, customOffices],
  );

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      const empWilayaCode = emp.wilayaCode || getWilayaByName(emp.wilaya)?.code || '';
      if (roleFilter !== 'all' && emp.role !== roleFilter) return false;
      if (wilayaFilter !== 'all' && empWilayaCode !== wilayaFilter) return false;
      if (!q) return true;
      return (
        emp.fullName.toLowerCase().includes(q) ||
        emp.matricule.toLowerCase().includes(q) ||
        emp.office.toLowerCase().includes(q) ||
        emp.wilaya.toLowerCase().includes(q)
      );
    });
  }, [employees, search, roleFilter, wilayaFilter]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(makeEmptyForm(wilayaFilter !== 'all' ? wilayaFilter : '16', customOffices));
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (emp: Employee) => {
    const code = emp.wilayaCode || getWilayaByName(emp.wilaya)?.code || '16';
    const wilaya = getWilayaByCode(code);
    setEditingId(emp.id);
    setForm({
      fullName: emp.fullName,
      matricule: emp.matricule,
      role: emp.role,
      wilayaCode: code,
      wilaya: wilaya?.name ?? emp.wilaya,
      directorate: emp.directorate || wilaya?.directorateName,
      office: emp.office,
      hireDate: emp.hireDate,
    });
    setFormError('');
    setShowForm(true);
  };

  const handleWilayaChange = (code: string) => {
    const wilaya = getWilayaByCode(code);
    if (!wilaya) return;
    const offices = getOfficesForWilaya(code, customOffices);
    setForm((prev) => ({
      ...prev,
      wilayaCode: code,
      wilaya: wilaya.name,
      directorate: wilaya.directorateName,
      office: offices[1]?.name ?? offices[0]?.name ?? '',
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.matricule.trim() || !form.office.trim()) {
      setFormError('يرجى إدخال الاسم واللقب، رقم التسجيل، ومكتب البريد.');
      return;
    }

    const wilaya = getWilayaByCode(currentWilayaCode);
    const payload: Omit<Employee, 'id'> = {
      fullName: form.fullName.trim(),
      matricule: form.matricule.trim().toUpperCase(),
      role: form.role,
      wilayaCode: currentWilayaCode,
      wilaya: wilaya?.name ?? form.wilaya,
      directorate: wilaya?.directorateName ?? form.directorate,
      office: form.office.trim(),
      hireDate: form.hireDate,
    };

    if (editingId) {
      onUpdateEmployee({ id: editingId, ...payload });
    } else {
      onAddEmployee(payload);
    }

    setShowForm(false);
    setEditingId(null);
    setForm(makeEmptyForm('16', customOffices));
    setFormError('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">دليل العمال</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            تسجيل وتوزيع عمال بريد الجزائر عبر جميع الولايات (58 ولاية) والمديريات والمكاتب.
          </p>
        </div>

        {canManageEmployees && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0B2E59] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>إضافة عامل</span>
          </button>
        )}
      </div>

      {/* Add / Edit Form */}
      {showForm && canManageEmployees && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'تعديل بيانات العامل' : 'تسجيل عامل جديد'}
            </h2>
            <button
              type="button"
              aria-label="إغلاق النموذج"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="emp-fullname" className="block text-sm font-medium text-slate-800 mb-1">
                الاسم واللقب *
              </label>
              <input
                id="emp-fullname"
                type="text"
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="مثال: كريم بن علي"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
              />
            </div>

            <div>
              <label htmlFor="emp-matricule" className="block text-sm font-medium text-slate-800 mb-1">
                رقم التسجيل (Matricule) *
              </label>
              <input
                id="emp-matricule"
                type="text"
                dir="ltr"
                value={form.matricule}
                onChange={(e) => setForm((p) => ({ ...p, matricule: e.target.value }))}
                placeholder="AP-2026-109"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
              />
            </div>

            <div>
              <label htmlFor="emp-role" className="block text-sm font-medium text-slate-800 mb-1">
                المنصب الوظيفي
              </label>
              <select
                id="emp-role"
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as JobRole }))}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
              >
                {JOB_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="emp-wilaya" className="block text-sm font-medium text-slate-800 mb-1">
                الولاية (58 ولاية)
              </label>
              <select
                id="emp-wilaya"
                value={currentWilayaCode}
                onChange={(e) => handleWilayaChange(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
              >
                {ALGERIA_WILAYAS.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.code} - {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="emp-office" className="block text-sm font-medium text-slate-800 mb-1">
                مكتب البريد / الوحدة *
              </label>
              <input
                id="emp-office"
                type="text"
                list="wilaya-offices-datalist"
                value={form.office}
                onChange={(e) => setForm((p) => ({ ...p, office: e.target.value }))}
                placeholder="اختر أو اكتب اسم المكتب"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
              />
              <datalist id="wilaya-offices-datalist">
                {availableOffices.map((off) => (
                  <option key={off.id} value={off.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="emp-hiredate" className="block text-sm font-medium text-slate-800 mb-1">
                تاريخ التعيين
              </label>
              <input
                id="emp-hiredate"
                type="date"
                dir="ltr"
                value={form.hireDate}
                onChange={(e) => setForm((p) => ({ ...p, hireDate: e.target.value }))}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
              />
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
              {editingId ? 'حفظ التعديلات' : 'حفظ العامل'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="بحث في دليل العمال"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالاسم، رقم التسجيل، المكتب أو الولاية..."
            className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white pr-10 pl-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20"
          />
        </div>

        <select
          aria-label="تصفية حسب الولاية"
          value={wilayaFilter}
          onChange={(e) => setWilayaFilter(e.target.value)}
          className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
        >
          <option value="all">جميع الولايات (58)</option>
          {ALGERIA_WILAYAS.map((w) => (
            <option key={w.code} value={w.code}>
              {w.code} - {w.name}
            </option>
          ))}
        </select>

        <select
          aria-label="تصفية حسب المنصب"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
        >
          <option value="all">جميع المناصب ({employees.length})</option>
          {JOB_ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filteredEmployees.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">لا توجد نتائج مطابقة للبحث الحالي.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setRoleFilter('all');
                setWilayaFilter('all');
              }}
              className="mt-3 text-sm font-medium text-[#0F3D73] hover:underline cursor-pointer"
            >
              عرض جميع العمال
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">العامل</th>
                  <th className="px-4 py-3">رقم التسجيل</th>
                  <th className="px-4 py-3">المديرية / المكتب والولاية</th>
                  <th className="px-4 py-3">آخر تقييم</th>
                  <th className="px-4 py-3">التكوينات</th>
                  <th className="px-4 py-3 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredEmployees.map((emp) => {
                  const latest = getLatestEvaluationForEmployee(emp.id, evaluations);
                  const completedCount = enrollments.filter(
                    (enr) => enr.employeeId === emp.id && enr.status === 'مكتمل',
                  ).length;
                  const grade = latest ? classifyGrade(latest.totalScore) : null;
                  const wCode = emp.wilayaCode || getWilayaByName(emp.wilaya)?.code;

                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{emp.fullName}</div>
                        <div className="text-xs text-slate-500">{emp.role}</div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700 whitespace-nowrap" dir="ltr">
                        {emp.matricule}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-slate-900">{emp.office}</div>
                        <div className="text-xs text-slate-500">
                          {wCode ? `${wCode} - ` : ''}{emp.wilaya}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {latest && grade ? (
                          <div>
                            <span dir="ltr" className="inline-block font-mono text-xs font-semibold text-slate-900 tabular-nums">
                              {latest.totalScore.toFixed(2)} / 20
                            </span>
                            <div className="text-xs text-slate-500">{grade.label}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">غير مقيّم بعد</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {completedCount} مكتملة
                      </td>
                      <td className="px-4 py-3.5 text-left whitespace-nowrap">
                        {confirmDeleteId === emp.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteEmployee(emp.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-md bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 cursor-pointer"
                            >
                              تأكيد الحذف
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
                            {canEvaluate && (
                              <button
                                type="button"
                                aria-label={`تقييم ${emp.fullName}`}
                                onClick={() => onEvaluateEmployee(emp.id)}
                                className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-[#0F3D73] hover:bg-slate-100 cursor-pointer"
                              >
                                <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>تقييم</span>
                              </button>
                            )}
                            {canManageEmployees && (
                              <button
                                type="button"
                                aria-label={`تعديل ${emp.fullName}`}
                                onClick={() => openEditForm(emp)}
                                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                aria-label={`حذف ${emp.fullName}`}
                                onClick={() => setConfirmDeleteId(emp.id)}
                                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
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
