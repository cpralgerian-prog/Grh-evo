export type JobRole =
  | 'قابض مكتب بريد'
  | 'عون شباك'
  | 'ساعي بريد'
  | 'عون فرز وتوزيع'
  | 'إطار إداري'
  | 'مفتش جهوي'
  | 'مدير وحدة ولائية';

export type CriterionKey =
  | 'discipline'
  | 'customerService'
  | 'financialAccuracy'
  | 'digitalServices'
  | 'securityCompliance'
  | 'teamwork';

export interface CriterionDefinition {
  key: CriterionKey;
  label: string;
  weight: number;
  description: string;
  linkedCourseId: string;
}

export interface PostalOffice {
  id: string;
  name: string;
  code: string;
  type: 'مديرية ولائية' | 'قباضة رئيسية' | 'مكتب مركزي' | 'مكتب فرعي' | 'مركز فرز وتوزيع';
}

export interface WilayaUnit {
  code: string;
  name: string;
  region: 'الوسط' | 'الشرق' | 'الغرب' | 'الجنوب';
  directorateName: string;
  offices: PostalOffice[];
}

export interface CentralDirectorate {
  id: string;
  name: string;
  headTitle: string;
  scope: string;
}

export type AccessRole = 'hr_director' | 'upw_director' | 'inspector';

export type PermissionKey =
  | 'manage_org'
  | 'manage_employees'
  | 'delete_records'
  | 'evaluate_employees'
  | 'manage_training'
  | 'view_audit_log'
  | 'manage_backup'
  | 'manage_permissions';

export type RolePermissionsMap = Record<AccessRole, Record<PermissionKey, boolean>>;

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: AccessRole;
  actorLabel: string;
  action: string;
  details: string;
  severity: 'info' | 'warning';
}

export interface Employee {
  id: string;
  fullName: string;
  matricule: string;
  role: JobRole;
  office: string;
  wilaya: string;
  wilayaCode?: string;
  directorate?: string;
  hireDate: string;
}

export type EvaluationScores = Record<CriterionKey, number>;

export interface EvaluationRecord {
  id: string;
  employeeId: string;
  period: string;
  date: string;
  evaluator: string;
  scores: EvaluationScores;
  totalScore: number;
  notes: string;
}

export interface TrainingCourse {
  id: string;
  title: string;
  category: string;
  durationHours: number;
  instructor: string;
  description: string;
  linkedCriterion?: CriterionKey;
}

export type EnrollmentStatus = 'مسجل' | 'قيد التكوين' | 'مكتمل';

export interface TrainingEnrollment {
  id: string;
  courseId: string;
  employeeId: string;
  status: EnrollmentStatus;
  enrolledDate: string;
  completedDate?: string;
  examScore?: number;
}

export type DispatchType =
  | 'بريد عادي'
  | 'بريد مسجل'
  | 'طرد بريدي'
  | 'إرسالية سريعة EMS'
  | 'إرسالية إدارية / مالية';

export type DispatchStatus = 'قيد الإرسال' | 'مستلمة' | 'مؤكدة التسليم';

export interface PostalDispatch {
  id: string;
  trackingCode: string;
  type: DispatchType;
  originWilayaCode: string;
  originOffice: string;
  destWilayaCode: string;
  destOffice: string;
  dispatchedDate: string;
  maxDurationDays: number;
  deliveredDate?: string;
  status: DispatchStatus;
  notes: string;
}

export interface UserAccount {
  id: string;
  username: string;
  passwordHash: string;
  passwordSalt: string;
  role: AccessRole;
  displayName: string;
  wilayaCode?: string;
  active: boolean;
  updatedAt: string;
}

export interface AuthSession {
  accountId: string;
  username: string;
  displayName: string;
  role: AccessRole;
  wilayaCode?: string;
}

export interface AppDataState {
  employees: Employee[];
  evaluations: EvaluationRecord[];
  courses: TrainingCourse[];
  enrollments: TrainingEnrollment[];
  customOffices: Record<string, PostalOffice[]>;
  auditLogs: AuditLogEntry[];
  permissions: RolePermissionsMap;
  dispatches: PostalDispatch[];
  accounts: UserAccount[];
}

export type ActiveView =
  | 'dashboard'
  | 'dispatches'
  | 'org'
  | 'employees'
  | 'evaluations'
  | 'training'
  | 'governance'
  | 'settings';
