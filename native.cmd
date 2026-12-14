@echo off
setlocal
set "CXX=%~dp0out\native\bin\clang++.exe"
if not exist "%CXX%" set "CXX=%~dp0out\build\bin\clang++.exe"
if not exist "%CXX%" (
    echo Build the native compiler with tools\build.py first. 1>&2
    exit /b 1
)
if not defined VCToolsInstallDir (
    if not defined VCVARS64 if exist "C:\Program Files\Microsoft Visual Studio\18\Insiders\VC\Auxiliary\Build\vcvars64.bat" set "VCVARS64=C:\Program Files\Microsoft Visual Studio\18\Insiders\VC\Auxiliary\Build\vcvars64.bat"
)
if not defined VCToolsInstallDir if defined VCVARS64 (
    call "%VCVARS64%" -vcvars_ver=14.44
    if errorlevel 1 exit /b 1
)
if not defined PYTHON set "PYTHON=S:\emsdk\python\3.9.2-nuget_64bit\python.exe"
if not exist "%PYTHON%" set "PYTHON=python"
if /i "%~1"=="test" (
    "%PYTHON%" "%~dp0tests\run.py" --native --compiler "%CXX%"
) else if "%~1"=="" (
    "%CXX%" -std=c++23 -fexperimental-invoke "%~dp0examples\demo.cpp" -o "%~dp0native-demo.exe" && "%~dp0native-demo.exe"
) else (
    "%CXX%" -std=c++23 -fexperimental-invoke %*
)
exit /b %errorlevel%
