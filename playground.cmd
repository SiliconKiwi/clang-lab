@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul || (echo Install Node.js 18 or newer. & pause & exit /b 1)
if defined VCToolsInstallDir goto ready
if defined VCVARS64 goto setup
set "VSWHERE=%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe"
if not exist "%VSWHERE%" goto missing
for /f "usebackq tokens=*" %%i in (`"%VSWHERE%" -latest -prerelease -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VCVARS64=%%i\VC\Auxiliary\Build\vcvars64.bat"
:setup
if not exist "%VCVARS64%" goto missing
call "%VCVARS64%" -vcvars_ver=14.44 >nul 2>&1
if errorlevel 1 call "%VCVARS64%"
if errorlevel 1 goto missing
:ready
node "%~dp0playground\server.mjs" %*
if errorlevel 1 (pause & exit /b 1)
exit /b 0
:missing
echo Start this launcher from a Visual Studio x64 Developer Command Prompt with C++ tools and Windows SDK.
pause
exit /b 1
