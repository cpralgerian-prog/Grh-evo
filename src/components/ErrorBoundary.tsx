import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('App ErrorBoundary caught:', error);
  }

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isPermissionError = this.state.message.includes('Missing or insufficient permissions');

    return (
      <div dir="rtl" className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-700">
            <AlertTriangle className="h-6 w-6" aria-hidden={true} />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            {isPermissionError ? 'صلاحية الوصول غير متوفرة' : 'تعذّر عرض هذه الصفحة'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isPermissionError
              ? 'ليس لديك صلاحية للوصول إلى هذا السجل أو تم إيقاف تفعيل ولايتك مؤقتاً من طرف مدير الموارد البشرية.'
              : 'حدث خطأ أثناء الاتصال بقاعدة البيانات السحابية. يرجى إعادة تحميل الصفحة والمحاولة مجدداً.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F3D73] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0B2E59] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden={true} />
            <span>إعادة تحميل البرنامج</span>
          </button>
        </div>
      </div>
    );
  }
}
