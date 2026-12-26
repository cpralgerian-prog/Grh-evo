import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInstallerConfig,
  DEFAULT_INSTALLER_OPTIONS,
  getEffectiveArch,
  getEstimatedBundleSize,
  sanitizeAppId,
  sanitizeAppName,
  validateManifestObject,
} from './installerConfig';

test('buildInstallerConfig produces valid Windows x64 NSIS Electron config by default', () => {
  const out = buildInstallerConfig(DEFAULT_INSTALLER_OPTIONS);
  assert.equal(out.filename, 'electron-builder.json');
  assert.ok(out.buildCommand.includes('--win nsis --x64'));
  const parsed = JSON.parse(out.configJson);
  assert.equal(parsed.win.target[0].target, 'nsis');
  assert.deepEqual(parsed.win.target[0].arch, ['x64']);
  assert.equal(parsed.extraMetadata.main, 'electron/main.cjs');
});

test('buildInstallerConfig switches cleanly to portable Windows x64 build', () => {
  const out = buildInstallerConfig({
    ...DEFAULT_INSTALLER_OPTIONS,
    format: 'portable',
    arch: 'x64',
    os: 'windows',
  });
  assert.ok(out.buildCommand.includes('--win portable --x64'));
  const parsed = JSON.parse(out.configJson);
  assert.equal(parsed.win.target[0].target, 'portable');
  assert.equal(parsed.nsis, undefined);
});

test('getEffectiveArch avoids 32-bit ia32 on macOS', () => {
  assert.equal(getEffectiveArch('macos', 'ia32'), 'x64');
  assert.equal(getEffectiveArch('windows', 'ia32'), 'ia32');
  assert.equal(getEffectiveArch('windows', 'x64'), 'x64');
});

test('buildInstallerConfig produces valid PWA manifest and Tauri config', () => {
  const pwa = buildInstallerConfig({ ...DEFAULT_INSTALLER_OPTIONS, mode: 'pwa', appName: 'My Desktop App' });
  assert.equal(pwa.filename, 'manifest.webmanifest');
  const manifest = JSON.parse(pwa.configJson);
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.short_name.length <= 12);

  const tauri = buildInstallerConfig({ ...DEFAULT_INSTALLER_OPTIONS, mode: 'tauri', os: 'windows', arch: 'x64' });
  assert.equal(tauri.filename, 'tauri.conf.json');
  assert.ok(tauri.buildCommand.includes('x86_64-pc-windows-msvc'));
});

test('sanitizeAppName and sanitizeAppId handle edge cases', () => {
  assert.equal(sanitizeAppName('   '), 'DesktopApp');
  assert.equal(sanitizeAppName('App@2026!'), 'App2026');
  assert.equal(sanitizeAppId('invalid'), 'com.desktop.installer.app');
  assert.equal(sanitizeAppId('Com.My..App!'), 'com.my.app');
});

test('getEstimatedBundleSize returns expected labels', () => {
  assert.equal(getEstimatedBundleSize('pwa'), '< 2 MB');
  assert.equal(getEstimatedBundleSize('tauri'), '8 – 15 MB');
  assert.equal(getEstimatedBundleSize('electron'), '85 – 120 MB');
});

test('validateManifestObject checks required PWA fields and maskable icon', () => {
  const validManifest = {
    id: '/',
    name: 'مُثبّت سطح المكتب',
    display: 'standalone',
    icons: [
      { sizes: '192x192', purpose: 'any' },
      { sizes: '512x512', purpose: 'any' },
      { sizes: '512x512', purpose: 'maskable' },
    ],
  };
  const result = validateManifestObject(validManifest);
  assert.equal(result.valid, true);
  assert.equal(result.hasMaskableIcon, true);

  const invalid = validateManifestObject({ name: 'Incomplete' });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.hasId, false);
  assert.equal(invalid.hasRequiredIcons, false);
});
