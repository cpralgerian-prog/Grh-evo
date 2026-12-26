import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ALGERIA_WILAYAS, getWilayaByCode } from '../data/algeriaWilayas';
import { INITIAL_SEED_DATA } from '../data/seedData';
import type {
  AccessRole,
  AuditLogEntry,
  Employee,
  EnrollmentStatus,
  EvaluationRecord,
  PostalDispatch,
  PostalOffice,
  RolePermissionsMap,
  TrainingCourse,
  TrainingEnrollment,
} from '../types/domain';
import { getDefaultWilayaUsername } from '../utils/auth';
import { DEFAULT_PERMISSIONS } from '../utils/permissions';
import { HR_DIRECTOR_EMAIL, OperationType, db, handleFirestoreError } from './firebase';

export interface CloudWilayaConfig {
  wilayaCode: string;
  wilayaName: string;
  username: string;
  assignedEmail: string;
  active: boolean;
}

export interface CloudUserRole {
  uid: string;
  email: string;
  role: 'upw_director' | 'inspector';
  wilayaCode: string;
  displayName: string;
}

export interface CloudScope {
  isHrDirector: boolean;
  wilayaCode?: string;
}

function clampStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function cleanId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function nowStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export async function checkIsHrDirector(
  uid: string,
  email?: string | null,
  emailVerified?: boolean,
): Promise<boolean> {
  if (!emailVerified) return false;
  if (email && email.toLowerCase() === HR_DIRECTOR_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admins/${uid}`);
  }
}

export async function loadMyRoleDoc(uid: string): Promise<CloudUserRole | null> {
  const path = `userRoles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'userRoles', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid),
      email: String(d.email),
      role: d.role === 'inspector' ? 'inspector' : 'upw_director',
      wilayaCode: String(d.wilayaCode),
      displayName: String(d.displayName),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function claimWilayaAccess(
  uid: string,
  email: string,
  wilayaCode: string,
  displayName?: string | null,
): Promise<{ ok: true; role: CloudUserRole } | { ok: false; error: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const wilayaPath = `wilayaConfigs/${wilayaCode}`;
  let wilayaData: Record<string, unknown> | undefined;
  try {
    const snap = await getDoc(doc(db, 'wilayaConfigs', wilayaCode));
    if (!snap.exists()) {
      return {
        ok: false,
        error: 'لم يقم مدير الموارد البشرية بتفعيل هذه الولاية سحابياً بعد.',
      };
    }
    wilayaData = snap.data();
  } catch {
    return {
      ok: false,
      error: `حسابك (${cleanEmail}) غير مخوّل لهذه الولاية بعد. يرجى إرسال بريدك إلى مدير الموارد البشرية لتفعيلك.`,
    };
  }

  const assigned = String(wilayaData.assignedEmail ?? '').trim().toLowerCase();
  if (!wilayaData.active) {
    return { ok: false, error: 'هذه المديرية الولائية موقوفة حالياً من طرف مدير الموارد البشرية.' };
  }
  if (!assigned || assigned !== cleanEmail) {
    return {
      ok: false,
      error: 'البريد الإلكتروني الذي سجّلت به غير مطابق للبريد المعيّن لهذه الولاية.',
    };
  }

  const roleDoc: CloudUserRole = {
    uid,
    email: cleanEmail,
    role: 'upw_director',
    wilayaCode,
    displayName: clampStr(
      displayName || `مدير ولاية ${getWilayaByCode(wilayaCode)?.name ?? wilayaCode}`,
      120,
    ),
  };

  try {
    await setDoc(doc(db, 'userRoles', uid), {
      ...roleDoc,
      claimedAt: serverTimestamp(),
    });
    return { ok: true, role: roleDoc };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `userRoles/${uid}`);
  }
}

export async function saveWilayaConfig(config: CloudWilayaConfig): Promise<void> {
  const path = `wilayaConfigs/${config.wilayaCode}`;
  const ref = doc(db, 'wilayaConfigs', config.wilayaCode);
  const payload = {
    wilayaCode: config.wilayaCode,
    wilayaName: clampStr(config.wilayaName, 80),
    username: clampStr(config.username, 40) || getDefaultWilayaUsername(config.wilayaCode),
    assignedEmail: clampStr(config.assignedEmail.toLowerCase(), 200),
    active: Boolean(config.active),
    updatedAt: serverTimestamp(),
  };
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        wilayaName: payload.wilayaName,
        username: payload.username,
        assignedEmail: payload.assignedEmail,
        active: payload.active,
        updatedAt: payload.updatedAt,
      });
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedInitialCloudData(hrUid: string): Promise<void> {
  try {
    const batch1 = writeBatch(db);
    // 58 wilaya configs (all default active=false until HR Director assigns email)
    for (const w of ALGERIA_WILAYAS) {
      batch1.set(doc(db, 'wilayaConfigs', w.code), {
        wilayaCode: w.code,
        wilayaName: clampStr(w.name, 80),
        username: getDefaultWilayaUsername(w.code),
        assignedEmail: '',
        active: false,
        updatedAt: serverTimestamp(),
      });
    }
    batch1.set(doc(db, 'appSettings', 'permissions'), {
      permissions: DEFAULT_PERMISSIONS,
      updatedAt: serverTimestamp(),
    });
    await batch1.commit();

    const batch2 = writeBatch(db);
    for (const c of INITIAL_SEED_DATA.courses) {
      batch2.set(doc(db, 'courses', c.id), {
        title: clampStr(c.title, 160),
        category: clampStr(c.category, 80),
        durationHours: c.durationHours,
        instructor: clampStr(c.instructor, 120),
        description: clampStr(c.description, 600),
        ...(c.linkedCriterion ? { linkedCriterion: c.linkedCriterion } : {}),
        createdBy: hrUid,
        updatedAt: serverTimestamp(),
      });
    }
    for (const emp of INITIAL_SEED_DATA.employees) {
      const code = emp.wilayaCode || '16';
      batch2.set(doc(db, 'employees', emp.id), {
        fullName: clampStr(emp.fullName, 120),
        matricule: clampStr(emp.matricule, 40),
        role: clampStr(emp.role, 60),
        office: clampStr(emp.office, 120),
        wilaya: clampStr(emp.wilaya, 80),
        wilayaCode: code,
        directorate: clampStr(emp.directorate, 140),
        hireDate: clampStr(emp.hireDate, 20),
        createdBy: hrUid,
        updatedAt: serverTimestamp(),
      });
    }
    for (const ev of INITIAL_SEED_DATA.evaluations) {
      const emp = INITIAL_SEED_DATA.employees.find((e) => e.id === ev.employeeId);
      const code = emp?.wilayaCode || '16';
      batch2.set(doc(db, 'evaluations', ev.id), {
        employeeId: ev.employeeId,
        wilayaCode: code,
        period: clampStr(ev.period, 80),
        date: clampStr(ev.date, 20),
        evaluator: clampStr(ev.evaluator, 120),
        scores: ev.scores,
        totalScore: ev.totalScore,
        notes: clampStr(ev.notes, 600),
        createdBy: hrUid,
        createdAt: serverTimestamp(),
      });
    }
    for (const enr of INITIAL_SEED_DATA.enrollments) {
      const emp = INITIAL_SEED_DATA.employees.find((e) => e.id === enr.employeeId);
      const code = emp?.wilayaCode || '16';
      batch2.set(doc(db, 'enrollments', enr.id), {
        courseId: enr.courseId,
        employeeId: enr.employeeId,
        wilayaCode: code,
        status: enr.status,
        enrolledDate: clampStr(enr.enrolledDate, 20),
        ...(enr.completedDate ? { completedDate: enr.completedDate } : {}),
        ...(typeof enr.examScore === 'number' ? { examScore: enr.examScore } : {}),
        updatedAt: serverTimestamp(),
      });
    }
    for (const disp of INITIAL_SEED_DATA.dispatches) {
      const involved = Array.from(new Set([disp.originWilayaCode, disp.destWilayaCode]));
      batch2.set(doc(db, 'dispatches', disp.id), {
        trackingCode: clampStr(disp.trackingCode, 40),
        type: disp.type,
        originWilayaCode: disp.originWilayaCode,
        originOffice: clampStr(disp.originOffice, 120),
        destWilayaCode: disp.destWilayaCode,
        destOffice: clampStr(disp.destOffice, 120),
        involvedWilayas: involved,
        dispatchedDate: clampStr(disp.dispatchedDate, 20),
        maxDurationDays: disp.maxDurationDays,
        ...(disp.deliveredDate ? { deliveredDate: disp.deliveredDate } : {}),
        status: disp.status,
        notes: clampStr(disp.notes, 500),
        createdBy: hrUid,
        updatedAt: serverTimestamp(),
      });
    }
    batch2.set(doc(db, 'auditLogs', 'log-cloud-init'), {
      timestamp: nowStamp(),
      actorUid: hrUid,
      actorRole: 'hr_director',
      actorLabel: 'مدير الموارد البشرية',
      action: 'تهيئة قاعدة البيانات السحابية',
      details: 'تمت مزامنة الهيكل الوطني (58 ولاية) والبيانات الأولية على Firebase.',
      severity: 'info',
      createdAt: serverTimestamp(),
    });
    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}

export async function checkCloudInitialized(): Promise<boolean> {
  try {
    const snap = await getDocs(query(collection(db, 'wilayaConfigs'), limit(1)));
    return !snap.empty;
  } catch {
    return false;
  }
}

export interface CloudListenersCallbacks {
  onEmployees: (items: Employee[]) => void;
  onEvaluations: (items: EvaluationRecord[]) => void;
  onCourses: (items: TrainingCourse[]) => void;
  onEnrollments: (items: TrainingEnrollment[]) => void;
  onDispatches: (items: PostalDispatch[]) => void;
  onCustomOffices: (items: Record<string, PostalOffice[]>) => void;
  onWilayaConfigs: (items: CloudWilayaConfig[]) => void;
  onAuditLogs: (items: AuditLogEntry[]) => void;
  onPermissions: (perms: RolePermissionsMap) => void;
  onError: (err: unknown) => void;
}

export function subscribeCloudData(scope: CloudScope, cb: CloudListenersCallbacks): () => void {
  const unsubs: Array<() => void> = [];
  const code = scope.wilayaCode;

  // Employees
  const empQuery = scope.isHrDirector
    ? query(collection(db, 'employees'), limit(300))
    : query(collection(db, 'employees'), where('wilayaCode', '==', code), limit(200));
  unsubs.push(
    onSnapshot(
      empQuery,
      (snap) => {
        cb.onEmployees(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Employee, 'id'>) })),
        );
      },
      (err) => {
        cb.onError(err);
        handleFirestoreError(err, OperationType.LIST, 'employees');
      },
    ),
  );

  // Evaluations
  const evalQuery = scope.isHrDirector
    ? query(collection(db, 'evaluations'), limit(400))
    : query(collection(db, 'evaluations'), where('wilayaCode', '==', code), limit(250));
  unsubs.push(
    onSnapshot(
      evalQuery,
      (snap) => {
        cb.onEvaluations(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EvaluationRecord, 'id'>) })),
        );
      },
      (err) => {
        cb.onError(err);
        handleFirestoreError(err, OperationType.LIST, 'evaluations');
      },
    ),
  );

  // Courses (shared catalog)
  unsubs.push(
    onSnapshot(
      query(collection(db, 'courses'), limit(100)),
      (snap) => {
        cb.onCourses(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TrainingCourse, 'id'>) })),
        );
      },
      (err) => {
        cb.onError(err);
        handleFirestoreError(err, OperationType.LIST, 'courses');
      },
    ),
  );

  // Enrollments
  const enrQuery = scope.isHrDirector
    ? query(collection(db, 'enrollments'), limit(400))
    : query(collection(db, 'enrollments'), where('wilayaCode', '==', code), limit(200));
  unsubs.push(
    onSnapshot(
      enrQuery,
      (snap) => {
        cb.onEnrollments(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TrainingEnrollment, 'id'>) })),
        );
      },
      (err) => {
        cb.onError(err);
        handleFirestoreError(err, OperationType.LIST, 'enrollments');
      },
    ),
  );

  // Dispatches (origin OR destination wilaya via involvedWilayas)
  const dispQuery = scope.isHrDirector
    ? query(collection(db, 'dispatches'), limit(300))
    : query(
        collection(db, 'dispatches'),
        where('involvedWilayas', 'array-contains', code),
        limit(200),
      );
  unsubs.push(
    onSnapshot(
      dispQuery,
      (snap) => {
        cb.onDispatches(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PostalDispatch, 'id'>) })),
        );
      },
      (err) => {
        cb.onError(err);
        handleFirestoreError(err, OperationType.LIST, 'dispatches');
      },
    ),
  );

  // Custom offices
  const officeQuery = scope.isHrDirector
    ? query(collection(db, 'customOffices'), limit(200))
    : query(collection(db, 'customOffices'), where('wilayaCode', '==', code), limit(100));
  unsubs.push(
    onSnapshot(
      officeQuery,
      (snap) => {
        const grouped: Record<string, PostalOffice[]> = {};
        for (const d of snap.docs) {
          const raw = d.data();
          const wCode = String(raw.wilayaCode);
          if (!grouped[wCode]) grouped[wCode] = [];
          grouped[wCode].push({
            id: d.id,
            name: String(raw.name),
            code: String(raw.code),
            type: raw.type as PostalOffice['type'],
          });
        }
        cb.onCustomOffices(grouped);
      },
      (err) => {
        cb.onError(err);
        handleFirestoreError(err, OperationType.LIST, 'customOffices');
      },
    ),
  );

  // Permissions singleton
  unsubs.push(
    onSnapshot(
      doc(db, 'appSettings', 'permissions'),
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data().permissions as RolePermissionsMap | undefined;
          if (raw) cb.onPermissions(raw);
        }
      },
      (err) => {
        cb.onError(err);
        handleFirestoreError(err, OperationType.GET, 'appSettings/permissions');
      },
    ),
  );

  // HR Director only collections: wilayaConfigs (all 58) & auditLogs
  if (scope.isHrDirector) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'wilayaConfigs'), limit(60)),
        (snap) => {
          cb.onWilayaConfigs(
            snap.docs.map((d) => ({
              wilayaCode: String(d.data().wilayaCode),
              wilayaName: String(d.data().wilayaName),
              username: String(d.data().username),
              assignedEmail: String(d.data().assignedEmail ?? ''),
              active: Boolean(d.data().active),
            })),
          );
        },
        (err) => {
          cb.onError(err);
          handleFirestoreError(err, OperationType.LIST, 'wilayaConfigs');
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'auditLogs'), limit(150)),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            timestamp: String(d.data().timestamp),
            actorRole: d.data().actorRole as AccessRole,
            actorLabel: String(d.data().actorLabel),
            action: String(d.data().action),
            details: String(d.data().details),
            severity: (d.data().severity === 'warning' ? 'warning' : 'info') as 'info' | 'warning',
          }));
          list.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
          cb.onAuditLogs(list);
        },
        (err) => {
          cb.onError(err);
          handleFirestoreError(err, OperationType.LIST, 'auditLogs');
        },
      ),
    );
  }

  return () => {
    for (const u of unsubs) u();
  };
}

// ------------------------------------------------------------------
// Write helpers (strictly matching firebase-blueprint.json & rules)
// ------------------------------------------------------------------
export async function cloudAppendAuditLog(
  uid: string,
  role: AccessRole,
  actorLabel: string,
  action: string,
  details: string,
  severity: 'info' | 'warning' = 'info',
): Promise<void> {
  const id = cleanId('log');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      timestamp: nowStamp(),
      actorUid: uid,
      actorRole: role,
      actorLabel: clampStr(actorLabel, 160),
      action: clampStr(action, 120),
      details: clampStr(details, 500),
      severity,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `auditLogs/${id}`);
  }
}

export async function cloudAddEmployee(uid: string, emp: Omit<Employee, 'id'>): Promise<string> {
  const id = cleanId('emp');
  try {
    await setDoc(doc(db, 'employees', id), {
      fullName: clampStr(emp.fullName, 120),
      matricule: clampStr(emp.matricule, 40),
      role: clampStr(emp.role, 60),
      office: clampStr(emp.office, 120),
      wilaya: clampStr(emp.wilaya, 80),
      wilayaCode: emp.wilayaCode || '16',
      ...(emp.directorate ? { directorate: clampStr(emp.directorate, 140) } : {}),
      hireDate: clampStr(emp.hireDate, 20),
      createdBy: uid,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `employees/${id}`);
  }
}

export async function cloudUpdateEmployee(emp: Employee, isHrDirector: boolean): Promise<void> {
  try {
    const patch: Record<string, unknown> = {
      fullName: clampStr(emp.fullName, 120),
      matricule: clampStr(emp.matricule, 40),
      role: clampStr(emp.role, 60),
      office: clampStr(emp.office, 120),
      hireDate: clampStr(emp.hireDate, 20),
      updatedAt: serverTimestamp(),
    };
    if (isHrDirector) {
      patch.wilaya = clampStr(emp.wilaya, 80);
      patch.wilayaCode = emp.wilayaCode || '16';
      if (emp.directorate !== undefined) {
        patch.directorate = clampStr(emp.directorate, 140);
      }
    }
    await updateDoc(doc(db, 'employees', emp.id), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `employees/${emp.id}`);
  }
}

export async function cloudDeleteEmployee(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'employees', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `employees/${id}`);
  }
}

export async function cloudAddEvaluation(
  uid: string,
  wilayaCode: string,
  ev: Omit<EvaluationRecord, 'id'>,
): Promise<string> {
  const id = cleanId('ev');
  try {
    await setDoc(doc(db, 'evaluations', id), {
      employeeId: ev.employeeId,
      wilayaCode,
      period: clampStr(ev.period, 80),
      date: clampStr(ev.date, 20),
      evaluator: clampStr(ev.evaluator, 120),
      scores: ev.scores,
      totalScore: ev.totalScore,
      notes: clampStr(ev.notes, 600),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `evaluations/${id}`);
  }
}

export async function cloudDeleteEvaluation(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'evaluations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `evaluations/${id}`);
  }
}

export async function cloudAddCourse(
  uid: string,
  course: Omit<TrainingCourse, 'id'>,
): Promise<string> {
  const id = cleanId('course');
  try {
    await setDoc(doc(db, 'courses', id), {
      title: clampStr(course.title, 160),
      category: clampStr(course.category, 80),
      durationHours: Math.max(1, Math.min(500, Math.round(course.durationHours))),
      instructor: clampStr(course.instructor, 120),
      description: clampStr(course.description, 600),
      ...(course.linkedCriterion ? { linkedCriterion: course.linkedCriterion } : {}),
      createdBy: uid,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `courses/${id}`);
  }
}

export async function cloudEnrollEmployee(
  wilayaCode: string,
  employeeId: string,
  courseId: string,
): Promise<string> {
  const id = cleanId('enr');
  try {
    await setDoc(doc(db, 'enrollments', id), {
      courseId,
      employeeId,
      wilayaCode,
      status: 'مسجل',
      enrolledDate: new Date().toISOString().slice(0, 10),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `enrollments/${id}`);
  }
}

export async function cloudUpdateEnrollmentStatus(
  id: string,
  status: EnrollmentStatus,
  examScore?: number,
): Promise<void> {
  try {
    const patch: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (status === 'مكتمل') {
      patch.completedDate = new Date().toISOString().slice(0, 10);
      if (typeof examScore === 'number' && Number.isFinite(examScore)) {
        patch.examScore = Math.max(0, Math.min(20, examScore));
      }
    }
    await updateDoc(doc(db, 'enrollments', id), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enrollments/${id}`);
  }
}

export async function cloudDeleteEnrollment(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'enrollments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `enrollments/${id}`);
  }
}

export async function cloudAddOffice(
  uid: string,
  wilayaCode: string,
  office: Omit<PostalOffice, 'id'>,
): Promise<string> {
  const id = cleanId('off');
  try {
    await setDoc(doc(db, 'customOffices', id), {
      wilayaCode,
      name: clampStr(office.name, 120),
      code: clampStr(office.code, 40),
      type: office.type,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `customOffices/${id}`);
  }
}

export async function cloudAddDispatch(
  uid: string,
  disp: Omit<PostalDispatch, 'id'>,
): Promise<string> {
  const id = cleanId('disp');
  const involved = Array.from(new Set([disp.originWilayaCode, disp.destWilayaCode]));
  try {
    await setDoc(doc(db, 'dispatches', id), {
      trackingCode: clampStr(disp.trackingCode, 40),
      type: disp.type,
      originWilayaCode: disp.originWilayaCode,
      originOffice: clampStr(disp.originOffice, 120),
      destWilayaCode: disp.destWilayaCode,
      destOffice: clampStr(disp.destOffice, 120),
      involvedWilayas: involved,
      dispatchedDate: clampStr(disp.dispatchedDate, 20),
      maxDurationDays: Math.max(1, Math.min(180, Math.round(disp.maxDurationDays))),
      status: disp.status,
      notes: clampStr(disp.notes, 500),
      createdBy: uid,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `dispatches/${id}`);
  }
}

export async function cloudConfirmDispatch(id: string, deliveredDate: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'dispatches', id), {
      status: 'مؤكدة التسليم',
      deliveredDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `dispatches/${id}`);
  }
}

export async function cloudDeleteDispatch(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'dispatches', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `dispatches/${id}`);
  }
}

export async function cloudSavePermissions(permissions: RolePermissionsMap): Promise<void> {
  try {
    await setDoc(doc(db, 'appSettings', 'permissions'), {
      permissions,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'appSettings/permissions');
  }
}
