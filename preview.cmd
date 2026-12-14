@echo off
setlocal
rem Convenience entry point for the Windows installation used for this experiment.
if not defined EMSDK set "EMSDK=S:\emsdk"
if not defined CXX set "CXX=%EMSDK%\upstream\bin\clang++.exe"
if not defined PYTHON set "PYTHON=%EMSDK%\python\3.9.2-nuget_64bit\python.exe"
if not exist "%PYTHON%" set "PYTHON=python"
if not exist "%CXX%" if /i "%CXX%"=="%EMSDK%\upstream\bin\clang++.exe" set "CXX=clang++"
if /i "%CXX%"=="%EMSDK%\upstream\bin\clang++.exe" (
    if not defined VCVARS64 set "VCVARS64=C:\Program Files\Microsoft Visual Studio\18\Insiders\VC\Auxiliary\Build\vcvars64.bat"
)
if defined VCVARS64 (
    call "%VCVARS64%" -vcvars_ver=14.29
    if errorlevel 1 exit /b 1
)
if /i "%~1"=="test" (
    "%PYTHON%" "%~dp0tests\run.py"
) else if "%~1"=="" (
    "%PYTHON%" "%~dp0tools\atclang.py" "%~dp0examples\demo.cpp" -o "%~dp0demo.exe" && "%~dp0demo.exe"
) else (
    "%PYTHON%" "%~dp0tools\atclang.py" %*
)
exit /b %errorlevel%
