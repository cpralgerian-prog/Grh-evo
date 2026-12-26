import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Lock, ShieldCheck } from 'lucide-react';
import { ALGERIA_WILAYAS } from '../data/algeriaWilayas';
import type {
  AccessRole,
  AuditLogEntry,
  Employee,
  EvaluationRecord,
  PermissionKey,
  RolePermissionsMap,
} from '../types/domain';
import { computeComplianceAlerts } from '../utils/evaluation';
import { ACCESS_ROLES, PERMISSION_DEFINITIONS } from '../utils/permissions';
import { AccountsManagerSection } from './AccountsManagerSection';
import { CloudWilayaManager } from './CloudWilayaManager';
import type { CloudWilayaConfig } from '../lib/cloudSync';
import type { UserAccount } from '../types/domain';

interface GovernanceViewProps {
  employees: Employee[];
  evaluations: EvaluationRecord[];
  auditLogs: AuditLogEntry[];
  permissions: RolePermissionsMap;
  accounts: UserAccount[];
  activeRole: AccessRole;
  isHrDirectorSession: boolean;
  assignedWilayaCode: string;
  isCloudMode?: boolean;
  cloudWilayaConfigs?: CloudWilayaConfig[];
  cloudSeeding?: boolean;
  onSeedCloud?: () => Promise<void>;
  onSaveCloudConfig?: (config: CloudWilayaConfig) => Promise<void>;
  onChangeActiveRole: (role: AccessRole) => void;
  onChangeAssignedWilaya: (code: string) => void;
  onTogglePermission: (role: AccessRole, key: PermissionKey) => void;
  onUpdateAccount: (
    accountId: string,
    payload: { username: string; newPassword?: string; active: boolean },
  ) => Promise<void>;
  onEvaluateEmployee: (employeeId: string) => void;
}

export const GovernanceView: React.FC<GovernanceViewProps> = ({
  employees,
  evaluations,
  auditLogs,
  permissions,
  accounts,
  activeRole,
  isHrDirectorSession,
  assignedWilayaCode,
  isCloudMode = false,
  cloudWilayaConfigs = [],
  cloudSeeding = false,
  onSeedCloud,
  onSaveCloudConfig,
  onChangeActiveRole,
  onChangeAssignedWilaya,
  onTogglePermission,
  onUpdateAccount,
  onEvaluateEmployee,
}) => {
  const [logFilter, setLogFilter] = useState<'all' | 'warning' | 'info'>('all');
  const alerts = useMemo(
    () => computeComplianceAlerts(employees, evaluations),
    [employees, evaluations],
  );

  const filteredLogs = useMemo(() => {
    const sorted = [...auditLogs].reverse();
    if (logFilter === 'all') return sorted;
    return sorted.filter((l) => l.severity === logFilter);
  }, [auditLogs, logFilter]);

  const canEditPermissions = activeRole === 'hr_director';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          الصلاحيات والرقابة والنزاهة
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          إدارة صلاحيات الوصول عبر 58 ولاية مع صلاحيات كاملة ودائمة لمدير الموارد البشرية ومتابعة سجل التدقيق وتنبيهات الامتثال.
        </p>
      </div>

      {/* Remote Cloud Activation OR Local Account Credentials Manager */}
      {isCloudMode && onSeedCloud && onSaveCloudConfig ? (
        <CloudWilayaManager
          configs={cloudWilayaConfigs}
          isHrDirectorSession={isHrDirectorSession}
          seeding={cloudSeeding}
          onSeedCloud={onSeedCloud}
          onSaveConfig={onSaveCloudConfig}
        />
      ) : (
        <AccountsManagerSection
          accounts={accounts}
          canManageAccounts={isHrDirectorSession}
          onUpdateAccount={onUpdateAccount}
        />
      )}

      {/* Active Role Switcher (preview only available inside HR Director session) */}
      {isHrDirectorSession && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#0F3D73]" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">معاينة نطاق الصلاحيات</h2>
                <p className="text-xs text-slate-500">
                  يمكن لمدير الموارد البشرية معاينة الواجهة كما تظهر لمدير الولاية أو المفتش الجهوي.
                </p>
              </div>
            </div>

            {activeRole === 'upw_director' && (
              <div className="flex items-center gap-2">
                <label htmlFor="assigned-wilaya-select" className="text-xs font-medium text-slate-700">
                  الولاية المكلّف بها:
                </label>
                <select
                  id="assigned-wilaya-select"
                  value={assignedWilayaCode}
                  onChange={(e) => onChangeAssignedWilaya(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-[#0F3D73] focus:outline-none"
                >
                  {ALGERIA_WILAYAS.map((w) => (
                    <option key={w.code} value={w.code}>
                      {w.code} - {w.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {ACCESS_ROLES.map((role) => {
              const active = activeRole === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => onChangeActiveRole(role.id)}
                  className={`rounded-xl border p-4 text-right transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0F3D73] bg-[#0F3D73]/5'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{role.label}</span>
                    {active && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F3D73]">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>مفعّل</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{role.description}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Permissions Matrix */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">مصفوفة الصلاحيات الكاملة</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {canEditPermissions
                ? 'مدير الموارد البشرية يملك جميع الصلاحيات دائماً ويمكنه تعديل صلاحيات الأدوار الأخرى.'
                : 'لتعديل المصفوفة، انتقل إلى دور «مدير الموارد البشرية».'}
            </p>
          </div>
          {!canEditPermissions && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>للقراءة فقط</span>
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-5 py-3">الصلاحية</th>
                <th className="px-4 py-3 text-center">مدير الموارد البشرية</th>
                <th className="px-4 py-3 text-center">مدير الوحدة الولائية</th>
                <th className="px-4 py-3 text-center">مفتش جهوي / مراقب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {PERMISSION_DEFINITIONS.map((perm) => (
                <tr key={perm.key}>
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900">{perm.label}</div>
                    <div className="text-xs text-slate-500">{perm.description}</div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>كاملة</span>
                    </span>
                  </td>
                  {(['upw_director', 'inspector'] as AccessRole[]).map((role) => {
                    const checked = Boolean(permissions[role]?.[perm.key]);
                    return (
                      <td key={role} className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`${perm.label} - ${role === 'upw_director' ? 'مدير الوحدة الولائية' : 'مفتش جهوي'}`}
                          checked={checked}
                          disabled={!canEditPermissions || perm.key === 'manage_permissions'}
                          onChange={() => onTogglePermission(role, perm.key)}
                          className="h-4 w-4 accent-[#0F3D73] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Compliance & Integrity Alerts */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              تنبيهات الامتثال والرقابة المالية والأمنية ({alerts.length})
            </h2>
          </div>
        </div>

        {alerts.length === 0 ? (
          <p className="p-6 text-sm text-slate-600">
            لا توجد تنبيهات امتثال أو أمن معاملات مفتوحة حالياً.
          </p>
        ) : (
          <div className="divide-y divide-slate-200">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {alert.employeeName}
                    <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                    <span className="text-xs font-normal text-slate-500">
                      {alert.wilaya} — {alert.office}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {alert.criterionLabel}{' '}
                    <span dir="ltr" className="inline-block font-mono font-semibold text-rose-700">
                      ({alert.score}/20)
                    </span>
                    <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                    <span className={alert.level === 'عاجل' ? 'text-rose-700 font-semibold' : 'text-amber-700 font-medium'}>
                      {alert.level}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onEvaluateEmployee(alert.employeeId)}
                  className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  مراجعة التقييم
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Audit Log */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">سجل التدقيق والعمليات</h2>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {[
              { id: 'all', label: 'الكل' },
              { id: 'warning', label: 'تنبيهات' },
              { id: 'info', label: 'إجراءات' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLogFilter(item.id as 'all' | 'warning' | 'info')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  logFilter === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-5 py-2.5">التوقيت</th>
                <th className="px-4 py-2.5">المسؤول</th>
                <th className="px-4 py-2.5">العملية</th>
                <th className="px-4 py-2.5">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredLogs.slice(0, 25).map((log) => (
                <tr key={log.id}>
                  <td dir="ltr" className="px-5 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap text-right">
                    {log.timestamp}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                    {log.actorLabel}
                  </td>
                  <td
                    className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${
                      log.severity === 'warning' ? 'text-amber-700' : 'text-[#0F3D73]'
                    }`}
                  >
                    {log.action}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
