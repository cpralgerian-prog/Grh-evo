export type PackagingMode = 'pwa' | 'electron' | 'tauri';
export type TargetOS = 'windows' | 'macos' | 'linux';
export type TargetArch = 'x64' | 'arm64' | 'ia32';
export type InstallerFormat = 'installer' | 'portable';

export interface InstallerOptions {
  appName: string;
  appId: string;
  mode: PackagingMode;
  os: TargetOS;
  arch: TargetArch;
  format: InstallerFormat;
}

export interface InstallerOutput {
  filename: string;
  configJson: string;
  installCommand: string;
  buildCommand: string;
  artifactName: string;
  notes: string[];
}

export const DEFAULT_INSTALLER_OPTIONS: InstallerOptions = {
  appName: 'AlgeriePoste-Eval',
  appId: 'dz.poste.eval.formation',
  mode: 'electron',
  os: 'windows',
  arch: 'x64',
  format: 'installer',
};

export function sanitizeAppName(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9._\-\u0600-\u06FF ]+/g, '');
  return cleaned.length > 0 ? cleaned : 'DesktopApp';
}

export function sanitizeAppId(id: string): string {
  const cleaned = id.trim().toLowerCase().replace(/[^a-z0-9.]+/g, '');
  if (!cleaned || !cleaned.includes('.')) {
    return 'com.desktop.installer.app';
  }
  return cleaned.replace(/\.{2,}/g, '.').replace(/^\.+|\.+$/g, '') || 'com.desktop.installer.app';
}

export function getEffectiveArch(os: TargetOS, arch: TargetArch): TargetArch {
  if (os === 'macos' && arch === 'ia32') {
    return 'x64';
  }
  return arch;
}

export function getTargetExtension(os: TargetOS, format: InstallerFormat): string {
  if (os === 'windows') return '.exe';
  if (os === 'macos') return format === 'portable' ? '.zip' : '.dmg';
  return format === 'portable' ? '.tar.gz' : '.AppImage';
}

export function getEstimatedBundleSize(mode: PackagingMode): string {
  if (mode === 'pwa') return '< 2 MB';
  if (mode === 'tauri') return '8 – 15 MB';
  return '85 – 120 MB';
}

export function getElectronTargetName(os: TargetOS, format: InstallerFormat): string {
  if (os === 'windows') return format === 'portable' ? 'portable' : 'nsis';
  if (os === 'macos') return format === 'portable' ? 'zip' : 'dmg';
  return format === 'portable' ? 'tar.gz' : 'AppImage';
}

export function getArchitectureLabel(arch: TargetArch): string {
  if (arch === 'x64') return '64-bit (x64)';
  if (arch === 'arm64') return 'ARM64';
  return '32-bit (ia32)';
}

export function buildInstallerConfig(rawOptions: InstallerOptions): InstallerOutput {
  const appName = sanitizeAppName(rawOptions.appName);
  const appId = sanitizeAppId(rawOptions.appId);
  const arch = getEffectiveArch(rawOptions.os, rawOptions.arch);
  const ext = getTargetExtension(rawOptions.os, rawOptions.format);
  const safeFileSlug = appName.replace(/\s+/g, '-') || 'DesktopApp';

  if (rawOptions.mode === 'pwa') {
    const manifest = {
      id: '/',
      name: appName,
      short_name: appName.slice(0, 12),
      description: 'تطبيق ويب مستقل قابل للتثبيت المباشر على الحاسوب مع دعم العمل دون إنترنت.',
      theme_color: '#1D4ED8',
      background_color: '#F8FAFC',
      display: 'standalone',
      start_url: '/',
      scope: '/',
      icons: [
        { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    };

    return {
      filename: 'manifest.webmanifest',
      configJson: JSON.stringify(manifest, null, 2),
      installCommand: 'npm install',
      buildCommand: 'npm run build && npm run preview',
      artifactName: 'التثبيت المباشر من Chrome أو Edge',
      notes: [
        'هذا المشروع مهيأ بالفعل للتثبيت الفوري عبر المتصفح دون ملفات إضافية.',
        'يعمل بوضع نافذة مستقلة مع أيقونة على سطح المكتب وقائمة ابدأ.',
        'يحفظ ملفات الواجهة للعمل دون إنترنت بعد الزيارة الأولى.',
      ],
    };
  }

  if (rawOptions.mode === 'tauri') {
    const targetLabel = rawOptions.os === 'windows' ? 'msi / nsis' : rawOptions.os === 'macos' ? 'dmg' : 'appimage';
    const tauriConfig = {
      $schema: 'https://schema.tauri.app/config/2',
      productName: appName,
      version: '1.0.0',
      identifier: appId,
      build: {
        beforeBuildCommand: 'npm run build',
        frontendDist: '../dist',
      },
      app: {
        windows: [
          {
            title: appName,
            width: 1280,
            height: 820,
            minWidth: 860,
            minHeight: 600,
          },
        ],
      },
      bundle: {
        active: true,
        targets: [rawOptions.os === 'windows' ? (rawOptions.format === 'portable' ? 'nsis' : 'nsis') : targetLabel],
        icon: ['../public/pwa-512x512.png'],
      },
    };

    const rustTarget =
      rawOptions.os === 'windows'
        ? arch === 'arm64'
          ? 'aarch64-pc-windows-msvc'
          : arch === 'ia32'
            ? 'i686-pc-windows-msvc'
            : 'x86_64-pc-windows-msvc'
        : rawOptions.os === 'macos'
          ? arch === 'arm64'
            ? 'aarch64-apple-darwin'
            : 'x86_64-apple-darwin'
          : arch === 'arm64'
            ? 'aarch64-unknown-linux-gnu'
            : 'x86_64-unknown-linux-gnu';

    return {
      filename: 'tauri.conf.json',
      configJson: JSON.stringify(tauriConfig, null, 2),
      installCommand: 'npm install -D @tauri-apps/cli && npx tauri init',
      buildCommand: `npx tauri build --target ${rustTarget}`,
      artifactName: `${safeFileSlug}-${rawOptions.os}-${arch}${ext}`,
      notes: [
        'ينتج حزمة صغيرة جداً وسريعة لأن التطبيق يستخدم WebView النظام.',
        'يتطلب تثبيت Rust وأدوات بناء C++ على جهازك عند التحزيم المحلي.',
      ],
    };
  }

  const electronTarget = getElectronTargetName(rawOptions.os, rawOptions.format);
  const electronConfig: Record<string, unknown> = {
    appId,
    productName: appName,
    directories: { output: 'release' },
    files: ['dist/**/*', 'electron/**/*', 'public/pwa-512x512.png', 'package.json'],
    extraMetadata: { main: 'electron/main.cjs' },
  };

  if (rawOptions.os === 'windows') {
    electronConfig.win = {
      target: [{ target: electronTarget, arch: [arch] }],
      icon: 'public/pwa-512x512.png',
    };
    if (electronTarget === 'nsis') {
      electronConfig.nsis = {
        oneClick: false,
        allowToChangeInstallationDirectory: true,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        shortcutName: 'تقييم وتكوين بريد الجزائر',
      };
    }
  } else if (rawOptions.os === 'macos') {
    electronConfig.mac = {
      target: [{ target: electronTarget, arch: [arch] }],
      icon: 'public/pwa-512x512.png',
    };
  } else {
    electronConfig.linux = {
      target: [{ target: electronTarget, arch: [arch] }],
      icon: 'public/pwa-512x512.png',
    };
  }

  const flagOS = rawOptions.os === 'windows' ? '--win' : rawOptions.os === 'macos' ? '--mac' : '--linux';
  const flagArch = `--${arch}`;

  return {
    filename: 'electron-builder.json',
    configJson: JSON.stringify(electronConfig, null, 2),
    installCommand: 'npm install -D electron electron-builder',
    buildCommand: `npm run build && npx electron-builder ${flagOS} ${electronTarget} ${flagArch}`,
    artifactName: `${safeFileSlug}-Setup-${arch}${ext}`,
    notes: [
      'ملفا electron/main.cjs و electron-builder.json مضافان جاهزان داخل المشروع.',
      'يعمل البرنامج الناتج بشكل مستقل دون الحاجة لفتح المتصفح.',
      arch === 'x64'
        ? 'تم ضبط المعمارية على 64 بت (x64) المتوافقة مع أغلب الحواسيب الحديثة.'
        : 'يمكنك التبديل إلى x64 لأوسع توافق مع حواسيب سطح المكتب.',
    ],
  };
}

export function validateManifestObject(manifest: unknown): {
  valid: boolean;
  hasId: boolean;
  hasName: boolean;
  hasStandaloneDisplay: boolean;
  hasRequiredIcons: boolean;
  hasMaskableIcon: boolean;
} {
  if (!manifest || typeof manifest !== 'object') {
    return {
      valid: false,
      hasId: false,
      hasName: false,
      hasStandaloneDisplay: false,
      hasRequiredIcons: false,
      hasMaskableIcon: false,
    };
  }

  const m = manifest as Record<string, unknown>;
  const icons = Array.isArray(m.icons) ? (m.icons as Array<Record<string, unknown>>) : [];
  const has192 = icons.some((i) => typeof i.sizes === 'string' && i.sizes.includes('192x192'));
  const has512 = icons.some((i) => typeof i.sizes === 'string' && i.sizes.includes('512x512'));
  const hasMaskableIcon = icons.some((i) => i.purpose === 'maskable');
  const hasId = typeof m.id === 'string' && m.id.length > 0;
  const hasName = typeof m.name === 'string' && m.name.trim().length > 0;
  const hasStandaloneDisplay = m.display === 'standalone' || m.display === 'fullscreen';
  const hasRequiredIcons = has192 && has512;

  return {
    valid: hasId && hasName && hasStandaloneDisplay && hasRequiredIcons,
    hasId,
    hasName,
    hasStandaloneDisplay,
    hasRequiredIcons,
    hasMaskableIcon,
  };
}
