import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  buildInstallerConfig,
  DEFAULT_INSTALLER_OPTIONS,
  getArchitectureLabel,
  getEstimatedBundleSize,
  type InstallerFormat,
  type InstallerOptions,
  type PackagingMode,
  type TargetArch,
  type TargetOS,
} from '../utils/installerConfig';

const MODE_OPTIONS: Array<{ value: PackagingMode; label: string }> = [
  { value: 'electron', label: 'Windows / Desktop (Electron)' },
  { value: 'pwa', label: 'تثبيت سريع (PWA)' },
  { value: 'tauri', label: 'حزمة خفيفة (Tauri)' },
];

const OS_OPTIONS: Array<{ value: TargetOS; label: string }> = [
  { value: 'windows', label: 'Windows' },
  { value: 'macos', label: 'macOS' },
  { value: 'linux', label: 'Linux' },
];

const ARCH_OPTIONS: Array<{ value: TargetArch; label: string }> = [
  { value: 'x64', label: '64-bit (x64)' },
  { value: 'arm64', label: 'ARM64' },
  { value: 'ia32', label: '32-bit (ia32)' },
];

const FORMAT_OPTIONS: Array<{ value: InstallerFormat; label: string }> = [
  { value: 'installer', label: 'مُثبّت قياسي' },
  { value: 'portable', label: 'نسخة محمولة' },
];

export const PackageBuilderPanel: React.FC = () => {
  const [options, setOptions] = useState<InstallerOptions>(DEFAULT_INSTALLER_OPTIONS);
  const [copiedField, setCopiedField] = useState<'cmd' | 'json' | null>(null);

  const output = useMemo(() => buildInstallerConfig(options), [options]);
  const bundleSize = useMemo(() => getEstimatedBundleSize(options.mode), [options.mode]);

  const handleCopy = async (text: string, field: 'cmd' | 'json') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 1800);
  };

  const handleDownloadConfig = () => {
    const blob = new Blob([output.configJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = output.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadWinScript = () => {
    const targetFlag = options.format === 'portable' ? 'portable' : 'nsis';
    const batLines = [
      '@echo off',
      'setlocal',
      'cd /d "%~dp0"',
      'set CSC_IDENTITY_AUTO_DISCOVERY=false',
      'echo Building AlgeriePoste-Eval (Windows 64-bit)...',
      'call npm install --legacy-peer-deps --no-audit --no-fund || goto :err',
      'call npm install --no-save --legacy-peer-deps --no-audit --no-fund electron@35 electron-builder@26 || goto :err',
      'call npm run build || goto :err',
      'for /f "delims=" %%v in (\'node -p "require(\'./node_modules/electron/package.json\').version"\') do set ELECTRON_VER=%%v',
      `call npx electron-builder --config electron-builder.json --win ${targetFlag} --${options.arch} --publish never -c.electronVersion=%ELECTRON_VER% || goto :err`,
      'if exist release explorer release',
      'pause',
      'exit /b 0',
      ':err',
      'echo [ERROR] Build failed.',
      'pause',
      'exit /b 1',
    ].join('\r\n');
    const blob = new Blob([batLines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'build-windows.bat';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const fullCommand = `${output.installCommand}\n${output.buildCommand}`;

  return (
    <section id="package-builder" className="py-12 md:py-16 border-t border-slate-200">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          إعداد حزمة التثبيت (64 بت)
        </h2>
        <p className="mt-2 text-base text-slate-600 leading-relaxed">
          اختر طريقة التحزيم والمعمارية المناسبة لحاسوبك لتوليد ملف التهيئة وأمر البناء الجاهز للتشغيل محلياً.
        </p>
      </div>

      {/* Interactive Packaging Mode Tabs */}
      <div
        role="tablist"
        aria-label="طريقة التحزيم"
        className="mt-8 inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
      >
        {MODE_OPTIONS.map((item) => {
          const active = options.mode === item.value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setOptions((prev) => ({ ...prev, mode: item.value }))}
              className={`min-h-[40px] rounded-md px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="app-name-input" className="block text-sm font-medium text-slate-800 mb-1.5">
                اسم البرنامج
              </label>
              <input
                id="app-name-input"
                type="text"
                dir="ltr"
                value={options.appName}
                onChange={(e) => setOptions((prev) => ({ ...prev, appName: e.target.value }))}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              />
            </div>

            <div>
              <label htmlFor="app-id-input" className="block text-sm font-medium text-slate-800 mb-1.5">
                معرّف الحزمة
              </label>
              <input
                id="app-id-input"
                type="text"
                dir="ltr"
                value={options.appId}
                onChange={(e) => setOptions((prev) => ({ ...prev, appId: e.target.value }))}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              />
            </div>
          </div>

          {options.mode !== 'pwa' && (
            <>
              <div>
                <span className="block text-sm font-medium text-slate-800 mb-2">نظام التشغيل</span>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                  {OS_OPTIONS.map((item) => {
                    const active = options.os === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setOptions((prev) => ({ ...prev, os: item.value }))}
                        className={`min-h-[40px] rounded-md px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700 ${
                          active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-800 mb-2">معمارية المعالج</span>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                  {ARCH_OPTIONS.map((item) => {
                    const disabled = options.os === 'macos' && item.value === 'ia32';
                    const active = options.arch === item.value && !disabled;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        disabled={disabled}
                        dir="ltr"
                        aria-pressed={active}
                        onClick={() => setOptions((prev) => ({ ...prev, arch: item.value }))}
                        className={`min-h-[40px] rounded-md px-2 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700 ${
                          disabled
                            ? 'text-slate-300 cursor-not-allowed'
                            : active
                              ? 'bg-white text-slate-900 shadow-xs cursor-pointer'
                              : 'text-slate-600 hover:text-slate-900 cursor-pointer'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-800 mb-2">نوع الملف الناتج</span>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                  {FORMAT_OPTIONS.map((item) => {
                    const active = options.format === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setOptions((prev) => ({ ...prev, format: item.value }))}
                        className={`min-h-[40px] rounded-md px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700 ${
                          active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Unboxed summary details */}
          <dl className="divide-y divide-slate-200 border-t border-b border-slate-200 text-sm">
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-slate-600">الملف المتوقع</dt>
              <dd
                dir={options.mode === 'pwa' ? 'rtl' : 'ltr'}
                className={`${options.mode === 'pwa' ? 'font-sans' : 'font-mono'} text-xs font-medium text-slate-900 truncate max-w-[65%]`}
              >
                {output.artifactName}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-slate-600">الحجم التقريبي</dt>
              <dd dir="ltr" className="font-mono text-xs font-medium text-slate-900 tabular-nums">
                {bundleSize}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-slate-600">المعمارية المختارة</dt>
              <dd dir="ltr" className="font-mono text-xs font-medium text-slate-900">
                {options.mode === 'pwa' ? 'All (Browser)' : getArchitectureLabel(options.arch)}
              </dd>
            </div>
          </dl>

          <ul className="space-y-2 text-sm text-slate-600 leading-relaxed list-disc list-inside">
            {output.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>

        {/* Output Preview Column */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h3 className="text-sm font-semibold text-slate-900">أوامر البناء والتثبيت</h3>
              <div className="flex flex-wrap items-center gap-2">
                {options.mode === 'electron' && options.os === 'windows' && (
                  <button
                    type="button"
                    onClick={handleDownloadWinScript}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#0F3D73] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#0B2E59] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>تنزيل سكربت Windows (.bat)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(fullCommand, 'cmd')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  {copiedField === 'cmd' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>نسخ الأمر</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <pre
              dir="ltr"
              className="overflow-x-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100"
            >
              <code>{fullCommand}</code>
            </pre>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h3 dir="ltr" className="font-mono text-xs font-semibold text-slate-900">
                {output.filename}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(output.configJson, 'json')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  {copiedField === 'json' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>نسخ الملف</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadConfig}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>تنزيل الملف</span>
                </button>
              </div>
            </div>
            <pre
              dir="ltr"
              className="max-h-72 overflow-auto rounded-lg bg-slate-50 border border-slate-200 p-4 font-mono text-xs leading-relaxed text-slate-800 whitespace-pre-wrap break-words"
            >
              <code>{output.configJson}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
};
