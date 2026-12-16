@echo off
setlocal
set "APPDIR=C:\NHEC\app"

if exist "%APPDIR%\WinSW.exe" (
  "%APPDIR%\WinSW.exe" stop
  "%APPDIR%\WinSW.exe" uninstall
)

if exist "%APPDIR%" (
  rmdir /S /Q "%APPDIR%"
)

echo NHEC application files removed. C:\NHEC\Data and C:\NHEC\Backup were preserved.
endlocal
