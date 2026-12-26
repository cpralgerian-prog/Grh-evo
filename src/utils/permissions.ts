import type {
  AccessRole,
  PermissionKey,
  RolePermissionsMap,
} from '../types/domain';

export interface AccessRoleMeta {
  id: AccessRole;
  label: string;
  description: string;
}

export const ACCESS_ROLES: AccessRoleMeta[] = [
  {
    id: 'hr_director',
    label: 'مدير الموارد البشرية',
    description: 'يمتلك جميع الصلاحيات الإدارية والرقابية عبر جميع الولايات (58 ولاية).',
  },
  {
    id: 'upw_director',
    label: 'مدير الوحدة الولائية',
    description: 'صلاحيات إدارة وتقييم وتكوين عمال الولاية المعيّنة فقط.',
  },
  {
    id: 'inspector',
    label: 'مفتش جهوي / مراقب',
    description: 'صلاحية الاطلاع، التقييم، ومتابعة تنبيهات الامتثال والتكوين.',
  },
];

export interface PermissionMeta {
  key: PermissionKey;
  label: string;
  description: string;
}

export const PERMISSION_DEFINITIONS: PermissionMeta[] = [
  {
    key: 'manage_org',
    label: 'إدارة الهيكل التنظيمي والمكاتب',
    description: 'إضافة مكاتب وفروع بريدية جديدة ضمن أي ولاية.',
  },
  {
    key: 'manage_employees',
    label: 'إضافة وتعديل العمال',
    description: 'تسجيل عمال جدد وتحديث مناصبهم ومكاتب عملهم.',
  },
  {
    key: 'delete_records',
    label: 'حذف السجلات والعمال',
    description: 'صلاحية حذف عمال أو تقييمات أو تسجيلات تكوين.',
  },
  {
    key: 'evaluate_employees',
    label: 'تقييم أداء العمال',
    description: 'إنجاز بطاقات التقييم الدورية وطباعتها.',
  },
  {
    key: 'manage_training',
    label: 'إدارة التكوين والدورات',
    description: 'إضافة دورات جديدة وتسجيل العمال وتحديث حالاتهم.',
  },
  {
    key: 'view_audit_log',
    label: 'الاطلاع على سجل الرقابة والتدقيق',
    description: 'مراجعة جميع العمليات الحساسة وتنبيهات الامتثال.',
  },
  {
    key: 'manage_backup',
    label: 'النسخ الاحتياطي وإعادة الضبط',
    description: 'تصدير واستيراد قاعدة البيانات أو إعادة ضبطها.',
  },
  {
    key: 'manage_permissions',
    label: 'ضبط مصفوفة الصلاحيات',
    description: 'منح أو تقييد صلاحيات الأدوار الأخرى (محصورة بمدير الموارد البشرية).',
  },
];

export const DEFAULT_PERMISSIONS: RolePermissionsMap = {
  hr_director: {
    manage_org: true,
    manage_employees: true,
    delete_records: true,
    evaluate_employees: true,
    manage_training: true,
    view_audit_log: true,
    manage_backup: true,
    manage_permissions: true,
  },
  upw_director: {
    manage_org: false,
    manage_employees: true,
    delete_records: false,
    evaluate_employees: true,
    manage_training: true,
    view_audit_log: false,
    manage_backup: false,
    manage_permissions: false,
  },
  inspector: {
    manage_org: false,
    manage_employees: false,
    delete_records: false,
    evaluate_employees: true,
    manage_training: false,
    view_audit_log: true,
    manage_backup: false,
    manage_permissions: false,
  },
};

export function hasPermission(
  permissions: RolePermissionsMap,
  role: AccessRole,
  permission: PermissionKey,
): boolean {
  // HR Director ALWAYS retains full permissions
  if (role === 'hr_director') return true;
  return Boolean(permissions[role]?.[permission]);
}

export function getRoleLabel(role: AccessRole): string {
  return ACCESS_ROLES.find((r) => r.id === role)?.label ?? role;
}
