@echo off
setlocal EnableExtensions

set "RELEASE_DIR=%~dp0"
if "%RELEASE_DIR:~-1%"=="\" set "RELEASE_DIR=%RELEASE_DIR:~0,-1%"
set "PID_FILE=%RELEASE_DIR%\.smr-server.pid"
set "PORT_FILE=%RELEASE_DIR%\.smr-server.port"

if not exist "%PID_FILE%" (
  if exist "%PORT_FILE%" del /q "%PORT_FILE%" >nul 2>&1
  echo [INFO] Server SMR tidak sedang berjalan.
  exit /b 0
)

set /p TARGET_PID=<"%PID_FILE%"
powershell -NoProfile -Command "$id = '%TARGET_PID%'; $p = Get-Process -Id $id -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -like 'node*') { $cim = Get-CimInstance Win32_Process -Filter ('ProcessId = ' + $id) -ErrorAction SilentlyContinue; if (-not $cim -or $cim.CommandLine -match 'next|server\.js') { Stop-Process -Id $id -Force; Write-Output ('[OK] Server SMR (PID ' + $id + ') dihentikan.'); exit 0 } }; Write-Output '[INFO] PID usang atau bukan proses server SMR; membersihkan penanda PID.'"

del /q "%PID_FILE%" >nul 2>&1
del /q "%PORT_FILE%" >nul 2>&1
exit /b 0
