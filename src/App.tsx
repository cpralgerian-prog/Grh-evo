import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ClipboardCheck,
  GraduationCap,
  HardDriveDownload,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { CloudPendingClaim } from './components/CloudPendingClaim';
import { DashboardView } from './components/DashboardView';
import { DispatchesView } from './components/DispatchesView';
import { EmployeesView } from './components/EmployeesView';
import { EvaluationReportModal } from './components/EvaluationReportModal';
import { EvaluationsView } from './components/EvaluationsView';
import { GovernanceView } from './components/GovernanceView';
import { LoginView } from './components/LoginView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OrgStructureView } from './components/OrgStructureView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsBackupView } from './components/SettingsBackupView';
import { TrainingView } from './components/TrainingView';
import {
  type CloudWilayaConfig,
  checkIsHrDirector,
  claimWilayaAccess,
  cloudAddCourse,
  cloudAddDispatch,
  cloudAddEmployee,
  cloudAddEvaluation,
  cloudAddOffice,
  cloudAppendAuditLog,
  cloudConfirmDispatch,
  cloudDeleteDispatch,
  cloudDeleteEmployee,
  cloudDeleteEnrollment,
  cloudDeleteEvaluation,
  cloudEnrollEmployee,
  cloudSavePermissions,
  cloudUpdateEmployee,
  cloudUpdateEnrollmentStatus,
  loadMyRoleDoc,
  saveWilayaConfig,
  seedInitialCloudData,
  subscribeCloudData,
} from './lib/cloudSync';
import { auth, googleProvider } from './lib/firebase';
import { getWilayaByCode, getWilayaByName } from './data/algeriaWilayas';
import { INITIAL_SEED_DATA } from './data/seedData';
import type {
  AccessRole,
  ActiveView,
  AppDataState,
  AuditLogEntry,
  AuthSession,
  Employee,
  EnrollmentStatus,
  EvaluationRecord,
  PermissionKey,
  PostalDispatch,
  PostalOffice,
  TrainingCourse,
} from './types/domain';
import {
  HR_DIRECTOR_ACCOUNT_ID,
  createCredentialHash,
  ensureAllAccountsPresent,
  toSession,
} from './utils/auth';
import { filterDispatchesForWilaya, getOverdueDispatches, getTodayIsoDate } from './utils/dispatches';
import { getRoleLabel, hasPermission } from './utils/permissions';
import { loadAppData, saveAppData } from './utils/storage';

const NAV_ITEMS: Array<{
  id: ActiveView;
  label: string;
  icon: React.FC<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'dashboard', label: 'لوحة القيادة', icon: LayoutDashboard },
  { id: 'dispatches', label: 'الإرساليات والتنبيهات', icon: Package },
  { id: 'org', label: 'الهيكل والولايات (58)', icon: Building2 },
  { id: 'employees', label: 'العمال', icon: Users },
  { id: 'evaluations', label: 'تقييم الأداء', icon: ClipboardCheck },
  { id: 'training', label: 'التكوين والدورات', icon: GraduationCap },
  { id: 'governance', label: 'الصلاحيات والرقابة', icon: ShieldCheck },
  { id: 'settings', label: 'التثبيت والنسخ الاحتياطي', icon: HardDriveDownload },
];

function nowStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function App() {
  const [data, setData] = useState<AppDataState>(() => loadAppData());
  const [session, setSession] = useState<AuthSession | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isCloudMode, setIsCloudMode] = useState(false);
  const [needsWilayaClaim, setNeedsWilayaClaim] = useState(false);
  const [cloudWilayaConfigs, setCloudWilayaConfigs] = useState<CloudWilayaConfig[]>([]);
  const [cloudSeeding, setCloudSeeding] = useState(false);
  const [cloudData, setCloudData] = useState<AppDataState>({
    ...INITIAL_SEED_DATA,
    employees: [],
    evaluations: [],
    courses: [],
    enrollments: [],
    customOffices: {},
    auditLogs: [],
    dispatches: [],
  });
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [previewRole, setPreviewRole] = useState<AccessRole>('hr_director');
  const [previewWilayaCode, setPreviewWilayaCode] = useState<string>('16');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [preselectedEmployeeId, setPreselectedEmployeeId] = useState<string | undefined>();
  const [preselectedWilayaCode, setPreselectedWilayaCode] = useState<string | undefined>();
  const [activeReport, setActiveReport] = useState<EvaluationRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Only persist localStorage in local offline mode
  useEffect(() => {
    if (!isCloudMode) {
      saveAppData(data);
    }
  }, [data, isCloudMode]);

  // Listen to Firebase Auth state for remote multi-wilaya cloud access
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user) {
        setNeedsWilayaClaim(false);
        setIsCloudMode(false);
        setAuthReady(true);
        return;
      }

      void (async () => {
        try {
          const isHr = await checkIsHrDirector(user.uid, user.email, user.emailVerified);
          if (isHr) {
            setNeedsWilayaClaim(false);
            setIsCloudMode(true);
            setPreviewRole('hr_director');
            setSession({
              accountId: user.uid,
              username: user.email ?? 'admin.hr',
              displayName: user.displayName || 'مدير الموارد البشرية',
              role: 'hr_director',
            });
            setAuthReady(true);
            return;
          }

          const roleDoc = await loadMyRoleDoc(user.uid);
          if (roleDoc) {
            setNeedsWilayaClaim(false);
            setIsCloudMode(true);
            setPreviewRole(roleDoc.role);
            setPreviewWilayaCode(roleDoc.wilayaCode);
            setSession({
              accountId: user.uid,
              username: roleDoc.email,
              displayName: roleDoc.displayName,
              role: roleDoc.role,
              wilayaCode: roleDoc.wilayaCode,
            });
          } else {
            setIsCloudMode(false);
            setNeedsWilayaClaim(true);
            setSession(null);
          }
        } catch (err) {
          console.error('Auth role check failed:', err);
          setNeedsWilayaClaim(true);
          setIsCloudMode(false);
        } finally {
          setAuthReady(true);
        }
      })();
    });
    return unsub;
  }, []);

  // Subscribe to live Firestore collections once authenticated in cloud mode
  const cloudUid = firebaseUser?.uid;
  const cloudIsHr = session?.role === 'hr_director';
  const cloudWilayaCode = session?.wilayaCode;
  useEffect(() => {
    if (!authReady || !isCloudMode || !cloudUid || !session) return;
    const unsubscribe = subscribeCloudData(
      { isHrDirector: cloudIsHr, wilayaCode: cloudWilayaCode },
      {
        onEmployees: (employees) => setCloudData((prev) => ({ ...prev, employees })),
        onEvaluations: (evaluations) => setCloudData((prev) => ({ ...prev, evaluations })),
        onCourses: (courses) => setCloudData((prev) => ({ ...prev, courses })),
        onEnrollments: (enrollments) => setCloudData((prev) => ({ ...prev, enrollments })),
        onDispatches: (dispatches) => setCloudData((prev) => ({ ...prev, dispatches })),
        onCustomOffices: (customOffices) => setCloudData((prev) => ({ ...prev, customOffices })),
        onWilayaConfigs: (configs) => setCloudWilayaConfigs(configs),
        onAuditLogs: (auditLogs) => setCloudData((prev) => ({ ...prev, auditLogs })),
        onPermissions: (permissions) => setCloudData((prev) => ({ ...prev, permissions })),
        onError: (err) => {
          console.error('Cloud subscription error:', err);
          showNotice('تعذّر تحديث بعض البيانات السحابية. تحقّق من الاتصال والصلاحيات.');
        },
      },
    );
    return unsubscribe;
  }, [authReady, isCloudMode, cloudUid, cloudIsHr, cloudWilayaCode]);

  const activeData = isCloudMode ? cloudData : data;

  const isHrDirectorSession = session?.role === 'hr_director';
  const activeRole: AccessRole = isHrDirectorSession
    ? previewRole
    : session?.role ?? 'upw_director';
  const assignedWilayaCode = isHrDirectorSession
    ? previewWilayaCode
    : session?.wilayaCode ?? '16';

  const appendAudit = (
    prev: AppDataState,
    action: string,
    details: string,
    severity: 'info' | 'warning' = 'info',
  ): AuditLogEntry[] => [
    ...prev.auditLogs,
    {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: nowStamp(),
      actorRole: session?.role ?? activeRole,
      actorLabel: session ? `${session.displayName} (${session.username})` : getRoleLabel(activeRole),
      action,
      details,
      severity,
    },
  ];

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const canManageOrg = hasPermission(activeData.permissions, activeRole, 'manage_org');
  const canManageEmployees = hasPermission(activeData.permissions, activeRole, 'manage_employees');
  const canDelete = hasPermission(activeData.permissions, activeRole, 'delete_records');
  const canEvaluate = hasPermission(activeData.permissions, activeRole, 'evaluate_employees');
  const canManageTraining = hasPermission(activeData.permissions, activeRole, 'manage_training');

  // Scope visible records when operating as a single UPW director
  const scopedData = useMemo<AppDataState>(() => {
    if (activeRole !== 'upw_director') return activeData;
    const employees = activeData.employees.filter((e) => {
      const code = e.wilayaCode || getWilayaByName(e.wilaya)?.code;
      return code === assignedWilayaCode;
    });
    const empIds = new Set(employees.map((e) => e.id));
    return {
      ...activeData,
      employees,
      evaluations: activeData.evaluations.filter((ev) => empIds.has(ev.employeeId)),
      enrollments: activeData.enrollments.filter((enr) => empIds.has(enr.employeeId)),
      dispatches: filterDispatchesForWilaya(activeData.dispatches, assignedWilayaCode),
    };
  }, [activeData, activeRole, assignedWilayaCode]);

  const overdueCount = useMemo(
    () => getOverdueDispatches(scopedData.dispatches).length,
    [scopedData.dispatches],
  );

  const navigate = (view: ActiveView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleStartEvaluation = (employeeId?: string) => {
    setPreselectedEmployeeId(employeeId);
    navigate('evaluations');
  };

  const handleAddEmployeeInWilaya = (wilayaCode: string) => {
    setPreselectedWilayaCode(wilayaCode);
    navigate('employees');
  };

  const logCloudAction = (action: string, details: string, severity: 'info' | 'warning' = 'info') => {
    if (!firebaseUser || !session) return;
    void cloudAppendAuditLog(
      firebaseUser.uid,
      session.role,
      `${session.displayName} (${session.username})`,
      action,
      details,
      severity,
    );
  };

  const handleAddOffice = (wilayaCode: string, office: Omit<PostalOffice, 'id'>) => {
    if (!canManageOrg) return;
    const wilaya = getWilayaByCode(wilayaCode);
    if (isCloudMode && firebaseUser) {
      void cloudAddOffice(firebaseUser.uid, wilayaCode, office).then(() => {
        logCloudAction('إضافة مكتب بريدي', `تمت إضافة "${office.name}" (${office.code}) إلى ولاية ${wilaya?.name ?? wilayaCode}.`);
        showNotice(`تمت إضافة المكتب سحابياً: ${office.name}`);
      });
      return;
    }
    const newOffice: PostalOffice = { id: `off-custom-${Date.now()}`, ...office };
    setData((prev) => ({
      ...prev,
      customOffices: {
        ...prev.customOffices,
        [wilayaCode]: [...(prev.customOffices[wilayaCode] ?? []), newOffice],
      },
      auditLogs: appendAudit(
        prev,
        'إضافة مكتب بريدي',
        `تمت إضافة "${newOffice.name}" (${newOffice.code}) إلى ولاية ${wilaya?.name ?? wilayaCode}.`,
      ),
    }));
    showNotice(`تمت إضافة المكتب: ${newOffice.name}`);
  };

  const handleAddEmployee = (emp: Omit<Employee, 'id'>) => {
    if (!canManageEmployees) return;
    if (isCloudMode && firebaseUser) {
      void cloudAddEmployee(firebaseUser.uid, emp).then(() => {
        logCloudAction('تسجيل عامل جديد', `إضافة ${emp.fullName} (${emp.matricule}) في ${emp.office} - ${emp.wilaya}.`);
        showNotice(`تمت إضافة العامل ${emp.fullName} ومزامنته سحابياً.`);
      });
      return;
    }
    const newEmp: Employee = { id: `emp-${Date.now()}`, ...emp };
    setData((prev) => ({
      ...prev,
      employees: [newEmp, ...prev.employees],
      auditLogs: appendAudit(
        prev,
        'تسجيل عامل جديد',
        `إضافة ${newEmp.fullName} (${newEmp.matricule}) في ${newEmp.office} - ${newEmp.wilaya}.`,
      ),
    }));
    showNotice(`تمت إضافة العامل ${newEmp.fullName}.`);
  };

  const handleUpdateEmployee = (updated: Employee) => {
    if (!canManageEmployees) return;
    if (isCloudMode) {
      void cloudUpdateEmployee(updated, isHrDirectorSession).then(() => {
        logCloudAction('تعديل بيانات عامل', `تحديث ملف ${updated.fullName} (${updated.wilaya} - ${updated.office}).`);
        showNotice(`تم تحديث بيانات ${updated.fullName}.`);
      });
      return;
    }
    setData((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === updated.id ? updated : e)),
      auditLogs: appendAudit(
        prev,
        'تعديل بيانات عامل',
        `تحديث ملف ${updated.fullName} (${updated.wilaya} - ${updated.office}).`,
      ),
    }));
    showNotice(`تم تحديث بيانات ${updated.fullName}.`);
  };

  const handleDeleteEmployee = (id: string) => {
    if (!canDelete) return;
    const target = activeData.employees.find((e) => e.id === id);
    if (isCloudMode) {
      void cloudDeleteEmployee(id).then(() => {
        logCloudAction('حذف سجل عامل', `تم حذف العامل ${target?.fullName ?? id}.`, 'warning');
        showNotice('تم حذف سجل العامل سحابياً.');
      });
      return;
    }
    setData((prev) => ({
      ...prev,
      employees: prev.employees.filter((e) => e.id !== id),
      evaluations: prev.evaluations.filter((ev) => ev.employeeId !== id),
      enrollments: prev.enrollments.filter((enr) => enr.employeeId !== id),
      auditLogs: appendAudit(
        prev,
        'حذف سجل عامل',
        `تم حذف العامل ${target?.fullName ?? id} وسجلاته المرتبطة.`,
        'warning',
      ),
    }));
    showNotice('تم حذف سجل العامل.');
  };

  const handleAddEvaluation = (record: Omit<EvaluationRecord, 'id'>) => {
    if (!canEvaluate) return;
    const emp = activeData.employees.find((e) => e.id === record.employeeId);
    const hasRisk =
      record.scores.securityCompliance < 12 || record.scores.financialAccuracy < 12;
    if (isCloudMode && firebaseUser) {
      const wCode = emp?.wilayaCode || getWilayaByName(emp?.wilaya ?? '')?.code || assignedWilayaCode;
      void cloudAddEvaluation(firebaseUser.uid, wCode, record).then(() => {
        logCloudAction(
          hasRisk ? 'تقييم مع تنبيه امتثال' : 'حفظ تقييم أداء',
          `تقييم ${emp?.fullName ?? ''} بمعدل ${record.totalScore.toFixed(2)}/20 (${record.period}).`,
          hasRisk ? 'warning' : 'info',
        );
        showNotice('تم حفظ بطاقة التقييم ومزامنتها سحابياً.');
      });
      return;
    }
    const newEval: EvaluationRecord = { id: `ev-${Date.now()}`, ...record };
    setData((prev) => ({
      ...prev,
      evaluations: [newEval, ...prev.evaluations],
      auditLogs: appendAudit(
        prev,
        hasRisk ? 'تقييم مع تنبيه امتثال' : 'حفظ تقييم أداء',
        `تقييم ${emp?.fullName ?? ''} بمعدل ${newEval.totalScore.toFixed(2)}/20 (${newEval.period}).`,
        hasRisk ? 'warning' : 'info',
      ),
    }));
    showNotice('تم حفظ بطاقة تقييم الأداء بنجاح.');
  };

  const handleDeleteEvaluation = (id: string) => {
    if (!canDelete) return;
    if (isCloudMode) {
      void cloudDeleteEvaluation(id).then(() => {
        logCloudAction('حذف تقييم', `تم حذف بطاقة التقييم رقم ${id}.`, 'warning');
        showNotice('تم حذف التقييم.');
      });
      return;
    }
    setData((prev) => ({
      ...prev,
      evaluations: prev.evaluations.filter((ev) => ev.id !== id),
      auditLogs: appendAudit(prev, 'حذف تقييم', `تم حذف بطاقة التقييم رقم ${id}.`, 'warning'),
    }));
    showNotice('تم حذف التقييم.');
  };

  const handleAddCourse = (course: Omit<TrainingCourse, 'id'>) => {
    if (!canManageTraining) return;
    if (isCloudMode && firebaseUser) {
      void cloudAddCourse(firebaseUser.uid, course).then(() => {
        logCloudAction('إضافة دورة تكوينية', `إنشاء دورة: ${course.title}.`);
        showNotice(`تمت إضافة الدورة سحابياً: ${course.title}`);
      });
      return;
    }
    const newCourse: TrainingCourse = { id: `course-${Date.now()}`, ...course };
    setData((prev) => ({
      ...prev,
      courses: [newCourse, ...prev.courses],
      auditLogs: appendAudit(prev, 'إضافة دورة تكوينية', `إنشاء دورة: ${newCourse.title}.`),
    }));
    showNotice(`تمت إضافة الدورة: ${newCourse.title}`);
  };

  const handleEnrollEmployee = (employeeId: string, courseId: string) => {
    if (!canManageTraining) {
      showNotice('ليست لديك صلاحية التسجيل في الدورات.');
      return;
    }
    const exists = activeData.enrollments.some(
      (enr) => enr.employeeId === employeeId && enr.courseId === courseId && enr.status !== 'مكتمل',
    );
    if (exists) {
      showNotice('العامل مسجّل مسبقاً في هذه الدورة.');
      return;
    }
    const emp = activeData.employees.find((e) => e.id === employeeId);
    const course = activeData.courses.find((c) => c.id === courseId);
    if (isCloudMode) {
      const wCode = emp?.wilayaCode || getWilayaByName(emp?.wilaya ?? '')?.code || assignedWilayaCode;
      void cloudEnrollEmployee(wCode, employeeId, courseId).then(() => {
        logCloudAction('تسجيل في دورة تكوين', `تسجيل ${emp?.fullName ?? ''} في دورة ${course?.title ?? ''}.`);
        showNotice('تم تسجيل العامل في الدورة ومزامنته سحابياً.');
      });
      return;
    }
    setData((prev) => ({
      ...prev,
      enrollments: [
        {
          id: `enr-${Date.now()}`,
          employeeId,
          courseId,
          status: 'مسجل',
          enrolledDate: new Date().toISOString().slice(0, 10),
        },
        ...prev.enrollments,
      ],
      auditLogs: appendAudit(
        prev,
        'تسجيل في دورة تكوين',
        `تسجيل ${emp?.fullName ?? ''} في دورة ${course?.title ?? ''}.`,
      ),
    }));
    showNotice('تم تسجيل العامل في الدورة بنجاح.');
  };

  const handleUpdateEnrollmentStatus = (id: string, status: EnrollmentStatus, examScore?: number) => {
    if (!canManageTraining) return;
    if (isCloudMode) {
      void cloudUpdateEnrollmentStatus(id, status, examScore);
      return;
    }
    setData((prev) => ({
      ...prev,
      enrollments: prev.enrollments.map((enr) =>
        enr.id === id
          ? {
              ...enr,
              status,
              completedDate: status === 'مكتمل' ? enr.completedDate ?? new Date().toISOString().slice(0, 10) : undefined,
              examScore: status === 'مكتمل' ? examScore : undefined,
            }
          : enr,
      ),
    }));
  };

  const handleDeleteEnrollment = (id: string) => {
    if (!canDelete) return;
    if (isCloudMode) {
      void cloudDeleteEnrollment(id).then(() => {
        logCloudAction('حذف تسجيل تكوين', `حذف التسجيل ${id}.`, 'warning');
        showNotice('تم حذف التسجيل.');
      });
      return;
    }
    setData((prev) => ({
      ...prev,
      enrollments: prev.enrollments.filter((enr) => enr.id !== id),
      auditLogs: appendAudit(prev, 'حذف تسجيل تكوين', `حذف التسجيل ${id}.`, 'warning'),
    }));
    showNotice('تم حذف التسجيل.');
  };

  const handleSetupHrDirector = async (username: string, plainPassword: string) => {
    const creds = await createCredentialHash(plainPassword);
    const today = getTodayIsoDate();
    let updatedHr = data.accounts.find((a) => a.id === HR_DIRECTOR_ACCOUNT_ID);
    if (!updatedHr) return;
    updatedHr = {
      ...updatedHr,
      username: username.trim(),
      ...creds,
      active: true,
      updatedAt: today,
    };
    const nextAccounts = data.accounts.map((a) =>
      a.id === HR_DIRECTOR_ACCOUNT_ID ? updatedHr! : a,
    );
    setData((prev) => ({
      ...prev,
      accounts: nextAccounts,
      auditLogs: appendAudit(
        prev,
        'تفعيل حساب المدير',
        `تم إعداد حساب مدير الموارد البشرية (${updatedHr!.username}).`,
      ),
    }));
    setPreviewRole('hr_director');
    setSession(toSession(updatedHr));
    setActiveView('dashboard');
    showNotice('تم تفعيل حساب مدير الموارد البشرية بنجاح.');
  };

  const handleUpdateAccount = async (
    accountId: string,
    payload: { username: string; newPassword?: string; active: boolean },
  ) => {
    if (!isHrDirectorSession) return;
    const today = getTodayIsoDate();
    const creds = payload.newPassword ? await createCredentialHash(payload.newPassword) : undefined;
    const target = data.accounts.find((a) => a.id === accountId);
    if (!target) return;

    setData((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === accountId
          ? {
              ...a,
              username: payload.username.trim(),
              ...(creds ?? {}),
              active: accountId === HR_DIRECTOR_ACCOUNT_ID ? true : payload.active,
              updatedAt: today,
            }
          : a,
      ),
      auditLogs: appendAudit(
        prev,
        'تحديث بيانات حساب دخول',
        `تحديث حساب ${target.displayName} (${payload.username.trim()})${creds ? ' مع تغيير كلمة المرور' : ''}.`,
        'warning',
      ),
    }));
    if (session && session.accountId === accountId) {
      setSession({ ...session, username: payload.username.trim() });
    }
    showNotice(`تم حفظ بيانات حساب: ${target.displayName}`);
  };

  const handleAddDispatch = (dispatch: Omit<PostalDispatch, 'id'>) => {
    const newDisp: PostalDispatch = { id: `disp-${Date.now()}`, ...dispatch };
    const isAlreadyOverdue = getOverdueDispatches([newDisp]).length > 0;
    const originName = getWilayaByCode(newDisp.originWilayaCode)?.name ?? newDisp.originWilayaCode;
    const destName = getWilayaByCode(newDisp.destWilayaCode)?.name ?? newDisp.destWilayaCode;
    if (isCloudMode && firebaseUser) {
      void cloudAddDispatch(firebaseUser.uid, dispatch).then(() => {
        logCloudAction(
          isAlreadyOverdue ? 'تسجيل إرسالية متأخرة' : 'تسجيل إرسالية جديدة',
          `إرسالية ${dispatch.trackingCode} (${dispatch.type}) من ${originName} إلى ${destName}.`,
          isAlreadyOverdue ? 'warning' : 'info',
        );
        showNotice(
          isAlreadyOverdue
            ? `تنبيه: الإرسالية ${dispatch.trackingCode} مسجّلة وقد تعدّت المدة!`
            : `تم تسجيل الإرسالية ${dispatch.trackingCode} ومزامنتها سحابياً.`,
        );
      });
      return;
    }
    setData((prev) => ({
      ...prev,
      dispatches: [newDisp, ...prev.dispatches],
      auditLogs: appendAudit(
        prev,
        isAlreadyOverdue ? 'تسجيل إرسالية متأخرة' : 'تسجيل إرسالية جديدة',
        `إرسالية ${newDisp.trackingCode} (${newDisp.type}) من ${originName} إلى ${destName}.`,
        isAlreadyOverdue ? 'warning' : 'info',
      ),
    }));
    showNotice(
      isAlreadyOverdue
        ? `تنبيه: الإرسالية ${newDisp.trackingCode} مسجّلة وقد تعدّت المدة!`
        : `تم تسجيل الإرسالية ${newDisp.trackingCode}.`,
    );
  };

  const handleConfirmDispatchDelivered = (id: string) => {
    const target = activeData.dispatches.find((d) => d.id === id);
    const today = getTodayIsoDate();
    if (isCloudMode) {
      void cloudConfirmDispatch(id, today).then(() => {
        logCloudAction('تأكيد استلام إرسالية', `تم تأكيد استلام الإرسالية ${target?.trackingCode ?? id} بتاريخ ${today}.`);
        showNotice(`تم تأكيد استلام الإرسالية ${target?.trackingCode ?? ''} سحابياً.`);
      });
      return;
    }
    setData((prev) => ({
      ...prev,
      dispatches: prev.dispatches.map((d) =>
        d.id === id ? { ...d, status: 'مؤكدة التسليم', deliveredDate: today } : d,
      ),
      auditLogs: appendAudit(
        prev,
        'تأكيد استلام إرسالية',
        `تم تأكيد استلام الإرسالية ${target?.trackingCode ?? id} بتاريخ ${today}.`,
      ),
    }));
    showNotice(`تم تأكيد استلام الإرسالية ${target?.trackingCode ?? ''}.`);
  };

  const handleDeleteDispatch = (id: string) => {
    if (!canDelete) return;
    const target = activeData.dispatches.find((d) => d.id === id);
    if (isCloudMode) {
      void cloudDeleteDispatch(id).then(() => {
        logCloudAction('حذف إرسالية', `تم حذف الإرسالية ${target?.trackingCode ?? id}.`, 'warning');
        showNotice('تم حذف الإرسالية.');
      });
      return;
    }
    setData((prev) => ({
      ...prev,
      dispatches: prev.dispatches.filter((d) => d.id !== id),
      auditLogs: appendAudit(
        prev,
        'حذف إرسالية',
        `تم حذف الإرسالية ${target?.trackingCode ?? id}.`,
        'warning',
      ),
    }));
    showNotice('تم حذف الإرسالية.');
  };

  const handleTogglePermission = (role: AccessRole, key: PermissionKey) => {
    if (!isHrDirectorSession || role === 'hr_director') return;
    const nextVal = !activeData.permissions[role][key];
    const nextPerms = {
      ...activeData.permissions,
      [role]: {
        ...activeData.permissions[role],
        [key]: nextVal,
      },
    };
    if (isCloudMode) {
      void cloudSavePermissions(nextPerms).then(() => {
        logCloudAction(
          'تعديل صلاحية',
          `${nextVal ? 'تفعيل' : 'تعطيل'} صلاحية (${key}) لدور ${getRoleLabel(role)}.`,
          'warning',
        );
        showNotice('تم تحديث مصفوفة الصلاحيات سحابياً.');
      });
      return;
    }
    setData((prev) => ({
      ...prev,
      permissions: nextPerms,
      auditLogs: appendAudit(
        prev,
        'تعديل صلاحية',
        `${nextVal ? 'تفعيل' : 'تعطيل'} صلاحية (${key}) لدور ${getRoleLabel(role)}.`,
        'warning',
      ),
    }));
    showNotice('تم تحديث مصفوفة الصلاحيات.');
  };

  const handleCloudSignIn = async (): Promise<string | null> => {
    try {
      await signInWithPopup(auth, googleProvider);
      return null;
    } catch (err) {
      console.error('Google Sign-In error:', err);
      return 'تعذر إتمام تسجيل الدخول بحساب Google. تأكد من السماح بالنوافذ المنبثقة ثم أعد المحاولة.';
    }
  };

  const handleClaimWilaya = async (wilayaCode: string): Promise<string | null> => {
    if (!firebaseUser || !firebaseUser.email) return 'يرجى تسجيل الدخول مجدداً.';
    const res = await claimWilayaAccess(
      firebaseUser.uid,
      firebaseUser.email,
      wilayaCode,
      firebaseUser.displayName,
    );
    if (!res.ok) return res.error;
    setNeedsWilayaClaim(false);
    setIsCloudMode(true);
    setPreviewRole(res.role.role);
    setPreviewWilayaCode(res.role.wilayaCode);
    setSession({
      accountId: firebaseUser.uid,
      username: res.role.email,
      displayName: res.role.displayName,
      role: res.role.role,
      wilayaCode: res.role.wilayaCode,
    });
    setActiveView('dashboard');
    showNotice(`تم تفعيل الدخول إلى ${res.role.displayName}.`);
    return null;
  };

  const handleSeedCloud = async () => {
    if (!firebaseUser || !isHrDirectorSession) return;
    setCloudSeeding(true);
    try {
      await seedInitialCloudData(firebaseUser.uid);
      showNotice('تمت تهيئة الهيكل الوطني (58 ولاية) والبيانات الأولية سحابياً.');
    } finally {
      setCloudSeeding(false);
    }
  };

  const handleSaveCloudConfig = async (config: CloudWilayaConfig) => {
    if (!isHrDirectorSession) return;
    await saveWilayaConfig(config);
    logCloudAction(
      config.active ? 'تفعيل ولاية عن بُعد' : 'إيقاف ولاية عن بُعد',
      `تحديث ولاية ${config.wilayaName} (${config.wilayaCode}) — ${config.assignedEmail || 'دون بريد'}.`,
      'warning',
    );
    showNotice(`تم حفظ إعدادات ولاية ${config.wilayaName} سحابياً.`);
  };

  const handleLogout = () => {
    if (firebaseUser) {
      void signOut(auth);
    }
    setSession(null);
    setIsCloudMode(false);
    setNeedsWilayaClaim(false);
    setPreviewRole('hr_director');
    setActiveView('dashboard');
    setMobileMenuOpen(false);
  };

  if (!authReady) {
    return (
      <div dir="rtl" className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-sm text-slate-600">
        جارٍ التحقق من الاتصال وحالة الدخول...
      </div>
    );
  }

  if (firebaseUser && needsWilayaClaim) {
    return (
      <>
        <CloudPendingClaim
          firebaseUser={firebaseUser}
          onClaimWilaya={handleClaimWilaya}
          onSignOut={async () => {
            await signOut(auth);
            setNeedsWilayaClaim(false);
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (!session) {
    return (
      <>
        <LoginView
          accounts={data.accounts}
          onAuthenticated={(authSession) => {
            setIsCloudMode(false);
            setSession(authSession);
            setPreviewRole(authSession.role);
            if (authSession.wilayaCode) {
              setPreviewWilayaCode(authSession.wilayaCode);
            }
            setActiveView('dashboard');
            showNotice(`مرحباً، ${authSession.displayName}.`);
          }}
          onSetupHrDirector={handleSetupHrDirector}
          onCloudSignIn={handleCloudSignIn}
        />
        <OfflineIndicator />
      </>
    );
  }

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeView)?.label ?? '';
  const activeReportEmployee = activeReport
    ? activeData.employees.find((e) => e.id === activeReport.employeeId)
    : undefined;
  const activeWilayaName = getWilayaByCode(assignedWilayaCode)?.name ?? '';

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop right-side sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-l border-slate-200 bg-white print:hidden">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
          <img
            src="/pwa-192x192.png"
            alt="شعار تقييم وتكوين بريد الجزائر"
            className="h-9 w-9 rounded-lg object-cover shrink-0"
          />
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#0F3D73] truncate">بريد الجزائر</div>
            <div className="text-xs text-slate-500 truncate">الهيكل · التقييم · التكوين</div>
          </div>
        </div>

        <nav aria-label="الأقسام الرئيسية" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full min-h-[42px] items-center gap-3 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F3D73] text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span className="truncate flex-1 text-right">{item.label}</span>
                {item.id === 'dispatches' && overdueCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      active ? 'bg-white text-rose-700' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {overdueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-2.5 text-xs text-slate-600">
          <div>
            <div className="font-semibold text-[#0F3D73] truncate">{session.displayName}</div>
            <div className="text-slate-500 mt-0.5 truncate">
              {activeRole === 'hr_director'
                ? 'صلاحيات كاملة · 58 ولاية'
                : activeRole === 'upw_director'
                  ? `نطاق ولاية ${activeWilayaName}`
                  : 'مراجعة وتفتيش وامتثال'}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-rose-700 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden={true} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/45 lg:hidden print:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            aria-label="القائمة الجانبية"
            className="absolute right-0 top-0 bottom-0 w-72 max-w-[82vw] bg-white shadow-xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="شعار بريد الجزائر"
                  className="h-8 w-8 rounded-lg object-cover shrink-0"
                />
                <span className="text-sm font-bold text-[#0F3D73]">تقييم وتكوين بريد الجزائر</span>
              </div>
              <button
                type="button"
                aria-label="إغلاق القائمة"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`flex w-full min-h-[44px] items-center gap-3 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                      active ? 'bg-[#0F3D73] text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                    <span className="flex-1 text-right">{item.label}</span>
                    {item.id === 'dispatches' && overdueCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                          active ? 'bg-white text-rose-700' : 'bg-rose-600 text-white'
                        }`}
                      >
                        {overdueCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden={true} />
                <span>تسجيل الخروج ({session.username})</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm print:hidden">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="فتح القائمة"
                onClick={() => setMobileMenuOpen(true)}
                className="flex lg:hidden h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <span className="text-sm font-semibold text-slate-900 truncate whitespace-nowrap">
                {currentNavLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton label="تثبيت البرنامج" variant="compact" />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 print:hidden">
          {activeView === 'dashboard' && (
            <DashboardView
              data={scopedData}
              activeRole={activeRole}
              canEvaluate={canEvaluate}
              onNavigate={navigate}
              onStartEvaluation={handleStartEvaluation}
              onQuickEnroll={handleEnrollEmployee}
              onViewReport={(ev) => setActiveReport(ev)}
            />
          )}

          {activeView === 'dispatches' && (
            <DispatchesView
              dispatches={scopedData.dispatches}
              customOffices={activeData.customOffices}
              scopedWilayaCode={activeRole === 'upw_director' ? assignedWilayaCode : undefined}
              canManage={true}
              canDelete={canDelete}
              onAddDispatch={handleAddDispatch}
              onConfirmDelivered={handleConfirmDispatchDelivered}
              onDeleteDispatch={handleDeleteDispatch}
            />
          )}

          {activeView === 'org' && (
            <OrgStructureView
              employees={scopedData.employees}
              evaluations={scopedData.evaluations}
              customOffices={activeData.customOffices}
              canManageOrg={canManageOrg}
              onAddOffice={handleAddOffice}
              onAddEmployeeInWilaya={handleAddEmployeeInWilaya}
            />
          )}

          {activeView === 'employees' && (
            <EmployeesView
              employees={scopedData.employees}
              evaluations={scopedData.evaluations}
              enrollments={scopedData.enrollments}
              customOffices={activeData.customOffices}
              preselectedWilayaCode={preselectedWilayaCode}
              onClearPreselectedWilaya={() => setPreselectedWilayaCode(undefined)}
              canManageEmployees={canManageEmployees}
              canDelete={canDelete}
              canEvaluate={canEvaluate}
              onAddEmployee={handleAddEmployee}
              onUpdateEmployee={handleUpdateEmployee}
              onDeleteEmployee={handleDeleteEmployee}
              onEvaluateEmployee={handleStartEvaluation}
            />
          )}

          {activeView === 'evaluations' && (
            <EvaluationsView
              employees={scopedData.employees}
              evaluations={scopedData.evaluations}
              preselectedEmployeeId={preselectedEmployeeId}
              onClearPreselected={() => setPreselectedEmployeeId(undefined)}
              onAddEvaluation={handleAddEvaluation}
              onDeleteEvaluation={handleDeleteEvaluation}
              onViewReport={(ev) => setActiveReport(ev)}
            />
          )}

          {activeView === 'training' && (
            <TrainingView
              employees={scopedData.employees}
              courses={activeData.courses}
              enrollments={scopedData.enrollments}
              onAddCourse={handleAddCourse}
              onEnrollEmployee={handleEnrollEmployee}
              onUpdateEnrollmentStatus={handleUpdateEnrollmentStatus}
              onDeleteEnrollment={handleDeleteEnrollment}
            />
          )}

          {activeView === 'governance' && (
            <GovernanceView
              employees={scopedData.employees}
              evaluations={scopedData.evaluations}
              auditLogs={activeData.auditLogs}
              permissions={activeData.permissions}
              accounts={data.accounts}
              activeRole={activeRole}
              isHrDirectorSession={isHrDirectorSession}
              assignedWilayaCode={assignedWilayaCode}
              isCloudMode={isCloudMode}
              cloudWilayaConfigs={cloudWilayaConfigs}
              cloudSeeding={cloudSeeding}
              onSeedCloud={handleSeedCloud}
              onSaveCloudConfig={handleSaveCloudConfig}
              onChangeActiveRole={(role) => {
                if (!isHrDirectorSession) return;
                setPreviewRole(role);
                showNotice(`معاينة دور: ${getRoleLabel(role)}`);
              }}
              onChangeAssignedWilaya={(code) => {
                if (!isHrDirectorSession) return;
                setPreviewWilayaCode(code);
              }}
              onTogglePermission={handleTogglePermission}
              onUpdateAccount={handleUpdateAccount}
              onEvaluateEmployee={handleStartEvaluation}
            />
          )}

          {activeView === 'settings' && (
            <SettingsBackupView
              data={activeData}
              onImportData={(newData) =>
                setData({
                  ...INITIAL_SEED_DATA,
                  ...newData,
                  customOffices: newData.customOffices ?? {},
                  auditLogs: appendAudit(
                    newData.auditLogs ? newData : { ...newData, auditLogs: INITIAL_SEED_DATA.auditLogs },
                    'استعادة نسخة احتياطية',
                    'تم استيراد قاعدة بيانات محلية جديدة.',
                    'warning',
                  ),
                  permissions: newData.permissions ?? INITIAL_SEED_DATA.permissions,
                  dispatches: Array.isArray(newData.dispatches) ? newData.dispatches : INITIAL_SEED_DATA.dispatches,
                  accounts: ensureAllAccountsPresent(newData.accounts ?? data.accounts),
                })
              }
              onResetData={() =>
                setData((prev) => ({
                  ...INITIAL_SEED_DATA,
                  accounts: prev.accounts,
                }))
              }
            />
          )}
        </main>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg print:hidden"
        >
          {notice}
        </div>
      )}

      <EvaluationReportModal
        evaluation={activeReport}
        employee={activeReportEmployee}
        onClose={() => setActiveReport(null)}
      />

      <OfflineIndicator />
    </div>
  );
}
