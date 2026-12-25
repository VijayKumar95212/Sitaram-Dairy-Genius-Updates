@echo off
setlocal
cd /d "%~dp0"
echo ==============================================
echo   SITARAM DAIRY GENIUS - WINDOWS BUILD
 echo ==============================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required only to BUILD the installer.
  echo The installed application does not require Python or Node.js.
  echo Install Node.js LTS from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing build dependencies...
  call npm install
  if errorlevel 1 goto failed
)
echo Creating Windows Setup and Portable EXE...
call npm run dist
if errorlevel 1 goto failed
echo.
echo BUILD COMPLETE. Open the dist folder.
start "" "%~dp0dist"
pause
exit /b 0
:failed
echo.
echo Build failed. Check internet connection and the error above.
pause
exit /b 1
