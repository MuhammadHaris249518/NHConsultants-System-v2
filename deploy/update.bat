@echo off
setlocal
set "APPDIR=C:\NHEC\app"

if not exist "%APPDIR%\WinSW.exe" (
  echo WinSW.exe is missing from the installed application.
  exit /b 1
)

if not exist "%APPDIR%\node.exe" (
  echo node.exe is missing from the installed application.
  exit /b 1
)

"%APPDIR%\WinSW.exe" stop

rem Back up the configured database before replacing application files.
pushd "%APPDIR%"
"%APPDIR%\node.exe" -e "const Database=require('better-sqlite3'); const fs=require('fs'); const path=require('path'); const config=JSON.parse(fs.readFileSync('config.json','utf8')); const dbPath=path.join(path.resolve(config.dataDir),'db','app.db'); if(fs.existsSync(dbPath)){const backupDir=path.resolve(config.backupDir); fs.mkdirSync(backupDir,{recursive:true}); const db=new Database(dbPath); const stamp=new Date().toISOString().replace(/[:.]/g,'-'); db.backup(path.join(backupDir,'nhec-before-update-'+stamp+'.db')).then(()=>db.close()).catch(error=>{console.error(error);db.close();process.exitCode=1;});}" >nul
if errorlevel 1 (
  popd
  echo Database backup failed. Update cancelled.
  "%APPDIR%\WinSW.exe" start
  exit /b 1
)
popd

if not exist "%APPDIR%\updates" mkdir "%APPDIR%\updates"
set "STAMP=%DATE:~-4%%DATE:~4,2%%DATE:~7,2%-%TIME:~0,2%%TIME:~3,2%%TIME:~6,2%"
set "STAMP=%STAMP: =0%"
if not exist "%APPDIR%\updates\%STAMP%" mkdir "%APPDIR%\updates\%STAMP%"
xcopy /E /I /Y "%APPDIR%\server" "%APPDIR%\updates\%STAMP%\server" >nul
xcopy /E /I /Y "%APPDIR%\web" "%APPDIR%\updates\%STAMP%\web" >nul

rem Replace application files without overwriting the installed config or data.
xcopy /E /I /Y "%~dp0server" "%APPDIR%\server" >nul
if errorlevel 1 goto copy_failed
xcopy /E /I /Y "%~dp0web" "%APPDIR%\web" >nul
if errorlevel 1 goto copy_failed
xcopy /E /I /Y "%~dp0node_modules" "%APPDIR%\node_modules" >nul
if errorlevel 1 goto copy_failed
copy /Y "%~dp0node.exe" "%APPDIR%\node.exe" >nul
if errorlevel 1 goto copy_failed
copy /Y "%~dp0NHECService.xml" "%APPDIR%\NHECService.xml" >nul
if errorlevel 1 goto copy_failed
copy /Y "%~dp0*.bat" "%APPDIR%\" >nul
if errorlevel 1 goto copy_failed
if exist "%~dp0WinSW.exe" (
  copy /Y "%~dp0WinSW.exe" "%APPDIR%\WinSW.exe" >nul
  if errorlevel 1 goto copy_failed
)

"%APPDIR%\WinSW.exe" start
if errorlevel 1 (
  echo WinSW could not start the service.
  exit /b 1
)
timeout /t 3 /nobreak >nul
call "%APPDIR%\post-install-check.bat"
exit /b %errorlevel%

:copy_failed
echo Application file copy failed. The service remains stopped.
exit /b 1
