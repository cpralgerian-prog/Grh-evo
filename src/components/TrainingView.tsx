import React, { useState } from 'react';
import { BookOpen, Plus, Trash2, X } from 'lucide-react';
import type {
  Employee,
  EnrollmentStatus,
  TrainingCourse,
  TrainingEnrollment,
} from '../types/domain';

interface TrainingViewProps {
  employees: Employee[];
  courses: TrainingCourse[];
  enrollments: TrainingEnrollment[];
  onAddCourse: (course: Omit<TrainingCourse, 'id'>) => void;
  onEnrollEmployee: (employeeId: string, courseId: string) => void;
  onUpdateEnrollmentStatus: (id: string, status: EnrollmentStatus, examScore?: number) => void;
  onDeleteEnrollment: (id: string) => void;
}

const STATUS_OPTIONS: EnrollmentStatus[] = ['مسجل', 'قيد التكوين', 'مكتمل'];

const STATUS_COLOR: Record<EnrollmentStatus, string> = {
  مسجل: 'text-slate-700',
  'قيد التكوين': 'text-[#0F3D73]',
  مكتمل: 'text-emerald-700',
};

export const TrainingView: React.FC<TrainingViewProps> = ({
  employees,
  courses,
  enrollments,
  onAddCourse,
  onEnrollEmployee,
  onUpdateEnrollmentStatus,
  onDeleteEnrollment,
}) => {
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [showEnrollForm, setShowEnrollForm] = useState(false);

  const [courseTitle, setCourseTitle] = useState('');
  const [courseCategory, setCourseCategory] = useState('العمليات البريدية');
  const [courseHours, setCourseHours] = useState(12);
  const [courseInstructor, setCourseInstructor] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseError, setCourseError] = useState('');

  const [enrollEmployeeId, setEnrollEmployeeId] = useState(employees[0]?.id ?? '');
  const [enrollCourseId, setEnrollCourseId] = useState(courses[0]?.id ?? '');

  const employeeMap = new Map(employees.map((e) => [e.id, e]));
  const courseMap = new Map(courses.map((c) => [c.id, c]));

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim() || !courseInstructor.trim()) {
      setCourseError('يرجى إدخال عنوان الدورة واسم المكوّن.');
      return;
    }
    onAddCourse({
      title: courseTitle.trim(),
      category: courseCategory.trim() || 'عام',
      durationHours: Math.max(1, Number(courseHours) || 1),
      instructor: courseInstructor.trim(),
      description: courseDesc.trim() || 'وحدة تكوينية مهنية مخصّصة لعمال بريد الجزائر.',
    });
    setCourseTitle('');
    setCourseInstructor('');
    setCourseDesc('');
    setCourseHours(12);
    setCourseError('');
    setShowCourseForm(false);
  };

  const handleEnrollSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollEmployeeId || !enrollCourseId) return;
    onEnrollEmployee(enrollEmployeeId, enrollCourseId);
    setShowEnrollForm(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            التكوين والدورات
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            إدارة الدورات التكوينية الخاصة ببريد الجزائر ومتابعة تقدم تسجيل العمال ونتائجهم.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setShowEnrollForm(true);
              setShowCourseForm(false);
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>تسجيل عامل في دورة</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowCourseForm(true);
              setShowEnrollForm(false);
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B2E59] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>إضافة دورة</span>
          </button>
        </div>
      </div>

      {/* Add Course Form */}
      {showCourseForm && (
        <form onSubmit={handleCreateCourse} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">إضافة دورة تكوينية جديدة</h2>
            <button
              type="button"
              aria-label="إغلاق النموذج"
              onClick={() => setShowCourseForm(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {courseError && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {courseError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label htmlFor="course-title" className="block text-sm font-medium text-slate-800 mb-1">
                عنوان الدورة *
              </label>
              <input
                id="course-title"
                type="text"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="مثال: تحديثات نظام الشباك الموحّد"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="course-cat" className="block text-sm font-medium text-slate-800 mb-1">
                المحور
              </label>
              <input
                id="course-cat"
                type="text"
                value={courseCategory}
                onChange={(e) => setCourseCategory(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="course-hours" className="block text-sm font-medium text-slate-800 mb-1">
                المدة (ساعات)
              </label>
              <input
                id="course-hours"
                type="number"
                min={1}
                max={200}
                dir="ltr"
                value={courseHours}
                onChange={(e) => setCourseHours(Number(e.target.value))}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="course-instructor" className="block text-sm font-medium text-slate-800 mb-1">
                المكوّن المسؤول *
              </label>
              <input
                id="course-instructor"
                type="text"
                value={courseInstructor}
                onChange={(e) => setCourseInstructor(e.target.value)}
                placeholder="مثال: أ. محمد بن صالح"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="course-desc" className="block text-sm font-medium text-slate-800 mb-1">
                وصف مختصر
              </label>
              <input
                id="course-desc"
                type="text"
                value={courseDesc}
                onChange={(e) => setCourseDesc(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCourseForm(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0F3D73] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0B2E59] cursor-pointer"
            >
              حفظ الدورة
            </button>
          </div>
        </form>
      )}

      {/* Enroll Form */}
      {showEnrollForm && (
        <form onSubmit={handleEnrollSubmit} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">تسجيل عامل في دورة تكوينية</h2>
            <button
              type="button"
              aria-label="إغلاق نموذج التسجيل"
              onClick={() => setShowEnrollForm(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="enr-emp" className="block text-sm font-medium text-slate-800 mb-1">
                العامل
              </label>
              <select
                id="enr-emp"
                value={enrollEmployeeId}
                onChange={(e) => setEnrollEmployeeId(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} — {e.role}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="enr-course" className="block text-sm font-medium text-slate-800 mb-1">
                الدورة التكوينية
              </label>
              <select
                id="enr-course"
                value={enrollCourseId}
                onChange={(e) => setEnrollCourseId(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowEnrollForm(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0F3D73] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0B2E59] cursor-pointer"
            >
              تأكيد التسجيل
            </button>
          </div>
        </form>
      )}

      {/* Course Catalog */}
      <section>
        <h2 className="text-base font-semibold text-slate-900 mb-4">كتالوج الدورات المعتمدة</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const count = enrollments.filter((e) => e.courseId === course.id).length;
            const completed = enrollments.filter(
              (e) => e.courseId === course.id && e.status === 'مكتمل',
            ).length;

            return (
              <article key={course.id} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
                <p className="text-xs text-slate-500">
                  <span>{course.category}</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="tabular-nums">{course.durationHours} ساعة</span>
                </p>
                <h3 className="mt-2 text-sm font-semibold text-slate-900 leading-snug">
                  {course.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 flex-1">
                  {course.description}
                </p>
                <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                  <span>{course.instructor}</span>
                  <span className="tabular-nums font-medium text-slate-800">
                    {completed}/{count} مكتمل
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Enrollments tracking table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">متابعة تسجيلات العمال</h2>
        </div>

        {enrollments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">لا توجد تسجيلات حالياً.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">العامل</th>
                  <th className="px-4 py-3">الدورة</th>
                  <th className="px-4 py-3">تاريخ التسجيل</th>
                  <th className="px-4 py-3">الحالة</th>
                  <th className="px-4 py-3">علامة التقييم</th>
                  <th className="px-4 py-3 text-left">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {enrollments.map((enr) => {
                  const emp = employeeMap.get(enr.employeeId);
                  const course = courseMap.get(enr.courseId);
                  return (
                    <tr key={enr.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{emp?.fullName ?? 'عامل غير معروف'}</div>
                        <div className="text-xs text-slate-500">{emp?.office ?? ''}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-800 max-w-xs">{course?.title ?? '—'}</td>
                      <td dir="ltr" className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap text-right">
                        {enr.enrolledDate}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <select
                          aria-label={`حالة تسجيل ${emp?.fullName ?? ''}`}
                          value={enr.status}
                          onChange={(e) =>
                            onUpdateEnrollmentStatus(enr.id, e.target.value as EnrollmentStatus, enr.examScore)
                          }
                          className={`rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium cursor-pointer focus:border-[#0F3D73] focus:outline-none ${STATUS_COLOR[enr.status]}`}
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {enr.status === 'مكتمل' ? (
                          <input
                            type="number"
                            min={0}
                            max={20}
                            step={0.5}
                            dir="ltr"
                            aria-label={`علامة ${emp?.fullName ?? ''}`}
                            value={enr.examScore ?? ''}
                            placeholder="/20"
                            onChange={(e) => {
                              const val = e.target.value === '' ? undefined : Math.max(0, Math.min(20, Number(e.target.value)));
                              onUpdateEnrollmentStatus(enr.id, 'مكتمل', val);
                            }}
                            className="w-16 rounded-md border border-slate-300 px-2 py-1 text-center font-mono text-xs tabular-nums focus:border-[#0F3D73] focus:outline-none"
                          />
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-left whitespace-nowrap">
                        <button
                          type="button"
                          aria-label="حذف التسجيل"
                          onClick={() => onDeleteEnrollment(enr.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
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
