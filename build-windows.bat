@echo off
setlocal
cd /d "%~dp0"

echo ========================================================
echo   Building AlgeriePoste-Eval (Windows 64-bit .exe)
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found on this computer.
  echo Install Node.js LTS from: https://nodejs.org
  pause
  exit /b 1
)

set CSC_IDENTITY_AUTO_DISCOVERY=false

echo [1/4] Installing project dependencies...
call npm install --legacy-peer-deps --no-audit --no-fund
if errorlevel 1 goto :error

echo [2/4] Installing Electron packager tools...
call npm install --no-save --legacy-peer-deps --no-audit --no-fund electron@35 electron-builder@26
if errorlevel 1 goto :error

echo [3/4] Building web assets...
call npm run build
if errorlevel 1 goto :error

echo [4/4] Building Windows 64-bit Setup and Portable (.exe)...
for /f "delims=" %%v in ('node -p "require('./node_modules/electron/package.json').version"') do set ELECTRON_VER=%%v
call npx electron-builder --config electron-builder.json --win --x64 --publish never -c.electronVersion=%ELECTRON_VER%
if errorlevel 1 goto :error

echo.
echo ========================================================
echo   Build complete! Files are inside the release folder.
echo ========================================================
if exist release explorer release
pause
exit /b 0

:error
echo.
echo [ERROR] Build failed. Check your internet connection and try again.
pause
exit /b 1
